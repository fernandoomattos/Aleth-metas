import { spawn } from "child_process";
import { NextRequest, NextResponse } from "next/server";
import { existsSync } from "fs";
import { usuarioDaRequisicao } from "@/lib/auth";
import {
  baixarEAgendarAtualizacao,
  caminhoDoScriptDeAtualizacao,
  versaoDisponivel,
  versaoEhMaisNova,
  versaoInstalada,
} from "@/lib/atualizador";

export const dynamic = "force-dynamic";

async function exigirSuporte(req: NextRequest) {
  const usuario = await usuarioDaRequisicao(req);
  if (!usuario) {
    return { erro: NextResponse.json({ erro: "Não autenticado." }, { status: 401 }) };
  }
  if (usuario.papel !== "SUPORTE") {
    return {
      erro: NextResponse.json(
        { erro: "A atualização de versão é exclusiva do usuário Suporte." },
        { status: 403 }
      ),
    };
  }
  return { usuario };
}

export async function GET(req: NextRequest) {
  const guard = await exigirSuporte(req);
  if (guard.erro) return guard.erro;

  const atual = await versaoInstalada();
  const info = await versaoDisponivel();
  const disponivel = Boolean(info && versaoEhMaisNova(info.versao, atual));
  return NextResponse.json({
    versaoAtual: atual,
    versaoNova: info?.versao ?? null,
    atualizacaoDisponivel: disponivel,
  });
}

export async function POST(req: NextRequest) {
  const guard = await exigirSuporte(req);
  if (guard.erro) return guard.erro;

  const executavelApp = process.env.ALETH_EXE ?? "";
  if (!executavelApp || !existsSync(executavelApp)) {
    return NextResponse.json(
      {
        erro:
          "A atualização automática só funciona no aplicativo instalado no Windows. Baixe o instalador mais recente do GitHub para atualizar manualmente.",
      },
      { status: 400 }
    );
  }

  const atual = await versaoInstalada();
  const info = await versaoDisponivel();
  if (!info) {
    return NextResponse.json(
      { erro: "Não foi possível verificar novas versões no GitHub. Verifique a internet e tente novamente." },
      { status: 502 }
    );
  }
  if (!versaoEhMaisNova(info.versao, atual)) {
    return NextResponse.json(
      { ok: false, mensagem: `Você já está na versão mais recente (${atual}).` },
      { status: 200 }
    );
  }

  try {
    await baixarEAgendarAtualizacao(info);
    const script = caminhoDoScriptDeAtualizacao();
    const filho = spawn("cmd.exe", ["/c", script], {
      detached: true,
      stdio: "ignore",
      windowsHide: true,
    });
    filho.unref();
    return NextResponse.json({
      ok: true,
      mensagem: `Baixando a versão ${info.versao}... Em instantes o sistema vai fechar, instalar a atualização e reabrir sozinho. Não desligue o computador.`,
    });
  } catch (erro) {
    return NextResponse.json(
      { erro: erro instanceof Error ? erro.message : "Falha ao preparar a atualização." },
      { status: 500 }
    );
  }
}
