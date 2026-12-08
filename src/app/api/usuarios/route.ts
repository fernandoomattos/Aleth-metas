import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  criarUsuario, senhaValida, usuarioDaRequisicao,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

async function exigirAdmin(req: NextRequest) {
  const usuario = await usuarioDaRequisicao(req);
  if (!usuario) return { erro: NextResponse.json({ erro: "Não autenticado." }, { status: 401 }) };
  if (usuario.papel !== "ADMIN") {
    return { erro: NextResponse.json({ erro: "Apenas o Admin pode gerenciar usuários." }, { status: 403 }) };
  }
  return { usuario };
}

export async function GET(req: NextRequest) {
  const { erro } = await exigirAdmin(req);
  if (erro) return erro;
  const usuarios = await prisma.usuario.findMany({
    where: { papel: { not: "SUPORTE" } },
    select: { id: true, nome: true, papel: true, criadoEm: true },
    orderBy: { nome: "asc" },
  });
  return NextResponse.json({ usuarios });
}

export async function POST(req: NextRequest) {
  const { erro } = await exigirAdmin(req);
  if (erro) return erro;

  const body = await req.json().catch(() => null);
  const nome = String(body?.nome ?? "").trim();
  const senha = String(body?.senha ?? "");
  const papel = "ADMIN";

  if (body?.papel === "SUPORTE") {
    return NextResponse.json(
      { erro: "O perfil Suporte é gerenciado exclusivamente pela Mattos Tech." },
      { status: 403 }
    );
  }

  if (!nome) return NextResponse.json({ erro: "Informe o nome do usuário." }, { status: 400 });
  if (!senhaValida(senha)) {
    return NextResponse.json(
      { erro: "A senha deve ter entre 4 e 8 caracteres." },
      { status: 400 }
    );
  }
  const existente = await prisma.usuario.findUnique({ where: { nome } });
  if (existente) return NextResponse.json({ erro: `O usuário ${nome} já existe.` }, { status: 409 });

  const usuario = await criarUsuario(nome, senha, papel);
  return NextResponse.json({ usuario }, { status: 201 });
}
