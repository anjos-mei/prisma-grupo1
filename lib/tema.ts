// Troca de tema no navegador (claro e escuro). Usado pelo interruptor das configurações.
import { COOKIE_TEMA, COR_DA_BARRA, lerTema, type Tema } from './config';

/** A escolha guardada, que vale mais que qualquer página que chegue do servidor. */
const temaGuardado = () => lerTema(document.cookie.match(new RegExp(`(?:^|; )${COOKIE_TEMA}=([^;]*)`))?.[1]);

const midiaEscura = () => window.matchMedia('(prefers-color-scheme: dark)');

/** O tema que está na tela agora: o escolhido ou, sem escolha, o do sistema. */
export function temaNaTela(): Tema {
  const escolhido = document.documentElement.dataset.tema;
  if (escolhido === 'claro' || escolhido === 'escuro') return escolhido;
  return midiaEscura().matches ? 'escuro' : 'claro';
}

function pintar(tema: Tema) {
  const por = (el: Element, atributo: string, valor: string) => {
    if (el.getAttribute(atributo) !== valor) el.setAttribute(atributo, valor);
  };
  por(document.documentElement, 'data-tema', tema);
  document.querySelectorAll('meta[name="color-scheme"]').forEach((m) => por(m, 'content', tema === 'escuro' ? 'dark' : 'light'));
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => por(m, 'content', COR_DA_BARRA[tema]));
}

function gravar(tema: Tema) {
  document.cookie = `${COOKIE_TEMA}=${tema}; path=/; max-age=31536000; samesite=lax`;
  pintar(tema);
}

/**
 * Uma página pedida antes da troca (a atualização de cada minuto, um link pré-carregado) pode chegar depois dela, com o
 * tema antigo. Aqui a escolha guardada volta na hora, antes de o navegador desenhar. Devolve a função que para de vigiar.
 */
export function manterTema() {
  const conferir = () => {
    const tema = temaGuardado();
    if (tema) pintar(tema);
  };
  const vigia = new MutationObserver(conferir);
  vigia.observe(document.documentElement, { attributes: true, attributeFilter: ['data-tema'] });
  vigia.observe(document.head, { childList: true, subtree: true, attributes: true, attributeFilter: ['content'] });
  conferir();
  return () => vigia.disconnect();
}

let trocaAtual: ViewTransition | null = null;
/** O último tema pedido. Com a troca em andamento, um pedido novo só muda a cor, que aparece dentro do mesmo círculo. */
let pedido: Tema = 'claro';
/** Durante a troca o navegador põe uma foto da página por cima de tudo, e todo toque cai no <html>. */
export const trocandoTema = () => trocaAtual !== null;

/**
 * Troca o tema. Com View Transitions, o tema novo se abre num círculo a partir do ponto (x, y), o interruptor;
 * sem suporte, ou com "reduzir movimento", a troca é na hora. Em todos os casos as transições de cor ficam
 * desligadas durante a troca, para fundo e texto mudarem juntos.
 */
export function trocarTema(tema: Tema, x: number, y: number) {
  pedido = tema;
  if (trocaAtual) {
    gravar(tema); // sem começar outra troca nem cortar a atual: no Edge (159), as duas coisas derrubam a aba
    return;
  }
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
  const troca = document.startViewTransition(() => gravar(pedido));
  trocaAtual = troca;
  troca.ready
    .then(() =>
      raiz.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${raio}px at ${x}px ${y}px)`] },
        { duration: 560, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', pseudoElement: '::view-transition-new(root)' },
      ),
    )
    .catch(() => {});
  troca.finished.finally(() => {
    trocaAtual = null;
    soltar();
  });
}
