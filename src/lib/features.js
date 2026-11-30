// Feature flags do Finanças do Zero. Ligar/desligar via variável de ambiente na Vercel.
// SHAMAR: oculto por decisão de produto (nov/2026). Dados e código preservados.
export const SHAMAR_ENABLED = process.env.NEXT_PUBLIC_FEATURE_SHAMAR === 'true';
// Investimentos: liberação controlada após migration e QA do mentor.
export const INVESTMENTS_ENABLED = process.env.NEXT_PUBLIC_FEATURE_INVESTMENTS === 'true';

// Interface v2 (shell novo: header fixo + tab bar — ver
// docs/plano-plataforma-e-shell-v2.md). 'off': nunca. 'native': só no app
// nativo (iOS/Android via Capacitor), web continua no shell atual. 'all':
// todo mundo. Padrão: off.
const UI_V2_MODES = ['off', 'native', 'all'];
export const UI_V2_MODE = UI_V2_MODES.includes(process.env.NEXT_PUBLIC_UI_V2) ? process.env.NEXT_PUBLIC_UI_V2 : 'off';

// Testers na web (sem precisar mudar a variável de ambiente pra todo mundo):
// cookie fdz_ui=v2, setado por ?ui=v2 e removido por ?ui=v1 em qualquer
// página (ver middleware.js e PlatformProvider.jsx, que leem o mesmo nome).
export const UI_V2_COOKIE_NAME = 'fdz_ui';

export function isUiV2({ platform, cookieValue } = {}) {
  if (UI_V2_MODE === 'all') return true;
  if (UI_V2_MODE === 'native' && platform !== 'web') return true;
  return cookieValue === 'v2';
}
