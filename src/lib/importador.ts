import { parseDataBR, parseNumeroBR, normalizarTexto, chavePedido } from "@/lib/parse-utils";

export type LinhaImportada = {
  cliente: string;
  numeroPedido: string;
  numeroProposta: string | null;
  dataEmissao: string | null;
  qtdCaixas: number;
  valor: number;
  duplicado: boolean;
  aviso?: string;
  observacoesInterna?: string | null;
  status?: string;
};

function avisoDe(dados: {
  cliente: string;
  numeroPedido: string;
  data: Date | null;
  qtdCaixas: number | null;
  valor: number | null;
}): string | undefined {
  const avisos: string[] = [];
  if (!dados.cliente) avisos.push("sem cliente");
  if (!dados.numeroPedido) avisos.push("sem nº do pedido");
  if (!dados.data) avisos.push("sem data");
  if (!dados.qtdCaixas) avisos.push("sem caixas");
  if (!dados.valor) avisos.push("sem valor");
  return avisos.length ? avisos.join(", ") : undefined;
}

const regexPdfLinha =
  /(\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4})\s+(.+?)\s+(\d{3,})\s+(?:.*?\s)?(\d+(?:\.\d{3})*|\d+)[,\s]+.*?(R?\$\s?[\d.]+,\d{2})/i;

const regexPdfLinha2 =
  /^(\d{3,})\s+(.+?)\s+(\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4})\s+(\d+)\s+R?\$?\s?([\d.]+,\d{2})/i;

type ItemPdf = { str: string; x: number; y: number; w: number };

async function itensDePdf(buffer: Buffer): Promise<ItemPdf[]> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const doc = await pdfjs.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: false,
    verbosity: 0,
  }).promise;
  const itens: ItemPdf[] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const tc = await page.getTextContent();
    for (const item of tc.items) {
      if (!("str" in item) || !item.str || !item.str.trim()) continue;
      itens.push({
        str: item.str,
        x: item.transform[4],
        y: item.transform[5],
        w: item.width ?? 0,
      });
    }
  }
  return itens;
}

function agruparLinhas(itens: ItemPdf[]): { y: number; itens: ItemPdf[] }[] {
  const ordenados = [...itens].sort((a, b) => b.y - a.y || a.x - b.x);
  const linhas: { y: number; itens: ItemPdf[] }[] = [];
  for (const item of ordenados) {
    const atual = linhas[linhas.length - 1];
    if (atual && Math.abs(atual.y - item.y) <= 3) {
      atual.itens.push(item);
    } else {
      linhas.push({ y: item.y, itens: [item] });
    }
  }
  for (const l of linhas) l.itens.sort((a, b) => a.x - b.x);
  return linhas;
}

function pegaColuna(colunas: Map<string, string>, padroes: RegExp[]): string {
  for (const [rotulo, valor] of colunas) {
    if (padroes.some((p) => p.test(rotulo))) return valor;
  }
  return "";
}

function mapearSituacao(situacao: string): { status: string; aviso?: string } {
  const s = situacao.toLowerCase();
  if (s.includes("cancel")) return { status: "CANCELADO" };
  if (s.includes("fatur") || s.includes("faturad")) return { status: "FATURADO" };
  if (s.includes("abert")) return { status: "ABERTO" };
  return {
    status: "ABERTO",
    aviso: situacao ? `situação desconhecida: "${situacao}" (gravado como Aberto)` : undefined,
  };
}

function linhaSanpack(colunas: Map<string, string>): LinhaImportada | null {
  const numeroPedido = pegaColuna(colunas, [/^pedido/i]);
  const dataEmissao = parseDataBR(pegaColuna(colunas, [/emiss[ãa]o/i, /^dt.*emiss/i]));
  if (!numeroPedido || !dataEmissao) return null;

  const caixas = parseNumeroBR(pegaColuna(colunas, [/^quantidade/i])) ?? 0;
  const valor = parseNumeroBR(pegaColuna(colunas, [/^valor/i])) ?? 0;
  const situacao = pegaColuna(colunas, [/sit/i]);
  const clienteBruto = pegaColuna(colunas, [/cliente/i]);
  const proposta = pegaColuna(colunas, [/proposta/i]);
  const nota = pegaColuna(colunas, [/^nota/i]);
  const peso = pegaColuna(colunas, [/peso/i]);
  const entrega = pegaColuna(colunas, [/entrega/i]);
  const ordem = pegaColuna(colunas, [/ordem/i]);

  const codigoCliente = clienteBruto.match(/^(\d+)\s*-\s*/);
  const cliente = codigoCliente
    ? clienteBruto.slice(codigoCliente[0].length).trim()
    : clienteBruto.trim();

  const { status, aviso: avisoSituacao } = mapearSituacao(situacao);
  const extras: string[] = [];
  if (entrega) extras.push(`Entrega: ${entrega}`);
  if (peso) extras.push(`Peso: ${peso} kg`);
  if (ordem) extras.push(`Ordem compra: ${ordem}`);
  if (nota) extras.push(`Nota: ${nota}`);
  if (codigoCliente) extras.push(`Cód. cliente: ${codigoCliente[1]}`);

  const dados = {
    cliente,
    numeroPedido,
    numeroProposta: proposta || null,
    dataEmissao: dataEmissao.toISOString(),
    qtdCaixas: caixas,
    valor,
    duplicado: false,
  };
  const aviso = [avisoSituacao, avisoDe({ ...dados, data: dataEmissao })].filter(Boolean).join(" · ");
  return { ...dados, status, observacoesInterna: extras.join(" · ") || null, aviso: aviso || undefined };
}

export async function linhasDePdfSanpack(buffer: Buffer): Promise<LinhaImportada[]> {
  const itens = await itensDePdf(buffer);
  if (itens.length === 0) return [];
  const linhasTexto = agruparLinhas(itens);

  let mapa: { rotulo: string; x: number }[] | null = null;
  const resultado: LinhaImportada[] = [];

  for (const linha of linhasTexto) {
    const texto = linha.itens.map((i) => i.str).join(" ").trim();
    if (!texto) continue;
    if (/^total\s+(vendedor|geral|geral)/i.test(texto) || /^total/i.test(texto)) continue;
    if (/^vendedor\s*:/i.test(texto)) continue;

    const éCabecalho = /emiss[ãa]o/i.test(texto) && (/entrega/i.test(texto) || /sit/i.test(texto));
    if (éCabecalho) {
      mapa = linha.itens.map((i) => ({ rotulo: i.str.trim(), x: i.x }));
      continue;
    }
    if (!mapa) continue;

    const colunas = new Map<string, string>();
    for (const item of linha.itens) {
      if (!item.str.trim()) continue;
      let maisProximo = mapa[0];
      for (const cab of mapa) {
        if (Math.abs(cab.x - item.x) < Math.abs(maisProximo.x - item.x)) maisProximo = cab;
      }
      const anterior = colunas.get(maisProximo.rotulo);
      colunas.set(maisProximo.rotulo, anterior ? `${anterior} ${item.str.trim()}` : item.str.trim());
    }

    const linhaImportada = linhaSanpack(colunas);
    if (linhaImportada) resultado.push(linhaImportada);
  }
  return resultado;
}

export function linhasDeTexto(text: string): LinhaImportada[] {
  const linhas: LinhaImportada[] = [];
  for (const linhaBruta of text.split(/\r?\n/)) {
    const linha = normalizarTexto(linhaBruta);
    if (!linha) continue;
    let m = regexPdfLinha2.exec(linha);
    if (m) {
      const data = parseDataBR(m[3]);
      const qtdCaixas = parseNumeroBR(m[4]) ?? 0;
      const valor = parseNumeroBR(m[5]) ?? 0;
      linhas.push({
        cliente: m[2],
        numeroPedido: m[1],
        numeroProposta: null,
        dataEmissao: data ? data.toISOString() : null,
        qtdCaixas,
        valor,
        duplicado: false,
        aviso: avisoDe({ cliente: m[2], numeroPedido: m[1], data, qtdCaixas, valor }),
      });
      continue;
    }
    m = regexPdfLinha.exec(linha);
    if (m) {
      const data = parseDataBR(m[1]);
      const valorNum = parseNumeroBR(m[5].replace(/[^\d,]/g, "")) ?? 0;
      const caixas = parseNumeroBR(m[4]) ?? 0;
      linhas.push({
        cliente: m[2],
        numeroPedido: m[3],
        numeroProposta: null,
        dataEmissao: data ? data.toISOString() : null,
        qtdCaixas: caixas,
        valor: valorNum,
        duplicado: false,
        aviso: avisoDe({ cliente: m[2], numeroPedido: m[3], data, qtdCaixas: caixas, valor: valorNum }),
      });
    }
  }
  return linhas;
}

export async function linhasDePdf(buffer: Buffer): Promise<LinhaImportada[]> {
  try {
    const porColuna = await linhasDePdfSanpack(buffer);
    if (porColuna.length > 0) return porColuna;
  } catch {
    // layout não reconhecido por coluna — tenta o leitor de texto livre
  }
  const pdfParse = (await import("pdf-parse/lib/pdf-parse.js")).default as (
    b: Buffer
  ) => Promise<{ text: string }>;
  const { text } = await pdfParse(buffer);
  return linhasDeTexto(text);
}

export async function extrairLinhas(
  arquivo: { nome: string; buffer: Buffer }
): Promise<{ linhas: LinhaImportada[]; tipo: string; erro?: string }> {
  const nome = arquivo.nome.toLowerCase();
  const buffer = arquivo.buffer;
  if (!nome.endsWith(".pdf")) {
    return { linhas: [], tipo: "desconhecido", erro: "Formato não suportado. Envie o relatório em PDF." };
  }
  const éPdf = buffer.slice(0, 5).toString("latin1") === "%PDF-";
  if (!éPdf) {
    return { linhas: [], tipo: "desconhecido", erro: "O arquivo enviado não é um PDF válido." };
  }
  return { linhas: await linhasDePdf(buffer), tipo: "pdf" };
}

export async function marcarDuplicados(linhas: LinhaImportada[]): Promise<number> {
  const { prisma } = await import("@/lib/db");
  const numeros = linhas.map((l) => chavePedido(l.numeroPedido)).filter(Boolean);
  const existentes = await prisma.pedido.findMany({
    where: { numeroPedido: { in: numeros } },
    select: { numeroPedido: true },
  });
  const set = new Set(existentes.map((p) => chavePedido(p.numeroPedido)));
  let duplicados = 0;
  const vistos = new Set<string>();
  for (const linha of linhas) {
    const chave = chavePedido(linha.numeroPedido);
    if (chave && (set.has(chave) || vistos.has(chave))) {
      linha.duplicado = true;
      linha.aviso = "Pedido já importado/cadastrado — será ignorado";
      duplicados++;
    } else if (chave) {
      vistos.add(chave);
    }
  }
  return duplicados;
}
