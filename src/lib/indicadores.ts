import { prisma } from "@/lib/db";
import {
  garantirFaixasPadrao,
  metaDoMes,
  valorComissao,
  taxaComissao,
  type Faixa,
} from "@/lib/comissao";

export type ResumoMes = {
  mes: string;
  metaCaixas: number;
  caixasVendidas: number;
  caixasFaltam: number;
  percentualAtingido: number;
  valorVendas: number;
  pedidosRealizados: number;
  pedidosFaturados: number;
  pedidosPendentes: number;
  valorFaturado: number;
  valorPendente: number;
  taxaComissaoAtual: number;
  comissaoAtual: number;
  comissaoProjetada100: number;
  caixasFaturadas: number;
  orcamentosEnviados: number;
  caixasOrcadas: number;
  valorOrcado: number;
  orcamentosConvertidos: number;
  taxaConversaoOrcamentos: number;
  diasUteisRestantes: number;
  caixasPorDiaUtil: number;
  precoMedioCaixa: number;
  porDia: { dia: string; caixas: number; valor: number }[];
};

export function mesDeData(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function competenciaPedido(p: {
  dataConfirmacao: Date | null;
  dataOrcamento: Date | null;
  createdAt: Date;
}): Date {
  return p.dataConfirmacao ?? p.dataOrcamento ?? p.createdAt;
}

export async function calcularResumoMes(
  mes: string,
  hoje: Date = new Date()
): Promise<{ resumo: ResumoMes; faixas: Faixa[] }> {
  const faixas = await garantirFaixasPadrao();
  const metaCaixas = await metaDoMes(mes);

  const inicio = new Date(`${mes}-01T00:00:00`);
  const [ano, m] = mes.split("-").map(Number);
  const fim = new Date(ano, m, 1);

  const pedidos = await prisma.pedido.findMany();
  const orcamentos = await prisma.orcamento.findMany();

  const vendasMes = pedidos.filter((p) => {
    if (p.status === "CANCELADO") return false;
    return mesDeData(competenciaPedido(p)) === mes;
  });

  const faturadosMes = pedidos.filter(
    (p) =>
      p.status === "FATURADO" &&
      p.dataFaturamento &&
      p.dataFaturamento >= inicio &&
      p.dataFaturamento < fim
  );

  const abertosMes = pedidos.filter(
    (p) => p.status !== "CANCELADO" && mesDeData(competenciaPedido(p)) === mes && p.status === "ABERTO"
  );

  const caixasVendidas = vendasMes.reduce((s, p) => s + p.qtdCaixas, 0);
  const valorVendas = vendasMes.reduce((s, p) => s + p.valorVenda, 0);
  const caixasFaturadas = faturadosMes.reduce((s, p) => s + p.qtdCaixas, 0);
  const valorFaturado = faturadosMes.reduce((s, p) => s + p.valorVenda, 0);
  const valorPendente = abertosMes.reduce((s, p) => s + p.valorVenda, 0);

  const percentualAtingido = metaCaixas > 0 ? (caixasVendidas / metaCaixas) * 100 : 0;
  const caixasFaltam = Math.max(0, metaCaixas - caixasVendidas);

  const { taxa, valor: comissaoAtual } = valorComissao(valorVendas, percentualAtingido, faixas);

  const precoMedioCaixa = caixasVendidas > 0 ? valorVendas / caixasVendidas : 0;
  const valorSe100 = precoMedioCaixa > 0 ? metaCaixas * precoMedioCaixa : valorVendas;
  const taxa100 = taxaComissao(faixas, 100);
  const comissaoProjetada100 = (valorSe100 * taxa100) / 100;

  const orcamentosMes = orcamentos.filter((o) => mesDeData(o.dataEnvio) === mes);
  const convertidos = orcamentosMes.filter((o) => o.status === "CONVERTIDO");

  const diasNoMes = new Date(ano, m, 0).getDate();
  const porDiaMap = new Map<number, { caixas: number; valor: number }>();
  for (const p of vendasMes) {
    const d = competenciaPedido(p);
    const dia = d.getDate();
    const atual = porDiaMap.get(dia) ?? { caixas: 0, valor: 0 };
    atual.caixas += p.qtdCaixas;
    atual.valor += p.valorVenda;
    porDiaMap.set(dia, atual);
  }
  const porDia: ResumoMes["porDia"] = [];
  for (let dia = 1; dia <= diasNoMes; dia++) {
    const item = porDiaMap.get(dia) ?? { caixas: 0, valor: 0 };
    porDia.push({ dia: String(dia).padStart(2, "0"), ...item });
  }

  const ultimoDia = new Date(ano, m, 0).getDate();
  const noMesCorrente = hoje.getFullYear() === ano && hoje.getMonth() + 1 === m;
  const diaReferencia = noMesCorrente ? hoje.getDate() : ultimoDia;
  let diasUteisRestantes = 0;
  for (let dia = diaReferencia; dia <= ultimoDia; dia++) {
    const wd = new Date(ano, m - 1, dia).getDay();
    if (wd !== 0 && wd !== 6) diasUteisRestantes++;
  }

  const resumo: ResumoMes = {
    mes,
    metaCaixas,
    caixasVendidas,
    caixasFaltam,
    percentualAtingido,
    valorVendas,
    pedidosRealizados: vendasMes.length,
    pedidosFaturados: faturadosMes.length,
    pedidosPendentes: abertosMes.length,
    valorFaturado,
    valorPendente,
    taxaComissaoAtual: taxa,
    comissaoAtual,
    comissaoProjetada100,
    caixasFaturadas,
    orcamentosEnviados: orcamentosMes.length,
    caixasOrcadas: orcamentosMes.reduce((s, o) => s + o.qtdCaixas, 0),
    valorOrcado: orcamentosMes.reduce((s, o) => s + o.valorTotal, 0),
    orcamentosConvertidos: convertidos.length,
    taxaConversaoOrcamentos:
      orcamentosMes.length > 0 ? (convertidos.length / orcamentosMes.length) * 100 : 0,
    diasUteisRestantes,
    caixasPorDiaUtil: diasUteisRestantes > 0 ? caixasFaltam / diasUteisRestantes : caixasFaltam,
    precoMedioCaixa,
    porDia,
  };

  return { resumo, faixas };
}

export async function resumoPorMes(meses: string[]) {
  const resultados: ResumoMes[] = [];
  for (const mes of meses) {
    const { resumo } = await calcularResumoMes(mes);
    resultados.push(resumo);
  }
  return resultados;
}
