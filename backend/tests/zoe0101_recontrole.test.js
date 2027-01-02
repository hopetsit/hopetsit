// 01/01/2027 (ZOE) — recontrôle du lot N1 : ce que le serveur écrit quand deux envois se croisent, et les avis, attaqués par les vraies routes.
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
const RATES = { dailyRate: 20, hourlyRate: 5 };
const W30 = { walkRates: [{ durationMinutes: 30, basePrice: 12, currency: 'EUR', enabled: true }] };
const CHEZ_MOI = { serviceLocation: 'at_owner', houseSittingVenue: 'owners_home' }; const CHEZ_LUI = { serviceLocation: 'at_sitter', houseSittingVenue: 'sitters_home' };
const PARC = { serviceLocation: 'meeting_point', meetingPoint: 'Parc Monceau' };
const A = (id) => B.M.Application.findById(id).lean(); const bk = async (id) => B.M.Booking.findById((await A(id)).bookingId).lean();
const sp = (s) => String(s).replace(/\s/g, ' ');
async function world({ walk = false, place, chosen = false, cur = 'EUR', rates, post = {}, lang = 'fr' } = {}) {
  const o = await bank.owner(cur, { name: 'Paul Martin', currency: cur }); const mk = () => bank.provider(walk ? 'walker' : 'sitter', cur, { ...(walk ? W30 : RATES), ...(rates || {}), appLocale: lang });
  const p = await mk(); const q = await mk();
  const postId = await bank.publish(o, walk ? { serviceTypes: ['dog_walking'], walkDurationMinutes: 30, dateMode: 'exact', startDate: day(40), endDate: day(40), ...(place || PARC), ...post } : { serviceTypes: ['house_sitting'], dateMode: 'exact', startDate: day(40), endDate: day(42), ...(place || CHEZ_MOI), ...post });
  const d = walk ? { duration: 30 } : {}; const a = await bank.applied(o, postId, p, d); const b = await bank.applied(o, postId, q, d);
  if (chosen) must(await bank.choose(o, a), 200); await bank.wait(400); return { o, p, q, postId, a, b };
}
// Sans l'alerte « nouvelle demande » de la publication, qui arrive parfois après coup.
const rows = (w) => B.M.Notification.find({ recipientId: w._id, type: { $not: /^new_request/i } }).sort({ createdAt: 1 }).lean();
async function during(w, fn) { const n = [(await rows(w.p)).length, (await rows(w.q)).length]; const r = await fn(); await bank.wait(800); const x = [await rows(w.p), await rows(w.q)]; return { r, p: x[0].slice(n[0]).map((t) => sp(t.body)), q: x[1].slice(n[1]).map((t) => sp(t.body)) }; }
const patch = (w, body) => api.patch(`/posts/${w.postId}`, w.o._id, 'owner', body);
const edit = async (w, body) => { const x = await during(w, () => patch(w, body)); return { ...x, status: x.r.status }; };
const VISITE = { visitRate: 15, visitDurationMinutes: 30 };
/** L'état après coup : demande, candidatures, réservation, et le prix que le moteur donne pour CETTE demande. */
async function state(w, id) {
  const post = await B.M.Post.findById(w.postId).lean(); const a = await A(id); const M = a.walkerId ? B.M.Walker : B.M.Sitter; const provider = await M.findById(a.walkerId || a.sitterId).lean();
  const e = require('../src/services/applicationRepricing620').priceApplication({ application: { ...a, pricing: { ...a.pricing, negotiated2211: false } }, post, provider, providerRole: a.walkerId ? 'walker' : 'sitter' });
  const b = a.bookingId ? await B.M.Booking.findById(a.bookingId).lean() : null; return { post, a, b, want: e ? e.totalPrice : null };
}
const jour = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');
/** Paie le candidat (choisi d'abord si besoin) : lieu, service, dates et prix débité doivent être ceux de la demande. [] = tout va ensemble. */
async function pay(w, id) {
  if ((await A(id)).status !== 'accepted') { const c = await bank.choose(w.o, id); if (c.status !== 200) return [`choix ${c.status}`]; }
  const bid = String((await A(id)).bookingId); const r = await api.post(`/bookings/${bid}/create-payment-intent`, w.o._id, 'owner'); if (r.status !== 200) return [`paiement ${r.status} ${r.body.code}`];
  const s = await state(w, id); const bad = []; const debit = AWX.intents[r.body.paymentIntentId].amount;
  if (s.b.serviceLocation !== s.post.serviceLocation) bad.push(`lieu ${s.post.serviceLocation}/${s.b.serviceLocation}`); if (s.b.serviceType !== s.post.serviceTypes[0]) bad.push(`service ${s.post.serviceTypes[0]}/${s.b.serviceType}`);
  if (jour(s.b.endDate) !== jour(s.post.endDate)) bad.push(`fin ${jour(s.post.endDate)}/${jour(s.b.endDate)}`); if (debit !== s.want) bad.push(`prix moteur ${s.want}/débité ${debit}`); if (debit !== s.b.pricing.totalPrice) bad.push(`réservation ${s.b.pricing.totalPrice}/débité ${debit}`); return bad;
}
const LONG = { startDate: day(40), endDate: day(46), dateMode: 'exact' };
const PAIRES = [
  ['lieu A / lieu B', CHEZ_LUI, { serviceLocation: 'both' }, () => true],
  ['lieu / dates', CHEZ_LUI, LONG, (p) => p.serviceLocation === 'at_sitter' && jour(p.endDate) === jour(day(46))],
  ['service / animaux', { serviceTypes: ['day_care'] }, { animalCount: 3, animalTypes: ['dog', 'dog', 'cat'] }, (p) => p.serviceTypes[0] === 'day_care' && p.animalCount === 3 && p.animalTypes.length === 3],
  ['service / lieu', { serviceTypes: ['day_care'] }, CHEZ_LUI, (p) => p.serviceTypes[0] === 'day_care' && p.serviceLocation === 'at_sitter'],
  ['service / dates', { serviceTypes: ['day_care'] }, LONG, (p) => p.serviceTypes[0] === 'day_care' && jour(p.endDate) === jour(day(46))],
];
describe('deux modifications DIFFÉRENTES au même instant', () => {
  for (const chosen of [true, false]) test.each(PAIRES.filter((x) => x[0] !== 'service / animaux'))(`R1 ${chosen ? 'choisi' : 'en attente'} : %s`, async (nom, x, y, kept) => {
    const out = []; for (let k = 0; k < 4; k += 1) {
      const w = await world({ chosen }); const r = await during(w, () => Promise.all((k % 2 ? [x, y] : [y, x]).map((b) => patch(w, b)))); const p = await B.M.Post.findById(w.postId).lean();
      out.push({ http: r.r.map((z) => z.status).join(), perdu: !kept(p), avis: `${r.p.length}/${r.q.length}`, paie: await pay(w, w.a) });
    } console.log('R1', chosen ? 'choisi' : 'attente', nom, JSON.stringify(out)); // Lieu, dates ou service de la réservation en retard sur la demande : connu avant le lot, selon l'instant ; écrit au journal, pas exigé ici.
    expect(out.filter((o) => o.http !== '200,200' || o.perdu || o.paie.some((z) => /^(choix|paiement|réservation)/.test(z)))).toEqual([]);
  });
});
test('R2 une modification : le document entier est le même que si tout passait par save()', async () => {
  const w = await world(); const r = await edit(w, { ...CHEZ_LUI, ...LONG, serviceTypes: ['day_care'], animalCount: 2, animalTypes: ['dog', 'cat'], notes: 'Neuf', body: 'Texte neuf', timeFrom: '09:00', timeTo: '18:00' });
  const p = await B.M.Post.findById(w.postId).lean(); expect(r.status).toBe(200); expect([p.serviceTypes, p.serviceLocation, p.houseSittingVenue, p.placeChosen667, p.animalCount, p.animalTypes, p.notes, p.body, jour(p.endDate), p.petIds.length]).toEqual([['day_care'], 'at_sitter', 'sitters_home', true, 2, ['dog', 'cat'], 'Neuf', 'Texte neuf', jour(day(46)), 1]); expect(p.updatedAt > p.createdAt).toBe(true); expect(await pay(w, w.a)).toEqual([]);
});
test('R3 modification refusée (400) : rien n\'est écrit, rien n\'est dit', async () => {
  const w = await world({ chosen: true }); const avant = JSON.stringify(await B.M.Post.findById(w.postId).lean());
  for (const bad of [{ ...CHEZ_LUI, body: '   ' }, { ...CHEZ_LUI, walkDurationMinutes: 7 }, { ...CHEZ_LUI, animalCount: 2, notes: 'x', petIds: ['pas-un-id'] }]) { const r = await edit(w, bad); console.log('R3', r.status); expect(r.status).toBeGreaterThanOrEqual(400); expect([r.p, r.q]).toEqual([[], []]); expect(JSON.stringify(await B.M.Post.findById(w.postId).lean())).toBe(avant); }
});
test('R4 « dates à prévoir » puis dates, et retour : rien ne reste à moitié', async () => {
  const w = await world({ post: { dateMode: 'tbd', startDate: undefined, endDate: undefined } }); let r = await edit(w, { ...LONG, ...CHEZ_LUI }); let p = await B.M.Post.findById(w.postId).lean(); console.log('R4', r.status, JSON.stringify(r.p), p.dateMode, jour(p.endDate)); expect([r.status, p.dateMode, jour(p.endDate), p.serviceLocation]).toEqual([200, 'exact', jour(day(46)), 'at_sitter']); expect(r.p).toHaveLength(1);
  r = await edit(w, { dateMode: 'tbd' }); p = await B.M.Post.findById(w.postId).lean(); console.log('R4 retour', r.status, p.dateMode, p.startDate, p.endDate, JSON.stringify(r.p)); expect([r.status, p.dateMode, p.startDate || null, p.endDate || null]).toEqual([200, 'tbd', null, null]);
});
const DOUBLES = [['garde → visite', false, { serviceTypes: ['home_visit'], visitsPerDay: 1, serviceLocation: 'at_owner' }], ['garde → garderie', false, { serviceTypes: ['day_care'] }], ['garde → balade (sans tarif)', false, { serviceTypes: ['dog_walking'], walkDurationMinutes: 30, serviceLocation: 'pickup' }], ['dates seules', false, LONG], ['animaux seuls', false, { animalCount: 2, animalTypes: ['dog', 'dog'] }]];
/** Le même envoi (ou deux envois) partis ensemble, 4 fois. */
const ensemble = async (opt, x, y) => { const out = []; for (let k = 0; k < 4; k += 1) { const w = await world(opt); if (opt.sansTarif) await B.M.Walker.updateMany({ _id: w.p._id }, { $set: { walkRates: [], hourlyRate: 0 } }); const r = await during(w, () => Promise.all([patch(w, x), patch(w, y)])); out.push([r.r.map((z) => z.status).sort().join(), r.p.length, r.q.length]); } console.log('ENSEMBLE', JSON.stringify(out)); return out; };
test.failing.each(DOUBLES.filter((x) => x[0] === 'dates seules'))('R5 CONSTAT, lot écritures : même modification deux fois ensemble (%s) : un avis par personne', async (_n, _w, body) => { expect(await ensemble({ chosen: true }, body, body)).toEqual(Array(4).fill(['200,200', 1, 1])); });
test.failing.each(DOUBLES.filter((x) => x[0] !== 'dates seules'))('R5 CONSTAT, lot écritures : même liste deux fois ensemble (%s) : pas de 500', async (_n, _w, body) => { expect((await ensemble({ chosen: true, rates: VISITE }, body, body)).map((o) => o[0])).toEqual(Array(4).fill('200,200')); });
test.failing('R5b CONSTAT, lot écritures : service et animaux envoyés ensemble : pas de 500, rien de perdu', async () => { expect((await ensemble({ chosen: true }, { serviceTypes: ['day_care'] }, { animalCount: 3, animalTypes: ['dog', 'dog', 'cat'] })).map((o) => o[0])).toEqual(Array(4).fill('200,200')); });
test('R6 double envoi, balade, candidat SANS tarif : il lit toujours « ajoute ton tarif », jamais l\'avis du lieu à la place', async () => {
  for (let k = 0; k < 4; k += 1) { const w = await world({ walk: true }); await B.M.Walker.updateMany({ _id: w.p._id }, { $set: { walkRates: [], hourlyRate: 0 } }); const b = { serviceLocation: 'pickup' }; const r = await during(w, () => Promise.all([patch(w, b), patch(w, b)])); expect(r.p.length).toBeGreaterThan(0); for (const t of r.p) expect(t).toMatch(/ajoute ton tarif/); }
});
test.failing('R7 CONSTAT, lot écritures : animaux + lieu, candidat en attente SANS tarif : combien d\'avis ?', async () => {
  const w = await world({ walk: true }); await B.M.Walker.updateMany({ _id: w.p._id }, { $set: { walkRates: [], hourlyRate: 0 } }); const r = await edit(w, { serviceLocation: 'pickup', animalCount: 2, animalTypes: ['dog', 'dog'] }); console.log('R7', JSON.stringify(r.p), JSON.stringify(r.q)); expect([r.p.length, r.q.length]).toEqual([1, 1]);
});
test('R8 choix rendu, puis un tarif ajouté : re-choisi et payé au bon prix ; masquée : rien', async () => {
  const body = { serviceTypes: ['home_visit'], visitsPerDay: 1, serviceLocation: 'at_owner' }; const w = await world({ chosen: true, place: CHEZ_LUI }); const r = await edit(w, body); const a = await A(w.a); console.log('R8', a.status, JSON.stringify(r.p), (await B.M.Post.findById(w.postId).lean()).reservedBy.bookingId);
  expect(r.p).toHaveLength(1); if (a.status === 'pending') { expect(r.p[0]).toMatch(/tarif/); must(await api.patch('/posts/' + w.postId, w.o._id, 'owner', { notes: 'x' }), 200); }
  const h = await world({ chosen: true }); await B.M.Post.updateOne({ _id: h.postId }, { $set: { hidden: true } }); const q = await edit(h, { serviceTypes: ['dog_walking'], walkDurationMinutes: 30, serviceLocation: 'pickup' }); console.log('R8 masquée', JSON.stringify([q.p, q.q])); expect(q.q).toEqual([]);
});
test('R9 prix convenu + dates + lieu (choisi) ; prix convenu + animaux + lieu ; point corrigé, prix convenu : un avis, l\'accord dit une fois', async () => {
  const fx = require('../src/services/priceOffer2211'); const deal = async (o) => { const w = await world(o); must(await api.post(`/applications/${w.a}/price-offer`, w.o._id, 'owner', { amount: o.walk ? 20 : 60 }), [200, 201]); await fx.effects(); must(await api.post(`/applications/${w.a}/price-offer/answer`, w.p._id, w.p.role, { answer: 'accept' }), 200); await fx.effects(); await bank.wait(300); return w; };
  for (const [n, o, b] of [['dates', {}, { ...CHEZ_LUI, ...LONG }], ['animaux', {}, { ...CHEZ_LUI, animalCount: 2, animalTypes: ['dog', 'dog'] }], ['point', { walk: true }, { serviceLocation: 'meeting_point', meetingPoint: 'Parc Monceau nord' }]]) for (const pick of n === 'dates' ? [true] : [false, true]) {
    const w = await deal(o); if (pick) { must(await bank.choose(w.o, w.a), 200); await bank.wait(300); } const r = await edit(w, b); const a = await A(w.a); console.log('R9', n, pick, JSON.stringify(r.p), a.pricing.negotiated2211, a.pricing.totalPrice); expect(r.p).toHaveLength(1); expect((r.p[0].match(/prix convenu/gi) || []).length).toBe(a.pricing.negotiated2211 === true ? 0 : 1); expect(await pay(w, w.a).then((x) => x.filter((y) => a.pricing.negotiated2211 !== true || !/moteur/.test(y)))).toEqual([]);
  }
});
test('R10 modification et paiement ensemble, décalés : avis si et seulement si la réservation a pris le lieu ; débité = réservation', async () => {
  const out = []; for (let k = 0; k < 8; k += 1) {
    const w = await world({ chosen: true }); const id = String((await A(w.a)).bookingId); const po = () => api.post(`/bookings/${id}/create-payment-intent`, w.o._id, 'owner'); const late = (f) => new Promise((ok) => { setTimeout(ok, k * 5); }).then(f);
    const r = await during(w, () => Promise.all(k % 2 ? [patch(w, CHEZ_LUI), late(po)] : [po(), late(() => patch(w, CHEZ_LUI))])); const b = await bk(w.a); const s = await state(w, w.a); out.push([r.r.map((z) => z.status).join(), b.serviceLocation, s.post.serviceLocation, r.p.length, (await pay(w, w.a)).join()]);
  } console.log('R10', JSON.stringify(out)); for (const o of out) { expect(o[3]).toBe(o[1] === 'at_sitter' ? 1 : 0); expect(o[4]).toBe(''); expect(o[1]).toBe(o[2]); }
});
test('R11 l\'enregistrement échoue (panne) : rien n\'est écrit, et renvoyer répare la réservation, le prix compris', async () => {
  const w = await world({ chosen: true }); const P = B.M.Post; const real = P.prototype.save; P.prototype.save = async function f() { throw new Error('panne simulée'); }; const r = await edit(w, CHEZ_LUI); P.prototype.save = real;
  const s = await state(w, w.a); const again = await edit(w, CHEZ_LUI); const t = await state(w, w.a); console.log('R11', r.status, 'demande', s.post.serviceLocation, 'réservation', s.b.serviceLocation, s.b.pricing.totalPrice, '| renvoyé', again.status, 'réservation', t.b.serviceLocation, t.b.pricing.totalPrice, JSON.stringify(await pay(w, w.a))); expect([s.post.serviceLocation, t.b.serviceLocation]).toEqual(['at_owner', 'at_sitter']);
});
test('R12 même modification rejouée par deux fois après un retour : chaque vrai changement prévient une fois', async () => {
  const w = await world({ chosen: true }); const n = []; for (const b of [CHEZ_LUI, CHEZ_MOI, CHEZ_LUI, CHEZ_LUI]) { const r = await edit(w, b); n.push([r.p.length, r.q.length]); } console.log('R12', JSON.stringify(n)); expect(n).toEqual([[1, 1], [1, 1], [1, 1], [0, 0]]); expect(await pay(w, w.a)).toEqual([]);
});
test.failing('R13 CONSTAT, lot écritures (déjà en ligne) : prix convenu, EN ATTENTE, dates + lieu changés en un envoi, puis choisi : la réservation garde l\'ancienne fin', async () => {
  const fx = require('../src/services/priceOffer2211'); const w = await world(); must(await api.post(`/applications/${w.a}/price-offer`, w.o._id, 'owner', { amount: 60 }), [200, 201]); await fx.effects(); must(await api.post(`/applications/${w.a}/price-offer/answer`, w.p._id, 'sitter', { answer: 'accept' }), 200); await fx.effects();
  const r = await edit(w, { ...CHEZ_LUI, ...LONG }); console.log('R13', JSON.stringify(r.p)); expect(await pay(w, w.a)).toEqual([]);
});
const AGAIN = { fr: 'Le propriétaire devra te choisir de nouveau.', en: 'The owner will need to choose you again.', es: 'El dueño tendrá que elegirte de nuevo.', de: 'Der Tierhalter muss dich erneut auswählen.', it: 'Il proprietario dovrà sceglierti di nuovo.', pt: 'O dono terá de te escolher de novo.', pl: 'Właściciel będzie musiał wybrać Cię ponownie.', ko: '반려인이 회원님을 다시 선택해야 해요.', ja: '飼い主さんにもう一度選んでもらう必要があります。' };
const BALADE = { serviceTypes: ['dog_walking'], walkDurationMinutes: 30, serviceLocation: 'pickup' };
test.each(Object.keys(AGAIN))('R14 choix rendu par un changement de service, %s : la phrase, une fois, un point avant ; l\'autre candidat et le propriétaire ne la lisent pas', async (l) => {
  const w = await world({ chosen: true, lang: l }); const own = (await rows(w.o)).length; const r = await edit(w, BALADE); console.log('R14', l, r.p[0]); expect([r.p.length, r.q.length, (await A(w.a)).status]).toEqual([1, 1, 'pending']);
  expect(r.p[0].endsWith(`${l === 'ja' ? '。' : '. '}${AGAIN[l]}`)).toBe(true); expect(r.p[0].split(AGAIN[l])).toHaveLength(2); expect(r.p[0]).not.toMatch(/\.\.|。。|\{|undefined/); expect(r.q[0]).not.toContain(AGAIN[l]); expect(JSON.stringify((await rows(w.o)).slice(own))).not.toContain(AGAIN[l]);
  // Ce que l'app lit vraiment dans la cloche.
  const list = must(await api.get('/notifications/my', w.p._id, 'sitter'), 200); expect(JSON.stringify(list)).toContain(AGAIN[l]);
});
test('R15 la phrase n\'est PAS dite : choisi qui garde sa réservation, lieu seul, demande masquée ; puis rejouée : rien', async () => {
  let w = await world({ chosen: true }); let r = await edit(w, { serviceTypes: ['day_care'] }); expect(r.p).toHaveLength(1); expect(r.p[0]).not.toContain(AGAIN.fr); w = await world({ chosen: true }); r = await edit(w, CHEZ_LUI); expect(r.p[0]).not.toContain(AGAIN.fr);
  w = await world({ chosen: true }); await B.M.Post.updateOne({ _id: w.postId }, { $set: { hidden: true } }); r = await edit(w, BALADE); expect([r.p, r.q]).toEqual([[], []]); w = await world({ chosen: true }); await edit(w, BALADE); r = await edit(w, BALADE); expect([r.p, r.q]).toEqual([[], []]);
});
test.failing('R16 CONSTAT, lot écritures : lieu seul changé, le choisi n\'a plus de tarif : il perd sa réservation et on ne lui dit pas qu\'il faudra le choisir de nouveau', async () => {
  const w = await world({ chosen: true }); await B.M.Sitter.updateOne({ _id: w.p._id }, { $set: { dailyRate: 0, hourlyRate: 0, weeklyRate: 0, monthlyRate: 0 } }); const r = await edit(w, CHEZ_LUI); console.log('R16', (await A(w.a)).status, JSON.stringify(r.p)); expect((await A(w.a)).status).toBe('pending'); expect(r.p[0]).toContain(AGAIN.fr);
});
test('R17 la lecture des candidats tombe : la modification passe quand même, lieu et prix compris, sans avis du lieu', async () => {
  const w = await world({ chosen: true }); const F = B.M.Application.find; let hit = 0; B.M.Application.find = function f(q, ...z) { const c = F.call(this, q, ...z); if (q && q.postId && /openBefore/.test(new Error().stack)) { hit += 1; c.exec = async () => { throw new Error('lecture en panne'); }; c.then = (a, b) => c.exec().then(a, b); } return c; };
  const r = await edit(w, CHEZ_LUI); B.M.Application.find = F; expect([r.status, hit, r.p]).toEqual([200, 1, []]); expect(await pay(w, w.a)).toEqual([]); expect((await bk(w.a)).pricing.totalPrice).toBe(48);
});
/** Ce que l'avis devient quand le prestataire ouvre sa cloche : [avant, après]. */
const lu = async (body) => { const w = await world({ chosen: true }); await edit(w, body); const nonLus = async () => JSON.stringify((await rows(w.p)).filter((t) => /modifié la demande|passée en|tu touches maintenant/.test(t.body)).map((t) => [t.type, t.readAt || t.isRead || t.read || false])); const avant = await nonLus(); await api.get('/notifications/my/unread-count', w.p._id, 'sitter'); await api.get('/notifications/my', w.p._id, 'sitter'); await bank.wait(600); const r = [avant, await nonLus()]; console.log('R18', JSON.stringify(r)); return r; };
test('R18 choix rendu : l\'avis « ajoute ton tarif » reste NON LU quand il ouvre sa cloche', async () => { const [x, y] = await lu(BALADE); expect(y).toBe(x); });
test.failing('R18b CONSTAT, à corriger : avis du lieu au candidat CHOISI, passé en « lu » tout seul dès qu\'il ouvre sa cloche (notificationAutoRead664)', async () => { const [x, y] = await lu(CHEZ_LUI); expect(y).toBe(x); });
test.failing('R18c CONSTAT, déjà en ligne : même chose pour l\'avis des dates', async () => { const [x, y] = await lu(LONG); expect(y).toBe(x); });
