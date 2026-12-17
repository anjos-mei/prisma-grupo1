import type { Metadata } from 'next';
import Link from 'next/link';
import { Marca } from '@/components/icone';

export const metadata: Metadata = { title: 'Página não encontrada' };

/** Endereço que não existe no portal. Loja que não existe tem o próprio aviso, em (app)/not-found.tsx. */
export default function PaginaNaoEncontrada() {
  return (
    <main className="login">
      <div className="login-caixa">
        <Marca sub="Rede Grão Dourado" />
        <div className="login-texto">
          <h1>Página não encontrada</h1>
          <p className="apoio">Este endereço não existe no portal. Confira o link ou volte para o início.</p>
        </div>
        <Link href="/" className="btn btn-primario">
          Voltar para o início
        </Link>
      </div>
    </main>
  );
}
