import 'server-only';

// Quando o bot do Drive rodou pela última vez. Quem sabe é o GitHub Actions, que registra
// cada rodada do workflow bot.yml (o repositório é público, então a consulta não precisa de chave).
const REPOSITORIO = 'anjos-mei/prisma-grupo1';
const WORKFLOW = 'bot.yml';

/** O bot roda a cada 10 minutos; passou de 30 sem ler, o site avisa. */
export const RITMO_MINUTOS = 10;
export const ATRASO_MINUTOS = 30;

export type EstadoBot = {
  /** fim da última rodada que deu certo: a última vez que o bot puxou os dados do Drive */
  ultimaLeitura: string | null;
  /** a rodada mais recente que terminou, tenha dado certo ou não */
  ultimaRodada: { quando: string; ok: boolean } | null;
};

type RodadaGitHub = { status: string; conclusion: string | null; updated_at: string };

// rodada cancelada ou pulada não conta como leitura nem como falha
const CONTA = new Set(['success', 'failure', 'timed_out', 'startup_failure']);

/** Pergunta ao GitHub no máximo a cada 90 s (fica no cache do Next). Se o GitHub não responder, devolve null. */
export async function lerEstadoBot(): Promise<EstadoBot | null> {
  const cabecalhos: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'prisma-grupo1-site',
  };
  // opcional: um token só de leitura tira o limite de 60 consultas por hora da API sem chave
  if (process.env.GITHUB_TOKEN) cabecalhos.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

  try {
    const resposta = await fetch(
      `https://api.github.com/repos/${REPOSITORIO}/actions/workflows/${WORKFLOW}/runs?per_page=20`,
      { headers: cabecalhos, next: { revalidate: 90 }, signal: AbortSignal.timeout(3000) },
    );
    if (!resposta.ok) return null;
    const corpo = (await resposta.json()) as { workflow_runs?: RodadaGitHub[] };
    // o GitHub devolve da mais nova para a mais antiga
    const terminadas = (corpo.workflow_runs ?? []).filter((r) => r.status === 'completed' && CONTA.has(r.conclusion ?? ''));
    const certa = terminadas.find((r) => r.conclusion === 'success');
    const ultima = terminadas[0];
    return {
      ultimaLeitura: certa?.updated_at ?? null,
      ultimaRodada: ultima ? { quando: ultima.updated_at, ok: ultima.conclusion === 'success' } : null,
    };
  } catch {
    return null;
  }
}
