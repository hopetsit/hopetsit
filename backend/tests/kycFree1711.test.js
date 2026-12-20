// 17/11/2026 (BOB) — vérification d'identité offerte aux gardiens et promeneurs.
const kycFree = require('../src/utils/kycFree1711');

const ON = { KYC_FREE_3011: 'on' };
const OFF = {};

describe('kycFree1711 — interrupteur', () => {
  test('30/11 : PAYANTE par défaut ; gratuite seulement avec KYC_FREE_3011=on (l\'ancien KYC_FREE_1711 est ignoré)', () => {
    expect(kycFree.isFreeEnabled(ON)).toBe(true);
    expect(kycFree.isFreeEnabled({ KYC_FREE_3011: ' ON ' })).toBe(true);
    expect(kycFree.isFreeEnabled(OFF)).toBe(false);
    expect(kycFree.isFreeEnabled({ KYC_FREE_1711: 'on' })).toBe(false);
    expect(kycFree.isFreeEnabled({ KYC_FREE_3011: 'off' })).toBe(false);
  });
  test('prix affiché par l\'app : 0 si offert, 3 sinon', () => {
    expect(kycFree.displayedPrice(3, ON)).toBe(0);
    expect(kycFree.displayedPrice(3, OFF)).toBe(3);
  });
});

describe('kycFree1711 — qui passe en offert', () => {
  test('compte neuf ou arrêté au paiement → offert', () => {
    expect(kycFree.shouldGrantFree({ kycStatus: 'none' }, ON)).toBe(true);
    expect(kycFree.shouldGrantFree({}, ON)).toBe(true);
    expect(kycFree.shouldGrantFree({ kycStatus: 'pending_payment', kycPaymentIntentId: 'int_abc' }, ON)).toBe(true);
  });
  test('jamais : déjà payé, déjà en cours, vérifié, refusé, ou interrupteur éteint', () => {
    expect(kycFree.shouldGrantFree({ kycStatus: 'pending_payment', kycPaidAt: new Date() }, ON)).toBe(false);
    expect(kycFree.shouldGrantFree({ kycStatus: 'pending_verification' }, ON)).toBe(false);
    expect(kycFree.shouldGrantFree({ kycStatus: 'verified' }, ON)).toBe(false);
    expect(kycFree.shouldGrantFree({ kycStatus: 'rejected' }, ON)).toBe(false);
    expect(kycFree.shouldGrantFree({ kycStatus: 'none' }, OFF)).toBe(false);
    expect(kycFree.shouldGrantFree(null, ON)).toBe(false);
  });
});

describe('kycFree1711 — droit de lancer la vérification', () => {
  const ref = kycFree.newFreeRef(1794870000000);
  test('la référence offerte est reconnaissable et ne ressemble ni à un paiement carte ni au portefeuille', () => {
    expect(ref).toBe('free_1711_1794870000000');
    expect(kycFree.isFreeRef({ kycPaymentIntentId: ref })).toBe(true);
    expect(kycFree.isFreeRef({ kycPaymentIntentId: 'wallet_1794870000000' })).toBe(false);
    expect(kycFree.isFreeRef({ kycPaymentIntentId: 'int_abc' })).toBe(false);
    expect(kycFree.isFreeRef({})).toBe(false);
  });
  test('payé OU offert peut lancer ; ni l\'un ni l\'autre ne peut pas', () => {
    expect(kycFree.canStartVerification({ kycStatus: 'pending_verification', kycPaidAt: new Date() })).toBe(true);
    expect(kycFree.canStartVerification({ kycStatus: 'pending_verification', kycPaymentIntentId: ref })).toBe(true);
    expect(kycFree.canStartVerification({ kycStatus: 'pending_verification' })).toBe(false);
    expect(kycFree.canStartVerification({ kycStatus: 'pending_payment', kycPaymentIntentId: ref })).toBe(false);
    expect(kycFree.canStartVerification({ kycStatus: 'none' })).toBe(false);
  });
  test('un compte offert garde son droit même si l\'interrupteur est ensuite éteint', () => {
    expect(kycFree.canStartVerification({ kycStatus: 'pending_verification', kycPaymentIntentId: ref })).toBe(true);
  });
  test('offert = jamais de date de paiement (les revenus de l\'admin filtrent sur kycPaidAt)', () => {
    const u = { kycStatus: 'pending_verification', kycPaymentIntentId: ref, kycPaidAt: null };
    expect(!!u.kycPaidAt).toBe(false);
    expect(kycFree.canStartVerification(u)).toBe(true);
  });
});

// 30/11/2026 (BOB) — relance gratuite après un refus (cas réel : promeneuse refusée par Didit, « Relancer » = 400).
describe('kycFree1711 — relance gratuite après un refus', () => {
  test('refusé → peut relancer gratuitement, payé avant ou non', () => {
    expect(kycFree.canRetryFree({ kycStatus: 'rejected' }, ON)).toBe(true);
    expect(kycFree.canRetryFree({ kycStatus: 'rejected', kycPaidAt: new Date(), kycFreeRetries: 2 }, ON)).toBe(true);
  });
  test('limite : 3 relances par défaut, réglable par KYC_FREE_RETRIES', () => {
    expect(kycFree.maxFreeRetries(ON)).toBe(3);
    expect(kycFree.canRetryFree({ kycStatus: 'rejected', kycFreeRetries: 3 }, ON)).toBe(false);
    expect(kycFree.canRetryFree({ kycStatus: 'rejected', kycFreeRetries: 3 }, { KYC_FREE_3011: 'on', KYC_FREE_RETRIES: '5' })).toBe(true);
    expect(kycFree.canRetryFree({ kycStatus: 'rejected' }, { KYC_FREE_3011: 'on', KYC_FREE_RETRIES: '0' })).toBe(false);
  });
  test('jamais hors refus, ni interrupteur éteint', () => {
    expect(kycFree.canRetryFree({ kycStatus: 'none' }, ON)).toBe(false);
    expect(kycFree.canRetryFree({ kycStatus: 'verified' }, ON)).toBe(false);
    expect(kycFree.canRetryFree({ kycStatus: 'pending_verification' }, ON)).toBe(false);
    expect(kycFree.canRetryFree({ kycStatus: 'rejected' }, OFF)).toBe(false);
    expect(kycFree.canRetryFree(null, ON)).toBe(false);
  });
  test('30/11 : exception de Daniel — relance gratuite pour la promeneuse du 29/11 même quand c\'est payant', () => {
    const sophie = { _id: '6b049b79cb8a7f2b0b8a0e56', kycStatus: 'rejected' };
    expect(kycFree.canRetryFree(sophie, OFF)).toBe(true);
    expect(kycFree.canRetryFree({ ...sophie, kycFreeRetries: 3 }, OFF)).toBe(false);
    expect(kycFree.canRetryFree({ _id: 'aaaaaaaaaaaaaaaaaaaaaaaa', kycStatus: 'rejected' }, OFF)).toBe(false);
  });
});

// 20/12/2026 — Agnès Cataldo : payé 3 €, refusée, « Relancer » = « paiement requis » ×5. Payé une fois = relances offertes.
describe('20/12 — payé puis refusé : jamais un 2e paiement, même quand c\'est payant', () => {
  test('payé + refusé, gratuité éteinte → relance gratuite, dans la limite de 3', () => {
    const agnes = { _id: '6b282364eb32ca854ae602d4', kycStatus: 'rejected', kycPaidAt: new Date('2026-12-20T18:55:35Z'), kycFreeRetries: 0 };
    expect(kycFree.canRetryFree(agnes, OFF)).toBe(true);
    expect(kycFree.canRetryFree({ ...agnes, kycFreeRetries: 3 }, OFF)).toBe(false);
  });
  test('jamais payé + refusé, gratuité éteinte → doit payer (inchangé)', () => {
    expect(kycFree.canRetryFree({ kycStatus: 'rejected', kycFreeRetries: 0 }, OFF)).toBe(false);
  });
});

describe('10/12 — vérification offerte aux 5 candidates actives (Daniel : « Oui, on paie »)', () => {
  const k = require('../src/utils/kycFree1711');
  const off = { KYC_FREE_3011: 'off' };
  test('Nyasia en attente de paiement → offerte même quand c’est payant', () => {
    expect(k.shouldGrantFree({ _id: '6b0f2e47f449a72369ffb141', kycStatus: 'pending_payment' }, off)).toBe(true);
  });
  test('un autre compte reste payant', () => {
    expect(k.shouldGrantFree({ _id: '6b12c4c32666a2f0f18a9d38', kycStatus: 'none' }, off)).toBe(false);
  });
  test('déjà payé ou déjà vérifié : rien ne change', () => {
    expect(k.shouldGrantFree({ _id: '6acd6a68cbef88fa5c01443f', kycStatus: 'pending_payment', kycPaidAt: new Date() }, off)).toBe(false);
    expect(k.shouldGrantFree({ _id: '6acd6a68cbef88fa5c01443f', kycStatus: 'verified' }, off)).toBe(false);
  });
});
