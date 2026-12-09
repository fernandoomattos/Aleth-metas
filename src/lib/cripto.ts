import crypto from "crypto";
import { readFile, writeFile, rm } from "fs/promises";

const MARCA = "ALETH1";
const SALTO_FIXO = "AlethMetaControll::MattosTech::v1::chave-do-banco";

export function criptoAtiva(): boolean {
  return !!process.env.ALETH_CHAVE;
}

function chave(): Buffer {
  return crypto.scryptSync(String(process.env.ALETH_CHAVE), SALTO_FIXO, 32);
}

export function ehArquivoCriptografado(buffer: Buffer): boolean {
  return buffer.subarray(0, MARCA.length).toString("latin1") === MARCA;
}

export async function criptografarArquivo(caminho: string, destino?: string): Promise<string> {
  const conteudo = await readFile(caminho);
  if (ehArquivoCriptografado(conteudo)) return caminho;
  const iv = crypto.randomBytes(12);
  const cifra = crypto.createCipheriv("aes-256-gcm", chave(), iv);
  const dados = Buffer.concat([cifra.update(conteudo), cifra.final()]);
  const tag = cifra.getAuthTag();
  const saida =
    destino ?? (caminho.endsWith(".aes") ? caminho : `${caminho}.aes`);
  await writeFile(saida, Buffer.concat([Buffer.from(MARCA, "latin1"), iv, tag, dados]));
  if (saida !== caminho) await rm(caminho, { force: true });
  return saida;
}

export async function descriptografarArquivo(caminhoAes: string, destino: string): Promise<void> {
  const conteudo = await readFile(caminhoAes);
  if (!ehArquivoCriptografado(conteudo)) {
    await writeFile(destino, conteudo);
    return;
  }
  const corpo = conteudo.subarray(MARCA.length);
  const iv = corpo.subarray(0, 12);
  const tag = corpo.subarray(12, 28);
  const dados = corpo.subarray(28);
  const decifra = crypto.createDecipheriv("aes-256-gcm", chave(), iv);
  decifra.setAuthTag(tag);
  const claro = Buffer.concat([decifra.update(dados), decifra.final()]);
  await writeFile(destino, claro);
}
