'use client';

import Link from 'next/link';
import { totalPrevisto, totalPrevistoContas, totalRealizado, totalRealizadoContas } from '@/src/modules/finance/domain/finance.calculations';

const BLOCOS_HOME = [
  { key: 'receitas', label: 'Receitas' },
  { key: 'pagar-primeiro', label: 'Se Pagar 1º' },
  { key: 'doar', label: 'Doação' },
  { key: 'contas', label: 'Contas' },
  { key: 'investimentos', label: 'Investir' },
  { key: 'desfrute', label: 'Desfrute' }
];

const CHIPS = ['Reserva de Liquidez?', 'Meu mês nos 6 blocos', 'Qual dívida atacar?'];

function blockPrevisto(data, key) {
  return key === 'contas' ? totalPrevistoContas(data?.contas) : totalPrevisto(data?.[key]);
}

function blockRealizado(data, key) {
  return key === 'contas' ? totalRealizadoContas(data?.contas) : totalRealizado(data?.[key]);
}

function fmtBRL(value) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2 }).format(Number(value || 0));
}

/**
 * Início v2 (ver docs/plano-plataforma-e-shell-v2.md, Etapa C) — busca pro
 * Jackson AI, card "Meu Mês" (só o realizado — previsto × realizado mora na
 * tela de Meu Mês), grid de ferramentas e a linha da Comunidade. Cores e
 * fonte são as reais do projeto; a estrutura bate com a tela "Home" do
 * mockup de referência.
 */
export default function HomeContentV2({ financialData, isLoadingFinance, tools, communityHref }) {
  const blocos = BLOCOS_HOME.map((bloco) => ({
    ...bloco,
    realizado: blockRealizado(financialData, bloco.key),
    previsto: blockPrevisto(financialData, bloco.key)
  }));

  const receitas = blocos.find((bloco) => bloco.key === 'receitas');
  const saldoRealizado = (receitas?.realizado || 0) - blocos.filter((bloco) => bloco.key !== 'receitas').reduce((sum, bloco) => sum + bloco.realizado, 0);
  const temLancamentos = blocos.some((bloco) => bloco.realizado > 0 || bloco.previsto > 0);

  return (
    <div className="fz-home-v2">
      <Link href="/jackson-ia" className="fz-home-v2__ask" aria-label="Pergunte ao Jackson AI">
        <span className="material-symbols-outlined" aria-hidden="true">forum</span>
        Pergunte ao Jackson AI…
      </Link>

      <div className="fz-home-v2__chips">
        {CHIPS.map((chip) => (
          <Link key={chip} href="/jackson-ia" className="fz-home-v2__chip">
            {chip}
          </Link>
        ))}
      </div>

      <Link href="/financas" className="fz-home-v2__meses" aria-label="Abrir Meu Mês">
        {isLoadingFinance ? (
          <span className="fz-home-v2__meses-loading">Carregando seu mês…</span>
        ) : (
          <>
            <span className="fz-home-v2__meses-head">
              <span>{new Date().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</span>
              <span className="material-symbols-outlined" aria-hidden="true">chevron_right</span>
            </span>

            {temLancamentos ? (
              <>
                <span className="fz-home-v2__blocos">
                  {blocos.map((bloco) => (
                    <span key={bloco.key} className="fz-home-v2__bloco">
                      <span className="fz-home-v2__bloco-label">{bloco.label}</span>
                      <span className="fz-home-v2__bloco-value" style={{ color: bloco.key === 'receitas' ? 'var(--green-dark)' : 'var(--text)' }}>
                        {fmtBRL(bloco.realizado)}
                      </span>
                    </span>
                  ))}
                </span>
                <span className="fz-home-v2__divider" aria-hidden="true" />
                <span className="fz-home-v2__saldo">
                  <span className="fz-home-v2__saldo-label">SALDO REALIZADO DO MÊS</span>
                  <span className="fz-home-v2__saldo-value" style={{ color: saldoRealizado >= 0 ? 'var(--green-dark)' : 'var(--red)' }}>
                    {fmtBRL(saldoRealizado)}
                  </span>
                </span>
              </>
            ) : (
              <span className="fz-home-v2__meses-empty">
                <span>Lance suas receitas para ver seu mês</span>
                <span className="fz-home-v2__meses-cta">Lançar receitas ›</span>
              </span>
            )}
          </>
        )}
      </Link>

      <h2 className="fz-home-v2__h2">Ferramentas</h2>
      <nav className="fz-home-v2__tools" aria-label="Ferramentas">
        {tools.map((tool) => (
          <Link key={tool.key} href={tool.locked ? tool.lockedHref : tool.href} className="fz-home-v2__tool">
            <span className="material-symbols-outlined" aria-hidden="true">{tool.icon}</span>
            <span>{tool.label}</span>
            {tool.locked ? (
              <span className="material-symbols-outlined fz-home-v2__tool-lock" aria-hidden="true">lock</span>
            ) : null}
          </Link>
        ))}
      </nav>

      <a href={communityHref} target="_blank" rel="noreferrer" className="fz-home-v2__community">
        <span className="material-symbols-outlined" aria-hidden="true">groups</span>
        <span className="fz-home-v2__community-text">
          <span>Comunidade da turma</span>
          <span>Grupo no WhatsApp</span>
        </span>
        <span className="material-symbols-outlined" aria-hidden="true">open_in_new</span>
      </a>

      <style jsx>{`
        .fz-home-v2 {
          padding: 12px 16px calc(96px + var(--safe-bottom));
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .fz-home-v2__ask {
          min-height: 52px;
          border-radius: 9999px;
          background: var(--bg-card);
          border: 1px solid var(--border);
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 0 18px;
          color: var(--text2);
          text-decoration: none;
          font-size: 15px;
        }

        .fz-home-v2__chips {
          display: flex;
          gap: 8px;
          overflow-x: auto;
          margin: -4px -16px 0;
          padding: 4px 16px 2px;
        }

        .fz-home-v2__chip {
          flex-shrink: 0;
          white-space: nowrap;
          min-height: 40px;
          padding: 0 16px;
          border-radius: 9999px;
          border: 1px solid var(--border);
          color: var(--text);
          text-decoration: none;
          font-size: 13px;
          display: inline-flex;
          align-items: center;
        }

        .fz-home-v2__meses {
          display: flex;
          flex-direction: column;
          gap: 14px;
          border-radius: var(--radius-xl);
          background: var(--bg-card);
          box-shadow: var(--shadow-card);
          padding: 18px;
          text-decoration: none;
          color: var(--text);
        }

        .fz-home-v2__meses-loading {
          color: var(--text2);
          font-size: 14px;
        }

        .fz-home-v2__meses-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          font-weight: 600;
          font-size: 14px;
          text-transform: capitalize;
        }

        .fz-home-v2__meses-head .material-symbols-outlined {
          color: var(--text2);
        }

        .fz-home-v2__blocos {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 14px 8px;
        }

        .fz-home-v2__bloco {
          display: flex;
          flex-direction: column;
          gap: 2px;
          min-width: 0;
        }

        .fz-home-v2__bloco-label {
          font-size: 10px;
          font-weight: 600;
          letter-spacing: 0.4px;
          color: var(--text2);
          text-transform: uppercase;
        }

        .fz-home-v2__bloco-value {
          font-family: 'Space Mono', monospace;
          font-size: 13px;
          font-weight: 700;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .fz-home-v2__divider {
          height: 1px;
          background: var(--border);
        }

        .fz-home-v2__saldo {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .fz-home-v2__saldo-label {
          font-size: 11px;
          font-weight: 600;
          letter-spacing: 0.4px;
          color: var(--text2);
        }

        .fz-home-v2__saldo-value {
          font-family: 'Space Mono', monospace;
          font-size: 30px;
          font-weight: 700;
          letter-spacing: -0.5px;
        }

        .fz-home-v2__meses-empty {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }

        .fz-home-v2__meses-empty > span:first-child {
          color: var(--text2);
          font-size: 14px;
        }

        .fz-home-v2__meses-cta {
          color: var(--green-dark);
          font-weight: 600;
          font-size: 14px;
        }

        .fz-home-v2__h2 {
          margin: 4px 0 0;
          font-family: var(--font-display);
          font-size: 16px;
          font-weight: 700;
          color: var(--text);
        }

        .fz-home-v2__tools {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 8px;
        }

        .fz-home-v2__tool {
          position: relative;
          height: 84px;
          border-radius: var(--radius-lg);
          background: var(--bg-card);
          border: 1px solid var(--border);
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 6px;
          text-decoration: none;
          color: var(--text);
        }

        .fz-home-v2__tool .material-symbols-outlined:first-child {
          color: var(--green-dark);
        }

        .fz-home-v2__tool > span:nth-child(2) {
          font-size: 11px;
          font-weight: 600;
          text-align: center;
          white-space: nowrap;
        }

        .fz-home-v2__tool-lock {
          position: absolute;
          top: 6px;
          right: 6px;
          font-size: 14px !important;
          color: var(--text2);
        }

        .fz-home-v2__community {
          display: flex;
          align-items: center;
          gap: 12px;
          min-height: 56px;
          padding: 0 16px;
          border-radius: var(--radius-lg);
          background: var(--bg-card);
          border: 1px solid var(--border);
          text-decoration: none;
          color: var(--text);
        }

        .fz-home-v2__community .material-symbols-outlined:first-child {
          color: var(--green-dark);
        }

        .fz-home-v2__community-text {
          flex: 1;
          display: flex;
          flex-direction: column;
          gap: 2px;
        }

        .fz-home-v2__community-text > span:first-child {
          font-size: 14px;
          font-weight: 600;
        }

        .fz-home-v2__community-text > span:last-child {
          font-size: 12px;
          color: var(--text2);
        }

        .fz-home-v2__community .material-symbols-outlined:last-child {
          font-size: 18px;
          color: var(--text2);
        }
      `}</style>
    </div>
  );
}
