'use client';

import { useActionState } from 'react';
import { Icone } from '@/components/icone';
import { entrar, type EstadoLogin } from './acoes';

const INICIAL: EstadoLogin = { erro: null, email: '' };

export function FormEntrar({ volta }: { volta: string }) {
  const [estado, acao, enviando] = useActionState(entrar, INICIAL);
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
        <input
          id="senha"
          name="senha"
          type="password"
          autoComplete="current-password"
          aria-invalid={estado.erro ? true : undefined}
          aria-describedby={estado.erro ? 'erro-login' : undefined}
          required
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
