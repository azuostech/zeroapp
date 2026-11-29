'use client';

export default function NotificationItem({ data, titulo, lida = false, onClick }) {
  return (
    <button
      type="button"
      className={`fz-notif ${lida ? 'fz-notif--lida' : ''}`}
      onClick={onClick}
    >
      {data ? <p className="fz-notif__data">{data}</p> : null}
      <p className="fz-notif__titulo">{titulo}</p>
    </button>
  );
}
