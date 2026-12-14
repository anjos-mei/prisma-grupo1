import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Mono, IBM_Plex_Sans } from 'next/font/google';
import { cookies } from 'next/headers';
import { COOKIE_TEMA, COR_DA_BARRA, lerTema } from '@/lib/config';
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

// O tema escolhido vem num cookie e é aplicado aqui, no servidor: a página já chega na cor certa, sem piscar.
export async function generateViewport(): Promise<Viewport> {
  const tema = lerTema((await cookies()).get(COOKIE_TEMA)?.value);
  return {
    width: 'device-width',
    initialScale: 1,
    viewportFit: 'cover',
    colorScheme: tema === 'escuro' ? 'dark' : tema === 'claro' ? 'light' : 'light dark',
    themeColor: tema
      ? COR_DA_BARRA[tema]
      : [
          { media: '(prefers-color-scheme: light)', color: COR_DA_BARRA.claro },
          { media: '(prefers-color-scheme: dark)', color: COR_DA_BARRA.escuro },
        ],
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const tema = lerTema((await cookies()).get(COOKIE_TEMA)?.value);
  return (
    <html lang="pt-BR" className={`${plex.variable} ${plexMono.variable}`} data-tema={tema}>
      <body>{children}</body>
    </html>
  );
}
