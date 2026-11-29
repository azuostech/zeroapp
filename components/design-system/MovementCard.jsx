'use client';

import Valor from '@/components/ui/Valor';
import Badge from '@/components/design-system/Badge';

export default function MovementCard({ titulo, data, valor, tipo = 'entrada', descricao }) {
  return (
    <article className="fz-mov">
      <div className="fz-mov__topo">
        <p className="fz-mov__titulo">{titulo}</p>
        {data ? <p className="fz-mov__data">{data}</p> : null}
      </div>
      <div className="fz-mov__linha">
        <span className="fz-mov__rotulo">Valor</span>
        <Valor value={valor} />
      </div>
      <div className="fz-mov__linha">
        <Badge variant={tipo}>{tipo === 'entrada' ? 'Entrada' : 'Saída'}</Badge>
        {descricao ? <span className="fz-mov__desc">{descricao}</span> : null}
      </div>
    </article>
  );
}
