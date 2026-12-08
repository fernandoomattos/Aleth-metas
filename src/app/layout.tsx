import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Sanpack Comercial — Painel de Vendas",
  description: "Controle de pedidos, faturamentos, metas, orçamentos e comissões.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

const abas = [
  { href: "/", rotulo: "📊 Dashboard" },
  { href: "/pedidos", rotulo: "📦 Pedidos" },
  { href: "/faturamentos", rotulo: "🧾 Faturamentos" },
  { href: "/orcamentos", rotulo: "📨 Orçamentos" },
  { href: "/metas", rotulo: "🎯 Metas & Comissões" },
  { href: "/importar", rotulo: "📥 Importar" },
  { href: "/historico", rotulo: "🗂️ Histórico" },
];

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <div className="app">
          <nav className="lateral">
            <div className="logo">
              San<span>pack</span>
            </div>
            {abas.map((a) => (
              <Link key={a.href} href={a.href}>
                {a.rotulo}
              </Link>
            ))}
            <div className="rodape">Sistema de controle comercial</div>
          </nav>
          <main className="conteudo">{children}</main>
        </div>
      </body>
    </html>
  );
}
