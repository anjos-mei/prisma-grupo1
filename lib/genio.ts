// Efeito "gênio" (como a janela que entra e sai do Dock no Mac): o painel sai de dentro do botão
// por um funil e se abre até o tamanho normal; ao fechar, faz o caminho de volta.
//
// Como funciona: durante a animação o painel de verdade fica invisível e uma cópia dele é fatiada
// em faixas horizontais. Cada faixa anda em direção ao botão e encolhe na largura conforme o funil,
// com as bordas cortadas em trapézio para o contorno sair liso. Só transform, opacity e clip-path.

type Opcoes = {
  /** o painel já posicionado no lugar final (pode estar invisível) */
  painel: HTMLElement;
  /** de onde o painel sai e para onde volta: o ícone do botão */
  alvo: HTMLElement;
  abrir: boolean;
};

export type Genio = { animacoes: Animation[]; terminou: Promise<void>; limpar: () => void };

const DURACAO_ABRIR = 560;
const DURACAO_FECHAR = 440;
const QUADROS = 24;

const limitar = (v: number) => Math.min(1, Math.max(0, v));
const suave = (v: number) => v * v * (3 - 2 * v);
const acelera = (v: number) => v * v * v;

export function animarGenio({ painel, alvo, abrir }: Opcoes): Genio {
  const P = painel.getBoundingClientRect();
  const A = alvo.getBoundingClientRect();
  const W = P.width;
  const H = P.height;

  // o botão fica embaixo do painel (menu lateral) ou em cima (barra do celular)
  const centroAlvoY = A.top + A.height / 2;
  const gargaloEmbaixo = centroAlvoY > P.top + H / 2;
  // distância da borda mais longe do painel até o centro do botão
  const D = gargaloEmbaixo ? centroAlvoY - P.top : P.bottom - centroAlvoY;
  const xAlvo = A.left + A.width / 2 - P.left;
  const meioGargalo = Math.min(A.width, 32) / 2;

  // faixas de altura inteira: em altura quebrada cada cópia do texto cai num pixel diferente e a letra sai cortada
  const alturaFaixa = Math.ceil(H / Math.max(20, Math.min(48, Math.round(H / 9))));
  const n = Math.ceil(H / alturaFaixa);

  const camada = document.createElement('div');
  camada.className = 'genio';
  camada.setAttribute('aria-hidden', 'true');

  const modelo = painel.cloneNode(true) as HTMLElement;
  modelo.removeAttribute('id');
  modelo.removeAttribute('data-genio'); // a cópia é o que se vê
  modelo.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
  modelo.setAttribute('inert', '');
  Object.assign(modelo.style, {
    position: 'absolute',
    left: '0',
    right: 'auto',
    bottom: 'auto',
    width: `${W}px`,
    height: `${H}px`,
    margin: '0',
    maxHeight: 'none',
  });
  // a cópia não precisa rolar: mostra o mesmo trecho que o painel mostra
  const rolagem = painel.scrollTop;

  // largura do funil numa altura U (0 = borda longe do botão, D = o botão), com força b
  const esquerda = (U: number, b: number) => b * suave(limitar(U / D)) * (xAlvo - meioGargalo);
  const direita = (U: number, b: number) => W - b * suave(limitar(U / D)) * (W - (xAlvo + meioGargalo));

  // estado no tempo t do FECHAR (0 = aberto, 1 = dentro do botão); abrir é o mesmo, de trás para frente
  const quadros: Keyframe[][] = Array.from({ length: n }, () => []);
  for (let q = 0; q <= QUADROS; q++) {
    const t = q / QUADROS;
    const b = suave(limitar(t / 0.5)); // o funil se forma na primeira metade
    const s = D * acelera(limitar((t - 0.2) / 0.8)); // e o conteúdo escorre para dentro do botão

    for (let i = 0; i < n; i++) {
      const y0 = i * alturaFaixa;
      const y1 = y0 + alturaFaixa;
      // U cresce em direção ao botão
      const U0 = (gargaloEmbaixo ? y0 : H - y0) + s;
      const U1 = (gargaloEmbaixo ? y1 : H - y1) + s;
      const Um = (U0 + U1) / 2;
      const [et, eb, dt, db] = [esquerda(U0, b), esquerda(U1, b), direita(U0, b), direita(U1, b)];
      const em = (et + eb) / 2;
      const k = Math.max((dt + db) / 2 - em, 0.5) / W;
      const x = (X: number) => ((X - em) / k).toFixed(2);
      quadros[i].push({
        transform: `translate(${em.toFixed(2)}px, ${(gargaloEmbaixo ? s : -s).toFixed(2)}px) scaleX(${k.toFixed(4)})`,
        clipPath: `polygon(${x(et)}px 0, ${x(dt)}px 0, ${x(db)}px 100%, ${x(eb)}px 100%)`,
        opacity: Um > D ? 0 : 1,
      });
    }
  }

  const animacoes: Animation[] = [];
  for (let i = 0; i < n; i++) {
    const faixa = document.createElement('div');
    faixa.className = 'genio-faixa';
    Object.assign(faixa.style, {
      left: `${P.left}px`,
      top: `${P.top + i * alturaFaixa}px`,
      width: `${W}px`,
      height: `${alturaFaixa + 1}px`, // 1 px a mais: sem fresta entre as faixas
    });
    const copia = i === 0 ? modelo : (modelo.cloneNode(true) as HTMLElement);
    copia.style.top = `${-i * alturaFaixa}px`;
    faixa.append(copia);
    camada.append(faixa);
    const lista = abrir ? [...quadros[i]].reverse() : quadros[i];
    animacoes.push(
      faixa.animate(lista, {
        duration: abrir ? DURACAO_ABRIR : DURACAO_FECHAR,
        // abrir começa devagar o bastante para o funil ser visto e assenta no fim; fechar acelera (é sugado)
        easing: abrir ? 'cubic-bezier(0.32, 0.08, 0.24, 1)' : 'cubic-bezier(0.55, 0, 0.75, 0.2)',
        fill: 'both',
      }),
    );
  }
  document.body.append(camada);
  if (rolagem) camada.querySelectorAll<HTMLElement>('.genio-faixa > *').forEach((c) => (c.scrollTop = rolagem));

  const limpar = () => camada.remove();
  const terminou = Promise.all(animacoes.map((a) => a.finished)).then(
    () => undefined,
    () => undefined,
  );
  return { animacoes, terminou, limpar };
}
