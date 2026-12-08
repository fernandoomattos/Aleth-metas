import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { usuarioDaRequisicao } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const usuario = await usuarioDaRequisicao(req);
  if (!usuario) return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });
  if (usuario.papel !== "SUPORTE") {
    return NextResponse.json(
      { erro: "O console SQL é exclusivo do usuário Suporte." },
      { status: 403 }
    );
  }

  const body = await req.json().catch(() => null);
  const sql = String(body?.sql ?? "").trim();
  if (!sql) return NextResponse.json({ erro: "Informe o comando SQL." }, { status: 400 });

  const éConsulta = /^\s*select/i.test(sql) || /^\s*pragma/i.test(sql) || /^\s*explain/i.test(sql);

  if (!éConsulta) {
    await prisma.logSuporte
      .create({ data: { usuario: usuario.nome, comandoSql: sql } })
      .catch(() => null);
  }

  try {
    if (éConsulta) {
      const linhas = await prisma.$queryRawUnsafe<unknown[]>(sql);
      const linhasProntas = linhas.slice(0, 500).map((linha) =>
        Object.fromEntries(
          Object.entries(linha as Record<string, unknown>).map(([chave, valor]) => [
            chave,
            valor === null || valor === undefined
              ? null
              : typeof valor === "bigint"
              ? valor.toString()
              : valor instanceof Date
              ? valor.toLocaleString("pt-BR")
              : valor,
          ])
        )
      );
      const colunas = linhasProntas[0] ? Object.keys(linhasProntas[0]) : [];
      return NextResponse.json({
        tipo: "consulta",
        totalLinhas: linhas.length,
        exibindo: linhasProntas.length,
        colunas,
        linhas: linhasProntas,
      });
    }

    const alterados = await prisma.$executeRawUnsafe(sql);
    return NextResponse.json({
      tipo: "alteracao",
      alterados,
      aviso: "Comandos de alteração são registrados em log de auditoria.",
    });
  } catch (erro) {
    const mensagem =
      erro instanceof Prisma.PrismaClientKnownRequestError
        ? erro.message
        : erro instanceof Error
        ? erro.message
        : "Erro ao executar o comando SQL.";
    return NextResponse.json({ erro: mensagem }, { status: 400 });
  }
}
