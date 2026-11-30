import { afterEach, describe, expect, it } from 'vitest';
import { detectPlatformFromUserAgent, detectPlatformClient, isNativePlatform } from './platform';

describe('detectPlatformFromUserAgent', () => {
  it('retorna web pra navegador comum', () => {
    expect(
      detectPlatformFromUserAgent(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15'
      )
    ).toBe('web');
    expect(
      detectPlatformFromUserAgent(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      )
    ).toBe('web');
  });

  it('retorna ios quando o marcador do Capacitor está no final', () => {
    expect(detectPlatformFromUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) FDZApp/ios')).toBe('ios');
  });

  it('retorna android quando o marcador do Capacitor está no final', () => {
    expect(detectPlatformFromUserAgent('Mozilla/5.0 (Linux; Android 14) FDZApp/android')).toBe('android');
  });

  it('é case-insensitive', () => {
    expect(detectPlatformFromUserAgent('qualquer coisa fdzapp/IOS')).toBe('ios');
  });

  it('retorna web pra undefined, string vazia e null', () => {
    expect(detectPlatformFromUserAgent(undefined)).toBe('web');
    expect(detectPlatformFromUserAgent('')).toBe('web');
    expect(detectPlatformFromUserAgent(null)).toBe('web');
  });
});

describe('detectPlatformClient', () => {
  const originalWindow = globalThis.window;

  afterEach(() => {
    globalThis.window = originalWindow;
  });

  it('retorna web quando não há window (SSR)', () => {
    delete globalThis.window;
    expect(detectPlatformClient()).toBe('web');
  });

  it('usa o bridge do Capacitor quando nativo', () => {
    globalThis.window = {
      Capacitor: { isNativePlatform: () => true, getPlatform: () => 'ios' },
      navigator: { userAgent: 'qualquer coisa' }
    };
    expect(detectPlatformClient()).toBe('ios');
  });

  it('cai pra web quando getPlatform retorna algo desconhecido', () => {
    globalThis.window = {
      Capacitor: { isNativePlatform: () => true, getPlatform: () => 'windows' },
      navigator: { userAgent: 'qualquer coisa' }
    };
    expect(detectPlatformClient()).toBe('web');
  });

  it('cai pro user-agent quando não há Capacitor nativo', () => {
    globalThis.window = {
      Capacitor: undefined,
      navigator: { userAgent: 'Mozilla/5.0 FDZApp/android' }
    };
    expect(detectPlatformClient()).toBe('android');
  });
});

describe('isNativePlatform', () => {
  it('ios e android são nativos; web não é', () => {
    expect(isNativePlatform('ios')).toBe(true);
    expect(isNativePlatform('android')).toBe(true);
    expect(isNativePlatform('web')).toBe(false);
  });
});
