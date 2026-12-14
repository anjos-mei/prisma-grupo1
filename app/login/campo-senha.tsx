'use client';

import { useEffect, useId, useRef, useState } from 'react';

// Campo de senha com o olho para mostrar e esconder (opção 5 do teste em ab/olho, escolhida em 14/12/2026).
// Com a senha escondida, as bolinhas ganham espaço para a fileira ter o mesmo comprimento da senha,
// na mesma fonte do e-mail: ao clicar no olho, as letras aparecem no mesmo trecho.

const larguras = new Map<string, number>();

/** Largura de uma bolinha, com o mesmo desenho que o navegador usa no campo de senha. 0 se não der para medir. */
function larguraDaBolinha(fonte: string) {
  const guardada = larguras.get(fonte);
  if (guardada) return guardada;
  if (!CSS.supports('-webkit-text-security', 'disc')) return 0; // sem suporte: as bolinhas ficam como o navegador desenha
  const medida = document.createElement('span');
  medida.style.cssText = `position:absolute;visibility:hidden;white-space:pre;-webkit-text-security:disc;font:${fonte}`;
  medida.textContent = 'x'.repeat(20);
  document.body.append(medida);
  const largura = medida.getBoundingClientRect().width / 20;
  medida.remove();
  // só guarda depois que a fonte do site carregou, para não ficar com a medida da fonte reserva
  if (document.fonts.status === 'loaded') larguras.set(fonte, largura);
  return largura;
}

let regua: CanvasRenderingContext2D | null = null;

function ajustarBolinhas(campo: HTMLInputElement) {
  const letras = Array.from(campo.value).length;
  if (!letras) return campo.style.removeProperty('--espaco');
  const estilo = getComputedStyle(campo);
  const fonte = `${estilo.fontStyle} ${estilo.fontWeight} ${estilo.fontSize} ${estilo.fontFamily}`;
  const bolinha = larguraDaBolinha(fonte);
  regua ??= document.createElement('canvas').getContext('2d');
  if (!bolinha || !regua) return campo.style.removeProperty('--espaco');
  regua.font = fonte;
  const texto = regua.measureText(campo.value).width;
  // nunca menos que -2 px, para as bolinhas não encostarem numa senha só de letras finas (iiii)
  const espaco = Math.max(-2, (texto - letras * bolinha) / letras);
  campo.style.setProperty('--espaco', `${espaco.toFixed(2)}px`);
}

type Props = {
  id: string;
  name: string;
  autoComplete: string;
  invalido?: boolean;
  descritoPor?: string;
};

export function CampoSenha({ id, name, autoComplete, invalido, descritoPor }: Props) {
  const [visivel, setVisivel] = useState(false);
  const campo = useRef<HTMLInputElement>(null);
  const corte = `corte-${useId().replace(/[^\w-]/g, '')}`;

  useEffect(() => {
    // a senha pode já estar preenchida (voltar da página, gerenciador de senhas): ajusta quando a fonte carregar
    document.fonts.ready.then(() => campo.current && ajustarBolinhas(campo.current));
  }, []);

  const ajustar = () => campo.current && ajustarBolinhas(campo.current);

  return (
    <div className="senha">
      <input
        ref={campo}
        id={id}
        name={name}
        type={visivel ? 'text' : 'password'}
        autoComplete={autoComplete}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        aria-invalid={invalido || undefined}
        aria-describedby={descritoPor}
        onInput={ajustar}
        onFocus={ajustar}
        required
      />
      <button
        type="button"
        className="olho"
        aria-label="Mostrar senha"
        aria-pressed={visivel}
        aria-controls={id}
        // o clique não tira o foco do campo: no celular, o teclado continua aberto
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => setVisivel((v) => !v)}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          {/* o risco abre um vão no olho (máscara), sem depender da cor do fundo */}
          <mask id={corte} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
            <rect width="24" height="24" fill="white" stroke="none" />
            <path className="risco" pathLength={1} d="m3 3 18 18" stroke="black" strokeWidth={5} />
          </mask>
          <g mask={`url(#${corte})`}>
            <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
            <circle cx="12" cy="12" r="3" />
          </g>
          <path className="risco" pathLength={1} d="m3 3 18 18" />
        </svg>
      </button>
    </div>
  );
}
