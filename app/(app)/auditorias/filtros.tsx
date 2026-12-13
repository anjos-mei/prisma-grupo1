'use client';

// Busca e filtros da Central. Tudo fica no endereço da página: dá para copiar o link já filtrado.
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition, type ReactNode } from 'react';

export type Opcao = { valor: string; rotulo: string };
export type FiltrosAtuais = { q: string; loja: string; mes: string; bairro: string };

export function Filtros({
  atuais,
  lojas,
  meses,
  bairros,
  resumo,
  semResultado,
  children,
}: {
  atuais: FiltrosAtuais;
  lojas: Opcao[];
  meses: Opcao[];
  bairros: Opcao[];
  resumo: string;
  /** sem resultado, o botão de limpar já aparece no aviso de lista vazia */
  semResultado: boolean;
  children: ReactNode;
}) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [busca, setBusca] = useState(atuais.q);
  const relogio = useRef<ReturnType<typeof setTimeout> | null>(null);
  const algumFiltro = Boolean(atuais.q || atuais.loja || atuais.mes || atuais.bairro);

  useEffect(() => () => void (relogio.current && clearTimeout(relogio.current)), []);

  function ir(mudanca: Partial<FiltrosAtuais>) {
    const proximo = { ...atuais, q: busca.trim(), ...mudanca };
    const p = new URLSearchParams();
    (Object.keys(proximo) as (keyof FiltrosAtuais)[]).forEach((k) => {
      if (proximo[k]) p.set(k, proximo[k]);
    });
    const qs = p.toString();
    iniciar(() => router.replace(qs ? `/auditorias?${qs}` : '/auditorias', { scroll: false }));
  }

  function aoDigitar(valor: string) {
    setBusca(valor);
    if (relogio.current) clearTimeout(relogio.current);
    relogio.current = setTimeout(() => ir({ q: valor.trim() }), 250);
  }

  function limpar() {
    if (relogio.current) clearTimeout(relogio.current);
    setBusca('');
    iniciar(() => router.replace('/auditorias', { scroll: false }));
  }

  const seletor = (id: keyof FiltrosAtuais, rotulo: string, todas: string, opcoes: Opcao[], minimo = 2) =>
    opcoes.length >= minimo && (
      <div className="campo">
        <label htmlFor={`f-${id}`}>{rotulo}</label>
        <select id={`f-${id}`} name={id} value={atuais[id]} onChange={(e) => ir({ [id]: e.target.value })}>
          <option value="">{todas}</option>
          {opcoes.map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.rotulo}
            </option>
          ))}
        </select>
      </div>
    );

  return (
    <>
      <form
        className="filtros"
        role="search"
        action="/auditorias"
        onSubmit={(e) => {
          e.preventDefault();
          if (relogio.current) clearTimeout(relogio.current);
          ir({});
        }}
      >
        <div className="campo campo-busca">
          <label htmlFor="f-q">Buscar</label>
          <input
            id="f-q"
            name="q"
            type="search"
            value={busca}
            onChange={(e) => aoDigitar(e.target.value)}
            placeholder="Loja, bairro, franqueado ou arquivo"
            autoComplete="off"
            enterKeyHint="search"
          />
        </div>
        {seletor('loja', 'Loja', 'Todas as lojas', lojas)}
        {seletor('mes', 'Mês', 'Todos os meses', meses, 1)}
        {seletor('bairro', 'Bairro', 'Todos os bairros', bairros)}
      </form>

      <div className="filtros-pe">
        <span aria-live="polite">{resumo}</span>
        {algumFiltro && !semResultado && (
          <button type="button" className="btn-texto" onClick={limpar}>
            Limpar filtros
          </button>
        )}
      </div>

      {/* enquanto busca, mantém a lista anterior mais apagada: nada de piscar */}
      <div style={{ opacity: pendente ? 0.55 : 1, transition: 'opacity var(--dur-fast) var(--ease-out)' }} aria-busy={pendente}>
        {children}
      </div>
    </>
  );
}
