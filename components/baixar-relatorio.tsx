'use client';

// Botão "Baixar relatório da loja": monta o PDF no navegador e baixa o arquivo.
// O código do PDF só é carregado no clique, para não pesar na abertura da página.
import { useState } from 'react';
import { Icone } from '@/components/icone';
import type { DadosRelatorio } from '@/lib/relatorio';

export function BaixarRelatorio({ dados }: { dados: DadosRelatorio }) {
  const [estado, setEstado] = useState<'parado' | 'gerando' | 'pronto' | 'erro'>('parado');

  async function baixar() {
    if (estado === 'gerando') return;
    setEstado('gerando');
    try {
      const { baixarRelatorio } = await import('@/lib/relatorio');
      await baixarRelatorio(dados);
      setEstado('pronto');
    } catch {
      setEstado('erro');
    }
  }

  return (
    <>
      <button type="button" className="btn btn-secundario" onClick={baixar} aria-busy={estado === 'gerando'}>
        {estado === 'gerando' ? 'Gerando o PDF…' : 'Baixar relatório da loja'}
        <Icone nome="baixar" />
      </button>
      <span role="status" className={estado === 'erro' ? 'erro' : 'so-leitor'}>
        {estado === 'erro' && 'Não deu para gerar o relatório. Confira a internet e clique de novo.'}
        {estado === 'pronto' && 'Relatório baixado.'}
      </span>
    </>
  );
}
