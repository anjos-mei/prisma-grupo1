'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icone, type NomeIcone } from './icone';

export type ItemNav = { href: string; rotulo: string; curto: string; icone: NomeIcone };

/** Mesmo menu na lateral (desktop) e na barra de baixo (celular). O item ativo muda de forma, não só de cor. */
export function Nav({ itens, className, curto = false }: { itens: ItemNav[]; className: string; curto?: boolean }) {
  const caminho = usePathname();
  const ativo = (href: string) => (href === '/' ? caminho === '/' || caminho.startsWith('/lojas') : caminho.startsWith(href));
  return (
    <nav className={className} aria-label="Principal">
      {itens.map((item) => (
        <Link key={item.href} href={item.href} aria-current={ativo(item.href) ? 'page' : undefined}>
          <Icone nome={item.icone} />
          {curto ? item.curto : item.rotulo}
        </Link>
      ))}
    </nav>
  );
}
