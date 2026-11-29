'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { COMMUNITY_WHATSAPP_URL } from '@/src/lib/community/community-link';

const NAV_ITEMS = [
  { href: '/app', icon: 'home', label: 'Início' },
  { href: '/financas', icon: 'account_balance_wallet', label: 'Finanças' },
  { href: '/conteudo', icon: 'school', label: 'Educação' },
  { href: COMMUNITY_WHATSAPP_URL, icon: 'forum', label: 'Comunidade' },
  { href: '/jornada', icon: 'emoji_events', label: 'Jornada' },
  { href: '/perfil', icon: 'person', label: 'Você' }
];

/**
 * Trilho de navegação lateral mostrado só em telas desktop (≥1024px, via
 * CSS em styles/design-system.css). Substitui o BottomNav nessa largura;
 * no mobile o BottomNav continua como sempre foi.
 */
export default function DesktopNav() {
  const pathname = usePathname();
  return (
    <nav className="fz-desktop-nav" aria-label="Navegação principal">
      <div className="fz-desktop-nav__logo" aria-hidden="true">FZ</div>
      {NAV_ITEMS.map((item) => {
        const isActive = pathname === item.href;
        const isExternal = /^https?:\/\//i.test(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className="fz-desktop-nav__item"
            aria-current={isActive ? 'page' : undefined}
            target={isExternal ? '_blank' : undefined}
            rel={isExternal ? 'noreferrer' : undefined}
          >
            <span className="material-symbols-outlined" aria-hidden="true">{item.icon}</span>
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
