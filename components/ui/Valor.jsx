'use client';

import { formatBRL } from '@/src/modules/patrimony/domain/patrimony.money';
import { usePrivacy } from '@/components/providers/PrivacyProvider';

export default function Valor({ value, formato = formatBRL, className = '', mascara = 'R$ ******' }) {
  const { oculto } = usePrivacy();
  return (
    <span className={`fz-valor ${className}`} aria-label={oculto ? 'valor oculto' : undefined}>
      {oculto ? mascara : formato(value)}
    </span>
  );
}
