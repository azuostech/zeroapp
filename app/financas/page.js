'use client';

import { useState } from 'react';
import FinanceAppPage from '@/src/modules/finance/presentation/finance-app-page';
import FinanceDesktopPilot from '@/src/modules/finance/presentation/finance-desktop-pilot';
import FAB from '@/components/layout/FAB';
import JacksonAIModal from '@/components/layout/JacksonAIModal';

export default function FinancasPage() {
  const [isIAOpen, setIsIAOpen] = useState(false);

  return (
    <>
      {/* Fase 4 (piloto): acima de 1024px mostra o shell desktop novo;
          abaixo disso o mobile continua exatamente como sempre foi,
          sem nenhuma mudança — ver docs/plano-fases-redesign-b3-e-renomeacao.md */}
      <div className="fz-mobile-only">
        <FinanceAppPage showJourneySections={false} />
        <FAB onClick={() => setIsIAOpen(true)} />
        <JacksonAIModal isOpen={isIAOpen} onClose={() => setIsIAOpen(false)} />
      </div>
      <div className="fz-desktop-only">
        <FinanceDesktopPilot />
      </div>
    </>
  );
}
