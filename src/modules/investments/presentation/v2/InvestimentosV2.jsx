'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { useInvestments } from '../useInvestments';
import SourceBadge from '../SourceBadge';
import { formatBRL, formatCompactBRL } from '@/src/modules/patrimony/domain/patrimony.money';
import { summarizePolicy } from '../../domain/investments.policy';
import { positionReturn } from '../../domain/investments.valuation';
import { TEXTS } from '../../domain/investments.constants';

const MONTH = new Intl.DateTimeFormat('pt-BR', { month: 'long' });
const marketMethods = new Set(['b3_quote', 'tesouro_price', 'cvm_quota', 'fx_ptax']);
const signedBRL = (value) => `${Number(value) >= 0 ? '+' : '−'}${formatBRL(Math.abs(Number(value || 0)))}`;

function groupByGoal(positions, goals) {
  const map = new Map();
  for (const position of positions) {
    const goal = goals.find((item) => item.id === position.goal_id);
    const key = goal?.id || 'sem-objetivo';
    if (!map.has(key)) map.set(key, { key, label: goal?.name || 'Sem objetivo', positions: [], total: 0 });
    const group = map.get(key);
    group.positions.push(position);
    group.total += Number(position.current_value || 0);
  }
  return [...map.values()].sort((a, b) => b.total - a.total);
}

export default function InvestimentosV2() {
  const overview = useInvestments('/api/investments/overview');
  const reserve = useInvestments('/api/investments/reserve');
  const positionsQuery = useInvestments('/api/investments/positions');
  const goalsQuery = useInvestments('/api/investments/goals');
  const policyQuery = useInvestments('/api/investments/policy');

  const loading = overview.loading || reserve.loading || positionsQuery.loading || goalsQuery.loading || policyQuery.loading;
  const error = overview.error || reserve.error || positionsQuery.error || goalsQuery.error || policyQuery.error;

  const activePositions = useMemo(
    () => (positionsQuery.data || []).filter((item) => item.status !== 'encerrada'),
    [positionsQuery.data]
  );
  const goalGroups = useMemo(() => groupByGoal(activePositions, goalsQuery.data || []), [activePositions, goalsQuery.data]);

  if (loading) {
    return (
      <div className="iv2-state">
        <span className="iv2-state-icon">⏳</span>
        <p>Carregando investimentos...</p>
        <style jsx>{`
          .iv2-state { display: grid; justify-items: center; gap: 10px; padding: 48px 16px; color: var(--muted); text-align: center; }
          .iv2-state-icon { font-size: 32px; }
        `}</style>
      </div>
    );
  }

  if (error) {
    return (
      <div className="iv2-state">
        <p>{error}</p>
        <style jsx>{`.iv2-state { padding: 48px 16px; color: var(--muted); text-align: center; }`}</style>
      </div>
    );
  }

  const data = overview.data;
  const monthName = MONTH.format(new Date());

  if (!data.positionCount) {
    return (
      <div className="iv2">
        <section className="iv2-card iv2-card--center">
          <h2>Comece pela sua Reserva de Liquidez</h2>
          <p className="iv2-muted">{TEXTS.whyLiquidity}</p>
          <div className="iv2-button-row">
            <Link className="iv2-button" href="/financas/investimentos/carteira?new=1">Adicionar investimento</Link>
            <Link className="iv2-button iv2-button--secondary" href="/financas/investimentos/importar">Importar da B3</Link>
          </div>
        </section>
        <style jsx>{`
          .iv2 { display: grid; gap: 16px; }
          .iv2-card { border: 1px solid var(--border); border-radius: 16px; background: var(--bg2); padding: 20px; display: grid; gap: 12px; }
          .iv2-card--center { justify-items: center; text-align: center; }
          .iv2-card--center h2 { margin: 0; font-size: 17px; }
          .iv2-muted { margin: 0; color: var(--muted); font-size: 13px; line-height: 1.5; }
          .iv2-button-row { display: flex; gap: 10px; flex-wrap: wrap; justify-content: center; }
          .iv2-button { min-height: 44px; padding: 0 16px; border-radius: 10px; background: var(--green); color: var(--bg); border: 1px solid var(--green); font-size: 13px; font-weight: 700; display: inline-flex; align-items: center; text-decoration: none; }
          .iv2-button--secondary { background: transparent; color: var(--text); border-color: var(--border); }
        `}</style>
      </div>
    );
  }

  const reserveData = reserve.data;
  const policyResults = policyQuery.data?.results || [];
  const policyScore = summarizePolicy(policyResults);
  const expensiveDebtAlert = data.alerts.all.find((item) => item.type === 'expensive_debt');
  const otherAlerts = data.alerts.all.filter((item) => item.type !== 'expensive_debt').slice(0, 3);

  return (
    <div className="iv2">
      <section className="iv2-hero">
        <span className="iv2-eyebrow">TOTAL INVESTIDO</span>
        <strong className="iv2-mono iv2-money">{formatBRL(data.total)}</strong>
        {data.month ? (
          <span className="iv2-sub"><span className="iv2-mono iv2-positive">{signedBRL(data.month.abs)}</span> de rendimento em {monthName}</span>
        ) : (
          <span className="iv2-sub iv2-muted">rendimento disponível a partir do próximo mês</span>
        )}
      </section>

      <section className="iv2-card">
        <div className="iv2-card-top">
          <span className="iv2-card-title">Reserva de Liquidez</span>
          <span className="iv2-muted">meta: {reserveData.settings?.reserve_target_months || 6} meses</span>
        </div>
        {reserveData.target ? (
          <>
            <div className="iv2-reserve-values">
              <span className="iv2-mono iv2-reserve-current">{formatBRL(reserveData.total)}</span>
              <span className="iv2-mono iv2-muted">de {formatBRL(reserveData.target)}</span>
            </div>
            <div className="iv2-bar"><span style={{ width: `${Math.min(100, reserveData.pct || 0)}%` }} /></div>
            <p className="iv2-reserve-caption">
              {reserveData.monthsLabel ? `${reserveData.monthsLabel} meses de custo de vida` : ''}
              {reserveData.monthsToGoalLabel ? ` · previsão de completar em ${reserveData.monthsToGoalLabel}` : ''}
            </p>
          </>
        ) : (
          <>
            <strong className="iv2-mono iv2-reserve-current">{formatBRL(reserveData.total)}</strong>
            <Link className="iv2-link" href="/financas/investimentos/reserva">Informe seu custo de vida pra ver sua meta →</Link>
          </>
        )}
      </section>

      {expensiveDebtAlert ? (
        <Link href="/jackson-ia" className="iv2-alert-debt">
          <span className="iv2-alert-debt-icon" aria-hidden="true">!</span>
          <span className="iv2-alert-debt-body">
            <strong>{expensiveDebtAlert.title}</strong>
            <span>{expensiveDebtAlert.text}</span>
          </span>
        </Link>
      ) : null}

      {otherAlerts.length ? (
        <section className="iv2-alerts">
          {otherAlerts.map((alert, index) => (
            <Link key={`${alert.type}-${index}`} href={alert.href} className={`iv2-alert ${alert.severity === 'red' ? 'iv2-alert--red' : 'iv2-alert--gold'}`}>
              <strong>{alert.title}</strong>
              <span>{alert.text}</span>
            </Link>
          ))}
        </section>
      ) : null}

      <div className="iv2-section-head">
        <h2>Carteira por objetivo</h2>
        {policyResults.length ? (
          <Link href="/financas/investimentos/politica" className="iv2-link">Política · {policyScore.ok} de {policyResults.length}</Link>
        ) : null}
      </div>

      {goalGroups.map((group) => (
        <section key={group.key} className="iv2-goal-group">
          <div className="iv2-goal-head">
            <span>{group.label}</span>
            <span className="iv2-mono">{formatCompactBRL(group.total)}</span>
          </div>
          <div className="iv2-goal-items">
            {group.positions.map((position) => {
              const returns = positionReturn(position);
              const hasMarket = marketMethods.has(position.pricing_method);
              return (
                <Link key={position.id} href={`/financas/investimentos/${position.id}`} className="iv2-goal-item">
                  <span className="iv2-goal-item-main">
                    <span className="iv2-goal-item-name">{position.name}</span>
                    <SourceBadge source={position.current_value_source} date={position.current_value_at} />
                  </span>
                  <span className="iv2-goal-item-value">
                    <span className="iv2-mono">{formatBRL(position.current_value)}</span>
                    {hasMarket && returns.pct != null ? (
                      <span className={`iv2-mono iv2-small ${returns.pct >= 0 ? 'iv2-positive' : 'iv2-negative'}`}>
                        {returns.pct >= 0 ? '▲' : '▼'} {Math.abs(returns.pct).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%
                      </span>
                    ) : null}
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      ))}

      <Link href="/financas/investimentos/carteira?new=1" className="iv2-button">+ Adicionar investimento</Link>

      <p className="iv2-disclaimer">{TEXTS.disclaimer}</p>

      <style jsx>{`
        .iv2 { display: grid; gap: 16px; }

        .iv2-hero { display: grid; gap: 4px; padding: 4px 4px 0; }
        .iv2-eyebrow { font-size: 11px; font-weight: 700; letter-spacing: 0.5px; color: var(--muted); text-transform: uppercase; }
        .iv2-money { font-size: 32px; letter-spacing: -0.5px; }
        .iv2-sub { font-size: 13px; color: var(--text-2); }

        .iv2-mono { font-family: var(--font-mono); }
        .iv2-muted { color: var(--muted); }
        .iv2-positive { color: var(--green); font-weight: 700; }
        .iv2-negative { color: var(--red); font-weight: 700; }
        .iv2-small { font-size: 11px; }

        .iv2-card { border: 1px solid var(--border); border-radius: 16px; background: var(--bg2); padding: 18px; display: grid; gap: 10px; }
        .iv2-card-top { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
        .iv2-card-title { font-size: 15px; font-weight: 700; color: var(--text); }
        .iv2-card-top .iv2-muted { font-size: 12px; }

        .iv2-reserve-values { display: flex; align-items: baseline; gap: 8px; }
        .iv2-reserve-current { font-size: 20px; font-weight: 700; color: var(--text); }
        .iv2-reserve-caption { margin: 0; font-size: 13px; color: var(--text-2); }

        .iv2-bar { height: 6px; border-radius: 999px; background: var(--bg3); overflow: hidden; }
        .iv2-bar span { display: block; height: 100%; background: var(--green); border-radius: 999px; }

        .iv2-link { font-size: 13px; font-weight: 600; color: var(--green-dark); text-decoration: none; }

        .iv2-alert-debt {
          display: flex;
          gap: 12px;
          align-items: flex-start;
          border-radius: 16px;
          border: 1px solid var(--red);
          background: color-mix(in srgb, var(--red) 10%, transparent);
          padding: 14px 16px;
          text-decoration: none;
          color: var(--text);
        }
        .iv2-alert-debt-icon {
          flex-shrink: 0;
          width: 22px;
          height: 22px;
          border-radius: 50%;
          background: var(--red);
          color: var(--bg2);
          display: grid;
          place-items: center;
          font-weight: 700;
          font-size: 13px;
        }
        .iv2-alert-debt-body { display: grid; gap: 4px; font-size: 13px; }
        .iv2-alert-debt-body strong { font-size: 14px; }
        .iv2-alert-debt-body span { color: var(--text-2); line-height: 1.45; }

        .iv2-alerts { display: grid; gap: 8px; }
        .iv2-alert { display: grid; gap: 3px; border-radius: 12px; padding: 12px 14px; text-decoration: none; color: var(--text); font-size: 13px; }
        .iv2-alert span { color: var(--text-2); font-size: 12px; }
        .iv2-alert--red { background: color-mix(in srgb, var(--red) 8%, transparent); }
        .iv2-alert--gold { background: color-mix(in srgb, var(--gold) 12%, transparent); }

        .iv2-section-head { display: flex; justify-content: space-between; align-items: baseline; padding: 4px 4px 0; gap: 8px; }
        .iv2-section-head h2 { margin: 0; font-size: 16px; }

        .iv2-goal-group { display: grid; gap: 8px; }
        .iv2-goal-head { display: flex; justify-content: space-between; padding: 0 4px; font-size: 13px; font-weight: 600; color: var(--muted); }
        .iv2-goal-items { border-radius: 16px; background: var(--bg2); border: 1px solid var(--border); overflow: hidden; }

        .iv2-goal-item {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          min-height: 60px;
          padding: 10px 16px;
          text-decoration: none;
          color: var(--text);
          border-top: 1px solid var(--border);
        }
        .iv2-goal-item:first-child { border-top: none; }
        .iv2-goal-item-main { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
        .iv2-goal-item-name { font-size: 15px; }
        .iv2-goal-item-value { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; }
        .iv2-goal-item-value .iv2-mono { font-size: 14px; font-weight: 700; }

        .iv2-button {
          min-height: 48px;
          border-radius: 12px;
          border: 1px solid var(--border);
          background: transparent;
          color: var(--text);
          font-size: 14px;
          font-weight: 600;
          display: flex;
          align-items: center;
          justify-content: center;
          text-decoration: none;
        }

        .iv2-disclaimer { margin: 0; font-size: 11px; color: var(--muted); line-height: 1.5; text-align: center; padding: 0 8px; }
      `}</style>
    </div>
  );
}
