'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { normalizeFinancialData } from '@/src/modules/finance/domain/defaults';
import {
  addSimpleItem,
  removeSimpleItem,
  updateSimpleItemField,
  addContaGroup,
  removeContaGroup,
  updateContaGroupField,
  addContaSubcat,
  removeContaSubcat,
  updateContaSubcatField,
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

const BLOCOS_SIMPLES = [
  { key: 'receitas', titulo: '1. Receitas' },
  { key: 'pagar-primeiro', titulo: '2. Se Pagar Primeiro' },
  { key: 'doar', titulo: '3. Doar' },
  { key: 'investimentos', titulo: '5. Investimentos' },
  { key: 'desfrute', titulo: '6. Desfrute' }
];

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

function resumoBloco(itens) {
  const total = itens.length;
  if (total === 0) return 'Nenhum item ainda';
  const realizados = itens.filter((item) => item.realized).length;
  return `${total} ${total === 1 ? 'item' : 'itens'} · ${realizados} de ${total} realizados`;
}

function BlocoHeader({ titulo, resumo, expanded, onToggle }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={expanded}
      className="fz-card__header"
      style={{ width: '100%', background: 'none', border: 0, padding: 0, margin: '0 0 16px', cursor: 'pointer', textAlign: 'left' }}
    >
      <span style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
        <span className="material-symbols-outlined" aria-hidden="true" style={{ color: 'var(--text2)' }}>
          {expanded ? 'expand_more' : 'chevron_right'}
        </span>
        <h2 className="fz-card__titulo">{titulo}</h2>
      </span>
      <span style={{ fontSize: 12, color: 'var(--text3)', whiteSpace: 'nowrap' }}>{resumo}</span>
    </button>
  );
}

function ItemRow({ item, onFieldChange, onToggleRealized, onRemove }) {
  const realized = Boolean(item.realized);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0' }}>
      <input
        className="input"
        type="text"
        placeholder="Descrição"
        value={item.nome || ''}
        onChange={(event) => onFieldChange('nome', event.target.value)}
        style={{
          flex: 2,
          textDecoration: realized ? 'line-through' : 'none',
          color: realized ? 'var(--text3)' : 'var(--text)'
        }}
      />
      <input
        className="input"
        type="text"
        inputMode="decimal"
        placeholder="Previsto"
        value={item.valor_previsto ?? item.valor ?? ''}
        onChange={(event) => onFieldChange('valor_previsto', event.target.value)}
        style={{ flex: 1, width: 120 }}
      />
      {realized ? (
        <input
          className="input"
          type="text"
          inputMode="decimal"
          placeholder="Realizado"
          value={item.valor_realizado ?? ''}
          onChange={(event) => onFieldChange('valor_realizado', event.target.value)}
          style={{
            flex: 1,
            width: 120,
            borderColor: 'var(--green-mid)',
            background: 'var(--green-dim)',
            color: 'var(--green-dark)',
            fontWeight: 700
          }}
        />
      ) : (
        <div style={{ flex: 1, width: 120 }} aria-hidden="true" />
      )}
      <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, color: 'var(--text2)', whiteSpace: 'nowrap' }}>
        <input
          type="checkbox"
          checked={realized}
          onChange={(event) => onToggleRealized(event.target.checked)}
        />
        Realizado
      </label>
      <button
        type="button"
        onClick={onRemove}
        aria-label="Remover item"
        style={{ background: 'none', border: 0, cursor: 'pointer', color: 'var(--red)', display: 'flex' }}
      >
        <span className="material-symbols-outlined" aria-hidden="true" style={{ fontSize: 18 }}>
          delete
        </span>
      </button>
    </div>
  );
}

function BlocoSimples({ titulo, itens, expanded, onToggle, onAdd, onFieldChange, onToggleRealized, onRemove }) {
  return (
    <Card>
      <BlocoHeader titulo={titulo} resumo={resumoBloco(itens)} expanded={expanded} onToggle={onToggle} />
      {expanded ? (
        <>
          {itens.length === 0 ? <p style={{ fontSize: 13, color: 'var(--text3)' }}>Nenhum item ainda.</p> : null}
          {itens.map((item, index) => (
            <ItemRow
              key={index}
              item={item}
              onFieldChange={(field, value) => onFieldChange(index, field, value)}
              onToggleRealized={(realized) => onToggleRealized(index, realized, item.valor_realizado || item.valor_previsto || '0')}
              onRemove={() => onRemove(index)}
            />
          ))}
          <button type="button" className="btn-secondary" onClick={onAdd} style={{ marginTop: 10, width: 'auto', padding: '8px 16px' }}>
            + Adicionar item
          </button>
        </>
      ) : null}
    </Card>
  );
}

function BlocoContas({ grupos, expanded, onToggle, onAddGrupo, onRemoveGrupo, onGrupoNomeChange, onAddSubcat, onFieldChange, onToggleRealized, onRemoveSubcat }) {
  return (
    <Card>
      <BlocoHeader titulo="4. Pagar as Contas" resumo={resumoBloco(grupos.flatMap((grupo) => grupo.subcats || []))} expanded={expanded} onToggle={onToggle} />
      {expanded ? (
        <>
      {grupos.length === 0 ? <p style={{ fontSize: 13, color: 'var(--text3)' }}>Nenhuma categoria ainda.</p> : null}
      {grupos.map((grupo, grupoIndex) => (
        <div key={grupoIndex} style={{ marginBottom: 16, paddingBottom: 12, borderBottom: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <input
              className="input"
              type="text"
              placeholder="Categoria (ex.: Habitação)"
              value={grupo.nome || ''}
              onChange={(event) => onGrupoNomeChange(grupoIndex, event.target.value)}
              style={{ fontWeight: 700 }}
            />
            <button
              type="button"
              onClick={() => onRemoveGrupo(grupoIndex)}
              aria-label="Remover categoria"
              style={{ background: 'none', border: 0, cursor: 'pointer', color: 'var(--red)', display: 'flex' }}
            >
              <span className="material-symbols-outlined" aria-hidden="true" style={{ fontSize: 18 }}>
                delete
              </span>
            </button>
          </div>
          {(grupo.subcats || []).map((subcat, subcatIndex) => (
            <ItemRow
              key={subcatIndex}
              item={subcat}
              onFieldChange={(field, value) => onFieldChange(grupoIndex, subcatIndex, field, value)}
              onToggleRealized={(realized) =>
                onToggleRealized(grupoIndex, subcatIndex, realized, subcat.valor_realizado || subcat.valor_previsto || '0')
              }
              onRemove={() => onRemoveSubcat(grupoIndex, subcatIndex)}
            />
          ))}
          <button
            type="button"
            className="btn-secondary"
            onClick={() => onAddSubcat(grupoIndex)}
            style={{ marginTop: 6, width: 'auto', padding: '6px 14px', fontSize: 12 }}
          >
            + Adicionar subcategoria
          </button>
        </div>
      ))}
      <button type="button" className="btn-secondary" onClick={onAddGrupo} style={{ width: 'auto', padding: '8px 16px' }}>
        + Adicionar categoria
      </button>
        </>
      ) : null}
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

  const alternarBloco = useCallback((key) => {
    setBlocosExpandidos((atual) => ({ ...atual, [key]: atual[key] === false ? true : false }));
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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            onClick={() => mudarPeriodo(getPreviousPeriod(periodo.month, periodo.year))}
            aria-label="Mês anterior"
            style={{ background: 'none', border: '1px solid var(--border)', borderRadius: 8, cursor: 'pointer', padding: 4, display: 'flex' }}
          >
            <span className="material-symbols-outlined" aria-hidden="true">chevron_left</span>
          </button>
          <h3 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 16, color: 'var(--text)' }}>{tituloPeriodo}</h3>
          <button
            type="button"
            onClick={() => mudarPeriodo(getNextPeriod(periodo.month, periodo.year))}
            aria-label="Próximo mês"
            style={{ background: 'none', border: '1px solid var(--border)', borderRadius: 8, cursor: 'pointer', padding: 4, display: 'flex' }}
          >
            <span className="material-symbols-outlined" aria-hidden="true">chevron_right</span>
          </button>
        </div>
        <span style={{ fontSize: 12, color: 'var(--text3)' }}>
          {saveStatus === 'saving' ? 'Salvando…' : saveStatus === 'saved' ? '✓ Salvo' : saveStatus === 'erro' ? 'Erro ao salvar' : ''}
        </span>
      </div>

      {BLOCOS_SIMPLES.map(({ key, titulo }) => (
        <BlocoSimples
          key={key}
          titulo={titulo}
          itens={data[key] || []}
          expanded={blocosExpandidos[key] !== false}
          onToggle={() => alternarBloco(key)}
          onAdd={() => setData(addSimpleItem(data, key))}
          onFieldChange={(index, field, value) => aplicarEdicao(updateSimpleItemField(data, key, index, field, value))}
          onToggleRealized={(index, realized, valorRealizado) =>
            alternarRealizado(key, realized, valorRealizado, { item_index: index })
          }
          onRemove={(index) => aplicarEdicao(removeSimpleItem(data, key, index))}
        />
      ))}

      <BlocoContas
        grupos={data.contas || []}
        expanded={blocosExpandidos.contas !== false}
        onToggle={() => alternarBloco('contas')}
        onAddGrupo={() => setData(addContaGroup(data))}
        onRemoveGrupo={(grupoIndex) => aplicarEdicao(removeContaGroup(data, grupoIndex))}
        onGrupoNomeChange={(grupoIndex, nome) => aplicarEdicao(updateContaGroupField(data, grupoIndex, 'nome', nome))}
        onAddSubcat={(grupoIndex) => setData(addContaSubcat(data, grupoIndex))}
        onFieldChange={(grupoIndex, subcatIndex, field, value) =>
          aplicarEdicao(updateContaSubcatField(data, grupoIndex, subcatIndex, field, value))
        }
        onToggleRealized={(grupoIndex, subcatIndex, realized, valorRealizado) =>
          alternarRealizado('contas', realized, valorRealizado, { grupo_index: grupoIndex, subcat_index: subcatIndex })
        }
        onRemoveSubcat={(grupoIndex, subcatIndex) => aplicarEdicao(removeContaSubcat(data, grupoIndex, subcatIndex))}
      />
    </div>
  );
}
