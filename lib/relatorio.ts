// Relatório da loja em PDF (A4), desenhado no navegador com os dados que a página já mostra.
// Só é carregado quando alguém clica em "Baixar relatório da loja" (components/baixar-relatorio.tsx).
// O arquivo sai do portal (WhatsApp, e-mail): por isso não leva a posição no ranking, que o franqueado não vê.

import { jsPDF } from 'jspdf';
import type { TipoSituacao } from './calculos';

type Variacao = { sinal: number; texto: string } | null;

export type DadosRelatorio = {
  arquivo: string; // 'Relatorio_GD-007_Tijuca_2026-11.pdf'
  bairro: string;
  codigo: string;
  ate: string | null; // 'novembro de 2026'
  fatos: { rotulo: string; valor: string }[];
  nota: { rotulo: string; valor: string | null; tipo: TipoSituacao; status: string; texto: string };
  grafico: {
    pontos: { indice: number; nota: number; texto: string }[];
    meses: string[];
    dominio: [number, number];
    padrao: number;
    rotuloPadrao: string;
  };
  criterios: {
    titulo: string;
    itens: { rotulo: string; nota: number; texto: string; abaixo: boolean }[];
    observacoes: string[];
    link: string | null;
  } | null;
  indicadores: { titulo: string; apoio: string; itens: { rotulo: string; valor: string | null; delta: Variacao }[] } | null;
  meses: {
    mes: string;
    nota: string;
    variacao: string;
    tipo: TipoSituacao;
    situacao: string;
    faturamento: string;
    ticket: string;
    clientes: string;
    nps: string;
  }[];
};

type Cor = [number, number, number];
// os tokens do tema claro (app/globals.css) convertidos para RGB: o papel é sempre claro
const TINTA: Cor = [21, 29, 43];
const APOIO: Cor = [69, 78, 91];
const ACENTO: Cor = [24, 83, 198];
const OK: Cor = [30, 117, 70];
const ABAIXO: Cor = [172, 49, 42];
const ATENCAO: Cor = [145, 92, 8];
const TRILHO: Cor = [230, 234, 239];
const LINHA: Cor = [227, 228, 230];
const LINHA_FORTE: Cor = [150, 155, 163];
const COR_SITUACAO: Record<TipoSituacao, Cor> = { ok: OK, abaixo: ABAIXO, sem: ATENCAO };

const LARG = 210;
const ALT = 297;
const MARGEM = 18;
const UTIL = LARG - 2 * MARGEM;
const FIM = ALT - 20; // abaixo disso fica o rodapé

export async function gerarRelatorio(d: DadosRelatorio, agora = new Date()) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true, putOnlyUsedFonts: true });
  const fonte = await carregarFontes(doc);
  doc.setProperties({
    title: `Relatório da loja ${d.codigo} ${d.bairro}`,
    subject: d.ate ? `Auditorias até ${d.ate}` : 'Auditorias',
    author: 'Prisma',
  });
  doc.setLanguage('pt-BR');

  const limpo = (t: string) => t.replace(/[  ]/g, ' ');
  const estilo = (tam: number, forte = false, cor: Cor = TINTA) => {
    doc.setFont(fonte, forte ? 'bold' : 'normal');
    doc.setFontSize(tam);
    doc.setTextColor(...cor);
  };
  const escrever = (t: string, x: number, y: number, align: 'left' | 'right' | 'center' = 'left') =>
    doc.text(limpo(t), x, y, { align });
  const quebrar = (t: string, largura: number) => doc.splitTextToSize(limpo(t), largura) as string[];
  const traco = (x1: number, y1: number, x2: number, y2: number, cor: Cor = LINHA, esp = 0.2) => {
    doc.setDrawColor(...cor);
    doc.setLineWidth(esp);
    doc.line(x1, y1, x2, y2);
  };
  const tracejado = (x1: number, y1: number, x2: number, y2: number) => {
    doc.setLineDashPattern([0.9, 0.9], 0);
    traco(x1, y1, x2, y2, LINHA_FORTE, 0.25);
    doc.setLineDashPattern([], 0);
  };

  /** Situação com forma própria além da cor: certo no círculo, xis no octógono, relógio. `y` é o centro. */
  const icone = (tipo: TipoSituacao, x: number, y: number, r = 1.5) => {
    doc.setDrawColor(...COR_SITUACAO[tipo]);
    doc.setLineWidth(r * 0.17);
    doc.setLineCap('round');
    if (tipo === 'abaixo') {
      const c = r * 0.414;
      doc.lines([[2 * c, 0], [r - c, r - c], [0, 2 * c], [c - r, r - c], [-2 * c, 0], [c - r, c - r], [0, -2 * c]], x - c, y - r, [1, 1], 'S', true);
      const k = r * 0.32;
      doc.line(x - k, y - k, x + k, y + k);
      doc.line(x - k, y + k, x + k, y - k);
    } else {
      doc.circle(x, y, r, 'S');
      if (tipo === 'ok') doc.lines([[r * 0.28, r * 0.28], [r * 0.56, -r * 0.6]], x - r * 0.4, y + r * 0.06);
      else doc.lines([[0, r * 0.55], [r * 0.35, r * 0.2]], x, y - r * 0.5);
    }
    doc.setLineCap('butt');
  };

  let y = MARGEM;
  /** Garante espaço para o próximo bloco; se não couber, abre outra página. */
  const caber = (altura: number) => {
    if (y + altura <= FIM) return false;
    doc.addPage();
    y = MARGEM + 4;
    return true;
  };
  const titulo = (t: string, apoio?: string) => {
    estilo(11.5, true);
    escrever(t, MARGEM, y);
    if (apoio) {
      estilo(8, false, APOIO);
      escrever(apoio, LARG - MARGEM, y, 'right');
    }
  };

  // ---- topo: marca e o que é este papel ----
  doc.setFillColor(...TINTA);
  doc.triangle(MARGEM + 3.2, y - 4.2, MARGEM, y + 1.4, MARGEM + 3.2, y + 1.4, 'F');
  doc.setFillColor(138, 142, 149);
  doc.triangle(MARGEM + 3.2, y - 4.2, MARGEM + 6.4, y + 1.4, MARGEM + 3.2, y + 1.4, 'F');
  estilo(11, true);
  escrever('Prisma', MARGEM + 8.6, y + 1);
  estilo(9, false, APOIO);
  escrever(`Relatório da loja${d.ate ? `, dados até ${d.ate}` : ''}`, LARG - MARGEM, y + 1, 'right');
  traco(MARGEM, y + 5, LARG - MARGEM, y + 5);

  // ---- loja ----
  y += 17;
  estilo(12);
  const larguraCodigo = doc.getTextWidth(d.codigo) + 3;
  estilo(22, true);
  const nome = quebrar(d.bairro, UTIL - larguraCodigo);
  nome.forEach((linha, i) => escrever(linha, MARGEM, y + i * 8.5));
  y += (nome.length - 1) * 8.5;
  const larguraNome = doc.getTextWidth(nome.at(-1)!);
  estilo(12, false, APOIO);
  escrever(d.codigo, MARGEM + larguraNome + 3, y);
  y += 8.5;
  const coluna = UTIL / Math.max(d.fatos.length, 1);
  let linhasFato = 1;
  d.fatos.forEach((f, i) => {
    estilo(8, false, APOIO);
    escrever(f.rotulo, MARGEM + i * coluna, y);
    estilo(9.5);
    const linhas = quebrar(f.valor, coluna - 3);
    linhasFato = Math.max(linhasFato, linhas.length);
    doc.text(linhas, MARGEM + i * coluna, y + 4.6);
  });
  y += 4.6 + (linhasFato - 1) * 4 + 12;

  // ---- nota do mês (esquerda) e nota por mês (direita) ----
  const topo = y;
  const largNota = 66;
  estilo(9, false, APOIO);
  const rotulo = quebrar(d.nota.rotulo, largNota);
  doc.text(rotulo, MARGEM, y);
  y += (rotulo.length - 1) * 4 + 15;
  estilo(d.nota.valor ? 42 : 22, true, d.nota.valor ? ACENTO : APOIO);
  escrever(d.nota.valor ?? 'sem nota', MARGEM - 0.5, y);
  y += 7.5;
  if (d.nota.valor) {
    icone(d.nota.tipo, MARGEM + 1.9, y - 1.15, 1.8);
    estilo(10, true, COR_SITUACAO[d.nota.tipo]);
    escrever(d.nota.status, MARGEM + 5.4, y);
    y += 6;
  }
  estilo(9, false, APOIO);
  const frases = quebrar(d.nota.texto, largNota);
  doc.text(frases, MARGEM, y, { lineHeightFactor: 1.35 });
  const fimNota = y + (frases.length - 1) * 4.3;

  const g = d.grafico;
  let fimGrafico = topo;
  if (g.pontos.length) {
    const x0 = MARGEM + largNota + 18;
    const x1 = LARG - MARGEM - 4;
    estilo(9, false, APOIO);
    escrever('Nota de auditoria por mês', x0 - 6, topo);
    const alto = topo + 9;
    const baixo = topo + 40;
    const px = (i: number) => (g.meses.length > 1 ? x0 + (i / (g.meses.length - 1)) * (x1 - x0) : (x0 + x1) / 2);
    const [min, max] = g.dominio;
    const py = (v: number) => baixo - ((Math.max(min, Math.min(max, v)) - min) / (max - min)) * (baixo - alto);
    traco(x0 - 6, baixo, x1 + 4, baixo);
    tracejado(x0 - 6, py(g.padrao), x1 + 4, py(g.padrao));
    g.pontos.forEach((p, i) => {
      // só liga meses vizinhos: mês sem auditoria vira um buraco, não uma reta inventada
      const ant = g.pontos[i - 1];
      if (ant && p.indice === ant.indice + 1) traco(px(ant.indice), py(ant.nota), px(p.indice), py(p.nota), TINTA, 0.45);
    });
    g.pontos.forEach((p, i) => {
      doc.setFillColor(...(p.nota < g.padrao ? ABAIXO : TINTA));
      doc.circle(px(p.indice), py(p.nota), i === g.pontos.length - 1 ? 1.1 : 0.8, 'F');
      // no papel não há dica ao passar o mouse: o valor fica escrito, do lado em que não cruza a linha do padrão
      // nota quase na base fica com o valor em cima, para não cobrir o nome do mês
      const acima = p.nota >= g.padrao || py(p.nota) + 5 > baixo;
      estilo(8.5, i === g.pontos.length - 1, TINTA);
      escrever(p.texto, px(p.indice), py(p.nota) + (acima ? -2.4 : 4.6), 'center');
    });
    estilo(8, false, APOIO);
    g.meses.forEach((m, i) => escrever(m, px(i), baixo + 4.4, 'center'));
    escrever(`Linha tracejada: ${g.rotuloPadrao}`, x0 - 6, baixo + 9.6);
    fimGrafico = baixo + 9.6;
  }
  y = Math.max(fimNota, fimGrafico) + 13;

  // ---- critérios e observações ----
  const c = d.criterios;
  if (c) {
    const largObs = 58;
    estilo(9);
    const obs = c.observacoes.map((o) => quebrar(o, largObs - 3));
    const altObs = obs.reduce((s, l) => s + l.length * 4.2 + 1.4, 0) + (c.link ? 7 : 0);
    caber(8 + Math.max(c.itens.length * 6.2 + 3, altObs + 5));
    titulo(c.titulo);
    y += 8;
    const xBarra = MARGEM + 36;
    const largBarra = 50;
    c.itens.forEach((it, i) => {
      const ly = y + i * 6.2;
      estilo(9);
      escrever(it.rotulo, MARGEM, ly);
      doc.setFillColor(...TRILHO);
      doc.rect(xBarra, ly - 2.2, largBarra, 2, 'F');
      doc.setFillColor(...(it.abaixo ? ABAIXO : APOIO));
      doc.rect(xBarra, ly - 2.2, (Math.max(0, Math.min(10, it.nota)) / 10) * largBarra, 2, 'F');
      estilo(9, true);
      escrever(it.texto, xBarra + largBarra + 9, ly, 'right');
      if (it.abaixo) icone('abaixo', xBarra + largBarra + 12.4, ly - 1.15, 1.4);
    });
    const xPadrao = xBarra + (g.padrao / 10) * largBarra;
    tracejado(xPadrao, y - 3.6, xPadrao, y + (c.itens.length - 1) * 6.2 + 1.2);
    const fimBarras = y + (c.itens.length - 1) * 6.2 + 5.6;
    estilo(8, false, APOIO);
    escrever(`Barras de 0 a 10. Linha tracejada: ${g.rotuloPadrao}.`, MARGEM, fimBarras);

    const xObs = LARG - MARGEM - largObs;
    let yo = y;
    if (obs.length) {
      estilo(9, true);
      escrever('Observações do consultor', xObs, yo);
      yo += 5;
      for (const linhas of obs) {
        doc.setFillColor(...APOIO);
        doc.circle(xObs + 0.6, yo - 1.1, 0.4, 'F');
        estilo(9);
        doc.text(linhas, xObs + 3, yo, { lineHeightFactor: 1.3 });
        yo += linhas.length * 4.2 + 1.4;
      }
    }
    if (c.link) {
      estilo(9, true, ACENTO);
      yo += 1.5;
      const rot = 'Abrir a auditoria original no Drive';
      doc.textWithLink(rot, xObs, yo, { url: c.link });
      traco(xObs, yo + 0.7, xObs + doc.getTextWidth(rot), yo + 0.7, ACENTO, 0.15);
    }
    y = Math.max(fimBarras, yo) + 12;
  }

  // ---- indicadores do mês ----
  if (d.indicadores) {
    caber(26);
    titulo(d.indicadores.titulo, d.indicadores.apoio);
    y += 7;
    const larg = UTIL / d.indicadores.itens.length;
    d.indicadores.itens.forEach((it, i) => {
      const x = MARGEM + i * larg;
      estilo(8.5, false, APOIO);
      escrever(it.rotulo, x, y);
      estilo(14, true);
      escrever(it.valor ?? 'sem dado', x, y + 6.4);
      if (it.delta) {
        estilo(8.5, false, APOIO);
        escrever(it.delta.texto, x, y + 11.4);
      }
    });
    y += 11.4 + 12;
  }

  // ---- mês a mês ----
  if (d.meses.length) {
    const COLUNAS: { campo: keyof DadosRelatorio['meses'][number]; rotulo: string; x: number; direita?: boolean }[] = [
      { campo: 'mes', rotulo: 'Mês', x: 0 },
      { campo: 'nota', rotulo: 'Nota', x: 42, direita: true },
      { campo: 'variacao', rotulo: 'Variação', x: 59, direita: true },
      { campo: 'situacao', rotulo: 'Situação', x: 65 },
      { campo: 'faturamento', rotulo: 'Faturamento', x: 117, direita: true },
      { campo: 'ticket', rotulo: 'Ticket médio', x: 140, direita: true },
      { campo: 'clientes', rotulo: 'Clientes', x: 159, direita: true },
      { campo: 'nps', rotulo: 'NPS', x: UTIL, direita: true },
    ];
    const cabecalho = () => {
      estilo(8, false, APOIO);
      for (const k of COLUNAS) escrever(k.rotulo, MARGEM + k.x, y, k.direita ? 'right' : 'left');
      traco(MARGEM, y + 2, LARG - MARGEM, y + 2, LINHA_FORTE);
      y += 6.6;
    };
    caber(8 + 6.6 + Math.min(d.meses.length, 3) * 6.4);
    titulo('Mês a mês');
    y += 7;
    cabecalho();
    for (const m of d.meses) {
      if (caber(2)) cabecalho();
      for (const k of COLUNAS) {
        const x = MARGEM + k.x;
        estilo(9, k.campo === 'nota');
        if (k.campo === 'situacao') {
          if (!m.situacao) continue;
          icone(m.tipo, x + 1.4, y - 1.15, 1.4);
          escrever(m.situacao, x + 4.2, y);
        } else escrever(m[k.campo], x, y, k.direita ? 'right' : 'left');
      }
      traco(MARGEM, y + 2.1, LARG - MARGEM, y + 2.1);
      y += 6.4;
    }
  }

  // ---- rodapé em todas as páginas ----
  const paginas = doc.getNumberOfPages();
  const quando = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' }).format(agora);
  for (let p = 1; p <= paginas; p++) {
    doc.setPage(p);
    traco(MARGEM, ALT - 15, LARG - MARGEM, ALT - 15);
    estilo(8, false, APOIO);
    escrever(`Gerado no portal Prisma em ${quando}`, MARGEM, ALT - 10.5);
    escrever(`${d.codigo} ${d.bairro}, página ${p} de ${paginas}`, LARG - MARGEM, ALT - 10.5, 'right');
  }
  return doc;
}

export async function baixarRelatorio(d: DadosRelatorio) {
  const doc = await gerarRelatorio(d);
  doc.save(d.arquivo);
}

/** IBM Plex Sans, a fonte do portal. Se não carregar, o relatório sai em Helvetica, que todo leitor de PDF tem. */
async function carregarFontes(doc: jsPDF) {
  try {
    const arquivos = await Promise.all(
      [
        ['IBMPlexSans-Regular.ttf', 'normal'],
        ['IBMPlexSans-SemiBold.ttf', 'bold'],
      ].map(async ([arq, peso]) => {
        const r = await fetch(`/fontes/${arq}`);
        if (!r.ok || r.redirected) throw new Error(`fonte ${arq}: ${r.status}`);
        return { arq, peso, base64: paraBase64(new Uint8Array(await r.arrayBuffer())) };
      }),
    );
    for (const { arq, peso, base64 } of arquivos) {
      doc.addFileToVFS(arq, base64);
      doc.addFont(arq, 'Plex', peso);
    }
    return 'Plex';
  } catch {
    return 'helvetica';
  }
}

function paraBase64(bytes: Uint8Array) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s);
}
