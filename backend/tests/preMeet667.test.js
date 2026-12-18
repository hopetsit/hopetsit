// 667 — rencontre gratuite avant de réserver : droits, transitions, doubles appuis, fuseaux, rappels, anciennes apps.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'p');
process.env.PRE_MEET_667 = 'on';
const mockSent = []; const mockLive = [];
jest.mock('../src/services/notificationSender', () => ({
  sendNotification: jest.fn(async (p) => { mockSent.push(p); return { bell: true }; }),
  resolveRecipientLocale: jest.fn(async (role) => (role === 'owner' ? 'en' : 'fr')),
}));
jest.mock('../src/sockets/emitter', () => ({ emitChatMessage: jest.fn((c, e, p) => mockLive.push([e, p])), emitToUser: jest.fn(), emitToUsersAllRoles: jest.fn(() => 0), isUserOnline: jest.fn(async () => false) }));
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
jest.setTimeout(120000);
const MIN = 60000; const HOUR = 60 * MIN; const DAY = 24 * HOUR;
let mongo; let svc; let M; let n = 0;
const C = (name) => require(`../src/models/${name}`);
const ins = async (name, d) => (await C(name).collection.insertOne(d)).insertedId;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  ['Pet', 'Post', 'Application', 'Booking', 'Block', 'Message', 'Conversation', 'Owner', 'Sitter', 'Walker'].forEach(C);
  M = C('PreMeet667'); await M.init(); svc = require('../src/services/preMeet667');
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(() => { mockSent.length = 0; mockLive.length = 0; });

// Dallas : heure du centre (UTC−6 en décembre).
async function world({ role = 'sitter', lat = 32.78, lng = -96.8, country = 'US', withPost = true, startIn = 20 } = {}) {
  n += 1;
  const ownerId = await ins('Owner', { name: 'Craig Parsons', email: `o${n}@example.test`, country, location: { type: 'Point', coordinates: [lng, lat] } });
  const provId = await ins(role === 'walker' ? 'Walker' : 'Sitter', { name: 'Alex Willingham', email: `p${n}@example.test`, country });
  const petId = await ins('Pet', { petName: 'Rex', ownerId });
  const f = role === 'walker' ? 'walkerId' : 'sitterId';
  const conversationId = await ins('Conversation', { ownerId, [f]: provId, ownerUnreadCount: 0, sitterUnreadCount: 0, createdAt: new Date() });
  let postId = null; let applicationId = null;
  if (withPost) {
    const d0 = new Date(Date.now() + startIn * DAY); const s = new Date(Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth(), d0.getUTCDate()));
    postId = await ins('Post', { ownerId, postType: 'request', status: 'open', petIds: [petId], serviceTypes: [role === 'walker' ? 'dog_walking' : 'house_sitting'], startDate: s, endDate: new Date(+s + 2 * DAY), dayOnly: true, location: { type: 'Point', coordinates: [lng, lat], lat, lng } });
    applicationId = await ins('Application', { ownerId, [f]: provId, postId, status: 'pending', archivedAt: null, pricing: { totalPrice: 120, netPayout: 100, basePrice: 100, commission: 20, commissionRate: 0.2, currency: 'USD' }, updatedAt: new Date() });
  }
  return { ownerId, provId, role, conversationId: String(conversationId), postId, applicationId, owner: { id: String(ownerId), role: 'owner' }, prov: { id: String(provId), role } };
}
const dayIn = (d) => new Date(Date.now() + d * DAY).toISOString().slice(0, 10);
const slot = (o = {}) => ({ day: dayIn(3), time: '18:00', placeLabel: 'Klyde Warren Park', lat: 32.789, lng: -96.801, ...o });
const code = async (p) => { try { await p; return 'OK'; } catch (e) { return e.code; } };

describe('proposer et répondre', () => {
  test('18 h à Dallas = 18 h heure de Dallas, carte dans le fil, notification à l\'autre seulement', async () => {
    const w = await world();
    const { meet } = await svc.propose(w.conversationId, w.owner, slot());
    expect(meet).toMatchObject({ status: 'PENDING', side: 'owner', turn: 'provider', tz: 'America/Chicago', can: { accept: false, cancel: true } });
    expect(new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Chicago', hour: '2-digit', minute: '2-digit' }).format(new Date(meet.startAt))).toBe('18:00');
    expect(mockSent.map((x) => [x.type, x.role, x.userId])).toEqual([['pre_meet_proposed', 'sitter', String(w.provId)]]);
    const msgs = await C('Message').find({ conversationId: w.conversationId }).lean();
    expect(msgs).toHaveLength(1);
    expect(msgs[0].metadata).toMatchObject({ kind: 'pre_meet_667', status: 'PENDING' });
    expect(msgs[0].body).toMatch(/Rencontre gratuite proposée/); // lisible par une ancienne app, langue de celui qui la reçoit
    expect((await C('Conversation').findById(w.conversationId).lean()).sitterUnreadCount).toBe(1);
  });
  test('accepter, refuser, autre créneau, annuler : une seule carte, mise à jour sur place', async () => {
    const w = await world();
    const a = await svc.propose(w.conversationId, w.prov, slot());
    expect(await code(svc.act(a.meet.id, w.prov, 'accept'))).toBe('MEET_NOT_ALLOWED'); // pas sa propre proposition
    const b = await svc.act(a.meet.id, w.owner, 'reschedule', { day: dayIn(4), time: '10:30' });
    expect(b.meet).toMatchObject({ status: 'RESCHEDULE_PROPOSED', turn: 'provider', placeLabel: 'Klyde Warren Park' });
    expect(b.meet.history).toHaveLength(2);
    const c = await svc.act(a.meet.id, w.prov, 'accept');
    expect(c.meet).toMatchObject({ status: 'ACCEPTED', turn: '' });
    expect((await svc.act(a.meet.id, w.prov, 'accept')).already).toBe(true);
    const d = await svc.act(a.meet.id, w.owner, 'cancel');
    expect(d.meet.status).toBe('CANCELLED');
    expect(await C('Message').countDocuments({ conversationId: w.conversationId })).toBe(1);
    expect(mockSent.map((x) => x.type)).toEqual(['pre_meet_proposed', 'pre_meet_rescheduled', 'pre_meet_accepted', 'pre_meet_cancelled']);
    expect((await svc.propose(w.conversationId, w.owner, slot())).meet.status).toBe('PENDING'); // on peut en reproposer une
  });
  test('double appui et réponses simultanées : une seule rencontre, une seule notification', async () => {
    const w = await world();
    const r = await Promise.all([1, 2, 3].map(() => svc.propose(w.conversationId, w.owner, slot())));
    expect(new Set(r.map((x) => x.meet.id)).size).toBe(1);
    expect(mockSent).toHaveLength(1);
    mockSent.length = 0;
    const s = await Promise.all([code(svc.act(r[0].meet.id, w.prov, 'accept')), code(svc.act(r[0].meet.id, w.prov, 'decline'))]);
    expect(s.filter((x) => x === 'OK')).toHaveLength(1);
    expect(mockSent).toHaveLength(1);
  });
});

describe('garde-fous', () => {
  test('étranger au fil, date passée, trop loin, lieu absent, date illisible', async () => {
    const w = await world(); const x = await world();
    expect(await code(svc.propose(w.conversationId, x.owner, slot()))).toBe('MEET_FORBIDDEN');
    expect(await code(svc.propose(w.conversationId, w.owner, slot({ day: dayIn(-1) })))).toBe('MEET_DATE_PAST');
    expect(await code(svc.propose(w.conversationId, w.owner, slot({ day: dayIn(90) })))).toBe('MEET_DATE_FAR');
    expect(await code(svc.propose(w.conversationId, w.owner, slot({ placeLabel: '  ' })))).toBe('MEET_PLACE_REQUIRED');
    expect(await code(svc.propose(w.conversationId, w.owner, slot({ time: '25:00' })))).toBe('MEET_DATE_INVALID');
    const { meet } = await svc.propose(w.conversationId, w.owner, slot());
    expect(await code(svc.act(meet.id, x.prov, 'accept'))).toBe('MEET_FORBIDDEN');
  });
  test('numéro de téléphone dans le lieu ou le message : masqué', async () => {
    const w = await world();
    const { meet } = await svc.propose(w.conversationId, w.owner, slot({ placeLabel: 'Parc 06 12 34 56 78', note: 'Appelle-moi au 06 12 34 56 78' }));
    expect(`${meet.placeLabel} ${meet.note}`).not.toMatch(/12 34 56/);
  });
  test('personne bloquée ; réservation déjà payée', async () => {
    const w = await world();
    await ins('Block', { blockerId: w.provId, blockerModel: 'Sitter', blockedId: w.ownerId, blockedModel: 'Owner' });
    expect(await code(svc.propose(w.conversationId, w.owner, slot()))).toBe('MEET_BLOCKED');
    const p = await world();
    const bookingId = await ins('Booking', { ownerId: p.ownerId, sitterId: p.provId, status: 'paid', paymentStatus: 'paid', petIds: [], createdAt: new Date(), updatedAt: new Date() });
    await C('Application').collection.updateOne({ _id: p.applicationId }, { $set: { status: 'accepted', bookingId } });
    expect(await code(svc.propose(p.conversationId, p.owner, slot()))).toBe('MEET_ALREADY_BOOKED');
  });
  test('sans demande publiée (simple conversation) : possible aussi', async () => {
    const w = await world({ withPost: false, role: 'walker' });
    expect((await svc.propose(w.conversationId, w.prov, slot())).meet).toMatchObject({ providerRole: 'walker', side: 'provider' });
  });
  test('fil « amis » entre deux profils propriétaires : lecture = « rien ici » sans erreur, proposer = refus clair', async () => {
    const w = await world({ withPost: false });
    const friend = await ins('Owner', { name: 'Zoé Ami', email: `f${n}@example.test`, country: 'US' });
    const cid = String(await ins('Conversation', { friendChat: true, participants: [{ userId: w.ownerId, userModel: 'Owner', unreadCount: 0 }, { userId: friend, userModel: 'Owner', unreadCount: 0 }], createdAt: new Date() }));
    for (const id of [w.ownerId, friend]) expect(await svc.forConversation(cid, { id: String(id), role: 'owner' })).toEqual({ enabled: false, reason: 'MEET_NOT_AVAILABLE' });
    expect(await code(svc.propose(cid, w.owner, slot()))).toBe('MEET_NOT_AVAILABLE');
    // Un étranger au fil reste refusé, jamais « rien ici ».
    expect(await code(svc.forConversation(cid, { id: String(w.provId), role: 'sitter' }))).toBe('MEET_FORBIDDEN');
  });
  test('fil « amis » entre deux profils propriétaires, mais une vraie demande existe : rencontre possible des deux côtés', async () => {
    const w = await world(); // demande + candidature du gardien
    // La même personne que le gardien a aussi un profil propriétaire (même e-mail) : c'est lui qui est dans le fil d'amis.
    const alexOwner = await ins('Owner', { name: 'Alex Willingham', email: `p${n}@example.test`, country: 'US' });
    await C('Conversation').collection.deleteOne({ _id: new mongoose.Types.ObjectId(w.conversationId) });
    const cid = String(await ins('Conversation', { friendChat: true, participants: [{ userId: w.ownerId, userModel: 'Owner', unreadCount: 0 }, { userId: alexOwner, userModel: 'Owner', unreadCount: 0 }], createdAt: new Date() }));
    expect(await svc.forConversation(cid, w.owner)).toMatchObject({ enabled: true, side: 'owner', canPropose: true });
    expect(await svc.forConversation(cid, { id: String(alexOwner), role: 'owner' })).toMatchObject({ enabled: true, side: 'provider', canPropose: true });
    const { meet } = await svc.propose(cid, w.owner, slot());
    expect(meet).toMatchObject({ status: 'PENDING', side: 'owner', turn: 'provider', providerRole: 'sitter' });
    const parts = (await C('Conversation').findById(cid).lean()).participants;
    expect(parts.find((p) => String(p.userId) === String(alexOwner)).unreadCount).toBe(1);
    expect(parts.find((p) => String(p.userId) === String(w.ownerId)).unreadCount).toBe(0);
    expect((await svc.act(meet.id, w.prov, 'accept')).meet).toMatchObject({ status: 'ACCEPTED', side: 'provider' });
  });
  test('rien n\'est écrit dans la candidature ni dans les réservations', async () => {
    const w = await world(); const before = await C('Application').findById(w.applicationId).lean(); const nb = await C('Booking').countDocuments();
    const { meet } = await svc.propose(w.conversationId, w.owner, slot()); await svc.act(meet.id, w.prov, 'accept');
    expect(await C('Application').findById(w.applicationId).lean()).toEqual(before);
    expect(await C('Booking').countDocuments()).toBe(nb);
  });
});

describe('rappels', () => {
  const accepted = async (opt) => {
    const w = await world(opt); const { meet } = await svc.propose(w.conversationId, w.owner, slot({ day: dayIn(3), time: '12:00' }));
    await svc.act(meet.id, w.prov, 'accept'); mockSent.length = 0;
    return { w, id: meet.id, t: new Date(meet.startAt).getTime() };
  };
  const mineOf = (w) => mockSent.filter((x) => [String(w.ownerId), String(w.provId)].includes(x.userId)).map((x) => `${x.type}:${x.role}`);
  afterEach(() => M.updateMany({}, { $set: { active: false, status: 'CANCELLED' } }));
  test('−24 h, −1 h, +30 min, +24 h, +48 h : chacun une fois, même avec deux serveurs', async () => {
    const { w, t } = await accepted();
    for (const at of [t - 25 * HOUR, t - 24 * HOUR, t - 23 * HOUR, t - HOUR, t - 30 * MIN, t + 10 * MIN, t + 61 * MIN, t + 2 * HOUR, t + 25 * HOUR, t + 26 * HOUR, t + 49 * HOUR, t + 60 * HOUR]) {
      await Promise.all([svc.tick(new Date(at)), svc.tick(new Date(at))]);
    }
    expect(mineOf(w)).toEqual(['pre_meet_h24:owner', 'pre_meet_h24:sitter', 'pre_meet_h1:owner', 'pre_meet_h1:sitter', 'pre_meet_after_owner_pet:owner', 'pre_meet_after_sitter_pet:sitter', 'pre_meet_after_owner_pet:owner', 'pre_meet_after_owner_pet:owner']);
  });
  test('payé entre-temps, autre gardien choisi, dates passées : plus aucune relance', async () => {
    const a = await accepted();
    await ins('Booking', { ownerId: a.w.ownerId, sitterId: a.w.provId, status: 'paid', paymentStatus: 'paid', createdAt: new Date() });
    await svc.tick(new Date(a.t + 65 * MIN)); expect(mineOf(a.w)).toEqual([]);
    const b = await accepted();
    await ins('Application', { ownerId: b.w.ownerId, sitterId: new mongoose.Types.ObjectId(), postId: b.w.postId, status: 'accepted', archivedAt: null });
    await svc.tick(new Date(b.t + 65 * MIN)); expect(mineOf(b.w)).toEqual([]);
    const c = await accepted({ startIn: 1 });
    await svc.tick(new Date(c.t + 25 * HOUR)); expect(mineOf(c.w)).toEqual([]);
  });
  test('« reportée » ou « je ne continue pas » arrête tout ; « ça s\'est bien passé » garde les relances du propriétaire', async () => {
    const a = await accepted();
    expect(await code(svc.act(a.id, a.w.owner, 'outcome', { outcome: 'happened' }, new Date(a.t - HOUR)))).toBe('MEET_NOT_ALLOWED');
    const s = await svc.act(a.id, a.w.owner, 'outcome', { outcome: 'postponed' }, new Date(a.t + 2 * HOUR)); expect(s.meet.status).toBe('NO_SHOW');
    await svc.tick(new Date(a.t + 25 * HOUR)); expect(mineOf(a.w)).toEqual([]);
    const b = await accepted(); await svc.act(b.id, b.w.owner, 'outcome', { outcome: 'happened' }, new Date(b.t + 2 * HOUR));
    await svc.tick(new Date(b.t + 25 * HOUR)); expect(mineOf(b.w)).toEqual(['pre_meet_after_owner_pet:owner']);
  });
  test('jamais la nuit, sauf 1 h avant ; proposition sans réponse expirée', async () => {
    const { w, t } = await accepted(); // 12 h à Dallas ; +10 h 45 = 22 h 45
    await svc.tick(new Date(t + 10 * HOUR + 45 * MIN)); expect(mineOf(w)).toEqual([]);
    await svc.tick(new Date(t + 21 * HOUR)); expect(mineOf(w)).toHaveLength(2); // 9 h le lendemain
    const p = await world(); const { meet } = await svc.propose(p.conversationId, p.owner, slot());
    await svc.tick(new Date(Date.now() + 4 * DAY)); expect((await M.findById(meet.id)).status).toBe('EXPIRED');
  });
});

describe('chacun sa réponse après la rencontre', () => {
  test('le gardien dit « elle a eu lieu » : le propriétaire peut encore dire « reportée », sans voir ni révéler les réponses', async () => {
    const w = await world(); const { meet } = await svc.propose(w.conversationId, w.owner, slot()); await svc.act(meet.id, w.prov, 'accept');
    const later = new Date(new Date(meet.startAt).getTime() + 2 * HOUR);
    const g = await svc.act(meet.id, w.prov, 'outcome', { outcome: 'stop' }, later);
    expect(g.meet).toMatchObject({ outcome: 'stop', can: { outcome: false } });
    const o = await svc.forConversation(w.conversationId, w.owner, later);
    expect(o.meet).toMatchObject({ outcome: '', after: true, can: { outcome: true } });
    expect(JSON.stringify(await C('Message').findOne({ conversationId: w.conversationId }).lean())).not.toContain('stop');
    mockSent.length = 0; await svc.tick(new Date(later.getTime() + 24 * HOUR)); expect(mockSent.filter((x) => x.userId === String(w.ownerId))).toEqual([]);
    const p = await world(); const a = await svc.propose(p.conversationId, p.owner, slot()); await svc.act(a.meet.id, p.prov, 'accept');
    await svc.act(a.meet.id, p.prov, 'outcome', { outcome: 'happened' }, later);
    expect((await svc.act(a.meet.id, p.owner, 'outcome', { outcome: 'postponed' }, later)).meet).toMatchObject({ status: 'NO_SHOW', outcome: 'postponed' });
  });
  test('corriger sa propre proposition avant la réponse ; animal et photo sans demande publiée', async () => {
    const w = await world({ withPost: false }); await C('Sitter').collection.updateOne({ _id: w.provId }, { $set: { avatar: { url: 'https://img.test/a.jpg' } } });
    const { meet } = await svc.propose(w.conversationId, w.owner, slot()); expect(meet.can).toMatchObject({ reschedule: true, accept: false });
    expect((await svc.act(meet.id, w.owner, 'reschedule', { day: dayIn(4), time: '11:00' })).meet).toMatchObject({ turn: 'provider', status: 'RESCHEDULE_PROPOSED' });
    expect((await svc.mine(w.owner))[0]).toMatchObject({ petName: 'Rex', otherPhoto: 'https://img.test/a.jpg', otherRole: 'sitter', otherId: String(w.provId) });
  });
});

describe('interrupteur, textes, liens', () => {
  test('éteint : rien ne part, la route répond PRE_MEET_OFF', async () => {
    process.env.PRE_MEET_667 = ''; expect(svc.enabled()).toBe(false);
    expect(await svc.tick()).toEqual({ expired: 0, sent: [], stopped: 0 }); process.env.PRE_MEET_667 = 'on';
  });
  test('9 langues complètes, mêmes variables, jamais d\'e-mail, ouvre la conversation', () => {
    const { T, KEYS, TYPES } = require('../src/utils/preMeetText667');
    expect(Object.keys(T).sort()).toEqual(['de', 'en', 'es', 'fr', 'it', 'ja', 'ko', 'pl', 'pt']);
    for (const l of Object.keys(T)) for (const k of KEYS) {
      const vars = (x) => [...new Set(x.join(' ').match(/\{\{\w+\}\}/g) || [])].sort();
      expect(vars(T[l][k])).toEqual(expect.arrayContaining(k.startsWith('h') ? ['{{name}}', '{{place}}', '{{when}}'] : []));
      expect(T[l][k].join(' ')).not.toMatch(/pet[- ]sitter/i);
    }
    const { buildAppRoute } = require('../src/utils/emailLinkBuilder');
    for (const t of TYPES) expect(buildAppRoute(t, { conversationId: 'a'.repeat(24) })).toBe(`/chat/${'a'.repeat(24)}`);
    const src = require('fs').readFileSync(require.resolve('../src/services/notificationSender'), 'utf8');
    expect(src).toMatch(/NO_EMAIL_TYPES = new Set\(\[[^\]]*preMeetText667/);
  });
  test('changement d\'heure : 10 h reste 10 h à Paris le 28 mars 2027', () => {
    expect(svc.toInstant('2027-03-28', '10:00', 'Europe/Paris').toISOString()).toBe('2027-03-28T08:00:00.000Z');
    expect(svc.toInstant('2027-03-27', '10:00', 'Europe/Paris').toISOString()).toBe('2027-03-27T09:00:00.000Z');
  });
  test('accueil et conversation : à venir, prénom et animal', async () => {
    const w = await world(); const { meet } = await svc.propose(w.conversationId, w.owner, slot()); await svc.act(meet.id, w.prov, 'accept');
    expect((await svc.mine(w.prov))[0]).toMatchObject({ otherName: 'Craig', petName: 'Rex', status: 'ACCEPTED' });
    const c = await svc.forConversation(w.conversationId, w.owner);
    expect(c).toMatchObject({ side: 'owner', canPropose: false, context: { petNames: ['Rex'], price: { amount: 120, currency: 'USD' } } });
  });
});

// 19/12/2026 — capture de Daniel : « Rencontre gratuite proposée : sam. 19 déc., 18:00, Unnamed ».
describe('lieu de la carte sans nom', () => {
  const city = require('../src/utils/cityPosition616');
  afterEach(() => city._test.setReverse(null));
  test('le parc ou la rue remplacent « Unnamed » ; un vrai nom n\'est jamais touché', async () => {
    city._test.setReverse(async () => ({ address: { road: 'Shoreline Boulevard', leisure: 'Shoreline Dog Park', city: 'Mountain View' } }));
    const w = await world();
    const { meet } = await svc.propose(w.conversationId, w.owner, slot({ placeLabel: 'Unnamed' }));
    expect(meet.placeLabel).toBe('Shoreline Dog Park, Mountain View');
    const w2 = await world();
    expect((await svc.propose(w2.conversationId, w2.owner, slot())).meet.placeLabel).toBe('Klyde Warren Park');
  });
  test('rien trouvé, ou panne : mots simples dans la langue de celui qui lit, la proposition part quand même', async () => {
    for (const impl of [async () => ({ address: {} }), async () => { throw new Error('panne'); }]) {
      city._test.setReverse(impl); mockSent.length = 0;
      const w = await world(); // gardien en français
      await svc.propose(w.conversationId, w.owner, slot({ placeLabel: 'Unnamed' }));
      const msg = await C('Message').findOne({ conversationId: w.conversationId }).lean();
      expect(msg.body).toMatch(/lieu indiqué sur la carte/);
      expect(msg.body).not.toMatch(/Unnamed/);
      expect(JSON.stringify(mockSent)).not.toMatch(/Unnamed/);
    }
  });
});
