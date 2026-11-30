'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useState } from 'react';
import { toast } from 'react-hot-toast';
import { usePlatform } from '@/hooks/usePlatform';
import { fetchCurrentProfile } from '@/src/lib/client/profile-cache';
import { hasDiagnosticAccess, hasPatrimonyAccess } from '@/src/modules/profile/domain/access';

const REDEEM_ERROR_LABELS = {
  code_not_found: 'Código não encontrado',
  code_already_used: 'Este código já foi utilizado',
  code_expired: 'Este código expirou',
  tier_already_unlocked: 'Você já tem acesso MOVIMENTO ou superior'
};

function canAccessOrigin(profile, origin) {
  if (!origin) return false;
  if (origin.startsWith('/financas/patrimonio') || origin.startsWith('/financas/investimentos')) {
    return hasPatrimonyAccess(profile);
  }
  if (origin.startsWith('/financas')) {
    return hasPatrimonyAccess(profile) || hasDiagnosticAccess(profile);
  }
  // Áreas sem regra de tier conhecida aqui (ex.: /shamar, /mavf) — o servidor
  // continua sendo quem decide de verdade; só deixamos o usuário tentar de novo.
  return true;
}

export default function AcessoRestritoPage() {
  return (
    <Suspense fallback={null}>
      <AcessoRestritoContent />
    </Suspense>
  );
}

function AcessoRestritoContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { capabilities } = usePlatform();
  const origin = searchParams.get('from') || '';
  const [status, setStatus] = useState('idle');
  const [showCodeForm, setShowCodeForm] = useState(false);
  const [code, setCode] = useState('');
  const [redeemLoading, setRedeemLoading] = useState(false);

  const handleVoltar = useCallback(() => {
    if (window.history.length > 1) {
      router.back();
    } else {
      router.push('/app');
    }
  }, [router]);

  const handleAtualizar = useCallback(async () => {
    setStatus('checking');
    try {
      const profile = await fetchCurrentProfile({ force: true });
      if (canAccessOrigin(profile, origin)) {
        router.push(origin || '/app');
        return;
      }
      setStatus('ainda-bloqueado');
    } catch (_) {
      setStatus('erro');
    }
  }, [origin, router]);

  const handleRedeem = useCallback(
    async (event) => {
      event.preventDefault();
      const trimmed = code.trim().toUpperCase();
      if (!trimmed || redeemLoading) {
        if (!trimmed) toast.error('Digite um código para resgatar');
        return;
      }

      setRedeemLoading(true);
      try {
        const response = await fetch('/api/workshop/redeem', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: trimmed })
        });
        const payload = await response.json().catch(() => ({}));

        if (!response.ok) {
          toast.error(REDEEM_ERROR_LABELS[payload?.error] || 'Não foi possível resgatar o código');
          return;
        }

        toast.success('🎉 Código resgatado! +500 🪙 e tier MOVIMENTO desbloqueado');
        const balance = payload?.balance;
        if (balance && Number.isFinite(Number(balance.coins)) && Number.isFinite(Number(balance.coins_total))) {
          window.dispatchEvent(
            new CustomEvent('zero:coins-updated', {
              detail: {
                sourceId: 'acesso-restrito-redeem',
                payload: {
                  coins: Number(balance.coins),
                  coins_total: Number(balance.coins_total),
                  phase: String(balance.phase || 'BOMBEIRO'),
                  amount_awarded: 500,
                  triggerAnimation: true
                }
              }
            })
          );
        }
        router.push(origin || '/app');
      } catch (_) {
        toast.error('Erro ao resgatar código');
      } finally {
        setRedeemLoading(false);
      }
    },
    [code, origin, redeemLoading, router]
  );

  return (
    <div className="acesso-restrito-screen">
      <main className="acesso-restrito-card">
        <div className="lock-icon" aria-hidden="true">
          <span className="material-symbols-outlined">lock</span>
        </div>
        <h1>Acesso restrito</h1>
        <p>
          {capabilities.allowCodeRedemption ? (
            <>Este módulo faz parte da mentoria Finanças do Zero. Se você já é participante, use o código recebido
              no workshop para liberar seu acesso.</>
          ) : (
            <>Este módulo faz parte da mentoria Finanças do Zero. Ele é liberado automaticamente na sua conta quando
              você entra na mentoria.</>
          )}
        </p>

        {status === 'ainda-bloqueado' ? <p className="feedback">Seu acesso ainda não foi liberado.</p> : null}
        {status === 'erro' ? <p className="feedback erro">Não consegui checar agora. Tente de novo.</p> : null}

        {capabilities.allowCodeRedemption && showCodeForm ? (
          <form className="code-form" onSubmit={handleRedeem}>
            <input
              type="text"
              className="code-input"
              placeholder="Digite seu código (ex: WS-ABC12345)"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              autoComplete="off"
            />
            <button type="submit" className="btn-primary" disabled={redeemLoading}>
              {redeemLoading ? 'Resgatando…' : 'Resgatar'}
            </button>
          </form>
        ) : (
          <div className="actions">
            {capabilities.allowCodeRedemption ? (
              <button type="button" className="btn-primary" onClick={() => setShowCodeForm(true)}>
                Tenho um código
              </button>
            ) : (
              <button type="button" className="btn-primary" onClick={handleAtualizar} disabled={status === 'checking'}>
                {status === 'checking' ? 'Verificando…' : 'Atualizar meu acesso'}
              </button>
            )}
            <button type="button" className="btn-secondary" onClick={handleVoltar}>
              Voltar
            </button>
          </div>
        )}
      </main>

      <style jsx>{`
        .acesso-restrito-screen {
          min-height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
          background: var(--bg);
          padding: 24px;
          padding-top: calc(24px + var(--safe-top));
          padding-bottom: calc(24px + var(--safe-bottom));
        }

        .acesso-restrito-card {
          width: 100%;
          max-width: 420px;
          text-align: center;
        }

        .lock-icon {
          width: 64px;
          height: 64px;
          margin: 0 auto 16px;
          border-radius: 50%;
          background: var(--green-dim);
          border: 1px solid var(--green-mid);
          display: grid;
          place-items: center;
        }

        .lock-icon .material-symbols-outlined {
          font-size: 30px;
          color: var(--green-dark);
        }

        h1 {
          margin: 0 0 12px;
          font-family: var(--font-display);
          font-size: 22px;
          font-weight: 800;
          color: var(--text);
        }

        p {
          margin: 0 0 8px;
          color: var(--text2);
          font-size: 14px;
          line-height: 1.6;
        }

        .feedback {
          color: var(--red);
          font-weight: 600;
        }

        .actions {
          margin-top: 20px;
          display: grid;
          gap: 10px;
        }

        .code-form {
          margin-top: 20px;
          display: grid;
          gap: 10px;
        }

        .code-input {
          min-height: 44px;
          border-radius: var(--radius-md);
          border: 1px solid var(--border);
          background: var(--bg-card);
          color: var(--text);
          padding: 0 14px;
          font-size: 14px;
          text-align: center;
        }

        .btn-primary,
        .btn-secondary {
          min-height: 44px;
          border-radius: var(--radius-md);
          font-family: var(--font-body);
          font-weight: 700;
          font-size: 14px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          text-decoration: none;
          cursor: pointer;
        }

        .btn-primary {
          border: 1px solid var(--green-mid);
          background: var(--green);
          color: #06220f;
        }

        .btn-primary:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .btn-secondary {
          border: 1px solid var(--border);
          background: var(--bg-card);
          color: var(--text);
        }
      `}</style>
    </div>
  );
}
