'use client';

// Botão "Baixar relatório da loja": monta o PDF no navegador e baixa o arquivo.
// O código do PDF só é carregado no clique, para não pesar na abertura da página.
import { useEffect, useRef, useState } from 'react';
import { Icone } from '@/components/icone';
import type { DadosRelatorio } from '@/lib/relatorio';

/** Quanto o botão diz "Relatório pronto" antes de aceitar outro clique: um clique duplo não baixa duas cópias. */
const PAUSA_MS = 1800;

export function BaixarRelatorio({ dados }: { dados: DadosRelatorio }) {
  const [estado, setEstado] = useState<'parado' | 'gerando' | 'pronto' | 'erro'>('parado');
  const ocupado = useRef(false);
  const pausa = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(pausa.current), []);

  async function baixar() {
    if (ocupado.current) return;
    ocupado.current = true;
    setEstado('gerando');
    try {
      const { baixarRelatorio } = await import('@/lib/relatorio');
      await baixarRelatorio(dados);
      setEstado('pronto');
      pausa.current = setTimeout(() => {
        ocupado.current = false;
        setEstado('parado');
      }, PAUSA_MS);
    } catch {
      ocupado.current = false;
      setEstado('erro');
    }
  }

  return (
    <>
      <button type="button" className="btn btn-secundario" onClick={baixar} aria-busy={estado === 'gerando'}>
        {estado === 'gerando' ? 'Gerando o PDF…' : estado === 'pronto' ? 'Relatório pronto' : 'Baixar relatório da loja'}
        <Icone nome={estado === 'pronto' ? 'ok' : 'baixar'} />
      </button>
      <span role="status" className={estado === 'erro' ? 'erro' : 'so-leitor'}>
        {estado === 'erro' && 'Não deu para gerar o relatório. Confira a internet e clique de novo.'}
        {estado === 'pronto' && 'Relatório baixado.'}
      </span>
    </>
  );
}
