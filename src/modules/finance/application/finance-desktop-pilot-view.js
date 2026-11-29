const BLOCK_COLORS = {
  contas: 'var(--blue)',
  investimentos: 'var(--diamond)',
  'pagar-primeiro': 'var(--gold)',
  desfrute: 'var(--purple)',
  doar: 'var(--rose)'
};

const MESES_ABREV = ['', 'JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];

/**
 * Transforma o `summary` de /api/finance/year (buildAnnualFinancialSummary)
 * nos formatos que os 3 gráficos da Fase 3 esperam. Função pura e testável
 * — o componente (finance-desktop-pilot.jsx) só chama isto e renderiza.
 */
export function buildDesktopPilotView(summary, { now = new Date() } = {}) {
  const mesAtual = String(now.getMonth() + 1).padStart(2, '0');
  const anoAtual = summary.year;

  const rendaBlock = summary.blocks.find((block) => block.key === 'receitas');
  const rendaMes = Number(rendaBlock?.monthly?.[mesAtual] || 0);
  const saldoMes = Number(summary.totals.balanceMonthly?.[mesAtual] || 0);

  const blocosAlocacao = summary.blocks
    .filter((block) => block.type === 'expense')
    .map((block) => ({
      label: block.label,
      value: Number(block.monthly?.[mesAtual] || 0),
      color: BLOCK_COLORS[block.key] || 'var(--text3)'
    }));
  const totalAlocado = blocosAlocacao.reduce((soma, item) => soma + item.value, 0);

  const mesesComDado = summary.months.filter((mes) => mes <= mesAtual);
  const ultimosMeses = mesesComDado.slice(-6);
  const dadosBarras = ultimosMeses.map((mes) => ({
    label: `${MESES_ABREV[Number(mes)]}/${anoAtual.slice(-2)}`,
    value: Number(summary.totals.balanceMonthly?.[mes] || 0),
    parcial: mes === mesAtual
  }));

  let acumulado = 0;
  const dadosEvolucao = mesesComDado.map((mes) => {
    acumulado += Number(summary.totals.balanceMonthly?.[mes] || 0);
    return { label: `${MESES_ABREV[Number(mes)]}/${anoAtual.slice(-2)}`, value: acumulado };
  });

  return {
    mesAtual,
    anoAtual,
    rendaMes,
    saldoMes,
    blocosAlocacao,
    totalAlocado,
    dadosBarras,
    dadosEvolucao
  };
}
