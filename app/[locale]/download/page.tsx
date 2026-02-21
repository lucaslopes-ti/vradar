import TutorialPage from '../tutorial/page';
import { redirect } from 'next/navigation';

export default function DownloadPage() {
  // Redireciona para o tutorial de instalação TabMem
  return <TutorialPage />;
}
