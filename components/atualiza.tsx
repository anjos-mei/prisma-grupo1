'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/** Busca os dados de novo a cada minuto (e quando a aba volta a ficar visível), sem piscar a tela. */
export function AtualizaSozinho({ segundos = 60 }: { segundos?: number }) {
  const router = useRouter();
  useEffect(() => {
    const atualizar = () => {
      if (document.visibilityState === 'visible') router.refresh();
    };
    const relogio = setInterval(atualizar, segundos * 1000);
    document.addEventListener('visibilitychange', atualizar);
    return () => {
      clearInterval(relogio);
      document.removeEventListener('visibilitychange', atualizar);
    };
  }, [router, segundos]);
  return null;
}
