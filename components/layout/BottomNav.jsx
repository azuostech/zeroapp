'use client';

import { usePlatform } from '@/hooks/usePlatform';
import BottomNavLegacy from '@/components/layout/legacy/BottomNavLegacy';
import TabBarV2 from '@/components/layout/v2/TabBarV2';

/**
 * Troca o shell na origem, não nas páginas (Etapa B — ver
 * docs/plano-plataforma-e-shell-v2.md). Props do legado (activeTab,
 * initialProfile) são ignoradas pela v2: a TabBarV2 tem só 3 abas fixas e
 * calcula a ativa pela rota atual, não por uma string passada pela página.
 */
export default function BottomNav(props) {
  const { uiV2 } = usePlatform();
  if (uiV2) return <TabBarV2 />;
  return <BottomNavLegacy {...props} />;
}
