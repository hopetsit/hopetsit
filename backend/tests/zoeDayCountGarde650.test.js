// ZOE, 30/11/2026 — contrôle final du build 650 : garde-fou du compte des jours sur les JOURS LOCAUX.
// Un vrai fuseau ne décale les jours locaux que d'un jour au plus par rapport aux jours UTC, dans le même sens au
// début et à la fin : la durée locale diffère donc de la durée UTC d'UN jour au plus. Un corps fabriqué (début
// repoussé + fin avancée, ou fin avant le début) retombe sur le calcul UTC d'avant.
const engine = require('../src/utils/pricingEngine620');

const P = (startDate, endDate, startDay, endDay) => ({ dateMode: 'exact', startDate, endDate, startDay, endDay });

describe('dayCount — jours locaux, cas réels', () => {
  test('Dallas visite 15 09:00 → 16 20:00 locales : 2 jours (UTC : 3)', () => {
    expect(engine.dayCount(P('2027-12-15T15:00:00.000Z', '2027-12-17T02:00:00.000Z'))).toBe(3);
    expect(engine.dayCount(P('2027-12-15T15:00:00.000Z', '2027-12-17T02:00:00.000Z', '2027-12-15', '2027-12-16'))).toBe(2);
  });
  test('Seattle 15 19:00 → 18 19:00 locales (UTC 16 03:00 → 19 03:00) : 4 jours', () => {
    expect(engine.dayCount(P('2027-12-16T03:00:00.000Z', '2027-12-19T03:00:00.000Z', '2027-12-15', '2027-12-18'))).toBe(4);
  });
  test('Dallas 18:00 pile = minuit UTC : jour local gardé', () => {
    expect(engine.dayCount(P('2027-12-16T00:00:00.000Z', '2027-12-16T01:00:00.000Z', '2027-12-15', '2027-12-15'))).toBe(1);
  });
  test('Paris, jour seul 15 → 18 : 4 jours, inchangé', () => {
    expect(engine.dayCount(P('2027-12-15T00:00:00.000Z', '2027-12-18T00:00:00.000Z', '2027-12-15', '2027-12-18'))).toBe(4);
    expect(engine.dayCount(P('2027-12-15T00:00:00.000Z', '2027-12-18T00:00:00.000Z'))).toBe(4);
  });
  test('changement d\'heure (Paris, 28/03/2027) : 3 jours', () => {
    expect(engine.dayCount(P('2027-03-27T09:00:00.000Z', '2027-03-29T08:00:00.000Z', '2027-03-27', '2027-03-29'))).toBe(3);
  });
  test('demande sans date de fin : 1 jour', () => {
    expect(engine.dayCount(P('2027-12-16T01:00:00.000Z', null, '2027-12-15', ''))).toBe(1);
  });
  test('dates à prévoir : null', () => {
    expect(engine.dayCount(P(null, null, '2027-12-15', '2027-12-16'))).toBeNull();
  });
});

describe('dayCount — corps fabriqués : retour au calcul UTC', () => {
  test('début repoussé ET fin avancée (6 jours UTC → 4 demandés) : 6', () => {
    expect(engine.dayCount(P('2027-12-15T00:00:00.000Z', '2027-12-20T00:00:00.000Z', '2027-12-16', '2027-12-19'))).toBe(6);
  });
  test('fin avant le début : calcul UTC', () => {
    expect(engine.dayCount(P('2027-12-15T12:00:00.000Z', '2027-12-16T12:00:00.000Z', '2027-12-16', '2027-12-15'))).toBe(2);
  });
  test('début avancé ET fin repoussée (1 jour UTC → 3) : 1', () => {
    expect(engine.dayCount(P('2027-12-15T12:00:00.000Z', '2027-12-15T13:00:00.000Z', '2027-12-14', '2027-12-16'))).toBe(1);
  });
  test('jour à plus d\'un jour de sa date : ignoré', () => {
    expect(engine.dayCount(P('2027-12-15T12:00:00.000Z', '2027-12-18T12:00:00.000Z', '2027-12-10', '2027-12-18'))).toBe(4);
  });
});
