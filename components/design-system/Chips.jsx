'use client';

export default function Chips({ items, activeId, onSelect }) {
  return (
    <div className="fz-chips">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          className="fz-chip"
          aria-pressed={item.id === activeId}
          onClick={() => onSelect?.(item.id)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
