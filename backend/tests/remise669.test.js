// 669 (19/12/2026) — LE CAS D'ALEX, en entier, gardien et promeneur : le code arrive par e-mail au propriétaire sans app, le prestataire
// peut le demander, Daniel est prévenu si rien ne démarre, et un versement se débloque à la main, une seule fois. Vraie application,
// vraie base en mémoire ; paiement, e-mails et notifications simulés.
// won / yen, Top 15 %. Vraie application, vraie base en mémoire ; Airwallex et e-mails simulés (aucun argent, aucun réseau).
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.PAYMENT_PROVIDER = 'airwallex';
process.env.POSTAL_GEOCODE = 'off';
process.env.PAYMENT_ALERTS_IN_TEST = '1';
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';

jest.mock('../src/services/airwallexService', () => require('./helpers667/simulations').airwallex(jest.requireActual('../src/services/airwallexService')));
jest.mock('../src/middleware/rateLimiters', () => require('./helpers667/simulations').limiters()); // banc : des dizaines d'appels
jest.mock('../src/middleware/auth', () => require('./helpers667/simulations').auth());
jest.mock('../src/services/emailService', () => require('./helpers667/simulations').email(jest.requireActual('../src/services/emailService')));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: async () => 'x', sendEachForMulticast: async (m) => ({ successCount: m.tokens.length, failureCount: 0, responses: [] }) }) }));
jest.mock('../src/sockets', () => ({ emitToUser: () => {}, emitToUsersAllRoles: () => 0 }));
jest.mock('../src/sockets/emitter', () => require('./helpers667/simulations').emitter());
jest.mock('../src/services/translationService', () => ({ translateToAll: async (text) => ({ translations: { fr: text }, sourceLanguage: 'fr' }) }));
jest.mock('../src/services/cloudinary', () => ({ uploadMedia: async () => ({}) }));
jest.mock('../src/services/contentModerationService', () => ({ rejectIfUnsafe: async () => null }));
jest.mock('../src/services/metaCapi0611', () => ({ bookingPaid: async () => ({ sent: false }) }));
jest.mock('../src/utils/geocodeCity', () => require('./helpers667/simulations').geocode());
const { AWX, MAILS } = require('./helpers667/simulations');
const bank = require('./helpers667/banc');
const { B, api, must } = bank;
const { processHandoverMilestones } = require('../src/services/handoverScheduler');

jest.setTimeout(120000);
beforeAll(bank.start, 180000);
afterAll(bank.stop, 60000);

const until = async (f) => { for (let i = 0; i < 60; i += 1) { const x = await f(); if (x) return x; await bank.wait(100); } return null; }; // eslint-disable-line no-await-in-loop
const at = (ms) => new Date(Date.now() + ms).toISOString();
const MIN = 60000;

async function paid(role, cur) {
  const o = await bank.owner(cur); const p = await bank.provider(role, cur, role === 'walker' ? { walkRates: [{ durationMinutes: 30, basePrice: 22, currency: cur, enabled: true }] } : { dailyRate: 80 });
  const d = bank.dayStr(40);
  const body = role === 'walker' ? { serviceType: 'dog_walking', duration: 30, startDate: `${d}T16:00:00.000Z`, endDate: `${d}T16:30:00.000Z` }
    : { serviceType: 'house_sitting', houseSittingVenue: 'owners_home', startDate: `${d}T16:00:00.000Z`, endDate: `${bank.dayStr(42)}T16:00:00.000Z` };
  const r = must(await api.post(`/bookings?${role}Id=${p._id}`, o._id, 'owner', { petIds: [String(o.pet)], description: 'x', serviceDate: body.startDate, timeSlot: '10:00', ...body }), 201);
  const id = String(r.booking.id || r.booking._id);
  await B.M.Booking.updateOne({ _id: id }, { $set: { status: 'accepted' } });
  const pay = must(await api.post(`/bookings/${id}/create-payment-intent`, o._id, 'owner'), 200);
  AWX.intents[pay.paymentIntentId].status = 'SUCCEEDED';
  MAILS.length = 0;
  must(await api.post(`/bookings/${id}/confirm-payment/${pay.paymentIntentId}`, o._id, 'owner'), 200);
  const M = role === 'walker' ? B.M.Walker : B.M.Sitter;
  const mail = async (X, i) => require('../src/utils/encryption').decrypt((await X.findById(i).lean()).email).toLowerCase();
  return { o, p, id, net: r.pricing.netPayout, oMail: await mail(B.M.Owner, o._id), pMail: await mail(M, p._id) };
}
const move = (id, ms) => B.M.Booking.updateOne({ _id: id }, { $set: { date: at(ms), startDate: at(ms), endDate: at(ms + 48 * 60 * MIN), timeSlot: 'flexible' } });

test.each([['sitter', 'USD'], ['walker', 'EUR']])('%s %s : code reçu, demandé, saisi ; versement débloqué une seule fois', async (role, cur) => {
  const x = await paid(role, cur);
  const bk = await until(async () => { const b = await B.M.Booking.findById(x.id).lean(); return b.handoverCode && b; });
  const code = bk.handoverCode;
  const ownerMails = () => MAILS.filter((m) => m.to === x.oMail && m.html.includes(`>${code}</p>`));
  const leak = () => MAILS.filter((m) => m.to === x.pMail && (m.html.includes(code) || m.text.includes(code)));

  // 1. Paiement confirmé : le code est dans l'e-mail du propriétaire, en texte aussi ; jamais chez le prestataire.
  expect(await until(() => ownerMails()[0])).toBeTruthy();
  expect(ownerMails()[0].text).toContain(code);
  const row = async (who, r) => { const b = must(await api.get('/bookings/my', who, r), 200); return (b.bookings || b).find((y) => String(y.id || y._id) === x.id); };
  expect((await row(x.o._id, 'owner')).handoverCode).toBe(code);
  expect((await row(x.p._id, role)).handoverCode || null).toBeNull();
  const one = must(await api.get(`/bookings/${x.id}`, x.o._id, 'owner'), 200); expect((one.booking || one).handoverCode).toBe(code); // page « Détails » du propriétaire
  for (const url of ['/bookings', '/bookings/my', `/bookings/${x.id}`, '/users/me/export', `/bookings/${x.id}/agreement`]) { // aucune réponse au prestataire ne porte le code
    const r = await api.get(url, x.p._id, role); // eslint-disable-line no-await-in-loop
    expect([url, r.status]).toEqual([url, 200]);
    expect(JSON.stringify(r.body)).not.toMatch(new RegExp(`"handoverCode":"|"${code}"`));
  }

  // 2. Admin : rien à verser avant le début de la garde.
  expect((await api.post(`/admin/bookings/${x.id}/release-payout669`, 'admin')).body.code).toBe('NOT_STARTED');

  // 3. 20 minutes avant : rappel avec le code.
  MAILS.length = 0; await move(x.id, 20 * MIN);
  await processHandoverMilestones();
  expect(ownerMails()).toHaveLength(1);

  // 4. « Demander le code » : une fois, pas deux ; jamais par quelqu'un d'autre.
  MAILS.length = 0;
  expect(must(await api.post(`/bookings/${x.id}/ask-code669`, x.p._id, role), 200)).toEqual({ ok: true, already: false });
  expect(must(await api.post(`/bookings/${x.id}/ask-code669`, x.p._id, role), 200).already).toBe(true);
  expect(await until(() => ownerMails()[0])).toBeTruthy();
  expect(ownerMails()).toHaveLength(1);
  expect(ownerMails()[0].subject).not.toMatch(/\{\{|undefined/);
  expect((await api.post(`/bookings/${x.id}/ask-code669`, x.o._id, 'owner')).status).toBe(403);

  // 5. Toujours rien 3 h après : relance avec le code, et Daniel prévenu une seule fois.
  MAILS.length = 0; await move(x.id, -200 * MIN);
  await processHandoverMilestones(); await processHandoverMilestones();
  expect(ownerMails()).toHaveLength(1);
  expect(MAILS.filter((m) => /Garde payée pas démarrée/.test(m.subject))).toHaveLength(1);
  expect(leak()).toHaveLength(0);

  // 6. Mauvais code refusé, bon code accepté, plus envoyé ensuite.
  expect((await api.post(`/bookings/${x.id}/service/start`, x.p._id, role, { code: code === '1111' ? '2222' : '1111' })).body.code).toBe('HANDOVER_CODE_INVALID');
  expect(must(await api.post(`/bookings/${x.id}/service/start`, x.p._id, role, { code }), 200).confirmationStatus).toBe('in_progress');
  expect((await api.post(`/bookings/${x.id}/ask-code669`, x.p._id, role)).body.code).toBe('CODE_NOT_NEEDED');

  // 7. L'admin débloque : trois appuis en même temps → un seul versement, du bon montant.
  const tries = await Promise.all([1, 2, 3].map(() => api.post(`/admin/bookings/${x.id}/release-payout669`, 'admin')));
  expect(tries.filter((r) => r.status === 200 && r.body.ok).length).toBeGreaterThanOrEqual(1);
  expect((await api.post(`/admin/bookings/${x.id}/release-payout669`, 'admin')).body.code).toBe('ALREADY_PAID');
  expect(must(await api.get('/wallet', x.p._id, role), 200)).toMatchObject({ balance: x.net, pendingEscrowTotal: 0 });
  expect(await B.M.WalletTransaction.countDocuments({ bookingId: x.id, type: 'credit_booking', 'meta.withdrawable': true })).toBe(1);
  // Le propriétaire confirme après coup : rien de plus ne part.
  must(await api.post(`/bookings/${x.id}/service/confirm`, x.o._id, 'owner'), 200);
  expect(must(await api.get('/wallet', x.p._id, role), 200).balance).toBe(x.net);
});

test('admin : litige et réservation annulée refusés ; le prestataire n\'a pas accès', async () => {
  const x = await paid('sitter', 'EUR'); await move(x.id, -60 * MIN);
  const go = () => api.post(`/admin/bookings/${x.id}/release-payout669`, 'admin');
  expect((await api.post(`/admin/bookings/${x.id}/release-payout669`, x.p._id, 'sitter')).status).toBe(403);
  await B.M.Booking.updateOne({ _id: x.id }, { $set: { confirmationStatus: 'disputed' } });
  expect((await go()).body.code).toBe('DISPUTED');
  await B.M.Booking.updateOne({ _id: x.id }, { $set: { confirmationStatus: 'awaiting_start', status: 'cancelled' } });
  expect((await go()).body.code).toBe('NOT_PAID');
  expect(await B.M.WalletTransaction.countDocuments({ bookingId: x.id, 'meta.withdrawable': true })).toBe(0);
});
