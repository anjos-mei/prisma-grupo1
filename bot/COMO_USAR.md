# Bot do Drive – como colocar pra rodar

O bot lê a pasta do Drive do grupo a cada 10 minutos e grava no Supabase:
- **arquivos**: todos os arquivos da pasta (auditorias, atas, relatórios, planilhas)
- **auditorias**: só os PDFs no padrão `AUD_2026-11_GD-001_Bairro.pdf`, com **nota final, status, nota de cada critério e observações** lidas de dentro do PDF

Se um arquivo for apagado do Drive, ele também some do banco.

## Passo 1 – Subir os arquivos no GitHub
No repo `prisma-grupo1`, a estrutura tem que ficar assim:

```
.github/workflows/bot.yml
bot/sync_drive.py
bot/requirements.txt
bot/tabelas_do_bot.sql
bot/COMO_USAR.md
```

Jeito fácil: **Add file → Upload files** e arrasta as pastas `bot` e `.github`.
Se a `.github` não subir (é pasta "oculta"), faz **Add file → Create new file**, digita o nome
`.github/workflows/bot.yml` (as barras criam as pastas) e cola o conteúdo do arquivo.

## Passo 2 – Criar as tabelas do bot
⚠️ Só depois que a Carol rodar o `prisma_tabelas.sql`.

Supabase → SQL Editor → New query → cola o conteúdo de `bot/tabelas_do_bot.sql` → **Run**.

## Passo 3 – Dizer ao bot qual é a pasta
1. Abre a pasta do grupo no Drive e copia o que vem depois de `/folders/` no link
2. GitHub → Settings → Secrets and variables → Actions → aba **Variables** → **New repository variable**
3. Name: `DRIVE_FOLDER_ID` · Value: o código que você copiou

(As outras 3 chaves – `GOOGLE_CREDENTIALS`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` – já estão nos Secrets.)

## Passo 4 – Testar
1. GitHub → aba **Actions** → **Bot do Drive** → **Run workflow**
2. Abre a execução e olha o passo "Rodar o bot". Tem que aparecer algo como:
   `Pronto: 13 arquivo(s) sincronizados, 12 auditoria(s) lidas, 0 removido(s).`
3. No Supabase → Table Editor, confere as tabelas `arquivos` e `auditorias`
4. Teste final: sobe um PDF novo no Drive, espera até 10 min (ou clica Run workflow) e vê ele aparecer

A partir daí ele roda sozinho a cada 10 minutos.
O GitHub às vezes atrasa o horário agendado em alguns minutos. Na apresentação, se precisar, use o **Run workflow** como plano B.

## Se der erro
| Mensagem | O que fazer |
|---|---|
| `variável DRIVE_FOLDER_ID não configurada` | Passo 3 |
| `relation "public.arquivos" does not exist` | Passo 2 (ou a Carol ainda não rodou as tabelas) |
| `Drive: 0 arquivo(s)` | ID da pasta errado, ou a pasta não está compartilhada com o e-mail do bot |
| `401` / `Invalid API key` | Chave do Supabase errada nos Secrets |
| `aviso: loja GD-xxx não existe` | O nome do PDF tem um código de loja que não está na tabela lojas |

**Nunca** coloque chave nenhuma dentro do código. Elas ficam só nos Secrets do GitHub.
