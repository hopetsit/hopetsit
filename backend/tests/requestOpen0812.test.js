/**
 * 08/12 — essai réel : proposition de prix refusée « demande close » à 19 h 41 pour une
 * promenade du jour à 20 h (demande « jour seul », minuit en heure murale).
 */
process.env.NODE_ENV = 'test';
const { postBlocker, effectiveStartWall0812 } = require('../src/services/sitterFree1011');

const TZ = 'Europe/Paris';
const req = (over = {}) => ({
  postType: 'request',
  status: 'open',
  startDate: new Date('2026-12-08T00:00:00Z'),
  dayOnly: true,
  startDay: '2026-12-08',
  timeFrom: '',
  ...over,
});
const at = (iso) => new Date(iso);

describe('08/12 — une demande du jour reste ouverte jusqu\'à son heure', () => {
  test('jour seul + 20:00 → ouverte à 19 h 41 (Paris), close à 20 h 01', () => {
    const p = req({ timeFrom: '20:00' });
    expect(postBlocker(p, at('2026-12-08T18:41:00Z'), TZ)).toBeNull();
    expect(postBlocker(p, at('2026-12-08T19:01:00Z'), TZ)).toBe('past');
  });

  test('jour seul sans heure → ouverte toute la journée, close le lendemain', () => {
    const p = req();
    expect(postBlocker(p, at('2026-12-08T21:00:00Z'), TZ)).toBeNull();
    expect(postBlocker(p, at('2026-12-08T23:30:00Z'), TZ)).toBe('past');
  });

  test('ancienne demande (dayOnly inconnu) à minuit → traitée comme jour seul', () => {
    const p = req({ dayOnly: null, startDay: '' });
    expect(postBlocker(p, at('2026-12-08T12:00:00Z'), TZ)).toBeNull();
  });

  test('vraie heure (dayOnly false) → inchangée', () => {
    const p = req({ dayOnly: false, startDate: new Date('2026-12-08T09:00:00Z') });
    expect(effectiveStartWall0812(p).toISOString()).toBe('2026-12-08T09:00:00.000Z');
    expect(postBlocker(p, at('2026-12-08T12:00:00Z'), TZ)).toBe('past');
  });

  test('heure saisie fausse → fin de journée, jamais d\'exception', () => {
    const p = req({ timeFrom: '25:99' });
    expect(effectiveStartWall0812(p).toISOString()).toBe('2026-12-08T23:59:00.000Z');
  });
});
