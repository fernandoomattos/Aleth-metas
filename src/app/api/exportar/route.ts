import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { prisma } from "@/lib/db";
import { calcularResumoMes, competenciaPedido, mesDeData } from "@/lib/indicadores";
import { mesAtual, LABEL_PEDIDO, LABEL_ORCAMENTO } from "@/lib/format";
import { respostaSeBloqueado } from "@/lib/licenca";

export const dynamic = "force-dynamic";

function dataTexto(d: Date | null): string {
  if (!d) return "";
  return d.toLocaleDateString("pt-BR");
}

export async function GET(req: NextRequest) {
  const licencaSuspensa = await respostaSeBloqueado();
  if (licencaSuspensa) return licencaSuspensa;
  const mes = req.nextUrl.searchParams.get("mes") || mesAtual();
  const { resumo } = await calcularResumoMes(mes);

  const pedidos = await prisma.pedido.findMany({
    orderBy: [{ createdAt: "asc" }],
  });
  const orcamentos = await prisma.orcamento.findMany({
    orderBy: [{ dataEnvio: "asc" }],
  });

  const doMes = (d: Date | null) => (d ? mesDeData(d) === mes : false);

  const abaPedidos = pedidos
    .filter((p) => p.status !== "CANCELADO" && doMes(competenciaPedido(p)))
    .map((p) => ({
      Cliente: p.cliente,
      "Nº Pedido": p.numeroPedido,
      "Nº Proposta": p.numeroProposta ?? "",
      "Data Orçamento": dataTexto(p.dataOrcamento),
      "Data Confirmação": dataTexto(p.dataConfirmacao),
      "Data Faturamento": dataTexto(p.dataFaturamento),
      Status: LABEL_PEDIDO[p.status] ?? p.status,
      "Qtd Caixas": p.qtdCaixas,
      "Valor Venda": p.valorVenda,
      Origem: p.origem,
      Observações: p.observacoes ?? "",
    }));

  const abaFaturamentos = pedidos
    .filter((p) => p.status === "FATURADO" && doMes(p.dataFaturamento))
    .map((p) => ({
      Cliente: p.cliente,
      "Nº Pedido": p.numeroPedido,
      "Data Faturamento": dataTexto(p.dataFaturamento),
      "Caixas Faturadas": p.qtdCaixas,
      "Valor Faturado": p.valorVenda,
    }));

  const abaOrcamentos = orcamentos
    .filter((o) => doMes(o.dataEnvio))
    .map((o) => ({
      Empresa: o.empresa,
      "Nº Proposta": o.numeroProposta,
      "Data Envio": dataTexto(o.dataEnvio),
      "Qtd Caixas": o.qtdCaixas,
      "Valor Total": o.valorTotal,
      Status: LABEL_ORCAMENTO[o.status] ?? o.status,
      "Data Aprovação": dataTexto(o.dataAprovacao),
      Observações: o.observacoes ?? "",
    }));

  const abaResumo = [
    { Indicador: "Mês", Valor: mes },
    { Indicador: "Meta mensal (caixas)", Valor: resumo.metaCaixas },
    { Indicador: "Caixas vendidas", Valor: resumo.caixasVendidas },
    { Indicador: "Percentual de atingimento (%)", Valor: Number(resumo.percentualAtingido.toFixed(2)) },
    { Indicador: "Valor total das vendas", Valor: resumo.valorVendas },
    { Indicador: "Pedidos realizados", Valor: resumo.pedidosRealizados },
    { Indicador: "Pedidos faturados", Valor: resumo.pedidosFaturados },
    { Indicador: "Caixas faturadas", Valor: resumo.caixasFaturadas },
    { Indicador: "Total faturado", Valor: resumo.valorFaturado },
    { Indicador: "Pendente de faturamento", Valor: resumo.valorPendente },
    { Indicador: "Orçamentos enviados", Valor: resumo.orcamentosEnviados },
    { Indicador: "Valor orçado", Valor: resumo.valorOrcado },
    { Indicador: "Orçamentos convertidos", Valor: resumo.orcamentosConvertidos },
    { Indicador: "Conversão de orçamentos (%)", Valor: Number(resumo.taxaConversaoOrcamentos.toFixed(2)) },
    { Indicador: "Taxa de comissão (%)", Valor: resumo.taxaComissaoAtual },
    { Indicador: "Comissão calculada", Valor: resumo.comissaoAtual },
    { Indicador: "Comissão projetada (100% da meta)", Valor: resumo.comissaoProjetada100 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(abaResumo), "Resumo do Mês");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(abaPedidos), "Pedidos");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(abaFaturamentos), "Faturamentos");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(abaOrcamentos), "Orçamentos");

  const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="sanpack-relatorio-${mes}.xlsx"`,
    },
  });
}
