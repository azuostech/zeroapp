import { afterEach, describe, expect, it, vi } from 'vitest';

async function loadShamarFlag() {
  vi.resetModules();
  return (await import('./features.js')).SHAMAR_ENABLED;
}

async function loadInvestmentsFlag() {
  vi.resetModules();
  return (await import('./features.js')).INVESTMENTS_ENABLED;
}

async function loadUiV2() {
  vi.resetModules();
  const mod = await import('./features.js');
  return { UI_V2_MODE: mod.UI_V2_MODE, isUiV2: mod.isUiV2 };
}

describe('SHAMAR_ENABLED', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('fica desligada quando a variável não existe', async () => {
    vi.stubEnv('NEXT_PUBLIC_FEATURE_SHAMAR', undefined);
    expect(await loadShamarFlag()).toBe(false);
  });

  it('fica ligada somente com o valor true', async () => {
    vi.stubEnv('NEXT_PUBLIC_FEATURE_SHAMAR', 'true');
    expect(await loadShamarFlag()).toBe(true);
  });

  it('não aceita 1 como valor ligado', async () => {
    vi.stubEnv('NEXT_PUBLIC_FEATURE_SHAMAR', '1');
    expect(await loadShamarFlag()).toBe(false);
  });
});

describe('INVESTMENTS_ENABLED', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('fica desligada quando a variável não existe', async () => {
    vi.stubEnv('NEXT_PUBLIC_FEATURE_INVESTMENTS', undefined);
    expect(await loadInvestmentsFlag()).toBe(false);
  });

  it('fica ligada somente com o valor true', async () => {
    vi.stubEnv('NEXT_PUBLIC_FEATURE_INVESTMENTS', 'true');
    expect(await loadInvestmentsFlag()).toBe(true);
  });

  it('não aceita 1 como valor ligado', async () => {
    vi.stubEnv('NEXT_PUBLIC_FEATURE_INVESTMENTS', '1');
    expect(await loadInvestmentsFlag()).toBe(false);
  });
});

describe('UI_V2_MODE / isUiV2', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('UI_V2_MODE fica em off quando a variável não existe ou é inválida', async () => {
    vi.stubEnv('NEXT_PUBLIC_UI_V2', undefined);
    expect((await loadUiV2()).UI_V2_MODE).toBe('off');

    vi.stubEnv('NEXT_PUBLIC_UI_V2', 'qualquer-coisa');
    expect((await loadUiV2()).UI_V2_MODE).toBe('off');
  });

  it('UI_V2_MODE aceita off, native e all', async () => {
    vi.stubEnv('NEXT_PUBLIC_UI_V2', 'native');
    expect((await loadUiV2()).UI_V2_MODE).toBe('native');

    vi.stubEnv('NEXT_PUBLIC_UI_V2', 'all');
    expect((await loadUiV2()).UI_V2_MODE).toBe('all');
  });

  it('modo off: só o cookie de teste liga, em qualquer plataforma', async () => {
    vi.stubEnv('NEXT_PUBLIC_UI_V2', 'off');
    const { isUiV2 } = await loadUiV2();
    expect(isUiV2({ platform: 'web', cookieValue: undefined })).toBe(false);
    expect(isUiV2({ platform: 'ios', cookieValue: undefined })).toBe(false);
    expect(isUiV2({ platform: 'android', cookieValue: undefined })).toBe(false);
    expect(isUiV2({ platform: 'web', cookieValue: 'v2' })).toBe(true);
    expect(isUiV2({ platform: 'ios', cookieValue: 'v2' })).toBe(true);
    expect(isUiV2({ platform: 'web', cookieValue: 'v1' })).toBe(false);
  });

  it('modo native: liga sozinho em ios/android, web continua dependendo do cookie', async () => {
    vi.stubEnv('NEXT_PUBLIC_UI_V2', 'native');
    const { isUiV2 } = await loadUiV2();
    expect(isUiV2({ platform: 'ios', cookieValue: undefined })).toBe(true);
    expect(isUiV2({ platform: 'android', cookieValue: undefined })).toBe(true);
    expect(isUiV2({ platform: 'web', cookieValue: undefined })).toBe(false);
    expect(isUiV2({ platform: 'web', cookieValue: 'v2' })).toBe(true);
  });

  it('modo all: liga pra todo mundo, mesmo sem cookie', async () => {
    vi.stubEnv('NEXT_PUBLIC_UI_V2', 'all');
    const { isUiV2 } = await loadUiV2();
    expect(isUiV2({ platform: 'web', cookieValue: undefined })).toBe(true);
    expect(isUiV2({ platform: 'ios', cookieValue: undefined })).toBe(true);
    expect(isUiV2({ platform: 'android', cookieValue: undefined })).toBe(true);
  });
});
