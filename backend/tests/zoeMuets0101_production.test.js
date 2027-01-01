// ZOE (01/01/2027) — contrôle INDÉPENDANT de « revenir regarder ses candidats après la question vaut Oui ».
// Sujet de ce fichier : L'EFFET EN PRODUCTION AU PREMIER PASSAGE, rejoué avec les heures (UTC) des deux cas réels relevés
// le 01/01 : « Alix » (question le 31/12 à 15 h 44, ouvertures à 21 h 42 et 21 h 49, pas masquée) et « Bertille »
// (question le 28/12 à 8 h 29, ouverture le 29/12 à 20 h 54, masquée le 30/12). Prénoms, adresses et lieux INVENTÉS.
// VRAIE base Mongo en mémoire, vraie règle, aucun réseau.
// Ce qu'on cherche : un message envoyé, une autre demande touchée, une question relancée trop tôt.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';

const mockPush = jest.fn(async (m) => ({ successCount: m.tokens.length, failureCount: 0, responses: [] }));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: (m) => mockPush(m) }) }));
jest.mock('../src/sockets/emitter', () => ({ emitToUser: jest.fn(), isUserOnline: () => false }));
const MAILS = [];
jest.mock('../src/services/emailService', () => {
  const actual = jest.requireActual('../src/services/emailService');
  return { ...actual, sendEmail: jest.fn(async (to, subject) => { MAILS.push({ to, subject }); return { messageId: 'capté' }; }) };
});

const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

jest.setTimeout(180000);
const Z = (s) => new Date(`${s}:00.000Z`); // « 2026-12-31T15:44 » → instant UTC
const H = 3600000; const DAY = 24 * H;
let mongo; let sl; let Post; let Owner; let Sitter; let Application; let Notification; let CandidatesView;
const who = {}; const sitters = [];
const mkOwner = async (name) => (await Owner.collection.insertOne({ name, firstName: name, email: `${name.toLowerCase()}-zoeprod0101@example.test`, appLocale: 'fr', language: 'fr', country: 'FR', status: 'active', verified: true, fcmTokens: [] })).insertedId;
const mkPost = (ownerId, over = {}) => Post.collection.insertOne({
  ownerId, postType: 'request', status: 'open', hidden: false, body: 'Garde', serviceTypes: ['pet_sitting'],
  startDate: Z('2027-01-20T00:00'), endDate: Z('2027-01-25T00:00'), location: { city: 'Zone test', lat: -35, lng: -30 },
  createdAt: Z('2026-12-20T10:00'), updatedAt: Z('2026-12-20T10:00'), ...over,
}).then((r) => r.insertedId);
const mkApp = (postId, ownerId, sitterId, when) => Application.collection.insertOne({ postId, ownerId, sitterId, walkerId: null, status: 'pending', archivedAt: null, createdAt: when, updatedAt: when });
const view = (postId, ownerId, when, over = {}) => CandidatesView.collection.insertOne({ postId: String(postId), ownerId: String(ownerId), at: when, channel: 'app', source: 'notification', origin: 'app', appVersion: '23.1.635+675', ...over });
const inFeed = (postId) => Post.countDocuments({ _id: postId, ...sl.feedFilter() });
const read = (postId) => Post.findById(postId).lean();

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  Post = require('../src/models/Post'); Owner = require('../src/models/Owner'); Sitter = require('../src/models/Sitter');
  Application = require('../src/models/Application'); Notification = require('../src/models/Notification'); CandidatesView = require('../src/models/CandidatesView2610');
  sl = require('../src/services/stillLooking2712');
  for (const n of ['Alix', 'Bertille', 'Muette', 'Pause']) who[n] = await mkOwner(n); // eslint-disable-line no-await-in-loop
  for (let i = 0; i < 3; i += 1) sitters.push((await Sitter.collection.insertOne({ name: `G${i}`, email: `g${i}-zoeprod0101@example.test`, status: 'active', verified: true })).insertedId); // eslint-disable-line no-await-in-loop
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(async () => {
  await Promise.all([Post.deleteMany({}), Application.deleteMany({}), Notification.deleteMany({}), CandidatesView.deleteMany({})]);
  MAILS.length = 0; mockPush.mockClear(); delete process.env.STILL_LOOKING_2712; delete process.env.STILL_LOOKING_VIEW_0101;
});

test('premier passage après la mise en ligne (01/01 vers 15 h 30 à Paris) : Alix et Bertille seulement, aucun message, puis la question ne repart que 7 jours après LEUR ouverture, de jour', async () => {
  const alix = await mkPost(who.Alix, { silentAsked2712At: Z('2026-12-31T15:44') });
  await mkApp(alix, who.Alix, sitters[0], Z('2026-12-27T09:00')); await mkApp(alix, who.Alix, sitters[1], Z('2026-12-28T12:00'));
  await view(alix, who.Alix, Z('2026-12-31T21:42')); await view(alix, who.Alix, Z('2026-12-31T21:49'));
  const bertille = await mkPost(who.Bertille, { startDate: Z('2027-02-12T00:00'), endDate: Z('2027-02-21T00:00'), silentAsked2712At: Z('2026-12-28T08:29'), silentMasked2712At: Z('2026-12-30T08:36') });
  await mkApp(bertille, who.Bertille, sitters[0], Z('2026-12-24T18:00'));
  await view(bertille, who.Bertille, Z('2026-12-29T20:54'));
  // Deux autres demandes, SANS ouverture après la question : l'une en attente de réponse, l'autre déjà retirée des listes.
  const muette = await mkPost(who.Muette, { silentAsked2712At: Z('2026-12-31T10:00') });
  await mkApp(muette, who.Muette, sitters[2], Z('2026-12-27T10:00'));
  await view(muette, who.Muette, Z('2026-12-30T10:00')); // elle avait regardé AVANT la question : ne compte pas
  const pause = await mkPost(who.Pause, { silentAsked2712At: Z('2026-12-27T14:00'), silentMasked2712At: Z('2026-12-29T14:10') });
  await mkApp(pause, who.Pause, sitters[2], Z('2026-12-23T10:00'));

  const N0 = Z('2027-01-01T14:30');
  // Ce que lit l'admin avant le passage (passage à blanc) : 2 à noter, rien d'autre.
  const dry = await sl.runOnce({ now: N0, dryRun: true });
  expect([dry.examined, dry.wouldView, dry.wouldMask, dry.wouldAsk]).toEqual([4, 2, 0, 0]);
  const r = await sl.runOnce({ now: N0 });
  expect([r.viewed, r.masked, r.asked, r.cleared]).toEqual([2, 0, 0, 0]);
  expect(r.skipped).toEqual({ asked: 1, masked: 1 });
  expect(MAILS).toHaveLength(0); expect(mockPush).not.toHaveBeenCalled(); expect(await Notification.countDocuments({})).toBe(0);
  let m = await read(alix); let c = await read(bertille);
  expect([m.silentAnswer2712, m.silentAnswer2712At.toISOString(), m.silentAsked2712At, m.silentMasked2712At]).toEqual(['viewed', '2026-12-31T21:49:00.000Z', null, null]);
  expect([c.silentAnswer2712, c.silentAnswer2712At.toISOString(), c.silentAsked2712At, c.silentMasked2712At]).toEqual(['viewed', '2026-12-29T20:54:00.000Z', null, null]);
  expect([await inFeed(alix), await inFeed(bertille), await inFeed(muette), await inFeed(pause)]).toEqual([1, 1, 1, 0]); // Bertille revient dans les listes
  // Les deux autres n'ont pas bougé d'un champ.
  const mu = await read(muette); const pa = await read(pause);
  expect([mu.silentAsked2712At.toISOString(), mu.silentMasked2712At || null, mu.silentAnswer2712 || '']).toEqual(['2026-12-31T10:00:00.000Z', null, '']);
  expect([pa.silentAsked2712At.toISOString(), pa.silentMasked2712At.toISOString(), pa.silentAnswer2712 || '']).toEqual(['2026-12-27T14:00:00.000Z', '2026-12-29T14:10:00.000Z', '']);

  // Un passage toutes les 30 minutes jusqu'au 05/01 à 20 h 30 UTC : aucune question, aucun message, rien de noté deux fois.
  let masked = 0;
  for (let t = N0.getTime() + H / 2; t <= Z('2027-01-05T20:30').getTime(); t += H / 2) {
    const rr = await sl.runOnce({ now: new Date(t) }); // eslint-disable-line no-await-in-loop
    expect([rr.asked, rr.viewed]).toEqual([0, 0]);
    masked += rr.masked;
  }
  expect(masked).toBe(1); // seule « Muette » (question du 31/12 à 10 h, jamais revenue) est masquée, le 02/01 : règle d'origine
  expect((await read(muette)).silentMasked2712At.toISOString()).toBe('2027-01-02T10:00:00.000Z');
  expect(MAILS).toHaveLength(0);
  expect([await inFeed(alix), await inFeed(bertille)]).toEqual([1, 1]);

  // Bertille : 7 jours après son ouverture = 05/01 à 20 h 54 UTC (21 h 54 à Paris) : c'est la nuit, la question attend 9 h.
  let rr = await sl.runOnce({ now: Z('2027-01-05T21:00') });
  expect([rr.asked, rr.skipped.night]).toEqual([0, 1]);
  rr = await sl.runOnce({ now: Z('2027-01-06T07:59') });
  expect(rr.asked).toBe(0);
  rr = await sl.runOnce({ now: Z('2027-01-06T08:01') });
  expect(rr.asked).toBe(1);
  expect(MAILS.map((x) => x.to)).toEqual(['bertille-zoeprod0101@example.test']);
  c = await read(bertille);
  expect(c.silentAsked2712At.toISOString()).toBe('2027-01-06T08:01:00.000Z');
  // L'ancienne ouverture (29/12) ne vaut plus pour cette NOUVELLE question.
  rr = await sl.runOnce({ now: Z('2027-01-07T09:00') });
  expect([rr.viewed, rr.asked, rr.masked]).toEqual([0, 0, 0]);
  // Alix : 7 jours après sa DERNIÈRE ouverture (31/12 à 21 h 49 UTC) = 07/01 à 21 h 49 UTC, la nuit → le 08/01 à 9 h.
  rr = await sl.runOnce({ now: Z('2027-01-07T21:40') });
  expect(rr.asked).toBe(0);
  rr = await sl.runOnce({ now: Z('2027-01-07T21:55') });
  expect([rr.asked, rr.skipped.night]).toEqual([0, 1]);
  // 08/01 à 8 h 05 UTC (9 h 05 à Paris) : la question de Alix part ; Bertille, sans retour depuis 48 h, ressort des listes.
  rr = await sl.runOnce({ now: Z('2027-01-08T08:05') });
  expect([rr.asked, rr.masked, rr.viewed]).toEqual([1, 1, 0]);
  expect(await inFeed(bertille)).toBe(0);
  m = await read(alix);
  expect(m.silentAsked2712At.toISOString()).toBe('2027-01-08T08:05:00.000Z');
  expect(MAILS.map((x) => x.to)).toEqual(['bertille-zoeprod0101@example.test', 'alix-zoeprod0101@example.test']);
});

test('LIMITE — une ouverture vieille de plus de 7 jours au moment où la règle s\'applique (mise en ligne après le 03/01, ou coupe-circuit rallumé plus tard) : la demande est remise en ligne, et la MÊME question repart au passage suivant (30 min)', async () => {
  // Question le 27/12 à 15 h, ouverture le 27/12 à 16 h, masquée le 29/12. La règle ne s'applique que le 04/01 à 10 h UTC.
  const postId = await mkPost(who.Alix, { silentAsked2712At: Z('2026-12-27T15:00'), silentMasked2712At: Z('2026-12-29T15:10') });
  await mkApp(postId, who.Alix, sitters[0], Z('2026-12-23T09:00'));
  await view(postId, who.Alix, Z('2026-12-27T16:00'));
  const r = await sl.runOnce({ now: Z('2027-01-04T10:00') });
  expect(r.viewed).toBe(1); expect(MAILS).toHaveLength(0); expect(await inFeed(postId)).toBe(1);
  const r2 = await sl.runOnce({ now: Z('2027-01-04T10:30') });
  expect(r2.asked).toBe(1); // 30 minutes après la remise en ligne : e-mail + notification « Tu cherches toujours ? »
  expect(MAILS).toHaveLength(1);
  // … et comme l'ancienne ouverture ne vaut pas pour la nouvelle question, retour hors des listes 48 h après.
  expect((await sl.runOnce({ now: Z('2027-01-06T10:35') })).masked).toBe(1);
  expect(await inFeed(postId)).toBe(0);
});

test('les compteurs de l\'admin portent les nouveaux champs, et lire les compteurs ne change rien', async () => {
  const postId = await mkPost(who.Alix, { startDate: new Date(Date.now() + 20 * DAY), endDate: new Date(Date.now() + 22 * DAY), silentAsked2712At: new Date(Date.now() - DAY) });
  await mkApp(postId, who.Alix, sitters[0], new Date(Date.now() - 6 * DAY));
  await view(postId, who.Alix, new Date(Date.now() - H));
  const before = await read(postId);
  const s = await sl.stats();
  expect(s.viewEnabled).toBe(true);
  expect(s.answers).toEqual({ yes: 0, replied: 0, no: 0, viewed: 0 });
  expect([s.waitingAnswer, s.masked, s.next.wouldView, s.next.wouldMask, s.next.viewed]).toEqual([1, 0, 1, 0, 0]);
  expect(await read(postId)).toEqual(before);
  // Coupe-circuit GÉNÉRAL seul (celui de la vue n'est pas posé) : l'admin doit lire « vue éteinte » aussi, et rien ne bouge.
  process.env.STILL_LOOKING_2712 = 'off';
  expect(sl.viewEnabled()).toBe(false);
  const off = await sl.stats();
  expect([off.enabled, off.viewEnabled, off.next.off]).toEqual([false, false, true]);
  expect((await sl.runOnce({})).off).toBe(true);
  expect(await read(postId)).toEqual(before);
  expect(await inFeed(postId)).toBe(1); // tout éteint : plus aucun filtre dans les listes
});
