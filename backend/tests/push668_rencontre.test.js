// 668 (ZOE, lot C) — RENCONTRE GRATUITE : tous les rappels joués avec une horloge simulée, passage toutes les 5 min comme
// en vrai, à Paris, Dallas et Séoul. Vrai service, vrai envoi (textes, route, sans e-mail) ; Firebase et e-mails captés.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.PRE_MEET_667 = 'on';
const mockPushes = []; const mockMails = [];
jest.mock('../src/sockets/emitter', () => ({ emitToUser: jest.fn(), emitToUsersAllRoles: jest.fn(() => 0), emitChatMessage: jest.fn(), isUserOnline: jest.fn(async () => false), isConversationOpenFor: jest.fn(async () => false) }));
jest.mock('../src/config/firebaseAdmin', () => ({
  messaging: () => ({ sendEachForMulticast: jest.fn(async (m) => { mockPushes.push(m); return { successCount: m.tokens.length, failureCount: 0, responses: m.tokens.map(() => ({ success: true })) }; }) }),
}));
jest.mock('../src/services/emailService', () => ({ ...jest.requireActual('../src/services/emailService'), sendEmail: jest.fn(async (to, s) => { mockMails.push([to, s]); return {}; }) }));
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

jest.setTimeout(180000);
const MIN = 60000; const HOUR = 60 * MIN; const DAY = 24 * HOUR;
const PLACES = {
  paris: { tz: 'Europe/Paris', lat: 48.8566, lng: 2.3522, country: 'FR', lang: 'fr' },
  dallas: { tz: 'America/Chicago', lat: 32.7767, lng: -96.797, country: 'US', lang: 'en' },
  seoul: { tz: 'Asia/Seoul', lat: 37.5665, lng: 126.978, country: 'KR', lang: 'ko' },
};
let mongo; let svc; let n = 0;
const C = (m) => require(`../src/models/${m}`);
const ins = async (m, d) => (await C(m).collection.insertOne({ createdAt: new Date(), updatedAt: new Date(), ...d })).insertedId;
const wall = (day, hm, tz) => require('../src/services/applicationReminder615').wallToInstant(new Date(`${day}T${hm}:00Z`), tz);
const local = (d, tz) => new Intl.DateTimeFormat('en-GB', { timeZone: tz, day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d).replace(',', '');
beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  ['Pet', 'Post', 'Application', 'Booking', 'Block', 'Message', 'Conversation', 'Owner', 'Sitter', 'Walker', 'Notification'].forEach(C);
  await C('PreMeet667').init(); svc = require('../src/services/preMeet667');
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(async () => { mockPushes.length = 0; mockMails.length = 0; await C('PreMeet667').collection.deleteMany({}); });

async function world(place, { day = '2026-12-22', time = '17:00', role = 'sitter', geo = true, now } = {}) {
  const p = PLACES[place]; n += 1; const f = role === 'walker' ? 'walkerId' : 'sitterId';
  const at = geo ? { location: { type: 'Point', coordinates: [p.lng, p.lat] } } : {};
  const dev = (t) => ({ fcmTokens: [t], fcmDevices: [{ token: t, platform: 'ios', appBuild: 667 }], country: p.country, appLocale: p.lang });
  const ownerId = await ins('Owner', { name: 'Camille Durand', email: `mo${n}@example.test`, ...dev(`P${n}`), ...at });
  const provId = await ins(role === 'walker' ? 'Walker' : 'Sitter', { name: 'Inès Martin', email: `mp${n}@example.test`, ...dev(`G${n}`), ...at });
  await ins('Pet', { ownerId, petName: 'Milo' });
  const conv = String(await ins('Conversation', { ownerId, [f]: provId, ownerUnreadCount: 0, sitterUnreadCount: 0 }));
  const start = wall(day, time, p.tz); const t0 = now || new Date(+start - 3 * DAY);
  const O = { id: String(ownerId), role: 'owner' }; const G = { id: String(provId), role };
  const { meet } = await svc.propose(conv, O, { day, time, placeLabel: 'Parc', durationMin: 30 }, t0);
  await svc.act(meet.id, G, 'accept', {}, new Date(+t0 + MIN));
  return { p, O, G, conv, meet, start, ownerId, provId, f, tz: p.tz };
}
/** Passages toutes les 5 min, comme le vrai planificateur. */
async function play(w, from, to, step = 5 * MIN) {
  const out = [];
  for (let t = +from; t <= +to; t += step) {
    const before = mockPushes.length;
    await svc.tick(new Date(t)); // eslint-disable-line no-await-in-loop
    mockPushes.slice(before).forEach((m) => out.push(`${local(new Date(t), w.tz)} ${m.data.type} ${m.tokens[0][0]}`));
  }
  return out;
}

describe.each(Object.keys(PLACES))('rencontre à 17 h — %s', (place) => {
  test('−24 h, −1 h aux deux ; +30 min aux deux ; +24 h et +48 h au propriétaire seul ; jamais d\'e-mail', async () => {
    const w = await world(place);
    expect(new Date(w.meet.startAt).toISOString()).toBe(w.start.toISOString());
    expect(mockPushes.map((m) => `${m.data.type} ${m.tokens[0][0]}`)).toEqual(['pre_meet_proposed G', 'pre_meet_accepted P']);
    mockPushes.length = 0;
    const got = await play(w, +w.start - 26 * HOUR, +w.start + 4 * DAY);
    expect(got).toEqual([
      '21 17:00 pre_meet_h24 P', '21 17:00 pre_meet_h24 G', '22 16:00 pre_meet_h1 P', '22 16:00 pre_meet_h1 G',
      '22 18:00 pre_meet_after_owner_pet P', '22 18:00 pre_meet_after_sitter_pet G', '23 17:30 pre_meet_after_owner_pet P', '24 17:30 pre_meet_after_owner_pet P',
    ]);
    mockPushes.forEach((m) => {
      expect(m.data.route).toBe(`/chat/${w.conv}`);
      expect(`${m.notification.title} ${m.notification.body}`).not.toMatch(/\{\{|undefined|null/);
    });
    const h1 = mockPushes.find((m) => m.data.type === 'pre_meet_h1').notification;
    expect(h1.title).toContain({ paris: 'dans 1 h', dallas: 'in 1 hour', seoul: '1시간' }[place]);
    expect(h1.body.replace(/\s/g, ' ')).toContain({ paris: '17:00', dallas: '5:00 PM', seoul: '5:00' }[place]);
    expect(mockMails).toEqual([]);
  });
});

test('rencontre à 21 h 30 : la relance « +30 min » attend 8 h du matin ; changement d\'heure : 10 h reste 10 h', async () => {
  const w = await world('paris', { time: '21:30' }); mockPushes.length = 0;
  expect((await play(w, +w.start + 30 * MIN, +w.start + 14 * HOUR))).toEqual(['23 08:00 pre_meet_after_owner_pet P', '23 08:00 pre_meet_after_sitter_pet G']);
  const d = await world('paris', { day: '2027-03-28', time: '10:00' }); mockPushes.length = 0;
  expect((await play(d, +d.start - 25 * HOUR, +d.start)).filter((x) => x.endsWith('P'))).toEqual(['27 09:00 pre_meet_h24 P', '28 09:00 pre_meet_h1 P']);
});

test('confirmée 40 min avant : aucun rappel inutile ; annulée : plus rien', async () => {
  const start = wall('2026-12-22', '17:00', 'Europe/Paris');
  const w = await world('paris', { now: new Date(+start - 40 * MIN) }); mockPushes.length = 0;
  expect(await play(w, +w.start - 35 * MIN, +w.start)).toEqual([]);
  const c = await world('paris'); await svc.act(c.meet.id, c.O, 'cancel', {}, new Date(+c.start - 2 * DAY)); mockPushes.length = 0;
  await C('PreMeet667').deleteOne({ _id: w.meet.id });
  expect(await play(c, +c.start - 25 * HOUR, +c.start + 3 * DAY, 15 * MIN)).toEqual([]);
});

// ─────────────── défauts constatés le 18/12 puis corrigés (échouaient avant la correction) ───────────────
test('l\'un a bloqué l\'autre : plus aucun rappel ni « le courant est bien passé ? »', async () => {
  const w = await world('paris'); mockPushes.length = 0;
  await ins('Block', { blockerId: w.ownerId, blockedId: w.provId, blockerModel: 'Owner', blockedModel: 'Sitter' });
  expect(await play(w, +w.start - 25 * HOUR, +w.start + 3 * DAY, 15 * MIN)).toEqual([]);
});

test('propriétaire de Séoul sans position enregistrée : 17 h reste 17 h à Séoul', async () => {
  const w = await world('seoul', { geo: false });
  expect(local(new Date(w.meet.startAt), 'Asia/Seoul')).toBe('22 17:00');
});

test('rencontre à 22 h 30 : le rappel de la veille ne dit pas « Demain » le jour même', async () => {
  const w = await world('paris', { time: '22:30' }); mockPushes.length = 0;
  const got = await play(w, +w.start - 26 * HOUR, +w.start - 3 * HOUR);
  expect(got.filter((x) => x.startsWith('22 ') && x.includes('h24'))).toEqual([]);
});

test('blocage levé ensuite : le rappel manqué ne repart pas, les suivants oui ; bloqué sur un AUTRE de ses profils : muet aussi', async () => {
  const w = await world('paris'); mockPushes.length = 0;
  const b = await ins('Block', { blockerId: w.provId, blockedId: w.ownerId });
  expect(await play(w, +w.start - 25 * HOUR, +w.start - 20 * HOUR)).toEqual([]);
  await C('Block').deleteOne({ _id: b });
  expect(await play(w, +w.start - 19 * HOUR, +w.start)).toEqual(['22 16:00 pre_meet_h1 P', '22 16:00 pre_meet_h1 G']);
  expect((await C('PreMeet667').findById(w.meet.id).lean()).status).toBe('ACCEPTED'); // rien de supprimé
  const o = await C('Owner').findById(w.ownerId).lean();
  const twin = await ins('Walker', { name: 'Camille', email: o.email }); await ins('Block', { blockerId: w.provId, blockedId: twin });
  expect(await play(w, +w.start + HOUR, +w.start + 3 * DAY, 15 * MIN)).toEqual([]);
});
