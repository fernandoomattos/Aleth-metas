import { NextRequest, NextResponse } from "next/server";
import { usuarioDaRequisicao } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { respostaSeBloqueado } from "@/lib/licenca";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const licencaSuspensa = await respostaSeBloqueado();
  if (licencaSuspensa) return licencaSuspensa;
  const usuario = await usuarioDaRequisicao(req);
  if (!usuario) return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });

  const cliente = req.nextUrl.searchParams.get("cliente")?.trim() ?? "";
  if (!cliente) return NextResponse.json({ observacoes: "" });
  const registro = await prisma.clienteObs.findUnique({ where: { cliente } });
  return NextResponse.json({ cliente, observacoes: registro?.observacoes ?? "" });
}

export async function PUT(req: NextRequest) {
  const licencaSuspensa = await respostaSeBloqueado();
  if (licencaSuspensa) return licencaSuspensa;
  const usuario = await usuarioDaRequisicao(req);
  if (!usuario) return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });

  const body = await req.json().catch(() => null);
  const cliente = String(body?.cliente ?? "").trim();
  const observacoes = String(body?.observacoes ?? "").slice(0, 20000);
  if (!cliente) return NextResponse.json({ erro: "Informe o cliente." }, { status: 400 });

  await prisma.clienteObs.upsert({
    where: { cliente },
    update: { observacoes },
    create: { cliente, observacoes },
  });
  return NextResponse.json({ ok: true, cliente, observacoes });
}
