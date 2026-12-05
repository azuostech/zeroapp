'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { COMMUNITY_WHATSAPP_URL } from '@/src/lib/community/community-link';

const NAV_ITEMS = [
  { href: '/app', icon: 'home', label: 'Início' },
  { href: '/financas', icon: 'account_balance_wallet', label: 'Finanças' },
  { href: '/financas/patrimonio', icon: 'account_balance', label: 'Patrimônio' },
  { href: '/conteudo', icon: 'school', label: 'Educação' },
  { href: COMMUNITY_WHATSAPP_URL, icon: 'forum', label: 'Comunidade' },
  { href: '/diagnostico-completo', icon: 'assignment', label: 'Meu Diagnóstico' },
  { href: '/jornada', icon: 'emoji_events', label: 'Jornada' },
  { href: '/mavf', icon: 'spa', label: 'Minha Vida' }
];

const BOTTOM_ITEM = { href: '/perfil', icon: 'person', label: 'Você' };

function NavLink({ item, isActive, extraClassName = '' }) {
  const isExternal = /^https?:\/\//i.test(item.href);
  return (
    <Link
      href={item.href}
      className={`fz-desktop-nav__item ${extraClassName}`.trim()}
      aria-current={isActive ? 'page' : undefined}
      target={isExternal ? '_blank' : undefined}
      rel={isExternal ? 'noreferrer' : undefined}
    >
      <span className="material-symbols-outlined" aria-hidden="true">{item.icon}</span>
      <span>{item.label}</span>
    </Link>
  );
}

/**
 * Trilho de navegação lateral mostrado só em telas desktop (≥1024px, via
 * CSS em styles/design-system.css). Substitui o BottomNav nessa largura;
 * no mobile o BottomNav continua como sempre foi. "Você" fica separado no
 * final da coluna (como no mockup), não junto dos outros itens.
 */
export default function DesktopNav() {
  const pathname = usePathname();
  return (
    <nav className="fz-desktop-nav" aria-label="Navegação principal">
      <div className="fz-desktop-nav__logo" aria-hidden="true">FZ</div>
      {NAV_ITEMS.map((item) => (
        <NavLink key={item.href} item={item} isActive={pathname === item.href} />
      ))}
      <NavLink item={BOTTOM_ITEM} isActive={pathname === BOTTOM_ITEM.href} extraClassName="fz-desktop-nav__item--bottom" />
    </nav>
  );
}
