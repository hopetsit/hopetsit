// 655 (06/12/2026, décisions de BOB — Daniel : « fais le mieux que tu penses »). VRAIE application (src/app),
// vraie base Mongo en mémoire, vrais jetons.
//  C1. Nom complet avant paiement : tant que rien n'est payé entre deux personnes, chacune voit l'autre en
//      « Prénom X. » (réservations, réponse d'acceptation, conversation liée, accord, notifications) ; nom
//      complet une fois payé (même décision que contactsAllowedForBooking : paiement, abonnement, staff) ;
//      soi-même : toujours son nom complet.
//  C2. Point de rendez-vous (`meetingPoint`, texte libre) : lisible par le propriétaire et le prestataire PAYÉ ;
//      pour tout autre lecteur le champ est présent mais VIDE + `meetingPointHidden655: true`.
// Lecteurs testés : propriétaire, prestataire non payé, prestataire payé, tiers, soi-même (+ staff).
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'n');
process.env.CONTACTS_FREE_UNTIL_USERS = '5'; // seuil dépassé (comme en production : 700 < comptes)

jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.mock('../src/services/emailService', () => new Proxy({}, { get: () => jest.fn(async () => ({})) }));
jest.mock('../src/services/translationService', () => ({ translateToAll: jest.fn(async (text) => ({ translations: { fr: text }, sourceLanguage: 'fr' })) }));
jest.mock('../src/services/contentModerationService', () => ({ rejectIfUnsafe: jest.fn(async () => null) }));

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

jest.setTimeout(120000);

let mongo; let app; let db; let names;
const oid = () => new mongoose.Types.ObjectId();
const tok = (id, role) => ({ Authorization: `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET)}` });
const future = (d) => new Date(Date.now() + d * 86400000);
const PARIS = { lat: 48.8566, lng: 2.3522 };
const MP = '12 rue Secrète, digicode 4589, 3e étage';

// O = propriétaire ; S = gardien choisi, NON payé ; SP = gardien PAYÉ ; T = gardien tiers ; ST = gardien staff non payé.
const O = oid(); const S = oid(); const SP = oid(); const T = oid(); const ST = oid(); const TW = oid(); // TW = promeneur tiers
const P = oid(); const P2 = oid(); const B1 = oid(); const B2 = oid(); const B3 = oid();
const A1 = oid(); const A2 = oid(); const C1 = oid(); const C2 = oid();
const FULL = { O: 'Olivia Durand', S: 'Samuel Martin', SP: 'Paula Bernard', T: 'Thomas Petit', ST: 'Stella Staff' };

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 60000 } });
  process.env.MONGODB_URI = mongo.getUri();
  await mongoose.connect(mongo.getUri());
  db = mongoose.connection.db;
  for (const c of ['sitters', 'walkers', 'owners']) await db.collection(c).createIndex({ location: '2dsphere' });
  const person = (id, name, email, dx, extra = {}) => ({
    _id: id, name, email, password: 'x'.repeat(20), status: 'active', createdAt: new Date(), updatedAt: new Date(),
    location: { type: 'Point', coordinates: [PARIS.lng + dx, PARIS.lat + dx], city: 'Paris' }, ...extra,
  });
  const rates = { hourlyRate: 10, dailyRate: 40, currency: 'EUR', service: ['house_sitting', 'dog_walking'] };
  await db.collection('owners').insertMany([
    person(O, FULL.O, 'olivia655@example.test', 0.01, { firstName: 'Olivia', lastName: 'Durand' }),
    ...Array.from({ length: 8 }, (_, i) => person(oid(), `Rempli ${i}`, `fill${i}_655n@example.test`, 0.2)),
  ]);
  await db.collection('sitters').insertMany([
    person(S, FULL.S, 'samuel655@example.test', 0.02, { firstName: 'Samuel', lastName: 'Martin', ...rates }),
    person(SP, FULL.SP, 'paula655@example.test', 0.03, { firstName: 'Paula', lastName: 'Bernard', ...rates }),
    person(T, FULL.T, 'thomas655@example.test', 0.04, { ...rates }),
    person(ST, FULL.ST, 'stella655@example.test', 0.05, { ...rates, isStaff: true }),
  ]);
  await db.collection('walkers').insertOne(person(TW, 'Tom Walker', 'tomw655@example.test', 0.06, {
    walkRates: [{ durationMinutes: 30, basePrice: 12, enabled: true }], currency: 'EUR',
  }));
  const post = (id, extra) => ({
    _id: id, ownerId: O, postType: 'request', body: 'Promenade', status: 'open', serviceTypes: ['dog_walking'],
    serviceLocation: 'meeting_point', meetingPoint: MP, startDate: future(5), endDate: future(5), createdAt: new Date(),
    location: { lat: PARIS.lat, lng: PARIS.lng, city: 'Paris', address: '12 rue Secrète' }, ...extra,
  });
  await db.collection('posts').insertMany([
    post(P),
    post(P2, { reservedBy: { bookingId: B2, providerRole: 'sitter', providerId: SP, providerName: FULL.SP, reservedAt: new Date() } }),
  ]);
  const booking = (id, sitterId, extra) => ({
    _id: id, ownerId: O, sitterId, walkerId: null, status: 'accepted', paymentStatus: 'pending', serviceType: 'dog_walking',
    serviceLocation: 'meeting_point', meetingPoint: MP, startDate: future(5), endDate: future(5),
    pricing: { totalPrice: 20, currency: 'EUR' }, createdAt: new Date(), updatedAt: new Date(), ...extra,
  });
  await db.collection('bookings').insertMany([
    booking(B1, S),
    booking(B2, SP, { status: 'paid', paymentStatus: 'paid', paidAt: new Date() }),
    booking(B3, ST),
  ]);
  await db.collection('applications').insertMany([
    { _id: A1, postId: P, ownerId: O, sitterId: S, walkerId: null, status: 'accepted', bookingId: B1, serviceLocation: 'meeting_point', meetingPoint: MP, archivedAt: null, pricing: { totalPrice: 20, currency: 'EUR' }, createdAt: new Date() },
    { _id: A2, postId: P2, ownerId: O, sitterId: SP, walkerId: null, status: 'accepted', bookingId: B2, serviceLocation: 'meeting_point', meetingPoint: MP, archivedAt: null, pricing: { totalPrice: 20, currency: 'EUR' }, createdAt: new Date() },
  ]);
  const conv = (id, sitterId, bookingId) => ({
    _id: id, ownerId: O, sitterId, walkerId: null, bookingId, friendChat: false, lastMessage: 'Bonjour', lastMessageAt: new Date(),
    participants: [{ userId: O, userModel: 'Owner', unreadCount: 0 }, { userId: sitterId, userModel: 'Sitter', unreadCount: 0 }],
    createdAt: new Date(), updatedAt: new Date(),
  });
  await db.collection('conversations').insertMany([conv(C1, S, B1), conv(C2, SP, B2)]);
  app = require('../src/app');
  names = require('../src/services/bookingNames655');
}, 180000);

afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);

const asO = () => tok(O, 'owner');
const asS = () => tok(S, 'sitter');
const asSP = () => tok(SP, 'sitter');
const asT = () => tok(T, 'sitter');
const asST = () => tok(ST, 'sitter');
const asTW = () => tok(TW, 'walker');
const bookingIn = (body, id) => (body.bookings || body.data || []).find((b) => String(b.id) === String(id));

describe('C1 — noms dans les réservations', () => {
  test('GET /bookings/my — prestataire NON payé : « Olivia D. », jamais « Durand »', async () => {
    const r = await request(app).get('/api/v1/bookings/my').set(asS());
    expect(r.status).toBe(200);
    expect(bookingIn(r.body, B1).otherParty.name).toBe('Olivia D.');
    expect(JSON.stringify(r.body)).not.toMatch(/Durand/);
  });
  test('GET /bookings/:id — prestataire NON payé : « Olivia D. »', async () => {
    const r = await request(app).get(`/api/v1/bookings/${B1}`).set(asS());
    expect(r.status).toBe(200);
    const b = r.body.booking || r.body;
    expect(b.otherParty.name).toBe('Olivia D.');
    expect(JSON.stringify(r.body)).not.toMatch(/Durand/);
  });
  test('GET /bookings/my — propriétaire : « Samuel M. » (non payé), « Paula Bernard » (payé)', async () => {
    const r = await request(app).get('/api/v1/bookings/my').set(asO());
    expect(r.status).toBe(200);
    expect(bookingIn(r.body, B1).otherParty.name).toBe('Samuel M.');
    expect(bookingIn(r.body, B2).otherParty.name).toBe(FULL.SP);
    expect(JSON.stringify(r.body)).not.toMatch(/Martin/);
  });
  test('GET /bookings/:id — prestataire PAYÉ : nom complet du propriétaire', async () => {
    const r = await request(app).get(`/api/v1/bookings/${B2}`).set(asSP());
    expect(r.status).toBe(200);
    expect((r.body.booking || r.body).otherParty.name).toBe(FULL.O);
  });
  test('staff (verrou contacts levé) : nom complet même sans paiement', async () => {
    const r = await request(app).get(`/api/v1/bookings/${B3}`).set(asST());
    expect(r.status).toBe(200);
    expect((r.body.booking || r.body).otherParty.name).toBe(FULL.O);
  });
  test('accord (GET /bookings/:id/agreement) : l’autre en « Prénom X. », soi-même en entier', async () => {
    const r = await request(app).get(`/api/v1/bookings/${B1}/agreement`).set(asS());
    expect(r.status).toBe(200);
    const s = JSON.stringify(r.body);
    expect(s).not.toMatch(/Durand/);
    expect(s).toMatch(/Olivia D\./);
    expect(s).toMatch(/Samuel Martin/); // soi-même
    const rp = await request(app).get(`/api/v1/bookings/${B2}/agreement`).set(asSP());
    expect(JSON.stringify(rp.body)).toMatch(/Olivia Durand/);
  });
  test('tiers : aucun accès à la réservation des autres', async () => {
    const r = await request(app).get(`/api/v1/bookings/${B1}`).set(asT());
    expect([403, 404]).toContain(r.status);
    expect(JSON.stringify(r.body)).not.toMatch(/Durand|Martin/);
  });
  test('profil du propriétaire (GET /users/me/profile) : ses réservations, gardien non payé en « Samuel M. »', async () => {
    const r = await request(app).get('/api/v1/users/me/profile').set(asO());
    expect(r.status).toBe(200);
    expect(JSON.stringify(r.body.profile.bookings)).not.toMatch(/Martin/);
    expect(r.body.profile.name).toBe(FULL.O); // soi-même
  });
});

describe('C1 — noms dans les candidatures et les conversations', () => {
  test('GET /applications/my — prestataire non payé : propriétaire en « Olivia D. »', async () => {
    const r = await request(app).get('/api/v1/applications/my').set(asS());
    expect(r.status).toBe(200);
    expect(JSON.stringify(r.body)).not.toMatch(/Durand/);
  });
  // Carte « propriétaire » d'une candidature côté prestataire : toujours « Prénom X. » (liste blanche
  // ownerCard655 du lot précédent, prestataire payé compris) — le nom complet passe par la RÉSERVATION.
  test('GET /applications/my — prestataire payé : carte propriétaire « Olivia D. », nom complet dans sa réservation', async () => {
    const r = await request(app).get('/api/v1/applications/my').set(asSP());
    expect(r.status).toBe(200);
    const a = r.body.applications.find((x) => String(x.id) === String(A2));
    expect(a.owner.name).toBe('Olivia D.');
    const b = await request(app).get(`/api/v1/bookings/${B2}`).set(asSP());
    expect((b.body.booking || b.body).otherParty.name).toBe(FULL.O);
  });
  test('conversation liée (GET /conversations/list) : l’autre en « Prénom X. » tant que non payé', async () => {
    const rs = await request(app).get('/api/v1/conversations/list').set(asS());
    expect(rs.status).toBe(200);
    const sBody = JSON.stringify(rs.body);
    expect(sBody).not.toMatch(/Durand/);
    expect(sBody).toMatch(/Olivia D\./);
    const ro = await request(app).get('/api/v1/conversations/list').set(asO());
    const oBody = JSON.stringify(ro.body);
    expect(oBody).not.toMatch(/Samuel Martin/);
    expect(oBody).toMatch(/Paula Bernard/); // payé
  });
  test('réponse d’acceptation (forme { application, booking }) : l’autre masqué, soi-même entier', async () => {
    const body = {
      application: { id: String(A1), owner: { id: String(O), name: FULL.O, firstName: 'Olivia', lastName: 'Durand' }, sitter: { id: String(S), name: FULL.S } },
      booking: { id: String(B1), status: 'agreed', paymentStatus: 'pending', owner: { id: String(O), name: FULL.O }, sitter: { id: String(S), name: FULL.S, firstName: 'Samuel', lastName: 'Martin', email: 'samuel655@example.test' } },
    };
    await names.maskBody655(body, String(O));
    expect(body.application.owner.name).toBe(FULL.O);
    expect(body.application.sitter.name).toBe('Samuel M.');
    expect(body.booking.sitter).toMatchObject({ name: 'Samuel M.', firstName: 'Samuel', lastName: 'M.', email: '' });
    expect(body.booking.owner.name).toBe(FULL.O);
  });
  test('amis (friendChat) : inchangé', async () => {
    const body = { conversations: [{ friendChat: true, otherParty: { id: String(T), name: FULL.T } }] };
    await names.maskBody655(body, String(O));
    expect(body.conversations[0].otherParty.name).toBe(FULL.T);
  });
  test('coupe-circuit BOOKING_NAMES_655=off : comportement d’avant', async () => {
    process.env.BOOKING_NAMES_655 = 'off';
    try {
      const r = await request(app).get(`/api/v1/bookings/${B1}`).set(asS());
      expect((r.body.booking || r.body).otherParty.name).toBe(FULL.O);
    } finally { delete process.env.BOOKING_NAMES_655; }
  });
});

describe('C1 — notifications et e-mails (push, cloche, e-mail)', () => {
  test('« t’a choisi » / message : nom du propriétaire en « Prénom X. » pour un prestataire non payé', async () => {
    const d = await names.maskNotificationData655({ userId: String(S), role: 'sitter', actor: { role: 'owner', id: String(O) },
      data: { ownerName: FULL.O, senderName: FULL.O, sitterName: FULL.S, bookingId: String(B1) } });
    expect(d.ownerName).toBe('Olivia D.');
    expect(d.senderName).toBe('Olivia D.');
    expect(d.sitterName).toBe(FULL.S); // son propre nom
  });
  test('réservation payée : nom complet', async () => {
    const d = await names.maskNotificationData655({ userId: String(SP), role: 'sitter', actor: { role: 'owner', id: String(O) },
      data: { ownerName: FULL.O, bookingId: String(B2) } });
    expect(d.ownerName).toBe(FULL.O);
  });
  test('propriétaire destinataire : nom du prestataire non payé masqué, le sien intact', async () => {
    const d = await names.maskNotificationData655({ userId: String(O), role: 'owner', actor: { role: 'sitter', id: String(S) },
      data: { ownerName: FULL.O, sitterName: FULL.S, providerName: FULL.S } });
    expect(d).toMatchObject({ ownerName: FULL.O, sitterName: 'Samuel M.', providerName: 'Samuel M.' });
  });
  test('le gabarit « BOOKING_MUTUALLY_ACCEPTED » n’affiche que le nom du destinataire ({{name}})', () => {
    for (const lang of ['fr', 'en', 'es', 'de', 'it', 'pt']) {
      const t = require(`../src/locales/${lang}/notifications.json`).BOOKING_MUTUALLY_ACCEPTED;
      expect(JSON.stringify(t)).not.toMatch(/ownerName|sitterName|providerName/);
    }
  });
  test('sendNotification passe par le masque (source)', () => {
    const src = require('fs').readFileSync(require.resolve('../src/services/notificationSender'), 'utf8');
    expect(src).toMatch(/maskNotificationData655/);
  });
});

const postView = async (h, id) => (await request(app).get(`/api/v1/posts/by-id/${id}`).set(h)).body.post;

describe('C2 — point de rendez-vous', () => {
  test('propriétaire : texte complet, meetingPointHidden655 false', async () => {
    const p = await postView(asO(), P);
    expect(p.meetingPoint).toBe(MP);
    expect(p.meetingPointHidden655).toBe(false);
  });
  test.each([['prestataire non payé', () => asS()], ['tiers', () => asT()], ['prestataire payé, autre demande', () => asSP()]])(
    'GET /posts/by-id — %s : champ présent, vide, meetingPointHidden655 true', async (_l, h) => {
      const p = await postView(h(), P);
      expect(p).toHaveProperty('meetingPoint', '');
      expect(p.meetingPointHidden655).toBe(true);
      expect(JSON.stringify(p)).not.toMatch(/Secrète|4589/);
    });
  test('prestataire PAYÉ sur SA demande : texte complet', async () => {
    const p = await postView(asSP(), P2);
    expect(p.meetingPoint).toBe(MP);
    expect(p.meetingPointHidden655).toBe(false);
  });
  test('listes (/posts, /posts/requests, nearby, by-owner) vues par un tiers : jamais le texte', async () => {
    const rs = await Promise.all([
      request(app).get('/api/v1/posts').set(asTW()),
      request(app).get('/api/v1/posts/requests').set(asTW()),
      request(app).get('/api/v1/posts/requests/nearby').query({ lat: PARIS.lat, lng: PARIS.lng, radiusInMeters: 50000 }).set(asTW()),
      request(app).get(`/api/v1/posts/requests/by-owner/${O}`).set(asTW()),
    ]);
    // Promenades : lues par un PROMENEUR tiers (les listes filtrent par service). Les 4 listes doivent répondre.
    let nonEmpty = 0;
    for (const r of rs) {
      expect(r.status).toBe(200);
      expect(JSON.stringify(r.body)).not.toMatch(/Secrète|4589/);
      const list = r.body.posts || r.body.requests || r.body.data || [];
      if (list.length) nonEmpty += 1;
      for (const p of list) { expect(p.meetingPoint).toBe(''); expect(p.meetingPointHidden655).toBe(true); }
    }
    expect(nonEmpty).toBe(4);
  });
  test('/posts/my du propriétaire : texte complet (son formulaire le relit)', async () => {
    const r = await request(app).get('/api/v1/posts/my').set(asO());
    expect(r.status).toBe(200);
    expect(JSON.stringify(r.body)).toMatch(/digicode 4589/);
  });
  test('candidature : prestataire non payé → vide ; payé → complet ; propriétaire → complet', async () => {
    const s = await request(app).get('/api/v1/applications/my').set(asS());
    expect(JSON.stringify(s.body)).not.toMatch(/Secrète|4589/);
    expect(JSON.stringify(s.body)).toMatch(/"meetingPointHidden655":true/);
    const sp = await request(app).get('/api/v1/applications/my').set(asSP());
    expect(JSON.stringify(sp.body)).toMatch(/digicode 4589/);
    const o = await request(app).get('/api/v1/applications/my').set(asO());
    expect(JSON.stringify(o.body)).toMatch(/digicode 4589/);
  });
  test('accord de réservation (bâti à la main, sans point de rendez-vous) : rien ne sort pour le non payé', async () => {
    const s = await request(app).get(`/api/v1/bookings/${B1}/agreement`).set(asS());
    expect(s.status).toBe(200);
    expect(JSON.stringify(s.body)).not.toMatch(/Secrète|4589/);
  });
  test('réservation sérialisée (sanitizeBooking, forme réponse d’acceptation) : non payé → vide ; payé / propriétaire → complet', async () => {
    const mp = require('../src/utils/meetingPoint655');
    const mk = () => ({ booking: { id: String(B1), owner: { id: String(O) }, sitter: { id: String(S) }, paymentStatus: 'pending', meetingPoint: MP } });
    const forS = mk(); await mp.maskBodyMeetingPoint655(forS, { user: { id: String(S), role: 'sitter' } });
    expect(forS.booking).toMatchObject({ meetingPoint: '', meetingPointHidden655: true });
    const forO = mk(); await mp.maskBodyMeetingPoint655(forO, { user: { id: String(O), role: 'owner' } });
    expect(forO.booking).toMatchObject({ meetingPoint: MP, meetingPointHidden655: false });
    const paid = mk(); paid.booking.paymentStatus = 'paid';
    await mp.maskBodyMeetingPoint655(paid, { user: { id: String(SP), role: 'sitter' } });
    expect(paid.booking.meetingPoint).toBe(MP);
    const viaId = { application: { id: String(A1), ownerId: String(O), bookingId: String(B2), meetingPoint: MP } };
    await mp.maskBodyMeetingPoint655(viaId, { user: { id: String(SP), role: 'sitter' } });
    expect(viaId.application.meetingPoint).toBe(MP); // réservation liée payée (lue en base)
  });
  test('adresse du bloc location : jamais pour un tiers (liste blanche déjà en place)', async () => {
    const p = await postView(asT(), P);
    expect(p.location).not.toHaveProperty('address');
  });
  test('reservedBy.providerName d’une demande : « Paula B. » (demande publique)', async () => {
    const p = await postView(asT(), P2);
    expect(p.reservedBy.providerName).toBe('Paula B.');
  });
});
