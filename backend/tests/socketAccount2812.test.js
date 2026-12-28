// 28/12/2026 (BOB, ordre de Daniel « fini tout, l'app doit être nickel ») — connexions en temps réel : un compte effacé,
// suspendu ou banni n'entre plus ; ses connexions déjà ouvertes sont fermées tout de suite là où il est effacé ou bloqué,
// et un balayage chaque minute ferme celles qui auraient été manquées. Retouches après le contrôle de ZOE du 28/12.
// Le VRAI contrôle d'entrée du serveur (celui passé à io.use) et le VRAI balayage, sur une vraie base en mémoire.
// Les connexions sont jouées par de faux objets (le client socket.io n'est pas installé sur ce projet).
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';

jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.setTimeout(30000);

const fs = require('fs');
const path = require('path');
const http = require('http');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let S; let app; let emitter; let seq = 0;
const request = require('supertest');
const COLL = { owner: 'owners', sitter: 'sitters', walker: 'walkers' };
const sign = (payload, secret = process.env.JWT_SECRET) => jwt.sign(payload, secret, { expiresIn: '1h' });
const mk = async (role, over = {}) => { seq += 1; return String((await mongoose.connection.db.collection(COLL[role]).insertOne({ name: `Compte ${seq}`, email: `socket${seq}-2812@example.test`, status: 'active', verified: true, ...over })).insertedId); };
const rm = (role, id) => mongoose.connection.db.collection(COLL[role]).deleteOne({ _id: new mongoose.Types.ObjectId(id) });
/** Joue une arrivée de connexion : rend { err, user } après le contrôle d'entrée. */
const enter = async (handshake) => {
  const socket = { handshake, data: undefined }; let err = 'pas appelé'; let calls = 0;
  await S.socketAuth2812(socket, (e) => { calls += 1; err = e ? e.message : null; });
  expect(calls).toBe(1);
  return { err, user: socket.data && socket.data.user };
};
const byToken = (id, role) => enter({ auth: { token: sign({ id, role }) } });

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  S = require('../src/sockets');
  emitter = require('../src/sockets/emitter');
  app = require('../src/app');
}, 120000);
afterAll(async () => { delete process.env.SOCKET_ACCOUNT_CHECK_2812; await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(() => { delete process.env.SOCKET_ACCOUNT_CHECK_2812; jest.restoreAllMocks(); jest.useRealTimers(); emitter.setSocketServer(null); });

describe('entrée d\'une connexion en temps réel', () => {
  test.each(['owner', 'sitter', 'walker'])('%s existant : entre, et la connexion porte son identifiant et son rôle (comme avant)', async (role) => {
    const id = await mk(role);
    expect(await byToken(id, role)).toEqual({ err: null, user: { id, role } });
    // … aussi quand le jeton arrive par l'en-tête Authorization (app Flutter).
    expect(await enter({ headers: { authorization: `Bearer ${sign({ id, role })}` } })).toEqual({ err: null, user: { id, role } });
  });
  test.each(['owner', 'sitter', 'walker'])('%s EFFACÉ : refusé (ACCOUNT_DELETED), rien n\'est posé sur la connexion', async (role) => {
    const id = await mk(role);
    await rm(role, id);
    expect(await byToken(id, role)).toEqual({ err: 'ACCOUNT_DELETED', user: undefined });
  });
  test('jeton arrivant par l\'en-tête Authorization SEUL (app) : effacé et banni refusés aussi', async () => {
    const gone = await mk('owner'); await rm('owner', gone); const ban = await mk('sitter', { status: 'banned' });
    expect(await enter({ headers: { authorization: `Bearer ${sign({ id: gone, role: 'owner' })}` } })).toEqual({ err: 'ACCOUNT_DELETED', user: undefined });
    expect(await enter({ headers: { authorization: `Bearer ${sign({ id: ban, role: 'sitter' })}` } })).toEqual({ err: 'ACCOUNT_BLOCKED', user: undefined });
  });
  test('vieux compte SANS champ « status » (la lecture brute n\'applique pas la valeur par défaut) : en règle, il entre', async () => {
    const id = String((await mongoose.connection.db.collection('owners').insertOne({ name: 'Ancien compte', email: 'ancien-socket2812@example.test' })).insertedId);
    expect(await byToken(id, 'owner')).toEqual({ err: null, user: { id, role: 'owner' } });
  });
  test('rôle que le serveur ne pose jamais (« Owner », « staff », vide) : refusé, il sauterait le contrôle du compte', async () => {
    const id = await mk('owner');
    for (const role of ['Owner', 'SITTER', 'staff', 'guest', ' owner']) expect((await byToken(id, role)).err).toBe('AUTH_INVALID'); // eslint-disable-line no-await-in-loop
    process.env.SOCKET_ACCOUNT_CHECK_2812 = 'off';
    expect((await byToken(id, 'Owner')).err).toBeNull(); // coupe-circuit : comportement d'avant
  });
  test('base qui ne répond plus : l\'entrée n\'attend pas plus de 4 secondes, puis la connexion passe', async () => {
    const id = await mk('owner'); const token = sign({ id, role: 'owner' });
    jest.spyOn(require('../src/models/Owner'), 'findById').mockImplementation(() => ({ select: () => ({ lean: () => new Promise(() => {}) }) }));
    jest.useFakeTimers();
    let done = null; const socket = { handshake: { auth: { token } } };
    const p = S.socketAuth2812(socket, (e) => { done = e ? e.message : 'entré'; });
    await jest.advanceTimersByTimeAsync(3900); expect(done).toBeNull();
    await jest.advanceTimersByTimeAsync(200); await p;
    expect(done).toBe('entré');
    jest.useRealTimers();
    expect(await S.orAfter2812(Promise.resolve('vite'), 50, 'tard')).toBe('vite');
    await expect(S.orAfter2812(Promise.reject(new Error('panne')), 50, 'tard')).rejects.toThrow('panne');
  });
  test('identifiant jamais vu, ou mal formé dans un jeton pourtant bien signé : refusé pareil', async () => {
    expect((await byToken(String(new mongoose.Types.ObjectId()), 'owner')).err).toBe('ACCOUNT_DELETED');
    expect((await byToken('pas-un-identifiant', 'sitter')).err).toBe('ACCOUNT_DELETED');
    expect((await enter({ auth: { token: sign({ id: { $ne: null }, role: 'owner' }) } })).err).toBe('ACCOUNT_DELETED');
  });
  test.each([['suspended', 'sitter'], ['banned', 'walker'], ['banned', 'owner']])('compte %s (%s) : refusé (ACCOUNT_BLOCKED)', async (status, role) => {
    const id = await mk(role, { status });
    expect(await byToken(id, role)).toEqual({ err: 'ACCOUNT_BLOCKED', user: undefined });
  });
  test('un profil effacé ne ferme pas l\'autre profil de la même personne (même identifiant après un changement de rôle)', async () => {
    const id = await mk('owner');
    await mongoose.connection.db.collection('sitters').insertOne({ _id: new mongoose.Types.ObjectId(id), name: 'Même personne', email: 'meme-socket2812@example.test', status: 'active' });
    await rm('sitter', id);
    expect((await byToken(id, 'sitter')).err).toBe('ACCOUNT_DELETED');
    expect((await byToken(id, 'owner')).err).toBeNull();
  });
  test('admin (pas de fiche propriétaire, gardien ou promeneur) : pas concerné', async () => {
    const id = String(new mongoose.Types.ObjectId());
    expect(await byToken(id, 'admin')).toEqual({ err: null, user: { id, role: 'admin' } });
  });
  test('ce qui ne change pas : sans jeton, jeton faux ou périmé, jeton sans rôle', async () => {
    const id = await mk('owner');
    expect((await enter({})).err).toBe('AUTH_REQUIRED');
    expect((await enter({ auth: { token: 'pas-un-jeton' } })).err).toBe('AUTH_FAILED');
    expect((await enter({ auth: { token: sign({ id, role: 'owner' }, 'autre_secret') } })).err).toBe('AUTH_FAILED');
    expect((await enter({ auth: { token: jwt.sign({ id, role: 'owner' }, process.env.JWT_SECRET, { expiresIn: -10 }) } })).err).toBe('AUTH_FAILED');
    expect((await enter({ auth: { token: sign({ id }) } })).err).toBe('AUTH_INVALID');
  });
  test('panne de la base : le chat n\'est pas coupé (la connexion passe), aucune exception', async () => {
    const id = await mk('owner');
    jest.spyOn(require('../src/models/Owner'), 'findById').mockImplementation(() => { throw new Error('base injoignable'); });
    expect((await byToken(id, 'owner')).err).toBeNull();
  });
  test('coupe-circuit SOCKET_ACCOUNT_CHECK_2812=off : comportement d\'avant (seule la signature compte)', async () => {
    process.env.SOCKET_ACCOUNT_CHECK_2812 = 'off';
    const gone = String(new mongoose.Types.ObjectId()); const banned = await mk('sitter', { status: 'banned' });
    expect((await byToken(gone, 'owner')).err).toBeNull();
    expect((await byToken(banned, 'sitter')).err).toBeNull();
  });
});

describe('balayage des connexions déjà ouvertes', () => {
  const sock = (id, role) => ({ data: { user: { id, role } }, disconnect: jest.fn() });
  const io = (list) => ({ fetchSockets: async () => list });

  test('ferme celles d\'un compte effacé, suspendu ou banni ; ne touche ni les comptes en règle ni l\'admin', async () => {
    const ok = await mk('owner'); const gone = await mk('sitter'); const susp = await mk('walker', { status: 'suspended' }); const ban = await mk('owner', { status: 'banned' });
    await rm('sitter', gone);
    const a1 = sock(ok, 'owner'); const a2 = sock(ok, 'owner'); const g1 = sock(gone, 'sitter'); const g2 = sock(gone, 'sitter'); const s1 = sock(susp, 'walker'); const b1 = sock(ban, 'owner');
    const adm = sock(String(new mongoose.Types.ObjectId()), 'admin'); const vide = { data: {}, disconnect: jest.fn() }; const sans = { disconnect: jest.fn() };
    const r = await S.sweepSockets2812(io([a1, a2, g1, g2, s1, b1, adm, vide, sans]));
    expect(r).toEqual({ checked: 4, closed: 4 });
    for (const s of [g1, g2, s1, b1]) { expect(s.disconnect).toHaveBeenCalledTimes(1); expect(s.disconnect).toHaveBeenCalledWith(true); }
    for (const s of [a1, a2, adm, vide, sans]) expect(s.disconnect).not.toHaveBeenCalled();
  });
  test('vieux compte sans champ « status » : jamais fermé ; même identifiant sous 2 rôles : seul le profil effacé est fermé', async () => {
    const ancien = String((await mongoose.connection.db.collection('walkers').insertOne({ name: 'Ancien', email: 'ancien-balayage2812@example.test' })).insertedId);
    const id = await mk('owner');
    await mongoose.connection.db.collection('sitters').insertOne({ _id: new mongoose.Types.ObjectId(id), name: 'Même personne', email: 'meme-balayage2812@example.test', status: 'active' });
    await rm('sitter', id);
    const sA = sock(ancien, 'walker'); const sO = sock(id, 'owner'); const sS = sock(id, 'sitter');
    expect(await S.sweepSockets2812(io([sA, sO, sS]))).toEqual({ checked: 3, closed: 1 });
    expect(sS.disconnect).toHaveBeenCalledWith(true);
    expect(sA.disconnect).not.toHaveBeenCalled(); expect(sO.disconnect).not.toHaveBeenCalled();
  });
  test('compte bloqué PUIS débloqué entre deux balayages : sa connexion suivante n\'est pas fermée', async () => {
    const id = await mk('sitter', { status: 'suspended' });
    const s = sock(id, 'sitter');
    expect((await S.sweepSockets2812(io([s]))).closed).toBe(1);
    await mongoose.connection.db.collection('sitters').updateOne({ _id: new mongoose.Types.ObjectId(id) }, { $set: { status: 'active' } });
    const s2 = sock(id, 'sitter');
    expect(await S.sweepSockets2812(io([s2]))).toEqual({ checked: 1, closed: 0 });
    expect(s2.disconnect).not.toHaveBeenCalled();
  });
  test('panne de la base, liste des connexions illisible, connexion déjà partie : personne n\'est coupé à tort, aucune exception', async () => {
    const ok = await mk('owner'); const a = sock(ok, 'owner');
    jest.spyOn(require('../src/models/Owner'), 'find').mockImplementation(() => { throw new Error('base injoignable'); });
    expect(await S.sweepSockets2812(io([a]))).toEqual({ checked: 1, closed: 0 });
    expect(a.disconnect).not.toHaveBeenCalled();
    jest.restoreAllMocks();
    expect(await S.sweepSockets2812({ fetchSockets: async () => { throw new Error('adaptateur muet'); } })).toEqual({ checked: 0, closed: 0 });
    expect(await S.sweepSockets2812(null)).toEqual({ checked: 0, closed: 0 });
    const gone = String(new mongoose.Types.ObjectId()); const parti = { data: { user: { id: gone, role: 'owner' } }, disconnect: () => { throw new Error('déjà partie'); } };
    expect(await S.sweepSockets2812(io([parti]))).toEqual({ checked: 1, closed: 0 });
  });
  test('base qui ne répond plus PENDANT le balayage : il n\'attend pas plus de 4 secondes et ne coupe personne', async () => {
    const ok = await mk('owner'); const a = sock(ok, 'owner');
    jest.spyOn(require('../src/models/Owner'), 'find').mockImplementation(() => ({ select: () => ({ lean: () => new Promise(() => {}) }) }));
    jest.useFakeTimers();
    let r = null; const p = S.sweepSockets2812(io([a])).then((x) => { r = x; });
    await jest.advanceTimersByTimeAsync(3900); expect(r).toBeNull();
    await jest.advanceTimersByTimeAsync(200); await p;
    jest.useRealTimers();
    expect(r).toEqual({ checked: 1, closed: 0 });
    expect(a.disconnect).not.toHaveBeenCalled();
  });
  test('liste de tous les serveurs illisible (Redis en panne) : les connexions de CE serveur sont quand même balayées', async () => {
    const gone = String(new mongoose.Types.ObjectId()); const ok = await mk('owner');
    const g = sock(gone, 'sitter'); const a = sock(ok, 'owner');
    const r = await S.sweepSockets2812({ fetchSockets: async () => { throw new Error('timeout reached'); }, local: { fetchSockets: async () => [g, a] } });
    expect(r).toEqual({ checked: 2, closed: 1 });
    expect(g.disconnect).toHaveBeenCalledWith(true); expect(a.disconnect).not.toHaveBeenCalled();
    expect(await S.sweepSockets2812({ fetchSockets: async () => { throw new Error('x'); }, local: { fetchSockets: async () => { throw new Error('y'); } } })).toEqual({ checked: 0, closed: 0 });
  });
  test('coupe-circuit : rien n\'est fermé', async () => {
    process.env.SOCKET_ACCOUNT_CHECK_2812 = 'off';
    const s = sock(String(new mongoose.Types.ObjectId()), 'owner');
    expect(await S.sweepSockets2812(io([s]))).toEqual({ checked: 0, closed: 0 });
    expect(s.disconnect).not.toHaveBeenCalled();
  });
});

describe('branchement', () => {
  test('le vrai serveur en temps réel utilise CE contrôle d\'entrée (et lui seul), et son minuteur d\'une minute balaie vraiment, sans retenir le processus', async () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'sockets', 'index.js'), 'utf8');
    expect((src.match(/^\s*io\.use\(/gm) || []).length).toBe(1); // un seul contrôle d'entrée : pas d'ancien bloc resté à côté
    expect(S.SWEEP_MS_2812).toBe(60 * 1000);
    const setI = jest.spyOn(global, 'setInterval'); const clearI = jest.spyOn(global, 'clearInterval');
    const server = http.createServer();
    const io = S(server);
    // Le contrôle d'entrée réellement posé sur le serveur (liste interne de socket.io 4) : le nôtre, et rien d'autre.
    expect(io.of('/')._fns).toEqual([S.socketAuth2812]);
    const call = setI.mock.calls.findIndex((c) => c[1] === S.SWEEP_MS_2812);
    expect(call).toBeGreaterThanOrEqual(0);
    const timer = setI.mock.results[call].value;
    expect(timer.hasRef()).toBe(false);
    expect(clearI.mock.calls.some((c) => c[0] === timer)).toBe(false); // le minuteur n'est pas arrêté après sa création
    // Ce que fait le minuteur quand il sonne : il balaie CE serveur et ferme la connexion d'un compte effacé.
    const gone = { data: { user: { id: String(new mongoose.Types.ObjectId()), role: 'owner' } }, disconnect: jest.fn() };
    jest.spyOn(io, 'fetchSockets').mockResolvedValue([gone]);
    setI.mock.calls[call][0]();
    for (let i = 0; i < 100 && !gone.disconnect.mock.calls.length; i += 1) await new Promise((r) => { setTimeout(r, 20); }); // eslint-disable-line no-await-in-loop
    expect(gone.disconnect).toHaveBeenCalledWith(true);
    clearInterval(timer);
    await new Promise((r) => { io.close(() => r()); });
  });
});

// ───────────── fermeture IMMÉDIATE là où le compte est effacé, suspendu ou banni (proposée par ZOE) ─────────────
describe('fermeture immédiate des connexions à la source', () => {
  const admin = () => `Bearer ${sign({ id: String(new mongoose.Types.ObjectId()), role: 'admin' })}`;
  let closed;
  const fakeIo = () => { closed = []; const room = (name) => ({ disconnectSockets: (close) => { closed.push([name, close]); }, emit: () => {}, fetchSockets: async () => [] }); return { in: room, to: room, emit: () => {}, fetchSockets: async () => [] }; };
  beforeEach(() => { emitter.setSocketServer(fakeIo()); });
  afterAll(() => { emitter.setSocketServer(null); });

  test.each([['suspend', 'sitter'], ['ban', 'walker'], ['ban', 'owner']])('admin : %s d\'un %s → sa salle est fermée tout de suite ; réactiver ne ferme rien', async (action, role) => {
    const id = await mk(role);
    const r = await request(app).post(`/api/v1/admin/users/${id}/${action}`).set('Authorization', admin()).send({ role, reason: 'essai' });
    expect(r.status).toBe(200);
    expect(closed).toEqual([[`user:${role}:${id}`, true]]);
    closed.length = 0;
    expect((await request(app).post(`/api/v1/admin/users/${id}/reactivate`).set('Authorization', admin()).send({ role })).status).toBe(200);
    expect(closed).toEqual([]);
  });
  test('admin : profil introuvable → rien n\'est fermé', async () => {
    const r = await request(app).post(`/api/v1/admin/users/${String(new mongoose.Types.ObjectId())}/ban`).set('Authorization', admin()).send({ role: 'owner' });
    expect(r.status).toBe(404);
    expect(closed).toEqual([]);
  });
  test.each([['owners', 'owner'], ['sitters', 'sitter'], ['walkers', 'walker']])('admin : effacer un profil (/admin/%s/:id) → sa salle est fermée tout de suite', async (seg, role) => {
    const id = await mk(role);
    expect((await request(app).delete(`/api/v1/admin/${seg}/${id}`).set('Authorization', admin())).status).toBe(200);
    expect(closed).toEqual([[`user:${role}:${id}`, true]]);
  });
  test('« Bloquer » (utils/userBlock590, aussi utilisé par le blocage automatique) : fermé au blocage, pas au déblocage', async () => {
    const { setBlocked } = require('../src/utils/userBlock590');
    const id = await mk('sitter');
    const r = await setBlocked('sitter', id, true, 'essai');
    expect(r.ok).toBe(true);
    expect(closed).toEqual(r.profiles.map((p) => [`user:${p.role}:${p.id}`, true]));
    expect(closed.some(([room]) => room === `user:sitter:${id}`)).toBe(true);
    closed.length = 0;
    expect((await setBlocked('sitter', id, false)).ok).toBe(true);
    expect(closed).toEqual([]);
  });
  test('« Bloquer » une personne à DEUX profils (même e-mail) : les deux salles sont fermées, chacune une fois', async () => {
    const { setBlocked, personProfiles } = require('../src/utils/userBlock590');
    const Owner = require('../src/models/Owner'); const Sitter = require('../src/models/Sitter');
    seq += 1; const email = `deux-profils${seq}-socket2812@example.test`;
    const o = String((await Owner.create({ name: 'Deux Profils', email, password: 'x'.repeat(12), status: 'active' }))._id);
    const s = String((await Sitter.create({ name: 'Deux Profils', email, password: 'x'.repeat(12), status: 'active' }))._id);
    const profils = await personProfiles('sitter', s);
    expect(profils.map((p) => `${p.role}:${p.id}`).sort()).toEqual([`owner:${o}`, `sitter:${s}`].sort()); // le serveur voit bien UNE personne
    const r = await setBlocked('sitter', s, true, 'essai');
    expect(r.ok).toBe(true);
    expect(closed.map(([room]) => room).sort()).toEqual([`user:owner:${o}`, `user:sitter:${s}`].sort());
    expect(closed.every(([, close]) => close === true)).toBe(true);
  });
  test.each(['owner', 'sitter', 'walker'])('« Supprimer mon compte » (DELETE /users/me) d\'un %s : la salle de CE profil est fermée tout de suite, et elle seule', async (role) => {
    const id = await mk(role);
    process.env.ACCOUNT_GONE_2812 = 'on';
    const r = await request(app).delete('/api/v1/users/me').set('Authorization', `Bearer ${sign({ id, role })}`);
    expect(r.status).toBe(200);
    expect(closed).toEqual([[`user:${role}:${id}`, true]]);
  });
  test('Redis en panne : les connexions de CE serveur sont fermées sans passer par lui ; identifiant en majuscules : même salle', async () => {
    const local = []; const partout = [];
    emitter.setSocketServer({ local: { in: (room) => ({ disconnectSockets: (c) => { local.push([room, c]); } }) }, in: (room) => ({ disconnectSockets: (c) => { partout.push([room, c]); } }) });
    expect(emitter.disconnectUser2812('sitter', 'ABCDEF0123456789ABCDEF01')).toBe(true);
    expect(local).toEqual([['user:sitter:abcdef0123456789abcdef01', true]]);
    expect(partout).toEqual([['user:sitter:abcdef0123456789abcdef01', true]]);
    // La fermeture locale plante : celle de tous les serveurs est tentée quand même.
    const partout2 = [];
    emitter.setSocketServer({ local: { in: () => { throw new Error('x'); } }, in: (room) => ({ disconnectSockets: (c) => { partout2.push([room, c]); } }) });
    expect(emitter.disconnectUser2812('owner', 'abc')).toBe(true);
    expect(partout2).toEqual([['user:owner:abc', true]]);
  });
  test('jamais bloquant : sans serveur en temps réel, avec un serveur qui plante, ou coupe-circuit → l\'action aboutit quand même', async () => {
    emitter.setSocketServer(null);
    expect(emitter.disconnectUser2812('owner', 'x')).toBe(false);
    emitter.setSocketServer({ in: () => { throw new Error('adaptateur muet'); } });
    expect(emitter.disconnectUser2812('owner', 'x')).toBe(false);
    const id = await mk('sitter');
    expect((await request(app).post(`/api/v1/admin/users/${id}/ban`).set('Authorization', admin()).send({ role: 'sitter' })).status).toBe(200);
    emitter.setSocketServer(fakeIo());
    expect(emitter.disconnectUser2812('', 'x')).toBe(false); expect(emitter.disconnectUser2812('owner', '')).toBe(false);
    expect(emitter.disconnectUser2812('Owner', 'abc')).toBe(true); expect(closed).toEqual([['user:owner:abc', true]]); // même salle quelle que soit la casse
    process.env.SOCKET_ACCOUNT_CHECK_2812 = 'off'; closed.length = 0;
    expect(emitter.disconnectUser2812('owner', 'abc')).toBe(false); expect(closed).toEqual([]);
  });
});
