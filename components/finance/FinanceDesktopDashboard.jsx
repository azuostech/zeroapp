'use client';

import { useEffect, useState } from 'react';
import Card, { CardHeader } from '@/components/design-system/Card';
import ResumoBar from '@/components/design-system/ResumoBar';
import ChartWrapper from '@/components/charts/ChartWrapper';
import Valor from '@/components/ui/Valor';
import { PrivacyProvider } from '@/components/providers/PrivacyProvider';
import { formatBRL } from '@/src/modules/patrimony/domain/patrimony.money';
import { buildDesktopPilotView } from '@/src/modules/finance/application/finance-desktop-pilot-view';

async function apiRequest(path) {
  const res = await fetch(path, { cache: 'no-store' });
  const text = await res.text();
  const payload = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error(payload?.error || 'Erro na requisição');
  return payload;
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

    // Esse painel só aparece em telas desktop (quem o monta já faz isso via
    // .fz-desktop-only); só busca os dados quando a media query de fato bate,
    // pra não duplicar a chamada que o mobile já faz.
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

function Painel() {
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

      <div className="fz-desktop-grid">
        <Card>
          <CardHeader titulo="Minhas Finanças" data={`${new Date().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}`} />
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

/**
 * Dashboard financeiro (resumo + gráficos) do desktop. Extraído do piloto de
 * Finanças (Fase 4) pra virar o conteúdo principal do Início (Fase 5.5) —
 * /financas no desktop passou a ter só os formulários de construção da
 * planilha, sem esses cards.
 */
export default function FinanceDesktopDashboard() {
  return (
    <PrivacyProvider>
      <Painel />
    </PrivacyProvider>
  );
}
