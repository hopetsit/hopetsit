// 01/01/2027 (NEO, build 677, lot S, défaut A3 de ZOE) — « MÊME ADRESSE = MÊME PERSONNE », LA RÈGLE À LA RACINE.
// 1. UNE PERSONNE EN RÈGLE NE VOIT AUCUNE DIFFÉRENCE : la même suite de gestes, règle coupée puis allumée, et l'état COMPLET
//    de la base comparé après CHAQUE geste (toutes les collections, tous les champs), plus les réponses.
//    IDENTITY_ROOT_OUT=<fichier> écrit tout le déroulé : joué aussi sur le vrai ancien code, puis comparé octet par octet.
// 2. Un profil JAMAIS CONFIRMÉ créé à part avec l'adresse de quelqu'un : ni lecture ni écriture chez la vraie personne.
// VRAIE base en mémoire, VRAIE application, VRAIS jetons ; aucun réseau, aucun envoi.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.PAYMENT_PROVIDER = 'airwallex';
jest.mock('../src/services/airwallexService', () => require('./helpers667/simulations').airwallex(jest.requireActual('../src/services/airwallexService')));
jest.mock('../src/middleware/rateLimiters', () => require('./helpers667/simulations').limiters());
jest.mock('../src/services/emailService', () => require('./helpers667/simulations').email(jest.requireActual('../src/services/emailService')));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: async () => 'x', sendEachForMulticast: async (m) => ({ successCount: m.tokens.length, failureCount: 0, responses: m.tokens.map(() => ({ success: true })) }) }) }));
jest.mock('../src/sockets', () => ({ emitToUser: () => {}, emitToUsersAllRoles: () => 0 }));
jest.mock('../src/services/cloudinary', () => ({ uploadMedia: async () => ({ url: 'https://res.cloudinary.com/x/neuve.jpg', publicId: 'neuve' }) }));
jest.mock('../src/utils/geocodeCity', () => require('./helpers667/simulations').geocode());
const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const bank = require('./helpers667/banc');

const { B } = bank;
jest.setTimeout(240000);
beforeAll(async () => { await bank.start(); for (const m of ['Friendship', 'UserSubscription']) await require(`../src/models/${m}`).init(); }, 180000);
afterAll(bank.stop, 60000);
afterEach(() => { delete process.env.CHAT_VERIFIED_676; jest.restoreAllMocks(); });
const MODEL = { owner: 'Owner', sitter: 'Sitter', walker: 'Walker' };
const ALL = ['Owner', 'Sitter', 'Walker'];
const sid = (v) => String(v._id || v);
const Sub = () => require('../src/models/UserSubscription');
const call = (method, url, who, body) => {
  const r = request(B.app)[method](`/api/v1${url}`).set({ 'X-App-Version': '23.1.700+677', Authorization: `Bearer ${jwt.sign({ id: sid(who.doc), role: who.role }, process.env.JWT_SECRET)}` });
  return method === 'get' ? r : r.send(body || {});
};
const mk = async (role, email, extra = {}) => ({ role, doc: await B.M[MODEL[role]].create({ name: 'Claire Zorglub', email, password: 'MotDePasse677!', verified: true, acceptedTerms: true, appLocale: 'fr', city: 'Paris', country: 'FR', currency: 'EUR', mobile: '0611111111', countryCode: '+33', address: '1 rue Vraie', ...extra }) });
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

/** Toute la base, rendue comparable : identifiants numérotés par ordre d'apparition, dates et empreintes remplacées. */
const dump = async () => {
  const out = {};
  const names = (await mongoose.connection.db.listCollections().toArray()).map((c) => c.name).filter((x) => !x.startsWith('system.') && x !== 'pushtrace663').sort(); // pushtrace663 : journal d'envoi, écrit après coup
  for (const c of names) { const rows = await mongoose.connection.db.collection(c).find({}).sort({ _id: 1 }).toArray(); if (rows.length) out[c] = rows; }
  return out;
};
const normal = (v) => {
  const ids = new Map();
  return JSON.parse(JSON.stringify(v, (k, x) => (k === 'password' || /token$/i.test(k) ? 'X' : x))
    .replace(/"\d{4}-\d\d-\d\dT[\d:.]+Z"/g, '"DATE"').replace(/"(at|ts|updatedAtMs)":\d{13}/g, '"$1":0')
    .replace(/(?<![0-9a-f])[0-9a-f]{24}(?![0-9a-f])/g, (i) => { if (!ids.has(i)) ids.set(i, `ID${ids.size}`); return ids.get(i); }));
};
const wipe = async () => { for (const c of await mongoose.connection.db.collections()) await c.deleteMany({}); };
/** Les écritures lancées sans attendre (cloche, journaux) se posent : base inchangée trois fois de suite. */
const quiet = async () => {
  let prev = ''; let same = 0;
  for (let i = 0; i < 80 && same < 3; i += 1) { await new Promise((r) => setTimeout(r, 30)); const d = JSON.stringify(await dump()); same = d === prev ? same + 1 : 0; prev = d; }
};

const profileUrl = { owner: ['put', '/users/me/profile'], sitter: ['put', '/sitters/me/profile'], walker: ['patch', '/walkers/me'] };
/** Les gestes de tous les jours, depuis chaque profil donné. */
async function gestures(list, step) {
  for (let i = 0; i < list.length; i += 1) {
    const w = list[i]; const [m, u] = profileUrl[w.role]; const k = `${i + 1} ${w.role}`;
    await step(`${k} nom et téléphone`, call(m, u, w, { name: `Claire Neuve${i}`, mobile: `060000000${i}` }));
    await step(`${k} adresse et ville`, call(m, u, w, { address: `${i} rue Neuve`, city: 'Lyon' }));
    await step(`${k} photo`, request(B.app).put('/api/v1/users/me/profile-picture').set({ Authorization: `Bearer ${jwt.sign({ id: sid(w.doc), role: w.role }, process.env.JWT_SECRET)}` }).attach('avatar', PNG, { filename: 'a.png', contentType: 'image/png' }));
    await step(`${k} facturation`, call('patch', '/users/me/billing-info', w, { type: 'individual', legalName: `Legal ${i}`, address: 'x', city: 'Paris', postalCode: '75001', country: 'FR' }));
    await step(`${k} facturation lue`, call('get', '/users/me/billing-info', w));
    await step(`${k} langue`, call('patch', '/users/me/app-locale', w, { locale: ['es', 'de', 'it'][i] }));
    await step(`${k} notifications`, call('patch', '/users/me/notification-prefs', w, { sound: i % 2 ? 'default' : 'bark', email: i % 2 === 0 }));
    await step(`${k} carte`, call('patch', '/users/me/map-prefs', w, { mapVisibility: ['friends', 'all', 'hidden'][i] }));
    await step(`${k} domicile`, call('post', '/users/me/home-position', w, { lat: 48.85 - i * 3, lng: 2.35 + i, city: 'Paris' }));
    await step(`${k} téléphone`, call('post', '/users/fcm-token', w, { token: `tel-${i}`, platform: 'ios', appBuild: 677 }));
    await step(`${k} avantages`, call('get', '/users/me/benefits', w));
    await step(`${k} abonnement`, call('get', '/subscriptions/status', w));
    await step(`${k} équipe`, call('get', '/users/me/staff', w));
    await step(`${k} points`, call('post', '/pawpoints/checkin', w));
    await step(`${k} points lus`, call('get', '/pawpoints/me', w));
    await step(`${k} journal des points`, call('get', '/pawpoints/history', w));
    await step(`${k} client de paiement`, require('../src/utils/airwallexCustomer').ensureAirwallexCustomer({ userId: sid(w.doc), role: w.role }).then((body) => ({ status: 0, body })));
    await step(`${k} amis`, call('get', '/friends', w));
    await step(`${k} famille`, call('get', '/friends/family/members', w));
    await step(`${k} animaux`, call('get', '/friends/pets', w));
    await step(`${k} directs`, call('get', '/friends/live-positions', w));
    await step(`${k} cloche`, call('get', '/notifications/my?scope=person&lang=fr', w));
    await step(`${k} profils`, call('get', '/users/me/roles', w));
  }
}
/** La suite complète, avec un ami et une famille. Rend [geste, statut, réponse, base entière]. */
async function story(make) {
  await wipe();
  const list = await make(); const friend = await mk('owner', 'ami@autre.example.org', { name: 'Ami Autre' }); const fam = await mk('walker', 'famille@autre.example.org', { name: 'Famille Autre' });
  const in30 = new Date(Date.now() + 30 * 86400000);
  await Sub().create({ userId: list[0].doc._id, userModel: MODEL[list[0].role], plan: 'monthly', status: 'active', currentPeriodEnd: in30, premiumExpiry: in30, familyExpiry: in30, familyMembers: [{ userId: fam.doc._id, userModel: 'Walker', status: 'active' }] });
  const log = [];
  const step = async (label, p) => { const r = await p; await quiet(); log.push([label, r.status, r.body, await dump()]); return r; };
  await gestures(list, step);
  const last = list[list.length - 1];
  const r = await step('demande d\'ami', call('post', '/friends/request', list[0], { targetId: sid(friend.doc), targetRole: 'owner' }));
  const f = await require('../src/models/Friendship').findOne({}).lean(); expect([r.status < 300, !!f]).toEqual([true, true]);
  await step('l\'ami accepte', call('post', `/friends/${f._id}/accept`, friend));
  await step('amis, dernier profil', call('get', '/friends', last));
  await step('carte vue par l\'ami', call('get', '/friends/members/nearby?lat=48.85&lng=2.35&radiusInMeters=50000', friend));
  await step('partage coupé, dernier profil', call('post', `/friends/${f._id}/share`, last, { share: false }));
  await step('famille : retirer', call('delete', `/friends/family/member/${sid(fam.doc)}`, last));
  for (const to of ['owner', 'sitter', 'walker']) if (to !== list[0].role) await step(`changer de profil vers ${to}`, call('post', '/users/switch-role', list[0], { targetRole: to }));
  await step('profils à la fin', call('get', '/users/me/roles', list[0]));
  await step('déconnexion', call('delete', '/users/fcm-token', list[0], { token: 'tel-0' }));
  return log.map(([l, s, b, d]) => normal([l, s, b, d]));
}
const E = 'claire@vraie.example.org';
const unset = async (w) => { await B.M[MODEL[w.role]].collection.updateOne({ _id: w.doc._id }, { $unset: { verified: '' } }); return w; };
const CASES = {
  '1 profil confirmé': async () => [await mk('owner', E)],
  '1 profil jamais confirmé': async () => [await mk('sitter', E, { verified: false })],
  '2 profils reliés par « Mes profils »': async () => { const o = await mk('owner', E); return [o, await mk('sitter', E, { oldId: o.doc._id })]; },
  '3 profils reliés par « Mes profils »': async () => { const o = await mk('owner', E); return [o, await mk('sitter', E, { oldId: o.doc._id }), await mk('walker', E, { oldId: o.doc._id })]; },
  '3 profils créés à part, tous confirmés': async () => [await mk('owner', E), await mk('sitter', E), await mk('walker', E)],
  'AUCUN profil confirmé (3, créés à part)': async () => [await mk('owner', E, { verified: false }), await mk('sitter', E, { verified: false }), await mk('walker', E, { verified: false })],
  'un confirmé + un jamais confirmé relié par « Mes profils »': async () => { const s = await mk('sitter', E); return [s, await mk('owner', E, { verified: false, oldId: s.doc._id })]; },
  'un jamais confirmé relié, et un 3e confirmé créé à part': async () => { const o = await mk('owner', E); return [o, await mk('sitter', E, { verified: false, oldId: o.doc._id }), await mk('walker', E)]; },
  'ancien compte sans le champ « confirmé »': async () => [await mk('owner', E), await unset(await mk('walker', E))],
};
describe('une personne en règle : aucune différence, ni dans les réponses ni dans la base', () => {
  const all = {};
  for (const [name, make] of Object.entries(CASES)) {
    test(name, async () => {
      process.env.CHAT_VERIFIED_676 = 'off'; const before = await story(make);
      delete process.env.CHAT_VERIFIED_676; const now = await story(make); all[name] = now;
      for (let i = 0; i < before.length; i += 1) expect({ geste: now[i][0], etat: now[i] }).toEqual({ geste: before[i][0], etat: before[i] }); // le geste est nommé en cas d'écart
      expect(now.length).toBe(before.length);
      // L'essai voit bien quelque chose : chaque geste a réussi, et le nom posé sur un profil est partout.
      // (changer de profil sans adresse confirmée : refusé depuis le 29/12, règle inchangée)
      expect(now.filter((x) => x[1] >= 400 && (x[2] || {}).code !== 'EMAIL_NOT_VERIFIED').map((x) => [x[0], x[1], x[2]])).toEqual([]);
      const step1 = now.find((x) => x[0].endsWith('nom et téléphone'))[3];
      const people = [].concat(step1.owners || [], step1.sitters || [], step1.walkers || []).filter((d) => d.email === E);
      expect(people.map((d) => [d.name, d.mobile])).toEqual(people.map(() => ['Claire Neuve0', '0600000000']));
    });
  }
  afterAll(() => { if (process.env.IDENTITY_ROOT_OUT) require('fs').writeFileSync(process.env.IDENTITY_ROOT_OUT, JSON.stringify(all, null, 1)); });
});

/** Claire (propriétaire + gardienne confirmées, équipe, abonnée, facturation, photo) et un promeneur jamais confirmé, créé à part. */
async function world() {
  await wipe();
  const in30 = new Date(Date.now() + 30 * 86400000);
  const extra = { billingInfo: { type: 'individual', legalName: 'Zfacture', address: 'zadresse', city: 'Paris', country: 'FR', updatedAt: new Date() }, avatar: { url: 'https://res.cloudinary.com/x/zphoto.jpg', publicId: 'z' }, isStaff: true, airwallexCustomerId: 'cus_vrai', pawPoints: 500, pawPointsSpendable: 400, fcmTokens: ['tel-vrai'] };
  const o = await mk('owner', E, extra); const s = await mk('sitter', E, extra);
  const friend = await mk('owner', 'ami@autre.example.org', { name: 'Ami Autre' }); const fam = await mk('walker', 'famille@autre.example.org', { name: 'Famille Autre' });
  await Sub().create({ userId: o.doc._id, userModel: 'Owner', plan: 'monthly', status: 'active', currentPeriodEnd: in30, premiumExpiry: in30, familyExpiry: in30, familyMembers: [{ userId: fam.doc._id, userModel: 'Walker', status: 'active' }] });
  await require('../src/models/Friendship').create({ requesterId: o.doc._id, requesterModel: 'Owner', addresseeId: friend.doc._id, addresseeModel: 'Owner', status: 'accepted' });
  const faux = await mk('walker', E, { verified: false, name: 'Faux Profil', mobile: '', address: '', billingInfo: undefined });
  return { o, s, friend, fam, faux };
}
/** Tout ce que la base porte au nom de ces profils (documents, abonnements, amitiés, cloche, journal des points). */
const stateOf = async (people) => {
  const ids = people.map((w) => sid(w.doc)); const d = JSON.parse(JSON.stringify(await dump())); const out = {};
  for (const [c, rows] of Object.entries(d)) { const mine = rows.filter((r) => ids.includes(r._id) || ids.some((i) => [r.userId, r.recipientId, r.requesterId, r.addresseeId, r.ownerId].includes(i))); if (mine.length) out[c] = mine; }
  return out;
};
describe('profil jamais confirmé, créé à part avec l\'adresse d\'une vraie personne', () => {
  test('il fait tous les gestes : rien ne change chez la vraie personne, après aucun d\'eux ; il ne lit rien d\'elle', async () => {
    const w = await world(); const before = await stateOf([w.o, w.s]); let n = 0;
    await gestures([w.faux], async (label, p) => {
      const r = await p; await quiet(); n += 1;
      expect({ label, real: await stateOf([w.o, w.s]) }).toEqual({ label, real: before });
      expect(r.status).toBeLessThan(400);
      expect(JSON.stringify(r.body)).not.toMatch(/Zfacture|zadresse|zphoto|Zorglub|0611111111|rue Vraie|cus_vrai|Ami Autre|Famille Autre/);
    });
    expect(n).toBeGreaterThan(20);
    const b = (await call('get', '/users/me/benefits', w.faux)).body; const st = (await call('get', '/subscriptions/status', w.faux)).body; const pts = (await call('get', '/pawpoints/me', w.faux)).body;
    expect(pts.lifetime).toBeLessThan(100);
    expect(JSON.stringify([b, st])).not.toMatch(/"(isStaff|isPremium|premiumActive)":true/);
    expect((await call('get', '/users/me/staff', w.faux)).body).toMatchObject({ staff: false });
  });
  test('et l\'inverse : la vraie personne fait tous les gestes, rien ne change chez lui ; elle, garde ses deux profils ensemble', async () => {
    const w = await world(); const before = await stateOf([w.faux]);
    await gestures([w.o, w.s], async (label, p) => { const r = await p; await quiet(); expect(r.status).toBeLessThan(400); expect({ label, faux: await stateOf([w.faux]) }).toEqual({ label, faux: before }); });
    const [o, s] = await Promise.all([B.M.Owner.findById(w.o.doc._id).lean(), B.M.Sitter.findById(w.s.doc._id).lean()]);
    for (const d of [o, s]) expect([d.name, d.mobile, d.address, d.appLocale, d.billingInfo.legalName, d.avatar.url]).toEqual(['Claire Neuve1', '0600000001', '1 rue Neuve', 'de', 'Legal 1', 'https://res.cloudinary.com/x/neuve.jpg']);
  });
  test('règle coupée (CHAT_VERIFIED_676=off) : il change tout et lit tout ; les essais ci-dessus voient donc bien la différence', async () => {
    process.env.CHAT_VERIFIED_676 = 'off'; const w = await world();
    expect(JSON.stringify((await call('get', '/users/me/billing-info', w.faux)).body)).toContain('Zfacture');
    await call('patch', '/walkers/me', w.faux, { name: 'Nom Volé' });
    expect((await B.M.Owner.findById(w.o.doc._id).lean()).name).toBe('Nom Volé');
    expect((await call('get', '/users/me/staff', w.faux)).body).toMatchObject({ staff: true });
  });
  test('ses propres profils reliés restent ensemble, à part de la vraie personne', async () => {
    const w = await world(); await B.M.Sitter.deleteOne({ _id: w.s.doc._id });
    const f2 = await mk('sitter', E, { verified: false, oldId: w.faux.doc._id });
    const ig = require('../src/utils/identityGroup'); const scope = require('../src/utils/personScope'); scope.resetPersonCache();
    for (const who of [w.faux, f2]) expect([...(await ig.identityGroup(sid(who.doc))).ids].sort()).toEqual([sid(w.faux.doc), sid(f2.doc)].sort());
    expect((await ig.identityGroup(sid(w.o.doc))).ids).toEqual([sid(w.o.doc)]);
    const idx = await scope.personIndex([w.o, w.faux, f2].map((x) => sid(x.doc)));
    expect([scope.samePerson(idx, sid(w.faux.doc), sid(f2.doc)), scope.samePerson(idx, sid(w.o.doc), sid(f2.doc)), idx.get(sid(w.o.doc)).ids]).toEqual([true, false, [sid(w.o.doc)]]);
    // La lecture en lot d'une requête (requestMemo657) donne le même groupe.
    const memo = require('../src/utils/requestMemo657'); const got = [];
    await new Promise((done) => memo.requestMemoMiddleware657({ method: 'GET' }, { once: () => {} }, async () => { const ids = [w.o, w.faux, f2].map((x) => sid(x.doc)); await memo.primeIdentityGroups657(ids); for (const id of ids) got.push([...(await ig.identityGroup(id)).ids].sort()); done(); }));
    expect(got).toEqual([[sid(w.o.doc)], [sid(w.faux.doc), sid(f2.doc)].sort(), [sid(w.faux.doc), sid(f2.doc)].sort()]);
  });
  test('sur la carte d\'un inconnu : deux personnes, jamais un seul point ni la couronne de la vraie', async () => {
    const { groupByPerson } = require('../src/utils/personMapPosition'); const { apartIds676 } = require('../src/utils/identityGroup');
    const w = await world(); const docs = [w.o, w.s, w.faux].map((x) => ({ role: x.role, d: { _id: x.doc._id, email: E, verified: x.doc.verified, oldId: x.doc.oldId } }));
    const apart = await apartIds676(docs.map((x) => x.d)); expect([...apart]).toEqual([sid(w.faux.doc)]);
    expect([...groupByPerson(docs, apart).values()].map((g) => g.map((x) => x.role))).toEqual([['owner', 'sitter'], ['walker']]);
    await B.M.Owner.updateOne({ _id: w.o.doc._id }, { $set: { verified: false } }); await B.M.Sitter.updateOne({ _id: w.s.doc._id }, { $set: { verified: false } });
    expect([...(await apartIds676(docs.map((x) => ({ ...x.d, verified: false }))))]).toEqual([]); // personne n'a confirmé : rien à séparer
  });
  test('inviter dans sa famille par adresse, restaurer un compte : la vraie personne, jamais lui', async () => {
    const w = await world(); await B.M.Owner.deleteOne({ _id: w.o.doc._id }); const f = await mk('owner', E, { verified: false, name: 'Faux Propriétaire' });
    const in30 = new Date(Date.now() + 30 * 86400000);
    await Sub().deleteMany({}); await Sub().create({ userId: w.friend.doc._id, userModel: 'Owner', plan: 'famille', status: 'active', currentPeriodEnd: in30, familyExpiry: in30, familyMembers: [] });
    const r = await call('post', '/friends/family/invite-by-email', w.friend, { email: E }); expect(r.status).toBeLessThan(300);
    expect((await Sub().findOne({ userId: w.friend.doc._id }).lean()).familyMembers.map((m) => String(m.userId))).toEqual([sid(w.s.doc)]); expect(f.doc.verified).toBe(false);
  });
  test('admin : bloquer le faux ne ferme que lui ; bloquer la vraie personne ferme toute l\'adresse, comme avant', async () => {
    const { setBlocked } = require('../src/utils/userBlock590'); const w = await world();
    const st = async () => Promise.all([w.o, w.s, w.faux].map(async (x) => (await B.M[MODEL[x.role]].findById(x.doc._id).lean()).status));
    await setBlocked('walker', sid(w.faux.doc), true, 'essai'); expect(await st()).toEqual(['active', 'active', 'banned']);
    await setBlocked('walker', sid(w.faux.doc), false); await setBlocked('owner', sid(w.o.doc), true, 'essai'); expect(await st()).toEqual(['banned', 'banned', 'banned']);
    await setBlocked('sitter', sid(w.s.doc), false); expect(await st()).toEqual(['active', 'active', 'active']);
  });
  test('un ancien compte sans le champ « confirmé » ne devient pas « jamais confirmé » en changeant sa photo ; un nouveau compte, si', async () => {
    await wipe(); const o = await mk('owner', E); const w = await unset(await mk('walker', E));
    const d = await B.M.Walker.findById(w.doc._id); expect(d.verified).toBe(false); d.bio = 'changée'; await d.save();
    const raw = await B.M.Walker.collection.findOne({ _id: w.doc._id }); expect([raw.bio, 'verified' in raw]).toEqual(['changée', false]);
    expect((await require('../src/utils/identityGroup').identityGroup(sid(o.doc))).ids.length).toBe(2);
    d.verified = true; await d.save(); expect((await B.M.Walker.collection.findOne({ _id: w.doc._id })).verified).toBe(true);
    const neuf = await B.M.Sitter.create({ name: 'Neuf', email: 'neuf@autre.example.org', password: 'MotDePasse677!' }); expect((await B.M.Sitter.collection.findOne({ _id: neuf._id })).verified).toBe(false);
  });
});

test('base muette au moment de lire les profils : refus, et rien d\'écrit, sur aucun profil', async () => {
  await wipe(); const list = [await mk('owner', E), await mk('sitter', E), await mk('walker', E)]; const before = await stateOf(list);
  for (const w of list) {
    const other = B.M[MODEL[w.role === 'owner' ? 'sitter' : 'owner']]; const real = other.find.bind(other);
    const spy = jest.spyOn(other, 'find').mockImplementation((f, ...a) => { if (f && Array.isArray(f.$or) && f.$or.some((x) => x.email === E)) return { select: () => ({ lean: () => Promise.reject(new Error('base muette')) }) }; return real(f, ...a); });
    const [m, u] = profileUrl[w.role];
    const codes = [
      await call(m, u, w, { name: 'Moitié', mobile: '0699999999' }), await call(m, u, w, { address: 'Moitié' }),
      await request(B.app).put('/api/v1/users/me/profile-picture').set({ Authorization: `Bearer ${jwt.sign({ id: sid(w.doc), role: w.role }, process.env.JWT_SECRET)}` }).attach('avatar', PNG, { filename: 'a.png', contentType: 'image/png' }),
      await call('patch', '/users/me/billing-info', w, { legalName: 'Moitié' }), await call('patch', '/users/me/notification-prefs', w, { email: false }), await call('patch', '/users/me/map-prefs', w, { mapVisibility: 'hidden' }),
    ].map((r) => r.status);
    expect([w.role, codes]).toEqual([w.role, [500, 500, 500, 500, 500, 500]]);
    expect((await call('post', '/users/me/home-position', w, { lat: 40, lng: 3, city: 'Loin' })).body).toMatchObject({ updated: 0, reason: 'unavailable' });
    spy.mockRestore(); await quiet();
    expect(await stateOf(list)).toEqual(before);
  }
});
