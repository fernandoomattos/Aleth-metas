"use client";

import { useEffect, useState } from "react";
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid,
  ResponsiveContainer, Legend,
} from "recharts";
import {
  formatarMoeda, formatarNumero, formatarPercentual, mesAtual, nomeMes,
} from "@/lib/format";

type Resumo = {
  mes: string; metaCaixas: number; caixasVendidas: number; caixasFaltam: number;
  percentualAtingido: number; valorVendas: number; pedidosRealizados: number;
  pedidosFaturados: number; pedidosPendentes: number; valorFaturado: number;
  valorPendente: number; taxaComissaoAtual: number; comissaoAtual: number;
  comissaoProjetada100: number; caixasFaturadas: number; orcamentosEnviados: number;
  orcamentosConvertidos: number; diasUteisRestantes: number; caixasPorDiaUtil: number;
  precoMedioCaixa: number;
  porDia: { dia: string; caixas: number; valor: number }[];
};

type Simulacao = {
  percentual: number; caixasNecessarias: number; valorEstimadoVendas: number;
  taxa: number; comissao: number;
};

type Api = {
  resumo: Resumo;
  simulacao: Simulacao[];
  porMes: { mes: string; caixas: number; valor: number; meta: number }[];
  comparativo: {
    mesComparado: string;
    caixasAtuais: number;
    valorAtuais: number;
    caixasAnteriorAno: number;
    valorAnteriorAno: number;
    variacaoCaixasPct: number | null;
  };
};

export default function DashboardPage() {
  const [mes, setMes] = useState(mesAtual());
  const [dados, setDados] = useState<Api | null>(null);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    setCarregando(true);
    fetch(`/api/dashboard?mes=${mes}`)
      .then((r) => r.json())
      .then(setDados)
      .finally(() => setCarregando(false));
  }, [mes]);

  if (carregando && !dados) return <div className="vazio">Carregando indicadores…</div>;
  if (!dados) return null;
  const r = dados.resumo;

  const porMesNomes = dados.porMes.map((m) => ({
    ...m,
    nome: nomeMes(m.mes).replace(" / ", "/"),
  }));

  return (
    <>
      <div className="cabecalho-pagina">
        <div>
          <h1>Painel de Desempenho Mensal — {nomeMes(mes)}</h1>
          <div className="sub">Meu Comercial | Sanpack — sua performance em um só lugar</div>
        </div>
        <label className="seletor-mes">
          <span>📅</span>
          <input type="month" value={mes} onChange={(e) => setMes(e.target.value)} />
        </label>
      </div>

      <div className="painel">
        <h2>
          Evolução da meta <small>meta: {formatarNumero(r.metaCaixas)} caixas</small>
        </h2>
        <div className="resumo-topo">
          <div><span>Meta de caixas</span><b>{formatarNumero(r.metaCaixas)}</b></div>
          <div><span>Caixas vendidas</span><b>{formatarNumero(r.caixasVendidas)}</b></div>
          <div><span>Atingimento</span><b>{formatarPercentual(r.percentualAtingido)}</b></div>
          <div><span>Vendas realizadas</span><b>{formatarMoeda(r.valorVendas)}</b></div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700 }}>
          <span>{formatarPercentual(r.percentualAtingido)} da meta</span>
          <span style={{ color: "var(--texto-suave)" }}>
            {formatarNumero(r.caixasVendidas)} / {formatarNumero(r.metaCaixas)} caixas
          </span>
        </div>
        <div className="barra-meta">
          <div style={{ width: `${Math.min(100, r.percentualAtingido)}%` }} />
        </div>
        <div style={{ fontSize: 13, color: "var(--texto-suave)" }}>
          Faltam <b>{formatarNumero(r.caixasFaltam)}</b> caixas · {r.diasUteisRestantes > 0 ? (
            <>restam <b>{r.diasUteisRestantes}</b> dias úteis · vender <b>{formatarNumero(r.caixasPorDiaUtil, 1)}</b> caixas/dia útil</>
          ) : (
            "mês encerrado"
          )}
        </div>
      </div>

      <div className="grade-kpi">
        <div className="kpi roxo"><div className="rotulo">Caixas vendidas</div><div className="valor">{formatarNumero(r.caixasVendidas)}</div><div className="detalhe">de {formatarNumero(r.metaCaixas)} ({formatarPercentual(r.percentualAtingido)})</div></div>
        <div className="kpi azul"><div className="rotulo">Valor total das vendas</div><div className="valor">{formatarMoeda(r.valorVendas)}</div><div className="detalhe">ticket médio: {formatarMoeda(r.precoMedioCaixa)}/caixa</div></div>
        <div className="kpi"><div className="rotulo">Pedidos realizados</div><div className="valor">{formatarNumero(r.pedidosRealizados)}</div><div className="detalhe">no mês selecionado</div></div>
        <div className="kpi verde"><div className="rotulo">Pedidos faturados</div><div className="valor">{formatarNumero(r.pedidosFaturados)}</div><div className="detalhe">{formatarNumero(r.caixasFaturadas)} caixas faturadas</div></div>
        <div className="kpi amarelo"><div className="rotulo">Pendentes de faturamento</div><div className="valor">{formatarNumero(r.pedidosPendentes)}</div><div className="detalhe">{formatarMoeda(r.valorPendente)} aguardando</div></div>
        <div className="kpi verde"><div className="rotulo">Total faturado</div><div className="valor">{formatarMoeda(r.valorFaturado)}</div><div className="detalhe">na competência do mês</div></div>
        <div className="kpi verde"><div className="rotulo">Comissão estimada</div><div className="valor">{formatarMoeda(r.comissaoAtual)}</div><div className="detalhe">faixa atual: {formatarPercentual(r.taxaComissaoAtual, 2)}</div></div>
        <div className="kpi roxo"><div className="rotulo">Comissão projetada (100%)</div><div className="valor">{formatarMoeda(r.comissaoProjetada100)}</div><div className="detalhe">se bater a meta completa</div></div>
        <div className="kpi"><div className="rotulo">Orçamentos enviados</div><div className="valor">{formatarNumero(r.orcamentosEnviados)}</div><div className="detalhe">{r.orcamentosConvertidos} convertidos em pedido</div></div>
      </div>

      <div className="grade-2">
        <div className="painel">
          <h2>Vendas por dia <small>{nomeMes(mes)}</small></h2>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={r.porDia}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="dia" tick={{ fontSize: 11 }} interval={2} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number, n: string) => [n === "valor" ? formatarMoeda(v) : formatarNumero(v), n === "valor" ? "Valor" : "Caixas"]} />
              <Legend />
              <Bar dataKey="caixas" name="Caixas" fill="#4f46e5" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="painel">
          <h2>Últimos 6 meses <small>caixas vendidas × meta</small></h2>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={porMesNomes}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="nome" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number, n: string) => [formatarNumero(v), n === "caixas" ? "Caixas vendidas" : "Meta"]} />
              <Legend />
              <Line type="monotone" dataKey="caixas" name="Caixas vendidas" stroke="#16a34a" strokeWidth={2.5} dot={{ r: 4 }} />
              <Line type="monotone" dataKey="meta" name="Meta" stroke="#94a3b8" strokeWidth={2} strokeDasharray="6 4" dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="painel">
        <h2>
          Comparativo anual <small>{nomeMes(mes)} deste ano contra {nomeMes(dados.comparativo.mesComparado)}</small>
        </h2>
        <ResponsiveContainer width="100%" height={240}>
          <BarChart
            data={[
              {
                mes: nomeMes(dados.comparativo.mesComparado),
                "Ano anterior": dados.comparativo.caixasAnteriorAno,
                "Ano atual": dados.comparativo.caixasAtuais,
              },
            ]}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="mes" tick={{ fontSize: 12 }} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip formatter={(v: number, n: string) => [formatarNumero(v), n]} />
            <Legend />
            <Bar dataKey="Ano anterior" fill="#94a3b8" radius={[4, 4, 0, 0]} />
            <Bar dataKey="Ano atual" fill="#4f46e5" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
        <div style={{ fontSize: 14, fontWeight: 700, textAlign: "center", marginTop: 4 }}>
          {dados.comparativo.variacaoCaixasPct === null
            ? "Sem vendas registradas no mesmo mês do ano anterior para comparar."
            : `${dados.comparativo.variacaoCaixasPct >= 0 ? "+" : ""}${formatarNumero(
                dados.comparativo.variacaoCaixasPct,
                1
              )}% em caixas vendidas em relação a ${nomeMes(dados.comparativo.mesComparado)}`}
        </div>
      </div>

      <div className="painel">
        <h2>
          Simulação de comissão <small>sobre o valor das vendas, conforme faixa de atingimento da meta de caixas</small>
        </h2>
        <div className="tabela-wrap">
          <table>
            <thead>
              <tr>
                <th>Atingimento da meta</th>
                <th className="num">Caixas necessárias</th>
                <th className="num">Valor estimado de vendas</th>
                <th className="num">Comissão</th>
                <th className="num">Valor da comissão</th>
              </tr>
            </thead>
            <tbody>
              {dados.simulacao.map((s) => (
                <tr key={s.percentual}>
                  <td><b>{s.percentual}%</b></td>
                  <td className="num">{formatarNumero(s.caixasNecessarias)}</td>
                  <td className="num">{formatarMoeda(s.valorEstimadoVendas)}</td>
                  <td className="num">{formatarPercentual(s.taxa, 2)}</td>
                  <td className="num"><b>{formatarMoeda(s.comissao)}</b></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ fontSize: 12.5, color: "var(--texto-suave)", marginTop: 8 }}>
          Simulação baseada no preço médio por caixa do mês ({formatarMoeda(r.precoMedioCaixa)}). Edite as faixas em <b>Metas & Comissões</b>.
        </div>
      </div>
    </>
  );
}
