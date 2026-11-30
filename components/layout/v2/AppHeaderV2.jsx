'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { CoinsDisplay } from '@/components/gamification/CoinsDisplay';
import { fetchCurrentProfile, primeCurrentProfile } from '@/src/lib/client/profile-cache';

// Rótulos das telas internas — só pras que já existem hoje. Páginas que
// ainda não existem na v2 (Meu Mês, Patrimônio redesenhados etc.) ganham
// título próprio na Etapa C; até lá isto é só pro header não ficar vazio.
const ROUTE_TITLES = {
  '/financas': 'Finanças',
  '/financas/patrimonio': 'Patrimônio',
  '/financas/investimentos': 'Investimentos',
  '/conteudo': 'Educação',
  '/jornada': 'Conquistas',
  '/perfil': 'Perfil',
  '/mavf': 'Minha Vida',
  '/diagnostico-completo': 'Meu Diagnóstico'
};

function resolveTitle(pathname) {
  if (!pathname) return '';
  if (ROUTE_TITLES[pathname]) return ROUTE_TITLES[pathname];
  const match = Object.keys(ROUTE_TITLES).find((route) => pathname.startsWith(`${route}/`));
  return match ? ROUTE_TITLES[match] : '';
}

function getAvatarInitial(profile) {
  const base = profile?.full_name || profile?.email || '';
  return base.trim().charAt(0).toUpperCase() || 'U';
}

/**
 * Shell v2 (ver docs/plano-plataforma-e-shell-v2.md, Etapa B) — header fixo
 * no topo, batendo com as telas "Home"/"Perfil" do mockup de referência
 * (cores/fonte são as reais do projeto, só a estrutura bate com o mockup).
 *
 * Só aparece abaixo de 1024px: acima disso o shell desktop (Fase 4/5, com
 * o trilho lateral) continua mandando, igual hoje — essa largura não existe
 * no app nativo (Capacitor é sempre phone/tablet), então não há conflito
 * real, só uma salvaguarda pra quando alguém testa a v2 num navegador largo.
 *
 * Deriva variante/título da rota atual — nenhuma página precisa passar
 * props novas pra usar (B.5: "não edite as páginas"). title/subtitle/action
 * continuam aceitos como props pra quando a Etapa C passar a informá-los
 * explicitamente por tela.
 */
export default function AppHeaderV2({ initialProfile = null, title: titleProp, subtitle, backHref = '/app', action = null }) {
  const pathname = usePathname() || '';
  const isHome = pathname === '/app';
  const [profile, setProfile] = useState(initialProfile);

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        if (initialProfile) primeCurrentProfile(initialProfile);
        const next = initialProfile || (await fetchCurrentProfile());
        if (active && next) setProfile(next);
      } catch (_) {
        // mantém o perfil que já tinha — header não pode quebrar a tela
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [initialProfile]);

  const title = titleProp ?? resolveTitle(pathname);

  return (
    <header className="fz-header-v2">
      {isHome ? (
        <div className="fz-header-v2__home">
          <Link href="/app" className="fz-header-v2__wordmark" aria-label="Finanças do Zero">
            <span className="fz-header-v2__logo" aria-hidden="true">FZ</span>
            <span>FINANÇAS DO ZERO</span>
          </Link>
          <span className="fz-header-v2__home-actions">
            <CoinsDisplay size="sm" clickable={false} />
            <Link href="/perfil" className="fz-header-v2__avatar" aria-label="Abrir perfil">
              {getAvatarInitial(profile)}
            </Link>
          </span>
        </div>
      ) : (
        <div className="fz-header-v2__push">
          <Link href={backHref} className="fz-header-v2__back" aria-label="Voltar ao início">
            <span className="material-symbols-outlined" aria-hidden="true">chevron_left</span>
            Início
          </Link>
          <span className="fz-header-v2__titles">
            {title ? <span className="fz-header-v2__title">{title}</span> : null}
            {subtitle ? <span className="fz-header-v2__subtitle">{subtitle}</span> : null}
          </span>
          <span className="fz-header-v2__action">{action}</span>
        </div>
      )}

      <style jsx>{`
        .fz-header-v2 {
          display: none;
        }

        @media (max-width: 1023.98px) {
          .fz-header-v2 {
            display: block;
            position: sticky;
            top: 0;
            z-index: 140;
            background: var(--bg);
            border-bottom: 1px solid var(--border);
            padding-top: var(--safe-top);
          }

          .fz-header-v2__home,
          .fz-header-v2__push {
            min-height: 52px;
            padding: 0 16px;
          }

          .fz-header-v2__home {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
          }

          .fz-header-v2__wordmark {
            display: inline-flex;
            align-items: center;
            gap: 10px;
            text-decoration: none;
            color: var(--text);
            min-width: 0;
          }

          .fz-header-v2__logo {
            flex-shrink: 0;
            width: 30px;
            height: 30px;
            border-radius: 7px;
            background: var(--green);
            color: #06220f;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            font-family: var(--font-display);
            font-weight: 800;
            font-size: 12px;
          }

          .fz-header-v2__wordmark > span:last-child {
            font-family: var(--font-display);
            font-weight: 800;
            font-size: 13px;
            letter-spacing: 1.6px;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }

          .fz-header-v2__home-actions {
            flex-shrink: 0;
            display: inline-flex;
            align-items: center;
            gap: 10px;
          }

          .fz-header-v2__avatar {
            width: 36px;
            height: 36px;
            flex-shrink: 0;
            border-radius: 50%;
            background: var(--green-dim);
            border: 1px solid var(--green-mid);
            color: var(--green-dark);
            display: inline-flex;
            align-items: center;
            justify-content: center;
            font-size: 13px;
            font-weight: 700;
            text-decoration: none;
          }

          .fz-header-v2__push {
            display: grid;
            grid-template-columns: 1fr auto 1fr;
            align-items: center;
            gap: 8px;
          }

          .fz-header-v2__back {
            justify-self: start;
            display: inline-flex;
            align-items: center;
            gap: 2px;
            min-height: 44px;
            padding: 0 4px;
            color: var(--green-dark);
            text-decoration: none;
            font-size: 15px;
            font-weight: 600;
          }

          .fz-header-v2__titles {
            justify-self: center;
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 1px;
            min-width: 0;
          }

          .fz-header-v2__title {
            font-family: var(--font-display);
            font-size: 16px;
            font-weight: 700;
            color: var(--text);
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }

          .fz-header-v2__subtitle {
            font-size: 11px;
            color: var(--text2);
          }

          .fz-header-v2__action {
            justify-self: end;
            display: inline-flex;
            align-items: center;
          }
        }
      `}</style>
    </header>
  );
}
