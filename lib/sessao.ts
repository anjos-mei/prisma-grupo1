import 'server-only';
import { cookies } from 'next/headers';
import { cache } from 'react';
import { COOKIE_DEMO, supabaseLigado } from './config';
import { clienteServidor } from './supabase/servidor';
import type { Sessao, TipoPerfil } from './tipos';

/** Quem está usando o site agora. Uma consulta por requisição (cache do React). */
export const obterSessao = cache(async (): Promise<Sessao | null> => {
  if (!supabaseLigado) {
    const valor = (await cookies()).get(COOKIE_DEMO)?.value;
    if (!valor) return null;
    if (valor === 'prisma') {
      return { modo: 'demo', tipo: 'prisma', franqueado: null, nome: 'Equipe Prisma', email: null };
    }
    const franqueado = decodeURIComponent(valor.replace(/^f:/, ''));
    return { modo: 'demo', tipo: 'franqueado', franqueado, nome: franqueado, email: null };
  }

  const supabase = await clienteServidor();
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) return null;

  const { data: perfil, error } = await supabase
    .from('perfis')
    .select('tipo, franqueado, email')
    .eq('id', user.id)
    .maybeSingle();

  const tipo = perfil?.tipo === 'prisma' || perfil?.tipo === 'franqueado' ? (perfil.tipo as TipoPerfil) : null;
  const franqueado = (perfil?.franqueado as string | null) ?? null;
  const email = (perfil?.email as string | null) ?? user.email ?? null;
  const nome = tipo === 'franqueado' && franqueado ? franqueado : tipo === 'prisma' ? 'Equipe Prisma' : (email ?? 'Usuário');
  return { modo: 'supabase', tipo, franqueado, nome, email, semResposta: Boolean(error) };
});
