// ZOE (01/01/2027, build 676, lot I2) — choisir un candidat pour une garde FINIE est refusé (409 REQUEST_OFFLINE, rien
// n'est écrit) ; une garde commencée et pas finie se choisit comme avant. La règle pure (jour seul, fuseaux, sans date de
// fin), puis les vraies routes. Aucune date en dur pour les routes.
process.env.NODE_ENV = 'test'; process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x'); process.env.PAYMENT_PROVIDER = 'airwallex'; process.env.POSTAL_GEOCODE = 'off';
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
jest.mock('../src/services/airwallexService', () => require('./helpers667/simulations').airwallex(jest.requireActual('../src/services/airwallexService')));
jest.mock('../src/middleware/rateLimiters', () => require('./helpers667/simulations').limiters());
jest.mock('../src/middleware/auth', () => require('./helpers667/simulations').auth());
jest.mock('../src/services/emailService', () => require('./helpers667/simulations').email(jest.requireActual('../src/services/emailService')));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: async () => 'x', sendEachForMulticast: async (m) => ({ successCount: m.tokens.length, failureCount: 0, responses: [] }) }) }));
jest.mock('../src/sockets/emitter', () => require('./helpers667/simulations').emitter());
jest.mock('../src/services/contentModerationService', () => ({ rejectIfUnsafe: async () => null }));
jest.mock('../src/utils/geocodeCity', () => require('./helpers667/simulations').geocode());
const bank = require('./helpers667/banc'); const { B, PLACES, day, geo } = bank;
const { finishedStay676, requestOfflineMessage2912 } = require('../src/utils/hiddenLink2912');
jest.setTimeout(120000);

describe('la règle, sans base (instants choisis, horloge donnée)', () => {
  const at = (iso) => new Date(iso); const PARIS = geo(PLACES.EUR); const DALLAS = geo(PLACES.USD); const TOKYO = geo(PLACES.JPY);
  const days = (a, b, location) => ({ dayOnly: true, startDate: at(`${a}T00:00:00Z`), endDate: b ? at(`${b}T00:00:00Z`) : null, location });
  test.each([
    // jour seul : le dernier jour compte en entier, à l'heure du lieu
    ['Paris, dernier soir 23 h 30', days('2026-06-10', '2026-06-12', PARIS), '2026-06-12T21:30:00Z', false],
    ['Paris, lendemain 0 h 10', days('2026-06-10', '2026-06-12', PARIS), '2026-06-12T22:10:00Z', true],
    ['Dallas, dernier soir 23 h (déjà le lendemain en UTC)', days('2026-06-10', '2026-06-12', DALLAS), '2026-06-13T04:00:00Z', false],
    ['Dallas, lendemain 0 h 30', days('2026-06-10', '2026-06-12', DALLAS), '2026-06-13T05:30:00Z', true],
    ['Tokyo, dernier jour 23 h', days('2026-06-10', '2026-06-12', TOKYO), '2026-06-12T14:00:00Z', false],
    ['Tokyo, lendemain 0 h 30 (encore le dernier jour en UTC)', days('2026-06-10', '2026-06-12', TOKYO), '2026-06-12T15:30:00Z', true],
    ['lieu inconnu : passé partout dans le monde seulement', days('2026-06-10', '2026-06-12', null), '2026-06-13T11:59:00Z', false],
    ['lieu inconnu, le lendemain partout', days('2026-06-10', '2026-06-12', null), '2026-06-13T12:01:00Z', true],
    // sans date de fin : le jour de début
    ['sans date de fin, le jour même', days('2026-06-12', null, PARIS), '2026-06-12T20:00:00Z', false],
    ['sans date de fin, le lendemain', days('2026-06-12', null, PARIS), '2026-06-13T08:00:00Z', true],
    // commencée, pas finie
    ['commencée hier, finit demain', days('2026-06-11', '2026-06-13', PARIS), '2026-06-12T12:00:00Z', false],
    // vraie heure : l'instant de fin
    ['vraie heure, une minute avant la fin', { dayOnly: false, startDate: at('2026-06-10T08:00:00Z'), endDate: at('2026-06-12T16:00:00Z'), location: PARIS }, '2026-06-12T15:59:00Z', false],
    ['vraie heure, à la fin', { dayOnly: false, startDate: at('2026-06-10T08:00:00Z'), endDate: at('2026-06-12T16:00:00Z'), location: PARIS }, '2026-06-12T16:00:00Z', true],
    ['promenade à heure dite sans durée (fin = début) : toute la journée', { dayOnly: false, startDate: at('2026-06-12T08:00:00Z'), endDate: at('2026-06-12T08:00:00Z'), location: PARIS }, '2026-06-12T15:00:00Z', false],
    // ancienne demande : l'app ne dit pas si elle porte une heure ; jour local écrit ou déduit du lieu
    ['ancienne, Dallas 19 h le 12 = le 13 en UTC, soir du 12', { dayOnly: null, startDate: at('2026-06-11T00:30:00Z'), endDate: at('2026-06-13T00:30:00Z'), location: DALLAS }, '2026-06-13T04:30:00Z', false],
    ['ancienne, Dallas, le 13 au matin', { dayOnly: null, startDate: at('2026-06-11T00:30:00Z'), endDate: at('2026-06-13T00:30:00Z'), location: DALLAS }, '2026-06-13T14:00:00Z', true],
    ['jour local écrit : il fait foi', { dayOnly: null, endDay: '2026-06-12', startDate: at('2026-06-11T00:30:00Z'), endDate: at('2026-06-13T00:30:00Z'), location: null }, '2026-06-13T12:30:00Z', true],
    // aucune date
    ['aucune date', { startDate: null, endDate: null }, '2026-06-12T12:00:00Z', false],
    ['dates à prévoir, anciennes dates restées', { ...days('2026-01-01', '2026-01-02', PARIS), dateMode: 'tbd' }, '2026-06-12T12:00:00Z', false],
    ['dates illisibles', { startDate: 'bientôt', endDate: '' }, '2026-06-12T12:00:00Z', false],
  ])('%s', (_, stay, now, want) => { expect(finishedStay676(stay, at(now))).toBe(want); });
  test('japonais : « 応募者 », jamais « 候補者 »', () => { expect(requestOfflineMessage2912('ja')).toContain('応募者'); expect(JSON.stringify(require('../src/locales/ja/notifications.json'))).not.toContain('候補者'); });
});

describe('par les vraies routes', () => {
  beforeAll(bank.start, 180000); afterAll(bank.stop, 60000);
  const world = async (role, cur) => {
    const o = await bank.owner(cur, { currency: cur });
    const p = await bank.provider(role, cur, role === 'sitter' ? { dailyRate: 20 } : { walkRates: [{ durationMinutes: 30, basePrice: 12, currency: cur, enabled: true }] });
    const want = role === 'sitter' ? { serviceTypes: ['house_sitting'], houseSittingVenue: 'owners_home', startDate: day(40), endDate: day(42) }
      : { serviceTypes: ['dog_walking'], serviceLocation: 'pickup', walkDurationMinutes: 30, startDate: day(40), endDate: day(40) };
    const postId = await bank.publish(o, { ...want, dateMode: 'exact' });
    return { o, postId, appId: await bank.applied(o, postId, p, role === 'walker' ? { duration: 30 } : {}) };
  };
  /** Le temps passe : la demande ET la candidature glissent ensemble. */
  const shift = async (w, set) => { const s = { ...set }; for (const k of ['startDate', 'endDate']) if (s[k]) s[k] = new Date(s[k]); await B.M.Post.collection.updateOne({ _id: (await B.M.Post.findById(w.postId))._id }, { $set: s }); await B.M.Application.updateOne({ _id: w.appId }, { $set: { startDate: s.startDate, endDate: s.endDate, serviceDate: s.startDate, serviceDay: '', endDay: '' } }); };

  test.each([['sitter', 'EUR'], ['walker', 'EUR'], ['sitter', 'USD'], ['walker', 'JPY']])('garde finie (%s, %s) : refusée, aucune réservation ; refuser reste possible', async (role, cur) => {
    const w = await world(role, cur); await shift(w, { startDate: day(-4), endDate: day(-2), startDay: '', endDay: '', dayOnly: true });
    const r = await bank.choose(w.o, w.appId);
    expect([r.status, r.body.code, r.body.postId]).toEqual([409, 'REQUEST_OFFLINE', w.postId]); expect(r.body.error).toBeTruthy();
    const a = await bank.freshApp(w.appId); expect([a.status, a.bookingId || null]).toEqual(['pending', null]);
    expect(await B.M.Booking.countDocuments({ ownerId: w.o._id })).toBe(0);
    expect(((await B.M.Post.findById(w.postId).lean()).reservedBy || {}).bookingId || null).toBeNull();
    expect((await bank.api.post(`/applications/${w.appId}/respond`, w.o._id, 'owner', { action: 'reject' })).status).toBe(200);
  });
  test.each([['sitter', 'EUR'], ['sitter', 'USD'], ['sitter', 'JPY']])('garde commencée, pas finie (%s, %s) : choisie comme avant', async (role, cur) => {
    const w = await world(role, cur); await shift(w, { startDate: day(-1), endDate: day(2), startDay: '', endDay: '', dayOnly: true });
    const r = await bank.choose(w.o, w.appId); expect([r.status, r.body.code]).toEqual([200, undefined]);
    expect((await bank.freshApp(w.appId)).status).toBe('accepted');
  });
  test('promenade d\'aujourd\'hui sans date de fin : choisie', async () => {
    const w = await world('walker', 'EUR'); const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());
    await shift(w, { startDate: `${today}T00:00:00.000Z`, endDate: null, startDay: '', endDay: '', dayOnly: true });
    expect((await bank.choose(w.o, w.appId)).status).toBe(200);
  });
});

test('textes du serveur : ni « 候補者 », ni particule coréenne au choix, dans tout src', () => {
  const fs = require('fs'); const path = require('path'); const bad = [];
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(js|json)$/.test(e.name) && /候補者|[을를은는이가와과]\([을를은는이가와과]\)|\(으\)로/.test(fs.readFileSync(p, 'utf8'))) bad.push(p);
  });
  walk(path.join(__dirname, '../src')); expect(bad).toEqual([]);
});
