'use client'; // limites de erro precisam ser componentes de cliente

import { useEffect } from 'react';

export default function Erro({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="vazio" role="alert">
      <h2>Não deu para carregar esta página</h2>
      <p className="apoio">
        O site não conseguiu ler os dados agora. Pode ser a conexão ou o banco fora do ar por um instante. O que você estava
        vendo não foi perdido.
      </p>
      <button type="button" className="btn btn-primario" onClick={() => retry()}>
        Tentar de novo
      </button>
    </div>
  );
}
