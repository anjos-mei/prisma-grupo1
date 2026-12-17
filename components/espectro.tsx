'use client';

// Distribuição das notas: cada ponto é uma loja, na posição da nota, com o padrão marcando o corte.
// O nome vem da ideia da marca: o prisma abre a rede num espectro, e o padrão separa os dois lados.
import { useRouter } from 'next/navigation';
import { useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { Icone } from './icone';

export type PontoEspectro = { id: string; bairro: string; nota: number; texto: string; abaixo: boolean };

const PASSO = 12; // ponto de 10 px + 2 px de folga, para os pontos não se tocarem
const GRUPO = 5; // junta as notas em grupos de 0,2 ponto

export function Espectro({
  pontos,
  dominio,
  padrao,
  rotuloAbaixo,
  rotuloNoPadrao,
  complemento,
  descricao,
  consulta = '',
}: {
  /** vai junto no endereço da loja (ex.: "?consultor=..."), para o "voltar" trazer o mesmo filtro */
  consulta?: string;
  pontos: PontoEspectro[];
  dominio: [number, number];
  padrao: number;
  rotuloAbaixo: string | null;
  rotuloNoPadrao: string | null;
  /** explica o corte, ao lado do rótulo da direita; sai no celular quando uma nota muito baixa empurra o corte para a direita */
  complemento: string;
  descricao: string;
}) {
  const router = useRouter();
  const area = useRef<HTMLDivElement>(null);
  const veioDeToque = useRef(false);
  const [ativo, setAtivo] = useState<number | null>(null);

  const [min, max] = dominio;
  const pct = (v: number) => ((v - min) / (max - min)) * 100;

  const pilha = new Map<number, number>();
  const marcas = pontos.map((p) => {
    const grupo = Math.floor(p.nota * GRUPO + 1e-9); // 6,9 fica no grupo 6,8: sempre do lado certo do corte
    const andar = pilha.get(grupo) ?? 0;
    pilha.set(grupo, andar + 1);
    return { ...p, x: pct(grupo / GRUPO), base: andar * PASSO + 4 };
  });
  const altura = Math.max(1, ...pilha.values()) * PASSO + 8;
  const corte = pct(padrao - 1 / (GRUPO * 2)); // no meio entre o último grupo abaixo e o primeiro no padrão
  const eixo = Array.from({ length: max - min + 1 }, (_, i) => min + i);

  function maisPerto(e: PointerEvent<HTMLDivElement>) {
    const el = area.current;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const px = e.clientX - r.left;
    const py = r.bottom - e.clientY;
    let melhor: number | null = null;
    let menor = Infinity;
    marcas.forEach((m, i) => {
      const d = ((m.x / 100) * r.width - px) ** 2 + (m.base + 5 - py) ** 2;
      if (d < menor) {
        menor = d;
        melhor = i;
      }
    });
    return melhor;
  }

  const abrir = (i: number) => router.push(`/lojas/${encodeURIComponent(marcas[i].id)}${consulta}`);
  const m = ativo === null ? null : marcas[ativo];

  return (
    <figure className="espectro" style={{ '--corte': `${corte}%` } as CSSProperties}>
      <figcaption className="so-leitor">{descricao}</figcaption>
      <div className="espectro-rotulos" aria-hidden="true">
        {rotuloAbaixo && (
          <span className="esq">
            <Icone nome="abaixo" className="ic-p" />
            {rotuloAbaixo}
          </span>
        )}
        {rotuloNoPadrao && (
          <span className="dir">
            <Icone nome="ok" className="ic-p" />
            {rotuloNoPadrao}
            <small data-aperta={min < 4 ? '' : undefined}>{complemento}</small>
          </span>
        )}
      </div>
      <div
        ref={area}
        className="espectro-area"
        style={{ height: altura }}
        aria-hidden="true"
        onPointerMove={(e) => {
          if (e.pointerType === 'mouse') setAtivo(maisPerto(e));
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === 'mouse') setAtivo(null);
        }}
        onPointerDown={(e) => {
          veioDeToque.current = e.pointerType !== 'mouse';
          if (!veioDeToque.current) return;
          // no celular: o primeiro toque mostra qual loja é, o segundo abre
          const i = maisPerto(e);
          if (i !== null && i === ativo) abrir(i);
          else setAtivo(i);
        }}
        onClick={() => {
          if (!veioDeToque.current && ativo !== null) abrir(ativo);
        }}
      >
        <span className="espectro-corte" />
        {marcas.map((p, i) => (
          <span
            key={p.id}
            className="espectro-ponto"
            data-abaixo={p.abaixo ? '' : undefined}
            data-ativo={i === ativo ? '' : undefined}
            style={{ left: `${p.x}%`, bottom: p.base }}
          />
        ))}
        {m && (
          <span className="dica" style={{ left: `clamp(72px, ${m.x}%, calc(100% - 72px))`, top: altura - m.base - 10 }}>
            <b>{m.texto}</b>
            {m.id} {m.bairro}
          </span>
        )}
      </div>
      <div className="espectro-eixo" aria-hidden="true">
        {eixo.map((v) => (
          <span key={v} style={{ left: `${pct(v)}%` }}>
            {v}
          </span>
        ))}
      </div>
      <p className="espectro-nota">Cada ponto é uma loja, na posição da nota. Passe o mouse ou toque num ponto para ver qual é.</p>
    </figure>
  );
}
