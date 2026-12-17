// Roda antes de cada página: renova a sessão do Supabase e manda quem não entrou para /login.
import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { COOKIE_DEMO, SUPABASE_CHAVE_PUBLICA, SUPABASE_URL, supabaseLigado } from './lib/config';

export async function proxy(request: NextRequest) {
  const caminho = request.nextUrl.pathname;
  const naLogin = caminho === '/login';

  if (!supabaseLigado) {
    const logado = Boolean(request.cookies.get(COOKIE_DEMO)?.value);
    if (!logado && !naLogin) return irParaLogin(request);
    return NextResponse.next();
  }

  let resposta = NextResponse.next({ request });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_CHAVE_PUBLICA, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(lista) {
        lista.forEach(({ name, value }) => request.cookies.set(name, value));
        resposta = NextResponse.next({ request });
        lista.forEach(({ name, value, options }) => resposta.cookies.set(name, value, options));
      },
    },
  });

  // getClaims confere o token; não coloque código entre a criação do cliente e esta chamada
  const { data } = await supabase.auth.getClaims();
  const logado = Boolean(data?.claims);

  if (!logado && !naLogin) return irParaLogin(request);
  // Quem já entrou e abre /login é mandado de volta pela própria página, que pergunta ao banco se a sessão ainda vale.
  // Aqui não: o token continua com assinatura boa por até 1 hora depois de a sessão acabar (saiu em outro aparelho,
  // por exemplo), e o "está logado" daqui com o "não está" da página viravam um vai e volta sem fim.
  return resposta;
}

function irParaLogin(request: NextRequest) {
  const url = request.nextUrl.clone();
  const volta = request.nextUrl.pathname + request.nextUrl.search;
  url.pathname = '/login';
  url.search = volta && volta !== '/' ? `?volta=${encodeURIComponent(volta)}` : '';
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.svg|.*\\.(?:svg|png|jpg|jpeg|gif|webp|woff2?|ttf)$).*)'],
};
