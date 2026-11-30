import { createServerClient } from '@supabase/ssr';
import { NextResponse } from 'next/server';
import { INVESTMENTS_ENABLED, SHAMAR_ENABLED, UI_V2_COOKIE_NAME } from '@/src/lib/features';
import { hasDiagnosticAccess, hasStudentAccess } from '@/src/modules/profile/domain/access';
import { detectPlatformFromUserAgent } from '@/src/lib/platform/platform';
import { getCapabilities } from '@/src/lib/platform/capabilities';

const ROOT_PATH = '/';
const FINANCE_TIERS = new Set(['MOVIMENTO', 'ACELERACAO', 'AUTOGOVERNO']);

function hasSupabaseEnv() {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

function getSafeNextPath(request) {
  const next = request.nextUrl.searchParams.get('next') || '';
  if (!next.startsWith('/') || next.startsWith('//')) return '';
  return next;
}

function redirect(request, path) {
  return NextResponse.redirect(new URL(path, request.url));
}

function redirectToLogin(request) {
  const url = new URL(ROOT_PATH, request.url);
  const nextPath = `${request.nextUrl.pathname}${request.nextUrl.search}`;
  if (nextPath && nextPath !== ROOT_PATH) {
    url.searchParams.set('next', nextPath);
  }
  return NextResponse.redirect(url);
}

function jsonError(message, status) {
  return NextResponse.json({ error: message }, { status });
}

export async function middleware(request) {
  const pathname = request.nextUrl.pathname;

  // Webhooks authenticate themselves and must not depend on session refresh or
  // a Supabase round trip before their handler can acknowledge the provider.
  if (pathname.startsWith('/api/webhooks/')) {
    return NextResponse.next({ request });
  }

  // Tester do Shell v2 em qualquer página: ?ui=v2 grava o cookie, ?ui=v1
  // remove — depois redireciona pra mesma URL sem o parâmetro (ver
  // docs/plano-plataforma-e-shell-v2.md, Etapa B).
  const uiParam = request.nextUrl.searchParams.get('ui');
  if (uiParam === 'v2' || uiParam === 'v1') {
    const cleanUrl = new URL(request.nextUrl);
    cleanUrl.searchParams.delete('ui');
    const uiResponse = NextResponse.redirect(cleanUrl);
    if (uiParam === 'v2') {
      uiResponse.cookies.set(UI_V2_COOKIE_NAME, 'v2', {
        path: '/',
        maxAge: 60 * 60 * 24 * 90,
        sameSite: 'lax'
      });
    } else {
      uiResponse.cookies.delete(UI_V2_COOKIE_NAME, { path: '/' });
    }
    return uiResponse;
  }

  const isApi = pathname.startsWith('/api/');
  const isProfileApi = pathname.startsWith('/api/profile');
  const isFinanceApi = pathname.startsWith('/api/finance');
  const isPatrimonyApi = pathname.startsWith('/api/patrimony');
  const isInvestmentsApi = pathname.startsWith('/api/investments');
  const isAdminApi = pathname.startsWith('/api/admin');
  const isAuthApi = pathname.startsWith('/api/auth');
  const isPortalApi = pathname === '/api/portal' || pathname.startsWith('/api/portal/');
  const isIrcApi = pathname.startsWith('/api/irc');

  const isAppArea = pathname.startsWith('/app');
  const isAdminArea = pathname.startsWith('/admin');
  const isContentArea = pathname.startsWith('/conteudo');
  const isFinanceArea = pathname.startsWith('/financas');
  const isPatrimonyArea = pathname.startsWith('/financas/patrimonio');
  const isInvestmentsArea = pathname.startsWith('/financas/investimentos');
  const isPortalArea = pathname === '/portal' || pathname.startsWith('/portal/');
  const isJacksonArea = pathname.startsWith('/jackson-ia');
  const isShamarArea = pathname.startsWith('/shamar');
  const isMavfArea = pathname.startsWith('/mavf');
  const isJornadaArea = pathname.startsWith('/jornada');
  const isIrcArea = pathname.startsWith('/diagnostico-completo');
  const isShamarApi = pathname.startsWith('/api/shamar');
  const isMavfApi = pathname.startsWith('/api/mavf');
  const isCommunityApi = pathname.startsWith('/api/community');
  const studentOnlyPage = isShamarArea || isMavfArea || isJornadaArea;
  const studentOnlyApi = isShamarApi || isMavfApi || isCommunityApi;
  const protectedPage = !isPortalArea && (isAppArea || isAdminArea || isContentArea || isFinanceArea || isJacksonArea || isIrcArea || studentOnlyPage);
  const protectedApi = !isPortalApi && (isFinanceApi || isPatrimonyApi || isInvestmentsApi || isAdminApi || isIrcApi || studentOnlyApi);

  // Plataforma: só muda apresentação e regras de loja (ver
  // docs/plano-plataforma-e-shell-v2.md). Nunca decide tier/admin/RLS — isso
  // continua abaixo, igual a sempre. User-agent pode ser falsificado; a
  // checagem aqui é pra compliance de loja (App Store 3.1.1), não segurança.
  const platform = detectPlatformFromUserAgent(request.headers.get('user-agent'));
  const capabilities = getCapabilities(platform);
  const upgradeRedirectTarget = capabilities.showUpgradeFlow ? '/upgrade' : '/acesso-restrito';
  const isUpgradeArea = pathname === '/upgrade' || pathname.startsWith('/upgrade/');

  if (isCommunityApi) {
    return jsonError('community_discontinued', 410);
  }

  // No nativo (iOS/Android), a App Store/Play Store não permitem fluxo de
  // compra ou preço no app — quem for direto pra /upgrade cai em
  // /acesso-restrito, que não fala de preço.
  if (!capabilities.showUpgradeFlow && isUpgradeArea) {
    return redirect(request, '/acesso-restrito');
  }

  // SHAMAR oculto: bloqueia aluno e admin enquanto a flag estiver desligada
  const isAdminShamarArea = pathname.startsWith('/admin/shamar');
  const isAdminShamarApi = pathname.startsWith('/api/admin/shamar') || /^\/api\/admin\/users\/[^/]+\/shamar(\/|$)/.test(pathname);
  if (!SHAMAR_ENABLED) {
    if (isShamarApi || isAdminShamarApi) return jsonError('feature_disabled', 404);
    if (isAdminShamarArea) return redirect(request, '/admin');
    if (isShamarArea) return redirect(request, '/app');
  }

  if (!hasSupabaseEnv()) {
    return NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      }
    }
  });

  let user = null;
  try {
    const { data, error } = await supabase.auth.getUser();
    if (error) {
      console.error('[middleware] supabase.auth.getUser error:', error.message || error);
    }
    user = data?.user || null;
  } catch (error) {
    console.error('[middleware] supabase.auth.getUser fetch failed:', error);
  }

  if (!user) {
    if (protectedPage) return redirectToLogin(request);
    if (isProfileApi) return jsonError('unauthorized', 401);
    if (protectedApi && !isAuthApi) return jsonError('unauthorized', 401);
    return response;
  }

  let profile = null;
  try {
    const { data } = await supabase.from('profiles').select('role,status,tier,turma,is_admin').eq('id', user.id).maybeSingle();
    profile = data || null;
  } catch (error) {
    console.error('[middleware] profile query failed:', error);
  }

  if (!profile) {
    if (protectedPage) return redirectToLogin(request);
    if (isProfileApi) return jsonError('forbidden', 403);
    if (protectedApi) return jsonError('forbidden', 403);
    return response;
  }

  if (pathname === ROOT_PATH && profile.status === 'active') {
    return redirect(request, getSafeNextPath(request) || (profile.role === 'admin' ? '/admin' : '/app'));
  }

  if ((protectedPage || protectedApi) && profile.status !== 'active') {
    if (isApi) return jsonError('inactive_account', 403);
    return redirectToLogin(request);
  }

  // `role` is the canonical authorization field. `is_admin` is a legacy flag
  // still used by a few content features and must never redirect a student to
  // the administration area or grant access to admin routes.
  const isAdmin = profile.role === 'admin';

  // Liberação controlada: alunos não acessam Investimentos até a flag pública
  // ser ativada. Admin continua com acesso para QA pelas rotas do mentor.
  if (!INVESTMENTS_ENABLED && !isAdmin) {
    if (isInvestmentsApi) return jsonError('feature_disabled', 404);
    if (isInvestmentsArea) return redirect(request, '/app');
  }

  if (isAdminArea && !isAdmin) {
    return redirect(request, '/app');
  }

  if (isAdminApi && !isAdmin) {
    return jsonError('forbidden', 403);
  }

  if (isAppArea && isAdmin) {
    return redirect(request, '/admin');
  }

  const profileTier = String(profile.tier || 'DESPERTAR').toUpperCase();
  if (isFinanceArea && !isAdmin && !FINANCE_TIERS.has(profileTier) && !hasDiagnosticAccess(profile)) {
    return redirect(request, upgradeRedirectTarget);
  }

  // Gestão de Patrimônio: MOVIMENTO+ (comprador só do Diagnóstico NÃO acessa)
  if (isPatrimonyArea && !isAdmin && !FINANCE_TIERS.has(profileTier)) {
    return redirect(request, upgradeRedirectTarget);
  }
  if (isPatrimonyApi && !isAdmin && !FINANCE_TIERS.has(profileTier)) {
    return jsonError('tier_required', 403);
  }
  if (isInvestmentsArea && !isAdmin && !FINANCE_TIERS.has(profileTier)) {
    return redirect(request, upgradeRedirectTarget);
  }
  if (isInvestmentsApi && !isAdmin && !FINANCE_TIERS.has(profileTier)) {
    return jsonError('tier_required', 403);
  }

  if (!isAdmin && studentOnlyPage && !hasStudentAccess(profile)) {
    return redirect(request, '/app');
  }

  if (!isAdmin && studentOnlyApi && !hasStudentAccess(profile)) {
    return jsonError('student_access_required', 403);
  }

  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)']
};
