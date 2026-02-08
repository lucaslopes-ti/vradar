import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "VRadar - Acessibilidade Visual para Gamers Surdos",
  description: "Ferramenta de acessibilidade visual para jogadores surdos em jogos FPS. Veja sons do jogo como indicadores visuais.",
  keywords: ["VRadar", "acessibilidade", "deaf gamers", "FPS", "radar visual", "jogadores surdos"],
  authors: [{ name: "VRadar" }],
  openGraph: {
    title: "VRadar - Play FPS Like Never Before",
    description: "Visual accessibility tool for deaf gamers. See game sounds as visual indicators.",
    type: "website",
    locale: "pt_BR",
    alternateLocale: "en_US",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
