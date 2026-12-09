"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { formatarMoeda, formatarNumero, formatarData, mesAtual, nomeMes } from "@/lib/format";
import Paginacao from "@/components/Paginacao";

type Pedido = {
  id: number; cliente: string; numeroPedido: string; dataFaturamento: string | null;
  qtdCaixas: number; valorVenda: number; dataConfirmacao: string | null;
};

export default function FaturamentosPage() {
  const [mes, setMes] = useState(mesAtual());
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [pagina, setPagina] = useState(1);
  const [porPagina, setPorPagina] = useState(10);

  const carregar = useCallback(async () => {
    setCarregando(true);
    const r = await fetch(`/api/pedidos?mes=${mes}&status=FATURADO`);
    const dados = await r.json();
    setPedidos((dados.pedidos ?? []).filter((p: Pedido) => p.dataFaturamento));
    setCarregando(false);
  }, [mes]);

  useEffect(() => { carregar(); }, [carregar]);
  useEffect(() => { setPagina(1); }, [mes, porPagina]);

  const totais = useMemo(
    () => ({
      caixas: pedidos.reduce((s, p) => s + p.qtdCaixas, 0),
      valor: pedidos.reduce((s, p) => s + p.valorVenda, 0),
      pendentesValor: 0,
    }),
    [pedidos]
  );

  const pendentes = useMemo(() => {
    return pedidos.filter((p) => !p.dataFaturamento).length;
  }, [pedidos]);

  const pedidosOrdenados = useMemo(
    () =>
      pedidos
        .slice()
        .sort((a, b) => (a.dataFaturamento ?? "").localeCompare(b.dataFaturamento ?? "")),
    [pedidos]
  );

  const pedidosPaginados = useMemo(
    () => pedidosOrdenados.slice((pagina - 1) * porPagina, pagina * porPagina),
    [pedidosOrdenados, pagina, porPagina]
  );

  return (
    <>
      <div className="cabecalho-pagina">
        <div>
          <h1>Controle de Faturamento</h1>
          <div className="sub">Somente pedidos efetivamente faturados — não duplica com as vendas confirmadas</div>
        </div>
        <label className="seletor-mes">
          <span>📅</span>
          <input type="month" value={mes} onChange={(e) => setMes(e.target.value)} />
        </label>
      </div>

      <div className="grade-kpi">
        <div className="kpi verde"><div className="rotulo">Total faturado no mês</div><div className="valor">{formatarMoeda(totais.valor)}</div><div className="detalhe">{nomeMes(mes)}</div></div>
        <div className="kpi roxo"><div className="rotulo">Caixas faturadas</div><div className="valor">{formatarNumero(totais.caixas)}</div><div className="detalhe">{pedidos.length} pedidos faturados</div></div>
        <div className="kpi amarelo"><div className="rotulo">Pendentes de faturamento</div><div className="valor">{pendentes}</div><div className="detalhe">marque o status em Pedidos</div></div>
      </div>

      <div className="painel">
        <h2>Pedidos faturados <small>{nomeMes(mes)}</small></h2>
        <div className="tabela-wrap">
          <table>
            <thead>
              <tr>
                <th>Cliente</th><th>Nº pedido</th><th>Data do faturamento</th>
                <th className="num">Caixas faturadas</th><th className="num">Valor faturado</th>
              </tr>
            </thead>
            <tbody>
              {pedidosPaginados.map((p) => (
                  <tr key={p.id}>
                    <td>{p.cliente}</td>
                    <td><b>{p.numeroPedido}</b></td>
                    <td>{formatarData(p.dataFaturamento)}</td>
                    <td className="num">{formatarNumero(p.qtdCaixas)}</td>
                    <td className="num">{formatarMoeda(p.valorVenda)}</td>
                  </tr>
                ))}
              {pedidos.length === 0 && !carregando && (
                <tr><td colSpan={5}><div className="vazio">Nenhum pedido faturado neste mês.</div></td></tr>
              )}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={3}>TOTAL FATURADO NO MÊS</td>
                <td className="num">{formatarNumero(totais.caixas)}</td>
                <td className="num">{formatarMoeda(totais.valor)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
        <Paginacao total={pedidos.length} pagina={pagina} setPagina={setPagina} porPagina={porPagina} setPorPagina={setPorPagina} />
      </div>
    </>
  );
}
