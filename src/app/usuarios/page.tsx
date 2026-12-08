"use client";

import { useCallback, useEffect, useState } from "react";
import { formatarData } from "@/lib/format";

type Usuario = { id: number; nome: string; papel: string; criadoEm: string };

export default function UsuariosPage() {
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [mensagem, setMensagem] = useState<{ tipo: string; texto: string } | null>(null);
  const [form, setForm] = useState({ nome: "", senha: "", papel: "ADMIN" });

  const carregar = useCallback(async () => {
    const r = await fetch("/api/usuarios");
    if (r.status === 403 || r.status === 401) {
      setMensagem({ tipo: "erro", texto: "Apenas o Admin pode gerenciar usuários." });
      return;
    }
    const dados = await r.json();
    setUsuarios(dados.usuarios ?? []);
  }, []);

  useEffect(() => { carregar(); }, [carregar]);

  async function criar(e: React.FormEvent) {
    e.preventDefault();
    setMensagem(null);
    const r = await fetch("/api/usuarios", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const dados = await r.json();
    if (!r.ok) {
      setMensagem({ tipo: "erro", texto: dados.erro ?? "Erro ao criar usuário." });
      return;
    }
    setMensagem({ tipo: "sucesso", texto: `Usuário ${form.nome} criado!` });
    setForm({ nome: "", senha: "", papel: "ADMIN" });
    carregar();
  }

  async function trocarSenha(u: Usuario) {
    const senha = prompt(`Nova senha para ${u.nome} (4 a 8 caracteres):`);
    if (senha == null) return;
    const r = await fetch(`/api/usuarios/${u.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ senha }),
    });
    const dados = await r.json();
    setMensagem(
      r.ok
        ? { tipo: "sucesso", texto: `Senha de ${u.nome} alterada!` }
        : { tipo: "erro", texto: dados.erro ?? "Erro ao alterar senha." }
    );
  }

  async function excluir(u: Usuario) {
    if (!confirm(`Excluir o usuário ${u.nome}?`)) return;
    const r = await fetch(`/api/usuarios/${u.id}`, { method: "DELETE" });
    const dados = await r.json();
    setMensagem(
      r.ok
        ? { tipo: "sucesso", texto: `Usuário ${u.nome} excluído.` }
        : { tipo: "erro", texto: dados.erro ?? "Erro ao excluir." }
    );
    carregar();
  }

  return (
    <>
      <div className="cabecalho-pagina">
        <div>
          <h1>Cadastro de Usuários</h1>
          <div className="sub">Senhas de 4 a 8 caracteres — qualquer combinação é aceita</div>
        </div>
      </div>

      {mensagem && <div className={`mensagem ${mensagem.tipo}`}>{mensagem.texto}</div>}

      <div className="painel">
        <h2>Novo usuário</h2>
        <form onSubmit={criar}>
          <div className="form-linha">
            <label>Nome do usuário<input value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} maxLength={30} /></label>
            <label>Senha (4 a 8 caracteres)<input value={form.senha} onChange={(e) => setForm({ ...form, senha: e.target.value })} maxLength={8} /></label>
            <label>Perfil
              <select value={form.papel} onChange={(e) => setForm({ ...form, papel: e.target.value })}>
                <option value="ADMIN">Admin — opera o sistema e gerencia usuários</option>
                <option value="SUPORTE">Suporte — inclui o console SQL</option>
              </select>
            </label>
          </div>
          <div className="acoes">
            <button className="botao" type="submit">Criar usuário</button>
          </div>
        </form>
      </div>

      <div className="painel">
        <h2>Usuários cadastrados</h2>
        <div className="tabela-wrap">
          <table>
            <thead>
              <tr><th>Nome</th><th>Perfil</th><th>Criado em</th><th></th></tr>
            </thead>
            <tbody>
              {usuarios.map((u) => (
                <tr key={u.id}>
                  <td><b>{u.nome}</b></td>
                  <td>{u.papel === "SUPORTE" ? "Suporte (com console SQL)" : "Admin"}</td>
                  <td>{formatarData(u.criadoEm)}</td>
                  <td>
                    <button className="botao secundario pequeno" onClick={() => trocarSenha(u)}>Alterar senha</button>{" "}
                    <button className="botao perigo pequeno" onClick={() => excluir(u)}>Excluir</button>
                  </td>
                </tr>
              ))}
              {usuarios.length === 0 && (
                <tr><td colSpan={4}><div className="vazio">Nenhum usuário encontrado.</div></td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
