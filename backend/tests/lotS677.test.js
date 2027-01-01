// 01/01/2027 (NEO, build 677, lot S)
//  · effacer un compte efface aussi les lignes qu'IL a fait naître dans la cloche des autres, et RIEN d'autre (Daniel : « Oui, les effacer ») ;
//  · le téléphone d'un profil banni ou suspendu ne sonne plus parce qu'un autre profil de la personne est actif (A6) ;
//  · « Ta demande est en ligne » : une garde commencée compte tant qu'un candidat attend et que la garde n'est pas finie.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.PAYMENT_PROVIDER = 'airwallex';
jest.mock('../src/services/airwallexService', () => require('./helpers667/simulations').airwallex(jest.requireActual('../src/services/airwallexService')));
jest.mock('../src/middleware/rateLimiters', () => require('./helpers667/simulations').limiters());
jest.mock('../src/services/emailService', () => require('./helpers667/simulations').email(jest.requireActual('../src/services/emailService')));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: async () => 'x', sendEachForMulticast: async (m) => ({ successCount: m.tokens.length, failureCount: 0, responses: [] }) }) }));
jest.mock('../src/sockets', () => ({ emitToUser: () => {}, emitToUsersAllRoles: () => 0 }));
jest.mock('../src/services/cloudinary', () => ({ uploadMedia: async () => ({}) }));
jest.mock('../src/utils/geocodeCity', () => require('./helpers667/simulations').geocode());
const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const bank = require('./helpers667/banc');

const { B } = bank;
jest.setTimeout(120000);
beforeAll(bank.start, 180000);
afterAll(bank.stop, 60000);
afterEach(() => jest.restoreAllMocks());
const MODEL = { owner: 'Owner', sitter: 'Sitter', walker: 'Walker' };
const sid = (v) => String(v._id || v);
const day = (n) => new Date(Date.now() + n * 86400000);
const call = (method, url, who, body) => {
  const r = request(B.app)[method](`/api/v1${url}`).set({ 'X-App-Version': '23.1.700+677', Authorization: `Bearer ${jwt.sign({ id: sid(who.doc), role: who.role }, process.env.JWT_SECRET)}` });
  return method === 'get' ? r : r.send(body || {});
};
let n = 0;
const mk = async (role, extra = {}) => { n += 1; return { role, doc: await B.M[MODEL[role]].create({ name: `Nom ${role} ${n}`, email: `s677.${n}@example.org`, password: 'MotDePasse677!', verified: true, acceptedTerms: true, appLocale: 'fr', city: 'Paris', ...extra }) }; };
const dump = async () => { const out = {}; for (const c of (await mongoose.connection.db.collections()).sort((a, b) => a.collectionName.localeCompare(b.collectionName))) { const r = await c.find({}).sort({ _id: 1 }).toArray(); if (r.length) out[c.collectionName] = JSON.parse(JSON.stringify(r)); } return out; };
const wipe = async () => { for (const c of await mongoose.connection.db.collections()) await c.deleteMany({}); };

describe('effacer un compte : la cloche des AUTRES', () => {
  /** Paul (gardien, et propriétaire AU MÊME IDENTIFIANT), Anne et Luc, leurs cloches, une réservation, une facture, un message. */
  const world = async () => {
    await wipe(); const N = B.M.Notification;
    const paul = await mk('sitter'); const paulO = { role: 'owner', doc: await B.M.Owner.create({ _id: paul.doc._id, name: 'Paul', email: paul.doc.email, password: 'MotDePasse677!', verified: true, acceptedTerms: true }) };
    const anne = await mk('owner'); const luc = await mk('walker');
    const row = async (key, to, actorRole, actorId, readAt = null) => N.create({ recipientRole: to.role, recipientId: to.doc._id, actorRole, actorId, type: 'NEW_MESSAGE', title: key, body: key, data: { key }, readAt });
    await row('paul gardien → anne 1', anne, 'sitter', paul.doc._id); await row('paul gardien → anne 2, lue', anne, 'sitter', paul.doc._id, new Date()); await row('paul gardien → luc', luc, 'sitter', paul.doc._id);
    await row('paul propriétaire → anne', anne, 'owner', paul.doc._id); await row('système → anne', anne, 'system', null); await row('système au nom de paul → anne', anne, 'system', paul.doc._id);
    await row('sans auteur → anne', anne, null, null); await row('luc → anne', anne, 'walker', luc.doc._id); await row('anne → luc', luc, 'owner', anne.doc._id);
    await row('anne → paul gardien', paul, 'owner', anne.doc._id); await row('anne → paul propriétaire', paulO, 'owner', anne.doc._id);
    const conv = await require('../src/models/Conversation').create({ ownerId: anne.doc._id, walkerId: luc.doc._id, lastMessage: 'x', lastMessageAt: new Date() });
    await require('../src/models/Message').collection.insertOne({ conversationId: conv._id, senderRole: 'walker', senderId: luc.doc._id, body: 'bonjour', type: 'text', createdAt: new Date() });
    const bk = (o, s) => B.M.Booking.collection.insertOne({ ownerId: o, sitterId: s, walkerId: null, petIds: [], serviceType: 'house_sitting', startDate: day(1), endDate: day(3), status: 'paid', paymentStatus: 'paid', pricing: { totalPrice: 50, currency: 'EUR' } });
    const b1 = await bk(anne.doc._id, (await mk('sitter')).doc._id); await B.M.Invoice.collection.insertOne({ ownerId: anne.doc._id, sitterId: paul.doc._id, bookingId: b1.insertedId, invoiceNumber: 'S-1', total: 50, currency: 'EUR' });
    return { paul, paulO, anne, luc };
  };
  const keys = async () => (await B.M.Notification.find({}).lean()).map((x) => x.data.key).sort();
  const unread = async (who) => {
    const r = await call('get', '/notifications/my/unread-count', who); const l = await call('get', '/notifications/my?lang=fr', who); expect([r.status, l.status]).toEqual([200, 200]);
    const items = l.body.notifications || l.body.items || l.body; return [r.body.count ?? r.body.unreadCount ?? r.body.unread, items.length, items.filter((x) => !x.readAt).length];
  };
  test('ses lignes partent chez Anne et Luc, et elles seules ; les compteurs de non-lus restent justes, relus par la route', async () => {
    const w = await world(); const before = await keys();
    expect([await unread(w.anne), await unread(w.luc)]).toEqual([[6, 7, 6], [2, 2, 2]]);
    expect((await call('delete', '/users/me', w.paul)).status).toBe(200);
    const gone = before.filter((k) => !k.startsWith('paul gardien →') && k !== 'anne → paul gardien');
    expect(await keys()).toEqual(gone); // restent : système, sans auteur, Luc, Anne, et tout ce qui vient de (ou va à) son profil PROPRIÉTAIRE au même identifiant
    expect([await unread(w.anne), await unread(w.luc)]).toEqual([[5, 5, 5], [1, 1, 1]]);
    expect([await B.M.Sitter.exists({ _id: w.paul.doc._id }), !!(await B.M.Owner.exists({ _id: w.paul.doc._id }))]).toEqual([null, true]);
  });
  test('les deux profils au même identifiant, dans l\'autre sens : effacer le propriétaire garde les lignes du gardien', async () => {
    const w = await world(); const before = await keys();
    expect((await call('delete', `/users/${sid(w.paulO.doc)}`, w.paulO)).status).toBe(200);
    expect(await keys()).toEqual(before.filter((k) => !['paul propriétaire → anne', 'anne → paul propriétaire'].includes(k)));
  });
  test('un compte qui n\'a fait naître aucune ligne : la cloche des autres ne bouge pas', async () => {
    await world(); const neuf = await mk('walker'); const before = await keys();
    expect((await call('delete', '/users/me', neuf)).status).toBe(200); expect(await keys()).toEqual(before);
  });
  test('toute la base, avec et sans cette ligne du filtre : la SEULE différence est les lignes nées du profil effacé', async () => {
    const run = async (withActor) => {
      const w = await world(); const real = B.M.Notification.deleteMany.bind(B.M.Notification);
      const spy = withActor ? null : jest.spyOn(B.M.Notification, 'deleteMany').mockImplementation((f) => real({ $or: [f.$or[0]] }));
      expect((await call('delete', '/users/me', w.paul)).status).toBe(200); if (spy) spy.mockRestore();
      const d = await dump(); for (const c of Object.keys(d)) if (/applog|sitemetric/i.test(c)) delete d[c];
      const ids = new Map(); const clean = (v) => JSON.parse(JSON.stringify(v).replace(/"(password|emailHash)":"[^"]*"/g, '"$1":1').replace(/"\d{4}-\d\d-\d\dT[\d:.]+Z"/g, '"D"').replace(/s677\.\d+@/g, 's677@').replace(/(Nom \w+) \d+/g, '$1').replace(/[0-9a-f]{24}/g, (i) => { if (!ids.has(i)) ids.set(i, `ID${ids.size}`); return ids.get(i); }));
      const notes = (d.notifications || []).map((x) => x.data.key).sort(); delete d.notifications;
      return { rest: clean(d), notes };
    };
    const without = await run(false); const withIt = await run(true);
    expect(withIt.rest).toEqual(without.rest); expect(Object.keys(withIt.rest)).toEqual(expect.arrayContaining(['bookings', 'invoices', 'messages', 'conversations', 'owners', 'walkers']));
    expect(without.notes.filter((k) => !withIt.notes.includes(k))).toEqual(['paul gardien → anne 1', 'paul gardien → anne 2, lue', 'paul gardien → luc']);
  });
});

describe('A6 : le téléphone d\'un profil fermé ne sonne plus pour un autre profil', () => {
  // BOB, 01/01/2027 — le profil est lu COMME EN PRODUCTION (resolveUser : sa liste de champs, sans `status`), jamais un
  // document entier : un essai qui passe un document plus riche que le vrai prouve autre chose que ce qui tourne en ligne.
  const sender = () => require('../src/services/notificationSender');
  const phones = async (who) => [...await sender().gatherForTest676(await sender().resolveForTest677(who.role, sid(who.doc)), sid(who.doc))].sort();
  const pair = async (status) => { n += 1; const email = `tel677.${n}@example.org`; const o = await mk('owner', { email, fcmTokens: ['tel-actif', 'tel-commun'] }); const s = await mk('sitter', { email, oldId: o.doc._id, status, fcmTokens: ['tel-ferme', 'tel-commun'] }); return { o, s }; };
  test.each(['banned', 'suspended'])('%s : ne sonne plus par l\'autre profil ; le profil fermé garde ses propres alertes (remboursement, règle du 30/12) ; un téléphone aussi rangé sur le profil actif sonne', async (status) => {
    const w = await pair(status); const three = ['tel-actif', 'tel-commun', 'tel-ferme'];
    expect([await phones(w.o), await phones(w.s)]).toEqual([['tel-actif', 'tel-commun'], three]);
    // Même réponse quand l'appelant passe le document ENTIER (avec `status`) : la règle ne dépend pas de la forme du document.
    const full = await B.M.Sitter.findById(w.s.doc._id).lean(); expect(String(full.status)).toBe(status);
    expect([...await sender().gatherForTest676(full, sid(w.s.doc))].sort()).toEqual(three);
    const fullO = await B.M.Owner.findById(w.o.doc._id).lean();
    expect([...await sender().gatherForTest676(fullO, sid(w.o.doc))].sort()).toEqual(['tel-actif', 'tel-commun']);
  });
  test('le chat, lui, ne part plus du tout vers un profil fermé (règle du 30/12, coupée avant le ramassage des téléphones)', async () => {
    const w = await pair('banned'); const closed = require('../src/utils/closedAccount3012');
    expect(await closed.mutedChat({ role: 'sitter', userId: sid(w.s.doc), type: 'NEW_MESSAGE', data: {} })).toBe(true);
    expect(await closed.mutedChat({ role: 'owner', userId: sid(w.o.doc), type: 'NEW_MESSAGE', data: {} })).toBe(false);
    expect(await closed.mutedChat({ role: 'sitter', userId: sid(w.s.doc), type: 'PAYMENT_REFUNDED', data: {} })).toBe(false);
  });
  test('deux profils actifs : les trois téléphones, comme avant ; rouvert : de nouveau les trois', async () => {
    const w = await pair('active'); const three = ['tel-actif', 'tel-commun', 'tel-ferme']; expect([await phones(w.o), await phones(w.s)]).toEqual([three, three]);
    await B.M.Sitter.updateOne({ _id: w.s.doc._id }, { $set: { status: 'banned' } }); expect(await phones(w.o)).toEqual(['tel-actif', 'tel-commun']);
    await B.M.Sitter.updateOne({ _id: w.s.doc._id }, { $set: { status: 'active' } }); expect(await phones(w.o)).toEqual(three);
  });
});

describe('« Ta demande est en ligne » (GET /posts/my, reachSummary655)', () => {
  const summary = async (dates, { candidate = false } = {}) => {
    const o = await mk('owner'); const s = await mk('sitter'); const pet = await B.M.Pet.create({ ownerId: o.doc._id, petName: 'Rex', petType: 'dog' });
    const post = await B.M.Post.collection.insertOne({ ownerId: o.doc._id, postType: 'request', status: 'open', hidden: false, body: 'Garde', petIds: [pet._id], petId: pet._id, serviceTypes: ['house_sitting'], dayOnly: true, location: { city: 'Paris', lat: 48.85, lng: 2.35 }, createdAt: day(-9), updatedAt: day(-9), ...dates });
    if (candidate) await B.M.Application.collection.insertOne({ ownerId: o.doc._id, sitterId: s.doc._id, walkerId: null, postId: post.insertedId, petIds: [pet._id], status: 'pending', serviceType: 'house_sitting', startDate: dates.startDate, endDate: dates.endDate, archivedAt: null, pricing: { totalPrice: 50, currency: 'EUR' }, createdAt: day(-5), updatedAt: day(-5) });
    const r = await call('get', '/posts/my', o); expect(r.status).toBe(200); return r.body.reachSummary655;
  };
  const midnight = (k) => new Date(`${day(k).toISOString().slice(0, 10)}T00:00:00.000Z`);
  test('garde commencée il y a 3 jours, encore 4 jours : en ligne tant qu\'un candidat attend', async () => {
    const d = { startDate: midnight(-3), endDate: midnight(4) };
    expect(await summary(d, { candidate: true })).toMatchObject({ requests: 1, pending: 1, candidates: 1 });
    expect(await summary(d)).toMatchObject({ requests: 0 }); // plus proposée aux prestataires et personne à choisir : inchangé
  });
  test('garde finie, même avec un candidat : plus en ligne (choisir est refusé) ; garde à venir : inchangé', async () => {
    expect(await summary({ startDate: midnight(-6), endDate: midnight(-3) }, { candidate: true })).toMatchObject({ requests: 0, pending: 0 });
    expect(await summary({ startDate: midnight(5), endDate: midnight(8) })).toMatchObject({ requests: 1 });
  });
});

test('une identité validée ne dit plus « adresse confirmée », pour personne (Didit et admin à la main) ; refuser une pièce ne retire rien ; KYC_SETS_VERIFIED_677=on : comme avant', async () => {
  jest.spyOn(require('../src/services/diditService'), 'verifyWebhookSignature').mockReturnValue(true);
  const approve = async (w) => {
    const res = { code: 200, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
    await require('../src/controllers/kycController').diditWebhook({ headers: {}, rawBody: JSON.stringify({ webhook_type: 'status.updated', session_id: 's677', status: 'Approved', vendor_data: `${w.role}_${sid(w.doc)}` }) }, res);
    const d = await B.M[MODEL[w.role]].findById(w.doc._id).lean(); return [res.code, d.kycStatus, d.verified];
  };
  const o = await mk('owner'); const faux = await mk('walker', { email: o.doc.email, verified: false }); const seul = await mk('sitter', { verified: false }); const sur = await mk('sitter');
  expect([await approve(faux), await approve(seul), await approve(sur)]).toEqual([[200, 'verified', false], [200, 'verified', false], [200, 'verified', true]]);
  expect((await require('../src/utils/identityGroup').identityGroup(sid(faux.doc))).ids).toEqual([sid(faux.doc)]);
  const admin = async (w, action) => { const r = await request(B.app).patch(`/api/v1/admin/identity-verifications/${sid(w.doc)}`).set({ Authorization: `Bearer ${jwt.sign({ id: String(new mongoose.Types.ObjectId()), role: 'admin' }, process.env.JWT_SECRET)}` }).send({ action, reason: 'essai', confirmUnchecked: true }); const d = await B.M[MODEL[w.role]].findById(w.doc._id).lean(); return [r.status, d.identityVerification.status, d.verified]; };
  const a = await mk('sitter', { verified: false }); const b = await mk('sitter');
  expect([await admin(a, 'approve'), await admin(b, 'reject')]).toEqual([[200, 'verified', false], [200, 'rejected', true]]);
  process.env.KYC_SETS_VERIFIED_677 = 'on';
  try { expect(await approve(await mk('sitter', { verified: false }))).toEqual([200, 'verified', true]); } finally { delete process.env.KYC_SETS_VERIFIED_677; }
});
test('PawPoints : dépenser ou se faire rembourser ne touche jamais le solde de la vraie personne de la même adresse ; deux profils d\'une personne restent alignés', async () => {
  const pts = { pawPoints: 100000, pawPointsSpendable: 100000 }; const bal = async (w) => (await B.M[MODEL[w.role]].findById(w.doc._id).lean()).pawPointsSpendable;
  const o = await mk('owner', pts); const s = await mk('sitter', { ...pts, email: o.doc.email }); const faux = await mk('walker', { ...pts, pawPoints: 90000, pawPointsSpendable: 90000, email: o.doc.email, verified: false });
  const reward = require('../src/services/pawPointsService').CATALOG607; const list = (await call('get', '/pawpoints/catalog', o)).body; const all = JSON.stringify(list).match(/"id":"([a-z0-9_]+)"/g).map((x) => x.slice(6, -1)).filter((id) => reward.rewardById(id));
  let spent = null; for (const id of all) { const r = await call('post', `/pawpoints/redeem/${id}`, faux); if (r.status < 300 && (await bal(faux)) < 90000) { spent = id; break; } }
  expect(spent).toBeTruthy(); expect([await bal(o), await bal(s)]).toEqual([100000, 100000]);
  const low = await bal(faux); expect((await call('post', `/pawpoints/redeem/${spent}`, o)).status).toBeLessThan(300);
  expect([await bal(o) < 100000, await bal(s) === await bal(o), await bal(faux)]).toEqual([true, true, low]);
});
test('message du candidat sur sa carte : celui d\'un profil jamais confirmé créé à part avec son adresse n\'y va pas ; celui de son propre 2e profil, oui', async () => {
  const run = async (verified) => {
    const o = await mk('owner'); const real = await mk('sitter'); const other = await mk('walker', { email: real.doc.email, verified });
    const conv = await require('../src/models/Conversation').create({ ownerId: o.doc._id, walkerId: other.doc._id, lastMessage: 'x', lastMessageAt: new Date() });
    await require('../src/models/Message').collection.insertOne({ conversationId: conv._id, senderRole: 'walker', senderId: other.doc._id, body: 'Appelle-moi ailleurs', type: 'text', metadata: null, deletedAt: null, readAt: null, createdAt: new Date(), updatedAt: new Date() });
    const app = { _id: new mongoose.Types.ObjectId(), status: 'pending', sitterId: real.doc.toObject() };
    return (await require('../src/services/candMsg2712').read2712([app], sid(o.doc))).get(String(app._id)) || null;
  };
  expect(await run(false)).toBeNull(); expect(await run(true)).toMatchObject({ text: 'Appelle-moi ailleurs' });
});
test('lieu « choisi » en modifiant la demande : inchangé = non ; changé = oui ; « placeChosen: true » = oui ; « false » = non ; visite = oui', async () => {
  const run = async (body, services = ['pet_sitting']) => {
    const o = await mk('owner'); const pet = await B.M.Pet.create({ ownerId: o.doc._id, petName: 'Rex', petType: 'dog' });
    const p = await B.M.Post.create({ ownerId: o.doc._id, postType: 'request', status: 'open', body: 'x', petIds: [pet._id], petId: pet._id, serviceTypes: services, startDate: day(5), endDate: day(6), location: { city: 'Paris', lat: 48.85, lng: 2.35 } });
    const r = await call('patch', `/posts/${sid(p)}`, o, { notes: 'corrigé', ...body }); expect(r.status).toBe(200); return (await B.M.Post.findById(p._id).lean()).placeChosen667 === true;
  };
  expect([await run({ serviceLocation: 'at_owner' }), await run({ serviceLocation: 'at_sitter' }), await run({ serviceLocation: 'at_owner', placeChosen: true }), await run({ serviceLocation: 'at_sitter', placeChosen: false }), await run({ serviceLocation: 'at_owner' }, ['home_visit']), await run({})]).toEqual([false, true, true, false, true, false]);
});
