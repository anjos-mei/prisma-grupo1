'use client';

import { unstable_rethrow } from 'next/navigation';
import { useActionState } from 'react';
import { Icone } from '@/components/icone';
import { entrar, type EstadoLogin } from './acoes';
import { CampoSenha } from './campo-senha';

const INICIAL: EstadoLogin = { erro: null, email: '' };

/** Sem internet o pedido nem sai: avisa no próprio formulário, em vez de derrubar a tela. */
async function tentarEntrar(anterior: EstadoLogin, form: FormData): Promise<EstadoLogin> {
  try {
    return await entrar(anterior, form);
  } catch (e) {
    unstable_rethrow(e); // o "deu certo, vai para a página" do Next também chega como erro
    return { erro: 'Não deu para falar com o site. Confira a internet e tente de novo.', email: String(form.get('email') ?? '') };
  }
}

export function FormEntrar({ volta }: { volta: string }) {
  const [estado, acao, enviando] = useActionState(tentarEntrar, INICIAL);
  return (
    <form action={acao} className="form" noValidate>
      <input type="hidden" name="volta" value={volta} />
      <div className="campo">
        <label htmlFor="email">E-mail</label>
        <input
          id="email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          defaultValue={estado.email}
          aria-invalid={estado.erro ? true : undefined}
          aria-describedby={estado.erro ? 'erro-login' : undefined}
          required
        />
      </div>
      <div className="campo">
        <label htmlFor="senha">Senha</label>
        <CampoSenha
          id="senha"
          name="senha"
          autoComplete="current-password"
          invalido={Boolean(estado.erro)}
          descritoPor={estado.erro ? 'erro-login' : undefined}
        />
      </div>
      {estado.erro && (
        <p className="erro" id="erro-login" role="alert">
          <Icone nome="alerta" />
          {estado.erro}
        </p>
      )}
      <button type="submit" className="btn btn-primario" disabled={enviando}>
        {enviando ? 'Entrando' : 'Entrar'}
      </button>
    </form>
  );
}
