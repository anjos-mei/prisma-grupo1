import Link from 'next/link';
import { redirect } from 'next/navigation';
import { sair } from '@/app/login/acoes';
import { AtualizaSozinho } from '@/components/atualiza';
import { Configuracoes, type DadosConta } from '@/components/configuracoes';
import { GuardaTema } from '@/components/guarda-tema';
import { Icone, Marca } from '@/components/icone';
import { Nav, type ItemNav } from '@/components/nav';
import { lerEstadoBot } from '@/lib/bot';
import { carregarDados } from '@/lib/dados';
import { estadoDosDados } from '@/lib/estado';
import { plural } from '@/lib/formato';
import { obterSessao } from '@/lib/sessao';

export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  const sessao = await obterSessao();
  if (!sessao) redirect('/login');

  // banco fora do ar por um instante: não é falta de acesso, e a página tenta de novo sozinha
  if (sessao.semResposta) {
    return (
      <main className="login">
        <div className="login-caixa">
          <Marca sub="Rede Grão Dourado" />
          <div className="login-texto" role="status">
            <h1>O banco não respondeu agora</h1>
            <p className="apoio">
              Você continua com a sua conta aberta. O site tenta de novo sozinho a cada 10 segundos; se demorar, confira a conexão.
            </p>
          </div>
        </div>
        <AtualizaSozinho segundos={10} />
      </main>
    );
  }

  // entrou no Supabase, mas ainda não tem linha na tabela perfis: o banco não libera nada
  if (!sessao.tipo) {
    return (
      <main className="login">
        <div className="login-caixa">
          <Marca sub="Rede Grão Dourado" />
          <div className="login-texto">
            <h1>Sua conta ainda não tem perfil</h1>
            <p className="apoio">
              O e-mail {sessao.email ?? 'desta conta'} entrou, mas ainda não foi ligado à equipe Prisma nem a um franqueado. Peça à
              equipe Prisma para cadastrar o seu perfil e entre de novo.
            </p>
          </div>
          <form action={sair} className="form">
            <button type="submit" className="btn btn-primario">
              Sair e entrar com outra conta
            </button>
          </form>
        </div>
      </main>
    );
  }

  const [dados, bot] = await Promise.all([carregarDados(sessao), sessao.modo === 'supabase' ? lerEstadoBot() : null]);
  const estado = estadoDosDados(sessao, dados, bot);
  const ehPrisma = sessao.tipo === 'prisma';
  const nLojas = dados.lojas.length;
  const inicio = ehPrisma ? 'Visão da rede' : nLojas === 1 ? 'Minha loja' : 'Minhas lojas';
  const itens: ItemNav[] = [
    { href: '/', rotulo: inicio, curto: ehPrisma ? 'Rede' : inicio, icone: 'rede' },
    { href: '/auditorias', rotulo: 'Central de auditorias', curto: 'Auditorias', icone: 'arquivos' },
  ];
  const conta: DadosConta = {
    nome: sessao.nome,
    email: sessao.email,
    papel: ehPrisma ? 'Acesso à rede inteira' : `Franqueado, ${plural(nLojas, 'loja', 'lojas', 'nenhuma loja')}`,
    demo: sessao.modo === 'demo',
    lojas: ehPrisma ? null : dados.lojas.map((l) => ({ id: l.id, bairro: l.bairro })),
    totalLojas: nLojas,
  };

  return (
    <div className="casca">
      <a className="pular" href="#conteudo">
        Pular para o conteúdo
      </a>

      <aside className="lateral">
        <Link href="/" aria-label="Prisma, página inicial">
          <Marca sub="Rede Grão Dourado" />
        </Link>
        <Nav itens={itens} className="nav" />
        <div className="lateral-pe">
          <p className="bot" data-tipo={estado.atencao ? 'atencao' : undefined}>
            <Icone nome={estado.icone} />
            <span>
              <b>{estado.titulo}</b>
              {estado.texto}
              {estado.detalhe && ` ${estado.detalhe}`}
            </span>
          </p>
          <div className="conta">
            <Configuracoes variante="lateral" {...conta} />
          </div>
        </div>
      </aside>

      <header className="barra-cel">
        <Link href="/" aria-label="Prisma, página inicial">
          <Marca />
        </Link>
        <Configuracoes variante="barra" {...conta} />
      </header>

      <main className="conteudo" id="conteudo">
        <p className="bot-cel" data-tipo={estado.atencao ? 'atencao' : undefined}>
          <Icone nome={estado.icone} />
          <span>
            {estado.titulo}: {estado.texto.charAt(0).toLowerCase() + estado.texto.slice(1)}
          </span>
        </p>
        {children}
      </main>

      <Nav itens={itens} className="nav-cel" curto />
      <AtualizaSozinho />
      <GuardaTema />
    </div>
  );
}
