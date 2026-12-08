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
  const atual = await prisma.pedido.findUnique({ where: { id } });
  if (!atual) return NextResponse.json({ erro: "Pedido não encontrado." }, { status: 404 });

  const body = await req.json();
  const data: Record<string, unknown> = {};

  if (body.cliente != null) data.cliente = String(body.cliente).trim();
  if (body.numeroPedido != null) {
    const novo = String(body.numeroPedido).trim();
    if (novo !== atual.numeroPedido) {
      const conflito = await prisma.pedido.findUnique({ where: { numeroPedido: novo } });
      if (conflito) {
        return NextResponse.json({ erro: `Já existe o pedido ${novo}.` }, { status: 409 });
      }
      data.numeroPedido = novo;
    }
  }
  if (body.numeroProposta !== undefined)
    data.numeroProposta = body.numeroProposta ? String(body.numeroProposta).trim() : null;
  if (body.dataOrcamento !== undefined) data.dataOrcamento = parseDataBR(body.dataOrcamento);
  if (body.dataConfirmacao !== undefined) data.dataConfirmacao = parseDataBR(body.dataConfirmacao);
  if (body.dataFaturamento !== undefined) data.dataFaturamento = parseDataBR(body.dataFaturamento);
  if (body.status != null) {
    data.status = String(body.status);
    if (body.status === "FATURADO" && !atual.dataFaturamento && body.dataFaturamento == null) {
      data.dataFaturamento = new Date();
    }
  }
  if (body.qtdCaixas != null) data.qtdCaixas = Number(body.qtdCaixas) || 0;
  if (body.valorVenda != null) data.valorVenda = Number(body.valorVenda) || 0;
  if (body.observacoes !== undefined)
    data.observacoes = body.observacoes ? String(body.observacoes) : null;

  const pedido = await prisma.pedido.update({ where: { id }, data });
  return NextResponse.json({ pedido });
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const licencaSuspensa = await respostaSeBloqueado();
  if (licencaSuspensa) return licencaSuspensa;
  const id = Number(params.id);
  await prisma.pedido.delete({ where: { id } }).catch(() => null);
  return NextResponse.json({ ok: true });
}
