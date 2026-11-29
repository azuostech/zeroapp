'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getBrowserSupabase } from '@/src/lib/supabase/browser';
import InstallAppPrompt from '@/components/pwa/InstallAppPrompt';

const THEME_KEY = 'zeroapp-theme';

function translateError(msg = '') {
  if (msg.includes('Invalid login')) return 'E-mail ou senha incorretos.';
  if (msg.includes('Email not confirmed')) return 'Confirme seu e-mail antes de entrar.';
  if (msg.includes('already registered')) return 'Este e-mail já está cadastrado.';
  if (msg.includes('Password should')) return 'A senha deve ter pelo menos 6 caracteres.';
  if (msg.includes('Email rate limit exceeded')) return 'Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente novamente.';
  if (msg.includes('Invalid email')) return 'Informe um e-mail válido.';
  if (msg.includes('not found')) return 'Não encontramos esse e-mail.';
  if (msg.includes('Gateway Timeout') || msg.includes('504')) {
    return 'Cadastro indisponível no momento (timeout no servidor). Verifique SMTP/Email no Supabase e tente novamente.';
  }
  return msg || 'Não foi possível concluir a ação.';
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function safeNextPath() {
  if (typeof window === 'undefined') return '';
  const params = new URLSearchParams(window.location.search);
  const next = params.get('next') || '';
  if (!next.startsWith('/') || next.startsWith('//')) return '';
  return next;
}

// Checkpoint 2026-05-24: resiliencia no login para evitar falso erro de perfil.
async function fetchProfileWithRetry({ attempts = 4, baseDelayMs = 220 } = {}) {
  let lastError = { status: 0, error: 'profile_fetch_failed' };

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await fetch('/api/profile/me', { cache: 'no-store' });
      const payload = await response.json().catch(() => ({}));

      if (response.ok) {
        return { ok: true, payload };
      }

      const errorCode = String(payload?.error || 'profile_fetch_failed');
      lastError = { status: response.status, error: errorCode };
      const shouldRetry = attempt < attempts && (response.status === 401 || response.status === 429 || response.status >= 500);
      if (!shouldRetry) {
        return { ok: false, ...lastError };
      }
    } catch (error) {
      lastError = { status: 0, error: error?.message || 'profile_fetch_failed' };
      if (attempt >= attempts) {
        return { ok: false, ...lastError };
      }
    }

    await wait(baseDelayMs * attempt);
  }

  return { ok: false, ...lastError };
}

export default function LoginPage() {
  const router = useRouter();

  const [tab, setTab] = useState('login');
  const [message, setMessage] = useState({ text: '', type: '' });
  const [loginLoading, setLoginLoading] = useState(false);
  const [signupLoading, setSignupLoading] = useState(false);
  const [pendingVisible, setPendingVisible] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotSent, setForgotSent] = useState(false);
  const [diagnosticFlow, setDiagnosticFlow] = useState(false);

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [signupName, setSignupName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPhone, setSignupPhone] = useState('');
  const [signupPassword, setSignupPassword] = useState('');

  const getClient = () => {
    try {
      return getBrowserSupabase();
    } catch (_) {
      return null;
    }
  };

  useEffect(() => {
    const nextTheme = 'light';
    document.documentElement.setAttribute('data-theme', nextTheme);
    try {
      localStorage.setItem(THEME_KEY, nextTheme);
    } catch (_) {
      // no-op
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedTab = params.get('tab');
    const isDiagnostic = params.get('next') === '/diagnostico-completo';
    setDiagnosticFlow(isDiagnostic);
    if (isDiagnostic) {
      setTab('login');
      if (params.get('mode') === 'recover') {
        setForgotMode(true);
      }
      return;
    }
    if (requestedTab === 'signup' || requestedTab === 'login') {
      setTab(requestedTab);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    const checkSession = async () => {
      const sb = getClient();
      if (!sb) return;

      const {
        data: { session }
      } = await sb.auth.getSession();

      if (!session || cancelled) return;

      const res = await fetch('/api/profile/me', { cache: 'no-store' });
      if (!res.ok || cancelled) return;

      const payload = await res.json();
      const profile = payload?.profile;

      if (!profile || profile.status !== 'active') {
        await sb.auth.signOut();
        return;
      }

      const next = safeNextPath();
      router.replace(next || (profile.role === 'admin' ? '/admin' : '/app'));
    };

    checkSession();

    return () => {
      cancelled = true;
    };
  }, [router]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('reset') !== 'success') return;
    setTab('login');
    setForgotMode(false);
    setForgotSent(false);
    setMessage({ text: 'Senha redefinida com sucesso. Faça login com sua nova senha.', type: 'success' });
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('confirmed') !== 'success') return;
    setTab('login');
    setMessage({ text: 'E-mail confirmado com sucesso. Agora você já pode entrar.', type: 'success' });
  }, []);

  const clearMsg = () => setMessage({ text: '', type: '' });

  const switchTab = (nextTab) => {
    setTab(nextTab);
    setPendingVisible(false);
    setForgotMode(false);
    setForgotSent(false);
    clearMsg();
  };

  const openForgotPassword = () => {
    setForgotMode(true);
    setForgotSent(false);
    setForgotEmail(loginEmail.trim());
    clearMsg();
  };

  const closeForgotPassword = () => {
    setForgotMode(false);
    setForgotSent(false);
    clearMsg();
  };

  const handleLogin = async (event) => {
    event.preventDefault();
    setLoginLoading(true);
    clearMsg();

    const sb = getClient();
    if (!sb) {
      setMessage({ text: 'Configuração do Supabase ausente no ambiente.', type: 'error' });
      setLoginLoading(false);
      return;
    }

    const { data, error } = await sb.auth.signInWithPassword({
      email: loginEmail.trim(),
      password: loginPassword
    });

    if (error) {
      setMessage({ text: translateError(error.message), type: 'error' });
      setLoginLoading(false);
      return;
    }

    const profileResponse = await fetchProfileWithRetry();
    if (!profileResponse.ok) {
      const errorCode = String(profileResponse.error || '');

      if (errorCode === 'forbidden') {
        await sb.auth.signOut();
        setMessage({ text: 'Sua conta ainda está aguardando aprovação. Entraremos em contato em breve.', type: 'error' });
      } else {
        setMessage({ text: 'Seu login foi aceito, mas o perfil ainda está sincronizando. Tente novamente em alguns segundos.', type: 'error' });
      }

      setLoginLoading(false);
      return;
    }

    const payload = profileResponse.payload;
    const profile = payload?.profile;

    if (!profile || profile.status === 'pending') {
      await sb.auth.signOut();
      setMessage({ text: 'Sua conta ainda está aguardando aprovação. Entraremos em contato em breve.', type: 'error' });
      setLoginLoading(false);
      return;
    }

    if (profile.status === 'disabled') {
      await sb.auth.signOut();
      setMessage({ text: 'Sua conta foi desativada. Entre em contato com o suporte.', type: 'error' });
      setLoginLoading(false);
      return;
    }

    const user = data?.user;
    if (!user) {
      setMessage({ text: 'Não foi possível validar sua sessão.', type: 'error' });
      setLoginLoading(false);
      return;
    }

    const next = safeNextPath();
    router.replace(next || (profile.role === 'admin' ? '/admin' : '/app'));
  };

  const handleSignup = async (event) => {
    event.preventDefault();
    setSignupLoading(true);
    clearMsg();

    let data;
    try {
      const response = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: signupEmail.trim(),
          password: signupPassword,
          full_name: signupName.trim(),
          phone: signupPhone.trim()
        })
      });
      data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.error || 'Nao foi possivel concluir o cadastro.');
    } catch (error) {
      setMessage({ text: translateError(error.message), type: 'error' });
      setSignupLoading(false);
      return;
    }

    fetch('/api/email/welcome', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: signupEmail.trim(),
        full_name: signupName.trim(),
        user_id: data?.user_id || null
      })
    }).catch(() => {});

    if (data?.has_session) {
      router.replace(safeNextPath() || '/app');
      router.refresh();
      return;
    }

    setPendingVisible(true);
    setSignupLoading(false);
  };

  const handleForgotPassword = async (event) => {
    event.preventDefault();
    setForgotLoading(true);
    clearMsg();

    try {
      const response = await fetch('/api/auth/reset-password-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: forgotEmail.trim(), next: safeNextPath() })
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload?.error || 'Não foi possível enviar o link de recuperação.');
      }

      setForgotSent(true);
      setMessage({ text: 'Link enviado! Verifique sua caixa de entrada e também o spam.', type: 'success' });
    } catch (error) {
      setMessage({ text: translateError(error.message), type: 'error' });
    } finally {
      setForgotLoading(false);
    }
  };

  const logoSrc = '/logo-zeroapp-light.png';

  return (
    <div className="login-shell">
      <div className="bg-glow" />

      <div className="card">
        <div className="brand">
          <Image className="brand-logo" src={logoSrc} alt="Logo Finanças do Zero" width={124} height={124} priority />
        </div>

        <div className="form-box">
          {diagnosticFlow ? (
            <div className="diagnostic-access-note">
              <strong>Sua conta já foi criada</strong>
              <span>Não faça um novo cadastro. Entre com o mesmo e-mail usado na compra.</span>
            </div>
          ) : (
            <div className="tabs">
              <div className={`tab ${tab === 'login' ? 'active' : ''}`} onClick={() => switchTab('login')}>
                Entrar
              </div>
              <div className={`tab ${tab === 'signup' ? 'active' : ''}`} onClick={() => switchTab('signup')}>
                Criar conta
              </div>
            </div>
          )}

          <div className={`msg ${message.type}`} style={{ display: message.text ? 'block' : 'none' }}>
            {message.text}
          </div>

          <div style={{ display: tab === 'login' ? 'block' : 'none' }}>
            <form style={{ display: forgotMode ? 'none' : 'block' }} onSubmit={handleLogin}>
              <div className="form-group">
                <label>E-mail</label>
                <input
                  type="email"
                  placeholder="seu@email.com"
                  required
                  autoComplete="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>Senha</label>
                <input
                  type="password"
                  placeholder="••••••••"
                  required
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                />
              </div>
              <button type="button" className="forgot-link" onClick={openForgotPassword}>
                {diagnosticFlow ? 'Primeiro acesso ou não sei minha senha' : 'Esqueci minha senha'}
              </button>
              <button type="submit" className="btn-main" disabled={loginLoading}>
                {loginLoading ? (
                  <>
                    <span className="spinner" /> Aguarde...
                  </>
                ) : (
                  'Entrar'
                )}
              </button>
            </form>

            <form style={{ display: forgotMode ? 'block' : 'none' }} onSubmit={handleForgotPassword}>
              <div className="forgot-head">{forgotSent ? 'E-mail enviado!' : diagnosticFlow ? 'Criar ou redefinir minha senha' : 'Recuperar senha'}</div>
              <div className="forgot-sub">
                {forgotSent
                  ? 'Se o e-mail estiver cadastrado, você receberá um link para criar nova senha.'
                  : diagnosticFlow
                    ? 'Digite o mesmo e-mail da compra. Enviaremos um link para você registrar uma nova senha e voltar ao diagnóstico.'
                    : 'Digite seu e-mail para receber o link de recuperação.'}
              </div>
              <div className="form-group">
                <label>E-mail</label>
                <input
                  type="email"
                  placeholder="seu@email.com"
                  required
                  autoComplete="email"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  disabled={forgotLoading}
                />
              </div>
              <button type="submit" className="btn-main" disabled={forgotLoading}>
                {forgotLoading ? (
                  <>
                    <span className="spinner" /> Enviando...
                  </>
                ) : (
                  'Enviar link'
                )}
              </button>
              <button type="button" className="back-link-btn" onClick={closeForgotPassword} disabled={forgotLoading}>
                Voltar para login
              </button>
            </form>
          </div>

          <form style={{ display: tab === 'signup' && !pendingVisible ? 'block' : 'none' }} onSubmit={handleSignup}>
            <div className="form-group">
              <label>Nome completo</label>
              <input type="text" placeholder="Seu nome" required value={signupName} onChange={(e) => setSignupName(e.target.value)} />
            </div>
            <div className="form-group">
              <label>E-mail</label>
              <input
                type="email"
                placeholder="seu@email.com"
                required
                autoComplete="email"
                value={signupEmail}
                onChange={(e) => setSignupEmail(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label>Telefone / WhatsApp</label>
              <input type="text" placeholder="(47) 99999-9999" value={signupPhone} onChange={(e) => setSignupPhone(e.target.value)} />
            </div>
            <div className="form-group">
              <label>Senha</label>
              <input
                type="password"
                placeholder="Mínimo 6 caracteres"
                required
                minLength={6}
                value={signupPassword}
                onChange={(e) => setSignupPassword(e.target.value)}
              />
            </div>
            <button type="submit" className="btn-main" disabled={signupLoading}>
              {signupLoading ? (
                <>
                  <span className="spinner" /> Aguarde...
                </>
              ) : (
                'Criar conta'
              )}
            </button>
          </form>

          <div className="pending-box" style={{ display: pendingVisible ? 'block' : 'none' }}>
            <div className="pending-icon">✓</div>
            <div className="pending-title">Cadastro realizado!</div>
            <div className="pending-text">
              Seu acesso gratuito está liberado. Confirme seu e-mail e entre para começar.
            </div>
          </div>
        </div>

        <InstallAppPrompt />

        <div className="footer-note">Plataforma exclusiva · Jackson Souza · Método Finanças do Zero</div>
      </div>

      <style jsx>{`
        .login-shell {
          background: var(--bg-deep);
          background-image: radial-gradient(
            ellipse 80% 40% at 50% -10%,
            rgba(0, 200, 83, 0.08) 0%,
            transparent 60%
          );
          color: var(--text);
          min-height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
          position: relative;
          padding: 16px;
        }

        .login-shell::before {
          content: '';
          position: fixed;
          inset: 0;
          background: transparent;
          pointer-events: none;
        }

        .bg-glow {
          position: fixed;
          width: 600px;
          height: 600px;
          border-radius: 50%;
          background: radial-gradient(circle, var(--green-dim) 0%, transparent 70%);
          pointer-events: none;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          animation: breathe 6s ease-in-out infinite;
        }

        @keyframes breathe {
          0%,
          100% {
            transform: translate(-50%, -50%) scale(1);
            opacity: 0.6;
          }
          50% {
            transform: translate(-50%, -50%) scale(1.15);
            opacity: 1;
          }
        }

        .card {
          position: relative;
          z-index: 10;
          width: 100%;
          max-width: 380px;
          padding: 20px;
          animation: fadeUp 0.5s ease both;
        }

        @keyframes fadeUp {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .brand {
          text-align: center;
          margin-bottom: 36px;
        }

        .brand-logo {
          display: inline-flex;
          border-radius: 28px;
          box-shadow: var(--shadow-glow);
        }

        .form-box {
          background: var(--bg-card);
          border: 1px solid var(--border-2);
          border-radius: var(--radius-xl);
          padding: 32px 28px;
          backdrop-filter: blur(10px);
          box-shadow: var(--shadow-md);
        }

        .tabs {
          display: flex;
          gap: 0;
          background: var(--bg-surface);
          border-radius: var(--radius-md);
          padding: 4px;
          margin-bottom: 28px;
        }

        .diagnostic-access-note {
          display: flex;
          flex-direction: column;
          gap: 7px;
          margin-bottom: 24px;
          padding: 15px 16px;
          border: 1px solid rgba(0, 200, 83, 0.3);
          border-radius: var(--radius-md);
          background: var(--green-dim);
        }

        .diagnostic-access-note strong {
          color: var(--green-dark);
          font-size: 15px;
        }

        .diagnostic-access-note span {
          color: var(--text-2);
          font-size: 12px;
          line-height: 1.55;
        }

        .tab {
          flex: 1;
          text-align: center;
          padding: 9px;
          font-size: 13px;
          font-weight: 500;
          color: var(--text-2);
          border-radius: 8px;
          cursor: pointer;
          transition: all 0.2s;
          user-select: none;
        }

        .tab.active {
          background: var(--bg-card);
          color: var(--text);
          box-shadow: var(--shadow-sm);
        }

        .form-group {
          margin-bottom: 16px;
        }

        label {
          display: block;
          font-size: 11px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 1px;
          color: var(--text-3);
          margin-bottom: 7px;
        }

        input[type='text'],
        input[type='email'],
        input[type='password'] {
          width: 100%;
          background: var(--bg-surface);
          border: 1px solid var(--border-2);
          border-radius: var(--radius-md);
          color: var(--text);
          font-family: 'Sora', sans-serif;
          font-size: 14px;
          padding: 12px 14px;
          outline: none;
          transition: border-color 0.2s, box-shadow 0.2s;
        }

        input:focus {
          border-color: var(--green-mid);
          box-shadow: 0 0 0 3px var(--green-dim);
        }

        input::placeholder {
          color: var(--text-3);
        }

        .btn-main {
          width: 100%;
          background: var(--green);
          color: #000;
          border: none;
          border-radius: 10px;
          font-family: 'Sora', sans-serif;
          font-size: 14px;
          font-weight: 600;
          padding: 13px;
          cursor: pointer;
          margin-top: 8px;
          transition: var(--transition);
          position: relative;
          overflow: hidden;
          letter-spacing: 0.3px;
        }

        .btn-main:hover {
          background: var(--green-2);
          transform: translateY(-1px);
          box-shadow: var(--shadow-green);
        }

        .btn-main:active {
          transform: translateY(0);
        }

        .btn-main:disabled {
          opacity: 0.5;
          cursor: not-allowed;
          transform: none;
          box-shadow: none;
        }

        .forgot-link {
          border: none;
          background: transparent;
          color: var(--green);
          font-size: 12px;
          margin-top: -4px;
          margin-bottom: 8px;
          padding: 0;
          cursor: pointer;
          text-align: left;
        }

        .forgot-link:hover {
          color: #00df5e;
        }

        .forgot-head {
          font-family: 'Playfair Display', serif;
          font-size: 20px;
          margin-bottom: 6px;
        }

        .forgot-sub {
          color: var(--text-2);
          font-size: 13px;
          line-height: 1.5;
          margin-bottom: 18px;
        }

        .back-link-btn {
          width: 100%;
          border: 1px solid var(--border-2);
          border-radius: var(--radius-md);
          background: transparent;
          color: var(--text-2);
          font-size: 13px;
          padding: 11px;
          margin-top: 10px;
          cursor: pointer;
        }

        .back-link-btn:hover {
          border-color: var(--green);
          color: var(--text);
        }

        .spinner {
          display: inline-block;
          width: 16px;
          height: 16px;
          border: 2px solid rgba(0, 0, 0, 0.3);
          border-top-color: #000;
          border-radius: 50%;
          animation: spin 0.7s linear infinite;
          vertical-align: middle;
          margin-right: 6px;
        }

        @keyframes spin {
          to {
            transform: rotate(360deg);
          }
        }

        .msg {
          border-radius: 8px;
          padding: 10px 14px;
          font-size: 12px;
          margin-bottom: 16px;
          display: none;
        }

        .msg.error {
          background: rgba(255, 68, 68, 0.1);
          border: 1px solid rgba(255, 68, 68, 0.25);
          color: #ff8080;
          display: block;
        }

        .msg.success {
          background: rgba(0, 200, 83, 0.1);
          border: 1px solid rgba(0, 200, 83, 0.25);
          color: var(--green);
          display: block;
        }

        .pending-box {
          text-align: center;
          padding: 20px 0;
          display: none;
        }

        .pending-icon {
          font-size: 40px;
          margin-bottom: 12px;
        }

        .pending-title {
          font-family: 'Playfair Display', serif;
          font-size: 18px;
          margin-bottom: 8px;
        }

        .pending-text {
          font-size: 13px;
          color: var(--text-2);
          line-height: 1.6;
        }

        .footer-note {
          text-align: center;
          margin-top: 20px;
          font-size: 11px;
          color: var(--text-3);
        }

        @media (max-width: 480px) {
          .login-shell {
            align-items: flex-start;
            min-height: 100dvh;
            padding: max(12px, env(safe-area-inset-top)) 8px max(12px, env(safe-area-inset-bottom));
            overflow-x: hidden;
            overflow-y: auto;
          }

          .bg-glow {
            width: min(520px, 140vw);
            height: min(520px, 140vw);
          }

          .card {
            max-width: 100%;
            padding: 8px 4px 20px;
          }

          .brand {
            margin-bottom: 20px;
          }

          .brand-logo {
            width: 96px;
            height: 96px;
            border-radius: 22px;
          }

          .form-box {
            padding: 24px 18px;
          }
        }
      `}</style>
    </div>
  );
}
