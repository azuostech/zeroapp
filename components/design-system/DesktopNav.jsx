'use client';

import { useEffect, useRef, useState } from 'react';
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
//
// O submenu é um flyout que abre pro lado (modelo que Jackson mandou de
// referência, do app da B3: ícone na coluna estreita + painel com os itens
// aparecendo por cima do conteúdo, não empurrando o resto do menu pra
// baixo). Só um flyout fica aberto por vez; fecha ao clicar fora, ao
// apertar Esc ou ao navegar.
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
      <span className="fz-desktop-nav__item-label">{item.label}</span>
    </Link>
  );
}

function NavGroup({ group, pathname, isOpen, onToggle, onClose }) {
  const containerRef = useRef(null);
  const isActive = groupHasActiveChild(group, pathname);

  useEffect(() => {
    if (!isOpen) return undefined;

    function handlePointerDown(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) onClose();
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') onClose();
    }

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  return (
    <div className="fz-desktop-nav__group" ref={containerRef}>
      <button
        type="button"
        className={`fz-desktop-nav__item fz-desktop-nav__group-toggle ${isActive ? 'fz-desktop-nav__group-toggle--active' : ''}`.trim()}
        aria-haspopup="true"
        aria-expanded={isOpen}
        onClick={() => onToggle(group.key)}
      >
        <span className="material-symbols-outlined" aria-hidden="true">{group.icon}</span>
        <span className="fz-desktop-nav__item-label">{group.label}</span>
        <span className="material-symbols-outlined fz-desktop-nav__group-chevron" aria-hidden="true">chevron_right</span>
      </button>
      {isOpen ? (
        <div className="fz-desktop-nav__flyout" role="menu">
          {group.children.map((child) => (
            <Link
              key={child.href}
              href={child.href}
              role="menuitem"
              onClick={onClose}
              className={`fz-desktop-nav__flyout-item ${pathname === child.href ? 'fz-desktop-nav__flyout-item--active' : ''}`.trim()}
            >
              <span className="material-symbols-outlined" aria-hidden="true">{child.icon}</span>
              <span>{child.label}</span>
            </Link>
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
 * "Finanças" e "Minha Vida" abrem um flyout (painel) pro lado ao clicar,
 * em vez de empurrar os outros itens do menu pra baixo. Só um flyout fica
 * aberto por vez, e ele fecha sozinho ao trocar de rota.
 */
export default function DesktopNav() {
  const pathname = usePathname();
  const [openGroupKey, setOpenGroupKey] = useState(null);

  useEffect(() => {
    setOpenGroupKey(null);
  }, [pathname]);

  function toggleGroup(key) {
    setOpenGroupKey((prev) => (prev === key ? null : key));
  }

  function closeGroup() {
    setOpenGroupKey(null);
  }

  return (
    <nav className="fz-desktop-nav" aria-label="Navegação principal">
      <div className="fz-desktop-nav__logo" aria-hidden="true">FZ</div>
      {NAV_ITEMS.map((item) =>
        item.children ? (
          <NavGroup
            key={item.key}
            group={item}
            pathname={pathname}
            isOpen={openGroupKey === item.key}
            onToggle={toggleGroup}
            onClose={closeGroup}
          />
        ) : (
          <NavLink key={item.href} item={item} isActive={pathname === item.href} />
        )
      )}
      <NavLink item={BOTTOM_ITEM} isActive={pathname === BOTTOM_ITEM.href} extraClassName="fz-desktop-nav__item--bottom" />
    </nav>
  );
}
