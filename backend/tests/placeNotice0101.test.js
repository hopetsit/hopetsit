// 01/01/2027 (NEO, premier lot après le 677) — LE LIEU CHANGE : qui est prévenu, combien de fois, en quels mots.
// Vraies routes, vraie base en mémoire, paiement simulé. On lit la cloche (Notification), les envois au téléphone et les e-mails.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.PAYMENT_PROVIDER = 'airwallex';
process.env.POSTAL_GEOCODE = 'off';
process.env.PAYMENT_ALERTS_IN_TEST = '1';
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';

const mockPush = [];
jest.mock('../src/services/airwallexService', () => require('./helpers667/simulations').airwallex(jest.requireActual('../src/services/airwallexService')));
jest.mock('../src/middleware/rateLimiters', () => require('./helpers667/simulations').limiters());
jest.mock('../src/middleware/auth', () => require('./helpers667/simulations').auth());
jest.mock('../src/services/emailService', () => require('./helpers667/simulations').email(jest.requireActual('../src/services/emailService')));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: async () => 'x', sendEachForMulticast: async (m) => { mockPush.push(m); return { successCount: m.tokens.length, failureCount: 0, responses: m.tokens.map(() => ({ success: true })) }; } }) }));
jest.mock('../src/sockets', () => ({ emitToUser: () => {}, emitToUsersAllRoles: () => 0 }));
jest.mock('../src/sockets/emitter', () => require('./helpers667/simulations').emitter());
jest.mock('../src/services/translationService', () => ({ translateToAll: async (text) => ({ translations: { fr: text }, sourceLanguage: 'fr' }) }));
jest.mock('../src/services/cloudinary', () => ({ uploadMedia: async () => ({}) }));
jest.mock('../src/services/contentModerationService', () => ({ rejectIfUnsafe: async () => null }));
jest.mock('../src/services/metaCapi0611', () => ({ bookingPaid: async () => ({ sent: false }) }));
jest.mock('../src/utils/geocodeCity', () => require('./helpers667/simulations').geocode());

const { AWX, MAILS } = require('./helpers667/simulations');
const bank = require('./helpers667/banc');
const dates667 = require('../src/services/datesChanged667');

const { B, api, must, day } = bank;
jest.setTimeout(120000);
beforeAll(bank.start, 180000);
afterAll(bank.stop, 60000);
afterEach(() => { delete process.env.DATES_NOTIFY_667; });

const RATES = { dailyRate: 20, hourlyRate: 5 };
const WALK = { walkRates: [{ durationMinutes: 30, basePrice: 12, currency: 'EUR', enabled: true }] };
const CHEZ_MOI = { serviceLocation: 'at_owner', houseSittingVenue: 'owners_home' };
const CHEZ_LUI = { serviceLocation: 'at_sitter', houseSittingVenue: 'sitters_home' };
const PARC = { serviceLocation: 'meeting_point', meetingPoint: 'Parc Monceau' };
const NORD = { serviceLocation: 'meeting_point', meetingPoint: 'Parc Monceau, grille nord' };
const LANGS = ['fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'ko', 'ja'];
const A = (id) => B.M.Application.findById(id).lean();
let n = 0;

/** Une demande, deux candidats `p` et `q`. */
async function world({ walk = false, place, lang = 'fr', chosen = false, post = {} } = {}) {
  const o = await bank.owner('EUR', { name: 'Paul Martin' });
  const who = async (l) => { n += 1; const token = `tel-${n}`; return { ...(await bank.provider(walk ? 'walker' : 'sitter', 'EUR', { ...(walk ? WALK : RATES), appLocale: l, fcmTokens: [token] })), token }; };
  const p = await who(lang); const q = await who('fr');
  const postId = await bank.publish(o, walk
    ? { serviceTypes: ['dog_walking'], walkDurationMinutes: 30, dateMode: 'exact', startDate: day(40), endDate: day(40), ...(place || PARC), ...post }
    : { serviceTypes: ['house_sitting'], dateMode: 'exact', startDate: day(40), endDate: day(42), ...(place || CHEZ_MOI), ...post });
  const a = await bank.applied(o, postId, p, walk ? { duration: 30 } : {}); const b = await bank.applied(o, postId, q, walk ? { duration: 30 } : {});
  if (chosen) must(await bank.choose(o, a), 200);
  await bank.wait(400);
  return { o, p, q, postId, a, b };
}
const rows = (who) => B.M.Notification.find({ recipientId: who._id }).sort({ createdAt: 1 }).lean();
const mark = async (w) => { const at = [await rows(w.p), await rows(w.q)].map((x) => x.length); mockPush.length = 0; MAILS.length = 0; return at; };
/** Modifie la demande et rend ce que chacun reçoit de neuf : [statut, textes de p, textes de q]. */
async function edit(w, body) {
  const at = await mark(w); const r = await api.patch(`/posts/${w.postId}`, w.o._id, 'owner', body); await bank.wait(700);
  const [p, q] = [await rows(w.p), await rows(w.q)].map((x, i) => x.slice(at[i]));
  return { status: r.status, p: p.map((x) => x.body), q: q.map((x) => x.body), titles: p.map((x) => x.title), phone: [w.p, w.q].map((x) => mockPush.filter((m) => m.tokens.includes(x.token)).length) };
}

describe('garde', () => {
  test('a) candidat choisi, pas payé, « chez moi » → « chez le gardien » : UN avis, le lieu et le nouveau gain ; aucun e-mail', async () => {
    const w = await world({ chosen: true }); const r = await edit(w, CHEZ_LUI); console.log('GARDE', JSON.stringify(r));
    expect([r.status, r.p.length, r.titles, r.phone[0]]).toEqual([200, 1, ['La demande a changé'], 1]);
    expect(r.p[0].replace(/\s/g, ' ')).toMatch(/^Paul a modifié la demande\. Nouveau lieu : chez toi · tu touches maintenant 40(,00)? €\. Vérifie ton prix\.$/);
    expect((await A(w.a)).pricing.netPayout).toBe(40);
    // L'autre candidat, en attente, garde son avis habituel : un seul.
    expect(r.q).toHaveLength(1); expect(r.q[0]).toMatch(/Garde multi-jours · chez toi/); expect(MAILS.filter((m) => /Nouveau lieu/.test(JSON.stringify(m)))).toEqual([]);
  });
  test('a) dans l\'autre sens, en anglais ; l\'écran court n\'envoie que l\'ancien champ', async () => {
    const w = await world({ chosen: true, lang: 'en', place: CHEZ_LUI }); const r = await edit(w, { houseSittingVenue: 'owners_home' });
    expect(r.p).toEqual([expect.stringMatching(/^Paul changed the request\. New location: at the owner's home · you now earn €60(\.00)?\. Check your price\.$/)]);
  });
  test('a) un prestataire qui n\'a pas postulé ne reçoit rien', async () => {
    const w = await world({ chosen: true }); const other = await bank.provider('sitter', 'EUR', RATES); const before = (await rows(other)).length; await edit(w, CHEZ_LUI); expect((await rows(other)).length).toBe(before);
  });
  test('c) dates ET lieu dans la même modification : une seule notification, qui dit les deux', async () => {
    const w = await world({ chosen: true }); const r = await edit(w, { ...CHEZ_LUI, startDate: day(40), endDate: day(44), dateMode: 'exact' }); console.log('DATES + LIEU', JSON.stringify(r.p));
    expect([r.status, r.p.length, r.q.length, r.phone[0]]).toEqual([200, 1, 1, 1]); expect(r.p[0]).toMatch(/80/); expect(r.p[0]).toMatch(/Nouveau lieu : chez toi\./);
    const d = require('../src/utils/serviceDay650').postDisplayDates(await B.M.Post.findById(w.postId).lean()); expect(r.p[0].startsWith(require('../src/utils/requestAlertText612').formatDates(d.start, d.end, 'fr'))).toBe(true);
  });
  test('dates seules : l\'avis d\'avant, sans un mot sur le lieu', async () => {
    const w = await world({ chosen: true }); const r = await edit(w, { startDate: day(40), endDate: day(44), dateMode: 'exact' });
    expect([r.titles, r.p.length]).toEqual([['Les dates ont changé'], 1]); expect(r.p[0]).not.toMatch(/lieu|modifié/);
  });
  test('lieu ET nombre d\'animaux : une seule notification au candidat choisi', async () => {
    const w = await world({ chosen: true }); const r = await edit(w, { ...CHEZ_LUI, animalCount: 2, animalTypes: ['dog', 'dog'] }); console.log('ANIMAUX + LIEU', JSON.stringify(r.p));
    expect(r.p).toHaveLength(1); expect(r.p[0]).toMatch(/chez toi/);
  });
  test('e) même lieu renvoyé (les deux champs, puis l\'ancien seul sur une demande où il était vide) : rien', async () => {
    const w = await world({ chosen: true }); expect(await edit(w, { ...CHEZ_MOI, notes: 'Il dort' })).toMatchObject({ status: 200, p: [], q: [], phone: [0, 0] });
    await B.M.Post.updateOne({ _id: w.postId }, { $set: { houseSittingVenue: null } });
    expect(await edit(w, { houseSittingVenue: 'owners_home' })).toMatchObject({ status: 200, p: [] });
  });
  test.each([['PENDING', 'PAYMENT_IN_PROGRESS'], ['payé', 'POST_PAID_LOCKED']])('d) paiement %s : 409 et aucune notification', async (st, code) => {
    const w = await world({ chosen: true }); const id = String((await A(w.a)).bookingId);
    const pi = must(await api.post(`/bookings/${id}/create-payment-intent`, w.o._id, 'owner'), 200).paymentIntentId; AWX.intents[pi].status = st === 'payé' ? 'SUCCEEDED' : st;
    if (st === 'payé') must(await api.post(`/bookings/${id}/confirm-payment/${pi}`, w.o._id, 'owner'), 200);
    await bank.wait(700); const at = await mark(w); const r = await api.patch(`/posts/${w.postId}`, w.o._id, 'owner', CHEZ_LUI); await bank.wait(600);
    expect([r.status, r.body.code]).toEqual([409, code]); expect([(await rows(w.p)).length, (await rows(w.q)).length]).toEqual(at);
  });
  test('l\'écriture sur la réservation échoue : aucun avis', async () => {
    const w = await world({ chosen: true }); const spy = jest.spyOn(require('../src/services/priceOffer2211'), 'underPaymentLock663').mockResolvedValue({ ok: false, code: 'X' });
    const r = await edit(w, CHEZ_LUI); spy.mockRestore(); expect([r.status, r.p]).toEqual([200, []]);
  });
});

describe('balade', () => {
  test('f) point de rendez-vous corrigé : en attente et choisi prévenus une fois ; l\'adresse n\'est JAMAIS écrite, le prix n\'est pas annoncé changé', async () => {
    const w = await world({ walk: true, chosen: true }); const r = await edit(w, NORD); console.log('BALADE', JSON.stringify(r));
    const text = 'Paul a modifié la demande. Le point de rendez-vous a changé.'; expect(r).toMatchObject({ status: 200, p: [text], q: [text], phone: [1, 1] });
    expect(JSON.stringify(await rows(w.p)) + JSON.stringify(mockPush)).not.toMatch(/Monceau/);
  });
  test.each([['point → domicile', PARC, { serviceLocation: 'pickup' }, 'prise en charge chez le propriétaire'], ['domicile → point', { serviceLocation: 'pickup' }, PARC, 'point de rendez-vous']])('f) %s : une fois chacun', async (_n, avant, apres, mot) => {
    const w = await world({ walk: true, chosen: true, place: avant }); const r = await edit(w, apres); const text = `Paul a modifié la demande. Nouveau lieu : ${mot}.`; expect([r.p, r.q]).toEqual([[text], [text]]);
  });
  test('personne de choisi : les deux candidats en attente, une fois chacun ; refusé ou archivé : rien', async () => {
    const w = await world({ walk: true }); let r = await edit(w, NORD); expect([r.p.length, r.q.length]).toEqual([1, 1]);
    await B.M.Application.updateOne({ _id: w.a }, { $set: { status: 'rejected' } }); await B.M.Application.updateOne({ _id: w.b }, { $set: { archivedAt: new Date() } }); r = await edit(w, PARC); expect([r.p, r.q]).toEqual([[], []]);
  });
  test('lieu ET durée : le nouveau gain est dit, toujours un seul avis', async () => {
    const w = await world({ walk: true, chosen: true }); await B.M.Walker.updateMany({ _id: { $in: [w.p._id, w.q._id] } }, { $set: { walkRates: [...WALK.walkRates, { durationMinutes: 60, basePrice: 20, currency: 'EUR', enabled: true }] } });
    const r = await edit(w, { serviceLocation: 'pickup', walkDurationMinutes: 60 }); console.log('DURÉE + LIEU', JSON.stringify(r)); expect([r.p.length, r.q.length]).toEqual([1, 1]);
    for (const x of [[w.a, r.p[0]], [w.b, r.q[0]]]) { const net = (await A(x[0])).pricing.netPayout; expect(net === 12 ? !/touches/.test(x[1]) : x[1].includes(String(net))).toBe(true); }
  });
  test('dates ET lieu : une seule notification chacun, qui dit les deux', async () => {
    const w = await world({ walk: true, chosen: true }); const r = await edit(w, { ...NORD, startDate: day(41), endDate: day(41), dateMode: 'exact' }); console.log('BALADE DATES + LIEU', JSON.stringify([r.p, r.q]));
    expect([r.p.length, r.q.length]).toEqual([1, 1]); for (const t of [r.p[0], r.q[0]]) expect(t).toMatch(/12.*Le point de rendez-vous a changé\./);
  });
  test('e) même point renvoyé, ou lieu jamais précisé puis renvoyé « à domicile » : rien', async () => {
    const w = await world({ walk: true, chosen: true }); expect(await edit(w, { ...PARC, notes: 'Il tire' })).toMatchObject({ p: [], q: [] });
    await B.M.Post.updateOne({ _id: w.postId }, { $set: { serviceLocation: 'at_owner', meetingPoint: '' } }); expect(await edit(w, { serviceLocation: 'pickup' })).toMatchObject({ p: [], q: [] });
  });
});

describe('g) ce qui fait taire l\'avis', () => {
  test('DATES_NOTIFY_667=off', async () => { const w = await world({ walk: true, chosen: true }); process.env.DATES_NOTIFY_667 = 'off'; expect(await edit(w, NORD)).toMatchObject({ status: 200, p: [], q: [] }); });
  test('demande masquée : le candidat en attente ne reçoit rien ; le choisi, dont la réservation tient, est prévenu (règle du 29/12)', async () => {
    const w = await world({ walk: true, chosen: true }); await B.M.Post.updateOne({ _id: w.postId }, { $set: { hidden: true } }); const r = await edit(w, NORD); expect([r.status, r.p.length, r.q.length]).toEqual([200, 1, 0]);
  });
  test.each(['banned', 'suspended'])('compte du candidat %s : rien', async (status) => {
    const w = await world({ chosen: true }); await B.M.Sitter.updateOne({ _id: w.p._id }, { $set: { status } }); expect((await edit(w, CHEZ_LUI)).p).toEqual([]);
  });
  test('propriétaire = téléphone de test : rien chez une vraie personne', async () => {
    const w = await world({ walk: true, chosen: true }); const robot = require('../src/utils/robot1912'); const spy = jest.spyOn(robot, 'mutedForReal').mockImplementation(async ({ data }) => !!(data && data.placeChanged677));
    const r = await edit(w, NORD); const seen = spy.mock.calls.filter((c) => c[0].data && c[0].data.placeChanged677).length; spy.mockRestore(); expect([r.p, r.q, seen]).toEqual([[], [], 2]);
  });
  test('correction faite par l\'admin : rien (règle du 16/12)', async () => {
    const w = await world({ walk: true, chosen: true }); const at = await mark(w); let code = 200;
    const res = { status(c) { code = c; return this; }, json() { return this; } };
    await require('../src/controllers/postController').updatePost({ params: { id: w.postId }, body: NORD, query: {}, headers: {}, get: () => undefined, user: { id: String(w.o._id), role: 'owner' }, adminFix1612: true }, res); await bank.wait(600);
    expect([code, (await B.M.Post.findById(w.postId).lean()).meetingPoint, (await A(w.b)).meetingPoint]).toEqual([200, NORD.meetingPoint, NORD.meetingPoint]); expect([(await rows(w.p)).length, (await rows(w.q)).length]).toEqual(at);
  });
});

test('b) les 9 langues : le mot du lieu du contrat, le gain, aucun trou', () => {
  const yours = ['chez toi', 'at your home', 'en tu casa', 'bei dir zu Hause', 'a casa tua', 'em tua casa', 'u ciebie w domu', '내 집', '自宅'];
  const owner = ['chez le propriétaire', "at the owner's home", 'en casa del dueño', 'beim Tierhalter', 'a casa del proprietario', 'em casa do dono', 'u właściciela', '반려인 집', '飼い主の自宅'];
  const sit = { serviceTypes: ['house_sitting'], placeChosen667: true }; const walk = { serviceTypes: ['dog_walking'] }; const all = [];
  LANGS.forEach((lang, i) => {
    const t = (post, extra = {}) => dates667.textFor({ lang, post, net: 40, currency: 'EUR', datesChanged: false, ownerName: 'Paul', place: { netMoved: true }, ...extra });
    const x = [t({ ...sit, serviceLocation: 'at_sitter' }), t({ ...sit, serviceLocation: 'at_owner' }), t({ ...walk, serviceLocation: 'pickup' }, { place: {} }), t({ ...walk, serviceLocation: 'meeting_point', meetingPoint: '3 rue Secrète' }, { place: {} }), t({ ...sit, serviceLocation: 'both' }), t({ ...walk, serviceLocation: 'meeting_point', meetingPoint: '3 rue Secrète' }, { place: { point: true } }), t({ ...sit, serviceLocation: 'at_sitter' }, { place: { netMoved: true, deal: true } })];
    expect(x[0].body).toContain(yours[i]); expect(x[1].body).toContain(owner[i]); expect(x[0].body).toMatch(/40/);
    for (const y of x) { expect(y.title).toBeTruthy(); expect(y.body).toContain('Paul'); expect(y.body).not.toMatch(/undefined|null|\{|Secrète| {2}|\.\./); all.push(y.body); }
    expect(t({ ...sit, serviceLocation: 'at_sitter' }, { ownerName: '' }).body).not.toMatch(/^ |undefined/); console.log(lang, x.map((y) => y.body).join('\n   '));
  });
  expect(new Set(all).size).toBe(63);
});

test('h) GET /admin/posts : les champs du lieu et l\'état sont ajoutés, les anciens sont identiques', async () => {
  const w = await world({ chosen: true }); const all = async () => must(await api.get('/admin/posts?limit=100', 'admin'), 200).posts;
  const row = async (id) => (await all()).find((x) => x.id === id);
  const r = await row(w.postId); console.log('ADMIN', JSON.stringify(Object.keys(r)), r.requestState);
  expect(r).toMatchObject({ houseSittingVenue: 'owners_home', serviceLocation: 'at_owner', placeChosen667: true, meetingPoint: '' });
  const OLD = ['id', 'postType', 'body', 'notes', 'serviceTypes', 'serviceLocation', 'startDate', 'endDate', 'dateMode', 'visitsPerDay', 'postalCode', 'city', 'owner', 'hidden', 'bannedAt', 'moderationNote', 'createdAt'];
  const p = await B.M.Post.findById(w.postId).lean(); for (const k of OLD.filter((x) => x !== 'bannedAt')) expect(r).toHaveProperty(k);
  expect([r.id, r.body, r.startDate, r.city, r.hidden, r.owner.id, r.dateMode]).toEqual([String(p._id), p.body, p.startDate.toISOString(), p.location.city, false, String(w.o._id), 'exact']);
  const o = await bank.owner('EUR'); const id = await bank.publish(o, { serviceTypes: ['dog_walking'], walkDurationMinutes: 30, dateMode: 'exact', startDate: day(40), endDate: day(40), ...PARC });
  expect(await row(id)).toMatchObject({ meetingPoint: 'Parc Monceau', requestState: 'open' });
  await B.M.Post.updateOne({ _id: id }, { $set: { 'reservedBy.bookingId': (await A(w.a)).bookingId } }); expect((await row(id)).requestState).toBe('reserved');
  await B.M.Post.updateOne({ _id: id }, { $set: { status: 'closed', closedAt: new Date() } }); expect((await row(id)).requestState).toBe('closed');
  // Ce que BOB veut compter : les deux champs qui se contredisent.
  await B.M.Post.updateOne({ _id: w.postId }, { $set: { houseSittingVenue: 'sitters_home' } }); expect((await all()).filter((x) => x.serviceLocation === 'at_owner' && x.houseSittingVenue === 'sitters_home').map((x) => x.id)).toEqual([w.postId]);
});

// Garde EN ATTENTE, prix recalculé : l'avis d'avant (« passée en … · chez toi ») et lui seul. GARDERIE, prix inchangé : l'avis
// du lieu, sans gain. Toujours UN seul avis, jamais une clé de service.
const OLD_ONE = /^La demande est passée en [^_]+ · chez toi : /;
test.each([['house_sitting', 40, OLD_ONE], ['pet_sitting', 40, OLD_ONE], ['pet_sitting', 42, OLD_ONE], ['day_care', 40, null], ['day_care', 42, null]])('%s jusqu\'au jour %s, candidats EN ATTENTE : un seul avis', async (type, end, old) => {
  const w = await world({ post: { serviceTypes: [type], startDate: day(40), endDate: day(end) } }); const r = await edit(w, CHEZ_LUI);
  expect([r.status, r.p.length, r.q.length, r.phone]).toEqual([200, 1, 1, [1, 1]]);
  for (const t of [r.p[0], r.q[0]]) { if (old) expect(t).toMatch(old); else expect(t).toBe('Paul a modifié la demande. Nouveau lieu : chez toi.'); }
});
test('garderie, lieu ET dates (prix recalculé) : toujours un seul avis', async () => {
  const w = await world({ post: { serviceTypes: ['day_care'] } }); const r = await edit(w, { ...CHEZ_LUI, startDate: day(40), endDate: day(44), dateMode: 'exact' }); console.log('GARDERIE DATES', JSON.stringify(r.p)); expect([r.p.length, r.q.length]).toEqual([1, 1]);
});
test('le nom du service, 9 langues, toutes les clés acceptées : jamais une clé ; inconnue = « Garde » + un avertissement au journal', () => {
  const { serviceLabel } = require('../src/services/applicationRepricing620'); const render = require('../src/utils/requestAlertText612');
  const warn = jest.spyOn(require('../src/utils/logger'), 'warn').mockImplementation(() => {});
  const known = ['house_sitting', 'pet_sitting', 'day_care', 'dog_walking', 'home_visit', 'overnight_stay', 'daycare', 'day care', 'boarding', 'overnight', 'sitting', 'walking', 'walk', 'dog walking', 'pet sitting', 'house sitting', 'housesitting', 'drop_in', 'drop_in_visit', 'pet_visit', 'visit', 'visits'];
  const unknown = ['long_stay', 'garderie', 'overnight_boarding', 'truc_bidule', '', null];
  const tpl = Object.fromEntries(LANGS.map((l) => [l, require(`../src/locales/${l}/notifications.json`)]));
  const TEMPLATES = ['application_service_repriced', 'application_service_changed', 'application_service_repriced_owner', 'application_rate_added', 'application_rate_added_owner'];
  const KEYS = new RegExp([...known, ...unknown].filter((k) => k && /_/.test(k)).join('|'));
  for (const l of LANGS) for (const k of [...known, ...unknown]) {
    const name = serviceLabel(k, l); expect(name).toBeTruthy(); expect(name).not.toMatch(/_|undefined/); expect(known.includes(name) && !/ /.test(name)).toBe(false);
    for (const t of TEMPLATES) { const row = tpl[l][t]; expect(row).toBeTruthy(); for (const f of ['title', 'body', 'emailSubject']) expect(String(row[f]).replace(/\{\{service\}\}/g, name)).not.toMatch(KEYS); }
  }
  expect(warn).toHaveBeenCalledTimes(LANGS.length * unknown.length); warn.mockRestore();
  for (const l of LANGS) { expect(serviceLabel('pet_sitting', l)).toBe(render.SERVICE_NAMES.pet_sitting[l]); expect(serviceLabel('walk', l)).toBe(serviceLabel('dog_walking', l)); }
  const cat = jest.spyOn(require('../src/services/serviceCatalogService'), 'getServices620').mockImplementation(() => { throw new Error('panne'); });
  expect(['dog_walking', 'home_visit', 'house_sitting'].map((k) => serviceLabel(k, 'fr'))).toEqual(['Promenade de chien', 'Visite à domicile', 'Garde']); cat.mockRestore();
});
// ───────── après le contrôle de ZOE ─────────
test('prix convenu, candidat EN ATTENTE, lieu changé : un avis, qui dit que l\'accord tombe ; une simple proposition : rien sur un « prix convenu »', async () => {
  const fx = require('../src/services/priceOffer2211');
  for (const agreed of [true, false]) {
    const w = await world(); must(await api.post(`/applications/${w.a}/price-offer`, w.o._id, 'owner', { amount: 60 }), [200, 201]); await fx.effects(); if (agreed) { must(await api.post(`/applications/${w.a}/price-offer/answer`, w.p._id, 'sitter', { answer: 'accept' }), 200); await fx.effects(); } await bank.wait(300);
    const r = await edit(w, CHEZ_LUI); console.log('ACCORD', agreed, JSON.stringify(r.p)); expect(r.p).toHaveLength(1); expect(/Le prix convenu valait pour l'ancien lieu\./.test(r.p[0])).toBe(agreed); expect(r.q[0]).toMatch(OLD_ONE);
  }
});
test('garde chez le propriétaire → visite, lieu réel inchangé : le candidat choisi lit le service et son net, sans e-mail', async () => {
  const w = await world({ chosen: true }); await B.M.Sitter.updateMany({ _id: { $in: [w.p._id, w.q._id] } }, { $set: { visitRate: 15, visitDurationMinutes: 30 } }); MAILS.length = 0; const r = await edit(w, { serviceTypes: ['home_visit'], visitsPerDay: 1 });
  expect(r.p).toHaveLength(1); expect(r.p[0]).toMatch(/^La demande est passée en Visite à domicile : .*45/); expect(r.p[0]).not.toMatch(/de nouveau/); const mail = (await B.M.Sitter.findById(w.p._id).lean()).email; expect(MAILS.filter((m) => m.to === mail)).toEqual([]);
});
test('choix rendu (plus aucun tarif) : jamais « Nouveau lieu », une fois ; compte fermé ou interrupteur coupé : rien', async () => {
  const body = { serviceTypes: ['dog_walking'], walkDurationMinutes: 30, serviceLocation: 'pickup' };
  let w = await world({ chosen: true }); let r = await edit(w, body); const ASK = 'La demande est passée en Promenade de chien : ajoute ton tarif par balade pour rester candidat'; const mail = (await B.M.Sitter.findById(w.p._id).lean()).email;
  expect([r.p, r.q, r.titles, r.phone, (await A(w.a)).status]).toEqual([[`${ASK}. Le propriétaire devra te choisir de nouveau.`], [ASK], ['La demande a changé de service'], [1, 1], 'pending']); expect(MAILS.filter((m) => m.to === mail)).toEqual([]);
  w = await world({ chosen: true }); await B.M.Sitter.updateOne({ _id: w.p._id }, { $set: { status: 'banned' } }); expect((await edit(w, body)).p).toEqual([]);
  w = await world({ chosen: true }); process.env.DATES_NOTIFY_667 = 'off'; r = await edit(w, body); expect(r.p).toEqual([]);
});
test('choix rendu, 9 langues : la phrase est à la fin, le mot du propriétaire est celui du contrat, aucun trou', () => {
  const { releasedText, CHOOSE_AGAIN, serviceLabel } = require('../src/services/applicationRepricing620'); const word = { fr: 'propriétaire', en: 'owner', es: 'dueño', de: 'Tierhalter', it: 'proprietario', pt: 'dono', pl: 'łaściciel', ko: '반려인', ja: '飼い主' }; let long = [0];
  const { placeForProvider677 } = require('../src/services/applicationRepricing620');
  for (const l of LANGS) for (const s of ['dog_walking', 'home_visit', 'day_care', 'house_sitting']) for (const at of ['at_owner', 'at_sitter']) for (const [t, d] of [['application_service_changed', { unitLabel: 'X par balade' }], ['application_service_repriced', { total: '1 234,00 €' }]]) {
    const service = [serviceLabel(s, l), placeForProvider677({ serviceTypes: [s], serviceLocation: at, placeChosen667: true }, l)].filter(Boolean).join(' · '); const x = releasedText(t, l, { service, ...d });
    const plain = require(`../src/locales/${l}/notifications.json`)[t].body.replace(/\{\{(\w+)\}\}/g, (_, k) => ({ service, ...d }[k])); expect(plain).not.toMatch(/[.。]$/); expect(x.reminderBody).toBe(`${plain}${l === 'ja' ? '。' : '. '}${CHOOSE_AGAIN[l]}`); // l'avis finit sans point : il est ajouté expect(x.reminderTitle).toBe(require(`../src/locales/${l}/notifications.json`)[t].title); expect(x.reminderBody.endsWith(CHOOSE_AGAIN[l])).toBe(true); expect(CHOOSE_AGAIN[l]).toContain(word[l]); expect(x.reminderBody).not.toMatch(/\{|undefined|\.\.|。。| {2}/);
  }
  for (const l of LANGS) { const u = { fr: 'par balade', en: 'per walk', es: 'por paseo', de: 'pro Spaziergang', it: 'a passeggiata', pt: 'por passeio', ko: '산책당', ja: '散歩ごと', pl: 'za spacer' }[l]; const b = releasedText('application_service_changed', l, { service: serviceLabel('dog_walking', l), unitLabel: u }).reminderBody; console.log('RENDU', l, b.length, b); if (b.length > long[0]) long = [b.length, l]; } console.log('PLUS LONG', JSON.stringify(long));
});
test('les alertes : une visite reçue « drop_in » ou « visits » dit la visite ; titre italien « Custodia »', () => {
  const t = require('../src/utils/requestAlertText612');
  for (const l of LANGS) for (const k of ['drop_in', 'visits', 'visit', 'pet_visit', 'drop_in_visit']) expect(t.enrichRequestAlertData({ serviceType: k, city: 'Roma' }, l).serviceName).toBe(t.SERVICE_NAMES.home_visit[l]);
  expect(t.enrichRequestAlertData({ serviceType: 'house_sitting', city: 'Roma' }, 'it').nearTitle663).toBe('Custodia vicino a te'); expect(['constructor', '__proto__', 'toString'].map(t.serviceKey)).toEqual(['', '', '']);
});
test('garderie, candidat CHOISI : prévenu du lieu, sans parler d\'un prix qui n\'a pas bougé', async () => {
  const w = await world({ chosen: true, post: { serviceTypes: ['day_care'] } }); expect((await edit(w, CHEZ_LUI)).p).toEqual(['Paul a modifié la demande. Nouveau lieu : chez toi.']);
});
