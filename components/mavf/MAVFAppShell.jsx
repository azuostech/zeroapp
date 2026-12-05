'use client';

import AppHeader from '@/components/layout/AppHeader';
import BottomNav from '@/components/layout/BottomNav';
import DesktopNav from '@/components/design-system/DesktopNav';

/**
 * `desktopNav` é opt-in (default false) pra não mudar o comportamento de quem
 * já usa este shell hoje (ex. Jackson AI, que é tela cheia de propósito no
 * desktop — ver docs/plano-plataforma-e-shell-v2.md). Só `/mavf` liga essa
 * flag, pra ganhar o mesmo trilho lateral (DesktopNav) que Finanças/Perfil/
 * Início já têm.
 */
export default function MAVFAppShell({ children, activeTab = 'mavf', hideNavigation = false, desktopNav = false }) {
  const header = hideNavigation ? null : <AppHeader />;
  const main = <main className="mavf-app-content">{children}</main>;
  const bottomNav = hideNavigation ? null : <BottomNav activeTab={activeTab} />;

  const body =
    desktopNav && !hideNavigation ? (
      <>
        <div className="fz-desktop-shell">
          <DesktopNav />
          <div className="fz-desktop-content">
            {header}
            <main className="mavf-app-content mavf-app-content--desktop-shell">{children}</main>
          </div>
        </div>
        <div className="fz-mobile-only">{bottomNav}</div>
      </>
    ) : (
      <>
        {header}
        {main}
        {bottomNav}
      </>
    );

  return (
    <div className="mavf-app-container">
      {body}

      <style jsx>{`
        .mavf-app-container {
          min-height: 100vh;
          display: flex;
          flex-direction: column;
          background: var(--bg);
          color: var(--text);
          color-scheme: light;
        }

        .mavf-app-content {
          flex: 1;
          width: 100%;
          padding: 18px 14px calc(120px + env(safe-area-inset-bottom));
          background: var(--bg);
        }

        @media (min-width: 768px) {
          .mavf-app-content {
            padding: 24px 20px calc(96px + env(safe-area-inset-bottom));
          }
        }

        @media (min-width: 1024px) {
          .mavf-app-content--desktop-shell {
            padding-bottom: 24px;
          }
        }
      `}</style>
      <style jsx global>{`
        .mavf-app-container,
        .mavf-app-container * {
          color-scheme: light;
        }
      `}</style>
    </div>
  );
}
