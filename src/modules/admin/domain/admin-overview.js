const TIER_ORDER = ['DESPERTAR', 'MOVIMENTO', 'ACELERACAO', 'AUTOGOVERNO'];

const TIER_LABELS = {
  DESPERTAR: 'Despertar',
  MOVIMENTO: 'Movimento',
  ACELERACAO: 'Aceleração',
  AUTOGOVERNO: 'Autogoverno'
};

function number(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function validDate(value) {
  const timestamp = new Date(value || 0).getTime();
  return Number.isFinite(timestamp) ? timestamp : 0;
}

export function buildAdminOverview({ users = [], activity = {}, now = new Date() } = {}) {
  const students = users.filter((user) => user?.role !== 'admin');
  const total = students.length;
  const statuses = {
    active: students.filter((user) => user?.status === 'active').length,
    pending: students.filter((user) => user?.status === 'pending').length,
    disabled: students.filter((user) => user?.status === 'disabled').length
  };
  const nowTime = new Date(now).getTime();
  const since = (days) => nowTime - days * 24 * 60 * 60 * 1000;
  const createdSince = (days) => students.filter((user) => validDate(user?.created_at) >= since(days)).length;

  const tiers = TIER_ORDER.map((id) => {
    const count = students.filter((user) => String(user?.tier || 'DESPERTAR').toUpperCase() === id).length;
    return {
      id,
      label: TIER_LABELS[id],
      count,
      percentage: total > 0 ? Math.round((count / total) * 100) : 0
    };
  });

  const turmaCounts = new Map();
  students.forEach((user) => {
    const turma = String(user?.turma || '').trim() || 'Sem turma';
    turmaCounts.set(turma, (turmaCounts.get(turma) || 0) + 1);
  });
  const turmas = Array.from(turmaCounts, ([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'pt-BR'))
    .slice(0, 6);

  const metrics = activity?.metrics || {};
  return {
    total,
    statuses,
    activation_rate: total > 0 ? Math.round((statuses.active / total) * 100) : 0,
    new_users_7d: createdSince(7),
    new_users_30d: createdSince(30),
    tiers,
    turmas,
    recent_users: [...students]
      .sort((a, b) => validDate(b?.created_at) - validDate(a?.created_at))
      .slice(0, 5),
    operation: {
      purchases: number(metrics.purchases),
      diagnostics_ready: number(metrics.diagnostics_ready),
      platform_movements: number(metrics.platform_movements),
      email_failures: number(metrics.email_failures),
      open_attention: number(metrics.open_attention),
      critical_errors: number(metrics.critical_errors)
    },
    generated_at: activity?.generated_at || null
  };
}

