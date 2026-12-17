'use client';

import { useLinkStatus } from 'next/link';
import { Icone, type NomeIcone } from './icone';

/** Seta da coluna que ordena a tabela. Enquanto a nova ordem não chega, avisa o CSS para apagar as linhas, como no filtro. */
export function IconeOrdem({ nome }: { nome: NomeIcone }) {
  const { pending } = useLinkStatus();
  return (
    <span className="icone-ordem" data-ordenando={pending ? '' : undefined}>
      <Icone nome={nome} className="ic-p" />
    </span>
  );
}
