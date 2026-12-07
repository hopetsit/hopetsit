#!/usr/bin/env node
'use strict';
/**
 * 657 (07/12/2026) — BANC LOCAL des routes du démarrage. Aucune production : Mongo en mémoire.
 *
 *   node scripts/bench657.js                 # optimisations 657 allumées
 *   BENCH_OLD=1 node scripts/bench657.js     # PERF_657=off (comportement de la 656)
 *   BENCH_RTT_MS=130 …                       # délai aller-retour simulé vers la base (défaut 130 ms,
 *                                            # mesure de la note v602 : base à Mumbai, serveur en Oregon)
 *   BENCH_N=60                               # réservations par compte
 *
 * Vraie app Express (src/app), vraies routes, jeton signé. Un relais TCP local retarde chaque
 * paquet pour reproduire la distance serveur ↔ base ; sans lui tout répond en 1 ms et rien ne se voit.
 * Sortie : par route, médiane de 5 appels, nombre de commandes Mongo, taille de la réponse.
 */
process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'silent';
process.env.JWT_SECRET = 'bench_jwt_secret_'.padEnd(64, 'x');
process.env.ENCRYPTION_KEY = 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
process.env.IDENTITY_CACHE_IN_TESTS = '1'; // comme en production (cache 60 s du groupe d'identité)
const OLD = process.env.BENCH_OLD === '1';
if (OLD) process.env.PERF_657 = 'off';
const RTT = Number(process.env.BENCH_RTT_MS || 130);
const N = Number(process.env.BENCH_N || 60);

const net = require('net');
const http = require('http');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

// Firebase n'est pas configuré sur le banc : module remplacé par un faux (aucun push ne part).
{
  const fp = require.resolve('../src/config/firebaseAdmin');
  const fake = { messaging: () => ({ sendEachForMulticast: async (m) => ({ successCount: (m.tokens || []).length, failureCount: 0, responses: [] }) }), auth: () => ({}) };
  require.cache[fp] = { id: fp, filename: fp, loaded: true, exports: fake, children: [], paths: [] };
}

const oid = () => new mongoose.Types.ObjectId();
const tok = (id, role) => `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET, { expiresIn: '1h' })}`;

function delayProxy(targetPort, halfMs) {
  return new Promise((resolve) => {
    const srv = net.createServer((c) => {
      const u = net.connect(targetPort, '127.0.0.1');
      const pipe = (a, b) => {
        a.on('data', (d) => setTimeout(() => { if (!b.destroyed) b.write(d); }, halfMs));
        a.on('close', () => setTimeout(() => b.destroy(), halfMs + 5));
        a.on('error', () => b.destroy());
      };
      pipe(c, u); pipe(u, c);
    });
    srv.listen(0, '127.0.0.1', () => resolve(srv));
  });
}

async function seed() {
  const db = mongoose.connection.db;
  const now = new Date();
  const day = 86400000;
  const O = oid(); const S = oid(); const W = oid();
  const owners = Array.from({ length: 15 }, () => oid());
  const sitters = Array.from({ length: 10 }, () => oid());
  const walkers = Array.from({ length: 5 }, () => oid());
  const user = (id, name, i, extra = {}) => ({
    _id: id, name, email: `${name.toLowerCase().replace(/[^a-z]/g, '')}${i}@bench657.test`, status: 'active', verified: true,
    mobile: `06${String(10000000 + i)}`, address: `${i} rue du Banc, Paris`, city: 'Paris', country: 'FR', currency: 'EUR',
    avatar: { url: `https://res.cloudinary.com/bench/image/upload/a${i}.jpg`, publicId: `a${i}` },
    location: { type: 'Point', coordinates: [2.35 + i / 1000, 48.85], city: 'Paris', lat: 48.85, lng: 2.35 + i / 1000 },
    rating: 4.5, reviewsCount: 3, createdAt: now, updatedAt: now, ...extra,
  });
  await db.collection('owners').insertMany([user(O, 'Camille Durand', 0), ...owners.map((id, i) => user(id, `Proprio Banc${i}`, 100 + i))]);
  await db.collection('sitters').insertMany([user(S, 'Sarah Martin', 1, { hourlyRate: 12, dailyRate: 40, bio: 'Gardienne du banc de mesure.' }), ...sitters.map((id, i) => user(id, `Gardien Banc${i}`, 200 + i, { hourlyRate: 10 + i, dailyRate: 35 + i }))]);
  await db.collection('walkers').insertMany([user(W, 'Paul Petit', 2), ...walkers.map((id, i) => user(id, `Promeneur Banc${i}`, 300 + i))]);
  // Au-delà du seuil CONTACTS_FREE_UNTIL_USERS (700) : c'est l'état de la production (≈ 750 comptes).
  await db.collection('owners').insertMany(Array.from({ length: 720 }, (_, i) => ({ name: `Foule ${i}`, email: `foule${i}@bench657.test`, status: 'active', createdAt: now, updatedAt: now })));

  const mkPet = (ownerId, i) => ({
    _id: oid(), ownerId, petName: `Rex${i}`, breed: 'Golden retriever', category: 'dog', weight: '28', height: '55', colour: 'doré',
    vaccination: 'à jour', medicationAllergies: 'aucune', bio: 'Très gentil, adore les balades au parc. '.repeat(6),
    passportNumber: 'FR123456', chipNumber: '250268500000000', regularVet: { name: 'Dr Banc', phone: '0140000000', address: '1 rue Véto' },
    emergencyVet: { name: 'Urgences', phone: '0150000000', address: '2 rue Véto' }, healthInsurance: { name: 'Assur', number: 'X1' },
    habits: { energyLevel: 'high', likes: 'la balle', dislikes: 'les chats', food: 'croquettes 2 fois par jour', remarks: 'RAS' },
    avatar: { url: `https://res.cloudinary.com/bench/image/upload/p${i}.jpg`, publicId: `p${i}` },
    images: Array.from({ length: 6 }, (_, k) => ({ url: `https://res.cloudinary.com/bench/image/upload/p${i}_${k}.jpg`, publicId: `p${i}_${k}` })),
    videos: [], createdAt: now, updatedAt: now,
  });
  const myPets = [mkPet(O, 0), mkPet(O, 1)];
  const theirPets = owners.map((id, i) => mkPet(id, 10 + i));
  await db.collection('pets').insertMany([...myPets, ...theirPets]);

  const STATUS = [
    ['paid', 'paid'], ['agreed', 'pending'], ['accepted', 'pending'], ['cancelled', 'cancelled'], ['pending', 'pending'],
    ['completed', 'paid'], ['refunded', 'refunded'], ['cancelled', 'cancelled'],
  ];
  const bookings = []; const applications = []; const posts = []; const reviews = [];
  const mkBooking = (i, ownerId, sitterId, walkerId, petIds) => {
    const [status, paymentStatus] = STATUS[i % STATUS.length];
    const start = new Date(now.getTime() + (i - 20) * day);
    return {
      _id: oid(), ownerId, sitterId: sitterId || null, walkerId: walkerId || null, petIds, status, paymentStatus,
      description: `Garde numéro ${i}, appelez-moi au 06 12 34 56 78 si besoin.`, date: start, startDate: start, endDate: new Date(start.getTime() + day),
      timeSlot: '09:00', serviceType: walkerId ? 'dog_walking' : 'pet_sitting', duration: 60, meetingPoint: i % 3 ? '' : '12 rue du Rendez-vous',
      pricing: { basePrice: 30, pricingTier: 'daily', appliedRate: 30, totalDays: 1, totalHours: 0, totalPrice: 36, commission: 6, netPayout: 30, currency: 'EUR', addOns: [] },
      handover: {}, createdAt: new Date(now.getTime() - i * 3600000), updatedAt: new Date(now.getTime() - i * 60000),
    };
  };
  for (let i = 0; i < N; i += 1) {
    // Propriétaire O : N réservations réparties sur 10 gardiens + 5 promeneurs.
    const walk = i % 4 === 3;
    const b = mkBooking(i, O, walk ? null : sitters[i % sitters.length], walk ? walkers[i % walkers.length] : null, [myPets[i % 2]._id]);
    bookings.push(b);
    // Gardienne S : N réservations réparties sur 15 propriétaires.
    const o = owners[i % owners.length];
    const b2 = mkBooking(i + 1000, o, S, null, [theirPets[i % owners.length]._id]);
    bookings.push(b2);
    const post = { _id: oid(), ownerId: o, postType: 'request', status: 'open', hidden: false, body: `Demande ${i} : garde de Rex, tel 06 11 22 33 44`,
      serviceTypes: ['pet_sitting'], petIds: [theirPets[i % owners.length]._id], location: { city: 'Paris', lat: 48.85, lng: 2.35, coordinates: [2.35, 48.85], type: 'Point' },
      startDate: b2.startDate, endDate: b2.endDate, reservedBy: { bookingId: null }, images: [], videos: [], likes: [], comments: [], createdAt: b2.createdAt, updatedAt: b2.updatedAt };
    posts.push(post);
    applications.push({ _id: oid(), ownerId: o, sitterId: S, postId: post._id, petIds: b2.petIds, status: i % 3 === 0 ? 'accepted' : 'pending',
      bookingId: i % 3 === 0 ? b2._id : null, description: `Bonjour, je suis disponible (${i}).`, serviceType: 'pet_sitting',
      serviceDate: b2.startDate, startDate: b2.startDate, endDate: b2.endDate, pricing: b2.pricing, createdAt: b2.createdAt, updatedAt: b2.updatedAt });
    // Candidatures reçues par le propriétaire O.
    const myPost = { ...post, _id: oid(), ownerId: O, petIds: [myPets[0]._id], body: `Ma demande ${i}` };
    posts.push(myPost);
    applications.push({ _id: oid(), ownerId: O, sitterId: sitters[i % sitters.length], postId: myPost._id, petIds: [myPets[0]._id], status: 'pending',
      bookingId: null, description: `Je peux garder Rex (${i}), mon insta @banc`, serviceType: 'pet_sitting', serviceDate: b.startDate, startDate: b.startDate,
      endDate: b.endDate, pricing: b.pricing, createdAt: b.createdAt, updatedAt: b.updatedAt });
  }
  owners.forEach((o, i) => { for (let k = 0; k < 3; k += 1) reviews.push({ reviewerId: sitters[k], reviewerModel: 'Sitter', revieweeId: o, revieweeModel: 'Owner', rating: 3 + ((i + k) % 3), comment: 'ok', createdAt: now }); });
  await db.collection('bookings').insertMany(bookings);
  await db.collection('applications').insertMany(applications);
  await db.collection('posts').insertMany(posts);
  await db.collection('reviews').insertMany(reviews);

  // Conversations : O ↔ 15 prestataires, S ↔ 15 propriétaires, avec quelques messages.
  const convs = []; const msgs = [];
  const mkConv = (ownerId, sitterId, walkerId, i) => {
    const c = { _id: oid(), ownerId, sitterId: sitterId || null, walkerId: walkerId || null, lastMessage: `Dernier message ${i}`, lastMessageAt: new Date(now.getTime() - i * 60000),
      ownerUnreadCount: i % 2, sitterUnreadCount: i % 3, walkerUnreadCount: 0, clearedFor: [], createdAt: now, updatedAt: new Date(now.getTime() - i * 60000) };
    convs.push(c);
    for (let k = 0; k < 4; k += 1) msgs.push({ conversationId: c._id, senderId: k % 2 ? ownerId : (sitterId || walkerId), senderModel: k % 2 ? 'Owner' : (sitterId ? 'Sitter' : 'Walker'), body: `msg ${k}`, createdAt: new Date(now.getTime() - (i * 60 + k) * 1000) });
  };
  sitters.forEach((s, i) => mkConv(O, s, null, i));
  walkers.forEach((w, i) => mkConv(O, null, w, 20 + i));
  owners.forEach((o, i) => mkConv(o, S, null, 40 + i));
  await db.collection('conversations').insertMany(convs);
  await db.collection('messages').insertMany(msgs);
  return { O, S, W };
}

function call(port, path, auth) {
  return new Promise((resolve, reject) => {
    const t0 = process.hrtime.bigint();
    const req = http.get({ host: '127.0.0.1', port, path, headers: { Authorization: auth, 'X-App-Version': '657', 'X-App-Platform': 'ios' } }, (res) => {
      const chunks = [];
      res.on('data', (d) => chunks.push(d));
      res.on('end', () => resolve({ ms: Number(process.hrtime.bigint() - t0) / 1e6, status: res.statusCode, body: Buffer.concat(chunks) }));
    });
    req.on('error', reject);
  });
}

(async () => {
  const mongo = await MongoMemoryServer.create();
  const realPort = Number(new URL(mongo.getUri()).port);
  // Jeu de données posé SANS délai (connexion directe), mesure faite À TRAVERS le relais.
  await mongoose.connect(mongo.getUri());
  const ids = await seed();
  await mongoose.disconnect();
  const proxy = await delayProxy(realPort, Math.round(RTT / 2));
  let commands = 0;
  await mongoose.connect(`mongodb://127.0.0.1:${proxy.address().port}/test?directConnection=true`, { monitorCommands: true });
  let trace = null; let traceT0 = 0n;
  mongoose.connection.getClient().on('commandStarted', (e) => {
    if (['hello', 'ismaster', 'ping', 'endSessions'].includes(e.commandName)) return;
    commands += 1;
    // BENCH_TRACE=1 : suite des lectures du dernier appel (ms depuis le début, commande, collection).
    if (trace) trace.push(`${String(Math.round(Number(process.hrtime.bigint() - traceT0) / 1e6)).padStart(5)} ms  ${e.commandName} ${e.command[e.commandName]}`);
  });
  const app = require('../src/app');
  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;

  const routes = [
    ['owner', ids.O, '/api/v1/bookings/my'],
    ['sitter', ids.S, '/api/v1/bookings/my'],
    ['owner', ids.O, '/api/v1/bookings/my?limit=20'],
    ['owner', ids.O, '/api/v1/applications/my'],
    ['sitter', ids.S, '/api/v1/applications/my'],
    ['sitter', ids.S, '/api/v1/posts/requests'],
    ['owner', ids.O, '/api/v1/conversations/list'],
    ['sitter', ids.S, '/api/v1/conversations/list'],
    ['owner', ids.O, '/api/v1/users/me/profile'],
  ];
  const only = process.env.BENCH_ONLY ? new RegExp(process.env.BENCH_ONLY) : null;
  const out = [];
  for (const [role, id, path] of routes) {
    if (only && !only.test(path)) continue;
    const auth = tok(id, role);
    await call(port, path, auth); // échauffement (caches de 60 s et 10 min remplis, comme un serveur en service)
    const runs = [];
    let last; let cmd = 0;
    const RUNS = Number(process.env.BENCH_RUNS || 5);
    for (let i = 0; i < RUNS; i += 1) {
      commands = 0;
      if (process.env.BENCH_TRACE === '1' && i === RUNS - 1) { trace = []; traceT0 = process.hrtime.bigint(); }
      last = await call(port, path, auth); // eslint-disable-line no-await-in-loop
      cmd = commands;
      runs.push(last.ms);
    }
    if (trace) { console.log(`\n--- ${role} ${path}`); console.log(trace.join('\n')); trace = null; }
    runs.sort((a, b) => a - b);
    out.push({ route: `${role} ${path}`, status: last.status, 'médiane ms': Math.round(runs[Math.floor(runs.length / 2)]), 'min ms': Math.round(runs[0]), 'commandes Mongo': cmd, octets: last.body.length });
  }
  console.log(`\nBanc 657 — ${OLD ? 'AVANT (PERF_657=off, comme la 656)' : 'APRÈS (657)'} — aller-retour base simulé ${RTT} ms — ${N} réservations par compte`);
  console.table(out);
  if (process.env.BENCH_DUMP) require('fs').writeFileSync(process.env.BENCH_DUMP, JSON.stringify(out, null, 1));
  server.close(); await mongoose.disconnect(); proxy.close(); await mongo.stop();
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
