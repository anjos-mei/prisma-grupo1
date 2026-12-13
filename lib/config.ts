// Chaves PÚBLICAS do Supabase (botão "Connect" do projeto > aba .env.local).
// Ficam no .env.local (que não sobe pro GitHub) e nas variáveis de ambiente da Vercel.
// A chave secreta (service_role / sb_secret_) NUNCA entra aqui: ela é só do bot.

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_CHAVE_PUBLICA =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';

/** Sem as chaves, o site roda em modo demonstração com os dados do material da Prisma. */
export const supabaseLigado = Boolean(SUPABASE_URL && SUPABASE_CHAVE_PUBLICA);

export const COOKIE_DEMO = 'prisma_demo';

/** Só aceita voltar para uma página do próprio site depois do login. */
export function destinoSeguro(v: string | null | undefined) {
  return v && v.startsWith('/') && !v.startsWith('//') && !v.startsWith('/\\') ? v : '/';
}
