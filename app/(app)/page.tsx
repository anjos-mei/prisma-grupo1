import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Espectro } from '@/components/espectro';
import { FiltroConsultor } from '@/components/filtro-consultor';
import { Icone } from '@/components/icone';
import { IconeOrdem } from '@/components/icone-ordem';
import {
  Delta,
  ListaIndicadores,
  NomeLoja,
  rotuloSituacao,
  Situacao,
  Sparkline,
  Vazio,
  type ItemIndicador,
} from '@/components/pecas';
import {
  dominioNotas,
  emRisco,
  MARGEM_RISCO,
  mesesDosIndicadores,
  PADRAO,
  piorCriterio,
  redeDoConsultor,
  resumirIndicadores,
  resumirRede,
  statusDaNota,
  tendencia,
  tipoSituacao,
  type LojaResumo,
  type ValoresIndicadores,
} from '@/lib/calculos';
import { carregarDados } from '@/lib/dados';
import {
  emPontos,
  inteiro,
  mesCurto,
  moeda,
  moedaCentavos,
  nomeMes,
  nomeMesAno,
  nota as fmtNota,
  ordenar,
  parte,
  pct,
  plural,
  semAcento,
} from '@/lib/formato';
import { obterSessao } from '@/lib/sessao';

const comMaiusculaMes = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export async function generateMetadata(): Promise<Metadata> {
  const sessao = await obterSessao();
  return { title: sessao?.tipo === 'franqueado' ? 'Minhas lojas' : 'Visão da rede' };
}

const COLUNAS = ['nota', 'variacao', 'loja', 'franqueado', 'consultor'] as const;
type Coluna = (typeof COLUNAS)[number];
type Direcao = 'asc' | 'desc';
// primeira ordem de cada coluna: melhor nota primeiro, maior queda primeiro, nomes de A a Z
const DIRECAO_INICIAL: Record<Coluna, Direcao> = { nota: 'desc', variacao: 'asc', loja: 'asc', franqueado: 'asc', consultor: 'asc' };

const COMPARAR: Record<Coluna, (a: LojaResumo, b: LojaResumo) => number> = {
  nota: (a, b) => b.posicao! - a.posicao!, // posição 1 = maior nota
  variacao: (a, b) => (a.variacao ?? 0) - (b.variacao ?? 0),
  loja: (a, b) => ordenar(a.bairro, b.bairro),
  franqueado: (a, b) => ordenar(a.franqueado, b.franqueado),
  consultor: (a, b) => ordenar(a.consultor ?? '', b.consultor ?? ''),
};

const umaCasa = (v: number) => Math.round(v * 10) / 10;

const INDICADORES: { campo: keyof ValoresIndicadores; rotulo: string; formato: Intl.NumberFormat; somado: boolean }[] = [
  { campo: 'faturamento', rotulo: 'Faturamento total', formato: moeda, somado: true },
  { campo: 'ticket_medio', rotulo: 'Ticket médio', formato: moedaCentavos, somado: false },
  { campo: 'clientes', rotulo: 'Clientes atendidos', formato: inteiro, somado: true },
  { campo: 'nps', rotulo: 'NPS médio das lojas', formato: inteiro, somado: false },
];

/** NPS varia em pontos inteiros; o resto, em %. Abaixo de 0,05% a conta arredonda para zero: "estável". */
function variacaoInd(
  campo: keyof ValoresIndicadores,
  par: { atual: ValoresIndicadores; anterior: ValoresIndicadores } | null,
): ItemIndicador['delta'] {
  const a = par?.atual[campo] ?? null;
  const b = par?.anterior[campo] ?? null;
  if (a === null || !b) return null;
  if (campo === 'nps') {
    const dif = Math.round(a) - Math.round(b);
    return { sinal: dif, texto: dif === 0 ? 'estável' : emPontos(dif) };
  }
  const dif = Math.round((a / b - 1) * 1000) / 1000;
  return { sinal: dif, texto: dif === 0 ? 'estável' : pct.format(dif) };
}

function periodo(primeiro: string, ultimo: string) {
  if (primeiro === ultimo) return `Notas de auditoria de ${nomeMesAno(ultimo)}.`;
  const mesmoAno = primeiro.slice(0, 4) === ultimo.slice(0, 4);
  return `Notas de auditoria de ${mesmoAno ? nomeMes(primeiro) : nomeMesAno(primeiro)} a ${nomeMesAno(ultimo)}.`;
}

export default async function PaginaRede({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sessao = await obterSessao();
  if (!sessao?.tipo) return null; // o layout já cuida de quem não entrou ou não tem perfil
  const dados = await carregarDados(sessao);
  const redeInteira = resumirRede(dados);
  const ehPrisma = sessao.tipo === 'prisma';

  // franqueado de uma loja só vai direto para a página dela
  if (!ehPrisma && redeInteira.lojas.length === 1) redirect(`/lojas/${encodeURIComponent(redeInteira.lojas[0].id)}`);

  // ---- filtro por consultor (só a equipe Prisma; nome que não existe é ignorado) ----
  const sp = await searchParams;
  const consultores = ehPrisma
    ? [...new Set(redeInteira.lojas.map((l) => l.consultor).filter((c): c is string => Boolean(c)))].sort(ordenar)
    : [];
  const pedido = typeof sp.consultor === 'string' ? semAcento(sp.consultor.trim()) : '';
  const consultor = consultores.find((c) => semAcento(c) === pedido) ?? '';
  const rede = consultor ? redeDoConsultor(redeInteira, consultor) : redeInteira;
  const total = rede.lojas.length;
  // quem abre uma loja pela visão filtrada volta para ela filtrada
  const consulta = consultor ? `?${new URLSearchParams({ consultor })}` : '';
  const hrefLoja = (id: string) => `/lojas/${encodeURIComponent(id)}${consulta}`;
  const deQuem = consultor ? `das lojas de ${consultor}` : ehPrisma ? 'da rede' : 'das suas lojas';

  const titulo = ehPrisma ? 'Visão da rede' : 'Minhas lojas';

  if (!total) {
    return (
      <>
        <header className="pagina-topo">
          <h1>{titulo}</h1>
        </header>
        <Vazio
          titulo={dados.falhas.includes('lojas') ? 'O banco ainda não tem a tabela de lojas' : 'Nenhuma loja para mostrar'}
          texto={
            dados.falhas.includes('lojas')
              ? 'O site entrou no banco, mas a tabela de lojas não respondeu. Assim que as tabelas forem criadas no Supabase, a rede aparece aqui sozinha.'
              : ehPrisma
                ? 'A tabela de lojas está vazia. Quando as lojas forem cadastradas no banco, o ranking aparece aqui.'
                : 'A sua conta ainda não tem lojas ligadas a ela. Peça à equipe Prisma para conferir o nome do franqueado no seu perfil.'
          }
        />
      </>
    );
  }

  const mes = rede.mesAtual;
  const mesAnt = rede.mesAnterior;
  const todosMeses = [...new Set(rede.lojas.flatMap((l) => l.serie.map((p) => p.mes)))].sort();
  const dominio = dominioNotas(redeInteira.lojas.flatMap((l) => l.serie.map((p) => p.nota)));
  const ranqueadas = rede.lojas.filter((l) => l.posicao !== null).sort((a, b) => a.posicao! - b.posicao!);
  const semNota = rede.lojas.filter((l) => l.posicao === null).sort((a, b) => a.id.localeCompare(b.id));
  const risco = rede.lojas.filter(emRisco).sort((a, b) => a.atual!.nota - b.atual!.nota || a.id.localeCompare(b.id));
  const padraoTexto = fmtNota.format(PADRAO);

  // ---- frase da métrica ----
  let comparacao = '';
  if (rede.mesmasLojas && mesAnt) {
    const { atual, anterior, todas } = rede.mesmasLojas;
    const dif = umaCasa(umaCasa(atual) - umaCasa(anterior));
    const quais = todas ? '' : ', nas lojas auditadas nos dois meses';
    comparacao =
      dif === 0
        ? `Igual a ${nomeMes(mesAnt)}${quais}.`
        : `${dif > 0 ? 'Subiu' : 'Caiu'} ${fmtNota.format(Math.abs(dif))} desde ${nomeMes(mesAnt)}${quais}.`;
  }
  let cobertura = `${rede.comNotaNoMes} de ${plural(total, 'loja auditada', 'lojas auditadas')}`;
  if (semNota.length === 1) {
    const s = semNota[0];
    cobertura += `; a ${s.id} ${/reforma/i.test(s.status ?? '') ? 'está em reforma' : 'ficou sem auditoria no mês'}`;
  } else if (semNota.length > 1) {
    cobertura += `; ${semNota.length} ficaram sem auditoria no mês`;
  }

  // ---- indicadores: somados na rede inteira ou só nas lojas do consultor, sempre no mesmo mês ----
  const mesesInd = mesesDosIndicadores(redeInteira.lojas);
  const ind = resumirIndicadores(rede.lojas, mesesInd);
  const indRede = consultor ? resumirIndicadores(redeInteira.lojas, mesesInd) : null;
  const itensInd: ItemIndicador[] = ind
    ? INDICADORES.map(({ campo, rotulo, formato, somado }) => {
        const valor = ind.valores[campo];
        const daRede = indRede?.valores[campo] ?? null;
        const serie = ind.serie.flatMap((p) => (p[campo] === null ? [] : [{ mes: p.mes, v: p[campo] }]));
        const media = serie.reduce((t, p) => t + p.v, 0) / (serie.length || 1);
        return {
          rotulo,
          valor: valor === null ? null : formato.format(valor),
          delta: variacaoInd(campo, ind.mesmasLojas),
          comparacao:
            valor === null || daRede === null
              ? null
              : somado
                ? `${parte.format(valor / daRede)} do total da rede`
                : `na rede: ${formato.format(daRede)}`,
          serie: serie.map((p) => p.v),
          faixaMinima: campo === 'nps' ? 20 : media * 0.2,
          descricao: serie.length
            ? `${rotulo} de ${mesCurto(serie[0].mes)} a ${mesCurto(serie.at(-1)!.mes)}: de ${formato.format(serie[0].v)} para ${formato.format(serie.at(-1)!.v)}`
            : rotulo,
        };
      })
    : [];

  // loja que parou de mandar dados sai da soma e derruba a linha: melhor dizer do que deixar parecer queda de venda
  let coberturaInd = '';
  if (ind && ind.lojasNoMes < total) {
    const fora = rede.lojas.filter((l) => !l.indicadores.some((i) => i.mes === ind.mes));
    const ultimo = fora[0].indicadores.filter((i) => i.mes < ind.mes).at(-1)?.mes;
    coberturaInd = `Soma de ${ind.lojasNoMes} das ${total} lojas`;
    coberturaInd +=
      fora.length > 1
        ? `: ${fora.length} estão sem dados no mês.`
        : `: a ${fora[0].id}${/reforma/i.test(fora[0].status ?? '') ? ', em reforma,' : ''} ${ultimo ? `só tem dados até ${nomeMes(ultimo)}` : 'ainda não tem dados'}.`;
  }

  // ---- ordenação da tabela (guardada no endereço) ----
  const coluna: Coluna = COLUNAS.find((c) => c === sp.ordem) ?? 'nota';
  const direcao: Direcao = sp.dir === 'asc' || sp.dir === 'desc' ? sp.dir : DIRECAO_INICIAL[coluna];
  const linhas = [...ranqueadas].sort(
    (a, b) => (direcao === 'asc' ? 1 : -1) * COMPARAR[coluna](a, b) || a.posicao! - b.posicao!,
  );

  const hrefOrdem = (c: Coluna) => {
    const d: Direcao = c === coluna ? (direcao === 'asc' ? 'desc' : 'asc') : DIRECAO_INICIAL[c];
    const p = new URLSearchParams(c === 'nota' && d === 'desc' ? {} : { ordem: c, dir: d });
    if (consultor) p.set('consultor', consultor);
    const qs = p.toString();
    return qs ? `/?${qs}` : '/';
  };
  const ordemAtual =
    coluna === 'nota' && direcao === 'desc' ? '' : new URLSearchParams({ ordem: coluna, dir: direcao }).toString();
  const Th = ({ c, rotulo, className }: { c: Coluna; rotulo: string; className?: string }) => (
    <th
      scope="col"
      className={className}
      aria-sort={c === coluna ? (direcao === 'asc' ? 'ascending' : 'descending') : undefined}
    >
      <Link href={hrefOrdem(c)} scroll={false} className="th-ordem" title={`Ordenar por ${rotulo.toLowerCase()}`}>
        {rotulo}
        <IconeOrdem nome={c === coluna ? (direcao === 'asc' ? 'sobe' : 'desce') : 'ordenar'} />
      </Link>
    </th>
  );

  const motivo = (l: LojaResumo) => {
    const partes: string[] = [];
    if (ehPrisma) partes.push(l.franqueado);
    const pior = piorCriterio(l.atual?.auditoria ?? null);
    if (pior && pior.nota < PADRAO) partes.push(`pior critério: ${pior.rotulo.toLowerCase()} ${fmtNota.format(pior.nota)}`);
    const t = l.anterior ? tendencia(l, mesCurto(l.anterior.mes)) : null;
    if (t) partes.push(t);
    return partes.join('; ');
  };

  const situacaoDe = (l: LojaResumo) => {
    if (l.situacao === 'sem-nota') {
      const motivoSem = /reforma/i.test(l.status ?? '') ? 'Em reforma' : 'Sem auditoria no mês';
      const ultima = l.atual ? `última nota ${fmtNota.format(l.atual.nota)} em ${mesCurto(l.atual.mes)}` : '';
      return {
        tipo: 'sem' as const,
        texto: l.atual ? `${motivoSem}; ${ultima}` : 'Sem nota',
        curto: l.atual ? motivoSem : 'Sem nota',
        detalhe: ultima,
      };
    }
    const status = statusDaNota(l.atual);
    const tipo = tipoSituacao(status, l.atual!.nota);
    const texto = rotuloSituacao(tipo, status);
    return { tipo, texto, curto: texto, detalhe: '' };
  };

  const spark = (l: LojaResumo) =>
    l.serie.length > 1 ? (
      <Sparkline
        valores={l.serie.map((p) => p.nota)}
        escala={dominio}
        descricao={`Nota de ${mesCurto(l.serie[0].mes)} a ${mesCurto(l.serie.at(-1)!.mes)}: de ${fmtNota.format(l.serie[0].nota)} para ${fmtNota.format(l.serie.at(-1)!.nota)}`}
      />
    ) : null;

  const mostraEspectro = ranqueadas.length >= 8;
  const nAbaixo = rede.abaixo.length;
  const nNoPadrao = ranqueadas.length - nAbaixo;

  return (
    <>
      <div className="topo-filtro">
        <header className="pagina-topo">
          <h1>{titulo}</h1>
          <p className="apoio" aria-live="polite">
            {consultor
              ? `Consultoria de ${consultor}: ${total} das ${redeInteira.lojas.length} lojas.`
              : ehPrisma
                ? `Rede Grão Dourado, ${plural(total, 'loja', 'lojas')}.`
                : `${plural(total, 'loja', 'lojas')} da rede Grão Dourado.`}{' '}
            {todosMeses.length ? periodo(todosMeses[0], todosMeses.at(-1)!) : 'Ainda sem notas de auditoria.'}
          </p>
        </header>
        {consultores.length > 1 && <FiltroConsultor atual={consultor} consultores={consultores} ordem={ordemAtual} />}
      </div>

      {dados.falhas.length > 0 && (
        <p className="aviso" data-tipo="atencao" style={{ marginTop: 24, marginBottom: 0 }}>
          <Icone nome="alerta" />
          <span>
            O banco não respondeu em: {dados.falhas.join(', ')}. O que aparece abaixo pode estar incompleto; o site tenta de novo
            a cada minuto.
          </span>
        </p>
      )}

      {rede.mesEmAndamento && rede.novidades.length > 0 && (
        <section className="novidades" aria-labelledby="rot-novidades">
          <div className="novidades-topo">
            <h2 id="rot-novidades">
              <span className="selo-novo">Novo</span> {comMaiusculaMes(nomeMes(rede.mesEmAndamento))} em andamento:{' '}
              {plural(rede.novidades.length, 'auditoria chegou', 'auditorias chegaram')}
            </h2>
            <p className="apoio">
              {rede.novidades.length} de {plural(total, 'loja', 'lojas')} já{' '}
              {rede.novidades.length === 1 ? 'foi auditada' : 'foram auditadas'} em {nomeMes(rede.mesEmAndamento)}.{' '}
              {ehPrisma ? 'A média, o ranking e a lista de ação seguem' : 'A média e a lista de ação seguem'} em{' '}
              {mes ? nomeMes(mes) : 'o último mês completo'} até mais da metade {ehPrisma ? 'da rede' : 'das suas lojas'} ser auditada.
            </p>
          </div>
          <ul className="novidades-lista">
            {rede.novidades.map((l) => {
              const p = l.novidade!;
              const dif = l.atual ? umaCasa(p.nota - l.atual.nota) : null;
              return (
                <li key={l.id}>
                  <Link href={hrefLoja(l.id)} className="novidade">
                    <span className="novidade-loja">
                      <NomeLoja id={l.id} bairro={l.bairro} />
                    </span>
                    <span className="novidade-nota" data-abaixo={p.nota < PADRAO ? '' : undefined}>
                      {fmtNota.format(p.nota)}
                    </span>
                    <span className="novidade-dif">
                      {dif === null
                        ? ''
                        : dif === 0
                          ? `igual a ${mesCurto(l.atual!.mes)}`
                          : `${dif > 0 ? '+' : '−'}${fmtNota.format(Math.abs(dif))} vs ${mesCurto(l.atual!.mes)}`}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <div className="resumo" data-simples={risco.length ? undefined : ''}>
        <section className="resumo-metrica" aria-labelledby="rot-metrica">
          <p className="rot" id="rot-metrica">
            {mes
              ? `Nota média ${deQuem} em ${nomeMes(mes)}`
              : `Nota média ${deQuem}`}
          </p>
          {rede.media !== null ? (
            <p className="metrica">{fmtNota.format(rede.media)}</p>
          ) : (
            <p className="metrica" data-sem="">
              sem nota
            </p>
          )}
          <p className="metrica-sub">
            {rede.media !== null ? (
              <>
                {comparacao && <b>{comparacao} </b>}
                {cobertura}.
                {consultor && redeInteira.media !== null && ` A média da rede é ${fmtNota.format(redeInteira.media)}.`}
              </>
            ) : (
              mes
                ? `Nenhuma loja ${consultor ? `de ${consultor} ` : ''}foi auditada em ${nomeMes(mes)} ainda.`
                : 'Nenhuma auditoria foi lançada ainda. Quando o bot ler o primeiro PDF do Drive, a nota aparece aqui.'
            )}
          </p>

          {mostraEspectro && mes && (
            <Espectro
              pontos={ranqueadas.map((l) => ({
                id: l.id,
                bairro: l.bairro,
                nota: l.atual!.nota,
                texto: fmtNota.format(l.atual!.nota),
                abaixo: l.situacao === 'abaixo',
              }))}
              consulta={consulta}
              dominio={dominio}
              padrao={PADRAO}
              rotuloAbaixo={nAbaixo ? `${nAbaixo} abaixo do padrão` : null}
              rotuloNoPadrao={nNoPadrao ? `${nNoPadrao} no padrão` : null}
              complemento={`(${padraoTexto} ou mais)`}
              descricao={`Distribuição das notas de ${nomeMes(mes)}: ${plural(nAbaixo, 'loja', 'lojas', 'nenhuma loja')} abaixo de ${padraoTexto} e ${nNoPadrao} no padrão. Os valores de cada loja estão na tabela do ranking.`}
            />
          )}
        </section>

        <section className="resumo-acao bloco" aria-labelledby="t-acao">
          {nAbaixo ? (
            <>
              <h2 id="t-acao">
                Precisa de ação: {plural(nAbaixo, 'loja', 'lojas')} abaixo de {padraoTexto}
                {mes && rede.mesEmAndamento && ` em ${nomeMes(mes)}`}
              </h2>
              <p className="bloco-sub">
                {ehPrisma
                  ? 'Pedir plano de ação ao franqueado. Da pior para a melhor nota.'
                  : 'A auditoria pede um plano de ação. Abra a loja para ver os critérios.'}
              </p>
              <ul className="acoes">
                {rede.abaixo.map((l) => (
                  <li key={l.id}>
                    <Link href={hrefLoja(l.id)}>
                      <span className="acoes-nome">
                        <NomeLoja id={l.id} bairro={l.bairro} />
                      </span>
                      <span className="acoes-nota" data-abaixo="">
                        <Icone nome="abaixo" className="ic-p" />
                        <span className="so-leitor">abaixo do padrão, nota</span>
                        {fmtNota.format(l.atual!.nota)}
                      </span>
                      <span className="acoes-motivo">{motivo(l)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <>
              <h2 id="t-acao">Precisa de ação: nenhuma loja</h2>
              <p className="tudo-certo">
                <Icone nome="ok" />
                <span>
                  {mes && ranqueadas.length
                    ? `Nenhuma loja ficou abaixo de ${padraoTexto} em ${nomeMes(mes)}.`
                    : 'Ainda não há notas para comparar com o padrão.'}
                </span>
              </p>
            </>
          )}
        </section>

        {risco.length > 0 && (
          <section className="resumo-olho bloco" aria-labelledby="t-olho">
            <h2 id="t-olho">De olho: {plural(risco.length, 'loja', 'lojas')} no padrão, mas em queda</h2>
            <p className="bloco-sub">
              {risco.length === 1 ? 'Caiu 2 meses seguidos ou mais e está' : 'Caíram 2 meses seguidos ou mais e estão'} a menos de{' '}
              {MARGEM_RISCO} ponto do padrão {padraoTexto}.
            </p>
            <ul className="acoes" data-colunas="">
              {risco.map((l) => (
                <li key={l.id}>
                  <Link href={hrefLoja(l.id)}>
                    <span className="acoes-nome">
                      <NomeLoja id={l.id} bairro={l.bairro} />
                    </span>
                    <span className="acoes-nota">{fmtNota.format(l.atual!.nota)}</span>
                    <span className="acoes-motivo">{motivo(l)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {ind && (
        <section className="secao" aria-labelledby="t-indicadores">
          <div className="secao-topo">
            <h2 id="t-indicadores">
              Indicadores {deQuem} em {nomeMes(ind.mes)}
            </h2>
            {ind.mesAnterior && (
              <p className="apoio pequeno">
                Variação contra {nomeMes(ind.mesAnterior)}, nas mesmas lojas; linha de {nomeMes(ind.serie[0].mes)} a {nomeMes(ind.mes)}
              </p>
            )}
          </div>
          <ListaIndicadores itens={itensInd} />
          <p className="indicadores-nota">
            Ticket médio é o faturamento dividido pelos clientes.{coberturaInd && ` ${coberturaInd}`}
          </p>
        </section>
      )}

      <section className="secao" aria-labelledby="t-ranking">
        <div className="secao-topo">
          <h2 id="t-ranking">
            {!mes
              ? 'Lojas'
              : consultor
                ? `Lojas de ${consultor} em ${nomeMes(mes)}`
                : ehPrisma
                  ? `Ranking de ${nomeMes(mes)}`
                  : `Suas lojas em ${nomeMes(mes)}`}
          </h2>
          <p className="apoio pequeno">
            {consultor && <span className="so-tabela">A coluna # mostra a posição na rede inteira. </span>}
            Abra a loja para ver o histórico de notas e os PDFs das auditorias.
          </p>
        </div>

        <div className="tabela" data-vira-lista="">
          <table>
            <thead>
              <tr>
                {ehPrisma && (
                  <th scope="col" className="num">
                    <abbr title="Posição no ranking pela nota do mês">#</abbr>
                  </th>
                )}
                <Th c="loja" rotulo="Loja" />
                {ehPrisma && <Th c="franqueado" rotulo="Franqueado" />}
                <Th c="consultor" rotulo="Consultor" className="col-consultor" />
                <Th c="nota" rotulo={mes ? `Nota ${mesCurto(mes)}` : 'Nota'} className="num" />
                <Th c="variacao" rotulo={mesAnt ? `vs ${mesCurto(mesAnt)}` : 'Variação'} className="num" />
                <th scope="col" className="col-spark">
                  {todosMeses.length > 1 ? `${mesCurto(todosMeses[0])} a ${mesCurto(todosMeses.at(-1)!)}` : 'Histórico'}
                </th>
                <th scope="col">Situação</th>
              </tr>
            </thead>
            <tbody>
              {[...linhas, ...semNota].map((l) => {
                const s = situacaoDe(l);
                const temNota = l.situacao !== 'sem-nota';
                return (
                  <tr key={l.id}>
                    {ehPrisma && <td className="pos num">{l.posicao ?? ''}</td>}
                    <td>
                      <Link href={hrefLoja(l.id)} className="celula-link">
                        <NomeLoja id={l.id} bairro={l.bairro} />
                      </Link>
                    </td>
                    {ehPrisma && <td>{l.franqueado}</td>}
                    <td className="col-consultor">{l.consultor}</td>
                    <td className="num forte">{temNota ? fmtNota.format(l.atual!.nota) : ''}</td>
                    <td className="num">{temNota ? <Delta valor={l.anterior?.mes === mesAnt ? l.variacao : null} /> : ''}</td>
                    <td className="col-spark">{spark(l)}</td>
                    <td className="col-situacao">
                      <Situacao tipo={s.tipo} texto={s.texto} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <ul className="lista-cel">
          {[...linhas, ...semNota].map((l) => {
            const s = situacaoDe(l);
            return (
              <li key={l.id}>
                <Link href={hrefLoja(l.id)}>
                  <span className="lista-nome">
                    <NomeLoja id={l.id} bairro={l.bairro} />
                  </span>
                  <span className="lista-nota">{l.situacao !== 'sem-nota' ? fmtNota.format(l.atual!.nota) : ''}</span>
                  <span className="lista-sub">
                    {[ehPrisma ? l.franqueado : l.consultor ? `Consultoria de ${l.consultor}` : '', s.detalhe].filter(Boolean).join('; ')}
                  </span>
                  <Situacao tipo={s.tipo} texto={s.curto} className="lista-st" />
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}
