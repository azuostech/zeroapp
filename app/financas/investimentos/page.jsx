'use client';

import { useState } from 'react';
import InvestmentsHubPage from '@/src/modules/investments/presentation/InvestmentsHubPage';
import InvestimentosV2 from '@/src/modules/investments/presentation/v2/InvestimentosV2';
import AppHeader from '@/components/layout/AppHeader';
import BottomNav from '@/components/layout/BottomNav';
import DesktopNav from '@/components/design-system/DesktopNav';
import FAB from '@/components/layout/FAB';
import JacksonAIModal from '@/components/layout/JacksonAIModal';
import { usePlatform } from '@/hooks/usePlatform';

export default function Page() {
  const { uiV2 } = usePlatform();
  const [aiOpen, setAiOpen] = useState(false);

  if (!uiV2) return <InvestmentsHubPage />;

  return (
    <div className="iv2-page">
      <div className="fz-desktop-shell">
        <DesktopNav />
        <div className="fz-desktop-content">
          <AppHeader />
          <main className="iv2-page-main"><InvestimentosV2 /></main>
        </div>
      </div>
      <div className="fz-mobile-only"><BottomNav activeTab="financas" /></div>
      <FAB onClick={() => setAiOpen(true)} />
      <JacksonAIModal isOpen={aiOpen} onClose={() => setAiOpen(false)} />

      <style jsx>{`
        .iv2-page-main {
          padding: 18px 14px calc(120px + env(safe-area-inset-bottom));
        }

        @media (min-width: 768px) {
          .iv2-page-main {
            padding: 24px 20px calc(96px + env(safe-area-inset-bottom));
          }
        }

        @media (min-width: 1024px) {
          .iv2-page-main {
            padding-bottom: 24px;
          }
        }
      `}</style>
    </div>
  );
}
