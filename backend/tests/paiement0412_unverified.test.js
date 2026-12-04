/**
 * 04/12/2026 — analyse des paiements, défaut B6 : « tu es choisi » et « c'est payé » partent aussi PAR E-MAIL vers un
 * compte récent jamais vérifié (128 gardiens et 104 promeneurs concernés). Même banc que emailUnverifiedGuard619.
 */
const mockUser = {
  _id: '64b000000000000000000001', email: 'anthony@example.com', appLocale: 'fr', language: 'French',
  fcmTokens: ['tok-1'], fcmDevices: [], name: 'Neo', notificationPrefs: null,
  verified: false, createdAt: new Date('2026-10-12T10:00:00Z'),
};
const mockExists = jest.fn(async () => null);
const mkModel = () => {
  const chain = (value) => ({ select: () => ({ lean: async () => value }) });
  return {
    modelName: 'Mock',
    findById: jest.fn(() => chain(mockUser)),
    find: jest.fn(() => chain([mockUser])),
    findByIdAndUpdate: jest.fn(async () => null),
    exists: (...a) => mockExists(...a),
  };
};
jest.mock('../src/models/Owner', () => mkModel());
jest.mock('../src/models/Sitter', () => mkModel());
jest.mock('../src/models/Walker', () => mkModel());
jest.mock('../src/models/Notification', () => ({ findOneAndUpdate: jest.fn(async () => null) }));
const mockSendMulticast = jest.fn(async () => ({ successCount: 1, failureCount: 0, responses: [] }));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ sendEachForMulticast: mockSendMulticast }) }));
jest.mock('../src/utils/encryption', () => ({ decrypt: (v) => v }));
jest.mock('../src/services/notificationService', () => ({
  createNotificationSafe: jest.fn(async () => ({ _id: '64b0000000000000000000aa', createdAt: new Date() })),
  getUnreadCount: jest.fn(async () => 1),
}));
jest.mock('../src/sockets/emitter', () => ({ emitToUser: jest.fn(), isUserOnline: jest.fn(async () => false) }));
jest.mock('../src/services/emailService', () => {
  const actual = jest.requireActual('../src/services/emailService');
  return { ...actual, sendEmail: jest.fn(async () => ({ messageId: 'mock' })) };
});
const { sendEmail } = require('../src/services/emailService');
const { sendNotification } = require('../src/services/notificationSender');

const BOOKING = '64b0000000000000000000cc';
const fire = (role, type, extra = {}) => sendNotification({ userId: mockUser._id, role, type, data: { bookingId: BOOKING, hours: 48 }, ...extra });

describe('B6 — e-mail « choisi » / « payé » vers un compte jamais vérifié', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    delete process.env.CHOSEN_PAID_EMAIL_UNVERIFIED;
    delete process.env.EMAIL_UNVERIFIED_GUARD;
    mockUser.verified = false;
    mockExists.mockImplementation(async () => null);
  });

  test.each([
    ['sitter', 'application_accepted', {}],
    ['walker', 'application_accepted', {}],
    ['sitter', 'application_accepted', { templateType: 'application_accepted_paylater_2211' }],
    ['sitter', 'booking_paid', {}],
    ['walker', 'booking_paid', {}],
    ['owner', 'booking_paid_owner', {}],
  ])('%s · %s : l\'e-mail part (cloche et téléphone inchangés)', async (role, type, extra) => {
    const out = await fire(role, type, extra);
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect(mockSendMulticast).toHaveBeenCalledTimes(1);
    expect(out).toMatchObject({ bell: true, email: 'sent' });
  });

  test('rôle strict : jamais « choisi » ou « payé prestataire » vers un propriétaire, jamais « payé propriétaire » vers un prestataire', async () => {
    await fire('owner', 'application_accepted');
    await fire('owner', 'booking_paid');
    await fire('sitter', 'booking_paid_owner');
    await fire('walker', 'booking_paid_owner');
    expect(sendEmail).not.toHaveBeenCalled();
    expect(mockSendMulticast).toHaveBeenCalledTimes(4); // le téléphone, lui, reçoit toujours
  });

  test('les autres types restent bloqués (annulation, rappel…)', async () => {
    await fire('sitter', 'booking_cancelled_by_owner');
    await fire('owner', 'booking_accepted');
    await fire('owner', 'payment_failed');
    expect(sendEmail).not.toHaveBeenCalled();
  });

  test('coupe-circuit CHOSEN_PAID_EMAIL_UNVERIFIED=off : bloqué comme avant', async () => {
    process.env.CHOSEN_PAID_EMAIL_UNVERIFIED = 'off';
    const out = await fire('sitter', 'application_accepted');
    await fire('owner', 'booking_paid_owner');
    expect(sendEmail).not.toHaveBeenCalled();
    expect(out.email).toBe('email_blocked:unverified');
  });

  test('compte vérifié : rien ne change', async () => {
    mockUser.verified = true;
    await fire('sitter', 'booking_cancelled_by_owner');
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });
});
