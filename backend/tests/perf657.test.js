// 657 (07/12/2026) — VITESSE DES ROUTES DU DÉMARRAGE : la réponse doit rester LA MÊME, au champ près.
// Chaque route est appelée deux fois sur le même jeu de données : mémoire de requête éteinte (PERF_657=off,
// comportement de la 656) puis allumée ; les deux JSON sont comparés en entier. Jeu varié : payée, à payer,
// annulée, terminée, en attente ; propriétaire, gardien, promeneur ; lecteur staff ; lecteur avec add-on chat ;
// personne à deux profils. Vraie app Express, vraies routes, Mongo en mémoire, seuil des contacts dépassé.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
process.env.CONTACTS_FREE_UNTIL_USERS = '5';

jest.mock('../src/config/firebaseAdmin', () => ({
  messaging: () => ({ sendEachForMulticast: jest.fn(async (m) => ({ successCount: m.tokens.length, failureCount: 0, responses: [] })) }),
}));
jest.mock('../src/services/emailService', () => {
  const actual = jest.requireActual('../src/services/emailService');
  return { ...actual, sendEmail: jest.fn(async () => ({ messageId: 'capté' })) };
});

// Le limiteur des routes sensibles (20 appels / minute sur /bookings) n'est pas le sujet de ce test.
jest.mock('express-rate-limit', () => () => (req, res, next) => next());

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let app; let commands = 0;
const oid = () => new mongoose.Types.ObjectId();
const tok = (id, role) => `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET, { expiresIn: '1h' })}`;
const O = oid(); const OSTAFF = oid(); const O2 = oid();
const S1 = oid(); const S2 = oid(); const S3 = oid(); const W1 = oid(); const W2 = oid();
const S1_AS_OWNER = oid(); // la même personne que S1 (même e-mail), profil propriétaire
const now = new Date();
const day = 86400000;
const bookingIds = [];

const user = (id, name, i, extra = {}) => ({
  _id: id, name, email: `p${i}@perf657.test`, status: 'active', verified: true, mobile: `06000000${String(i).padStart(2, '0')}`,
  address: `${i} rue Secrète, Lyon`, city: 'Lyon', country: 'FR', currency: 'EUR', avatar: { url: `https://img.test/a${i}.jpg`, publicId: `a${i}` },
  location: { type: 'Point', coordinates: [4.8 + i / 1000, 45.7], city: 'Lyon', lat: 45.7, lng: 4.8 + i / 1000 }, rating: 4.2, reviewsCount: 2,
  createdAt: now, updatedAt: now, ...extra,
});

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri(), { monitorCommands: true });
  mongoose.connection.getClient().on('commandStarted', (e) => { if (['find', 'aggregate', 'count', 'getMore'].includes(e.commandName)) commands += 1; });
  app = require('../src/app');
  const db = mongoose.connection.db;
  await db.collection('owners').insertMany([
    user(O, 'Camille Durand', 1), user(OSTAFF, 'Stella Staff', 2, { isStaff: true }), user(O2, 'Oscar Autre', 3),
    user(S1_AS_OWNER, 'Sam Deuxprofils', 4), // même e-mail que S1 ci-dessous
    ...Array.from({ length: 8 }, (_, i) => ({ name: `Foule ${i}`, email: `foule${i}@perf657.test`, status: 'active', createdAt: now, updatedAt: now })),
  ]);
  await db.collection('sitters').insertMany([
    user(S1, 'Sam Deuxprofils', 4, { hourlyRate: 12, dailyRate: 40 }), user(S2, 'Sarah Martin', 5, { hourlyRate: 10 }), user(S3, 'Simon Petit', 6),
  ]);
  await db.collection('walkers').insertMany([user(W1, 'Walid Marche', 7), user(W2, 'Wanda Balade', 8)]);
  await db.collection('userchataddons').insertOne({ userId: W2, userModel: 'Walker', status: 'active', currentPeriodEnd: new Date(now.getTime() + 20 * day), createdAt: now, updatedAt: now });

  const pet = (ownerId, i) => ({
    _id: oid(), ownerId, petName: `Rex${i}`, breed: 'Beagle', category: 'dog', weight: '12', height: '40', colour: 'tricolore, tel 06 11 22 33 44',
    vaccination: 'à jour', medicationAllergies: 'aucune', bio: 'Appelez le 06 12 34 56 78 pour ses habitudes.', passportNumber: 'FR999', chipNumber: '250268000000001',
    regularVet: { name: 'Dr Véto', phone: '0140000000', address: '1 rue Véto' }, emergencyVet: { name: 'Urg', phone: '0150000000', address: '2 rue' },
    healthInsurance: { name: 'Assur', number: 'N1' }, habits: { likes: 'la balle', remarks: 'écrire à rex@exemple.fr' },
    avatar: { url: `https://img.test/p${i}.jpg`, publicId: `p${i}` }, videos: [], createdAt: now, updatedAt: now,
  });
  const pO = pet(O, 1); const pSt = pet(OSTAFF, 2); const pO2 = pet(O2, 3);
  await db.collection('pets').insertMany([pO, pSt, pO2]);

  const bookings = []; const apps = []; const posts = [];
  let n = 0;
  const mk = (ownerId, petId, sitterId, walkerId, status, paymentStatus, extra = {}) => {
    n += 1;
    const start = new Date(now.getTime() + (n % 2 ? 5 : -5) * day + n * 3600000);
    const b = {
      _id: oid(), ownerId, sitterId: sitterId || null, walkerId: walkerId || null, petIds: [petId], status, paymentStatus,
      description: `Réservation ${n} — joignable au 06 55 44 33 22 ou insta @perf${n}`, date: start, startDate: start, endDate: new Date(start.getTime() + day),
      timeSlot: '09:00', serviceType: walkerId ? 'dog_walking' : 'pet_sitting', duration: 60, meetingPoint: n % 2 ? `${n} place du Rendez-vous` : '',
      pricing: { basePrice: 30, pricingTier: 'daily', appliedRate: 30, totalDays: 1, totalHours: 0, totalPrice: 36, commission: 6, netPayout: 30, currency: 'EUR',
        addOns: n % 3 ? [] : [{ description: 'Brossage, mon numéro 06 99 88 77 66', amount: 5 }] },
      handover: {}, createdAt: new Date(now.getTime() - n * 3600000), updatedAt: new Date(now.getTime() - n * 60000), ...extra,
    };
    bookings.push(b);
    bookingIds.push(String(b._id));
    return b;
  };
  // Propriétaire O : tous les statuts, 3 gardiens, 2 promeneurs. Payée avec S1 et W1 seulement.
  mk(O, pO._id, S1, null, 'paid', 'paid', { paidAt: now });
  mk(O, pO._id, S1, null, 'agreed', 'pending');
  mk(O, pO._id, S2, null, 'agreed', 'pending');
  mk(O, pO._id, S2, null, 'cancelled', 'cancelled');
  mk(O, pO._id, S3, null, 'accepted', 'pending');
  mk(O, pO._id, S3, null, 'pending', 'pending');
  mk(O, pO._id, null, W1, 'completed', 'paid', { paidAt: now, confirmationStatus: 'confirmed', ownerConfirmedAt: now });
  mk(O, pO._id, null, W1, 'refunded', 'refunded');
  mk(O, pO._id, null, W2, 'accepted', 'pending');
  mk(O, pO._id, null, W2, 'cancelled', 'cancelled');
  mk(O, pO._id, S2, null, 'payment_failed', 'failed');
  // Autres propriétaires vers S2 et W2 (vue prestataire avec plusieurs propriétaires) ; O2 a payé S2.
  mk(O2, pO2._id, S2, null, 'paid', 'paid', { paidAt: now });
  mk(O2, pO2._id, S2, null, 'agreed', 'pending');
  mk(O2, pO2._id, null, W2, 'agreed', 'pending');
  // Lecteur staff : non payé, il lit tout quand même.
  mk(OSTAFF, pSt._id, S2, null, 'agreed', 'pending');
  mk(OSTAFF, pSt._id, S3, null, 'cancelled', 'cancelled');
  mk(OSTAFF, pSt._id, null, W2, 'accepted', 'pending');
  // La personne à deux profils (S1 = S1_AS_OWNER) réserve S2.
  mk(S1_AS_OWNER, pO._id, S2, null, 'agreed', 'pending');
  await db.collection('bookings').insertMany(bookings);

  await db.collection('reviews').insertMany([
    { reviewerId: S1, reviewerModel: 'Sitter', revieweeId: O, revieweeModel: 'Owner', rating: 5, comment: 'top', createdAt: now },
    { reviewerId: S2, reviewerModel: 'Sitter', revieweeId: O, revieweeModel: 'Owner', rating: 4, comment: 'bien', createdAt: now },
    { reviewerId: S2, reviewerModel: 'Sitter', revieweeId: O2, revieweeModel: 'Owner', rating: 3, comment: 'ok', createdAt: now },
    { reviewerId: O, reviewerModel: 'Owner', revieweeId: S1, revieweeModel: 'Sitter', rating: 5, comment: 'super', createdAt: now },
  ]);

  // Demandes + candidatures : certaines liées à une réservation (la description vient alors de la candidature).
  bookings.forEach((b, i) => {
    if (i % 2) return;
    const post = { _id: oid(), ownerId: b.ownerId, postType: 'request', status: 'open', hidden: false, body: `Demande ${i}, tel 06 10 20 30 40`,
      serviceTypes: [b.serviceType], petIds: b.petIds, meetingPoint: '3 rue du Point',
      location: { city: 'Lyon', lat: 45.7, lng: 4.8, type: 'Point', coordinates: [4.8, 45.7] }, startDate: b.startDate, endDate: b.endDate,
      reservedBy: { bookingId: null }, images: [], videos: [], likes: [], comments: [], createdAt: b.createdAt, updatedAt: b.updatedAt };
    posts.push(post);
    apps.push({ _id: oid(), ownerId: b.ownerId, sitterId: b.sitterId, walkerId: b.walkerId, postId: post._id, petIds: b.petIds,
      status: i % 4 ? 'pending' : 'accepted', bookingId: i % 4 ? null : b._id, description: `Candidature ${i}, écrivez-moi sur cand${i}@exemple.fr`,
      serviceType: b.serviceType, serviceDate: b.startDate, startDate: b.startDate, endDate: b.endDate, pricing: b.pricing, createdAt: b.createdAt, updatedAt: b.updatedAt });
  });
  await db.collection('posts').insertMany(posts);
  await db.collection('applications').insertMany(apps);

  const convs = [[O, S1, null], [O, S2, null], [O, S3, null], [O, null, W1], [O, null, W2], [O2, S2, null], [OSTAFF, S2, null]].map(([o, s, w], i) => ({
    _id: oid(), ownerId: o, sitterId: s, walkerId: w, lastMessage: `Dernier ${i}`, lastMessageAt: new Date(now.getTime() - i * 60000), ownerUnreadCount: i % 2,
    sitterUnreadCount: 0, clearedFor: [], mergedInto: null, createdAt: now, updatedAt: new Date(now.getTime() - i * 60000),
  }));
  await db.collection('conversations').insertMany(convs);
}, 180000);
afterAll(async () => { delete process.env.PERF_657; await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);

/**
 * Deux valeurs sont fabriquées À CHAQUE lecture par les valeurs par défaut du schéma, donc différentes d'un appel à
 * l'autre même sans rien changer (vérifié : éteint ≠ éteint) : l'`_id` d'un supplément de prix et la date par défaut
 * d'une image vide. Elles sont retirées avant la comparaison ; tout le reste est comparé tel quel.
 */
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

/** Appelle la route une fois éteint, une fois allumé ; renvoie les deux réponses et le nombre de lectures. */
async function both(path, id, role) {
  const one = async (mode) => {
    if (mode === 'off') process.env.PERF_657 = 'off'; else delete process.env.PERF_657;
    commands = 0;
    const r = await request(app).get(`/api/v1${path}`).set('Authorization', tok(id, role));
    return { status: r.status, body: stable(r.body), reads: commands };
  };
  const off = await one('off');
  const on = await one('on');
  const off2 = await one('off'); // éteint une 2e fois : écarte un écart dû au temps qui passe entre deux appels
  return { off, on, off2 };
}

const READERS = [
  ['propriétaire (payée, à payer, annulée, terminée, remboursée, paiement échoué)', O, 'owner'],
  ['propriétaire staff (rien de payé)', OSTAFF, 'owner'],
  ['gardien payé par un propriétaire, pas par les autres', S2, 'sitter'],
  ['gardien à deux profils', S1, 'sitter'],
  ['gardien sans rien de payé', S3, 'sitter'],
  ['promeneur payé', W1, 'walker'],
  ['promeneur avec add-on chat', W2, 'walker'],
  ['propriétaire, 2e profil d’un gardien', S1_AS_OWNER, 'owner'],
];

describe('GET /bookings/my — même réponse, moins de lectures', () => {
  test.each(READERS)('%s', async (_, id, role) => {
    const { off, on, off2 } = await both('/bookings/my', id, role);
    expect(off.status).toBe(200);
    expect(off.body.bookings.length).toBeGreaterThan(0);
    expect(off2.body).toEqual(off.body); // la réponse ne dépend pas de l'instant de l'appel sur ce jeu
    expect(on.body).toEqual(off.body);
    expect(on.reads).toBeLessThanOrEqual(off.reads);
  });
  test('le jeu exerce bien les deux cas : nom complet après paiement, « Prénom X. » avant, contacts ouverts / fermés', async () => {
    delete process.env.PERF_657;
    const r = await request(app).get('/api/v1/bookings/my').set('Authorization', tok(O, 'owner'));
    const names = r.body.bookings.map((b) => `${b.status}:${b.otherParty.name}:${b.otherParty.phone ? 'tel' : '-'}`);
    expect(names).toEqual(expect.arrayContaining(['paid:Sam Deuxprofils:tel', 'agreed:Sarah M.:-', 'cancelled:Sarah M.:-', 'completed:Walid Marche:tel']));
    // Payé avec S1 : aussi le nom complet sur sa réservation « à payer » avec S1, et ses contacts.
    expect(names).toContain('agreed:Sam Deuxprofils:tel');
    const staff = await request(app).get('/api/v1/bookings/my').set('Authorization', tok(OSTAFF, 'owner'));
    expect(staff.body.bookings.find((b) => b.status === 'agreed').otherParty).toMatchObject({ name: 'Sarah Martin', phone: '0600000005' });
    const s3 = await request(app).get('/api/v1/bookings/my').set('Authorization', tok(S3, 'sitter'));
    expect(JSON.stringify(s3.body)).not.toMatch(/Durand|rue Secrète|FR999|250268000000001|0140000000/);
    expect(s3.body.bookings.find((b) => b.status === 'accepted').otherParty).toMatchObject({ name: 'Camille D.', phone: '', rating: 4.5, reviewsCount: 2 });
  });
  test('60 réservations : le nombre de lectures ne grandit plus avec la liste', async () => {
    const db = mongoose.connection.db;
    const P = oid(); const sitters = Array.from({ length: 12 }, () => oid());
    await db.collection('owners').insertOne(user(P, 'Paula Volume', 50));
    await db.collection('sitters').insertMany(sitters.map((id, i) => user(id, `Volume Gardien${i}`, 60 + i)));
    const rows = Array.from({ length: 60 }, (_, i) => ({
      ownerId: P, sitterId: sitters[i % 12], walkerId: null, petIds: [], status: i % 5 ? 'agreed' : 'paid', paymentStatus: i % 5 ? 'pending' : 'paid',
      description: `Volume ${i}`, date: now, startDate: new Date(now.getTime() + day), endDate: new Date(now.getTime() + 2 * day), serviceType: 'pet_sitting',
      pricing: { totalPrice: 10, currency: 'EUR' }, createdAt: now, updatedAt: new Date(now.getTime() - i * 1000),
    }));
    await db.collection('bookings').insertMany(rows);
    const { off, on } = await both('/bookings/my', P, 'owner');
    expect(on.body).toEqual(off.body);
    expect(on.body.bookings).toHaveLength(60);
    expect(off.reads).toBeGreaterThan(100); // mesuré : plusieurs lectures par réservation
    expect(on.reads).toBeLessThan(40);
  }, 60000);
});

describe('GET /bookings/:id — même réponse', () => {
  test('détail d’une réservation à payer puis d’une payée, des deux côtés', async () => {
    for (const [id, role, idx] of [[O, 'owner', 0], [O, 'owner', 2], [S2, 'sitter', 2], [S1, 'sitter', 0], [W2, 'walker', 8]]) {
      // eslint-disable-next-line no-await-in-loop
      const { off, on } = await both(`/bookings/${bookingIds[idx]}`, id, role);
      expect(off.status).toBe(200);
      expect(on.body).toEqual(off.body);
    }
  });
});

describe('autres routes du démarrage — même réponse', () => {
  test.each([
    ['/applications/my', O, 'owner'], ['/applications/my', OSTAFF, 'owner'], ['/applications/my', S2, 'sitter'], ['/applications/my', S1, 'sitter'], ['/applications/my', W2, 'walker'],
    ['/conversations/list', O, 'owner'], ['/conversations/list', S2, 'sitter'], ['/conversations/list', W1, 'walker'], ['/conversations/list', OSTAFF, 'owner'],
    ['/users/me/profile', O, 'owner'], ['/users/me/profile', OSTAFF, 'owner'], ['/users/me/profile', S2, 'sitter'],
    ['/posts/requests', S2, 'sitter'], ['/posts/requests', W2, 'walker'], ['/posts/requests', S3, 'sitter'],
  ])('%s — %#', async (path, id, role) => {
    const { off, on, off2 } = await both(path, id, role);
    expect(off.status).toBe(200);
    expect(off2.body).toEqual(off.body);
    expect(on.body).toEqual(off.body);
    expect(on.reads).toBeLessThanOrEqual(off.reads);
  });
});

describe('pagination facultative de GET /bookings/my', () => {
  test('sans `limit` : aucun champ de pagination (réponse d’avant)', async () => {
    const r = await request(app).get('/api/v1/bookings/my').set('Authorization', tok(O, 'owner'));
    expect(Object.keys(r.body).sort()).toEqual(['bookings', 'count', 'statusCounts']);
    expect(r.body.bookings).toHaveLength(11);
  });
  test('`limit` + `before` : pages qui se suivent sans trou ni doublon, compteurs sur toute la liste', async () => {
    const full = (await request(app).get('/api/v1/bookings/my').set('Authorization', tok(O, 'owner'))).body;
    const seen = []; let before = ''; let pages = 0; let last;
    do {
      // eslint-disable-next-line no-await-in-loop
      last = (await request(app).get(`/api/v1/bookings/my?limit=4${before ? `&before=${encodeURIComponent(before)}` : ''}`).set('Authorization', tok(O, 'owner'))).body;
      pages += 1;
      expect(last.limit).toBe(4);
      expect(last.total).toBe(11);
      expect(last.statusCounts).toEqual(full.statusCounts);
      expect(last.count).toBe(last.bookings.length);
      seen.push(...last.bookings);
      before = last.nextBefore;
    } while (last.hasMore && pages < 10);
    expect(pages).toBe(3);
    expect(last.hasMore).toBe(false);
    expect(last.nextBefore).toBeNull();
    expect(seen.map((b) => b.id)).toEqual(full.bookings.map((b) => b.id));
    expect(stable(seen)).toEqual(stable(full.bookings)); // chaque réservation d'une page = la même que dans la liste complète
  });
  test('avec un filtre de statut : la page et les compteurs suivent le filtre', async () => {
    const r = (await request(app).get('/api/v1/bookings/my?status=cancelled&limit=1').set('Authorization', tok(O, 'owner'))).body;
    expect(r.bookings).toHaveLength(1);
    expect(r.bookings[0].status).toBe('cancelled');
    expect(r).toMatchObject({ total: 2, hasMore: true, statusCounts: { all: 2, cancelled: 2, paid: 0 } });
  });
  test('valeurs hors bornes : `limit` invalide ignoré, `limit` trop grand ramené à 100, `before` illisible ignoré', async () => {
    const bad = (await request(app).get('/api/v1/bookings/my?limit=abc').set('Authorization', tok(O, 'owner'))).body;
    expect(bad.hasMore).toBeUndefined();
    expect(bad.bookings).toHaveLength(11);
    const zero = (await request(app).get('/api/v1/bookings/my?limit=0').set('Authorization', tok(O, 'owner'))).body;
    expect(zero.hasMore).toBeUndefined();
    const big = (await request(app).get('/api/v1/bookings/my?limit=5000').set('Authorization', tok(O, 'owner'))).body;
    expect(big).toMatchObject({ limit: 100, hasMore: false, total: 11 });
    const junk = (await request(app).get('/api/v1/bookings/my?limit=3&before=%7B%22%24gt%22%3A%22%22%7D').set('Authorization', tok(O, 'owner')));
    expect(junk.status).toBe(200);
    expect(junk.body.bookings).toHaveLength(3);
  });
  test('la pagination marche aussi mémoire de requête éteinte (PERF_657=off)', async () => {
    process.env.PERF_657 = 'off';
    const r = (await request(app).get('/api/v1/bookings/my?limit=2').set('Authorization', tok(O, 'owner'))).body;
    delete process.env.PERF_657;
    expect(r).toMatchObject({ limit: 2, hasMore: true, total: 11 });
    expect(r.bookings).toHaveLength(2);
  });
});

describe('mémoire de requête : jamais partagée entre deux requêtes ni pour une écriture', () => {
  test('un paiement fait entre deux lectures est vu à la lecture suivante', async () => {
    const before = (await request(app).get('/api/v1/bookings/my').set('Authorization', tok(S3, 'sitter'))).body;
    expect(before.bookings.find((b) => b.status === 'accepted').otherParty.name).toBe('Camille D.');
    await mongoose.connection.db.collection('bookings').updateOne({ sitterId: S3, status: 'accepted' }, { $set: { status: 'paid', paymentStatus: 'paid' } });
    const after = (await request(app).get('/api/v1/bookings/my').set('Authorization', tok(S3, 'sitter'))).body;
    expect(after.bookings.find((b) => b.status === 'paid').otherParty.name).toBe('Camille Durand');
    await mongoose.connection.db.collection('bookings').updateOne({ sitterId: S3, status: 'paid' }, { $set: { status: 'accepted', paymentStatus: 'pending' } });
  });
  test('hors requête GET, memo657 appelle la fonction à chaque fois', async () => {
    const rm = require('../src/utils/requestMemo657');
    let n = 0;
    await rm.memo657('k', async () => { n += 1; });
    await rm.memo657('k', async () => { n += 1; });
    expect(n).toBe(2);
    expect(rm.active657()).toBe(false);
    const res = {}; let ran = false;
    rm.requestMemoMiddleware657({ method: 'POST' }, res, () => { ran = rm.active657(); });
    expect(ran).toBe(false);
    await new Promise((resolve) => rm.requestMemoMiddleware657({ method: 'GET' }, res, async () => {
      expect(rm.active657()).toBe(true);
      await rm.memo657('k', async () => { n += 1; });
      await rm.memo657('k', async () => { n += 1; });
      resolve();
    }));
    expect(n).toBe(3);
  });
  test('un échec n’est pas gardé en mémoire', async () => {
    const rm = require('../src/utils/requestMemo657');
    await new Promise((resolve) => rm.requestMemoMiddleware657({ method: 'GET' }, {}, async () => {
      let n = 0;
      await expect(rm.memo657('x', async () => { n += 1; throw new Error('panne'); })).rejects.toThrow('panne');
      await new Promise((r) => setImmediate(r));
      await expect(rm.memo657('x', async () => { n += 1; return 'ok'; })).resolves.toBe('ok');
      expect(n).toBe(2);
      resolve();
    }));
  });
});
