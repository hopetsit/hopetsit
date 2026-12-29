// 23/12/2026 (BOB, ordre écrit de Daniel : « Oui, règle tout ») — LA MONNAIE SUIT LE PAYS (utils/homeCurrency2312).
// 1) la règle seule ; 2) les trois inscriptions (e-mail, Google, Apple) avec le magasin en mémoire de authSignupFlow.
// Cas réels du jour : Rafaella C. (Paris, profil en dollars), 5 profils à Berlin, Marbella, Lisbonne, Amsterdam ;
// à ne PAS toucher : « Naples » de Floride placée en Italie, appareils de relecture de Google, won et yen avec tarifs.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
// 17/11/2026 (BOB) — cette suite rejoue le parcours d'AVANT (compte puis code). En production le site doit
// désormais présenter la preuve d'e-mail : on éteint l'obligation ici, elle est testée dans emailFirst1711.
process.env.SIGNUP_EMAIL_PROOF_REQUIRED = 'off';

// ── Faux modèles Mongoose (magasin en mémoire) ─────────────────────────────
const mockStores = { Owner: [], Sitter: [], Walker: [], VerificationCode: [] };
const mockSeq = { n: 1 };

const mockMatches = (doc, filter) => {
  if (!filter) return true;
  return Object.entries(filter).every(([k, v]) => {
    if (k === '$or') return v.some((f) => mockMatches(doc, f));
    if (v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date)) {
      if ('$in' in v) return v.$in.includes(doc[k]);
    }
    return doc[k] === v;
  });
};

const mockMakeDoc = (name, data) => {
  const doc = { createdAt: new Date(), updatedAt: new Date(), ...data, _id: data._id || `${name.toLowerCase()}_${mockSeq.n++}` };
  Object.defineProperty(doc, 'save', { enumerable: false, value: async function () { return this; } });
  Object.defineProperty(doc, 'comparePassword', { enumerable: false, value: async function (p) { return p === this.password; } });
  Object.defineProperty(doc, 'toObject', { enumerable: false, value: function () { return { ...this }; } });
  return doc;
};

const mockChain = (result) => ({
  select: () => mockChain(result),
  lean: async () => (Array.isArray(result) ? result.map((d) => ({ ...d })) : result ? { ...result } : result),
  then: (res, rej) => Promise.resolve(result).then(res, rej),
});

const mockApplyUpdate = (doc, update) => {
  const u = update || {};
  const set = { ...(u.$set || {}) };
  for (const [k, v] of Object.entries(u)) if (!k.startsWith('$')) set[k] = v;
  Object.assign(doc, set);
  for (const k of Object.keys(u.$unset || {})) delete doc[k];
  doc.updatedAt = new Date(); // timestamps: true
};

const mockFakeModel = (name) => {
  const store = mockStores[name];
  const M = {
    modelName: name,
    create: jest.fn(async (data) => { const d = mockMakeDoc(name, data); store.push(d); return d; }),
    findOne: jest.fn((filter) => mockChain(store.find((d) => mockMatches(d, filter)) || null)),
    find: jest.fn((filter) => mockChain(store.filter((d) => mockMatches(d, filter)))),
    findById: jest.fn((id) => mockChain(store.find((d) => String(d._id) === String(id)) || null)),
    updateOne: jest.fn(async (filter, update) => { const d = store.find((x) => mockMatches(x, filter)); if (d) mockApplyUpdate(d, update); return { modifiedCount: d ? 1 : 0 }; }),
    updateMany: jest.fn(async (filter, update) => { const ds = store.filter((x) => mockMatches(x, filter)); ds.forEach((d) => mockApplyUpdate(d, update)); return { modifiedCount: ds.length }; }),
    deleteOne: jest.fn(async (filter) => { const i = store.findIndex((x) => mockMatches(x, filter)); if (i >= 0) store.splice(i, 1); return { deletedCount: i >= 0 ? 1 : 0 }; }),
    deleteMany: jest.fn(async () => ({ deletedCount: 0 })),
    findOneAndUpdate: jest.fn(async (filter, update) => {
      let d = store.find((x) => mockMatches(x, filter));
      if (!d) { d = mockMakeDoc(name, {}); store.push(d); }
      mockApplyUpdate(d, update);
      return d;
    }),
    findByIdAndUpdate: jest.fn(async (id, update) => { const d = store.find((x) => String(x._id) === String(id)); if (d) mockApplyUpdate(d, update); return mockChain(d); }),
    countDocuments: jest.fn(async () => 0),
    exists: jest.fn(async () => null),
  };
  return M;
};

jest.mock('../src/models/Owner', () => mockFakeModel('Owner'));
jest.mock('../src/models/Sitter', () => mockFakeModel('Sitter'));
jest.mock('../src/models/Walker', () => mockFakeModel('Walker'));
jest.mock('../src/models/Admin', () => ({}));
jest.mock('../src/models/VerificationCode', () => mockFakeModel('VerificationCode'));
jest.mock('../src/models/UserSubscription', () => ({ syncAllRolesByEmail: jest.fn(async () => {}), syncSubscriptionAcrossRoles: jest.fn(async () => {}) }));
jest.mock('../src/services/referralService', () => ({ createPendingReferral: jest.fn(async () => {}) }));
jest.mock('../src/utils/avatarFallback', () => ({ ensureAvatarFromSiblingRoles: jest.fn(async () => {}) }));
jest.mock('../src/utils/logger', () => ({ info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() }));
jest.mock('../src/utils/referralCode', () => ({ generateUniqueReferralCode: jest.fn(async () => 'REF123') }));
jest.mock('../src/utils/sanitize', () => ({ sanitizeUser: (u) => ({ ...u, id: u._id }) }));

const mockSentEmails = [];
jest.mock('../src/services/emailService', () => ({
  sendVerificationEmail: jest.fn(async (email, code, lang, name) => { mockSentEmails.push({ email, code, lang, name }); }),
  sendPasswordResetEmail: jest.fn(async () => {}),
  sendEmail: jest.fn(async () => {}),
}));

const mockFirebase = { decoded: null };
jest.mock('../src/config/firebaseAdmin', () => ({
  auth: () => ({ verifyIdToken: async () => { if (!mockFirebase.decoded) throw new Error('bad token'); return mockFirebase.decoded; } }),
}));

const auth = require('../src/controllers/authController');
const { hashCode } = require('../src/utils/code');

const mockRes = () => {
  const res = { statusCode: 200, body: null, headers: {} };
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (b) => { res.body = b; return res; };
  res.type = () => res;
  res.send = (b) => { res.body = b; return res; };
  return res;
};
const call = async (fn, { body = {}, query = {}, headers = {} } = {}) => { const res = mockRes(); await fn({ body, query, headers }, res); return res; };

const reset = () => { for (const k of Object.keys(mockStores)) mockStores[k].length = 0; mockSentEmails.length = 0; };
const lastCodeFor = (email) => mockSentEmails.filter((e) => e.email === email).slice(-1)[0]?.code;

const hc = require('../src/utils/homeCurrency2312');
const PARIS = { lat: 48.8566, lng: 2.3522, city: 'Paris' };
const BERLIN = { lat: 52.52, lng: 13.405, city: 'Berlin' };
const LISBONNE = { lat: 38.7223, lng: -9.1393, city: 'Lisboa' };
const NAPLES_ITALIE = { lat: 40.8518, lng: 14.2681, city: 'Naples' };
const DALLAS = { lat: 32.7767, lng: -96.797, city: 'Dallas' };
const SEOUL = { lat: 37.5665, lng: 126.978, city: 'Seoul' };
const LONDRES = { lat: 51.5074, lng: -0.1278, city: 'London' };
const VARSOVIE = { lat: 52.2297, lng: 21.0122, city: 'Warszawa' };
const geo = (p) => ({ type: 'Point', coordinates: [p.lng, p.lat], city: p.city });

afterEach(() => { delete process.env.HOME_CURRENCY_2312; });

describe('la règle seule', () => {
  test.each([
    ['Rafaella : Paris, +33, sans pays, dollars proposés, tarifs', { proposed: 'USD', location: geo(PARIS), country: '', countryCode: '+33', amounts: true }, 'EUR', true, 'point'],
    ['Berlin, DE, +49, dollars proposés, tarifs', { proposed: 'USD', location: BERLIN, country: 'DE', countryCode: '+49', amounts: true }, 'EUR', true, 'point_and_country'],
    ['Lisbonne, PT, +351, livres proposées, tarifs', { proposed: 'GBP', location: LISBONNE, country: 'PT', countryCode: '+351', amounts: true }, 'EUR', true, 'point_and_country'],
    ['Londres, GB, euros proposés, tarifs', { proposed: 'EUR', location: LONDRES, country: 'GB', countryCode: '+44', amounts: true }, 'GBP', true, 'point_and_country'],
    ['ville sans position, FR, dollars proposés : pas de lieu sûr, on ne touche pas', { proposed: 'USD', location: { city: 'Paris' }, country: 'fr', countryCode: '+33' }, 'USD', false, 'no_position'],
    ['position dont la devise n’est pas gérée (Toronto), pays US : pas de lieu sûr', { proposed: 'EUR', location: { lat: 43.6532, lng: -79.3832 }, country: 'US', countryCode: '+1' }, 'EUR', false, 'no_position'],
    ['Séoul, KR, dollars proposés, SANS tarif', { proposed: 'USD', location: SEOUL, country: 'KR', countryCode: '+82' }, 'KRW', true, 'point_and_country'],
    ['Séoul, KR, dollars proposés, AVEC tarifs : on ne touche pas', { proposed: 'USD', location: SEOUL, country: 'KR', countryCode: '+82', amounts: true }, 'USD', false, 'amounts_not_comparable'],
    ['Paris, FR, wons proposés, AVEC tarifs : on ne touche pas', { proposed: 'KRW', location: PARIS, country: 'FR', countryCode: '+33', amounts: true }, 'KRW', false, 'amounts_not_comparable'],
    ['« Naples » de Floride placée en Italie, pays US', { proposed: 'USD', location: NAPLES_ITALIE, country: 'US', countryCode: '+1', amounts: true }, 'USD', false, 'conflict_point_country'],
    ['« Naples » placée en Italie, sans pays, indicatif +1', { proposed: 'USD', location: NAPLES_ITALIE, country: '', countryCode: '+1', amounts: true }, 'USD', false, 'conflict_dial'],
    ['relecteur de Google : Bruxelles, position aux USA', { proposed: 'EUR', location: DALLAS, country: 'BE', countryCode: '' }, 'EUR', false, 'conflict_point_country'],
    ['Paris, sans pays, indicatif +1 : ambigu', { proposed: 'USD', location: PARIS, country: '', countryCode: '+1' }, 'USD', false, 'conflict_dial'],
    ['Dallas, US, dollars', { proposed: 'USD', location: DALLAS, country: 'US', countryCode: '+1', amounts: true }, 'USD', false, 'same'],
    ['Paris, FR, euros', { proposed: 'EUR', location: PARIS, country: 'FR', countryCode: '+33', amounts: true }, 'EUR', false, 'same'],
    ['Varsovie, PL : devise du lieu non gérée', { proposed: 'EUR', location: VARSOVIE, country: 'PL', countryCode: '+48', amounts: true }, 'EUR', false, 'unknown_place'],
    ['ni position ni pays : un indicatif ne décide jamais', { proposed: 'USD', location: null, country: '', countryCode: '+33' }, 'USD', false, 'unknown_place'],
  ])('%s', (_nom, args, currency, changed, reason) => {
    expect(hc.guard(args)).toMatchObject({ currency, changed, reason });
  });

  test('interrupteur coupé : la devise du client est rangée comme avant', () => {
    process.env.HOME_CURRENCY_2312 = 'off';
    expect(hc.enabled()).toBe(false);
    expect(hc.guard({ proposed: 'USD', location: PARIS, country: 'FR', countryCode: '+33' })).toMatchObject({ currency: 'USD', changed: false, reason: 'off' });
  });

  test('ne lève jamais et ne change rien sur une entrée absurde', () => {
    for (const bad of [undefined, null, 'x', 12, [], {}, { proposed: 'PLN', location: PARIS, country: 'FR' }, { proposed: '', country: 'FR' }, { proposed: 'USD', location: 'Paris', country: 7, countryCode: {} }, { proposed: 'USD', location: { coordinates: ['a', 'b'] } }]) {
      expect(() => hc.guard(bad)).not.toThrow();
      expect(hc.guard(bad).changed).toBe(false);
    }
  });

  test('homeOf : dit ce que chaque indice répond', () => {
    expect(hc.homeOf({ location: geo(PARIS), country: 'FR', countryCode: '+33' })).toEqual({ currency: 'EUR', reason: 'point_and_country', byPoint: 'EUR', byCountry: 'EUR', byDial: 'EUR' });
    expect(hc.homeOf({ location: NAPLES_ITALIE, country: 'US', countryCode: '+1' })).toEqual({ currency: null, reason: 'conflict_point_country', byPoint: 'EUR', byCountry: 'USD', byDial: 'USD' });
    expect(hc.homeOf({})).toMatchObject({ currency: null, reason: 'unknown_place' });
    expect(hc.homeOf({ country: 'FR', countryCode: '+33' })).toEqual({ currency: null, reason: 'no_position', byPoint: null, byCountry: 'EUR', byDial: 'EUR' });
    expect(hc.homeOf({ location: geo(PARIS), countryCode: '+33' })).toMatchObject({ currency: 'EUR', reason: 'point' });
    expect(hc.homeOf(null)).toMatchObject({ currency: null, reason: 'unknown_place' });
  });

  test('hasAmounts : un tarif saisi ou rangé', () => {
    expect(hc.hasAmounts({ dailyRate: 10 })).toBe(true);
    expect(hc.hasAmounts({ rate: '25' })).toBe(true);
    expect(hc.hasAmounts({ walkRates: [{ durationMinutes: 30, basePrice: 12 }] })).toBe(true);
    expect(hc.hasAmounts({ walkRates: [{ duration: 30, amount: 9 }] })).toBe(true);
    expect(hc.hasAmounts({ servicePricing: { homeVisit: { basePrice: 15 } } })).toBe(true);
    expect(hc.hasAmounts({ toObject: () => ({ weeklyRate: 150 }) })).toBe(true);
    expect(hc.hasAmounts({ dailyRate: 0, hourlyRate: '0', walkRates: [], servicePricing: { homeVisit: { basePrice: null } } })).toBe(false);
    for (const vide of [null, undefined, 'x', 3, {}]) expect(hc.hasAmounts(vide)).toBe(false);
  });
});

describe('inscription par e-mail', () => {
  beforeEach(reset);
  const user = (email, extra = {}) => ({ name: 'Alex Martin', email, password: 'Secret123', language: 'en', ...extra });

  test('gardien à Berlin, téléphone réglé « États-Unis » : rangé en euros, tarifs non convertis', async () => {
    const res = await call(auth.signup, { body: { role: 'sitter', user: user('berlin@x.io', { city: 'Berlin', country: 'DE', countryCode: '+49', location: BERLIN, currency: 'USD', dailyRate: 25, weeklyRate: 150 }) } });
    expect(res.statusCode).toBe(201);
    const d = mockStores.Sitter[0];
    expect(d.currency).toBe('EUR');
    expect(d.dailyRate).toBe(25);
    expect(d.weeklyRate).toBe(150);
  });

  test('promeneur à Lisbonne, téléphone réglé « Royaume-Uni » : profil ET tarifs de balade en euros', async () => {
    const res = await call(auth.signup, { body: { role: 'walker', user: user('lisboa@x.io', { city: 'Lisboa', country: 'PT', countryCode: '+351', location: LISBONNE, currency: 'GBP', walkRates: [{ durationMinutes: 30, basePrice: 12, currency: 'GBP' }, { durationMinutes: 60, basePrice: 20, currency: 'GBP' }] }) } });
    expect(res.statusCode).toBe(201);
    const d = mockStores.Walker[0];
    expect(d.currency).toBe('EUR');
    expect(d.walkRates.map((r) => [r.durationMinutes, r.basePrice, r.currency])).toEqual([[30, 12, 'EUR'], [60, 20, 'EUR']]);
  });

  test('propriétaire à Paris, sans pays envoyé, indicatif +33, dollars proposés : euros', async () => {
    await call(auth.signup, { body: { role: 'owner', user: user('paris@x.io', { city: 'Paris', countryCode: '+33', location: PARIS, currency: 'USD' }) } });
    expect(mockStores.Owner[0].currency).toBe('EUR');
  });

  test('« Naples » de Floride placée en Italie : le dollar du gardien américain est gardé', async () => {
    await call(auth.signup, { body: { role: 'sitter', user: user('naples@x.io', { city: 'Naples', country: 'US', countryCode: '+1', location: NAPLES_ITALIE, currency: 'USD', dailyRate: 40 }) } });
    expect(mockStores.Sitter[0].currency).toBe('USD');
  });

  test('gardien à Dallas en dollars et gardien à Paris en euros : rien ne change', async () => {
    await call(auth.signup, { body: { role: 'sitter', user: user('dallas@x.io', { city: 'Dallas', country: 'US', countryCode: '+1', location: DALLAS, currency: 'USD', dailyRate: 40 }) } });
    await call(auth.signup, { body: { role: 'sitter', user: user('paris2@x.io', { city: 'Paris', country: 'FR', countryCode: '+33', location: PARIS, currency: 'EUR', dailyRate: 30 }) } });
    expect(mockStores.Sitter.map((d) => d.currency)).toEqual(['USD', 'EUR']);
  });

  test('téléphone réglé « Corée » à Paris, tarifs saisis en wons : on ne touche pas (30 000 ₩ ne sont pas 30 000 €)', async () => {
    await call(auth.signup, { body: { role: 'sitter', user: user('won@x.io', { city: 'Paris', country: 'FR', countryCode: '+33', location: PARIS, currency: 'KRW', dailyRate: 30000 }) } });
    expect(mockStores.Sitter[0].currency).toBe('KRW');
    expect(mockStores.Sitter[0].dailyRate).toBe(30000);
    // sans tarif (propriétaire), la devise du lieu est rangée
    await call(auth.signup, { body: { role: 'owner', user: user('won2@x.io', { city: 'Paris', country: 'FR', countryCode: '+33', location: PARIS, currency: 'KRW' }) } });
    expect(mockStores.Owner[0].currency).toBe('EUR');
  });

  test('sans devise envoyée (site, anciennes apps) : comme avant, celle du pays', async () => {
    await call(auth.signup, { body: { role: 'sitter', user: user('lyon@x.io', { city: 'Lyon', country: 'FR', countryCode: '+33', location: { city: 'Lyon' } }) } });
    await call(auth.signup, { body: { role: 'sitter', user: user('ny@x.io', { city: 'New York', country: 'US', countryCode: '+1', location: { city: 'New York' } }) } });
    expect(mockStores.Sitter.map((d) => d.currency)).toEqual(['EUR', 'USD']);
  });

  test('interrupteur coupé : la devise de l’app est rangée comme avant', async () => {
    process.env.HOME_CURRENCY_2312 = 'off';
    await call(auth.signup, { body: { role: 'sitter', user: user('off@x.io', { city: 'Berlin', country: 'DE', countryCode: '+49', location: BERLIN, currency: 'USD', dailyRate: 25 }) } });
    expect(mockStores.Sitter[0].currency).toBe('USD');
  });
});

describe('inscription par Apple et par Google', () => {
  beforeEach(() => { reset(); mockFirebase.decoded = null; });

  test('Apple, gardienne à Paris, dollars envoyés par l’app : euros', async () => {
    mockFirebase.decoded = { uid: 'a2312', email: 'rafa@privaterelay.appleid.com', firebase: { sign_in_provider: 'apple.com' } };
    const r = await call(auth.appleAuth, { body: { idToken: 't', role: 'sitter', user: { name: 'Rafaella C', city: 'Paris', location: PARIS, currency: 'USD', appLocale: 'pt', language: 'pt' } } });
    expect(r.statusCode).toBe(201);
    expect(mockStores.Sitter[0].currency).toBe('EUR');
  });

  test('Google, promeneur à Berlin (pays DE), livres envoyées par l’app : euros', async () => {
    // 29/12/2026 (BOB) — un vrai jeton Google porte `email_verified: true` ; le serveur l'exige désormais (utils/socialToken2912).
    mockFirebase.decoded = { uid: 'g2312', email: 'berlin.g@x.io', name: 'Ben', email_verified: true, firebase: { sign_in_provider: 'google.com' } };
    const r = await call(auth.googleAuth, { body: { idToken: 't', role: 'walker', user: { city: 'Berlin', country: 'DE', location: BERLIN, currency: 'GBP', appLocale: 'en', language: 'en' } } });
    expect(r.statusCode).toBe(201);
    expect(mockStores.Walker[0].currency).toBe('EUR');
  });

  test('Google sans devise envoyée : inchangé (New York en dollars, Nice en euros)', async () => {
    mockFirebase.decoded = { uid: 'g2313', email: 'ny.g@x.io', name: 'Nia', email_verified: true, firebase: { sign_in_provider: 'google.com' } };
    await call(auth.googleAuth, { body: { idToken: 't', role: 'owner', user: { city: 'New York', country: 'US', location: { lat: 40.7484, lng: -73.9857, city: 'New York' } } } });
    mockFirebase.decoded = { uid: 'g2314', email: 'nice.g@x.io', name: 'Nina', email_verified: true, firebase: { sign_in_provider: 'google.com' } };
    await call(auth.googleAuth, { body: { idToken: 't', role: 'owner', user: { city: 'Nice', location: { lat: 43.7, lng: 7.26, city: 'Nice' } } } });
    expect(mockStores.Owner.map((d) => d.currency)).toEqual(['USD', 'EUR']);
  });

  test('pays et position qui se contredisent (relecteur de Google) : la devise déduite du pays est gardée', async () => {
    mockFirebase.decoded = { uid: 'g2315', email: 'rev.g@x.io', name: 'Rev', email_verified: true, firebase: { sign_in_provider: 'google.com' } };
    await call(auth.googleAuth, { body: { idToken: 't', role: 'sitter', user: { city: 'Bruxelles', country: 'BE', location: DALLAS } } });
    expect(mockStores.Sitter[0].currency).toBe('EUR');
  });
});
