'use client';

import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import FinanceSummaryCard from '@/components/finance/FinanceSummaryCard';
import AppHeader from '@/components/layout/AppHeader';
import BottomNavHub from '@/components/layout/BottomNavHub';
import FAB from '@/components/layout/FAB';
import NavigationCard from '@/components/layout/NavigationCard';
import DesktopNav from '@/components/design-system/DesktopNav';
import FinanceDesktopDashboard from '@/components/finance/FinanceDesktopDashboard';
import RestrictedAccessModal from '@/components/layout/RestrictedAccessModal';
import { fetchCurrentProfile } from '@/src/lib/client/profile-cache';
import { INVESTMENTS_ENABLED, SHAMAR_ENABLED } from '@/src/lib/features';
import { hasPatrimonyAccess, hasStudentAccess } from '@/src/modules/profile/domain/access';
import { COMMUNITY_WHATSAPP_URL } from '@/src/lib/community/community-link';

const JacksonAIModal = dynamic(() => import('@/components/layout/JacksonAIModal'), {
  ssr: false,
  loading: () => null
});

function pad2(value) {
  return String(value).padStart(2, '0');
}

function nowPeriod() {
  const date = new Date();
  return {
    month: pad2(date.getMonth() + 1),
    year: String(date.getFullYear())
  };
}

// CLAUDE-HANDOFF-MARKER: Home Hub V1 concluída com resumo financeiro, cards de navegação calibrados,
// personalização no header e navegação inferior com atalho MAVF.
export default function HomeHubPage() {
  const router = useRouter();
  const [isIAOpen, setIsIAOpen] = useState(false);
  const [isLoadingFinance, setIsLoadingFinance] = useState(true);
  const [financialData, setFinancialData] = useState(null);
  const [profile, setProfile] = useState(null);
  const [restrictedModalOpen, setRestrictedModalOpen] = useState(false);
  const period = useMemo(() => nowPeriod(), []);

  useEffect(() => {
    let active = true;

    const loadFinance = async () => {
      setIsLoadingFinance(true);
      try {
        const response = await fetch(`/api/finance/month?month=${period.month}&year=${period.year}`, {
          cache: 'no-store'
        });
        const payload = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(payload?.error || 'Não foi possível carregar o resumo financeiro.');
        }

        if (active) {
          setFinancialData(payload?.data || null);
        }
      } catch (_) {
        if (active) {
          setFinancialData(null);
        }
      } finally {
        if (active) {
          setIsLoadingFinance(false);
        }
      }
    };

    loadFinance();

    return () => {
      active = false;
    };
  }, [period.month, period.year]);

  useEffect(() => {
    let active = true;

    const loadProfile = async () => {
      try {
        const nextProfile = await fetchCurrentProfile();
        if (active) setProfile(nextProfile);
      } catch (_) {
        if (active) setProfile(null);
      }
    };

    loadProfile();

    return () => {
      active = false;
    };
  }, []);

  const canUseStudentAreas = hasStudentAccess(profile);
  const canUsePatrimony = profile === null || hasPatrimonyAccess(profile);
  const navigationCards = [
    { icon: 'account_balance_wallet', label: 'Finanças', href: '/financas' },
    { icon: 'account_balance', label: 'Patrimônio', href: '/financas/patrimonio', locked: !canUsePatrimony, lockedHref: '/upgrade' },
    ...(INVESTMENTS_ENABLED ? [{ icon: 'trending_up', label: 'Investimentos', href: '/financas/investimentos', locked: !canUsePatrimony, lockedHref: '/upgrade' }] : []),
    { icon: 'school', label: 'Educação', href: '/conteudo' },
    { icon: 'assignment', label: 'Meu Diagnóstico', href: '/diagnostico-completo' },
    { icon: 'forum', label: 'Comunidade', href: COMMUNITY_WHATSAPP_URL },
    ...(SHAMAR_ENABLED ? [{ icon: 'shield', label: 'SHAMAR', href: '/shamar', locked: !canUseStudentAreas }] : [])
  ];

  return (
    <div className="home-hub-screen">
      <div className="fz-desktop-shell">
        <DesktopNav />
        <div className="fz-desktop-content">
          <AppHeader />

          <div className="fz-mobile-only">
            <main className="home-hub-main page-content">
              <section className="home-hub-finance">
                <FinanceSummaryCard data={financialData || {}} mes={period.month} ano={period.year} isLoading={isLoadingFinance} />
              </section>

              <div className="home-hub-explore-label">ONDE VOCÊ QUER IR?</div>
              <section className="home-hub-nav-grid" aria-label="Acessos principais">
                {navigationCards.map((card) => (
                  <NavigationCard
                    key={card.href}
                    icon={card.icon}
                    label={card.label}
                    href={card.href}
                    locked={card.locked}
                    onLockedClick={() => (card.lockedHref ? router.push(card.lockedHref) : setRestrictedModalOpen(true))}
                  />
                ))}
              </section>
            </main>
          </div>

          <div className="fz-desktop-only">
            {/* Fase 5.5 — dashboard financeiro (resumo + gráficos) virou o
                conteúdo principal do Início no desktop, a pedido do Jackson
                (ver CLAUDE_HANDOFF.md). Mobile não muda em nada. */}
            <FinanceDesktopDashboard />

            <div className="home-hub-explore-label">ONDE VOCÊ QUER IR?</div>
            <section className="home-hub-nav-grid" aria-label="Acessos principais">
              {navigationCards.map((card) => (
                <NavigationCard
                  key={card.href}
                  icon={card.icon}
                  label={card.label}
                  href={card.href}
                  locked={card.locked}
                  onLockedClick={() => (card.lockedHref ? router.push(card.lockedHref) : setRestrictedModalOpen(true))}
                />
              ))}
            </section>
          </div>
        </div>
      </div>

      <FAB onClick={() => setIsIAOpen(true)} />
      <div className="fz-mobile-only">
        <BottomNavHub />
      </div>
      {isIAOpen ? <JacksonAIModal isOpen onClose={() => setIsIAOpen(false)} /> : null}
      <RestrictedAccessModal isOpen={restrictedModalOpen} onClose={() => setRestrictedModalOpen(false)} />
    </div>
  );
}
