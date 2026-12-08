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

async function exportarPdf(mes: string): Promise<void> {
  const { jsPDF } = await import("jspdf");
  const r = await fetch(`/api/historico?mes=${mes}`);
  if (!r.ok) throw new Error("dados");
  const { resumo } = (await r.json()) as { resumo: Resumo };

  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const largura = doc.internal.pageSize.getWidth();

  try {
    const icone = await fetch("/icone-transparente.png").then((x) => x.blob());
    const base64 = await new Promise<string>((resolve) => {
      const leitor = new FileReader();
      leitor.onload = () => resolve(String(leitor.result));
      leitor.readAsDataURL(icone);
    });
    doc.addImage(base64, "PNG", largura / 2 - 12, 12, 24, 24);
  } catch {
    /* segue sem o ícone */
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("Aleth Meta Controll", largura / 2, 46, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(90);
  doc.text(`Relatório Mensal — ${nomeMes(mes)}`, largura / 2, 53, { align: "center" });
  doc.setDrawColor(15, 37, 87);
  doc.setLineWidth(0.6);
  doc.line(20, 57, largura - 20, 57);

  const linhas: [string, string][] = [
    ["Meta mensal (caixas)", formatarNumero(resumo.metaCaixas)],
    ["Caixas vendidas", formatarNumero(resumo.caixasVendidas)],
    ["Percentual de atingimento", formatarPercentual(resumo.percentualAtingido)],
    ["Valor total das vendas", formatarMoeda(resumo.valorVendas)],
    ["Total faturado", formatarMoeda(resumo.valorFaturado)],
    ["Orçamentos enviados", formatarNumero(resumo.orcamentosEnviados)],
    [
      "Conversão de orçamentos em pedidos",
      `${formatarNumero(resumo.orcamentosConvertidos)} (${formatarPercentual(resumo.taxaConversaoOrcamentos)})`,
    ],
    ["Comissão calculada", formatarMoeda(resumo.comissaoAtual)],
  ];

  let y = 70;
  doc.setFontSize(11);
  linhas.forEach(([rotulo, valor], i) => {
    if (i % 2 === 0) {
      doc.setFillColor(242, 245, 253);
      doc.rect(20, y - 5.4, largura - 40, 8, "F");
    }
    doc.setTextColor(30);
    doc.setFont("helvetica", "normal");
    doc.text(rotulo, 24, y);
    doc.setFont("helvetica", "bold");
    doc.text(valor, largura - 24, y, { align: "right" });
    y += 8;
  });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(110);
  doc.text("Mattos Tech — Tecnologia que resolve | Suporte: WhatsApp +55 48 99196-957 | @mattostech.tb", largura / 2, 285, {
    align: "center",
  });
  doc.save(`Relatorio-Mensal-${mes}.pdf`);
}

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
          <div className="sub">Resultados mês a mês · exporte para Excel ou PDF</div>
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
                    <a className="botao secundario pequeno" href={`/api/exportar?mes=${r.mes}`}>Excel</a>{" "}
                    <button className="botao secundario pequeno" onClick={() => exportarPdf(r.mes)}>
                      PDF
                    </button>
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
        <div className="filtros">
          <button
            className="botao secundario"
            onClick={() => {
              const mes = historico[0]?.mes;
              if (mes) exportarPdf(mes);
            }}
          >
            Exportar PDF do mês mais recente
          </button>
        </div>
      </div>
    </>
  );
}
