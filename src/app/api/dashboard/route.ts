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

  const [anoC, mesC] = mes.split("-").map(Number);
  const anoAnterior = anoC - 1;
  const inicioAtual = new Date(anoC, mesC - 1, 1);
  const fimAtual = new Date(anoC, mesC, 1);
  const inicioAntes = new Date(anoAnterior, mesC - 1, 1);
  const fimAntes = new Date(anoAnterior, mesC, 1);
  const doPeriodo = (ini: Date, fim: Date) =>
    pedidos.filter((p) => {
      if (p.status === "CANCELADO") return false;
      const ref = p.dataConfirmacao ?? p.dataOrcamento ?? p.createdAt;
      return ref >= ini && ref < fim;
    });
  const caixasAtuais = doPeriodo(inicioAtual, fimAtual).reduce((s, p) => s + p.qtdCaixas, 0);
  const valorAtuais = doPeriodo(inicioAtual, fimAtual).reduce((s, p) => s + p.valorVenda, 0);
  const caixasAntes = doPeriodo(inicioAntes, fimAntes).reduce((s, p) => s + p.qtdCaixas, 0);
  const valorAntes = doPeriodo(inicioAntes, fimAntes).reduce((s, p) => s + p.valorVenda, 0);
  const comparativo = {
    mesComparado: `${anoAnterior}-${String(mesC).padStart(2, "0")}`,
    caixasAtuais,
    valorAtuais,
    caixasAnteriorAno: caixasAntes,
    valorAnteriorAno: valorAntes,
    variacaoCaixasPct: caixasAntes > 0 ? ((caixasAtuais - caixasAntes) / caixasAntes) * 100 : null,
  };

  return NextResponse.json({ mes, resumo, simulacao, porMes, comparativo });
}
