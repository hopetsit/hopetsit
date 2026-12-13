/* 664 — Apple Pay / Google Pay sur la page de paiement : allumés par défaut (off pour couper), la carte n'est jamais gênée. */
const express = require('express');
const http = require('http');

const page = (env) => new Promise((resolve, reject) => {
  jest.resetModules();
  if (env === undefined) delete process.env.AIRWALLEX_WALLETS_664; else process.env.AIRWALLEX_WALLETS_664 = env;
  const router = require('../src/routes/airwallexBridgeRoutes');
  const app = express(); app.use('/', router.default || router);
  const srv = http.createServer(app).listen(0, () => {
    const q = 'intent=int_test_1&secret=cs_test&currency=EUR&country=FR&amount=12';
    const paths = (router.stack || []).filter((l) => l.route).map((l) => l.route.path);
    const path = paths.find((p) => /checkout$/.test(p)) || paths[0];
    http.get({ port: srv.address().port, path: `${path}?${q}&intent_id=int_test_1&client_secret=cs_test` }, (r) => {
      let b = ''; r.on('data', (d) => { b += d; }); r.on('end', () => { srv.close(); resolve({ status: r.statusCode, body: b }); });
    }).on('error', reject);
  });
});

afterAll(() => { delete process.env.AIRWALLEX_WALLETS_664; });

test.each([[undefined, 'true'], ['off', 'false'], ['on', 'true']])('AIRWALLEX_WALLETS_664=%s → %s, script valide', async (env, val) => {
  const r = await page(env);
  expect(r.status).toBe(200);
  expect(r.body).toContain(`var WALLETS = ${val};`);
  const js = [...r.body.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n');
  expect(() => new Function(js)).not.toThrow(); // eslint-disable-line no-new-func
});

const WV = 'Mozilla/5.0 (Linux; Android 15; SM-S918B; wv) AppleWebKit/537.36 Chrome/143.0 Mobile Safari/537.36';
const run = async (ua, extra, refuse) => {
  const r = await page('on');
  const js = [...r.body.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n');
  const calls = [];
  const el = () => ({ style: {}, addEventListener() {}, appendChild() {}, set textContent(v) {}, set innerHTML(v) {} });
  const document = { getElementById: el, querySelector: el, createElement: el, visibilityState: 'hidden', addEventListener() {},
    head: { appendChild(s) { setTimeout(() => s.onload && s.onload(), 0); } }, body: el() };
  const window = { addEventListener() {}, location: {}, ...extra, AirwallexComponentsSDK: { init: async () => ({ payments: { redirectToCheckout: async (o) => {
    calls.push({ ...o }); if (refuse && o.applePayRequestOptions) throw new Error('wallet not enabled'); } } }) } };
  new Function('document', 'window', 'setTimeout', 'navigator', js)(document, window, (f, ms) => (ms > 100 ? 0 : setTimeout(f, 0)), { userAgent: ua }); // eslint-disable-line no-new-func
  await new Promise((s) => setTimeout(s, 60));
  return calls;
};

test('Google Pay : jamais dans la fenêtre web d\'une app Android (sauf interrupteur) ; proposé sur iPhone et dans un navigateur', async () => {
  expect((await run(WV, {}))[0].googlePayRequestOptions).toBeUndefined();
  expect((await run(WV, {}))[0].applePayRequestOptions).toBeDefined(); // ignoré par Android, sans effet
  // 14/12 : refus de Google (OR_BIBED_11) tant que l'app n'est pas approuvée chez lui → éteint, sauf interrupteur.
  const PR = { PaymentRequest: function PaymentRequest() {} };
  expect((await run(WV, PR))[0].googlePayRequestOptions).toBeUndefined();
  process.env.GOOGLE_PAY_ANDROID_APP_665 = 'on';
  try { expect((await run(WV, PR))[0].googlePayRequestOptions.countryCode).toBe('HK'); } finally { delete process.env.GOOGLE_PAY_ANDROID_APP_665; }
  expect((await run('Mozilla/5.0 (iPhone; CPU iPhone OS 18_3) Mobile/15E148', {}))[0].googlePayRequestOptions).toBeDefined();
  expect((await run('Mozilla/5.0 (Linux; Android 15) Chrome/143.0 Mobile Safari/537.36', {}))[0].googlePayRequestOptions).toBeDefined();
});

test('refus des portefeuilles par Airwallex → même demande, carte seule', async () => {
  const calls = await run('Mozilla/5.0 (iPhone)', {}, true);
  expect(calls).toHaveLength(2);
  expect(calls[0].applePayRequestOptions.countryCode).toBe('HK');
  expect(calls[1].applePayRequestOptions).toBeUndefined();
  expect(calls[1].googlePayRequestOptions).toBeUndefined();
  expect(calls[1].intent_id).toBe(calls[0].intent_id);
});
