import { redirect } from 'next/navigation';

export default function DownloadPage({ params }: { params: Promise<{ locale: string }> }) {
    // Redirect to tutorial page for SEO (avoid duplicate content)
    redirect('/tutorial');
}
