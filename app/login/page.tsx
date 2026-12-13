import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Marca } from '@/components/icone';
import { destinoSeguro, supabaseLigado } from '@/lib/config';
import { franqueadosDemo } from '@/lib/dados';
import { plural } from '@/lib/formato';
import { obterSessao } from '@/lib/sessao';
import { entrarDemo } from './acoes';
import { FormEntrar } from './form';

export const metadata: Metadata = { title: 'Entrar' };

export default async function PaginaLogin({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const volta = destinoSeguro(typeof sp.volta === 'string' ? sp.volta : null);
  if (await obterSessao()) redirect(volta);

  return (
    <main className="login">
      <div className="login-caixa">
        <Marca sub="Rede Grão Dourado" />
        <div className="login-texto">
          <h1>Entrar no portal de auditorias</h1>
          <p className="apoio">
            {supabaseLigado
              ? 'A equipe Prisma vê as 32 lojas da rede. Cada franqueado vê só as próprias lojas.'
              : 'O banco ainda não está ligado. Escolha um perfil para ver o site com os dados do material da Prisma.'}
          </p>
        </div>

        {supabaseLigado ? (
          <>
            <FormEntrar volta={volta} />
            <p className="login-rodape">
              O acesso é criado pela equipe Prisma. Se a senha não funcionar, fale com quem cuida da sua conta.
            </p>
          </>
        ) : (
          <>
            <form action={entrarDemo} className="form">
              <input type="hidden" name="volta" value={volta} />
              <input type="hidden" name="perfil" value="prisma" />
              <button type="submit" className="btn btn-primario">
                Entrar como equipe Prisma
              </button>
            </form>
            <form action={entrarDemo} className="form">
              <p className="ou">ou veja como um franqueado</p>
              <input type="hidden" name="volta" value="/" />
              <div className="campo">
                <label htmlFor="perfil">Franqueado</label>
                <select id="perfil" name="perfil" defaultValue={franqueadosDemo()[0]?.nome}>
                  {franqueadosDemo().map((f) => (
                    <option key={f.nome} value={f.nome}>
                      {f.nome} ({plural(f.lojas, 'loja', 'lojas')})
                    </option>
                  ))}
                </select>
              </div>
              <button type="submit" className="btn btn-secundario">
                Entrar como franqueado
              </button>
              <p className="login-rodape">
                Modo demonstração, sem senha. Quando as chaves do Supabase entrarem no site, esta tela passa a pedir e-mail e
                senha.
              </p>
            </form>
          </>
        )}
      </div>
    </main>
  );
}
