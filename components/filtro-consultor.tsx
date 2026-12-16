'use client';

import { useRouter } from 'next/navigation';
import { useOptimistic, useTransition } from 'react';

/**
 * Filtro por consultor da Visão da rede. A escolha fica no endereço (?consultor=...), junto com a ordem da
 * tabela: dá para salvar ou mandar o link já filtrado. Enquanto carrega, o resto da página fica mais apagado.
 */
export function FiltroConsultor({ atual, consultores, ordem }: { atual: string; consultores: string[]; ordem: string }) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [valor, setValor] = useOptimistic(atual);

  function escolher(consultor: string) {
    const p = new URLSearchParams(ordem);
    if (consultor) p.set('consultor', consultor);
    const qs = p.toString();
    iniciar(() => {
      setValor(consultor);
      router.replace(qs ? `/?${qs}` : '/', { scroll: false });
    });
  }

  return (
    <div className="filtros" data-pendente={pendente ? '' : undefined}>
      <div className="campo">
        <label htmlFor="f-consultor">Consultor</label>
        <select id="f-consultor" value={valor} onChange={(e) => escolher(e.target.value)}>
          <option value="">Todos os consultores</option>
          {consultores.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
