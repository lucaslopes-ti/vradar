import { MetadataRoute } from 'next';
import { INDEXABLE_ROUTES, SEO_LOCALES, absoluteUrl, languageAlternates } from '@/lib/seo';

/**
 * Sitemap with only public, unauthenticated 200 routes on the canonical host.
 *
 * Intentionally omitted:
 * - /download (permanent redirect to the tutorial)
 * - auth screens, member, admin, checkout and tournament registration/success/videos
 * - the legacy /campeonato/* and /pt/* aliases (they redirect)
 *
 * No lastModified: the app has no reliable per-page modification timestamp, and
 * emitting `new Date()` on every request is a fake signal.
 */
export default function sitemap(): MetadataRoute.Sitemap {
    return INDEXABLE_ROUTES.flatMap(({ route, changeFrequency, priority }) =>
        SEO_LOCALES.map((locale) => ({
            url: absoluteUrl(route, locale),
            changeFrequency,
            priority,
            alternates: {
                languages: languageAlternates(route),
            },
        }))
    );
}
