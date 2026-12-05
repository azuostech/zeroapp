'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'react-hot-toast';
import { normalizeFinancialData } from '@/src/modules/finance/domain/defaults';
import {
  parseCurrency,
  totalPrevisto,
  totalRealizado,
  totalPrevistoContas,
  totalRealizadoContas,
  totalProjetado,
  totalProjetadoContas
} from '@/src/modules/finance/domain/finance.calculations';
import {
  addSimpleItem,
  removeSimpleItem,
  updateSimpleItemField,
  updateSimpleItemRealizado,
  addContaGroup,
  removeContaGroup,
  updateContaGroupField,
  addContaSubcat,
  removeContaSubcat,
  updateContaSubcatField,
  updateContaSubcatRealizado,
  getPreviousPeriod,
  getNextPeriod
} from '@/src/modules/finance/application/finance-month-editor';
import Card from '@/components/design-system/Card';

const MESES_LABEL = [
  '',
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro'
];

// Cores por bloco — vêm da proposta aprovada (ver docs/plano-plataforma-e-shell-v2.md,
// "Meu Mês — redesign do editor desktop"). Cada bloco tem sua própria cor de
// destaque (numeral, título, bolinha de check, barra de progresso), em vez do
// verde único que o editor tinha antes.
const BLOCOS_SIMPLES = [
  { key: 'receitas', numero: 1, titulo: 'Receitas', sub: 'Todo dinheiro que entra no mês', cor: '#15803D', suave: '#E7F5EC', addPh: 'Nova receita (ex.: Freelance)' },
  { key: 'pagar-primeiro', numero: 2, titulo: 'Se Pagar Primeiro', sub: 'Antes de qualquer conta, você se paga', cor: '#B45309', suave: '#FDF2E1', addPh: 'Novo item (ex.: Reserva de Liquidez)' },
  { key: 'doar', numero: 3, titulo: 'Doar', sub: 'Movimento a favor do próximo', cor: '#1D6FD6', suave: '#E8F1FC', addPh: 'Nova doação' },
  { key: 'investimentos', numero: 5, titulo: 'Investimentos', sub: 'Construção de patrimônio', cor: '#7E3FC6', suave: '#F3ECFC', addPh: 'Novo aporte' },
  { key: 'desfrute', numero: 6, titulo: 'Desfrute', sub: 'Viver bem faz parte do plano', cor: '#C2410C', suave: '#FDEEE4', addPh: 'Novo item de desfrute' }
];

const CONTAS_CONFIG = { key: 'contas', numero: 4, titulo: 'Pagar as Contas', sub: 'Grupos com subcategorias personalizáveis', cor: '#C62828', suave: '#FDECEC', addPh: 'Nova conta' };

async function apiRequest(path, options = {}) {
  const res = await fetch(path, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    cache: 'no-store'
  });
  const text = await res.text();
  const payload = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error(payload?.error || 'Erro na requisição');
  return payload;
}

function emitCoinsAwardFeedback(payload) {
  const awards = Array.isArray(payload?.coins_awarded) ? payload.coins_awarded : [];
  if (!awards.length) return;

  let totalAwarded = 0;
  awards.forEach((award) => {
    const amount = Number(award?.amount || 0);
    if (amount <= 0) return;
    totalAwarded += amount;
    toast(`+${amount} 🪙 ${award?.description || 'Recompensa'}`);
  });

  const balance = payload?.coins_balance;
  if (!balance || totalAwarded <= 0) return;
  if (Number.isNaN(Number(balance.coins)) || Number.isNaN(Number(balance.coins_total))) return;

  try {
    window.dispatchEvent(
      new CustomEvent('zero:coins-updated', {
        detail: {
          sourceId: 'finance-desktop-editor',
          payload: {
            coins: Number(balance.coins),
            coins_total: Number(balance.coins_total),
            phase: String(balance.phase || 'BOMBEIRO'),
            amount_awarded: totalAwarded,
            triggerAnimation: true
          }
        }
      })
    );
  } catch (_) {
    /* no-op */
  }
}

function fmtBRL(value) {
  return parseCurrency(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function temValor(value) {
  return value !== undefined && value !== null && String(value).trim() !== '';
}

// Ao marcar como Pago, usa o Realizado já digitado (se for um valor real,
// não "0") ou copia o Previsto — "||" sozinho não serve aqui porque a
// string "0" é truthy em JS e travava o fallback pro Previsto.
function valorParaToggle(item) {
  return parseCurrency(item.valor_realizado) > 0 ? item.valor_realizado : (item.valor_previsto || item.valor || '0');
}

function passaFiltro(item, filtro) {
  if (filtro === 'pend') return !item.realized;
  if (filtro === 'paid') return !!item.realized;
  return true;
}

function passaBusca(item, busca) {
  if (!busca) return true;
  return (item.nome || '').toLowerCase().includes(busca.toLowerCase());
}

function RowHeader() {
  return (
    <div className="fz-fin-row fz-fin-row--head">
      <span />
      <span>Lançamento</span>
      <span>Status</span>
      <span>Previsto</span>
      <span>Realizado</span>
      <span />
    </div>
  );
}

function ItemRow({ item, cor, onFieldChange, onRealizadoChange, onToggleRealized, onRemove }) {
  const realized = Boolean(item.realized);
  const [editing, setEditing] = useState(false);
  const previstoDefinido = temValor(item.valor_previsto ?? item.valor);

  const handleToggle = () => {
    const next = !realized;
    onToggleRealized(next);
    if (next) setEditing(true);
  };

  return (
    <div className="fz-fin-row">
      <button
        type="button"
        className="fz-fin-check"
        onClick={handleToggle}
        aria-label={realized ? `Desmarcar ${item.nome || 'item'}` : `Marcar ${item.nome || 'item'} como pago`}
        aria-pressed={realized}
        style={{ background: realized ? cor : 'var(--bg-card)', borderColor: realized ? cor : 'var(--border-strong)' }}
      >
        {realized ? (
          <span className="material-symbols-outlined" aria-hidden="true">
            check
          </span>
        ) : null}
      </button>

      <div className="fz-fin-nome">
        {editing ? (
          <input
            className="input"
            type="text"
            placeholder="Descrição"
            value={item.nome || ''}
            onChange={(event) => onFieldChange('nome', event.target.value)}
          />
        ) : (
          <span
            className="fz-fin-nome__texto"
            style={{ textDecoration: realized ? 'line-through' : 'none', color: realized ? 'var(--text3)' : 'var(--text)' }}
          >
            {item.nome || 'Sem nome'}
          </span>
        )}
      </div>

      <div className="fz-fin-status">
        <span className={`fz-fin-pill${realized ? ' is-pago' : ''}`}>{realized ? 'Pago' : 'Pendente'}</span>
      </div>

      <div className="fz-fin-previsto">
        {editing ? (
          <input
            className="input fz-fin-valor-input"
            type="text"
            inputMode="decimal"
            placeholder="R$ 0,00"
            value={item.valor_previsto ?? item.valor ?? ''}
            onChange={(event) => onFieldChange('valor_previsto', event.target.value)}
          />
        ) : previstoDefinido ? (
          <span className="fz-fin-valor">{fmtBRL(item.valor_previsto ?? item.valor)}</span>
        ) : (
          <button type="button" className="fz-fin-definir" style={{ color: cor }} onClick={() => setEditing(true)}>
            Definir
          </button>
        )}
      </div>

      <div className="fz-fin-realizado">
        {editing && realized ? (
          <input
            className="input fz-fin-valor-input fz-fin-valor-input--real"
            type="text"
            inputMode="decimal"
            placeholder="R$ 0,00"
            value={item.valor_realizado ?? ''}
            onChange={(event) => onRealizadoChange(event.target.value)}
          />
        ) : realized ? (
          <span className="fz-fin-valor fz-fin-valor--real" style={{ color: cor }}>
            {fmtBRL(item.valor_realizado || item.valor_previsto || item.valor)}
          </span>
        ) : (
          <span className="fz-fin-valor-vazio">—</span>
        )}
      </div>

      <div className="fz-fin-acoes">
        <button
          type="button"
          className="fz-fin-act"
          aria-label={editing ? 'Concluir edição' : `Editar ${item.nome || 'item'}`}
          onClick={() => setEditing((atual) => !atual)}
        >
          <span className="material-symbols-outlined" aria-hidden="true">
            {editing ? 'check' : 'edit'}
          </span>
        </button>
        <button type="button" className="fz-fin-act fz-fin-act--del" aria-label={`Remover ${item.nome || 'item'}`} onClick={onRemove}>
          <span className="material-symbols-outlined" aria-hidden="true">
            delete
          </span>
        </button>
      </div>
    </div>
  );
}

function AddRow({ placeholder, cor, onAdd }) {
  const [nome, setNome] = useState('');
  const [previsto, setPrevisto] = useState('');

  const handleAdd = () => {
    if (!nome.trim()) return;
    onAdd({ nome: nome.trim(), previsto });
    setNome('');
    setPrevisto('');
  };

  return (
    <div className="fz-fin-addrow">
      <input
        className="input fz-fin-addrow__nome"
        type="text"
        placeholder={placeholder}
        value={nome}
        onChange={(event) => setNome(event.target.value)}
      />
      <input
        className="input fz-fin-addrow__previsto"
        type="text"
        inputMode="decimal"
        placeholder="Previsto R$"
        value={previsto}
        onChange={(event) => setPrevisto(event.target.value)}
      />
      <button type="button" className="fz-fin-addrow__btn" style={{ borderColor: cor, color: cor }} onClick={handleAdd}>
        Adicionar
      </button>
    </div>
  );
}

function AddGroupRow({ cor, onAdd }) {
  const [nome, setNome] = useState('');

  const handleAdd = () => {
    if (!nome.trim()) return;
    onAdd({ nome: nome.trim() });
    setNome('');
  };

  return (
    <div className="fz-fin-addrow">
      <input
        className="input fz-fin-addrow__nome"
        type="text"
        placeholder="Nova categoria (ex.: Habitação)"
        value={nome}
        onChange={(event) => setNome(event.target.value)}
      />
      <button type="button" className="fz-fin-addrow__btn" style={{ borderColor: cor, color: cor }} onClick={handleAdd}>
        + Adicionar categoria
      </button>
    </div>
  );
}

function BlocoHeader({ numero, titulo, sub, cor, suave, previsto, realizado, doneCount, totalCount, expanded, onToggle }) {
  const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;
  return (
    <button type="button" className="fz-fin-bloco-header" onClick={onToggle} aria-expanded={expanded}>
      <span className="fz-fin-bloco-num" style={{ background: suave, color: cor }}>
        {numero}
      </span>
      <span className="fz-fin-bloco-info">
        <span className="fz-fin-bloco-titulo" style={{ color: cor }}>
          {titulo}
        </span>
        <span className="fz-fin-bloco-sub">{sub}</span>
      </span>
      <span className="fz-fin-bloco-resumo">
        <span className="fz-fin-bloco-valores">
          <span className="fz-fin-bloco-valor" style={{ color: cor }}>
            {fmtBRL(realizado)}
          </span>
          <span className="fz-fin-bloco-valor-previsto">de {fmtBRL(previsto)} previstos</span>
        </span>
        <span className="fz-fin-bloco-progresso">
          <span className="fz-fin-bloco-bar">
            <span className="fz-fin-bloco-bar__fill" style={{ width: `${pct}%`, background: cor }} />
          </span>
          {doneCount} de {totalCount} pagos
        </span>
      </span>
      <span className="material-symbols-outlined fz-fin-bloco-chevron" aria-hidden="true" style={{ transform: expanded ? 'rotate(0deg)' : 'rotate(-90deg)' }}>
        expand_more
      </span>
    </button>
  );
}

function BlocoSimples({ chave, numero, titulo, sub, cor, suave, itens, expanded, onToggle, onAdd, onFieldChange, onRealizadoChange, onToggleRealized, onRemove, addPh, filtro, busca }) {
  const doneCount = itens.filter((item) => item.realized).length;
  const totalCount = itens.length;
  const realizadoTotal = totalRealizado(itens);
  const previstoTotal = totalPrevisto(itens);
  const linhas = itens
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => passaFiltro(item, filtro) && passaBusca(item, busca));

  return (
    <Card id={`fz-fin-bloco-${chave}`}>
      <BlocoHeader numero={numero} titulo={titulo} sub={sub} cor={cor} suave={suave} previsto={previstoTotal} realizado={realizadoTotal} doneCount={doneCount} totalCount={totalCount} expanded={expanded} onToggle={onToggle} />
      {expanded ? (
        <div className="fz-fin-bloco-body">
          {totalCount > 0 ? <RowHeader /> : null}
          {totalCount === 0 ? <p className="fz-fin-vazio">Nenhum item ainda.</p> : null}
          {totalCount > 0 && linhas.length === 0 ? <p className="fz-fin-vazio">Nenhum item encontrado.</p> : null}
          {linhas.map(({ item, index }) => (
            <ItemRow
              key={index}
              item={item}
              cor={cor}
              onFieldChange={(field, value) => onFieldChange(index, field, value)}
              onRealizadoChange={(value) => onRealizadoChange(index, value)}
              onToggleRealized={(realized) => onToggleRealized(index, realized, valorParaToggle(item))}
              onRemove={() => onRemove(index)}
            />
          ))}
          <AddRow placeholder={addPh} cor={cor} onAdd={onAdd} />
        </div>
      ) : null}
    </Card>
  );
}

function GrupoRow({ grupo, cor, expanded, onToggle, onNomeChange, onRemove }) {
  const subcats = grupo.subcats || [];
  const doneCount = subcats.filter((item) => item.realized).length;
  const subtotalRealizado = totalRealizado(subcats);
  const subtotalPrevisto = totalPrevisto(subcats);
  return (
    <div className="fz-fin-grupo-header">
      <button type="button" className="fz-fin-grupo-toggle" onClick={onToggle} aria-expanded={expanded} aria-label={expanded ? `Recolher ${grupo.nome || 'categoria'}` : `Expandir ${grupo.nome || 'categoria'}`}>
        <span className="material-symbols-outlined" aria-hidden="true">
          {expanded ? 'expand_more' : 'chevron_right'}
        </span>
      </button>
      <input className="input fz-fin-grupo-nome" type="text" placeholder="Categoria (ex.: Habitação)" value={grupo.nome || ''} onChange={(event) => onNomeChange(event.target.value)} />
      <span className="fz-fin-grupo-meta">{expanded ? `${doneCount} de ${subcats.length} pagos` : 'recolhido'}</span>
      <span className="fz-fin-grupo-subtotal">
        {expanded ? (
          <>
            <strong style={{ color: cor }}>{fmtBRL(subtotalRealizado)}</strong>
            <span className="fz-fin-grupo-subtotal__previsto">de {fmtBRL(subtotalPrevisto)}</span>
          </>
        ) : null}
      </span>
      <button type="button" className="fz-fin-act fz-fin-act--del" aria-label={`Remover categoria ${grupo.nome || ''}`} onClick={onRemove}>
        <span className="material-symbols-outlined" aria-hidden="true">
          delete
        </span>
      </button>
    </div>
  );
}

function BlocoContas({ numero, titulo, sub, cor, suave, addPh, grupos, expanded, onToggle, onAddGrupo, onRemoveGrupo, onGrupoNomeChange, onAddSubcat, onFieldChange, onRealizadoChange, onToggleRealized, onRemoveSubcat, filtro, busca, gruposFechados, onToggleGrupo }) {
  const todosSubcats = grupos.flatMap((grupo) => grupo.subcats || []);
  const doneCount = todosSubcats.filter((item) => item.realized).length;
  const totalCount = todosSubcats.length;
  const realizadoTotal = totalRealizadoContas(grupos);
  const previstoTotal = totalPrevistoContas(grupos);

  return (
    <Card id={`fz-fin-bloco-${CONTAS_CONFIG.key}`}>
      <BlocoHeader numero={numero} titulo={titulo} sub={sub} cor={cor} suave={suave} previsto={previstoTotal} realizado={realizadoTotal} doneCount={doneCount} totalCount={totalCount} expanded={expanded} onToggle={onToggle} />
      {expanded ? (
        <div className="fz-fin-bloco-body">
          {totalCount > 0 ? <RowHeader /> : null}
          {grupos.length === 0 ? <p className="fz-fin-vazio">Nenhuma categoria ainda.</p> : null}
          {grupos.map((grupo, grupoIndex) => {
            const grupoExpandido = gruposFechados[grupoIndex] !== true;
            const linhas = (grupo.subcats || [])
              .map((item, index) => ({ item, index }))
              .filter(({ item }) => passaFiltro(item, filtro) && passaBusca(item, busca));
            return (
              <div key={grupoIndex} className="fz-fin-grupo">
                <GrupoRow
                  grupo={grupo}
                  cor={cor}
                  expanded={grupoExpandido}
                  onToggle={() => onToggleGrupo(grupoIndex)}
                  onNomeChange={(nome) => onGrupoNomeChange(grupoIndex, nome)}
                  onRemove={() => onRemoveGrupo(grupoIndex)}
                />
                {grupoExpandido ? (
                  <>
                    {linhas.map(({ item, index }) => (
                      <ItemRow
                        key={index}
                        item={item}
                        cor={cor}
                        onFieldChange={(field, value) => onFieldChange(grupoIndex, index, field, value)}
                        onRealizadoChange={(value) => onRealizadoChange(grupoIndex, index, value)}
                        onToggleRealized={(realized) => onToggleRealized(grupoIndex, index, realized, valorParaToggle(item))}
                        onRemove={() => onRemoveSubcat(grupoIndex, index)}
                      />
                    ))}
                    <div className="fz-fin-add-sub">
                      <AddRow placeholder={addPh} cor={cor} onAdd={(valores) => onAddSubcat(grupoIndex, valores)} />
                    </div>
                  </>
                ) : null}
              </div>
            );
          })}
          <AddGroupRow cor={cor} onAdd={onAddGrupo} />
        </div>
      ) : null}
    </Card>
  );
}

function corSaldo(valor, corPositiva) {
  return valor < 0 ? 'var(--red)' : corPositiva;
}

function SaldoCard({ saldoRealizado, entrou, saiu, entrouPrevisto, saiuPrevisto, saldoPrevisto, pendentes }) {
  return (
    <Card className="fz-fin-saldo-card">
      <div className="fz-fin-saldo-topo">
        <div className="fz-fin-saldo-bloco">
          <div className="fz-fin-saldo-label">SALDO REALIZADO DO MÊS</div>
          <div className="fz-fin-saldo-valor" style={{ color: corSaldo(saldoRealizado, 'var(--green)') }}>
            {fmtBRL(saldoRealizado)}
          </div>
        </div>
        <div className="fz-fin-saldo-divisor" />
        <div className="fz-fin-saldo-bloco">
          <div className="fz-fin-saldo-label">SALDO PREVISTO DO MÊS</div>
          <div
            className="fz-fin-saldo-valor fz-fin-saldo-valor--previsto"
            style={{ color: corSaldo(saldoPrevisto, 'rgba(255, 255, 255, 0.92)') }}
          >
            {fmtBRL(saldoPrevisto)}
          </div>
        </div>
      </div>
      <div className="fz-fin-saldo-linhas">
        <div className="fz-fin-saldo-linha-dupla">
          <span>Entrou</span>
          <span className="fz-fin-saldo-linha-dupla__valores">
            <strong>{fmtBRL(entrou)}</strong>
            <small>de {fmtBRL(entrouPrevisto)} previstos</small>
          </span>
        </div>
        <div className="fz-fin-saldo-linha-dupla">
          <span>Saiu</span>
          <span className="fz-fin-saldo-linha-dupla__valores">
            <strong>{fmtBRL(saiu)}</strong>
            <small>de {fmtBRL(saiuPrevisto)} previstos</small>
          </span>
        </div>
        <div className="fz-fin-saldo-divisor" />
        <div>
          <span>Ainda a lançar</span>
          <strong>
            {pendentes} {pendentes === 1 ? 'item' : 'itens'}
          </strong>
        </div>
      </div>
    </Card>
  );
}

function SequenciaCard({ blocos, onIr }) {
  return (
    <Card>
      <div className="fz-fin-aside-titulo">SEQUÊNCIA DO MÉTODO</div>
      <nav aria-label="Blocos do mês" className="fz-fin-sequencia">
        {blocos.map((bloco) => {
          const pct = bloco.totalCount > 0 ? Math.round((bloco.doneCount / bloco.totalCount) * 100) : 0;
          return (
            <button type="button" key={bloco.key} className="fz-fin-sequencia__item" onClick={() => onIr(bloco.key)}>
              <span className="fz-fin-sequencia__linha">
                <span className="fz-fin-sequencia__dot" style={{ background: bloco.cor }} />
                <span className="fz-fin-sequencia__nome">
                  {bloco.numero} · {bloco.titulo}
                </span>
              </span>
              <span className="fz-fin-sequencia__done">
                {fmtBRL(bloco.realizado)} / {fmtBRL(bloco.previsto)}
              </span>
              <span className="fz-fin-sequencia__bar">
                <span className="fz-fin-sequencia__bar-fill" style={{ width: `${pct}%`, background: bloco.cor }} />
              </span>
            </button>
          );
        })}
      </nav>
    </Card>
  );
}

function AtalhosCard({ onRepararPrevistos, reparando }) {
  return (
    <Card>
      <div className="fz-fin-aside-titulo">ATALHOS</div>
      <div className="fz-fin-atalhos">
        <span className="fz-fin-atalhos__tecla">←</span>
        <span>Mês anterior</span>
        <span className="fz-fin-atalhos__tecla">→</span>
        <span>Próximo mês</span>
      </div>
      <button type="button" className="fz-fin-reparar" onClick={onRepararPrevistos} disabled={reparando}>
        {reparando ? 'Corrigindo…' : 'Corrigir previsto de itens antigos já pagos'}
      </button>
    </Card>
  );
}

export default function FinanceDesktopEditor() {
  const [periodo, setPeriodo] = useState(() => {
    const agora = new Date();
    return { month: String(agora.getMonth() + 1).padStart(2, '0'), year: String(agora.getFullYear()) };
  });
  const [data, setData] = useState(null);
  const [status, setStatus] = useState('loading');
  const [saveStatus, setSaveStatus] = useState('idle');
  const [blocosExpandidos, setBlocosExpandidos] = useState({});
  const [gruposFechados, setGruposFechados] = useState({});
  const [filtro, setFiltro] = useState('all');
  const [busca, setBusca] = useState('');
  const [reparando, setReparando] = useState(false);

  const repararPrevistos = useCallback(async () => {
    setReparando(true);
    try {
      const payload = await apiRequest('/api/finance/month', {
        method: 'POST',
        body: JSON.stringify({ month: periodo.month, year: periodo.year, action: 'repair_previsto' })
      });
      setData(normalizeFinancialData(payload?.data));
      toast(payload?.changed > 0 ? `${payload.changed} item(ns) com previsto corrigido.` : 'Nenhum item precisava de correção.');
    } catch (_) {
      toast('Não foi possível corrigir os previstos agora.');
    } finally {
      setReparando(false);
    }
  }, [periodo.month, periodo.year]);

  const alternarBloco = useCallback((key) => {
    setBlocosExpandidos((atual) => ({ ...atual, [key]: atual[key] === false ? true : false }));
  }, []);

  const alternarGrupo = useCallback((grupoIndex) => {
    setGruposFechados((atual) => ({ ...atual, [grupoIndex]: atual[grupoIndex] !== true }));
  }, []);

  useEffect(() => {
    let ativo = true;
    setStatus('loading');
    apiRequest(`/api/finance/month?month=${periodo.month}&year=${periodo.year}`)
      .then((payload) => {
        if (!ativo) return;
        setData(normalizeFinancialData(payload?.data));
        setStatus('ok');
      })
      .catch(() => {
        if (ativo) setStatus('erro');
      });
    return () => {
      ativo = false;
    };
  }, [periodo.month, periodo.year]);

  const salvar = useCallback(
    async (proximoData) => {
      setSaveStatus('saving');
      try {
        await apiRequest('/api/finance/month', {
          method: 'POST',
          body: JSON.stringify({ month: periodo.month, year: periodo.year, data: proximoData })
        });
        setSaveStatus('saved');
      } catch (_) {
        setSaveStatus('erro');
      }
    },
    [periodo.month, periodo.year]
  );

  const aplicarEdicao = useCallback(
    (proximoData) => {
      setData(proximoData);
      salvar(proximoData);
    },
    [salvar]
  );

  const alternarRealizado = useCallback(
    async (bloco, realized, valorRealizado, indices) => {
      try {
        const payload = await apiRequest('/api/finance/month', {
          method: 'POST',
          body: JSON.stringify({
            month: periodo.month,
            year: periodo.year,
            action: 'toggle_realized',
            bloco,
            realized,
            valor_realizado: valorRealizado,
            data,
            ...indices
          })
        });
        setData(normalizeFinancialData(payload?.data));
        emitCoinsAwardFeedback(payload);
      } catch (_) {
        toast('Não foi possível salvar essa alteração agora.');
      }
    },
    [data, periodo.month, periodo.year]
  );

  const mudarPeriodo = (proximo) => {
    if (proximo) setPeriodo(proximo);
  };

  const irParaBloco = useCallback((key) => {
    setBlocosExpandidos((atual) => ({ ...atual, [key]: true }));
    requestAnimationFrame(() => {
      document.getElementById(`fz-fin-bloco-${key}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }, []);

  const resumoBlocos = useMemo(() => {
    if (!data) return [];
    const simples = BLOCOS_SIMPLES.map((bloco) => {
      const itens = data[bloco.key] || [];
      return {
        ...bloco,
        doneCount: itens.filter((item) => item.realized).length,
        totalCount: itens.length,
        realizado: totalRealizado(itens),
        previsto: totalPrevisto(itens),
        projetado: totalProjetado(itens)
      };
    });
    const subcatsContas = (data.contas || []).flatMap((grupo) => grupo.subcats || []);
    const contas = {
      ...CONTAS_CONFIG,
      doneCount: subcatsContas.filter((item) => item.realized).length,
      totalCount: subcatsContas.length,
      realizado: totalRealizadoContas(data.contas || []),
      previsto: totalPrevistoContas(data.contas || []),
      projetado: totalProjetadoContas(data.contas || [])
    };
    return [...simples.slice(0, 2), contas, ...simples.slice(2)].sort((a, b) => a.numero - b.numero);
  }, [data]);

  const tituloPeriodo = `${MESES_LABEL[Number(periodo.month)]} de ${periodo.year}`;

  if (status === 'loading') {
    return (
      <Card>
        <p style={{ color: 'var(--text2)', fontSize: 14, margin: 0 }}>Carregando seu mês…</p>
      </Card>
    );
  }

  if (status === 'erro' || !data) {
    return (
      <Card>
        <p style={{ color: 'var(--text2)', fontSize: 14, margin: 0 }}>Não consegui carregar seus dados agora. Tente de novo.</p>
      </Card>
    );
  }

  const receitas = resumoBlocos.find((bloco) => bloco.key === 'receitas') || { realizado: 0, previsto: 0 };
  const outros = resumoBlocos.filter((bloco) => bloco.key !== 'receitas');
  const entrou = receitas.realizado;
  const saiu = outros.reduce((soma, bloco) => soma + bloco.realizado, 0);
  const entrouPrevisto = receitas.previsto;
  const saiuPrevisto = outros.reduce((soma, bloco) => soma + bloco.previsto, 0);
  const entrouProjetado = receitas.projetado;
  const saiuProjetado = outros.reduce((soma, bloco) => soma + bloco.projetado, 0);
  const saldoPrevisto = entrouProjetado - saiuProjetado;
  const pendentes = resumoBlocos.reduce((soma, bloco) => soma + (bloco.totalCount - bloco.doneCount), 0);
  const anyOpen = resumoBlocos.some((bloco) => blocosExpandidos[bloco.key] !== false);

  const alternarTodos = () => {
    const proximo = {};
    resumoBlocos.forEach((bloco) => {
      proximo[bloco.key] = !anyOpen;
    });
    setBlocosExpandidos(proximo);
  };

  return (
    <div className="fz-fin">
      <div className="fz-fin-header">
        <div>
          <div className="fz-fin-eyebrow">MÉTODO DOS 6 BLOCOS</div>
          <h1 className="fz-fin-titulo">Meu Mês</h1>
        </div>
        <div className="fz-fin-mes">
          <button type="button" onClick={() => mudarPeriodo(getPreviousPeriod(periodo.month, periodo.year))} aria-label="Mês anterior">
            <span className="material-symbols-outlined" aria-hidden="true">
              chevron_left
            </span>
          </button>
          <span className="fz-fin-mes__label">{tituloPeriodo}</span>
          <button type="button" onClick={() => mudarPeriodo(getNextPeriod(periodo.month, periodo.year))} aria-label="Próximo mês">
            <span className="material-symbols-outlined" aria-hidden="true">
              chevron_right
            </span>
          </button>
        </div>
        <span className="fz-fin-save-status">
          {saveStatus === 'saving' ? 'Salvando…' : saveStatus === 'saved' ? '✓ Salvo' : saveStatus === 'erro' ? 'Erro ao salvar' : ''}
        </span>
      </div>

      <div className="fz-fin-layout">
        <div className="fz-fin-ledger">
          <div className="fz-fin-controles">
            <div role="group" aria-label="Filtrar lançamentos" className="fz-fin-chips">
              <button type="button" className={filtro === 'all' ? 'is-on' : ''} onClick={() => setFiltro('all')}>
                Todos
              </button>
              <button type="button" className={filtro === 'pend' ? 'is-on' : ''} onClick={() => setFiltro('pend')}>
                Pendentes · {pendentes}
              </button>
              <button type="button" className={filtro === 'paid' ? 'is-on' : ''} onClick={() => setFiltro('paid')}>
                Pagos
              </button>
            </div>
            <label className="fz-fin-busca">
              <span className="material-symbols-outlined" aria-hidden="true">
                search
              </span>
              <span className="fz-sr-only">Buscar lançamento</span>
              <input type="text" placeholder="Buscar lançamento" value={busca} onChange={(event) => setBusca(event.target.value)} />
            </label>
            <button type="button" className="fz-fin-collapse-all" onClick={alternarTodos}>
              {anyOpen ? 'Recolher tudo' : 'Expandir tudo'}
            </button>
          </div>

          {BLOCOS_SIMPLES.slice(0, 2).map((bloco) => (
            <BlocoSimples
              key={bloco.key}
              chave={bloco.key}
              numero={bloco.numero}
              titulo={bloco.titulo}
              sub={bloco.sub}
              cor={bloco.cor}
              suave={bloco.suave}
              addPh={bloco.addPh}
              itens={data[bloco.key] || []}
              expanded={blocosExpandidos[bloco.key] !== false}
              onToggle={() => alternarBloco(bloco.key)}
              onAdd={({ nome, previsto }) => {
                let proximo = addSimpleItem(data, bloco.key);
                const novoIndex = (proximo[bloco.key] || []).length - 1;
                proximo = updateSimpleItemField(proximo, bloco.key, novoIndex, 'nome', nome);
                if (previsto) proximo = updateSimpleItemField(proximo, bloco.key, novoIndex, 'valor_previsto', previsto);
                aplicarEdicao(proximo);
              }}
              onFieldChange={(index, field, value) => aplicarEdicao(updateSimpleItemField(data, bloco.key, index, field, value))}
              onRealizadoChange={(index, value) => aplicarEdicao(updateSimpleItemRealizado(data, bloco.key, index, value))}
              onToggleRealized={(index, realized, valorRealizado) => alternarRealizado(bloco.key, realized, valorRealizado, { item_index: index })}
              onRemove={(index) => aplicarEdicao(removeSimpleItem(data, bloco.key, index))}
              filtro={filtro}
              busca={busca}
            />
          ))}

          <BlocoContas
            numero={CONTAS_CONFIG.numero}
            titulo={CONTAS_CONFIG.titulo}
            sub={CONTAS_CONFIG.sub}
            cor={CONTAS_CONFIG.cor}
            suave={CONTAS_CONFIG.suave}
            addPh={CONTAS_CONFIG.addPh}
            grupos={data.contas || []}
            expanded={blocosExpandidos.contas !== false}
            onToggle={() => alternarBloco('contas')}
            onAddGrupo={({ nome }) => {
              let proximo = addContaGroup(data);
              const novoIndex = (proximo.contas || []).length - 1;
              proximo = updateContaGroupField(proximo, novoIndex, 'nome', nome);
              aplicarEdicao(proximo);
            }}
            onRemoveGrupo={(grupoIndex) => aplicarEdicao(removeContaGroup(data, grupoIndex))}
            onGrupoNomeChange={(grupoIndex, nome) => aplicarEdicao(updateContaGroupField(data, grupoIndex, 'nome', nome))}
            onAddSubcat={(grupoIndex, { nome, previsto }) => {
              let proximo = addContaSubcat(data, grupoIndex);
              const novoIndex = (proximo.contas[grupoIndex]?.subcats || []).length - 1;
              proximo = updateContaSubcatField(proximo, grupoIndex, novoIndex, 'nome', nome);
              if (previsto) proximo = updateContaSubcatField(proximo, grupoIndex, novoIndex, 'valor_previsto', previsto);
              aplicarEdicao(proximo);
            }}
            onFieldChange={(grupoIndex, subcatIndex, field, value) => aplicarEdicao(updateContaSubcatField(data, grupoIndex, subcatIndex, field, value))}
            onRealizadoChange={(grupoIndex, subcatIndex, value) => aplicarEdicao(updateContaSubcatRealizado(data, grupoIndex, subcatIndex, value))}
            onToggleRealized={(grupoIndex, subcatIndex, realized, valorRealizado) =>
              alternarRealizado('contas', realized, valorRealizado, { grupo_index: grupoIndex, subcat_index: subcatIndex })
            }
            onRemoveSubcat={(grupoIndex, subcatIndex) => aplicarEdicao(removeContaSubcat(data, grupoIndex, subcatIndex))}
            filtro={filtro}
            busca={busca}
            gruposFechados={gruposFechados}
            onToggleGrupo={alternarGrupo}
          />

          {BLOCOS_SIMPLES.slice(2).map((bloco) => (
            <BlocoSimples
              key={bloco.key}
              chave={bloco.key}
              numero={bloco.numero}
              titulo={bloco.titulo}
              sub={bloco.sub}
              cor={bloco.cor}
              suave={bloco.suave}
              addPh={bloco.addPh}
              itens={data[bloco.key] || []}
              expanded={blocosExpandidos[bloco.key] !== false}
              onToggle={() => alternarBloco(bloco.key)}
              onAdd={({ nome, previsto }) => {
                let proximo = addSimpleItem(data, bloco.key);
                const novoIndex = (proximo[bloco.key] || []).length - 1;
                proximo = updateSimpleItemField(proximo, bloco.key, novoIndex, 'nome', nome);
                if (previsto) proximo = updateSimpleItemField(proximo, bloco.key, novoIndex, 'valor_previsto', previsto);
                aplicarEdicao(proximo);
              }}
              onFieldChange={(index, field, value) => aplicarEdicao(updateSimpleItemField(data, bloco.key, index, field, value))}
              onRealizadoChange={(index, value) => aplicarEdicao(updateSimpleItemRealizado(data, bloco.key, index, value))}
              onToggleRealized={(index, realized, valorRealizado) => alternarRealizado(bloco.key, realized, valorRealizado, { item_index: index })}
              onRemove={(index) => aplicarEdicao(removeSimpleItem(data, bloco.key, index))}
              filtro={filtro}
              busca={busca}
            />
          ))}
        </div>

        <aside className="fz-fin-aside">
          <SaldoCard
            saldoRealizado={entrou - saiu}
            entrou={entrou}
            saiu={saiu}
            entrouPrevisto={entrouPrevisto}
            saiuPrevisto={saiuPrevisto}
            saldoPrevisto={saldoPrevisto}
            pendentes={pendentes}
          />
          <SequenciaCard blocos={resumoBlocos} onIr={irParaBloco} />
          <AtalhosCard onRepararPrevistos={repararPrevistos} reparando={reparando} />
        </aside>
      </div>

      <style jsx global>{`
        .fz-fin {
          display: flex;
          flex-direction: column;
          gap: 20px;
        }

        .fz-sr-only {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip: rect(0 0 0 0);
        }

        .fz-fin-header {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 16px;
        }

        .fz-fin-eyebrow {
          font-size: 11px;
          font-weight: 600;
          letter-spacing: 1.6px;
          color: var(--text2);
        }

        .fz-fin-titulo {
          margin: 2px 0 0;
          font-family: var(--font-display);
          font-size: 26px;
          font-weight: 800;
          color: var(--text);
        }

        .fz-fin-mes {
          display: flex;
          align-items: center;
          gap: 4px;
          background: var(--bg-card);
          border: 1px solid var(--border);
          border-radius: 12px;
          padding: 4px;
        }

        .fz-fin-mes button {
          width: 36px;
          height: 36px;
          min-width: 36px;
          min-height: 36px;
          border: 0;
          background: transparent;
          border-radius: 9px;
          color: var(--text);
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
        }

        .fz-fin-mes__label {
          min-width: 150px;
          text-align: center;
          font-weight: 700;
          font-size: 14px;
          color: var(--text);
        }

        .fz-fin-save-status {
          margin-left: auto;
          font-size: 12px;
          color: var(--text3);
        }

        .fz-fin-layout {
          display: flex;
          flex-wrap: wrap;
          gap: 24px;
          align-items: flex-start;
        }

        .fz-fin-ledger {
          flex: 999 1 540px;
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .fz-fin-aside {
          flex: 1 1 260px;
          max-width: 300px;
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .fz-fin-controles {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 10px;
        }

        .fz-fin-chips {
          display: flex;
          gap: 4px;
          background: var(--bg-card);
          border: 1px solid var(--border);
          border-radius: 12px;
          padding: 4px;
        }

        .fz-fin-chips button {
          height: 32px;
          min-height: 32px;
          padding: 0 12px;
          border: 0;
          border-radius: 8px;
          background: transparent;
          color: var(--text2);
          font-weight: 600;
          font-size: 12px;
          cursor: pointer;
        }

        .fz-fin-chips button.is-on {
          background: var(--text);
          color: #fff;
        }

        .fz-fin-busca {
          flex: 1 1 200px;
          display: flex;
          align-items: center;
          gap: 8px;
          height: 40px;
          padding: 0 12px;
          background: var(--bg-card);
          border: 1px solid var(--border);
          border-radius: 12px;
          color: var(--text2);
        }

        .fz-fin-busca .material-symbols-outlined {
          font-size: 18px;
        }

        .fz-fin-busca input {
          flex: 1;
          min-width: 0;
          border: 0;
          background: transparent;
          font-size: 13px;
          color: var(--text);
          outline: none;
        }

        .fz-fin-collapse-all {
          height: 40px;
          min-height: 40px;
          padding: 0 14px;
          border-radius: 12px;
          border: 1px solid var(--border);
          background: var(--bg-card);
          color: var(--text);
          font-weight: 600;
          font-size: 12px;
          cursor: pointer;
          white-space: nowrap;
        }

        .fz-fin-bloco-header {
          width: 100%;
          display: flex;
          align-items: center;
          gap: 14px;
          padding: 0;
          margin-bottom: 14px;
          border: 0;
          background: transparent;
          text-align: left;
          cursor: pointer;
        }

        .fz-fin-bloco-num {
          flex-shrink: 0;
          width: 36px;
          height: 36px;
          border-radius: 10px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 800;
          font-size: 14px;
        }

        .fz-fin-bloco-info {
          flex: 1;
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 2px;
        }

        .fz-fin-bloco-titulo {
          font-size: 16px;
          font-weight: 700;
        }

        .fz-fin-bloco-sub {
          font-size: 12px;
          color: var(--text3);
        }

        .fz-fin-bloco-resumo {
          flex-shrink: 0;
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 4px;
          min-width: 170px;
        }

        .fz-fin-bloco-valores {
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 1px;
        }

        .fz-fin-bloco-valor {
          font-family: 'Space Mono', monospace;
          font-weight: 700;
          font-size: 14px;
          color: var(--text);
        }

        .fz-fin-bloco-valor-previsto {
          font-size: 11px;
          color: var(--text3);
          white-space: nowrap;
        }

        .fz-fin-bloco-progresso {
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 11px;
          color: var(--text3);
          white-space: nowrap;
        }

        .fz-fin-bloco-bar {
          display: block;
          width: 64px;
          height: 5px;
          border-radius: 999px;
          background: var(--border);
          overflow: hidden;
        }

        .fz-fin-bloco-bar__fill {
          display: block;
          height: 100%;
        }

        .fz-fin-bloco-chevron {
          flex-shrink: 0;
          color: var(--text2);
          transition: transform 0.15s ease;
        }

        .fz-fin-bloco-body {
          display: flex;
          flex-direction: column;
          gap: 0;
        }

        .fz-fin-row {
          display: grid;
          grid-template-columns: 40px minmax(0, 1fr) 96px 108px 108px 68px;
          gap: 10px;
          align-items: center;
          padding: 8px 4px;
          border-top: 1px solid var(--border);
        }

        .fz-fin-row--head {
          border-top: 0;
          border-bottom: 1px solid var(--border);
          padding: 0 4px 8px;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.06em;
          color: var(--text3);
          text-transform: uppercase;
        }

        .fz-fin-check {
          width: 28px;
          height: 28px;
          min-width: 28px;
          min-height: 28px;
          border-radius: 50%;
          border: 2px solid var(--border-strong);
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          padding: 0;
          color: #fff;
          flex-shrink: 0;
        }

        .fz-fin-check .material-symbols-outlined {
          font-size: 16px;
        }

        .fz-fin-nome {
          min-width: 0;
        }

        .fz-fin-nome__texto {
          display: block;
          font-size: 14px;
          font-weight: 600;
          color: var(--text);
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .fz-fin-pill {
          display: inline-flex;
          align-items: center;
          padding: 3px 9px;
          border-radius: 999px;
          font-size: 11px;
          font-weight: 600;
          background: var(--bg);
          color: var(--text3);
          white-space: nowrap;
        }

        .fz-fin-pill.is-pago {
          background: var(--green-dim);
          color: var(--green-dark);
        }

        .fz-fin-previsto,
        .fz-fin-realizado {
          text-align: right;
        }

        .fz-fin-valor {
          font-family: 'Space Mono', monospace;
          font-size: 13px;
          color: var(--text2);
          white-space: nowrap;
        }

        .fz-fin-valor--real {
          font-weight: 700;
        }

        .fz-fin-valor-vazio {
          font-family: 'Space Mono', monospace;
          font-size: 13px;
          color: var(--text3);
        }

        .fz-fin-definir {
          border: 0;
          background: transparent;
          font-size: 12px;
          font-weight: 700;
          text-decoration: underline dashed;
          cursor: pointer;
          padding: 0;
        }

        .fz-fin-valor-input {
          width: 100%;
          box-sizing: border-box;
          text-align: right;
          font-family: 'Space Mono', monospace;
          font-size: 13px;
        }

        .fz-fin-valor-input--real {
          border-color: var(--green-mid);
          background: var(--green-dim);
          color: var(--green-dark);
          font-weight: 700;
        }

        .fz-fin-acoes {
          display: flex;
          justify-content: flex-end;
          gap: 2px;
          opacity: 0.35;
          transition: opacity 0.15s ease;
        }

        .fz-fin-row:hover .fz-fin-acoes,
        .fz-fin-row:focus-within .fz-fin-acoes {
          opacity: 1;
        }

        .fz-fin-act {
          width: 28px;
          height: 28px;
          min-width: 28px;
          min-height: 28px;
          border: 0;
          background: transparent;
          border-radius: 8px;
          color: var(--text3);
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          flex-shrink: 0;
        }

        .fz-fin-act .material-symbols-outlined {
          font-size: 16px;
        }

        .fz-fin-act--del:hover {
          color: var(--red);
        }

        .fz-fin-vazio {
          padding: 10px 4px;
          margin: 0;
          font-size: 13px;
          color: var(--text3);
        }

        .fz-fin-addrow {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 8px;
          margin-top: 10px;
          padding-top: 10px;
          border-top: 1px solid var(--border);
        }

        .fz-fin-addrow__nome {
          flex: 1 1 200px;
          min-width: 0;
          border-style: dashed !important;
        }

        .fz-fin-addrow__previsto {
          flex: 0 0 130px;
          text-align: right;
          font-family: 'Space Mono', monospace;
          border-style: dashed !important;
        }

        .fz-fin-addrow__btn {
          height: 44px;
          padding: 0 16px;
          border-radius: 10px;
          border: 1.5px solid;
          background: var(--bg-card);
          font-weight: 700;
          font-size: 13px;
          cursor: pointer;
        }

        .fz-fin-add-sub {
          margin-left: 36px;
        }

        .fz-fin-grupo {
          padding-top: 10px;
          border-top: 1px solid var(--border);
        }

        .fz-fin-grupo-header {
          display: flex;
          align-items: center;
          gap: 8px;
          padding-bottom: 6px;
        }

        .fz-fin-grupo-toggle {
          flex-shrink: 0;
          width: 28px;
          height: 28px;
          min-width: 28px;
          min-height: 28px;
          border: 0;
          background: transparent;
          color: var(--text2);
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
        }

        .fz-fin-grupo-nome {
          flex: 1;
          min-width: 0;
          font-weight: 700;
        }

        .fz-fin-grupo-meta {
          flex-shrink: 0;
          font-size: 12px;
          color: var(--text3);
          white-space: nowrap;
        }

        .fz-fin-grupo-subtotal {
          flex-shrink: 0;
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 1px;
          font-family: 'Space Mono', monospace;
          font-weight: 700;
          font-size: 13px;
          min-width: 90px;
          text-align: right;
        }

        .fz-fin-grupo-subtotal__previsto {
          font-family: 'Inter', sans-serif;
          font-weight: 600;
          font-size: 11px;
          color: var(--text3);
          white-space: nowrap;
        }

        .fz-fin-saldo-card {
          background: var(--text);
          color: #fff;
        }

        .fz-fin-saldo-topo {
          display: flex;
          flex-direction: column;
          gap: 10px;
          margin: 0 0 16px;
        }

        .fz-fin-saldo-bloco {
          min-width: 0;
        }

        .fz-fin-saldo-label {
          font-size: 11px;
          font-weight: 600;
          letter-spacing: 0.1em;
          color: rgba(255, 255, 255, 0.72);
        }

        .fz-fin-saldo-valor {
          font-family: 'Space Mono', monospace;
          font-size: 26px;
          font-weight: 700;
          margin-top: 4px;
          white-space: nowrap;
        }

        .fz-fin-saldo-valor--previsto {
          font-size: 18px;
        }

        .fz-fin-saldo-linhas {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .fz-fin-saldo-linhas > div {
          display: flex;
          justify-content: space-between;
          font-size: 13px;
        }

        .fz-fin-saldo-linhas span {
          color: rgba(255, 255, 255, 0.78);
        }

        .fz-fin-saldo-linhas strong {
          font-family: 'Space Mono', monospace;
        }

        .fz-fin-saldo-linha-dupla {
          align-items: flex-start;
        }

        .fz-fin-saldo-linha-dupla__valores {
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 2px;
        }

        .fz-fin-saldo-linha-dupla__valores strong {
          font-family: 'Space Mono', monospace;
        }

        .fz-fin-saldo-linha-dupla__valores small {
          font-size: 10px;
          font-weight: 400;
          color: rgba(255, 255, 255, 0.55);
          white-space: nowrap;
        }

        .fz-fin-saldo-divisor {
          height: 1px;
          background: rgba(255, 255, 255, 0.16);
          margin: 2px 0;
        }

        .fz-fin-aside-titulo {
          font-size: 11px;
          font-weight: 600;
          letter-spacing: 0.1em;
          color: var(--text2);
          margin-bottom: 12px;
        }

        .fz-fin-sequencia {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .fz-fin-sequencia__item {
          display: flex;
          flex-direction: column;
          gap: 4px;
          padding: 8px 6px;
          border: 0;
          background: transparent;
          border-radius: 10px;
          cursor: pointer;
          text-align: left;
        }

        .fz-fin-sequencia__item:hover {
          background: var(--bg-hover);
        }

        .fz-fin-sequencia__linha {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .fz-fin-sequencia__dot {
          flex-shrink: 0;
          width: 9px;
          height: 9px;
          border-radius: 50%;
        }

        .fz-fin-sequencia__nome {
          flex: 1;
          min-width: 0;
          font-size: 13px;
          font-weight: 600;
          color: var(--text);
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .fz-fin-sequencia__done {
          display: block;
          font-family: 'Space Mono', monospace;
          font-size: 11px;
          color: var(--text3);
          white-space: nowrap;
          text-align: right;
        }

        .fz-fin-sequencia__bar {
          display: block;
          height: 5px;
          border-radius: 999px;
          background: var(--border);
          overflow: hidden;
        }

        .fz-fin-sequencia__bar-fill {
          display: block;
          height: 100%;
        }

        .fz-fin-atalhos {
          display: grid;
          grid-template-columns: auto 1fr;
          gap: 8px 10px;
          font-size: 13px;
          color: var(--text2);
          align-items: center;
        }

        .fz-fin-atalhos__tecla {
          font-family: 'Space Mono', monospace;
          font-size: 11px;
          padding: 2px 7px;
          border-radius: 6px;
          background: var(--bg);
          color: var(--text);
        }

        .fz-fin-reparar {
          margin-top: 12px;
          width: 100%;
          padding: 8px 10px;
          font-size: 12px;
          font-weight: 600;
          color: var(--text2);
          background: var(--bg);
          border: 1px dashed var(--border-strong);
          border-radius: 8px;
          cursor: pointer;
        }

        .fz-fin-reparar:disabled {
          opacity: 0.6;
          cursor: default;
        }
      `}</style>
    </div>
  );
}
