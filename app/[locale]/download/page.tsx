import { permanentRedirect } from 'next/navigation';
import { SEO_ROUTES, localizedPath } from '@/lib/seo';

// /download is a permanent alias of the installation guide (avoids duplicate
// content). Keep the visitor's locale: EN must land on /en/tutorial, not PT.
export default async function DownloadPage({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    permanentRedirect(localizedPath(SEO_ROUTES.tutorial, locale));
}
