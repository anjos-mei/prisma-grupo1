import type { NomeIcone } from '@/components/icone';
import { ATRASO_MINUTOS, RITMO_MINUTOS, type EstadoBot } from './bot';
import { diaEHora, relativo } from './formato';
import type { Dados, Sessao } from './tipos';

export type EstadoDados = {
  icone: NomeIcone;
  titulo: string;
  /** frase curta: vai no canto inferior esquerdo e no topo do celular */
  texto: string;
  /** complemento que só cabe no canto inferior esquerdo */
  detalhe?: string;
  /** pede atenção: ícone na cor de aviso */
  atencao?: boolean;
};

/** De onde vêm os dados e quando o bot puxou o Drive pela última vez, dito em palavras. */
export function estadoDosDados(sessao: Sessao, dados: Dados, bot: EstadoBot | null, agora = new Date()): EstadoDados {
  if (sessao.modo === 'demo') {
    return { icone: 'relogio', titulo: 'Modo demonstração', texto: 'Dados do material da Prisma. O banco ainda não está ligado.' };
  }
  if (dados.falhas.length) {
    return { icone: 'alerta', titulo: 'Banco incompleto', texto: `Sem resposta de: ${dados.falhas.join(', ')}.`, atencao: true };
  }

  const ritmo = `Ele lê a pasta a cada ${RITMO_MINUTOS} minutos.`;
  if (bot?.ultimaRodada && !bot.ultimaRodada.ok) {
    return {
      icone: 'alerta',
      titulo: 'Bot do Drive',
      texto: `A leitura de ${diaEHora(new Date(bot.ultimaRodada.quando), agora)} falhou.`,
      detalhe: bot.ultimaLeitura
        ? `A última que deu certo foi ${diaEHora(new Date(bot.ultimaLeitura), agora)}.`
        : 'Nenhuma das últimas leituras deu certo.',
      atencao: true,
    };
  }
  if (bot?.ultimaLeitura) {
    const quando = new Date(bot.ultimaLeitura);
    const atrasado = agora.getTime() - quando.getTime() > ATRASO_MINUTOS * 60 * 1000;
    return {
      icone: atrasado ? 'alerta' : 'sync',
      titulo: 'Bot do Drive',
      texto: `Última leitura do Drive ${diaEHora(quando, agora)} (${relativo(quando, agora)}).`,
      detalhe: atrasado ? `Deveria ler a cada ${RITMO_MINUTOS} minutos.` : ritmo,
      atencao: atrasado,
    };
  }

  // o GitHub não respondeu: fica com o que o banco sabe, sem afirmar que o bot está em dia
  const semConfirmar = 'Não deu para conferir agora a última leitura do Drive.';
  if (!dados.ultimaSincronizacao) {
    return { icone: 'relogio', titulo: 'Bot do Drive', texto: semConfirmar, detalhe: ritmo };
  }
  return {
    icone: 'sync',
    titulo: 'Bot do Drive',
    texto: `Último arquivo novo gravado ${relativo(new Date(dados.ultimaSincronizacao), agora)}.`,
    detalhe: semConfirmar,
  };
}
