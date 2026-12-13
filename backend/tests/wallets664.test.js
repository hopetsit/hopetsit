/* 664 — Apple Pay / Google Pay sur la page de paiement : allumés par défaut (off pour couper), la carte n'est jamais gênée. */
const express = require('express');
const http = require('http');

const page = (env, plus = '') => new Promise((resolve, reject) => {
  jest.resetModules();
  if (env === undefined) delete process.env.AIRWALLEX_WALLETS_664; else process.env.AIRWALLEX_WALLETS_664 = env;
  const router = require('../src/routes/airwallexBridgeRoutes');
  const app = express(); app.use('/', router.default || router);
  const srv = http.createServer(app).listen(0, () => {
    const q = 'intent=int_test_1&secret=cs_test&currency=EUR&country=FR&amount=12';
    const paths = (router.stack || []).filter((l) => l.route).map((l) => l.route.path);
    const path = paths.find((p) => /checkout$/.test(p)) || paths[0];
    http.get({ port: srv.address().port, path: `${path}?${q}&intent_id=int_test_1&client_secret=cs_test${plus}` }, (r) => {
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
const run = async (ua, extra, refuse, plus) => {
  const r = await page('on', plus);
  const js = [...r.body.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n');
  const calls = [];
  const el = () => ({ style: {}, addEventListener() {}, appendChild() {}, set textContent(v) {}, set innerHTML(v) {} });
  const document = { getElementById: el, querySelector: el, createElement: el, visibilityState: 'hidden', addEventListener() {},
    head: { appendChild(s) { setTimeout(() => s.onload && s.onload(), 0); } }, body: el() };
  const window = { addEventListener() {}, location: {}, ...extra, AirwallexComponentsSDK: { init: async () => ({ payments: { redirectToCheckout: async (o) => {
    calls.push({ ...o }); if (refuse && (o.applePayRequestOptions || o.methods)) throw new Error('wallet not enabled'); } } }) } };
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

// 665 (14/12, Daniel : « mets les choix en priorité ») — le moyen choisi dans l'app arrive en premier.
const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_3) Mobile/15E148';
const CHROME = 'Mozilla/5.0 (Linux; Android 15) Chrome/143.0 Mobile Safari/537.36';
test('choix fait dans l\'app : Apple Pay / Google Pay d\'abord, la carte en secours ; « Carte » = carte seule', async () => {
  const [a] = await run(IOS, {}, false, '&only=apple&lang=fr');
  expect(a.methods).toEqual(['applepay', 'card']); expect(a.applePayRequestOptions).toBeDefined(); expect(a.locale).toBe('fr');
  const [g] = await run(CHROME, {}, false, '&only=google&tab=1');
  expect(g.methods).toEqual(['googlepay', 'card']); expect(g.googlePayRequestOptions).toBeDefined(); expect(g.successUrl).toContain('tab=1');
  const [c] = await run(IOS, {}, false, '&only=card');
  expect(c.methods).toEqual(['card']); expect(c.applePayRequestOptions).toBeUndefined(); expect(c.googlePayRequestOptions).toBeUndefined();
});
test('sans choix, ou valeur inconnue : la page d\'avant, telle quelle', async () => {
  for (const q of ['', '&only=xx&lang=<script>']) {
    const [o] = await run(IOS, {}, false, q);
    expect(o.methods).toBeUndefined(); expect(o.locale).toBeUndefined(); expect(o.applePayRequestOptions).toBeDefined();
  }
});
test('Google Pay choisi mais ouvert dans la fenêtre web de l\'app : jamais proposé, la carte reste', async () => {
  const [o] = await run(WV, {}, false, '&only=google');
  expect(o.googlePayRequestOptions).toBeUndefined(); expect(o.methods).toBeUndefined();
});
test('liste refusée par Airwallex → page complète, sans liste', async () => {
  const calls = await run(IOS, {}, true, '&only=card');
  expect(calls).toHaveLength(2); expect(calls[1].methods).toBeUndefined();
});
