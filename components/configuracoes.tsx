'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal, useFormStatus } from 'react-dom';
import { sair } from '@/app/login/acoes';
import { Icone } from '@/components/icone';
import { animarGenio, type Genio } from '@/lib/genio';
import { temaNaTela, trocandoTema, trocarTema } from '@/lib/tema';

// Botão de configurações (canto inferior esquerdo; no celular, no canto da barra de cima) e o painel
// que ele abre: quem está usando, as lojas que pode ver, o modo escuro e o botão de sair.
// O painel sai de dentro do botão com o efeito gênio (lib/genio.ts) e volta para ele ao fechar.

export type DadosConta = {
  nome: string;
  email: string | null;
  papel: string;
  demo: boolean;
  /** null: vê todas as lojas da rede */
  lojas: { id: string; bairro: string }[] | null;
  totalLojas: number;
};

type Props = DadosConta & { variante: 'lateral' | 'barra' };

// Mola com uma ultrapassagem (amortecimento 0,5, 650 ms): o "elástico" do interruptor do modo escuro.
const MOLA =
  'linear(0, 0.059, 0.204, 0.392, 0.591, 0.774, 0.925, 1.039, 1.114, 1.153, 1.163, 1.152, 1.128, 1.097, 1.064, 1.035, 1.01, 0.992, 0.981, 0.975, 0.973, 0.975, 0.98, 0.985, 0.99, 0.995, 0.999, 1.001, 1.003, 1.004, 1.004, 1.004, 1)';
/** iPhone com iOS até a 17.1 não conhece linear(): usa uma curva comum que também passa do fim e volta. */
const curvaDaMola = () => (CSS.supports('transition-timing-function', MOLA) ? MOLA : 'cubic-bezier(0.34, 1.56, 0.64, 1)');
const CURSO = 20; // quanto a bolinha anda no trilho (px)

const dentro = (el: Element | null | undefined, { clientX: x, clientY: y }: PointerEvent) => {
  const r = el?.getBoundingClientRect();
  return Boolean(r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom);
};

const reduzirMovimento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function Configuracoes({ variante, ...conta }: Props) {
  const [aberto, setAberto] = useState(false);
  const [posicao, setPosicao] = useState<CSSProperties>({});
  const botao = useRef<HTMLButtonElement>(null);
  const icone = useRef<HTMLSpanElement>(null);
  const painel = useRef<HTMLDivElement>(null);
  const genio = useRef<Genio | null>(null);
  const destino = useRef<'aberto' | 'fechado'>('fechado');
  const id = useId();
  const pathname = usePathname();

  /** O painel fica preso ao botão: em cima dele no menu lateral, embaixo na barra do celular. */
  const posicionar = useCallback(() => {
    const b = botao.current?.getBoundingClientRect();
    if (!b) return;
    const margem = 12;
    const largura = Math.min(320, innerWidth - margem * 2);
    const left = Math.max(margem, Math.min(b.left, b.right - largura, innerWidth - margem - largura));
    const paraCima = b.top > innerHeight / 2;
    setPosicao(
      paraCima
        ? { left, width: largura, bottom: innerHeight - b.top + 8, maxHeight: b.top - 8 - margem }
        : { left, width: largura, top: b.bottom + 8, maxHeight: innerHeight - b.bottom - 8 - margem },
    );
  }, []);

  const terminarGenio = useCallback(() => {
    genio.current?.animacoes.forEach((a) => a.cancel());
    genio.current?.limpar();
    genio.current = null;
  }, []);

  /** Começa o gênio no sentido pedido. Se outro estiver no meio, ele só inverte (dá para mudar de ideia no meio). */
  const rodarGenio = useCallback(
    (abrir: boolean) => {
      const el = painel.current;
      const alvo = icone.current;
      if (!el || !alvo) return;
      el.dataset.genio = abrir ? 'abrindo' : 'fechando';
      if (genio.current) {
        genio.current.animacoes.forEach((a) => a.reverse());
        return;
      }
      const g = animarGenio({ painel: el, alvo, abrir });
      genio.current = g;
      g.terminou.then(() => {
        if (genio.current !== g) return;
        g.limpar();
        genio.current = null;
        if (destino.current === 'aberto') {
          delete el.dataset.genio;
          if (!el.contains(document.activeElement)) el.focus({ preventScroll: true });
        } else {
          setAberto(false);
        }
      });
    },
    [],
  );

  const abrir = useCallback(() => {
    destino.current = 'aberto';
    if (genio.current) return rodarGenio(true); // estava fechando: volta
    posicionar();
    setAberto(true);
  }, [posicionar, rodarGenio]);

  const fechar = useCallback(
    (devolverFoco = false) => {
      if (destino.current === 'fechado') return;
      destino.current = 'fechado';
      if (devolverFoco) botao.current?.focus({ preventScroll: true });
      if (reduzirMovimento() || !painel.current) {
        terminarGenio();
        setAberto(false);
        return;
      }
      rodarGenio(false);
    },
    [rodarGenio, terminarGenio],
  );

  // abriu: o painel já está no lugar (invisível); o gênio o tira de dentro do botão
  useLayoutEffect(() => {
    if (!aberto || destino.current !== 'aberto') return;
    if (reduzirMovimento()) {
      painel.current?.focus({ preventScroll: true });
      return;
    }
    rodarGenio(true);
  }, [aberto, rodarGenio]);

  // fecha sozinho: Esc, clique fora, foco saindo, troca de página
  useEffect(() => {
    if (!aberto) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        fechar(true);
      }
      // o Tab dá a volta dentro do painel: ele fica no fim da página, e sair dele jogaria o foco para longe
      if (e.key === 'Tab' && painel.current?.contains(document.activeElement)) {
        const itens = [...painel.current.querySelectorAll<HTMLElement>('a[href], button:not(:disabled)')];
        const i = itens.indexOf(document.activeElement as HTMLElement);
        if (e.shiftKey ? i > 0 : i < itens.length - 1) return;
        e.preventDefault();
        itens.at(e.shiftKey ? -1 : 0)?.focus();
      }
    };
    const fora = (e: PointerEvent) => {
      const alvo = e.target as Node;
      if (botao.current?.contains(alvo)) return;
      if (painel.current?.contains(alvo)) {
        // clicou num item com o painel ainda saindo do botão: termina de abrir na hora e o clique vale
        if (destino.current === 'aberto') genio.current?.animacoes.forEach((a) => a.finish());
        return;
      }
      if (trocandoTema() && dentro(painel.current, e)) {
        // no meio da troca de tema quem decide é a posição do toque: outro clique no interruptor desfaz a troca
        const chave = painel.current?.querySelector<HTMLElement>('[role="switch"]');
        if (dentro(chave, e)) chave?.click();
        return;
      }
      fechar();
    };
    const foco = (e: FocusEvent) => {
      const para = e.relatedTarget as Node | null;
      if (para && !painel.current?.contains(para) && !botao.current?.contains(para)) fechar();
    };
    const reposicionar = () => {
      // o tablet girou e este botão deu lugar ao do outro menu: fecha na hora
      if (!botao.current?.offsetWidth) {
        destino.current = 'fechado';
        terminarGenio();
        setAberto(false);
        return;
      }
      genio.current?.animacoes.forEach((a) => a.finish());
      posicionar();
    };
    document.addEventListener('keydown', tecla);
    document.addEventListener('pointerdown', fora, true);
    painel.current?.addEventListener('focusout', foco);
    window.addEventListener('resize', reposicionar);
    const el = painel.current;
    return () => {
      document.removeEventListener('keydown', tecla);
      document.removeEventListener('pointerdown', fora, true);
      el?.removeEventListener('focusout', foco);
      window.removeEventListener('resize', reposicionar);
    };
  }, [aberto, fechar, posicionar, terminarGenio]);

  // mudou de página (clicou numa loja): fecha na hora, sem animação
  useEffect(() => {
    destino.current = 'fechado';
    terminarGenio();
    setAberto(false);
  }, [pathname, terminarGenio]);

  useEffect(() => terminarGenio, [terminarGenio]);

  const ehLateral = variante === 'lateral';

  return (
    <>
      <button
        ref={botao}
        type="button"
        className={ehLateral ? 'config-botao' : 'config-botao config-botao-cel'}
        aria-haspopup="dialog"
        aria-expanded={aberto}
        aria-controls={aberto ? id : undefined}
        aria-label={ehLateral ? undefined : 'Configurações'}
        onClick={() => (destino.current === 'aberto' ? fechar() : abrir())}
      >
        <span ref={icone} className="config-icone">
          <Icone nome="engrenagem" />
        </span>
        {ehLateral && (
          <span className="config-botao-texto">
            <b>Configurações</b>
            <span>{conta.nome}</span>
          </span>
        )}
      </button>

      {aberto &&
        createPortal(
          <div
            ref={painel}
            id={id}
            className="config"
            role="dialog"
            aria-label="Configurações"
            tabIndex={-1}
            style={posicao}
          >
            <PainelConta {...conta} rotulo={`${id}-lojas`} />
          </div>,
          document.body,
        )}
    </>
  );
}

function PainelConta({ nome, email, papel, demo, lojas, totalLojas, rotulo }: DadosConta & { rotulo: string }) {
  return (
    <>
      <div className="config-conta">
        <b>{nome}</b>
        <span>{email ?? (demo ? 'Modo demonstração, sem senha' : 'Sem e-mail cadastrado')}</span>
        <span>{papel}</span>
      </div>

      <section className="config-grupo" aria-labelledby={rotulo}>
        <h2 id={rotulo} className="config-rotulo">
          Lojas com acesso
        </h2>
        {lojas === null ? (
          <p className="config-todas">
            {totalLojas ? `As ${totalLojas} lojas da rede` : 'Todas as lojas da rede'}
          </p>
        ) : lojas.length ? (
          <ul className="config-lojas">
            {lojas.map((l) => (
              <li key={l.id}>
                <Link href={`/lojas/${l.id}`}>
                  <span className="cod">{l.id}</span>
                  <span>{l.bairro}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="config-todas">Nenhuma loja ligada a esta conta ainda.</p>
        )}
      </section>

      <div className="config-grupo">
        <InterruptorTema />
      </div>

      <form action={sair} className="config-grupo">
        <BotaoSair />
      </form>
    </>
  );
}

function BotaoSair() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="config-sair" disabled={pending}>
      <Icone nome="sair" />
      {pending ? 'Saindo' : 'Sair da conta'}
    </button>
  );
}

/** Interruptor do modo escuro: a bolinha estica na direção em que anda e assenta com uma mola. */
function InterruptorTema() {
  // o painel só é montado no navegador, depois do clique: já nasce com a chave na posição certa
  const [escuro, setEscuro] = useState(() => temaNaTela() === 'escuro');
  const bolinha = useRef<HTMLSpanElement>(null);

  function alternar() {
    const novo = !escuro;
    setEscuro(novo);
    const b = bolinha.current;
    if (b) {
      const r = b.getBoundingClientRect();
      trocarTema(novo ? 'escuro' : 'claro', r.left + r.width / 2, r.top + r.height / 2);
      if (!reduzirMovimento()) {
        // anda com a mola (passa um pouco do fim e volta) e estica no sentido do movimento
        b.style.transformOrigin = novo ? 'left center' : 'right center';
        b.animate({ translate: novo ? ['0px 0', `${CURSO}px 0`] : [`${CURSO}px 0`, '0px 0'] }, { duration: 650, easing: curvaDaMola() });
        b.animate(
          [
            { scale: '1 1' },
            { scale: '1.55 0.8', offset: 0.22 },
            { scale: '0.9 1.08', offset: 0.5 },
            { scale: '1.04 0.97', offset: 0.72 },
            { scale: '1 1' },
          ],
          { duration: 620, easing: 'ease-out' },
        );
        b.firstElementChild?.animate(
          { rotate: [novo ? '-90deg' : '90deg', '0deg'], opacity: [0, 1] },
          { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
        );
      }
    }
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={escuro}
      className="interruptor"
      onClick={alternar}
    >
      <span className="interruptor-texto">
        <Icone nome="lua" />
        Modo escuro
      </span>
      <span className="interruptor-trilho" aria-hidden="true">
        <span ref={bolinha} className="interruptor-bolinha">
          <Icone nome={escuro ? 'lua' : 'sol'} />
        </span>
      </span>
    </button>
  );
}
