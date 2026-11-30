// Plataformas suportadas. Dados e regras de acesso são iguais em todas;
// a plataforma só muda apresentação e regras de loja (ver capabilities.js).
export const PLATFORMS = Object.freeze(['web', 'ios', 'android']);

// Marcador injetado pelo Capacitor via appendUserAgent (ver CLAUDE_HANDOFF.md,
// seção Capacitor, pra configuração completa — ainda não instalado nesta fase).
const NATIVE_UA = /FDZApp\/(ios|android)/i;

// Servidor e middleware: detecta pelo user-agent. O user-agent pode ser
// falsificado — isso nunca decide acesso (tier/admin/RLS continuam no
// servidor), só apresentação e regras de loja.
export function detectPlatformFromUserAgent(userAgent = '') {
  const match = NATIVE_UA.exec(String(userAgent));
  return match ? match[1].toLowerCase() : 'web';
}

// Cliente: prioriza o bridge do Capacitor; cai no user-agent.
export function detectPlatformClient() {
  if (typeof window === 'undefined') return 'web';
  const cap = window.Capacitor;
  if (cap?.isNativePlatform?.()) {
    const platform = cap.getPlatform?.();
    return PLATFORMS.includes(platform) ? platform : 'web';
  }
  return detectPlatformFromUserAgent(window.navigator?.userAgent);
}

export const isNativePlatform = (platform) => platform === 'ios' || platform === 'android';
