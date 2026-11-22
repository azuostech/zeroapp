import { describe, expect, it } from 'vitest';
import { buildAdminOverview } from './admin-overview';

describe('buildAdminOverview', () => {
  it('consolida base, crescimento, tiers, turmas e operação sem contar admins', () => {
    const overview = buildAdminOverview({
      now: new Date('2026-11-21T12:00:00Z'),
      users: [
        { id: 'admin', role: 'admin', status: 'active', created_at: '2026-11-21T10:00:00Z' },
        { id: '1', role: 'user', status: 'active', tier: 'MOVIMENTO', turma: 'Maio', created_at: '2026-11-20T10:00:00Z' },
        { id: '2', role: 'user', status: 'active', tier: 'ACELERACAO', turma: 'Maio', created_at: '2026-11-10T10:00:00Z' },
        { id: '3', role: 'user', status: 'pending', tier: null, turma: '', created_at: '2026-09-01T10:00:00Z' },
        { id: '4', role: 'user', status: 'disabled', tier: 'AUTOGOVERNO', turma: 'Junho', created_at: '2026-11-18T10:00:00Z' }
      ],
      activity: {
        generated_at: '2026-11-21T11:00:00Z',
        metrics: {
          purchases: 4,
          diagnostics_ready: 3,
          platform_movements: 12,
          email_failures: 2,
          open_attention: 5,
          critical_errors: 1
        }
      }
    });

    expect(overview.total).toBe(4);
    expect(overview.statuses).toEqual({ active: 2, pending: 1, disabled: 1 });
    expect(overview.activation_rate).toBe(50);
    expect(overview.new_users_7d).toBe(2);
    expect(overview.new_users_30d).toBe(3);
    expect(overview.tiers.map(({ id, count }) => [id, count])).toEqual([
      ['DESPERTAR', 1],
      ['MOVIMENTO', 1],
      ['ACELERACAO', 1],
      ['AUTOGOVERNO', 1]
    ]);
    expect(overview.turmas).toEqual([
      { name: 'Maio', count: 2 },
      { name: 'Junho', count: 1 },
      { name: 'Sem turma', count: 1 }
    ]);
    expect(overview.operation).toEqual({
      purchases: 4,
      diagnostics_ready: 3,
      platform_movements: 12,
      email_failures: 2,
      open_attention: 5,
      critical_errors: 1
    });
    expect(overview.recent_users.map((user) => user.id)).toEqual(['1', '4', '2', '3']);
  });

  it('retorna percentuais e métricas seguros para uma base vazia', () => {
    const overview = buildAdminOverview();

    expect(overview.total).toBe(0);
    expect(overview.activation_rate).toBe(0);
    expect(overview.tiers.every((tier) => tier.percentage === 0)).toBe(true);
    expect(overview.operation.critical_errors).toBe(0);
  });
});
