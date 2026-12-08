import { NextRequest, NextResponse } from "next/server";
import { usuarioDaRequisicao } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const usuario = await usuarioDaRequisicao(req, { ignorarLicenca: true });
  if (!usuario) return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });
  return NextResponse.json(usuario);
}
