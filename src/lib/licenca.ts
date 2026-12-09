import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { garantirTabelas } from "@/lib/migracao";

const CHAVE_MES_PAGO = "licenca_mes_pago";
const CHAVE_ULTIMO_ONLINE = "licenca_ultimo_online";
export const DIA_VENCIMENTO = 10;
export const DIAS_TOLERANCIA = 5;
export const DIAS_OFFLINE_PERMITIDOS = 3;

export function mesAtual(data = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${data.getFullYear()}-${p(data.getMonth() + 1)}`;
}

export function mesValido(valor: unknown): valor is string {
  return typeof valor === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(valor);
}

type DataEfetiva = { data: Date; fonte: "override" | "online" | "local" };

let cacheOnline: { iso: string; quando: number } | null = null;

async function dataDaInternet(): Promise<Date | null> {
  if (cacheOnline && Date.now() - cacheOnline.quando < 30 * 60 * 1000) {
    return new Date(cacheOnline.iso);
  }
  try {
    const resposta = await fetch(
      "https://worldtimeapi.org/api/timezone/America/Sao_Paulo",
      { cache: "no-store", signal: AbortSignal.timeout(2500) }
    );
    if (!resposta.ok) return null;
    const dados = (await resposta.json()) as { datetime?: string };
    if (!dados.datetime) return null;
    const data = new Date(dados.datetime);
    if (Number.isNaN(data.getTime())) return null;
    cacheOnline = { iso: data.toISOString(), quando: Date.now() };
    return data;
  } catch {
    return null;
  }
}

function carimboDia(data: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${data.getFullYear()}-${p(data.getMonth() + 1)}-${p(data.getDate())}`;
}

async function registrarUltimoOnline(data: Date): Promise<void> {
  const dia = carimboDia(data);
  await prisma.config
    .upsert({
      where: { chave: CHAVE_ULTIMO_ONLINE },
      update: { valor: dia },
      create: { chave: CHAVE_ULTIMO_ONLINE, valor: dia },
    })
    .catch(() => null);
}

async function hoje(): Promise<DataEfetiva> {
  await garantirTabelas();
  if (process.env.ALETH_HOJE) {
    const data = new Date(`${process.env.ALETH_HOJE}T12:00:00`);
    if (!Number.isNaN(data.getTime())) return { data, fonte: "override" };
  }
  const local = new Date();
  const online = await dataDaInternet();
  if (online) {
    await registrarUltimoOnline(online);
    return { data: online, fonte: "online" };
  }
  await registrarUltimoOnline(local);
  return { data: local, fonte: "local" };
}

async function diasSemInternet(dataLocal: Date): Promise<number> {
  const registro = await prisma.config
    .findUnique({ where: { chave: CHAVE_ULTIMO_ONLINE } })
    .catch(() => null);
  if (!registro) return 0;
  const ultimo = new Date(`${registro.valor}T12:00:00`);
  if (Number.isNaN(ultimo.getTime())) return 0;
  const diff = dataLocal.getTime() - ultimo.getTime();
  return Math.max(0, Math.floor(diff / 86400000));
}

async function mesPago(): Promise<string> {
  const registro = await prisma.config.findUnique({ where: { chave: CHAVE_MES_PAGO } });
  if (registro && mesValido(registro.valor)) return registro.valor;
  const atual = mesAtual((await hoje()).data);
  await prisma.config
    .upsert({
      where: { chave: CHAVE_MES_PAGO },
      update: { valor: atual },
      create: { chave: CHAVE_MES_PAGO, valor: atual },
    })
    .catch(() => null);
  return atual;
}

export type StatusLicenca = {
  mesPago: string;
  mesAtual: string;
  diaVencimento: number;
  diaBloqueio: number;
  pagoEmDia: boolean;
  emAtraso: boolean;
  bloqueado: boolean;
  diasParaBloqueio: number;
  fonteData: "override" | "online" | "local";
  offlineDias: number;
  offlineExpirado: boolean;
};

export async function statusLicenca(): Promise<StatusLicenca> {
  const efetiva = await hoje();
  const data = efetiva.data;
  const atual = mesAtual(data);
  const pago = await mesPago();
  const dia = data.getDate();
  const diaBloqueio = DIA_VENCIMENTO + DIAS_TOLERANCIA;
  const quitado = compararMeses(pago, atual) >= 0;
  const emAtraso = !quitado && dia > DIA_VENCIMENTO;
  const bloqueado = !quitado && dia >= diaBloqueio;
  const offlineDias =
    efetiva.fonte === "online" ? 0 : await diasSemInternet(new Date());
  return {
    mesPago: pago,
    mesAtual: atual,
    diaVencimento: DIA_VENCIMENTO,
    diaBloqueio,
    pagoEmDia: quitado,
    emAtraso,
    bloqueado,
    diasParaBloqueio: bloqueado ? 0 : Math.max(0, diaBloqueio - dia),
    fonteData: efetiva.fonte,
    offlineDias,
    offlineExpirado: offlineDias > DIAS_OFFLINE_PERMITIDOS,
  };
}

function compararMeses(a: string, b: string): number {
  const [anoA, mesA] = a.split("-").map(Number);
  const [anoB, mesB] = b.split("-").map(Number);
  return anoA * 12 + mesA - (anoB * 12 + mesB);
}

export async function confirmarPagamento(mes: string): Promise<void> {
  await prisma.config.upsert({
    where: { chave: CHAVE_MES_PAGO },
    update: { valor: mes },
    create: { chave: CHAVE_MES_PAGO, valor: mes },
  });
}

export async function licencaBloqueada(): Promise<boolean> {
  const { bloqueado } = await statusLicenca();
  return bloqueado;
}

export async function respostaSeBloqueado(): Promise<NextResponse | null> {
  if (!(await licencaBloqueada())) return null;
  return NextResponse.json(
    {
      erro: "Licença suspensa: mensalidade pendente. Confirme o pagamento com a Mattos Tech — o usuário Suporte pode liberar o uso.",
      bloqueado: true,
    },
    { status: 423 }
  );
}
