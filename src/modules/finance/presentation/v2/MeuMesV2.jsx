'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { normalizeFinancialData } from '@/src/modules/finance/domain/defaults';
import {
  parseCurrency,
  totalPrevisto,
  totalPrevistoContas,
  totalRealizado,
  totalRealizadoContas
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

// Mesma ordem/numeração que o editor desktop (finance-desktop-editor.jsx) —
// "4. Contas" continua antes de Investimentos/Desfrute por convenção já
// estabelecida no projeto, mesmo vindo depois deles no array de blocos
// simples.
const BLOCOS_ORDEM = [
  { key: 'receitas', titulo: '1. Receitas' },
  { key: 'pagar-primeiro', titulo: '2. Se Pagar 1º' },
  { key: 'doar', titulo: '3. Doar' },
  { key: 'contas', titulo: '4. Contas' },
  { key: 'investimentos', titulo: '5. Investimentos' },
  { key: 'desfrute', titulo: '6. Desfrute' }
];

function fmtBRL(value) {
  const n = parseCurrency(value);
  return (n < 0 ? '−' : '') + 'R$ ' + Math.abs(n).toLocaleString('pt-BR', { minimumFractionDigits: 2 });
}

// Ao marcar como Pago, usa o Realizado já digitado (se for um valor real,
// não "0") ou copia o Previsto — "||" sozinho não serve aqui porque a
// string "0" é truthy em JS e travava o fallback pro Previsto.
function valorParaToggle(item) {
  return parseCurrency(item.valor_realizado) > 0 ? item.valor_realizado : (item.valor_previsto || item.valor || '0');
}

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
          sourceId: 'meu-mes-v2',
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

function blocoTotais(data, key) {
  if (key === 'contas') {
    return { previsto: totalPrevistoContas(data?.contas), realizado: totalRealizadoContas(data?.contas) };
  }
  return { previsto: totalPrevisto(data?.[key]), realizado: totalRealizado(data?.[key]) };
}

function ItemRowV2({ item, onFieldChange, onRealizadoChange, onToggleRealized, onRemove }) {
  const realized = Boolean(item.realized);

  return (
    <div className="fz-mm-item">
      <button
        type="button"
        className={`fz-mm-item__toggle ${realized ? 'is-on' : ''}`}
        onClick={() => onToggleRealized(!realized)}
        aria-pressed={realized}
        aria-label={realized ? 'Marcar como não realizado' : 'Marcar como realizado'}
      >
        {realized ? (
          <span className="material-symbols-outlined" aria-hidden="true">check</span>
        ) : null}
      </button>

      <div className="fz-mm-item__body">
        <input
          type="text"
          className="fz-mm-item__nome"
          placeholder="Descrição"
          value={item.nome || ''}
          onChange={(event) => onFieldChange('nome', event.target.value)}
          style={{ textDecoration: realized ? 'line-through' : 'none', color: realized ? 'var(--text3)' : 'var(--text)' }}
        />
        {realized ? <span className="fz-mm-item__status">Pago</span> : null}
        <div className="fz-mm-item__valores">
          <input
            type="text"
            inputMode="decimal"
            className="fz-mm-item__valor"
            placeholder="Previsto"
            value={item.valor_previsto ?? item.valor ?? ''}
            onChange={(event) => onFieldChange('valor_previsto', event.target.value)}
          />
          {realized ? (
            <input
              type="text"
              inputMode="decimal"
              className="fz-mm-item__valor fz-mm-item__valor--real"
              placeholder="Realizado"
              value={item.valor_realizado ?? ''}
              onChange={(event) => onRealizadoChange(event.target.value)}
            />
          ) : null}
        </div>
      </div>

      <button type="button" className="fz-mm-item__remover" onClick={onRemove} aria-label="Remover item">
        <span className="material-symbols-outlined" aria-hidden="true">delete</span>
      </button>
    </div>
  );
}

function BlocoHeaderV2({ titulo, realizado, previsto, aberto, onToggle }) {
  const pct = previsto > 0 ? Math.min(100, Math.round((realizado / previsto) * 100)) : 0;
  return (
    <button type="button" className="fz-mm-bloco__header" onClick={onToggle} aria-expanded={aberto}>
      <span className="fz-mm-bloco__header-top">
        <span className="fz-mm-bloco__titulo">
          <span className="material-symbols-outlined" aria-hidden="true" style={{ transform: aberto ? 'rotate(90deg)' : 'none' }}>
            chevron_right
          </span>
          {titulo}
        </span>
        <span className="fz-mm-bloco__valores">
          <span className="fz-mm-bloco__realizado">{fmtBRL(realizado)}</span>
          {previsto > 0 ? <span className="fz-mm-bloco__previsto">de {fmtBRL(previsto)}</span> : null}
        </span>
      </span>
      {previsto > 0 ? (
        <span className="fz-mm-bloco__bar">
          <span className="fz-mm-bloco__bar-fill" style={{ width: `${pct}%` }} />
        </span>
      ) : null}
    </button>
  );
}

/**
 * Meu Mês v2 (ver docs/plano-plataforma-e-shell-v2.md, Etapa C) — mesmos
 * dados e a mesma API do editor desktop (finance-desktop-editor.jsx) e as
 * mesmas funções puras de edição (finance-month-editor.js); só a
 * apresentação é nova, pensada pra mobile: os 6 blocos em acordeão, um
 * aberto por vez, igual à tela "Meu mês" do mockup de referência (cores e
 * fonte reais do projeto).
 *
 * Simplificação consciente em relação ao mockup: ao abrir um bloco, mostra
 * a lista completa e editável (nome, previsto, realizado), não só uma
 * prévia de 3 pendentes com "ver todos" — a funcionalidade de preencher o
 * mês é o que importa aqui; a prévia compacta pode vir depois se fizer
 * falta.
 */
export default function MeuMesV2() {
  const [periodo, setPeriodo] = useState(() => {
    const agora = new Date();
    return { month: String(agora.getMonth() + 1).padStart(2, '0'), year: String(agora.getFullYear()) };
  });
  const [data, setData] = useState(null);
  const [status, setStatus] = useState('loading');
  const [saveStatus, setSaveStatus] = useState('idle');
  const [blocoAberto, setBlocoAberto] = useState('receitas');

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

  if (status === 'loading' || !data) {
    return <p className="fz-mm-feedback">Carregando seu mês…</p>;
  }

  if (status === 'erro') {
    return <p className="fz-mm-feedback">Não consegui carregar seus dados agora. Tente de novo.</p>;
  }

  const totais = BLOCOS_ORDEM.map((bloco) => ({ ...bloco, ...blocoTotais(data, bloco.key) }));
  const receitasTotais = totais.find((bloco) => bloco.key === 'receitas');
  const outrosTotais = totais.filter((bloco) => bloco.key !== 'receitas');

  const saldoPrevisto = (receitasTotais?.previsto || 0) - outrosTotais.reduce((sum, bloco) => sum + bloco.previsto, 0);
  const saldoRealizado = (receitasTotais?.realizado || 0) - outrosTotais.reduce((sum, bloco) => sum + bloco.realizado, 0);
  const fecha = saldoPrevisto >= 0;

  return (
    <div className="fz-mm">
      <div className="fz-mm-nav">
        <button type="button" onClick={() => mudarPeriodo(getPreviousPeriod(periodo.month, periodo.year))} aria-label="Mês anterior">
          <span className="material-symbols-outlined" aria-hidden="true">chevron_left</span>
        </button>
        <span className="fz-mm-nav__label">
          {MESES_LABEL[Number(periodo.month)]} de {periodo.year}
        </span>
        <button type="button" onClick={() => mudarPeriodo(getNextPeriod(periodo.month, periodo.year))} aria-label="Próximo mês">
          <span className="material-symbols-outlined" aria-hidden="true">chevron_right</span>
        </button>
      </div>

      <section className="fz-mm-saldo">
        <div className="fz-mm-saldo__grid">
          <div className="fz-mm-saldo__item">
            <span>SALDO PREVISTO</span>
            <strong style={{ color: fecha ? 'var(--green-dark)' : 'var(--red)' }}>{fmtBRL(saldoPrevisto)}</strong>
            <small>o mês inteiro</small>
          </div>
          <div className="fz-mm-saldo__item">
            <span>SALDO REALIZADO</span>
            <strong style={{ color: saldoRealizado >= 0 ? 'var(--green-dark)' : 'var(--red)' }}>{fmtBRL(saldoRealizado)}</strong>
            <small>até hoje</small>
          </div>
        </div>
        <div className="fz-mm-saldo__veredito" style={{ background: fecha ? 'var(--green-dim)' : 'var(--red-dim)' }}>
          <span className="material-symbols-outlined" aria-hidden="true" style={{ color: fecha ? 'var(--green-dark)' : 'var(--red)' }}>
            {fecha ? 'task_alt' : 'warning'}
          </span>
          <span>
            {fecha
              ? `A previsão fecha com sobra de ${fmtBRL(saldoPrevisto)}.`
              : `A previsão não fecha: faltam ${fmtBRL(Math.abs(saldoPrevisto))}.`}
          </span>
        </div>
      </section>

      <div className="fz-mm-blocos">
        {totais.map((bloco) => {
          const aberto = blocoAberto === bloco.key;
          return (
            <div key={bloco.key} className="fz-mm-bloco">
              <BlocoHeaderV2
                titulo={bloco.titulo}
                realizado={bloco.realizado}
                previsto={bloco.previsto}
                aberto={aberto}
                onToggle={() => setBlocoAberto(aberto ? null : bloco.key)}
              />

              {aberto ? (
                <div className="fz-mm-bloco__body">
                  {bloco.key === 'contas' ? (
                    <>
                      {(data.contas || []).map((grupo, grupoIndex) => (
                        <div key={grupoIndex} className="fz-mm-grupo">
                          <div className="fz-mm-grupo__header">
                            <input
                              type="text"
                              className="fz-mm-grupo__nome"
                              placeholder="Categoria"
                              value={grupo.nome || ''}
                              onChange={(event) => aplicarEdicao(updateContaGroupField(data, grupoIndex, 'nome', event.target.value))}
                            />
                            <button
                              type="button"
                              className="fz-mm-item__remover"
                              onClick={() => aplicarEdicao(removeContaGroup(data, grupoIndex))}
                              aria-label="Remover categoria"
                            >
                              <span className="material-symbols-outlined" aria-hidden="true">delete</span>
                            </button>
                          </div>
                          {(grupo.subcats || []).map((subcat, subcatIndex) => (
                            <ItemRowV2
                              key={subcatIndex}
                              item={subcat}
                              onFieldChange={(field, value) =>
                                aplicarEdicao(updateContaSubcatField(data, grupoIndex, subcatIndex, field, value))
                              }
                              onRealizadoChange={(value) =>
                                aplicarEdicao(updateContaSubcatRealizado(data, grupoIndex, subcatIndex, value))
                              }
                              onToggleRealized={(realized) =>
                                alternarRealizado('contas', realized, valorParaToggle(subcat), {
                                  grupo_index: grupoIndex,
                                  subcat_index: subcatIndex
                                })
                              }
                              onRemove={() => aplicarEdicao(removeContaSubcat(data, grupoIndex, subcatIndex))}
                            />
                          ))}
                          <button
                            type="button"
                            className="fz-mm-add fz-mm-add--sub"
                            onClick={() => setData(addContaSubcat(data, grupoIndex))}
                          >
                            + Adicionar subcategoria
                          </button>
                        </div>
                      ))}
                      <button type="button" className="fz-mm-add" onClick={() => setData(addContaGroup(data))}>
                        + Adicionar categoria
                      </button>
                    </>
                  ) : (
                    <>
                      {(data[bloco.key] || []).length === 0 ? <p className="fz-mm-vazio">Nenhum item ainda.</p> : null}
                      {(data[bloco.key] || []).map((item, index) => (
                        <ItemRowV2
                          key={index}
                          item={item}
                          onFieldChange={(field, value) => aplicarEdicao(updateSimpleItemField(data, bloco.key, index, field, value))}
                          onRealizadoChange={(value) => aplicarEdicao(updateSimpleItemRealizado(data, bloco.key, index, value))}
                          onToggleRealized={(realized) =>
                            alternarRealizado(bloco.key, realized, valorParaToggle(item), {
                              item_index: index
                            })
                          }
                          onRemove={() => aplicarEdicao(removeSimpleItem(data, bloco.key, index))}
                        />
                      ))}
                      <button type="button" className="fz-mm-add" onClick={() => setData(addSimpleItem(data, bloco.key))}>
                        + Adicionar item
                      </button>
                    </>
                  )}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      <span className="fz-mm-save-status">
        {saveStatus === 'saving' ? 'Salvando…' : saveStatus === 'saved' ? '✓ Salvo' : saveStatus === 'erro' ? 'Erro ao salvar' : ''}
      </span>

      <style jsx global>{`
        .fz-mm {
          padding: 8px 16px calc(96px + var(--safe-bottom));
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .fz-mm-feedback {
          padding: 24px 16px;
          color: var(--text2);
          font-size: 14px;
          text-align: center;
        }

        .fz-mm-nav {
          display: flex;
          align-items: center;
          justify-content: space-between;
        }

        .fz-mm-nav button {
          width: 40px;
          height: 40px;
          min-width: 40px;
          min-height: 40px;
          border-radius: 50%;
          border: none;
          background: transparent;
          color: var(--text);
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .fz-mm-nav__label {
          font-family: var(--font-display);
          font-weight: 700;
          font-size: 16px;
          color: var(--text);
          text-transform: capitalize;
        }

        .fz-mm-saldo {
          border-radius: var(--radius-xl);
          background: var(--bg-card);
          box-shadow: var(--shadow-card);
          padding: 18px;
          display: flex;
          flex-direction: column;
          gap: 14px;
        }

        .fz-mm-saldo__grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px;
        }

        .fz-mm-saldo__item {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .fz-mm-saldo__item > span {
          font-size: 10px;
          font-weight: 600;
          letter-spacing: 0.4px;
          color: var(--text2);
        }

        .fz-mm-saldo__item strong {
          font-family: 'Space Mono', monospace;
          font-size: 18px;
        }

        .fz-mm-saldo__item small {
          font-size: 11px;
          color: var(--text3);
        }

        .fz-mm-saldo__veredito {
          display: flex;
          align-items: flex-start;
          gap: 10px;
          border-radius: 14px;
          padding: 12px;
        }

        .fz-mm-saldo__veredito span:last-child {
          font-size: 13px;
          color: var(--text);
          line-height: 1.4;
        }

        .fz-mm-blocos {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .fz-mm-bloco {
          border-radius: var(--radius-lg);
          background: var(--bg-card);
          border: 1px solid var(--border);
          overflow: hidden;
        }

        .fz-mm-bloco__header {
          width: 100%;
          display: flex;
          flex-direction: column;
          gap: 8px;
          padding: 14px 16px;
          background: transparent;
          border: 0;
          text-align: left;
          cursor: pointer;
        }

        .fz-mm-bloco__header-top {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 8px;
        }

        .fz-mm-bloco__titulo {
          display: flex;
          align-items: center;
          gap: 4px;
          font-size: 15px;
          font-weight: 600;
          color: var(--text);
        }

        .fz-mm-bloco__titulo .material-symbols-outlined {
          color: var(--text2);
          transition: transform 0.15s ease;
        }

        .fz-mm-bloco__valores {
          display: flex;
          align-items: baseline;
          gap: 6px;
        }

        .fz-mm-bloco__realizado {
          font-family: 'Space Mono', monospace;
          font-size: 14px;
          font-weight: 700;
          color: var(--text);
        }

        .fz-mm-bloco__previsto {
          font-family: 'Space Mono', monospace;
          font-size: 11px;
          color: var(--text2);
        }

        .fz-mm-bloco__bar {
          height: 4px;
          border-radius: 9999px;
          background: var(--border);
          overflow: hidden;
          display: block;
        }

        .fz-mm-bloco__bar-fill {
          display: block;
          height: 100%;
          background: var(--green);
        }

        .fz-mm-bloco__body {
          padding: 0 12px 12px;
          display: flex;
          flex-direction: column;
          gap: 2px;
          border-top: 1px solid var(--border);
        }

        .fz-mm-grupo {
          padding-top: 10px;
        }

        .fz-mm-grupo__header {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-bottom: 4px;
        }

        .fz-mm-grupo__nome {
          flex: 1;
          min-width: 0;
          border: 1px solid transparent;
          border-radius: 8px;
          padding: 6px 8px;
          background: var(--bg-section);
          color: var(--text);
          font-weight: 700;
          font-size: 13px;
        }

        .fz-mm-item {
          display: flex;
          align-items: flex-start;
          gap: 8px;
          padding: 10px 0;
          border-top: 1px solid var(--border);
        }

        .fz-mm-grupo .fz-mm-item:first-of-type,
        .fz-mm-bloco__body > .fz-mm-item:first-child {
          border-top: none;
        }

        .fz-mm-item__toggle {
          flex-shrink: 0;
          margin-top: 2px;
          width: 26px;
          height: 26px;
          min-width: 26px;
          min-height: 26px;
          border-radius: 50%;
          border: 2px solid var(--border-strong);
          background: transparent;
          display: flex;
          align-items: center;
          justify-content: center;
          color: #fff;
        }

        .fz-mm-item__toggle.is-on {
          border-color: var(--green);
          background: var(--green);
        }

        .fz-mm-item__toggle .material-symbols-outlined {
          font-size: 16px;
        }

        .fz-mm-item__body {
          flex: 1;
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 6px;
        }

        .fz-mm-item__nome {
          border: 1px solid transparent;
          border-radius: 8px;
          padding: 6px 8px;
          background: var(--bg-section);
          font-size: 14px;
        }

        .fz-mm-item__status {
          font-size: 12px;
          color: var(--green-dark);
          font-weight: 600;
          padding: 0 2px;
        }

        .fz-mm-item__valores {
          display: flex;
          gap: 6px;
        }

        .fz-mm-item__valor {
          flex: 1;
          min-width: 0;
          border: 1px solid var(--border);
          border-radius: 8px;
          padding: 6px 8px;
          background: var(--bg-card);
          font-family: 'Space Mono', monospace;
          font-size: 13px;
          color: var(--text);
        }

        .fz-mm-item__valor--real {
          border-color: var(--green-mid);
          background: var(--green-dim);
          color: var(--green-dark);
          font-weight: 700;
        }

        .fz-mm-item__remover {
          flex-shrink: 0;
          margin-top: 2px;
          width: 28px;
          height: 28px;
          min-width: 28px;
          min-height: 28px;
          border: none;
          background: transparent;
          color: var(--red);
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .fz-mm-item__remover .material-symbols-outlined {
          font-size: 18px;
        }

        .fz-mm-vazio {
          padding: 10px 0;
          font-size: 13px;
          color: var(--text3);
        }

        .fz-mm-add {
          margin-top: 8px;
          align-self: flex-start;
          border: 1px dashed var(--green-mid);
          background: var(--green-dim);
          color: var(--green-dark);
          border-radius: 10px;
          padding: 8px 14px;
          font-size: 13px;
          font-weight: 700;
        }

        .fz-mm-add--sub {
          margin-left: 34px;
          font-size: 12px;
          padding: 6px 12px;
        }

        .fz-mm-save-status {
          align-self: center;
          font-size: 12px;
          color: var(--text3);
        }
      `}</style>
    </div>
  );
}
