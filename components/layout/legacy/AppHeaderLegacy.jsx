'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { CoinsDisplay } from '@/components/gamification/CoinsDisplay';
import { TierDisplay } from '@/components/gamification/TierDisplay';
import { hasStudentAccess } from '@/src/modules/profile/domain/access';
import { clearCurrentProfileCache, fetchCurrentProfile, primeCurrentProfile } from '@/src/lib/client/profile-cache';
import { clearZeroAppClientStorage } from '@/src/lib/security/client-storage';

function getAvatarInitial(profile) {
  const base = profile?.full_name || profile?.email || '';
  return base.trim().charAt(0).toUpperCase() || 'U';
}

function toTitleCase(value) {
  const text = String(value || '').trim();
  if (!text) return '';
  const lower = text.toLocaleLowerCase('pt-BR');
  return lower.charAt(0).toLocaleUpperCase('pt-BR') + lower.slice(1);
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

function getFirstName(profile) {
  const fullName = String(profile?.full_name || '').trim();
  if (fullName) {
    const [first] = fullName.split(/\s+/);
    return toTitleCase(first);
  }

  const email = String(profile?.email || '').trim();
  if (email.includes('@')) {
    const [local] = email.split('@');
    return toTitleCase(local.replace(/[._-]+/g, ' ')).split(' ')[0] || 'Você';
  }

  return 'Você';
}

export default function AppHeaderLegacy({ initialProfile = null }) {
  const router = useRouter();
  const [profile, setProfile] = useState(initialProfile);
  const [theme, setTheme] = useState('light');
  const [faseProgress, setFaseProgress] = useState(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    const readTheme = () => {
      return 'light';
    };

    const syncTheme = () => {
      const nextTheme = readTheme();
      setTheme((prevTheme) => (prevTheme === nextTheme ? prevTheme : nextTheme));

      // Evita loop com MutationObserver ao reescrever o mesmo valor.
      if (document.documentElement.getAttribute('data-theme') !== nextTheme) {
        document.documentElement.setAttribute('data-theme', nextTheme);
      }
    };
    syncTheme();

    const observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    window.addEventListener('storage', syncTheme);

    return () => {
      observer.disconnect();
      window.removeEventListener('storage', syncTheme);
    };
  }, []);

  useEffect(() => {
    let active = true;

    const loadHeaderData = async () => {
      try {
        if (initialProfile) primeCurrentProfile(initialProfile);
        const [resolvedProfile, historyRes] = await Promise.all([
          initialProfile ? Promise.resolve(initialProfile) : fetchCurrentProfile(),
          fetch('/api/coins/history?limit=1', { cache: 'no-store' })
        ]);

        if (active && resolvedProfile) setProfile(resolvedProfile);

        if (historyRes.ok) {
          const historyPayload = await historyRes.json().catch(() => ({}));
          if (active) {
            const fase = historyPayload?.fase_atual;
            const proxima = historyPayload?.proxima_fase;
            if (fase) {
              setFaseProgress({
                emoji: fase.emoji || '🔥',
                progressoPct: Number(fase.progresso_pct || 0),
                coinsParaProxima: Number(fase.coins_para_proxima || 0),
                nextName: proxima?.nome || null
              });
            }
          }
        }
      } catch (_) {
        // Silent fallback: keep header functional even if profile/coins fail.
      }
    };

    loadHeaderData();

    const handleCoinsUpdated = () => {
      loadHeaderData();
    };
    window.addEventListener('zero:coins-updated', handleCoinsUpdated);

    return () => {
      active = false;
      window.removeEventListener('zero:coins-updated', handleCoinsUpdated);
    };
  }, [initialProfile]);

  const avatarInitial = useMemo(() => getAvatarInitial(profile), [profile]);
  const displayName = profile?.full_name || profile?.email || 'Usuário';
  const shortName = displayName.split(' ')[0] || displayName;
  const firstName = useMemo(() => getFirstName(profile), [profile]);
  const greeting = useMemo(() => getGreeting(), []);
  const profileTier = String(profile?.tier || 'DESPERTAR').toUpperCase();
  const tierClass = `tier-${profileTier.toLowerCase()}`;
  const logoSrc = theme === 'light' ? '/logo-zeroapp-light.png' : '/logo-zeroapp-dark.png';
  const canUseStudentAreas = hasStudentAccess(profile);
  const journeyShortcutHref = canUseStudentAreas ? '/jornada' : '/app';

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);

    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      clearCurrentProfileCache();
      clearZeroAppClientStorage();
      router.replace('/');
      router.refresh();
    }
  };

  return (
    <header className="app-header">
      <div className="header-content">
        <Link href="/app" className="header-logo" aria-label="Ir para início do app">
          <Image src={logoSrc} alt="Logo Finanças do Zero" width={36} height={36} priority className="header-logo-img" />
          <span className="header-logo-text">{firstName}</span>
        </Link>

        <span className="header-greeting">
          {greeting}, {firstName}
        </span>

        <div className="header-actions">
          <Link href={journeyShortcutHref} className="jornada-shortcut-link" aria-label="Abrir jornada (tier)">
            <TierDisplay size="sm" showName={false} tier={profile?.tier || 'DESPERTAR'} />
          </Link>
          <Link href={journeyShortcutHref} className="jornada-shortcut-link" aria-label="Abrir jornada (coins)">
            <CoinsDisplay size="sm" className="header-coins" clickable={false} />
          </Link>

          <span className="user-name" title={displayName}>
            {shortName}
          </span>

          <Link href="/perfil" className={`user-avatar avatar ${tierClass}`} title={displayName} aria-label={`Abrir perfil de ${displayName}`}>
            {avatarInitial}
          </Link>

          <button type="button" className="logout-btn" onClick={handleLogout} disabled={isLoggingOut} aria-label="Sair da conta">
            {isLoggingOut ? '...' : 'Sair'}
          </button>
        </div>
      </div>

      {faseProgress ? (
        <div className="fase-progress-mobile">
          <span className="fase-progress-emoji">{faseProgress.emoji}</span>
          <div className="fase-progress-track progress-track">
            <div className="fase-progress-fill progress-fill" style={{ width: `${Math.max(0, Math.min(100, faseProgress.progressoPct))}%` }} />
          </div>
          <span className="fase-progress-label">
            {faseProgress.coinsParaProxima > 0 && faseProgress.nextName
              ? `${faseProgress.coinsParaProxima} 🪙 para ${faseProgress.nextName}`
              : 'Fase máxima'}
          </span>
        </div>
      ) : null}

      <style jsx>{`
        .app-header {
          --app-safe-top: env(safe-area-inset-top, 0px);
          position: sticky;
          top: 0;
          z-index: 140;
          padding-top: var(--app-safe-top);
          background: var(--bg-header);
          border-bottom: 1px solid rgba(255, 255, 255, 0.35);
          box-shadow: var(--shadow-green);
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
        }

        @media (display-mode: standalone) {
          .app-header {
            --app-safe-top: max(env(safe-area-inset-top, 0px), 24px);
          }
        }

        .header-content {
          width: 100%;
          max-width: 1100px;
          min-width: 0;
          margin: 0 auto;
          padding: 14px 16px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
        }

        :global(.header-logo) {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          text-decoration: none;
        }

        :global(.header-logo-img) {
          border-radius: 10px;
        }

        .header-logo-text {
          font-family: var(--font-display);
          font-size: 18px;
          font-weight: 800;
          letter-spacing: 0.8px;
          color: var(--text-on-green);
        }

        .header-greeting {
          display: none;
        }

        .header-actions {
          display: flex;
          align-items: center;
          gap: 10px;
          min-width: 0;
        }

        :global(.header-coins) {
          flex-shrink: 0;
          background: rgba(255, 255, 255, 0.2);
          border-color: rgba(255, 255, 255, 0.35);
          color: var(--text-on-green);
        }

        :global(.jornada-shortcut-link) {
          display: inline-flex;
          align-items: center;
          text-decoration: none;
          border-radius: 999px;
        }

        :global(.jornada-shortcut-link:focus-visible) {
          outline: 2px solid var(--text-on-green);
          outline-offset: 2px;
        }

        :global(.jornada-shortcut-link .badge) {
          background: rgba(255, 255, 255, 0.2);
          border-color: rgba(255, 255, 255, 0.35);
          color: var(--text-on-green);
        }

        .user-name {
          font-family: var(--font-display);
          font-weight: 800;
          font-size: 14px;
          color: var(--text-on-green);
          max-width: 92px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .user-avatar {
          width: 36px;
          height: 36px;
          background: rgba(255, 255, 255, 0.25);
          border: 2px solid rgba(255, 255, 255, 0.5);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 13px;
          font-weight: 700;
          color: var(--text-on-green);
          text-transform: uppercase;
          text-decoration: none;
          transition: transform 0.2s ease, border-color 0.2s ease;
        }

        .user-avatar:hover {
          transform: translateY(-1px);
        }

        .user-avatar:focus-visible {
          outline: 2px solid var(--text-on-green);
          outline-offset: 2px;
        }

        .logout-btn {
          border: 1px solid rgba(255, 255, 255, 0.35);
          border-radius: var(--radius-full);
          background: rgba(255, 255, 255, 0.2);
          color: var(--text-on-green);
          min-height: 36px;
          padding: 0 12px;
          font-size: 12px;
          font-weight: 800;
          cursor: pointer;
          transition: var(--transition);
        }

        .logout-btn:hover {
          border-color: rgba(255, 255, 255, 0.65);
          color: var(--text-on-green);
          background: rgba(255, 255, 255, 0.28);
        }

        .logout-btn:disabled {
          opacity: 0.6;
          cursor: default;
        }

        .logout-btn:focus-visible {
          outline: 2px solid var(--text-on-green);
          outline-offset: 2px;
        }

        .tier-despertar {
          border-color: rgba(255, 255, 255, 0.5);
        }

        .tier-movimento {
          border-color: rgba(255, 255, 255, 0.5);
        }

        .tier-aceleracao {
          border-color: rgba(255, 255, 255, 0.5);
        }

        .tier-autogoverno {
          border-color: rgba(255, 255, 255, 0.5);
        }

        .fase-progress-mobile {
          display: none;
        }

        @media (max-width: 768px) {
          .header-content {
            padding-top: 10px;
            padding-bottom: 10px;
            padding-right: max(12px, env(safe-area-inset-right));
            padding-left: max(12px, env(safe-area-inset-left));
          }

          .header-actions {
            gap: 6px;
          }

          .fase-progress-mobile {
            display: flex;
            align-items: center;
            gap: 8px;
            padding: 0 16px 10px;
          }

          .fase-progress-emoji {
            font-size: 14px;
            line-height: 1;
          }

          .fase-progress-track {
            flex: 1;
            height: 6px;
          }

          .fase-progress-fill {
            background: var(--text-on-green);
          }

          .fase-progress-label {
            font-size: 10px;
            color: rgba(255, 255, 255, 0.75);
            white-space: nowrap;
          }

          .user-name {
            display: none;
          }

          .logout-btn {
            width: 36px;
            padding: 0;
            font-size: 0;
          }

          .logout-btn::before {
            content: '⎋';
            font-size: 16px;
          }
        }

        /* Fase 5.5: o mockup de referência não tem barra verde no desktop —
           reaproveitamos o mesmo AppHeader (perfil/coins/tier/logout
           continuam funcionando, nada de lógica nova) só com uma pele clara
           em vez da verde. O logo FZ some aqui porque o trilho lateral
           (DesktopNav) já mostra um — dois logos lado a lado destoava do
           mockup. No lugar dele entra a saudação (como no mockup); à
           direita fica só coins + avatar (nome e "Sair" viram só ícone,
           compactos, pra bater com o mockup sem perder a função de sair). */
        @media (min-width: 1024px) {
          .app-header {
            background: transparent;
            border-bottom: none;
            box-shadow: none;
            backdrop-filter: none;
            -webkit-backdrop-filter: none;
          }

          :global(.header-logo) {
            display: none;
          }

          .header-greeting {
            display: block;
            font-family: var(--font-display);
            font-size: 18px;
            font-weight: 800;
            color: var(--text);
          }

          .user-name {
            display: none;
          }

          :global(.header-coins) {
            background: var(--green-dim);
            border-color: var(--green-mid);
            color: var(--green-dark);
          }

          :global(.jornada-shortcut-link .badge) {
            background: var(--green-dim);
            border-color: var(--green-mid);
            color: var(--green-dark);
          }

          .user-avatar {
            background: var(--green-dim);
            border-color: var(--green-mid);
            color: var(--green-dark);
          }

          .logout-btn {
            width: 36px;
            padding: 0;
            font-size: 0;
            background: var(--bg-card);
            border-color: var(--border);
            color: var(--text);
          }

          .logout-btn::before {
            content: '⎋';
            font-size: 16px;
          }

          .logout-btn:hover {
            background: var(--bg-section);
            border-color: var(--border-strong);
            color: var(--text);
          }
        }
      `}</style>
    </header>
  );
}
