'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { MAVF_PILLARS } from '@/lib/mavf-config';
import QuestionSlider from '@/components/mavf/QuestionSlider';
import WheelChart from '@/components/mavf/WheelChart';
import MAVFPaywall from '@/components/mavf/MAVFPaywall';
import ObjectivesList from '@/components/mavf/ObjectivesList';
import GanhosCard from '@/components/mavf/GanhosCard';
import GratidaoCard from '@/components/mavf/GratidaoCard';
import IdentidadeCard from '@/components/mavf/IdentidadeCard';
import { useMavfSummary } from '@/hooks/useMavfSummary';

function formatSessionDate(value) {
  if (!value) return '';
  try {
    return new Date(value).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  } catch (_) {
    return '';
  }
}

function sessionAverage(session, responsesMap) {
  const responses = responsesMap[session?.id] || [];
  if (!responses.length) return null;
  const total = responses.reduce((acc, item) => acc + Number(item.score || 0), 0);
  return (total / responses.length).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

function SessionRefreshButton({ onRefresh, loading, message, lastChecked }) {
  return (
    <div className="mv2-refresh">
      <button type="button" onClick={onRefresh} disabled={loading} className="mv2-refresh-btn">
        <span aria-hidden="true">↻</span>{' '}
        {loading ? 'Buscando atualização...' : 'Atualizar sessão'}
      </button>
      {message ? <p className="mv2-refresh-msg" role="status">{message}</p> : null}
      {lastChecked ? (
        <p className="mv2-refresh-at">
          Última consulta às {lastChecked.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
        </p>
      ) : null}
    </div>
  );
}

export default function MinhaVidaV2() {
  const [activeSection, setActiveSection] = useState('roda');
  const [expandedPractice, setExpandedPractice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);
  const [currentTier, setCurrentTier] = useState('DESPERTAR');
  const [activeSession, setActiveSession] = useState(null);
  const [lastCompletedSession, setLastCompletedSession] = useState(null);
  const [responsesBySession, setResponsesBySession] = useState({});
  const [progress, setProgress] = useState({ completed: 0, total: 11, percentage: 0, all_completed: false });
  const [refreshingSession, setRefreshingSession] = useState(false);
  const [refreshMessage, setRefreshMessage] = useState('');
  const [lastSessionCheck, setLastSessionCheck] = useState(null);

  const { summary, isLoading: isSummaryLoading, error: summaryError, refresh: refreshSummary } = useMavfSummary(null);

  useEffect(() => {
    fetchData();
  }, []);

  const currentPillar = useMemo(() => {
    if (!activeSession?.current_pillar) return null;
    return MAVF_PILLARS.find((item) => item.id === activeSession.current_pillar) || null;
  }, [activeSession]);

  const fetchData = async () => {
    try {
      const resSessions = await fetch('/api/mavf/sessions', { cache: 'no-store' });
      const dataSessions = await resSessions.json();

      if (resSessions.status === 403) {
        setAccessDenied(true);
        setCurrentTier(dataSessions.current_tier || 'DESPERTAR');
        setLoading(false);
        return;
      }

      setAccessDenied(false);
      const sessions = dataSessions.sessions || [];
      const active = sessions.find((item) => item.status === 'active') || null;
      const completed = sessions.find((item) => item.status === 'completed') || null;

      setActiveSession(active);
      setLastCompletedSession(completed);

      const nextResponsesMap = {};

      if (active) {
        const resResponses = await fetch(`/api/mavf/responses?session_id=${active.id}`, { cache: 'no-store' });
        const dataResponses = await resResponses.json();
        const responses = dataResponses.responses || [];
        nextResponsesMap[active.id] = responses;

        const completedCount = responses.length;
        setProgress({
          completed: completedCount,
          total: 11,
          percentage: Math.round((completedCount / 11) * 100),
          all_completed: completedCount === 11
        });
      } else if (completed) {
        const resResponses = await fetch(`/api/mavf/responses?session_id=${completed.id}`, { cache: 'no-store' });
        const dataResponses = await resResponses.json();
        nextResponsesMap[completed.id] = dataResponses.responses || [];
        setProgress({ completed: 0, total: 11, percentage: 0, all_completed: false });
      } else {
        setProgress({ completed: 0, total: 11, percentage: 0, all_completed: false });
      }

      setResponsesBySession(nextResponsesMap);
      return { activeSession: active };
    } catch (error) {
      console.error('Erro ao carregar dados de Minha Vida:', error);
      setRefreshMessage('Não foi possível atualizar agora. Verifique sua conexão e tente novamente.');
      return null;
    } finally {
      setLoading(false);
    }
  };

  const handleResponseSubmit = async (_, nextProgress) => {
    setProgress(nextProgress);
    await fetchData();
  };

  const handleRefreshSession = async () => {
    setRefreshingSession(true);
    setRefreshMessage('');

    const previousSessionId = activeSession?.id || null;
    const previousPillar = activeSession?.current_pillar || null;

    try {
      const result = await fetchData();
      if (!result) {
        setLastSessionCheck(new Date());
        return;
      }
      const nextSession = result?.activeSession || null;
      const changed = nextSession?.id !== previousSessionId || nextSession?.current_pillar !== previousPillar;

      setRefreshMessage(changed ? 'Atualização encontrada! A sessão foi sincronizada.' : 'Tudo certo. O mentor ainda não liberou o próximo pilar.');
      setLastSessionCheck(new Date());
    } finally {
      setRefreshingSession(false);
    }
  };

  if (loading) {
    return (
      <div className="mv2-state">
        <span className="mv2-state-icon">⏳</span>
        <p>Carregando Minha Vida...</p>
        <style jsx>{`
          .mv2-state { display: grid; justify-items: center; gap: 10px; padding: 48px 16px; color: var(--muted); text-align: center; }
          .mv2-state-icon { font-size: 32px; }
        `}</style>
      </div>
    );
  }

  if (accessDenied) {
    return <MAVFPaywall currentTier={currentTier} />;
  }

  const activeResponses = activeSession ? responsesBySession[activeSession.id] || [] : [];
  const currentResponse = currentPillar
    ? activeResponses.find((item) => item.pillar === currentPillar.id) || null
    : null;

  let rodaContent = null;

  if (!activeSession && !lastCompletedSession) {
    rodaContent = (
      <div className="mv2-card mv2-card--center">
        <div className="mv2-state-icon">💤</div>
        <h2>Nenhuma sessão ativa</h2>
        <p>Aguarde o mentor iniciar a próxima sessão de autoavaliação.</p>
        <SessionRefreshButton
          onRefresh={handleRefreshSession}
          loading={refreshingSession}
          message={refreshMessage}
          lastChecked={lastSessionCheck}
        />
      </div>
    );
  } else if (!activeSession && lastCompletedSession) {
    const media = sessionAverage(lastCompletedSession, responsesBySession);
    rodaContent = (
      <div className="mv2-card">
        <div className="mv2-card-top">
          <span>Sessão de {formatSessionDate(lastCompletedSession.updated_at || lastCompletedSession.created_at)} · finalizada</span>
          {media ? <span>Média <strong className="mv2-mono">{media}</strong></span> : null}
        </div>
        <WheelChart sessions={[lastCompletedSession]} responsesMap={responsesBySession} />
        <Link href="/mavf/historico" className="mv2-link-button">Comparar sessões anteriores</Link>
      </div>
    );
  } else {
    rodaContent = (
      <div className="mv2-card">
        <div className="mv2-progress-head">
          <div>
            <span>Sessão em andamento</span>
            <strong>{activeSession.title}</strong>
          </div>
          <div className="mv2-mono">{progress.completed}/11 pilares</div>
        </div>
        <div className="mv2-progress-track">
          <div className="mv2-progress-fill" style={{ width: `${progress.percentage}%` }} />
        </div>

        {!progress.all_completed && currentPillar && !currentResponse ? (
          <QuestionSlider
            key={`${activeSession.id}:${currentPillar.id}`}
            pillar={currentPillar}
            sessionId={activeSession.id}
            initialScore={null}
            onSubmit={handleResponseSubmit}
            targetUserId={null}
          />
        ) : null}

        {!progress.all_completed && currentPillar && currentResponse ? (
          <div className="mv2-card mv2-card--center">
            <div className="mv2-state-icon">✓</div>
            <p className="mv2-eyebrow">Resposta confirmada</p>
            <h2>{currentPillar.emoji} {currentPillar.label}: {currentResponse.score}</h2>
            <p>Sua resposta está salva. Quando o mentor liberar o próximo pilar, toque no botão abaixo para continuar.</p>
            <SessionRefreshButton
              onRefresh={handleRefreshSession}
              loading={refreshingSession}
              message={refreshMessage}
              lastChecked={lastSessionCheck}
            />
          </div>
        ) : null}

        {!progress.all_completed && !currentPillar ? (
          <div className="mv2-card mv2-card--center">
            <div className="mv2-state-icon">🎯</div>
            <h2>Aguardando próximo pilar</h2>
            <p>O mentor ainda vai liberar o próximo passo da sessão.</p>
            <SessionRefreshButton
              onRefresh={handleRefreshSession}
              loading={refreshingSession}
              message={refreshMessage}
              lastChecked={lastSessionCheck}
            />
          </div>
        ) : null}

        {progress.all_completed ? (
          <div className="mv2-card mv2-card--center">
            <div className="mv2-state-icon">✅</div>
            <h2>Respostas concluídas</h2>
            <p>Aguarde o mentor finalizar a sessão para revelar a roda.</p>
            <SessionRefreshButton
              onRefresh={handleRefreshSession}
              loading={refreshingSession}
              message={refreshMessage}
              lastChecked={lastSessionCheck}
            />
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="mv2">
      <nav className="mv2-tabs" aria-label="Seções de Minha Vida">
        <button
          type="button"
          className={activeSection === 'roda' ? 'active' : ''}
          onClick={() => setActiveSection('roda')}
        >
          Roda da vida
        </button>
        <button
          type="button"
          className={activeSection === 'diagnostico' ? 'active' : ''}
          onClick={() => setActiveSection('diagnostico')}
        >
          Meu diagnóstico
        </button>
      </nav>

      {activeSection === 'roda' ? (
        <div className="mv2-stack">
          {rodaContent}

          <section className="mv2-section">
            <h2>Objetivos</h2>
            <ObjectivesList
              sessionId={activeSession?.id || lastCompletedSession?.id || null}
              targetUserId={null}
              adminMode={false}
            />
          </section>

          <section className="mv2-section">
            <p className="mv2-eyebrow">Práticas diárias</p>
            <h2>Consistência que transforma</h2>
            <p className="mv2-section-description">
              Ganhos, gratidão e identidade. Três hábitos para consolidar sua evolução financeira no dia a dia.
            </p>

            {summaryError ? <div className="mv2-notice mv2-notice--error">{summaryError}</div> : null}
            {isSummaryLoading && !summary ? <div className="mv2-notice">Carregando resumo das práticas...</div> : null}

            <GanhosCard
              summary={summary?.gains}
              expanded={expandedPractice === 'ganhos'}
              onToggle={() => setExpandedPractice((prev) => (prev === 'ganhos' ? null : 'ganhos'))}
              onUpdate={refreshSummary}
              targetUserId={null}
            />
            <GratidaoCard
              summary={summary?.gratitude}
              expanded={expandedPractice === 'gratidao'}
              onToggle={() => setExpandedPractice((prev) => (prev === 'gratidao' ? null : 'gratidao'))}
              onUpdate={refreshSummary}
              targetUserId={null}
            />
            <IdentidadeCard
              summary={summary?.identity}
              expanded={expandedPractice === 'identidade'}
              onToggle={() => setExpandedPractice((prev) => (prev === 'identidade' ? null : 'identidade'))}
              onUpdate={refreshSummary}
              targetUserId={null}
            />
          </section>
        </div>
      ) : (
        <div className="mv2-card mv2-card--center">
          <div className="mv2-state-icon">🧭</div>
          <h2>Em construção</h2>
          <p>
            Ainda estamos definindo os indicadores desse diagnóstico. Continue acompanhando sua Roda da Vida e seus
            objetivos enquanto isso.
          </p>
        </div>
      )}

      <style jsx>{`
        .mv2 {
          display: grid;
          gap: 16px;
        }

        .mv2-tabs {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          padding: 3px;
          border-radius: 12px;
          background: var(--bg2);
          border: 1px solid var(--border);
        }

        .mv2-tabs button {
          min-height: 42px;
          border: none;
          border-radius: 9px;
          background: transparent;
          color: var(--muted);
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
        }

        .mv2-tabs button.active {
          background: var(--bg3);
          color: var(--text);
        }

        .mv2-stack {
          display: grid;
          gap: 16px;
        }

        .mv2-card {
          border: 1px solid var(--border);
          border-radius: 16px;
          background: var(--bg2);
          padding: 18px;
          display: grid;
          gap: 12px;
        }

        .mv2-card--center {
          justify-items: center;
          text-align: center;
        }

        .mv2-card--center h2 {
          margin: 0;
          font-size: 17px;
        }

        .mv2-card--center p {
          margin: 0;
          color: var(--muted);
          font-size: 13px;
          line-height: 1.5;
        }

        .mv2-card-top {
          display: flex;
          justify-content: space-between;
          font-size: 12px;
          color: var(--muted);
        }

        .mv2-mono {
          font-family: var(--font-mono);
          color: var(--text);
        }

        .mv2-link-button {
          text-align: center;
          padding: 11px;
          border-radius: 10px;
          border: 1px solid var(--border);
          color: var(--text);
          font-size: 13px;
          font-weight: 600;
          text-decoration: none;
        }

        .mv2-progress-head {
          display: flex;
          justify-content: space-between;
          align-items: baseline;
          font-size: 13px;
          color: var(--muted);
        }

        .mv2-progress-head strong {
          display: block;
          font-size: 15px;
          color: var(--text);
        }

        .mv2-progress-track {
          height: 6px;
          border-radius: 999px;
          background: var(--bg3);
          overflow: hidden;
        }

        .mv2-progress-fill {
          display: block;
          height: 100%;
          background: var(--green);
          border-radius: 999px;
          transition: width 0.3s;
        }

        .mv2-section {
          display: grid;
          gap: 10px;
        }

        .mv2-section h2 {
          margin: 0;
          font-size: 16px;
        }

        .mv2-eyebrow {
          margin: 0;
          font-size: 11px;
          letter-spacing: 0.5px;
          text-transform: uppercase;
          color: var(--muted);
          font-weight: 700;
        }

        .mv2-section-description {
          margin: 0;
          color: var(--text-2);
          font-size: 13px;
          line-height: 1.5;
        }

        .mv2-notice {
          border-radius: 10px;
          padding: 10px 12px;
          font-size: 12px;
          background: var(--bg3);
          color: var(--text-2);
        }

        .mv2-notice--error {
          color: var(--red);
          background: color-mix(in srgb, var(--red) 10%, transparent);
        }

        .mv2-refresh {
          display: grid;
          gap: 4px;
          justify-items: center;
        }

        .mv2-refresh-btn {
          border: 1px solid var(--green);
          background: var(--green);
          color: var(--bg);
          border-radius: 10px;
          padding: 11px 16px;
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
        }

        .mv2-refresh-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .mv2-refresh-msg,
        .mv2-refresh-at {
          margin: 0;
          font-size: 12px;
          color: var(--muted);
        }
      `}</style>
    </div>
  );
}
