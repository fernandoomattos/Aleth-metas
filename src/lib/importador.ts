import * as XLSX from "xlsx";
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

const PALAVRAS_CLIENTE = ["cliente", "empresa", "razão social", "razao social", "nome"];
const PALAVRAS_PEDIDO = ["pedido", "nº pedido", "no pedido", "num. pedido", "nr pedido"];
const PALAVRAS_PROPOSTA = ["proposta", "orçamento", "orcamento", "orç.", "budget"];
const PALAVRAS_DATA = ["data", "emissão", "emissao", "dt"];
const PALAVRAS_CAIXAS = ["caixa", "qtd", "quantidade", "vol", "volume", "unid"];
const PALAVRAS_VALOR = ["valor", "total", "r$", "preço", "preco", "venda"];

function corresponde(rotulo: string, palavras: string[]): boolean {
  const r = rotulo.toLowerCase();
  return palavras.some((p) => r.includes(p));
}

function indiceColunas(cabecalho: unknown[]) {
  const idx: Record<string, number> = {
    cliente: -1,
    pedido: -1,
    proposta: -1,
    data: -1,
    caixas: -1,
    valor: -1,
  };
  cabecalho.forEach((celula, i) => {
    const rotulo = normalizarTexto(celula).toLowerCase();
    if (!rotulo) return;
    if (idx.cliente < 0 && corresponde(rotulo, PALAVRAS_CLIENTE)) idx.cliente = i;
    else if (idx.pedido < 0 && corresponde(rotulo, PALAVRAS_PEDIDO)) idx.pedido = i;
    else if (idx.proposta < 0 && corresponde(rotulo, PALAVRAS_PROPOSTA)) idx.proposta = i;
    else if (idx.data < 0 && corresponde(rotulo, PALAVRAS_DATA)) idx.data = i;
    else if (idx.caixas < 0 && corresponde(rotulo, PALAVRAS_CAIXAS)) idx.caixas = i;
    else if (idx.valor < 0 && corresponde(rotulo, PALAVRAS_VALOR)) idx.valor = i;
  });
  return idx;
}

export async function linhasDeExcel(buffer: Buffer): Promise<LinhaImportada[]> {
  const wb = XLSX.read(buffer, { type: "buffer", cellDates: true });
  const linhas: LinhaImportada[] = [];
  for (const nome of wb.SheetNames) {
    const aba = wb.Sheets[nome];
    const matriz = XLSX.utils.sheet_to_json<unknown[]>(aba, { header: 1, raw: true, defval: null });
    if (matriz.length === 0) continue;

    let idx = indiceColunas([]);
    let inicio = 0;
    for (let i = 0; i < Math.min(matriz.length, 20); i++) {
      const candidata = indiceColunas(matriz[i] ?? []);
      const pontos = Object.values(candidata).filter((v) => v >= 0).length;
      const pontosAtuais = Object.values(idx).filter((v) => v >= 0).length;
      if (pontos > pontosAtuais) {
        idx = candidata;
        inicio = i + 1;
      }
    }

    const temCabecalho = Object.values(idx).some((v) => v >= 0);
    if (temCabecalho) {
      for (let i = inicio; i < matriz.length; i++) {
        const linha = linhaDeMatriz(matriz[i] ?? [], idx);
        if (linha) linhas.push(linha);
      }
    } else {
      for (const linhaBruta of matriz) {
        const linha = linhaHeuristica(linhaBruta ?? []);
        if (linha) linhas.push(linha);
      }
    }
    if (linhas.length > 0) break;
  }
  return linhas;
}

function linhaDeMatriz(
  linha: unknown[],
  idx: Record<string, number>
): LinhaImportada | null {
  const pega = (campo: string): unknown => (idx[campo] >= 0 ? linha[idx[campo]] : null);
  const cliente = normalizarTexto(pega("cliente"));
  const numeroPedido = normalizarTexto(pega("pedido"));
  const data = parseDataBR(pega("data"));
  const qtdCaixas = parseNumeroBR(pega("caixas"));
  const valor = parseNumeroBR(pega("valor"));
  const proposta = normalizarTexto(pega("proposta")) || null;
  if (!cliente && !numeroPedido) return null;
  return {
    cliente,
    numeroPedido,
    numeroProposta: proposta,
    dataEmissao: data ? data.toISOString() : null,
    qtdCaixas: qtdCaixas ?? 0,
    valor: valor ?? 0,
    duplicado: false,
    aviso: avisoDe({ cliente, numeroPedido, data, qtdCaixas, valor }),
  };
}

function linhaHeuristica(linha: unknown[]): LinhaImportada | null {
  const textos = linha.map((c) => (c == null ? "" : String(c)));
  const dataIdx = textos.findIndex((t) => parseDataBR(t) !== null && /\d{1,2}[\/\-.]\d{1,2}/.test(t));
  const valorIdx = textos.findIndex((t) => /r\$|1\.|,\d{2}$/.test(t.toLowerCase()) && parseNumeroBR(t) !== null);
  if (dataIdx < 0 || valorIdx < 0) return null;
  const textosSemDataValor = textos.filter((_, i) => i !== dataIdx && i !== valorIdx);
  const numeros = textosSemDataValor
    .map((t) => ({ t, n: parseNumeroBR(t) }))
    .filter((x) => x.n !== null && Number.isFinite(x.n as number));
  numeros.sort((a, b) => Math.abs(b.n as number) - Math.abs(a.n as number));
  const valor = parseNumeroBR(textos[valorIdx]) ?? 0;
  const qtdCaixas = (numeros.find((x) => x.n !== null && Math.abs(x.n as number) <= 100000 && x.t !== textos[valorIdx])?.n as number) ?? 0;
  const cliente = textosSemDataValor.find((t) => /[a-zA-ZÀ-Ÿ]{3,}/.test(t) && !/r\$/i.test(t)) ?? "";
  const data = parseDataBR(textos[dataIdx]);
  return {
    cliente: normalizarTexto(cliente),
    numeroPedido: "",
    numeroProposta: null,
    dataEmissao: data ? data.toISOString() : null,
    qtdCaixas,
    valor,
    duplicado: false,
    aviso: "Linha sem cabeçalho reconhecido — confira os dados",
  };
}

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
  if (nome.endsWith(".xlsx") || nome.endsWith(".xls") || nome.endsWith(".csv")) {
    return { linhas: await linhasDeExcel(buffer), tipo: "excel" };
  }
  if (nome.endsWith(".pdf")) {
    return { linhas: await linhasDePdf(buffer), tipo: "pdf" };
  }
  const éZip = buffer.length > 4 && buffer[0] === 0x50 && buffer[1] === 0x4b;
  const éPdf = buffer.slice(0, 5).toString("latin1") === "%PDF-";
  if (éZip) return { linhas: await linhasDeExcel(buffer), tipo: "excel" };
  if (éPdf) return { linhas: await linhasDePdf(buffer), tipo: "pdf" };
  return { linhas: [], tipo: "desconhecido", erro: "Formato não suportado. Envie PDF, XLSX, XLS ou CSV." };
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
