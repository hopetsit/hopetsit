/* 665 — Google Pay depuis l'app Android : options, état d'une intention, page de retour. */
process.env.NODE_ENV = 'test';
const mockPi = jest.fn();
jest.mock('../src/services/airwallexService', () => ({ ...jest.requireActual('../src/services/airwallexService'), retrievePaymentIntent: (...a) => mockPi(...a) }));
jest.mock('../src/middleware/auth', () => ({ ...jest.requireActual('../src/middleware/auth'), requireAuth: (req, res, next) => (req.get('authorization') ? next() : res.status(401).json({ error: 'auth' })) }));
const express = require('express');
const request = require('supertest');
const r = require('../src/routes/airwallexBridgeRoutes');
const app = express(); app.use('/airwallex', r.default || r);
const st = (id, auth = true) => { const q = request(app).get(`/airwallex/intent-status?intent=${encodeURIComponent(id)}`); return auth ? q.set('authorization', 'Bearer x') : q; };

test('pay-options : allumé par défaut, deux interrupteurs', async () => {
  const opts = async (k) => { if (k) process.env[k] = 'off'; const b = (await request(app).get('/airwallex/pay-options')).body; if (k) delete process.env[k]; return b; };
  expect(await opts()).toEqual({ googlePayTab: true, applePay: true });
  expect(await opts('GOOGLE_PAY_TAB_665')).toEqual({ googlePayTab: false, applePay: true });
  expect(await opts('APPLE_PAY_665')).toEqual({ googlePayTab: true, applePay: false });
  expect(await opts('AIRWALLEX_WALLETS_664')).toEqual({ googlePayTab: false, applePay: false });
});

test.each([['SUCCEEDED', 'paid'], ['REQUIRES_PAYMENT_METHOD', 'open'], ['REQUIRES_CUSTOMER_ACTION', 'open'], ['PENDING', 'pending'], ['REQUIRES_CAPTURE', 'pending'], ['CANCELLED', 'cancelled'], [undefined, 'unknown']])('intention %s → %s', async (status, state) => {
  mockPi.mockResolvedValueOnce({ id: 'int_abcdef', status, client_secret: 'jamais', amount: 12 });
  const x = await st('int_abcdef');
  expect(x.status).toBe(200);
  expect(x.body).toEqual({ state }); // rien d'autre ne sort (ni secret, ni montant)
});

test('connexion obligatoire, identifiant contrôlé, panne Airwallex = « unknown »', async () => {
  mockPi.mockClear();
  expect((await st('int_abcdef', false)).status).toBe(401);
  expect((await st('../refunds')).status).toBe(400);
  expect(mockPi).not.toHaveBeenCalled();
  mockPi.mockRejectedValueOnce(new Error('503'));
  expect((await st('int_abcdef')).body).toEqual({ state: 'unknown' });
});

test('page de retour : langue du téléphone, jamais « débité » à tort ; l\'ancienne page ne change pas', async () => {
  const done = (q, l) => request(app).get(`/airwallex/checkout/done?${q}`).set('accept-language', l);
  expect((await done('status=success&tab=1', 'fr-FR,fr;q=0.9')).text).toContain('C\'est payé !');
  expect((await done('status=fail&tab=1', 'es-ES')).text).toContain('Pago sin terminar');
  expect((await done('status=cancel&tab=1', 'zz')).text).toContain('Payment not completed');
  expect((await done('status=success', 'fr')).text).not.toContain('C\'est payé !');
  // La langue de l'app prime sur celle de Chrome ; le bouton de retour est toujours là ; retour seul si payé ou annulé.
  const ok = (await done('status=success&tab=1&lang=de', 'fr')).text;
  expect(ok).toContain('Bezahlt!'); expect(ok).toContain('href="intent://done#Intent;scheme=hopetsitpay;package=com.cardellihermanos.hopetsit;end"'); expect(ok).toContain('location.href');
  expect((await done('status=cancel&tab=1', 'fr')).text).toContain('location.href');
  const ko = (await done('status=fail&tab=1&lang=<x>', 'fr')).text;
  expect(ko).toContain('Paiement non terminé'); expect(ko).toContain('Revenir dans HoPetSit'); expect(ko).not.toContain('location.href'); expect(ko).not.toContain('<x>');
  const page = (await request(app).get('/airwallex/checkout?intent=int_abcdef&secret=s&currency=EUR&country=FR&tab=1')).text;
  expect(page).toContain('checkout/done?status=success&tab=1');
});
