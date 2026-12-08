import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

const CHAVE_MES_PAGO = "licenca_mes_pago";
export const DIA_VENCIMENTO = 10;
export const DIAS_TOLERANCIA = 5;

export function mesAtual(data = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${data.getFullYear()}-${p(data.getMonth() + 1)}`;
}

export function mesValido(valor: unknown): valor is string {
  return typeof valor === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(valor);
}

async function hoje(): Promise<Date> {
  if (process.env.ALETH_HOJE) {
    const data = new Date(`${process.env.ALETH_HOJE}T12:00:00`);
    if (!Number.isNaN(data.getTime())) return data;
  }
  return new Date();
}

async function mesPago(): Promise<string> {
  const registro = await prisma.config.findUnique({ where: { chave: CHAVE_MES_PAGO } });
  if (registro && mesValido(registro.valor)) return registro.valor;
  const atual = mesAtual(await hoje());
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
};

export async function statusLicenca(): Promise<StatusLicenca> {
  const data = await hoje();
  const atual = mesAtual(data);
  const pago = await mesPago();
  const dia = data.getDate();
  const diaBloqueio = DIA_VENCIMENTO + DIAS_TOLERANCIA;
  const quitado = compararMeses(pago, atual) >= 0;
  const emAtraso = !quitado && dia > DIA_VENCIMENTO;
  const bloqueado = !quitado && dia >= diaBloqueio;
  return {
    mesPago: pago,
    mesAtual: atual,
    diaVencimento: DIA_VENCIMENTO,
    diaBloqueio,
    pagoEmDia: quitado,
    emAtraso,
    bloqueado,
    diasParaBloqueio: bloqueado ? 0 : Math.max(0, diaBloqueio - dia),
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
