import type { Metadata, Viewport } from "next";
import "./globals.css";

export const viewport: Viewport = {
  themeColor: '#0A0A0A',
  width: 'device-width',
  initialScale: 1,
  colorScheme: 'dark',
};

export const metadata: Metadata = {
  title: "VRadar - Acessibilidade Visual para Gamers Surdos",
  description: "Ferramenta de acessibilidade visual para jogadores surdos em jogos FPS. Transforme sons do jogo em um radar visual preciso — passos, tiros e explosões.",
  keywords: ["VRadar", "acessibilidade", "deaf gamers", "FPS", "radar visual", "jogadores surdos", "accessibility", "gaming", "CS2", "Valorant"],
  authors: [{ name: "VRadar" }],
  metadataBase: new URL('https://vradar.com.br'),
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
    ],
    apple: [
      { url: "/images/Logotipo sem fundo Vradar.png" },
    ],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
    },
  },
  openGraph: {
    title: "VRadar - Acessibilidade Visual para Gamers Surdos",
    description: "Transforme todos os sons do jogo em um radar visual preciso. Saiba exatamente de onde vem cada tiro, cada passo, cada explosão.",
    type: "website",
    locale: "pt_BR",
    alternateLocale: "en_US",
    siteName: "VRadar",
  },
  twitter: {
    card: "summary_large_image",
    title: "VRadar - Acessibilidade Visual para Gamers Surdos",
    description: "Transforme sons do jogo em indicadores visuais. Jogue FPS sem limites.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <>
      {children}
    </>
  );
}
