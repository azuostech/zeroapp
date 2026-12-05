'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { COMMUNITY_WHATSAPP_URL } from '@/src/lib/community/community-link';

// Etapa D — menu reorganizado em grupos (Jackson pediu: "Finanças > Minhas
// Finanças / Investimentos / Patrimônio" e "Minha Vida > Jornada / Meu
// Diagnóstico"). "Jornada" aqui é o /mavf (mesmo nome que o BottomNav legado
// já usa pra essa tela, "Minha Jornada"); o antigo item solto "Jornada" que
// apontava pra /jornada foi renomeado pra "Conquistas", que é o nome real
// dessa tela (h1 "Conquistas 🏆", ZeroCoins/fases/medalhas) — só estava
// rotulado errado antes.
const NAV_ITEMS = [
  { href: '/app', icon: 'home', label: 'Início' },
  {
    key: 'financas',
    icon: 'account_balance_wallet',
    label: 'Finanças',
    children: [
      { href: '/financas', icon: 'calendar_month', label: 'Minhas Finanças' },
      { href: '/financas/investimentos', icon: 'trending_up', label: 'Investimentos' },
      { href: '/financas/patrimonio', icon: 'account_balance', label: 'Patrimônio' }
    ]
  },
  { href: '/conteudo', icon: 'school', label: 'Educação' },
  { href: COMMUNITY_WHATSAPP_URL, icon: 'forum', label: 'Comunidade' },
  {
    key: 'minha-vida',
    icon: 'spa',
    label: 'Minha Vida',
    children: [
      { href: '/mavf', icon: 'route', label: 'Jornada' },
      { href: '/diagnostico-completo', icon: 'assignment', label: 'Meu Diagnóstico' }
    ]
  },
  { href: '/jornada', icon: 'emoji_events', label: 'Conquistas' }
];

const BOTTOM_ITEM = { href: '/perfil', icon: 'person', label: 'Você' };

function groupHasActiveChild(group, pathname) {
  return group.children.some((child) => pathname === child.href);
}

function activeGroupKeys(pathname) {
  return NAV_ITEMS.filter((item) => item.children && groupHasActiveChild(item, pathname)).map((item) => item.key);
}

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

function NavGroup({ group, pathname, isOpen, onToggle }) {
  const isActive = groupHasActiveChild(group, pathname);
  return (
    <div className="fz-desktop-nav__group">
      <button
        type="button"
        className={`fz-desktop-nav__item fz-desktop-nav__group-toggle ${isActive ? 'fz-desktop-nav__group-toggle--active' : ''}`.trim()}
        aria-expanded={isOpen}
        aria-controls={`fz-desktop-nav-group-${group.key}`}
        onClick={() => onToggle(group.key)}
      >
        <span className="material-symbols-outlined" aria-hidden="true">{group.icon}</span>
        <span>{group.label}</span>
        <span className="material-symbols-outlined fz-desktop-nav__group-chevron" aria-hidden="true">
          {isOpen ? 'expand_less' : 'expand_more'}
        </span>
      </button>
      {isOpen ? (
        <div id={`fz-desktop-nav-group-${group.key}`} className="fz-desktop-nav__group-children">
          {group.children.map((child) => (
            <NavLink key={child.href} item={child} isActive={pathname === child.href} extraClassName="fz-desktop-nav__item--child" />
          ))}
        </div>
      ) : null}
    </div>
  );
}

/**
 * Trilho de navegação lateral mostrado só em telas desktop (≥1024px, via
 * CSS em styles/design-system.css). Substitui o BottomNav nessa largura;
 * no mobile o BottomNav continua como sempre foi. "Você" fica separado no
 * final da coluna (como no mockup), não junto dos outros itens.
 *
 * "Finanças" e "Minha Vida" são grupos recolhíveis: o clique abre/fecha o
 * submenu (não navegam direto, já que o próprio nome do grupo não é mais
 * uma tela específica). O grupo cujo submenu contém a rota atual abre
 * automaticamente; fora isso, o estado de aberto/fechado é só local
 * (não precisa persistir entre navegações).
 */
export default function DesktopNav() {
  const pathname = usePathname();
  const [openGroups, setOpenGroups] = useState(() => new Set(activeGroupKeys(pathname)));

  useEffect(() => {
    const active = activeGroupKeys(pathname);
    if (!active.length) return;
    setOpenGroups((prev) => new Set([...prev, ...active]));
  }, [pathname]);

  function toggleGroup(key) {
    setOpenGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  return (
    <nav className="fz-desktop-nav" aria-label="Navegação principal">
      <div className="fz-desktop-nav__logo" aria-hidden="true">FZ</div>
      {NAV_ITEMS.map((item) =>
        item.children ? (
          <NavGroup key={item.key} group={item} pathname={pathname} isOpen={openGroups.has(item.key)} onToggle={toggleGroup} />
        ) : (
          <NavLink key={item.href} item={item} isActive={pathname === item.href} />
        )
      )}
      <NavLink item={BOTTOM_ITEM} isActive={pathname === BOTTOM_ITEM.href} extraClassName="fz-desktop-nav__item--bottom" />
    </nav>
  );
}
