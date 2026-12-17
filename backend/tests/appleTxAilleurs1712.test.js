// 17/12/2026 (BOB) — une transaction Apple déjà créditée sur un autre profil
// (restauration depuis un autre rôle) ne crédite pas une 2e année.
const mockFindOne = jest.fn();
const mockSync = jest.fn();
const mockActivate = jest.fn();
jest.mock('../src/models/UserSubscription', () => {
  const M = { findOne: (...a) => mockFindOne(...a) };
  M.syncSubscriptionAcrossRoles = (...a) => mockSync(...a);
  return M;
});
jest.mock('../src/controllers/purchaseActivationController', () => ({
  activateSubscriptionFromWebhook: (...a) => mockActivate(...a),
  activateBoostFromWebhook: jest.fn(),
  activatePawSpotFromWebhook: jest.fn(),
}));
jest.mock('../src/services/paymentAlert0410', () => ({ alertShopPayment: jest.fn() }));

const { creditForTransaction } = require('../src/services/appleIapService');
const lean = (v) => ({ select: () => ({ lean: async () => v }) });

beforeEach(() => { mockFindOne.mockReset(); mockSync.mockReset(); mockActivate.mockReset(); });

test('déjà créditée sur le profil promeneur → rien de recrédité côté gardien', async () => {
  mockFindOne.mockReturnValueOnce(lean({ userId: 'W1', userModel: 'Walker' }));
  const r = await creditForTransaction({
    userId: 'S1', role: 'sitter', productId: 'hopetsit_pawpremium_yearly', transactionId: '290003363151999',
  });
  expect(r).toEqual({ alreadyActivated: true, creditedElsewhere: true });
  expect(mockActivate).not.toHaveBeenCalled();
  expect(mockSync).toHaveBeenCalledWith('W1', 'Walker');
});

test('transaction nouvelle → crédit normal', async () => {
  mockFindOne.mockReturnValueOnce(lean(null)).mockResolvedValue(null);
  mockActivate.mockResolvedValue({ alreadyActivated: true });
  await creditForTransaction({
    userId: 'S1', role: 'sitter', productId: 'hopetsit_pawpremium_yearly', transactionId: '1',
  });
  expect(mockActivate).toHaveBeenCalledTimes(1);
});
