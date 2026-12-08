"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  STATUS_PEDIDO, LABEL_PEDIDO, formatarMoeda, formatarNumero, formatarData,
  paraInputDate, mesAtual,
} from "@/lib/format";
import Paginacao from "@/components/Paginacao";

type Pedido = {
  id: number; cliente: string; numeroPedido: string; numeroProposta: string | null;
  dataOrcamento: string | null; dataConfirmacao: string | null; dataFaturamento: string | null;
  status: string; qtdCaixas: number; valorVenda: number; observacoes: string | null; origem: string;
};

const vazio = {
  cliente: "", numeroPedido: "", numeroProposta: "", dataOrcamento: "",
  dataConfirmacao: "", dataFaturamento: "", status: "ABERTO", qtdCaixas: "",
  valorVenda: "", observacoes: "",
};

export default function PedidosPage() {
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [clientes, setClientes] = useState<string[]>([]);
  const [filtros, setFiltros] = useState({ cliente: "", status: "", mes: mesAtual() });
  const [form, setForm] = useState({ ...vazio });
  const [mostrarForm, setMostrarForm] = useState(false);
  const [editandoId, setEditandoId] = useState<number | null>(null);
  const [mensagem, setMensagem] = useState<{ tipo: string; texto: string } | null>(null);
  const [pagina, setPagina] = useState(1);
  const [porPagina, setPorPagina] = useState(10);
  const [obsCliente, setObsCliente] = useState("");
  const [obsSalvando, setObsSalvando] = useState(false);

  const carregar = useCallback(async () => {
    const params = new URLSearchParams();
    if (filtros.cliente) params.set("cliente", filtros.cliente);
    if (filtros.status) params.set("status", filtros.status);
    if (filtros.mes) params.set("mes", filtros.mes);
    const r = await fetch(`/api/pedidos?${params}`);
    const dados = await r.json();
    setPedidos(dados.pedidos ?? []);
    setClientes(dados.clientes ?? []);
  }, [filtros]);

  useEffect(() => { carregar(); }, [carregar]);
  useEffect(() => { setPagina(1); }, [filtros, porPagina]);

  const totais = useMemo(
    () => ({
      caixas: pedidos.reduce((s, p) => s + p.qtdCaixas, 0),
      valor: pedidos.reduce((s, p) => s + p.valorVenda, 0),
    }),
    [pedidos]
  );

  const pedidosPaginados = useMemo(
    () => pedidos.slice((pagina - 1) * porPagina, pagina * porPagina),
    [pedidos, pagina, porPagina]
  );

  async function carregarObs(cliente: string) {
    if (!cliente.trim()) {
      setObsCliente("");
      return;
    }
    try {
      const r = await fetch(`/api/clientes/observacoes?cliente=${encodeURIComponent(cliente.trim())}`);
      if (r.ok) setObsCliente((await r.json()).observacoes ?? "");
    } catch {
      setObsCliente("");
    }
  }

  async function salvarObs() {
    if (!form.cliente.trim() || obsSalvando) return;
    setObsSalvando(true);
    try {
      const r = await fetch("/api/clientes/observacoes", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cliente: form.cliente.trim(), observacoes: obsCliente }),
      });
      if (r.ok) setMensagem({ tipo: "sucesso", texto: "Histórico do cliente salvo!" });
      else setMensagem({ tipo: "erro", texto: "Não foi possível salvar o histórico do cliente." });
    } finally {
      setObsSalvando(false);
    }
  }

  async function salvar() {
    if (!form.cliente || !form.numeroPedido) {
      setMensagem({ tipo: "erro", texto: "Informe o cliente e o número do pedido." });
      return;
    }
    const metodo = editandoId ? "PUT" : "POST";
    const url = editandoId ? `/api/pedidos/${editandoId}` : "/api/pedidos";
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
    setMensagem({ tipo: "sucesso", texto: editandoId ? "Pedido atualizado!" : "Pedido cadastrado!" });
    setForm({ ...vazio });
    setMostrarForm(false);
    setEditandoId(null);
    carregar();
  }

  function editar(p: Pedido) {
    setEditandoId(p.id);
    setMostrarForm(true);
    carregarObs(p.cliente);
    setForm({
      cliente: p.cliente,
      numeroPedido: p.numeroPedido,
      numeroProposta: p.numeroProposta ?? "",
      dataOrcamento: paraInputDate(p.dataOrcamento),
      dataConfirmacao: paraInputDate(p.dataConfirmacao),
      dataFaturamento: paraInputDate(p.dataFaturamento),
      status: p.status,
      qtdCaixas: String(p.qtdCaixas || ""),
      valorVenda: String(p.valorVenda || ""),
      observacoes: p.observacoes ?? "",
    });
  }

  async function mudarStatus(p: Pedido, status: string) {
    await fetch(`/api/pedidos/${p.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    carregar();
  }

  async function excluir(p: Pedido) {
    if (!confirm(`Excluir o pedido ${p.numeroPedido} (${p.cliente})?`)) return;
    await fetch(`/api/pedidos/${p.id}`, { method: "DELETE" });
    carregar();
  }

  return (
    <>
      <div className="cabecalho-pagina">
        <div>
          <h1>Controle de Pedidos</h1>
          <div className="sub">Cadastre e acompanhe todos os pedidos realizados</div>
        </div>
        <button className="botao" onClick={() => { setMostrarForm(!mostrarForm); setEditandoId(null); setForm({ ...vazio }); }}>
          {mostrarForm ? "Fechar formulário" : "+ Novo pedido"}
        </button>
      </div>

      {mensagem && <div className={`mensagem ${mensagem.tipo}`}>{mensagem.texto}</div>}

      {mostrarForm && (
        <div className="painel">
          <h2>{editandoId ? "Editar pedido" : "Novo pedido"}</h2>
          <div className="form-linha">
            <label className="preencher">Empresa / Cliente *<input value={form.cliente} onChange={(e) => setForm({ ...form, cliente: e.target.value })} placeholder="Nome da empresa" /></label>
            <label>Nº do pedido *<input value={form.numeroPedido} onChange={(e) => setForm({ ...form, numeroPedido: e.target.value })} /></label>
            <label>Nº proposta/orçamento<input value={form.numeroProposta} onChange={(e) => setForm({ ...form, numeroProposta: e.target.value })} /></label>
            <label>Status
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                {STATUS_PEDIDO.map((s) => <option key={s} value={s}>{LABEL_PEDIDO[s]}</option>)}
              </select>
            </label>
            <label>Qtd. de caixas<input type="number" step="any" value={form.qtdCaixas} onChange={(e) => setForm({ ...form, qtdCaixas: e.target.value })} /></label>
            <label>Valor total (R$)<input type="number" step="any" value={form.valorVenda} onChange={(e) => setForm({ ...form, valorVenda: e.target.value })} /></label>
            <label>Data do orçamento<input type="date" value={form.dataOrcamento} onChange={(e) => setForm({ ...form, dataOrcamento: e.target.value })} /></label>
            <label>Data da confirmação<input type="date" value={form.dataConfirmacao} onChange={(e) => setForm({ ...form, dataConfirmacao: e.target.value })} /></label>
            <label>Data do faturamento<input type="date" value={form.dataFaturamento} onChange={(e) => setForm({ ...form, dataFaturamento: e.target.value })} /></label>
            <label className="preencher">Observações<input value={form.observacoes} onChange={(e) => setForm({ ...form, observacoes: e.target.value })} /></label>
          </div>
          <div className="form-linha">
            <label className="preencher">
              Observações / Histórico do cliente (CRM) — visível a todos os usuários
              <textarea
                rows={3}
                value={obsCliente}
                onChange={(e) => setObsCliente(e.target.value)}
                placeholder="Anotações de interações com este cliente: ligações, visitas, negociações..."
                onBlur={() => carregarObs(form.cliente)}
              />
            </label>
          </div>
          <div className="acoes">
            <button className="botao secundario" onClick={salvarObs} disabled={obsSalvando || !form.cliente.trim()}>
              {obsSalvando ? "Salvando..." : "Salvar histórico do cliente"}
            </button>
          </div>
          <div className="acoes">
            <button className="botao" onClick={salvar}>{editandoId ? "Salvar alterações" : "Cadastrar pedido"}</button>
            <button className="botao secundario" onClick={() => { setMostrarForm(false); setEditandoId(null); setForm({ ...vazio }); }}>Cancelar</button>
          </div>
        </div>
      )}

      <div className="painel">
        <div className="filtros">
          <label>Cliente
            <select value={filtros.cliente} onChange={(e) => setFiltros({ ...filtros, cliente: e.target.value })}>
              <option value="">Todos</option>
              {clientes.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label>Situação
            <select value={filtros.status} onChange={(e) => setFiltros({ ...filtros, status: e.target.value })}>
              <option value="">Todas</option>
              {STATUS_PEDIDO.map((s) => <option key={s} value={s}>{LABEL_PEDIDO[s]}</option>)}
            </select>
          </label>
          <label>Mês
            <input type="month" value={filtros.mes} onChange={(e) => setFiltros({ ...filtros, mes: e.target.value })} />
          </label>
          <button className="botao secundario pequeno" onClick={() => setFiltros({ cliente: "", status: "", mes: "" })}>Limpar filtros</button>
        </div>

        <div className="tabela-wrap">
          <table>
            <thead>
              <tr>
                <th>Cliente</th><th>Nº pedido</th><th>Proposta</th><th>Dt. orçamento</th>
                <th>Dt. confirmação</th><th>Dt. faturamento</th><th>Status</th>
                <th className="num">Caixas</th><th className="num">Valor</th><th>Obs.</th><th></th>
              </tr>
            </thead>
            <tbody>
              {pedidosPaginados.map((p) => (
                <tr key={p.id}>
                  <td>{p.cliente}</td>
                  <td><b>{p.numeroPedido}</b></td>
                  <td>{p.numeroProposta ?? "—"}</td>
                  <td>{formatarData(p.dataOrcamento)}</td>
                  <td>{formatarData(p.dataConfirmacao)}</td>
                  <td>{formatarData(p.dataFaturamento)}</td>
                  <td>
                    <select className="badge" value={p.status} onChange={(e) => mudarStatus(p, e.target.value)} style={{ border: "none", cursor: "pointer" }}>
                      {STATUS_PEDIDO.map((s) => <option key={s} value={s}>{LABEL_PEDIDO[s]}</option>)}
                    </select>
                  </td>
                  <td className="num">{formatarNumero(p.qtdCaixas)}</td>
                  <td className="num">{formatarMoeda(p.valorVenda)}</td>
                  <td className="quebra" style={{ maxWidth: 160 }}>{p.observacoes ?? ""}</td>
                  <td>
                    <button className="botao secundario pequeno" onClick={() => editar(p)}>Editar</button>{" "}
                    <button className="botao perigo pequeno" onClick={() => excluir(p)}>Excluir</button>
                  </td>
                </tr>
              ))}
              {pedidos.length === 0 && (
                <tr><td colSpan={11}><div className="vazio">Nenhum pedido encontrado com os filtros atuais.</div></td></tr>
              )}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={7}>TOTAL ({pedidos.length} pedidos)</td>
                <td className="num">{formatarNumero(totais.caixas)}</td>
                <td className="num">{formatarMoeda(totais.valor)}</td>
                <td colSpan={2}></td>
              </tr>
            </tfoot>
          </table>
        </div>
        <Paginacao total={pedidos.length} pagina={pagina} setPagina={setPagina} porPagina={porPagina} setPorPagina={setPorPagina} />
      </div>
    </>
  );
}
