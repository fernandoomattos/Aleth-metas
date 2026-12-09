import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { parseDataBR } from "@/lib/parse-utils";
import { respostaSeBloqueado } from "@/lib/licenca";

export const dynamic = "force-dynamic";

function parseBodyData(v: unknown): Date | null {
  if (!v) return null;
  const d = parseDataBR(v);
  return d;
}

export async function GET(req: NextRequest) {
  const licencaSuspensa = await respostaSeBloqueado();
  if (licencaSuspensa) return licencaSuspensa;
  const sp = req.nextUrl.searchParams;
  const cliente = sp.get("cliente")?.trim();
  const status = sp.get("status")?.trim();
  const de = sp.get("de");
  const ate = sp.get("ate");
  const mes = sp.get("mes");

  const where: Record<string, unknown> = {};
  if (cliente) where.cliente = { contains: cliente };
  if (status) where.status = status;

  if (mes) {
    const [ano, m] = mes.split("-").map(Number);
    where.OR = [
      { dataConfirmacao: { gte: new Date(ano, m - 1, 1), lt: new Date(ano, m, 1) } },
      {
        AND: [{ dataConfirmacao: null, dataOrcamento: { gte: new Date(ano, m - 1, 1), lt: new Date(ano, m, 1) } }],
      },
      {
        AND: [
          { dataConfirmacao: null, dataOrcamento: null, createdAt: { gte: new Date(ano, m - 1, 1), lt: new Date(ano, m, 1) } },
        ],
      },
    ];
  } else if (de || ate) {
    const range: Record<string, Date> = {};
    if (de) range.gte = parseDataBR(de) ?? new Date(de);
    if (ate) {
      const fim = parseDataBR(ate) ?? new Date(ate);
      fim.setHours(23, 59, 59, 999);
      range.lte = fim;
    }
    where.dataConfirmacao = range;
  }

  const pedidos = await prisma.pedido.findMany({
    where,
    orderBy: [{ createdAt: "desc" }],
  });

  const clientes = await prisma.pedido.findMany({
    distinct: ["cliente"],
    select: { cliente: true },
    orderBy: { cliente: "asc" },
  });

  return NextResponse.json({ pedidos, clientes: clientes.map((c) => c.cliente) });
}

export async function POST(req: NextRequest) {
  const licencaSuspensa = await respostaSeBloqueado();
  if (licencaSuspensa) return licencaSuspensa;
  const body = await req.json();
  if (!body.cliente || !body.numeroPedido) {
    return NextResponse.json(
      { erro: "Cliente e número do pedido são obrigatórios." },
      { status: 400 }
    );
  }
  const existente = await prisma.pedido.findUnique({
    where: { numeroPedido: String(body.numeroPedido) },
  });
  if (existente) {
    return NextResponse.json(
      { erro: `Já existe um pedido com o número ${body.numeroPedido}.` },
      { status: 409 }
    );
  }

  const dataFaturamento = parseBodyData(body.dataFaturamento);
  const status = body.status || "ABERTO";

  const pedido = await prisma.pedido.create({
    data: {
      cliente: String(body.cliente).trim(),
      numeroPedido: String(body.numeroPedido).trim(),
      numeroProposta: body.numeroProposta ? String(body.numeroProposta).trim() : null,
      dataOrcamento: parseBodyData(body.dataOrcamento),
      dataConfirmacao: parseBodyData(body.dataConfirmacao),
      dataFaturamento:
        dataFaturamento ?? (status === "FATURADO" ? new Date() : null),
      status,
      qtdCaixas: Number(body.qtdCaixas) || 0,
      valorVenda: Number(body.valorVenda) || 0,
      observacoes: body.observacoes ? String(body.observacoes) : null,
      origem: "MANUAL",
    },
  });
  return NextResponse.json({ pedido }, { status: 201 });
}
