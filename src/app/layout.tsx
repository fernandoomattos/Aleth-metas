import type { Metadata, Viewport } from "next";
import "./globals.css";
import type { ReactNode } from "react";
import MenuLateral from "@/components/MenuLateral";

export const metadata: Metadata = {
  title: "Aleth Meta Controll — Controle Comercial",
  description: "Controle de pedidos, faturamentos, metas, orçamentos e comissões Sanpack.",
  icons: { icon: "/icon.png", apple: "/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <div className="app">
          <MenuLateral />
          <main className="conteudo">{children}</main>
        </div>
      </body>
    </html>
  );
}
