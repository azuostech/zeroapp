'use client';

export default function Card({ children, hero = false, className = '', ...rest }) {
  const classes = ['fz-card', hero ? 'fz-card--hero' : '', className].filter(Boolean).join(' ');
  return (
    <section className={classes} {...rest}>
      {children}
    </section>
  );
}

export function CardHeader({ titulo, data, ctaLabel, ctaHref, onCtaClick }) {
  return (
    <header className="fz-card__header">
      <div>
        <h2 className="fz-card__titulo">{titulo}</h2>
        {data ? <p className="fz-card__data">{data}</p> : null}
      </div>
      {ctaLabel ? (
        <a className="fz-link-cta" href={ctaHref} onClick={onCtaClick}>
          {ctaLabel}
          <span className="material-symbols-outlined" aria-hidden="true" style={{ fontSize: 14 }}>
            chevron_right
          </span>
        </a>
      ) : null}
    </header>
  );
}
