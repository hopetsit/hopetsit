// ZOE (06/12/2026) — contrôle INDÉPENDANT du lot serveur 655e : ATTAQUES sur la vraie application (src/app).
// Recherche du NOM DE FAMILLE en texte brut dans le JSON COMPLET, dans les deux sens, y compris la réponse
// d'acceptation / de refus d'une candidature ; textes libres (demande, candidature, suppléments, commentaires) ;
// otherChosen655 (cas limites) ; meetingPointHidden655 seulement si un point existe.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'e');
process.env.CONTACTS_FREE_UNTIL_USERS = '100000'; // SOUS le seuil : la règle 655e ne doit PLUS donner le nom complet

jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
const mockMails = [];
jest.mock('../src/services/emailService', () => new Proxy({}, { get: (_t, k) => jest.fn(async (...a) => { mockMails.push({ k, a }); return {}; }) }));
jest.mock('../src/services/translationService', () => ({ translateToAll: jest.fn(async (text) => ({ translations: { fr: text }, sourceLanguage: 'fr' })) }));
jest.mock('../src/services/contentModerationService', () => ({ rejectIfUnsafe: jest.fn(async () => null) }));

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

jest.setTimeout(180000);
let mongo; let app; let db;
const oid = () => new mongoose.Types.ObjectId();
const tok = (id, role) => ({ Authorization: `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET)}` });
const future = (d) => new Date(Date.now() + d * 86400000);
const PARIS = { lat: 48.8566, lng: 2.3522 };

// O : propriétaire ; S : gardien « Test Sitter » (firstName rempli, lastName vide) ; W : promeneur à particule ;
// SP : gardien PAYÉ ; T : gardien tiers ; FR : amie de O (gardienne)
const O = oid(); const S = oid(); const W = oid(); const SP = oid(); const T = oid();
const P = oid(); const PH = oid(); const PX = oid(); const B1 = oid(); const B2 = oid(); const BW = oid();
const A1 = oid(); const A2 = oid(); const AW = oid(); const AT = oid(); const AX1 = oid(); const AX2 = oid(); const BX = oid();
const REX = oid();
const LAST = { O: 'Vauquelin', S: 'Brasseur', W: 'Tour', SP: 'Payeuse' };
const PHONE = '0611223344';

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 60000 } });
  process.env.MONGODB_URI = mongo.getUri();
  await mongoose.connect(mongo.getUri());
  db = mongoose.connection.db;
  for (const c of ['sitters', 'walkers', 'owners']) await db.collection(c).createIndex({ location: '2dsphere' });
  const person = (id, extra) => ({
    _id: id, password: 'x'.repeat(20), status: 'active', createdAt: new Date(), updatedAt: new Date(),
    location: { type: 'Point', coordinates: [PARIS.lng + 0.01, PARIS.lat + 0.01], city: 'Paris' },
    hourlyRate: 10, dailyRate: 40, currency: 'EUR', service: ['house_sitting', 'dog_walking'], ...extra,
  });
  await db.collection('owners').insertOne(person(O, { name: 'Olga Vauquelin', firstName: 'Olga', lastName: 'Vauquelin', email: 'olga655e@example.test' }));
  await db.collection('sitters').insertMany([
    person(S, { name: 'Samuel Brasseur', firstName: 'Samuel', lastName: '', email: 'sam655e@example.test' }),
    person(SP, { name: 'Paula Payeuse', email: 'paula655e@example.test' }),
    person(T, { name: 'Madonna', email: 't655e@example.test' }),
  ]);
  await db.collection('walkers').insertOne(person(W, { name: 'Jean-Marie de La Tour', email: 'jm655e@example.test',
    walkRates: [{ durationMinutes: 30, basePrice: 12, enabled: true }] }));
  await db.collection('pets').insertOne({ _id: REX, ownerId: O, petName: 'Rex', category: 'dog', createdAt: new Date() });
  const post = (id, extra) => ({ _id: id, ownerId: O, petIds: [REX], postType: 'request', status: 'open', serviceTypes: ['house_sitting'],
    serviceLocation: 'at_owner', meetingPoint: '', startDate: future(5), endDate: future(7), createdAt: new Date(),
    body: `Appelez-moi au ${PHONE} ou insta @olga75`, notes: `code 4589`, translations: { en: `Call ${PHONE}` },
    comments: [{ _id: oid(), userId: T, userRole: 'Sitter', authorName: 'Madonna Ciccone', body: `mon tel ${PHONE}`, createdAt: new Date() }],
    location: { lat: PARIS.lat, lng: PARIS.lng, city: 'Paris' }, ...extra });
  await db.collection('posts').insertMany([
    post(P),
    post(PH, { serviceTypes: ['dog_walking'], serviceLocation: 'meeting_point', meetingPoint: '7 rue Caulaincourt' }),
    post(PX),
  ]);
  const app_ = (id, postId, who, extra = {}) => ({ _id: id, postId, ownerId: O, sitterId: who.role === 'sitter' ? who.id : null,
    walkerId: who.role === 'walker' ? who.id : null, status: 'pending', archivedAt: null, petIds: [REX], serviceType: 'house_sitting',
    startDate: future(5), endDate: future(7), description: `Je suis dispo, ${PHONE}`,
    pricing: { totalPrice: 40, currency: 'EUR', addOns: [{ type: 'extra', description: `appelle ${PHONE}`, amount: 5, currency: 'EUR' }] },
    createdAt: new Date(), ...extra });
  await db.collection('applications').insertMany([
    app_(A1, P, { role: 'sitter', id: S }),
    app_(AW, P, { role: 'walker', id: W }),
    app_(AT, P, { role: 'sitter', id: T }),
    app_(A2, PH, { role: 'sitter', id: SP }, { status: 'accepted', bookingId: B2 }),
    // PX : T retenu, réservation REMBOURSÉE ; S en attente → otherChosen655 doit être false pour S
    app_(AX1, PX, { role: 'sitter', id: T }, { status: 'accepted', bookingId: BX }),
    app_(AX2, PX, { role: 'sitter', id: S }),
  ]);
  const booking = (id, sitterId, extra) => ({ _id: id, ownerId: O, sitterId, walkerId: null, status: 'accepted', paymentStatus: 'pending',
    serviceType: 'house_sitting', startDate: future(5), endDate: future(7), description: `dispo ${PHONE}`,
    pricing: { totalPrice: 40, currency: 'EUR', addOns: [{ type: 'extra', description: `appelle ${PHONE}`, amount: 5, currency: 'EUR' }] },
    createdAt: new Date(), updatedAt: new Date(), ...extra });
  await db.collection('bookings').insertMany([
    booking(B1, S),
    booking(B2, SP, { status: 'paid', paymentStatus: 'paid', paidAt: new Date() }),
    booking(BX, T, { status: 'refunded', paymentStatus: 'refunded' }),
  ]);
  app = require('../src/app');
}, 180000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);

const raw = (r) => JSON.stringify(r.body);
const READ = [
  ['/applications/my', (h) => request(app).get('/api/v1/applications/my').set(h)],
  ['/bookings/my', (h) => request(app).get('/api/v1/bookings/my').set(h)],
  ['/bookings/:id', (h) => request(app).get(`/api/v1/bookings/${B1}`).set(h)],
  ['/conversations/list', (h) => request(app).get('/api/v1/conversations/list').set(h)],
  ['/posts/requests', (h) => request(app).get('/api/v1/posts/requests').set(h)],
  ['/posts', (h) => request(app).get('/api/v1/posts').set(h)],
  ['/posts/by-id', (h) => request(app).get(`/api/v1/posts/by-id/${P}`).set(h)],
  ['/posts/requests/nearby', (h) => request(app).get('/api/v1/posts/requests/nearby').query({ lat: PARIS.lat, lng: PARIS.lng, radiusKm: 30 }).set(h)],
  ['/sitters/:id (S)', (h) => request(app).get(`/api/v1/sitters/${S}`).set(h)],
  ['/walkers/:id (W)', (h) => request(app).get(`/api/v1/walkers/${W}`).set(h)],
  ['/sitters', (h) => request(app).get('/api/v1/sitters').set(h)],
  ['/walkers', (h) => request(app).get('/api/v1/walkers').set(h)],
  ['/reviews?sitterId=S', (h) => request(app).get('/api/v1/reviews').query({ sitterId: String(S) }).set(h)],
  ['/friends/members/nearby', (h) => request(app).get('/api/v1/friends/members/nearby').query({ lat: PARIS.lat, lng: PARIS.lng, radiusInMeters: 30000 }).set(h)],
  ['/friends/members/world', (h) => request(app).get('/api/v1/friends/members/world').set(h)],
  ['/users/owners/:id/public', (h) => request(app).get(`/api/v1/users/owners/${O}/public`).set(h)],
  ['/posts/requests/public', () => request(app).get('/api/v1/posts/requests/public')],
];

describe('N — nom de famille jamais en texte brut avant paiement (sous le seuil des contacts)', () => {
  test.each([
    ['propriétaire O lit ses candidats S, W', () => tok(O, 'owner'), [LAST.S, LAST.W]],
    ['gardien S lit la propriétaire', () => tok(S, 'sitter'), [LAST.O]],
    ['promeneur W lit la propriétaire', () => tok(W, 'walker'), [LAST.O]],
    ['tiers T', () => tok(T, 'sitter'), [LAST.O, LAST.S, LAST.W]],
  ])('%s', async (_l, h, forbidden) => {
    const found = [];
    for (const [name, call] of READ) {
      const r = await call(h());
      for (const f of forbidden) if (raw(r).includes(f)) found.push(`${name}: ${f}`);
      if (/\b[A-ZÀ-Ý]\.\s*\./.test(raw(r)) || /"name":"[A-ZÀ-Ý]\."/.test(raw(r))) found.push(`${name}: nom bancal`);
    }
    expect(found).toEqual([]);
  });
  test('formes : « Samuel B. », « Jean-Marie D. », « Olga V. », nom d’un seul mot inchangé', async () => {
    const o = raw(await request(app).get('/api/v1/applications/my').set(tok(O, 'owner')));
    expect(o).toContain('Samuel B.');
    expect(o).toContain('Jean-Marie D.');
    expect(o).toContain('Madonna');
    const s = raw(await request(app).get('/api/v1/applications/my').set(tok(S, 'sitter')));
    expect(s).toContain('Olga V.');
  });
  test('après paiement : nom complet dans les deux sens', async () => {
    expect(raw(await request(app).get(`/api/v1/bookings/${B2}`).set(tok(SP, 'sitter')))).toContain('Olga Vauquelin');
    expect(raw(await request(app).get('/api/v1/bookings/my').set(tok(O, 'owner')))).toContain('Paula Payeuse');
  });
  test('soi-même : son nom complet', async () => {
    const r = await request(app).get('/api/v1/bookings/my').set(tok(S, 'sitter'));
    expect(r.status).toBe(200);
    const me = await request(app).get(`/api/v1/sitters/${S}`).set(tok(S, 'sitter'));
    expect(raw(me)).toContain('Brasseur');
  });
  test('accepter puis réponses : aucun nom de famille dans la réponse d’acceptation, ni chez le candidat', async () => {
    const r = await request(app).post(`/api/v1/applications/${AW}/respond`).set(tok(O, 'owner')).send({ action: 'accept' });
    // eslint-disable-next-line no-console
    console.log(`[ZOE] accept AW → ${r.status} ${String(raw(r)).slice(0, 160)}`);
    expect([200, 201, 400, 409, 422]).toContain(r.status);
    expect(raw(r)).not.toContain(LAST.W);
    const w = await request(app).get('/api/v1/applications/my').set(tok(W, 'walker'));
    expect(raw(w)).not.toContain(LAST.O);
    const rj = await request(app).post(`/api/v1/applications/${AT}/respond`).set(tok(O, 'owner')).send({ action: 'reject' });
    expect(raw(rj)).not.toContain('Madonna Ciccone');
    // notifications enregistrées (cloche) : jamais le nom de famille de l'autre
    const notifs = await db.collection('notifications').find({}).toArray();
    const txt = JSON.stringify(notifs);
    expect(txt).not.toContain(LAST.O);
    expect(txt).not.toContain(LAST.W);
    // e-mails réellement préparés (corps HTML / texte), hors lignes « soi-même » (kycLineFor1711 reçoit le destinataire)
    const bodies = mockMails.filter((m) => m.k !== 'kycLineFor1711');
    // eslint-disable-next-line no-console
    console.log(`[ZOE] e-mails : ${bodies.map((m) => m.k).join(', ')}`);
    const fullO = bodies.filter((m) => JSON.stringify(m).includes(LAST.O));
    const fullW = bodies.filter((m) => JSON.stringify(m).includes('La Tour'));
    // eslint-disable-next-line no-console
    console.log(`[ZOE] nom O dans ${fullO.length} e-mail(s), nom W dans ${fullW.length} : ${JSON.stringify(fullW).slice(0, 600)}`);
    expect(fullO).toEqual([]);
  });
});

describe('T — textes libres', () => {
  test('gardien tiers : demande (body, notes, traductions, commentaires) nettoyée', async () => {
    const r = await request(app).get(`/api/v1/posts/by-id/${P}`).set(tok(T, 'sitter'));
    expect(r.status).toBe(200);
    expect(raw(r)).not.toContain(PHONE);
    expect(raw(r)).not.toContain('4589');
    expect(raw(r)).not.toContain('olga75');
    expect(raw(r)).not.toContain('Ciccone');
    for (const [name, call] of READ.filter(([n]) => n.startsWith('/posts'))) {
      expect({ name, leak: raw(await call(tok(T, 'sitter'))).includes(PHONE) }).toEqual({ name, leak: false });
    }
  });
  test('propriétaire : sa demande intacte ; candidature et supplément nettoyés avant paiement', async () => {
    const mine = await request(app).get(`/api/v1/posts/by-id/${P}`).set(tok(O, 'owner'));
    expect(raw(mine)).toContain(PHONE);
    const apps = await request(app).get('/api/v1/applications/my').set(tok(O, 'owner'));
    const a1 = (apps.body.applications || []).find((x) => x.id === String(A1));
    expect(a1).toBeTruthy();
    expect(JSON.stringify(a1)).not.toContain(PHONE);
  });
  test('gardien : sa propre candidature intacte', async () => {
    const apps = await request(app).get('/api/v1/applications/my').set(tok(S, 'sitter'));
    const a1 = (apps.body.applications || []).find((x) => x.id === String(A1));
    expect(JSON.stringify(a1)).toContain(PHONE);
  });
  test('réservation non payée : description et supplément nettoyés pour l’autre partie', async () => {
    // B1 = réservation directe (aucune candidature liée) : auteur = la propriétaire ; le gardien la lit nettoyée
    const b = await request(app).get(`/api/v1/bookings/${B1}`).set(tok(S, 'sitter'));
    expect(b.status).toBe(200);
    expect(raw(b)).not.toContain(PHONE);
    const own = await request(app).get(`/api/v1/bookings/${B1}`).set(tok(O, 'owner'));
    expect(raw(own)).toContain(`dispo ${PHONE}`);
  });
});

describe('C — otherChosen655', () => {
  const flag = async (who, role, appId) => {
    const r = await request(app).get('/api/v1/applications/my').set(tok(who, role));
    const a = (r.body.applications || []).find((x) => x.id === String(appId));
    return a ? a.otherChosen655 : 'absent';
  };
  test('autre candidat retenu (W), non payé → true pour S ; false pour W lui-même ; booléen seul', async () => {
    await db.collection('bookings').updateOne({ _id: BW }, { $set: { _id: BW, ownerId: O, walkerId: W, status: 'agreed', paymentStatus: 'pending', startDate: future(5), endDate: future(7), pricing: { totalPrice: 40, currency: 'EUR' }, createdAt: new Date() } }, { upsert: true });
    await db.collection('applications').updateOne({ _id: AW }, { $set: { status: 'accepted', bookingId: BW } });
    expect(await flag(S, 'sitter', A1)).toBe(true);
    expect(await flag(W, 'walker', AW)).toBe(false);
    const r = await request(app).get('/api/v1/applications/my').set(tok(S, 'sitter'));
    expect(raw(r)).not.toContain(String(AW));
    expect(raw(r)).not.toContain(LAST.W);
  });
  test('deux retenus non payés : true pour chacun (l’autre est retenu) ; payé → false', async () => {
    await db.collection('applications').updateOne({ _id: A1 }, { $set: { status: 'accepted', bookingId: B1 } });
    expect(await flag(S, 'sitter', A1)).toBe(true);
    await db.collection('bookings').updateOne({ _id: BW }, { $set: { status: 'paid', paymentStatus: 'paid', paidAt: new Date() } });
    expect(await flag(S, 'sitter', A1)).toBe(false);
    await db.collection('bookings').updateOne({ _id: BW }, { $set: { status: 'agreed', paymentStatus: 'pending' }, $unset: { paidAt: 1 } });
    await db.collection('applications').updateOne({ _id: A1 }, { $set: { status: 'pending' }, $unset: { bookingId: 1 } });
  });
  test('retenu puis remboursé → false', async () => {
    expect(await flag(S, 'sitter', AX2)).toBe(false);
  });
  test('demande supprimée : pas d’erreur', async () => {
    await db.collection('posts').deleteOne({ _id: PX });
    const r = await request(app).get('/api/v1/applications/my').set(tok(S, 'sitter'));
    expect(r.status).toBe(200);
  });
});

describe('M — meetingPointHidden655 seulement si un point existe', () => {
  test.each([
    ['/posts/requests/nearby', (h) => request(app).get('/api/v1/posts/requests/nearby').query({ lat: PARIS.lat, lng: PARIS.lng, radiusKm: 30 }).set(h), 'posts'],
    ['/posts/requests', (h) => request(app).get('/api/v1/posts/requests').set(h), 'posts'],
    ['/posts/requests/by-owner', (h) => request(app).get(`/api/v1/posts/requests/by-owner/${O}`).set(h), 'posts'],
  ])('%s', async (_n, call, key) => {
    // l'acceptation du test N a réservé P : on la rouvre pour ce contrôle
    await db.collection('posts').updateMany({ _id: { $in: [P, PH] } }, { $set: { reservedBy: null, status: 'open' } });
    const r = await call(tok(T, 'sitter'));
    const list = r.body[key] || [];
    const garde = list.find((x) => String(x.id || x._id) === String(P));
    const promenade = list.find((x) => String(x.id || x._id) === String(PH));
    expect(garde).toBeTruthy();
    expect(garde.meetingPoint).toBe('');
    expect(garde.meetingPointHidden655).toBe(false);
    if (promenade) { // une demande réservée peut sortir des listes ouvertes
      expect(promenade.meetingPoint).toBe('');
      expect(promenade.meetingPointHidden655).toBe(true);
    }
  });
  test('/posts/by-id promenade avec point (tiers) : vide + true ; garde (tiers) : false', async () => {
    const a = await request(app).get(`/api/v1/posts/by-id/${PH}`).set(tok(T, 'sitter'));
    expect(a.body.post.meetingPoint).toBe('');
    expect(a.body.post.meetingPointHidden655).toBe(true);
    const b = await request(app).get(`/api/v1/posts/by-id/${P}`).set(tok(T, 'sitter'));
    expect(b.body.post.meetingPointHidden655).toBe(false);
  });
});
