// Gera as duas direções do teste A/B da Visão da rede com os MESMOS dados e cálculos do site.
// Uso: node ab/gerar.mts   (Node 24 roda TypeScript direto)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { CRITERIOS, PADRAO, piorCriterio, resumirRede, tendencia, type LojaResumo } from '../lib/calculos.ts';
import { inteiro, mesCurto, nomeMes, nomeMesAno, nota, plural, variacao } from '../lib/formato.ts';

const raiz = new URL('..', import.meta.url);
const demo = JSON.parse(readFileSync(new URL('lib/demo/dados.json', raiz), 'utf8'));
const r = resumirRede({ ...demo, falhas: [], ultimaSincronizacao: null });
const mes = r.mesAtual!;
const mesAnt = r.mesAnterior!;
const ranqueadas = r.lojas.filter((l) => l.posicao).sort((a, b) => a.posicao! - b.posicao!);
const semNota = r.lojas.filter((l) => !l.posicao);
const caiu = ranqueadas.filter((l) => (l.variacao ?? 0) < 0).length;
const subiu = ranqueadas.filter((l) => (l.variacao ?? 0) > 0).length;
const mediaTxt = nota.format(r.media!);
const difMedia = Math.round((r.media! - r.mediaAnterior!) * 10) / 10;
const frasMedia =
  difMedia === 0
    ? `igual a ${nomeMes(mesAnt)}`
    : `${variacao.format(difMedia)} sobre ${nomeMes(mesAnt)}`;
const total = r.lojas.length;

// ---------------------------------------------------------------- ícones (Lucide, traço 1,75)
const P: Record<string, string> = {
  ok: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
  abaixo:
    '<path d="m15 9-6 6"/><path d="M2.586 16.726A2 2 0 0 1 2 15.312V8.688a2 2 0 0 1 .586-1.414l4.688-4.688A2 2 0 0 1 8.688 2h6.624a2 2 0 0 1 1.414.586l4.688 4.688A2 2 0 0 1 22 8.688v6.624a2 2 0 0 1-.586 1.414l-4.688 4.688a2 2 0 0 1-1.414.586H8.688a2 2 0 0 1-1.414-.586z"/><path d="m9 9 6 6"/>',
  semnota: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  sobe: '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
  desce: '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
  seta: '<path d="m9 18 6-6-6-6"/>',
  rede: '<path d="M5 21v-6"/><path d="M12 21V3"/><path d="M19 21V9"/>',
  arquivos:
    '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
  sair: '<path d="m16 17 5-5-5-5"/><path d="M21 12H9"/><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>',
  sync: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
};
const ic = (n: string, cls = 'ic') =>
  `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;
const logo = `<svg class="logo-marca" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5 2 20.5h10Z" fill="currentColor"/><path d="M12 2.5 22 20.5H12Z" fill="currentColor" opacity=".5"/></svg>`;

// ---------------------------------------------------------------- pedaços comuns
function situacao(l: LojaResumo) {
  if (l.situacao === 'abaixo') return `<span class="st" data-st="abaixo">${ic('abaixo')}Plano de ação</span>`;
  if (l.situacao === 'no-padrao') return `<span class="st" data-st="ok">${ic('ok')}Conforme</span>`;
  const quando = l.atual ? `última em ${mesCurto(l.atual.mes)}` : 'sem nota';
  return `<span class="st" data-st="sem">${ic('semnota')}${l.status === 'Em reforma' ? 'Em reforma' : 'Sem nota'}, ${quando}</span>`;
}
function delta(l: LojaResumo) {
  if (l.variacao === null || l.desatualizada) return '<span class="delta">sem comparação</span>';
  if (l.variacao === 0) return '<span class="delta">0,0</span>';
  return `<span class="delta" data-d="${l.variacao > 0 ? 'sobe' : 'desce'}">${ic(l.variacao > 0 ? 'sobe' : 'desce', 'ic-p')}${variacao.format(l.variacao)}</span>`;
}
function sparkline(l: LojaResumo, w = 96, h = 28) {
  const pts = l.serie;
  if (pts.length < 2) return '';
  const min = 4, max = 10;
  const x = (i: number) => (i / (pts.length - 1)) * (w - 4) + 2;
  const y = (v: number) => h - 2 - ((Math.max(min, Math.min(max, v)) - min) / (max - min)) * (h - 4);
  const linha = pts.map((p, i) => `${x(i).toFixed(1)},${y(p.nota).toFixed(1)}`).join(' ');
  const ultimo = pts.at(-1)!;
  const txt = pts.map((p) => `${mesCurto(p.mes)} ${nota.format(p.nota)}`).join(', ');
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="Notas: ${txt}"><line x1="0" x2="${w}" y1="${y(PADRAO)}" y2="${y(PADRAO)}" class="spark-padrao"/><polyline points="${linha}" class="spark-linha"/><circle cx="${x(pts.length - 1)}" cy="${y(ultimo.nota)}" r="2.25" class="spark-ponto"/></svg>`;
}
function motivo(l: LojaResumo) {
  const partes: string[] = [];
  const pior = piorCriterio(l.atual?.auditoria ?? null);
  if (pior) partes.push(`${pior.rotulo} ${nota.format(pior.nota)}`);
  const t = tendencia(l, mesCurto(mesAnt));
  if (t) partes.push(t);
  return partes.join('; ');
}
const nomeLoja = (l: LojaResumo) => `<span class="id">${l.id}</span> ${l.bairro}`;
const demoAviso = `Modo demonstração: dados do material da Prisma (jun. a nov. de 2026). O banco ainda não está ligado.`;

// distribuição das notas do mês numa faixa de 4 a 10 (pergunta: como se distribui?)
function faixa(w = 560, h = 112) {
  const x = (v: number) => 12 + ((v - 4) / 6) * (w - 24);
  const base = h - 26;
  const pilha = new Map<number, number>();
  const pontos = ranqueadas
    .map((l) => {
      const v = l.atual!.nota;
      const k = Math.floor(v * 5 + 1e-9); // grupos de 0,2 (6,9 fica no grupo 6,8, abaixo do padrão)
      const n = pilha.get(k) ?? 0;
      pilha.set(k, n + 1);
      return `<circle cx="${x(k / 5).toFixed(1)}" cy="${(base - n * 11).toFixed(1)}" r="5" class="${l.situacao === 'abaixo' ? 'pt-abaixo' : 'pt'}"><title>${l.id} ${l.bairro}: ${nota.format(v)}</title></circle>`;
    })
    .join('');
  const ticks = [4, 5, 6, 7, 8, 9, 10].map((v) => `<text x="${x(v)}" y="${h - 2}" class="tick">${v}</text>`).join('');
  return `<svg class="faixa" viewBox="0 0 ${w} ${h}" role="img" aria-label="Distribuição das ${ranqueadas.length} notas de ${nomeMes(mes)}, de ${nota.format(ranqueadas.at(-1)!.atual!.nota)} a ${nota.format(ranqueadas[0].atual!.nota)}"><line x1="${x(PADRAO) - 8}" x2="${x(PADRAO) - 8}" y1="16" y2="${h - 18}" class="faixa-padrao"/><text x="${x(PADRAO) - 12}" y="12" class="faixa-rot" text-anchor="end">abaixo do padrão</text><text x="${x(PADRAO) - 4}" y="12" class="faixa-rot">padrão 7,0</text>${pontos}${ticks}</svg>`;
}

// ================================================================ A: Painel técnico
function versaoA() {
  const linhas = [...ranqueadas, ...semNota]
    .map(
      (l) => `<tr${l.situacao === 'abaixo' ? ' data-abaixo' : ''}>
  <td class="num pos">${l.posicao ?? ''}</td>
  <td><a href="#">${nomeLoja(l)}</a></td>
  <td>${l.franqueado}</td>
  <td>${l.consultor}</td>
  <td class="num nota">${l.atual && !l.desatualizada ? nota.format(l.atual.nota) : ''}</td>
  <td class="num">${delta(l)}</td>
  <td class="spark-td">${sparkline(l)}</td>
  <td>${situacao(l)}</td>
</tr>`,
    )
    .join('\n');
  const lista = ranqueadas
    .map(
      (l) => `<li><a href="#"><span class="li-nome">${nomeLoja(l)}</span><span class="li-nota">${nota.format(l.atual!.nota)}</span><span class="li-sub">${l.franqueado}</span>${situacao(l)}</a></li>`,
    )
    .join('');
  const acoes = r.abaixo
    .map(
      (l) => `<li><a href="#">
  <span class="ac-topo"><span class="ac-nome">${nomeLoja(l)}</span><span class="ac-nota">${nota.format(l.atual!.nota)}</span></span>
  <span class="ac-motivo">${l.franqueado}; ${motivo(l)}</span>
</a></li>`,
    )
    .join('');
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Visão da rede · Prisma (A: Painel técnico)</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600&display=swap" rel="stylesheet">
<style>
/* Estilo: Painel técnico (Neo-Swiss frio).
   Paleta: a Prisma não tem marca definida; o nome vem do prisma que separa a luz.
   Base fria de vidro (grafite-azulado sobre branco gelo) e UM acento cobalto, a faixa azul do espectro. */
:root{
  --font-text:"IBM Plex Sans",system-ui,sans-serif; --font-mono:"IBM Plex Mono",ui-monospace,monospace;
  --bg:oklch(98.2% .004 255); --ink:oklch(23% .03 260); --accent:oklch(48% .19 262); --accent-ink:oklch(98% .01 262);
  --surface-1:oklch(96% .006 255); --surface-2:oklch(93.5% .008 255);
  --text-1:var(--ink); --text-2:oklch(42% .025 260); --text-3:oklch(52% .02 260);
  --border:oklch(23% .03 260 / .12);
  --ok:oklch(50% .11 155); --warn:oklch(52% .11 70); --danger:oklch(50% .16 28);
  --radius:4px;
}
*{box-sizing:border-box} html{-webkit-text-size-adjust:100%}
body{margin:0;font:400 14px/1.5 var(--font-text);color:var(--text-1);background:var(--bg);min-height:100dvh}
a{color:inherit;text-decoration:none}
.ic{width:16px;height:16px;flex:none}.ic-p{width:12px;height:12px;flex:none}
.casca{display:grid;grid-template-columns:232px minmax(0,1fr);min-height:100dvh}
.lateral{border-right:1px solid var(--border);padding:16px 12px;display:flex;flex-direction:column;gap:4px;position:sticky;top:0;height:100dvh}
.logo{display:flex;align-items:center;gap:8px;font-weight:600;font-size:16px;padding:8px 12px 24px}
.logo-marca{width:22px;height:22px;color:var(--ink)}
.logo small{display:block;font-weight:400;font-size:12px;color:var(--text-2)}
.nav a{display:flex;align-items:center;gap:12px;min-height:44px;padding:0 12px;border-radius:var(--radius);color:var(--text-2)}
.nav a:hover{background:var(--surface-1)}
.nav a[aria-current]{background:var(--surface-2);color:var(--text-1);font-weight:500}
.nav a[aria-current] .ic{color:var(--accent)}
.conta{margin-top:auto;border-top:1px solid var(--border);padding:12px;display:flex;align-items:center;justify-content:space-between;gap:8px}
.conta b{font-weight:500;display:block}.conta span{font-size:12px;color:var(--text-2)}
.btn-icone{display:inline-grid;place-items:center;width:44px;height:44px;border-radius:var(--radius);color:var(--text-2)}
.btn-icone:hover{background:var(--surface-1);color:var(--text-1)}
main{padding:24px 32px 48px;min-width:0}
.aviso{font-size:12px;color:var(--text-2);background:var(--surface-1);padding:8px 12px;border-radius:var(--radius);margin:0 0 24px}
.topo{display:flex;align-items:flex-end;justify-content:space-between;gap:24px;flex-wrap:wrap}
h1{font-size:24px;line-height:1.2;font-weight:600;margin:0}
.sub{color:var(--text-2);margin:4px 0 0}
.sync{display:inline-flex;align-items:center;gap:8px;color:var(--text-2);font-size:13px}
.resumo{display:grid;grid-template-columns:minmax(0,1.7fr) minmax(320px,1fr);gap:48px;margin-top:32px;align-items:start}
.rot{font-size:13px;font-weight:500;color:var(--text-2);margin:0}
.metrica{font-size:64px;line-height:1;font-weight:600;color:var(--accent);font-variant-numeric:tabular-nums;margin:8px 0 8px}
.metrica-sub{margin:0;color:var(--text-2)} .metrica-sub b{color:var(--text-1);font-weight:500}
.numeros{display:flex;gap:32px;margin:24px 0 0;padding:16px 0 0;border-top:1px solid var(--border)}
.numeros div{display:flex;flex-direction:column}
.numeros dt{font-size:12px;color:var(--text-2);order:2}.numeros dd{margin:0;font-size:20px;font-weight:600;font-variant-numeric:tabular-nums}
.faixa{width:100%;max-width:560px;height:auto;margin-top:24px;display:block}
.faixa .pt{fill:var(--ink);fill-opacity:.35}.faixa .pt-abaixo{fill:var(--danger)}
.faixa-padrao{stroke:var(--text-3);stroke-dasharray:3 3}.faixa-rot,.tick{font:11px var(--font-text);fill:var(--text-2)}.tick{text-anchor:middle}
.acao h2{font-size:16px;font-weight:600;margin:0 0 4px}
.acao p{margin:0 0 8px;color:var(--text-2);font-size:13px}
.acao ul{list-style:none;margin:0;padding:0;border-top:1px solid var(--border)}
.acao li a{display:grid;gap:2px;padding:12px 0;border-bottom:1px solid var(--border)}
.acao li a:hover{background:var(--surface-1)}
.ac-topo{display:flex;justify-content:space-between;gap:12px;font-weight:500}
.ac-nota{font-variant-numeric:tabular-nums;color:var(--danger);font-weight:600}
.ac-motivo{color:var(--text-2);font-size:13px}.ac-quem{font-size:13px}
.id{font-family:var(--font-mono);font-size:12px;color:var(--text-2);margin-right:4px}
.ranking{margin-top:48px}
.ranking-topo{display:flex;align-items:baseline;justify-content:space-between;gap:16px}
.ranking h2{font-size:16px;font-weight:600;margin:0}
.ranking-topo p{margin:0;color:var(--text-2);font-size:13px}
.tabela{margin-top:12px;border:1px solid var(--border);border-radius:var(--radius);max-height:none}
table{width:100%;border-collapse:separate;border-spacing:0}
th{position:sticky;top:0;background:var(--bg);text-align:left;font-weight:500;font-size:12px;color:var(--text-2);padding:8px 12px;border-bottom:1px solid var(--border)}
td{padding:0 12px;height:44px;border-bottom:1px solid var(--border);white-space:nowrap}
tr:last-child td{border-bottom:0} tbody tr:hover{background:var(--surface-1)}
td a{font-weight:500} td a:hover{text-decoration:underline;text-underline-offset:3px}
.num{text-align:right;font-variant-numeric:tabular-nums} th.num{text-align:right}
.pos{color:var(--text-3);width:40px}.nota{font-weight:600}
.delta{display:inline-flex;align-items:center;gap:2px;color:var(--text-2);font-variant-numeric:tabular-nums}
.spark-td{width:112px}.spark{display:block}
.spark-linha{fill:none;stroke:var(--text-2);stroke-width:1.5}.spark-ponto{fill:var(--ink)}.spark-padrao{stroke:var(--border);stroke-dasharray:2 2}
.st{display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:500}
.st[data-st=ok] .ic{color:var(--ok)}.st[data-st=abaixo] .ic{color:var(--danger)}.st[data-st=sem] .ic{color:var(--warn)}
.lista-cel,.nav-cel{display:none}
@media (max-width:860px){
  .casca{display:block}.lateral{display:none}
  main{padding:16px 16px calc(88px + env(safe-area-inset-bottom))}
  .topo-cel{display:flex;align-items:center;justify-content:space-between;margin:0 0 16px}
  .resumo{grid-template-columns:1fr;gap:32px;margin-top:24px}
  .metrica{font-size:56px}.numeros{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}
  .ranking-topo{flex-direction:column;gap:4px}
  .tabela{display:none}.lista-cel{display:block;list-style:none;margin:12px 0 0;padding:0;border-top:1px solid var(--border)}
  .lista-cel a{display:grid;grid-template-columns:1fr auto;gap:2px 12px;padding:12px 0;border-bottom:1px solid var(--border);min-height:64px}
  .li-nome{font-weight:500}.li-nota{font-weight:600;font-variant-numeric:tabular-nums;text-align:right}
  .li-sub{font-size:13px;color:var(--text-2)}
  .nav-cel{display:flex;position:fixed;inset:auto 0 0 0;background:var(--bg);border-top:1px solid var(--border);padding-bottom:env(safe-area-inset-bottom)}
  .nav-cel a{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-height:56px;font-size:12px;color:var(--text-2)}
  .nav-cel a[aria-current]{color:var(--text-1);font-weight:500}.nav-cel a[aria-current] .ic{color:var(--accent)}
}
@media (min-width:861px){.topo-cel{display:none}}
</style></head>
<body>
<div class="casca">
  <aside class="lateral" aria-label="Navegação">
    <div class="logo">${logo}<span>Prisma<small>Rede Grão Dourado</small></span></div>
    <nav class="nav" aria-label="Principal">
      <a href="#" aria-current="page">${ic('rede')}Visão da rede</a>
      <a href="#">${ic('arquivos')}Central de auditorias</a>
    </nav>
    <div class="conta"><div><b>Equipe Prisma</b><span>vê as ${total} lojas</span></div><a class="btn-icone" href="#" aria-label="Sair">${ic('sair')}</a></div>
  </aside>
  <main>
    <div class="topo-cel"><div class="logo" style="padding:0">${logo}<span>Prisma</span></div><a class="btn-icone" href="#" aria-label="Sair">${ic('sair')}</a></div>
    <p class="aviso">${demoAviso}</p>
    <div class="topo">
      <div><h1>Visão da rede</h1><p class="sub">Rede Grão Dourado, ${total} lojas. Notas de auditoria de junho a ${nomeMesAno(mes)}.</p></div>
      <span class="sync">${ic('sync')}Drive: o bot ainda não gravou no banco</span>
    </div>
    <section class="resumo">
      <div>
        <p class="rot">Nota média da rede em ${nomeMes(mes)}</p>
        <p class="metrica">${mediaTxt}</p>
        <p class="metrica-sub"><b>${frasMedia[0].toUpperCase() + frasMedia.slice(1)}.</b> ${r.comNotaNoMes} de ${total} lojas auditadas; ${semNota.map((l) => `a ${l.id} está ${l.status === 'Em reforma' ? 'em reforma' : 'sem nota'}`).join(', ')}.</p>
        <dl class="numeros">
          <div><dt>abaixo do padrão 7,0</dt><dd>${r.abaixo.length}</dd></div>
          <div><dt>caíram desde ${mesCurto(mesAnt)}</dt><dd>${caiu}</dd></div>
          <div><dt>subiram desde ${mesCurto(mesAnt)}</dt><dd>${subiu}</dd></div>
        </dl>
        ${faixa()}
      </div>
      <aside class="acao" aria-labelledby="t-acao">
        <h2 id="t-acao">Precisa de ação: ${plural(r.abaixo.length, 'loja', 'lojas')} abaixo de 7,0</h2>
        <p>Pedir plano de ação ao franqueado. Da pior para a melhor nota.</p>
        <ul>${acoes}</ul>
      </aside>
    </section>
    <section class="ranking" aria-labelledby="t-rank">
      <div class="ranking-topo"><h2 id="t-rank">Ranking de ${nomeMes(mes)}</h2><p>Da maior para a menor nota. Clique na loja para ver o histórico.</p></div>
      <div class="tabela"><table>
        <thead><tr><th class="num">#</th><th>Loja</th><th>Franqueado</th><th>Consultor</th><th class="num">Nota ${mesCurto(mes)}</th><th class="num">vs ${mesCurto(mesAnt)}</th><th>jun. a ${mesCurto(mes)}</th><th>Situação</th></tr></thead>
        <tbody>
${linhas}
        </tbody>
      </table></div>
      <ul class="lista-cel">${lista}</ul>
    </section>
  </main>
</div>
<nav class="nav-cel" aria-label="Principal"><a href="#" aria-current="page">${ic('rede')}Visão da rede</a><a href="#">${ic('arquivos')}Auditorias</a></nav>
</body></html>`;
}

// ================================================================ B: Caderno de campo
function versaoB() {
  const barras = (lista: LojaResumo[]) =>
    lista
      .map((l) => {
        const v = l.atual!.nota;
        return `<li${l.situacao === 'abaixo' ? ' data-abaixo' : ''}><a href="#">
  <span class="b-pos">${l.posicao}</span>
  <span class="b-nome">${l.bairro}<span class="b-id">${l.id}</span></span>
  <span class="b-trilho" style="--v:${(v / 10).toFixed(3)}"><span class="b-barra"></span></span>
  <span class="b-nota">${nota.format(v)}</span>
  <span class="b-delta">${delta(l)}</span>
</a></li>`;
      })
      .join('');
  const casos = r.abaixo
    .map((l) => {
      const pior = piorCriterio(l.atual?.auditoria ?? null);
      return `<li><a href="#">
  <span class="c-nota">${nota.format(l.atual!.nota)}</span>
  <span class="c-corpo">
    <span class="c-nome">${l.bairro} <span class="b-id">${l.id}</span></span>
    <span class="c-linha">${l.franqueado}, consultoria de ${l.consultor}</span>
    <span class="c-linha c-motivo">${[pior ? `pior critério: ${pior.rotulo.toLowerCase()} ${nota.format(pior.nota)}` : '', tendencia(l, mesCurto(mesAnt)) ?? ''].filter(Boolean).join('; ')}</span>
  </span>
  ${sparkline(l, 88, 32)}
</a></li>`;
    })
    .join('');
  const noPadrao = ranqueadas.filter((l) => l.situacao === 'no-padrao');
  const abaixoRank = ranqueadas.filter((l) => l.situacao === 'abaixo');
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Visão da rede · Prisma (B: Caderno de campo)</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400;500;600&family=Newsreader:opsz,wght@6..72,400;6..72,500&display=swap" rel="stylesheet">
<style>
/* Estilo: Caderno de campo (editorial sóbrio).
   Paleta: papel de relatório (pedra clara, quase neutra) e tinta café, como o caderno do consultor na visita;
   UM acento verde-água, a faixa ciano que o prisma tira da luz branca. */
:root{
  --font-display:"Newsreader",Georgia,serif; --font-text:"Hanken Grotesk",system-ui,sans-serif;
  --bg:oklch(97.4% .006 75); --ink:oklch(24% .025 45); --accent:oklch(52% .1 195); --accent-ink:oklch(98% .01 195);
  --surface-1:oklch(95% .008 75); --surface-2:oklch(92% .01 75);
  --text-1:var(--ink); --text-2:oklch(42% .02 45); --text-3:oklch(53% .018 45);
  --border:oklch(24% .025 45 / .13);
  --ok:oklch(48% .1 140); --warn:oklch(52% .11 70); --danger:oklch(48% .15 25);
  --radius:10px;
}
*{box-sizing:border-box} html{-webkit-text-size-adjust:100%}
body{margin:0;font:400 15px/1.55 var(--font-text);color:var(--text-1);background:var(--bg);min-height:100dvh}
a{color:inherit;text-decoration:none}
.ic{width:16px;height:16px;flex:none}.ic-p{width:12px;height:12px;flex:none}
.barra{position:sticky;top:0;z-index:5;background:var(--bg);border-bottom:1px solid var(--border)}
.barra-in{max-width:1200px;margin:0 auto;padding:0 32px;display:flex;align-items:center;gap:32px;height:64px}
.logo{display:flex;align-items:center;gap:8px;font-family:var(--font-display);font-size:22px;font-weight:500}
.logo-marca{width:22px;height:22px}
.abas{display:flex;gap:4px;height:100%}
.abas a{display:flex;align-items:center;padding:0 12px;color:var(--text-2);border-bottom:2px solid transparent;margin-bottom:-1px}
.abas a[aria-current]{color:var(--text-1);font-weight:600;border-bottom-color:var(--accent)}
.conta{margin-left:auto;display:flex;align-items:center;gap:8px;color:var(--text-2);font-size:14px}
.btn-sair{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0 12px;border-radius:var(--radius);color:var(--text-1)}
.btn-sair:hover{background:var(--surface-1)}
main{max-width:1200px;margin:0 auto;padding:32px 32px 64px}
.aviso{font-size:13px;color:var(--text-2);margin:0 0 32px}
.cabeca{display:grid;grid-template-columns:auto 1fr;gap:8px 32px;align-items:end}
.grande{font-family:var(--font-display);font-size:96px;line-height:.9;font-weight:400;color:var(--accent);font-variant-numeric:lining-nums tabular-nums;grid-row:span 2}
h1{font-family:var(--font-display);font-weight:400;font-size:36px;line-height:1.1;margin:0;max-width:20ch}
.cabeca p{margin:0;color:var(--text-2);max-width:60ch}
.cabeca p b{color:var(--text-1);font-weight:600}
.duas{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:64px;margin-top:48px;align-items:start}
h2{font-family:var(--font-display);font-weight:500;font-size:24px;line-height:1.2;margin:0}
.h2-sub{margin:4px 0 16px;color:var(--text-2);font-size:14px}
.casos{list-style:none;margin:0;padding:0}
.casos a{display:grid;grid-template-columns:64px minmax(0,1fr) auto;gap:16px;align-items:center;padding:16px 12px;margin:0 -12px;border-radius:var(--radius)}
.casos a:hover{background:var(--surface-1)}
.casos li+li a{border-top:1px solid var(--border);border-radius:0}
.casos li+li a:hover{border-radius:var(--radius)}
.c-nota{font-family:var(--font-display);font-size:40px;line-height:1;color:var(--danger);font-variant-numeric:lining-nums tabular-nums}
.c-corpo{display:flex;flex-direction:column;gap:2px;min-width:0}
.c-nome{font-weight:600}.c-linha{font-size:14px;color:var(--text-2)}.c-motivo{color:var(--text-1)}
.b-id{font-size:12px;color:var(--text-3);margin-left:6px;font-weight:400;font-variant-numeric:tabular-nums}
.spark-linha{fill:none;stroke:var(--text-2);stroke-width:1.5}.spark-ponto{fill:var(--danger)}.spark-padrao{stroke:var(--border);stroke-dasharray:2 2}
.rank{list-style:none;margin:0;padding:0;position:relative}
.rank a{display:grid;grid-template-columns:24px 196px minmax(0,1fr) 36px 64px;gap:12px;align-items:center;min-height:32px;font-size:14px}
.rank a:hover{background:var(--surface-1)}
.b-pos{color:var(--text-3);text-align:right;font-variant-numeric:tabular-nums;font-size:12px}
.b-nome{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.b-trilho{position:relative;height:10px;background:var(--surface-2);border-radius:3px;overflow:visible}
.b-trilho::after{content:"";position:absolute;left:70%;top:-5px;bottom:-5px;border-left:1px dashed var(--text-3)}
.b-barra{position:absolute;inset:0 auto 0 0;width:calc(var(--v) * 100%);background:var(--text-2);border-radius:3px}
[data-abaixo] .b-barra{background:var(--danger)}
.b-nota{text-align:right;font-weight:600;font-variant-numeric:tabular-nums}
.b-delta{text-align:right}
.delta{display:inline-flex;align-items:center;gap:2px;color:var(--text-2);font-size:13px;font-variant-numeric:tabular-nums}
.grupo{font-size:13px;font-weight:600;color:var(--text-2);margin:24px 0 8px;display:flex;align-items:center;gap:6px}
.grupo .ic{color:var(--ok)} .grupo[data-st=abaixo] .ic{color:var(--danger)} .grupo[data-st=sem] .ic{color:var(--warn)}
.legenda{font-size:13px;color:var(--text-2);margin:0 0 4px}
.sem{font-size:14px;color:var(--text-2);margin:0}
@media (max-width:860px){
  .barra-in{padding:0 16px;gap:12px;height:56px}.abas{display:none}.conta span{display:none}
  main{padding:20px 16px calc(80px + env(safe-area-inset-bottom))}
  .cabeca{grid-template-columns:1fr}.grande{font-size:72px;grid-row:auto}
  h1{font-size:28px}.duas{grid-template-columns:1fr;gap:48px;margin-top:32px}
  .casos a{grid-template-columns:52px minmax(0,1fr)}.casos .spark{display:none}.c-nota{font-size:32px}
  .rank a{grid-template-columns:20px minmax(0,1fr) 34px 52px;min-height:44px}.b-trilho{display:none}
  .abas-cel{display:flex;position:fixed;inset:auto 0 0 0;background:var(--bg);border-top:1px solid var(--border);padding-bottom:env(safe-area-inset-bottom)}
  .abas-cel a{flex:1;display:flex;align-items:center;justify-content:center;gap:6px;min-height:56px;font-size:14px;color:var(--text-2);border-top:2px solid transparent;margin-top:-1px}
  .abas-cel a[aria-current]{color:var(--text-1);font-weight:600;border-top-color:var(--accent)}
}
@media (min-width:861px){.abas-cel{display:none}}
</style></head>
<body>
<header class="barra"><div class="barra-in">
  <div class="logo">${logo}Prisma</div>
  <nav class="abas" aria-label="Principal"><a href="#" aria-current="page">Visão da rede</a><a href="#">Central de auditorias</a></nav>
  <div class="conta"><span>Equipe Prisma</span><a class="btn-sair" href="#">${ic('sair')}Sair</a></div>
</div></header>
<main>
  <p class="aviso">${demoAviso}</p>
  <section class="cabeca" aria-labelledby="t1">
    <span class="grande">${r.abaixo.length}</span>
    <h1 id="t1">lojas da Grão Dourado ficaram abaixo do padrão em ${nomeMes(mes)}</h1>
    <p>Nota média da rede: <b>${mediaTxt}</b>, ${frasMedia}. ${r.comNotaNoMes} de ${total} lojas auditadas.</p>
  </section>
  <div class="duas">
    <section aria-labelledby="t-casos">
      <h2 id="t-casos">Pedir plano de ação</h2>
      <p class="h2-sub">Abaixo de 7,0, da pior nota para a melhor. A linha mostra a nota de junho a ${nomeMes(mes)}.</p>
      <ul class="casos">${casos}</ul>
    </section>
    <section aria-labelledby="t-rank">
      <h2 id="t-rank">Ranking de ${nomeMes(mes)}</h2>
      <p class="h2-sub">Nota de 0 a 10; a linha tracejada marca o padrão 7,0.</p>
      <p class="grupo">${ic('ok')}No padrão: ${noPadrao.length} lojas</p>
      <ul class="rank">${barras(noPadrao)}</ul>
      <p class="grupo" data-st="abaixo">${ic('abaixo')}Abaixo do padrão: ${abaixoRank.length} lojas</p>
      <ul class="rank">${barras(abaixoRank)}</ul>
      <p class="grupo" data-st="sem">${ic('semnota')}Sem nota em ${nomeMes(mes)}</p>
      ${semNota.map((l) => `<p class="sem">${l.bairro} <span class="b-id">${l.id}</span>: ${l.status === 'Em reforma' ? 'em reforma' : 'sem auditoria'}, última nota ${l.atual ? `${nota.format(l.atual.nota)} em ${nomeMes(l.atual.mes)}` : 'nenhuma'}.</p>`).join('')}
    </section>
  </div>
</main>
<nav class="abas-cel" aria-label="Principal"><a href="#" aria-current="page">${ic('rede')}Visão da rede</a><a href="#">${ic('arquivos')}Auditorias</a></nav>
</body></html>`;
}

for (const [pasta, html] of [
  ['A-painel-tecnico', versaoA()],
  ['B-caderno-de-campo', versaoB()],
] as const) {
  mkdirSync(new URL(`ab/${pasta}/`, raiz), { recursive: true });
  writeFileSync(new URL(`ab/${pasta}/index.html`, raiz), html);
  console.log('ok', pasta);
}
console.log('media', r.media, 'anterior', r.mediaAnterior, 'abaixo', r.abaixo.length, 'caiu', caiu, 'subiu', subiu, 'semNota', semNota.map((l) => l.id), 'criterios', CRITERIOS.length, inteiro.format(1234));
