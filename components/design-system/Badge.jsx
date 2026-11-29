'use client';

const VARIANTS = {
  entrada: 'fz-badge--entrada',
  saida: 'fz-badge--saida'
};

export default function Badge({ variant = 'entrada', soft = false, children }) {
  const classes = ['fz-badge', VARIANTS[variant] || VARIANTS.entrada, soft ? 'fz-badge--soft' : '']
    .filter(Boolean)
    .join(' ');
  return <span className={classes}>{children}</span>;
}
