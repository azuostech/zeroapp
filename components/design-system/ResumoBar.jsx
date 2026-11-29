'use client';

import Valor from '@/components/ui/Valor';
import { usePrivacy } from '@/components/providers/PrivacyProvider';

export default function ResumoBar({ headline, sub, label, value }) {
  const { oculto, alternar } = usePrivacy();
  return (
    <section className="fz-resumo">
      <div className="fz-resumo__texto">
        <p className="fz-resumo__headline">{headline}</p>
        {sub ? <p className="fz-resumo__sub">{sub}</p> : null}
      </div>
      <div className="fz-resumo__divisor" aria-hidden="true" />
      <div className="fz-resumo__total">
        {label ? <p className="fz-resumo__label">{label}</p> : null}
        <p className="fz-resumo__valor">
          <Valor value={value} />
        </p>
      </div>
      <button
        type="button"
        className="fz-btn-olho"
        aria-pressed={oculto}
        onClick={alternar}
      >
        <span className="material-symbols-outlined" aria-hidden="true" style={{ fontSize: 18 }}>
          {oculto ? 'visibility_off' : 'visibility'}
        </span>
        <span>{oculto ? 'Exibir' : 'Ocultar'}</span>
      </button>
    </section>
  );
}
