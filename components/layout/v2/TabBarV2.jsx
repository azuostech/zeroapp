'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

// Só as 3 abas fixas da spec (confirmado com o Jackson em 30/11/2026) —
// Finanças e Minha Jornada saem da barra na v2, viram acesso só por card na
// Home (Etapa C). Ícones Material Symbols Outlined, consistentes com
// BottomNav (legado) e DesktopNav — não lucide-react, que é dependência do
// projeto mas só usada em telas de mídia.
const TABS = [
  { href: '/app', icon: 'home', label: 'Início' },
  { href: '/conteudo', icon: 'school', label: 'Educação' },
  { href: '/jornada', icon: 'emoji_events', label: 'Conquistas' }
];

function isTabActive(pathname, href) {
  if (href === '/app') return pathname === '/app' || pathname === '/';
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Shell v2 (ver docs/plano-plataforma-e-shell-v2.md, Etapa B) — tab bar
 * fixa na base, batendo com a tela "TabBar" do mockup de referência (cores
 * reais do projeto, não as do mockup). Só aparece abaixo de 1024px, mesma
 * razão do AppHeaderV2: acima disso o trilho lateral do shell desktop
 * continua mandando.
 */
export default function TabBarV2() {
  const pathname = usePathname() || '';

  return (
    <nav className="fz-tabbar-v2" aria-label="Navegação principal">
      {TABS.map((tab) => {
        const active = isTabActive(pathname, tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={`fz-tabbar-v2__item ${active ? 'is-active' : ''}`}
            aria-current={active ? 'page' : undefined}
          >
            <span className="material-symbols-outlined" aria-hidden="true">{tab.icon}</span>
            <span>{tab.label}</span>
          </Link>
        );
      })}

      <style jsx>{`
        .fz-tabbar-v2 {
          display: none;
        }

        @media (max-width: 1023.98px) {
          .fz-tabbar-v2 {
            display: flex;
            position: fixed;
            left: 0;
            right: 0;
            bottom: 0;
            z-index: 180;
            height: calc(64px + var(--safe-bottom));
            padding-bottom: var(--safe-bottom);
            background: var(--bg-card);
            border-top: 1px solid var(--border);
          }

          .fz-tabbar-v2__item {
            flex: 1;
            min-width: 0;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 2px;
            color: var(--text2);
            text-decoration: none;
          }

          .fz-tabbar-v2__item .material-symbols-outlined {
            font-size: 24px;
          }

          .fz-tabbar-v2__item span:last-child {
            font-size: 11px;
            font-weight: 600;
          }

          .fz-tabbar-v2__item.is-active {
            color: var(--green-dark);
          }
        }
      `}</style>
    </nav>
  );
}
