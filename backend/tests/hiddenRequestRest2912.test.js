// 29/12/2026 (ordre de Daniel : « corrige tout, ça doit être nickel ») — DEMANDE MASQUÉE OU SUPPRIMÉE : le reste des
// constats des contrôles de ZOE du 29/12. Une demande masquée (modération, compte bloqué, attente de l'app) ou supprimée
// n'existe plus pour un tiers ; il restait six endroits où elle se voyait, ou servait, encore :
//   C5  le propriétaire pouvait encore CHOISIR un candidat (réservation, puis paiement) ;
//   L6  répondre par l'app à une proposition de prix rendait encore les montants ;
//   C2  le candidat recevait encore « les dates ont changé » et « le service a changé » ;
//   C4  une demande SUPPRIMÉE par l'admin laissait ses candidatures telles quelles : le candidat gardait tout dans son fil ;
//   C6  une rencontre pouvait encore être créée, rattachée à la demande masquée ; une rencontre déjà prévue la nommait.
// Les pages des liens d'e-mail et le résumé du fil sont dans tests/emailLinksHidden2912.test.js et
// tests/chatContextHidden2812.test.js.
//
// VRAIE base Mongo en mémoire, VRAIE application Express (src/app) par le banc commun (tests/helpers667/banc) :
// vraies routes /posts, /applications, /applications/:id/respond, /applications/:id/price-offer(/answer),
// /admin/posts/:id (ban, unban, suppression), /conversations/:id/context0812, /pre-meet667. Simulé : l'identité des
// comptes (en-têtes x-test-user), les envois, le prestataire de paiement, le compteur d'appels. Aucun réseau, aucun
// argent. Chaque test fabrique SES comptes et SA demande : le fichier passe avec --randomize.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.PAYMENT_PROVIDER = 'airwallex';
process.env.POSTAL_GEOCODE = 'off';
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
process.env.PRE_MEET_667 = 'on'; // la rencontre est allumée, comme en ligne
process.env.OWNER_PRICE_661 = 'off'; // proposition à la baisse, comme priceOffer2211.test.js
delete process.env.PRICE_OFFER_2211;
delete process.env.PRICE_OFFER_663;
delete process.env.DATES_NOTIFY_667;

jest.mock('../src/services/airwallexService', () => require('./helpers667/simulations').airwallex(jest.requireActual('../src/services/airwallexService')));
jest.mock('../src/middleware/rateLimiters', () => require('./helpers667/simulations').limiters());
jest.mock('../src/middleware/auth', () => require('./helpers667/simulations').auth());
jest.mock('../src/services/emailService', () => require('./helpers667/simulations').email(jest.requireActual('../src/services/emailService')));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: async () => 'x', sendEachForMulticast: async (m) => ({ successCount: m.tokens.length, failureCount: 0, responses: [] }) }) }));
jest.mock('../src/sockets', () => ({ emitToUser: () => {}, emitToUsersAllRoles: () => 0 }));
jest.mock('../src/sockets/emitter', () => require('./helpers667/simulations').emitter());
jest.mock('../src/services/translationService', () => ({ translateToAll: async (text) => ({ translations: { fr: text }, sourceLanguage: 'fr' }) }));
jest.mock('../src/services/cloudinary', () => ({ uploadMedia: async () => ({}) }));
jest.mock('../src/services/contentModerationService', () => ({ rejectIfUnsafe: async () => null }));
jest.mock('../src/services/metaCapi0611', () => ({ bookingPaid: async () => ({ sent: false }) }));
jest.mock('../src/utils/geocodeCity', () => require('./helpers667/simulations').geocode());

const request = require('supertest');
const mongoose = require('mongoose');
const bank = require('./helpers667/banc');

const { B, api, must } = bank;
let Conversation; let PreMeet;

jest.setTimeout(120000); // Mac chargé : le délai de 5 s par défaut donne de faux échecs
beforeAll(async () => {
  await bank.start();
  Conversation = require('../src/models/Conversation');
  PreMeet = require('../src/models/PreMeet667');
}, 180000);
afterAll(bank.stop, 60000);

const DAY = 86400000;
const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const days = (from, to) => ({ dateMode: 'exact', dayOnly: true, startDate: `${from}T00:00:00.000Z`, endDate: `${to}T00:00:00.000Z`, startDay: from, endDay: to });
const oid = (s) => new mongoose.Types.ObjectId(String(s));
const offers = () => require('../src/services/priceOffer2211');
const settle = async () => { await offers().effects(); };
const OFFLINE_FR = "Cette demande n'est plus en ligne. Tu ne peux pas choisir de candidat pour l'instant.";

let step = 0;
/** Un propriétaire, son animal, une garde de trois jours (dates propres au scénario), un gardien à 18 € / jour, sa candidature. */
const setup = async ({ ownerExtra = {} } = {}) => {
  step += 1;
  const from = bank.dayStr(20 + step * 5); const to = addDays(from, 2);
  const who = await bank.owner('EUR', ownerExtra);
  const postId = await bank.publish(who, { serviceTypes: ['house_sitting'], houseSittingVenue: 'owners_home', animalCount: 1, ...days(from, to) });
  const p = await bank.provider('sitter', 'EUR', { dailyRate: 18 });
  const appId = await bank.applied(who, postId, p);
  expect((await bank.freshApp(appId)).pricing).toMatchObject({ totalPrice: 64.8, netPayout: 54, currency: 'EUR' });
  return { who, postId, p, appId, from, to };
};
const ban = async (postId) => {
  must(await api.post(`/admin/posts/${postId}/ban`, 'admin', null, { reason: 'Coordonnées dans le texte' }), 200);
  expect((await B.M.Post.findById(postId).lean()).hidden).toBe(true);
};
const unban = async (postId) => {
  must(await api.post(`/admin/posts/${postId}/unban`, 'admin', null, { reason: 'Texte corrigé' }), 200);
  expect((await B.M.Post.findById(postId).lean()).hidden).not.toBe(true);
};
const remove = (url, who, role) => request(B.app).delete(`${bank.API}${url}`).set(who === 'admin' ? bank.ADMIN : bank.hdr(who, role)).send({ reason: 'Annonce frauduleuse' });
const accept = (s) => bank.choose(s.who, s.appId);
const reject = (s) => api.post(`/applications/${s.appId}/respond`, s.who._id, 'owner', { action: 'reject' });
const propose = async (s, amount = 50) => { must(await api.post(`/applications/${s.appId}/price-offer`, s.who._id, 'owner', { amount }), 201); await settle(); };
const answer = (s, a) => api.post(`/applications/${s.appId}/price-offer/answer`, s.p._id, 'sitter', { answer: a });
const thread = async (s) => String((await Conversation.collection.insertOne({ ownerId: s.who._id, sitterId: s.p._id, friendChat: false, createdAt: new Date(), updatedAt: new Date() })).insertedId);
const ctx = (conv, who, role) => api.get(`/conversations/${conv}/context0812`, who, role);
const meet = (conv, who, role) => api.get(`/pre-meet667/conversation/${conv}`, who, role);
const mine = async (who, role) => must(await api.get('/pre-meet667/mine', who, role), 200).items;
const slot = { day: bank.dayStr(3), time: '10:00', durationMin: 30, placeLabel: 'Parc de la zone test' };
/** Avis « la demande a changé » reçus par ce prestataire. `min` : on attend qu'il y en ait au moins autant (envoi en tâche de fond). */
const notesOf = async (id, { min = 0, ms = 3000 } = {}) => {
  const q = { recipientId: id, type: 'application_pricing_updated', 'data.datesChanged667': '1' };
  let rows = [];
  for (let t = 0; ; t += 50) {
    rows = await B.M.Notification.find(q).lean(); // eslint-disable-line no-await-in-loop
    if (rows.length >= min || t >= ms) break;
    await bank.wait(50); // eslint-disable-line no-await-in-loop
  }
  return rows;
};

// ───────────────────────────── C5 : choisir un candidat ─────────────────────────────
describe('C5 — choisir un candidat sur une demande qui n\'est plus en ligne', () => {
  test('demande masquée par la modération : le choix est refusé (409 REQUEST_OFFLINE, phrase en français), rien n\'est écrit, aucune réservation ; remise en ligne → le choix passe', async () => {
    const s = await setup();
    await ban(s.postId);
    const before = JSON.stringify(await bank.freshApp(s.appId));
    const r = await accept(s);
    expect(r.status).toBe(409);
    expect(r.body).toEqual({ error: OFFLINE_FR, code: 'REQUEST_OFFLINE', postId: s.postId });
    expect(JSON.stringify(await bank.freshApp(s.appId))).toBe(before);
    expect((await bank.freshApp(s.appId)).status).toBe('pending');
    expect(await B.M.Booking.countDocuments({ ownerId: s.who._id })).toBe(0);
    expect((await B.M.Post.findById(s.postId).lean()).reservedBy?.bookingId || null).toBeNull();

    await unban(s.postId);
    const ok = await accept(s);
    expect(ok.status).toBe(200);
    expect((await bank.freshApp(s.appId)).status).toBe('accepted');
    expect(await bank.bookingOfApp(s.appId)).toBeTruthy();
  });

  test('demande qui attend l\'ouverture de l\'app (masquée aussi) : même refus', async () => {
    const s = await setup();
    await B.M.Post.updateOne({ _id: s.postId }, { $set: require('../src/utils/appOnly2712').holdFields() });
    const r = await accept(s);
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('REQUEST_OFFLINE');
    expect(await B.M.Booking.countDocuments({ ownerId: s.who._id })).toBe(0);
  });

  test('« Réserver, payer plus tard » sur une demande masquée : même refus, aucune réservation ; remise en ligne → le même appui passe', async () => {
    const s = await setup();
    const later = () => api.post(`/applications/${s.appId}/respond`, s.who._id, 'owner', { action: 'accept', payLater: true });
    await ban(s.postId);
    const r = await later();
    expect(r.status).toBe(409);
    expect(r.body).toMatchObject({ code: 'REQUEST_OFFLINE', error: OFFLINE_FR });
    expect(await B.M.Booking.countDocuments({ ownerId: s.who._id })).toBe(0);
    expect(await bank.freshApp(s.appId)).toMatchObject({ status: 'pending', bookingId: null });
    await unban(s.postId);
    must(await later(), 200);
    expect(await B.M.Booking.countDocuments({ ownerId: s.who._id })).toBe(1);
  });

  test('REFUSER une candidature reste permis sur une demande masquée', async () => {
    const s = await setup();
    await ban(s.postId);
    const r = await reject(s);
    expect(r.status).toBe(200);
    expect((await bank.freshApp(s.appId)).status).toBe('rejected');
  });

  test('la phrase du refus est dans la langue du COMPTE du propriétaire (espagnol), anglais pour une langue inconnue', async () => {
    const es = await setup({ ownerExtra: { appLocale: 'es' } });
    const xx = await setup({ ownerExtra: { appLocale: 'tlh' } });
    await ban(es.postId);
    await ban(xx.postId);
    const rule = require('../src/utils/hiddenLink2912');
    expect((await accept(es)).body.error).toBe(rule.requestOfflineMessage2912('es'));
    expect((await accept(xx)).body.error).toBe(rule.requestOfflineMessage2912('en'));
    expect(rule.requestOfflineMessage2912('es')).not.toBe(OFFLINE_FR);
  });

  test('demande SUPPRIMÉE (la candidature est restée, état forcé en base) ou candidature ARCHIVÉE : même refus, aucune réservation', async () => {
    const gone = await setup();
    const archived = await setup();
    await B.M.Post.deleteOne({ _id: gone.postId });
    expect((await bank.freshApp(gone.appId)).archivedAt).toBeFalsy();
    await B.M.Application.updateOne({ _id: archived.appId }, { $set: { archivedAt: new Date(), archivedReason: 'post_deleted' } });
    for (const s of [gone, archived]) {
      /* eslint-disable no-await-in-loop */
      const r = await accept(s);
      expect(r.status).toBe(409);
      expect(r.body).toMatchObject({ code: 'REQUEST_OFFLINE', error: OFFLINE_FR });
      expect((await bank.freshApp(s.appId)).status).toBe('pending');
      expect(await B.M.Booking.countDocuments({ ownerId: s.who._id })).toBe(0);
      /* eslint-enable no-await-in-loop */
    }
  });

  test('ce qui ne change pas : une autre personne que le propriétaire reçoit 403 avant tout (jamais REQUEST_OFFLINE)', async () => {
    const s = await setup();
    const other = await bank.owner('EUR');
    await ban(s.postId);
    const r = await api.post(`/applications/${s.appId}/respond`, other._id, 'owner', { action: 'accept' });
    expect(r.status).toBe(403);
    expect(r.body.code).not.toBe('REQUEST_OFFLINE');
    expect(JSON.stringify(r.body)).not.toContain(s.postId);
    expect((await bank.freshApp(s.appId)).status).toBe('pending');
  });

  // Le candidat a été choisi AVANT le masquage : sa réservation existe et elle tient. Rien de neuf n'est créé après.
  test('candidat DÉJÀ choisi, puis demande masquée : un 2e appui rend la MÊME réservation (aucune nouvelle), et passé le délai du double appui la réponse est le 409 « already » d\'avant', async () => {
    const s = await setup();
    must(await accept(s), 200);
    const bookingId = String((await bank.freshApp(s.appId)).bookingId);
    await ban(s.postId);
    const again = await accept(s);
    expect(again.status).toBe(200);
    expect(again.body.alreadyChosen).toBe(true);
    expect(String(again.body.booking.id || again.body.booking._id)).toBe(bookingId);
    expect(await B.M.Booking.countDocuments({ ownerId: s.who._id })).toBe(1);
    await B.M.Booking.collection.updateOne({ _id: oid(bookingId) }, { $set: { agreedAt: new Date(Date.now() - 3600000) } }); // plus un double appui
    const late = await accept(s);
    expect(late.status).toBe(409);
    expect(late.body.code).toBeUndefined();
    expect(String(late.body.error)).toMatch(/already accepted/i);
    expect(await B.M.Booking.countDocuments({ ownerId: s.who._id })).toBe(1);
  });

  // Deux candidats sur la même demande : le masquage arrive après le choix du premier → le second ne peut plus être choisi.
  test('demande masquée après un premier choix : choisir un AUTRE candidat est refusé (REQUEST_OFFLINE), la réservation du premier n\'est pas touchée', async () => {
    const s = await setup();
    const p2 = await bank.provider('sitter', 'EUR', { dailyRate: 18 });
    const app2 = await bank.applied(s.who, s.postId, p2);
    await ban(s.postId);
    const r = await bank.choose(s.who, app2);
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('REQUEST_OFFLINE');
    expect((await bank.freshApp(app2)).status).toBe('pending');
    expect((await bank.freshApp(s.appId)).status).toBe('pending');
    expect(await B.M.Booking.countDocuments({ ownerId: s.who._id })).toBe(0);
  });
});

// ───────────────────────────── L6 : répondre par l'app ─────────────────────────────
describe('L6 — répondre par l\'app à une proposition de prix (POST /applications/:id/price-offer/answer)', () => {
  test('témoin, demande en ligne : la réponse rend les montants (proposé 50, net 41,67, prix actuel 64,8)', async () => {
    const s = await setup();
    await propose(s);
    const r = must(await answer(s, 'decline'), 200);
    expect(r).toMatchObject({ ok: true, answer: 'declined', already: false });
    expect(r.view).toMatchObject({ amount: 50, newNet: 41.67, currentTotal: 64.8 });
  });

  test('demande masquée : « refuser » est noté, la réponse est la même SANS les montants (view: null) ; rien d\'autre ne sort', async () => {
    const s = await setup();
    await propose(s);
    await ban(s.postId);
    const r = must(await answer(s, 'decline'), 200);
    expect(r).toEqual({ ok: true, answer: 'declined', already: false, view: null });
    expect(JSON.stringify(r)).not.toMatch(/41[.,]67|64[.,]8|"amount"/);
    expect((await bank.freshApp(s.appId)).priceOffer2211.offers[0].status).toBe('declined');
    const again = must(await answer(s, 'decline'), 200); // 2e appui : idempotent, toujours sans montants
    expect(again).toEqual({ ok: true, answer: 'declined', already: true, view: null });
  });

  test('proposition DÉJÀ acceptée, puis demande masquée : un nouvel appui ne rend plus les montants ; remise en ligne → ils reviennent', async () => {
    const s = await setup();
    await propose(s);
    const first = must(await answer(s, 'accept'), 200);
    await settle();
    expect(first).toMatchObject({ ok: true, answer: 'accepted', already: false, view: { amount: 50 } });
    await ban(s.postId);
    expect(must(await answer(s, 'accept'), 200)).toEqual({ ok: true, answer: 'accepted', already: true, view: null });
    expect((await bank.freshApp(s.appId)).pricing).toMatchObject({ totalPrice: 50, netPayout: 41.67 }); // l'acceptation reste enregistrée
    await unban(s.postId);
    expect(must(await answer(s, 'accept'), 200)).toMatchObject({ ok: true, already: true, view: { amount: 50, newNet: 41.67 } });
  });

  test('« accepter » sur une demande masquée : refusé comme avant (409 OFFER_GONE), aucun montant', async () => {
    const s = await setup();
    await propose(s);
    await ban(s.postId);
    const r = await answer(s, 'accept');
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('OFFER_GONE');
    expect(JSON.stringify(r.body)).not.toMatch(/41[.,]67|64[.,]8|"view"/);
  });

  test('candidat CHOISI dont la réservation tient, demande masquée : il garde les montants (il lit toujours sa demande) ; réservation annulée → plus de montants', async () => {
    const kept = await setup();
    const cancelled = await setup();
    for (const s of [kept, cancelled]) {
      /* eslint-disable no-await-in-loop */
      must(await accept(s), 200);
      expect((await bank.bookingOfApp(s.appId)).status).toBe('agreed');
      await propose(s);
      await ban(s.postId);
      /* eslint-enable no-await-in-loop */
    }
    const r = must(await answer(kept, 'decline'), 200);
    expect(r).toMatchObject({ ok: true, answer: 'declined', view: { amount: 50 } });
    // Réservation annulée APRÈS une proposition déjà refusée (état forcé) : le 2e appui ne rend plus rien.
    must(await answer(cancelled, 'decline'), 200);
    await B.M.Booking.updateOne({ _id: (await bank.freshApp(cancelled.appId)).bookingId }, { $set: { status: 'cancelled' } });
    expect(must(await answer(cancelled, 'decline'), 200)).toEqual({ ok: true, answer: 'declined', already: true, view: null });
  });

  test('demande SUPPRIMÉE (état forcé en base) : la réponse ne rend plus les montants', async () => {
    const s = await setup();
    await propose(s);
    await B.M.Post.deleteOne({ _id: s.postId });
    expect(must(await answer(s, 'decline'), 200)).toEqual({ ok: true, answer: 'declined', already: false, view: null });
  });

  test('lecture de la demande en PANNE au moment de répondre : la réponse est notée, sans les montants (on ferme dans le doute)', async () => {
    const s = await setup();
    await propose(s);
    const rule = require('../src/utils/hiddenLink2912');
    const spy = jest.spyOn(rule, 'maskedForCandidate2912').mockRejectedValueOnce(new Error('base injoignable'));
    try {
      expect(must(await answer(s, 'decline'), 200)).toEqual({ ok: true, answer: 'declined', already: false, view: null });
      expect(spy).toHaveBeenCalledTimes(1);
    } finally {
      spy.mockRestore();
    }
    expect((await bank.freshApp(s.appId)).priceOffer2211.offers[0].status).toBe('declined');
    expect(must(await answer(s, 'decline'), 200).view).toMatchObject({ amount: 50 }); // lecture revenue, demande en ligne : les montants aussi
  });

  test('ce qui ne change pas : la candidature d\'un autre 403, réponse inconnue 400', async () => {
    const s = await setup();
    await propose(s);
    await ban(s.postId);
    const stranger = await bank.provider('sitter', 'EUR', { dailyRate: 18 });
    expect((await api.post(`/applications/${s.appId}/price-offer/answer`, stranger._id, 'sitter', { answer: 'decline' })).status).toBe(403);
    expect((await answer(s, 'peut-être')).status).toBe(400);
    expect((await bank.freshApp(s.appId)).priceOffer2211.offers[0].status).toBe('pending');
  });
});

// ───────────────────────────── C2 : avis aux candidats ─────────────────────────────
describe('C2 — « la demande a changé » : plus d\'avis au candidat d\'une demande masquée', () => {
  test('par la vraie route (PATCH /posts/:id) : en ligne le candidat est prévenu ; masquée, les dates changent sans le prévenir ; remise en ligne → de nouveau prévenu', async () => {
    const s = await setup();
    // L'avis part en tâche de fond, après la réponse de la route. On attend la FIN de l'envoi qu'elle a lancé (la
    // promesse rendue par le vrai service), jamais un délai : « à qui » et « combien de prévenus » se lisent dessus.
    const spy = jest.spyOn(require('../src/services/datesChanged667'), 'tellProviders');
    const sent = async () => {
      const calls = spy.mock.calls.map((c) => ((c[1] && c[1].applicationIds) || []).map(String));
      const told = await Promise.all(spy.mock.results.map((r) => r.value));
      spy.mockClear();
      return { calls, told };
    };
    try {
      must(await api.patch(`/posts/${s.postId}`, s.who._id, 'owner', days(addDays(s.from, 1), addDays(s.to, 1))), 200);
      expect(await sent()).toEqual({ calls: [[s.appId]], told: [1] }); // témoin : l'avis part bien quand la demande est en ligne
      const first = await notesOf(s.p._id);
      expect(first).toHaveLength(1);
      expect(first[0].data.postId).toBe(s.postId);

      await ban(s.postId);
      must(await api.patch(`/posts/${s.postId}`, s.who._id, 'owner', days(addDays(s.from, 2), addDays(s.to, 2))), 200);
      expect((await B.M.Post.findById(s.postId).lean()).startDay).toBe(addDays(s.from, 2)); // les dates ont bien changé
      expect(await sent()).toEqual({ calls: [[s.appId]], told: [0] }); // l'envoi a été lancé pour lui, et personne n'a été prévenu
      expect(await notesOf(s.p._id)).toHaveLength(1); // … le candidat n'a rien reçu de plus

      await unban(s.postId);
      must(await api.patch(`/posts/${s.postId}`, s.who._id, 'owner', days(addDays(s.from, 3), addDays(s.to, 3))), 200);
      expect(await sent()).toEqual({ calls: [[s.appId]], told: [1] });
      expect(await notesOf(s.p._id)).toHaveLength(2);
    } finally { spy.mockRestore(); }
  });

  test('qui est prévenu (envoi observé) : en ligne, tous ; masquée, seul le candidat dont la réservation tient ; réservation annulée ou demande supprimée, plus personne', async () => {
    const dates = require('../src/services/datesChanged667');
    const s = await setup();
    const p2 = await bank.provider('sitter', 'EUR', { dailyRate: 18 });
    const app2 = await bank.applied(s.who, s.postId, p2);
    must(await bank.choose(s.who, app2), 200); // le 2e gardien est choisi : sa réservation tient
    const bookingId = (await bank.freshApp(app2)).bookingId;
    const ids = [s.appId, app2];
    const told = async () => {
      const seen = [];
      const post = (await B.M.Post.findById(s.postId)).toObject();
      const n = await dates.tellProviders(post, { applicationIds: ids, send: async (m) => { seen.push(String(m.userId)); return { sent: true }; } });
      expect(n).toBe(seen.length);
      return seen.sort();
    };
    expect(await told()).toEqual([String(s.p._id), String(p2._id)].sort()); // témoin, en ligne
    await ban(s.postId);
    expect(await told()).toEqual([String(p2._id)]);
    for (const status of ['cancelled', 'rejected', 'refunded']) {
      /* eslint-disable no-await-in-loop */
      await B.M.Booking.updateOne({ _id: bookingId }, { $set: { status } });
      expect(await told()).toEqual([]);
      /* eslint-enable no-await-in-loop */
    }
    await B.M.Booking.updateOne({ _id: bookingId }, { $set: { status: 'agreed' } });
    await unban(s.postId);
    expect(await told()).toEqual([String(s.p._id), String(p2._id)].sort());
  });

  test('« le service a changé » (envoi observé) : en ligne le candidat est prévenu ; masquée, son prix est recalculé sans le prévenir, le propriétaire reste prévenu', async () => {
    const reprice = require('../src/services/applicationRepricing620');
    const run = async (hidden) => {
      const s = await setup();
      if (hidden) await ban(s.postId);
      await B.M.Post.updateOne({ _id: s.postId }, { $set: { serviceTypes: ['pet_sitting'] } }); // le propriétaire change de service
      const seen = [];
      const out = await reprice.repriceAfterServiceChange(await B.M.Post.findById(s.postId), { force: true, send: async (m) => { seen.push({ to: String(m.userId), role: m.role }); return { sent: true }; } });
      return { s, seen, out };
    };
    const online = await run(false);
    expect(online.out.repriced.length + online.out.stale.length).toBe(1); // témoin : la candidature est bien touchée
    expect(online.seen.filter((m) => m.to === String(online.s.p._id))).toHaveLength(1);
    expect(online.out.notified.providers).toBe(1);

    const masked = await run(true);
    expect(masked.out.repriced.length + masked.out.stale.length).toBe(1); // le recalcul a lieu comme avant
    expect(masked.seen.filter((m) => m.to === String(masked.s.p._id))).toEqual([]);
    expect(masked.out.notified.providers).toBe(0);
    expect(masked.seen.filter((m) => m.role === 'owner')).toHaveLength(online.seen.filter((m) => m.role === 'owner').length);
  });
});

// ───────────────────────────── le prestataire pose son tarif ─────────────────────────────
// 29/12 (2e contrôle de ZOE) — porte plus ancienne : quand un gardien pose son tarif, ses candidatures « tarif à venir »
// sont recalculées et les deux côtés prévenus (« tarif ajouté », avec l'identifiant de la demande et le prix). Sur une
// demande masquée, l'avis partait encore : au candidat, qui ne lit plus rien d'elle, et au propriétaire, vers une
// candidature qu'il ne voit plus dans sa liste et ne peut pas choisir.
describe('« tarif ajouté » : plus d\'avis sur une demande masquée', () => {
  const reprice = () => require('../src/services/applicationRepricing620');
  const run = async ({ hidden = false, gone = false } = {}) => {
    const s = await setup();
    await B.M.Application.updateOne({ _id: s.appId }, { $set: { 'pricing.stale': true, 'pricing.totalPrice': 1, 'pricing.netPayout': 1 } }); // candidature « tarif à venir »
    if (hidden) await ban(s.postId);
    if (gone) await B.M.Post.deleteOne({ _id: s.postId });
    const seen = [];
    const out = await reprice().repriceAfterRateChange({ providerId: String(s.p._id), providerRole: 'sitter' }, {
      send: async (m) => { seen.push({ to: String(m.userId), role: m.role, postId: m.data && m.data.postId }); return { sent: true }; },
    });
    return { s, seen, out };
  };

  test('envoi observé — en ligne : le propriétaire et le candidat sont prévenus ; masquée : le prix est recalculé comme avant et PERSONNE n\'est prévenu ; remise en ligne : la candidature porte le bon prix', async () => {
    const online = await run();
    expect(online.out.repriced).toEqual([online.s.appId]); // témoin : la candidature est bien recalculée
    expect(online.out.notified).toEqual({ owners: 1, provider: 1 });
    expect(online.seen).toEqual([
      { to: String(online.s.who._id), role: 'owner', postId: online.s.postId },
      { to: String(online.s.p._id), role: 'sitter', postId: online.s.postId },
    ]);

    const masked = await run({ hidden: true });
    expect(masked.out.repriced).toEqual([masked.s.appId]); // le recalcul a lieu comme avant
    expect(await bank.freshApp(masked.s.appId)).toMatchObject({ pricing: { totalPrice: 64.8, netPayout: 54, stale: false } });
    expect(masked.seen).toEqual([]);
    expect(masked.out.notified).toEqual({ owners: 0, provider: 0 });
    await unban(masked.s.postId);
    expect(await bank.rowOf(masked.s.who._id, 'owner', masked.s.appId)).toMatchObject({ pricing: { totalPrice: 64.8 } }); // le propriétaire la retrouve, au bon prix
  });

  test('le même gardien a une candidature sur une demande MASQUÉE (traitée la première) et une sur une demande EN LIGNE : les deux sont recalculées, seuls les deux avis de celle en ligne partent', async () => {
    const s = await setup();
    const who2 = await bank.owner('EUR');
    const from = bank.dayStr(200); const to = addDays(from, 2);
    const post2 = await bank.publish(who2, { serviceTypes: ['house_sitting'], houseSittingVenue: 'owners_home', animalCount: 1, ...days(from, to) });
    const app2 = await bank.applied(who2, post2, s.p);
    await B.M.Application.updateMany({ _id: { $in: [oid(s.appId), oid(app2)] } }, { $set: { 'pricing.stale': true } });
    await ban(s.postId);
    const seen = [];
    const out = await reprice().repriceAfterRateChange({ providerId: String(s.p._id), providerRole: 'sitter' }, {
      send: async (m) => { seen.push({ to: String(m.userId), role: m.role, postId: m.data && m.data.postId }); return { sent: true }; },
    });
    // La masquée passe la première : un arrêt de la boucle sur elle ferait taire aussi la demande en ligne.
    expect(out.repriced).toEqual([s.appId, app2]);
    expect(seen).toEqual([
      { to: String(who2._id), role: 'owner', postId: post2 },
      { to: String(s.p._id), role: 'sitter', postId: post2 },
    ]);
    expect(out.notified).toEqual({ owners: 1, provider: 1 });
  });

  test('ce qui ne change pas : demande SUPPRIMÉE, la candidature est sautée (ni recalcul ni avis) ; sans envoi demandé (`notify: false`), rien ne part', async () => {
    const gone = await run({ gone: true });
    expect(gone.out).toMatchObject({ repriced: [], skipped: [gone.s.appId], notified: { owners: 0, provider: 0 } });
    expect(gone.seen).toEqual([]);
    const s = await setup();
    await B.M.Application.updateOne({ _id: s.appId }, { $set: { 'pricing.stale': true } });
    const quiet = await reprice().repriceAfterRateChange({ providerId: String(s.p._id), providerRole: 'sitter' }, { notify: false });
    expect(quiet).toMatchObject({ repriced: [s.appId], notified: { owners: 0, provider: 0 } });
  });
});

// ───────────────────────────── postuler ─────────────────────────────
// 29/12 (2e contrôle de ZOE) — deux portes plus anciennes : on pouvait postuler sur une demande SUPPRIMÉE (201,
// candidature créée, propriétaire prévenu), et re-postuler sur une demande masquée rendait encore sa candidature
// (dates, prix) par le raccourci « doublon », lu avant le contrôle « masquée ».
describe('postuler : une demande masquée ou supprimée ne reçoit plus de candidature, et n\'en rend plus', () => {
  const body = (post, o) => {
    const d = (v) => new Date(v).toISOString();
    return { postId: String(post._id), petIds: [String(o.pet)], serviceType: 'house_sitting', serviceDate: d(post.startDate), startDate: d(post.startDate), endDate: d(post.endDate), timeSlot: 'flexible', houseSittingVenue: 'owners_home' };
  };
  const applyTo = (post, o, p) => api.post(`/applications?ownerId=${o._id}`, p._id, 'sitter', body(post, o));
  const newFor = (id) => B.M.Notification.countDocuments({ recipientId: id, type: 'application_new' });

  test('demande SUPPRIMÉE (identifiant gardé d\'un ancien écran) : 404 POST_UNAVAILABLE, aucune candidature créée, le propriétaire n\'est pas prévenu', async () => {
    const s = await setup();
    const post = await B.M.Post.findById(s.postId).lean();
    const p2 = await bank.provider('sitter', 'EUR', { dailyRate: 18 });
    await B.M.Post.deleteOne({ _id: s.postId });
    const before = { apps: await B.M.Application.countDocuments({}), notes: await newFor(s.who._id) };
    for (const p of [p2, s.p]) { // un autre gardien, puis celui qui y avait déjà postulé
      // eslint-disable-next-line no-await-in-loop
      const r = await applyTo(post, s.who, p);
      expect(r.status).toBe(404);
      expect(r.body).toEqual({ error: 'This request is not available.', code: 'POST_UNAVAILABLE' });
    }
    expect(await B.M.Application.countDocuments({})).toBe(before.apps);
    expect(await B.M.Application.countDocuments({ sitterId: p2._id })).toBe(0);
    expect(await newFor(s.who._id)).toBe(before.notes);
  });

  test('re-postuler sur une demande MASQUÉE où l\'on a déjà une candidature : 404, plus rien d\'elle (ni dates ni prix) ; en ligne, le doublon répond comme avant', async () => {
    const s = await setup();
    const post = await B.M.Post.findById(s.postId).lean();
    const dup = await applyTo(post, s.who, s.p); // témoin, demande en ligne : le doublon rend la candidature, comme avant
    expect(dup.status).toBe(200);
    expect(dup.body).toMatchObject({ duplicatePrevented: true });
    expect(String(dup.body.application.id || dup.body.application._id)).toBe(s.appId);

    await ban(s.postId);
    const r = await applyTo(post, s.who, s.p);
    expect(r.status).toBe(404);
    expect(r.body).toEqual({ error: 'This request is not available.', code: 'POST_UNAVAILABLE' });
    expect(JSON.stringify(r.body)).not.toMatch(new RegExp(`${s.appId}|${s.from}|64\\.8|"application"`));
    const p2 = await bank.provider('sitter', 'EUR', { dailyRate: 18 }); // un autre gardien : refusé aussi (comportement du 27/12)
    expect((await applyTo(post, s.who, p2)).status).toBe(404);
    expect(await B.M.Application.countDocuments({ postId: s.postId })).toBe(1);

    await unban(s.postId);
    const back = await applyTo(post, s.who, s.p);
    expect(back.status).toBe(200);
    expect(back.body).toMatchObject({ duplicatePrevented: true });
  });

  test('PROMENEUR : balade en ligne acceptée (témoin) ; masquée, refusée à un autre promeneur comme à celui qui y a déjà postulé', async () => {
    const who = await bank.owner('EUR');
    const from = bank.dayStr(12);
    const postId = await bank.publish(who, { serviceTypes: ['dog_walking'], walkDurationMinutes: 30, animalCount: 1, dateMode: 'exact', startDate: `${from}T10:00:00.000Z`, endDate: `${from}T10:30:00.000Z` });
    const rate = { walkRates: [{ durationMinutes: 30, basePrice: 12, currency: 'EUR', enabled: true }] };
    const w1 = await bank.provider('walker', 'EUR', rate);
    const w2 = await bank.provider('walker', 'EUR', rate);
    expect((await bank.apply(who, postId, w1, { duration: 30 })).status).toBe(201);
    await ban(postId);
    for (const w of [w2, w1]) {
      // eslint-disable-next-line no-await-in-loop
      const r = await bank.apply(who, postId, w, { duration: 30 });
      expect(r.status).toBe(404);
      expect(r.body).toEqual({ error: 'This request is not available.', code: 'POST_UNAVAILABLE' });
    }
    expect(await B.M.Application.countDocuments({ postId })).toBe(1);
    await unban(postId);
    expect((await bank.apply(who, postId, w2, { duration: 30 })).status).toBe(201);
  });

  test('demande DIRECTE (sans identifiant de demande) au même propriétaire pour le même animal : le raccourci « doublon » ne rend plus la candidature d\'une demande MASQUÉE ou SUPPRIMÉE ; en ligne il la rend comme avant', async () => {
    const direct = (post, o, p) => { const b = body(post, o); delete b.postId; return api.post(`/applications?ownerId=${o._id}`, p._id, 'sitter', b); };
    const idOf = (r) => String((r.body.application && (r.body.application.id || r.body.application._id)) || '');
    const s = await setup();
    const post = await B.M.Post.findById(s.postId).lean();
    const online = await direct(post, s.who, s.p); // témoin : la règle « même animal » rend sa candidature en attente
    expect(online.status).toBe(200);
    expect(online.body).toMatchObject({ duplicatePrevented: true });
    expect(idOf(online)).toBe(s.appId);

    await ban(s.postId);
    const masked = await direct(post, s.who, s.p);
    expect(masked.body.duplicatePrevented).toBeUndefined();
    expect(idOf(masked)).not.toBe(s.appId);
    expect(JSON.stringify(masked.body)).not.toMatch(new RegExp(`${s.appId}|${s.postId}`));
    expect(masked.status).toBe(201); // une demande directe, sans lien avec la demande masquée
    const created = await B.M.Application.findById(idOf(masked)).lean();
    expect(created.postId == null).toBe(true);
    // Un 2e envoi : le doublon est la demande directe (jamais celle de la demande masquée).
    const again = await direct(post, s.who, s.p);
    expect(again.status).toBe(200);
    expect(again.body).toMatchObject({ duplicatePrevented: true });
    expect(idOf(again)).toBe(idOf(masked));

    const g = await setup(); // demande SUPPRIMÉE, la candidature est restée (état forcé en base)
    const gonePost = await B.M.Post.findById(g.postId).lean();
    await B.M.Post.deleteOne({ _id: g.postId });
    const gone = await direct(gonePost, g.who, g.p);
    expect(gone.body.duplicatePrevented).toBeUndefined();
    expect(idOf(gone)).not.toBe(g.appId);
    expect(JSON.stringify(gone.body)).not.toMatch(new RegExp(`${g.appId}|${g.postId}`));
  });

  test('demande directe, deux candidatures en attente du même gardien pour le même animal — l\'une sur une demande EN LIGNE, l\'autre, plus récente, sur une demande MASQUÉE : le doublon rendu est celui de la demande en ligne', async () => {
    const s = await setup();
    const from2 = addDays(s.from, 60);
    const post2 = await bank.publish(s.who, { serviceTypes: ['house_sitting'], houseSittingVenue: 'owners_home', animalCount: 1, ...days(from2, addDays(from2, 2)) });
    const app2 = await bank.applied(s.who, post2, s.p); // la plus récente : c'est elle que le raccourci rendait
    await ban(post2);
    const post = await B.M.Post.findById(s.postId).lean();
    const b = body(post, s.who); delete b.postId;
    const r = await api.post(`/applications?ownerId=${s.who._id}`, s.p._id, 'sitter', b);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ duplicatePrevented: true });
    expect(String(r.body.application.id || r.body.application._id)).toBe(s.appId);
    expect(JSON.stringify(r.body)).not.toMatch(new RegExp(`${app2}|${post2}`));
    expect(await B.M.Application.countDocuments({ sitterId: s.p._id })).toBe(2);
  });

  // 3e contrôle de ZOE (sa version E4, restée verte) : la même règle pour un promeneur.
  test('PROMENEUR, demande directe : balade en ligne, le doublon est reconnu ; balade masquée, sa candidature n\'est plus rendue', async () => {
    const who = await bank.owner('EUR');
    const from = bank.dayStr(14);
    const postId = await bank.publish(who, { serviceTypes: ['dog_walking'], walkDurationMinutes: 30, animalCount: 1, dateMode: 'exact', startDate: `${from}T10:00:00.000Z`, endDate: `${from}T10:30:00.000Z` });
    const w = await bank.provider('walker', 'EUR', { walkRates: [{ durationMinutes: 30, basePrice: 12, currency: 'EUR', enabled: true }] });
    const appId = await bank.applied(who, postId, w, { duration: 30 });
    const post = await B.M.Post.findById(postId).lean();
    const iso = (v) => new Date(v).toISOString();
    const direct = () => api.post(`/applications?ownerId=${who._id}`, w._id, 'walker', { petIds: [String(who.pet)], serviceType: 'dog_walking', serviceDate: iso(post.startDate), startDate: iso(post.startDate), endDate: iso(post.endDate), timeSlot: 'flexible', duration: 30 });
    const idOf = (r) => String((r.body.application && (r.body.application.id || r.body.application._id)) || '');
    const online = await direct();
    expect(online.status).toBe(200);
    expect(online.body).toMatchObject({ duplicatePrevented: true });
    expect(idOf(online)).toBe(appId);
    await ban(postId);
    const masked = await direct();
    expect(masked.body.duplicatePrevented).toBeUndefined();
    expect(idOf(masked)).not.toBe(appId);
    expect(JSON.stringify(masked.body)).not.toMatch(new RegExp(`${appId}|${postId}`));
    expect(await B.M.Application.countDocuments({ walkerId: w._id })).toBe(2);
    const again = await direct(); // le doublon est maintenant sa demande directe
    expect(again.body).toMatchObject({ duplicatePrevented: true });
    expect(idOf(again)).toBe(idOf(masked));
  });

  test('demande directe, lecture des demandes en PANNE : le raccourci « doublon » répond comme avant (non bloquant)', async () => {
    const s = await setup();
    const post = await B.M.Post.findById(s.postId).lean();
    const b = body(post, s.who); delete b.postId;
    const spy = jest.spyOn(B.M.Post, 'find').mockImplementation(() => { throw new Error('base en panne (test)'); });
    let r;
    try { r = await api.post(`/applications?ownerId=${s.who._id}`, s.p._id, 'sitter', b); } finally { spy.mockRestore(); }
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ duplicatePrevented: true });
    expect(String(r.body.application.id || r.body.application._id)).toBe(s.appId);
  });

  test('lecture de la demande en PANNE au moment de postuler : non bloquant, comme avant (jamais un faux « indisponible »)', async () => {
    const s = await setup();
    const post = await B.M.Post.findById(s.postId).lean();
    const spy = jest.spyOn(B.M.Post, 'findById').mockImplementation(() => { throw new Error('base en panne (test)'); });
    let r;
    try { r = await applyTo(post, s.who, s.p); } finally { spy.mockRestore(); }
    expect(r.body.code).not.toBe('POST_UNAVAILABLE');
    expect(r.status).toBe(200); // sa candidature existe déjà : le doublon répond comme avant
    expect(r.body).toMatchObject({ duplicatePrevented: true });
  });
});

// ───────────────────────────── C4 : demande supprimée ─────────────────────────────
describe('C4 — demande SUPPRIMÉE : elle n\'existe plus pour personne', () => {
  test('suppression par l\'admin (vraie route) : les candidatures sont archivées (jamais supprimées) et le candidat ne lit plus rien dans son fil ; 2e appel 404', async () => {
    const s = await setup();
    const conv = await thread(s);
    const before = must(await ctx(conv, s.p._id, 'sitter'), 200);
    expect(before.context).toMatchObject({ applicationId: s.appId, postId: s.postId, price: { amount: 54 } }); // témoin
    const r = await remove(`/admin/posts/${s.postId}`, 'admin');
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ ok: true, deleted: s.postId, archivedApplications: 1 });
    expect(await B.M.Post.findById(s.postId).lean()).toBeNull();
    const a = await bank.freshApp(s.appId);
    expect(a).toBeTruthy(); // archivée, pas supprimée
    expect(a.archivedAt).toBeTruthy();
    expect(a.archivedReason).toBe('post_deleted_admin');
    expect(a.status).toBe('pending');
    for (const [who, role] of [[s.p._id, 'sitter'], [s.who._id, 'owner']]) {
      /* eslint-disable no-await-in-loop */
      const after = must(await ctx(conv, who, role), 200);
      expect(after.context).toBeNull();
      expect(JSON.stringify(after)).not.toMatch(new RegExp(`${s.postId}|${s.appId}|${s.from}`));
      /* eslint-enable no-await-in-loop */
    }
    expect((await remove(`/admin/posts/${s.postId}`, 'admin')).status).toBe(404);
  });

  test('suppression par l\'admin d\'une demande SANS candidature, et une autre demande n\'est pas touchée', async () => {
    const s = await setup();
    const other = await setup();
    const empty = await bank.publish(s.who, { serviceTypes: ['house_sitting'], houseSittingVenue: 'owners_home', animalCount: 1, ...days(bank.dayStr(200), bank.dayStr(202)) });
    expect((await remove(`/admin/posts/${empty}`, 'admin')).body).toEqual({ ok: true, deleted: empty, archivedApplications: 0 });
    expect((await bank.freshApp(s.appId)).archivedAt).toBeFalsy();
    expect((await bank.freshApp(other.appId)).archivedAt).toBeFalsy();
  });

  test('ancienne suppression (la candidature n\'a pas été archivée, état forcé en base) : ni le candidat ni le propriétaire ne lisent plus rien d\'elle ; une autre demande en ligne entre eux reste lue, sans « + 1 autre »', async () => {
    const s = await setup();
    const conv = await thread(s);
    const from2 = bank.dayStr(300); const to2 = bank.dayStr(302);
    const post2 = await bank.publish(s.who, { serviceTypes: ['house_sitting'], houseSittingVenue: 'owners_home', animalCount: 1, ...days(from2, to2) });
    const app2 = await bank.applied(s.who, post2, s.p);
    await B.M.Application.collection.updateOne({ _id: oid(app2) }, { $set: { updatedAt: new Date(Date.now() - 3600000) } }); // la plus ancienne des deux
    expect(must(await ctx(conv, s.p._id, 'sitter'), 200).context).toMatchObject({ applicationId: s.appId, others: 1 }); // témoin
    await B.M.Post.deleteOne({ _id: s.postId });
    expect((await bank.freshApp(s.appId)).archivedAt).toBeFalsy();
    for (const [who, role, side] of [[s.p._id, 'sitter', 'provider'], [s.who._id, 'owner', 'owner']]) {
      /* eslint-disable no-await-in-loop */
      const c = must(await ctx(conv, who, role), 200);
      expect(c.context).toMatchObject({ applicationId: app2, postId: post2, viewerSide: side, others: 0 });
      expect(JSON.stringify(c)).not.toMatch(new RegExp(`${s.postId}|${s.appId}|${s.from}`));
      const m = must(await meet(conv, who, role), 200);
      expect(m).toMatchObject({ enabled: true, side, context: { applicationId: app2, postId: post2 } });
      expect(JSON.stringify(m)).not.toMatch(new RegExp(`${s.postId}|${s.appId}|${s.from}`));
      /* eslint-enable no-await-in-loop */
    }
    await B.M.Post.deleteOne({ _id: post2 });
    expect(must(await ctx(conv, s.p._id, 'sitter'), 200).context).toBeNull();
    expect(must(await ctx(conv, s.who._id, 'owner'), 200).context).toBeNull();
  });

  test('demande SUPPRIMÉE alors que la réservation TIENT (état forcé en base) : les deux gardent le résumé de leur réservation, sans identifiant de demande ; réservation annulée → il ne reste que la réservation close, pour les deux', async () => {
    const s = await setup();
    const conv = await thread(s);
    must(await accept(s), 200);
    const bookingId = String((await bank.freshApp(s.appId)).bookingId);
    await B.M.Post.deleteOne({ _id: s.postId });
    expect((await bank.freshApp(s.appId)).archivedAt).toBeFalsy();
    for (const [who, role, side] of [[s.p._id, 'sitter', 'provider'], [s.who._id, 'owner', 'owner']]) {
      /* eslint-disable no-await-in-loop */
      const c = must(await ctx(conv, who, role), 200);
      expect(c.context).toMatchObject({ bookingId, applicationId: s.appId, postId: null, viewerSide: side, state: 'booking_waiting_payment' });
      expect(JSON.stringify(c)).not.toContain(s.postId);
      /* eslint-enable no-await-in-loop */
    }
    await B.M.Booking.updateOne({ _id: bookingId }, { $set: { status: 'cancelled' } });
    for (const [who, role, side] of [[s.p._id, 'sitter', 'provider'], [s.who._id, 'owner', 'owner']]) {
      /* eslint-disable no-await-in-loop */
      const c = must(await ctx(conv, who, role), 200);
      // La réservation close se lit toujours (elle a ses propres routes) ; plus rien de la candidature ni de la demande.
      expect(c.context).toMatchObject({ bookingId, bookingStatus: 'cancelled', applicationId: null, postId: null, viewerSide: side });
      expect(JSON.stringify(c)).not.toMatch(new RegExp(`${s.postId}|${s.appId}`));
      /* eslint-enable no-await-in-loop */
    }
  });

  test('candidature SANS demande (demande directe, aucun identifiant de demande) : pas concernée, elle reste dans le résumé', async () => {
    const s = await setup();
    const conv = await thread(s);
    await B.M.Application.collection.updateOne({ _id: oid(s.appId) }, { $set: { postId: null } });
    for (const [who, role] of [[s.p._id, 'sitter'], [s.who._id, 'owner']]) {
      // eslint-disable-next-line no-await-in-loop
      expect(must(await ctx(conv, who, role), 200).context).toMatchObject({ applicationId: s.appId, postId: null });
    }
  });

  test('témoin — suppression par le propriétaire (vraie route, comportement d\'avant) : candidatures archivées « post_deleted », plus rien dans le fil', async () => {
    const s = await setup();
    const conv = await thread(s);
    expect((await remove(`/posts/${s.postId}`, s.who._id, 'owner')).status).toBe(200);
    expect(await bank.freshApp(s.appId)).toMatchObject({ archivedReason: 'post_deleted' });
    expect(must(await ctx(conv, s.p._id, 'sitter'), 200).context).toBeNull();
  });
});

// ───────────────────────────── C6 : la rencontre ─────────────────────────────
describe('C6 — la rencontre ne se rattache plus à une demande masquée', () => {
  test('rencontre proposée APRÈS le masquage (par le candidat) : elle est créée, rattachée à rien — ni la réponse, ni la base, ni « mes rencontres » ne nomment la demande', async () => {
    const s = await setup();
    const conv = await thread(s);
    await ban(s.postId);
    const r = await api.post(`/pre-meet667/conversation/${conv}`, s.p._id, 'sitter', slot);
    expect(r.status).toBe(200);
    expect(r.body.meet).toMatchObject({ postId: null, side: 'provider', proposedBy: 'provider' });
    const doc = await PreMeet.findOne({ conversationId: oid(conv) }).lean();
    expect(doc).toBeTruthy();
    expect(doc.postId || null).toBeNull();
    expect(doc.applicationId || null).toBeNull();
    for (const [who, role] of [[s.p._id, 'sitter'], [s.who._id, 'owner']]) {
      /* eslint-disable no-await-in-loop */
      const items = await mine(who, role);
      expect(items).toHaveLength(1);
      expect(items[0].postId).toBeNull();
      expect(JSON.stringify(items)).not.toContain(s.postId);
      const screen = must(await meet(conv, who, role), 200);
      expect(screen.meet).toMatchObject({ id: String(doc._id), postId: null });
      expect(screen.context).toBeNull();
      expect(JSON.stringify(screen)).not.toMatch(new RegExp(`${s.postId}|${s.appId}`));
      /* eslint-enable no-await-in-loop */
    }
  });

  test('rencontre proposée par le candidat AVANT le masquage, puis il renvoie la même proposition (double appui) après : la réponse ne nomme plus la demande, aucune 2e rencontre', async () => {
    const s = await setup();
    const conv = await thread(s);
    const first = must(await api.post(`/pre-meet667/conversation/${conv}`, s.p._id, 'sitter', slot), 200);
    expect(first.meet.postId).toBe(s.postId);
    const twice = must(await api.post(`/pre-meet667/conversation/${conv}`, s.p._id, 'sitter', slot), 200); // témoin, en ligne
    expect(twice).toMatchObject({ already: true, meet: { id: first.meet.id, postId: s.postId } });
    await ban(s.postId);
    const again = must(await api.post(`/pre-meet667/conversation/${conv}`, s.p._id, 'sitter', slot), 200);
    expect(again).toMatchObject({ already: true, meet: { id: first.meet.id, postId: null } });
    expect(JSON.stringify(again)).not.toContain(s.postId);
    expect(await PreMeet.countDocuments({ conversationId: oid(conv) })).toBe(1);
  });

  test('témoin — demande en ligne : la rencontre est rattachée à la demande et à la candidature, comme avant', async () => {
    const s = await setup();
    const conv = await thread(s);
    const r = must(await api.post(`/pre-meet667/conversation/${conv}`, s.p._id, 'sitter', slot), 200);
    expect(r.meet.postId).toBe(s.postId);
    const doc = await PreMeet.findOne({ conversationId: oid(conv) }).lean();
    expect(String(doc.postId)).toBe(s.postId);
    expect(String(doc.applicationId)).toBe(s.appId);
  });

  test('rencontre prévue AVANT le masquage : le candidat ne lit plus l\'identifiant de la demande ni le nom de son animal (écran, « mes rencontres », réponse à un geste) ; le propriétaire garde le lien vers SA demande ; remise en ligne → tout revient ; demande supprimée → plus pour personne', async () => {
    const s = await setup();
    await B.M.Pet.create({ ownerId: s.who._id, petName: 'Mina', petType: 'cat' }); // deux animaux : seul celui de la DEMANDE (Rex) peut être nommé
    const conv = await thread(s);
    const made = must(await api.post(`/pre-meet667/conversation/${conv}`, s.who._id, 'owner', slot), 200).meet;
    expect(made.postId).toBe(s.postId);
    const seen = async (who, role) => ({ screen: must(await meet(conv, who, role), 200).meet, item: (await mine(who, role))[0] });
    const online = await seen(s.p._id, 'sitter');
    expect(online.screen.postId).toBe(s.postId); // témoins, en ligne
    expect(online.item).toMatchObject({ postId: s.postId, petName: 'Rex' });

    await ban(s.postId);
    const c = await seen(s.p._id, 'sitter');
    expect(c.screen).toEqual({ ...online.screen, postId: null }); // la même rencontre, sans l'identifiant de la demande
    expect(c.item).toEqual({ ...online.item, postId: null, petName: '' });
    const o = await seen(s.who._id, 'owner');
    expect(o.screen.postId).toBe(s.postId); // c'est SA demande
    expect(o.item.postId).toBe(s.postId);
    const accepted = must(await api.post(`/pre-meet667/${made.id}/accept`, s.p._id, 'sitter', {}), 200); // le geste du candidat
    expect(accepted.meet).toMatchObject({ id: made.id, status: 'ACCEPTED', postId: null });
    expect(must(await api.post(`/pre-meet667/${made.id}/accept`, s.p._id, 'sitter', {}), 200)).toMatchObject({ already: true, meet: { postId: null } });
    expect(String((await PreMeet.findById(made.id).lean()).postId)).toBe(s.postId); // rien n'est effacé en base

    await unban(s.postId);
    const back = await seen(s.p._id, 'sitter');
    expect(back.screen.postId).toBe(s.postId);
    expect(back.item).toMatchObject({ postId: s.postId, petName: 'Rex' });

    await B.M.Post.deleteOne({ _id: s.postId });
    for (const [who, role] of [[s.p._id, 'sitter'], [s.who._id, 'owner']]) {
      /* eslint-disable no-await-in-loop */
      const v = await seen(who, role);
      expect(v.screen.postId).toBeNull();
      expect(v.item.postId).toBeNull();
      /* eslint-enable no-await-in-loop */
    }
  });
});
