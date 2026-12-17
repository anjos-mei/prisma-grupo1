// Chaves PÚBLICAS do Supabase (botão "Connect" do projeto > aba .env.local).
// Ficam no .env.local (que não sobe pro GitHub) e nas variáveis de ambiente da Vercel.
// A chave secreta (service_role / sb_secret_) NUNCA entra aqui: ela é só do bot.

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_CHAVE_PUBLICA =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';

/** Sem as chaves, o site roda em modo demonstração com os dados do material da Prisma. */
export const supabaseLigado = Boolean(SUPABASE_URL && SUPABASE_CHAVE_PUBLICA);

export const COOKIE_DEMO = 'prisma_demo';

/** Tema escolhido nas configurações ('claro' ou 'escuro'). Sem o cookie, o site segue o tema do sistema. */
export const COOKIE_TEMA = 'prisma_tema';
export type Tema = 'claro' | 'escuro';
export const lerTema = (v: string | undefined): Tema | undefined => (v === 'claro' || v === 'escuro' ? v : undefined);
/** Cor da barra do navegador no celular: o fundo de cada tema (--bg). */
export const COR_DA_BARRA: Record<Tema, string> = { claro: '#f7f9fc', escuro: '#0e1218' };

/**
 * Só aceita voltar para uma página do próprio site depois do login. Quem lê o endereço é o mesmo leitor do navegador,
 * que ignora tabulação e troca "\\" por "/": conferir só o começo do texto deixaria passar "/<tab>/outro-site.com".
 */
export function destinoSeguro(v: string | null | undefined) {
  if (!v?.startsWith('/')) return '/';
  try {
    const base = 'http://portal.invalid';
    const u = new URL(v, base);
    const destino = u.pathname + u.search + u.hash;
    return u.origin === base && !destino.startsWith('//') ? destino : '/';
  } catch {
    return '/';
  }
}
