// 663 (lot PUSH, 12/12/2026) — rejoue l'essai de Daniel du 12/12 et prouve le lot PUSH.
// VRAIE base Mongo en mémoire, vrai ciblage (requestAlert612), vrai sendNotification, vraies routes ; Firebase,
// le SMTP et les sockets sont CAPTÉS : rien ne sort.
//   A. compte staff promeneur à 4,5 km prévenu ; « Départ dans 30 min » ; « Demain à 10 h 30 » ; rien pour un
//      créneau expiré ou une demande attribuée ; la cloche relue garde l'heure absolue ;
//   C. trace écrite (plateforme, build, réponse de Firebase, raison d'un push sauté), sans jeton ;
//   D. appareil déconnecté → push GÉNÉRIQUE (ni nom ni prix) ; révocation à la connexion d'un autre compte ;
//   E. jeton mort retiré de TOUS les profils de la personne.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'p');
process.env.PAST_START_663 = 'off';

const mockPushes = [];
const mockDead = new Set();
jest.mock('../src/sockets/emitter', () => ({
  emitToUser: jest.fn(), emitToUsersAllRoles: jest.fn(() => 0),
  isUserOnline: jest.fn(async () => false), isConversationOpenFor: jest.fn(async () => false),
}));
jest.mock('../src/config/firebaseAdmin', () => ({
  messaging: () => ({
    send: jest.fn(),
    sendEachForMulticast: jest.fn(async (m) => {
      mockPushes.push(m);
      const responses = m.tokens.map((t) => (mockDead.has(t)
        ? { success: false, error: { code: 'messaging/registration-token-not-registered' } }
        : { success: true, messageId: `id-${t}` }));
      const ok = responses.filter((r) => r.success).length;
      return { successCount: ok, failureCount: responses.length - ok, responses };
    }),
  }),
}));
jest.mock('../src/services/emailService', () => {
  const actual = jest.requireActual('../src/services/emailService');
  return { ...actual, sendEmail: jest.fn(async () => ({ messageId: 'capté' })) };
});

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const slot = require('../src/utils/alertSlot663');

jest.setTimeout(180000);

// Pego (lieu de la 2e demande de l'essai) et le promeneur B à 4,5 km au nord.
const PEGO = { lat: 38.8429, lng: -0.0585 };
const KM = (Math.PI * 6371) / 180;
const at = (km) => ({ type: 'Point', coordinates: [PEGO.lng, PEGO.lat + km / KM] });
const MIN = 60 * 1000;

let mongo; let app; let Owner; let Walker; let Sitter; let Post; let Notification; let PushTrace; let SignedOut;
let postController; let ns;
const id = () => new mongoose.Types.ObjectId();
const A = id(); const B = id(); const C = id(); const D = id(); const Dsit = id(); const X = id();
const bearer = (uid, role) => ({ Authorization: `Bearer ${jwt.sign({ id: String(uid), role }, process.env.JWT_SECRET)}` });
const col = (n) => mongoose.connection.db.collection(n);

const mkPost = async (extra = {}) => {
  const r = await Post.collection.insertOne({
    ownerId: A, body: 'Promenade', postType: 'request', serviceTypes: ['dog_walking'],
    location: { city: 'Pego', ...PEGO }, status: 'open', createdAt: new Date(), ...extra,
  });
  return Post.findById(r.insertedId).lean();
};
const alertFor = async (post) => {
  const o = await Owner.findById(A).select('name email oldId location country').lean();
  return new Promise((resolve) => {
    postController.notifyNearbyProviders({
      newPost: post, postPayload: { location: post.location }, normalizedServices: post.serviceTypes,
      owner: o, ownerId: String(A), opts: { onDone: resolve },
    });
  });
};
const pushesTo = (token) => mockPushes.filter((m) => m.tokens.includes(token));
const waitTraces = async (n, q = {}) => {
  for (let i = 0; i < 50; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    if ((await PushTrace.countDocuments(q)) >= n) return;
    // eslint-disable-next-line no-await-in-loop
    await new Promise((r) => setTimeout(r, 40));
  }
};
const reset = async () => {
  mockPushes.length = 0;
  mockDead.clear();
  await Promise.all(['requestalert612s', 'notifications', 'pushtrace663s'].map((c) => col(c).deleteMany({})));
};

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 60000 } });
  process.env.MONGODB_URI = mongo.getUri();
  await mongoose.connect(mongo.getUri());
  Owner = require('../src/models/Owner'); Walker = require('../src/models/Walker'); Sitter = require('../src/models/Sitter');
  Post = require('../src/models/Post'); Notification = require('../src/models/Notification');
  PushTrace = require('../src/models/PushTrace663'); SignedOut = require('../src/models/SignedOutDevice663');
  await require('../src/models/RequestAlert612').init();
  await SignedOut.init();
  postController = require('../src/controllers/postController');
  ns = require('../src/services/notificationSender');
  const base = { password: 'x'.repeat(20), status: 'active', createdAt: new Date() };
  // A = « john C », propriétaire (pas staff). B = « Daniel C », promeneur STAFF (adresse staff ET isStaff), iPhone 662.
  await col('owners').insertOne({ _id: A, name: 'john C', email: 'john663@example.test', appLocale: 'fr', location: { type: 'Point', coordinates: [PEGO.lng, PEGO.lat] }, ...base });
  await col('walkers').insertOne({ _id: B, name: 'Daniel C', email: 'dadaciao84@gmail.com', isStaff: true, appLocale: 'fr', location: at(4.5), fcmTokens: ['tok-B-iphone'], fcmDevices: [{ token: 'tok-B-iphone', platform: 'ios', appBuild: 662, at: new Date() }], ...base });
  // C = promeneur DÉCONNECTÉ qui a gardé les alertes (aucun jeton actif, un appareil générique).
  await col('walkers').insertOne({ _id: C, name: 'Carla Secret', email: 'carla663@example.test', appLocale: 'fr', location: at(10), fcmTokens: [], fcmDevices: [], ...base });
  // D = promeneuse à 20 km dont le jeton Android est mort ; il est AUSSI sur son profil gardien (même e-mail).
  await col('walkers').insertOne({ _id: D, name: 'Dora', email: 'dora663@example.test', appLocale: 'en', location: at(20), fcmTokens: ['tok-D-dead', 'tok-D-ok'], fcmDevices: [{ token: 'tok-D-dead', platform: 'android', appBuild: 662 }, { token: 'tok-D-ok', platform: 'android', appBuild: 662 }], ...base });
  await col('sitters').insertOne({ _id: Dsit, name: 'Dora', email: 'dora663@example.test', fcmTokens: ['tok-D-dead'], fcmDevices: [{ token: 'tok-D-dead', platform: 'android', appBuild: 662 }], ...base });
  // X = une AUTRE personne (propriétaire) qui a encore le jeton de l'iPhone de B (déconnexion ratée).
  await col('owners').insertOne({ _id: X, name: 'Xavier', email: 'xavier663@example.test', fcmTokens: ['tok-shared'], fcmDevices: [{ token: 'tok-shared', platform: 'ios' }], ...base });
  await SignedOut.create({ token: 'tok-C-signedout', ids: [String(C)], role: 'walker', platform: 'ios', appBuild: 663 });
  app = require('../src/app');
}, 180000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);

describe('A — texte du créneau (fonctions pures)', () => {
  const now = new Date('2026-12-12T13:53:00Z'); // 14 h 53 à Pego
  // 663 (FINITIONS) — VU par BOB sur le simulateur iPhone : « Promenade près de chez toi ·… », créneau illisible.
  test('push : titre court (≤ 32 car., 9 langues), créneau en tête du corps ; coupe-circuit PUSH_SHORT_TITLE_663=off', () => {
    const { enrichRequestAlertData } = require('../src/utils/requestAlertText612');
    const { render } = require('../src/utils/i18nTemplate');
    const d = { startDate: new Date(now.getTime() + 30 * MIN).toISOString(), tz663: 'Europe/Madrid', serviceType: 'dog_walking', ownerName: 'Camille', city: 'Zone test' };
    for (const l of ['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl']) {
      const t = require(`../src/locales/${l}/notifications.json`).new_request_nearby_663;
      for (const st of ['dog_walking', 'pet_sitting']) {
        const e = enrichRequestAlertData({ ...d, serviceType: st }, l, { now, relative: true });
        const title = render(t.title, e);
        const body = render(t.body, e);
        expect([...title].length).toBeLessThanOrEqual(32);
        expect(title).not.toContain('·');
        expect(body.startsWith(e.slotLead663)).toBe(true);
        expect(e.slotLead663.length).toBeGreaterThan(3);
        expect(`${title}${body}`).not.toMatch(/{{|}}/);
      }
    }
    const fr = require('../src/locales/fr/notifications.json').new_request_nearby_663;
    const e = enrichRequestAlertData(d, 'fr', { now, relative: true });
    expect(render(fr.title, e)).toBe('Promenade près de chez toi');
    expect(render(fr.body, e)).toBe('Départ dans 30 min · Camille cherche un promeneur · Zone test. Postule maintenant.');
    const tomorrow = enrichRequestAlertData({ startDate: '2026-12-13T09:30:00.000Z', startDay: '2026-12-13', timeFrom663: '10:30', tz663: 'Europe/Madrid', serviceType: 'pet_sitting', ownerName: 'Camille', city: 'Pego' }, 'fr', { now, relative: true });
    expect(render(fr.title, tomorrow)).toBe('Garde près de chez toi');
    expect(render(fr.body, tomorrow)).toBe('Demain à 10 h 30 · Camille cherche un gardien · Pego. Postule maintenant.');
    // cloche (relue plus tard) : l'heure exacte, jamais « dans 30 min »
    expect(render(fr.body, enrichRequestAlertData(d, 'fr', { now }))).toMatch(/^Aujourd’hui à 15 h 23 · /);
    // sans créneau connu : corps sans préfixe
    expect(render(fr.body, enrichRequestAlertData({ serviceType: 'dog_walking', ownerName: 'Camille', city: 'Pego' }, 'fr', { now, relative: true }))).toBe('Camille cherche un promeneur · Pego. Postule maintenant.');
    process.env.PUSH_SHORT_TITLE_663 = 'off';
    try {
      const off = enrichRequestAlertData(d, 'fr', { now, relative: true });
      expect(render(fr.title, off)).toBe('Promenade près de chez toi · Départ dans 30 min');
      expect(render(fr.body, off)).toBe('Camille cherche un promeneur · Zone test. Postule maintenant.');
    } finally { delete process.env.PUSH_SHORT_TITLE_663; }
  });
  test('« Départ dans 30 min » au moment de l’envoi, dans la langue du destinataire', () => {
    const d = { startDate: new Date(now.getTime() + 30 * MIN).toISOString(), tz663: 'Europe/Madrid', serviceType: 'dog_walking' };
    expect(slot.slotTitle663(d, 'fr', { now, relative: true, role: 'walker' })).toBe('Promenade près de chez toi · Départ dans 30 min');
    expect(slot.slotTitle663(d, 'en', { now, relative: true, role: 'walker' })).toBe('Dog walk near you · Starts in 30 min');
    // relu plus tard dans la cloche : l'heure absolue, jamais un « dans 30 min » périmé
    expect(slot.slotTitle663(d, 'fr', { now, relative: false, role: 'walker' })).toBe('Promenade près de chez toi · Aujourd’hui à 15 h 23');
  });
  test('« Demain à 10 h 30 » (heure choisie, fuseau du lieu), garde : « Garde près de chez toi »', () => {
    const d = { startDate: '2026-12-13T09:30:00.000Z', startDay: '2026-12-13', timeFrom663: '10:30', tz663: 'Europe/Madrid' };
    expect(slot.slotTitle663(d, 'fr', { now, relative: true, role: 'walker' })).toBe('Promenade près de chez toi · Demain à 10 h 30');
    expect(slot.slotTitle663(d, 'fr', { now, relative: true, role: 'sitter' })).toBe('Garde près de chez toi · Demain à 10 h 30');
    expect(slot.slotTitle663(d, 'es', { now, relative: true, role: 'walker' })).toBe('Paseo cerca de ti · Mañana a las 10:30');
  });
  test('jour seul : pas d’heure inventée ; plus loin : le jour en toutes lettres', () => {
    expect(slot.slotWhen663({ startDate: '2026-12-13T00:00:00.000Z', dayOnly663: '1', tz663: 'Europe/Madrid' }, 'fr', { now, relative: true })).toBe('Demain');
    expect(slot.slotWhen663({ startDate: '2026-12-19T09:30:00.000Z', tz663: 'Europe/Madrid' }, 'fr', { now })).toBe('Samedi 19 décembre à 10 h 30');
  });
  test('créneau expiré : début passé de plus de 15 min, ou fin passée ; jour seul fini', () => {
    expect(slot.slotExpired663({ startDate: new Date(now.getTime() - MIN) }, now)).toBe(false); // l'essai : 1 min avant
    expect(slot.slotExpired663({ startDate: new Date(now.getTime() - 20 * MIN) }, now)).toBe(true);
    expect(slot.slotExpired663({ startDate: new Date(now.getTime() - 3 * 24 * 60 * MIN), endDate: new Date(now.getTime() - MIN) }, now)).toBe(true);
    expect(slot.slotExpired663({ dayOnly: true, startDay: '2026-12-12' }, now, { tz: 'Europe/Madrid' })).toBe(false);
    expect(slot.slotExpired663({ dayOnly: true, startDay: '2026-12-11' }, now, { tz: 'Europe/Madrid' })).toBe(true);
    expect(slot.slotExpired663({}, now)).toBe(false); // « à convenir »
  });
});

describe('A + C + D + E — l’essai de Daniel rejoué', () => {
  let bilan; let post;
  beforeAll(async () => {
    await reset();
    post = await mkPost({ startDate: new Date(Date.now() + 30 * MIN), endDate: new Date(Date.now() + 90 * MIN), walkDurationMinutes: 60 });
    mockDead.add('tok-D-dead');
    bilan = await alertFor(post);
    await waitTraces(3, { type: 'new_request_nearby' });
  });

  test('le promeneur STAFF à 4,5 km est prévenu (avant : écarté) — cloche + push vers son iPhone', async () => {
    expect(bilan.sent).toContain(String(B));
    expect(bilan.excluded.staff).toBe(0);
    const bell = await Notification.findOne({ recipientId: B, type: 'new_request_nearby' }).lean();
    expect(bell).toBeTruthy();
    expect(bell.data.templateKey).toBe('new_request_nearby_663');
    const p = pushesTo('tok-B-iphone')[0];
    expect(p).toBeTruthy();
    // 663 (FINITIONS) — titre court (la bannière iPhone coupait « ·… ») ; le créneau ouvre le corps.
    expect(p.notification.title).toBe('Promenade près de chez toi');
    expect(p.notification.body).toMatch(/^Départ dans (30|25|35) min · .+ cherche un promeneur · .+\. Postule maintenant\.$/);
    expect(p.data.route).toBe(`/post/${post._id}`);
    expect(p.data.recipientRole).toBe('walker');
    expect(p.apns.payload.aps.sound).toBe('chime.caf');
    expect(p.android.notification.channelId).toBe('hopetsit_default_v2');
  });

  test('cloche relue : même gabarit, heure ABSOLUE (jamais « dans 30 min » périmé)', async () => {
    const bell = await Notification.findOne({ recipientId: B, type: 'new_request_nearby' }).lean();
    const r = ns.renderNotificationContent('new_request_nearby', bell.data, 'fr');
    expect(r.title).toBe('Promenade près de chez toi');
    // 18/12 — le départ est dans 30 min : entre 23 h 30 et minuit (heure du lieu), il tombe le LENDEMAIN et le serveur
    // écrit à juste titre « Demain à 0 h 20 ». Le mot attendu se déduit du jour du départ dans le fuseau du lieu.
    const tz = bell.data.tz663 || 'Europe/Madrid';
    const dayIn = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date(d));
    const word = dayIn(post.startDate) === dayIn(Date.now()) ? 'Aujourd’hui' : 'Demain';
    expect(r.body).toMatch(new RegExp(`^${word} à \\d{1,2} h( \\d\\d)? · .+ cherche un promeneur`));
  });

  test('trace : 1 iPhone build 662, accepté par Firebase ; aucun jeton stocké', async () => {
    const t = await PushTrace.findOne({ recipientId: String(B), type: 'new_request_nearby' }).lean();
    expect(t).toMatchObject({ outcome: 'sent', recipientRole: 'walker', successCount: 1, failureCount: 0, templateKey: 'new_request_nearby_663' });
    expect(t.tokens).toMatchObject({ total: 1, ios: 1, android: 0, signedOut: 0 });
    expect(t.byBuild).toEqual([{ platform: 'ios', build: 662, count: 1, ok: 1, fail: 0 }]);
    const all = JSON.stringify(await PushTrace.find({}).lean());
    expect(all).not.toMatch(/tok-/);
  });

  test('appareil DÉCONNECTÉ qui a gardé les alertes : push GÉNÉRIQUE, sans nom ni lieu', async () => {
    expect(bilan.sent).toContain(String(C));
    const p = pushesTo('tok-C-signedout')[0];
    expect(p).toBeTruthy();
    expect(p.tokens).toEqual(['tok-C-signedout']);
    expect(p.notification).toEqual({ title: 'HoPetSit', body: 'Tu as une nouvelle notification. Connecte-toi pour la voir.' });
    expect(p.data.generic663).toBe('1');
    expect(p.data.route).toBe(`/post/${post._id}`);
    expect(JSON.stringify(p)).not.toMatch(/john|Pego|Promenade|€/);
    const t = await PushTrace.findOne({ recipientId: String(C) }).lean();
    expect(t.tokens).toMatchObject({ total: 1, signedOut: 1, ios: 1 });
    expect(t.outcome).toBe('sent');
  });

  test('jeton mort : code Firebase dans la trace, jeton retiré des DEUX profils de la personne', async () => {
    const t = await PushTrace.findOne({ recipientId: String(D) }).lean();
    expect(t.fcmErrors).toEqual([{ code: 'messaging/registration-token-not-registered', platform: 'android', build: 662, count: 1 }]);
    expect(t).toMatchObject({ outcome: 'sent', successCount: 1, failureCount: 1 });
    for (let i = 0; i < 50 && (await col('sitters').findOne({ _id: Dsit })).fcmTokens.length; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      await new Promise((r) => setTimeout(r, 40));
    }
    expect((await col('walkers').findOne({ _id: D })).fcmTokens).toEqual(['tok-D-ok']);
    expect((await col('sitters').findOne({ _id: Dsit })).fcmTokens).toEqual([]);
  });

  test('un seul envoi par personne : relancer la même demande ne renvoie rien', async () => {
    const n = mockPushes.length;
    const again = await alertFor(post);
    expect(again.sent).toEqual([]);
    expect(mockPushes.length).toBe(n);
  });
});

describe('A — aucun envoi tardif', () => {
  beforeEach(reset);
  test('créneau expiré (départ il y a 2 h) : personne n’est prévenu', async () => {
    const post = await mkPost({ startDate: new Date(Date.now() - 120 * MIN), endDate: new Date(Date.now() - 60 * MIN) });
    const bilan = await alertFor(post);
    expect(bilan.sent).toEqual([]);
    expect(bilan.stopped663).toBe('expired');
    expect(mockPushes.length).toBe(0);
  });
  test('demande déjà attribuée (réservation) ou fermée : personne n’est prévenu', async () => {
    const future = { startDate: new Date(Date.now() + 60 * MIN), endDate: new Date(Date.now() + 120 * MIN) };
    const p1 = await mkPost({ ...future, reservedBy: { bookingId: id() } });
    expect((await alertFor(p1)).stopped663).toBe('attributed');
    const p2 = await mkPost({ ...future, status: 'closed', startDate: new Date(Date.now() + 61 * MIN) });
    expect((await alertFor(p2)).stopped663).toBe('closed');
    expect(mockPushes.length).toBe(0);
  });
  test('coupe-circuit ALERT_EXPIRY_663=off : comportement d’avant (envoi)', async () => {
    process.env.ALERT_EXPIRY_663 = 'off';
    try {
      // autre JOUR que la demande de l'essai (sinon le registre la voit comme « la même demande republiée »)
      const post = await mkPost({ startDate: new Date(Date.now() - 50 * 60 * MIN), endDate: new Date(Date.now() - 49 * 60 * MIN) });
      const bilan = await alertFor(post);
      expect(bilan.sent).toContain(String(B));
    } finally { delete process.env.ALERT_EXPIRY_663; }
  });
});

describe('D — jeton d’appareil : connexion, déconnexion, retrait', () => {
  test('connexion de B : le jeton est retiré de l’AUTRE personne (X) et des appareils déconnectés', async () => {
    await SignedOut.create({ token: 'tok-shared', ids: [String(X)], role: 'owner' });
    const r = await request(app).post('/api/v1/users/fcm-token').set(bearer(B, 'walker')).set('X-App-Version', '23.1.625+663')
      .send({ token: 'tok-shared', platform: 'ios' });
    expect(r.status).toBe(200);
    expect((await col('owners').findOne({ _id: X })).fcmTokens).toEqual([]);
    expect(await SignedOut.countDocuments({ token: 'tok-shared' })).toBe(0);
    expect((await col('walkers').findOne({ _id: B })).fcmTokens).toContain('tok-shared');
  });
  test('déconnexion avec le réglage allumé : appareil gardé (générique) ; sans le réglage : rien de gardé', async () => {
    let r = await request(app).delete('/api/v1/users/fcm-token').set(bearer(B, 'walker')).set('X-App-Version', '23.1.625+663')
      .send({ token: 'tok-shared', keepSignedOut663: true, platform: 'ios' });
    expect(r.status).toBe(200);
    expect(r.body.keptSignedOut).toBe(true);
    expect((await col('walkers').findOne({ _id: B })).fcmTokens).not.toContain('tok-shared');
    const kept = await SignedOut.findOne({ token: 'tok-shared' }).lean();
    expect(kept).toMatchObject({ role: 'walker', platform: 'ios', appBuild: 663 });
    expect(kept.ids).toContain(String(B));
    // retrait SANS session (autorisation retirée sur le téléphone)
    r = await request(app).post('/api/v1/users/fcm-token/signed-out-revoke').send({ token: 'tok-shared' });
    expect(r.status).toBe(200);
    expect(r.body.revoked).toBe(1);
    expect(await SignedOut.countDocuments({ token: 'tok-shared' })).toBe(0);
    // déconnexion normale : rien n'est gardé
    await request(app).post('/api/v1/users/fcm-token').set(bearer(B, 'walker')).send({ token: 'tok-shared', platform: 'ios' });
    r = await request(app).delete('/api/v1/users/fcm-token').set(bearer(B, 'walker')).send({ token: 'tok-shared' });
    expect(r.body.keptSignedOut).toBe(false);
    expect(await SignedOut.countDocuments({ token: 'tok-shared' })).toBe(0);
  });
});

describe('C — route admin de lecture', () => {
  test('admin seulement ; filtre par destinataire, type, période', async () => {
    await reset();
    await ns.sendNotification({ userId: String(B), role: 'walker', type: 'application_accepted', data: { applicationId: String(id()), bookingId: String(id()) } });
    await waitTraces(1, { type: 'application_accepted' });
    expect((await request(app).get('/api/v1/admin/push-trace-663')).status).toBe(401);
    expect((await request(app).get('/api/v1/admin/push-trace-663').set(bearer(B, 'walker'))).status).toBe(403);
    const r = await request(app).get(`/api/v1/admin/push-trace-663?recipientId=${B}&type=application_accepted`).set(bearer(id(), 'admin'));
    expect(r.status).toBe(200);
    expect(r.body.count).toBe(1);
    expect(r.body.rows[0]).toMatchObject({ type: 'application_accepted', recipientRole: 'walker', outcome: 'sent' });
    expect(r.body.summary.sent).toBe(1);
    const none = await request(app).get(`/api/v1/admin/push-trace-663?recipientId=${B}&since=2030-01-01T00:00:00Z`).set(bearer(id(), 'admin'));
    expect(none.body.count).toBe(0);
  });
  // 663 (FINITIONS) — les 3 routes de la 663 sont montées UNE fois (app.js) et protégées : sans jeton 401,
  // non-admin 403 (alertes de montant), propriétaire connecté 200 (accueil).
  test('routes 663 protégées : alertes de montant admin seulement, accueil avec session', async () => {
    expect((await request(app).get('/api/v1/admin/amount-alerts-663')).status).toBe(401);
    expect((await request(app).get('/api/v1/admin/amount-alerts-663').set(bearer(A, 'owner'))).status).toBe(403);
    expect((await request(app).get('/api/v1/admin/amount-alerts-663').set(bearer(B, 'walker'))).status).toBe(403);
    expect((await request(app).get('/api/v1/admin/amount-alerts-663').set(bearer(id(), 'admin'))).status).toBe(200);
    expect((await request(app).get('/api/v1/home663/unread')).status).toBe(401);
    expect((await request(app).get('/api/v1/home663/unread').set(bearer(A, 'owner'))).status).toBe(200);
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'src', 'app.js'), 'utf8');
    for (const r of ['homeUnread663', 'adminPushTrace663', 'adminAmountAlerts663']) {
      expect(src.split(`require('./routes/${r}')`).length - 1).toBe(1);
    }
  });
  test('push sauté : la raison est écrite (aucun jeton ; catégorie coupée)', async () => {
    await reset();
    await ns.sendNotification({ userId: String(A), role: 'owner', type: 'application_new', data: { applicationId: String(id()) } });
    await waitTraces(1);
    const t = await PushTrace.findOne({ recipientId: String(A) }).lean();
    expect(t).toMatchObject({ outcome: 'skipped', skipReason: 'no_tokens' });
  });
});

// B — les 6 événements du tableau de Daniel : chaque appel reproduit EXACTEMENT celui du serveur (type, gabarit,
// données) ; on vérifie la cloche, le push vers le bon appareil, le profil destinataire et la route du tap.
describe('B — 6 événements : cloche + push au bon destinataire, route du tap', () => {
  const APP = String(id()); const BK = String(id()); const POST = String(id());
  beforeAll(async () => {
    await reset();
    await col('owners').updateOne({ _id: A }, { $set: { fcmTokens: ['tok-A-iphone'], fcmDevices: [{ token: 'tok-A-iphone', platform: 'ios', appBuild: 662 }] } });
  });
  const cases = [
    // [événement, appel identique au serveur, jeton attendu, profil, route serveur attendue]
    ['candidature envoyée → propriétaire (applicationController.js « application_new », gabarit 617)',
      { userId: String(A), role: 'owner', type: 'application_new', templateType: 'application_new_617', data: { applicationId: APP, providerRole: 'walker', providerId: String(B), postId: POST, appNew617: '1', candidateName: 'Daniel', candidates: '1' } },
      'tok-A-iphone', 'owner'],
    ['candidat retenu → prestataire (applicationController.js « application_accepted »)',
      { userId: String(B), role: 'walker', type: 'application_accepted', data: { applicationId: APP, bookingId: BK, providerRole: 'walker' } },
      'tok-B-iphone', 'walker'],
    ['nouveau prix proposé → prestataire (priceOffer2211.js « price_offer_2211 », gabarit 615)',
      { userId: String(B), role: 'walker', type: 'price_offer_2211', templateType: 'application_reminder_615', channels: { email: false }, data: { applicationId: APP, postId: POST, reminderTitle: 'Nouveau prix proposé', reminderBody: '8 € · Voir la proposition' } },
      'tok-B-iphone', 'walker'],
    ['prix accepté / refusé → propriétaire (priceOffer2211.notifyOwner, type « application_new »)',
      { userId: String(A), role: 'owner', type: 'application_new', templateType: 'application_reminder_615', channels: { email: false }, data: { applicationId: APP, postId: POST, reminderTitle: 'Ton prix est accepté', reminderBody: 'Daniel accepte 8 €' } },
      'tok-A-iphone', 'owner'],
    ['paiement confirmé → prestataire (bookingController.js / webhook « booking_paid »)',
      { userId: String(B), role: 'walker', type: 'booking_paid', data: { bookingId: BK, providerRole: 'walker' } },
      'tok-B-iphone', 'walker'],
    ['paiement confirmé → propriétaire (« booking_paid_owner »)',
      { userId: String(A), role: 'owner', type: 'booking_paid_owner', data: { bookingId: BK } },
      'tok-A-iphone', 'owner'],
  ];
  test.each(cases)('%s', async (_label, call, token, role) => {
    mockPushes.length = 0;
    const out = await ns.sendNotification(call);
    expect(out.bell).toBe(true);
    expect(out.push).toBe('sent');
    const bell = await Notification.findById(out.notificationId).lean();
    expect(String(bell.recipientId)).toBe(call.userId);
    expect(bell.recipientRole).toBe(role);
    const p = mockPushes.find((m) => m.tokens.includes(token));
    expect(p).toBeTruthy();
    expect(p.tokens).toEqual([token]); // jamais l'appareil de l'autre partie
    expect(p.data.recipientRole).toBe(role);
    expect(p.data.type).toBe(call.type);
    expect(p.data.notificationId).toBe(out.notificationId);
    expect(p.notification.title).toBeTruthy();
    expect(p.notification.title).not.toMatch(/{{|}}/);
    // route du tap : identifiants présents pour que l'app ouvre la fiche exacte (DeepLinkService.routeForNotification)
    expect(p.data.applicationId || p.data.bookingId).toBeTruthy();
    expect(typeof p.data.route).toBe('string');
  });
});

// Consolidation 663, point 3 — un appui ouvre la fiche exacte (champ `route` du push, aussi lu par la trace).
describe('point 3 — route précise du push : candidats, proposition de prix', () => {
  const APP = String(id()); const POST = String(id());
  const { buildPushRoute663 } = require('../src/utils/emailLinkBuilder');
  test('candidature envoyée → /application/<id> pour le propriétaire (avant : /bookings)', async () => {
    mockPushes.length = 0;
    await ns.sendNotification({ userId: String(A), role: 'owner', type: 'application_new', templateType: 'application_new_617', data: { applicationId: APP, postId: POST, appNew617: '1', candidateName: 'Daniel', candidates: '1' } });
    const p = mockPushes.find((m) => m.tokens.includes('tok-A-iphone'));
    expect(p.data.route).toBe(`/application/${APP}`);
    await waitTraces(1, { type: 'application_new', recipientId: String(A), route: `/application/${APP}` });
    expect(await PushTrace.countDocuments({ type: 'application_new', route: `/application/${APP}` })).toBeGreaterThanOrEqual(1);
  });
  test('proposition de prix → Mes candidatures sur la candidature, dans le rôle du prestataire', async () => {
    mockPushes.length = 0;
    await ns.sendNotification({ userId: String(B), role: 'walker', type: 'price_offer_2211', templateType: 'application_reminder_615', channels: { email: false }, data: { applicationId: APP, postId: POST, reminderTitle: 'x', reminderBody: 'y' } });
    const p = mockPushes.find((m) => m.tokens.includes('tok-B-iphone'));
    expect(p.data.route).toBe(`/my-applications?id=${APP}&role=walker`);
  });
  test('anciennes apps : repli sûr (jamais une cible qu’elles ne savent pas ouvrir)', () => {
    const old = [{ token: 't', platform: 'ios', appBuild: 600 }];
    expect(buildPushRoute663('application_new', { applicationId: APP, postId: POST }, { role: 'owner', devices: old })).toBe(`/post/${POST}`);
    expect(buildPushRoute663('price_offer_2211', { applicationId: APP }, { role: 'walker', devices: [{ token: 't', platform: 'android', appBuild: 640 }] })).toBe('/bookings');
    expect(buildPushRoute663('price_offer_2211', { applicationId: APP, postId: POST }, { role: 'owner', devices: old })).toBe(`/post/${POST}`);
  });
});

// Consolidation 663, point 5 — « Ta demande est publiée » (postPublished1617) passe par la trace et l'avis générique.
describe('point 5 — push de publication au propriétaire : trace + appareil déconnecté', () => {
  test('trace écrite, iPhone du propriétaire servi, appareil déconnecté du propriétaire en générique', async () => {
    await reset();
    await SignedOut.create({ token: 'tok-A-signedout', ids: [String(A)], role: 'owner', platform: 'android', appBuild: 663 });
    await col('owners').updateOne({ _id: A }, { $set: { fcmTokens: ['tok-A-iphone'], fcmDevices: [{ token: 'tok-A-iphone', platform: 'ios', appBuild: 662 }] } });
    const { notifyOwnerPublished } = require('../src/utils/postPublished1617');
    const owner = await Owner.findById(A).lean();
    const POST = String(id());
    const out = await notifyOwnerPublished({ ownerId: String(A), owner, postId: POST, notified: 2, radiusKm: 100, role: 'walker' });
    expect(out.push).toBe('sent');
    const main = mockPushes.find((m) => m.tokens.includes('tok-A-iphone'));
    expect(main.notification.title).toBe('Ta demande est publiée');
    expect(main.data.route).toBe(`/post/${POST}`);
    const gen = mockPushes.find((m) => m.tokens.includes('tok-A-signedout'));
    expect(gen.notification.body).toBe('Tu as une nouvelle notification. Connecte-toi pour la voir.');
    expect(JSON.stringify(gen)).not.toMatch(/promeneurs|100 km/);
    await waitTraces(1, { type: 'post_published_617', route: `/post/${POST}` });
    const t = await PushTrace.findOne({ type: 'post_published_617', recipientId: String(A), route: `/post/${POST}` }).lean();
    expect(t).toMatchObject({ outcome: 'sent', route: `/post/${POST}` });
    expect(t.tokens).toMatchObject({ total: 2, ios: 1, android: 1, signedOut: 1 });
    await SignedOut.deleteMany({ token: 'tok-A-signedout' });
  });
});

// 21/12/2026 (Daniel : push reçus sur Android, rien sur iPhone) — l'autorisation envoyée par l'app est gardée par appareil.
describe('21/12 — autorisation des notifications gardée par appareil', () => {
  test('« denied » et « authorized » sont gardés, une valeur inconnue est ignorée', async () => {
    const reg = (permission, token) => request(app).post('/api/v1/users/fcm-token')
      .set(bearer(B, 'walker')).send({ token, platform: 'ios', permission });
    expect((await reg('denied', 'tok-2112-a')).status).toBe(200);
    expect((await reg('authorized', 'tok-2112-b')).status).toBe(200);
    expect((await reg('nimporte', 'tok-2112-c')).status).toBe(200);
    const devs = (await Walker.findById(B).select('fcmDevices').lean()).fcmDevices;
    const by = Object.fromEntries(devs.map((d) => [d.token, d.permission]));
    expect(by).toMatchObject({ 'tok-2112-a': 'denied', 'tok-2112-b': 'authorized', 'tok-2112-c': '' });
  });
});
