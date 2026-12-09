import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { garantirFaixasPadrao, metaDoMes, salvarMeta } from "@/lib/comissao";
import { mesAtual } from "@/lib/format";
import { respostaSeBloqueado } from "@/lib/licenca";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const licencaSuspensa = await respostaSeBloqueado();
  if (licencaSuspensa) return licencaSuspensa;
  const mes = req.nextUrl.searchParams.get("mes") || mesAtual();
  const metaCaixas = await metaDoMes(mes);
  const meta = await prisma.meta.findUnique({ where: { mes } });
  const faixas = await garantirFaixasPadrao();
  return NextResponse.json({ mes, metaCaixas, metaDefinida: !!meta, faixas });
}

export async function PUT(req: NextRequest) {
  const licencaSuspensa = await respostaSeBloqueado();
  if (licencaSuspensa) return licencaSuspensa;
  const body = await req.json();
  const mes = body.mes || mesAtual();

  if (body.metaCaixas != null) {
    const valor = Number(body.metaCaixas);
    if (!Number.isFinite(valor) || valor <= 0) {
      return NextResponse.json({ erro: "Meta inválida." }, { status: 400 });
    }
    await salvarMeta(mes, valor);
  }

  if (Array.isArray(body.faixas)) {
    for (const f of body.faixas) {
      if (f.id == null) continue;
      await prisma.faixaComissao.update({
        where: { id: Number(f.id) },
        data: {
          atingMin: Number(f.atingMin),
          percentual: Number(f.percentual),
          ativa: f.ativa !== false,
        },
      });
    }
  }

  const faixas = await garantirFaixasPadrao();
  const metaCaixas = await metaDoMes(mes);
  return NextResponse.json({ mes, metaCaixas, faixas });
}
