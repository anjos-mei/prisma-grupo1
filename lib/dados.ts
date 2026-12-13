import 'server-only';
import { cache } from 'react';
import { supabaseLigado } from './config';
import demo from './demo/dados.json';
import { clienteServidor } from './supabase/servidor';
import type { Arquivo, Auditoria, Dados, Indicador, Loja, Sessao } from './tipos';

/**
 * Lê as quatro tabelas de uma vez (são pequenas: 32 lojas, ~200 linhas de indicadores).
 * Com o Supabase ligado, quem filtra o que cada pessoa vê é o RLS do banco.
 * No modo demonstração, o filtro abaixo imita as mesmas regras.
 */
export const carregarDados = cache(async (sessao: Sessao): Promise<Dados> => {
  if (!supabaseLigado) return dadosDemo(sessao);

  const supabase = await clienteServidor();
  const [lojas, indicadores, auditorias, arquivos] = await Promise.all([
    supabase.from('lojas').select('id, bairro, franqueado, abertura, formato, status, consultor').order('id'),
    supabase
      .from('indicadores')
      .select('loja_id, mes, faturamento, ticket_medio, clientes, nps, nota_auditoria')
      .order('mes'),
    supabase
      .from('auditorias')
      .select('id, drive_file_id, nome_arquivo, link, loja_id, mes, nota, status, criterios, observacoes, criado_no_drive')
      .order('mes', { ascending: false }),
    supabase
      .from('arquivos')
      .select('drive_file_id, nome, tipo, pasta, link, loja_id, mes, criado_no_drive, modificado_no_drive, sincronizado_em')
      .order('criado_no_drive', { ascending: false }),
  ]);

  const falhas: string[] = [];
  if (lojas.error) falhas.push('lojas');
  if (indicadores.error) falhas.push('indicadores');
  if (auditorias.error) falhas.push('auditorias');
  if (arquivos.error) falhas.push('arquivos');

  const listaLojas = (lojas.data ?? []) as Loja[];
  // defesa extra: só mostra indicadores de lojas que o banco liberou para esta pessoa
  const visiveis = new Set(listaLojas.map((l) => l.id));
  const listaArquivos = (arquivos.data ?? []) as Arquivo[];

  return {
    lojas: listaLojas,
    indicadores: ((indicadores.data ?? []) as Indicador[]).filter((i) => visiveis.has(i.loja_id)),
    auditorias: (auditorias.data ?? []) as Auditoria[],
    arquivos: listaArquivos,
    falhas,
    ultimaSincronizacao: maisRecente(listaArquivos.map((a) => a.sincronizado_em)),
  };
});

function dadosDemo(sessao: Sessao): Dados {
  const todas = demo.lojas as Loja[];
  const lojas = sessao.tipo === 'prisma' ? todas : todas.filter((l) => l.franqueado === sessao.franqueado);
  const ids = new Set(lojas.map((l) => l.id));
  const daLoja = <T extends { loja_id: string | null }>(t: T) => t.loja_id !== null && ids.has(t.loja_id);
  const tudo = sessao.tipo === 'prisma';
  return {
    lojas,
    indicadores: (demo.indicadores as Indicador[]).filter(daLoja),
    auditorias: (demo.auditorias as Auditoria[]).filter((a) => tudo || daLoja(a)),
    arquivos: (demo.arquivos as Arquivo[]).filter((a) => tudo || daLoja(a)),
    falhas: [],
    ultimaSincronizacao: null,
  };
}

/** Nomes dos franqueados, para o login de demonstração. */
export function franqueadosDemo() {
  const contagem = new Map<string, number>();
  for (const l of demo.lojas as Loja[]) contagem.set(l.franqueado, (contagem.get(l.franqueado) ?? 0) + 1);
  return [...contagem.entries()]
    .map(([nome, lojas]) => ({ nome, lojas }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

function maisRecente(datas: (string | null)[]) {
  const validas = datas.filter((d): d is string => Boolean(d)).sort();
  return validas.at(-1) ?? null;
}
