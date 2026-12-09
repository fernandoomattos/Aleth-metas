import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { chavePedido, parseDataBR } from "@/lib/parse-utils";
import { respostaSeBloqueado } from "@/lib/licenca";

export const dynamic = "force-dynamic";

type LinhaConfirmada = {
  cliente: string;
  numeroPedido: string;
  numeroProposta?: string | null;
  dataEmissao?: string | null;
  qtdCaixas: number;
  valor: number;
  duplicado?: boolean;
  observacoesInterna?: string | null;
  status?: string;
};

export async function POST(req: NextRequest) {
  const licencaSuspensa = await respostaSeBloqueado();
  if (licencaSuspensa) return licencaSuspensa;
  const body = await req.json();
  const linhas: LinhaConfirmada[] = body.linhas ?? [];
  const arquivoNome: string = body.arquivo || "relatório";

  if (!Array.isArray(linhas) || linhas.length === 0) {
    return NextResponse.json({ erro: "Nenhuma linha para importar." }, { status: 400 });
  }

  const numeros = linhas.map((l) => chavePedido(l.numeroPedido)).filter(Boolean);
  const existentes = await prisma.pedido.findMany({
    where: { numeroPedido: { in: numeros } },
    select: { numeroPedido: true },
  });
  const setExistentes = new Set(existentes.map((p) => chavePedido(p.numeroPedido)));

  let importados = 0;
  let ignorados = 0;
  const erros: string[] = [];
  const vistos = new Set<string>();

  const importacao = await prisma.importacao.create({
    data: { arquivoNome, pedidosImportados: 0, pedidosIgnorados: 0 },
  });

  for (const linha of linhas) {
    const chave = chavePedido(linha.numeroPedido);
    if (linha.duplicado) {
      ignorados++;
      continue;
    }
    if (!linha.numeroPedido) {
      ignorados++;
      erros.push(`Linha sem número de pedido ignorada (${linha.cliente || "sem cliente"}).`);
      continue;
    }
    if (setExistentes.has(chave) || vistos.has(chave)) {
      ignorados++;
      continue;
    }
    vistos.add(chave);

    const dataEmissao = parseDataBR(linha.dataEmissao);
    const status = linha.status === "FATURADO" || linha.status === "CANCELADO" ? linha.status : "ABERTO";
    try {
      await prisma.pedido.create({
        data: {
          cliente: linha.cliente?.trim() || "Cliente não identificado",
          numeroPedido: linha.numeroPedido.trim(),
          numeroProposta: linha.numeroProposta?.trim() || null,
          dataOrcamento: null,
          dataConfirmacao: dataEmissao,
          dataFaturamento: status === "FATURADO" ? dataEmissao : null,
          status,
          qtdCaixas: Number(linha.qtdCaixas) || 0,
          valorVenda: Number(linha.valor) || 0,
          observacoes: linha.observacoesInterna || null,
          origem: "IMPORTACAO",
          importacaoId: importacao.id,
        },
      });
      importados++;
    } catch {
      ignorados++;
      erros.push(`Erro ao importar pedido ${linha.numeroPedido}.`);
    }
  }

  await prisma.importacao.update({
    where: { id: importacao.id },
    data: { pedidosImportados: importados, pedidosIgnorados: ignorados },
  });

  return NextResponse.json({
    importados,
    ignorados,
    erros,
    importacaoId: importacao.id,
  });
}
