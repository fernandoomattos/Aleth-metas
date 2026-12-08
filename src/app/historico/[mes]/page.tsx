"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { formatarMoeda, formatarNumero, formatarPercentual, nomeMes } from "@/lib/format";

type Resumo = {
  mes: string; metaCaixas: number; caixasVendidas: number; caixasFaltam: number;
  percentualAtingido: number; valorVendas: number; pedidosRealizados: number;
  pedidosFaturados: number; valorFaturado: number; valorPendente: number;
  caixasFaturadas: number; orcamentosEnviados: number; orcamentosConvertidos: number;
  taxaConversaoOrcamentos: number; taxaComissaoAtual: number; comissaoAtual: number;
  comissaoProjetada100: number;
};

export default function RelatorioMensalPage() {
  const params = useParams();
  const mes = String(params.mes ?? "");
  const [resumo, setResumo] = useState<Resumo | null>(null);

  useEffect(() => {
    if (!mes) return;
    fetch(`/api/historico?mes=${mes}`)
      .then((r) => r.json())
      .then((d) => setResumo(d.resumo));
  }, [mes]);

  if (!resumo) return <div className="vazio">Carregando relatório…</div>;

  const linhas: [string, string][] = [
    ["Meta mensal (caixas)", formatarNumero(resumo.metaCaixas)],
    ["Total de caixas vendidas", formatarNumero(resumo.caixasVendidas)],
    ["Percentual de atingimento", formatarPercentual(resumo.percentualAtingido)],
    ["Valor total das vendas", formatarMoeda(resumo.valorVendas)],
    ["Pedidos realizados", formatarNumero(resumo.pedidosRealizados)],
    ["Pedidos faturados", formatarNumero(resumo.pedidosFaturados)],
    ["Total faturado", formatarMoeda(resumo.valorFaturado)],
    ["Pendente de faturamento", formatarMoeda(resumo.valorPendente)],
    ["Orçamentos enviados", formatarNumero(resumo.orcamentosEnviados)],
    ["Orçamentos convertidos em pedidos", formatarNumero(resumo.orcamentosConvertidos)],
    ["Conversão de orçamentos", formatarPercentual(resumo.taxaConversaoOrcamentos)],
    ["Taxa de comissão aplicada", formatarPercentual(resumo.taxaComissaoAtual, 2)],
    ["Comissão calculada", formatarMoeda(resumo.comissaoAtual)],
    ["Comissão projetada (100% da meta)", formatarMoeda(resumo.comissaoProjetada100)],
  ];

  return (
    <>
      <div className="cabecalho-pagina">
        <div>
          <h1>Relatório mensal — {nomeMes(resumo.mes)}</h1>
          <div className="sub">Consolidado do mês</div>
        </div>
        <a className="botao secundario" href={`/api/exportar?mes=${resumo.mes}`}>⬇️ Exportar Excel</a>
      </div>

      <div className="painel">
        <div className="tabela-wrap">
          <table>
            <tbody>
              {linhas.map(([rotulo, valor]) => (
                <tr key={rotulo}>
                  <td style={{ fontWeight: 600, width: "60%" }}>{rotulo}</td>
                  <td className="num"><b>{valor}</b></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
