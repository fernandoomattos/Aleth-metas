import path from "path";
import { readdir, stat, unlink } from "fs/promises";
import { prisma } from "@/lib/db";
import { criptoAtiva, criptografarArquivo } from "@/lib/cripto";

const PREFIXO = "bkp-";
const MAX_BACKUPS = 10;

export function resolverBanco(): string | null {
  const url = process.env.DATABASE_URL ?? "";
  if (!url.toLowerCase().startsWith("file:")) return null;
  let caminho = url.slice(5);
  if (!path.isAbsolute(caminho)) {
    caminho = path.join(process.cwd(), "prisma", caminho);
  }
  return path.normalize(caminho);
}

function carimbo(data = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return [
    `${data.getFullYear()}-${p(data.getMonth() + 1)}-${p(data.getDate())}`,
    `${p(data.getHours())}-${p(data.getMinutes())}-${p(data.getSeconds())}`,
  ].join("_");
}

export async function criarBackup(): Promise<{ arquivo: string; caminho: string; bytes: number }> {
  const banco = resolverBanco();
  if (!banco) {
    throw new Error("Não foi possível localizar o arquivo do banco de dados.");
  }
  const pasta = path.dirname(banco);
  const arquivo = `${PREFIXO}${carimbo()}.db`;
  const destino = path.join(pasta, arquivo).replace(/\\/g, "/").replace(/'/g, "''");

  await prisma.$executeRawUnsafe(`VACUUM INTO '${destino}'`);

  let arquivoFinal = arquivo;
  if (criptoAtiva()) {
    arquivoFinal = (await criptografarArquivo(path.join(pasta, arquivo))).split(path.sep).pop() ?? arquivo;
  }

  const info = await stat(path.join(pasta, arquivoFinal));
  await limparAntigos(pasta);
  return { arquivo: arquivoFinal, caminho: path.join(pasta, arquivoFinal), bytes: info.size };
}

export async function listarBackups(): Promise<
  { arquivo: string; bytes: number; criadoEm: string }[]
> {
  const banco = resolverBanco();
  if (!banco) return [];
  const pasta = path.dirname(banco);
  const nomes = (await readdir(pasta).catch(() => [] as string[])).filter(
    (nome) => nome.startsWith(PREFIXO) && (nome.endsWith(".db") || nome.endsWith(".db.aes"))
  );
  const itens = await Promise.all(
    nomes.map(async (arquivo) => {
      const info = await stat(path.join(pasta, arquivo)).catch(() => null);
      return info
        ? {
            arquivo,
            bytes: info.size,
            criadoEm: info.mtime.toLocaleString("pt-BR"),
          }
        : null;
    })
  );
  return itens
    .filter((item): item is { arquivo: string; bytes: number; criadoEm: string } => item !== null)
    .sort((a, b) => b.arquivo.localeCompare(a.arquivo))
    .slice(0, 20);
}

async function limparAntigos(pasta: string): Promise<void> {
  const nomes = (await readdir(pasta).catch(() => [] as string[]))
    .filter((nome) => nome.startsWith(PREFIXO) && (nome.endsWith(".db") || nome.endsWith(".db.aes")))
    .sort();
  const excedentes = nomes.slice(0, Math.max(0, nomes.length - MAX_BACKUPS));
  for (const nome of excedentes) {
    await unlink(path.join(pasta, nome)).catch(() => null);
  }
}
