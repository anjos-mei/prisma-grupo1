'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/** O site responde agora? Pergunta por um arquivo pequeno, porque `navigator.onLine` diz que sim até num Wi-Fi sem internet. */
async function noAr() {
  try {
    return (await fetch('/icon.svg', { method: 'HEAD', cache: 'no-store' })).ok;
  } catch {
    return false;
  }
}

/**
 * Busca os dados de novo a cada minuto (e quando a aba volta a ficar visível), sem piscar a tela.
 * Sem internet, pula a vez: um refresh que falha faz o Next trocar a página inteira pela tela de erro do navegador.
 */
export function AtualizaSozinho({ segundos = 60 }: { segundos?: number }) {
  const router = useRouter();
  useEffect(() => {
    let ativo = true;
    const atualizar = async () => {
      if (document.visibilityState === 'visible' && (await noAr()) && ativo) router.refresh();
    };
    const relogio = setInterval(atualizar, segundos * 1000);
    document.addEventListener('visibilitychange', atualizar);
    return () => {
      ativo = false;
      clearInterval(relogio);
      document.removeEventListener('visibilitychange', atualizar);
    };
  }, [router, segundos]);
  return null;
}
