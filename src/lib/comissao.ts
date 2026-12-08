import { prisma } from "@/lib/db";

export type Faixa = { id?: number; atingMin: number; percentual: number; ordem: number };

const FAIXAS_PADRAO: Faixa[] = [
  { atingMin: 100, percentual: 0.85, ordem: 1 },
  { atingMin: 80, percentual: 0.65, ordem: 2 },
  { atingMin: 50, percentual: 0.5, ordem: 3 },
];

export async function garantirFaixasPadrao(): Promise<Faixa[]> {
  const existentes = await prisma.faixaComissao.findMany({
    where: { ativa: true },
    orderBy: [{ atingMin: "desc" }],
  });
  if (existentes.length > 0) {
    return existentes.map((f) => ({
      id: f.id,
      atingMin: f.atingMin,
      percentual: f.percentual,
      ordem: f.ordem,
    }));
  }
  await prisma.faixaComissao.createMany({
    data: FAIXAS_PADRAO.map((f) => ({
      atingMin: f.atingMin,
      percentual: f.percentual,
      ordem: f.ordem,
    })),
  });
  return FAIXAS_PADRAO;
}

export function taxaComissao(
  faixas: Faixa[],
  percentualAtingido: number
): number {
  const ordenadas = [...faixas].sort((a, b) => b.atingMin - a.atingMin);
  for (const f of ordenadas) {
    if (percentualAtingido >= f.atingMin) return f.percentual;
  }
  return 0;
}

export function valorComissao(
  valorVendas: number,
  percentualAtingido: number,
  faixas: Faixa[]
): { taxa: number; valor: number } {
  const taxa = taxaComissao(faixas, percentualAtingido);
  return { taxa, valor: (valorVendas * taxa) / 100 };
}

export async function metaDoMes(mes: string): Promise<number> {
  const meta = await prisma.meta.findUnique({ where: { mes } });
  if (meta) return meta.metaCaixas;
  return 2070;
}

export async function salvarMeta(mes: string, metaCaixas: number) {
  await prisma.meta.upsert({
    where: { mes },
    update: { metaCaixas },
    create: { mes, metaCaixas },
  });
}

export type SimulacaoItem = {
  percentual: number;
  caixasNecessarias: number;
  valorEstimadoVendas: number;
  taxa: number;
  comissao: number;
};

export function simularComissao(
  faixas: Faixa[],
  metaCaixas: number,
  precoMedioCaixa: number,
  niveis: number[] = [50, 80, 100]
): SimulacaoItem[] {
  return niveis.map((p) => {
    const caixas = (metaCaixas * p) / 100;
    const valor = caixas * precoMedioCaixa;
    const taxa = taxaComissao(faixas, p);
    return {
      percentual: p,
      caixasNecessarias: caixas,
      valorEstimadoVendas: valor,
      taxa,
      comissao: (valor * taxa) / 100,
    };
  });
}
