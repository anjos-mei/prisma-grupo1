'use client';

import { useEffect } from 'react';
import './globals.css';

/** Última rede de proteção: erro fora das páginas, ou entrar e sair sem internet. Sem isto, o aviso do Next sai em inglês. */
export default function ErroGeral({ error }: { error: unknown }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="pt-BR">
      <body>
        <title>Não deu para abrir o portal</title>
        <main className="login">
          <div className="login-caixa" role="alert">
            <div className="login-texto">
              <h1>Não deu para abrir o portal</h1>
              <p className="apoio">O site não respondeu. Confira a conexão com a internet e tente de novo.</p>
            </div>
            <button type="button" className="btn btn-primario" onClick={() => location.reload()}>
              Tentar de novo
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
