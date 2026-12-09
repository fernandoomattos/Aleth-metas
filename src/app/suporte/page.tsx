"use client";

import { useEffect, useState } from "react";

type ResultadoConsulta = {
  tipo: "consulta";
  totalLinhas: number;
  exibindo: number;
  colunas: string[];
  linhas: Record<string, unknown>[];
};

type Resultado = ResultadoConsulta | { tipo: "alteracao"; alterados: number; aviso?: string } | null;

const EXEMPLOS = [
  "SELECT * FROM Pedido ORDER BY id DESC LIMIT 20",
  "SELECT status, COUNT(*) AS pedidos, SUM(qtdCaixas) AS caixas, SUM(valorVenda) AS valor FROM Pedido GROUP BY status",
  "SELECT * FROM Usuario",
];

export default function SuportePage() {
  const [sql, setSql] = useState("SELECT * FROM Pedido ORDER BY id DESC LIMIT 20");
  const [resultado, setResultado] = useState<Resultado>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [executando, setExecutando] = useState(false);
  const [bloqueado, setBloqueado] = useState(false);

  useEffect(() => {
    fetch("/api/auth/sessao").then(async (r) => {
      if (r.ok) {
        const dados = await r.json();
        if (dados.papel !== "SUPORTE") setBloqueado(true);
      }
    });
  }, []);

  async function executar() {
    setExecutando(true);
    setErro(null);
    setResultado(null);
    try {
      const r = await fetch("/api/suporte/sql", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sql }),
      });
      const dados = await r.json();
      if (!r.ok) {
        setErro(dados.erro ?? "Erro ao executar o comando.");
        return;
      }
      setResultado(dados);
    } finally {
      setExecutando(false);
    }
  }

  if (bloqueado) {
    return <div className="mensagem erro">O console SQL é exclusivo do usuário Suporte.</div>;
  }

  return (
    <>
      <div className="cabecalho-pagina">
        <div>
          <h1>Consulta e Alteração — SQL</h1>
          <div className="sub">Acesso direto aos registros do banco de dados (uso do Suporte)</div>
        </div>
      </div>

      {erro && <div className="mensagem erro">{erro}</div>}

      <div className="painel">
        <h2>Comando SQL <small>SELECT consulta · INSERT/UPDATE/DELETE altera</small></h2>
        <div className="mensagem sucesso" style={{ marginBottom: 10 }}>
          Comandos de alteração são registrados em log de auditoria (tabela Log_Suporte, com usuário, data e comando).
        </div>
        <textarea
          className="sql-input"
          value={sql}
          onChange={(e) => setSql(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              executar();
            }
          }}
          rows={5}
          spellCheck={false}
        />
        <div className="acoes">
          <button className="botao" onClick={executar} disabled={executando || !sql.trim()}>
            {executando ? "Executando…" : "Executar (Ctrl+Enter)"}
          </button>
          {EXEMPLOS.map((exemplo) => (
            <button key={exemplo} className="botao secundario pequeno" onClick={() => setSql(exemplo)}>
              {exemplo.slice(0, 34)}…
            </button>
          ))}
        </div>
      </div>

      {resultado?.tipo === "alteracao" && (
        <div className="mensagem sucesso">
          Comando executado — {resultado.alterados} registro(s) afetado(s).{resultado.aviso ? ` ${resultado.aviso}` : ""}
        </div>
      )}

      {resultado?.tipo === "consulta" && (
        <div className="painel">
          <h2>
            Resultado
            <small>
              {resultado.totalLinhas} linha(s){resultado.totalLinhas > resultado.exibindo ? ` — exibindo ${resultado.exibindo}` : ""}
            </small>
          </h2>
          {resultado.colunas.length === 0 ? (
            <div className="vazio">Nenhum registro retornado.</div>
          ) : (
            <div className="tabela-wrap">
              <table>
                <thead>
                  <tr>{resultado.colunas.map((c) => <th key={c}>{c}</th>)}</tr>
                </thead>
                <tbody>
                  {resultado.linhas.map((linha, i) => (
                    <tr key={i}>
                      {resultado.colunas.map((c) => (
                        <td key={c}>{linha[c] === null || linha[c] === undefined ? "—" : String(linha[c])}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </>
  );
}
