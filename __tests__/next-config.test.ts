import nextConfig from '../next.config';

describe('next.config redirects', () => {
    it('should permanently redirect internal /campeonato/videos URLs to the public video URLs', async () => {
        const redirects = await nextConfig.redirects!();
        expect(redirects).toEqual(
            expect.arrayContaining([
                // PT: prefix-less, since next-intl (localePrefix: as-needed) strips the /pt prefix
                { source: '/campeonato/videos', destination: '/torneio-valorant/videos', permanent: true },
                { source: '/en/campeonato/videos', destination: '/en/valorant-tournament/videos', permanent: true },
            ])
        );
    });

    it('should preserve the existing base/inscrever/times/sucesso redirects', async () => {
        const redirects = await nextConfig.redirects!();
        expect(redirects).toHaveLength(10);
        expect(redirects).toEqual(
            expect.arrayContaining([
                { source: '/pt/campeonato', destination: '/pt/torneio-valorant', permanent: true },
                { source: '/pt/campeonato/inscrever', destination: '/pt/torneio-valorant/inscrever', permanent: true },
                { source: '/pt/campeonato/times', destination: '/pt/torneio-valorant/times', permanent: true },
                { source: '/pt/campeonato/sucesso', destination: '/pt/torneio-valorant/sucesso', permanent: true },
                { source: '/en/campeonato', destination: '/en/valorant-tournament', permanent: true },
                { source: '/en/campeonato/inscrever', destination: '/en/valorant-tournament/register', permanent: true },
                { source: '/en/campeonato/times', destination: '/en/valorant-tournament/teams', permanent: true },
                { source: '/en/campeonato/sucesso', destination: '/en/valorant-tournament/success', permanent: true },
            ])
        );
    });
});

describe('next.config rewrites', () => {
    it('should rewrite the public video URLs to the internal /campeonato/videos routes', async () => {
        const rewrites = await nextConfig.rewrites!();
        expect(rewrites).toEqual(
            expect.arrayContaining([
                // PT: prefixed, since next-intl (localePrefix: as-needed) rewrites
                // /torneio-valorant/videos to /pt/torneio-valorant/videos before next.config rewrites
                { source: '/pt/torneio-valorant/videos', destination: '/pt/campeonato/videos' },
                { source: '/en/valorant-tournament/videos', destination: '/en/campeonato/videos' },
            ])
        );
    });

    it('should preserve the existing base/inscrever/times/sucesso rewrites', async () => {
        const rewrites = await nextConfig.rewrites!();
        expect(rewrites).toHaveLength(10);
        expect(rewrites).toEqual(
            expect.arrayContaining([
                { source: '/pt/torneio-valorant', destination: '/pt/campeonato' },
                { source: '/pt/torneio-valorant/inscrever', destination: '/pt/campeonato/inscrever' },
                { source: '/pt/torneio-valorant/times', destination: '/pt/campeonato/times' },
                { source: '/pt/torneio-valorant/sucesso', destination: '/pt/campeonato/sucesso' },
                { source: '/en/valorant-tournament', destination: '/en/campeonato' },
                { source: '/en/valorant-tournament/register', destination: '/en/campeonato/inscrever' },
                { source: '/en/valorant-tournament/teams', destination: '/en/campeonato/times' },
                { source: '/en/valorant-tournament/success', destination: '/en/campeonato/sucesso' },
            ])
        );
    });
});