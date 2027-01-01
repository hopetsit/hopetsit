// 23/12/2026 — rencontre « chez moi » : le propriétaire seul, adresse cachée jusqu'à l'accord des deux, retirée ensuite.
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


const ADDR = '12 rue Jean Robert, 75018 Paris';
const home = (o = {}) => ({ day: dayIn(3), time: '19:00', placeKind: 'home', homeAddress: ADDR, ...o });
const card = async (w) => (await C('Message').find({ conversationId: w.conversationId }).lean())[0];
const seenBy = async (w, user) => (await svc.forConversation(w.conversationId, user)).meet;

describe('rencontre chez le propriétaire', () => {
  afterEach(() => { delete process.env.MEET_HOME_2312; });

  test('le propriétaire propose « chez moi » : le gardien lit « At Craig\'s home », jamais l\'adresse', async () => {
    const w = await world();
    const { meet } = await svc.propose(w.conversationId, w.owner, home());
    expect(meet).toMatchObject({ status: 'PENDING', placeKind: 'home', placeLabel: "At Craig's home", homeAddress: ADDR, lat: null, lng: null });
    const p = await seenBy(w, w.prov);
    expect(p).toMatchObject({ placeKind: 'home', placeLabel: "At Craig's home", homeAddress: '', can: { accept: true } });
    const m = await card(w);
    expect(JSON.stringify(m)).not.toContain('Jean Robert');
    expect(m.metadata).toMatchObject({ placeKind: 'home', placeLabel: "At Craig's home", lat: null });
    expect(JSON.stringify(mockSent)).not.toContain('Jean Robert');
    expect(JSON.stringify(mockLive)).not.toContain('Jean Robert');
  });

  test('accord des deux : l\'adresse apparaît dans la carte (anciennes apps comprises) ; annulée : elle en ressort', async () => {
    const w = await world();
    const a = await svc.propose(w.conversationId, w.owner, home());
    const b = await svc.act(a.meet.id, w.prov, 'accept');
    expect(b.meet).toMatchObject({ status: 'ACCEPTED', homeAddress: ADDR, placeLabel: `At Craig's home · ${ADDR}` });
    let m = await card(w);
    expect(m.metadata.placeLabel).toBe(`At Craig's home · ${ADDR}`);
    expect(m.body).toContain(ADDR);
    expect(JSON.stringify(mockSent)).not.toContain('Jean Robert'); // jamais dans une notification
    await svc.act(a.meet.id, w.owner, 'cancel');
    m = await card(w);
    expect(JSON.stringify(m)).not.toContain('Jean Robert');
    expect((await seenBy(w, w.prov)).homeAddress).toBe('');
  });

  test('le cas du 22/12 : la gardienne propose un parc, le propriétaire répond « chez moi », elle accepte', async () => {
    const w = await world();
    const a = await svc.propose(w.conversationId, w.prov, slot({ placeLabel: 'Parc à chiens' }));
    const b = await svc.act(a.meet.id, w.owner, 'reschedule', home());
    expect(b.meet).toMatchObject({ status: 'RESCHEDULE_PROPOSED', turn: 'provider', placeKind: 'home', placeLabel: "At Craig's home", lat: null });
    expect((await seenBy(w, w.prov)).homeAddress).toBe('');
    const c = await svc.act(a.meet.id, w.prov, 'accept');
    expect(c.meet.placeLabel).toBe(`At Craig's home · ${ADDR}`);
    expect(b.meet.history.map((h) => h.placeLabel)).toEqual(['Parc à chiens', "At Craig's home"]);
    expect(JSON.stringify((await M.findById(a.meet.id).lean()).history)).not.toContain('Jean Robert');
  });

  test('le gardien ne peut pas choisir le domicile du propriétaire ; sans adresse : refus clair', async () => {
    const w = await world();
    expect(await code(svc.propose(w.conversationId, w.prov, home()))).toBe('MEET_PLACE_REQUIRED');
    expect(await code(svc.propose(w.conversationId, w.owner, home({ homeAddress: ' ' })))).toBe('MEET_ADDRESS_REQUIRED');
    expect(await M.countDocuments({ conversationId: w.conversationId })).toBe(0);
    const a = await svc.propose(w.conversationId, w.owner, slot());
    expect(await code(svc.act(a.meet.id, w.prov, 'reschedule', home()))).toBe('MEET_PLACE_REQUIRED');
  });

  test('seule l\'heure change (app installée qui renvoie le lieu affiché) : le domicile reste, l\'adresse se recache', async () => {
    const w = await world();
    const a = await svc.propose(w.conversationId, w.owner, home());
    await svc.act(a.meet.id, w.prov, 'accept');
    const shown = (await seenBy(w, w.prov)).placeLabel;
    const b = await svc.act(a.meet.id, w.prov, 'reschedule', { day: dayIn(4), time: '10:30', placeLabel: shown });
    expect(b.meet).toMatchObject({ status: 'RESCHEDULE_PROPOSED', turn: 'owner', placeKind: 'home', placeLabel: "At Craig's home", homeAddress: '' });
    expect(JSON.stringify(await card(w))).not.toContain('Jean Robert');
    const c = await svc.act(a.meet.id, w.owner, 'accept');
    expect(c.meet.placeLabel).toBe(`At Craig's home · ${ADDR}`);
    // Le propriétaire revient à un lieu public : plus aucune trace du domicile.
    const d = await svc.act(a.meet.id, w.owner, 'reschedule', { day: dayIn(5), time: '11:00', placeLabel: 'Klyde Warren Park', lat: 32.789, lng: -96.801 });
    expect(d.meet).toMatchObject({ placeKind: '', placeLabel: 'Klyde Warren Park', homeAddress: '' });
    expect((await M.findById(a.meet.id).lean()).homeAddress).toBe('');
  });

  test('un numéro glissé dans l\'adresse est masqué ; interrupteur éteint : comme avant', async () => {
    const w = await world();
    const a = await svc.propose(w.conversationId, w.owner, home({ homeAddress: `${ADDR} 06 12 34 56 78` }));
    expect(a.meet.homeAddress).not.toMatch(/06 12/);
    const w2 = await world();
    process.env.MEET_HOME_2312 = 'off';
    expect(await code(svc.propose(w2.conversationId, w2.owner, home()))).toBe('MEET_PLACE_REQUIRED');
    expect((await svc.propose(w2.conversationId, w2.owner, slot())).meet.placeKind).toBe('');
  });

  test('676 — la position du domicile suit l\'adresse : rien avant l\'accord, aux deux après, plus rien une fois annulée', async () => {
    const R = require('../src/utils/meetRoute667'); const asked = [];
    R._test676.reset(); R._test676.setFetch(async (u) => { asked.push(u); return [{ lat: '48.8871', lon: '2.3572', address: { road: 'Rue Jean Robert' } }]; });
    try {
      const w = await world();
      const a = await svc.propose(w.conversationId, w.owner, home());
      for (const u of [w.owner, w.prov]) expect(await seenBy(w, u)).not.toHaveProperty('homeLat676');
      expect(asked).toEqual([]);
      await svc.act(a.meet.id, w.prov, 'accept');
      for (const u of [w.owner, w.prov]) expect(await seenBy(w, u)).toMatchObject({ homeLat676: 48.8871, homeLng676: 2.3572, lat: null, lng: null });
      expect(JSON.stringify((await card(w)).metadata)).not.toContain('homeLat676');
      await svc.act(a.meet.id, w.prov, 'reschedule', { day: dayIn(4), time: '10:30' });
      expect(await seenBy(w, w.prov)).not.toHaveProperty('homeLat676');
      await svc.act(a.meet.id, w.owner, 'cancel');
      expect(await seenBy(w, w.prov)).not.toHaveProperty('homeLat676');
    } finally { R._test676.reset(); }
  });
  test('676 — un lieu public : la réponse est exactement celle d\'avant', async () => {
    const w = await world();
    const a = await svc.propose(w.conversationId, w.owner, slot());
    await svc.act(a.meet.id, w.prov, 'accept');
    expect(Object.keys(await seenBy(w, w.prov)).filter((k) => /676/.test(k))).toEqual([]);
  });
});
