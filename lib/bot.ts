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

/** Quanto a resposta guardada pode envelhecer antes de o site perguntar de novo na hora. */
const VALIDADE_MS = 3 * 60 * 1000;
/** Se o GitHub recusar essa pergunta (60 por hora sem chave), a guardada ainda serve até esta idade. */
const TOLERANCIA_MS = 15 * 60 * 1000;

// rodada cancelada ou pulada não conta como leitura nem como falha
const CONTA = new Set(['success', 'failure', 'timed_out', 'startup_failure']);

/**
 * Pergunta ao GitHub no máximo a cada 90 s (fica no cache do Next). Se o GitHub não responder, devolve null.
 * O cache do Next entrega a resposta vencida a quem chega depois de um tempo sem visitas e só então busca a nova:
 * sem a conferência da idade, a primeira tela do dia diria que o bot parou na noite anterior.
 */
export async function lerEstadoBot(): Promise<EstadoBot | null> {
  const cabecalhos: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'prisma-grupo1-site',
  };
  // opcional: um token só de leitura tira o limite de 60 consultas por hora da API sem chave
  if (process.env.GITHUB_TOKEN) cabecalhos.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

  try {
    const perguntar = (guarda: RequestInit) =>
      fetch(`https://api.github.com/repos/${REPOSITORIO}/actions/workflows/${WORKFLOW}/runs?per_page=20`, {
        headers: cabecalhos,
        signal: AbortSignal.timeout(3000),
        ...guarda,
      });
    let resposta = await perguntar({ next: { revalidate: 90 } });
    const idade = Date.now() - (Date.parse(resposta.headers.get('date') ?? '') || 0);
    if (resposta.ok && idade > VALIDADE_MS) {
      const nova = await perguntar({ cache: 'no-store' }).catch(() => null);
      if (nova?.ok) resposta = nova;
      else if (idade > TOLERANCIA_MS) return null;
    }
    if (!resposta.ok) return null;
    const corpo = (await resposta.json()) as { workflow_runs?: RodadaGitHub[] };
    // pela hora em que terminou: uma rodada antiga refeita à mão continua no lugar dela na lista do GitHub
    const terminadas = (corpo.workflow_runs ?? [])
      .filter((r) => r.status === 'completed' && CONTA.has(r.conclusion ?? ''))
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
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
