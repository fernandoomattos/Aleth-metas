"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  STATUS_ORCAMENTO, LABEL_ORCAMENTO, formatarMoeda, formatarNumero, formatarData,
  paraInputDate, mesAtual,
} from "@/lib/format";
import Paginacao from "@/components/Paginacao";

type Orcamento = {
  id: number; empresa: string; numeroProposta: string; dataEnvio: string;
  qtdCaixas: number; valorTotal: number; status: string;
  dataAprovacao: string | null; observacoes: string | null;
};

const vazio = {
  empresa: "", numeroProposta: "", dataEnvio: "", qtdCaixas: "",
  valorTotal: "", status: "ENVIADO", dataAprovacao: "", observacoes: "",
};

export default function OrcamentosPage() {
  const [orcamentos, setOrcamentos] = useState<Orcamento[]>([]);
  const [filtros, setFiltros] = useState({ status: "", mes: mesAtual() });
  const [form, setForm] = useState({ ...vazio });
  const [mostrarForm, setMostrarForm] = useState(false);
  const [editandoId, setEditandoId] = useState<number | null>(null);
  const [mensagem, setMensagem] = useState<{ tipo: string; texto: string } | null>(null);
  const [pagina, setPagina] = useState(1);
  const [porPagina, setPorPagina] = useState(10);

  const carregar = useCallback(async () => {
    const params = new URLSearchParams();
    if (filtros.status) params.set("status", filtros.status);
    if (filtros.mes) params.set("mes", filtros.mes);
    const r = await fetch(`/api/orcamentos?${params}`);
    const dados = await r.json();
    setOrcamentos(dados.orcamentos ?? []);
  }, [filtros]);

  useEffect(() => { carregar(); }, [carregar]);
  useEffect(() => { setPagina(1); }, [filtros, porPagina]);

  const totais = useMemo(() => {
    const enviados = orcamentos.length;
    const convertidos = orcamentos.filter((o) => o.status === "CONVERTIDO").length;
    return {
      enviados,
      convertidos,
      caixas: orcamentos.reduce((s, o) => s + o.qtdCaixas, 0),
      valor: orcamentos.reduce((s, o) => s + o.valorTotal, 0),
      conversao: enviados > 0 ? (convertidos / enviados) * 100 : 0,
    };
  }, [orcamentos]);

  const orcamentosPaginados = useMemo(
    () => orcamentos.slice((pagina - 1) * porPagina, pagina * porPagina),
    [orcamentos, pagina, porPagina]
  );

  async function salvar() {
    if (!form.empresa || !form.numeroProposta) {
      setMensagem({ tipo: "erro", texto: "Informe a empresa e o número da proposta." });
      return;
    }
    const metodo = editandoId ? "PUT" : "POST";
    const url = editandoId ? `/api/orcamentos/${editandoId}` : "/api/orcamentos";
    const r = await fetch(url, {
      method: metodo,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const dados = await r.json();
    if (!r.ok) {
      setMensagem({ tipo: "erro", texto: dados.erro ?? "Erro ao salvar." });
      return;
    }
    setMensagem({ tipo: "sucesso", texto: editandoId ? "Orçamento atualizado!" : "Orçamento cadastrado!" });
    setForm({ ...vazio });
    setMostrarForm(false);
    setEditandoId(null);
    carregar();
  }

  function editar(o: Orcamento) {
    setEditandoId(o.id);
    setMostrarForm(true);
    setForm({
      empresa: o.empresa,
      numeroProposta: o.numeroProposta,
      dataEnvio: paraInputDate(o.dataEnvio),
      qtdCaixas: String(o.qtdCaixas || ""),
      valorTotal: String(o.valorTotal || ""),
      status: o.status,
      dataAprovacao: paraInputDate(o.dataAprovacao),
      observacoes: o.observacoes ?? "",
    });
  }

  async function mudarStatus(o: Orcamento, status: string) {
    await fetch(`/api/orcamentos/${o.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    carregar();
  }

  async function excluir(o: Orcamento) {
    if (!confirm(`Excluir a proposta ${o.numeroProposta} (${o.empresa})?`)) return;
    await fetch(`/api/orcamentos/${o.id}`, { method: "DELETE" });
    carregar();
  }

  return (
    <>
      <div className="cabecalho-pagina">
        <div>
          <h1>Controle de Orçamentos</h1>
          <div className="sub">Acompanhe todas as propostas enviadas, inclusive as que não viraram pedido</div>
        </div>
        <button className="botao" onClick={() => { setMostrarForm(!mostrarForm); setEditandoId(null); setForm({ ...vazio }); }}>
          {mostrarForm ? "Fechar formulário" : "+ Novo orçamento"}
        </button>
      </div>

      {mensagem && <div className={`mensagem ${mensagem.tipo}`}>{mensagem.texto}</div>}

      <div className="grade-kpi">
        <div className="kpi azul"><div className="rotulo">Orçamentos enviados</div><div className="valor">{formatarNumero(totais.enviados)}</div><div className="detalhe">no período filtrado</div></div>
        <div className="kpi"><div className="rotulo">Caixas orçadas</div><div className="valor">{formatarNumero(totais.caixas)}</div></div>
        <div className="kpi roxo"><div className="rotulo">Valor total apresentado</div><div className="valor">{formatarMoeda(totais.valor)}</div></div>
        <div className="kpi verde"><div className="rotulo">Convertidos em pedido</div><div className="valor">{formatarNumero(totais.convertidos)}</div><div className="detalhe">conversão: {formatarNumero(totais.conversao, 1)}%</div></div>
      </div>

      {mostrarForm && (
        <div className="painel">
          <h2>{editandoId ? "Editar orçamento" : "Novo orçamento"}</h2>
          <div className="form-linha">
            <label>Empresa / Cliente *<input value={form.empresa} onChange={(e) => setForm({ ...form, empresa: e.target.value })} /></label>
            <label>Nº da proposta *<input value={form.numeroProposta} onChange={(e) => setForm({ ...form, numeroProposta: e.target.value })} /></label>
            <label>Data de envio<input type="date" value={form.dataEnvio} onChange={(e) => setForm({ ...form, dataEnvio: e.target.value })} /></label>
            <label>Qtd. de caixas orçadas<input type="number" step="any" value={form.qtdCaixas} onChange={(e) => setForm({ ...form, qtdCaixas: e.target.value })} /></label>
            <label>Valor total (R$)<input type="number" step="any" value={form.valorTotal} onChange={(e) => setForm({ ...form, valorTotal: e.target.value })} /></label>
            <label>Status
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                {STATUS_ORCAMENTO.map((s) => <option key={s} value={s}>{LABEL_ORCAMENTO[s]}</option>)}
              </select>
            </label>
            <label>Data de aprovação<input type="date" value={form.dataAprovacao} onChange={(e) => setForm({ ...form, dataAprovacao: e.target.value })} /></label>
            <label className="preencher">Observações<input value={form.observacoes} onChange={(e) => setForm({ ...form, observacoes: e.target.value })} /></label>
          </div>
          <div className="acoes">
            <button className="botao" onClick={salvar}>{editandoId ? "Salvar alterações" : "Cadastrar orçamento"}</button>
            <button className="botao secundario" onClick={() => { setMostrarForm(false); setEditandoId(null); setForm({ ...vazio }); }}>Cancelar</button>
          </div>
        </div>
      )}

      <div className="painel">
        <div className="filtros">
          <label>Status
            <select value={filtros.status} onChange={(e) => setFiltros({ ...filtros, status: e.target.value })}>
              <option value="">Todos</option>
              {STATUS_ORCAMENTO.map((s) => <option key={s} value={s}>{LABEL_ORCAMENTO[s]}</option>)}
            </select>
          </label>
          <label>Mês de envio
            <input type="month" value={filtros.mes} onChange={(e) => setFiltros({ ...filtros, mes: e.target.value })} />
          </label>
          <button className="botao secundario pequeno" onClick={() => setFiltros({ status: "", mes: "" })}>Limpar filtros</button>
        </div>

        <div className="tabela-wrap">
          <table>
            <thead>
              <tr>
                <th>Empresa</th><th>Nº proposta</th><th>Data de envio</th>
                <th className="num">Caixas</th><th className="num">Valor total</th>
                <th>Status</th><th>Dt. aprovação</th><th>Obs.</th><th></th>
              </tr>
            </thead>
            <tbody>
              {orcamentosPaginados.map((o) => (
                <tr key={o.id}>
                  <td>{o.empresa}</td>
                  <td><b>{o.numeroProposta}</b></td>
                  <td>{formatarData(o.dataEnvio)}</td>
                  <td className="num">{formatarNumero(o.qtdCaixas)}</td>
                  <td className="num">{formatarMoeda(o.valorTotal)}</td>
                  <td>
                    <select className="badge" value={o.status} onChange={(e) => mudarStatus(o, e.target.value)} style={{ border: "none", cursor: "pointer" }}>
                      {STATUS_ORCAMENTO.map((s) => <option key={s} value={s}>{LABEL_ORCAMENTO[s]}</option>)}
                    </select>
                  </td>
                  <td>{formatarData(o.dataAprovacao)}</td>
                  <td className="quebra" style={{ maxWidth: 160 }}>{o.observacoes ?? ""}</td>
                  <td>
                    <button className="botao secundario pequeno" onClick={() => editar(o)}>Editar</button>{" "}
                    <button className="botao perigo pequeno" onClick={() => excluir(o)}>Excluir</button>
                  </td>
                </tr>
              ))}
              {orcamentos.length === 0 && (
                <tr><td colSpan={9}><div className="vazio">Nenhum orçamento encontrado com os filtros atuais.</div></td></tr>
              )}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={3}>TOTAL ({orcamentos.length} orçamentos)</td>
                <td className="num">{formatarNumero(totais.caixas)}</td>
                <td className="num">{formatarMoeda(totais.valor)}</td>
                <td colSpan={4}></td>
              </tr>
            </tfoot>
          </table>
        </div>
        <Paginacao total={orcamentos.length} pagina={pagina} setPagina={setPagina} porPagina={porPagina} setPorPagina={setPorPagina} />
      </div>
    </>
  );
}
