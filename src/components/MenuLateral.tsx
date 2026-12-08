"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

type Sessao = { nome: string; papel: string } | null;

type Licenca = { emAtraso: boolean; bloqueado: boolean; diasParaBloqueio: number } | null;

const abas = [
  { href: "/", rotulo: "📊 Painel de desempenho" },
  { href: "/pedidos", rotulo: "📦 Pedidos" },
  { href: "/faturamentos", rotulo: "🧾 Faturamentos" },
  { href: "/orcamentos", rotulo: "📨 Orçamentos" },
  { href: "/metas", rotulo: "🎯 Metas e comissões" },
  { href: "/importar", rotulo: "📥 Importar relatórios" },
  { href: "/historico", rotulo: "🗂️ Relatórios mensais" },
];

const HORA_LEMBRETE = 17 * 60 + 15;

export default function MenuLateral() {
  const [sessao, setSessao] = useState<Sessao>(null);
  const [atualizando, setAtualizando] = useState(false);
  const [mensagemAtualizacao, setMensagemAtualizacao] = useState("");
  const [mensagemBackup, setMensagemBackup] = useState("");
  const [fazendoBackup, setFazendoBackup] = useState(false);
  const [lembrete, setLembrete] = useState(false);
  const [textoLembrete, setTextoLembrete] = useState("");
  const [licenca, setLicenca] = useState<Licenca>(null);
  const lembreteAtivo = useRef(false);

  const caminho = usePathname();
  const router = useRouter();

  const fazerBackup = useCallback(async (): Promise<string> => {
    const resposta = await fetch("/api/backup", { method: "POST" });
    const dados = await resposta.json().catch(() => ({}));
    if (resposta.ok && dados.ok) return String(dados.mensagem ?? "Backup criado!");
    return String(dados.erro ?? "Não foi possível criar o backup.");
  }, []);

  useEffect(() => {
    fetch("/api/auth/sessao")
      .then((r) => (r.ok ? r.json() : null))
      .then(setSessao)
      .catch(() => setSessao(null));
    function verificarLicenca() {
      fetch("/api/licenca/status")
        .then((r) => (r.ok ? r.json() : null))
        .then((dados) => {
          if (!dados) return;
          setLicenca(dados);
          if (dados.bloqueado && caminho !== "/bloqueado") {
            window.location.href = "/bloqueado";
          }
        })
        .catch(() => null);
    }
    verificarLicenca();
    const timer = setInterval(verificarLicenca, 10 * 60 * 1000);
    return () => clearInterval(timer);
  }, [caminho]);

  useEffect(() => {
    if (!sessao) return;
    function verificar() {
      if (lembreteAtivo.current) return;
      const agora = new Date();
      const minutos = agora.getHours() * 60 + agora.getMinutes();
      if (minutos < HORA_LEMBRETE) return;
      const dia = agora.toISOString().slice(0, 10);
      const chave = `aleth-lembrete-backup-${dia}`;
      try {
        if (localStorage.getItem(chave)) return;
        localStorage.setItem(chave, "1");
      } catch {
        return;
      }
      lembreteAtivo.current = true;
      setTextoLembrete(
        `São ${agora.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })} — hora do backup de hoje!`
      );
      setLembrete(true);
    }
    verificar();
    const timer = setInterval(verificar, 30 * 1000);
    return () => clearInterval(timer);
  }, [sessao]);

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

  async function backupPeloMenu() {
    if (fazendoBackup) return;
    setFazendoBackup(true);
    setMensagemBackup("Criando backup...");
    try {
      setMensagemBackup(await fazerBackup());
    } finally {
      setFazendoBackup(false);
    }
  }

  async function backupPeloLembrete() {
    setTextoLembrete("Criando backup...");
    try {
      const mensagem = await fazerBackup();
      setTextoLembrete(mensagem);
      setTimeout(() => setLembrete(false), 4000);
    } catch {
      setTextoLembrete("Não foi possível criar o backup agora.");
      setTimeout(() => setLembrete(false), 4000);
    }
  }

  return (
    <nav className="lateral">
      <div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.jpg" alt="Aleth Metas" className="logo-img" />
        <div className="logo-sub">Meu Comercial | Sanpack</div>
      </div>
      {licenca?.emAtraso && !licenca?.bloqueado && (
        <Link href="/bloqueado" className="aviso-licenca">
          ⚠️ Mensalidade pendente — bloqueio em {licenca.diasParaBloqueio} dia(s). Clique para
          regularizar.
        </Link>
      )}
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
        <div className="area-backup">
          <button className="botao secundario pequeno" onClick={backupPeloMenu} disabled={fazendoBackup}>
            💾 Fazer backup
          </button>
          {mensagemBackup && <div className="msg-atualizacao">{mensagemBackup}</div>}
        </div>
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
      {lembrete && (
        <div className="toast-lembrete" role="alert">
          <div className="toast-titulo">🔔 Lembrete de backup</div>
          <div className="toast-texto">{textoLembrete}</div>
          <div className="toast-acoes">
            <button className="botao pequeno" onClick={backupPeloLembrete}>
              Fazer backup agora
            </button>
            <button
              className="botao secundario pequeno"
              onClick={() => {
                setLembrete(false);
                lembreteAtivo.current = false;
              }}
            >
              Fechar
            </button>
          </div>
        </div>
      )}
    </nav>
  );
}
