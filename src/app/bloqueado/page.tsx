"use client";

import { useEffect, useState } from "react";

type Status = {
  mesPago: string;
  mesAtual: string;
  diaVencimento: number;
  diaBloqueio: number;
  bloqueado: boolean;
};

type Sessao = { nome: string; papel: string } | null;

function rotuloMes(mes: string): string {
  const [ano, m] = mes.split("-");
  const nomes = [
    "janeiro", "fevereiro", "março", "abril", "maio", "junho",
    "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
  ];
  return `${nomes[Number(m) - 1]}/${ano}`;
}

export default function BloqueadoPage() {
  const [status, setStatus] = useState<Status | null>(null);
  const [sessao, setSessao] = useState<Sessao>(null);
  const [mes, setMes] = useState("");
  const [mensagem, setMensagem] = useState<{ tipo: string; texto: string } | null>(null);
  const [liberando, setLiberando] = useState(false);

  useEffect(() => {
    fetch("/api/licenca/status")
      .then((r) => r.json())
      .then((dados) => {
        setStatus(dados);
        setMes(dados.mesAtual ?? "");
      })
      .catch(() => null);
    fetch("/api/auth/sessao")
      .then((r) => (r.ok ? r.json() : null))
      .then(setSessao)
      .catch(() => setSessao(null));
  }, []);

  async function liberar(e: React.FormEvent) {
    e.preventDefault();
    if (liberando) return;
    setLiberando(true);
    setMensagem(null);
    try {
      const r = await fetch("/api/licenca/liberar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mes }),
      });
      const dados = await r.json();
      if (r.ok && dados.ok) {
        setMensagem({ tipo: "sucesso", texto: String(dados.mensagem ?? "Licença liberada!") });
        setTimeout(() => {
          window.location.href = "/";
        }, 2500);
      } else {
        setMensagem({ tipo: "erro", texto: dados.erro ?? "Não foi possível liberar." });
      }
    } catch {
      setMensagem({ tipo: "erro", texto: "Falha de conexão." });
    } finally {
      setLiberando(false);
    }
  }

  return (
    <div className="tela-login">
      <div className="caixa-login caixa-bloqueio">
        <div className="cadeado">🔒</div>
        <h1>Sistema bloqueado</h1>
        <p className="bloqueio-texto">
          A mensalidade da licença de uso está pendente. O vencimento é no{" "}
          <b>dia {status?.diaVencimento ?? 10} de cada mês</b> e o bloqueio acontece{" "}
          <b>5 dias depois</b> (dia {status?.diaBloqueio ?? 15}) quando o pagamento não é confirmado.
        </p>
        {status && (
          <p className="bloqueio-texto">
            Último mês pago: <b>{rotuloMes(status.mesPago)}</b> — mês corrente:{" "}
            <b>{rotuloMes(status.mesAtual)}</b>.
          </p>
        )}
        <p className="bloqueio-texto">
          Após confirmar o pagamento com a <b>Mattos Tech</b>, o usuário <b>Suporte</b> libera o uso
          aqui mesmo, em segundos:
        </p>

        {sessao?.papel === "SUPORTE" ? (
          <form className="form-liberar" onSubmit={liberar}>
            <label>
              Mês pago
              <input type="month" value={mes} onChange={(e) => setMes(e.target.value)} required />
            </label>
            <button className="botao" type="submit" disabled={liberando || !mes}>
              {liberando ? "Liberando..." : "🔑 Liberar uso do sistema"}
            </button>
          </form>
        ) : (
          <div className="mensagem info">
            Entre em contato com o suporte para regularizar o pagamento — após a confirmação, a liberação
            é feita aqui mesmo pelo usuário <b>Suporte</b>.
          </div>
        )}

        {mensagem && <div className={`mensagem ${mensagem.tipo}`}>{mensagem.texto}</div>}

        <div className="contato-suporte">
          <div className="contato-titulo">Precisa de ajuda? Fale com o suporte:</div>
          <div className="contato-acoes">
            <a
              className="botao-zap"
              href="https://wa.me/554899196957?text=Ol%C3%A1!%20Sou%20usu%C3%A1rio%20do%20Aleth%20MetaControl%20e%20preciso%20de%20ajuda%20com%20a%20licen%C3%A7a%2Fpagamento%20do%20sistema."
              target="_blank"
              rel="noreferrer"
            >
              💬 WhatsApp: (48) 99196-957
            </a>
            <a
              className="botao-insta"
              href="https://instagram.com/mattostech.tb"
              target="_blank"
              rel="noreferrer"
            >
              📷 @mattostech.tb
            </a>
          </div>
          <div className="contato-nota">
            O contato com o suporte é <b>estritamente via WhatsApp</b> — Mattos Tech.
          </div>
        </div>

        <div className="bloqueio-rodape">
          Mattos Tech — Tecnologia que resolve
        </div>
      </div>
    </div>
  );
}
