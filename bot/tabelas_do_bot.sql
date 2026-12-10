-- =========================================================
-- TABELAS DO BOT - rodar UMA VEZ, DEPOIS do prisma_tabelas.sql da Carol
-- Supabase > SQL Editor > New query > colar tudo > Run
-- =========================================================

-- campos extras que o bot lê de dentro do PDF da auditoria
alter table public.auditorias
  add column if not exists status      text,   -- ex: Conforme / Não conforme
  add column if not exists criterios   jsonb,  -- ex: {"higiene": 8.0, "atendimento": 8.7, ...}
  add column if not exists observacoes text;

-- TODOS os arquivos da pasta do Drive (auditorias, atas, relatórios, planilhas...)
create table if not exists public.arquivos (
  id                  uuid primary key default gen_random_uuid(),
  drive_file_id       text unique not null,
  nome                text not null,
  tipo                text,          -- tipo do arquivo (pdf, planilha, doc...)
  pasta               text,          -- subpasta onde ele está no Drive
  link                text,
  loja_id             text references public.lojas(id),  -- preenchido quando o nome segue o padrão AUD_..._GD-xxx_
  mes                 text,
  criado_no_drive     timestamptz,
  modificado_no_drive timestamptz,
  sincronizado_em     timestamptz default now()
);

alter table public.arquivos enable row level security;

-- Prisma vê todos os arquivos; franqueado vê só os ligados às lojas dele
create policy "ver arquivos" on public.arquivos
  for select to authenticated using (
    exists (select 1 from public.perfis p where p.id = auth.uid() and p.tipo = 'prisma')
    or exists (select 1 from public.perfis p
               join public.lojas l on l.franqueado = p.franqueado
               where p.id = auth.uid() and l.id = arquivos.loja_id)
  );
