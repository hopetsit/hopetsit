// 664 — « une fois les actions exécutées, uniquement, que ça mette la notification comme lue » (Daniel, 13/12/2026).
// Vraie base Mongo en mémoire, vrais modèles, vrai contrôleur ; sockets et push simulés (on capture ce qui part).
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');

const mockEmits = [];
const mockPushes = [];
jest.mock('../src/sockets/emitter', () => ({
  emitToUser: jest.fn((role, id, event, payload) => { mockEmits.push({ room: `${role}:${id}`, event, payload }); }),
  emitToUsersAllRoles: jest.fn(() => 0),
  isUserOnline: jest.fn(async () => false),
  isConversationOpenFor: jest.fn(async () => false),
}));
jest.mock('../src/config/firebaseAdmin', () => ({
  messaging: () => ({ sendEachForMulticast: jest.fn(async (m) => { mockPushes.push(m); return { successCount: m.tokens.length, failureCount: 0, responses: [] }; }) }),
}));
jest.mock('../src/services/emailService', () => ({ ...jest.requireActual('../src/services/emailService'), sendEmail: jest.fn(async () => ({})) }));

const { EventEmitter } = require('events');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const auto = require('../src/services/notificationAutoRead664');

const H = 3600000; const DAY = 24 * H;
const id = () => new mongoose.Types.ObjectId();
let mongo; const M = {}; let ctrl;
let owner; let ownerAsSitter; let sitter; let other; let stranger;

const raw = (Model, doc) => Model.collection.insertOne({ createdAt: new Date(), updatedAt: new Date(), ...doc }).then((r) => r.insertedId);
const post = (o = {}) => raw(M.Post, { ownerId: owner, postType: 'request', status: 'open', startDate: new Date(Date.now() + 3 * DAY), endDate: new Date(Date.now() + 4 * DAY), ...o });
const application = (o = {}) => raw(M.Application, { ownerId: owner, sitterId: sitter, walkerId: null, status: 'pending', archivedAt: null, bookingId: null, ...o });
const booking = (o = {}) => raw(M.Booking, { ownerId: owner, sitterId: sitter, status: 'agreed', paymentStatus: 'pending', confirmationStatus: 'none', startDate: new Date(Date.now() + 2 * DAY).toISOString(), ...o });
const notif = (type, data = {}, o = {}) => M.Notification.create({ recipientRole: 'owner', recipientId: owner, type, title: type, body: 'b', data: JSON.parse(JSON.stringify(data)), ...o }).then((n) => String(n._id));
const toSitter = { recipientRole: 'sitter' };
const sitterNotif = (type, data, o = {}) => notif(type, data, { ...toSitter, recipientId: sitter, ...o });
const unread = async (nid) => !(await M.Notification.findById(nid).lean()).readAt;
const pass = async (who = 'owner') => { auto._reset664(); return auto.autoRead664({ userId: String(who === 'owner' ? owner : sitter), role: who, force: true }); };
const call = async (fn, user, query = {}) => {
  const res = { code: 200, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
  await ctrl[fn]({ user, params: {}, query, body: {}, headers: {} }, res);
  return res.body;
};

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  for (const m of ['Owner', 'Sitter', 'Walker', 'Notification', 'Post', 'Application', 'Booking', 'Friendship', 'UserSubscription', 'Review', 'Conversation', 'Message']) {
    // eslint-disable-next-line global-require
    M[m] = require(`../src/models/${m}`);
  }
  ctrl = require('../src/controllers/notificationController');
}, 60000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });
beforeEach(async () => {
  delete process.env.NOTIF_AUTOREAD_664;
  auto._reset664(); mockEmits.length = 0; mockPushes.length = 0;
  await Promise.all(Object.values(M).map((m) => m.collection.deleteMany({})));
  require('../src/utils/identityGroup').invalidateIdentityGroup();
  owner = await raw(M.Owner, { name: 'Camille', email: 'camille@example.test' });
  ownerAsSitter = await raw(M.Sitter, { name: 'Camille', email: 'camille@example.test' });
  sitter = await raw(M.Sitter, { name: 'Paul', email: 'paul@example.test' });
  other = await raw(M.Sitter, { name: 'Ana', email: 'ana@example.test' });
  stranger = await raw(M.Owner, { name: 'Autre', email: 'autre@example.test' });
});

describe('propriétaire : demande → candidats → paiement', () => {
  test('rien n\'est fait : tout reste non lu', async () => {
    const p = await post(); const a = await application({ postId: p });
    const n = [await notif('post_published_617', { postId: p }), await notif('application_new', { postId: p, applicationId: a })];
    expect((await pass()).read).toBe(0);
    for (const x of n) expect(await unread(x)).toBe(true);
    expect(mockEmits).toHaveLength(0);
  });

  test('un candidat choisi : « publiée », « nouveau candidat » et les rappels de CETTE demande sont lus ; « payer » reste', async () => {
    const p = await post(); const a2 = await application({ postId: p, sitterId: other }); // a postulé AVANT le choix
    await new Promise((r) => setTimeout(r, 5));
    const b = await booking(); const a = await application({ postId: p, status: 'accepted', bookingId: b });
    const done = [
      await notif('post_published_617', { postId: p }), await notif('application_new', { postId: p, applicationId: a }),
      await notif('application_new', { postId: p, applicationId: a2 }),
      await notif('application_new', { postId: p, applicationId: a, reminder615: 'h1', candidates: '2' }),
      await notif('application_pricing_updated', { postId: p }),
    ];
    const pay = await notif('booking_accepted', { bookingId: b });
    const p2 = await post(); const autre = await notif('application_new', { postId: p2, applicationId: await application({ postId: p2 }) });
    await pass();
    for (const x of done) expect(await unread(x)).toBe(false);
    expect(await unread(pay)).toBe(true);
    expect(await unread(autre)).toBe(true); // autre dossier intact
  });

  test('« Ton prix est accepté · Payer 9 € » reste non lu après le choix, lu après le paiement (avec ou sans marqueur)', async () => {
    const p = await post(); const b = await booking();
    const a = await application({ postId: p, status: 'accepted', bookingId: b, priceOffer2211: { offers: [{ amount: 9, status: 'accepted' }] } });
    const n = [await notif('application_new', { postId: p, applicationId: a, offerReply664: 'accepted' }),
      await notif('application_new', { postId: p, applicationId: a, templateKey: 'application_reminder_615', reminderTitle: 'Ton prix est accepté' })];
    await pass();
    for (const x of n) expect(await unread(x)).toBe(true);
    await M.Booking.collection.updateOne({ _id: b }, { $set: { status: 'paid', paymentStatus: 'paid' } });
    await pass();
    for (const x of n) expect(await unread(x)).toBe(false);
  });

  test('payer, échec de paiement : lus dès que c\'est payé ; « paiement confirmé » reste non lu', async () => {
    const b = await booking();
    const n = [await notif('booking_accepted', { bookingId: b }), await notif('payment_failed', { bookingId: b }), await notif('BOOKING_MUTUALLY_ACCEPTED', { bookingId: b })];
    await pass();
    for (const x of n) expect(await unread(x)).toBe(true);
    await M.Booking.collection.updateOne({ _id: b }, { $set: { status: 'paid', paymentStatus: 'paid', paidAt: new Date() } });
    const ok = await notif('booking_paid_owner', { bookingId: b });
    await pass();
    for (const x of n) expect(await unread(x)).toBe(false);
    expect(await unread(ok)).toBe(true);
  });

  test('date passée sans paiement, réservation annulée ou remboursée : plus rien à faire → lu', async () => {
    const n = [
      await notif('booking_accepted', { bookingId: await booking({ startDate: new Date(Date.now() - 5 * DAY).toISOString() }) }),
      await notif('booking_accepted', { bookingId: await booking({ status: 'cancelled', paymentStatus: 'cancelled' }) }),
      await notif('handover_returned', { bookingId: await booking({ status: 'refunded', paymentStatus: 'refunded' }) }),
    ];
    const cancelNotice = await notif('booking_cancelled_by_provider', { bookingId: await booking({ status: 'cancelled' }) });
    await pass();
    for (const x of n) expect(await unread(x)).toBe(false);
    expect(await unread(cancelNotice)).toBe(true); // information finale : lue à l'ouverture, comme avant
  });

  test('garde en cours (jour 2 sur 4, pas payée il y a 1 jour) : encore payable → non lu', async () => {
    const b = await booking({ startDate: new Date(Date.now() - DAY).toISOString(), endDate: new Date(Date.now() + 2 * DAY).toISOString() });
    const n = await notif('booking_accepted', { bookingId: b });
    await pass();
    expect(await unread(n)).toBe(true);
  });

  test('demande effacée, fermée ou passée : les candidatures sont lues', async () => {
    const closed = await post({ status: 'closed' }); const past = await post({ startDate: new Date(Date.now() - 6 * DAY), endDate: new Date(Date.now() - 5 * DAY) });
    const n = [];
    for (const p of [closed, past, id()]) n.push(await notif('application_new', { postId: p, applicationId: await application({ postId: p }) }));
    await pass();
    for (const x of n) expect(await unread(x)).toBe(false);
  });

  test('choix libéré faute de paiement : « choisis un autre candidat » reste tant qu\'un candidat attend', async () => {
    const p = await post(); const b = await booking({ status: 'cancelled' });
    const a = await application({ postId: p, status: 'rejected', bookingId: b }); const a2 = await application({ postId: p, sitterId: other });
    const n = await notif('application_new', { postId: p, applicationId: a, bookingId: b, payLater2211: 'released' });
    await pass();
    expect(await unread(n)).toBe(true);
    await M.Application.collection.updateOne({ _id: a2 }, { $set: { status: 'rejected' } });
    await pass();
    expect(await unread(n)).toBe(false);
  });

  test('poser ses dates', async () => {
    const p = await post({ startDate: null, endDate: null }); const n = await notif('post_dates_required', { postId: p });
    await pass(); expect(await unread(n)).toBe(true);
    await M.Post.collection.updateOne({ _id: p }, { $set: { startDate: new Date(Date.now() + DAY) } });
    await pass(); expect(await unread(n)).toBe(false);
  });
});

describe('remise, retour, avis', () => {
  test('chaque étape règle la précédente, jamais la suivante', async () => {
    const b = await booking({ status: 'paid', paymentStatus: 'paid', confirmationStatus: 'awaiting_start' });
    const paid = await notif('booking_paid_owner', { bookingId: b }); const soon = await notif('handover_pickup_soon', { bookingId: b });
    await pass();
    expect([await unread(paid), await unread(soon)]).toEqual([true, true]);

    await M.Booking.collection.updateOne({ _id: b }, { $set: { confirmationStatus: 'in_progress', handover: { pickupProviderAt: new Date() } } });
    const confirmPickup = await notif('handover_picked_up', { bookingId: b });
    await pass();
    expect([await unread(paid), await unread(soon), await unread(confirmPickup)]).toEqual([false, false, true]);

    await M.Booking.collection.updateOne({ _id: b }, { $set: { 'handover.pickupOwnerConfirmedAt': new Date() } });
    await pass(); expect(await unread(confirmPickup)).toBe(false);

    await M.Booking.collection.updateOne({ _id: b }, { $set: { confirmationStatus: 'awaiting_confirmation', 'handover.returnProviderAt': new Date() } });
    const confirmReturn = await notif('handover_returned', { bookingId: b });
    await pass(); expect(await unread(confirmReturn)).toBe(true);

    await M.Booking.collection.updateOne({ _id: b }, { $set: { confirmationStatus: 'confirmed', 'handover.returnOwnerConfirmedAt': new Date() } });
    const review = await notif('BOOKING_COMPLETED', { bookingId: b }); const review2 = await notif('review_request_617', { bookingId: b });
    await pass();
    // 667 — deux demandes d'avis du même service : seule la plus récente (la nommée) reste à voir.
    expect([await unread(confirmReturn), await unread(review), await unread(review2)]).toEqual([false, false, true]);

    await raw(M.Review, { bookingId: b, reviewerId: sitter, rating: 5 }); // l'avis de l'AUTRE ne compte pas
    await pass(); expect(await unread(review2)).toBe(true);
    await raw(M.Review, { bookingId: b, reviewerId: owner, rating: 5 });
    await pass(); expect([await unread(review), await unread(review2)]).toEqual([false, false]);
  });

  test('problème signalé = le retour est traité', async () => {
    const b = await booking({ status: 'paid', paymentStatus: 'paid', confirmationStatus: 'disputed', handover: { returnProviderAt: new Date() } });
    const n = await notif('handover_returned', { bookingId: b });
    await pass(); expect(await unread(n)).toBe(false);
  });
});

describe('prestataire', () => {
  test('annonce proche : non lue tant que je n\'ai pas postulé ; lue si postulé, pourvue, fermée ou commencée', async () => {
    const free = await post(); const mine = await post(); const taken = await post(); const closed = await post({ status: 'closed' });
    const started = await post({ startDate: new Date(Date.now() - 3 * DAY), endDate: new Date(Date.now() + 3 * DAY) });
    await application({ postId: free, sitterId: other }); await application({ postId: mine });
    await application({ postId: taken, sitterId: other, status: 'accepted', bookingId: await booking({ sitterId: other, status: 'paid', paymentStatus: 'paid' }) });
    const keep = await sitterNotif('new_request_nearby', { postId: free });
    const done = []; for (const p of [mine, taken, closed, started]) done.push(await sitterNotif('new_request_nearby', { postId: p }));
    await pass('sitter');
    expect(await unread(keep)).toBe(true);
    for (const x of done) expect(await unread(x)).toBe(false);
  });

  test('demande directe, prix proposé, tarif à ajouter, rappel « écris-lui »', async () => {
    const p = await post(); const b = await booking({ status: 'pending' });
    const a = await application({ postId: p, pricing: { stale: true }, priceOffer2211: { offers: [{ amount: 9, status: 'pending', expiresAt: new Date(Date.now() + H) }] } });
    const n = { direct: await sitterNotif('booking_new', { bookingId: b }), offer: await sitterNotif('price_offer_2211', { applicationId: a, postId: p }),
      rate: await sitterNotif('application_service_changed', { applicationId: a, postId: p }), write: await sitterNotif('application_new', { applicationId: a, postId: p, reminder617: 'p24' }) };
    await pass('sitter');
    for (const x of Object.values(n)) expect(await unread(x)).toBe(true);
    await M.Booking.collection.updateOne({ _id: b }, { $set: { status: 'accepted' } });
    await M.Application.collection.updateOne({ _id: a }, { $set: { 'pricing.stale': false, 'priceOffer2211.offers.0.status': 'declined' } });
    await pass('sitter');
    expect([await unread(n.direct), await unread(n.offer), await unread(n.rate), await unread(n.write)]).toEqual([false, false, false, true]);
    await M.Application.collection.updateOne({ _id: a }, { $set: { status: 'rejected' } });
    await pass('sitter'); expect(await unread(n.write)).toBe(false);
  });

  test('prix proposé expiré : lu', async () => {
    const p = await post(); const a = await application({ postId: p, priceOffer2211: { offers: [{ amount: 9, status: 'pending', expiresAt: new Date(Date.now() - H) }] } });
    const n = await sitterNotif('price_offer_2211', { applicationId: a, postId: p });
    await pass('sitter'); expect(await unread(n)).toBe(false);
  });

  test('« candidature acceptée, en attente de paiement » : lue quand c\'est payé ; « paiement reçu » quand l\'animal est confié', async () => {
    const b = await booking(); const a = await application({ status: 'accepted', bookingId: b });
    const acc = await sitterNotif('application_accepted', { applicationId: a, bookingId: b });
    await pass('sitter'); expect(await unread(acc)).toBe(true);
    await M.Booking.collection.updateOne({ _id: b }, { $set: { status: 'paid', paymentStatus: 'paid' } });
    const paid = await sitterNotif('booking_paid', { bookingId: b });
    await pass('sitter'); expect([await unread(acc), await unread(paid)]).toEqual([false, true]);
  });
});

describe('amis, famille, messages, compte', () => {
  test('demande d\'ami et invitation famille : lues après réponse', async () => {
    const f = await raw(M.Friendship, { requesterId: sitter, addresseeId: owner, status: 'pending' });
    const mid = id(); await raw(M.UserSubscription, { userId: sitter, userModel: 'Sitter', familyMembers: [{ _id: mid, userId: owner, userModel: 'Owner', status: 'pending' }] });
    const n = [await notif('friend_request_received', { friendshipId: f }), await notif('family_invitation_received', { invitationId: mid })];
    await pass(); for (const x of n) expect(await unread(x)).toBe(true);
    await M.Friendship.collection.updateOne({ _id: f }, { $set: { status: 'declined' } });
    await M.UserSubscription.collection.updateOne({}, { $set: { 'familyMembers.0.status': 'active' } });
    await pass(); for (const x of n) expect(await unread(x)).toBe(false);
  });

  test('message : lu seulement si MA dernière lecture est plus récente que lui', async () => {
    const c = await raw(M.Conversation, { ownerId: owner, sitterId: sitter, ownerLastReadAt: new Date(Date.now() - H), sitterLastReadAt: new Date(Date.now() + H) });
    const n = await notif('NEW_MESSAGE', { conversationId: c });
    await pass(); expect(await unread(n)).toBe(true);
    await M.Conversation.collection.updateOne({ _id: c }, { $set: { ownerLastReadAt: new Date(Date.now() + 1000) } });
    await pass(); expect(await unread(n)).toBe(false);
  });

  test('mise à jour de l\'app : lue quand l\'appareil le plus récent est à jour ; identité vérifiée ; relance « publie »', async () => {
    await M.Owner.collection.updateOne({ _id: owner }, { $set: { fcmDevices: [{ token: 'a', appBuild: 665, at: new Date() }, { token: 'b', appBuild: 666, at: new Date(Date.now() - DAY) }], kycStatus: 'rejected' } });
    const n = [await notif('app_update_664'), await notif('kyc_rejected'), await notif('owner_publish_nudge_2711')];
    await pass(); for (const x of n) expect(await unread(x)).toBe(true);
    await M.Owner.collection.updateOne({ _id: owner }, { $set: { 'fcmDevices.0.appBuild': 666, kycStatus: 'verified' } });
    await post({ createdAt: new Date(Date.now() + 1000) });
    await pass(); for (const x of n) expect(await unread(x)).toBe(false);
  });
});

describe('garde-fous', () => {
  const doneDossier = async () => { const b = await booking({ status: 'paid', paymentStatus: 'paid' }); return notif('booking_accepted', { bookingId: b }); };

  test('type inconnu, sans référence, référence illisible : on ne touche à rien', async () => {
    const n = [await notif('wallet_credited', { bookingId: await booking({ status: 'cancelled' }) }), await notif('booking_accepted', {}),
      await notif('application_new', { applicationId: 'x' }), await notif('friend_request_received', {}), await notif('NEW_MESSAGE', {}), await notif('nouveau_type_inconnu', { postId: id() })];
    await pass(); for (const x of n) expect(await unread(x)).toBe(true);
  });

  test('une autre personne n\'est jamais touchée ; mes 3 profils, si', async () => {
    const b = await booking({ status: 'paid', paymentStatus: 'paid' });
    const hers = await notif('booking_accepted', { bookingId: b }, { recipientId: stranger });
    const mineOther = await notif('booking_accepted', { bookingId: b }, { recipientRole: 'sitter', recipientId: ownerAsSitter });
    await pass();
    expect([await unread(hers), await unread(mineOther)]).toEqual([true, false]);
  });

  test('coupe-circuit', async () => {
    const n = await doneDossier(); process.env.NOTIF_AUTOREAD_664 = 'off';
    await pass(); await call('getMyUnreadCount', { id: String(owner), role: 'owner' });
    expect(await unread(n)).toBe(true);
  });

  test('base illisible pendant la lecture : rien n\'est marqué, rien ne casse', async () => {
    const n = await doneDossier();
    const spy = jest.spyOn(M.Booking, 'find').mockImplementation(() => { throw new Error('coupé'); });
    expect((await pass()).skipped).toBe('error'); spy.mockRestore();
    expect(await unread(n)).toBe(true);
  });

  test('compteur et liste de la cloche : baissés dès le premier appel ; une seule synchro « lu » ; marquée « toute seule »', async () => {
    const n = await doneDossier(); const keep = await notif('booking_accepted', { bookingId: await booking() });
    const me = { id: String(owner), role: 'owner' };
    const [c1, c2] = await Promise.all([call('getMyUnreadCount', me), call('getMyUnreadCount', me, { scope: 'person' })]);
    expect([c1.unreadCount, c2.unreadCount, c2.totalUnreadCount]).toEqual([1, 1, 1]);
    const list = (await call('getMyNotifications', me, { scope: 'person' })).notifications;
    expect(list.find((x) => x.id === n).readAt).toBeTruthy();
    expect(list.find((x) => x.id === keep).readAt).toBeNull();
    const sync = mockEmits.filter((e) => e.event === 'notification.read' && e.room === `owner:${owner}`);
    expect(sync).toHaveLength(1);
    expect(sync[0].payload).toMatchObject({ ids: [n], unreadCount: 1, totalUnreadCount: 1 });
    const doc = await M.Notification.findById(n).lean();
    expect(doc.autoReadAt).toBeTruthy();
  });

  test('anti-rafale : la cloche relit au plus une fois par 45 s, un événement force le passage', async () => {
    const spy = jest.spyOn(M.Notification, 'find');
    await auto.autoRead664({ userId: String(owner), role: 'owner' }); await auto.autoRead664({ userId: String(owner), role: 'owner' });
    expect(spy).toHaveBeenCalledTimes(1);
    await auto.autoRead664({ userId: String(owner), role: 'owner', force: true });
    expect(spy).toHaveBeenCalledTimes(2); spy.mockRestore();
  });

  test('coût : le nombre de lectures ne dépend pas du nombre de notifications', async () => {
    const count = async (k) => {
      await M.Notification.deleteMany({});
      for (let i = 0; i < k; i += 1) { const p = await post(); const a = await application({ postId: p }); await notif('application_new', { postId: p, applicationId: a }); }
      let q = 0; const spies = Object.values(M).map((m) => { const f = m.find.bind(m); return jest.spyOn(m, 'find').mockImplementation((...x) => { q += 1; return f(...x); }); });
      await pass(); spies.forEach((s) => s.mockRestore()); return q;
    };
    expect(await count(12)).toBe(await count(1));
  });
});

describe('déclenchement', () => {
  beforeEach(() => { process.env.NOTIF_AUTOREAD_TIMERS_664 = '1'; });
  afterEach(() => { delete process.env.NOTIF_AUTOREAD_TIMERS_664; auto._reset664(); });
  const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
  const request = (method, originalUrl, statusCode, user = { id: String(owner), role: 'owner' }) => {
    const res = new EventEmitter(); res.statusCode = statusCode; let next = 0;
    auto.notifAutoReadMiddleware664({ method, originalUrl, user }, res, () => { next += 1; });
    expect(next).toBe(1); res.emit('finish');
  };

  test('après une action réussie (2xx) seulement, sans attendre la réouverture de la cloche', async () => {
    const b = await booking({ status: 'paid', paymentStatus: 'paid' }); const n = await notif('booking_accepted', { bookingId: b });
    request('GET', `/api/v1/bookings/${b}`, 200); request('POST', `/api/v1/bookings/${b}/confirm-payment/pi`, 402);
    await wait(1100); expect(await unread(n)).toBe(true);
    for (let i = 0; i < 4; i += 1) request('POST', `/api/v1/bookings/${b}/confirm-payment/pi`, 200);
    await wait(1300); expect(await unread(n)).toBe(false);
    expect(mockEmits.filter((e) => e.event === 'notification.read' && e.room === `owner:${owner}`)).toHaveLength(1);
  });

  test('positions, présence, brouillon de paiement : jamais', () => {
    for (const u of ['/walks/1/position', '/friends/live-position', '/friends/follow-presence', '/bookings/1/create-payment-intent', '/posts/1/like', '/applications/candidates-view']) {
      expect(auto.ACTION_RE.test(`/api/v1${u}`) && !auto.NOT_ACTION_RE.test(`/api/v1${u}`)).toBe(false);
    }
    for (const u of ['/bookings/1/confirm-payment/pi', '/bookings/1/self-cancel', '/applications/1/respond', '/applications/1/price-offer/answer', '/friends/1/accept', '/friends/family/invitation/1/refuse', '/reviews', '/posts']) {
      expect(auto.ACTION_RE.test(`/api/v1${u}`) && !auto.NOT_ACTION_RE.test(`/api/v1${u}`)).toBe(true);
    }
  });

  test('paiement par webhook : l\'envoi de « paiement confirmé » règle « à payer » tout seul', async () => {
    const b = await booking({ status: 'paid', paymentStatus: 'paid' }); const n = await notif('booking_accepted', { bookingId: b });
    await require('../src/services/notificationSender').sendNotification({ userId: String(owner), role: 'owner', type: 'booking_paid_owner', data: { bookingId: String(b) } });
    await wait(3000);
    expect(await unread(n)).toBe(false);
    expect(await M.Notification.countDocuments({ type: 'booking_paid_owner', readAt: null })).toBe(1);
  });
});

describe('667 — fin de service : une seule information reste à voir, la dernière', () => {
  const DONE = { status: 'paid', paymentStatus: 'paid', confirmationStatus: 'confirmed', payoutStatus: 'completed' };
  test('prestataire : « Retour confirmé » et « Crédité » lues, « Réservation terminée · avis » reste jusqu\'à l\'avis', async () => {
    const b = await booking(DONE);
    const ret = await sitterNotif('handover_return_confirmed', { bookingId: b });
    expect((await pass('sitter')).read).toBe(0); // seule, elle reste à voir
    const wal = await sitterNotif('wallet_credited', { bookingId: b, amount: '18' });
    await pass('sitter');
    expect([await unread(ret), await unread(wal)]).toEqual([false, true]);
    const end = await sitterNotif('BOOKING_COMPLETED', { bookingId: b });
    await pass('sitter');
    expect([await unread(wal), await unread(end)]).toEqual([false, true]);
    await raw(M.Review, { bookingId: b, reviewerId: sitter, revieweeId: owner, rating: 5 });
    await pass('sitter');
    expect(await unread(end)).toBe(false);
  });
  test('un message ou un autre dossier ne remplace rien', async () => {
    const b = await booking(DONE); const b2 = await booking(DONE);
    const ret = await sitterNotif('handover_return_confirmed', { bookingId: b });
    await sitterNotif('NEW_MESSAGE', { bookingId: b, conversationId: id() });
    await sitterNotif('wallet_credited', { bookingId: b2 });
    await pass('sitter');
    expect(await unread(ret)).toBe(true);
  });
  test('propriétaire : « Réservation terminée » laisse la place à la demande d\'avis nommée', async () => {
    const b = await booking(DONE);
    const end = await notif('BOOKING_COMPLETED', { bookingId: b });
    const ask = await notif('review_request_617', { bookingId: b, providerName: 'Paul' });
    await pass();
    expect([await unread(end), await unread(ask)]).toEqual([false, true]);
  });
});
