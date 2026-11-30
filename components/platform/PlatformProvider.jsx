'use client';

import { createContext, useEffect, useMemo, useState } from 'react';
import { detectPlatformClient, isNativePlatform } from '@/src/lib/platform/platform';
import { getCapabilities } from '@/src/lib/platform/capabilities';
import { isUiV2, UI_V2_COOKIE_NAME } from '@/src/lib/features';

function readUiCookie() {
  if (typeof document === 'undefined') return undefined;
  const match = document.cookie.match(new RegExp(`(?:^|; )${UI_V2_COOKIE_NAME}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : undefined;
}

export const PlatformContext = createContext({
  platform: 'web',
  isNative: false,
  capabilities: getCapabilities('web'),
  uiV2: false
});

/**
 * Detecta a plataforma (web/ios/android) só no cliente — mesmo padrão que
 * AppHeader/BottomNav já usam pra tema e perfil: assume 'web' no primeiro
 * render e corrige via useEffect assim que monta. Isso evita que páginas
 * hoje estáticas (a maioria do app autenticado) precisem virar dinâmicas só
 * pra ler a plataforma no servidor — ver docs/plano-plataforma-e-shell-v2.md.
 *
 * A plataforma NUNCA decide acesso (isso continua sendo tier/admin/RLS no
 * servidor); só o que é mostrado (preço, fluxo de compra, resgate de código).
 */
export function PlatformProvider({ children }) {
  const [platform, setPlatform] = useState('web');
  const [uiCookie, setUiCookie] = useState(undefined);

  useEffect(() => {
    setPlatform(detectPlatformClient());
    setUiCookie(readUiCookie());
  }, []);

  const value = useMemo(
    () => ({
      platform,
      isNative: isNativePlatform(platform),
      capabilities: getCapabilities(platform),
      uiV2: isUiV2({ platform, cookieValue: uiCookie })
    }),
    [platform, uiCookie]
  );

  return <PlatformContext.Provider value={value}>{children}</PlatformContext.Provider>;
}
