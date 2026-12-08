import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Aleth Metas — Controle Comercial",
  description: "Controle de pedidos, faturamentos, metas, orçamentos e comissões Sanpack.",
  icons: { icon: "/icon.png", apple: "/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

const abas = [
  { href: "/", rotulo: "📊 Painel de desempenho" },
  { href: "/pedidos", rotulo: "📦 Pedidos" },
  { href: "/faturamentos", rotulo: "🧾 Faturamentos" },
  { href: "/orcamentos", rotulo: "📨 Orçamentos" },
  { href: "/metas", rotulo: "🎯 Metas e comissões" },
  { href: "/importar", rotulo: "📥 Importar relatórios" },
  { href: "/historico", rotulo: "🗂️ Relatórios mensais" },
];

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <div className="app">
          <nav className="lateral">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.jpg" alt="Aleth Metas" className="logo-img" />
            <div className="logo-sub">Meu Comercial | Sanpack</div>
            {abas.map((a) => (
              <Link key={a.href} href={a.href}>
                {a.rotulo}
              </Link>
            ))}
            <div className="rodape">
              <span>Desenvolvido por</span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/desenvolvido-por.jpg" alt="Mattos Tech — Tecnologia que resolve" />
            </div>
          </nav>
          <main className="conteudo">{children}</main>
        </div>
      </body>
    </html>
  );
}
