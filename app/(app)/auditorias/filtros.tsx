'use client';

// Busca e filtros da Central. Tudo fica no endereço da página: dá para copiar o link já filtrado.
import { useRouter } from 'next/navigation';
import { useEffect, useOptimistic, useRef, useState, useTransition, type ReactNode } from 'react';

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
  // a escolha vale na hora, antes de o servidor responder: o campo não volta para o valor antigo
  // e um segundo filtro, escolhido em seguida, se soma ao primeiro
  const [escolhidos, marcar] = useOptimistic(atuais);
  const relogio = useRef<ReturnType<typeof setTimeout> | null>(null);
  const algumFiltro = Boolean(atuais.q || atuais.loja || atuais.mes || atuais.bairro);

  // o endereço mudou por fora deste formulário (voltar do navegador, menu, "Limpar filtros" da lista vazia):
  // o texto da busca acompanha. O que saiu daqui já está no campo, e a pessoa pode ter digitado mais desde então.
  const [enviada, setEnviada] = useState(atuais.q);
  const [qAnterior, setQAnterior] = useState(atuais.q);
  if (atuais.q !== qAnterior) {
    setQAnterior(atuais.q);
    if (atuais.q !== enviada && !pendente) {
      setEnviada(atuais.q);
      setBusca(atuais.q);
    }
  }

  const pararRelogio = () => {
    if (relogio.current) clearTimeout(relogio.current);
  };
  useEffect(() => pararRelogio, []);

  function ir(mudanca: Partial<FiltrosAtuais>) {
    pararRelogio(); // o texto da busca já vai junto
    const proximo = { ...escolhidos, q: busca.trim(), ...mudanca };
    const p = new URLSearchParams();
    (Object.keys(proximo) as (keyof FiltrosAtuais)[]).forEach((k) => {
      if (proximo[k]) p.set(k, proximo[k]);
    });
    const qs = p.toString();
    setEnviada(proximo.q);
    iniciar(() => {
      marcar(proximo);
      router.replace(qs ? `/auditorias?${qs}` : '/auditorias', { scroll: false });
    });
  }

  function aoDigitar(valor: string) {
    setBusca(valor);
    pararRelogio();
    relogio.current = setTimeout(() => ir({ q: valor.trim() }), 250);
  }

  function limpar() {
    setBusca('');
    ir({ q: '', loja: '', mes: '', bairro: '' });
  }

  const seletor = (id: keyof FiltrosAtuais, rotulo: string, todas: string, opcoes: Opcao[], minimo = 2) =>
    opcoes.length >= minimo && (
      <div className="campo">
        <label htmlFor={`f-${id}`}>{rotulo}</label>
        <select id={`f-${id}`} name={id} value={escolhidos[id]} onChange={(e) => ir({ [id]: e.target.value })}>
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

      {/* enquanto busca, mantém a lista anterior mais apagada: nada de piscar. Sem clique, porque "Próxima página" ainda é a do filtro antigo */}
      <div
        style={{
          opacity: pendente ? 0.55 : 1,
          pointerEvents: pendente ? 'none' : undefined,
          transition: 'opacity var(--dur-fast) var(--ease-out)',
        }}
        aria-busy={pendente}
      >
        {children}
      </div>
    </>
  );
}
