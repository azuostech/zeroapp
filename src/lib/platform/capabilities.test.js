import { describe, expect, it } from 'vitest';
import { getCapabilities } from './capabilities';

describe('getCapabilities', () => {
  it('web mostra preço, fluxo de upgrade e resgate de código', () => {
    expect(getCapabilities('web')).toEqual({
      showPricing: true,
      showUpgradeFlow: true,
      allowCodeRedemption: true,
      nativeShare: false,
      pushNotifications: false
    });
  });

  it('ios esconde preço, upgrade e resgate de código (regra App Store 3.1.1)', () => {
    expect(getCapabilities('ios')).toEqual({
      showPricing: false,
      showUpgradeFlow: false,
      allowCodeRedemption: false,
      nativeShare: true,
      pushNotifications: true
    });
  });

  it('android segue a mesma regra do ios', () => {
    expect(getCapabilities('android')).toEqual(getCapabilities('ios'));
  });

  it('plataforma desconhecida cai pra web', () => {
    expect(getCapabilities('windows')).toEqual(getCapabilities('web'));
    expect(getCapabilities(undefined)).toEqual(getCapabilities('web'));
  });
});
