# Decisão do teste A/B

- **Data:** 12/12/2026
- **Tela testada:** Visão da rede
- **Opções:** A "Painel técnico" e B "Caderno de campo" (prints em `ab/ab-desktop.png` e `ab/ab-celular.png`, gerados por `node ab/gerar.mts`)
- **Escolha do Fernando:** opção A, sem mistura.
- **Pedido junto com a escolha:** rever a opção A contra as skills frontend-design e design-site antes de construir.

## O que a opção A define

- Fontes: IBM Plex Sans no texto e IBM Plex Mono só nos códigos das lojas e nomes de arquivo.
- Cores: base fria (branco gelo e grafite-azulado) e um acento azul-cobalto, usado só na métrica principal e no item ativo do menu.
- Primeira dobra: nota média da rede, distribuição das lojas em volta do padrão 7,0 e a lista "Precisa de ação".
- Ranking em tabela completa, com franqueado, consultor, variação e a linha de junho a novembro.
- Navegação na lateral no desktop e na barra de baixo no celular.

## O que a revisão mudou em relação ao print

- Linhas e links com 44 px de altura (no print as linhas da tabela tinham 31 px).
- Foco do teclado visível em tudo o que é clicável.
- Escala de texto reduzida a 5 tamanhos (12, 14, 16, 24 e 64 px).
- Nota em vermelho sempre com o ícone de "abaixo do padrão" ao lado.
- Coluna esquerda preenchida com a lista "De olho" (lojas no padrão, mas em queda), no lugar do espaço vazio.
- Números soltos "14 caíram / 15 subiram" saíram: não mudavam nenhuma decisão.
- Menu lateral preso na tela ao rolar.
- Ordenação da tabela guardada no endereço da página.

# Decisão do olho da senha

- **Data:** 14/12/2026
- **Tela:** login
- **Opções:** 5 olhos para mostrar e esconder a senha, cada um com o antes e o depois do clique (`ab/olho/index.html` e `ab/olho/opcoes.png`).
- **Escolha do Fernando:** opção 5 (o olho ganha um risco desenhado no clique), mas com a mesma fonte do e-mail, no lugar da fonte de largura fixa do teste.
- **Pedido junto com a escolha:** com a senha escondida, as bolinhas ocupam o mesmo comprimento da senha à mostra (`ab/olho/opcao5.html` e `ab/olho/opcao5.png`).

## Como ficou

- O campo continua sendo um campo de senha de verdade, para o navegador oferecer a senha salva e o leitor de tela não ler a senha em voz alta.
- O espaço entre as bolinhas é calculado a cada letra digitada (`app/login/campo-senha.tsx`): a fileira de bolinhas termina onde termina a senha. Cada bolinha fica perto da sua letra, não exatamente em cima, porque na IBM Plex Sans as letras têm larguras diferentes.
- O olho tem 44 px, o leitor de tela ouve "Mostrar senha" e se está ligado, e o clique não tira o foco do campo (no celular, o teclado continua aberto).
- O olho próprio do Edge foi escondido, para não aparecerem dois.

# Configurações e modo escuro

- **Data:** 14/12/2026
- **Pedido do Fernando:** botão de configurações no canto inferior esquerdo com nome, lojas com acesso, sair e modo escuro; troca de tema com efeito elástico; o painel deve ser "puxado" do botão, como no Mac, e não simplesmente aparecer.

## Como ficou

- **Botão:** "Configurações" com o nome da conta embaixo, no pé do menu lateral. No celular, uma engrenagem de 44 px no canto da barra de cima. O antigo botão de sair saiu de lá e foi para dentro do painel.
- **Painel:** nome, e-mail (no modo demonstração, "Modo demonstração, sem senha"), o papel ("Acesso à rede inteira" ou "Franqueado, 3 lojas"), as lojas com acesso (para o franqueado, cada loja é um link para a página dela), o interruptor do modo escuro e "Sair da conta". Fecha com Esc (o foco volta para o botão), com clique fora e ao trocar de página.
- **Efeito gênio** (`lib/genio.ts`): durante a animação, uma cópia do painel é fatiada em faixas horizontais; cada faixa encolhe e anda em direção à engrenagem, formando o funil. Abre em 560 ms e fecha em 440 ms (fechar acelera, como se fosse sugado). Clicar de novo no meio inverte o movimento. Com "reduzir movimento" ligado no sistema, o painel aparece direto.
- **Interruptor elástico:** a bolinha anda com uma mola que passa um pouco do fim e volta, e estica na direção em que anda antes de assentar. O tema novo se abre num círculo que nasce do interruptor (View Transitions), para fundo e texto mudarem juntos.
- **Modo escuro:** todas as cores viraram pares claro/escuro (`light-dark()` em `app/globals.css`). No escuro, as superfícies ficam mais claras a cada nível, o azul perde saturação e nenhum texto fica abaixo de 4,5:1 de contraste (o menor é 6,3:1). Impressão sai sempre no claro.
- **Bibliotecas:** nenhuma nova. A mola e o gênio foram feitos com a Web Animations API e `linear()` do CSS, que já vêm no navegador, para não somar peso ao site.
