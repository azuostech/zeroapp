'use client';

import { createContext, useEffect, useMemo, useState } from 'react';
import { detectPlatformClient, isNativePlatform } from '@/src/lib/platform/platform';
import { getCapabilities } from '@/src/lib/platform/capabilities';

export const PlatformContext = createContext({
  platform: 'web',
  isNative: false,
  capabilities: getCapabilities('web')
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

  useEffect(() => {
    setPlatform(detectPlatformClient());
  }, []);

  const value = useMemo(
    () => ({
      platform,
      isNative: isNativePlatform(platform),
      capabilities: getCapabilities(platform)
    }),
    [platform]
  );

  return <PlatformContext.Provider value={value}>{children}</PlatformContext.Provider>;
}
