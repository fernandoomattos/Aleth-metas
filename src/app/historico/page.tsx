"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { formatarMoeda, formatarNumero, formatarPercentual, nomeMes } from "@/lib/format";

type Resumo = {
  mes: string; metaCaixas: number; caixasVendidas: number; percentualAtingido: number;
  valorVendas: number; valorFaturado: number; orcamentosEnviados: number;
  orcamentosConvertidos: number; taxaConversaoOrcamentos: number;
  taxaComissaoAtual: number; comissaoAtual: number;
};

export default function HistoricoPage() {
  const [historico, setHistorico] = useState<Resumo[]>([]);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    fetch("/api/historico")
      .then((r) => r.json())
      .then((d) => setHistorico(d.historico ?? []))
      .finally(() => setCarregando(false));
  }, []);

  return (
    <>
      <div className="cabecalho-pagina">
        <div>
          <h1>Histórico & Relatórios</h1>
          <div className="sub">Resultados mês a mês · exporte para Excel</div>
        </div>
      </div>

      <div className="painel">
        <h2>Resumo por mês <small>clique em &quot;Relatório&quot; para abrir o detalhe do mês</small></h2>
        <div className="tabela-wrap">
          <table>
            <thead>
              <tr>
                <th>Mês</th>
                <th className="num">Meta (caixas)</th>
                <th className="num">Caixas vendidas</th>
                <th className="num">Atingimento</th>
                <th className="num">Vendas</th>
                <th className="num">Faturado</th>
                <th className="num">Orçamentos</th>
                <th className="num">Conversão</th>
                <th className="num">Comissão</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {historico.map((r) => (
                <tr key={r.mes}>
                  <td><b>{nomeMes(r.mes)}</b></td>
                  <td className="num">{formatarNumero(r.metaCaixas)}</td>
                  <td className="num">{formatarNumero(r.caixasVendidas)}</td>
                  <td className="num">{formatarPercentual(r.percentualAtingido)}</td>
                  <td className="num">{formatarMoeda(r.valorVendas)}</td>
                  <td className="num">{formatarMoeda(r.valorFaturado)}</td>
                  <td className="num">{r.orcamentosEnviados} ({formatarNumero(r.orcamentosConvertidos)} conv.)</td>
                  <td className="num">{formatarPercentual(r.taxaConversaoOrcamentos)}</td>
                  <td className="num">{formatarMoeda(r.comissaoAtual)}</td>
                  <td>
                    <Link className="botao secundario pequeno" href={`/historico/${r.mes}`}>Relatório</Link>{" "}
                    <a className="botao secundario pequeno" href={`/api/exportar?mes=${r.mes}`}>Excel</a>
                  </td>
                </tr>
              ))}
              {historico.length === 0 && !carregando && (
                <tr><td colSpan={10}><div className="vazio">Nenhum histórico ainda. Comece cadastrando pedidos ou importando relatórios.</div></td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="painel">
        <h2>Exportar mês específico</h2>
        <div className="filtros">
          <a className="botao secundario" href={`/api/exportar`}>Baixar Excel do mês atual</a>
        </div>
      </div>
    </>
  );
}
