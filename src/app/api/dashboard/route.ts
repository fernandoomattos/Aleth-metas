import { NextRequest, NextResponse } from "next/server";
import { calcularResumoMes } from "@/lib/indicadores";
import { mesAtual } from "@/lib/format";
import { simularComissao } from "@/lib/comissao";
import { respostaSeBloqueado } from "@/lib/licenca";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const licencaSuspensa = await respostaSeBloqueado();
  if (licencaSuspensa) return licencaSuspensa;
  const mes = req.nextUrl.searchParams.get("mes") || mesAtual();
  const { resumo, faixas } = await calcularResumoMes(mes);

  const mesesGrafico: string[] = [];
  const [ano, m] = mes.split("-").map(Number);
  for (let i = 5; i >= 0; i--) {
    const d = new Date(ano, m - 1 - i, 1);
    mesesGrafico.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }

  const { prisma } = await import("@/lib/db");
  const porMes: { mes: string; caixas: number; valor: number; meta: number }[] = [];
  const pedidos = await prisma.pedido.findMany();
  for (const mesG of mesesGrafico) {
    const [a, mm] = mesG.split("-").map(Number);
    const ini = new Date(a, mm - 1, 1);
    const fim = new Date(a, mm, 1);
    const doMes = pedidos.filter((p) => {
      if (p.status === "CANCELADO") return false;
      const ref = p.dataConfirmacao ?? p.dataOrcamento ?? p.createdAt;
      return ref >= ini && ref < fim;
    });
    const meta = await prisma.meta.findUnique({ where: { mes: mesG } });
    porMes.push({
      mes: mesG,
      caixas: doMes.reduce((s, p) => s + p.qtdCaixas, 0),
      valor: doMes.reduce((s, p) => s + p.valorVenda, 0),
      meta: meta?.metaCaixas ?? 2070,
    });
  }

  const simulacao = simularComissao(faixas, resumo.metaCaixas, resumo.precoMedioCaixa);

  return NextResponse.json({ mes, resumo, simulacao, porMes });
}
