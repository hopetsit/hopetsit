// 01/01/2027 (NEO, build 676, lot K) — À QUELS TÉLÉPHONES PART UNE NOTIFICATION.
//   1. Une personne en règle garde TOUS ses téléphones : même liste, même ordre, mêmes appareils iOS à pastille, mêmes
//      numéros de build, mêmes plateformes, mêmes appareils déconnectés qu'avant. C'est l'essai le plus important.
//   2. Un profil JAMAIS CONFIRMÉ créé à part avec l'adresse de quelqu'un d'autre ne reçoit plus les siennes.
// Vraie base Mongo en mémoire, vrai service ; seul Firebase est simulé. `gatherBefore` = la fonction d'avant, recopiée.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_'.padEnd(64, 'x');
const mockPushed = [];
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({
  send: async (m) => { mockPushed.push({ tokens: [m.token], text: JSON.stringify(m) }); return 'x'; },
  sendEach: async (l) => { l.forEach((m) => mockPushed.push({ tokens: [m.token], text: JSON.stringify(m) })); return { successCount: l.length, failureCount: 0, responses: l.map(() => ({ success: true })) }; },
  sendEachForMulticast: async (m) => { mockPushed.push({ tokens: m.tokens, text: JSON.stringify(m) }); return { successCount: m.tokens.length, failureCount: 0, responses: m.tokens.map(() => ({ success: true })) }; },
}) }));
jest.mock('../src/services/emailService', () => require('./helpers667/simulations').email(jest.requireActual('../src/services/emailService')));
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

jest.setTimeout(120000);
let mongo; let Owner; let Sitter; let Walker; let Gone; let sender;
const logger = { warn: () => {} };
beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  [Owner, Sitter, Walker, Gone] = ['Owner', 'Sitter', 'Walker', 'SignedOutDevice663'].map((m) => require(`../src/models/${m}`));
  await Promise.all([Owner, Sitter, Walker, Gone].map((m) => m.init()));
  sender = require('../src/services/notificationSender');
}, 180000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });
afterEach(() => { delete process.env.CHAT_VERIFIED_676; });

const isBadgeCapableDevice = (d) => !!d && !!d.token && String(d.platform || '').toLowerCase() === 'ios' && Number(d.appBuild || 0) >= sender.BADGE_MIN_IOS_BUILD;
const gatherBefore = async (primary, userId) => {
  const tokens = new Set((primary?.fcmTokens || []).filter(Boolean));
  const badgeTokens = new Set();
  // 610 — build de l'app par jeton (le plus récent connu) : l'app ≥ 610 affiche sur
  // l'icône le TOTAL des 3 profils, les apps 566-609 le compteur d'un profil.
  const buildByToken = new Map();
  // 663 — plateforme par jeton (trace des push : « 2 iPhone build 662, 1 Android »), jamais écrite avec le jeton.
  const platformByToken = new Map();
  const profileIds = new Set([String(userId)]);
  const noteBuild = (dev) => {
    if (!dev || !dev.token) return;
    const b = Number(dev.appBuild || 0);
    if (!buildByToken.has(dev.token) || b > buildByToken.get(dev.token)) {
      buildByToken.set(dev.token, b);
      if (dev.platform) platformByToken.set(dev.token, String(dev.platform));
    } else if (!platformByToken.has(dev.token) && dev.platform) platformByToken.set(dev.token, String(dev.platform));
  };
  (primary?.fcmDevices || []).forEach((d) => { noteBuild(d); if (isBadgeCapableDevice(d)) badgeTokens.add(d.token); });
  try {
    const or = [{ _id: userId }];
    if (primary?.email) or.push({ email: primary.email });
    if (primary?.oldId) or.push({ oldId: primary.oldId });
    const [owners, sitters, walkers] = await Promise.all([
      Owner.find({ $or: or }).select('fcmTokens fcmDevices').lean(),
      Sitter.find({ $or: or }).select('fcmTokens fcmDevices').lean(),
      Walker.find({ $or: or }).select('fcmTokens fcmDevices').lean(),
    ]);
    [...owners, ...sitters, ...walkers].forEach((d) => {
      if (d && d._id) profileIds.add(String(d._id));
      (d.fcmTokens || []).forEach((t) => {
        if (t) tokens.add(t);
      });
      (d.fcmDevices || []).forEach((dev) => { noteBuild(dev); if (isBadgeCapableDevice(dev)) badgeTokens.add(dev.token); });
    });
  } catch (e) {
    logger.warn(`[notif.push] gatherFcmTokens failed : ${e?.message || e}`);
  }
  const list = Array.from(tokens);
  // Propriété non énumérable : les appelants existants continuent de recevoir un simple tableau.
  Object.defineProperty(list, 'badgeTokens', {
    value: new Set([...badgeTokens].filter((t) => tokens.has(t))), enumerable: false,
  });
  Object.defineProperty(list, 'buildByToken', { value: buildByToken, enumerable: false });
  // 663 (D) — appareils DÉCONNECTÉS qui ont gardé les alertes : push générique seulement (jamais un jeton déjà actif).
  const signedOut = [];
  try {
    const devs = await require('../src/services/pushTrace663').signedOutDevicesFor([...profileIds]);
    for (const dev of devs) {
      if (!dev || !dev.token || tokens.has(dev.token) || signedOut.includes(dev.token)) continue;
      signedOut.push(dev.token);
      if (!buildByToken.has(dev.token)) buildByToken.set(dev.token, Number(dev.appBuild || 0));
      if (!platformByToken.has(dev.token) && dev.platform) platformByToken.set(dev.token, String(dev.platform));
    }
  } catch (_) { /* aucun appareil déconnecté */ }
  Object.defineProperty(list, 'platformByToken', { value: platformByToken, enumerable: false });
  Object.defineProperty(list, 'signedOutTokens', { value: signedOut, enumerable: false });
  return list;
};

const M = (role) => ({ owner: Owner, sitter: Sitter, walker: Walker }[role]);
let n = 0;
/** Un profil avec SES téléphones (un iPhone, un Android), un jeton commun à tous, et un appareil déconnecté à lui. */
const profile = async (role, email, extra = {}) => {
  n += 1;
  const k = `${role}${n}`;
  const { insertedId } = await M(role).collection.insertOne({
    name: k, ...(email ? { email } : {}), status: 'active', appLocale: 'fr', createdAt: new Date(),
    fcmTokens: [`${k}-ios`, `${k}-android`, `commun-${email || k}`],
    fcmDevices: [{ token: `${k}-ios`, platform: 'ios', appBuild: 650 + n }, { token: `${k}-android`, platform: 'android', appBuild: 600 + n }, { token: `commun-${email || k}`, platform: 'ios', appBuild: 500 + n }],
    ...extra,
  });
  await Gone.create({ token: `${k}-parti`, ids: [String(insertedId)], platform: 'ios', appBuild: 663 });
  return { role, id: insertedId, k };
};
const see = (l) => ({ list: [...l], badge: [...l.badgeTokens], build: [...l.buildByToken], platform: [...l.platformByToken], gone: l.signedOutTokens });
const both = async (p) => {
  const doc = await M(p.role).findById(p.id);
  return [see(await gatherBefore(doc, String(p.id))), see(await sender.gatherForTest676(doc, String(p.id)))];
};
const mail = () => { n += 1; return `p${n}@example.test`; };

describe('une personne en règle garde tous ses téléphones, à l\'identique', () => {
  const cases = {
    'profil seul, confirmé': async () => [await profile('owner', mail(), { verified: true })],
    'profil seul, jamais confirmé': async () => [await profile('walker', mail(), { verified: false })],
    'trois profils confirmés': async () => { const e = mail(); return [await profile('owner', e, { verified: true }), await profile('sitter', e, { verified: true }), await profile('walker', e, { verified: true })]; },
    'reliés par oldId, dont un jamais confirmé': async () => {
      const e = mail(); const o = await profile('owner', e, { verified: true });
      return [o, await profile('sitter', e, { verified: false, oldId: o.id }), await profile('walker', e, { verified: true, oldId: o.id })];
    },
    'reliés par oldId, adresses différentes, tous confirmés': async () => {
      const o = await profile('owner', mail(), { verified: true });
      return [await profile('sitter', mail(), { verified: true, oldId: o.id }), await profile('walker', mail(), { verified: true, oldId: o.id })];
    },
    'adresse jamais confirmée nulle part': async () => { const e = mail(); return [await profile('owner', e, { verified: false }), await profile('sitter', e, { verified: false }), await profile('walker', e, {})]; },
    'ancien compte sans le champ, à côté d\'un confirmé': async () => { const e = mail(); return [await profile('owner', e, {}), await profile('sitter', e, { verified: true })]; },
    'profil sans adresse': async () => [await profile('owner', null, { verified: false })],
  };
  for (const [name, make] of Object.entries(cases)) {
    test(name, async () => {
      const people = await make();
      for (const p of people) {
        const [before, now] = await both(p); // eslint-disable-line no-await-in-loop
        expect(now).toEqual(before);
        if (name !== 'profil sans adresse') expect(now.list).toEqual(expect.arrayContaining(people.map((x) => `${x.k}-ios`)));
        expect(now.gone).toHaveLength(people.length);
      }
    });
  }
  test('le même identifiant dans deux collections (ancien compte)', async () => {
    const e = mail(); const o = await profile('owner', e, { verified: true });
    await Walker.collection.insertOne({ _id: o.id, name: 'même id', email: e, verified: false, fcmTokens: ['w-meme'], fcmDevices: [] });
    const [before, now] = await both(o);
    expect(now).toEqual(before);
    expect(now.list).toContain('w-meme');
  });
  test('compte introuvable, base muette : comme avant', async () => {
    const id = String(new mongoose.Types.ObjectId());
    expect(see(await sender.gatherForTest676(null, id))).toEqual(see(await gatherBefore(null, id)));
  });
});

describe('profil jamais confirmé, créé à part avec l\'adresse d\'une vraie personne', () => {
  const world = async () => {
    const e = mail();
    return { o: await profile('owner', e, { verified: true }), s: await profile('sitter', e, { verified: true }), faux: await profile('walker', e, { verified: false }), e };
  };
  test('ses téléphones sont écartés (connectés et déconnectés) ; ceux de la vraie personne restent tous', async () => {
    const w = await world();
    for (const p of [w.o, w.s]) {
      const [before, now] = await both(p); // eslint-disable-line no-await-in-loop
      expect(before.list).toContain(`${w.faux.k}-ios`); // c'était le défaut
      expect(before.gone).toContain(`${w.faux.k}-parti`);
      const mine = (t) => !String(Array.isArray(t) ? t[0] : t).startsWith(`${w.faux.k}-`);
      expect({ ...now, build: now.build.map((x) => x[0]) }).toEqual({
        list: before.list.filter(mine), badge: before.badge.filter(mine), build: before.build.map((x) => x[0]).filter(mine),
        platform: before.platform.filter(mine), gone: before.gone.filter(mine),
      });
    }
    const [, his] = await both(w.faux);
    expect(his.list).toEqual([`${w.faux.k}-ios`, `${w.faux.k}-android`, `commun-${w.e}`]);
    process.env.CHAT_VERIFIED_676 = 'off';
    const [before, now] = await both(w.o);
    expect(now).toEqual(before);
  });
  test('envoi réel d\'un « nouveau message » : l\'aperçu arrive chez la vraie personne, jamais chez lui', async () => {
    const w = await world();
    mockPushed.length = 0;
    await sender.sendNotification({ userId: String(w.s.id), role: 'sitter', type: 'NEW_MESSAGE', data: { conversationId: String(new mongoose.Types.ObjectId()), messageId: String(new mongoose.Types.ObjectId()), senderName: 'John', preview: 'rendez-vous secret' }, actor: null });
    const to = mockPushed.flatMap((m) => m.tokens);
    expect(to).toEqual(expect.arrayContaining([`${w.o.k}-ios`, `${w.s.k}-android`]));
    expect(to.filter((t) => t.startsWith(w.faux.k))).toEqual([]);
    expect(mockPushed.some((m) => m.text.includes('rendez-vous secret'))).toBe(true);
  });
});
