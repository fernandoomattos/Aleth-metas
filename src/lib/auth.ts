import crypto from "crypto";
import { prisma } from "@/lib/db";
import { licencaBloqueada } from "@/lib/licenca";

export const COOKIE_SESSAO = "aleth_sessao";
const DURACAO_SESSAO_MS = 1000 * 60 * 60 * 24 * 30;

export function senhaValida(senha: string): boolean {
  return typeof senha === "string" && senha.length >= 4 && senha.length <= 8;
}

function hashSenha(senha: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(senha, salt, 32).toString("hex");
  return `${salt}:${hash}`;
}

function conferirSenha(senha: string, armazenada: string): boolean {
  const [salt, hash] = armazenada.split(":");
  if (!salt || !hash) return false;
  const calculado = crypto.scryptSync(senha, salt, 32);
  const esperado = Buffer.from(hash, "hex");
  return calculado.length === esperado.length && crypto.timingSafeEqual(calculado, esperado);
}

export async function garantirUsuariosPadrao(): Promise<void> {
  const total = await prisma.usuario.count();
  if (total > 0) return;
  await prisma.usuario.createMany({
    data: [
      { nome: "Admin", senhaHash: hashSenha("1234"), papel: "ADMIN" },
      { nome: "Suporte", senhaHash: hashSenha("201722"), papel: "SUPORTE" },
    ],
  });
}

async function segredoSessao(): Promise<string> {
  const existente = await prisma.config.findUnique({ where: { chave: "segredo_sessao" } });
  if (existente) return existente.valor;
  const novo = crypto.randomBytes(32).toString("hex");
  await prisma.config.create({ data: { chave: "segredo_sessao", valor: novo } });
  return novo;
}

function assinar(payload: string, segredo: string): string {
  return crypto.createHmac("sha256", segredo).update(payload).digest("hex");
}

export async function criarToken(usuarioId: number): Promise<string> {
  const segredo = await segredoSessao();
  const payload = Buffer.from(
    JSON.stringify({ id: usuarioId, exp: Date.now() + DURACAO_SESSAO_MS })
  ).toString("base64url");
  return `${payload}.${assinar(payload, segredo)}`;
}

export type UsuarioSessao = { id: number; nome: string; papel: string };

export async function usuarioDoToken(token: string | undefined | null): Promise<UsuarioSessao | null> {
  if (!token || !token.includes(".")) return null;
  const [payload, assinatura] = token.split(".");
  const segredo = await segredoSessao();
  const esperado = assinar(payload, segredo);
  const a = Buffer.from(assinatura);
  const b = Buffer.from(esperado);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const dados = JSON.parse(Buffer.from(payload, "base64url").toString()) as {
      id: number;
      exp: number;
    };
    if (!dados.exp || dados.exp < Date.now()) return null;
    const usuario = await prisma.usuario.findUnique({ where: { id: dados.id } });
    if (!usuario) return null;
    return { id: usuario.id, nome: usuario.nome, papel: usuario.papel };
  } catch {
    return null;
  }
}

export async function usuarioDaRequisicao(
  req: Request,
  opcoes: { ignorarLicenca?: boolean } = {}
): Promise<UsuarioSessao | null> {
  const cookie = req.headers.get("cookie") ?? "";
  const encontrado = cookie
    .split(";")
    .map((parte) => parte.trim())
    .find((parte) => parte.startsWith(`${COOKIE_SESSAO}=`));
  if (!encontrado) return null;
  const usuario = await usuarioDoToken(decodeURIComponent(encontrado.split("=").slice(1).join("=")));
  if (!usuario) return null;
  if (!opcoes.ignorarLicenca && (await licencaBloqueada())) return null;
  return usuario;
}

export async function autenticar(nome: string, senha: string): Promise<UsuarioSessao | null> {
  const usuario = await prisma.usuario.findFirst({
    where: { nome: { equals: nome.trim() } },
  });
  if (!usuario) return null;
  if (!conferirSenha(senha, usuario.senhaHash)) return null;
  return { id: usuario.id, nome: usuario.nome, papel: usuario.papel };
}

export async function criarUsuario(nome: string, senha: string, papel: string) {
  return prisma.usuario.create({
    data: { nome: nome.trim(), senhaHash: hashSenha(senha), papel: papel === "SUPORTE" ? "SUPORTE" : "ADMIN" },
    select: { id: true, nome: true, papel: true, criadoEm: true },
  });
}

export async function alterarSenha(id: number, senha: string) {
  await prisma.usuario.update({ where: { id }, data: { senhaHash: hashSenha(senha) } });
}
