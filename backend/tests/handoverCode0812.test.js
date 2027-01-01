/**
 * 08/12 — essai réel : code de remise limité en essais, récupération idempotente.
 * (doubles repris de audit575.test.js)
 *
 * Aucun réseau, aucune base : les modèles, Airwallex et le transport des
 * notifications sont simulés. Chaque test décrit le bug qu'il empêche de
 * revenir.
 */
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');

// ── Doubles des modèles et services ────────────────────────────────────────
const mockBookingStore = { doc: null };

const mockChain = (result) => {
  const c = {
    populate: () => c,
    select: () => c,
    sort: () => c,
    limit: () => c,
    lean: async () => result,
    then: (res, rej) => Promise.resolve(result).then(res, rej),
  };
  return c;
};

const mockUpdateOne = jest.fn(async () => ({ matchedCount: 1 }));
jest.mock('../src/models/Booking', () => ({
  findById: jest.fn(() => mockChain(mockBookingStore.doc)),
  find: jest.fn(() => mockChain([])),
  updateOne: (...a) => mockUpdateOne(...a),
}));
jest.mock('../src/models/Application', () => ({
  find: jest.fn(() => mockChain([])),
  findOne: jest.fn(() => mockChain(null)),
}));
// Les 3 profils de la personne : un seul document simulé, partagé (le
// destinataire des notifications). `null` par défaut pour les autres tests.
const mockUserStore = { doc: null };
const mockRoleModel = (name) => ({
  modelName: name,
  findById: jest.fn(() => mockChain(mockUserStore.doc)),
  find: jest.fn(() => mockChain(mockUserStore.doc ? [mockUserStore.doc] : [])),
  findByIdAndUpdate: jest.fn(async () => null),
  updateOne: jest.fn(async () => ({ matchedCount: 1 })),
});
jest.mock('../src/models/Owner', () => mockRoleModel('Owner'));
jest.mock('../src/models/Sitter', () => mockRoleModel('Sitter'));
jest.mock('../src/models/Walker', () => mockRoleModel('Walker'));
jest.mock('../src/models/Pet', () => ({}));
jest.mock('../src/models/Post', () => ({ updateMany: jest.fn(async () => ({ matchedCount: 0 })) }));
jest.mock('../src/models/Review', () => ({ find: jest.fn(() => mockChain([])) }));
jest.mock('../src/models/Conversation', () => ({}));

// ── Notifications : transport simulé, LOGIQUE RÉELLE (on teste son payload) ──
const mockSendMulticast = jest.fn(async () => ({
  successCount: 1, failureCount: 0, responses: [],
}));
jest.mock('../src/config/firebaseAdmin', () => ({
  messaging: () => ({ sendEachForMulticast: mockSendMulticast }),
}));
jest.mock('../src/utils/encryption', () => ({ decrypt: (v) => v, encrypt: (v) => v }));
jest.mock('../src/services/notificationService', () => ({
  createNotificationSafe: jest.fn(async () => ({
    _id: '64b0000000000000000000aa', createdAt: new Date(),
  })),
  getUnreadCount: jest.fn(async () => 1),
}));
jest.mock('../src/sockets/emitter', () => ({
  emitToUser: jest.fn(),
  isUserOnline: jest.fn(async () => false),
  emitToConversation: jest.fn(),
  emitChatMessage: jest.fn(),
  buildPresenceIndex: jest.fn(async () => null),
  isIdentityOnline: jest.fn(() => false),
}));
jest.mock('../src/services/emailService', () => {
  const actual = jest.requireActual('../src/services/emailService');
  return { ...actual, sendEmail: jest.fn(async () => ({ messageId: 'mock' })) };
});

// ── Code promo ──────────────────────────────────────────────────────────────
const mockPromoStore = { promo: null, redemptions: [], lastFindOneQuery: null };
jest.mock('../src/models/PromoCode', () => ({
  findOne: jest.fn(async () => mockPromoStore.promo),
}));
jest.mock('../src/models/PromoCodeRedemption', () => ({
  findOne: jest.fn(async (query) => {
    mockPromoStore.lastFindOneQuery = query;
    const wanted = query?.userId?.$in || [query?.userId];
    return (
      mockPromoStore.redemptions.find((r) => wanted.includes(String(r.userId))) || null
    );
  }),
  create: jest.fn(async (doc) => {
    mockPromoStore.redemptions.push(doc);
    return doc;
  }),
}));
jest.mock('../src/models/UserSubscription', () => {
  const M = function UserSubscription(d) { Object.assign(this, d); };
  M.prototype.save = async function save() { return this; };
  M.findOne = jest.fn(async () => null);
  M.isFamilyPlan = () => false;
  M.isPremiumPlan = () => false;
  M.migrateLegacyFamily = () => {};
  M.syncSubscriptionAcrossRoles = async () => {};
  return M;
});
// Les 3 ids d'une même personne (owner / sitter / walker), et une AUTRE
// personne, pour vérifier que le code reste utilisable par quelqu'un d'autre.
const mockSelfIds = [
  '000000000000000000000011',
  '000000000000000000000012',
  '000000000000000000000013',
];
const mockOtherIds = ['0000000000000000000000f1', '0000000000000000000000f2'];
const mockGroupFor = (id) =>
  mockSelfIds.includes(String(id)) ? mockSelfIds : mockOtherIds.includes(String(id))
    ? mockOtherIds
    : [String(id)];
jest.mock('../src/utils/identityGroup', () => require('./helpers667/identity677').full({
  identityGroup: jest.fn(async (id) => {
    const ids = mockGroupFor(id);
    return { ids, set: new Set(ids), docs: [] };
  }),
  selfIdSet: jest.fn(async (req) => new Set(mockGroupFor(req?.user?.id))),
}));

const mockAirwallex = {
  retrievePaymentIntent: jest.fn(),
  createPlatformPaymentIntent: jest.fn(),
  createRefund: jest.fn(),
  mapAirwallexError: (e) => ({ status: 500, code: 'X', message: e?.message || 'x' }),
};
jest.mock('../src/services/airwallexService', () => mockAirwallex);
jest.mock('../src/services/paypalService', () => ({}));
jest.mock('../src/services/paypalPayoutService', () => ({ sendPayoutToSitter: jest.fn() }));
jest.mock('../src/services/cloudinary', () => ({ uploadMedia: jest.fn() }));
// notificationSender n'est PAS simulé : c'est lui qu'on teste (P1-3). Seuls
// ses transports (Firebase, SMTP, socket) le sont, ci-dessus.

const mockEnsureCustomer = jest.fn(async () => ({
  customerId: 'cus_575',
  defaultConsentId: 'cst_575',
}));
jest.mock('../src/utils/airwallexCustomer', () => ({
  ensureAirwallexCustomer: (...a) => mockEnsureCustomer(...a),
  intentCustomerFields: () => ({}),
}));


const bookingController = require('../src/controllers/bookingController');

const WALKER_ID = '000000000000000000000002';
const OWNER_ID = '000000000000000000000001';
const makeRes = () => {
  const res = { statusCode: 200, body: null };
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (b) => { res.body = b; return res; };
  return res;
};
const makeBooking = (over = {}) => ({
  _id: '000000000000000000000009',
  ownerId: OWNER_ID,
  walkerId: WALKER_ID,
  paymentStatus: 'paid',
  confirmationStatus: 'pending',
  date: new Date(Date.now() - 60 * 1000).toISOString(),
  handoverCode: '1949',
  handoverCodeFails: 0,
  handoverCodeLockedUntil: null,
  handover: {},
  save: jest.fn(async function save() { return this; }),
  ...over,
});
const start = async (doc, code) => {
  mockBookingStore.doc = doc;
  const res = makeRes();
  await bookingController.startService(
    { params: { id: doc._id }, user: { id: WALKER_ID, role: 'walker' }, body: { code } },
    res,
  );
  return res;
};

beforeEach(() => {
  jest.clearAllMocks();
  mockBookingStore.doc = null;
});

describe('08/12 — code de remise', () => {
  test('code faux → 422 HANDOVER_CODE_INVALID avec essais restants, rien validé', async () => {
    const doc = makeBooking();
    const res = await start(doc, '0000');
    expect(res.statusCode).toBe(422);
    expect(res.body.code).toBe('HANDOVER_CODE_INVALID');
    expect(res.body.attemptsLeft).toBe(4);
    expect(doc.save).not.toHaveBeenCalled();
    expect(mockUpdateOne.mock.calls[0][1].$set.handoverCodeFails).toBe(1);
  });

  test('5e code faux → 429 HANDOVER_CODE_LOCKED, blocage 15 min posé', async () => {
    const doc = makeBooking({ handoverCodeFails: 4 });
    const res = await start(doc, '0000');
    expect(res.statusCode).toBe(429);
    expect(res.body.code).toBe('HANDOVER_CODE_LOCKED');
    const set = mockUpdateOne.mock.calls[0][1].$set;
    expect(set.handoverCodeFails).toBe(0);
    expect(new Date(set.handoverCodeLockedUntil).getTime()).toBeGreaterThan(Date.now() + 14 * 60 * 1000);
  });

  test('bloqué → même le BON code est refusé tant que le délai court', async () => {
    const doc = makeBooking({ handoverCodeLockedUntil: new Date(Date.now() + 5 * 60 * 1000) });
    const res = await start(doc, '1949');
    expect(res.statusCode).toBe(429);
    expect(doc.save).not.toHaveBeenCalled();
  });

  test('bon code → récupération validée, compteur remis à zéro', async () => {
    const doc = makeBooking({ handoverCodeFails: 3 });
    const res = await start(doc, '1949');
    expect(res.statusCode).toBe(200);
    expect(doc.confirmationStatus).toBe('in_progress');
    expect(doc.handoverCodeFails).toBe(0);
    expect(doc.save).toHaveBeenCalledTimes(1);
  });

  test('double appui / renvoi réseau → OK sans 2e validation ni compteur', async () => {
    const at = new Date(Date.now() - 1000);
    const doc = makeBooking({ confirmationStatus: 'in_progress', handover: { pickupProviderAt: at } });
    const res = await start(doc, '1949');
    expect(res.statusCode).toBe(200);
    expect(res.body.alreadyStarted).toBe(true);
    expect(doc.save).not.toHaveBeenCalled();
    expect(mockUpdateOne).not.toHaveBeenCalled();
  });
});

describe('08/12 — rendu idempotent', () => {
  test('« Animal rendu » renvoyé deux fois → 200 sans 2e écriture', async () => {
    const doc = makeBooking({
      confirmationStatus: 'awaiting_confirmation',
      handover: { pickupProviderAt: new Date(), returnProviderAt: new Date() },
    });
    mockBookingStore.doc = doc;
    const res = makeRes();
    await bookingController.completeService(
      { params: { id: doc._id }, user: { id: WALKER_ID, role: 'walker' }, body: {} },
      res,
    );
    expect(res.statusCode).toBe(200);
    expect(res.body.alreadyCompleted).toBe(true);
    expect(doc.save).not.toHaveBeenCalled();
  });
});
