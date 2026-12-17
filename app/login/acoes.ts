'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { COOKIE_DEMO, destinoSeguro, supabaseLigado } from '@/lib/config';
import { franqueadosDemo } from '@/lib/dados';
import { clienteServidor } from '@/lib/supabase/servidor';

export type EstadoLogin = { erro: string | null; email: string };

/** Login de verdade: e-mail e senha no Supabase Auth. Quem vê o quê é decidido pelo banco (RLS). */
export async function entrar(_anterior: EstadoLogin, form: FormData): Promise<EstadoLogin> {
  // aceita o e-mail com espaços ou maiúsculas e arruma sozinho
  const email = String(form.get('email') ?? '').trim().toLowerCase();
  const senha = String(form.get('senha') ?? '');
  const volta = destinoSeguro(String(form.get('volta') ?? ''));

  if (!supabaseLigado) return { erro: 'O banco ainda não está ligado neste site. Use o modo demonstração.', email };
  if (!email || !senha) return { erro: 'Preencha o e-mail e a senha para entrar.', email };

  const supabase = await clienteServidor();
  const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
  if (error) {
    const credenciais = error.code === 'invalid_credentials' || error.status === 400;
    return {
      erro: credenciais
        ? 'E-mail ou senha não conferem. Confira os dois e tente de novo.'
        : 'Não foi possível falar com o banco agora. Tente de novo em instantes.',
      email,
    };
  }
  redirect(volta);
}

/** Modo demonstração (sem banco): guarda só qual perfil foi escolhido. */
export async function entrarDemo(form: FormData) {
  if (supabaseLigado) redirect('/login');
  const perfil = String(form.get('perfil') ?? 'prisma');
  const volta = destinoSeguro(String(form.get('volta') ?? ''));

  let valor = 'prisma';
  if (perfil !== 'prisma') {
    const existe = franqueadosDemo().some((f) => f.nome === perfil);
    if (!existe) redirect('/login');
    valor = `f:${encodeURIComponent(perfil)}`;
  }

  (await cookies()).set(COOKIE_DEMO, valor, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 8,
  });
  // quem troca de perfil não deve cair numa loja que o novo perfil não vê
  redirect(perfil === 'prisma' ? volta : '/');
}

export async function sair() {
  if (supabaseLigado) {
    const supabase = await clienteServidor();
    // só neste aparelho: o padrão é encerrar a conta em todos, e uma conta pode estar aberta em mais de um
    await supabase.auth.signOut({ scope: 'local' });
  } else {
    (await cookies()).delete(COOKIE_DEMO);
  }
  redirect('/login');
}
