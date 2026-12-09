import { NextRequest, NextResponse } from "next/server";
import {
  autenticar, criarToken, garantirUsuariosPadrao, COOKIE_SESSAO,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const nome = String(body?.usuario ?? "").trim();
  const senha = String(body?.senha ?? "");

  if (!nome || !senha) {
    return NextResponse.json({ erro: "Informe usuário e senha." }, { status: 400 });
  }

  await garantirUsuariosPadrao();
  const usuario = await autenticar(nome, senha);
  if (!usuario) {
    return NextResponse.json({ erro: "Usuário ou senha incorretos." }, { status: 401 });
  }

  const token = await criarToken(usuario.id);
  const resposta = NextResponse.json({ ok: true, nome: usuario.nome, papel: usuario.papel });
  resposta.cookies.set(COOKIE_SESSAO, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return resposta;
}
