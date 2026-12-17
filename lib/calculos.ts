// Regras de negócio da Prisma: série de notas por loja, nota atual, padrão e alertas.
// Tudo calculado a partir das tabelas; nenhum número fixo no código além do padrão (7,0).

import { mesValido } from './formato';
import type { Auditoria, ChaveCriterio, Dados, Indicador, Loja } from './tipos';

/** Nota mínima da rede. Nos PDFs, abaixo de 7,0 o status vira "Plano de ação necessário". */
export const PADRAO = 7;

/**
 * Um mês só vira "o mês da rede" (média e ranking) quando mais do que esta fração das lojas já foi auditada nele.
 * Antes disso ele aparece como "mês em andamento", com as auditorias que já chegaram em destaque.
 */
export const COBERTURA_MINIMA = 0.5;

export const CRITERIOS: { chave: ChaveCriterio; rotulo: string }[] = [
  { chave: 'higiene', rotulo: 'Higiene e limpeza' },
  { chave: 'atendimento', rotulo: 'Atendimento' },
  { chave: 'produto', rotulo: 'Padrão de produto' },
  { chave: 'estoque', rotulo: 'Gestão de estoque' },
  { chave: 'fachada', rotulo: 'Fachada e vitrine' },
  { chave: 'equipe', rotulo: 'Uniforme e equipe' },
];

export type PontoNota = {
  mes: string;
  nota: number;
  /** de onde veio a nota: o PDF lido pelo bot vale mais que a planilha */
  fonte: 'auditoria' | 'indicadores';
  auditoria: Auditoria | null;
};

export type SituacaoLoja = 'abaixo' | 'no-padrao' | 'sem-nota';

export type LojaResumo = Loja & {
  serie: PontoNota[];
  atual: PontoNota | null;
  anterior: PontoNota | null;
  variacao: number | null;
  situacao: SituacaoLoja;
  /** quantos meses seguidos a nota caiu até o mês atual */
  quedasSeguidas: number;
  /** quantos meses seguidos a loja está abaixo do padrão, contando o atual */
  mesesAbaixo: number;
  /** a última nota é de um mês anterior ao mês corrente da rede */
  desatualizada: boolean;
  indicadores: Indicador[];
  auditorias: Auditoria[];
  /** posição no ranking (1 = melhor nota), só para quem tem nota no mês corrente */
  posicao: number | null;
  /** nota já recebida no mês em andamento (ainda fora da média e do ranking) */
  novidade: PontoNota | null;
};

export type ResumoRede = {
  lojas: LojaResumo[];
  mesAtual: string | null;
  mesAnterior: string | null;
  media: number | null;
  /** a média dos dois meses só com as lojas auditadas em ambos: loja que faltou num deles não vira alta nem queda */
  mesmasLojas: { atual: number; anterior: number; todas: boolean } | null;
  comNotaNoMes: number;
  abaixo: LojaResumo[];
  /** mês mais novo que ainda não tem lojas suficientes auditadas para entrar na média */
  mesEmAndamento: string | null;
  /** lojas que já têm nota no mês em andamento, da mais recente para a mais antiga no Drive */
  novidades: LojaResumo[];
};

const numero = (v: unknown) => (v === null || v === undefined || v === '' ? null : Number(v));

const temNota = (a: Auditoria) => !Number.isNaN(numero(a.nota) ?? NaN);
/** Do mês mais novo para o mais antigo. Dois PDFs da mesma loja e mês: primeiro o que tem nota, depois o que chegou por último. */
const maisNovaPrimeiro = (a: Auditoria, b: Auditoria) =>
  (b.mes ?? '').localeCompare(a.mes ?? '') ||
  Number(temNota(b)) - Number(temNota(a)) ||
  (b.criado_no_drive ?? '').localeCompare(a.criado_no_drive ?? '') ||
  b.drive_file_id.localeCompare(a.drive_file_id);

/** Recebe as auditorias já na ordem de `maisNovaPrimeiro`. */
function montarSerie(indicadores: Indicador[], auditorias: Auditoria[]): PontoNota[] {
  const porMes = new Map<string, PontoNota>();
  for (const i of indicadores) {
    const n = numero(i.nota_auditoria);
    if (n === null || Number.isNaN(n)) continue;
    porMes.set(i.mes, { mes: i.mes, nota: n, fonte: 'indicadores', auditoria: null });
  }
  // a auditoria em PDF (lida pelo bot) tem prioridade sobre a planilha no mesmo mês
  for (const a of auditorias) {
    const n = numero(a.nota);
    if (!a.mes || !mesValido(a.mes) || n === null || Number.isNaN(n) || porMes.get(a.mes)?.auditoria) continue;
    porMes.set(a.mes, { mes: a.mes, nota: n, fonte: 'auditoria', auditoria: a });
  }
  return [...porMes.values()].sort((x, y) => x.mes.localeCompare(y.mes));
}

export function resumirRede(dados: Dados): ResumoRede {
  const indPorLoja = agrupar(dados.indicadores, (i) => i.loja_id);
  const audPorLoja = agrupar(
    dados.auditorias.filter((a) => a.loja_id),
    (a) => a.loja_id as string,
  );

  const base = dados.lojas.map((loja) => {
    const indicadores = (indPorLoja.get(loja.id) ?? []).sort((a, b) => a.mes.localeCompare(b.mes));
    const auditorias = (audPorLoja.get(loja.id) ?? []).sort(maisNovaPrimeiro);
    const serie = montarSerie(indicadores, auditorias);
    return { loja, indicadores, auditorias, serie };
  });

  // Mês da rede = o mais recente em que mais da metade das lojas já tem nota.
  // Assim, uma auditoria de um mês que está só começando (ex.: 1 de 32 em dezembro)
  // não vira sozinha a "média da rede" nem esvazia o ranking.
  // "Mais da metade", e não "metade": para o franqueado de 2 lojas, 1 auditoria já seria metade.
  const cobertura = new Map<string, number>();
  for (const b of base) for (const p of b.serie) cobertura.set(p.mes, (cobertura.get(p.mes) ?? 0) + 1);
  const meses = [...cobertura.keys()].sort();
  const lojasComNota = base.filter((b) => b.serie.length > 0).length;
  const minimo = Math.floor(lojasComNota * COBERTURA_MINIMA) + 1;
  const mesAtual = meses.filter((m) => cobertura.get(m)! >= minimo).at(-1) ?? meses.at(-1) ?? null;
  const mesAnterior = mesAtual ? (meses.filter((m) => m < mesAtual).at(-1) ?? null) : null;
  // dois meses adiante ao mesmo tempo: vale o que tem mais auditorias (empate, o mais próximo), para um PDF
  // com o mês errado no nome não esconder o mês que está mesmo chegando
  const mesEmAndamento = mesAtual
    ? (meses.filter((m) => m > mesAtual).sort((a, b) => cobertura.get(b)! - cobertura.get(a)! || a.localeCompare(b))[0] ?? null)
    : null;

  const lojas: LojaResumo[] = base.map(({ loja, indicadores, auditorias, serie: serieCompleta }) => {
    // média, ranking e alertas olham só até o mês da rede; o histórico da loja continua completo
    const serie = mesAtual ? serieCompleta.filter((p) => p.mes <= mesAtual) : serieCompleta;
    const novidade = mesEmAndamento ? (serieCompleta.find((p) => p.mes === mesEmAndamento) ?? null) : null;
    const atual = serie.at(-1) ?? null;
    const anterior = serie.at(-2) ?? null;
    let quedasSeguidas = 0;
    for (let i = serie.length - 1; i > 0 && serie[i].nota < serie[i - 1].nota; i--) quedasSeguidas++;
    let mesesAbaixo = 0;
    for (let i = serie.length - 1; i >= 0 && serie[i].nota < PADRAO; i--) mesesAbaixo++;
    const desatualizada = Boolean(atual && mesAtual && atual.mes < mesAtual);
    const situacao: SituacaoLoja = !atual || desatualizada ? 'sem-nota' : atual.nota < PADRAO ? 'abaixo' : 'no-padrao';
    return {
      ...loja,
      serie: serieCompleta,
      atual,
      anterior,
      variacao: atual && anterior ? arredondar(atual.nota - anterior.nota) : null,
      situacao,
      quedasSeguidas,
      mesesAbaixo,
      desatualizada,
      indicadores,
      auditorias,
      posicao: null,
      novidade,
    };
  });

  // ranking: maior nota primeiro; empate fica com a melhor variação
  const ranqueadas = lojas
    .filter((l) => l.situacao !== 'sem-nota')
    .sort((a, b) => b.atual!.nota - a.atual!.nota || (b.variacao ?? 0) - (a.variacao ?? 0) || a.id.localeCompare(b.id));
  ranqueadas.forEach((l, i) => (l.posicao = i + 1));

  const novidades = lojas
    .filter((l) => l.novidade)
    .sort((a, b) =>
      (b.novidade!.auditoria?.criado_no_drive ?? '').localeCompare(a.novidade!.auditoria?.criado_no_drive ?? '') ||
      a.id.localeCompare(b.id),
    );

  const media = mediaNoMes(lojas, mesAtual);

  const abaixo = lojas
    .filter((l) => l.situacao === 'abaixo')
    .sort((a, b) => a.atual!.nota - b.atual!.nota || a.id.localeCompare(b.id));

  return {
    lojas,
    mesAtual,
    mesAnterior,
    media,
    mesmasLojas: compararMeses(lojas, mesAtual, mesAnterior),
    comNotaNoMes: ranqueadas.length,
    abaixo,
    mesEmAndamento,
    novidades,
  };
}

/**
 * A mesma rede, só com as lojas de um consultor. Médias e listas são refeitas com as lojas dele;
 * o mês da rede e a posição no ranking continuam os da rede inteira, para a comparação ser justa.
 */
export function redeDoConsultor(rede: ResumoRede, consultor: string): ResumoRede {
  const dele = (l: LojaResumo) => l.consultor === consultor;
  const lojas = rede.lojas.filter(dele);
  return {
    ...rede,
    lojas,
    media: mediaNoMes(lojas, rede.mesAtual),
    mesmasLojas: compararMeses(lojas, rede.mesAtual, rede.mesAnterior),
    comNotaNoMes: lojas.filter((l) => l.posicao !== null).length,
    abaixo: rede.abaixo.filter(dele),
    novidades: rede.novidades.filter(dele),
  };
}

/** Os quatro indicadores de um mês, somados ou em média, para um grupo de lojas. */
export type ValoresIndicadores = {
  faturamento: number | null;
  ticket_medio: number | null;
  clientes: number | null;
  nps: number | null;
};

export type IndicadoresRede = {
  mes: string;
  mesAnterior: string | null;
  /** lojas do grupo que têm dados no mês */
  lojasNoMes: number;
  valores: ValoresIndicadores;
  /** os dois meses só com as lojas presentes em ambos, para uma loja que fechou ou abriu não virar queda ou alta */
  mesmasLojas: ParDeMeses | null;
  /** um item por mês: a soma de todas as lojas com dados, quantas eram e a comparação com o mês anterior nas mesmas lojas */
  serie: ({ mes: string; lojas: number; mesmasLojas: ParDeMeses | null } & ValoresIndicadores)[];
};

export type ParDeMeses = { atual: ValoresIndicadores; anterior: ValoresIndicadores };

/** Meses em que mais da metade das lojas tem indicadores: mesma regra do mês da rede nas notas. */
export function mesesDosIndicadores(lojas: LojaResumo[]) {
  const cobertura = new Map<string, number>();
  for (const l of lojas) for (const i of l.indicadores) cobertura.set(i.mes, (cobertura.get(i.mes) ?? 0) + 1);
  const minimo = Math.floor(lojas.filter((l) => l.indicadores.length > 0).length * COBERTURA_MINIMA) + 1;
  return [...cobertura.keys()].filter((m) => cobertura.get(m)! >= minimo).sort();
}

/** Indicadores de um grupo de lojas no último dos meses recebidos (os da rede inteira, mesmo com filtro). */
export function resumirIndicadores(lojas: LojaResumo[], meses: string[]): IndicadoresRede | null {
  const mes = meses.at(-1);
  if (!mes) return null;
  const mesAnterior = meses.at(-2) ?? null;
  const noMes = (m: string) => lojas.flatMap((l) => l.indicadores.filter((i) => i.mes === m));
  const doMes = noMes(mes);
  const doAnterior = mesAnterior ? noMes(mesAnterior) : [];
  const preenchido = (i: Indicador, campo: keyof ValoresIndicadores) =>
    campo === 'ticket_medio' ? numero(i.faturamento) !== null && Boolean(numero(i.clientes)) : numero(i[campo]) !== null;
  // campo a campo: a loja que deixou só o faturamento em branco sai da variação do faturamento, não das outras
  const comuns = (linhas: Indicador[], outras: Indicador[]): ValoresIndicadores => {
    const valor = (campo: keyof ValoresIndicadores) =>
      juntarIndicadores(
        linhas.filter((i) => preenchido(i, campo) && outras.some((o) => o.loja_id === i.loja_id && preenchido(o, campo))),
      )[campo];
    return { faturamento: valor('faturamento'), ticket_medio: valor('ticket_medio'), clientes: valor('clientes'), nps: valor('nps') };
  };
  return {
    mes,
    mesAnterior,
    lojasNoMes: doMes.length,
    valores: juntarIndicadores(doMes),
    mesmasLojas: mesAnterior
      ? { atual: comuns(doMes, doAnterior), anterior: comuns(doAnterior, doMes) }
      : null,
    serie: meses.map((m, k) => {
      const linhas = noMes(m);
      const antes = k > 0 ? noMes(meses[k - 1]) : null;
      return {
        mes: m,
        lojas: linhas.length,
        mesmasLojas: antes ? { atual: comuns(linhas, antes), anterior: comuns(antes, linhas) } : null,
        ...juntarIndicadores(linhas),
      };
    }),
  };
}

/**
 * Faturamento e clientes são somados. Ticket médio é faturamento ÷ clientes, não a média dos tickets:
 * senão uma loja pequena pesaria o mesmo que uma grande. NPS é a média das lojas, como a nota,
 * porque a base não diz quantas respostas cada loja teve.
 */
function juntarIndicadores(linhas: Indicador[]): ValoresIndicadores {
  const validos = (campo: 'faturamento' | 'clientes' | 'nps') =>
    linhas.map((i) => numero(i[campo])).filter((v): v is number => v !== null && !Number.isNaN(v));
  const soma = (v: number[]) => (v.length ? v.reduce((s, x) => s + x, 0) : null);
  const pares = linhas
    .map((i) => ({ fat: numero(i.faturamento), cli: numero(i.clientes) }))
    .filter((x): x is { fat: number; cli: number } => x.fat !== null && Boolean(x.cli));
  return {
    faturamento: soma(validos('faturamento')),
    clientes: soma(validos('clientes')),
    ticket_medio: pares.length ? soma(pares.map((x) => x.fat))! / soma(pares.map((x) => x.cli))! : null,
    nps: mediaDe(validos('nps')),
  };
}

/** Status da auditoria escrito pelo consultor; se não houver PDF, segue a regra do padrão. */
export function statusDaNota(p: PontoNota | null): string | null {
  if (!p) return null;
  // se o texto do PDF contradiz a nota (só a nota foi editada, por exemplo), vale a nota
  if (p.auditoria?.status && tipoSituacao(p.auditoria.status, null) === tipoSituacao(null, p.nota)) return p.auditoria.status;
  return p.nota < PADRAO ? 'Plano de ação necessário' : 'Conforme';
}

/** No padrão, mas caindo há 2 meses ou mais e a menos de 1 ponto do limite: vale acompanhar de perto. */
export const MARGEM_RISCO = 1;
export function emRisco(l: LojaResumo) {
  return l.situacao === 'no-padrao' && l.quedasSeguidas >= 2 && l.atual!.nota < PADRAO + MARGEM_RISCO;
}

/**
 * Escala comum dos gráficos de nota: de 4 a 10. Com nota menor, abre para baixo de 2 em 2 (o passo das marcas),
 * com folga para o ponto mais baixo não encostar no nome do mês.
 */
export function dominioNotas(notas: number[]): [number, number] {
  const menor = notas.length ? Math.min(...notas) : 10;
  return [Math.max(0, Math.min(4, 2 * Math.floor((menor - 0.6) / 2))), 10];
}

export type TipoSituacao = 'ok' | 'abaixo' | 'sem';
/** Classifica pela nota, a mesma regra da Visão da rede; sem nota, pelo status escrito no PDF ("Conforme", "Plano de ação"...). */
export function tipoSituacao(status: string | null, nota: number | null): TipoSituacao {
  if (nota !== null && !Number.isNaN(nota)) return nota < PADRAO ? 'abaixo' : 'ok';
  if (status) {
    if (/plano|n[aã]o\s+conforme|abaixo|reprov/i.test(status)) return 'abaixo';
    if (/conforme|aprov/i.test(status)) return 'ok';
  }
  return 'sem';
}

/** Uma frase curta sobre a tendência da loja ("caiu 4 meses seguidos"). */
export function tendencia(l: LojaResumo, rotuloMesAnterior: string) {
  if (l.desatualizada || !l.atual) return null;
  const fmt = (v: number) => v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  if (l.quedasSeguidas >= 2) return `caiu ${l.quedasSeguidas} meses seguidos`;
  if (l.situacao === 'abaixo' && l.mesesAbaixo >= 3) return `abaixo do padrão há ${l.mesesAbaixo} meses`;
  if (l.variacao === null) return null;
  if (l.variacao < 0) return `caiu ${fmt(Math.abs(l.variacao))} desde ${rotuloMesAnterior}`;
  if (l.variacao > 0) return `subiu ${fmt(l.variacao)} desde ${rotuloMesAnterior}`;
  return `estável desde ${rotuloMesAnterior}`;
}

/** Critério mais fraco da auditoria, para dizer onde agir. */
export function piorCriterio(a: Auditoria | null) {
  if (!a?.criterios) return null;
  const itens = CRITERIOS.map((c) => ({ ...c, nota: numero(a.criterios?.[c.chave]) })).filter(
    (c): c is { chave: ChaveCriterio; rotulo: string; nota: number } => c.nota !== null && !Number.isNaN(c.nota),
  );
  return itens.sort((x, y) => x.nota - y.nota)[0] ?? null;
}

function agrupar<T>(itens: T[], chave: (t: T) => string) {
  const m = new Map<string, T[]>();
  for (const it of itens) {
    const k = chave(it);
    const lista = m.get(k);
    if (lista) lista.push(it);
    else m.set(k, [it]);
  }
  return m;
}

function mediaNoMes(lojas: LojaResumo[], mes: string | null) {
  const notas = lojas.flatMap((l) => l.serie.filter((p) => p.mes === mes).map((p) => p.nota));
  // a soma volta para uma casa antes de dividir: o resto da conta em binário derrubava 7,65 para 7,6
  return notas.length ? arredondar(notas.reduce((s, x) => s + x, 0)) / notas.length : null;
}

function compararMeses(lojas: LojaResumo[], mes: string | null, anterior: string | null): ResumoRede['mesmasLojas'] {
  const tem = (l: LojaResumo, m: string | null) => l.serie.some((p) => p.mes === m);
  const noMes = lojas.filter((l) => tem(l, mes));
  const nosDois = noMes.filter((l) => tem(l, anterior));
  const [a, b] = [mediaNoMes(nosDois, mes), mediaNoMes(nosDois, anterior)];
  return a === null || b === null ? null : { atual: a, anterior: b, todas: nosDois.length === noMes.length };
}

function mediaDe(v: number[]) {
  return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null;
}

function arredondar(v: number) {
  return Math.round(v * 10) / 10;
}
