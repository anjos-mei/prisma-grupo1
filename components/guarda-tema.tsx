'use client';

import { useEffect } from 'react';
import { manterTema } from '@/lib/tema';

/** Mantém na tela o tema escolhido, mesmo quando chega do servidor uma página montada antes da troca. */
export function GuardaTema() {
  useEffect(manterTema, []);
  return null;
}
