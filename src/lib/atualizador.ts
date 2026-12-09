import { createWriteStream, createReadStream } from "fs";
import { mkdir, readFile, stat, writeFile, rm } from "fs/promises";
import os from "os";
import path from "path";
import { Readable } from "stream";
import { pipeline } from "stream/promises";
import type { ReadableStream as WebReadableStream } from "stream/web";

const REPOSITORIO = "fernandoomattos/Aleth-metas";
const RAMOS = ["main", "vibe/sanpack-comercial-9647ef"];
const PASTA_REMOTA = "instalador";
const PASTA_TEMPORARIA = path.join(os.tmpdir(), "aleth-atualizacao");
const NOME_INSTALADOR = "Aleth-MetaControl-Install.exe";
const ATRASO_SEGUNDOS = 4;

export type InfoVersao = {
  versao: string;
  partes: { arquivo: string; bytes: number }[];
  origem: string;
};

export async function versaoInstalada(): Promise<string> {
  try {
    const conteudo = await readFile(path.join(process.cwd(), "package.json"), "utf8");
    const pkg = JSON.parse(conteudo) as { version?: string };
    return pkg.version ?? "0.0.0";
  } catch {
    return "0.0.0";
  }
}

async function buscarVersaoNoRamo(ramo: string): Promise<InfoVersao | null> {
  const url = `https://raw.githubusercontent.com/${REPOSITORIO}/${encodeURIComponent(
    ramo
  )}/${PASTA_REMOTA}/versao.json`;
  try {
    const resposta = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(15000) });
    if (!resposta.ok) return null;
    const dados = (await resposta.json()) as { versao?: string; partes?: unknown };
    const partes = Array.isArray(dados.partes)
      ? (dados.partes as { arquivo?: unknown; bytes?: unknown }[])
          .filter((p) => typeof p?.arquivo === "string" && typeof p?.bytes === "number")
          .map((p) => ({ arquivo: String(p.arquivo), bytes: Number(p.bytes) }))
      : [];
    if (!dados.versao || partes.length === 0) return null;
    return { versao: String(dados.versao), partes, origem: url };
  } catch {
    return null;
  }
}

export async function versaoDisponivel(): Promise<InfoVersao | null> {
  for (const ramo of RAMOS) {
    const info = await buscarVersaoNoRamo(ramo);
    if (info) return info;
  }
  return null;
}

export function versaoEhMaisNova(remota: string, atual: string): boolean {
  const paraNumeros = (v: string) =>
    v
      .replace(/^v/i, "")
      .split(".")
      .map((parte) => parseInt(parte, 10) || 0);
  const a = paraNumeros(remota);
  const b = paraNumeros(atual);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i] ?? 0;
    const y = b[i] ?? 0;
    if (x !== y) return x > y;
  }
  return false;
}

async function baixarArquivo(url: string, destino: string, bytesEsperados: number): Promise<void> {
  const resposta = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(600000) });
  if (!resposta.ok || !resposta.body) {
    throw new Error(`Falha ao baixar ${path.basename(url)} (HTTP ${resposta.status}).`);
  }
  await pipeline(Readable.fromWeb(resposta.body as unknown as WebReadableStream), createWriteStream(destino));
  const tamanho = (await stat(destino)).size;
  if (bytesEsperados > 0 && tamanho !== bytesEsperados) {
    throw new Error(
      `O arquivo ${path.basename(url)} veio incompleto (${tamanho} de ${bytesEsperados} bytes). Tente novamente.`
    );
  }
}

export async function baixarEAgendarAtualizacao(info: InfoVersao): Promise<string> {
  await rm(PASTA_TEMPORARIA, { recursive: true, force: true });
  await mkdir(PASTA_TEMPORARIA, { recursive: true });

  const base = info.origem.replace(/\/versao\.json$/, "");
  for (const parte of info.partes) {
    await baixarArquivo(`${base}/${encodeURIComponent(parte.arquivo)}`, path.join(PASTA_TEMPORARIA, parte.arquivo), parte.bytes);
  }

  const instalador = path.join(PASTA_TEMPORARIA, NOME_INSTALADOR);
  const partesBaixadas = info.partes.map((p) => path.join(PASTA_TEMPORARIA, p.arquivo));
  await concatenar(partesBaixadas, instalador);

  const tamanho = (await stat(instalador)).size;
  if (tamanho < 1000) {
    throw new Error("O instalador montado está inválido. Tente novamente mais tarde.");
  }

  const arquivoCmd = path.join(PASTA_TEMPORARIA, "aplicar-atualizacao.cmd");
  const conteudo = [
    "@echo off",
    `timeout /t ${ATRASO_SEGUNDOS} /nobreak >nul`,
    `start "" "${instalador}" /S`,
    "",
  ].join("\r\n");
  await writeFile(arquivoCmd, conteudo, "utf8");
  return arquivoCmd;
}

async function concatenar(partes: string[], destino: string): Promise<void> {
  const saida = createWriteStream(destino);
  for (const parte of partes) {
    await pipeline(createReadStream(parte), saida, { end: false });
  }
  await new Promise<void>((resolver, rejeitar) => {
    saida.end((erro?: Error | null) => (erro ? rejeitar(erro) : resolver()));
  });
}

export function caminhoDoScriptDeAtualizacao(): string {
  return path.join(PASTA_TEMPORARIA, "aplicar-atualizacao.cmd");
}
