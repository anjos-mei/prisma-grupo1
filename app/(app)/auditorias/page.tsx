import type { Metadata } from 'next';
import Link from 'next/link';
import { Icone } from '@/components/icone';
import { NomeLoja, rotuloSituacao, Situacao, Vazio } from '@/components/pecas';
import { tipoSituacao } from '@/lib/calculos';
import { carregarDados } from '@/lib/dados';
import {
  dataCurta,
  dataHora,
  mesValido,
  nomeMes,
  nomeMesAno,
  nomeSemArquivo,
  nota as fmtNota,
  ordenar,
  plural,
  semAcento,
} from '@/lib/formato';
import { obterSessao } from '@/lib/sessao';
import type { Loja } from '@/lib/tipos';
import { Filtros, type FiltrosAtuais } from './filtros';

export const metadata: Metadata = { title: 'Central de auditorias' };

// "Novo" = entrou no Drive nas últimas 24 horas
const NOVO_ATE_HORAS = 24;
// dia em que o arquivo entrou no Drive, no horário do Rio ('2026-12-12')
const diaNoDrive = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' });
// o Drive do grupo passa de 170 arquivos: a lista vem em páginas, a mais nova primeiro
const POR_PAGINA = 50;
const APOIO: Record<string, string> = { planilha: 'Planilha de apoio', arquivo: 'Arquivo de apoio' };
const comMaiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

type Linha = {
  chave: string;
  /** como a pessoa chama o arquivo: 'Auditoria de novembro, Tijuca' */
  titulo: string;
  /** como ele se chama no Drive: 'AUD_2026-11_GD-007_Tijuca.pdf' */
  nome: string;
  link: string | null;
  tipo: 'auditoria' | 'planilha' | 'arquivo';
  loja: Loja | null;
  lojaId: string | null;
  mes: string | null;
  nota: number | null;
  status: string | null;
  criado: string | null;
  novo: boolean;
  busca: string;
};

export default async function PaginaAuditorias({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sessao = await obterSessao();
  if (!sessao?.tipo) return null;
  const dados = await carregarDados(sessao);
  const sp = await searchParams;
  const texto = (v: string | string[] | undefined) => (typeof v === 'string' ? v.trim() : '');
  const atuais: FiltrosAtuais = { q: texto(sp.q), loja: texto(sp.loja), mes: texto(sp.mes), bairro: texto(sp.bairro) };

  const lojaPorId = new Map(dados.lojas.map((l) => [l.id, l]));
  const auditoriaPorArquivo = new Map(dados.auditorias.map((a) => [a.drive_file_id, a]));
  const agora = Date.now();
  // o ano só entra no nome quando há auditorias de mais de um ano
  const anos = new Set([...dados.arquivos, ...dados.auditorias].flatMap((x) => mesValido(x.mes)?.slice(0, 4) ?? []));
  const mesNoTitulo = anos.size > 1 ? nomeMesAno : nomeMes;

  // um arquivo por linha; a nota e a situação vêm da auditoria que o bot leu dentro do PDF
  const linhas: Linha[] = [];
  const montar = (p: { id: string; nome: string; link: string | null; mime: string | null; lojaId: string | null; mes: string | null; criado: string | null }) => {
    const a = auditoriaPorArquivo.get(p.id) ?? null;
    const lojaId = p.lojaId ?? a?.loja_id ?? null;
    const loja = lojaId ? (lojaPorId.get(lojaId) ?? null) : null;
    const mes = mesValido(p.mes ?? a?.mes);
    // o bot só preenche loja e mês quando o nome segue o padrão AUD_2026-11_GD-001_Bairro.pdf
    const titulo =
      a || (lojaId && mes)
        ? [`Auditoria${mes ? ` de ${mesNoTitulo(mes)}` : ''}`, loja?.bairro ?? lojaId].filter(Boolean).join(', ')
        : nomeSemArquivo(p.nome);
    const planilha = /sheet|excel|csv/i.test(p.mime ?? '') || /\.(xlsx?|csv)$/i.test(p.nome);
    const nota = a?.nota === null || a?.nota === undefined ? null : Number(a.nota);
    const idade = p.criado ? agora - new Date(p.criado).getTime() : Infinity;
    const tipo = a ? 'auditoria' : planilha ? 'planilha' : 'arquivo';
    linhas.push({
      chave: p.id,
      titulo,
      nome: p.nome,
      link: p.link ?? a?.link ?? null,
      tipo,
      loja,
      lojaId,
      mes,
      nota: nota === null || Number.isNaN(nota) ? null : nota,
      status: a?.status ?? null,
      criado: p.criado,
      novo: idade >= 0 && idade < NOVO_ATE_HORAS * 3600 * 1000,
      busca: semAcento(
        [titulo, p.nome, lojaId, lojaId?.replace('-', ''), loja?.bairro, loja?.franqueado, loja?.consultor, mes ? nomeMesAno(mes) : '', a?.status ?? (a ? 'Sem nota' : APOIO[tipo])]
          .filter(Boolean)
          .join(' '),
      ),
    });
  };
  for (const f of dados.arquivos) {
    montar({ id: f.drive_file_id, nome: f.nome, link: f.link, mime: f.tipo, lojaId: f.loja_id, mes: f.mes, criado: f.criado_no_drive });
  }
  // auditoria que por algum motivo não está na tabela de arquivos também aparece
  const jaListados = new Set(linhas.map((l) => l.chave));
  for (const a of dados.auditorias) {
    if (!jaListados.has(a.drive_file_id)) {
      montar({ id: a.drive_file_id, nome: a.nome_arquivo, link: a.link, mime: 'application/pdf', lojaId: a.loja_id, mes: a.mes, criado: a.criado_no_drive });
    }
  }
  // o que chegou por último vem primeiro; dentro do mesmo dia, do mês mais recente para o mais antigo e por loja
  const dia = (l: Linha) => (l.criado ? diaNoDrive.format(new Date(l.criado)) : '');
  linhas.sort(
    (a, b) =>
      dia(b).localeCompare(dia(a)) ||
      (b.mes ?? '').localeCompare(a.mes ?? '') ||
      ordenar(a.lojaId ?? '~', b.lojaId ?? '~') ||
      ordenar(a.nome, b.nome),
  );

  const termos = semAcento(atuais.q).split(/\s+/).filter(Boolean);
  const filtradas = linhas.filter(
    (l) =>
      (!atuais.loja || l.lojaId === atuais.loja) &&
      (!atuais.mes || l.mes === atuais.mes) &&
      (!atuais.bairro || l.loja?.bairro === atuais.bairro) &&
      termos.every((t) => l.busca.includes(t)),
  );

  const totalPaginas = Math.max(1, Math.ceil(filtradas.length / POR_PAGINA));
  const pagina = Math.min(totalPaginas, Math.max(1, Number.parseInt(texto(sp.pag), 10) || 1));
  const inicio = (pagina - 1) * POR_PAGINA;
  const daPagina = filtradas.slice(inicio, inicio + POR_PAGINA);
  // trocar de página mantém a busca e os filtros; mexer num filtro volta para a primeira
  const enderecoDaPagina = (n: number) => {
    const p = new URLSearchParams();
    (Object.keys(atuais) as (keyof FiltrosAtuais)[]).forEach((k) => {
      if (atuais[k]) p.set(k, atuais[k]);
    });
    if (n > 1) p.set('pag', String(n));
    const qs = p.toString();
    return qs ? `/auditorias?${qs}` : '/auditorias';
  };

  const opLojas = [...dados.lojas].sort((a, b) => ordenar(a.id, b.id)).map((l) => ({ valor: l.id, rotulo: `${l.id} ${l.bairro}` }));
  const opBairros = [...new Set(dados.lojas.map((l) => l.bairro))].sort(ordenar).map((b) => ({ valor: b, rotulo: b }));
  const opMeses = [...new Set(linhas.map((l) => l.mes).filter((m): m is string => Boolean(m)))]
    .sort()
    .reverse()
    .map((m) => ({ valor: m, rotulo: comMaiuscula(nomeMesAno(m)) }));

  const nAuditorias = linhas.filter((l) => l.tipo === 'auditoria').length;
  const algumFiltro = Boolean(atuais.q || atuais.loja || atuais.mes || atuais.bairro);
  const resumo = algumFiltro
    ? `Mostrando ${filtradas.length} de ${plural(linhas.length, 'arquivo', 'arquivos')}`
    : plural(linhas.length, 'arquivo', 'arquivos', 'Nenhum arquivo');

  const situacao = (l: Linha) => {
    if (l.tipo !== 'auditoria') return <span className="apoio">{APOIO[l.tipo]}</span>;
    const tipo = tipoSituacao(l.status, l.nota);
    return <Situacao tipo={tipo} texto={rotuloSituacao(tipo, l.status)} />;
  };
  const arquivo = (l: Linha) => {
    const dentro = (
      <>
        <Icone nome={l.tipo === 'planilha' ? 'planilha' : 'arquivo'} />
        <span className="arquivo-nomes">
          <span>
            <span className="nome">{l.titulo}</span>
            {l.novo && <span className="selo-novo">Novo</span>}
          </span>
          {l.nome !== l.titulo && <span className="arquivo-drive">{l.nome}</span>}
        </span>
      </>
    );
    return l.link ? (
      <a href={l.link} target="_blank" rel="noopener noreferrer" className="arquivo" title="Abrir no Google Drive">
        {dentro}
      </a>
    ) : (
      <span className="arquivo">{dentro}</span>
    );
  };

  return (
    <>
      <header className="pagina-topo">
        <h1>Central de auditorias</h1>
        <p className="apoio">
          {linhas.length
            ? nAuditorias === linhas.length
              ? `${plural(nAuditorias, 'auditoria em PDF lida', 'auditorias em PDF lidas')} do Drive do grupo. O bot confere a pasta a cada 10 minutos.`
              : `${plural(linhas.length, 'arquivo lido', 'arquivos lidos')} do Drive do grupo, ${plural(nAuditorias, 'auditoria', 'auditorias', 'nenhuma auditoria')} em PDF. O bot confere a pasta a cada 10 minutos.`
            : 'Todos os arquivos que o bot lê na pasta do Drive do grupo, a cada 10 minutos.'}
        </p>
      </header>

      {dados.falhas.some((f) => f === 'arquivos' || f === 'auditorias') && (
        <p className="aviso" data-tipo="atencao" style={{ marginTop: 24, marginBottom: 0 }}>
          <Icone nome="alerta" />
          <span>O banco não respondeu em: {dados.falhas.join(', ')}. A lista abaixo pode estar incompleta.</span>
        </p>
      )}

      {linhas.length === 0 ? (
        <Vazio
          titulo="Nenhum arquivo lido do Drive ainda"
          texto={
            sessao.tipo === 'prisma'
              ? 'Quando o bot gravar no banco os arquivos da pasta do grupo, eles aparecem aqui sozinhos, sem precisar recarregar.'
              : 'Ainda não há auditorias das suas lojas no Drive. Quando a Prisma subir um PDF, ele aparece aqui sozinho.'
          }
          acao={
            <Link href="/" className="btn btn-secundario">
              Voltar para o início
            </Link>
          }
        />
      ) : (
        <Filtros atuais={atuais} lojas={opLojas} meses={opMeses} bairros={opBairros} resumo={resumo} semResultado={filtradas.length === 0}>
          {filtradas.length === 0 ? (
            <Vazio
              titulo="Nenhum arquivo com esses filtros"
              texto="Tire um dos filtros ou procure por outro nome de loja, bairro ou arquivo."
              acao={
                <Link href="/auditorias" className="btn btn-secundario">
                  Limpar filtros
                </Link>
              }
            />
          ) : (
            <>
              <div className="tabela" data-vira-lista="">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Arquivo</th>
                      <th scope="col">Loja</th>
                      <th scope="col" className="col-mes">
                        Mês
                      </th>
                      <th scope="col" className="num">
                        Nota
                      </th>
                      <th scope="col">Situação</th>
                      <th scope="col" className="num">
                        No Drive desde
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {daPagina.map((l) => (
                      <tr key={l.chave}>
                        <td>
                          {arquivo(l)}
                        </td>
                        <td>
                          {l.loja ? (
                            <Link href={`/lojas/${encodeURIComponent(l.loja.id)}`} className="celula-link">
                              <NomeLoja id={l.loja.id} bairro={l.loja.bairro} />
                            </Link>
                          ) : (
                            <span className="sem-pdf">{l.lojaId ?? 'toda a rede'}</span>
                          )}
                        </td>
                        <td className="col-mes">{l.mes ? comMaiuscula(nomeMesAno(l.mes)) : ''}</td>
                        <td className="num forte">{l.nota === null ? '' : fmtNota.format(l.nota)}</td>
                        <td>{situacao(l)}</td>
                        <td className="num" title={l.criado ? dataHora.format(new Date(l.criado)) : undefined}>
                          {l.criado ? dataCurta.format(new Date(l.criado)) : ''}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <ul className="lista-cel">
                {daPagina.map((l) => {
                  const dentro = (
                    <>
                      <span className="lista-nome">
                        {l.loja && l.tipo === 'auditoria' ? <NomeLoja id={l.loja.id} bairro={l.loja.bairro} /> : l.titulo}
                        {l.novo && <span className="selo-novo">Novo</span>}
                      </span>
                      <span className="lista-nota">{l.nota === null ? '' : fmtNota.format(l.nota)}</span>
                      <span className="lista-sub">
                        {l.tipo === 'auditoria'
                          ? `Auditoria de ${l.mes ? nomeMesAno(l.mes) : 'mês não informado'}`
                          : APOIO[l.tipo]}
                      </span>
                      <span className="lista-st">{l.tipo === 'auditoria' ? situacao(l) : ''}</span>
                    </>
                  );
                  return (
                    <li key={l.chave}>
                      {l.link ? (
                        <a href={l.link} target="_blank" rel="noopener noreferrer">
                          {dentro}
                        </a>
                      ) : (
                        <div>{dentro}</div>
                      )}
                    </li>
                  );
                })}
              </ul>

              {totalPaginas > 1 && (
                <nav className="paginas" aria-label="Páginas da lista de arquivos">
                  {pagina > 1 ? (
                    <Link href={enderecoDaPagina(pagina - 1)} className="btn btn-secundario" rel="prev">
                      Página anterior
                    </Link>
                  ) : (
                    <span />
                  )}
                  <span className="paginas-onde">
                    Arquivos {inicio + 1} a {inicio + daPagina.length} de {filtradas.length}
                  </span>
                  {pagina < totalPaginas ? (
                    <Link href={enderecoDaPagina(pagina + 1)} className="btn btn-secundario" rel="next">
                      Próxima página
                    </Link>
                  ) : (
                    <span />
                  )}
                </nav>
              )}
            </>
          )}
        </Filtros>
      )}
    </>
  );
}
