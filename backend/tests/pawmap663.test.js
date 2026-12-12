// 663 (PAM, 12/12/2026) — essai de Daniel sur deux téléphones, à Pego :
//   « sur la PawMap j'avais aucun signal d'annonce ; près de chez moi j'étais à Pego il me met Murcia ;
//     agrandir le rayon à 250 km ».
// Rejoué ici dans une ZONE FICTIVE (océan Austral, lat -35 / lng -30 : aucune vraie ville), vraie app Express,
// vraie base Mongo en mémoire, aucun appel réseau (géocodage simulé).
//   1. limite de candidature : 250 km par défaut, APPLY_MAX_KM pour revenir en arrière ;
//   2. liste /posts/requests/nearby à 250 km + cohérence « listée = on peut postuler » + `applyMaxKm` ;
//   3. signaux /pawsignals0912/new-requests?open=1 : demandes ouvertes à portée SANS alerte envoyée ;
//   4. POST /users/me/home-position : le nom de la ville suit les coordonnées (3 profils).
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
delete process.env.APPLY_MAX_KM;
delete process.env.PAWSIGNALS_OPEN_663;
delete process.env.HOME_CITY_663;
delete process.env.APPLY_KM_IN_LISTS_663;

jest.mock('../src/config/firebaseAdmin', () => ({
  messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async (m) => ({ successCount: (m.tokens || []).length, failureCount: 0, responses: [] })) }),
}));
jest.mock('../src/services/emailService', () => {
  const actual = jest.requireActual('../src/services/emailService');
  return { ...actual, sendEmail: jest.fn(async () => ({ messageId: 'capté' })) };
});
// Centres des « villes » fictives (aucun appel réseau) : A = point de départ, B = 150 km au nord.
const ZONE = { lat: -35.0, lng: -30.0 };
const KM_PER_DEG = 111.19;
const north = (km, base = ZONE) => ({ lat: base.lat + km / KM_PER_DEG, lng: base.lng });
jest.mock('../src/utils/geocodeCity', () => {
  const actual = jest.requireActual('../src/utils/geocodeCity');
  return {
    ...actual,
    geocodeCity: jest.fn(async (city) => {
      const c = String(city || '').toLowerCase();
      if (c.includes('zone test a')) return { lat: -35.0, lng: -30.0 };
      if (c.includes('zone test b')) return { lat: -35.0 + 150 / 111.19, lng: -30.0 };
      return null;
    }),
  };
});

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const dist = require('../src/utils/applicationDistance1610');
const { haversineKm } = require('../src/utils/searchRadius');

let mongo; let app; let db;
let Post; let Sitter; let Walker; let Owner; let Alert;
const H = 3600000; const DAY = 24 * H;
const tok = (id, role) => ({ Authorization: `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET, { expiresIn: '1h' })}` });
const lngLat = (p) => [p.lng, p.lat];

let ownerId; let petId; let seq = 0;
const mkProvider = async (Model, name, point, extra = {}) => (await Model.collection.insertOne({
  name, email: `${name.toLowerCase().replace(/\W+/g, '')}-663@example.test`, status: 'active', verified: true,
  currency: 'EUR', country: 'FR', dailyRate: 40,
  ...(point ? { location: { type: 'Point', coordinates: lngLat(point), city: 'Zone test A' }, city: 'Zone test A' } : {}),
  createdAt: new Date(), updatedAt: new Date(), ...extra,
})).insertedId;
const mkPost = async (point, extra = {}) => {
  seq += 1;
  return (await Post.collection.insertOne({
    ownerId, postType: 'request', status: 'open', hidden: false, body: `Demande fictive ${seq}`,
    serviceTypes: ['pet_sitting'], petIds: [petId],
    location: point ? { city: 'Zone test', lat: point.lat, lng: point.lng } : { city: 'Zone test' },
    startDate: new Date(Date.now() + 3 * DAY), endDate: new Date(Date.now() + 5 * DAY),
    reservedBy: { bookingId: null }, createdAt: new Date(), updatedAt: new Date(), ...extra,
  })).insertedId;
};
const ids = (r) => (r.body.posts || []).map((p) => String(p.id));
const sigIds = (r) => (r.body.requests || []).map((x) => String(x.postId));
const applyTo = (postId, sitterId) => request(app).post(`/api/v1/applications?ownerId=${ownerId}`)
  .set(tok(sitterId, 'sitter'))
  .send({
    petIds: [String(petId)], serviceType: 'pet_sitting', serviceDate: new Date(Date.now() + 3 * DAY).toISOString(),
    startDate: new Date(Date.now() + 3 * DAY).toISOString(), endDate: new Date(Date.now() + 5 * DAY).toISOString(),
    timeSlot: '15:00', basePrice: 40, duration: 24, postId: String(postId),
  });

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  app = require('../src/app');
  db = mongoose.connection.db;
  Post = require('../src/models/Post'); Sitter = require('../src/models/Sitter'); Walker = require('../src/models/Walker');
  Owner = require('../src/models/Owner'); Alert = require('../src/models/RequestAlert612');
  const Pet = require('../src/models/Pet');
  ownerId = (await Owner.collection.insertOne({
    name: 'Proprio Fictif', email: 'proprio-663@example.test', status: 'active', verified: true, currency: 'EUR', country: 'FR', city: 'Zone test A',
  })).insertedId;
  petId = (await Pet.collection.insertOne({ ownerId, petName: 'Rex', category: 'dog' })).insertedId;
}, 180000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 120000);
afterEach(() => {
  delete process.env.APPLY_MAX_KM; delete process.env.PAWSIGNALS_OPEN_663; delete process.env.HOME_CITY_663;
  delete process.env.APPLY_KM_IN_LISTS_663;
});

describe('1 — limite de candidature : 250 km', () => {
  test('défaut 250 ; APPLY_MAX_KM=100 revient à l’ancien réglage ; 0 coupe', () => {
    expect(dist.DEFAULT_MAX_KM).toBe(250);
    expect(dist.maxKm()).toBe(250);
    process.env.APPLY_MAX_KM = '100';
    expect(dist.maxKm()).toBe(100);
    process.env.APPLY_MAX_KM = '0';
    expect(dist.maxKm()).toBe(0);
  });
  test('le message de refus cite la distance et la limite en vigueur', () => {
    const m = dist.tooFarMessage('fr', 262.4, dist.maxKm());
    expect(m).toContain('262 km');
    expect(m).toContain('250 km');
  });
});

describe('2 — « Demandes près de moi » : visibles jusqu’à 250 km, et seulement celles où l’on peut postuler', () => {
  let sitter; let p5; let p150; let p240; let p262;
  const q = { lat: ZONE.lat, lng: ZONE.lng, maxDistance: 250 };
  beforeAll(async () => {
    sitter = await mkProvider(Sitter, 'Gardien Pres', ZONE);
    p5 = await mkPost(north(4.5)); // le cas de l'essai : demande à 4,5 km
    p150 = await mkPost(north(150)); // la 1re demande de l'essai : ~150 km (refusée le 12/12 : TOO_FAR à 100 km)
    p240 = await mkPost(north(240));
    p262 = await mkPost(north(262));
  });

  test('4,5 km, 150 km et 240 km listées ; 262 km non ; la réponse donne la limite (applyMaxKm = 250)', async () => {
    const r = await request(app).get('/api/v1/posts/requests/nearby').query(q).set(tok(sitter, 'sitter'));
    expect(r.status).toBe(200);
    expect(r.body.applyMaxKm).toBe(250);
    const got = ids(r);
    expect(got).toEqual(expect.arrayContaining([String(p5), String(p150), String(p240)]));
    expect(got).not.toContain(String(p262));
  });

  test('cohérence liste ↔ candidature : chaque demande listée passe le test du refus ; la non listée est refusée', async () => {
    const r = await request(app).get('/api/v1/posts/requests/nearby').query(q).set(tok(sitter, 'sitter'));
    const me = await db.collection('sitters').findOne({ _id: sitter });
    for (const id of ids(r)) {
      // eslint-disable-next-line no-await-in-loop
      const post = await db.collection('posts').findOne({ _id: new mongoose.Types.ObjectId(id) });
      // eslint-disable-next-line no-await-in-loop
      expect((await dist.checkApplicantDistance({ post, provider: me })).ok).toBe(true);
    }
    const far = await db.collection('posts').findOne({ _id: p262 });
    expect((await dist.checkApplicantDistance({ post: far, provider: me })).ok).toBe(false);
  });

  test('vraie route POST /applications : 150 km → 201 ; 262 km → 403 TOO_FAR avec km et limite 250', async () => {
    const ok = await applyTo(p150, sitter);
    expect(ok.status).toBe(201);
    const ko = await applyTo(p262, sitter);
    expect(ko.status).toBe(403);
    expect(ko.body.code).toBe('TOO_FAR');
    expect(ko.body.limitKm).toBe(250);
    expect(ko.body.km).toBeGreaterThan(255);
    expect(ko.body.km).toBeLessThan(270);
  });

  test('APPLY_MAX_KM=100 (retour arrière) : la demande à 150 km sort de la liste ET du droit de postuler', async () => {
    process.env.APPLY_MAX_KM = '100';
    const r = await request(app).get('/api/v1/posts/requests/nearby').query(q).set(tok(sitter, 'sitter'));
    expect(r.body.applyMaxKm).toBe(100);
    expect(ids(r)).toContain(String(p5));
    expect(ids(r)).not.toContain(String(p150));
    const other = await mkProvider(Sitter, 'Gardien Cent', ZONE);
    const ko = await applyTo(p150, other);
    expect(ko.status).toBe(403);
    expect(ko.body.limitKm).toBe(100);
  });

  test('APPLY_KM_IN_LISTS_663=off : le champ applyMaxKm disparaît, la liste ne change pas', async () => {
    process.env.APPLY_KM_IN_LISTS_663 = 'off';
    const r = await request(app).get('/api/v1/posts/requests/nearby').query(q).set(tok(sitter, 'sitter'));
    expect(r.status).toBe(200);
    expect(r.body).not.toHaveProperty('applyMaxKm');
    expect(ids(r)).toContain(String(p5));
  });

  test('liste des demandes de l’accueil (GET /posts/requests) : porte aussi la limite', async () => {
    const r = await request(app).get('/api/v1/posts/requests').set(tok(sitter, 'sitter'));
    expect(r.status).toBe(200);
    expect(r.body.applyMaxKm).toBe(250);
  });
});

describe('3 — signaux PawMap : une demande ouverte à portée se signale SANS alerte envoyée', () => {
  let walker; let sitter; let other; let wNear; let wFar; let wOld; let wClosed; let wReserved; let sNear; let wMine; let wAlerted;
  beforeAll(async () => {
    // Le promeneur de l'essai : jamais prévenu (compte staff écarté des alertes) → registre vide pour lui.
    walker = await mkProvider(Walker, 'Promeneur Staff', ZONE, { isStaff: true });
    sitter = await mkProvider(Sitter, 'Gardien Signal', ZONE);
    other = await mkProvider(Walker, 'Promeneur Autre', ZONE);
    const walk = { serviceTypes: ['dog_walking'], walkDurationMinutes: 60 };
    wNear = await mkPost(north(4.5), walk); // 4,5 km, publiée à l'instant
    wFar = await mkPost(north(262), walk); // hors des 250 km
    wOld = await mkPost(north(6), { ...walk, createdAt: new Date(Date.now() - 3 * DAY) });
    wClosed = await mkPost(north(7), { ...walk, status: 'closed' });
    wReserved = await mkPost(north(8), { ...walk, reservedBy: { bookingId: new mongoose.Types.ObjectId() } });
    sNear = await mkPost(north(5)); // garde : pas pour un promeneur
    // Ma propre demande (même personne, profil propriétaire au même e-mail que le promeneur).
    const myOwner = (await Owner.collection.insertOne({
      name: 'Moi Proprio', email: 'promeneurstaff-663@example.test', status: 'active', verified: true, city: 'Zone test A',
    })).insertedId;
    wMine = (await Post.collection.insertOne({
      ownerId: myOwner, postType: 'request', status: 'open', hidden: false, body: 'Ma demande', serviceTypes: ['dog_walking'],
      location: { city: 'Zone test', ...north(3) }, startDate: new Date(Date.now() + 3 * DAY), endDate: new Date(Date.now() + 3 * DAY + H),
      reservedBy: { bookingId: null }, createdAt: new Date(), updatedAt: new Date(),
    })).insertedId;
    wAlerted = await mkPost(north(9), walk);
    await Alert.collection.insertOne({
      postId: wAlerted, personKey: `pk_663_${other}`, recipientId: other, recipientRole: 'walker', type: 'new_request_nearby', createdAt: new Date(),
    });
  });

  test('registre des alertes vide pour ce promeneur : SANS open=1 (apps ≤ 662) rien, comme avant', async () => {
    expect(await Alert.countDocuments({ recipientId: walker })).toBe(0);
    const r = await request(app).get('/api/v1/pawsignals0912/new-requests?hours=24').set(tok(walker, 'walker'));
    expect(r.status).toBe(200);
    expect(r.body.requests).toEqual([]);
  });

  test('AVEC open=1 : la promenade à 4,5 km est signalée (non prévenu, type open_request_nearby, point flouté)', async () => {
    const r = await request(app).get('/api/v1/pawsignals0912/new-requests').query({ hours: 24, open: 1 }).set(tok(walker, 'walker'));
    expect(r.status).toBe(200);
    expect(r.body.open).toBe(true);
    expect(r.body.radiusKm).toBe(250);
    const got = sigIds(r);
    expect(got).toContain(String(wNear));
    const it = r.body.requests.find((x) => String(x.postId) === String(wNear));
    expect(it.type).toBe('open_request_nearby');
    expect(it.alerted).toBe(false);
    expect(typeof it.alertedAt).toBe('string');
    const exact = north(4.5);
    expect(it.lat === exact.lat && it.lng === exact.lng).toBe(false); // jamais le point exact
    expect(haversineKm(exact.lat, exact.lng, it.lat, it.lng)).toBeLessThan(1.5);
    // ce qui ne doit jamais sortir
    expect(got).not.toContain(String(wFar)); // au-delà de 250 km
    expect(got).not.toContain(String(wOld)); // publiée il y a 3 jours (fenêtre 24 h)
    expect(got).not.toContain(String(wClosed));
    expect(got).not.toContain(String(wReserved));
    expect(got).not.toContain(String(sNear)); // garde : pas le service d'un promeneur
    expect(got).not.toContain(String(wMine)); // jamais ma propre demande
  });

  test('gardien : la garde, pas les promenades', async () => {
    const r = await request(app).get('/api/v1/pawsignals0912/new-requests').query({ hours: 24, open: 1 }).set(tok(sitter, 'sitter'));
    const got = sigIds(r);
    expect(got).toContain(String(sNear));
    expect(got).not.toContain(String(wNear));
  });

  test('prévenu ET à portée : une seule ligne, marquée « alerted »', async () => {
    const r = await request(app).get('/api/v1/pawsignals0912/new-requests').query({ hours: 24, open: 1 }).set(tok(other, 'walker'));
    const lines = r.body.requests.filter((x) => String(x.postId) === String(wAlerted));
    expect(lines).toHaveLength(1);
    expect(lines[0].alerted).toBe(true);
    expect(lines[0].type).toBe('new_request_nearby');
  });

  test('ce qui est signalé est sur la carte : chaque signal est dans /posts/requests/nearby à 250 km', async () => {
    const sig = await request(app).get('/api/v1/pawsignals0912/new-requests').query({ hours: 24, open: 1 }).set(tok(walker, 'walker'));
    const list = await request(app).get('/api/v1/posts/requests/nearby').query({ lat: ZONE.lat, lng: ZONE.lng, maxDistance: 250 }).set(tok(walker, 'walker'));
    const onMap = ids(list);
    expect(sigIds(sig).length).toBeGreaterThan(0);
    for (const id of sigIds(sig)) expect(onMap).toContain(id);
  });

  test('téléphone ailleurs (lat/lng à 400 km) : rien n’est signalé « près de toi »', async () => {
    const away = north(-400);
    const r = await request(app).get('/api/v1/pawsignals0912/new-requests')
      .query({ hours: 24, open: 1, lat: away.lat, lng: away.lng }).set(tok(walker, 'walker'));
    expect(sigIds(r)).not.toContain(String(wNear));
  });

  test('APPLY_MAX_KM=100 : le rayon du signal suit la limite de candidature', async () => {
    const w150 = await mkPost(north(150), { serviceTypes: ['dog_walking'] });
    const def = await request(app).get('/api/v1/pawsignals0912/new-requests').query({ hours: 24, open: 1 }).set(tok(walker, 'walker'));
    expect(sigIds(def)).toContain(String(w150));
    process.env.APPLY_MAX_KM = '100';
    const r = await request(app).get('/api/v1/pawsignals0912/new-requests').query({ hours: 24, open: 1 }).set(tok(walker, 'walker'));
    expect(r.body.radiusKm).toBe(100);
    expect(sigIds(r)).not.toContain(String(w150));
    expect(sigIds(r)).toContain(String(wNear));
  });

  test('PAWSIGNALS_RADIUS_KM_663=100 : le signal se resserre sans toucher à la liste ni à la candidature', async () => {
    const w180 = await mkPost(north(180), { serviceTypes: ['dog_walking'] });
    process.env.PAWSIGNALS_RADIUS_KM_663 = '100';
    try {
      const r = await request(app).get('/api/v1/pawsignals0912/new-requests').query({ hours: 24, open: 1 }).set(tok(walker, 'walker'));
      expect(r.body.radiusKm).toBe(100);
      expect(sigIds(r)).toContain(String(wNear));
      expect(sigIds(r)).not.toContain(String(w180));
      const list = await request(app).get('/api/v1/posts/requests/nearby').query({ lat: ZONE.lat, lng: ZONE.lng, maxDistance: 250 }).set(tok(walker, 'walker'));
      expect(ids(list)).toContain(String(w180)); // toujours sur la carte
      process.env.PAWSIGNALS_RADIUS_KM_663 = '900'; // jamais au-delà de la limite de candidature
      const big = await request(app).get('/api/v1/pawsignals0912/new-requests').query({ hours: 24, open: 1 }).set(tok(walker, 'walker'));
      expect(big.body.radiusKm).toBe(250);
    } finally { delete process.env.PAWSIGNALS_RADIUS_KM_663; }
  });

  test('coupe-circuit PAWSIGNALS_OPEN_663=off : retour au seul registre des alertes', async () => {
    process.env.PAWSIGNALS_OPEN_663 = 'off';
    const r = await request(app).get('/api/v1/pawsignals0912/new-requests').query({ hours: 24, open: 1 }).set(tok(walker, 'walker'));
    expect(r.status).toBe(200);
    expect(r.body.requests).toEqual([]);
  });

  test('propriétaire : jamais de signal ; sans session : 401', async () => {
    const o = await request(app).get('/api/v1/pawsignals0912/new-requests').query({ open: 1 }).set(tok(ownerId, 'owner'));
    expect(o.body.requests).toEqual([]);
    const anon = await request(app).get('/api/v1/pawsignals0912/new-requests').query({ open: 1 });
    expect(anon.status).toBe(401);
  });
});

describe('4 — POST /users/me/home-position : le nom de la ville suit les coordonnées', () => {
  const A = ZONE; const B = north(150);
  const home = (p, city) => ({ homeLocation: { coordinates: lngLat(p), city, at: new Date(Date.now() - 10 * DAY) } });
  const person = async (tag, extraWalker = {}) => {
    const email = `personne-${tag}-663@example.test`;
    const base = { email, status: 'active', verified: true, city: 'Zone test A', location: { type: 'Point', coordinates: lngLat(A), city: 'Zone test A' }, ...home(A, 'Zone test A'), createdAt: new Date(), updatedAt: new Date() };
    const o = (await Owner.collection.insertOne({ name: `P ${tag}`, ...base })).insertedId;
    const w = (await Walker.collection.insertOne({ name: `P ${tag}`, ...base, coverageCity: 'Zone test A', ...extraWalker })).insertedId;
    return { o, w };
  };
  const read = async (coll, id) => db.collection(coll).findOne({ _id: id });
  const send = (id, role, body) => request(app).post('/api/v1/users/me/home-position').set(tok(id, role)).send(body);

  test('téléphone à 150 km de la position de profil, ville donnée par l’app : coordonnées ET ville changent sur les 3 profils', async () => {
    const { o, w } = await person('move');
    const r = await send(w, 'walker', { lat: B.lat, lng: B.lng, city: 'Zone test B' });
    expect(r.status).toBe(200);
    expect(r.body.reason).toBe('moved');
    expect(r.body.city).toBe('Zone test B');
    expect(r.body.cityFixed).toBe(true);
    for (const [coll, id] of [['walkers', w], ['owners', o]]) {
      // eslint-disable-next-line no-await-in-loop
      const d = await read(coll, id);
      expect(d.location.coordinates).toEqual(lngLat(B));
      expect(d.city).toBe('Zone test B'); // plus jamais « coordonnées à B, ville A »
      expect(d.location.city).toBe('Zone test B');
      expect(d.homeLocation.city).toBe('Zone test B');
      expect(d.homeLocation.coordinates).toEqual(lngLat(B));
    }
    expect((await read('walkers', w)).coverageCity).toBe('Zone test B'); // recopiait l'ancienne ville → suit
  });

  test('zone de travail choisie à part (coverageCity différente) : jamais écrasée', async () => {
    const { w } = await person('cover', { coverageCity: 'Zone choisie' });
    await send(w, 'walker', { lat: B.lat, lng: B.lng, city: 'Zone test B' });
    const d = await read('walkers', w);
    expect(d.city).toBe('Zone test B');
    expect(d.coverageCity).toBe('Zone choisie');
  });

  test('app ≤ 662 (lat/lng seuls) : le serveur retrouve la commune du point (géocodage inverse simulé)', async () => {
    const cp = require('../src/utils/cityPosition616');
    cp._test.setReverse(async () => ({ address: { town: 'Zone test B', country_code: 'fr' } }));
    try {
      const { o, w } = await person('old');
      const r = await send(o, 'owner', { lat: B.lat, lng: B.lng });
      expect(r.body.reason).toBe('moved');
      expect(r.body.city).toBe('Zone test B');
      expect((await read('owners', o)).city).toBe('Zone test B');
      expect((await read('walkers', w)).location.city).toBe('Zone test B');
    } finally { cp._test.reset(); }
  });

  test('compte déjà incohérent (coordonnées à B, « Zone test A » écrit) : réparé à l’ouverture suivante, sans déplacement', async () => {
    const { o, w } = await person('fix');
    // État constaté en production le 12/12 : les coordonnées ont suivi le téléphone, pas le nom.
    for (const coll of ['owners', 'walkers']) {
      // eslint-disable-next-line no-await-in-loop
      await db.collection(coll).updateOne({ _id: coll === 'owners' ? o : w }, { $set: { 'location.coordinates': lngLat(B), 'homeLocation.coordinates': lngLat(B) } });
    }
    const near = north(2, B); // téléphone à 2 km de la position de profil : pas un déménagement
    const r = await send(w, 'walker', { lat: near.lat, lng: near.lng, city: 'Zone test B' });
    expect(r.body.reason).toBe('same_city');
    expect(r.body.cityFixed).toBe(true);
    expect(r.body.city).toBe('Zone test B');
    const d = await read('walkers', w);
    expect(d.location.coordinates).toEqual(lngLat(B)); // les coordonnées ne bougent pas
    expect(d.city).toBe('Zone test B');
    expect(d.location.city).toBe('Zone test B');
    expect(d.homeLocation.city).toBe('Zone test B');
    expect(d.coverageCity).toBe('Zone test B');
    expect((await read('owners', o)).city).toBe('Zone test B');
    // deuxième appel : plus rien à réparer
    const again = await send(w, 'walker', { lat: near.lat, lng: near.lng, city: 'Zone test B' });
    expect(again.body.cityFixed).toBe(false);
  });

  test('même zone, nom cohérent (« j’habite A, je suis dans la commune voisine ») : rien ne change', async () => {
    const { w } = await person('same');
    const near = north(12);
    const r = await send(w, 'walker', { lat: near.lat, lng: near.lng, city: 'Commune voisine' });
    expect(r.body.reason).toBe('same_city');
    expect(r.body.cityFixed).toBe(false);
    expect(r.body.city).toBe('Zone test A');
    const d = await read('walkers', w);
    expect(d.city).toBe('Zone test A');
    expect(d.location.coordinates).toEqual(lngLat(A));
  });

  test('déplacement sans aucun nom trouvé : les coordonnées suivent, la ville n’est jamais vidée, et l’appel suivant la répare', async () => {
    const { w } = await person('stale');
    const r = await send(w, 'walker', { lat: B.lat, lng: B.lng }); // ni ville de l'app, ni géocodage inverse (tests)
    expect(r.body.reason).toBe('moved');
    expect(r.body.cityStale).toBe(true);
    let d = await read('walkers', w);
    expect(d.location.coordinates).toEqual(lngLat(B));
    expect(d.city).toBe('Zone test A'); // pas vidée
    const fix = await send(w, 'walker', { lat: B.lat, lng: B.lng, city: 'Zone test B' });
    expect(fix.body.cityFixed).toBe(true);
    d = await read('walkers', w);
    expect(d.city).toBe('Zone test B');
  });

  test('ville de l’app inutilisable (e-mail, lien, chiffres) : ignorée', async () => {
    const { w } = await person('unsafe');
    const r = await send(w, 'walker', { lat: B.lat, lng: B.lng, city: 'moi@example.test' });
    expect(r.body.reason).toBe('moved');
    expect((await read('walkers', w)).city).toBe('Zone test A');
    expect(r.body.cityStale).toBe(true);
  });

  test('le pays du profil n’est jamais changé (il pilote la devise)', async () => {
    const { w } = await person('pays', { country: 'FR', currency: 'EUR' });
    await send(w, 'walker', { lat: B.lat, lng: B.lng, city: 'Zone test B', country: 'US' });
    const d = await read('walkers', w);
    expect(d.country).toBe('FR');
    expect(d.currency).toBe('EUR');
  });

  test('coupe-circuit HOME_CITY_663=off : comportement du 26/09 (city non touchée)', async () => {
    process.env.HOME_CITY_663 = 'off';
    const { w } = await person('off');
    const r = await send(w, 'walker', { lat: B.lat, lng: B.lng, city: 'Zone test B' });
    expect(r.body.reason).toBe('moved');
    const d = await read('walkers', w);
    expect(d.location.coordinates).toEqual(lngLat(B));
    expect(d.location.city).toBe('Zone test B'); // déjà le cas avant la 663
    expect(d.city).toBe('Zone test A'); // champ plat non touché, comme avant
    expect(d.coverageCity).toBe('Zone test A');
  });

  test('position invalide : rien', async () => {
    const { w } = await person('bad');
    const r = await send(w, 'walker', { lat: 0, lng: 0, city: 'Zone test B' });
    expect(r.body.reason).toBe('invalid');
    expect((await read('walkers', w)).city).toBe('Zone test A');
  });
});

describe('5 — géocodage inverse : lecture de la réponse (pure)', () => {
  const { pickReverseCity663 } = require('../src/utils/cityPosition616');
  test('ville, bourg ou village ; pays en 2 lettres ; jamais une adresse', () => {
    expect(pickReverseCity663({ address: { town: 'Pego', road: 'Carrer Major', house_number: '3', country_code: 'es' } })).toEqual({ city: 'Pego', country: 'ES' });
    expect(pickReverseCity663({ address: { city: 'Paris', country_code: 'fr' } })).toEqual({ city: 'Paris', country: 'FR' });
    expect(pickReverseCity663({ address: { village: 'Sagra' } })).toEqual({ city: 'Sagra', country: '' });
    expect(pickReverseCity663({ address: { road: 'Sans commune' } })).toBeNull();
    expect(pickReverseCity663(null)).toBeNull();
  });
});
