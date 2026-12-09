"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

type Sessao = { nome: string; papel: string } | null;

type Licenca = {
  emAtraso: boolean;
  bloqueado: boolean;
  diasParaBloqueio: number;
  offlineExpirado: boolean;
  offlineDias: number;
} | null;

const abas = [
  { href: "/", rotulo: "📊 Painel de desempenho", icone: "📊" },
  { href: "/pedidos", rotulo: "📦 Pedidos", icone: "📦" },
  { href: "/faturamentos", rotulo: "🧾 Faturamentos", icone: "🧾" },
  { href: "/orcamentos", rotulo: "📨 Orçamentos", icone: "📨" },
  { href: "/metas", rotulo: "🎯 Metas e comissões", icone: "🎯" },
  { href: "/importar", rotulo: "📥 Importar relatórios", icone: "📥" },
  { href: "/historico", rotulo: "🗂️ Relatórios mensais", icone: "🗂️" },
];

const HORA_LEMBRETE = 17 * 60 + 15;

export default function MenuLateral() {
  const [sessao, setSessao] = useState<Sessao>(null);
  const [atualizando, setAtualizando] = useState(false);
  const [mensagemAtualizacao, setMensagemAtualizacao] = useState("");
  const [mensagemBackup, setMensagemBackup] = useState("");
  const [fazendoBackup, setFazendoBackup] = useState(false);
  const [sinoAtivo, setSinoAtivo] = useState(false);
  const [modalBackup, setModalBackup] = useState(false);
  const [licenca, setLicenca] = useState<Licenca>(null);
  const [recolhido, setRecolhido] = useState(false);
  const sinoProcessado = useRef(false);

  const caminho = usePathname();
  const router = useRouter();

  useEffect(() => {
    try {
      setRecolhido(localStorage.getItem("aleth-menu-recolhido") === "1");
    } catch {
      /* preferência indisponível */
    }
  }, []);

  function alternarMenu() {
    setRecolhido((atual) => {
      const novo = !atual;
      try {
        localStorage.setItem("aleth-menu-recolhido", novo ? "1" : "0");
      } catch {
        /* preferência indisponível */
      }
      return novo;
    });
  }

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
      if (sinoProcessado.current) return;
      const agora = new Date();
      const minutos = agora.getHours() * 60 + agora.getMinutes();
      if (minutos < HORA_LEMBRETE) {
        setSinoAtivo(false);
        return;
      }
      const dia = agora.toISOString().slice(0, 10);
      const chave = `aleth-lembrete-backup-${dia}`;
      try {
        if (localStorage.getItem(chave)) return;
      } catch {
        return;
      }
      setSinoAtivo(true);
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

  async function backupAgora() {
    if (fazendoBackup) return;
    setFazendoBackup(true);
    setMensagemBackup("Criando backup...");
    try {
      setMensagemBackup(await fazerBackup());
      sinoProcessado.current = true;
      setSinoAtivo(false);
      try {
        const dia = new Date().toISOString().slice(0, 10);
        localStorage.setItem(`aleth-lembrete-backup-${dia}`, "1");
      } catch {
        /* preferência indisponível */
      }
    } finally {
      setFazendoBackup(false);
    }
  }

  function abrirModalBackup() {
    setMensagemBackup("");
    setModalBackup(true);
  }

  return (
    <nav className={`lateral${recolhido ? " recolhido" : ""}`}>
      <div className="lateral-topo">
        <div className="logo-bloco">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.jpg" alt="Aleth Meta Controll" className="logo-img" />
          <div className="logo-sub">Meu Comercial | Sanpack</div>
        </div>
        {sessao && (
          <button
            className={`botao-sino${sinoAtivo ? " piscando" : ""}`}
            onClick={abrirModalBackup}
            title={
              sinoAtivo
                ? "Hora do backup diário. Clique aqui para fazer agora"
                : "Fazer backup do banco de dados"
            }
            aria-label="Backup"
          >
            🔔
            {sinoAtivo && <span className="sino-ponto" />}
          </button>
        )}
      </div>
      {sessao && (
        <button className="botao-recolher" onClick={alternarMenu} title={recolhido ? "Expandir menu" : "Recolher menu"}>
          {recolhido ? "»" : "« Recolher menu"}
        </button>
      )}
      {licenca?.emAtraso && !licenca?.bloqueado && (
        <Link href="/bloqueado" className="aviso-licenca">
          ⚠️ <span className="rotulo">Mensalidade pendente — bloqueio em {licenca.diasParaBloqueio} dia(s). Clique para regularizar.</span>
        </Link>
      )}
      {licenca?.offlineExpirado && !licenca?.bloqueado && (
        <div className="aviso-licenca">
          🌐 <span className="rotulo">Sem internet há {licenca.offlineDias} dias. Conecte o computador à internet para validar a licença.</span>
        </div>
      )}
      {abas.map((a) => (
        <Link key={a.href} href={a.href} className={caminho === a.href ? "ativo" : undefined} title={a.rotulo}>
          <span className="icone">{a.icone}</span>
          <span className="rotulo">{a.rotulo.replace(/^\S+\s/, "")}</span>
        </Link>
      ))}
      {sessao?.papel === "SUPORTE" && (
        <>
          <Link href="/suporte" className={caminho === "/suporte" ? "ativo" : undefined} title="🛠️ Consulta SQL">
            <span className="icone">🛠️</span>
            <span className="rotulo">Consulta SQL</span>
          </Link>
          <button
            className="botao secundario pequeno botao-atualizar"
            onClick={atualizarVersao}
            disabled={atualizando}
            title="⬆️ Atualizar versão"
          >
            <span className="icone">⬆️</span>
            <span className="rotulo">Atualizar versão</span>
          </button>
          {mensagemAtualizacao && recolhido === false && (
            <div className="msg-atualizacao">{mensagemAtualizacao}</div>
          )}
        </>
      )}
      {sessao?.papel === "ADMIN" && (
        <Link href="/usuarios" className={caminho === "/usuarios" ? "ativo" : undefined} title="👥 Usuários">
          <span className="icone">👥</span>
          <span className="rotulo">Usuários</span>
        </Link>
      )}
      {sessao && (
        <div className="area-backup">
          <button className="botao secundario pequeno" onClick={abrirModalBackup} disabled={fazendoBackup} title="💾 Fazer backup">
            <span className="icone">💾</span>
            <span className="rotulo">Fazer backup</span>
          </button>
          {mensagemBackup && recolhido === false && <div className="msg-atualizacao">{mensagemBackup}</div>}
        </div>
      )}
      {sessao && (
        <div className="usuario-logado">
          <div className="usuario-nome">{recolhido ? sessao.nome.slice(0, 1) : sessao.nome}</div>
          <button className="botao secundario pequeno" onClick={sair}>
            {recolhido ? "⎋" : "Sair"}
          </button>
        </div>
      )}
      <div className="rodape">
        <span>Desenvolvido por</span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/desenvolvido-por.jpg" alt="Mattos Tech — Tecnologia que resolve" />
      </div>
      {modalBackup && (
        <div className="modal-fundo" onClick={() => setModalBackup(false)}>
          <div className="modal-caixa" onClick={(e) => e.stopPropagation()} role="dialog">
            <div className="modal-titulo">🔔 {sinoAtivo ? "Hora do backup diário" : "Backup do banco de dados"}</div>
            <div className="modal-texto">
              {sinoAtivo
                ? "Hora do backup diário. Clique aqui para fazer agora."
                : "Cria uma cópia do banco de dados com o prefixo bkp-. O backup sai criptografado."}
            </div>
            {mensagemBackup && <div className="msg-atualizacao">{mensagemBackup}</div>}
            <div className="modal-acoes">
              <button className="botao" onClick={backupAgora} disabled={fazendoBackup}>
                {fazendoBackup ? "Criando..." : "Fazer backup agora"}
              </button>
              <button className="botao secundario" onClick={() => setModalBackup(false)}>
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}
