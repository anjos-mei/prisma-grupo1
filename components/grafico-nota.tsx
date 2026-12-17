'use client';

// Linha da nota de auditoria por mês, com o padrão como linha de referência.
// Uma série só: sem legenda. O valor de cada mês aparece na dica (mouse, toque ou teclado) e na tabela da página.
import { useRef, useState, type PointerEvent } from 'react';

export type PontoGrafico = {
  /** posição do mês no eixo (0 = primeiro mês da rede) */
  indice: number;
  nota: number;
  texto: string; // "5,3"
  mes: string; // "novembro de 2026"
  fonte: string; // "auditoria em PDF" | "planilha de indicadores"
};

export function GraficoNota({
  pontos,
  meses,
  dominio,
  padrao,
  rotuloPadrao,
}: {
  pontos: PontoGrafico[];
  meses: string[]; // rótulos curtos do eixo: "jun.", "jul."...
  dominio: [number, number];
  padrao: number;
  rotuloPadrao: string;
}) {
  const plot = useRef<HTMLDivElement>(null);
  const [ativo, setAtivo] = useState<number | null>(null);

  const [min, max] = dominio;
  const x = (i: number) => (meses.length > 1 ? (i / (meses.length - 1)) * 100 : 50);
  const y = (v: number) => (1 - (Math.max(min, Math.min(max, v)) - min) / (max - min)) * 100;

  const marcas: number[] = [];
  for (let v = min; v <= max; v += 2) marcas.push(v);
  if (marcas.at(-1) !== max) marcas.push(max);

  // a linha só liga meses vizinhos: mês sem auditoria vira um buraco, não uma reta inventada
  const trechos: PontoGrafico[][] = [];
  pontos.forEach((p, i) => {
    if (i > 0 && p.indice === pontos[i - 1].indice + 1) trechos.at(-1)!.push(p);
    else trechos.push([p]);
  });

  function maisPerto(e: PointerEvent<HTMLDivElement>) {
    const el = plot.current;
    if (!el || !pontos.length) return null;
    const r = el.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * 100;
    let melhor = 0;
    pontos.forEach((p, i) => {
      if (Math.abs(x(p.indice) - px) < Math.abs(x(pontos[melhor].indice) - px)) melhor = i;
    });
    return melhor;
  }

  const ultimo = pontos.length - 1;
  const p = ativo === null ? null : pontos[ativo];
  // rótulo do último ponto: longe da linha do padrão quando a nota está perto dela;
  // nos outros casos, do lado de onde a linha NÃO vem
  const notaFinal = ultimo >= 0 ? pontos[ultimo].nota : padrao;
  const pertoDoPadrao = Math.abs(notaFinal - padrao) < (max - min) * 0.2;
  const rotuloEmbaixo =
    y(notaFinal) < 88 && // encostado na base, o rótulo cairia em cima do nome do mês
    (pertoDoPadrao ? notaFinal < padrao : ultimo > 0 && pontos[ultimo - 1].nota > notaFinal);

  return (
    <>
      <div className="grafico-area">
        <div
          ref={plot}
          className="grafico-plot"
          onPointerMove={(e) => setAtivo(maisPerto(e))}
          onPointerDown={(e) => setAtivo(maisPerto(e))}
          onPointerLeave={(e) => {
            if (e.pointerType === 'mouse') setAtivo(null);
          }}
        >
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {marcas.map((v) => (
              <line key={v} x1={0} x2={100} y1={y(v)} y2={y(v)} className="grafico-grade" />
            ))}
            <line x1={0} x2={100} y1={y(padrao)} y2={y(padrao)} className="grafico-padrao" />
            {trechos
              .filter((t) => t.length > 1)
              .map((t) => (
                <polyline
                  key={t[0].indice}
                  points={t.map((q) => `${x(q.indice)},${y(q.nota)}`).join(' ')}
                  className="grafico-linha"
                />
              ))}
          </svg>
          {marcas.map((v) => (
            <span key={v} className="grafico-ty" style={{ top: `${y(v)}%` }} aria-hidden="true">
              {v}
            </span>
          ))}
          <span className="grafico-rot-padrao" style={{ top: `${y(padrao)}%` }} aria-hidden="true">
            {rotuloPadrao}
          </span>
          {p && <span className="grafico-mira" style={{ left: `${x(p.indice)}%` }} />}
          {pontos.map((q, i) => (
            <span
              key={q.indice}
              className="grafico-ponto"
              data-ultimo={i === ultimo ? '' : undefined}
              style={{ left: `${x(q.indice)}%`, top: `${y(q.nota)}%` }}
              tabIndex={0}
              role="img"
              aria-label={`${q.mes}: nota ${q.texto}, ${q.fonte}`}
              onFocus={() => setAtivo(i)}
              onBlur={() => setAtivo(null)}
            />
          ))}
          {ultimo >= 0 && ativo !== ultimo && (
            <span
              className="grafico-valor"
              data-embaixo={rotuloEmbaixo ? '' : undefined}
              style={{ left: `${x(pontos[ultimo].indice)}%`, top: `${y(pontos[ultimo].nota)}%` }}
              aria-hidden="true"
            >
              {pontos[ultimo].texto}
            </span>
          )}
          {p && (
            <span
              className="dica"
              role="status"
              style={{ left: `clamp(48px, ${x(p.indice)}%, 100%)`, top: `${y(p.nota)}%` }}
            >
              <b>{p.texto}</b>
              {p.mes}
              <br />
              {p.fonte}
            </span>
          )}
        </div>
      </div>
      <div className="grafico-x" aria-hidden="true">
        {meses.map((rotulo, i) => (
          <span key={i} style={{ left: `${x(i)}%` }}>
            {rotulo}
          </span>
        ))}
      </div>
    </>
  );
}
