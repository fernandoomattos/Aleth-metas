import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { calcularResumoMes, mesDeData, competenciaPedido } from "@/lib/indicadores";
import { mesAtual } from "@/lib/format";
import { respostaSeBloqueado } from "@/lib/licenca";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const licencaSuspensa = await respostaSeBloqueado();
  if (licencaSuspensa) return licencaSuspensa;
  const sp = req.nextUrl.searchParams;
  const mesParam = sp.get("mes");

  if (mesParam) {
    const { resumo, faixas } = await calcularResumoMes(mesParam);
    const [ano, m] = mesParam.split("-").map(Number);
    const pedidos = await prisma.pedido.findMany({
      where: {
        OR: [
          { dataFaturamento: { gte: new Date(ano, m - 1, 1), lt: new Date(ano, m, 1) } },
          { dataConfirmacao: { gte: new Date(ano, m - 1, 1), lt: new Date(ano, m, 1) } },
        ],
      },
      orderBy: [{ dataConfirmacao: "asc" }],
    });
    return NextResponse.json({ resumo, faixas, pedidos });
  }

  const pedidos = await prisma.pedido.findMany();
  const mesesSet = new Set<string>([mesAtual()]);
  for (const p of pedidos) {
    if (p.status === "CANCELADO") continue;
    mesesSet.add(mesDeData(competenciaPedido(p)));
    if (p.dataFaturamento) mesesSet.add(mesDeData(p.dataFaturamento));
  }
  const orcamentos = await prisma.orcamento.findMany();
  for (const o of orcamentos) mesesSet.add(mesDeData(o.dataEnvio));

  const meses = [...mesesSet].sort().reverse().slice(0, 24);
  const historico = [];
  for (const mes of meses) {
    const { resumo } = await calcularResumoMes(mes);
    historico.push(resumo);
  }
  return NextResponse.json({ historico });
}
