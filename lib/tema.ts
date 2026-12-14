// Troca de tema no navegador (claro e escuro). Usado pelo interruptor das configurações.
import { COOKIE_TEMA, COR_DA_BARRA, type Tema } from './config';

const midiaEscura = () => window.matchMedia('(prefers-color-scheme: dark)');

/** O tema que está na tela agora: o escolhido ou, sem escolha, o do sistema. */
export function temaNaTela(): Tema {
  const escolhido = document.documentElement.dataset.tema;
  if (escolhido === 'claro' || escolhido === 'escuro') return escolhido;
  return midiaEscura().matches ? 'escuro' : 'claro';
}

function gravar(tema: Tema) {
  const raiz = document.documentElement;
  raiz.dataset.tema = tema;
  document.cookie = `${COOKIE_TEMA}=${tema}; path=/; max-age=31536000; samesite=lax`;
  document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', tema === 'escuro' ? 'dark' : 'light');
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', COR_DA_BARRA[tema]));
}

/**
 * Troca o tema. Com View Transitions, o tema novo se abre num círculo a partir do ponto (x, y), o interruptor;
 * sem suporte, ou com "reduzir movimento", a troca é na hora. Em todos os casos as transições de cor ficam
 * desligadas durante a troca, para fundo e texto mudarem juntos.
 */
export function trocarTema(tema: Tema, x: number, y: number) {
  const raiz = document.documentElement;
  const reduzir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  raiz.classList.add('trocando-tema');
  const soltar = () => raiz.classList.remove('trocando-tema');

  if (reduzir || !document.startViewTransition) {
    gravar(tema);
    void raiz.offsetHeight; // calcula as cores novas ainda sem transição
    requestAnimationFrame(soltar);
    return;
  }

  const raio = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const troca = document.startViewTransition(() => gravar(tema));
  troca.ready
    .then(() =>
      raiz.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${raio}px at ${x}px ${y}px)`] },
        { duration: 560, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', pseudoElement: '::view-transition-new(root)' },
      ),
    )
    .catch(() => {});
  troca.finished.finally(soltar);
}
