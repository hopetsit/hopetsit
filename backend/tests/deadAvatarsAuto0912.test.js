// 09/12 (BOB) — lecture automatique des photos mortes après le démarrage du serveur.
const dead = require('../src/services/deadAvatars657');

describe('deadAvatars657 — lecture automatique 0912', () => {
  const env = { ...process.env };
  afterEach(() => { process.env = { ...env }; jest.useRealTimers(); jest.restoreAllMocks(); dead.reset(); });

  test('coupée par DEAD_AVATARS_657=off ou DEAD_AVATARS_AUTO_0912=off', () => {
    process.env.DEAD_AVATARS_657 = 'off';
    expect(dead.startAutoScan0912()).toBe(false);
    delete process.env.DEAD_AVATARS_657;
    process.env.DEAD_AVATARS_AUTO_0912 = 'off';
    expect(dead.startAutoScan0912()).toBe(false);
  });

  test('programmée : 1re lecture après 2 min, puis toutes les 12 h, sans bloquer la sortie', () => {
    jest.useFakeTimers();
    const st = jest.spyOn(global, 'setTimeout');
    const si = jest.spyOn(global, 'setInterval');
    expect(dead.startAutoScan0912()).toBe(true);
    expect(st.mock.calls.some((c) => c[1] === 2 * 60 * 1000)).toBe(true);
    expect(si.mock.calls.some((c) => c[1] === 12 * 3600 * 1000)).toBe(true);
    jest.clearAllTimers();
  });
});
