// 656 — « abonnement en cours mais seulement OFFERT » : sert à masquer « Voir les
// abonnements » sur la feuille « contacts verrouillés » de l'app. Fonction pure.
const { isOfferedOnlyPerson, isPaidActivePerson } = require('../src/utils/paidSubscription0612');

const now = new Date('2026-12-06T10:00:00Z');
const later = new Date('2027-01-06T10:00:00Z');
const before = new Date('2026-11-01T10:00:00Z');

describe('abonnement offert seulement (656)', () => {
  test('aucun abonnement : pas « offert »', () => {
    expect(isOfferedOnlyPerson([], now)).toBe(false);
    expect(isOfferedOnlyPerson(null, now)).toBe(false);
    expect(isOfferedOnlyPerson([{}], now)).toBe(false);
  });
  test('abonnement expiré : pas « offert »', () => {
    expect(isOfferedOnlyPerson([{ premiumExpiry: before, history: [{ paymentProvider: 'admin_gift', expiresAt: before }] }], now)).toBe(false);
  });
  test('Premium offert par l\'admin, en cours : offert', () => {
    const subs = [{ premiumExpiry: later, history: [{ paymentProvider: 'admin_gift', expiresAt: later }] }];
    expect(isPaidActivePerson(subs, now)).toBe(false);
    expect(isOfferedOnlyPerson(subs, now)).toBe(true);
  });
  test('code promo en cours : offert', () => {
    expect(isOfferedOnlyPerson([{ currentPeriodEnd: later, history: [{ paymentProvider: 'promo', expiresAt: later }] }], now)).toBe(true);
  });
  test('abonnement payé en cours : pas « offert »', () => {
    const subs = [{ premiumExpiry: later, history: [{ paymentProvider: 'airwallex', expiresAt: later }] }];
    expect(isPaidActivePerson(subs, now)).toBe(true);
    expect(isOfferedOnlyPerson(subs, now)).toBe(false);
  });
  test('cadeau sur un profil + paiement sur un autre : pas « offert »', () => {
    const subs = [
      { premiumExpiry: later, history: [{ paymentProvider: 'admin_gift', expiresAt: later }] },
      { premiumExpiry: later, payments: [{ paymentProvider: 'airwallex', amount: 4.99, periodEnd: later }] },
    ];
    expect(isOfferedOnlyPerson(subs, now)).toBe(false);
  });
});
