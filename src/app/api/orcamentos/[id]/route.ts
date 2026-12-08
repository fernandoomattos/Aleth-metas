import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { parseDataBR } from "@/lib/parse-utils";
import { respostaSeBloqueado } from "@/lib/licenca";

export const dynamic = "force-dynamic";

type Params = { params: { id: string } };

export async function PUT(req: NextRequest, { params }: Params) {
  const licencaSuspensa = await respostaSeBloqueado();
  if (licencaSuspensa) return licencaSuspensa;
  const id = Number(params.id);
  const atual = await prisma.orcamento.findUnique({ where: { id } });
  if (!atual) return NextResponse.json({ erro: "Orçamento não encontrado." }, { status: 404 });

  const body = await req.json();
  const data: Record<string, unknown> = {};

  if (body.empresa != null) data.empresa = String(body.empresa).trim();
  if (body.numeroProposta != null) {
    const novo = String(body.numeroProposta).trim();
    if (novo !== atual.numeroProposta) {
      const conflito = await prisma.orcamento.findUnique({ where: { numeroProposta: novo } });
      if (conflito) return NextResponse.json({ erro: `Já existe a proposta ${novo}.` }, { status: 409 });
      data.numeroProposta = novo;
    }
  }
  if (body.dataEnvio != null) data.dataEnvio = parseDataBR(body.dataEnvio) ?? atual.dataEnvio;
  if (body.qtdCaixas != null) data.qtdCaixas = Number(body.qtdCaixas) || 0;
  if (body.valorTotal != null) data.valorTotal = Number(body.valorTotal) || 0;
  if (body.status != null) {
    data.status = String(body.status);
    if (body.status === "APROVADO" || body.status === "CONVERTIDO") {
      if (!atual.dataAprovacao && body.dataAprovacao == null) data.dataAprovacao = new Date();
    }
  }
  if (body.dataAprovacao !== undefined) data.dataAprovacao = parseDataBR(body.dataAprovacao);
  if (body.observacoes !== undefined)
    data.observacoes = body.observacoes ? String(body.observacoes) : null;

  const orcamento = await prisma.orcamento.update({ where: { id }, data });
  return NextResponse.json({ orcamento });
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const licencaSuspensa = await respostaSeBloqueado();
  if (licencaSuspensa) return licencaSuspensa;
  const id = Number(params.id);
  await prisma.orcamento.delete({ where: { id } }).catch(() => null);
  return NextResponse.json({ ok: true });
}
