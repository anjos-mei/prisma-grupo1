import Link from 'next/link';

export default function NaoEncontrada() {
  return (
    <div className="vazio">
      <h1>Loja não encontrada</h1>
      <p className="apoio">Essa loja não existe ou não faz parte das lojas que a sua conta pode ver.</p>
      <Link href="/" className="btn btn-primario">
        Voltar para o início
      </Link>
    </div>
  );
}
