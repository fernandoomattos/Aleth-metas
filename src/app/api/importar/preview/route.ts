import { NextRequest, NextResponse } from "next/server";
import { extrairLinhas, marcarDuplicados } from "@/lib/importador";
import { respostaSeBloqueado } from "@/lib/licenca";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const licencaSuspensa = await respostaSeBloqueado();
  if (licencaSuspensa) return licencaSuspensa;
  const form = await req.formData();
  const arquivo = form.get("arquivo");
  if (!(arquivo instanceof File)) {
    return NextResponse.json({ erro: "Envie um arquivo PDF ou Excel." }, { status: 400 });
  }
  if (arquivo.size > 20 * 1024 * 1024) {
    return NextResponse.json({ erro: "Arquivo muito grande (máx. 20 MB)." }, { status: 400 });
  }

  const buffer = Buffer.from(await arquivo.arrayBuffer());
  const { linhas, tipo, erro } = await extrairLinhas({ nome: arquivo.name, buffer });

  if (erro) return NextResponse.json({ erro }, { status: 400 });

  const duplicados = await marcarDuplicados(linhas);

  const totalCaixas = linhas.filter((l) => !l.duplicado).reduce((s, l) => s + l.qtdCaixas, 0);
  const totalValor = linhas.filter((l) => !l.duplicado).reduce((s, l) => s + l.valor, 0);

  return NextResponse.json({
    arquivo: arquivo.name,
    tipo,
    totalLinhas: linhas.length,
    duplicados,
    totalCaixas,
    totalValor,
    linhas,
    avisos:
      linhas.length === 0
        ? ["Não foi possível identificar pedidos no arquivo. Verifique o layout ou cadastre manualmente."]
        : [],
  });
}
