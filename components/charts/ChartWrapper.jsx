'use client';

import DonutChart from '@/components/charts/DonutChart';
import BarChart from '@/components/charts/BarChart';
import LineChart from '@/components/charts/LineChart';

const CHARTS = {
  donut: DonutChart,
  bar: BarChart,
  line: LineChart
};

/**
 * Ponto único de entrada pros 3 tipos de gráfico do design system
 * (meia-rosca de composição, barras mensais, linha de evolução).
 * Modo privacidade e tema vêm de CSS vars / PrivacyProvider — os
 * componentes internos já leem isso sozinhos, não precisa passar aqui.
 */
export default function ChartWrapper({ type, data, ...rest }) {
  const Chart = CHARTS[type];
  if (!Chart) {
    throw new Error(`ChartWrapper: tipo de gráfico desconhecido "${type}" (use "donut", "bar" ou "line")`);
  }

  if (!data || data.length === 0) {
    return (
      <div style={{ padding: '24px 8px', textAlign: 'center', color: 'var(--text3)', fontSize: 13 }}>
        Ainda não há dados para mostrar aqui.
      </div>
    );
  }

  return <Chart data={data} {...rest} />;
}
