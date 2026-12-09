/**
 * 09/12 (lot F) — le débit = le total affiché et accepté.
 *
 * Preuve, sans réseau ni base (Airwallex et les modèles sont simulés) que le montant envoyé au
 * prestataire de paiement par POST /bookings/:id/create-payment-intent est EXACTEMENT le total de la
 * réservation (prix convenu + frais), jamais un montant fourni par l'app ni celui d'une ancienne
 * intention :
 *   · essai du 09/12 : 5,00 € nets + 1,00 € de frais = 6,00 € → intention de 600 centimes ;
 *   · ancien incident « 5 € saisis, 18 € payés » : le budget indicatif (5 €) n'est jamais débité, le
 *     total réel (15 € + 3 € = 18 €) part tel quel — l'app le fait accepter avant d'ouvrir la page
 *     (test Dart `test/debit0912_test.dart`) ;
 *   · intention déjà ouverte à un AUTRE montant (prix d'avant, réduction d'une tentative abandonnée)
 *     ou dans une autre devise : plus jamais rouverte — annulée, et une nouvelle au bon montant.
 */
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');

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

jest.mock('../src/models/Booking', () => ({
  findById: jest.fn(() => mockChain(mockBookingStore.doc)),
  find: jest.fn(() => mockChain([])),
}));
jest.mock('../src/models/Application', () => ({
  find: jest.fn(() => mockChain([])),
  findOne: jest.fn(() => mockChain(null)),
}));
const mockRoleModel = (name) => ({
  modelName: name,
  findById: jest.fn(() => mockChain(null)),
  find: jest.fn(() => mockChain([])),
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
jest.mock('../src/config/firebaseAdmin', () => ({
  messaging: () => ({ sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }),
}));
jest.mock('../src/utils/encryption', () => ({ decrypt: (v) => v, encrypt: (v) => v }));
jest.mock('../src/services/notificationService', () => ({
  createNotificationSafe: jest.fn(async () => null),
  getUnreadCount: jest.fn(async () => 0),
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

const mockLoyalty = {
  onBookingCompleted: jest.fn(async () => null),
  consumeLoyaltyDiscount: jest.fn(async () => ({ applied: false })),
  restoreLoyaltyDiscount: jest.fn(async () => ({ restored: 0 })),
  recomputeSitterStatus: jest.fn(async () => null),
  recomputeWalkerStatus: jest.fn(async () => null),
};
jest.mock('../src/services/loyaltyService', () => mockLoyalty);

const mockAirwallex = {
  retrievePaymentIntent: jest.fn(),
  createPlatformPaymentIntent: jest.fn(async ({ amount, currency }) => ({
    id: 'int_new', client_secret: 'cs_new', status: 'REQUIRES_PAYMENT_METHOD', amount: amount / 100, currency,
  })),
  cancelPaymentIntent: jest.fn(async () => ({ status: 'CANCELLED' })),
  createRefund: jest.fn(),
  mapAirwallexError: (e) => ({ status: 500, code: 'X', message: e?.message || 'x' }),
};
jest.mock('../src/services/airwallexService', () => mockAirwallex);
jest.mock('../src/services/paypalService', () => ({}));
jest.mock('../src/services/paypalPayoutService', () => ({ sendPayoutToSitter: jest.fn() }));
jest.mock('../src/services/cloudinary', () => ({ uploadMedia: jest.fn() }));
jest.mock('../src/utils/airwallexCustomer', () => ({
  ensureAirwallexCustomer: jest.fn(async () => ({ customerId: 'cus_0912', defaultConsentId: null })),
  intentCustomerFields: () => ({}),
}));

const bookingController = require('../src/controllers/bookingController');
const { bookingChargeCents0912, intentMatchesCharge0912 } = require('../src/utils/intentReuse0912');

const OWNER_ID = '000000000000000000000001';
const WALKER_ID = '000000000000000000000002';
const BOOKING_ID = '000000000000000000000009';

const makeRes = () => {
  const res = { statusCode: 200, body: null };
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (b) => { res.body = b; return res; };
  return res;
};

/** Réservation de l'essai du 09/12 : promenade à 5 € nets, 1 € de frais (20 %), 6 € payés. */
const bookingDoc = ({ pricing, existingIntent = null, currency = 'EUR' } = {}) => ({
  _id: { toString: () => BOOKING_ID },
  ownerId: { _id: { toString: () => OWNER_ID }, toObject() { return { ...this }; } },
  sitterId: null,
  walkerId: {
    _id: { toString: () => WALKER_ID },
    country: 'FR',
    ibanNumber: 'FR7630001007941234567890185',
    paypalEmail: '',
    toObject() { return { ...this }; },
  },
  petIds: [],
  status: 'agreed',
  paymentStatus: 'pending',
  pricing: pricing || { basePrice: 5, commission: 1, totalPrice: 6, netPayout: 5, commissionRate: 0.2, currency },
  airwallexPaymentIntentId: existingIntent,
  save: jest.fn(async function save() { return this; }),
  populate: jest.fn(async function pop() { return this; }),
  toObject() { return { ...this }; },
});

const pay = async (body = {}) => {
  const res = makeRes();
  await bookingController.createBookingPaymentIntent(
    { params: { id: BOOKING_ID }, user: { id: OWNER_ID, role: 'owner' }, body },
    res,
  );
  return res;
};

beforeEach(() => {
  jest.clearAllMocks();
  delete process.env.INTENT_REUSE_AMOUNT_CHECK_0912;
  mockBookingStore.doc = null;
});

describe('règles pures', () => {
  test('5,00 € + 1,00 € de frais = 600 centimes ; 15 € + 3 € = 1800', () => {
    expect(bookingChargeCents0912({ pricing: { totalPrice: 6 } })).toBe(600);
    expect(bookingChargeCents0912({ pricing: { totalPrice: 18 } })).toBe(1800);
    expect(bookingChargeCents0912({ pricing: { totalPrice: 21.6 } })).toBe(2160); // pas 2159 (flottants)
    expect(bookingChargeCents0912({ pricing: { totalPrice: 6 } }, 1)).toBe(500);
    expect(bookingChargeCents0912({ pricing: {} })).toBeNull();
  });

  test('une intention n’est rouverte qu’au centime et à la devise près', () => {
    const want = { amountInCents: 600, currency: 'EUR' };
    expect(intentMatchesCharge0912({ amount: 6, currency: 'EUR' }, want)).toEqual({ ok: true });
    expect(intentMatchesCharge0912({ amount: 6.0 }, want)).toEqual({ ok: true });
    expect(intentMatchesCharge0912({ amount: 18, currency: 'EUR' }, want)).toEqual({ ok: false, reason: 'amount' });
    expect(intentMatchesCharge0912({ amount: 5.99, currency: 'EUR' }, want)).toEqual({ ok: false, reason: 'amount' });
    expect(intentMatchesCharge0912({ amount: 6, currency: 'USD' }, want)).toEqual({ ok: false, reason: 'currency' });
    expect(intentMatchesCharge0912({}, want)).toEqual({ ok: false, reason: 'unreadable' });
  });

  test('coupe-circuit INTENT_REUSE_AMOUNT_CHECK_0912=off : comportement d’avant', () => {
    process.env.INTENT_REUSE_AMOUNT_CHECK_0912 = 'off';
    expect(intentMatchesCharge0912({ amount: 18 }, { amountInCents: 600, currency: 'EUR' })).toEqual({ ok: true });
  });
});

describe('POST /bookings/:id/create-payment-intent — montant envoyé à Airwallex', () => {
  test('essai du 09/12 : 5 € nets + 1 € de frais → intention de 6,00 € exactement', async () => {
    mockBookingStore.doc = bookingDoc();
    const res = await pay();
    expect(res.statusCode).toBe(200);
    expect(mockAirwallex.createPlatformPaymentIntent).toHaveBeenCalledTimes(1);
    const sent = mockAirwallex.createPlatformPaymentIntent.mock.calls[0][0];
    expect(sent.amount).toBe(600); // centimes → 6,00 € sur la page de paiement
    expect(sent.currency).toBe('EUR');
    expect(sent.metadata.bookingId).toBe(BOOKING_ID);
    // Ce que l'app compare au total affiché (IntentTotalChange0812) :
    expect(res.body.amount).toBe(600);
    expect(res.body.currency).toBe('EUR');
    expect(res.body.commissionAmount).toBe(100);
    expect(res.body.netSitterAmount).toBe(500);
  });

  test('« 5 € saisis, 18 € payés » : le budget indicatif n’est jamais débité, un montant envoyé par l’app est ignoré', async () => {
    mockBookingStore.doc = bookingDoc({
      pricing: { basePrice: 15, commission: 3, totalPrice: 18, netPayout: 15, commissionRate: 0.2, currency: 'EUR' },
    });
    const res = await pay({ amount: 500, totalAmount: 5, total: 5 });
    expect(res.statusCode).toBe(200);
    expect(mockAirwallex.createPlatformPaymentIntent.mock.calls[0][0].amount).toBe(1800);
    // L'app reçoit 1800 : différent des 5 € affichés → feuille « Le montant a changé »,
    // rien n'est ouvert sans un nouvel accord (test Dart).
    expect(res.body.amount).toBe(1800);
  });

  test('intention ouverte au BON montant : rouverte telle quelle (carte enregistrée conservée)', async () => {
    mockAirwallex.retrievePaymentIntent.mockResolvedValue({
      id: 'int_same', client_secret: 'cs_same', status: 'REQUIRES_PAYMENT_METHOD', amount: 6, currency: 'EUR',
    });
    mockBookingStore.doc = bookingDoc({ existingIntent: 'int_same' });
    const res = await pay();
    expect(res.statusCode).toBe(200);
    expect(res.body.paymentIntentId).toBe('int_same');
    expect(res.body.amount).toBe(600);
    expect(res.body.customerId).toBe('cus_0912');
    expect(mockAirwallex.createPlatformPaymentIntent).not.toHaveBeenCalled();
    expect(mockAirwallex.cancelPaymentIntent).not.toHaveBeenCalled();
  });

  test('intention ouverte à l’ANCIEN montant (18 €) alors que la réservation vaut 6 € : annulée, nouvelle à 6 €', async () => {
    mockAirwallex.retrievePaymentIntent.mockResolvedValue({
      id: 'int_old', client_secret: 'cs_old', status: 'REQUIRES_PAYMENT_METHOD', amount: 18, currency: 'EUR',
    });
    const doc = bookingDoc({ existingIntent: 'int_old' });
    mockBookingStore.doc = doc;
    const res = await pay();
    expect(res.statusCode).toBe(200);
    expect(mockAirwallex.cancelPaymentIntent).toHaveBeenCalledWith('int_old', { reason: 'requested_by_customer' });
    expect(mockLoyalty.restoreLoyaltyDiscount).toHaveBeenCalled();
    expect(mockAirwallex.createPlatformPaymentIntent).toHaveBeenCalledTimes(1);
    expect(mockAirwallex.createPlatformPaymentIntent.mock.calls[0][0].amount).toBe(600);
    expect(res.body.paymentIntentId).toBe('int_new');
    expect(res.body.amount).toBe(600);
    expect(doc.airwallexPaymentIntentId).toBe('int_new');
  });

  test('intention d’une tentative avec réduction fidélité (5 €) : annulée, crédit rendu, 6 € sans réduction demandée', async () => {
    mockAirwallex.retrievePaymentIntent.mockResolvedValue({
      id: 'int_disc', client_secret: 'cs_disc', status: 'REQUIRES_PAYMENT_METHOD', amount: 5, currency: 'EUR',
    });
    mockBookingStore.doc = bookingDoc({ existingIntent: 'int_disc' });
    const res = await pay();
    expect(mockAirwallex.cancelPaymentIntent).toHaveBeenCalledWith('int_disc', expect.anything());
    expect(mockLoyalty.restoreLoyaltyDiscount).toHaveBeenCalled();
    expect(res.body.amount).toBe(600);
  });

  test('intention ouverte dans une autre devise : jamais rouverte', async () => {
    mockAirwallex.retrievePaymentIntent.mockResolvedValue({
      id: 'int_usd', client_secret: 'cs_usd', status: 'REQUIRES_PAYMENT_METHOD', amount: 6, currency: 'USD',
    });
    mockBookingStore.doc = bookingDoc({ existingIntent: 'int_usd' });
    const res = await pay();
    expect(mockAirwallex.cancelPaymentIntent).toHaveBeenCalledWith('int_usd', expect.anything());
    expect(res.body.paymentIntentId).toBe('int_new');
    expect(res.body.currency).toBe('EUR');
  });

  test('annulation Airwallex en échec : la nouvelle intention part quand même au bon montant', async () => {
    mockAirwallex.retrievePaymentIntent.mockResolvedValue({
      id: 'int_old2', client_secret: 'cs', status: 'REQUIRES_PAYMENT_METHOD', amount: 18, currency: 'EUR',
    });
    mockAirwallex.cancelPaymentIntent.mockRejectedValueOnce(new Error('awx 400'));
    mockBookingStore.doc = bookingDoc({ existingIntent: 'int_old2' });
    const res = await pay();
    expect(res.statusCode).toBe(200);
    expect(res.body.amount).toBe(600);
  });

  test('réservation déjà payée chez Airwallex : refus, aucun nouveau débit', async () => {
    mockAirwallex.retrievePaymentIntent.mockResolvedValue({ id: 'int_paid', status: 'SUCCEEDED', amount: 6, currency: 'EUR' });
    mockBookingStore.doc = bookingDoc({ existingIntent: 'int_paid' });
    const res = await pay();
    expect(res.statusCode).toBe(400);
    expect(mockAirwallex.createPlatformPaymentIntent).not.toHaveBeenCalled();
  });
});

// 09/12 (contrôle ZOE 659) — même règle à l'ACCEPTATION d'une candidature / PUT /bookings/:id/agree,
// qui passent par _prepareOwnerPaymentForAgreedBooking (site : OwnerCandidatesPay3110).
describe('acceptation — _prepareOwnerPaymentForAgreedBooking', () => {
  const prepare = (b) => bookingController._prepareOwnerPaymentForAgreedBooking(b, OWNER_ID, {});

  test('intention ouverte au même montant (6,00 €) : rouverte telle quelle', async () => {
    mockAirwallex.retrievePaymentIntent.mockResolvedValueOnce({
      id: 'int_old', client_secret: 'cs_old', status: 'REQUIRES_PAYMENT_METHOD', amount: 6, currency: 'EUR',
    });
    const out = await prepare(bookingDoc({ existingIntent: 'int_old' }));
    expect(out.reused).toBe(true);
    expect(out.paymentIntentId).toBe('int_old');
    expect(mockAirwallex.cancelPaymentIntent).not.toHaveBeenCalled();
    expect(mockAirwallex.createPlatformPaymentIntent).not.toHaveBeenCalled();
  });

  test('intention ouverte à 18 € alors que la réservation vaut 6 € : annulée, nouvelle à 600 centimes', async () => {
    mockAirwallex.retrievePaymentIntent.mockResolvedValueOnce({
      id: 'int_old', client_secret: 'cs_old', status: 'REQUIRES_PAYMENT_METHOD', amount: 18, currency: 'EUR',
    });
    const b = bookingDoc({ existingIntent: 'int_old' });
    const out = await prepare(b);
    expect(mockAirwallex.cancelPaymentIntent).toHaveBeenCalledWith('int_old', expect.anything());
    expect(mockAirwallex.createPlatformPaymentIntent).toHaveBeenCalledTimes(1);
    expect(mockAirwallex.createPlatformPaymentIntent.mock.calls[0][0].amount).toBe(600);
    expect(out.reused).not.toBe(true);
    expect(b.airwallexPaymentIntentId).toBe('int_new');
  });

  test('intention ANNULÉE au bon montant : jamais rouverte, nouvelle intention', async () => {
    mockAirwallex.retrievePaymentIntent.mockResolvedValueOnce({
      id: 'int_old', client_secret: 'cs_old', status: 'CANCELLED', amount: 6, currency: 'EUR',
    });
    const out = await prepare(bookingDoc({ existingIntent: 'int_old' }));
    expect(out.reused).not.toBe(true);
    expect(mockAirwallex.createPlatformPaymentIntent).toHaveBeenCalledTimes(1);
    expect(mockAirwallex.createPlatformPaymentIntent.mock.calls[0][0].amount).toBe(600);
  });
});
