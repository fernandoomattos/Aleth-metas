"use client";

import { useCallback, useEffect, useState } from "react";
import {
  formatarMoeda, formatarNumero, formatarPercentual, diasUteisNoMes,
  diasUteisRestantes, mesAtual, nomeMes,
} from "@/lib/format";

type Faixa = { id?: number; atingMin: number; percentual: number; ativa?: boolean };

export default function MetasPage() {
  const [mes, setMes] = useState(mesAtual());
  const [metaCaixas, setMetaCaixas] = useState("2070");
  const [faixas, setFaixas] = useState<Faixa[]>([]);
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState<{ tipo: string; texto: string } | null>(null);

  const carregar = useCallback(async () => {
    const r = await fetch(`/api/metas?mes=${mes}`);
    const dados = await r.json();
    setMetaCaixas(String(dados.metaCaixas ?? 2070));
    setFaixas(
      (dados.faixas ?? []).map((f: Faixa) => ({ ...f, percentual: f.percentual }))
    );
  }, [mes]);

  useEffect(() => { carregar(); }, [carregar]);

  async function salvar() {
    setSalvando(true);
    setMensagem(null);
    const body = {
      mes,
      metaCaixas: Number(metaCaixas),
      faixas: faixas.map((f) => ({ ...f, percentual: Number(f.percentual), atingMin: Number(f.atingMin) })),
    };
    const r = await fetch("/api/metas", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setSalvando(false);
    if (r.ok) {
      setMensagem({ tipo: "sucesso", texto: "Meta e faixas de comissão salvas!" });
      carregar();
    } else {
      setMensagem({ tipo: "erro", texto: "Erro ao salvar. Verifique os valores." });
    }
  }

  const meta = Number(metaCaixas) || 0;
  const diasUteis = diasUteisNoMes(mes);
  const restantes = diasUteisRestantes(mes);

  const simular = (percentualMeta: number) => {
    const caixas = (meta * percentualMeta) / 100;
    const ordenadas = [...faixas].sort((a, b) => b.atingMin - a.atingMin);
    const faixa = ordenadas.find((f) => percentualMeta >= f.atingMin);
    const taxa = faixa ? Number(faixa.percentual) : 0;
    return { percentualMeta, caixas, taxa, valorPorDia: caixas / Math.max(1, diasUteis) };
  };

  return (
    <>
      <div className="cabecalho-pagina">
        <div>
          <h1>Metas & Comissões</h1>
          <div className="sub">Meta em caixas · comissão sobre o valor das vendas por faixa de atingimento</div>
        </div>
        <label className="seletor-mes">
          <span>📅</span>
          <input type="month" value={mes} onChange={(e) => setMes(e.target.value)} />
        </label>
      </div>

      {mensagem && <div className={`mensagem ${mensagem.tipo}`}>{mensagem.texto}</div>}

      <div className="painel">
        <h2>Meta do mês <small>{nomeMes(mes)}</small></h2>
        <div className="form-linha">
          <label>Meta mensal (caixas)<input type="number" value={metaCaixas} onChange={(e) => setMetaCaixas(e.target.value)} /></label>
          <label>Dias úteis no mês<input value={diasUteis} disabled /></label>
          <label>Dias úteis restantes<input value={restantes} disabled /></label>
        </div>
        <div style={{ fontSize: 13.5, color: "var(--texto-suave)" }}>
          Para bater a meta: <b>{meta > 0 ? formatarNumero(meta / diasUteis, 1) : "—"}</b> caixas por dia útil,
          ou <b>{restantes > 0 ? formatarNumero(meta / Math.max(1, restantes), 1) : "—"}</b> por dia útil restante.
        </div>
      </div>

      <div className="painel">
        <h2>Faixas de comissão <small>editáveis — o sistema aplica a faixa conforme o % de caixas atingido</small></h2>
        <div className="tabela-wrap">
          <table>
            <thead>
              <tr>
                <th>Faixa (atingimento mínimo)</th>
                <th className="num">Comissão sobre as vendas (%)</th>
                <th>Ativa</th>
              </tr>
            </thead>
            <tbody>
              {faixas.map((f, i) => (
                <tr key={f.id ?? i}>
                  <td>A partir de <input style={{ width: 80 }} type="number" value={f.atingMin}
                    onChange={(e) => setFaixas(faixas.map((x, j) => j === i ? { ...x, atingMin: Number(e.target.value) } : x))} />% da meta</td>
                  <td className="num"><input style={{ width: 110, textAlign: "right" }} type="number" step="0.01" value={f.percentual}
                    onChange={(e) => setFaixas(faixas.map((x, j) => j === i ? { ...x, percentual: Number(e.target.value) } : x))} />%</td>
                  <td>
                    <input type="checkbox" checked={f.ativa !== false}
                      onChange={(e) => setFaixas(faixas.map((x, j) => j === i ? { ...x, ativa: e.target.checked } : x))} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ fontSize: 12.5, color: "var(--texto-suave)", marginTop: 8 }}>
          Ex.: com 100.000 em vendas — 50% da meta paga {formatarMoeda(100000 * 0.005)}, 80% paga {formatarMoeda(100000 * 0.0065)}, 100% paga {formatarMoeda(100000 * 0.0085)} (conforme as faixas acima).
        </div>
      </div>

      <div className="painel">
        <h2>Simulação por faixa <small>meta de {formatarNumero(meta)} caixas em {nomeMes(mes)}</small></h2>
        <div className="tabela-wrap">
          <table>
            <thead>
              <tr>
                <th>Atingimento</th>
                <th className="num">Caixas a vender</th>
                <th className="num">Caixas por dia útil</th>
                <th className="num">Comissão aplicada</th>
              </tr>
            </thead>
            <tbody>
              {[50, 80, 100].map((p) => {
                const s = simular(p);
                return (
                  <tr key={p}>
                    <td><b>{p}% da meta</b></td>
                    <td className="num">{formatarNumero(s.caixas)}</td>
                    <td className="num">{formatarNumero(s.valorPorDia, 1)}</td>
                    <td className="num"><b>{formatarPercentual(s.taxa, 2)}</b> sobre o valor das vendas</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="acoes">
        <button className="botao" onClick={salvar} disabled={salvando}>{salvando ? "Salvando…" : "Salvar meta e faixas"}</button>
      </div>
    </>
  );
}
