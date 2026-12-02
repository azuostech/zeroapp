'use client';

import { useState } from 'react';
import FinanceAppPage from '@/src/modules/finance/presentation/finance-app-page';
import FinanceDesktopPilot from '@/src/modules/finance/presentation/finance-desktop-pilot';
import MeuMesV2 from '@/src/modules/finance/presentation/v2/MeuMesV2';
import AppHeader from '@/components/layout/AppHeader';
import BottomNav from '@/components/layout/BottomNav';
import FAB from '@/components/layout/FAB';
import JacksonAIModal from '@/components/layout/JacksonAIModal';
import { usePlatform } from '@/hooks/usePlatform';

export default function FinancasPage() {
  const [isIAOpen, setIsIAOpen] = useState(false);
  const { uiV2 } = usePlatform();

  return (
    <>
      {/* Fase 4 (piloto): acima de 1024px mostra o shell desktop novo;
          abaixo disso, com a flag de shell v2 ligada (Etapa C), mostra Meu
          Mês v2; sem a flag, o mobile continua exatamente como sempre foi
          — ver docs/plano-fases-redesign-b3-e-renomeacao.md e
          docs/plano-plataforma-e-shell-v2.md */}
      <div className="fz-mobile-only">
        {uiV2 ? (
          <>
            <AppHeader title="Meu mês" subtitle="Método dos 6 Blocos" />
            <MeuMesV2 />
            <BottomNav />
          </>
        ) : (
          <FinanceAppPage showJourneySections={false} />
        )}
        <FAB onClick={() => setIsIAOpen(true)} />
        <JacksonAIModal isOpen={isIAOpen} onClose={() => setIsIAOpen(false)} />
      </div>
      <div className="fz-desktop-only">
        <FinanceDesktopPilot />
      </div>
    </>
  );
}
