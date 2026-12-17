// Formato das tabelas do Supabase (ver bot/tabelas_do_bot.sql e o prisma_tabelas.sql da Carol).

export type Loja = {
  id: string; // 'GD-001'
  bairro: string;
  franqueado: string;
  abertura: string | null; // '2018-12'
  formato: string | null; // Quiosque / Loja de rua / Shopping
  status: string | null; // Ativa / Em reforma
  consultor: string | null;
};

export type Indicador = {
  loja_id: string;
  mes: string; // '2026-11'
  faturamento: number | null;
  ticket_medio: number | null;
  clientes: number | null;
  nps: number | null;
  nota_auditoria: number | null;
};

export type ChaveCriterio = 'higiene' | 'atendimento' | 'produto' | 'estoque' | 'fachada' | 'equipe';
export type Criterios = Partial<Record<ChaveCriterio, number>>;

export type Auditoria = {
  id: string;
  drive_file_id: string;
  nome_arquivo: string;
  link: string | null;
  loja_id: string | null;
  mes: string | null;
  nota: number | null;
  status: string | null;
  criterios: Criterios | null;
  observacoes: string | null;
  criado_no_drive: string | null;
};

export type Arquivo = {
  drive_file_id: string;
  nome: string;
  tipo: string | null;
  pasta: string | null;
  link: string | null;
  loja_id: string | null;
  mes: string | null;
  criado_no_drive: string | null;
  modificado_no_drive: string | null;
  sincronizado_em: string | null;
};

export type TipoPerfil = 'prisma' | 'franqueado';

export type Sessao = {
  modo: 'demo' | 'supabase';
  tipo: TipoPerfil | null; // null = usuário sem linha na tabela perfis
  franqueado: string | null;
  nome: string; // o que aparece no topo
  email: string | null;
  semResposta?: boolean; // entrou, mas o banco não respondeu qual é o perfil
};

export type Dados = {
  lojas: Loja[];
  indicadores: Indicador[];
  auditorias: Auditoria[];
  arquivos: Arquivo[];
  /** tabelas que não responderam (ainda não criadas, sem permissão...) */
  falhas: string[];
  /** última vez que o bot gravou algo (max de arquivos.sincronizado_em) */
  ultimaSincronizacao: string | null;
};
