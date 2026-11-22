'use client';

import { useEffect } from 'react';
import { SHAMAR_ENABLED } from '@/src/lib/features';
import { getBrowserSupabase } from '@/src/lib/supabase/browser';
import { buildAdminOverview } from '@/src/modules/admin/domain/admin-overview';

const THEME_KEY = 'zeroapp-theme';

function esc(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function jsEsc(s) {
  return String(s || '')
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'");
}

async function apiRequest(path, options = {}) {
  const res = await fetch(path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    },
    cache: 'no-store'
  });

  const text = await res.text();
  const payload = text ? JSON.parse(text) : null;

  if (!res.ok) {
    throw new Error(payload?.error || 'Erro na requisição');
  }

  return payload;
}

export default function AdminPage() {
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
    let allUsers = [];
    let modalUserFinData = [];
    let tierModalUser = null;
    let tierModalSelectedTier = 'DESPERTAR';
    let tierModalTurma = '';
    let overviewLoaded = false;
    let overviewLoading = false;
    const TIER_OPTIONS = [
      {
        id: 'DESPERTAR',
        label: 'Despertar',
        icon: '🌑',
        color: '#888888',
        description: 'Acesso básico gratuito'
      },
      {
        id: 'MOVIMENTO',
        label: 'Movimento',
        icon: '🌱',
        color: '#00C853',
        description: 'Workshop + MAVF'
      },
      {
        id: 'ACELERACAO',
        label: 'Aceleracao',
        icon: '⚡',
        color: '#FFD700',
        description: 'Mentoria em Grupo'
      },
      {
        id: 'AUTOGOVERNO',
        label: 'Autogoverno',
        icon: '👑',
        color: '#9C27B0',
        description: 'Mentoria Individual (All Access)'
      }
    ];
    const tierLabel = (tierRaw) => TIER_OPTIONS.find((item) => item.id === String(tierRaw || '').toUpperCase())?.label || tierRaw || 'Despertar';

    const setText = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    const fmtDate = (iso) => {
      if (!iso) return '—';
      return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
    };

    const badgeHtml = (status) => {
      const labels = { pending: 'Aguardando', active: 'Ativo', disabled: 'Desativado' };
      return `<span class="badge ${status}"><span class="badge-dot"></span>${labels[status] || status}</span>`;
    };

    const tierBadgeHtml = (tierRaw) => {
      const tier = String(tierRaw || 'DESPERTAR').toUpperCase();
      const cfg = {
        DESPERTAR: { cls: 'tier-despertar', icon: '🌑', label: 'Despertar' },
        MOVIMENTO: { cls: 'tier-movimento', icon: '🌱', label: 'Movimento' },
        ACELERACAO: { cls: 'tier-aceleracao', icon: '⚡', label: 'Aceleracao' },
        AUTOGOVERNO: { cls: 'tier-autogoverno', icon: '👑', label: 'Autogoverno' }
      }[tier] || { cls: 'tier-despertar', icon: '🌑', label: 'Despertar' };

      return `<span class="tier-badge ${cfg.cls}"><span class="tier-icon">${cfg.icon}</span><span>${cfg.label}</span></span>`;
    };

    const turmaBadgeHtml = (turmaRaw) => {
      const turma = String(turmaRaw || '').trim();
      if (!turma) {
        return '<span class="turma-badge turma-empty">Sem turma</span>';
      }
      return `<span class="turma-badge">${esc(turma)}</span>`;
    };

    const showToast = (msg, type = '') => {
      const t = document.getElementById('toast');
      if (!t) return;
      t.textContent = msg;
      t.className = `toast ${type} show`;
      setTimeout(() => {
        t.className = 'toast';
      }, 3000);
    };

    const buildTable = (users) => {
      return `
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Usuário</th>
              <th>Telefone</th>
              <th>Status</th>
              <th>Tier</th>
              <th>Turma</th>
              <th>Cadastro</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            ${users
              .map((u) => {
                const safeId = jsEsc(u.id);
                const safeEmail = jsEsc(u.email);
                const safeName = jsEsc(u.full_name || u.email);
                const safePathId = encodeURIComponent(String(u.id || ''));
                const shamarUnlocked = Boolean(u.shamar_unlocked);

                return `
                <tr>
                  <td>
                    <div class="user-name">${esc(u.full_name || 'Sem nome')}</div>
                    <div class="user-email">${esc(u.email)}</div>
                  </td>
                  <td><div class="user-phone">${esc(u.phone || '—')}</div></td>
                  <td>${badgeHtml(u.status)}</td>
                  <td>
                    ${tierBadgeHtml(u.tier)}
                  </td>
                  <td>${turmaBadgeHtml(u.turma)}</td>
                  <td style="font-size:11px;color:var(--dim)">${fmtDate(u.created_at)}</td>
                  <td>
                    <div class="actions">
                      ${u.status === 'pending' ? `<button class="btn-action btn-approve" onclick="setStatus('${safeId}','active')">✓ Aprovar</button>` : ''}
                      ${u.status === 'active' ? `<button class="btn-action btn-disable" onclick="setStatus('${safeId}','disabled')">✗ Desativar</button>` : ''}
                      ${u.status === 'disabled' ? `<button class="btn-action btn-enable" onclick="setStatus('${safeId}','active')">↺ Reativar</button>` : ''}
                      <button class="btn-action btn-tier" onclick="openTierModal('${safeId}')">⚙️ Tier + Turma</button>
                      ${SHAMAR_ENABLED ? `<button class="btn-action btn-shamar ${shamarUnlocked ? 'active' : ''}" onclick="setShamarUnlocked('${safeId}',${shamarUnlocked ? 'false' : 'true'})">🛡️ SHAMAR ${shamarUnlocked ? 'ON' : 'OFF'}</button>` : ''}
                      <button class="btn-action btn-reset" onclick="resetPassword('${safeEmail}')">🔑 Senha</button>
                      <button class="btn-action btn-view" onclick="openFinModal('${safeId}','${safeName}')">📊 Dados</button>
                      <a class="btn-action btn-open" href="/admin/users/${safePathId}/dashboard">↗ Dashboard</a>
                      <a class="btn-action btn-open" href="/admin/users/${safePathId}/patrimonio">🏛️ Patrimônio</a>
                      <a class="btn-action btn-open" href="/admin/users/${safePathId}/investimentos">📈 Investimentos</a>
                      <a class="btn-action btn-mavf" href="/admin/users/${safePathId}/mavf">🎯 MAVF</a>
                    </div>
                  </td>
                </tr>`;
              })
              .join('')}
          </tbody>
        </table>
      </div>`;
    };

    const updateStats = () => {
      const students = allUsers.filter((u) => u.role !== 'admin');
      const total = students.length;
      const active = students.filter((u) => u.status === 'active').length;
      const pending = students.filter((u) => u.status === 'pending').length;
      const disabled = students.filter((u) => u.status === 'disabled').length;

      setText('stat-total', total);
      setText('stat-active', active);
      setText('stat-pending', pending);
      setText('stat-disabled', disabled);

      const pc = document.getElementById('pending-count');
      if (!pc) return;
      if (pending > 0) {
        pc.textContent = pending;
        pc.style.display = '';
      } else {
        pc.style.display = 'none';
      }
    };

    const updateMavfBadge = async () => {
      const badge = document.getElementById('mavf-active-count');
      if (!badge) return;
      try {
        const payload = await apiRequest('/api/mavf/sessions');
        const sessions = Array.isArray(payload?.sessions) ? payload.sessions : [];
        const activeSessions = sessions.filter((session) => session?.status === 'active').length;

        if (activeSessions > 0) {
          badge.textContent = String(activeSessions);
          badge.style.display = '';
          return;
        }
      } catch (_) {
        // no-op
      }
      badge.style.display = 'none';
    };

    const renderPending = () => {
      const users = allUsers.filter((u) => u.role !== 'admin' && u.status === 'pending');
      const el = document.getElementById('table-pending');
      if (!el) return;

      if (!users.length) {
        el.innerHTML = '<div class="empty"><div class="empty-icon">✅</div>Nenhum usuário aguardando aprovação</div>';
        return;
      }

      el.innerHTML = buildTable(users);
    };

    const renderUsers = (filtered) => {
      const users = filtered ?? allUsers.filter((u) => u.role !== 'admin');
      const el = document.getElementById('table-users');
      if (!el) return;

      if (!users.length) {
        el.innerHTML = '<div class="empty"><div class="empty-icon">👥</div>Nenhum usuário encontrado</div>';
        return;
      }

      el.innerHTML = buildTable(users);
    };

    const filterUsers = () => {
      const q = document.getElementById('search-input')?.value.toLowerCase() || '';
      const filtered = allUsers.filter(
        (u) =>
          u.role !== 'admin' &&
          ((u.full_name || '').toLowerCase().includes(q) || (u.email || '').toLowerCase().includes(q))
      );
      renderUsers(filtered);
    };

    const loadAll = async () => {
      try {
        const payload = await apiRequest('/api/admin/users');
        allUsers = payload?.users || [];
        overviewLoaded = false;
        updateStats();
        renderPending();
        renderUsers();
      } catch (error) {
        showToast(error.message || 'Erro ao carregar', 'red');
      }
    };

    const overviewMetric = (label, value, detail, tone = '') => `
      <article class="overview-metric ${tone}">
        <span>${label}</span>
        <strong>${value}</strong>
        <small>${detail}</small>
      </article>`;

    const renderOverview = (activity) => {
      const target = document.getElementById('overview-content');
      if (!target) return;

      const overview = buildAdminOverview({ users: allUsers, activity });
      const maxTurma = Math.max(1, ...overview.turmas.map((item) => item.count));
      const recentUsers = overview.recent_users.map((user) => `
        <div class="overview-user-row">
          <div class="overview-user-avatar">${esc((user.full_name || user.email || '?').charAt(0).toUpperCase())}</div>
          <div class="overview-user-copy">
            <strong>${esc(user.full_name || 'Sem nome')}</strong>
            <span>${esc(user.email || '—')}</span>
          </div>
          ${tierBadgeHtml(user.tier)}
          <time>${fmtDate(user.created_at)}</time>
        </div>`).join('');
      const updatedAt = overview.generated_at
        ? new Date(overview.generated_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
        : 'agora';

      target.innerHTML = `
        <div class="overview-metrics-grid">
          ${overviewMetric('Base de alunos', overview.total, `${overview.new_users_30d} novos nos últimos 30 dias`, 'blue')}
          ${overviewMetric('Taxa de ativação', `${overview.activation_rate}%`, `${overview.statuses.active} alunos ativos`, 'green')}
          ${overviewMetric('Novos em 7 dias', overview.new_users_7d, `${overview.new_users_30d} no período de 30 dias`, 'gold')}
          ${overviewMetric('Compras ativas', overview.operation.purchases, 'registradas nos últimos 30 dias', 'purple')}
          ${overviewMetric('Movimentações', overview.operation.platform_movements, 'ações na plataforma em 30 dias', 'green')}
          ${overviewMetric('Precisam de atenção', overview.operation.open_attention, `${overview.operation.critical_errors} erros críticos`, overview.operation.critical_errors > 0 ? 'red' : 'gold')}
        </div>

        <div class="overview-columns">
          <section class="overview-panel">
            <div class="overview-panel-heading"><div><span>BASE</span><h3>Distribuição por tier</h3></div><b>${overview.total}</b></div>
            <div class="overview-bars">
              ${overview.tiers.map((tier) => `
                <div class="overview-bar-row">
                  <div class="overview-bar-copy"><span>${tier.label}</span><b>${tier.count} <small>${tier.percentage}%</small></b></div>
                  <div class="overview-bar-track"><i class="tier-${tier.id.toLowerCase()}" style="width:${tier.percentage}%"></i></div>
                </div>`).join('')}
            </div>
          </section>

          <section class="overview-panel">
            <div class="overview-panel-heading"><div><span>OPERAÇÃO</span><h3>Últimos 30 dias</h3></div><a href="/admin/atividade">Ver atividade →</a></div>
            <div class="overview-operation-list">
              <div><span>Relatórios de diagnóstico prontos</span><b>${overview.operation.diagnostics_ready}</b></div>
              <div><span>Falhas de e-mail</span><b class="${overview.operation.email_failures > 0 ? 'danger' : ''}">${overview.operation.email_failures}</b></div>
              <div><span>Pendências operacionais</span><b class="${overview.operation.open_attention > 0 ? 'warning' : ''}">${overview.operation.open_attention}</b></div>
              <div><span>Erros críticos</span><b class="${overview.operation.critical_errors > 0 ? 'danger' : ''}">${overview.operation.critical_errors}</b></div>
            </div>
          </section>
        </div>

        <div class="overview-columns overview-columns-bottom">
          <section class="overview-panel">
            <div class="overview-panel-heading"><div><span>SEGMENTAÇÃO</span><h3>Principais turmas</h3></div></div>
            <div class="overview-turmas">
              ${overview.turmas.length ? overview.turmas.map((turma) => `
                <div class="overview-turma-row">
                  <span title="${esc(turma.name)}">${esc(turma.name)}</span>
                  <div><i style="width:${Math.round((turma.count / maxTurma) * 100)}%"></i></div>
                  <b>${turma.count}</b>
                </div>`).join('') : '<div class="overview-empty">Nenhuma turma cadastrada.</div>'}
            </div>
          </section>

          <section class="overview-panel">
            <div class="overview-panel-heading"><div><span>CADASTROS</span><h3>Alunos mais recentes</h3></div><a href="#" onclick="showView('users'); return false">Ver todos →</a></div>
            <div class="overview-users">
              ${recentUsers || '<div class="overview-empty">Nenhum aluno cadastrado.</div>'}
            </div>
          </section>
        </div>
        <div class="overview-updated">Atualizado em ${updatedAt}</div>`;
    };

    const loadOverview = async ({ force = false } = {}) => {
      if ((overviewLoaded && !force) || overviewLoading) return;
      const target = document.getElementById('overview-content');
      overviewLoading = true;
      if (target) target.innerHTML = '<div class="overview-loading"><div class="spinner"></div><span>Consolidando métricas...</span></div>';
      try {
        const activity = await apiRequest('/api/admin/activity?days=30');
        renderOverview(activity);
        overviewLoaded = true;
      } catch (error) {
        if (target) target.innerHTML = `<div class="overview-error">Não foi possível carregar as métricas operacionais.<button type="button" onclick="refreshOverview()">Tentar novamente</button></div>`;
        showToast(error.message || 'Erro ao carregar métricas', 'red');
      } finally {
        overviewLoading = false;
      }
    };

    const setStatus = async (userId, status) => {
      try {
        await apiRequest(`/api/admin/users/${userId}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status })
        });
        const labels = { active: 'Usuário aprovado', disabled: 'Usuário desativado', pending: 'Usuário pendente' };
        showToast(labels[status] || 'Atualizado', 'green');
        await loadAll();
      } catch (_) {
        showToast('Erro ao atualizar', 'red');
      }
    };

    const setShamarUnlocked = async (userId, shamarUnlocked) => {
      try {
        await apiRequest(`/api/admin/users/${userId}/shamar`, {
          method: 'PATCH',
          body: JSON.stringify({ shamar_unlocked: Boolean(shamarUnlocked) })
        });
        showToast(shamarUnlocked ? 'SHAMAR liberado' : 'SHAMAR bloqueado', 'green');
        await loadAll();
      } catch (error) {
        showToast(error?.message || 'Erro ao atualizar SHAMAR', 'red');
      }
    };

    const closeTierModal = (event) => {
      const overlay = document.getElementById('tier-modal-overlay');
      if (event && event.target !== overlay) return;
      overlay?.classList.remove('open');
      tierModalUser = null;
      tierModalSelectedTier = 'DESPERTAR';
      tierModalTurma = '';
    };

    const renderTierOptions = () => {
      const optionsEl = document.getElementById('tier-options');
      if (!optionsEl) return;

      optionsEl.innerHTML = TIER_OPTIONS.map((tier) => {
        const selected = tierModalSelectedTier === tier.id ? ' selected' : '';
        return `
          <button type="button" class="tier-option${selected}" style="--tier-accent:${tier.color}" onclick="selectTierOption('${tier.id}')">
            <div class="tier-option-head">
              <span class="tier-option-icon">${tier.icon}</span>
              <span class="tier-option-name">${tier.label}</span>
            </div>
            <div class="tier-option-desc">${tier.description}</div>
          </button>
        `;
      }).join('');
    };

    const updateTierModalState = () => {
      const alertEl = document.getElementById('tier-change-alert');
      const alertTextEl = document.getElementById('tier-change-text');
      const confirmBtn = document.getElementById('tier-confirm-btn');
      if (!tierModalUser || !alertEl || !alertTextEl || !confirmBtn) return;

      const currentTier = String(tierModalUser.tier || 'DESPERTAR').toUpperCase();
      const currentTurma = String(tierModalUser.turma || '').trim();
      const nextTurma = String(tierModalTurma || '').trim();
      const changedTier = currentTier !== tierModalSelectedTier;
      const changedTurma = currentTurma !== nextTurma;
      const changed = changedTier || changedTurma;
      alertEl.style.display = changed ? 'flex' : 'none';
      if (changed) {
        const parts = [];
        if (changedTier) {
          parts.push(`tier: ${tierLabel(currentTier)} -> ${tierLabel(tierModalSelectedTier)}`);
        }
        if (changedTurma) {
          parts.push(`turma: ${currentTurma || 'Sem turma'} -> ${nextTurma || 'Sem turma'}`);
        }
        alertTextEl.textContent = `O usuário será atualizado (${parts.join(' | ')}).`;
      } else {
        alertTextEl.textContent = '';
      }
      confirmBtn.disabled = !changed;
    };

    const openTierModal = (userId) => {
      const overlay = document.getElementById('tier-modal-overlay');
      const currentBadge = document.getElementById('tier-current-badge');
      if (!overlay || !currentBadge) return;

      const user = allUsers.find((item) => item.id === userId);
      if (!user) {
        showToast('Usuário não encontrado', 'red');
        return;
      }

      tierModalUser = user;
      tierModalSelectedTier = String(user.tier || 'DESPERTAR').toUpperCase();
      tierModalTurma = String(user.turma || '').trim();
      const displayName = user.full_name || 'Sem nome';
      const initial = (displayName || user.email || '?').trim().charAt(0).toUpperCase();
      setText('tier-user-initial', initial || '?');
      setText('tier-user-name', displayName);
      setText('tier-user-email', user.email || '—');
      currentBadge.innerHTML = tierBadgeHtml(user.tier);
      const turmaInput = document.getElementById('tier-turma-input');
      if (turmaInput) turmaInput.value = tierModalTurma;
      setText('tier-current-turma', tierModalTurma || 'Sem turma');

      const confirmBtn = document.getElementById('tier-confirm-btn');
      if (confirmBtn) {
        confirmBtn.textContent = 'Salvar Alterações';
      }

      renderTierOptions();
      updateTierModalState();
      overlay.classList.add('open');
    };

    const selectTierOption = (tier) => {
      tierModalSelectedTier = String(tier || '').toUpperCase();
      renderTierOptions();
      updateTierModalState();
    };

    const handleTurmaInput = (value) => {
      tierModalTurma = String(value || '');
      updateTierModalState();
    };

    const confirmTierChange = async () => {
      if (!tierModalUser) return;

      const nextTier = tierModalSelectedTier;
      const nextTurma = String(tierModalTurma || '').trim() || null;
      const currentTier = String(tierModalUser.tier || 'DESPERTAR').toUpperCase();
      const currentTurma = String(tierModalUser.turma || '').trim() || null;
      const changedTier = !!nextTier && nextTier !== currentTier;
      const changedTurma = nextTurma !== currentTurma;
      if (!changedTier && !changedTurma) return;

      const confirmBtn = document.getElementById('tier-confirm-btn');
      try {
        if (confirmBtn) {
          confirmBtn.disabled = true;
          confirmBtn.textContent = 'Salvando...';
        }

        await apiRequest(`/api/admin/users/${tierModalUser.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            tier: nextTier,
            turma: nextTurma
          })
        });

        showToast('Dados de acesso atualizados', 'green');
        closeTierModal();
        await loadAll();
      } catch (_) {
        showToast('Erro ao atualizar dados', 'red');
        if (confirmBtn) {
          confirmBtn.textContent = 'Salvar Alterações';
        }
        updateTierModalState();
      }
    };

    const resetPassword = async (email) => {
      if (!window.confirm(`Enviar link de redefinição de senha para ${email}?`)) return;
      try {
        await apiRequest('/api/admin/reset-password', {
          method: 'POST',
          body: JSON.stringify({ email })
        });
        showToast('E-mail de redefinição enviado!', 'green');
      } catch (_) {
        showToast('Erro ao enviar e-mail', 'red');
      }
    };

    const buildFinView = (d) => {
      if (!d || Object.keys(d).length === 0) return '<div class="fin-empty">Sem dados neste mês.</div>';

      const pmVal = (str) => {
        if (!str) return 0;
        return parseFloat(str.replace(/[R$\s]/g, '').replace(/\./g, '').replace(',', '.')) || 0;
      };

      const frVal = (n) =>
        'R$ ' +
        n.toLocaleString('pt-BR', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2
        });

      const sections = [
        { key: 'receitas', label: '💰 Receitas', tipo: 'simples' },
        { key: 'pagar-primeiro', label: '⭐ Se Pagar Primeiro', tipo: 'simples' },
        { key: 'doar', label: '🤲 Doar', tipo: 'simples' },
        { key: 'contas', label: '📋 Pagar as Contas', tipo: 'grupos' },
        { key: 'investimentos', label: '📈 Investimentos', tipo: 'simples' },
        { key: 'desfrute', label: '🌟 Desfrute', tipo: 'simples' }
      ];

      const SAIDA = ['pagar-primeiro', 'doar', 'contas', 'investimentos', 'desfrute'];
      let html = '';
      let totalReceitas = 0;
      let totalSaidas = 0;

      sections.forEach(({ key, label, tipo }) => {
        const items = d[key];
        if (!items || items.length === 0) return;

        let sectionTotal = 0;
        let rows = '';

        if (tipo === 'simples') {
          items.forEach((c) => {
            const v = pmVal(c.valor);
            if (v === 0) return;
            sectionTotal += v;
            rows += `<div class="fin-row"><span class="fin-row-name">${esc(c.nome)}</span><span class="fin-row-val">${frVal(v)}</span></div>`;
          });
        } else {
          items.forEach((g) => {
            const gt = (g.subcats || []).reduce((a, s) => a + pmVal(s.valor), 0);
            if (gt === 0) return;
            sectionTotal += gt;
            rows += `<div class="fin-group-name">${esc(g.nome)}</div>`;
            (g.subcats || []).forEach((s) => {
              const v = pmVal(s.valor);
              if (v === 0) return;
              rows += `<div class="fin-subrow"><span class="fin-subrow-name">${esc(s.nome)}</span><span class="fin-subrow-val">${frVal(v)}</span></div>`;
            });
          });
        }

        if (sectionTotal === 0) return;
        if (key === 'receitas') totalReceitas += sectionTotal;
        else if (SAIDA.includes(key)) totalSaidas += sectionTotal;

        html += `
          <div class="fin-section">
            <div class="fin-section-title">${label}</div>
            ${rows}
            <div class="fin-row" style="border-top:1px solid var(--border);margin-top:4px;padding-top:8px">
              <span class="fin-row-name" style="color:var(--dim);font-size:11px;text-transform:uppercase;letter-spacing:1px">Subtotal</span>
              <span class="fin-row-val" style="font-size:13px">${frVal(sectionTotal)}</span>
            </div>
          </div>`;
      });

      const saldo = totalReceitas - totalSaidas;
      html += `
        <div class="fin-total">
          <span class="fin-total-label">Saldo do Mês</span>
          <span class="fin-total-val ${saldo >= 0 ? 'pos' : 'neg'}">${frVal(saldo)}</span>
        </div>`;

      return html || '<div class="fin-empty">Nenhum valor preenchido neste mês.</div>';
    };

    const showFinMonth = (idx, btn) => {
      document.querySelectorAll('.month-btn').forEach((b) => b.classList.remove('active'));
      if (btn) btn.classList.add('active');
      else document.querySelectorAll('.month-btn')[idx]?.classList.add('active');

      const record = modalUserFinData[idx];
      if (!record) return;
      const d = record.data;
      const content = document.getElementById('fin-content');
      if (content) content.innerHTML = buildFinView(d);
    };

    const openFinModal = async (userId, userName) => {
      const title = document.getElementById('modal-title');
      const content = document.getElementById('fin-content');
      const overlay = document.getElementById('modal-overlay');

      if (title) title.textContent = `📊 ${userName}`;
      if (content) content.innerHTML = '<div class="loading"><div class="spinner"></div><br>Carregando dados...</div>';
      overlay?.classList.add('open');

      try {
        const payload = await apiRequest(`/api/admin/users/${userId}/financial`);
        modalUserFinData = payload?.data || [];

        if (!modalUserFinData.length) {
          const months = document.getElementById('fin-months');
          if (months) months.innerHTML = '';
          if (content) content.innerHTML = '<div class="fin-empty">Nenhum dado financeiro registrado ainda.</div>';
          return;
        }

        const MONTHS = ['', 'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
        const monthsEl = document.getElementById('fin-months');
        if (monthsEl) {
          monthsEl.innerHTML = modalUserFinData
            .map(
              (r, i) =>
                `<button class="month-btn${i === 0 ? ' active' : ''}" onclick="showFinMonth(${i},this)">${MONTHS[parseInt(r.month, 10)]} ${r.year}</button>`
            )
            .join('');
        }

        showFinMonth(0, null);
      } catch (_) {
        showToast('Erro ao carregar dados financeiros', 'red');
      }
    };

    const closeModal = (event) => {
      const overlay = document.getElementById('modal-overlay');
      if (event && event.target !== overlay) return;
      overlay?.classList.remove('open');
    };

    const showView = (view) => {
      document.querySelectorAll('.view-content').forEach((el) => el.classList.remove('active'));
      document.querySelectorAll('.nav-item').forEach((el) => el.classList.remove('active'));
      document.getElementById(`view-${view}`)?.classList.add('active');
      document.getElementById(`nav-${view}`)?.classList.add('active');
      const statsBar = document.getElementById('stats-bar');
      if (statsBar) statsBar.style.display = view === 'stats' ? 'none' : '';
      if (view === 'stats') void loadOverview();
    };

    const refreshOverview = () => loadOverview({ force: true });

    const logout = async () => {
      try {
        await apiRequest('/api/auth/logout', { method: 'POST' });
      } catch (_) {
        // no-op
      }
      try {
        const sb = getBrowserSupabase();
        await sb.auth.signOut();
      } catch (_) {
        // no-op
      }
      window.location.href = '/';
    };

    const init = async () => {
      try {
        const payload = await apiRequest('/api/profile/me');
        if (!payload?.profile || payload.profile.role !== 'admin') {
          window.location.href = '/app';
          return;
        }
        await loadAll();
        await updateMavfBadge();
      } catch (_) {
        window.location.href = '/';
      }
    };

    window.showView = showView;
    window.refreshOverview = refreshOverview;
    window.filterUsers = filterUsers;
    window.setStatus = setStatus;
    window.setShamarUnlocked = setShamarUnlocked;
    window.openTierModal = openTierModal;
    window.closeTierModal = closeTierModal;
    window.selectTierOption = selectTierOption;
    window.handleTurmaInput = handleTurmaInput;
    window.confirmTierChange = confirmTierChange;
    window.resetPassword = resetPassword;
    window.openFinModal = openFinModal;
    window.showFinMonth = showFinMonth;
    window.closeModal = closeModal;
    window.logout = logout;

    init();

    return () => {
      delete window.showView;
      delete window.refreshOverview;
      delete window.filterUsers;
      delete window.setStatus;
      delete window.setShamarUnlocked;
      delete window.openTierModal;
      delete window.closeTierModal;
      delete window.selectTierOption;
      delete window.handleTurmaInput;
      delete window.confirmTierChange;
      delete window.resetPassword;
      delete window.openFinModal;
      delete window.showFinMonth;
      delete window.closeModal;
      delete window.logout;
    };
  }, []);

  return (
    <>
      <header className="header">
        <div className="header-left">
          <div className="admin-badge">★ Admin</div>
          <div className="header-title">Painel de Administração</div>
        </div>
        <div className="header-right">
          <button className="btn-logout" onClick={() => window.logout?.()}>
            Sair
          </button>
        </div>
      </header>

      <div className="layout">
        <nav className="sidebar">
          <div className="nav-item active" onClick={() => window.showView?.('pending')} id="nav-pending">
            <span className="nav-icon">⏳</span> Aguardando
            <span
              id="pending-count"
              style={{
                marginLeft: 'auto',
                background: 'rgba(255,215,0,0.15)',
                color: 'var(--gold)',
                fontSize: '10px',
                padding: '2px 7px',
                borderRadius: '10px',
                fontWeight: 700
              }}
            />
          </div>
          <div className="nav-item" onClick={() => window.showView?.('users')} id="nav-users">
            <span className="nav-icon">👥</span> Usuários
          </div>
          <a className="nav-item nav-item-link" href="/admin/mavf" id="nav-mavf">
            <span className="nav-icon">📊</span> MAVF — Sessões
            <span className="nav-badge" id="mavf-active-count" />
          </a>
          <a className="nav-item nav-item-link" href="/admin/conteudo" id="nav-content">
            <span className="nav-icon">📚</span> Conteúdo
          </a>
          {SHAMAR_ENABLED ? (
            <a className="nav-item nav-item-link" href="/admin/shamar" id="nav-shamar">
              <span className="nav-icon">🛡️</span> SHAMAR
            </a>
          ) : null}
          <a className="nav-item nav-item-link" href="/admin/emails" id="nav-emails">
            <span className="nav-icon">📧</span> Emails
          </a>
          <a className="nav-item nav-item-link" href="/admin/diagnosticos" id="nav-diagnostics">
            <span className="nav-icon">📋</span> Diagnósticos
          </a>
          <a className="nav-item nav-item-link" href="/admin/atividade" id="nav-activity">
            <span className="nav-icon">◉</span> Atividade
          </a>
          <div className="nav-sep" />
          <div className="nav-item" onClick={() => window.showView?.('stats')} id="nav-stats">
            <span className="nav-icon">📊</span> Visão geral
          </div>
        </nav>

        <main className="main">
          <div className="stats-bar" id="stats-bar">
            <div className="stat-card">
              <div className="stat-label">Total de usuários</div>
              <div className="stat-value blue" id="stat-total">
                —
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Ativos</div>
              <div className="stat-value green" id="stat-active">
                —
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Aguardando</div>
              <div className="stat-value gold" id="stat-pending">
                —
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Desativados</div>
              <div className="stat-value red" id="stat-disabled">
                —
              </div>
            </div>
          </div>

          <div className="view-content active" id="view-pending">
            <div className="section-header">
              <div className="section-title">Aguardando aprovação</div>
            </div>
            <div id="table-pending">
              <div className="loading">
                <div className="spinner" />
                <br />
                Carregando...
              </div>
            </div>
          </div>

          <div className="view-content" id="view-users">
            <div className="section-header">
              <div className="section-title">Todos os usuários</div>
              <input
                type="text"
                className="search-input"
                placeholder="🔍 Buscar nome ou e-mail..."
                id="search-input"
                onInput={() => window.filterUsers?.()}
              />
            </div>
            <div id="table-users">
              <div className="loading">
                <div className="spinner" />
                <br />
                Carregando...
              </div>
            </div>
          </div>

          <div className="view-content" id="view-stats">
            <div className="overview-header">
              <div>
                <div className="overview-eyebrow">SAÚDE DO ZEROAPP</div>
                <div className="section-title">Visão geral</div>
                <p>Base de alunos, crescimento e operação consolidada dos últimos 30 dias.</p>
              </div>
              <button type="button" className="overview-refresh" onClick={() => window.refreshOverview?.()}>
                ↻ Atualizar métricas
              </button>
            </div>
            <div id="overview-content">
              <div className="overview-loading">
                <div className="spinner" />
                <span>Consolidando métricas...</span>
              </div>
            </div>
          </div>
        </main>
      </div>

      <div className="modal-overlay" id="modal-overlay" onClick={(event) => window.closeModal?.(event)}>
        <div className="modal" onClick={(event) => event.stopPropagation()}>
          <div className="modal-header">
            <div className="modal-title" id="modal-title">
              Dados financeiros
            </div>
            <button className="modal-close" onClick={() => window.closeModal?.()}>
              ✕
            </button>
          </div>
          <div className="fin-month-select" id="fin-months" />
          <div id="fin-content" />
        </div>
      </div>

      <div className="modal-overlay" id="tier-modal-overlay" onClick={(event) => window.closeTierModal?.(event)}>
        <div className="modal tier-modal" onClick={(event) => event.stopPropagation()}>
          <div className="tier-modal-header">
            <div className="tier-modal-title">Editar Tier e Turma</div>
            <button className="modal-close" onClick={() => window.closeTierModal?.()}>
              ✕
            </button>
          </div>

          <div className="tier-user-box">
            <div className="tier-user-avatar" id="tier-user-initial">
              ?
            </div>
            <div className="tier-user-meta">
              <div className="tier-user-name" id="tier-user-name">
                —
              </div>
              <div className="tier-user-email" id="tier-user-email">
                —
              </div>
            </div>
          </div>

          <div className="tier-current-row">
            <div className="tier-current-label">Tier Atual:</div>
            <div id="tier-current-badge" />
          </div>

          <div className="tier-current-row">
            <div className="tier-current-label">Turma Atual:</div>
            <div className="tier-current-turma" id="tier-current-turma">
              Sem turma
            </div>
          </div>

          <div className="tier-options-wrap">
            <div className="tier-options-label">Selecione o novo tier:</div>
            <div id="tier-options" className="tier-options-grid" />
          </div>

          <div className="tier-turma-wrap">
            <div className="tier-options-label">Turma</div>
            <input
              type="text"
              id="tier-turma-input"
              className="tier-turma-input"
              placeholder="Ex: Maio 2026"
              onInput={(event) => window.handleTurmaInput?.(event.target.value)}
            />
            <div className="tier-turma-note">Nome da turma do mentorado. Determina qual feed ele vê.</div>
          </div>

          <div className="tier-change-alert" id="tier-change-alert">
            <div className="tier-alert-icon">⚠️</div>
            <div className="tier-alert-text" id="tier-change-text" />
          </div>

          <div className="tier-modal-footer">
            <button className="tier-btn tier-btn-cancel" onClick={() => window.closeTierModal?.()}>
              Cancelar
            </button>
            <button className="tier-btn tier-btn-save" id="tier-confirm-btn" onClick={() => window.confirmTierChange?.()}>
              Confirmar Alteração
            </button>
          </div>
        </div>
      </div>

      <div className="toast" id="toast" />

      <style jsx global>{`
        :global(body) {
          background: var(--bg);
          color: var(--text);
          font-family: 'Sora', sans-serif;
          min-height: 100vh;
        }

        .header {
          background: var(--bg2);
          border-bottom: 1px solid var(--border);
          /*
           * O app usa viewport-fit=cover. Em iPhones instalados como PWA a
           * barra de status passa a ocupar a mesma viewport; por isso o topo
           * precisa incluir a safe area em vez de posicionar os controles
           * abaixo dela apenas visualmente.
           */
          padding: env(safe-area-inset-top, 0px) 28px 0;
          display: flex;
          align-items: center;
          justify-content: space-between;
          height: calc(60px + env(safe-area-inset-top, 0px));
          position: sticky;
          top: 0;
          z-index: 100;
        }

        .header-left {
          display: flex;
          align-items: center;
          gap: 16px;
        }

        .header-right {
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .admin-badge {
          background: rgba(255, 215, 0, 0.1);
          border: 1px solid rgba(255, 215, 0, 0.3);
          color: var(--gold);
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 2px;
          text-transform: uppercase;
          padding: 3px 10px;
          border-radius: 20px;
        }

        .header-title {
          font-family: 'Playfair Display', serif;
          font-size: 16px;
        }

        .btn-logout {
          background: none;
          border: 1px solid var(--border);
          color: var(--dim);
          border-radius: 8px;
          font-size: 12px;
          padding: 7px 14px;
          cursor: pointer;
          font-family: 'Sora', sans-serif;
          transition: all 0.15s;
        }

        .btn-logout:hover {
          border-color: var(--red);
          color: var(--red);
        }

        @media (max-width: 760px) {
          .header {
            padding-right: max(12px, env(safe-area-inset-right, 0px));
            padding-left: max(12px, env(safe-area-inset-left, 0px));
          }
          .header-title {
            font-size: 14px;
          }
          .btn-logout {
            padding: 6px 10px;
            font-size: 11px;
          }
        }

        .layout {
          display: flex;
          min-height: calc(100vh - 60px);
          min-height: calc(100dvh - 60px - env(safe-area-inset-top, 0px));
        }

        .sidebar {
          width: 220px;
          flex-shrink: 0;
          background: var(--bg2);
          border-right: 1px solid var(--border);
          padding: 20px 12px;
        }

        .nav-item {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 10px 12px;
          border-radius: 9px;
          font-size: 13px;
          color: var(--dim);
          cursor: pointer;
          transition: all 0.15s;
          margin-bottom: 4px;
          user-select: none;
        }

        .nav-item-link {
          text-decoration: none;
        }

        .nav-item:hover {
          background: var(--bg3);
          color: var(--text);
        }

        .nav-item.active {
          background: var(--green-dim);
          color: var(--green);
        }

        .nav-icon {
          font-size: 15px;
          width: 20px;
          text-align: center;
        }

        .nav-badge {
          display: none;
          margin-left: auto;
          background: var(--green);
          color: #000;
          font-size: 10px;
          font-weight: 700;
          padding: 2px 7px;
          border-radius: 999px;
          min-width: 18px;
          text-align: center;
        }

        .nav-sep {
          height: 1px;
          background: var(--border);
          margin: 12px 0;
        }

        .main {
          flex: 1;
          padding: 28px;
          overflow-y: auto;
        }

        .stats-bar {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 14px;
          margin-bottom: 28px;
        }

        @media (max-width: 900px) {
          .stats-bar {
            grid-template-columns: repeat(2, 1fr);
          }
        }

        .stat-card {
          background: var(--bg2);
          border: 1px solid var(--border);
          border-radius: 14px;
          padding: 18px 20px;
        }

        .stat-label {
          font-size: 10px;
          text-transform: uppercase;
          letter-spacing: 1.5px;
          color: var(--muted);
          margin-bottom: 8px;
        }

        .stat-value {
          font-family: 'Space Mono', monospace;
          font-size: 26px;
          font-weight: 700;
        }

        .stat-value.green {
          color: var(--green);
        }

        .stat-value.gold {
          color: var(--gold);
        }

        .stat-value.red {
          color: var(--red);
        }

        .stat-value.blue {
          color: var(--blue);
        }

        .overview-header {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          gap: 24px;
          margin-bottom: 24px;
        }

        .overview-eyebrow {
          color: var(--green);
          font-family: 'Space Mono', monospace;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 1.7px;
          margin-bottom: 6px;
        }

        .overview-header .section-title {
          font-size: 28px;
        }

        .overview-header p {
          color: var(--dim);
          font-size: 12px;
          line-height: 1.6;
          margin: 7px 0 0;
        }

        .overview-refresh {
          background: var(--bg2);
          border: 1px solid var(--border);
          border-radius: 9px;
          color: var(--dim);
          cursor: pointer;
          font-family: 'Sora', sans-serif;
          font-size: 11px;
          font-weight: 600;
          padding: 9px 13px;
          transition: all 0.15s;
          white-space: nowrap;
        }

        .overview-refresh:hover {
          border-color: rgba(0, 200, 83, 0.35);
          color: var(--green);
        }

        .overview-metrics-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 12px;
          margin-bottom: 18px;
        }

        .overview-metric {
          background: var(--bg2);
          border: 1px solid var(--border);
          border-radius: 14px;
          min-width: 0;
          overflow: hidden;
          padding: 18px;
          position: relative;
        }

        .overview-metric::before {
          background: var(--blue);
          content: '';
          height: 3px;
          left: 0;
          position: absolute;
          right: 0;
          top: 0;
        }

        .overview-metric.green::before { background: var(--green); }
        .overview-metric.gold::before { background: var(--gold); }
        .overview-metric.red::before { background: var(--red); }
        .overview-metric.purple::before { background: #9c5ad7; }

        .overview-metric > span {
          color: var(--muted);
          display: block;
          font-size: 9px;
          font-weight: 700;
          letter-spacing: 1.2px;
          margin-bottom: 7px;
          text-transform: uppercase;
        }

        .overview-metric strong {
          color: var(--text);
          display: block;
          font-family: 'Space Mono', monospace;
          font-size: 25px;
          line-height: 1.1;
        }

        .overview-metric small {
          color: var(--dim);
          display: block;
          font-size: 10px;
          margin-top: 7px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .overview-columns {
          display: grid;
          gap: 18px;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          margin-bottom: 18px;
        }

        .overview-columns-bottom {
          align-items: stretch;
        }

        .overview-panel {
          background: var(--bg2);
          border: 1px solid var(--border);
          border-radius: 14px;
          min-width: 0;
          padding: 20px;
        }

        .overview-panel-heading {
          align-items: center;
          display: flex;
          justify-content: space-between;
          margin-bottom: 18px;
        }

        .overview-panel-heading span {
          color: var(--green);
          display: block;
          font-family: 'Space Mono', monospace;
          font-size: 9px;
          font-weight: 700;
          letter-spacing: 1.4px;
          margin-bottom: 4px;
        }

        .overview-panel-heading h3 {
          color: var(--text);
          font-family: 'Playfair Display', serif;
          font-size: 17px;
          font-weight: 600;
          margin: 0;
        }

        .overview-panel-heading > b {
          color: var(--dim);
          font-family: 'Space Mono', monospace;
          font-size: 18px;
        }

        .overview-panel-heading a {
          color: var(--green);
          font-size: 10px;
          font-weight: 600;
          text-decoration: none;
        }

        .overview-bars {
          display: grid;
          gap: 15px;
        }

        .overview-bar-copy {
          align-items: center;
          display: flex;
          font-size: 11px;
          justify-content: space-between;
          margin-bottom: 7px;
        }

        .overview-bar-copy > span { color: var(--dim); }
        .overview-bar-copy > b { color: var(--text); font-family: 'Space Mono', monospace; }
        .overview-bar-copy small { color: var(--muted); font-size: 9px; font-weight: 400; }

        .overview-bar-track {
          background: var(--bg3);
          border-radius: 999px;
          height: 7px;
          overflow: hidden;
        }

        .overview-bar-track i {
          background: #8b8b8b;
          border-radius: inherit;
          display: block;
          height: 100%;
          min-width: 2px;
        }

        .overview-bar-track .tier-movimento { background: var(--green); }
        .overview-bar-track .tier-aceleracao { background: var(--gold); }
        .overview-bar-track .tier-autogoverno { background: #bb67cf; }

        .overview-operation-list {
          display: grid;
          gap: 2px;
        }

        .overview-operation-list > div {
          align-items: center;
          border-bottom: 1px solid var(--line-soft);
          display: flex;
          justify-content: space-between;
          padding: 11px 0;
        }

        .overview-operation-list > div:last-child { border-bottom: 0; }
        .overview-operation-list span { color: var(--dim); font-size: 11px; }
        .overview-operation-list b { color: var(--text); font-family: 'Space Mono', monospace; font-size: 14px; }
        .overview-operation-list b.warning { color: var(--gold); }
        .overview-operation-list b.danger { color: var(--red); }

        .overview-turmas {
          display: grid;
          gap: 12px;
        }

        .overview-turma-row {
          align-items: center;
          display: grid;
          gap: 10px;
          grid-template-columns: minmax(72px, 120px) 1fr 28px;
        }

        .overview-turma-row > span {
          color: var(--dim);
          font-size: 10px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .overview-turma-row > div {
          background: var(--bg3);
          border-radius: 99px;
          height: 6px;
          overflow: hidden;
        }

        .overview-turma-row i {
          background: linear-gradient(90deg, var(--blue), var(--green));
          border-radius: inherit;
          display: block;
          height: 100%;
        }

        .overview-turma-row b {
          color: var(--text);
          font-family: 'Space Mono', monospace;
          font-size: 11px;
          text-align: right;
        }

        .overview-users {
          display: grid;
          gap: 2px;
        }

        .overview-user-row {
          align-items: center;
          border-bottom: 1px solid var(--line-soft);
          display: grid;
          gap: 9px;
          grid-template-columns: 30px minmax(0, 1fr) auto auto;
          padding: 8px 0;
        }

        .overview-user-row:last-child { border-bottom: 0; }

        .overview-user-avatar {
          align-items: center;
          background: var(--green-dim);
          border: 1px solid rgba(0, 200, 83, 0.2);
          border-radius: 50%;
          color: var(--green);
          display: flex;
          font-family: 'Space Mono', monospace;
          font-size: 11px;
          font-weight: 700;
          height: 30px;
          justify-content: center;
          width: 30px;
        }

        .overview-user-copy { min-width: 0; }
        .overview-user-copy strong, .overview-user-copy span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .overview-user-copy strong { color: var(--text); font-size: 10px; }
        .overview-user-copy span { color: var(--muted); font-size: 9px; margin-top: 2px; }
        .overview-user-row .tier-badge { font-size: 8px; padding: 2px 7px; }
        .overview-user-row .tier-icon { display: none; }
        .overview-user-row time { color: var(--muted); font-size: 9px; }

        .overview-updated {
          color: var(--muted);
          font-size: 9px;
          text-align: right;
        }

        .overview-loading {
          align-items: center;
          color: var(--dim);
          display: flex;
          flex-direction: column;
          font-size: 12px;
          justify-content: center;
          min-height: 260px;
        }

        .overview-error, .overview-empty {
          color: var(--muted);
          font-size: 11px;
          padding: 24px;
          text-align: center;
        }

        .overview-error button {
          background: transparent;
          border: 0;
          color: var(--green);
          cursor: pointer;
          display: block;
          font-family: inherit;
          font-size: 11px;
          margin: 10px auto 0;
        }

        @media (max-width: 1080px) {
          .overview-metrics-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .overview-columns { grid-template-columns: 1fr; }
        }

        @media (max-width: 680px) {
          .overview-header { align-items: flex-start; flex-direction: column; gap: 14px; }
          .overview-header .section-title { font-size: 24px; }
          .overview-metrics-grid { grid-template-columns: 1fr; }
          .overview-user-row { grid-template-columns: 30px minmax(0, 1fr) auto; }
          .overview-user-row time { display: none; }
        }

        .section-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 16px;
        }

        .section-title {
          font-family: 'Playfair Display', serif;
          font-size: 18px;
        }

        .search-input {
          background: var(--bg3);
          border: 1px solid var(--border);
          border-radius: 8px;
          color: var(--text);
          font-family: 'Sora', sans-serif;
          font-size: 12px;
          padding: 8px 14px;
          outline: none;
          width: 220px;
        }

        .search-input:focus {
          border-color: rgba(0, 200, 83, 0.3);
        }

        .search-input::placeholder {
          color: var(--muted);
        }

        .table-wrap {
          background: var(--bg2);
          border: 1px solid var(--border);
          border-radius: 14px;
          overflow: hidden;
        }

        table {
          width: 100%;
          border-collapse: collapse;
        }

        thead tr {
          background: var(--bg3);
        }

        th {
          padding: 12px 16px;
          text-align: left;
          font-size: 10px;
          text-transform: uppercase;
          letter-spacing: 1.5px;
          color: var(--muted);
          font-weight: 600;
          border-bottom: 1px solid var(--border);
        }

        td {
          padding: 13px 16px;
          font-size: 13px;
          border-bottom: 1px solid var(--line-soft);
          vertical-align: middle;
        }

        tr:last-child td {
          border-bottom: none;
        }

        tr:hover td {
          background: var(--hover-soft);
        }

        .user-name {
          font-weight: 600;
          color: var(--text);
        }

        .user-email {
          font-size: 11px;
          color: var(--dim);
          margin-top: 2px;
        }

        .user-phone {
          font-size: 11px;
          color: var(--dim);
        }

        .tier-badge {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          width: fit-content;
          padding: 3px 10px;
          border-radius: 999px;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.3px;
          border: 1px solid transparent;
          text-transform: uppercase;
        }

        .tier-icon {
          font-size: 12px;
          line-height: 1;
        }

        .tier-despertar {
          background: rgba(136, 136, 136, 0.12);
          border-color: rgba(136, 136, 136, 0.24);
          color: #8b8b8b;
        }

        .tier-movimento {
          background: rgba(0, 200, 83, 0.12);
          border-color: rgba(0, 200, 83, 0.28);
          color: var(--green);
        }

        .tier-aceleracao {
          background: rgba(255, 215, 0, 0.12);
          border-color: rgba(255, 215, 0, 0.3);
          color: var(--gold);
        }

        .tier-autogoverno {
          background: rgba(156, 39, 176, 0.15);
          border-color: rgba(156, 39, 176, 0.33);
          color: #bb67cf;
        }

        .turma-badge {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          width: fit-content;
          padding: 3px 10px;
          border-radius: 999px;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.3px;
          border: 1px solid rgba(68, 136, 255, 0.32);
          background: rgba(68, 136, 255, 0.12);
          color: #7db4ff;
          text-transform: uppercase;
        }

        .turma-badge.turma-empty {
          border-color: var(--border);
          background: var(--bg3);
          color: var(--dim);
        }

        .badge {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 3px 10px;
          border-radius: 20px;
          font-size: 10px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 1px;
        }

        .badge.pending {
          background: rgba(255, 215, 0, 0.1);
          color: var(--gold);
          border: 1px solid rgba(255, 215, 0, 0.2);
        }

        .badge.active {
          background: rgba(0, 200, 83, 0.1);
          color: var(--green);
          border: 1px solid rgba(0, 200, 83, 0.2);
        }

        .badge.disabled {
          background: rgba(255, 68, 68, 0.1);
          color: var(--red);
          border: 1px solid rgba(255, 68, 68, 0.2);
        }

        .badge-dot {
          width: 5px;
          height: 5px;
          border-radius: 50%;
          background: currentColor;
        }

        .actions {
          display: flex;
          gap: 6px;
          flex-wrap: wrap;
        }

        .btn-action {
          border: none;
          border-radius: 7px;
          font-size: 11px;
          font-weight: 600;
          padding: 6px 12px;
          cursor: pointer;
          font-family: 'Sora', sans-serif;
          transition: all 0.15s;
          white-space: nowrap;
          text-decoration: none;
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }

        .btn-approve {
          background: var(--green-dim);
          color: var(--green);
          border: 1px solid rgba(0, 200, 83, 0.2);
        }

        .btn-approve:hover {
          background: var(--green);
          color: #000;
        }

        .btn-disable {
          background: rgba(255, 68, 68, 0.08);
          color: var(--red);
          border: 1px solid rgba(255, 68, 68, 0.2);
        }

        .btn-disable:hover {
          background: var(--red);
          color: #fff;
        }

        .btn-enable {
          background: rgba(100, 136, 255, 0.08);
          color: var(--blue);
          border: 1px solid rgba(100, 136, 255, 0.2);
        }

        .btn-enable:hover {
          background: var(--blue);
          color: #fff;
        }

        .btn-view {
          background: rgba(255, 255, 255, 0.05);
          color: var(--dim);
          border: 1px solid var(--border);
        }

        .btn-view:hover {
          color: var(--text);
          border-color: var(--btn-hover-border);
        }

        .btn-tier {
          background: rgba(0, 200, 83, 0.08);
          color: var(--green);
          border: 1px solid rgba(0, 200, 83, 0.2);
        }

        .btn-tier:hover {
          background: var(--green);
          color: #000;
        }

        .btn-reset {
          background: rgba(255, 215, 0, 0.07);
          color: var(--gold);
          border: 1px solid rgba(255, 215, 0, 0.2);
        }

        .btn-reset:hover {
          background: var(--gold);
          color: #000;
        }

        .btn-open {
          background: rgba(68, 136, 255, 0.08);
          color: var(--blue);
          border: 1px solid rgba(68, 136, 255, 0.22);
        }

        .btn-open:hover {
          background: var(--blue);
          color: #fff;
        }

        .btn-mavf {
          background: rgba(0, 200, 83, 0.07);
          color: var(--green);
          border: 1px solid rgba(0, 200, 83, 0.22);
        }

        .btn-mavf:hover {
          background: var(--green);
          color: #000;
        }

        .btn-shamar {
          background: rgba(27, 94, 32, 0.09);
          color: #2e7d32;
          border: 1px solid rgba(27, 94, 32, 0.22);
        }

        .btn-shamar.active {
          background: rgba(255, 215, 0, 0.13);
          color: var(--gold);
          border-color: rgba(255, 215, 0, 0.28);
        }

        .btn-shamar:hover {
          background: var(--green);
          color: #000;
        }

        .loading {
          text-align: center;
          padding: 48px;
          color: var(--dim);
          font-size: 14px;
        }

        .spinner {
          display: inline-block;
          width: 20px;
          height: 20px;
          border: 2px solid var(--border);
          border-top-color: var(--green);
          border-radius: 50%;
          animation: spin 0.7s linear infinite;
          margin-bottom: 12px;
        }

        @keyframes spin {
          to {
            transform: rotate(360deg);
          }
        }

        .modal-overlay {
          position: fixed;
          inset: 0;
          background: var(--overlay);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 500;
          backdrop-filter: blur(4px);
          opacity: 0;
          pointer-events: none;
          transition: opacity 0.2s;
        }

        .modal-overlay.open {
          opacity: 1;
          pointer-events: all;
        }

        .modal {
          background: var(--bg2);
          border: 1px solid var(--border);
          border-radius: 18px;
          padding: 28px;
          width: 100%;
          max-width: 540px;
          max-height: 85vh;
          overflow-y: auto;
          transform: scale(0.95);
          transition: transform 0.2s;
        }

        .modal-overlay.open .modal {
          transform: scale(1);
        }

        .tier-modal {
          max-width: 620px;
          padding: 0;
          overflow: hidden;
          border-radius: 16px;
        }

        .modal-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 20px;
        }

        .modal-title {
          font-family: 'Playfair Display', serif;
          font-size: 18px;
        }

        .modal-close {
          background: none;
          border: none;
          color: var(--dim);
          font-size: 20px;
          cursor: pointer;
          padding: 4px 8px;
          border-radius: 6px;
        }

        .modal-close:hover {
          color: var(--text);
          background: var(--bg3);
        }

        .tier-modal-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 20px 24px;
          border-bottom: 1px solid var(--border);
        }

        .tier-modal-title {
          font-family: 'Space Mono', monospace;
          font-size: 18px;
          font-weight: 700;
          color: var(--text);
        }

        .tier-user-box {
          display: flex;
          align-items: center;
          gap: 14px;
          padding: 18px 24px;
          border-bottom: 1px solid var(--border);
          background: var(--bg3);
        }

        .tier-user-avatar {
          width: 42px;
          height: 42px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-family: 'Space Mono', monospace;
          font-size: 16px;
          font-weight: 700;
          color: #000;
          background: linear-gradient(135deg, var(--green), var(--gold));
        }

        .tier-user-name {
          font-size: 14px;
          font-weight: 600;
          color: var(--text);
        }

        .tier-user-email {
          font-size: 12px;
          color: var(--dim);
          margin-top: 2px;
        }

        .tier-current-row {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 14px 24px;
          border-bottom: 1px solid var(--border);
        }

        .tier-current-label {
          font-size: 12px;
          color: var(--dim);
          font-weight: 600;
        }

        .tier-current-turma {
          font-size: 12px;
          color: var(--text);
          font-weight: 700;
          letter-spacing: 0.2px;
        }

        .tier-options-wrap {
          padding: 20px 24px;
        }

        .tier-turma-wrap {
          padding: 0 24px 18px;
        }

        .tier-options-label {
          font-size: 13px;
          color: var(--text);
          font-weight: 600;
          margin-bottom: 12px;
        }

        .tier-turma-input {
          width: 100%;
          background: var(--bg3);
          border: 1px solid var(--border);
          border-radius: 10px;
          color: var(--text);
          font-family: 'Sora', sans-serif;
          font-size: 13px;
          padding: 10px 12px;
          outline: none;
        }

        .tier-turma-input:focus {
          border-color: rgba(68, 136, 255, 0.42);
          box-shadow: 0 0 0 2px rgba(68, 136, 255, 0.12);
        }

        .tier-turma-note {
          margin-top: 7px;
          color: var(--dim);
          font-size: 11px;
        }

        .tier-options-grid {
          display: grid;
          gap: 10px;
        }

        .tier-option {
          border: 1px solid var(--border);
          border-radius: 12px;
          background: var(--bg);
          text-align: left;
          padding: 12px 14px;
          cursor: pointer;
          transition: all 0.15s;
        }

        .tier-option:hover {
          border-color: var(--tier-accent);
          background: var(--bg3);
        }

        .tier-option.selected {
          border-color: var(--tier-accent);
          background: color-mix(in srgb, var(--tier-accent) 11%, transparent);
          box-shadow: 0 0 0 2px color-mix(in srgb, var(--tier-accent) 22%, transparent);
        }

        .tier-option-head {
          display: flex;
          align-items: center;
          gap: 10px;
          margin-bottom: 6px;
        }

        .tier-option-icon {
          font-size: 18px;
          line-height: 1;
        }

        .tier-option-name {
          font-family: 'Space Mono', monospace;
          font-size: 13px;
          font-weight: 700;
          color: var(--text);
        }

        .tier-option.selected .tier-option-name {
          color: var(--tier-accent);
        }

        .tier-option-desc {
          font-size: 11px;
          color: var(--dim);
          padding-left: 28px;
        }

        .tier-change-alert {
          margin: 0 24px 18px;
          padding: 10px 12px;
          border: 1px solid rgba(255, 215, 0, 0.35);
          background: rgba(255, 215, 0, 0.12);
          border-radius: 10px;
          display: none;
          gap: 10px;
          align-items: flex-start;
        }

        .tier-alert-icon {
          font-size: 16px;
          line-height: 1;
        }

        .tier-alert-text {
          font-size: 12px;
          color: var(--dim);
          line-height: 1.45;
          font-weight: 500;
        }

        .tier-modal-footer {
          display: flex;
          gap: 10px;
          padding: 18px 24px 24px;
          border-top: 1px solid var(--border);
        }

        .tier-btn {
          flex: 1;
          border-radius: 9px;
          font-size: 13px;
          font-weight: 700;
          padding: 10px 14px;
          cursor: pointer;
          font-family: 'Sora', sans-serif;
          transition: all 0.15s;
        }

        .tier-btn-cancel {
          background: transparent;
          color: var(--text);
          border: 1px solid var(--border);
        }

        .tier-btn-cancel:hover {
          background: var(--bg3);
          border-color: var(--btn-hover-border);
        }

        .tier-btn-save {
          background: var(--green);
          color: #000;
          border: 1px solid var(--green);
        }

        .tier-btn-save:hover:not(:disabled) {
          filter: brightness(0.96);
        }

        .tier-btn-save:disabled {
          opacity: 0.45;
          cursor: not-allowed;
        }

        .fin-month-select {
          display: flex;
          gap: 8px;
          margin-bottom: 20px;
          flex-wrap: wrap;
        }

        .month-btn {
          background: var(--bg3);
          border: 1px solid var(--border);
          color: var(--dim);
          border-radius: 8px;
          font-size: 11px;
          padding: 6px 12px;
          cursor: pointer;
          font-family: 'Sora', sans-serif;
          transition: all 0.15s;
        }

        .month-btn.active {
          background: var(--green-dim);
          border-color: rgba(0, 200, 83, 0.3);
          color: var(--green);
        }

        .fin-section {
          margin-bottom: 16px;
        }

        .fin-section-title {
          font-size: 10px;
          text-transform: uppercase;
          letter-spacing: 1.5px;
          color: var(--muted);
          margin-bottom: 8px;
          padding-bottom: 6px;
          border-bottom: 1px solid var(--border);
        }

        .fin-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 6px 0;
          font-size: 12px;
        }

        .fin-row-name {
          color: var(--dim);
        }

        .fin-row-val {
          font-family: 'Space Mono', monospace;
          font-size: 12px;
          color: var(--text);
        }

        .fin-group-name {
          font-size: 11px;
          font-weight: 600;
          color: var(--dim);
          margin: 8px 0 4px;
          padding-left: 8px;
          border-left: 2px solid var(--border);
        }

        .fin-subrow {
          display: flex;
          justify-content: space-between;
          padding: 4px 0 4px 16px;
          font-size: 11px;
        }

        .fin-subrow-name {
          color: var(--muted);
        }

        .fin-subrow-val {
          font-family: 'Space Mono', monospace;
          color: var(--dim);
        }

        .fin-total {
          display: flex;
          justify-content: space-between;
          padding: 12px 0 0;
          margin-top: 8px;
          border-top: 1px solid var(--border);
          font-weight: 600;
        }

        .fin-total-label {
          font-size: 11px;
          text-transform: uppercase;
          letter-spacing: 1px;
          color: var(--dim);
        }

        .fin-total-val {
          font-family: 'Space Mono', monospace;
          font-size: 15px;
        }

        .fin-total-val.pos {
          color: var(--green);
        }

        .fin-total-val.neg {
          color: var(--red);
        }

        .fin-empty {
          text-align: center;
          padding: 24px;
          color: var(--muted);
          font-size: 13px;
        }

        .toast {
          position: fixed;
          bottom: 24px;
          right: 24px;
          background: var(--bg3);
          border: 1px solid var(--border);
          color: var(--text);
          font-size: 13px;
          padding: 12px 18px;
          border-radius: 10px;
          transform: translateY(60px);
          opacity: 0;
          transition: all 0.3s;
          z-index: 999;
        }

        .toast.show {
          transform: translateY(0);
          opacity: 1;
        }

        .toast.green {
          border-color: rgba(0, 200, 83, 0.3);
          color: var(--green);
        }

        .toast.red {
          border-color: rgba(255, 68, 68, 0.3);
          color: var(--red);
        }

        .empty {
          text-align: center;
          padding: 48px;
          color: var(--muted);
        }

        .empty-icon {
          font-size: 36px;
          margin-bottom: 12px;
        }

        .view-content {
          display: none;
        }

        .view-content.active {
          display: block;
        }
      `}</style>
    </>
  );
}
