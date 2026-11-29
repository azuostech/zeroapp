'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Card, { CardHeader } from '@/components/design-system/Card';
import ResumoBar from '@/components/design-system/ResumoBar';
import ChartWrapper from '@/components/charts/ChartWrapper';
import Valor from '@/components/ui/Valor';
import { PrivacyProvider } from '@/components/providers/PrivacyProvider';
import { formatBRL } from '@/src/modules/patrimony/domain/patrimony.money';
import { COMMUNITY_WHATSAPP_URL } from '@/src/lib/community/community-link';
import { buildDesktopPilotView } from '@/src/modules/finance/application/finance-desktop-pilot-view';
import FinanceDesktopEditor from '@/src/modules/finance/presentation/finance-desktop-editor';

const NAV_ITEMS = [
  { href: '/app', icon: 'home', label: 'Início' },
  { href: '/financas', icon: 'account_balance_wallet', label: 'Finanças' },
  { href: '/conteudo', icon: 'school', label: 'Educação' },
  { href: COMMUNITY_WHATSAPP_URL, icon: 'forum', label: 'Comunidade' },
  { href: '/jornada', icon: 'emoji_events', label: 'Jornada' },
  { href: '/perfil', icon: 'person', label: 'Você' }
];

async function apiRequest(path) {
  const res = await fetch(path, { cache: 'no-store' });
  const text = await res.text();
  const payload = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error(payload?.error || 'Erro na requisição');
  return payload;
}

function DesktopNav() {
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

function useAnnualSummary() {
  const [estado, setEstado] = useState({ status: 'loading', summary: null, erro: null });

  useEffect(() => {
    let ativo = true;
    let buscou = false;
    const ano = String(new Date().getFullYear());

    const buscar = () => {
      if (buscou) return;
      buscou = true;
      apiRequest(`/api/finance/year?year=${ano}`)
        .then((payload) => {
          if (ativo) setEstado({ status: 'ok', summary: payload?.summary || null, erro: null });
        })
        .catch((erro) => {
          if (ativo) setEstado({ status: 'erro', summary: null, erro: erro.message });
        });
    };

    // Este painel fica escondido via CSS em telas estreitas (ver
    // .fz-desktop-only em design-system.css); só busca os dados quando a
    // media query bater, pra não duplicar a chamada que o mobile já faz.
    const mq = window.matchMedia('(min-width: 1024px)');
    if (mq.matches) buscar();
    const aoMudar = (evento) => {
      if (evento.matches) buscar();
    };
    mq.addEventListener('change', aoMudar);

    return () => {
      ativo = false;
      mq.removeEventListener('change', aoMudar);
    };
  }, []);

  return estado;
}

function PainelFinanceiro() {
  const { status, summary, erro } = useAnnualSummary();

  if (status === 'loading') {
    return (
      <Card>
        <p style={{ color: 'var(--text2)', fontSize: 14, margin: 0 }}>Carregando seus dados financeiros…</p>
      </Card>
    );
  }

  if (status === 'erro' || !summary) {
    return (
      <Card>
        <p style={{ color: 'var(--text2)', fontSize: 14, margin: 0 }}>
          Não consegui carregar seus dados agora{erro ? `: ${erro}` : '.'} Tente de novo mais tarde.
        </p>
      </Card>
    );
  }

  const {
    anoAtual,
    rendaMes,
    saldoMes,
    blocosAlocacao,
    totalAlocado,
    dadosBarras,
    dadosEvolucao
  } = buildDesktopPilotView(summary);

  return (
    <>
      <div className="fz-desktop-resumo-sticky">
        <ResumoBar
          headline={
            saldoMes >= 0
              ? `Seu saldo deste mês é de ${formatBRL(saldoMes)}.`
              : `Seu saldo deste mês está negativo em ${formatBRL(Math.abs(saldoMes))}.`
          }
          sub={`Renda do mês: ${formatBRL(rendaMes)}`}
          label={`Saldo até ${new Date().toLocaleDateString('pt-BR')}`}
          value={saldoMes}
        />
      </div>

      <FinanceDesktopEditor />

      <div className="fz-desktop-grid">
        <Card>
          <CardHeader titulo="Meus 6 Blocos" data={`${new Date().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}`} />
          {totalAlocado > 0 ? (
            <ChartWrapper type="donut" data={blocosAlocacao} centerLabel="renda do mês" />
          ) : (
            <p style={{ color: 'var(--text2)', fontSize: 14 }}>Ainda não há lançamentos este mês.</p>
          )}
        </Card>

        <Card>
          <CardHeader titulo="Resumo do ano" data={anoAtual} />
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            <li style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
              <span style={{ fontSize: 14, color: 'var(--text2)' }}>Renda total</span>
              <Valor value={summary.totals.revenue} />
            </li>
            <li style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
              <span style={{ fontSize: 14, color: 'var(--text2)' }}>Total alocado</span>
              <Valor value={summary.totals.expenses} />
            </li>
            <li style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0' }}>
              <span style={{ fontSize: 14, color: 'var(--text2)' }}>Saldo do ano</span>
              <Valor value={summary.totals.balance} />
            </li>
          </ul>
        </Card>
      </div>

      <Card>
        <CardHeader titulo="Saldo por mês" data="Últimos 6 meses com lançamento" />
        <ChartWrapper type="bar" data={dadosBarras} />
      </Card>

      <Card hero>
        <CardHeader titulo="Evolução do saldo acumulado" data={`Desde janeiro de ${anoAtual}`} />
        <ChartWrapper type="line" data={dadosEvolucao} />
      </Card>
    </>
  );
}

export default function FinanceDesktopPilot() {
  return (
    <PrivacyProvider>
      <div className="fz-desktop-shell">
        <DesktopNav />
        <main className="fz-desktop-content">
          <PainelFinanceiro />
        </main>
      </div>
    </PrivacyProvider>
  );
}
