// Todos os números, datas e textos no formato do Brasil (pt-BR), com fuso explícito.

export const nota = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const variacao = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
  signDisplay: 'exceptZero',
});
export const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
export const moedaCentavos = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const moedaCurta = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  notation: 'compact',
  maximumFractionDigits: 1,
});
export const inteiro = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
export const pct = new Intl.NumberFormat('pt-BR', {
  style: 'percent',
  maximumFractionDigits: 1,
  signDisplay: 'exceptZero',
});
/** '18%', sem sinal: parte de um total */
export const parte = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 0 });
const pontosComSinal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0, signDisplay: 'exceptZero' });
/** '+1 ponto', '-3 pontos' */
export const emPontos = (v: number) => `${pontosComSinal.format(v)} ${Math.abs(v) === 1 ? 'ponto' : 'pontos'}`;

const SP = 'America/Sao_Paulo';
export const dataHora = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: SP });
export const dataCurta = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', timeZone: SP });

const mesLongo = new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' });
const mesAnoLongo = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const mesAbrev = new Intl.DateTimeFormat('pt-BR', { month: 'short', timeZone: 'UTC' });
const mesAnoAbrev = new Intl.DateTimeFormat('pt-BR', { month: 'short', year: 'numeric', timeZone: 'UTC' });

/** '2026-11' vira uma data em UTC (dia 1), para formatar sem escorregar de mês. */
function dataDoMes(mes: string) {
  const [a, m] = mes.split('-').map(Number);
  return new Date(Date.UTC(a, (m || 1) - 1, 1));
}
/** 'AUD_2026-13_...' passa pelo bot; aqui, mês que não existe vira "sem mês". */
export const mesValido = (m: string | null | undefined) => (m && /^\d{4}-(0[1-9]|1[0-2])$/.test(m) ? m : null);
/** 'novembro' */
export const nomeMes = (mes: string) => mesLongo.format(dataDoMes(mes));
/** 'novembro de 2026' */
export const nomeMesAno = (mes: string) => mesAnoLongo.format(dataDoMes(mes));
/** 'nov.' */
export const mesCurto = (mes: string) => mesAbrev.format(dataDoMes(mes));
/** 'nov. de 2026' */
export const mesCurtoAno = (mes: string) => mesAnoAbrev.format(dataDoMes(mes));
/** abertura '2018-12' vira 'dez. de 2018' */
export const abertura = (v: string | null) => (v && /^\d{4}-\d{2}$/.test(v) ? mesCurtoAno(v) : (v ?? ''));

const horaMinuto = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: SP });
const diaNoRio = new Intl.DateTimeFormat('en-CA', { timeZone: SP }); // '2026-12-14'
const diaMesCurto = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', timeZone: SP });
/** 'hoje às 09:50', 'ontem às 22:10' ou '12 de dez. às 09:00', no horário do Rio */
export function diaEHora(d: Date, agora = new Date()) {
  const dia = diaNoRio.format(d);
  const prefixo =
    dia === diaNoRio.format(agora)
      ? 'hoje'
      : dia === diaNoRio.format(new Date(agora.getTime() - 86400000))
        ? 'ontem'
        : diaMesCurto.format(d);
  return `${prefixo} às ${horaMinuto.format(d)}`;
}

const rtf = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' });
export function relativo(d: Date, agora = new Date()) {
  const s = Math.round((d.getTime() - agora.getTime()) / 1000);
  if (Math.abs(s) < 60) return 'agora há pouco';
  if (Math.abs(s) < 3570) return rtf.format(Math.round(s / 60), 'minute');
  if (Math.abs(s) < 84600) return rtf.format(Math.round(s / 3600), 'hour');
  return rtf.format(Math.round(s / 86400), 'day');
}

export const ordenar = new Intl.Collator('pt-BR', { sensitivity: 'base', numeric: true }).compare;
export const semAcento = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/** '2. Indicadores_mensais.xlsx' vira 'Indicadores mensais': sem numeração, sublinhado nem extensão */
export function nomeSemArquivo(nome: string) {
  const limpo = nome
    .replace(/\.(?=\d*[a-z])[a-z0-9]{2,5}$/i, '') // '.xlsx' e '.mp4' saem; o '.12' de uma data fica
    .replace(/^\d{1,2}\.\s+/, '')
    .replace(/[_\s]+/g, ' ')
    .trim();
  return limpo || nome;
}

/** "1 loja", "3 lojas", "Nenhuma loja" */
export function plural(n: number, um: string, varios: string, nenhum?: string) {
  if (n === 0 && nenhum) return nenhum;
  return `${inteiro.format(n)} ${n === 1 ? um : varios}`;
}
