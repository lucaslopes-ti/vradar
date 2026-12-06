import type { NextConfig } from "next";
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin();

const nextConfig: NextConfig = {
  images: {
    qualities: [75, 85],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'img.youtube.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'i.ytimg.com',
        port: '',
        pathname: '/**',
      },
    ],
  },
  async redirects() {
    // 301 redirects: old /campeonato/* URLs → new SEO-friendly URLs.
    // Old URLs also still work via the rewrites below (no redirect) for safety;
    // these redirects are the preferred path for SEO and bookmarks.
    return [
      { source: '/pt/campeonato', destination: '/pt/torneio-valorant', permanent: true },
      { source: '/pt/campeonato/inscrever', destination: '/pt/torneio-valorant/inscrever', permanent: true },
      { source: '/pt/campeonato/times', destination: '/pt/torneio-valorant/times', permanent: true },
      { source: '/pt/campeonato/sucesso', destination: '/pt/torneio-valorant/sucesso', permanent: true },
      { source: '/campeonato/videos', destination: '/torneio-valorant/videos', permanent: true },
      { source: '/en/campeonato', destination: '/en/valorant-tournament', permanent: true },
      { source: '/en/campeonato/inscrever', destination: '/en/valorant-tournament/register', permanent: true },
      { source: '/en/campeonato/times', destination: '/en/valorant-tournament/teams', permanent: true },
      { source: '/en/campeonato/sucesso', destination: '/en/valorant-tournament/success', permanent: true },
      { source: '/en/campeonato/videos', destination: '/en/valorant-tournament/videos', permanent: true },
    ];
  },
  async rewrites() {
    // Friendly URLs → internal /[locale]/campeonato/* paths
    return [
      // PT
      { source: '/pt/torneio-valorant', destination: '/pt/campeonato' },
      { source: '/pt/torneio-valorant/inscrever', destination: '/pt/campeonato/inscrever' },
      { source: '/pt/torneio-valorant/times', destination: '/pt/campeonato/times' },
      { source: '/pt/torneio-valorant/sucesso', destination: '/pt/campeonato/sucesso' },
      { source: '/pt/torneio-valorant/videos', destination: '/pt/campeonato/videos' },
      // EN
      { source: '/en/valorant-tournament', destination: '/en/campeonato' },
      { source: '/en/valorant-tournament/register', destination: '/en/campeonato/inscrever' },
      { source: '/en/valorant-tournament/teams', destination: '/en/campeonato/times' },
      { source: '/en/valorant-tournament/success', destination: '/en/campeonato/sucesso' },
      { source: '/en/valorant-tournament/videos', destination: '/en/campeonato/videos' },
    ];
  },
};

export default withNextIntl(nextConfig);
