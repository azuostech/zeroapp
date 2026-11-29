'use client';

import DesktopNav from '@/components/design-system/DesktopNav';
import FinanceDesktopEditor from '@/src/modules/finance/presentation/finance-desktop-editor';

/**
 * /financas no desktop: só os formulários de construção da planilha
 * financeira do mês. O dashboard (resumo + gráficos) saiu daqui e virou o
 * conteúdo principal do Início — ver components/finance/FinanceDesktopDashboard.jsx
 * (Fase 5.5, a pedido do Jackson: "esses cards saem da tela finanças,
 * deixando apenas os formulários de construção da planilha financeira").
 */
export default function FinanceDesktopPilot() {
  return (
    <div className="fz-desktop-shell">
      <DesktopNav />
      <main className="fz-desktop-content">
        <FinanceDesktopEditor />
      </main>
    </div>
  );
}
