# prisma-grupo1

Portal de auditorias da Prisma Consultoria para a rede Grão Dourado (32 lojas, 18 franqueados).
A equipe Prisma vê a rede inteira; cada franqueado entra e vê só as próprias lojas.

## As telas

| Tela | Endereço | O que mostra |
|---|---|---|
| Login | `/login` | E-mail e senha (Supabase Auth), com um olho no campo de senha para ver o que foi digitado. Sem as chaves do banco, vira um seletor de perfil de demonstração. |
| Visão da rede | `/` | Nota média do mês, distribuição das lojas em volta do padrão 7,0, lista "Precisa de ação", lista "De olho" e o ranking ordenável. Faturamento total, ticket médio, clientes e NPS da rede; clicar num deles abre um painel com o gráfico mês a mês, o valor e a variação de cada mês. A equipe Prisma pode filtrar por consultor. |
| Página da loja | `/lojas/GD-007` | Nota atual, gráfico mês a mês, critérios da última auditoria, indicadores (faturamento, ticket, clientes, NPS) e histórico com os links dos PDFs. Botão que baixa o relatório da loja em PDF. |
| Central de auditorias | `/auditorias` | Todos os arquivos que o bot leu do Drive, com nome fácil de ler ("Auditoria de novembro, Tijuca") e o nome original embaixo, 50 por página, com busca e filtros por loja, mês e bairro (guardados no endereço da página). |

O site busca os dados de novo sozinho a cada minuto, então uma auditoria nova que o bot gravar aparece sem recarregar.

## As quatro peças

- **GitHub:** este repositório.
- **Supabase:** banco e login. Tabelas `lojas`, `indicadores`, `auditorias`, `arquivos` e `perfis`. Quem vê o quê é decidido pelas regras do banco (RLS); o site só consulta com a chave pública.
- **Vercel:** onde o site é publicado.
- **Bot:** `bot/sync_drive.py`, rodado pelo GitHub Actions a cada 10 minutos (`.github/workflows/bot.yml`). Lê a pasta do Drive do grupo e grava em `arquivos` e `auditorias`. Veja `bot/COMO_USAR.md`.

## Rodar no computador

Precisa do Node 20 ou mais novo.

```bash
npm install
npm run dev
```

Abra http://localhost:3000.

### Ligar no banco

Crie um arquivo `.env.local` na raiz (ele não sobe para o GitHub), copiando o `.env.example`:

```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=...
```

Os dois valores estão no Supabase, projeto do grupo (lá o nome está escrito `prsima-grupo1`), botão **Connect**, aba `.env.local`. Também aparecem em Settings > API Keys.
São as chaves **públicas**. A chave secreta (`service_role` ou `sb_secret_`) **nunca** entra no site: ela é só do bot e fica nos Secrets do GitHub.

**Sem o `.env.local` o site roda em modo demonstração:** usa os dados do material da Prisma que estão em `lib/demo/dados.json` e deixa escolher o perfil (equipe Prisma ou um franqueado) sem senha. Com as chaves, o modo demonstração se desliga sozinho.

### Criar quem pode entrar

O site só mostra dados para quem tem login **e** uma linha na tabela `perfis`. São dois passos, no painel do Supabase:

1. **Authentication > Users > Add user > Create new user:** e-mail e senha da pessoa, com "Auto Confirm User" marcado.
2. **SQL Editor:** rodar um dos comandos abaixo, trocando o e-mail.

```sql
-- equipe Prisma: vê as 32 lojas
insert into perfis (id, email, tipo, franqueado)
select id, email, 'prisma', null from auth.users where email = 'pessoa@exemplo.com'
on conflict (id) do update set tipo = excluded.tipo, franqueado = excluded.franqueado;

-- franqueado: vê só as lojas em que lojas.franqueado é igual a este nome (igual, com acento e maiúsculas)
insert into perfis (id, email, tipo, franqueado)
select id, email, 'franqueado', 'Henrique Lopes' from auth.users where email = 'franqueado@exemplo.com'
on conflict (id) do update set tipo = excluded.tipo, franqueado = excluded.franqueado;
```

Quem entra sem linha em `perfis` vê a tela "Sua conta ainda não tem perfil" e nenhum dado.

### Publicar na Vercel

Importar o repositório e cadastrar as mesmas duas variáveis (`NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`) em Settings > Environment Variables. Nenhuma outra configuração é necessária.

O `vercel.json` põe o site para rodar em São Paulo (`gru1`), perto do banco, que também fica lá. Sem ele, a Vercel usa Washington e cada clique demora mais.

O canto inferior esquerdo tem o botão **Configurações** (no celular, a engrenagem no canto da barra de cima). Ele abre um painel com o nome da conta, o e-mail, as lojas que ela pode ver, o modo escuro e o botão de sair. O painel sai de dentro do botão, como uma janela que sai do Dock do Mac (`lib/genio.ts`). O modo escuro fica guardado num cookie (`prisma_tema`) e é aplicado no servidor, então a página já abre na cor certa; sem escolha, o site segue o tema do sistema.

Logo acima, o site mostra a última vez que o bot leu o Drive. O site pergunta isso ao GitHub Actions (o repositório é público), no máximo uma vez a cada 90 segundos. Opcional: uma variável `GITHUB_TOKEN` com um token só de leitura tira o limite de 60 consultas por hora da API do GitHub. Sem resposta do GitHub, o site mostra quando o último arquivo novo foi gravado no banco.

Para saber qual versão está no ar, veja a etiqueta `<meta name="versao">` no código da página de login: é o começo do commit que a Vercel publicou.

## Regras de negócio que o site aplica

- **Padrão da rede: nota 7,0.** Abaixo disso a loja entra em "Precisa de ação" (nos PDFs o status é "Plano de ação necessário").
- **Mês da rede:** é o mês mais recente em que mais da metade das lojas já tem nota. Um mês que está só começando (ex.: 1 de 32 auditorias de dezembro) aparece num destaque "em andamento" no topo da Visão da rede e na página da loja, sem mexer na média nem no ranking.
- **Indicadores da rede**: faturamento e clientes são somados; ticket médio é faturamento total ÷ clientes totais (não a média dos tickets); NPS é a média das lojas. O mês é o último em que mais da metade das lojas tem dados, e a variação compara só as lojas presentes nos dois meses.
- **Relatório da loja em PDF** (`lib/relatorio.ts`): montado no navegador com a jsPDF, só com os dados que a página já mostra para aquela pessoa. Não traz a posição no ranking, porque o arquivo circula fora do portal.
- **Filtro por consultor** (`/?consultor=Rita+Campos`, só para a equipe Prisma): média, listas e tabela passam a ser das lojas daquele consultor. O mês da rede e a posição no ranking continuam os da rede inteira.
- **Nota do mês:** se o bot leu um PDF de auditoria daquele mês, vale a nota do PDF; senão, vale a `nota_auditoria` da tabela `indicadores`.
- **De olho:** loja no padrão, mas que caiu 2 meses seguidos ou mais e está a menos de 1 ponto do 7,0.
- **Loja sem nota no mês corrente** (hoje a GD-031, em reforma) não entra na média nem no ranking; aparece no fim da tabela com a última nota.

As contas estão em `lib/calculos.ts`.

## Onde fica cada coisa

```
app/                  telas (Next.js, App Router)
  login/              login e ações de entrar e sair
  (app)/              área logada: Visão da rede, lojas/[id], auditorias
components/           gráficos, ícones e peças pequenas
lib/                  leitura do banco, sessão, cálculos e formatação
lib/demo/dados.json   dados do modo demonstração
proxy.ts              manda quem não entrou para o login e renova a sessão
ab/                   teste A/B do visual e a decisão (ab/decisao.md)
bot/, .github/        bot do Drive (não apagar)
```

Antes de mexer, sempre `git pull`.
