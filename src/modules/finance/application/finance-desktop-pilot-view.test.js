import { describe, expect, it } from 'vitest';
import { buildDesktopPilotView } from './finance-desktop-pilot-view';

function buildSummary({ blocks, balanceMonthly }) {
  return {
    year: '2026',
    months: ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'],
    blocks,
    totals: {
      revenue: 10000,
      expenses: 7000,
      balance: 3000,
      balanceMonthly
    }
  };
}

describe('buildDesktopPilotView', () => {
  it('calcula renda e saldo do mes atual a partir dos blocos mensais', () => {
    const summary = buildSummary({
      blocks: [
        { key: 'receitas', label: 'Receitas', type: 'revenue', monthly: { '01': 5000, '02': 6000 } },
        { key: 'contas', label: 'Contas', type: 'expense', monthly: { '01': 2000, '02': 2200 } },
        { key: 'investimentos', label: 'Investimentos', type: 'expense', monthly: { '01': 1000, '02': 1500 } },
        { key: 'pagar-primeiro', label: 'Se Pagar Primeiro', type: 'expense', monthly: { '01': 500, '02': 500 } },
        { key: 'desfrute', label: 'Desfrute', type: 'expense', monthly: { '01': 300, '02': 400 } },
        { key: 'doar', label: 'Doação', type: 'expense', monthly: { '01': 200, '02': 200 } }
      ],
      balanceMonthly: { '01': 1000, '02': 1200 }
    });

    const resultado = buildDesktopPilotView(summary, { now: new Date('2026-02-15T00:00:00Z') });

    expect(resultado.rendaMes).toBe(6000);
    expect(resultado.saldoMes).toBe(1200);
    expect(resultado.blocosAlocacao).toHaveLength(5);
    expect(resultado.totalAlocado).toBe(2200 + 1500 + 500 + 400 + 200);
  });

  it('so inclui meses ate o mes atual nas series de barra e evolucao', () => {
    const summary = buildSummary({
      blocks: [{ key: 'receitas', label: 'Receitas', type: 'revenue', monthly: {} }],
      balanceMonthly: { '01': 100, '02': 200, '03': 300, '04': 9999 }
    });

    const resultado = buildDesktopPilotView(summary, { now: new Date('2026-03-10T00:00:00Z') });

    expect(resultado.dadosBarras.map((item) => item.value)).toEqual([100, 200, 300]);
    expect(resultado.dadosBarras.every((item) => item.label.endsWith('/26'))).toBe(true);
  });

  it('acumula o saldo mes a mes na serie de evolucao', () => {
    const summary = buildSummary({
      blocks: [{ key: 'receitas', label: 'Receitas', type: 'revenue', monthly: {} }],
      balanceMonthly: { '01': 100, '02': -50, '03': 200 }
    });

    const resultado = buildDesktopPilotView(summary, { now: new Date('2026-03-10T00:00:00Z') });

    expect(resultado.dadosEvolucao.map((item) => item.value)).toEqual([100, 50, 250]);
  });

  it('marca so o mes atual como parcial na serie de barras', () => {
    const summary = buildSummary({
      blocks: [{ key: 'receitas', label: 'Receitas', type: 'revenue', monthly: {} }],
      balanceMonthly: { '05': 400 }
    });

    const resultado = buildDesktopPilotView(summary, { now: new Date('2026-05-20T00:00:00Z') });

    expect(resultado.dadosBarras).toHaveLength(5);
    expect(resultado.dadosBarras.map((item) => item.parcial)).toEqual([false, false, false, false, true]);
  });

  it('nao quebra quando um bloco nao tem valor para o mes atual', () => {
    const summary = buildSummary({
      blocks: [
        { key: 'receitas', label: 'Receitas', type: 'revenue', monthly: { '01': 1000 } },
        { key: 'contas', label: 'Contas', type: 'expense', monthly: {} }
      ],
      balanceMonthly: {}
    });

    const resultado = buildDesktopPilotView(summary, { now: new Date('2026-06-01T00:00:00Z') });

    expect(resultado.rendaMes).toBe(0);
    expect(resultado.saldoMes).toBe(0);
    expect(resultado.totalAlocado).toBe(0);
  });
});
