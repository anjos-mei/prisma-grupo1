import Link from 'next/link';
import { redirect } from 'next/navigation';
import { sair } from '@/app/login/acoes';
import { AtualizaSozinho } from '@/components/atualiza';
import { Icone, Marca, type NomeIcone } from '@/components/icone';
import { Nav, type ItemNav } from '@/components/nav';
import { carregarDados } from '@/lib/dados';
import { plural, relativo } from '@/lib/formato';
import { obterSessao } from '@/lib/sessao';
import type { Dados, Sessao } from '@/lib/tipos';

type EstadoDados = { icone: NomeIcone; titulo: string; texto: string };

/** De onde vêm os dados e quando o bot gravou pela última vez, dito em palavras. */
function estadoDosDados(sessao: Sessao, dados: Dados): EstadoDados {
  if (sessao.modo === 'demo') {
    return { icone: 'relogio', titulo: 'Modo demonstração', texto: 'Dados do material da Prisma. O banco ainda não está ligado.' };
  }
  if (dados.falhas.length) {
    return { icone: 'alerta', titulo: 'Banco incompleto', texto: `Sem resposta de: ${dados.falhas.join(', ')}.` };
  }
  if (!dados.ultimaSincronizacao) {
    return { icone: 'relogio', titulo: 'Bot do Drive', texto: 'Nenhum arquivo gravado no banco ainda. Ele lê a pasta a cada 10 minutos.' };
  }
  return {
    icone: 'sync',
    titulo: 'Bot do Drive',
    texto: `Último arquivo novo gravado ${relativo(new Date(dados.ultimaSincronizacao))}. Ele lê a pasta a cada 10 minutos.`,
  };
}

function BotaoSair() {
  return (
    <form action={sair}>
      <button type="submit" className="btn-icone" aria-label="Sair da conta" title="Sair da conta">
        <Icone nome="sair" />
      </button>
    </form>
  );
}

export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  const sessao = await obterSessao();
  if (!sessao) redirect('/login');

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

  const dados = await carregarDados(sessao);
  const estado = estadoDosDados(sessao, dados);
  const ehPrisma = sessao.tipo === 'prisma';
  const nLojas = dados.lojas.length;
  const inicio = ehPrisma ? 'Visão da rede' : nLojas === 1 ? 'Minha loja' : 'Minhas lojas';
  const itens: ItemNav[] = [
    { href: '/', rotulo: inicio, curto: ehPrisma ? 'Rede' : inicio, icone: 'rede' },
    { href: '/auditorias', rotulo: 'Central de auditorias', curto: 'Auditorias', icone: 'arquivos' },
  ];
  const alcance = ehPrisma
    ? nLojas
      ? `vê as ${nLojas} lojas da rede`
      : 'equipe Prisma'
    : `franqueado, ${plural(nLojas, 'loja', 'lojas', 'nenhuma loja')}`;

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
          <p className="bot">
            <Icone nome={estado.icone} />
            <span>
              <b>{estado.titulo}</b>
              {estado.texto}
            </span>
          </p>
          <div className="conta">
            <div>
              <b>{sessao.nome}</b>
              <span>{alcance}</span>
            </div>
            <BotaoSair />
          </div>
        </div>
      </aside>

      <header className="barra-cel">
        <Link href="/" aria-label="Prisma, página inicial">
          <Marca />
        </Link>
        <BotaoSair />
      </header>

      <main className="conteudo" id="conteudo">
        <p className="bot-cel">
          <Icone nome={estado.icone} />
          <span>
            {estado.titulo}: {estado.texto.charAt(0).toLowerCase() + estado.texto.slice(1)}
          </span>
        </p>
        {children}
      </main>

      <Nav itens={itens} className="nav-cel" curto />
      <AtualizaSozinho />
    </div>
  );
}
