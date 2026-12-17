import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BaixarRelatorio } from '@/components/baixar-relatorio';
import { GraficoNota } from '@/components/grafico-nota';
import { Icone } from '@/components/icone';
import { Delta, ListaIndicadores, rotuloSituacao, Situacao, type ItemIndicador } from '@/components/pecas';
import { CRITERIOS, dominioNotas, PADRAO, resumirRede, statusDaNota, tendencia, tipoSituacao } from '@/lib/calculos';
import { carregarDados } from '@/lib/dados';
import {
  abertura,
  emPontos,
  inteiro,
  mesCurto,
  moeda,
  moedaCentavos,
  nomeMes,
  nomeMesAno,
  nota as fmtNota,
  pct,
  plural,
  variacao as fmtVariacao,
} from '@/lib/formato';
import type { DadosRelatorio } from '@/lib/relatorio';
import { obterSessao } from '@/lib/sessao';
import type { Indicador } from '@/lib/tipos';

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function buscar(idBruto: string) {
  const sessao = await obterSessao();
  if (!sessao?.tipo) return null;
  const dados = await carregarDados(sessao);
  const rede = resumirRede(dados);
  const id = decodeURIComponent(idBruto).toLowerCase();
  const loja = rede.lojas.find((l) => l.id.toLowerCase() === id);
  return loja ? { sessao, rede, loja } : null;
}

export async function generateMetadata({ params }: Pick<Props, 'params'>): Promise<Metadata> {
  const achado = await buscar((await params).id);
  return { title: achado ? `${achado.loja.bairro} (${achado.loja.id})` : 'Loja não encontrada' };
}

const umaCasa = (v: number) => Math.round(v * 10) / 10;
/** 'Icaraí (Niterói)' vira 'Icarai-Niteroi', para o nome do arquivo */
const nomeDeArquivo = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
const comMaiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const lista = new Intl.ListFormat('pt-BR', { type: 'conjunction' });
const ABREVIADO: Record<string, string> = {
  higiene: 'Higiene',
  atendimento: 'Atend.',
  produto: 'Produto',
  estoque: 'Estoque',
  fachada: 'Fachada',
  equipe: 'Equipe',
};

/** Todos os meses entre o primeiro e o último, inclusive os que ficaram sem dado. */
function mesesSeguidos(primeiro: string, ultimo: string) {
  const lista: string[] = [];
  let [a, m] = primeiro.split('-').map(Number);
  while (lista.length < 60) {
    const atual = `${a}-${String(m).padStart(2, '0')}`;
    lista.push(atual);
    if (atual >= ultimo) break;
    m += 1;
    if (m > 12) {
      m = 1;
      a += 1;
    }
  }
  return lista;
}

export default async function PaginaLoja({ params, searchParams }: Props) {
  const achado = await buscar((await params).id);
  if (!achado) notFound(); // não existe, ou o banco não liberou esta loja para quem está logado
  const { sessao, rede, loja } = achado;
  const ehPrisma = sessao.tipo === 'prisma';
  const variasLojas = rede.lojas.length > 1;
  const padraoTexto = fmtNota.format(PADRAO);
  // veio da Visão da rede filtrada por consultor: o "voltar" mantém o filtro
  const consultorVolta = ehPrisma && loja.consultor && (await searchParams).consultor === loja.consultor ? loja.consultor : null;

  const atual = loja.atual;
  const status = statusDaNota(atual);
  const pdfAtual = atual?.auditoria?.link ?? null;
  const dominio = dominioNotas(rede.lojas.flatMap((l) => l.serie.map((p) => p.nota)));

  // eixo do gráfico: todos os meses da rede, para a loja sem auditoria num mês mostrar o buraco
  const mesesRede = [...new Set(rede.lojas.flatMap((l) => l.serie.map((p) => p.mes)))].sort();
  const eixo = mesesRede.length ? mesesSeguidos(mesesRede[0], mesesRede.at(-1)!) : [];
  // (o mês em andamento não conta: a auditoria dele ainda pode chegar)
  const mesesSemNota = eixo.filter((m) => m <= (rede.mesAtual ?? m) && !loja.serie.some((p) => p.mes === m));

  // ---- frase da métrica ----
  const frases: string[] = [];
  // com a nota do mês em andamento na mesma frase, a tendência diz de que mês fala: senão "nota 7,4" e
  // "abaixo do padrão" apareceriam lado a lado, como se fossem da mesma auditoria
  const novidade = rede.mesEmAndamento ? loja.novidade : null;
  if (atual && loja.desatualizada && novidade) {
    frases.push(`Antes dela, a última auditoria desta loja foi a de ${nomeMes(atual.mes)}.`);
  } else if (atual && loja.desatualizada && rede.mesAtual) {
    frases.push(
      `A rede já tem notas de ${nomeMes(rede.mesAtual)}, mas esta loja só tem auditoria até ${nomeMes(atual.mes)}${/reforma/i.test(loja.status ?? '') ? ', porque está em reforma' : ''}.`,
    );
  } else if (atual) {
    const t = loja.anterior ? tendencia(loja, nomeMes(loja.anterior.mes)) : null;
    if (t) frases.push(novidade ? `Em ${nomeMes(atual.mes)}: ${t}.` : `${comMaiuscula(t)}.`);
    if (loja.situacao === 'abaixo' && loja.mesesAbaixo >= 2 && !t?.startsWith('abaixo')) {
      frases.push(`${novidade ? 'Estava' : 'Está'} abaixo do padrão há ${loja.mesesAbaixo} meses.`);
    }
  }

  // auditoria de um mês que ainda está começando: aparece aqui, mas ainda não muda o ranking
  if (novidade) {
    frases.unshift(
      `Nova auditoria de ${nomeMes(novidade.mes)} já chegou: nota ${fmtNota.format(novidade.nota)}. Ela entra na média e no ranking da rede quando mais da metade das lojas for auditada no mês.`,
    );
  }

  const fraseRanking =
    ehPrisma && atual && !loja.desatualizada && loja.posicao
      ? `${loja.posicao}ª de ${rede.comNotaNoMes} lojas no ranking do mês.`
      : '';

  // ---- auditoria mais recente que tem critérios ----
  const comCriterios = loja.auditorias.find((a) => a.criterios && Object.keys(a.criterios).length > 0) ?? null;
  const criterios = comCriterios
    ? CRITERIOS.map((c) => ({ ...c, nota: Number(comCriterios.criterios?.[c.chave]) })).filter((c) => !Number.isNaN(c.nota))
    : [];
  const observacoes = (comCriterios?.observacoes ?? '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  // ---- indicadores ----
  const ind = loja.indicadores;
  const ultimoInd = ind.at(-1) ?? null;
  const anteriorInd = ind.at(-2) ?? null;
  const serieDe = (campo: keyof Indicador) => ind.map((i) => i[campo]).filter((v): v is number => typeof v === 'number');
  const variacaoPct = (campo: 'faturamento' | 'ticket_medio' | 'clientes') => {
    const a = ultimoInd?.[campo];
    const b = anteriorInd?.[campo];
    return typeof a === 'number' && typeof b === 'number' && b !== 0 ? (a - b) / b : null;
  };
  const difNps =
    typeof ultimoInd?.nps === 'number' && typeof anteriorInd?.nps === 'number' ? ultimoInd.nps - anteriorInd.nps : null;
  // abaixo de 0,05% a conta arredonda para zero: "estável", como na Visão da rede, e não uma seta com "0%"
  const emPct = (v: number | null) => {
    if (v === null) return null;
    const dif = Math.round(v * 1000) / 1000;
    return { sinal: dif, texto: v === 0 ? 'igual' : dif === 0 ? 'estável' : pct.format(dif) };
  };
  const cartoes: ItemIndicador[] = ultimoInd
    ? [
        {
          rotulo: 'Faturamento',
          valor: ultimoInd.faturamento === null ? null : moeda.format(ultimoInd.faturamento),
          delta: emPct(variacaoPct('faturamento')),
          serie: serieDe('faturamento'),
        },
        {
          rotulo: 'Ticket médio',
          valor: ultimoInd.ticket_medio === null ? null : moedaCentavos.format(ultimoInd.ticket_medio),
          delta: emPct(variacaoPct('ticket_medio')),
          serie: serieDe('ticket_medio'),
        },
        {
          rotulo: 'Clientes atendidos',
          valor: ultimoInd.clientes === null ? null : inteiro.format(ultimoInd.clientes),
          delta: emPct(variacaoPct('clientes')),
          serie: serieDe('clientes'),
        },
        {
          rotulo: 'NPS',
          valor: ultimoInd.nps === null ? null : inteiro.format(ultimoInd.nps),
          delta: difNps === null ? null : { sinal: difNps, texto: difNps === 0 ? 'igual' : emPontos(difNps) },
          serie: serieDe('nps'),
        },
      ].map((c) => ({ ...c, descricao: `${c.rotulo} de ${mesCurto(ind[0].mes)} a ${mesCurto(ultimoInd.mes)}` }))
    : [];

  // ---- histórico: um mês por linha, do mais novo para o mais antigo ----
  const historico = loja.serie
    .map((p, i) => ({
      ...p,
      delta: i > 0 ? umaCasa(p.nota - loja.serie[i - 1].nota) : null,
      status: statusDaNota(p),
    }))
    .reverse();
  const temCriterio = (h: (typeof historico)[number]) => Boolean(h.auditoria?.criterios && Object.keys(h.auditoria.criterios).length > 0);
  const algumCriterio = historico.some(temCriterio);
  const algumPdf = historico.some((h) => h.auditoria?.link);

  // ---- relatório em PDF: o mesmo conteúdo da página, sem a posição no ranking (o arquivo circula fora do portal) ----
  const mesesComDado = [...new Set([...loja.serie.map((p) => p.mes), ...ind.map((i) => i.mes)])].sort().reverse();
  const eixoPdf = eixo.slice(-12); // no papel, mais de 12 meses não cabem no gráfico; a tabela traz todos
  const tituloCriterios = `Critérios da auditoria de ${comCriterios?.mes ? nomeMesAno(comCriterios.mes) : 'mês não informado'}`;
  const relatorio: DadosRelatorio | null = mesesComDado.length
    ? {
        arquivo: `Relatorio_${loja.id}_${nomeDeArquivo(loja.bairro)}_${mesesComDado[0]}.pdf`,
        bairro: loja.bairro,
        codigo: loja.id,
        ate: nomeMesAno(mesesComDado[0]),
        fatos: [
          { rotulo: 'Franqueado', valor: loja.franqueado },
          { rotulo: 'Consultoria Prisma', valor: loja.consultor ?? '' },
          { rotulo: 'Formato', valor: loja.formato ?? '' },
          { rotulo: 'Aberta em', valor: abertura(loja.abertura) },
          { rotulo: 'Situação da loja', valor: loja.status ?? '' },
        ].filter((f) => f.valor),
        nota: {
          rotulo: atual ? `Nota de auditoria em ${nomeMesAno(atual.mes)}` : 'Nota de auditoria',
          valor: atual ? fmtNota.format(atual.nota) : null,
          tipo: tipoSituacao(status, atual?.nota ?? null),
          status: status ?? '',
          texto: frases.length || atual ? frases.join(' ') : 'Esta loja ainda não tem auditoria lançada.',
        },
        grafico: {
          pontos: loja.serie
            .filter((p) => eixoPdf.includes(p.mes))
            .map((p) => ({ indice: eixoPdf.indexOf(p.mes), nota: p.nota, texto: fmtNota.format(p.nota) })),
          meses: eixoPdf.map(mesCurto),
          dominio,
          padrao: PADRAO,
          rotuloPadrao: `padrão ${padraoTexto}`,
        },
        criterios:
          comCriterios && criterios.length
            ? {
                titulo: tituloCriterios,
                itens: criterios.map((c) => ({
                  rotulo: c.rotulo,
                  nota: c.nota,
                  texto: fmtNota.format(c.nota),
                  abaixo: c.nota < PADRAO,
                })),
                observacoes,
                link: comCriterios.link,
              }
            : null,
        indicadores: ultimoInd
          ? {
              titulo: `Indicadores de ${nomeMesAno(ultimoInd.mes)}`,
              apoio: anteriorInd ? `Variação contra ${nomeMes(anteriorInd.mes)}` : '',
              itens: cartoes.map(({ rotulo, valor, delta }) => ({ rotulo, valor, delta })),
            }
          : null,
        meses: mesesComDado.map((m) => {
          const h = historico.find((x) => x.mes === m);
          const i = ind.find((x) => x.mes === m);
          const tipo = tipoSituacao(h?.status ?? null, h?.nota ?? null);
          return {
            mes: comMaiuscula(nomeMesAno(m)),
            nota: h ? fmtNota.format(h.nota) : '',
            variacao: !h || h.delta === null ? '' : h.delta === 0 ? '0,0' : fmtVariacao.format(h.delta),
            tipo,
            situacao: h ? rotuloSituacao(tipo, h.status) : '',
            faturamento: i?.faturamento == null ? '' : moeda.format(i.faturamento),
            ticket: i?.ticket_medio == null ? '' : moedaCentavos.format(i.ticket_medio),
            clientes: i?.clientes == null ? '' : inteiro.format(i.clientes),
            nps: i?.nps == null ? '' : inteiro.format(i.nps),
          };
        }),
      }
    : null;

  return (
    <>
      {(ehPrisma || variasLojas) && (
        <Link href={consultorVolta ? `/?${new URLSearchParams({ consultor: consultorVolta })}` : '/'} className="voltar">
          <Icone nome="esquerda" />
          {consultorVolta ? `Lojas de ${consultorVolta}` : ehPrisma ? 'Visão da rede' : 'Minhas lojas'}
        </Link>
      )}

      <header className="pagina-topo">
        <h1>
          {loja.bairro} <span className="cod">{loja.id}</span>
        </h1>
        <dl className="fatos">
          <div>
            <dt>Franqueado</dt>
            <dd>{loja.franqueado}</dd>
          </div>
          {loja.consultor && (
            <div>
              <dt>Consultoria Prisma</dt>
              <dd>{loja.consultor}</dd>
            </div>
          )}
          {loja.formato && (
            <div>
              <dt>Formato</dt>
              <dd>{loja.formato}</dd>
            </div>
          )}
          {loja.abertura && (
            <div>
              <dt>Aberta em</dt>
              <dd>{abertura(loja.abertura)}</dd>
            </div>
          )}
          {loja.status && (
            <div>
              <dt>Situação da loja</dt>
              <dd>{loja.status}</dd>
            </div>
          )}
        </dl>
      </header>

      <div className="loja-grid">
        <section aria-labelledby="rot-nota">
          <p className="rot" id="rot-nota">
            {atual ? `Nota de auditoria em ${nomeMesAno(atual.mes)}` : 'Nota de auditoria'}
          </p>
          {atual ? (
            <p className="metrica">{fmtNota.format(atual.nota)}</p>
          ) : (
            <p className="metrica" data-sem="">
              sem nota
            </p>
          )}
          {atual && (
            <p>
              <Situacao tipo={tipoSituacao(status, atual.nota)} texto={status ?? ''} />
            </p>
          )}
          <p className="metrica-sub" style={{ marginTop: 8 }}>
            {atual || frases.length
              ? [...frases, fraseRanking].filter(Boolean).join(' ')
              : 'Esta loja ainda não tem auditoria lançada. Quando o bot ler o primeiro PDF dela no Drive, a nota aparece aqui.'}
          </p>
          {(pdfAtual || relatorio) && (
            <div className="loja-acao">
              {pdfAtual && atual && (
                <a href={pdfAtual} target="_blank" rel="noopener noreferrer" className="btn btn-primario">
                  Abrir o PDF da auditoria de {nomeMes(atual.mes)}
                  <Icone nome="externo" />
                </a>
              )}
              {relatorio && <BaixarRelatorio dados={relatorio} />}
            </div>
          )}
        </section>

        {loja.serie.length > 0 && (
          <figure className="grafico">
            <figcaption>
              Nota de auditoria por mês
              {mesesSemNota.length > 0 && (
                <span className="apoio pequeno" style={{ display: 'block', fontWeight: 400 }}>
                  Sem auditoria em {lista.format(mesesSemNota.map(mesCurto))}
                </span>
              )}
            </figcaption>
            <GraficoNota
              pontos={loja.serie.map((p) => ({
                indice: eixo.indexOf(p.mes),
                nota: p.nota,
                texto: fmtNota.format(p.nota),
                mes: nomeMesAno(p.mes),
                fonte: p.fonte === 'auditoria' ? 'auditoria em PDF' : 'planilha de indicadores',
              }))}
              meses={eixo.map(mesCurto)}
              dominio={dominio}
              padrao={PADRAO}
              rotuloPadrao={`padrão ${padraoTexto}`}
            />
          </figure>
        )}
      </div>

      {comCriterios && criterios.length > 0 && (
        <section className="secao" aria-labelledby="t-criterios">
          <div className="secao-topo">
            <h2 id="t-criterios">{tituloCriterios}</h2>
            <p className="apoio pequeno">
              {plural(criterios.filter((c) => c.nota < PADRAO).length, 'critério', 'critérios', 'Nenhum critério')} abaixo de{' '}
              {padraoTexto}
            </p>
          </div>
          <div className="dois">
            <div>
              <ul className="criterios">
                {criterios.map((c) => (
                  <li key={c.chave} data-abaixo={c.nota < PADRAO ? '' : undefined}>
                    <span>{c.rotulo}</span>
                    <span className="crit-trilho" aria-hidden="true">
                      <span className="crit-barra" style={{ width: `${Math.max(0, Math.min(10, c.nota)) * 10}%` }} />
                    </span>
                    <span className="crit-nota">{fmtNota.format(c.nota)}</span>
                    {c.nota < PADRAO ? (
                      <Situacao tipo="abaixo" texto={`abaixo de ${padraoTexto}`} className="crit-flag" />
                    ) : (
                      <span className="crit-flag" />
                    )}
                  </li>
                ))}
              </ul>
              <p className="crit-legenda">Barras de 0 a 10. A linha tracejada marca o padrão {padraoTexto}.</p>
            </div>
            {observacoes.length > 0 && (
              <div>
                <h3 className="rot">Observações do consultor</h3>
                <ul className="observacoes">
                  {observacoes.map((o, i) => (
                    <li key={i}>{o}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}

      {ultimoInd && (
        <section className="secao" aria-labelledby="t-indicadores">
          <div className="secao-topo">
            <h2 id="t-indicadores">Indicadores de {nomeMesAno(ultimoInd.mes)}</h2>
            {anteriorInd && <p className="apoio pequeno">Variação contra {nomeMes(anteriorInd.mes)}; linha com os últimos meses</p>}
          </div>
          <ListaIndicadores itens={cartoes} />
          <details className="dados">
            <summary>Ver os indicadores mês a mês</summary>
            <div className="tabela" data-rola="">
              <table>
                <thead>
                  <tr>
                    <th scope="col">Mês</th>
                    <th scope="col" className="num">
                      Faturamento
                    </th>
                    <th scope="col" className="num">
                      Ticket médio
                    </th>
                    <th scope="col" className="num">
                      Clientes
                    </th>
                    <th scope="col" className="num">
                      NPS
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {[...ind].reverse().map((i) => (
                    <tr key={i.mes}>
                      <td>{comMaiuscula(nomeMesAno(i.mes))}</td>
                      <td className="num">{i.faturamento === null ? '' : moeda.format(i.faturamento)}</td>
                      <td className="num">{i.ticket_medio === null ? '' : moedaCentavos.format(i.ticket_medio)}</td>
                      <td className="num">{i.clientes === null ? '' : inteiro.format(i.clientes)}</td>
                      <td className="num">{i.nps === null ? '' : inteiro.format(i.nps)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </section>
      )}

      <section className="secao" aria-labelledby="t-historico">
        <div className="secao-topo">
          <h2 id="t-historico">Histórico de auditorias</h2>
          <p className="apoio pequeno">
            {algumPdf
              ? 'Mês com PDF no Drive traz os critérios e o link. Os outros vêm da planilha de indicadores.'
              : 'Esta loja ainda não tem PDF de auditoria no Drive. As notas vêm da planilha de indicadores.'}
          </p>
        </div>
        {historico.length === 0 ? (
          <p className="apoio">Nenhuma auditoria lançada para esta loja ainda.</p>
        ) : (
          <>
            <div className="tabela" data-rola="" data-vira-lista="">
              <table>
                <thead>
                  <tr>
                    <th scope="col">Mês</th>
                    <th scope="col" className="num">
                      Nota
                    </th>
                    <th scope="col" className="num">
                      vs mês anterior
                    </th>
                    {algumCriterio &&
                      CRITERIOS.map((c) => (
                        <th key={c.chave} scope="col" className="num">
                          <abbr title={c.rotulo}>{ABREVIADO[c.chave]}</abbr>
                        </th>
                      ))}
                    <th scope="col">Situação</th>
                    <th scope="col">Origem da nota</th>
                  </tr>
                </thead>
                <tbody>
                  {historico.map((h) => {
                    const tipo = tipoSituacao(h.status, h.nota);
                    const crit = h.auditoria?.criterios;
                    return (
                      <tr key={h.mes}>
                        <td>{comMaiuscula(nomeMesAno(h.mes))}</td>
                        <td className="num forte">{fmtNota.format(h.nota)}</td>
                        <td className="num">{h.delta === null ? '' : <Delta valor={h.delta} />}</td>
                        {algumCriterio &&
                          (crit && temCriterio(h) ? (
                            CRITERIOS.map((c) => (
                              <td key={c.chave} className="num">
                                {crit[c.chave] === undefined || crit[c.chave] === null ? '' : fmtNota.format(Number(crit[c.chave]))}
                              </td>
                            ))
                          ) : (
                            <td colSpan={CRITERIOS.length} className="sem-pdf">
                              {h.auditoria ? 'critérios não lidos no PDF' : 'sem PDF neste mês: só a nota final'}
                            </td>
                          ))}
                        <td>
                          <Situacao tipo={tipo} texto={rotuloSituacao(tipo, h.status)} />
                        </td>
                        <td>
                          {h.auditoria?.link ? (
                            <a
                              href={h.auditoria.link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="arquivo"
                              data-abrir=""
                              title={h.auditoria.nome_arquivo}
                              aria-label={`Abrir o PDF da auditoria de ${nomeMesAno(h.mes)}`}
                            >
                              <Icone nome="arquivo" />
                              <span className="nome">Abrir o PDF</span>
                            </a>
                          ) : (
                            <span className="sem-pdf">Planilha de indicadores</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <ul className="lista-cel">
              {historico.map((h) => {
                const tipo = tipoSituacao(h.status, h.nota);
                const dentro = (
                  <>
                    <span className="lista-nome">{comMaiuscula(nomeMesAno(h.mes))}</span>
                    <span className="lista-nota">{fmtNota.format(h.nota)}</span>
                    <span className="lista-sub">{h.auditoria?.link ? 'Abrir o PDF da auditoria' : 'Nota da planilha de indicadores'}</span>
                    <Situacao tipo={tipo} texto={rotuloSituacao(tipo, h.status)} className="lista-st" />
                  </>
                );
                return (
                  <li key={h.mes}>
                    {h.auditoria?.link ? (
                      <a href={h.auditoria.link} target="_blank" rel="noopener noreferrer">
                        {dentro}
                      </a>
                    ) : (
                      <div>{dentro}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>
    </>
  );
}
