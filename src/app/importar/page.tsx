"use client";

import { useState } from "react";
import { formatarMoeda, formatarNumero } from "@/lib/format";

type Linha = {
  cliente: string; numeroPedido: string; numeroProposta: string | null;
  dataEmissao: string | null; qtdCaixas: number; valor: number;
  duplicado: boolean; aviso?: string;
};

type Preview = {
  arquivo: string; tipo: string; totalLinhas: number; duplicados: number;
  totalCaixas: number; totalValor: number; linhas: Linha[]; avisos?: string[];
};

export default function ImportarPage() {
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [mensagem, setMensagem] = useState<{ tipo: string; texto: string } | null>(null);
  const [excluidos, setExcluidos] = useState<Set<number>>(new Set());

  async function enviar() {
    if (!arquivo) return;
    setCarregando(true);
    setMensagem(null);
    setPreview(null);
    setExcluidos(new Set());
    try {
      const fd = new FormData();
      fd.append("arquivo", arquivo);
      const r = await fetch("/api/importar/preview", { method: "POST", body: fd });
      const dados = await r.json();
      if (!r.ok) {
        setMensagem({ tipo: "erro", texto: dados.erro ?? "Erro ao ler o arquivo." });
      } else {
        setPreview(dados);
      }
    } finally {
      setCarregando(false);
    }
  }

  function alternarLinha(i: number) {
    setExcluidos((atual) => {
      const novo = new Set(atual);
      if (novo.has(i)) novo.delete(i);
      else novo.add(i);
      return novo;
    });
  }

  async function confirmar() {
    if (!preview) return;
    const linhas = preview.linhas
      .filter((_, i) => !excluidos.has(i))
      .map(({ duplicado, ...resto }) => ({ ...resto, duplicado }));
    setCarregando(true);
    try {
      const r = await fetch("/api/importar/confirmar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ linhas, arquivo: preview.arquivo }),
      });
      const dados = await r.json();
      if (!r.ok) {
        setMensagem({ tipo: "erro", texto: dados.erro ?? "Erro na importação." });
      } else {
        setMensagem({
          tipo: "sucesso",
          texto: `Importação concluída: ${dados.importados} pedidos importados, ${dados.ignorados} ignorados (duplicados/inválidos).${dados.erros?.length ? " Veja detalhes abaixo." : ""}`,
        });
        setPreview(null);
        setArquivo(null);
      }
    } finally {
      setCarregando(false);
    }
  }

  const ativos = preview ? preview.linhas.filter((_, i) => !excluidos.has(i) && !preview.linhas[i].duplicado) : [];
  const caixasAtivas = ativos.reduce((s, l) => s + l.qtdCaixas, 0);
  const valorAtivo = ativos.reduce((s, l) => s + l.valor, 0);

  return (
    <>
      <div className="cabecalho-pagina">
        <div>
          <h1>Importar relatórios de vendas</h1>
          <div className="sub">Envie o relatório diário da Sanpack (PDF ou Excel) — confira tudo antes de confirmar</div>
        </div>
      </div>

      {mensagem && <div className={`mensagem ${mensagem.tipo}`}>{mensagem.texto}</div>}

      <div className="painel">
        <h2>1. Escolha o arquivo</h2>
        <div className="filtros">
          <input type="file" accept=".pdf,.xlsx,.xls,.csv" onChange={(e) => setArquivo(e.target.files?.[0] ?? null)} />
          <button className="botao" onClick={enviar} disabled={!arquivo || carregando}>
            {carregando ? "Lendo arquivo…" : "Ler relatório"}
          </button>
        </div>
        <div style={{ fontSize: 12.5, color: "var(--texto-suave)" }}>
          O sistema lê o arquivo, identifica pedidos, clientes, datas, caixas e valores, e marca pedidos já importados para não duplicar.
        </div>
      </div>

      {preview && (
        <div className="painel">
          <h2>
            2. Confira os dados antes de importar
            <small>{preview.arquivo} · {preview.totalLinhas} linhas lidas · {preview.duplicados} duplicadas</small>
          </h2>

          {preview.avisos?.map((a, i) => <div key={i} className="mensagem info">{a}</div>)}

          <div className="grade-kpi">
            <div className="kpi verde"><div className="rotulo">Serão importados</div><div className="valor">{ativos.length}</div><div className="detalhe">pedidos novos</div></div>
            <div className="kpi roxo"><div className="rotulo">Caixas a importar</div><div className="valor">{formatarNumero(caixasAtivas)}</div></div>
            <div className="kpi azul"><div className="rotulo">Valor a importar</div><div className="valor">{formatarMoeda(valorAtivo)}</div></div>
            <div className="kpi vermelho"><div className="rotulo">Duplicados (ignorados)</div><div className="valor">{preview.duplicados}</div><div className="detalhe">já existem no sistema</div></div>
          </div>

          <div className="tabela-wrap">
            <table>
              <thead>
                <tr>
                  <th>Incluir</th><th>Cliente</th><th>Nº pedido</th><th>Data emissão</th>
                  <th className="num">Caixas</th><th className="num">Valor</th><th>Situação</th>
                </tr>
              </thead>
              <tbody>
                {preview.linhas.map((l, i) => (
                  <tr key={i} style={{ opacity: excluidos.has(i) || l.duplicado ? 0.5 : 1 }}>
                    <td>
                      <input type="checkbox" checked={!excluidos.has(i) && !l.duplicado} disabled={l.duplicado} onChange={() => alternarLinha(i)} />
                    </td>
                    <td>{l.cliente || "—"}</td>
                    <td><b>{l.numeroPedido || "—"}</b></td>
                    <td>{l.dataEmissao ? new Date(l.dataEmissao).toLocaleDateString("pt-BR") : "—"}</td>
                    <td className="num">{formatarNumero(l.qtdCaixas)}</td>
                    <td className="num">{formatarMoeda(l.valor)}</td>
                    <td>
                      {l.duplicado ? (
                        <span className="badge duplicado">Duplicado</span>
                      ) : l.aviso ? (
                        <span className="badge AGUARDANDO">{l.aviso}</span>
                      ) : (
                        <span className="badge ok">Pronto</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="acoes">
            <button className="botao" onClick={confirmar} disabled={carregando || ativos.length === 0}>
              {carregando ? "Importando…" : `Confirmar importação (${ativos.length} pedidos)`}
            </button>
            <button className="botao secundario" onClick={() => { setPreview(null); setArquivo(null); }}>Cancelar</button>
          </div>
        </div>
      )}
    </>
  );
}
