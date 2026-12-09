import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { parseDataBR } from "@/lib/parse-utils";
import { respostaSeBloqueado } from "@/lib/licenca";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const licencaSuspensa = await respostaSeBloqueado();
  if (licencaSuspensa) return licencaSuspensa;
  const sp = req.nextUrl.searchParams;
  const empresa = sp.get("empresa")?.trim();
  const status = sp.get("status")?.trim();
  const mes = sp.get("mes");

  const where: Record<string, unknown> = {};
  if (empresa) where.empresa = { contains: empresa };
  if (status) where.status = status;
  if (mes) {
    const [ano, m] = mes.split("-").map(Number);
    where.dataEnvio = { gte: new Date(ano, m - 1, 1), lt: new Date(ano, m, 1) };
  }

  const orcamentos = await prisma.orcamento.findMany({
    where,
    orderBy: [{ dataEnvio: "desc" }],
  });
  return NextResponse.json({ orcamentos });
}

export async function POST(req: NextRequest) {
  const licencaSuspensa = await respostaSeBloqueado();
  if (licencaSuspensa) return licencaSuspensa;
  const body = await req.json();
  if (!body.empresa || !body.numeroProposta) {
    return NextResponse.json(
      { erro: "Empresa e número da proposta são obrigatórios." },
      { status: 400 }
    );
  }
  const existente = await prisma.orcamento.findUnique({
    where: { numeroProposta: String(body.numeroProposta) },
  });
  if (existente) {
    return NextResponse.json(
      { erro: `Já existe a proposta ${body.numeroProposta}.` },
      { status: 409 }
    );
  }
  const orcamento = await prisma.orcamento.create({
    data: {
      empresa: String(body.empresa).trim(),
      numeroProposta: String(body.numeroProposta).trim(),
      dataEnvio: parseDataBR(body.dataEnvio) ?? new Date(),
      qtdCaixas: Number(body.qtdCaixas) || 0,
      valorTotal: Number(body.valorTotal) || 0,
      status: body.status || "ENVIADO",
      dataAprovacao: parseDataBR(body.dataAprovacao),
      observacoes: body.observacoes ? String(body.observacoes) : null,
    },
  });
  return NextResponse.json({ orcamento }, { status: 201 });
}
