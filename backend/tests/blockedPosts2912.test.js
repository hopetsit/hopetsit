// 29/12/2026 (BOB, ordre écrit de Daniel : « fais-le après ») — les publications en ligne d'un compte bloqué ou suspendu
// sont masquées toutes seules, et celles-là seulement reviennent quand le compte est débloqué (utils/blockedPosts2912).
// Constat : deux faux propriétaires bloqués le 29/12, leur demande restait en ligne et recevait encore des candidatures.
// Vraie application, vraies routes de l'admin, Mongo en mémoire.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';

jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.setTimeout(30000);

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let app; let M; let Post; let Booking; let rule; let seq = 0;
const tok = (id, role) => `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET, { expiresIn: '1h' })}`;
const admin = () => tok(new mongoose.Types.ObjectId(), 'admin');
const act = (id, action, body) => request(app).post(`/api/v1/admin/users/${id}/${action}`).set('Authorization', admin()).send(body);
const modPost = (id, action, body) => request(app).post(`/api/v1/admin/posts/${id}/${action}`).set('Authorization', admin()).send(body);
const day = (n) => new Date(Date.now() + n * 86400000);

/** Une personne = le même e-mail sur ses profils. Rend { owner, sitter, walker } (identifiants en texte). */
const person = async (roles = ['owner'], over = {}) => {
  seq += 1; const email = `personne${seq}-demandes2912@example.test`; const out = {};
  for (const r of roles) out[r] = String((await M[r].create({ name: `Personne ${seq}`, email, password: 'x'.repeat(12), status: 'active', ...(over[r] || {}) }))._id); // eslint-disable-line no-await-in-loop
  return out;
};
/** Une demande en ligne, dans une zone fictive (jamais une vraie ville). */
const demande = async (ownerId, over = {}) => String((await Post.create({
  ownerId, postType: 'request', body: 'Garde de Rex', serviceTypes: ['pet_sitting'],
  startDate: day(20), endDate: day(22), location: { city: 'Zone test', lat: -35, lng: -30 }, ...over,
}))._id);
const lire = async (id) => {
  const p = await Post.findById(id).select('hidden hiddenWhy2712 bannedAt bannedBy bannedReason blockedHidden2912At blockedKept2912At moderationNote status').lean();
  return p && { hidden: p.hidden === true, why: p.hiddenWhy2712 || '', banned: !!p.bannedAt, by: p.bannedBy || '', marque: !!p.blockedHidden2912At, gardee: !!p.blockedKept2912At, note: p.moderationNote || '', status: p.status };
};
const enLigne = { hidden: false, why: '', banned: false, by: '', marque: false };
const publiques = async () => (await request(app).get('/api/v1/posts/requests/public?limit=50')).body;
const idsPublics = async () => { const b = await publiques(); const l = b.posts || b.requests || b.items || b; return (Array.isArray(l) ? l : []).map((p) => String(p.id || p._id)); };

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  app = require('../src/app');
  M = { owner: require('../src/models/Owner'), sitter: require('../src/models/Sitter'), walker: require('../src/models/Walker') };
  Post = require('../src/models/Post'); Booking = require('../src/models/Booking'); rule = require('../src/utils/blockedPosts2912');
}, 120000);
afterAll(async () => { rule.stop(); delete process.env.BLOCKED_POSTS_2912; delete process.env.PERSON_STATUS_2812; await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(() => { delete process.env.BLOCKED_POSTS_2912; delete process.env.PERSON_STATUS_2812; jest.restoreAllMocks(); });

describe('bloquer un compte : ses publications en ligne sont masquées', () => {
  test('« Bloquer » le propriétaire → ses 2 demandes en ligne sont masquées avec la marque ; la réponse de la route ne change pas', async () => {
    const p = await person(['owner', 'sitter']); const autre = await person(['owner']);
    const a = await demande(p.owner); const b = await demande(p.owner, { postType: 'media', body: 'Rex au parc', images: [{ url: 'https://example.test/rex.jpg', publicId: 'rex-2912' }] });
    const tiers = await demande(autre.owner);
    expect(await idsPublics()).toEqual(expect.arrayContaining([a, tiers]));

    const r = await act(p.owner, 'block', { role: 'owner', reason: 'faux propriétaire' });
    expect(r.status).toBe(200);
    expect(Object.keys(r.body).sort()).toEqual(['blocked', 'ok', 'profiles']);
    for (const id of [a, b]) {
      const s = await lire(id); // eslint-disable-line no-await-in-loop
      expect(s).toMatchObject({ hidden: true, why: '', banned: true, by: rule.AUTO_BY, marque: true });
      expect(s.note).toMatch(/masquée : compte bloqué ou suspendu \(automatique\)$/);
    }
    expect((await Post.findById(a).select('bannedReason').lean()).bannedReason).toBe(rule.REASON);
    expect(await lire(tiers)).toMatchObject(enLigne); // une autre personne : rien
    const pub = await idsPublics();
    expect(pub).toContain(tiers); expect(pub).not.toContain(a); // elle a quitté la liste publique des demandes
  });

  test('ce qui n\'est pas « en ligne » n\'est jamais touché : demande terminée, masquée à la main, en attente de l\'app', async () => {
    const p = await person(['owner']);
    const finie = await demande(p.owner, { status: 'closed', closedAt: new Date() });
    const main = await demande(p.owner);
    expect((await modPost(main, 'ban', { reason: 'photo interdite' })).status).toBe(200);
    const avantMain = await lire(main);
    const app2712 = await demande(p.owner, { hidden: true, hiddenWhy2712: 'app', appPending2712At: new Date() });

    expect((await act(p.owner, 'ban', { role: 'owner', reason: 'arnaque' })).status).toBe(200);
    expect(await lire(finie)).toMatchObject({ ...enLigne, status: 'closed' });
    expect(await lire(main)).toEqual(avantMain); // masquée par l'admin : ni marque, ni nouvelle ligne
    expect(avantMain).toMatchObject({ hidden: true, marque: false }); expect(avantMain.by).not.toBe(rule.AUTO_BY);
    expect(await lire(app2712)).toMatchObject({ hidden: true, why: 'app', banned: false, marque: false });
    expect(require('../src/utils/appOnly2712').isWaiting(await Post.findById(app2712).lean())).toBe(true); // elle attend toujours l'app
  });

  test('« Suspendre » le profil gardien → toute la personne : les demandes de son profil propriétaire sont masquées', async () => {
    const p = await person(['owner', 'sitter']); const a = await demande(p.owner);
    const r = await act(p.sitter, 'suspend', { role: 'sitter', reason: 'essai' });
    expect(r.status).toBe(200);
    expect(Object.keys(r.body).sort()).toEqual(['_id', 'banReason', 'status']); // réponse inchangée
    expect((await M.owner.findById(p.owner).lean()).status).toBe('suspended');
    expect(await lire(a)).toMatchObject({ hidden: true, by: rule.AUTO_BY, marque: true });
  });

  test('« Bannir » par la route (trou relevé par ZOE) → les demandes en ligne du profil sont masquées ; réponse inchangée', async () => {
    const p = await person(['owner']); const a = await demande(p.owner);
    const r = await act(p.owner, 'ban', { role: 'owner', reason: 'arnaque' });
    expect(r.status).toBe(200);
    expect(Object.keys(r.body).sort()).toEqual(['_id', 'banReason', 'bannedAt', 'status']);
    expect(await lire(a)).toMatchObject({ hidden: true, by: rule.AUTO_BY, marque: true });
    expect(await idsPublics()).not.toContain(a);
  });

  test('le blocage automatique (même fonction que « Bloquer ») masque aussi les demandes', async () => {
    const p = await person(['owner']); const a = await demande(p.owner);
    const r = await require('../src/utils/userBlock590').setBlocked('owner', p.owner, true, 'Automatique : affiche avec coordonnées');
    expect(r).toMatchObject({ ok: true, blocked: true });
    expect(await lire(a)).toMatchObject({ hidden: true, marque: true });
  });

  test('bloquer deux fois de suite ne change rien de plus (une seule ligne dans l\'historique)', async () => {
    const p = await person(['owner']); const a = await demande(p.owner);
    await act(p.owner, 'block', { role: 'owner', reason: 'une fois' });
    const un = await lire(a);
    await act(p.owner, 'block', { role: 'owner', reason: 'deux fois' });
    await act(p.owner, 'ban', { role: 'owner', reason: 'trois fois' });
    expect(await lire(a)).toEqual(un);
    expect(un.note.match(/automatique/g)).toHaveLength(1);
  });

  test('une personne sans profil propriétaire (gardien seul) : rien à masquer, aucune erreur', async () => {
    const p = await person(['sitter']);
    expect((await act(p.sitter, 'block', { role: 'sitter', reason: 'spam' })).status).toBe(200);
    expect(await rule.sync('sitter', p.sitter)).toMatchObject({ ok: true, skipped: 'no_owner', hidden: [], restored: [] });
  });
});

describe('une réservation payée en cours : sa demande n\'est pas touchée', () => {
  const resa = async (p, postId, over = {}) => {
    const b = await Booking.create({
      ownerId: p.owner, sitterId: p.gardien, petIds: [], date: day(20).toISOString().slice(0, 10), timeSlot: 'morning', serviceType: 'pet_sitting',
      status: 'paid', paymentStatus: 'paid', pricing: { basePrice: 50, totalPrice: 60, commission: 10, netPayout: 50, currency: 'EUR' }, ...over,
    });
    await Post.updateOne({ _id: postId }, { $set: { 'reservedBy.bookingId': b._id, 'reservedBy.providerRole': 'sitter', 'reservedBy.providerId': p.gardien, 'reservedBy.reservedAt': new Date() } });
    return String(b._id);
  };
  test('payée et pas finie → laissée telle quelle ; les autres demandes du compte sont masquées', async () => {
    const p = await person(['owner']); p.gardien = (await person(['sitter'])).sitter;
    const payee = await demande(p.owner); const libre = await demande(p.owner);
    await resa(p, payee);
    await act(p.owner, 'block', { role: 'owner', reason: 'litige' });
    expect(await lire(payee)).toMatchObject(enLigne);
    expect(await lire(libre)).toMatchObject({ hidden: true, marque: true });
    expect(await rule.sync('owner', p.owner)).toMatchObject({ ok: true, hidden: [], kept: [payee] });
    expect(await lire(payee)).toMatchObject({ gardee: true }); expect(await lire(libre)).toMatchObject({ gardee: false });
  });

  test('cas relevé par ZOE : la réservation payée est annulée PENDANT le blocage → la demande libérée est masquée à la revue', async () => {
    const p = await person(['owner']); p.gardien = (await person(['sitter'])).sitter;
    const payee = await demande(p.owner); const b = await resa(p, payee);
    await act(p.owner, 'ban', { role: 'owner', reason: 'litige' });
    expect(await rule.recheckKept()).toMatchObject({ ok: true, hidden: [] }); // toujours payée et en cours : rien
    expect(await lire(payee)).toMatchObject({ ...enLigne, gardee: true });

    // la réservation est remboursée et libère sa demande (comme bookingController et directBookingClosesRequest1812)
    await Booking.updateOne({ _id: b }, { $set: { status: 'refunded', paymentStatus: 'refunded' } });
    await Post.updateOne({ _id: payee }, { $set: { reservedBy: { bookingId: null, providerRole: null, providerId: null, providerName: '', reservedAt: null } } });
    const r = await rule.recheckKept();
    expect(r).toMatchObject({ ok: true, hidden: [payee] });
    expect(await lire(payee)).toMatchObject({ hidden: true, by: rule.AUTO_BY, marque: true, gardee: false });
    expect(await idsPublics()).not.toContain(payee);
    await act(p.owner, 'unblock', { role: 'owner', reason: 'bloqué par erreur' }); // et elle revient au déblocage
    expect(await lire(payee)).toMatchObject(enLigne);
  });

  test('réservation annulée mais demande pas encore libérée → masquée à la revue aussi', async () => {
    const p = await person(['owner']); p.gardien = (await person(['sitter'])).sitter;
    const payee = await demande(p.owner); const b = await resa(p, payee);
    await act(p.owner, 'block', { role: 'owner', reason: 'litige' });
    await Booking.updateOne({ _id: b }, { $set: { status: 'cancelled' } });
    expect((await rule.recheckKept()).hidden).toEqual([payee]);
  });

  test('compte débloqué avant la fin du service → la note s\'efface, la revue ne masque rien', async () => {
    const p = await person(['owner']); p.gardien = (await person(['sitter'])).sitter;
    const payee = await demande(p.owner); await resa(p, payee);
    await act(p.owner, 'block', { role: 'owner', reason: 'erreur' });
    await act(p.owner, 'unblock', { role: 'owner', reason: 'bloqué par erreur' });
    expect(await lire(payee)).toMatchObject({ ...enLigne, gardee: false });
    await Post.updateOne({ _id: payee }, { $set: { blockedKept2912At: new Date() } }); // note restée par accident
    expect(await rule.recheckKept()).toMatchObject({ ok: true, hidden: [], cleared: 1 });
    expect(await lire(payee)).toMatchObject({ ...enLigne, gardee: false });
  });

  test('la revue ne regarde que les demandes notées : jamais celles d\'un compte bloqué avant la règle', async () => {
    const vieux = await person(['owner'], { owner: { status: 'banned', banReason: 'ancien blocage', bannedAt: new Date() } });
    const a = await demande(vieux.owner);
    const r = await rule.recheckKept();
    expect(r.hidden).not.toContain(a);
    expect(await lire(a)).toMatchObject(enLigne);
  });

  test('contrôle de ZOE : la revue ne re-masque pas une AUTRE demande que l\'admin a remise en ligne à la main', async () => {
    const p = await person(['owner']); p.gardien = (await person(['sitter'])).sitter;
    const payee = await demande(p.owner); await resa(p, payee); const autre = await demande(p.owner);
    await act(p.owner, 'ban', { role: 'owner', reason: 'litige' });
    expect(await lire(autre)).toMatchObject({ hidden: true, marque: true });
    expect((await modPost(autre, 'unban', { reason: 'je la remets' })).status).toBe(200);
    expect(await rule.recheckKept()).toMatchObject({ ok: true, hidden: [] });
    expect(await lire(autre)).toMatchObject(enLigne); // la décision de l'admin tient
    expect(await lire(payee)).toMatchObject({ ...enLigne, gardee: true });
  });

  test('contrôle de ZOE, course avec un déblocage : la revue n\'écrit que sur une demande encore notée', async () => {
    const p = await person(['owner']); p.gardien = (await person(['sitter'])).sitter;
    const payee = await demande(p.owner); const b = await resa(p, payee); const libre = await demande(p.owner);
    await act(p.owner, 'block', { role: 'owner', reason: 'erreur' });
    await Booking.updateOne({ _id: b }, { $set: { status: 'cancelled' } }); // la revue aurait à masquer « payee »
    await act(p.owner, 'unblock', { role: 'owner', reason: 'bloqué par erreur' }); // … mais le déblocage passe avant
    // forme 1 : la revue, avec un statut « bloqué » périmé, appelle le masquage du propriétaire
    expect(await rule.hideOwner(p.owner, { onlyNoted: true })).toMatchObject({ hidden: [] });
    // forme 2 : elle avait déjà LU la demande à masquer avant le déblocage, et écrit après
    const perime = [{ _id: new mongoose.Types.ObjectId(payee), moderationNote: '', reservedBy: { bookingId: null } }];
    jest.spyOn(Post, 'find').mockImplementationOnce(() => ({ select: () => ({ lean: async () => perime }) }));
    expect(await rule.hideOwner(p.owner, { onlyNoted: true })).toMatchObject({ hidden: [] });
    jest.restoreAllMocks();
    expect(await lire(payee)).toMatchObject({ ...enLigne, gardee: false }); expect(await lire(libre)).toMatchObject(enLigne);
    expect(await idsPublics()).toContain(libre); // (« payee » porte encore sa réservation annulée : hors liste publique, mais pas masquée)
  });

  test('une note restée sur une demande masquée à la main ou terminée est effacée par la revue', async () => {
    const p = await person(['owner']); p.gardien = (await person(['sitter'])).sitter;
    const a = await demande(p.owner); await resa(p, a); const c = await demande(p.owner); await resa(p, c);
    await act(p.owner, 'ban', { role: 'owner', reason: 'litige' });
    await modPost(a, 'ban', { reason: 'contenu interdit' }); // masquée à la main : la note n'a plus d'objet
    await Post.updateOne({ _id: c }, { $set: { status: 'closed', closedAt: new Date() } });
    const r = await rule.recheckKept();
    expect(r).toMatchObject({ ok: true, hidden: [] }); expect(r.cleared).toBeGreaterThanOrEqual(2);
    expect(await lire(a)).toMatchObject({ hidden: true, marque: false, gardee: false });
    expect(await lire(c)).toMatchObject({ hidden: false, gardee: false, status: 'closed' });
  });

  test('le minuteur lance vraiment la revue, et index.js le démarre', async () => {
    const p = await person(['owner']); p.gardien = (await person(['sitter'])).sitter;
    const payee = await demande(p.owner); const b = await resa(p, payee);
    await act(p.owner, 'ban', { role: 'owner', reason: 'litige' });
    await Booking.updateOne({ _id: b }, { $set: { status: 'refunded', paymentStatus: 'refunded' } });
    expect(rule.start({ everyMs: 40 })).toBe(true);
    for (let i = 0; i < 100 && !(await lire(payee)).hidden; i += 1) await new Promise((r) => setTimeout(r, 30)); // eslint-disable-line no-await-in-loop
    rule.stop();
    expect(await lire(payee)).toMatchObject({ hidden: true, marque: true });
    const index = require('fs').readFileSync(require('path').join(__dirname, '../src/index.js'), 'utf8');
    expect(index).toContain("require('./utils/blockedPosts2912').start()");
  });

  test('la revue : coupe-circuit, panne, démarrage en double', async () => {
    process.env.BLOCKED_POSTS_2912 = 'off';
    expect(await rule.recheckKept()).toMatchObject({ ok: true, skipped: 'off', examined: 0 });
    delete process.env.BLOCKED_POSTS_2912;
    jest.spyOn(Post, 'find').mockImplementation(() => { throw new Error('panne'); });
    expect(await rule.recheckKept()).toMatchObject({ ok: false, skipped: 'error' });
    jest.restoreAllMocks();
    expect(rule.start({ everyMs: 3600000 })).toBe(true); expect(rule.start()).toBe(false); // un seul minuteur
    rule.stop(); expect(rule.start({ everyMs: 3600000 })).toBe(true); rule.stop();
  });
  test.each([
    ['réservation pas encore payée', { status: 'agreed', paymentStatus: 'pending' }],
    ['réservation annulée', { status: 'cancelled', paymentStatus: 'refunded' }],
    ['service terminé', { status: 'completed', paymentStatus: 'paid' }],
  ])('%s → la demande est masquée comme les autres', async (_nom, over) => {
    const p = await person(['owner']); p.gardien = (await person(['sitter'])).sitter;
    const a = await demande(p.owner); await resa(p, a, over);
    await act(p.owner, 'block', { role: 'owner', reason: 'arnaque' });
    expect(await lire(a)).toMatchObject({ hidden: true, marque: true });
  });
});

describe('débloquer : seules les publications masquées par la règle reviennent', () => {
  test('« Débloquer » → les demandes masquées automatiquement reviennent en ligne, proprement ; les autres restent comme elles étaient', async () => {
    const p = await person(['owner', 'sitter']);
    const a = await demande(p.owner);
    const main = await demande(p.owner); await modPost(main, 'ban', { reason: 'photo interdite' });
    const app2712 = await demande(p.owner, { hidden: true, hiddenWhy2712: 'app', appPending2712At: new Date() });
    await act(p.owner, 'block', { role: 'owner', reason: 'erreur de ma part' });
    expect(await lire(a)).toMatchObject({ hidden: true, marque: true });

    const r = await act(p.owner, 'unblock', { role: 'owner', reason: 'bloqué par erreur' });
    expect(r.status).toBe(200);
    const s = await lire(a);
    expect(s).toMatchObject(enLigne);
    expect((await Post.findById(a).select('bannedReason').lean()).bannedReason).toBe('');
    expect(s.note).toMatch(/remise en ligne : compte débloqué \(automatique\)$/);
    expect(await idsPublics()).toContain(a);
    expect(await lire(main)).toMatchObject({ hidden: true, marque: false }); // masquée à la main : elle le reste
    expect(await lire(app2712)).toMatchObject({ hidden: true, why: 'app', banned: false }); // elle attend toujours l'app
  });

  test('suspendre puis « Réactiver » → les demandes reviennent', async () => {
    const p = await person(['owner', 'walker']); const a = await demande(p.owner);
    await act(p.walker, 'suspend', { role: 'walker', reason: 'vérification' });
    expect(await lire(a)).toMatchObject({ hidden: true, marque: true });
    expect((await act(p.walker, 'reactivate', { role: 'walker' })).status).toBe(200);
    expect((await M.owner.findById(p.owner).lean()).status).toBe('active');
    expect(await lire(a)).toMatchObject(enLigne);
  });

  test('réactiver un AUTRE profil alors que le profil propriétaire reste banni → ses demandes restent masquées', async () => {
    const p = await person(['owner', 'sitter']); const a = await demande(p.owner);
    await act(p.owner, 'ban', { role: 'owner', reason: 'arnaque' });
    expect((await act(p.sitter, 'reactivate', { role: 'sitter' })).status).toBe(200);
    expect((await M.owner.findById(p.owner).lean()).status).toBe('banned'); // un bannissement ne se lève que par « Débloquer »
    expect(await lire(a)).toMatchObject({ hidden: true, marque: true });
  });

  test('l\'admin reprend la main sur une demande masquée automatiquement : le déblocage ne la remet plus en ligne', async () => {
    const p = await person(['owner']); const a = await demande(p.owner); const b = await demande(p.owner);
    await act(p.owner, 'block', { role: 'owner', reason: 'arnaque' });
    expect((await modPost(a, 'ban', { reason: 'contenu interdit' })).status).toBe(200); // masquée à la main par-dessus
    expect(await lire(a)).toMatchObject({ hidden: true, marque: false });
    await act(p.owner, 'unblock', { role: 'owner', reason: 'bloqué par erreur' });
    expect(await lire(a)).toMatchObject({ hidden: true, marque: false }); // décision de l'admin : elle reste masquée
    expect(await lire(b)).toMatchObject(enLigne);
  });

  test('l\'admin remet en ligne à la main une demande d\'un compte bloqué : la marque s\'efface', async () => {
    const p = await person(['owner']); const a = await demande(p.owner);
    await act(p.owner, 'block', { role: 'owner', reason: 'arnaque' });
    expect((await modPost(a, 'unban', { reason: 'je la remets' })).status).toBe(200);
    expect(await lire(a)).toMatchObject(enLigne);
  });

  test('un compte jamais bloqué : débloquer ou réactiver ne remet en ligne aucune demande masquée à la main', async () => {
    const p = await person(['owner']); const main = await demande(p.owner); await modPost(main, 'ban', { reason: 'photo interdite' });
    const avant = await lire(main);
    await act(p.owner, 'reactivate', { role: 'owner' });
    await act(p.owner, 'unblock', { role: 'owner', reason: 'par précaution' });
    expect(await lire(main)).toEqual(avant);
  });
});

describe('coupe-circuit et solidité', () => {
  test('BLOCKED_POSTS_2912=off → rien n\'est masqué au blocage, rien n\'est remis en ligne au déblocage', async () => {
    const p = await person(['owner']); const a = await demande(p.owner); const b = await demande(p.owner);
    await act(p.owner, 'block', { role: 'owner', reason: 'arnaque' }); // règle allumée : a et b masquées
    process.env.BLOCKED_POSTS_2912 = 'off';
    const q = await person(['owner']); const c = await demande(q.owner);
    await act(q.owner, 'block', { role: 'owner', reason: 'arnaque' });
    expect(await lire(c)).toMatchObject(enLigne);
    await act(p.owner, 'unblock', { role: 'owner', reason: 'bloqué par erreur' });
    expect(await lire(a)).toMatchObject({ hidden: true, marque: true }); expect(await lire(b)).toMatchObject({ hidden: true, marque: true });
    expect(await rule.sync('owner', p.owner)).toMatchObject({ ok: true, skipped: 'off' });
  });

  test('la règle ne lève jamais d\'exception (identifiant illisible, base en panne)', async () => {
    expect(await rule.sync('owner', 'pas-un-identifiant')).toMatchObject({ hidden: [], restored: [] });
    const p = await person(['owner']); await demande(p.owner);
    await M.owner.updateOne({ _id: p.owner }, { $set: { status: 'banned' } });
    jest.spyOn(Post, 'find').mockImplementation(() => { throw new Error('panne'); });
    expect(await rule.sync('owner', p.owner)).toMatchObject({ ok: false, skipped: 'error' });
    expect((await rule.backlog()).ok).toBe(false);
  });

  test('une panne de la règle ne bloque jamais le blocage du compte', async () => {
    const p = await person(['owner']); await demande(p.owner);
    jest.spyOn(Post, 'find').mockImplementation(() => { throw new Error('panne'); });
    const r = await act(p.owner, 'block', { role: 'owner', reason: 'arnaque' });
    expect(r.status).toBe(200);
    expect((await M.owner.findById(p.owner).lean()).status).toBe('banned');
  });
});

describe('comptes bloqués AVANT la règle : relevé, puis masquage sur demande', () => {
  test('le relevé liste sans rien modifier ; « appliquer » masque avec la même marque, donc le déblocage remet en ligne', async () => {
    await Post.deleteMany({});
    const p = await person(['owner'], { owner: { status: 'banned', banReason: 'ancien blocage', bannedAt: new Date() } });
    const q = await person(['owner'], { owner: { status: 'suspended', banReason: 'ancienne suspension' } });
    const sain = await person(['owner']);
    const a = await demande(p.owner); const b = await demande(q.owner); const c = await demande(sain.owner);
    const dejaMasquee = await demande(p.owner, { hidden: true, bannedAt: new Date(), bannedBy: 'admin', bannedReason: 'à la main' });

    const releve = await request(app).get('/api/v1/admin/blocked-posts-2912').set('Authorization', admin());
    expect(releve.status).toBe(200);
    expect(releve.body).toMatchObject({ ok: true, on: true, apply: false, owners: 2, hidden: 0 });
    expect(releve.body.posts.map((x) => x.id).sort()).toEqual([a, b].sort());
    expect(releve.body.posts.find((x) => x.id === a)).toMatchObject({ ownerId: p.owner, ownerStatus: 'banned', type: 'request', city: 'Zone test', reserved: false, kept: false });
    expect(await lire(a)).toMatchObject(enLigne); expect(await lire(b)).toMatchObject(enLigne); // rien n'a bougé

    const fait = await request(app).post('/api/v1/admin/blocked-posts-2912/apply').set('Authorization', admin()).send({});
    expect(fait.status).toBe(200);
    expect(fait.body).toMatchObject({ ok: true, apply: true, hidden: 2 });
    expect(await lire(a)).toMatchObject({ hidden: true, by: rule.AUTO_BY, marque: true });
    expect(await lire(b)).toMatchObject({ hidden: true, by: rule.AUTO_BY, marque: true });
    expect(await lire(c)).toMatchObject(enLigne); // compte en règle : jamais touché
    expect(await lire(dejaMasquee)).toMatchObject({ hidden: true, by: 'admin', marque: false });
    expect((await request(app).get('/api/v1/admin/blocked-posts-2912').set('Authorization', admin())).body.posts).toEqual([]);

    await act(p.owner, 'unblock', { role: 'owner', reason: 'bloqué par erreur' });
    expect(await lire(a)).toMatchObject(enLigne);
    expect(await lire(dejaMasquee)).toMatchObject({ hidden: true, marque: false });
  });

  test('ces deux routes sont réservées à l\'admin', async () => {
    const p = await person(['owner']);
    expect((await request(app).get('/api/v1/admin/blocked-posts-2912')).status).toBe(401);
    expect([401, 403]).toContain((await request(app).post('/api/v1/admin/blocked-posts-2912/apply').set('Authorization', tok(p.owner, 'owner')).send({})).status);
  });
});
