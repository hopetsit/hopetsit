/**
 * Sprint 8 step 6 — optional Sentry error tracking.
 * Active only when SENTRY_DSN_BACKEND is set; otherwise a no-op.
 */
const logger = require('./logger');
const { scrubEvent, scrubDsc, scrubEnvelope } = require('./sentryScrub2812');

let Sentry = null;
let initialised = false;

// 28/12/2026 (BOB) — les réglages passés au SDK, à part pour être testés tels quels (tests/sentryScrub2812.test.js).
// `beforeSend` et `beforeSendTransaction` : tout rapport passe par scrubEvent juste avant de partir — plus de
// jeton de connexion, de cookie, de corps de requête ni de lien signé chez Sentry (détail :
// utils/sentryScrub2812.js). `sendDefaultPii: false` est déjà le réglage par défaut du SDK : écrit ici pour
// que personne ne l'allume sans le voir. Le reste des réglages est inchangé.
const buildOptions = (dsn) => ({
  dsn,
  environment: process.env.NODE_ENV || 'development',
  tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE || '0'),
  sendDefaultPii: false,
  beforeSend: scrubEvent,
  beforeSendTransaction: scrubEvent,
});

// 28/12/2026 (BOB) — ce qui voyage AUTOUR du rapport (l'en-tête de chaque envoi, et l'en-tête « baggage » ajouté
// aux appels sortants du serveur) ne passe pas par `beforeSend` : deux crochets du client s'en chargent.
const hookClient = (sdk, client) => {
  const target = client || (typeof sdk.getClient === 'function' ? sdk.getClient() : null);
  if (!target || typeof target.on !== 'function') return false;
  target.on('createDsc', scrubDsc);
  target.on('beforeEnvelope', scrubEnvelope);
  return true;
};

const init = () => {
  if (initialised) return Sentry;
  const dsn = process.env.SENTRY_DSN_BACKEND;
  if (!dsn) return null;
  try {
    Sentry = require('@sentry/node');
    const client = Sentry.init(buildOptions(dsn));
    if (!hookClient(Sentry, client)) logger.warn('[sentry] crochets de nettoyage non branchés (client introuvable)');
    initialised = true;
    logger.info('[sentry] initialised');
    return Sentry;
  } catch (e) {
    logger.warn('[sentry] init failed', e.message || e);
    return null;
  }
};

const captureException = (err, context) => {
  if (!Sentry) return;
  try {
    if (context) Sentry.setContext('details', context);
    Sentry.captureException(err);
  } catch (_) { /* noop */ }
};

module.exports = { init, captureException, buildOptions };
