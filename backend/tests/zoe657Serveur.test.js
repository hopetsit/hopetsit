// ZOE (07/12/2026) — CONTRÔLE INDÉPENDANT DU LOT SERVEUR 657, avant publication.
// 1. Mémoire de requête et lectures groupées : la réponse doit rester LA MÊME, au champ près, pour des lecteurs et des
//    états que le test du lot ne couvrait pas : personne à TROIS profils (payée sur un profil, lue sur un autre), staff
//    reconnu par e-mail seulement, abonnement PAYÉ contre abonnement OFFERT, payée par un AUTRE propriétaire, paire
//    bloquée, e-mail ancien en majuscules, ancien identifiant (oldId) écrit en texte. Puis les mêmes appels lancés
//    TOUS EN MÊME TEMPS (mémoire allumée) contre les réponses une par une (mémoire éteinte).
// 2. La mémoire se ferme à la fin de la réponse (une tâche lancée pendant une lecture ne garde rien).
// 3. Limite de débit : la lecture « payment-status » reste sensible même écrite en MAJUSCULES.
// 4. Vidéos : emplacement hors du dossier signé, stockage coupé, nettoyage hors dossier.
// 5. Photos mortes : le serveur n'interroge que le stockage des photos (liste d'hôtes), port standard.
// 6. Temps de réponse : la route est rangée sous son gabarit (jamais un nom tiré de l'adresse).
// 7. Journal : un vrai secret en minuscules ne passe pas pour une clé de texte.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
process.env.CONTACTS_FREE_UNTIL_USERS = '5';
process.env.STAFF_EMAILS = 'staffmail@zoe657.test';
// Les lectures de ce test ne doivent pas buter sur le plafond de 90 / minute (sujet de la partie 3 seulement).
process.env.READ_LIMIT_657_MAX = '100000';

jest.mock('../src/config/firebaseAdmin', () => ({
  messaging: () => ({ sendEachForMulticast: jest.fn(async (m) => ({ successCount: m.tokens.length, failureCount: 0, responses: [] })) }),
}));
jest.mock('../src/services/emailService', () => {
  const actual = jest.requireActual('../src/services/emailService');
  return { ...actual, sendEmail: jest.fn(async () => ({ messageId: 'capté' })) };
});

const EventEmitter = require('events');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let app;
const oid = () => new mongoose.Types.ObjectId();
const tok = (id, role) => `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET, { expiresIn: '1h' })}`;
const now = new Date();
const day = 86400000;

// Personnes
const O = oid(); const O2 = oid(); const OMAIL = oid(); const OPAID = oid(); const OGIFT = oid();
const TO = oid(); const TS = oid(); const TW = oid(); // une personne, trois profils (même e-mail)
const S2 = oid(); const S3 = oid();
const SMA = oid(); const WMA = oid(); // une personne : gardien « max@… », promeneur ancien écrit « Max@… »
const OLX = oid(); const SLA = oid(); const WLA = oid(); // une personne reliée par l'ancien identifiant
const WODD = oid(); // ancien identifiant d'un type inattendu (nombre)
const pets = {}; const bookingOf = {}; const partiesOf = {};

const user = (id, name, email, i, extra = {}) => ({
  _id: id, oldId: id, name, email, status: 'active', verified: true, mobile: `07000000${String(i).padStart(2, '0')}`,
  address: `${i} rue Cachée, Paris`, city: 'Paris', country: 'FR', currency: 'EUR', avatar: { url: `https://img.test/z${i}.jpg`, publicId: `z${i}` },
  location: { type: 'Point', coordinates: [2.3 + i / 1000, 48.85], city: 'Paris', lat: 48.85, lng: 2.3 + i / 1000 }, rating: 4.4, reviewsCount: 3,
  hourlyRate: 12, dailyRate: 40, createdAt: now, updatedAt: now, ...extra,
});

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  app = require('../src/app');
  const db = mongoose.connection.db;
  await db.collection('owners').insertMany([
    user(O, 'Camille Durand', 'o@zoe657.test', 1), user(O2, 'Oscar Autre', 'o2@zoe657.test', 2),
    user(OMAIL, 'Mila Mail', 'staffmail@zoe657.test', 3), user(OPAID, 'Paul Payant', 'paid@zoe657.test', 4), user(OGIFT, 'Gina Cadeau', 'gift@zoe657.test', 5),
    user(TO, 'Tina Trois', 'trio@zoe657.test', 6),
    user(OLX, 'Lou Ancien', 'lou.owner@zoe657.test', 7),
    ...Array.from({ length: 6 }, (_, i) => ({ name: `Foule ${i}`, email: `foule${i}@zoe657.test`, status: 'active', createdAt: now, updatedAt: now })),
  ]);
  await db.collection('sitters').insertMany([
    user(TS, 'Tina Trois', 'trio@zoe657.test', 6), user(S2, 'Sarah Martin', 's2@zoe657.test', 8), user(S3, 'Simon Petit', 's3@zoe657.test', 9),
    user(SMA, 'Max Legrand', 'max@zoe657.test', 10),
    // Ancien compte : l'identifiant commun est écrit en TEXTE (la requête d'origine le convertit et retrouve les autres).
    user(SLA, 'Lou Ancien', 'lou.sitter@zoe657.test', 11, { oldId: String(OLX) }),
  ]);
  await db.collection('walkers').insertMany([
    user(TW, 'Tina Trois', 'trio@zoe657.test', 6),
    // Ancien compte : e-mail écrit en majuscules (la requête d'origine le passe en minuscules et trouve le gardien).
    user(WMA, 'Max Legrand', 'Max@Zoe657.test', 10),
    user(WLA, 'Lou Ancien', 'lou.walker@zoe657.test', 12, { oldId: OLX }),
    user(WODD, 'Odile Bizarre', 'odile@zoe657.test', 13, { oldId: 42 }),
  ]);
  await db.collection('usersubscriptions').insertMany([
    { userId: OPAID, userModel: 'Owner', status: 'active', currentPeriodEnd: new Date(now.getTime() + 20 * day), payments: [{ _id: oid(), paymentProvider: 'airwallex', amount: 9.99, periodEnd: new Date(now.getTime() + 20 * day), paidAt: now }], history: [], createdAt: now, updatedAt: now },
    { userId: OGIFT, userModel: 'Owner', status: 'active', currentPeriodEnd: new Date(now.getTime() + 20 * day), history: [{ _id: oid(), paymentProvider: 'admin_gift', expiresAt: new Date(now.getTime() + 20 * day), activatedAt: now }], payments: [], createdAt: now, updatedAt: now },
  ]);
  await db.collection('blocks').insertOne({ blockerId: O, blockerModel: 'Owner', blockedId: S2, blockedModel: 'Sitter', createdAt: now });

  const pet = (ownerId, i) => ({
    _id: oid(), ownerId, petName: `Pilou${i}`, breed: 'Beagle', category: 'dog', weight: '12', colour: 'roux', vaccination: 'à jour',
    bio: 'Appelez le 06 12 34 56 78.', passportNumber: `FR${i}99`, chipNumber: `25026800000000${i}`,
    regularVet: { name: 'Dr Véto', phone: '0140000000', address: '1 rue Véto' }, emergencyVet: { name: 'Urg', phone: '0150000000', address: '2 rue' },
    healthInsurance: { name: 'Assur', number: 'N1' }, avatar: { url: `https://img.test/pet${i}.jpg`, publicId: `pet${i}` },
    videos: [{ _id: oid(), url: `https://img.test/v${i}.mp4`, publicId: `v${i}`, uploadedAt: now }], createdAt: now, updatedAt: now, // _id posé : sinon refabriqué à chaque lecture
  });
  [O, O2, OMAIL, OPAID, OGIFT, TO, OLX].forEach((id, i) => { pets[String(id)] = pet(id, i + 1); });
  await db.collection('pets').insertMany(Object.values(pets));

  const bookings = []; let n = 0;
  const mk = (key, ownerId, sitterId, walkerId, status, paymentStatus) => {
    n += 1;
    const start = new Date(now.getTime() + (n % 2 ? 4 : -4) * day + n * 3600000);
    const b = {
      _id: oid(), ownerId, sitterId: sitterId || null, walkerId: walkerId || null, petIds: [pets[String(ownerId)]._id], status, paymentStatus,
      description: `Garde ${n}, appelez le 06 55 44 33 ${String(10 + n)}`, date: start, startDate: start, endDate: new Date(start.getTime() + day),
      timeSlot: '10:00', serviceType: walkerId ? 'dog_walking' : 'pet_sitting', duration: 60,
      pricing: { basePrice: 30, totalPrice: 36, commission: 6, netPayout: 30, currency: 'EUR', addOns: [] }, handover: {},
      ...(status === 'paid' || paymentStatus === 'paid' ? { paidAt: now } : {}),
      createdAt: new Date(now.getTime() - n * 3600000), updatedAt: new Date(now.getTime() - n * 60000),
    };
    bookings.push(b); bookingOf[key] = String(b._id);
    partiesOf[String(b._id)] = [ownerId, sitterId, walkerId].filter(Boolean).map(String);
    return b;
  };
  mk('O-TW-paid', O, null, TW, 'paid', 'paid');
  mk('O-TS-agreed', O, TS, null, 'agreed', 'pending');
  mk('O-TS-cancel', O, TS, null, 'cancelled', 'cancelled');
  mk('O2-S3-paid', O2, S3, null, 'paid', 'paid');
  mk('O-S3-agreed', O, S3, null, 'agreed', 'pending');
  mk('OMAIL-S2', OMAIL, S2, null, 'agreed', 'pending');
  mk('OPAID-S2', OPAID, S2, null, 'agreed', 'pending');
  mk('OGIFT-S2', OGIFT, S2, null, 'agreed', 'pending');
  mk('TO-S2', TO, S2, null, 'accepted', 'pending');
  mk('O-SMA-paid', O, SMA, null, 'completed', 'paid');
  mk('O-WMA-agreed', O, null, WMA, 'agreed', 'pending');
  mk('O-WLA-paid', O, null, WLA, 'paid', 'paid');
  mk('O-SLA-agreed', O, SLA, null, 'agreed', 'pending');
  mk('O-S2-blocked', O, S2, null, 'accepted', 'pending');
  mk('O-WODD-agreed', O, null, WODD, 'agreed', 'pending');
  await db.collection('bookings').insertMany(bookings);

  const posts = []; const apps = [];
  bookings.forEach((b, i) => {
    const post = { _id: oid(), ownerId: b.ownerId, postType: 'request', status: 'open', hidden: false, body: `Demande ${i}, tel 06 10 20 30 ${String(40 + i)}`,
      serviceTypes: [b.serviceType], petIds: b.petIds, location: { city: 'Paris', lat: 48.85, lng: 2.35, type: 'Point', coordinates: [2.35, 48.85] },
      startDate: new Date(now.getTime() + 3 * day), endDate: new Date(now.getTime() + 4 * day), reservedBy: { bookingId: null },
      images: [], videos: [], likes: [], comments: [], createdAt: b.createdAt, updatedAt: b.updatedAt };
    posts.push(post);
    apps.push({ _id: oid(), ownerId: b.ownerId, sitterId: b.sitterId, walkerId: b.walkerId, postId: post._id, petIds: b.petIds,
      status: i % 3 ? 'pending' : 'accepted', bookingId: i % 3 ? null : b._id, description: `Candidature ${i}, écrivez à cand${i}@exemple.fr`,
      serviceType: b.serviceType, serviceDate: post.startDate, startDate: post.startDate, endDate: post.endDate, pricing: b.pricing, createdAt: b.createdAt, updatedAt: b.updatedAt });
  });
  await db.collection('posts').insertMany(posts);
  await db.collection('applications').insertMany(apps);
  const convs = [[O, TS, null], [O, S3, null], [O, S2, null], [O, null, WMA], [O, SLA, null], [OMAIL, S2, null], [OPAID, S2, null], [OGIFT, S2, null], [TO, S2, null], [O, null, TW]]
    .map(([o, s, w], i) => ({ _id: oid(), ownerId: o, sitterId: s, walkerId: w, lastMessage: `Message ${i}`, lastMessageAt: new Date(now.getTime() - i * 60000),
      ownerUnreadCount: i % 2, sitterUnreadCount: 0, clearedFor: [], mergedInto: null, createdAt: now, updatedAt: new Date(now.getTime() - i * 60000) }));
  await db.collection('conversations').insertMany(convs);
}, 180000);
afterAll(async () => { delete process.env.PERF_657; await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);

/** Valeurs refabriquées à chaque lecture par le schéma (même liste que le test du lot, tests/perf657) : retirées. */
function stable(node, key) {
  if (Array.isArray(node)) return node.map((x) => stable(x, key));
  if (node && typeof node === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(node)) {
      if (k === 'uploadedAt' && node.url === '') continue;
      if (k === '_id' && key === 'addOns') continue;
      out[k] = stable(v, Array.isArray(v) ? k : (key === 'addOns' ? 'addOns' : k));
    }
    return out;
  }
  return node;
}
// 23/12 (ZOE) — un serveur par appel, écouté sur 127.0.0.1 PRÉCISÉMENT. request(app) écoute sur « toutes les adresses » : quand le
// port reçu était déjà pris sur 127.0.0.1 par un autre programme du Mac (l'app Claude en ouvre), c'est LUI qui répondait
// (404 sans JSON) et ce fichier tombait environ une fois sur quatre. Un par appel, et non un seul pour tous : les appels
// lancés tous en même temps dépassent la file d'attente d'un seul serveur (128 connexions sur macOS).
const get = async (path, headers) => {
  const s = require('http').createServer(app);
  await new Promise((ok, ko) => { s.once('error', ko); s.listen(0, '127.0.0.1', ok); });
  try { return await request(s).get(path).set(headers); } finally { await new Promise((ok) => { s.close(ok); s.closeAllConnections(); }); }
};
let ipN = 0;
const call = async (path, id, role) => {
  ipN += 1;
  const r = await get(`/api/v1${path}`, { Authorization: tok(id, role), 'X-Forwarded-For': `10.${(ipN >> 16) & 255}.${(ipN >> 8) & 255}.${ipN & 255}` });
  return { status: r.status, body: stable(r.body) };
};
const mode = (m) => { if (m === 'off') process.env.PERF_657 = 'off'; else delete process.env.PERF_657; };

const READERS = [
  ['propriétaire : payé chez le promeneur d’une personne à 3 profils, à payer chez son profil gardien', O, 'owner'],
  ['staff reconnu par e-mail seulement', OMAIL, 'owner'],
  ['abonnement PAYÉ', OPAID, 'owner'],
  ['abonnement OFFERT', OGIFT, 'owner'],
  ['personne à 3 profils — profil gardien (payé sur le profil promeneur)', TS, 'sitter'],
  ['personne à 3 profils — profil promeneur', TW, 'walker'],
  ['personne à 3 profils — profil propriétaire', TO, 'owner'],
  ['gardien payé par un AUTRE propriétaire', S3, 'sitter'],
  ['gardien bloqué par le propriétaire', S2, 'sitter'],
  ['promeneur ancien compte, e-mail en majuscules', WMA, 'walker'],
  ['gardien ancien compte, oldId écrit en texte', SLA, 'sitter'],
  ['promeneur, oldId d’un type inattendu', WODD, 'walker'],
];
const routesFor = (id) => {
  const list = ['/bookings/my', '/bookings/my?limit=2', '/applications/my', '/conversations/list', '/users/me/profile', '/users/me/benefits',
    '/notifications/my', '/subscriptions/status', '/chat-addon/status', '/map-boost/status', '/posts/requests', '/friends/members/world',
    `/pets/${pets[String(O)]._id}`, `/pets/${pets[String(OMAIL)]._id}`];
  for (const [bid, parties] of Object.entries(partiesOf)) if (parties.includes(String(id))) list.push(`/bookings/${bid}`);
  return list;
};

describe('1 — même réponse mémoire éteinte / allumée, états que le test du lot ne couvrait pas', () => {
  test.each(READERS)('%s', async (_, id, role) => {
    let checked = 0;
    for (const path of routesFor(id)) {
      mode('off');
      // eslint-disable-next-line no-await-in-loop
      const off = await call(path, id, role);
      mode('on');
      // eslint-disable-next-line no-await-in-loop
      const on = await call(path, id, role);
      mode('off');
      // eslint-disable-next-line no-await-in-loop
      const off2 = await call(path, id, role);
      expect({ path, status: off2.status, body: off2.body }).toEqual({ path, status: off.status, body: off.body }); // la réponse ne dépend pas de l'instant
      expect({ path, status: on.status, body: on.body }).toEqual({ path, status: off.status, body: off.body });
      if (off.status === 200) checked += 1;
    }
    mode('on');
    expect(checked).toBeGreaterThanOrEqual(8);
  }, 120000);

  test('les états sont bien exercés (nom complet / « Prénom X. », contacts ouverts / fermés)', async () => {
    mode('on');
    const one = async (id, role, key) => (await call('/bookings/my', id, role)).body.bookings.find((b) => b.id === bookingOf[key]);
    // Payé chez le PROMENEUR de la même personne : nom complet et téléphone sur la réservation de son profil GARDIEN.
    expect((await one(TS, 'sitter', 'O-TS-agreed')).otherParty).toMatchObject({ name: 'Camille Durand', phone: '0700000001' });
    // Payé par un AUTRE propriétaire : rien d'ouvert avec celui-ci.
    expect((await one(S3, 'sitter', 'O-S3-agreed')).otherParty).toMatchObject({ name: 'Camille D.', phone: '' });
    // Staff reconnu par e-mail : il voit tout.
    expect((await one(OMAIL, 'owner', 'OMAIL-S2')).otherParty).toMatchObject({ name: 'Sarah Martin', phone: '0700000008' });
    // Abonnement payé : contacts ouverts ; abonnement offert : fermés.
    expect((await one(OPAID, 'owner', 'OPAID-S2')).otherParty.phone).toBe('0700000008');
    expect((await one(OGIFT, 'owner', 'OGIFT-S2')).otherParty.phone).toBe('');
    // Ancien compte, e-mail en majuscules : relié à son profil gardien, payé avec ce propriétaire.
    expect((await one(WMA, 'walker', 'O-WMA-agreed')).otherParty).toMatchObject({ name: 'Camille Durand', phone: '0700000001' });
    // Ancien compte, oldId écrit en texte : relié au profil promeneur, payé avec ce propriétaire.
    expect((await one(SLA, 'sitter', 'O-SLA-agreed')).otherParty).toMatchObject({ name: 'Camille Durand', phone: '0700000001' });
    // Fiche de l'animal : gardien sans réservation payée → ni vétérinaire, ni puce, ni passeport.
    const petS3 = JSON.stringify((await call(`/pets/${pets[String(O)]._id}`, S3, 'sitter')).body);
    expect(petS3).not.toMatch(/0140000000|250268000000001|FR199/);
    // Payé (autre profil de la même personne) : vétérinaire visible, jamais la puce.
    const petTS = JSON.stringify((await call(`/pets/${pets[String(O)]._id}`, TS, 'sitter')).body);
    expect(petTS).toMatch(/0140000000/);
    expect(petTS).not.toMatch(/250268000000001/);
  }, 60000);

  test('les mêmes appels lancés TOUS EN MÊME TEMPS (mémoire allumée) = les réponses une par une (mémoire éteinte)', async () => {
    const jobs = [];
    for (const [, id, role] of READERS) for (const path of routesFor(id)) jobs.push({ id, role, path });
    mode('off');
    const ref = [];
    for (const j of jobs) ref.push(await call(j.path, j.id, j.role)); // eslint-disable-line no-await-in-loop
    mode('on');
    for (let round = 0; round < 2; round += 1) {
      // eslint-disable-next-line no-await-in-loop
      const got = await Promise.all(jobs.map((j) => call(j.path, j.id, j.role)));
      got.forEach((g, i) => expect({ who: String(jobs[i].id), path: jobs[i].path, ...g }).toEqual({ who: String(jobs[i].id), path: jobs[i].path, ...ref[i] }));
    }
    expect(jobs.length).toBeGreaterThan(150);
  }, 180000);
});

describe('1 bis — groupe d’identité posé en lot = groupe de la requête d’origine (au profil près)', () => {
  const groups = async (ids, on) => {
    const rm = require('../src/utils/requestMemo657');
    const ig = require('../src/utils/identityGroup');
    const out = {};
    if (!on) {
      process.env.PERF_657 = 'off';
      for (const id of ids) { const g = await ig.identityGroup(id); out[id] = { ids: g.ids.slice().sort(), failed: g.failed }; } // eslint-disable-line no-await-in-loop
      delete process.env.PERF_657;
      return out;
    }
    delete process.env.PERF_657;
    const seeded = [];
    await new Promise((resolve, reject) => rm.requestMemoMiddleware657({ method: 'GET' }, new EventEmitter(), async () => {
      try {
        await rm.primeIdentityGroups657(ids);
        for (const id of ids) seeded.push(rm.has657(`ig:${id}`));
        for (const id of ids) { const g = await ig.identityGroup(id); out[id] = { ids: g.ids.slice().sort(), failed: g.failed }; } // eslint-disable-line no-await-in-loop
        resolve();
      } catch (e) { reject(e); }
    }));
    return { out, seeded };
  };
  test('e-mail ancien en majuscules, oldId en texte, 3 profils, personne inconnue : groupes posés en lot ET identiques', async () => {
    const ids = [O, TS, TW, TO, WMA, SMA, SLA, WLA, OLX, S2, oid()].map(String);
    const ref = await groups(ids, false);
    const { out, seeded } = await groups(ids, true);
    expect(seeded.every(Boolean)).toBe(true); // le lot a bien servi (sinon on ne comparerait que l'ancien chemin)
    expect(out).toEqual(ref);
    // Les cas difficiles sont bien reliés par la requête d'origine (sinon le test ne prouverait rien).
    expect(ref[String(WMA)].ids).toEqual([String(SMA), String(WMA)].sort());
    expect(ref[String(SLA)].ids).toEqual([String(OLX), String(WLA), String(SLA)].sort());
    expect(ref[String(TS)].ids).toEqual([String(TO), String(TS), String(TW)].sort());
  });
  test('oldId d’un type inattendu dans le lot : ni plantage ni écart (cette personne est lue normalement)', async () => {
    const ids = [O, WMA, SLA, WODD].map(String);
    const ref = await groups(ids, false);
    const { out, seeded } = await groups(ids, true);
    expect(out).toEqual(ref);
    expect(ref[String(WODD)]).toEqual({ ids: [String(WODD)], failed: true }); // la requête d'origine échoue sur ce profil
    expect(seeded[3]).toBe(false);
  });
});

describe('2 — la mémoire d’une lecture se ferme avec la réponse', () => {
  test('une tâche lancée pendant la lecture et exécutée après la réponse relit la base', async () => {
    const rm = require('../src/utils/requestMemo657');
    const res = new EventEmitter();
    let during = null; let after = null; let calls = 0;
    await new Promise((resolve) => rm.requestMemoMiddleware657({ method: 'GET' }, res, async () => {
      await rm.memo657('k', async () => { calls += 1; });
      await rm.memo657('k', async () => { calls += 1; }); // même lecture : gardée
      during = rm.active657();
      setTimeout(async () => {
        after = rm.active657();
        await rm.memo657('k', async () => { calls += 1; });
        resolve();
      }, 5);
      res.emit('finish');
    }));
    expect(during).toBe(true);
    expect(after).toBe(false);
    expect(calls).toBe(2);
  });
});

describe('3 — limite de débit : la lecture qui interroge le prestataire de paiement reste sensible, quelle que soit la casse', () => {
  test('Express ignore la casse : « /abc/PAYMENT-STATUS » atteint bien la route « /:id/payment-status »', async () => {
    const express = require('express');
    const seen = [];
    const r = express.Router();
    r.get('/:id/payment-status', (req, res) => { seen.push(req.path); res.json({ ok: true }); });
    const a = express();
    a.use('/b', r);
    const res = await request(a).get('/b/abc/PAYMENT-STATUS');
    expect(res.status).toBe(200);
    expect(seen).toEqual(['/abc/PAYMENT-STATUS']);
  });
  test('vraie application : 21 appels de /bookings/:id/Payment-Status depuis la même adresse → le 21e est refusé (compteur sensible)', async () => {
    const id = bookingOf['O-TS-agreed'];
    const statuses = [];
    let last = null;
    for (let i = 0; i < 21; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      last = await get(`/api/v1/bookings/${id}/Payment-Status`, { Authorization: tok(O, 'owner'), 'X-Forwarded-For': '203.0.113.77' });
      statuses.push(last.status);
    }
    expect(statuses.slice(0, 20).every((s) => s === 200)).toBe(true);
    expect(statuses[20]).toBe(429);
    expect(last.body).toMatchObject({ error: 'Too many requests', message: 'Too many requests on sensitive endpoint. Slow down.' });
  }, 60000);
});

describe('4 — vidéos en envoi direct : emplacement et stockage coupé', () => {
  const svc = require('../src/services/petVideoDirect657');
  test('un jeton (même signé par le serveur) qui vise un autre dossier, un autre animal ou contient « .. » est refusé', async () => {
    const pet = pets[String(O)];
    const folder = svc.folderFor(pet._id);
    const exp = Date.now() + 60000;
    for (const publicId of [`${folder}/v_../../x`, `${folder}/../v657/v_aa`, `petsinsta/pets/${pets[String(O2)]._id}/v657/v_abcdef0123456789`, `${folder}/w_abc`, 'v_abc', `${folder}/v_a.b`]) {
      const t = svc.makeToken({ petId: pet._id, ownerId: O, publicId, exp });
      // eslint-disable-next-line no-await-in-loop
      await expect(svc.attach({ petId: String(pet._id), ownerId: String(O), uploadToken: t })).rejects.toMatchObject({ status: 400, code: 'INVALID_TOKEN' });
    }
  });
  test('stockage coupé : /attach répond 503 STORAGE_UNAVAILABLE ; le nettoyage ne lève pas et garde la ligne ; le démarrage ne bloque pas', async () => {
    process.env.CLOUDINARY_CLOUD_NAME = 'zoe'; process.env.CLOUDINARY_API_KEY = 'k'; process.env.CLOUDINARY_API_SECRET = 's';
    const cloud = require('cloudinary').v2;
    const spyRes = jest.spyOn(cloud.api, 'resource').mockRejectedValue(Object.assign(new Error('ECONNREFUSED'), { http_code: 0 }));
    const spyDel = jest.spyOn(cloud.uploader, 'destroy').mockRejectedValue(new Error('ECONNREFUSED'));
    try {
      const pet = pets[String(OPAID)];
      svc.resetLimits();
      const s = await svc.sign({ petId: String(pet._id), ownerId: String(OPAID) });
      await expect(svc.attach({ petId: String(pet._id), ownerId: String(OPAID), uploadToken: s.uploadToken })).rejects.toMatchObject({ status: 503, code: 'STORAGE_UNAVAILABLE' });
      const M = require('../src/models/PetVideoUpload657');
      await M.updateOne({ publicId: s.publicId }, { $set: { signedAt: new Date(Date.now() - 3 * 3600000) } });
      const out = await svc.cleanupOrphans657();
      expect(out.errors).toBeGreaterThanOrEqual(1);
      const row = await M.findOne({ publicId: s.publicId }).lean();
      expect(row).toMatchObject({ state: 'signed', stored: true, cleanTries: 1 }); // gardée, reprise au passage suivant
      const t0 = Date.now();
      svc.startCleanupScheduler657();
      svc.stopCleanupScheduler657();
      expect(Date.now() - t0).toBeLessThan(50);
    } finally { spyRes.mockRestore(); spyDel.mockRestore(); }
  });
  test('le nettoyage n’efface JAMAIS hors du dossier v657 d’un animal, même si une trace était fausse', async () => {
    process.env.CLOUDINARY_CLOUD_NAME = 'zoe'; process.env.CLOUDINARY_API_KEY = 'k'; process.env.CLOUDINARY_API_SECRET = 's';
    const cloud = require('cloudinary').v2;
    const destroyed = [];
    const spyDel = jest.spyOn(cloud.uploader, 'destroy').mockImplementation(async (pid) => { destroyed.push(pid); return { result: 'ok' }; });
    try {
      const M = require('../src/models/PetVideoUpload657');
      const old = new Date(Date.now() - 5 * 3600000);
      await M.insertMany([
        { publicId: 'petsinsta/pets/avatar_de_quelqu_un', petId: oid(), ownerId: oid(), state: 'signed', signedAt: old },
        { publicId: `petsinsta/pets/${oid()}/videos/v_0011223344556677`, petId: oid(), ownerId: oid(), state: 'signed', signedAt: old },
        { publicId: `petsinsta/pets/${oid()}/v657/v_0011223344556677`, petId: oid(), ownerId: oid(), state: 'signed', signedAt: old },
      ]);
      await svc.cleanupOrphans657();
      expect(destroyed.length).toBeGreaterThanOrEqual(1);
      expect(destroyed.filter((p) => !/^petsinsta\/pets\/[a-f0-9]{24}\/v657\/v_[a-f0-9]{16}$/.test(p))).toEqual([]);
      const foreign = await M.findOne({ publicId: 'petsinsta/pets/avatar_de_quelqu_un' }).lean();
      expect(foreign.state).toBe('signed'); // mise de côté, pas « nettoyée »
    } finally { spyDel.mockRestore(); }
  });
});

describe('5 — photos mortes : le serveur n’interroge que le stockage des photos', () => {
  const dav = require('../src/services/deadAvatars657');
  test.each([
    ['https://res.cloudinary.com/ddx/image/upload/v1/a.jpg', true],
    ['https://lh3.googleusercontent.com/a/ACg8oc', true],
    ['https://127.0.0.1.nip.io/x.jpg', false],
    ['https://interne.localtest.me/x.jpg', false],
    ['https://res.cloudinary.com:8443/x.jpg', false],
    ['https://user:pass@res.cloudinary.com/x.jpg', false],
    ['http://res.cloudinary.com/x.jpg', false],
    ['https://169.254.169.254/latest', false],
    ['https://[::1]/x', false],
    ['https://metadata.google.internal/x', false],
    ['https://exemple.com/x.jpg', false],
    ['https://res.cloudinary.com.evil.test/x.jpg', false],
  ])('%s → %s', (u, ok) => { expect(dav.checkable(u)).toBe(ok); });
});

describe('6 — temps de réponse : rangés sous le gabarit de la route', () => {
  test('un nom tiré de l’adresse (lien public d’un gardien) ne devient jamais une ligne de la mesure', async () => {
    const perf = require('../src/services/perfStats657');
    perf.reset();
    await get('/api/v1/public/providers/jeanne-dupont-paris', { 'X-Forwarded-For': '198.51.100.9' });
    await get(`/api/v1/bookings/${bookingOf['O-TS-agreed']}`, { Authorization: tok(O, 'owner'), 'X-Forwarded-For': '198.51.100.10' });
    await new Promise((r) => setTimeout(r, 20));
    const keys = perf.snapshot({ limit: 200 }).items.map((x) => x.route);
    expect(keys.join(' ')).not.toMatch(/jeanne|dupont/);
    expect(keys).toEqual(expect.arrayContaining(['GET /public/providers/:slug', 'GET /bookings/:id']));
  });
});

describe('7 — journal : un vrai secret en minuscules n’est pas pris pour une clé de texte', () => {
  const svc = require('../src/services/appLog655');
  test.each([
    'sk_' + 'live_51h3k2j4h5g6f7d8s9a0qwertyuiopasdfghjk', 'shp' + 'at_0a1b2c3d4e5f60718293a4b5c6d7e8f9', 'xox' + 'b_1234567890_abcdefghijklmnopqrstuv',
    'hps_ab12cd34ef56gh78_ij90kl12mn34op56', 'gh' + 'p_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', 'api_key_0123456789abcdef0123456789abcdef',
    'user_3f2a9c1e-7b2d-4c68-9f0a-1b2c3d4e5f60', 'refresh_token_eyjhbgcioijiuzi1niisinr5cci6ikpxvcj9',
  ])('%s → masqué', (secret) => {
    expect(svc.scrub(`erreur ${secret} fin`, 300)).not.toContain(secret);
  });
  test('les clés de texte de l’app restent lisibles', () => {
    for (const k of ['auth_apple_signin_failed_generic', 'login656_bad_credentials', 'signup_failed_generic_message']) {
      expect(svc.scrub(`a / ${k}`, 300)).toContain(k);
    }
  });
});
