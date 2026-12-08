import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { alterarSenha, senhaValida, usuarioDaRequisicao } from "@/lib/auth";

export const dynamic = "force-dynamic";

type Params = { params: { id: string } };

async function exigirAdmin(req: NextRequest) {
  const usuario = await usuarioDaRequisicao(req);
  if (!usuario) return { erro: NextResponse.json({ erro: "Não autenticado." }, { status: 401 }) };
  if (usuario.papel !== "ADMIN") {
    return { erro: NextResponse.json({ erro: "Apenas o Admin pode gerenciar usuários." }, { status: 403 }) };
  }
  return { usuario };
}

export async function PUT(req: NextRequest, { params }: Params) {
  const { erro } = await exigirAdmin(req);
  if (erro) return erro;

  const id = Number(params.id);
  const atual = await prisma.usuario.findUnique({ where: { id } });
  if (!atual) return NextResponse.json({ erro: "Usuário não encontrado." }, { status: 404 });
  if (atual.papel === "SUPORTE") {
    return NextResponse.json(
      { erro: "O usuário Suporte é gerenciado exclusivamente pela Mattos Tech." },
      { status: 403 }
    );
  }

  const body = await req.json().catch(() => null);
  if (body?.senha != null) {
    const senha = String(body.senha);
    if (!senhaValida(senha)) {
      return NextResponse.json({ erro: "A senha deve ter entre 4 e 8 caracteres." }, { status: 400 });
    }
    await alterarSenha(id, senha);
  }
  if (body?.papel === "ADMIN") {
    await prisma.usuario.update({ where: { id }, data: { papel: body.papel } });
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest, { params }: Params) {
  const { usuario, erro } = await exigirAdmin(req);
  if (erro) return erro;

  const id = Number(params.id);
  if (usuario && usuario.id === id) {
    return NextResponse.json({ erro: "Você não pode excluir o próprio usuário." }, { status: 400 });
  }
  const alvo = await prisma.usuario.findUnique({ where: { id } });
  if (alvo?.papel === "SUPORTE") {
    return NextResponse.json(
      { erro: "O usuário Suporte é gerenciado exclusivamente pela Mattos Tech." },
      { status: 403 }
    );
  }
  await prisma.usuario.delete({ where: { id } }).catch(() => null);
  return NextResponse.json({ ok: true });
}
