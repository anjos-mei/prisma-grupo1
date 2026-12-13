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

/** Minigráfico de uma série. Para notas, usa a escala fixa e mostra a linha do padrão. */
export function Sparkline({
  valores,
  descricao,
  escala,
  largura = 96,
  altura = 28,
}: {
  valores: number[];
  descricao: string;
  escala?: [number, number];
  largura?: number;
  altura?: number;
}) {
  if (valores.length < 2) return null;
  const min = escala ? escala[0] : Math.min(...valores);
  const max = escala ? escala[1] : Math.max(...valores);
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
