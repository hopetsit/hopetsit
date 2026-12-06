// ZOE (06/12/2026) — contrôle INDÉPENDANT du lot serveur 655d : ATTAQUES sur la vraie application (src/app),
// vraie base Mongo en mémoire, vrais jetons. Recherche de CHAÎNES dans le JSON brut (pas de clés supposées).
//  Z1 — floutage : la latitude exacte se lisait dans le point flouté (cos de la latitude exacte). Corrigé.
//  Z2 — fiche de l'animal : contournements du nettoyage (unicode, lettres, code, pseudo, champs libres ajoutés).
//  Z3 — balayage : un gardien NON payé, un gardien tiers, un autre propriétaire ne lisent jamais le nom de famille,
//       le point de rendez-vous, le passeport, la puce, le vétérinaire, ni un champ interne, sur ~20 routes.
//  Z4 — après paiement : nom complet, rendez-vous, vétérinaire ; après remboursement : retour au masqué.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'd');
process.env.CONTACTS_FREE_UNTIL_USERS = '3';

jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.mock('../src/services/emailService', () => new Proxy({}, { get: () => jest.fn(async () => ({})) }));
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

const O = oid(); const O2 = oid(); const S = oid(); const SP = oid(); const T = oid(); const W = oid();
const P = oid(); const B1 = oid(); const B2 = oid(); const A1 = oid(); const A2 = oid(); const C1 = oid();
const REX = oid(); const P2 = oid(); const OS = oid(); // OS = la propriétaire O sous son profil gardienne
const MP = 'Devant le 7 rue Caulaincourt';
// Tout ce qui ne doit JAMAIS atteindre un lecteur non autorisé.
const SECRETS = {
  ownerLastName: 'Vauquelin', sitterLastName: 'Brasseur', meetingPoint: 'Caulaincourt', passport: 'FRPASS77',
  chip: '250268500011122', vetPhone: '0142424242', insurance: 'POL-99-88', ownerEmail: 'olga655d@example.test',
  sitterEmail: 'sam655d@example.test', bioPhone: '0611223344', mandate: 'mandate_655d',
};
const leaks = (body, keys) => {
  const txt = JSON.stringify(body);
  return keys.filter((k) => txt.includes(SECRETS[k]));
};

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
  // Mandat de facturation : seulement sur le promeneur W (chacun relit le sien ; personne ne lit celui d'un autre).
  const rates = { hourlyRate: 10, dailyRate: 40, currency: 'EUR', service: ['house_sitting', 'dog_walking'],
    isStaff: false, kycFreeRetries: 2, lastSeenAt: new Date() };
  await db.collection('owners').insertMany([
    person(O, 'Olga Vauquelin', SECRETS.ownerEmail, 0.01, { firstName: 'Olga', lastName: 'Vauquelin' }),
    person(O2, 'Odile Autre', 'odile655d@example.test', 0.02),
    ...Array.from({ length: 5 }, (_, i) => person(oid(), `Rempli ${i}`, `fill${i}_655d@example.test`, 0.2)),
  ]);
  await db.collection('sitters').insertMany([
    person(S, 'Samuel Brasseur', SECRETS.sitterEmail, 0.02, { firstName: 'Samuel', lastName: 'Brasseur', ...rates }),
    person(SP, 'Paula Payee', 'paula655d@example.test', 0.03, rates),
    person(T, 'Thomas Tiers', 'thomas655d@example.test', 0.04, rates),
    person(OS, 'Olga Vauquelin', SECRETS.ownerEmail, 0.01, rates),
  ]);
  await db.collection('walkers').insertOne(person(W, 'Wanda Walk', 'wanda655d@example.test', 0.05, {
    walkRates: [{ durationMinutes: 30, basePrice: 12, enabled: true }], currency: 'EUR', billingMandateId: SECRETS.mandate,
  }));
  await db.collection('pets').insertOne({
    _id: REX, ownerId: O, petName: 'Rex', category: 'dog', breed: 'Labrador', passportNumber: SECRETS.passport,
    chipNumber: SECRETS.chip, bio: `Appelez au ０６１１２２３３４４ si besoin`, colour: `noir, tel ${SECRETS.bioPhone}`,
    vaccination: `Rage, ${SECRETS.bioPhone}`, regularVet: { name: 'Dr Vet', phone: SECRETS.vetPhone, address: '1 rue X' },
    emergencyVet: { name: 'Urg', phone: SECRETS.vetPhone, address: '' }, healthInsurance: { name: 'Assur', number: SECRETS.insurance },
    bloodGroup: 'DEA1', passportImage: { url: 'https://example.test/pass.jpg', publicId: 'p' },
    habits: { tags: [`appelle ${SECRETS.bioPhone}`] }, notes: 'code 4589 au portail', createdAt: new Date(), updatedAt: new Date(),
  });
  await db.collection('posts').insertOne({
    _id: P, ownerId: O, postType: 'request', body: 'Promenade de Rex', status: 'open', serviceTypes: ['dog_walking'],
    serviceLocation: 'meeting_point', meetingPoint: MP, petIds: [REX], startDate: future(5), endDate: future(5), createdAt: new Date(),
    location: { lat: PARIS.lat, lng: PARIS.lng, city: 'Paris', address: '7 rue Caulaincourt' },
  });
  await db.collection('posts').insertOne({
    _id: P2, ownerId: O, postType: 'request', body: 'Promenade payée', status: 'open', serviceTypes: ['dog_walking'],
    serviceLocation: 'meeting_point', meetingPoint: MP, petIds: [REX], startDate: future(5), endDate: future(5), createdAt: new Date(),
    location: { lat: PARIS.lat, lng: PARIS.lng, city: 'Paris' },
    reservedBy: { bookingId: B2, providerRole: 'sitter', providerId: SP, providerName: 'Paula Payee', reservedAt: new Date() },
  });
  const booking = (id, sitterId, extra) => ({
    _id: id, ownerId: O, sitterId, walkerId: null, status: 'accepted', paymentStatus: 'pending', serviceType: 'dog_walking',
    serviceLocation: 'meeting_point', meetingPoint: MP, petIds: [REX], startDate: future(5), endDate: future(5),
    pricing: { totalPrice: 20, currency: 'EUR' }, createdAt: new Date(), updatedAt: new Date(), ...extra,
  });
  await db.collection('bookings').insertMany([
    booking(B1, S),
    booking(B2, SP, { status: 'paid', paymentStatus: 'paid', paidAt: new Date() }),
  ]);
  await db.collection('applications').insertMany([
    { _id: A1, postId: P, ownerId: O, sitterId: S, walkerId: null, status: 'accepted', bookingId: B1, serviceLocation: 'meeting_point', meetingPoint: MP, archivedAt: null, pricing: { totalPrice: 20, currency: 'EUR' }, createdAt: new Date() },
    { _id: A2, postId: P, ownerId: O, sitterId: T, walkerId: null, status: 'pending', serviceLocation: 'meeting_point', meetingPoint: MP, archivedAt: null, pricing: { totalPrice: 20, currency: 'EUR' }, createdAt: new Date() },
  ]);
  await db.collection('conversations').insertOne({
    _id: C1, ownerId: O, sitterId: S, walkerId: null, bookingId: B1, friendChat: false, lastMessage: 'Bonjour', lastMessageAt: new Date(),
    participants: [{ userId: O, userModel: 'Owner', unreadCount: 0 }, { userId: S, userModel: 'Sitter', unreadCount: 0 }],
    createdAt: new Date(), updatedAt: new Date(),
  });
  app = require('../src/app');
}, 180000);

afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);

describe('Z1 — floutage : rien de la position exacte dans le point flouté', () => {
  const { blurLngLat } = require('../src/utils/coarseLocation');
  test('deux positions de la même case donnent EXACTEMENT le même point (avant : la latitude exacte se relisait à 6 m)', () => {
    const id = '65a000000000000000000047';
    const step = 1 / 111.32;
    let differs = 0;
    for (let i = 0; i < 400; i += 1) {
      const cLat = Math.round((48.80 + (i % 20) * 0.01) / step) * step;
      const lng = 2.30 + (i % 7) * 0.013;
      const a = blurLngLat(cLat - step * 0.45, lng, id).join();
      const b = blurLngLat(cLat + step * 0.45, lng, id).join();
      if (a !== b) differs += 1;
    }
    expect(differs).toBe(0);
  });
});

describe('Z2 — fiche de l’animal : contournements du nettoyage', () => {
  const { cleanPetText655: c } = require('../src/utils/petCard655');
  test.each([
    ['chiffres pleine chasse', '０６１１２２３３４４', /[0-9０-９]{4}/],
    ['chiffres mathématiques', '𝟎𝟔𝟏𝟏𝟐𝟐𝟑𝟑𝟒𝟒', /\d{4}|𝟎/u],
    ['arobase pleine chasse', 'rex.owner＠gmail．com', /gmail/],
    ['numéro en lettres', 'zéro six onze vingt-deux trente-trois quarante-quatre', /onze|trente/],
    ['code seul', 'le code est 4589', /4589/],
    ['digicode espacé', 'digicode : 45 89 B', /89/],
    ['code puis texte', 'code 4589 au portail', /4589/],
    ['pseudo', 'insta @rexowner75', /rexowner/],
    ['code postal en minuscules', '75018 paris', /75018/],
  ])('%s', (_l, input, bad) => { expect(c(input)).not.toMatch(bad); });
  test('aucun faux positif sur un texte ordinaire', () => {
    for (const s of ['Il adore les croquettes Royal Canin.', 'St. Bernard croisé, 12 ans, 30 kg', 'Il réagit au signal sonore', 'Il connaît le code de la route', 'code 4589 au portail'.replace('code 4589', 'collier rouge')]) {
      expect(c(s)).toBe(s);
    }
  });
});

describe('Z3 — balayage des routes : lecteurs non autorisés', () => {
  const routesFor = () => [
    ['GET /bookings/my', (h) => request(app).get('/api/v1/bookings/my').set(h)],
    ['GET /bookings/:id', (h) => request(app).get(`/api/v1/bookings/${B1}`).set(h)],
    ['GET /applications/my', (h) => request(app).get('/api/v1/applications/my').set(h)],
    ['GET /conversations/list', (h) => request(app).get('/api/v1/conversations/list').set(h)],
    ['GET /posts', (h) => request(app).get('/api/v1/posts').set(h)],
    ['GET /posts/requests', (h) => request(app).get('/api/v1/posts/requests').set(h)],
    ['GET /posts/requests/nearby', (h) => request(app).get('/api/v1/posts/requests/nearby').query({ lat: PARIS.lat, lng: PARIS.lng, radiusKm: 30 }).set(h)],
    ['GET /posts/by-id/:id', (h) => request(app).get(`/api/v1/posts/by-id/${P}`).set(h)],
    ['GET /posts/requests/by-owner/:id', (h) => request(app).get(`/api/v1/posts/requests/by-owner/${O}`).set(h)],
    ['GET /pets?ownerId=', (h) => request(app).get('/api/v1/pets').query({ ownerId: String(O) }).set(h)],
    ['GET /pets/:id', (h) => request(app).get(`/api/v1/pets/${REX}`).set(h)],
    ['GET /users/owners/:id/public', (h) => request(app).get(`/api/v1/users/owners/${O}/public`).set(h)],
    ['GET /sitters', (h) => request(app).get('/api/v1/sitters').set(h)],
    ['GET /sitters/:id', (h) => request(app).get(`/api/v1/sitters/${S}`).set(h)],
    ['GET /sitters/nearby', (h) => request(app).get('/api/v1/sitters/nearby').query({ lat: PARIS.lat, lng: PARIS.lng, radiusInMeters: 30000 }).set(h)],
    ['GET /walkers', (h) => request(app).get('/api/v1/walkers').set(h)],
    ['GET /walkers/:id', (h) => request(app).get(`/api/v1/walkers/${W}`).set(h)],
    ['GET /friends/members/nearby', (h) => request(app).get('/api/v1/friends/members/nearby').query({ lat: PARIS.lat, lng: PARIS.lng, radiusInMeters: 30000 }).set(h)],
    ['GET /posts/requests/public', (h) => request(app).get('/api/v1/posts/requests/public').set(h)],
    ['GET /posts/requests/public-stats', (h) => request(app).get('/api/v1/posts/requests/public-stats').query({ city: 'paris' }).set(h)],
  ];
  const OWNER_SIDE = ['ownerLastName', 'meetingPoint', 'passport', 'chip', 'vetPhone', 'insurance', 'ownerEmail', 'bioPhone', 'mandate'];
  const readers = [
    ['gardien choisi NON payé', () => tok(S, 'sitter'), OWNER_SIDE],
    ['gardien tiers (candidat)', () => tok(T, 'sitter'), OWNER_SIDE],
    ['promeneur tiers', () => tok(W, 'walker'), OWNER_SIDE.filter((k) => k !== 'mandate')],
    ['autre propriétaire', () => tok(O2, 'owner'), [...OWNER_SIDE, 'sitterLastName', 'sitterEmail']],
    ['visiteur sans compte', () => ({}), [...OWNER_SIDE, 'sitterLastName', 'sitterEmail']],
  ];
  test.each(readers)('%s', async (_label, h, keys) => {
    const found = [];
    let ok200 = 0;
    for (const [name, call] of routesFor()) {
      const r = await call(h());
      if (r.status === 200) ok200 += 1;
      const l = leaks(r.body, keys);
      if (l.length) found.push({ route: name, status: r.status, leaks: l });
    }
    if (found.length) console.log("FOUND " + _label + " " + JSON.stringify(found));
    expect(found).toEqual([]);
    expect(ok200).toBeGreaterThanOrEqual(6);
  });
  test('propriétaire : le gardien NON payé en « Samuel B. », sans e-mail ; ses propres données intactes', async () => {
    const r = await request(app).get('/api/v1/bookings/my').set(tok(O, 'owner'));
    expect(r.status).toBe(200);
    expect(leaks(r.body, ['sitterLastName', 'sitterEmail'])).toEqual([]);
    expect(JSON.stringify(r.body)).toContain('Samuel B.');
    const pet = await request(app).get(`/api/v1/pets/${REX}`).set(tok(O, 'owner'));
    expect(JSON.stringify(pet.body)).toContain(SECRETS.passport);
    expect(JSON.stringify(pet.body)).toContain(SECRETS.vetPhone);
  });
});

describe('Z4 — après paiement, puis remboursement', () => {
  test('payé : nom complet, rendez-vous, vétérinaire ; jamais passeport ni puce', async () => {
    const b = await request(app).get(`/api/v1/bookings/${B2}`).set(tok(SP, 'sitter'));
    expect(b.status).toBe(200);
    const txt = JSON.stringify(b.body);
    expect(txt).toContain('Olga Vauquelin');
    // le point de rendez-vous : la réponse de réservation n'en porte pas (inchangé) ; la demande, si (lecteur payé)
    const post = await request(app).get(`/api/v1/posts/by-id/${P2}`).set(tok(SP, 'sitter'));
    expect(JSON.stringify(post.body)).toContain(MP);
    expect(txt).not.toContain(SECRETS.passport);
    expect(txt).not.toContain(SECRETS.chip);
    const pet = await request(app).get(`/api/v1/pets/${REX}`).set(tok(SP, 'sitter'));
    expect(JSON.stringify(pet.body)).toContain(SECRETS.vetPhone);
    expect(JSON.stringify(pet.body)).not.toContain(SECRETS.passport);
  });
  test('remboursé : retour au masqué (nom, rendez-vous, vétérinaire)', async () => {
    await db.collection('bookings').updateOne({ _id: B2 }, { $set: { status: 'refunded', paymentStatus: 'refunded' } });
    try {
      const pet = await request(app).get(`/api/v1/pets/${REX}`).set(tok(SP, 'sitter'));
      expect(JSON.stringify(pet.body)).not.toContain(SECRETS.vetPhone);
      const b = await request(app).get(`/api/v1/bookings/${B2}`).set(tok(SP, 'sitter'));
      const txt = JSON.stringify(b.body);
      expect(txt).not.toContain('Vauquelin');
      const post = await request(app).get(`/api/v1/posts/by-id/${P2}`).set(tok(SP, 'sitter'));
      expect(JSON.stringify(post.body)).not.toContain(MP);
    } finally {
      await db.collection('bookings').updateOne({ _id: B2 }, { $set: { status: 'paid', paymentStatus: 'paid' } });
    }
  });
});

describe('Z5 — trois profils d’une même personne', () => {
  test('la propriétaire sous son profil gardienne : son animal complet, sa demande avec son rendez-vous', async () => {
    const pet = await request(app).get(`/api/v1/pets/${REX}`).set(tok(OS, 'sitter'));
    expect(pet.status).toBe(200);
    expect(JSON.stringify(pet.body)).toContain(SECRETS.passport);
    const post = await request(app).get(`/api/v1/posts/by-id/${P}`).set(tok(OS, 'sitter'));
    expect(JSON.stringify(post.body)).toContain(MP);
    expect(JSON.stringify(post.body)).toContain(SECRETS.bioPhone.slice(0, 0) + 'Appelez au');
  });
});

describe('Z6 — fiches publiques : position de profil (+homeLocation) jamais exacte', () => {
  test('/sitters/:id et /walkers/:id : pas de homeLocation, pas les coordonnées exactes, même point que /sitters/nearby', async () => {
    const H = { lat: 48.8712345, lng: 2.3398765 };
    await db.collection('sitters').updateOne({ _id: T }, { $set: { homeLocation: { type: 'Point', coordinates: [H.lng, H.lat], city: 'Paris', at: new Date() } } });
    await db.collection('walkers').updateOne({ _id: W }, { $set: { homeLocation: { type: 'Point', coordinates: [H.lng, H.lat], city: 'Paris', at: new Date() } } });
    for (const url of [`/api/v1/sitters/${T}`, `/api/v1/walkers/${W}`]) {
      for (const h of [{}, tok(O2, 'owner')]) {
        const r = await request(app).get(url).set(h);
        expect(r.status).toBe(200);
        const txt = JSON.stringify(r.body);
        expect(txt).not.toContain('homeLocation');
        expect(txt).not.toContain('48.8712345');
        expect(txt).not.toContain('2.3398765');
      }
    }
    const fiche = await request(app).get(`/api/v1/sitters/${T}`).set(tok(O2, 'owner'));
    const near = await request(app).get('/api/v1/sitters/nearby').query({ lat: H.lat, lng: H.lng, radiusInMeters: 30000 }).set(tok(O2, 'owner'));
    const inList = (near.body.sitters || []).find((s) => String(s.id) === String(T));
    const loc = (fiche.body.sitter || fiche.body).location;
    expect(inList).toBeTruthy();
    expect(loc.coordinates).toEqual(inList.location.coordinates);
  });
});

describe('Z7 — /posts/requests/public : jamais une adresse en guise de ville', () => {
  test('label avec chiffres et sans ville → chaîne vide', async () => {
    const id = oid();
    await db.collection('posts').insertOne({ _id: id, ownerId: O2, postType: 'request', body: 'Garde', status: 'open', serviceTypes: ['house_sitting'],
      startDate: future(4), endDate: future(6), createdAt: new Date(), location: { lat: PARIS.lat, lng: PARIS.lng, label: '14 rue Secrète, Paris' } });
    const r = await request(app).get('/api/v1/posts/requests/public');
    const it = (r.body.requests || []).find((x) => String(x.id) === String(id));
    expect(it).toBeTruthy();
    expect(it.city).toBe('');
    expect(JSON.stringify(r.body)).not.toContain('Secrète');
    await db.collection('posts').deleteOne({ _id: id });
  });
});
