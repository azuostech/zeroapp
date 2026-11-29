'use client';

import { formatCompactBRL } from '@/src/modules/patrimony/domain/patrimony.money';
import { usePrivacy } from '@/components/providers/PrivacyProvider';

const MASCARA = 'R$ ******';

/**
 * Meia-rosca de composição + legenda-tabela (padrão B3: gráfico sempre
 * acompanhado da lista com cor, nome, valor e %).
 */
export default function DonutChart({ data, centerLabel, formato = formatCompactBRL }) {
  const { oculto } = usePrivacy();
  const total = data.reduce((soma, item) => soma + Math.max(0, Number(item.value) || 0), 0);

  let acumulado = 0;
  const segmentos = data.map((item) => {
    const valor = Math.max(0, Number(item.value) || 0);
    const pct = total > 0 ? (valor / total) * 100 : 0;
    const segmento = { ...item, pct, offset: -acumulado };
    acumulado += pct;
    return segmento;
  });

  return (
    <div style={{ display: 'flex', gap: 28, alignItems: 'center', flexWrap: 'wrap' }}>
      <div style={{ position: 'relative', width: 200, flexShrink: 0 }}>
        <svg viewBox="0 0 200 112" width="200" height="112" role="img" aria-label={`Composição: ${data.map((d) => d.label).join(', ')}`}>
          {segmentos.map((segmento) => (
            <path
              key={segmento.label}
              d="M20,100 A80,80 0 0,1 180,100"
              pathLength="100"
              stroke={segmento.color}
              strokeWidth="34"
              fill="none"
              strokeDasharray={`${segmento.pct} ${100 - segmento.pct}`}
              strokeDashoffset={segmento.offset}
            />
          ))}
        </svg>
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 2, textAlign: 'center' }}>
          <div className="fz-valor" style={{ fontSize: 18, fontWeight: 700, color: 'var(--text)' }}>
            {oculto ? MASCARA : formato(total)}
          </div>
          {centerLabel ? (
            <div style={{ fontSize: 10, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: 1 }}>{centerLabel}</div>
          ) : null}
        </div>
      </div>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, flex: 1, minWidth: 200 }}>
        {segmentos.map((segmento) => (
          <li
            key={segmento.label}
            style={{
              display: 'grid',
              gridTemplateColumns: '20px 1fr auto auto',
              alignItems: 'center',
              columnGap: 10,
              minHeight: 32,
              padding: '5px 0',
              borderBottom: '1px solid var(--border)'
            }}
          >
            <span style={{ width: 20, height: 7, borderRadius: 2, background: segmento.color }} aria-hidden="true" />
            <span style={{ fontSize: 12.5, color: 'var(--text2)' }}>{segmento.label}</span>
            <span className="fz-valor" style={{ fontSize: 12.5, color: 'var(--text)', textAlign: 'right' }}>
              {oculto ? MASCARA : formato(segmento.value)}
            </span>
            <span className="fz-valor" style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)', textAlign: 'right', minWidth: 40 }}>
              {Math.round(segmento.pct)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
