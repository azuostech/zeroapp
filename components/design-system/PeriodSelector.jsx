'use client';

export default function PeriodSelector({ periods, activeId, onSelect }) {
  return (
    <div className="fz-periodos">
      {periods.map((period) => (
        <button
          key={period.id}
          type="button"
          className="fz-periodo"
          aria-pressed={period.id === activeId}
          onClick={() => onSelect?.(period.id)}
        >
          {period.label}
        </button>
      ))}
    </div>
  );
}
