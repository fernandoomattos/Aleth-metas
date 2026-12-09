import { NextRequest, NextResponse } from "next/server";
import { COOKIE_SESSAO, usuarioDoToken } from "@/lib/auth";
import { confirmarPagamento, mesAtual, mesValido } from "@/lib/licenca";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const cookie = req.headers.get("cookie") ?? "";
  const encontrado = cookie
    .split(";")
    .map((parte) => parte.trim())
    .find((parte) => parte.startsWith(`${COOKIE_SESSAO}=`));
  const usuario = encontrado
    ? await usuarioDoToken(decodeURIComponent(encontrado.split("=").slice(1).join("=")))
    : null;
  if (!usuario) return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });
  if (usuario.papel !== "SUPORTE") {
    return NextResponse.json(
      { erro: "A liberação da licença é exclusiva do usuário Suporte (Mattos Tech)." },
      { status: 403 }
    );
  }

  const body = await req.json().catch(() => null);
  const mes = mesValido(body?.mes) ? (body.mes as string) : mesAtual();
  if (compararMeses(mes, mesAtual()) < 0) {
    return NextResponse.json(
      { erro: "Informe o mês atual ou um mês futuro." },
      { status: 400 }
    );
  }

  await confirmarPagamento(mes);
  return NextResponse.json({
    ok: true,
    mes,
    mensagem: `Licença liberada até o dia 10 do mês ${mes.split("-").reverse().join("/")}. O uso já está liberado.`,
  });
}

function compararMeses(a: string, b: string): number {
  const [anoA, mesA] = a.split("-").map(Number);
  const [anoB, mesB] = b.split("-").map(Number);
  return anoA * 12 + mesA - (anoB * 12 + mesB);
}
