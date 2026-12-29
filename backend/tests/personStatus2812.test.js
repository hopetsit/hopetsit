// 28/12/2026 (BOB, décision écrite de Daniel : « Oui, toute la personne ») — suspendre, bannir ou réactiver UN profil
// agit sur TOUS les profils de la même personne (même e-mail), comme « Bloquer » le faisait déjà.
// Constat de ZOE : profil gardien banni, la même personne gardait tout l'accès de son profil propriétaire et y recevait
// en direct les messages adressés au gardien banni. Vraie application, vraies routes de l'admin, Mongo en mémoire.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';

jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.setTimeout(30000);

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let app; let emitter; let S; let M; let seq = 0; let closed;
const tok = (id, role) => `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET, { expiresIn: '1h' })}`;
const admin = () => tok(new mongoose.Types.ObjectId(), 'admin');
const act = (id, action, body) => request(app).post(`/api/v1/admin/users/${id}/${action}`).set('Authorization', admin()).send(body);
/** Une personne = le même e-mail sur 2 ou 3 profils. Rend { owner, sitter, walker } (identifiants en texte). */
const person = async (roles = ['owner', 'sitter', 'walker'], over = {}) => {
  seq += 1; const email = `personne${seq}-statut2812@example.test`; const out = {};
  for (const r of roles) out[r] = String((await M[r].create({ name: `Personne ${seq}`, email, password: 'x'.repeat(12), status: 'active', ...(over[r] || {}) }))._id); // eslint-disable-line no-await-in-loop
  return out;
};
const state = async (p) => { const o = {}; for (const r of Object.keys(p)) { const d = await M[r].findById(p[r]).select('status banReason bannedAt').lean(); o[r] = d ? [d.status, d.banReason || '', !!d.bannedAt] : null; } return o; }; // eslint-disable-line no-await-in-loop
const rooms = () => closed.map(([room]) => room).sort();
const fakeIo = () => { closed = []; const room = (name) => ({ disconnectSockets: (c) => { closed.push([name, c]); }, emit: () => {}, fetchSockets: async () => [] }); return { in: room, to: room, emit: () => {}, fetchSockets: async () => [] }; };

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  app = require('../src/app'); emitter = require('../src/sockets/emitter'); S = require('../src/sockets');
  M = { owner: require('../src/models/Owner'), sitter: require('../src/models/Sitter'), walker: require('../src/models/Walker') };
}, 120000);
afterAll(async () => { delete process.env.PERSON_STATUS_2812; emitter.setSocketServer(null); await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(() => { delete process.env.PERSON_STATUS_2812; jest.restoreAllMocks(); emitter.setSocketServer(fakeIo()); });

describe('suspendre ou bannir un profil : toute la personne', () => {
  test('suspendre le gardien → ses 3 profils sont suspendus avec le motif, leurs 3 salles fermées ; la réponse de la route ne change pas', async () => {
    const p = await person(); const autre = await person(['owner', 'sitter']);
    const r = await act(p.sitter, 'suspend', { role: 'sitter', reason: 'essai de suspension' });
    expect(r.status).toBe(200);
    expect(Object.keys(r.body).sort()).toEqual(['_id', 'banReason', 'status']);
    expect(r.body).toMatchObject({ _id: p.sitter, status: 'suspended', banReason: 'essai de suspension' });
    expect(await state(p)).toEqual({ owner: ['suspended', 'essai de suspension', false], sitter: ['suspended', 'essai de suspension', false], walker: ['suspended', 'essai de suspension', false] });
    expect(rooms()).toEqual([`user:owner:${p.owner}`, `user:sitter:${p.sitter}`, `user:walker:${p.walker}`].sort());
    expect(closed.every(([, c]) => c === true)).toBe(true);
    expect(await state(autre)).toEqual({ owner: ['active', '', false], sitter: ['active', '', false] }); // une autre personne : rien
  });
  test('bannir le propriétaire → tous ses profils sont bannis, avec la date', async () => {
    const p = await person(['owner', 'sitter']);
    const r = await act(p.owner, 'ban', { role: 'owner', reason: 'arnaque' });
    expect(r.status).toBe(200);
    expect(Object.keys(r.body).sort()).toEqual(['_id', 'banReason', 'bannedAt', 'status']);
    expect(await state(p)).toEqual({ owner: ['banned', 'arnaque', true], sitter: ['banned', 'arnaque', true] });
    expect(rooms()).toEqual([`user:owner:${p.owner}`, `user:sitter:${p.sitter}`].sort());
  });
  test('le trou relevé par ZOE est fermé : gardien banni → le profil propriétaire de la même personne est refusé sur les routes ET en temps réel', async () => {
    const p = await person(['owner', 'sitter']);
    expect((await request(app).get('/api/v1/posts/my').set('Authorization', tok(p.owner, 'owner'))).status).toBe(200);
    await act(p.sitter, 'ban', { role: 'sitter', reason: 'essai' });
    const h = await request(app).get('/api/v1/posts/my').set('Authorization', tok(p.owner, 'owner'));
    expect(h.status).toBe(401); expect(h.body).toMatchObject({ error: 'Account banned.', status: 'banned' });
    let err = 'pas appelé'; await S.socketAuth2812({ handshake: { auth: { token: tok(p.owner, 'owner').slice(7) } } }, (e) => { err = e ? e.message : null; });
    expect(err).toBe('ACCOUNT_BLOCKED');
  });
  test('suspendre ne « débannit » pas : un autre profil déjà banni reste banni, avec son motif', async () => {
    const p = await person(['owner', 'sitter', 'walker'], { owner: { status: 'banned', banReason: 'ancien motif', bannedAt: new Date() } });
    await act(p.sitter, 'suspend', { role: 'sitter', reason: 'nouveau' });
    expect(await state(p)).toEqual({ owner: ['banned', 'ancien motif', true], sitter: ['suspended', 'nouveau', false], walker: ['suspended', 'nouveau', false] });
    expect(rooms()).toEqual([`user:sitter:${p.sitter}`, `user:walker:${p.walker}`].sort()); // le profil déjà banni n'est pas retouché
  });
  test('bannir aggrave : un autre profil seulement suspendu passe à banni', async () => {
    const p = await person(['owner', 'sitter'], { owner: { status: 'suspended', banReason: 'avant' } });
    await act(p.sitter, 'ban', { role: 'sitter', reason: 'grave' });
    expect(await state(p)).toEqual({ owner: ['banned', 'grave', true], sitter: ['banned', 'grave', true] });
  });
  test('vieux compte sans champ « status » sur un autre profil : il est suspendu aussi', async () => {
    const p = await person(['owner', 'sitter']);
    await M.owner.collection.updateOne({ _id: new mongoose.Types.ObjectId(p.owner) }, { $unset: { status: '' } });
    await act(p.sitter, 'suspend', { role: 'sitter', reason: 'essai' });
    expect((await state(p)).owner).toEqual(['suspended', 'essai', false]);
  });
});

describe('réactiver un profil : toute la personne', () => {
  test('après une SUSPENSION, réactiver un profil rend l\'accès à tous, motif effacé, aucune salle fermée', async () => {
    const p = await person();
    await act(p.walker, 'suspend', { role: 'walker', reason: 'essai' });
    closed.length = 0;
    const r = await act(p.owner, 'reactivate', { role: 'owner' });
    expect(r.status).toBe(200);
    expect(Object.keys(r.body).sort()).toEqual(['_id', 'status']);
    expect(await state(p)).toEqual({ owner: ['active', '', false], sitter: ['active', '', false], walker: ['active', '', false] });
    expect(closed).toEqual([]);
    expect((await request(app).get('/api/v1/posts/my').set('Authorization', tok(p.owner, 'owner'))).status).toBe(200);
  });

  // Recommandation de ZOE (29/12, cas C1) : « réactiver » ne lève JAMAIS un bannissement sur les autres profils.
  test('après un BANNISSEMENT, réactiver un profil ne rouvre que celui-là : les autres restent bannis (il faut « Débloquer », avec un motif)', async () => {
    const p = await person();
    await act(p.walker, 'ban', { role: 'walker', reason: 'essai' });
    expect((await act(p.owner, 'reactivate', { role: 'owner' })).status).toBe(200);
    expect(await state(p)).toEqual({ owner: ['active', '', false], sitter: ['banned', 'essai', true], walker: ['banned', 'essai', true] });
    expect((await act(p.sitter, 'unblock', { role: 'sitter' })).status).toBe(400); // motif obligatoire
    expect((await act(p.sitter, 'unblock', { role: 'sitter', reason: 'vérifié avec Daniel' })).status).toBe(200);
    expect(await state(p)).toEqual({ owner: ['active', '', false], sitter: ['active', '', false], walker: ['active', '', false] });
  });

  test('blocage AUTOMATIQUE (les 3 profils bannis ensemble), puis « réactiver » sans motif sur un profil : les autres restent bloqués', async () => {
    const { setBlocked } = require('../src/utils/userBlock590');
    const p = await person(['owner', 'sitter']);
    await setBlocked('sitter', p.sitter, true, 'Automatique : affiche avec coordonnées envoyée en photo dans le chat');
    expect((await act(p.owner, 'reactivate', { role: 'owner' })).status).toBe(200);
    const s = await state(p);
    expect(s.owner).toEqual(['active', '', false]);
    expect(s.sitter[0]).toBe('banned');
    expect(s.sitter[1]).toContain('Automatique');
  });

  // Retouches demandées par ZOE (3e contrôle, cas C2) : réactiver ne rouvre que ce qui avait été fermé ENSEMBLE.
  test('gardien suspendu pour un retard, propriétaire banni pour une arnaque : réactiver le gardien ne débannit PAS le propriétaire', async () => {
    const quand = new Date();
    const p = await person(['owner', 'sitter', 'walker'], { owner: { status: 'banned', banReason: 'arnaque avérée', bannedAt: quand }, sitter: { status: 'suspended', banReason: 'retard' } });
    const r = await act(p.sitter, 'reactivate', { role: 'sitter' });
    expect(r.status).toBe(200);
    expect(await state(p)).toEqual({ owner: ['banned', 'arnaque avérée', true], sitter: ['active', '', false], walker: ['active', '', false] });
    expect((await request(app).get('/api/v1/posts/my').set('Authorization', tok(p.owner, 'owner'))).status).toBe(401);
  });

  test.each([
    ['même statut, motif différent', { status: 'suspended', banReason: 'motif A' }, { status: 'suspended', banReason: 'motif B' }, ['suspended', 'motif B', false]],
    ['même motif, statut différent', { status: 'banned', banReason: 'même motif', bannedAt: new Date() }, { status: 'suspended', banReason: 'même motif' }, ['suspended', 'même motif', false]],
    ['l\'autre est banni sans motif, celui-ci avec', { status: 'banned', banReason: 'motif', bannedAt: new Date() }, { status: 'banned', banReason: '', bannedAt: new Date() }, ['banned', '', true]],
    ['celui-ci sans motif, l\'autre avec', { status: 'suspended', banReason: '' }, { status: 'suspended', banReason: 'motif' }, ['suspended', 'motif', false]],
  ])('réactiver le propriétaire — %s : l\'autre profil reste fermé', async (nom, owner, sitter, attendu) => {
    const p = await person(['owner', 'sitter'], { owner, sitter });
    expect((await act(p.owner, 'reactivate', { role: 'owner' })).status).toBe(200);
    expect(await state(p)).toEqual({ owner: ['active', '', false], sitter: attendu });
  });

  test('réactiver un profil qui n\'était PAS fermé ne rouvre rien chez les autres', async () => {
    const p = await person(['owner', 'sitter'], { sitter: { status: 'banned', banReason: '', bannedAt: new Date() } });
    expect((await act(p.owner, 'reactivate', { role: 'owner' })).status).toBe(200);
    expect(await state(p)).toEqual({ owner: ['active', '', false], sitter: ['banned', '', true] });
  });

  test('fermés ensemble SANS motif (texte vide ou champ absent) : réactiver l\'un rouvre les autres', async () => {
    const p = await person();
    await act(p.owner, 'suspend', { role: 'owner' });
    expect(await state(p)).toEqual({ owner: ['suspended', '', false], sitter: ['suspended', '', false], walker: ['suspended', '', false] });
    await M.walker.collection.updateOne({ _id: new mongoose.Types.ObjectId(p.walker) }, { $unset: { banReason: '' } }); // vieux compte : champ absent
    expect((await act(p.sitter, 'reactivate', { role: 'sitter' })).status).toBe(200);
    expect(await state(p)).toEqual({ owner: ['active', '', false], sitter: ['active', '', false], walker: ['active', '', false] });
  });

  test('motif long (plus de 300 caractères) : rangé à l\'identique sur les autres profils, donc la réactivation les retrouve', async () => {
    const p = await person(['owner', 'sitter']);
    const long = 'm'.repeat(450);
    await act(p.owner, 'suspend', { role: 'owner', reason: long });
    expect((await M.sitter.findById(p.sitter).lean()).banReason).toBe(long);
    await act(p.sitter, 'reactivate', { role: 'sitter' });
    expect(await state(p)).toEqual({ owner: ['active', '', false], sitter: ['active', '', false] });
  });

  // ── Cas écrits par ZOE (contrôle du 29/12) : mes 23 premiers tests laissaient passer P5, P26 et P24. ──
  test('P5 — bannir : un AUTRE profil déjà banni garde son motif et sa date', async () => {
    const d0 = new Date('2026-11-01T10:00:00.000Z');
    const p = await person(['owner', 'sitter'], { owner: { status: 'banned', banReason: 'ancien motif', bannedAt: d0 } });
    await act(p.sitter, 'ban', { role: 'sitter', reason: 'nouveau motif' });
    const o = await M.owner.findById(p.owner).lean(); const s = await M.sitter.findById(p.sitter).lean();
    expect([o.status, o.banReason, new Date(o.bannedAt).toISOString()]).toEqual(['banned', 'ancien motif', d0.toISOString()]);
    expect([s.status, s.banReason]).toEqual(['banned', 'nouveau motif']);
  });

  test('P26 — suspendre : un AUTRE profil déjà suspendu garde son motif', async () => {
    const p = await person(['owner', 'sitter', 'walker'], { owner: { status: 'suspended', banReason: 'retard' } });
    await act(p.sitter, 'suspend', { role: 'sitter', reason: 'autre chose' });
    expect(await state(p)).toEqual({ owner: ['suspended', 'retard', false], sitter: ['suspended', 'autre chose', false], walker: ['suspended', 'autre chose', false] });
  });

  test('P24 — deux profils de MÊME identifiant (après un changement de profil) : suspendre l\'un ferme l\'autre, réactiver l\'un rouvre l\'autre', async () => {
    const p = await person(['owner']);
    const same = new mongoose.Types.ObjectId(p.owner);
    await M.sitter.collection.insertOne({ _id: same, name: 'Jumeau', email: (await M.owner.findById(p.owner).lean()).email, password: 'x', status: 'active', oldId: same });
    const both = async () => ({ owner: (await M.owner.findById(p.owner).lean()).status, sitter: (await M.sitter.findById(p.owner).lean()).status });
    await act(p.owner, 'suspend', { role: 'sitter', reason: 'jumeau' });
    expect(await both()).toEqual({ owner: 'suspended', sitter: 'suspended' });
    await act(p.owner, 'reactivate', { role: 'owner' });
    expect(await both()).toEqual({ owner: 'active', sitter: 'active' });
  });

  test('P6 — réactiver ne touche pas un profil déjà actif (ni sa date de modification)', async () => {
    const p = await person(['owner', 'sitter', 'walker'], { sitter: { status: 'suspended', banReason: 'm' }, walker: { status: 'suspended', banReason: 'm' } });
    const avant = await M.owner.findById(p.owner).lean();
    const out = await require('../src/utils/userBlock590').setPersonStatus2812('sitter', p.sitter, 'reactivate', '', { status: 'suspended', banReason: 'm' });
    const apres = await M.owner.findById(p.owner).lean();
    expect(out.profiles.map((q) => q.role)).toEqual(['walker']);
    expect(String(apres.updatedAt)).toBe(String(avant.updatedAt));
  });

  test.each([['null', null, 'null'], ['zéro', 0, '0'], ['absent', undefined, '']])('motif envoyé sous une forme inhabituelle (%s) : le même texte est rangé partout, donc la réactivation rouvre toute la personne', async (nom, reason, rangé) => {
    const p = await person(['owner', 'sitter']);
    await act(p.sitter, 'suspend', { role: 'sitter', ...(reason === undefined ? {} : { reason }) });
    expect(await state(p)).toEqual({ owner: ['suspended', rangé, false], sitter: ['suspended', rangé, false] });
    await act(p.sitter, 'reactivate', { role: 'sitter' });
    expect(await state(p)).toEqual({ owner: ['active', '', false], sitter: ['active', '', false] });
  });

  test('le journal nomme chaque autre profil touché (rôle et identifiant)', async () => {
    const logger = require('../src/utils/logger');
    const lines = []; const spy = jest.spyOn(logger, 'info').mockImplementation((m) => { lines.push(String(m)); });
    const p = await person();
    await act(p.sitter, 'ban', { role: 'sitter', reason: 'essai' });
    spy.mockRestore();
    const line = lines.find((l) => l.includes('autre(s) profil(s) de la même personne'));
    expect(line).toContain(`ban sitter ${p.sitter}`);
    expect(line).toContain(`owner ${p.owner}`);
    expect(line).toContain(`walker ${p.walker}`);
  });

  test('profil créé à l\'instant : le regroupement est relu en base (pas de mémoire d\'une minute)', async () => {
    const ig = require('../src/utils/identityGroup');
    const spy = jest.spyOn(ig, 'invalidateIdentityGroup');
    const p = await person(['owner', 'sitter']);
    await act(p.owner, 'suspend', { role: 'owner', reason: 'essai' });
    expect(spy).toHaveBeenCalledWith(p.owner);
  });
});

describe('garde-fous', () => {
  test('personne à un seul profil : exactement comme avant', async () => {
    const p = await person(['sitter']);
    expect((await act(p.sitter, 'ban', { role: 'sitter', reason: 'seul' })).status).toBe(200);
    expect(await state(p)).toEqual({ sitter: ['banned', 'seul', true] });
    expect(rooms()).toEqual([`user:sitter:${p.sitter}`]);
  });
  test('profil introuvable (404) ou rôle inconnu (400) : rien ne change pour personne', async () => {
    const p = await person(['owner', 'sitter']);
    expect((await act(String(new mongoose.Types.ObjectId()), 'ban', { role: 'sitter', reason: 'x' })).status).toBe(404);
    expect((await act(p.sitter, 'ban', { role: 'admin', reason: 'x' })).status).toBe(400);
    expect((await act(p.sitter, 'suspend', { reason: 'x' })).status).toBe(400);
    expect(await state(p)).toEqual({ owner: ['active', '', false], sitter: ['active', '', false] });
    expect(closed).toEqual([]);
  });
  test('regroupement douteux (plus d\'un profil par rôle pour « une » personne) : seul le profil demandé est touché, jamais un inconnu', async () => {
    const p = await person(['owner', 'sitter']); const inconnu = await person(['owner']);
    const ig = require('../src/utils/identityGroup');
    jest.spyOn(ig, 'identityGroup').mockResolvedValue({ ids: [p.sitter, p.owner, inconnu.owner], docs: [{ id: p.sitter, model: 'Sitter' }, { id: p.owner, model: 'Owner' }, { id: inconnu.owner, model: 'Owner' }], set: new Set([p.sitter, p.owner, inconnu.owner]) });
    expect((await act(p.sitter, 'ban', { role: 'sitter', reason: 'essai' })).status).toBe(200);
    expect(await state(p)).toEqual({ owner: ['active', '', false], sitter: ['banned', 'essai', true] });
    expect(await state(inconnu)).toEqual({ owner: ['active', '', false] });
    const { setPersonStatus2812 } = require('../src/utils/userBlock590');
    expect((await setPersonStatus2812('sitter', p.sitter, 'ban', 'x')).skipped).toBe('ambiguous');
  });
  test('panne du regroupement : la route répond quand même 200 et le profil demandé est bien traité', async () => {
    const p = await person(['owner', 'sitter']);
    jest.spyOn(require('../src/utils/identityGroup'), 'identityGroup').mockRejectedValue(new Error('base injoignable'));
    expect((await act(p.sitter, 'suspend', { role: 'sitter', reason: 'essai' })).status).toBe(200);
    expect(await state(p)).toEqual({ owner: ['active', '', false], sitter: ['suspended', 'essai', false] });
    const { setPersonStatus2812 } = require('../src/utils/userBlock590');
    expect(await setPersonStatus2812('sitter', p.sitter, 'ban', 'x')).toMatchObject({ ok: false, skipped: 'error', profiles: [] });
    expect(await setPersonStatus2812('admin', p.sitter, 'ban', 'x')).toMatchObject({ ok: false, skipped: 'bad_input' });
    expect(await setPersonStatus2812('sitter', p.sitter, 'supprimer', 'x')).toMatchObject({ ok: false, skipped: 'bad_input' });
  });
  test('coupe-circuit PERSON_STATUS_2812=off : retour à « un seul profil »', async () => {
    process.env.PERSON_STATUS_2812 = 'off';
    const p = await person(['owner', 'sitter']);
    await act(p.sitter, 'ban', { role: 'sitter', reason: 'essai' });
    expect(await state(p)).toEqual({ owner: ['active', '', false], sitter: ['banned', 'essai', true] });
    expect(rooms()).toEqual([`user:sitter:${p.sitter}`]);
  });
  test('« Bloquer » et « Débloquer » (déjà sur toute la personne) : inchangés', async () => {
    const p = await person(['owner', 'sitter']);
    const b = await act(p.sitter, 'block', { role: 'sitter', reason: 'essai de blocage' });
    expect(b.status).toBe(200); expect(b.body.profiles).toHaveLength(2);
    expect(await state(p)).toEqual({ owner: ['banned', 'essai de blocage', true], sitter: ['banned', 'essai de blocage', true] });
    const u = await act(p.sitter, 'unblock', { role: 'sitter', reason: 'essai de déblocage' });
    expect(u.status).toBe(200);
    expect(await state(p)).toEqual({ owner: ['active', '', false], sitter: ['active', '', false] });
  });
});
