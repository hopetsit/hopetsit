// 21/12/2026 (ZOE) — Daniel : « vérifie que les notifications se mettent en lu quand les actions sont faites ».
// Trois trous trouvés sur le vrai serveur (comptes de test) et dans le code :
//   1. rencontre gratuite (667) : « X te propose une rencontre » restait non lue après la réponse (type inconnu) ;
//   2. rappels à l'heure empilés : J-3, « C'est aujourd'hui », « Remise dans 30 min », « Remise pas encore validée »
//      + « Paiement reçu » = 5 non lues pour un seul dossier (vu sur le compte de test gardien) → 2 ;
//   3. répondre à une rencontre (/pre-meet667) ou à un prix par le lien de l'e-mail ne déclenchait aucun passage.
// Vraie base Mongo en mémoire, vrais modèles ; sockets et push simulés.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');

const mockEmits = [];
jest.mock('../src/sockets/emitter', () => ({
  emitToUser: jest.fn((role, id, event, payload) => { mockEmits.push({ room: `${role}:${id}`, event, payload }); }),
  emitToUsersAllRoles: jest.fn(() => 0),
  isUserOnline: jest.fn(async () => false),
  isConversationOpenFor: jest.fn(async () => false),
}));
jest.mock('../src/config/firebaseAdmin', () => ({
  messaging: () => ({ sendEachForMulticast: jest.fn(async (m) => ({ successCount: m.tokens.length, failureCount: 0, responses: [] })) }),
}));
jest.mock('../src/services/emailService', () => ({ ...jest.requireActual('../src/services/emailService'), sendEmail: jest.fn(async () => ({})) }));

const { EventEmitter } = require('events');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const auto = require('../src/services/notificationAutoRead664');

const MIN = 60000; const H = 60 * MIN; const DAY = 24 * H;
let mongo; const M = {};
let owner; let ownerAsSitter; let sitter; let walker; let stranger;

const raw = (Model, doc) => Model.collection.insertOne({ createdAt: new Date(), updatedAt: new Date(), ...doc }).then((r) => r.insertedId);
const booking = (o = {}) => raw(M.Booking, { ownerId: owner, sitterId: sitter, status: 'paid', paymentStatus: 'paid', confirmationStatus: 'awaiting_start', startDate: new Date(Date.now() + 2 * DAY).toISOString(), ...o });
const meet = (o = {}) => raw(M.PreMeet667, {
  conversationId: new mongoose.Types.ObjectId(), ownerId: owner, providerId: sitter, providerRole: 'sitter', proposedBy: 'owner',
  turn: 'provider', status: 'PENDING', active: true, startAt: new Date(Date.now() + 2 * DAY), durationMin: 30, tz: 'Europe/Paris',
  outcomes: { owner: '', provider: '' }, outcome: '', ...o,
});
// Les notifications sont créées dans l'ordre d'envoi (les _id suivent l'ordre de création).
const notif = (to, role, type, data) => M.Notification.create({ recipientRole: role, recipientId: to, type, title: type, body: 'b', data: JSON.parse(JSON.stringify(data)) }).then((n) => String(n._id));
const toOwner = (type, data) => notif(owner, 'owner', type, data);
const toSitter = (type, data) => notif(sitter, 'sitter', type, data);
const unread = async (nid) => !(await M.Notification.findById(nid).lean()).readAt;
const pass = async (who, role) => { auto._reset664(); return auto.autoRead664({ userId: String(who), role, force: true }); };

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  for (const m of ['Owner', 'Sitter', 'Walker', 'Notification', 'Booking', 'PreMeet667', 'Post', 'Application', 'Review']) {
    // eslint-disable-next-line global-require
    M[m] = require(`../src/models/${m}`);
  }
}, 60000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });
beforeEach(async () => {
  delete process.env.NOTIF_AUTOREAD_664;
  auto._reset664(); mockEmits.length = 0;
  await Promise.all(Object.values(M).map((m) => m.collection.deleteMany({})));
  require('../src/utils/identityGroup').invalidateIdentityGroup();
  owner = await raw(M.Owner, { name: 'Camille', email: 'camille@example.test' });
  ownerAsSitter = await raw(M.Sitter, { name: 'Camille', email: 'camille@example.test' });
  sitter = await raw(M.Sitter, { name: 'Paul', email: 'paul@example.test' });
  walker = await raw(M.Walker, { name: 'Léa', email: 'lea@example.test' });
  stranger = await raw(M.Owner, { name: 'Autre', email: 'autre@example.test' });
});

describe('rencontre gratuite : « Accepte ou propose un autre créneau »', () => {
  test('reste non lue tant que c\'est à moi de répondre', async () => {
    const m = await meet(); const n = await toSitter('pre_meet_proposed', { meetId: m, conversationId: 'c' });
    expect((await pass(sitter, 'sitter')).read).toBe(0);
    expect(await unread(n)).toBe(true);
  });

  test.each([
    ['refusée', { status: 'DECLINED', active: false, turn: '' }],
    ['acceptée', { status: 'ACCEPTED', turn: '' }],
    ['annulée par l\'autre', { status: 'CANCELLED', active: false, turn: '' }],
    ['autre créneau proposé par moi (au tour de l\'autre)', { status: 'RESCHEDULE_PROPOSED', turn: 'owner' }],
    ['expirée', { status: 'EXPIRED', active: false, turn: '' }],
  ])('lue quand elle est %s', async (_, set) => {
    const m = await meet(); const n = await toSitter('pre_meet_proposed', { meetId: m });
    await M.PreMeet667.collection.updateOne({ _id: m }, { $set: set });
    await pass(sitter, 'sitter');
    expect(await unread(n)).toBe(false);
  });

  test('créneau passé sans réponse : lue ; rencontre effacée : lue', async () => {
    const m1 = await meet({ startAt: new Date(Date.now() - 5 * MIN) }); const n1 = await toSitter('pre_meet_proposed', { meetId: m1 });
    const n2 = await toSitter('pre_meet_proposed', { meetId: new mongoose.Types.ObjectId() });
    await pass(sitter, 'sitter');
    expect(await unread(n1)).toBe(false); expect(await unread(n2)).toBe(false);
  });

  test('un nouveau créneau proposé par l\'autre remplace l\'ancien avis ; le nouveau reste à voir', async () => {
    const m = await meet({ status: 'RESCHEDULE_PROPOSED', turn: 'owner', proposedBy: 'provider' });
    const first = await toOwner('pre_meet_proposed', { meetId: m });
    const second = await toOwner('pre_meet_rescheduled', { meetId: m });
    await pass(owner, 'owner');
    expect(await unread(first)).toBe(false); expect(await unread(second)).toBe(true);
  });

  test('reçue sur le profil gardien, réponse faite depuis le profil propriétaire de la même personne', async () => {
    const m = await meet({ providerId: ownerAsSitter, ownerId: stranger, proposedBy: 'owner', turn: 'provider' });
    const n = await notif(ownerAsSitter, 'sitter', 'pre_meet_proposed', { meetId: m });
    await M.PreMeet667.collection.updateOne({ _id: m }, { $set: { status: 'ACCEPTED', turn: '' } });
    await pass(owner, 'owner'); // l'action est partie du profil propriétaire
    expect(await unread(n)).toBe(false);
  });

  test('une autre personne n\'est jamais touchée', async () => {
    const m = await meet({ status: 'DECLINED', active: false, turn: '' });
    const n = await toSitter('pre_meet_proposed', { meetId: m });
    await pass(stranger, 'owner');
    expect(await unread(n)).toBe(true);
  });
});

describe('rencontre gratuite : rappels et « après »', () => {
  test('« Demain » remplacé par « Dans 1 h » ; tout est lu une fois la rencontre passée ou annulée', async () => {
    const m = await meet({ status: 'ACCEPTED', turn: '' });
    const acc = await toOwner('pre_meet_accepted', { meetId: m });
    const h24 = await toOwner('pre_meet_h24', { meetId: m });
    const h1 = await toOwner('pre_meet_h1', { meetId: m });
    await pass(owner, 'owner');
    expect(await unread(acc)).toBe(false); expect(await unread(h24)).toBe(false); expect(await unread(h1)).toBe(true);
    await M.PreMeet667.collection.updateOne({ _id: m }, { $set: { startAt: new Date(Date.now() - 40 * MIN) } });
    await pass(owner, 'owner');
    expect(await unread(h1)).toBe(false);
    const m2 = await meet({ status: 'CANCELLED', active: false, turn: '' });
    const acc2 = await toOwner('pre_meet_accepted', { meetId: m2 });
    await pass(owner, 'owner');
    expect(await unread(acc2)).toBe(false);
  });

  test('« Finalise ta réservation » : reste jusqu\'à ma réponse ou au paiement ; la relance suivante remplace la précédente', async () => {
    const m = await meet({ status: 'ACCEPTED', turn: '', startAt: new Date(Date.now() - 2 * DAY) });
    const a30 = await toOwner('pre_meet_after_owner_pet', { meetId: m });
    const a24 = await toOwner('pre_meet_after_owner_pet', { meetId: m });
    const prov = await toSitter('pre_meet_after_sitter', { meetId: m });
    await pass(owner, 'owner'); await pass(sitter, 'sitter');
    expect(await unread(a30)).toBe(false); expect(await unread(a24)).toBe(true); expect(await unread(prov)).toBe(true);
    // Réservation payée entre les deux : « finalise » est fait, des deux côtés.
    await booking({ createdAt: new Date() });
    await pass(owner, 'owner'); await pass(sitter, 'sitter');
    expect(await unread(a24)).toBe(false); expect(await unread(prov)).toBe(false);
  });

  test('réponse « après » du prestataire : sa notification est lue, celle du propriétaire reste', async () => {
    const m = await meet({ status: 'ACCEPTED', turn: '', startAt: new Date(Date.now() - DAY), outcomes: { owner: '', provider: 'happened' } });
    const own = await toOwner('pre_meet_after_owner', { meetId: m });
    const prov = await toSitter('pre_meet_after_sitter', { meetId: m });
    await pass(owner, 'owner'); await pass(sitter, 'sitter');
    expect(await unread(prov)).toBe(false); expect(await unread(own)).toBe(true);
  });

  test('réservation payée avec QUELQU\'UN D\'AUTRE : « finalise » reste', async () => {
    const m = await meet({ status: 'ACCEPTED', turn: '', startAt: new Date(Date.now() - DAY) });
    const own = await toOwner('pre_meet_after_owner', { meetId: m });
    await booking({ sitterId: null, walkerId: walker });
    await pass(owner, 'owner');
    expect(await unread(own)).toBe(true);
  });
});

describe('rappels à l\'heure empilés : seul le plus récent reste', () => {
  test('gardien, garde payée pas encore commencée : 5 avis → « Paiement reçu » + le dernier rappel (cas du compte de test)', async () => {
    const b = await booking();
    const ids = [];
    for (const t of ['booking_paid', 'service_start_t72h', 'handover_pickup_soon', 'service_start_due', 'handover_pickup_overdue']) ids.push(await toSitter(t, { bookingId: b }));
    await pass(sitter, 'sitter');
    const state = await Promise.all(ids.map(unread));
    expect(state).toEqual([true, false, false, false, true]);
  });

  test('le code de remise et « le gardien dit avoir récupéré · confirme » ne sont jamais remplacés par un rappel', async () => {
    const b = await booking();
    const code = await toOwner('handover_code_669', { bookingId: b });
    const soon = await toOwner('handover_pickup_soon', { bookingId: b });
    await pass(owner, 'owner');
    expect(await unread(code)).toBe(true); expect(await unread(soon)).toBe(true);
    const b2 = await booking({ handover: { pickupProviderAt: new Date() }, confirmationStatus: 'in_progress' });
    const picked = await toOwner('handover_picked_up', { bookingId: b2 });
    const endSoon = await toOwner('service_end_soon', { bookingId: b2 });
    await pass(owner, 'owner');
    expect(await unread(picked)).toBe(true); expect(await unread(endSoon)).toBe(true);
  });

  test('une demande à accepter (booking_new) n\'est jamais remplacée ; un autre dossier ne remplace rien', async () => {
    const b = await booking({ status: 'pending', paymentStatus: 'pending' });
    const ask = await toSitter('booking_new', { bookingId: b });
    const other = await booking({ status: 'pending', paymentStatus: 'pending' });
    const pay = await toOwner('booking_accepted', { bookingId: b });
    const pay2 = await toOwner('booking_accepted', { bookingId: other });
    await pass(sitter, 'sitter'); await pass(owner, 'owner');
    expect(await unread(ask)).toBe(true); expect(await unread(pay)).toBe(true); expect(await unread(pay2)).toBe(true);
  });

  test('« paie ta réservation » et « paiement échoué » ne sont pas des rappels à l\'heure : lus au paiement seulement', async () => {
    const b = await booking({ status: 'agreed', paymentStatus: 'pending' });
    const r1 = await toOwner('booking_accepted', { bookingId: b });
    const r2 = await toOwner('payment_failed', { bookingId: b });
    await pass(owner, 'owner');
    expect(await unread(r1)).toBe(true); expect(await unread(r2)).toBe(true);
    await M.Booking.collection.updateOne({ _id: b }, { $set: { status: 'paid', paymentStatus: 'paid' } });
    await pass(owner, 'owner');
    expect(await unread(r1)).toBe(false); expect(await unread(r2)).toBe(false);
  });

  test('retour : « Fin bientôt » remplacé par « Rendu dans 30 min » ; l\'animal rendu règle les deux', async () => {
    const b = await booking({ confirmationStatus: 'in_progress', handover: { pickupProviderAt: new Date(), pickupOwnerConfirmedAt: new Date() } });
    const end = await toSitter('service_end_soon', { bookingId: b });
    const ret = await toSitter('handover_return_soon', { bookingId: b });
    await pass(sitter, 'sitter');
    expect(await unread(end)).toBe(false); expect(await unread(ret)).toBe(true);
    await M.Booking.collection.updateOne({ _id: b }, { $set: { 'handover.returnProviderAt': new Date() } });
    await pass(sitter, 'sitter');
    expect(await unread(ret)).toBe(false);
  });
});

describe('déclenchement', () => {
  beforeEach(() => { process.env.NOTIF_AUTOREAD_TIMERS_664 = '1'; });
  afterEach(() => { delete process.env.NOTIF_AUTOREAD_TIMERS_664; auto._reset664(); });
  const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });

  test('répondre à une rencontre déclenche le passage (avant : rien jusqu\'à la cloche)', async () => {
    expect(auto.ACTION_RE.test('/api/v1/pre-meet667/abc/decline') && !auto.NOT_ACTION_RE.test('/api/v1/pre-meet667/abc/decline')).toBe(true);
    expect(auto.ACTION_RE.test('/pre-meet667/conversation/abc')).toBe(true);
    const m = await meet({ status: 'DECLINED', active: false, turn: '' });
    const n = await toSitter('pre_meet_proposed', { meetId: m });
    const res = new EventEmitter(); res.statusCode = 200;
    auto.notifAutoReadMiddleware664({ method: 'POST', originalUrl: `/api/v1/pre-meet667/${m}/decline`, user: { id: String(sitter), role: 'sitter' } }, res, () => {});
    res.emit('finish');
    await wait(1300);
    expect(await unread(n)).toBe(false);
  });
});
