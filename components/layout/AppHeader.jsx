'use client';

import { usePlatform } from '@/hooks/usePlatform';
import AppHeaderLegacy from '@/components/layout/legacy/AppHeaderLegacy';
import AppHeaderV2 from '@/components/layout/v2/AppHeaderV2';

/**
 * Troca o shell na origem, não nas páginas (Etapa B — ver
 * docs/plano-plataforma-e-shell-v2.md). Nenhuma página precisa mudar: elas
 * continuam chamando <AppHeader/> normalmente, e é aqui que a flag decide
 * qual versão renderiza. Com NEXT_PUBLIC_UI_V2=off (padrão), uiV2 nunca
 * fica true sem o cookie de teste — comportamento idêntico a antes desta
 * fase.
 */
export default function AppHeader(props) {
  const { uiV2 } = usePlatform();
  if (uiV2) return <AppHeaderV2 {...props} />;
  return <AppHeaderLegacy {...props} />;
}
