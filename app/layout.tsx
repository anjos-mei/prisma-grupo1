import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Mono, IBM_Plex_Sans } from 'next/font/google';
import './globals.css';

// Fontes servidas pelo próprio site (o navegador não fala com o Google).
const plex = IBM_Plex_Sans({ subsets: ['latin'], variable: '--fonte-plex', display: 'swap' });
const plexMono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--fonte-plex-mono', display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'Prisma: auditorias da rede Grão Dourado', template: '%s | Prisma' },
  description: 'Portal de auditorias das lojas da rede Grão Dourado, para a equipe Prisma e os franqueados.',
  robots: { index: false, follow: false },
  // versão no ar: o commit do GitHub que a Vercel publicou ('local' no computador)
  other: { versao: (process.env.VERCEL_GIT_COMMIT_SHA ?? 'local').slice(0, 7) },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#f8f9fb',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${plex.variable} ${plexMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
