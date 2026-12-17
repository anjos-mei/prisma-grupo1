// Peças pequenas usadas em todas as telas: situação, variação, minigráfico e estado vazio.
import type { ReactNode } from 'react';
import { PADRAO, type TipoSituacao } from '@/lib/calculos';
import { nota as fmtNota, variacao as fmtVariacao } from '@/lib/formato';
import { Icone, type NomeIcone } from './icone';

const ICONE_SITUACAO: Record<TipoSituacao, NomeIcone> = { ok: 'ok', abaixo: 'abaixo', sem: 'relogio' };

/** Situação sempre com cor, ícone de forma própria e palavra. */
export function Situacao({ tipo, texto, className }: { tipo: TipoSituacao; texto: string; className?: string }) {
  return (
    <span className={`st${className ? ` ${className}` : ''}`} data-st={tipo}>
      <Icone nome={ICONE_SITUACAO[tipo]} />
      {texto}
    </span>
  );
}

/** Texto curto para a coluna de situação: "Plano de ação" cabe melhor que a frase do PDF. */
export function rotuloSituacao(tipo: TipoSituacao, status: string | null) {
  if (tipo === 'abaixo') return /plano/i.test(status ?? 'plano') ? 'Plano de ação' : (status ?? 'Abaixo do padrão');
  if (tipo === 'ok') return status ?? 'Conforme';
  return status ?? 'Sem nota';
}

/** Variação da nota contra o mês anterior, com seta e sinal. */
export function Delta({ valor }: { valor: number | null }) {
  if (valor === null) return <span className="delta">sem comparação</span>;
  const nome = valor > 0 ? 'sobe' : valor < 0 ? 'desce' : 'igual';
  const falado = valor > 0 ? 'subiu' : valor < 0 ? 'caiu' : 'igual:';
  return (
    <span className="delta">
      <Icone nome={nome} className="ic-p" />
      <span className="so-leitor">{falado}</span>
      {valor === 0 ? '0,0' : fmtVariacao.format(valor)}
    </span>
  );
}

/**
 * Minigráfico de uma série. Para notas, usa a escala fixa e mostra a linha do padrão.
 * `faixaMinima` abre a escala de séries quase paradas, para uma variação de centavos não parecer um salto.
 */
export function Sparkline({
  valores,
  descricao,
  escala,
  faixaMinima = 0,
  largura = 96,
  altura = 28,
}: {
  valores: number[];
  descricao: string;
  escala?: [number, number];
  faixaMinima?: number;
  largura?: number;
  altura?: number;
}) {
  if (valores.length < 2) return null;
  let [min, max] = escala ?? [Math.min(...valores), Math.max(...valores)];
  if (max - min < faixaMinima) {
    const meio = (min + max) / 2;
    [min, max] = [meio - faixaMinima / 2, meio + faixaMinima / 2];
  }
  const faixa = max - min || 1;
  const x = (i: number) => (i / (valores.length - 1)) * (largura - 6) + 3;
  const y = (v: number) => altura - 3 - ((Math.max(min, Math.min(max, v)) - min) / faixa) * (altura - 6);
  const pontos = valores.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  return (
    <svg className="spark" viewBox={`0 0 ${largura} ${altura}`} width={largura} height={altura} role="img" aria-label={descricao}>
      {escala && <line x1={0} x2={largura} y1={y(PADRAO)} y2={y(PADRAO)} className="spark-padrao" />}
      <polyline points={pontos} className="spark-linha" />
      <circle cx={x(valores.length - 1)} cy={y(valores.at(-1)!)} r={2.25} className="spark-ponto" />
    </svg>
  );
}

export type ItemIndicador = {
  rotulo: string;
  valor: string | null;
  /** variação contra o mês anterior: o sinal escolhe a seta */
  delta: { sinal: number; texto: string } | null;
  /** valor da rede inteira, quando a tela mostra só parte das lojas */
  comparacao?: string | null;
  serie: number[];
  faixaMinima?: number;
  descricao: string;
};

/**
 * Faturamento, ticket, clientes e NPS: número, variação e minigráfico. Usado na loja e na Visão da rede.
 * `acao` põe um botão no card (na Visão da rede, o que abre o gráfico grande do indicador).
 */
export function ListaIndicadores({ itens, acao }: { itens: ItemIndicador[]; acao?: (indice: number) => ReactNode }) {
  return (
    <dl className="indicadores">
      {itens.map((c, i) => (
        <div key={c.rotulo} className="indicador">
          <dt>{c.rotulo}</dt>
          <dd>
            <p className="indicador-valor">{c.valor ?? 'sem dado'}</p>
            {c.delta && (
              <p className="indicador-sub">
                <span className="delta">
                  <Icone nome={c.delta.sinal > 0 ? 'sobe' : c.delta.sinal < 0 ? 'desce' : 'igual'} className="ic-p" />
                  {c.delta.texto}
                </span>
              </p>
            )}
            {c.comparacao && <p className="indicador-sub">{c.comparacao}</p>}
            {c.serie.length > 1 && (
              <Sparkline valores={c.serie} largura={120} faixaMinima={c.faixaMinima} descricao={c.descricao} />
            )}
            {acao?.(i)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function Vazio({ titulo, texto, acao }: { titulo: string; texto?: string; acao?: ReactNode }) {
  return (
    <div className="vazio">
      <h2>{titulo}</h2>
      {texto && <p className="apoio">{texto}</p>}
      {acao}
    </div>
  );
}

/** Código da loja (GD-001) em mono, seguido do bairro. */
export function NomeLoja({ id, bairro }: { id: string; bairro: string }) {
  return (
    <>
      <span className="cod">{id}</span> <span className="nome">{bairro}</span>
    </>
  );
}

export const notaOuTraco = (v: number | null | undefined) =>
  v === null || v === undefined || Number.isNaN(Number(v)) ? null : fmtNota.format(Number(v));
