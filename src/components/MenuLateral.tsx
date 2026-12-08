"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

type Sessao = { nome: string; papel: string } | null;

const abas = [
  { href: "/", rotulo: "📊 Painel de desempenho" },
  { href: "/pedidos", rotulo: "📦 Pedidos" },
  { href: "/faturamentos", rotulo: "🧾 Faturamentos" },
  { href: "/orcamentos", rotulo: "📨 Orçamentos" },
  { href: "/metas", rotulo: "🎯 Metas e comissões" },
  { href: "/importar", rotulo: "📥 Importar relatórios" },
  { href: "/historico", rotulo: "🗂️ Relatórios mensais" },
];

export default function MenuLateral() {
  const [sessao, setSessao] = useState<Sessao>(null);
  const [atualizando, setAtualizando] = useState(false);
  const [mensagemAtualizacao, setMensagemAtualizacao] = useState("");
  const caminho = usePathname();
  const router = useRouter();

  useEffect(() => {
    fetch("/api/auth/sessao")
      .then((r) => (r.ok ? r.json() : null))
      .then(setSessao)
      .catch(() => setSessao(null));
  }, []);

  async function sair() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    router.push("/login");
    router.refresh();
  }

  async function atualizarVersao() {
    if (atualizando) return;
    setAtualizando(true);
    setMensagemAtualizacao("Verificando e baixando atualização...");
    try {
      const resposta = await fetch("/api/suporte/atualizar", { method: "POST" });
      const dados = await resposta.json().catch(() => ({}));
      if (resposta.ok && dados.ok) {
        setMensagemAtualizacao(String(dados.mensagem ?? "Atualizando..."));
      } else {
        setMensagemAtualizacao(String(dados.erro ?? dados.mensagem ?? "Não foi possível atualizar agora."));
        setAtualizando(false);
      }
    } catch {
      setMensagemAtualizacao("Falha de conexão ao buscar a atualização.");
      setAtualizando(false);
    }
  }

  return (
    <nav className="lateral">
      <div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.jpg" alt="Aleth Metas" className="logo-img" />
        <div className="logo-sub">Meu Comercial | Sanpack</div>
      </div>
      {abas.map((a) => (
        <Link key={a.href} href={a.href} className={caminho === a.href ? "ativo" : undefined}>
          {a.rotulo}
        </Link>
      ))}
      {sessao?.papel === "SUPORTE" && (
        <>
          <Link href="/suporte" className={caminho === "/suporte" ? "ativo" : undefined}>
            🛠️ Consulta SQL
          </Link>
          <button
            className="botao secundario pequeno botao-atualizar"
            onClick={atualizarVersao}
            disabled={atualizando}
          >
            ⬆️ Atualizar versão
          </button>
          {mensagemAtualizacao && <div className="msg-atualizacao">{mensagemAtualizacao}</div>}
        </>
      )}
      {sessao?.papel === "ADMIN" && (
        <Link href="/usuarios" className={caminho === "/usuarios" ? "ativo" : undefined}>
          👥 Usuários
        </Link>
      )}
      {sessao && (
        <div className="usuario-logado">
          <div className="usuario-nome">{sessao.nome}</div>
          <button className="botao secundario pequeno" onClick={sair}>
            Sair
          </button>
        </div>
      )}
      <div className="rodape">
        <span>Desenvolvido por</span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/desenvolvido-por.jpg" alt="Mattos Tech — Tecnologia que resolve" />
      </div>
    </nav>
  );
}
