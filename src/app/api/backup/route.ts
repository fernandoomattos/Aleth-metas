import { NextRequest, NextResponse } from "next/server";
import { usuarioDaRequisicao } from "@/lib/auth";
import { criarBackup, listarBackups } from "@/lib/backup";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const usuario = await usuarioDaRequisicao(req);
  if (!usuario) return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });
  return NextResponse.json({ backups: await listarBackups() });
}

export async function POST(req: NextRequest) {
  const usuario = await usuarioDaRequisicao(req);
  if (!usuario) return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });
  try {
    const resultado = await criarBackup();
    return NextResponse.json({
      ok: true,
      ...resultado,
      mensagem: `Backup criado: ${resultado.arquivo}`,
    });
  } catch (erro) {
    return NextResponse.json(
      { erro: erro instanceof Error ? erro.message : "Falha ao criar o backup." },
      { status: 500 }
    );
  }
}
