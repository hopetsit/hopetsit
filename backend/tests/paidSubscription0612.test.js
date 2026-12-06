process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_'.padEnd(64, 'x');
process.env.CONTACTS_FREE_UNTIL_USERS = '1'; // verrou global actif dès le premier compte
process.env.CHAT_FREE_UNTIL_USERS = '1';
delete process.env.CONTACTS_PAID_SUB_0612;

jest.mock('../src/services/notificationSender', () => new Proxy({}, { get: () => jest.fn(async () => ({})) }));

const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { isPaidActiveSubscription, isPaidActivePerson, enabled } = require('../src/utils/paidSubscription0612');

const now = new Date('2026-12-06T10:00:00Z');
const later = new Date('2027-01-06T10:00:00Z');
const before = new Date('2026-11-01T10:00:00Z');

describe('abonnement payé vs offert (contacts avant paiement)', () => {
  test('aucun abonnement', () => {
    expect(isPaidActiveSubscription(null, now)).toBe(false);
    expect(isPaidActiveSubscription({}, now)).toBe(false);
  });
  test('abonnement expiré', () => {
    expect(isPaidActiveSubscription({ premiumExpiry: before, history: [{ paymentProvider: 'airwallex' }] }, now)).toBe(false);
  });
  test('Premium offert par l\'admin : ne débloque pas', () => {
    expect(isPaidActiveSubscription({ premiumExpiry: later, history: [{ paymentProvider: 'admin_gift', expiresAt: later }] }, now)).toBe(false);
  });
  test('code promo : ne débloque pas', () => {
    expect(isPaidActiveSubscription({ currentPeriodEnd: later, history: [{ paymentProvider: 'promo', expiresAt: later }] }, now)).toBe(false);
  });
  test('payé par carte ou Apple : débloque', () => {
    expect(isPaidActiveSubscription({ premiumExpiry: later, history: [{ paymentProvider: 'airwallex', expiresAt: later }] }, now)).toBe(true);
    expect(isPaidActiveSubscription({ pawspotExpiry: later, history: [{ paymentProvider: 'apple_iap' }] }, now)).toBe(true);
  });
  test('ancien achat payé expiré + cadeau en cours : ne débloque pas', () => {
    expect(isPaidActiveSubscription({ premiumExpiry: later, history: [
      { paymentProvider: 'airwallex', expiresAt: before },
      { paymentProvider: 'admin_gift', expiresAt: later },
    ] }, now)).toBe(false);
  });
  test('cadeau + achat payé en cours : débloque', () => {
    expect(isPaidActiveSubscription({ premiumExpiry: later, history: [
      { paymentProvider: 'admin_gift', expiresAt: later },
      { paymentProvider: 'apple_iap', expiresAt: later },
    ] }, now)).toBe(true);
  });
  test('abonnement actif sans historique (ancien) : considéré payé', () => {
    expect(isPaidActiveSubscription({ familyExpiry: later }, now)).toBe(true);
    expect(isPaidActiveSubscription({ familyExpiry: later, history: [] }, now)).toBe(true);
  });
  test('coupe-circuit', () => {
    const old = process.env.CONTACTS_PAID_SUB_0612;
    process.env.CONTACTS_PAID_SUB_0612 = 'off';
    expect(enabled()).toBe(false);
    delete process.env.CONTACTS_PAID_SUB_0612;
    expect(enabled()).toBe(true);
    if (old !== undefined) process.env.CONTACTS_PAID_SUB_0612 = old;
  });
});

// ─── ZOE (06/12) — contrôle indépendant : cas par PERSONNE (3 profils) ─────────
describe('décision par personne (profils frères, lignes comptables)', () => {
  const gift = { paymentProvider: 'admin_gift', expiresAt: later };
  test('cadeau sur un profil + dates recopiées SANS historique sur le profil frère : ne débloque pas', () => {
    const ownerDoc = { premiumExpiry: later, history: [gift] };
    const sitterDoc = { premiumExpiry: later, history: [] }; // syncSubscriptionAcrossRoles
    expect(isPaidActiveSubscription(sitterDoc, now)).toBe(true); // seul, il a l'air « ancien »
    expect(isPaidActivePerson([ownerDoc, sitterDoc], now)).toBe(false);
    expect(isPaidActivePerson([sitterDoc, ownerDoc], now)).toBe(false);
  });
  test('code promo (ligne sans date de fin) + profil frère sans ligne : ne débloque pas', () => {
    expect(isPaidActivePerson([
      { currentPeriodEnd: later, history: [{ paymentProvider: 'promo' }] },
      { currentPeriodEnd: later },
    ], now)).toBe(false);
  });
  test('mois offert PawPoints / staff_free (écrits dans payments seulement) : ne débloque pas', () => {
    expect(isPaidActivePerson([{ currentPeriodEnd: later, payments: [{ paymentProvider: 'pawpoints', amount: 0, periodEnd: later }] }], now)).toBe(false);
    expect(isPaidActivePerson([{ currentPeriodEnd: later, payments: [{ paymentProvider: 'staff_free', amount: 0, periodEnd: later }] }], now)).toBe(false);
  });
  test('payé par carte via /confirm (payments seulement) après un cadeau : débloque', () => {
    expect(isPaidActivePerson([{
      premiumExpiry: later, currentPeriodEnd: later, history: [gift],
      payments: [{ paymentProvider: 'airwallex', amount: 7.99, periodEnd: later }],
    }], now)).toBe(true);
  });
  test('ligne payments payée mais période finie, ou remboursée, ou sans date : ne débloque pas', () => {
    const base = { premiumExpiry: later, history: [gift] };
    expect(isPaidActivePerson([{ ...base, payments: [{ paymentProvider: 'airwallex', amount: 7.99, periodEnd: before }] }], now)).toBe(false);
    expect(isPaidActivePerson([{ ...base, payments: [{ paymentProvider: 'airwallex', amount: 7.99, periodEnd: later, refundedAt: before }] }], now)).toBe(false);
    expect(isPaidActivePerson([{ ...base, payments: [{ paymentProvider: 'apple_iap', amount: 7.99 }] }], now)).toBe(false);
  });
  test('achat Apple remboursé (REFUND) alors qu\'un cadeau court encore : ne débloque pas', () => {
    expect(isPaidActivePerson([{
      premiumExpiry: later,
      history: [{ paymentProvider: 'apple_iap', paymentId: 'tx1', expiresAt: later }, gift],
      payments: [{ paymentProvider: 'apple_iap', amount: 7.99, paymentIntentId: 'tx1', transactionId: 'tx1', refundedAt: before }],
    }], now)).toBe(false);
  });
  test('payé sur le profil gardien, lecture depuis le profil propriétaire : débloque', () => {
    expect(isPaidActivePerson([
      { premiumExpiry: later },
      { premiumExpiry: later, history: [{ paymentProvider: 'airwallex', expiresAt: later }] },
    ], now)).toBe(true);
  });
  test('cadeau retiré (revokedAt) puis rien d\'actif : non ; fournisseur en majuscules / vide : offert', () => {
    expect(isPaidActivePerson([{ premiumExpiry: before, history: [{ paymentProvider: 'admin_gift', revokedAt: before }] }], now)).toBe(false);
    expect(isPaidActivePerson([{ premiumExpiry: later, history: [{ paymentProvider: ' Admin_Gift ' }] }], now)).toBe(false);
    expect(isPaidActivePerson([{ premiumExpiry: later, history: [{}] }], now)).toBe(false);
  });
  test('entrées vides', () => {
    expect(isPaidActivePerson([], now)).toBe(false);
    expect(isPaidActivePerson(undefined, now)).toBe(false);
    expect(isPaidActivePerson([null, { history: null, payments: null, premiumExpiry: later }], now)).toBe(true);
  });
});

// ─── Vraie base en mémoire, vrais écrivains (cadeau admin, synchro des profils) ──
describe('serveur réel : verrou contacts avec Premium offert', () => {
  let mongo; let Owner; let Sitter; let Walker; let UserSubscription; let Booking; let chat; let mw; let gift612;
  const oid = () => new mongoose.Types.ObjectId();
  const O = oid(); const O_S = oid(); // même personne : propriétaire + gardien
  const P = oid(); // prestataire en face
  const PAYER = oid(); const STAFF = oid(); const LEGACY = oid(); const PROMO_O = oid(); const PROMO_W = oid();
  const future = () => new Date(Date.now() + 30 * 86400000);

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());
    Owner = require('../src/models/Owner'); Sitter = require('../src/models/Sitter'); Walker = require('../src/models/Walker');
    UserSubscription = require('../src/models/UserSubscription'); Booking = require('../src/models/Booking');
    chat = require('../src/services/chatAccessService');
    mw = require('../src/middleware/chatAccess');
    gift612 = require('../src/services/adminPremiumGift612');
    const t = new Date();
    const u = (id, email, extra = {}) => ({ _id: id, name: email, email, createdAt: t, updatedAt: t, ...extra });
    await Owner.collection.insertMany([
      u(O, 'gifted0612@example.test'), u(PAYER, 'payer0612@example.test'), u(STAFF, 'staff0612@example.test', { isStaff: true }),
      u(LEGACY, 'legacy0612@example.test'), u(PROMO_O, 'promo0612@example.test'),
    ]);
    await Sitter.collection.insertMany([u(O_S, 'gifted0612@example.test'), u(P, 'provider0612@example.test')]);
    await Walker.collection.insertMany([u(PROMO_W, 'promo0612@example.test')]);
    expect(await chat.isContactsLockedGlobally()).toBe(true);
  }, 60000);
  afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });
  afterEach(() => { delete process.env.CONTACTS_PAID_SUB_0612; });

  const access = (a, b = P) => chat.evaluateContactsAccess({ userId: String(a), otherUserId: String(b) });
  const conv = { _id: oid(), ownerId: O, sitterId: P };

  test('sans abonnement : verrouillé', async () => {
    expect(await access(O)).toMatchObject({ locked: true, reason: 'locked' });
  });

  test('Premium offert par l\'admin (vrai service, 3 profils) : toujours verrouillé, sur chaque profil', async () => {
    const r = await gift612.grantPremiumGift('owner', String(O), 1);
    expect(r.profiles.length).toBe(2);
    const { hasAnyActiveSubscription } = UserSubscription;
    expect(await hasAnyActiveSubscription(O)).toBe(true); // l'abonnement est bien actif…
    expect((await access(O)).locked).toBe(true); // …mais n'ouvre plus les contacts
    expect((await access(O_S)).locked).toBe(true);
    expect((await chat.hasContactsUnlock(String(O))).unlocked).toBe(false);
  });

  test('le chat lui-même n\'est pas touché : le Premium offert garde l\'accès au chat', async () => {
    const a = await chat.getChatAccess(String(O), 'owner');
    expect(a.hasAny).toBe(true);
    expect(await chat.canChatFreely(String(O), 'owner')).toBe(true);
  });

  test('share-phone / share-address : 402 CONTACTS_LOCKED avec un corps lisible par l\'app', async () => {
    const denied = await mw.checkContactsLock({ user: { id: String(O), role: 'owner' } }, conv);
    expect(denied.status).toBe(402);
    expect(denied.body).toMatchObject({ code: 'CONTACTS_LOCKED', threshold: 1 });
    expect(typeof denied.body.error).toBe('string');
  });

  test('coupe-circuit CONTACTS_PAID_SUB_0612=off : ancien comportement (offert = ouvert)', async () => {
    process.env.CONTACTS_PAID_SUB_0612 = 'off';
    expect(await access(O)).toMatchObject({ locked: false, reason: 'subscription' });
    expect(await mw.checkContactsLock({ user: { id: String(O), role: 'owner' } }, conv)).toBeNull();
  });

  test('réservation payée entre les deux : ouvert des deux côtés, malgré le Premium offert', async () => {
    const t = new Date();
    const b = await Booking.collection.insertOne({ ownerId: O, sitterId: P, status: 'paid', paymentStatus: 'paid', createdAt: t, updatedAt: t });
    expect(await access(O)).toMatchObject({ locked: false, reason: 'paid_booking' });
    expect(await access(O_S)).toMatchObject({ locked: false, reason: 'paid_booking' }); // autre profil, même personne
    expect(await access(P, O)).toMatchObject({ locked: false, reason: 'paid_booking' });
    expect(await mw.checkContactsLock({ user: { id: String(O), role: 'owner' } }, conv)).toBeNull();
    await Booking.collection.deleteOne({ _id: b.insertedId });
    expect((await access(O)).locked).toBe(true);
  });

  test('cadeau retiré par l\'admin : toujours verrouillé, sans erreur', async () => {
    await gift612.revokePremiumGift('owner', String(O));
    expect((await access(O)).locked).toBe(true);
  });

  test('code promo sur un profil + synchro vers le profil frère (sans historique) : verrouillé sur les deux', async () => {
    const sub = new UserSubscription({ userId: PROMO_O, userModel: 'Owner', plan: 'premium_monthly', status: 'active', currentPeriodEnd: future(), premiumExpiry: future() });
    sub.history.push({ plan: 'premium_monthly', paymentProvider: 'promo', activatedAt: new Date(), intervalDays: 30 });
    await sub.save();
    await UserSubscription.syncSubscriptionAcrossRoles(PROMO_O, 'Owner');
    const sib = await UserSubscription.findOne({ userId: PROMO_W, userModel: 'Walker' }).lean();
    expect(sib && sib.premiumExpiry > new Date()).toBe(true);
    expect((sib.history || []).length).toBe(0); // le piège : dates recopiées, aucune ligne
    expect((await access(PROMO_O)).locked).toBe(true);
    expect((await access(PROMO_W)).locked).toBe(true);
  });

  test('abonnement payé (ligne history airwallex) : ouvert ; prolongé par un cadeau : toujours ouvert', async () => {
    const sub = new UserSubscription({ userId: PAYER, userModel: 'Owner', plan: 'premium_monthly', status: 'active', currentPeriodEnd: future(), premiumExpiry: future() });
    sub.history.push({ plan: 'premium_monthly', paymentProvider: 'airwallex', paymentId: 'pi_0612', activatedAt: new Date(), expiresAt: future(), intervalDays: 30 });
    await sub.save();
    expect(await access(PAYER)).toMatchObject({ locked: false, reason: 'subscription' });
    await gift612.grantPremiumGift('owner', String(PAYER), 1);
    expect(await access(PAYER)).toMatchObject({ locked: false, reason: 'subscription' });
    await gift612.revokePremiumGift('owner', String(PAYER));
    expect(await access(PAYER)).toMatchObject({ locked: false, reason: 'subscription' });
  });

  test('abonnement payé arrivé à sa fin, seul le cadeau court encore : verrouillé', async () => {
    await gift612.grantPremiumGift('owner', String(PAYER), 1);
    await UserSubscription.collection.updateOne(
      { userId: PAYER, 'history.paymentId': 'pi_0612' },
      { $set: { 'history.$.expiresAt': new Date(Date.now() - 86400000) } },
    );
    expect((await access(PAYER)).locked).toBe(true);
  });

  test('ancien abonnement actif sans aucune ligne : considéré payé', async () => {
    await UserSubscription.collection.insertOne({ userId: LEGACY, userModel: 'Owner', plan: 'yearly', status: 'active', currentPeriodEnd: future(), createdAt: new Date(), updatedAt: new Date() });
    expect(await access(LEGACY)).toMatchObject({ locked: false, reason: 'subscription' });
  });

  test('staff : ouvert, avec ou sans abonnement, raison « staff » (lue par 655 / 655e)', async () => {
    expect(await access(STAFF)).toMatchObject({ locked: false, reason: 'staff' });
    expect(await chat.hasContactsUnlock(String(STAFF))).toEqual({ unlocked: true, reason: 'staff' });
  });
});
