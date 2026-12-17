'use client';

// Indicadores da Visão da rede: cada card abre um painel com o gráfico grande do indicador, mês a mês.
// O painel cresce a partir do card clicado e volta para ele ao fechar (no celular, sobe de baixo).
// Os números já chegam formatados do servidor; aqui só se posiciona e se anima.
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { Icone } from './icone';
import { ListaIndicadores, type ItemIndicador } from './pecas';

export type MesIndicador = {
  /** "novembro de 2026" */
  nome: string;
  /** "nov." */
  curto: string;
  valor: number | null;
  /** valor por extenso: "R$ 5.202.911" */
  texto: string | null;
  /** contra o mês anterior, só nas lojas que têm dados nos dois meses */
  variacao: { sinal: number; texto: string } | null;
  /** "31 de 32 lojas", só quando faltou alguma */
  cobertura: string | null;
};

export type DetalheIndicador = {
  titulo: string;
  periodo: string;
  ultimo: MesIndicador | null;
  /** maior e menor mês, por extenso */
  resumo: string | null;
  notas: string[];
  marcas: { v: number; texto: string }[];
  dominio: [number, number];
  meses: MesIndicador[];
};

const ABRIR_MS = 320;
const FECHAR_MS = 220;
// curva de gaveta: sai rápido e assenta devagar (skill design-site, movimento M2)
const CURVA = 'cubic-bezier(0.32, 0.72, 0, 1)';

const reduzirMovimento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const ehCelular = () => window.matchMedia('(max-width: 599px)').matches;

/** De onde o painel sai: no computador, do card (mesmo centro, encolhido); no celular, de baixo da tela. */
function quadroDeOrigem(painel: HTMLElement, card: HTMLElement | null): Keyframe {
  if (ehCelular() || !card?.isConnected) return { transform: 'translateY(100%)' };
  const p = painel.getBoundingClientRect();
  const c = card.getBoundingClientRect();
  if (!c.width) return { transform: 'translateY(100%)' };
  const escala = Math.min(1, Math.max(0.2, c.width / p.width));
  const dx = c.left + c.width / 2 - (p.left + p.width / 2);
  const dy = c.top + c.height / 2 - (p.top + p.height / 2);
  return { transform: `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${escala.toFixed(3)})`, opacity: 0 };
}

export function IndicadoresRede({ itens, detalhes }: { itens: ItemIndicador[]; detalhes: DetalheIndicador[] }) {
  const [atual, setAtual] = useState<number | null>(null);
  const dialogo = useRef<HTMLDialogElement>(null);
  const gatilho = useRef<HTMLButtonElement | null>(null);
  const animacao = useRef<Animation | null>(null);
  const fechando = useRef(false);
  const idTitulo = useId();

  const abrir = (i: number, botao: HTMLButtonElement) => {
    gatilho.current = botao;
    fechando.current = false;
    setAtual(i);
  };

  // abriu: o painel entra no topo da página (fundo inerte, Esc fecha) e cresce a partir do card
  useLayoutEffect(() => {
    const el = dialogo.current;
    if (atual === null || !el || el.open) return;
    el.showModal();
    if (reduzirMovimento()) return;
    animacao.current?.cancel();
    animacao.current = el.animate([quadroDeOrigem(el, gatilho.current), { transform: 'none', opacity: 1 }], {
      duration: ABRIR_MS,
      easing: CURVA,
    });
    el.animate({ opacity: [0, 1] }, { duration: ABRIR_MS, easing: 'ease-out', pseudoElement: '::backdrop' });
  }, [atual]);

  const fechar = useCallback(() => {
    const el = dialogo.current;
    if (!el?.open || fechando.current) return;
    fechando.current = true;
    if (reduzirMovimento()) {
      el.close();
      return;
    }
    animacao.current?.cancel();
    const volta = el.animate([{ transform: 'none', opacity: 1 }, quadroDeOrigem(el, gatilho.current)], {
      duration: FECHAR_MS,
      easing: CURVA,
      fill: 'forwards',
    });
    animacao.current = volta;
    el.animate({ opacity: [1, 0] }, { duration: FECHAR_MS, easing: 'ease-out', fill: 'forwards', pseudoElement: '::backdrop' });
    volta.finished.then(
      () => {
        if (animacao.current !== volta) return;
        el.close();
      },
      () => undefined,
    );
  }, []);

  // fechou (pela animação, pelo Esc dado duas vezes ou pelo navegador): limpa e devolve o foco ao card
  const aoFechar = () => {
    dialogo.current?.getAnimations({ subtree: true }).forEach((a) => a.cancel());
    animacao.current = null;
    fechando.current = false;
    setAtual(null);
    gatilho.current?.focus({ preventScroll: true });
  };

  useEffect(() => () => animacao.current?.cancel(), []);

  const d = atual === null ? null : detalhes[atual];

  return (
    <>
      <ListaIndicadores
        itens={itens}
        acao={(i) =>
          detalhes[i]?.meses.length ? (
            <button
              type="button"
              className="indicador-abrir"
              aria-haspopup="dialog"
              aria-label={`${itens[i].rotulo}: ver o gráfico ${detalhes[i].periodo.toLowerCase()}`}
              onClick={(e) => abrir(i, e.currentTarget)}
            >
              <Icone nome="expandir" />
            </button>
          ) : null
        }
      />
      <dialog
        ref={dialogo}
        className="painel-ind"
        aria-labelledby={idTitulo}
        onCancel={(e) => {
          e.preventDefault();
          fechar();
        }}
        onClose={aoFechar}
        // o painel ocupa a caixa inteira do <dialog>: clique que cai no próprio <dialog> foi no fundo escuro
        onClick={(e) => {
          if (e.target === e.currentTarget) fechar();
        }}
      >
        {d && (
          <div className="painel-ind-corpo">
            <div className="painel-ind-topo">
              <div>
                <h2 id={idTitulo}>{d.titulo}</h2>
                <p className="apoio">{d.periodo}</p>
              </div>
              <button type="button" className="btn-icone" aria-label="Fechar" onClick={fechar}>
                <Icone nome="fechar" />
              </button>
            </div>

            {d.ultimo && (
              <div className="painel-ind-numero">
                <p className="painel-ind-valor">{d.ultimo.texto ?? 'sem dado'}</p>
                <p className="indicador-sub">
                  <span>{d.ultimo.nome[0].toUpperCase() + d.ultimo.nome.slice(1)}</span>
                  {d.ultimo.variacao && (
                    <span className="delta">
                      <Icone nome={d.ultimo.variacao.sinal > 0 ? 'sobe' : d.ultimo.variacao.sinal < 0 ? 'desce' : 'igual'} className="ic-p" />
                      {d.ultimo.variacao.texto}
                    </span>
                  )}
                </p>
              </div>
            )}
            {d.resumo && <p className="painel-ind-resumo">{d.resumo}</p>}

            <GraficoIndicador detalhe={d} />

            {/* para quem não vê o gráfico; a tabela fica dentro de uma caixa porque tabela ignora a largura de 1 px */}
            <div className="so-leitor">
              <table>
                <caption>{`${d.titulo}, mês a mês`}</caption>
                <thead>
                  <tr>
                    <th scope="col">Mês</th>
                    <th scope="col">Valor</th>
                    <th scope="col">Variação</th>
                  </tr>
                </thead>
                <tbody>
                  {d.meses.map((m) => (
                    <tr key={m.nome}>
                      <th scope="row">{m.nome}</th>
                      <td>{m.texto ?? 'sem dado'}</td>
                      <td>{m.variacao?.texto ?? 'sem comparação'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {d.notas.length > 0 && <p className="indicadores-nota">{d.notas.join(' ')}</p>}
          </div>
        )}
      </dialog>
    </>
  );
}

/** Linha do indicador de mês a mês. Passar o mouse, tocar ou focar um mês mostra o valor, a variação e as lojas. */
function GraficoIndicador({ detalhe }: { detalhe: DetalheIndicador }) {
  const plot = useRef<HTMLDivElement>(null);
  const [ativo, setAtivo] = useState<number | null>(null);
  const { meses, marcas, dominio } = detalhe;
  const [min, max] = dominio;

  const x = (i: number) => (meses.length > 1 ? (i / (meses.length - 1)) * 100 : 50);
  const y = (v: number) => (1 - (Math.max(min, Math.min(max, v)) - min) / (max - min || 1)) * 100;

  const pontos = meses.flatMap((m, i) => (m.valor === null ? [] : [{ ...m, i, valor: m.valor }]));
  // mês sem dado vira um buraco na linha, não uma reta inventada
  const trechos: (typeof pontos)[] = [];
  pontos.forEach((p, k) => {
    if (k > 0 && p.i === pontos[k - 1].i + 1) trechos.at(-1)!.push(p);
    else trechos.push([p]);
  });

  function maisPerto(e: PointerEvent<HTMLDivElement>) {
    const el = plot.current;
    if (!el || !pontos.length) return null;
    const r = el.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * 100;
    let melhor = 0;
    pontos.forEach((p, k) => {
      if (Math.abs(x(p.i) - px) < Math.abs(x(pontos[melhor].i) - px)) melhor = k;
    });
    return melhor;
  }

  const ultimo = pontos.length - 1;
  const p = ativo === null ? null : pontos[ativo];
  const lado = (k: number) => (k === 0 ? 'inicio' : k === ultimo ? 'fim' : 'meio');
  // rótulo do último mês: do lado de onde a linha não vem
  const rotuloEmbaixo = ultimo > 0 && pontos[ultimo - 1].valor > pontos[ultimo].valor && y(pontos[ultimo].valor) < 85;

  return (
    <figure className="grafico grafico-ind">
      <div className="grafico-area">
        <div
          ref={plot}
          className="grafico-plot"
          onPointerMove={(e) => setAtivo(maisPerto(e))}
          onPointerDown={(e) => setAtivo(maisPerto(e))}
          onPointerLeave={(e) => {
            if (e.pointerType === 'mouse') setAtivo(null);
          }}
        >
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {marcas.map((m) => (
              <line key={m.v} x1={0} x2={100} y1={y(m.v)} y2={y(m.v)} className="grafico-grade" />
            ))}
            {trechos
              .filter((t) => t.length > 1)
              .map((t) => (
                <polyline
                  key={t[0].i}
                  points={t.map((q) => `${x(q.i)},${y(q.valor)}`).join(' ')}
                  className="grafico-linha"
                />
              ))}
          </svg>
          {marcas.map((m) => (
            <span key={m.v} className="grafico-ty" style={{ top: `${y(m.v)}%` }} aria-hidden="true">
              {m.texto}
            </span>
          ))}
          {p && <span className="grafico-mira" style={{ left: `${x(p.i)}%` }} />}
          {pontos.map((q, k) => (
            <span
              key={q.i}
              className="grafico-ponto"
              data-ultimo={k === ultimo ? '' : undefined}
              data-ativo={k === ativo ? '' : undefined}
              style={{ left: `${x(q.i)}%`, top: `${y(q.valor)}%` }}
              tabIndex={0}
              role="img"
              aria-label={[q.nome, q.texto, q.variacao?.texto, q.cobertura].filter(Boolean).join(', ')}
              onFocus={() => setAtivo(k)}
              onBlur={() => setAtivo(null)}
            />
          ))}
          {ultimo >= 0 && ativo !== ultimo && (
            <span
              className="grafico-valor"
              data-embaixo={rotuloEmbaixo ? '' : undefined}
              style={{ left: `${x(pontos[ultimo].i)}%`, top: `${y(pontos[ultimo].valor)}%` }}
              aria-hidden="true"
            >
              {pontos[ultimo].texto}
            </span>
          )}
          {p && (
            <span
              className="dica dica-ind"
              data-lado={lado(ativo!)}
              role="status"
              style={{ left: `${x(p.i)}%`, top: `${y(p.valor)}%` }}
            >
              <b>{p.texto}</b>
              {p.nome}
              {p.variacao && (
                <>
                  <br />
                  {p.variacao.texto}
                </>
              )}
              {p.cobertura && (
                <>
                  <br />
                  {p.cobertura}
                </>
              )}
            </span>
          )}
        </div>
      </div>
      <div className="grafico-x" aria-hidden="true">
        {meses.map((m, i) => (
          <span key={i} style={{ left: `${x(i)}%` }}>
            {m.curto}
          </span>
        ))}
      </div>
    </figure>
  );
}
