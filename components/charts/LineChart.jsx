'use client';

import { formatCompactBRL } from '@/src/modules/patrimony/domain/patrimony.money';
import { usePrivacy } from '@/components/providers/PrivacyProvider';

const MASCARA = 'R$ *****';
const WIDTH = 420;
const HEIGHT = 160;
const GRADIENT_ID = 'fz-line-gradient';

/**
 * Linha/área de evolução no padrão B3: linhas retas entre pontos (sem
 * suavização — passa precisão), área em gradiente, grade horizontal
 * bem sutil, cor pelo sinal da variação total do período.
 */
export default function LineChart({ data, formato = formatCompactBRL }) {
  const { oculto } = usePrivacy();
  if (!data?.length) return null;

  const valores = data.map((item) => Number(item.value) || 0);
  const min = Math.min(...valores, 0);
  const max = Math.max(...valores, 0);
  const amplitude = max - min || 1;
  const positivo = valores[valores.length - 1] >= valores[0];
  const cor = positivo ? 'var(--green)' : 'var(--red)';

  const passo = data.length > 1 ? WIDTH / (data.length - 1) : 0;
  const pontos = valores.map((valor, indice) => {
    const x = passo * indice;
    const y = HEIGHT - ((valor - min) / amplitude) * HEIGHT;
    return [x, y];
  });

  const linha = pontos.map(([x, y], indice) => `${indice === 0 ? 'M' : 'L'}${x},${y}`).join(' ');
  const area = `${linha} L${WIDTH},${HEIGHT} L0,${HEIGHT} Z`;
  const ultimo = pontos[pontos.length - 1];

  return (
    <div role="img" aria-label={`Evolução: ${data.map((d) => `${d.label} ${formato(d.value)}`).join(', ')}`}>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} width="100%" height={HEIGHT} preserveAspectRatio="none">
        <defs>
          <linearGradient id={GRADIENT_ID} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={cor} stopOpacity="0.25" />
            <stop offset="1" stopColor={cor} stopOpacity="0" />
          </linearGradient>
        </defs>
        <g stroke="var(--border)" strokeWidth="1">
          <line x1="0" y1={HEIGHT * 0.2} x2={WIDTH} y2={HEIGHT * 0.2} />
          <line x1="0" y1={HEIGHT * 0.6} x2={WIDTH} y2={HEIGHT * 0.6} />
        </g>
        <path d={area} fill={`url(#${GRADIENT_ID})`} stroke="none" />
        <path d={linha} fill="none" stroke={cor} strokeWidth="2" />
        {ultimo ? <circle cx={ultimo[0]} cy={ultimo[1]} r="4" fill="var(--gold)" /> : null}
      </svg>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
        <span style={{ fontSize: 11, color: 'var(--text3)' }}>{data[0].label}</span>
        <span className="fz-valor" style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)' }}>
          {oculto ? MASCARA : formato(valores[valores.length - 1])}
        </span>
        <span style={{ fontSize: 11, color: 'var(--text3)' }}>{data[data.length - 1].label}</span>
      </div>
    </div>
  );
}
