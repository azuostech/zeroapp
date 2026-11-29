'use client';

import { formatCompactBRL } from '@/src/modules/patrimony/domain/patrimony.money';
import { usePrivacy } from '@/components/providers/PrivacyProvider';

const MASCARA = 'R$ ***';

/**
 * Barras mensais no padrão B3: valor acima da barra, sem eixo Y, sem
 * grade. O último item pode vir marcado como `parcial` (mês corrente).
 */
export default function BarChart({ data, formato = formatCompactBRL, height = 140 }) {
  const { oculto } = usePrivacy();
  const maior = Math.max(1, ...data.map((item) => Math.abs(Number(item.value) || 0)));

  return (
    <div
      role="img"
      aria-label={`Barras: ${data.map((d) => `${d.label} ${formato(d.value)}`).join(', ')}`}
      style={{ display: 'flex', alignItems: 'flex-end', gap: 18, height, padding: '0 8px' }}
    >
      {data.map((item) => {
        const valor = Number(item.value) || 0;
        const alturaPct = (Math.abs(valor) / maior) * 100;
        const negativo = valor < 0;
        return (
          <div key={item.label} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
            <span className="fz-valor" style={{ fontSize: 11, color: 'var(--text)' }}>
              {oculto ? MASCARA : formato(valor)}
            </span>
            <div
              style={{
                width: '68%',
                height: `${Math.max(alturaPct, 2)}%`,
                background: negativo ? 'var(--red)' : 'var(--green)',
                opacity: item.parcial ? 0.55 : 1,
                borderRadius: '4px 4px 0 0'
              }}
            />
            <span style={{ fontSize: 10, fontWeight: 500, color: 'var(--text3)', textTransform: 'uppercase', textAlign: 'center' }}>
              {item.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}
