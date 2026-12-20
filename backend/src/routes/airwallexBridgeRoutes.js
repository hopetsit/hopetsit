/**
 * Airwallex Bridge + Debug Routes — v23.1 part 57.
 *
 * Replaces the opaque external bridge `hopetsit.com/pay` with an HTML page
 * we serve ourselves from Render. This lets us :
 *   1. Control 100% of the Airwallex.js call site (so saved-card display,
 *      country, env, payment_consent flags etc. are exactly what we want).
 *   2. Iterate without redeploying the public website (Wix/Vercel etc.).
 *   3. Verify in Render logs which params the page received.
 *
 * Also exposes a `/airwallex/customer-debug` endpoint that returns the
 * authenticated user's Airwallex customer state — useful when diagnosing
 * "why doesn't HPP show my saved card" without guessing.
 *
 * Mounted at `/api/v1/airwallex` in app.js.
 */
const express = require('express');
const { requireAuth } = require('../middleware/auth');
const airwallex = require('../services/airwallexService');
// v568 — client Airwallex partagé par les 3 profils.
const { ensureAirwallexCustomer } = require('../utils/airwallexCustomer');
const Owner = require('../models/Owner');
const Sitter = require('../models/Sitter');
const Walker = require('../models/Walker');
const logger = require('../utils/logger');

const router = express.Router();

const _roleModel = (role) =>
  role === 'sitter' ? Sitter :
  role === 'owner' ? Owner :
  role === 'walker' ? Walker :
  null;

// 0412 (A6) — pays par défaut de la page de paiement, déduit de la devise quand le client ne l'envoie pas.
// L'euro couvre plusieurs pays : faute de mieux il reste « FR » (comportement d'avant).
const CURRENCY_COUNTRY_0412 = { USD: 'US', GBP: 'GB', CHF: 'CH', KRW: 'KR', JPY: 'JP', PLN: 'PL', CAD: 'CA', AUD: 'AU', EUR: 'FR' };
const bridgeCountry0412 = (rawCountry, currency) => {
  const given = String(rawCountry || '').trim().toUpperCase();
  if (/^[A-Z]{2}$/.test(given)) return given;
  if (String(process.env.BRIDGE_COUNTRY_FROM_CURRENCY_0412 || '').trim().toLowerCase() === 'off') return 'FR';
  return CURRENCY_COUNTRY_0412[String(currency || '').trim().toUpperCase()] || 'FR';
};

/** Devise de la réservation liée à une intention ('' si inconnue). Lue seulement quand l'URL n'a ni devise ni pays. */
const bookingCurrencyForIntent0412 = async (intent, query = {}) => {
  try {
    if (!intent || query.currency || query.country) return '';
    if (String(process.env.BRIDGE_COUNTRY_FROM_CURRENCY_0412 || '').trim().toLowerCase() === 'off') return '';
    const Booking = require('../models/Booking');
    if (Booking.db && Booking.db.readyState !== 1) return '';
    const b = await Booking.findOne({ airwallexPaymentIntentId: String(intent) }).select('pricing.currency').lean();
    return String((b && b.pricing && b.pricing.currency) || '').trim().toUpperCase();
  } catch (_) { return ''; }
};

// ─── Self-hosted bridge HTML page ────────────────────────────────────────────
//
// The Flutter WebView opens this URL with query params :
//   ?intent=...&secret=...&currency=EUR&country=FR&env=prod
// The page loads Airwallex.js, awaits SDK ready, then calls
// `payments.redirectToCheckout(...)`. Airwallex's HPP then auto-displays the
// saved cards belonging to the customer attached on the PaymentIntent.
//
// On payment outcome Airwallex redirects to :
//   /api/v1/airwallex/checkout/done?status=success|cancel|fail
// — the WebView's NavigationDelegate detects this URL and resolves.
//
// This route is PUBLIC (no auth) because Airwallex.js needs to be served
// to a browser context that won't carry the user's JWT in headers ; the
// security comes from the unguessable `client_secret` query param, exactly
// like the previous external bridge.
router.get('/checkout', async (req, res) => {
  const intent = String(req.query.intent || '').trim();
  const secret = String(req.query.secret || '').trim();
  // 0412 (A6) — devise absente de l'URL : celle de la RÉSERVATION qui porte cette intention (lecture seule),
  // avant de retomber sur EUR. Sert aussi à déduire le pays ci-dessous.
  const currency = String(req.query.currency || (await bookingCurrencyForIntent0412(intent, req.query)) || 'EUR').toUpperCase();
  // 0412 (A6) — sans `country`, le pays n'est plus « FR » en dur : il est déduit de la devise de la réservation /
  // de l'intention (USD → US, GBP → GB…). Une demande en dollars partait vers la page de paiement avec « France ».
  // Un `country` fourni par le client reste prioritaire. Coupe-circuit : BRIDGE_COUNTRY_FROM_CURRENCY_0412=off.
  const country = bridgeCountry0412(req.query.country, currency);
  const env = String(req.query.env || 'prod').toLowerCase() === 'demo' ? 'demo' : 'prod';
  // v568 — CAUSE RACINE de « ma carte n'est pas proposée au paiement ».
  // La page appelait redirectToCheckout SANS `customer_id`, en supposant
  // qu'Airwallex le déduirait du PaymentIntent. C'est FAUX : le mode
  // « registered user checkout » (liste des cartes enregistrées + CVC)
  // n'est activé que si `customer_id` est passé à redirectToCheckout.
  // Résultat : l'utilisateur ressaisissait sa carte à CHAQUE paiement,
  // quel que soit le flux. L'app transmet désormais ce paramètre ; il est
  // facultatif (un invité / un ancien client reste sur l'ancien parcours).
  // `client_secret` reste celui du PaymentIntent (règle Airwallex).
  // v568 — coupe-circuit SANS rebuild : AIRWALLEX_HPP_CUSTOMER=off (Render)
  // désactive le mode « carte enregistrée » de la page de paiement si
  // Airwallex le refusait en production ; le paiement classique reste.
  const customerId = String(process.env.AIRWALLEX_HPP_CUSTOMER || '').toLowerCase() === 'off'
    ? ''
    : String(req.query.customer || '').trim();

  if (!intent || !secret) {
    return res.status(400).type('html').send(
      '<!doctype html><meta charset=utf-8><title>HoPetSit</title>' +
      '<body style="font-family:sans-serif;text-align:center;padding:40px">' +
      '<h2>⚠️ Paiement invalide</h2>' +
      '<p>Les paramètres requis sont manquants. Reviens à l\'app.</p>' +
      '</body>',
    );
  }

  logger.info(
    `[airwallex.bridge] checkout requested intent=${intent} env=${env} ` +
    `currency=${currency} country=${country} customer=${customerId || 'none'}`,
  );

  // 665 — page ouverte dans Chrome par l'app Android (« Payer avec Google Pay ») : la page de fin le sait et le dit.
  // 665 — moyen déjà choisi dans l'app, et langue de l'app (celles qu'Airwallex connaît).
  const only665 = ['card', 'apple', 'google'].includes(String(req.query.only || '')) ? String(req.query.only) : '';
  const lang665 = ['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'].includes(String(req.query.lang || '')) ? String(req.query.lang) : '';
  const tab665 = req.query.tab === '1' ? `&tab=1${lang665 ? `&lang=${lang665}` : ''}` : '';
  const successUrl = `${req.protocol}://${req.get('host')}/api/v1/airwallex/checkout/done?status=success${tab665}`;
  const cancelUrl = `${req.protocol}://${req.get('host')}/api/v1/airwallex/checkout/done?status=cancel${tab665}`;
  const failUrl = `${req.protocol}://${req.get('host')}/api/v1/airwallex/checkout/done?status=fail${tab665}`;

  // The components-sdk auto-discovers the customer and saved cards from the
  // PaymentIntent's `customer_id` server-side. We just call redirectToCheckout
  // with the standard params — Airwallex does the rest.
  // v23.1 part 59 — Bridge fixed with the OFFICIAL Airwallex CDN URL :
  //   https://static.airwallex.com/components/sdk/v1/index.js
  // Verified against airwallex-payment-demo/integrations/cdn/hpp.html on
  // GitHub. Previous attempts (parts 57/58) used either a wrong path
  // (`/components/v1/index.js` missing /sdk/) or pure guesses
  // (checkout.airwallex.com/assets/elements.bundle.min.js — doesn't exist).
  //
  // Global exposed by the script : `window.AirwallexComponentsSDK`.
  // Init returns `{ payments }`, then call `payments.redirectToCheckout({...})`
  // with the args from the official HPP demo : env, mode:'payment',
  // currency, intent_id, client_secret, successUrl, failUrl.
  //
  // We also keep our visible-error UX from part 58 :
  //   - Show JS errors visibly on the page (otherwise stuck = invisible)
  //   - Watchdogs that surface a "still loading…" message
  //   - Catch every onerror / unhandledrejection and report to the page
  //   - Provide a manual "Continuer" button as a last-resort escape hatch
  const html = `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>HoPetSit · Paiement sécurisé</title>
<style>
  body { font-family: -apple-system, "Segoe UI", Helvetica, Arial, sans-serif;
         margin: 0; padding: 0; background: #fff; color: #1f1f1f;
         min-height: 100vh; display: flex; align-items: center;
         justify-content: center; flex-direction: column; }
  .lock { width: 80px; height: 80px; border-radius: 50%;
          background: #FEEEEA; display: flex; align-items: center;
          justify-content: center; margin-bottom: 24px; font-size: 36px; }
  .spinner { width: 28px; height: 28px; border: 3px solid #f3f3f3;
             border-top: 3px solid #E53715; border-radius: 50%;
             animation: spin 1s linear infinite; margin: 16px 0; }
  @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
  .title { font-size: 18px; font-weight: 700; }
  .amount { font-size: 22px; font-weight: 700; color: #E53715; margin-top: 4px; }
  .hint { font-size: 12px; color: #777; margin-top: 16px; max-width: 320px;
          padding: 0 16px; text-align: center; line-height: 1.4; }
  .err { color: #C62828; font-weight: 700; }
  .btn { display: inline-block; margin-top: 16px; padding: 12px 24px;
         background: #E53715; color: #fff; border: none; border-radius: 24px;
         font-size: 14px; font-weight: 700; cursor: pointer;
         text-decoration: none; }
  .btn:active { opacity: 0.8; }
  #cancelLink { display: block; margin-top: 12px; font-size: 12px; color: #999;
                text-decoration: underline; }
</style>
</head>
<body>
  <div class="lock">🔒</div>
  <div class="title" id="title">Connexion sécurisée…</div>
  <div class="spinner" id="spinner"></div>
  <div class="hint">Le paiement est traité par Airwallex (PCI-DSS Level 1).
  Tes données de carte ne transitent jamais par HoPetSit.</div>
  <div id="status" class="hint" style="display:none"></div>
  <div id="error" class="hint err" style="display:none"></div>
  <button id="retryBtn" class="btn" style="display:none">Continuer</button>
  <a href="${cancelUrl}" id="cancelLink">Annuler</a>

  <script>
    // ─── State ────────────────────────────────────────────────────────────
    var INTENT   = ${JSON.stringify(intent)};
    var SECRET   = ${JSON.stringify(secret)};
    var CURRENCY = ${JSON.stringify(currency)};
    var COUNTRY  = ${JSON.stringify(country)};
    var ENV      = ${JSON.stringify(env)};
    var SUCCESS  = ${JSON.stringify(successUrl)};
    var CANCEL   = ${JSON.stringify(cancelUrl)};
    var FAILU    = ${JSON.stringify(failUrl)};
    // v568 — id du client Airwallex : active l'affichage des cartes
    // enregistrées (+ case « enregistrer ma carte » pré-cochée).
    var CUSTOMER = ${JSON.stringify(customerId)};
    var WALLETS = ${process.env.AIRWALLEX_WALLETS_664 !== 'off'};
    var GPAY_APP = ${process.env.GOOGLE_PAY_ANDROID_APP_665 === 'on'};
    var ONLY = ${JSON.stringify(only665)}; // choix déjà fait dans l'app : 'card' | 'apple' | 'google' | ''
    var LANG = ${JSON.stringify(lang665)};

    var statusEl = document.getElementById('status');
    var errorEl  = document.getElementById('error');
    var retryBtn = document.getElementById('retryBtn');
    var titleEl  = document.getElementById('title');

    function setStatus(msg) {
      statusEl.textContent = msg;
      statusEl.style.display = 'block';
      console.log('[bridge]', msg);
    }
    function showError(msg) {
      errorEl.textContent = '⚠️ ' + msg;
      errorEl.style.display = 'block';
      retryBtn.style.display = 'inline-block';
      titleEl.textContent = 'Erreur de chargement';
      console.error('[bridge] ERROR:', msg);
    }

    // Catch any uncaught error so we can surface it (otherwise the user
    // is stuck on a silent loading screen).
    window.addEventListener('error', function(ev) {
      showError((ev && ev.message) ? ev.message : 'Script error');
    });
    window.addEventListener('unhandledrejection', function(ev) {
      var r = ev && ev.reason;
      showError(r && r.message ? r.message : (typeof r === 'string' ? r : 'Promise rejected'));
    });

    // ─── Load the Airwallex script with error fallback ────────────────────
    // We try the modern hosted bundle first ; if it fails to load we surface
    // a clear error rather than spinning forever.
    function loadScript(src, onload, onerror) {
      var s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = onload;
      s.onerror = function() { onerror(new Error('Failed to load ' + src)); };
      document.head.appendChild(s);
    }

    async function doRedirect() {
      try {
        var SDK = window.AirwallexComponentsSDK;
        if (!SDK || typeof SDK.init !== 'function') {
          showError('SDK Airwallex introuvable (window.AirwallexComponentsSDK manquant).');
          return;
        }
        setStatus('Init du SDK…');
        var ctx = await SDK.init({
          env: ENV,
          enabledElements: ['payments'],
        });
        var payments = ctx && ctx.payments;
        if (!payments || typeof payments.redirectToCheckout !== 'function') {
          showError('payments.redirectToCheckout indisponible.');
          return;
        }
        setStatus('Redirection vers la page sécurisée Airwallex…');
        var opts = {
          env: ENV,
          mode: 'payment',
          currency: CURRENCY,
          country_code: COUNTRY,
          intent_id: INTENT,
          client_secret: SECRET,
          successUrl: SUCCESS,
          failUrl:    FAILU,
          cancelUrl:  CANCEL,
        };
        if (LANG) opts.locale = LANG;
        // v568 — « registered user checkout » : avec customer_id, Airwallex
        // affiche les cartes déjà enregistrées (saisie du seul CVC) et
        // propose d'enregistrer la nouvelle carte, case pré-cochée.
        if (CUSTOMER) {
          opts.customer_id = CUSTOMER;
          opts.autoSaveCardForFuturePayments = true;
        }
        // 664 — Apple Pay et Google Pay sur la page Airwallex (demande de Daniel, 13/12 ; les deux sont « Activé » dans
        // son compte Airwallex, vérifié le même jour). AIRWALLEX_WALLETS_664=off pour éteindre. Pays = celui du marchand.
        if (WALLETS) {
          opts.applePayRequestOptions = { countryCode: 'HK', buttonType: 'buy', totalPriceLabel: 'HoPetSit' };
          // 14/12 (vrai téléphone de Daniel : « Échec de la demande », OR_BIBED_11) : DANS la fenêtre web d'une app
          // Android, Google refuse tant que l'app (com.cardellihermanos.hopetsit) n'est pas approuvée dans sa console
          // Google Pay. Le bouton n'y est donc pas proposé (la carte reste) ; dans Chrome, il marche sans cette étape.
          // Après l'accord de Google : GOOGLE_PAY_ANDROID_APP_665=on.
          var ANDROID_WEBVIEW = /; wv\\)/.test(navigator.userAgent || '');
          if (!ANDROID_WEBVIEW || (GPAY_APP && typeof window.PaymentRequest === 'function')) {
            opts.googlePayRequestOptions = { countryCode: 'HK', buttonType: 'buy', merchantInfo: { merchantName: 'HoPetSit' } };
          }
        }
        // 665 — le moyen choisi dans l'app d'abord ; la carte reste dessous en secours (téléphone sans Apple Pay /
        // Google Pay configuré : jamais une page vide). « Carte » : la carte seule.
        if (ONLY === 'card') {
          opts.methods = ['card'];
          delete opts.applePayRequestOptions;
          delete opts.googlePayRequestOptions;
        } else if (ONLY === 'apple' && opts.applePayRequestOptions) {
          opts.methods = ['applepay', 'card'];
        } else if (ONLY === 'google' && opts.googlePayRequestOptions) {
          opts.methods = ['googlepay', 'card'];
        }
        try {
          try {
            await payments.redirectToCheckout(opts);
          } catch (wallet) {
            if (!WALLETS && !opts.methods) throw wallet;
            // Refusés par Airwallex : la carte reste toujours possible.
            delete opts.methods;
            delete opts.applePayRequestOptions;
            delete opts.googlePayRequestOptions;
            await payments.redirectToCheckout(opts);
          }
        } catch (first) {
          // v568 — filet : si le mode « client connu » est refusé, on retombe
          // sur le paiement classique (carte à saisir) plutôt que de bloquer.
          if (!CUSTOMER) throw first;
          delete opts.customer_id;
          delete opts.autoSaveCardForFuturePayments;
          await payments.redirectToCheckout(opts);
        }
        // If after 4s we're still on this page, something went wrong.
        setTimeout(function() {
          if (document.visibilityState === 'visible') {
            setStatus('Si rien ne s\\'affiche, appuie sur Continuer.');
            retryBtn.style.display = 'inline-block';
          }
        }, 4000);
      } catch (e) {
        showError((e && e.message) ? e.message : 'Erreur inconnue redirectToCheckout.');
      }
    }

    setStatus('Chargement du SDK Airwallex…');
    loadScript(
      'https://static.airwallex.com/components/sdk/v1/index.js',
      function() {
        setStatus('SDK chargé, init…');
        doRedirect();
      },
      function() {
        showError('Impossible de charger le SDK Airwallex. Vérifie ta connexion internet.');
      }
    );

    // Watchdog : if 8s pass with no progress, show retry button.
    setTimeout(function() {
      if (errorEl.style.display === 'none') {
        setStatus('Si rien ne se passe, vérifie ta connexion et réessaie.');
        retryBtn.style.display = 'inline-block';
      }
    }, 8000);

    retryBtn.addEventListener('click', function() {
      retryBtn.style.display = 'none';
      errorEl.style.display = 'none';
      titleEl.textContent = 'Connexion sécurisée…';
      doRedirect();
    });
  </script>
</body>
</html>`;

  res.set('Content-Type', 'text/html; charset=utf-8');
  res.set('Cache-Control', 'no-store');
  // v23.1 part 60 — Override Helmet's default CSP for this specific route
  // so the browser can load the Airwallex SDK + connect to airwallex API
  // + render the HPP iframe. The default `script-src 'self'` was the
  // root cause of "Impossible de charger le SDK Airwallex" — the
  // <script src="https://static.airwallex.com/...">  load was blocked
  // before any onerror could fire, so loadScript fell through to the
  // showError handler. We allow the specific airwallex.com origins
  // (not a blanket *) to keep things tight.
  res.set(
    'Content-Security-Policy',
    [
      "default-src 'self' https://*.airwallex.com",
      "script-src 'self' 'unsafe-inline' https://*.airwallex.com https://static.airwallex.com",
      "style-src 'self' 'unsafe-inline' https://*.airwallex.com",
      "img-src 'self' data: blob: https:",
      "connect-src 'self' https://*.airwallex.com wss://*.airwallex.com",
      "frame-src 'self' https://*.airwallex.com",
      "frame-ancestors 'self' https://*.airwallex.com",
      "font-src 'self' data: https:",
      "form-action 'self' https://*.airwallex.com",
      "base-uri 'self'",
      "object-src 'none'",
    ].join('; '),
  );
  res.send(html);
});

// Bridge "done" page — the WebView's NavigationDelegate looks for the
// `/checkout/done` substring in the URL and resolves the payment result.
// We render a tiny HTML so users who somehow land here directly see something.
router.get('/checkout/done', (req, res) => {
  const status = String(req.query.status || 'unknown');
  res.set('Content-Type', 'text/html; charset=utf-8');
  if (req.query.tab === '1') return res.send(donePage665(status, String(req.query.lang || ''), req.get('accept-language')));
  res.send(
    `<!doctype html><meta charset=utf-8>` +
    `<title>HoPetSit</title>` +
    `<body style="font-family:sans-serif;text-align:center;padding:40px">` +
    `<h2>Statut : ${status}</h2>` +
    `<p>Reviens à l\'application HoPetSit pour voir le résultat.</p>` +
    `</body>`,
  );
});

// ─── 665 — Google Pay depuis l'app Android ───────────────────────────────────
//
// DANS la fenêtre web de l'app, Google refuse (OR_BIBED_11, vrai téléphone de Daniel, 14/12). L'app ouvre donc la même
// page de paiement dans Chrome, où Google Pay marche comme sur le site, puis demande ici si c'est payé.

/** Ce que l'app peut proposer. Coupe-circuits sans nouvelle version : GOOGLE_PAY_TAB_665=off, APPLE_PAY_665=off. */
router.get('/pay-options', (req, res) => {
  const on = process.env.AIRWALLEX_WALLETS_664 !== 'off';
  res.set('Cache-Control', 'no-store');
  res.json({ googlePayTab: on && process.env.GOOGLE_PAY_TAB_665 !== 'off', applePay: on && process.env.APPLE_PAY_665 !== 'off' });
});

/** État d'une intention : 'paid' | 'pending' | 'open' | 'cancelled' | 'unknown'. Lecture seule, personne connectée seulement. */
router.get('/intent-status', requireAuth, async (req, res) => {
  const id = String(req.query.intent || '').trim();
  res.set('Cache-Control', 'no-store');
  if (!/^[A-Za-z0-9_-]{6,80}$/.test(id)) return res.status(400).json({ error: 'Invalid intent.', code: 'BAD_INTENT' });
  try {
    const pi = await require('../services/airwallexService').retrievePaymentIntent(id);
    const s = String((pi && pi.status) || '').toUpperCase();
    const state = { SUCCEEDED: 'paid', CANCELLED: 'cancelled', PENDING: 'pending', REQUIRES_CAPTURE: 'pending' }[s] || (s ? 'open' : 'unknown');
    return res.json({ state });
  } catch (e) {
    logger.warn(`[airwallex.intent-status] ${e && e.message ? e.message : e}`);
    return res.json({ state: 'unknown' }); // l'app réessaie ; jamais une erreur affichée
  }
});

const DONE_665 = {
  fr: ["C'est payé !", "Touche le bouton pour continuer.", "Paiement non terminé", "Rien n'a été débité. Tu peux réessayer ou payer par carte.", "Revenir dans HoPetSit"],
  en: ["Payment done!", "Tap the button to continue.", "Payment not completed", "You have not been charged. You can try again or pay by card.", "Back to HoPetSit"],
  es: ["¡Pagado!", "Toca el botón para continuar.", "Pago sin terminar", "No se ha cobrado nada. Puedes intentarlo de nuevo o pagar con tarjeta.", "Volver a HoPetSit"],
  de: ["Bezahlt!", "Tippe auf den Button, um weiterzumachen.", "Zahlung nicht abgeschlossen", "Es wurde nichts abgebucht. Du kannst es erneut versuchen oder mit Karte zahlen.", "Zurück zu HoPetSit"],
  it: ["Pagato!", "Tocca il pulsante per continuare.", "Pagamento non completato", "Non è stato addebitato nulla. Puoi riprovare o pagare con la carta.", "Torna su HoPetSit"],
  pt: ["Está pago!", "Toca no botão para continuar.", "Pagamento não concluído", "Nada foi cobrado. Podes tentar de novo ou pagar com cartão.", "Voltar ao HoPetSit"],
  ko: ["결제 완료!", "버튼을 눌러 계속하세요.", "결제가 완료되지 않았어요", "청구된 금액은 없어요. 다시 시도하거나 카드로 결제할 수 있어요.", "HoPetSit으로 돌아가기"],
  ja: ["お支払い完了！", "ボタンを押して続けてください。", "お支払いは完了していません", "請求はありません。もう一度試すか、カードで支払えます。", "HoPetSitに戻る"],
  pl: ["Zapłacone!", "Dotknij przycisku, aby kontynuować.", "Płatność nieukończona", "Nic nie pobrano. Możesz spróbować ponownie lub zapłacić kartą.", "Wróć do HoPetSit"],
};
// Android endort l'app quand Chrome est devant : c'est donc la page de fin qui ramène dans l'app (toute seule après un
// paiement ou une annulation, sinon par le bouton). Cette adresse ne dit RIEN du paiement : l'app le demande au serveur.
const BACK_665 = 'intent://done#Intent;scheme=hopetsitpay;package=com.cardellihermanos.hopetsit;end';
function donePage665(status, lang, acceptLanguage) {
  const l = DONE_665[lang] ? lang : (String(acceptLanguage || '').split(',').map((x) => x.trim().slice(0, 2).toLowerCase()).find((x) => DONE_665[x]) || 'en');
  const t = DONE_665[l]; const ok = status === 'success';
  return `<!doctype html><html lang="${l}"><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>HoPetSit</title>`
    + '<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#FBE6DF;font-family:system-ui,sans-serif;color:#2B1712">'
    + `<main style="max-width:340px;padding:32px;text-align:center"><div style="width:84px;height:84px;margin:0 auto 20px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:44px;color:#fff;background:${ok ? '#16A34A' : '#E53715'}">${ok ? '✓' : '!'}</div>`
    + `<h1 style="font-size:26px;margin:0 0 10px">${ok ? t[0] : t[2]}</h1><p style="font-size:17px;line-height:1.5;margin:0 0 26px;color:#6B3A2E">${ok ? t[1] : t[3]}</p>`
    + `<a href="${BACK_665}" style="display:block;background:#E53715;color:#fff;text-decoration:none;font-weight:700;font-size:18px;padding:17px 20px;border-radius:16px">${t[4]}</a></main>`
    + (ok || status === 'cancel' ? `<script>setTimeout(function(){location.href=${JSON.stringify(BACK_665)}},${ok ? 700 : 100})</script>` : '')
    + '</body></html>';
}

// ─── Diagnostic : returns the user's Airwallex state ─────────────────────────
//
// Hit this from the authenticated app (or curl with the user's JWT) to see :
//   - the Airwallex customer linked to the user
//   - all payment_consents (any status) belonging to that customer
//   - the most recent PaymentIntents
//
// Useful for diagnosing "why doesn't HPP show my saved card" — we can verify
// in seconds whether the customer has a VERIFIED consent.
router.get('/customer-debug', requireAuth, async (req, res) => {
  try {
    const userId = req.user?.id;
    const role = req.user?.role;
    const Model = _roleModel(role);
    if (!Model) return res.status(403).json({ error: 'Unsupported role.' });

    const user = await Model.findById(userId).lean();
    if (!user) return res.status(404).json({ error: 'User not found.' });

    // v568 — client PARTAGÉ par les 3 profils (utilitaire commun).
    let customerId = null;
    let defaultConsentId = null;
    try {
      const ensured = await ensureAirwallexCustomer({
        userId: user._id.toString(),
        role,
        userDoc: user,
        logTag: 'airwallex.customer-debug',
      });
      customerId = ensured.customerId;
      defaultConsentId = ensured.defaultConsentId;
    } catch (e) {
      return res.status(502).json({
        error: 'Unable to resolve Airwallex customer.',
        details: e?.message || String(e),
      });
    }
    if (!customerId) {
      return res.status(502).json({ error: 'No Airwallex customer for this user.' });
    }

    // List ALL consents (any status) so we can see what's happening — note this
    // bypasses the VERIFIED filter that listPaymentMethods() applies.
    // v568 — `__rawAwxFetch` n'a JAMAIS existé : cette liste était donc
    // toujours nulle et le diagnostic mentait. Vrai appel désormais.
    let allConsents = null;
    try {
      const r = await airwallex.listAllPaymentConsents(customerId);
      allConsents = (r?.items || []).map((c) => ({
        id: c.id,
        status: c.status,
        last4: c?.payment_method?.card?.last4,
        brand: c?.payment_method?.card?.brand,
      }));
    } catch (_) { /* fall through */ }

    // Fallback: use the public listPaymentMethods (which filters to VERIFIED).
    let verifiedConsents = null;
    try {
      verifiedConsents = await airwallex.listPaymentMethods(customerId);
    } catch (e) {
      verifiedConsents = { error: e?.message || String(e) };
    }

    return res.json({
      user: {
        _id: user._id.toString(),
        email: user.email,
        role,
      },
      airwallexCustomer: {
        id: customerId,
        defaultConsentId,
        allConsents,
      },
      verifiedConsents: {
        count: (verifiedConsents?.items || []).length,
        items: (verifiedConsents?.items || []).map((c) => ({
          id: c.id,
          status: c.status,
          last4: c?.payment_method?.card?.last4,
          brand: c?.payment_method?.card?.brand,
          type: c?.next_triggered_by ? `next_by=${c.next_triggered_by}` : null,
          created_at: c.created_at,
        })),
        error: verifiedConsents?.error || null,
      },
      hint:
        'If verifiedConsents.count is 0 but you have a saved card visible in the app, ' +
        'the consent is in PENDING_VERIFICATION or DISABLED state — Airwallex HPP ' +
        'will NOT show it as a saved card. Make a NEW payment with "Save my card" ' +
        'checked at the very FIRST checkout to create a fresh VERIFIED consent.',
    });
  } catch (e) {
    logger.error(`[airwallex.customer-debug] ${e?.message || e}`);
    return res.status(500).json({ error: e?.message || String(e) });
  }
});

module.exports = router;
module.exports.bookingCurrencyForIntent0412 = bookingCurrencyForIntent0412;
module.exports.bridgeCountry0412 = bridgeCountry0412; // 0412 — exposé pour les tests
