'use strict';

/**
 * 667 (17/12/2026) — LES ESSAIS DE CARTE REFUSÉS APPARAISSENT DANS /admin/payment-attempts-0412.
 *
 * Constaté sur le 1er vrai paiement (16/12) : la carte a été refusée une fois, la 2e est passée, et le journal de
 * l'admin ne montrait rien. Cause : le webhook n'écoutait que `payment_intent.failed`. Or, chez Airwallex, une carte
 * refusée ne fait PAS échouer l'intention : elle revient à REQUIRES_PAYMENT_METHOD et seul l'événement
 * `payment_intent.requires_payment_method` part (plus les événements `payment_attempt.*`, si l'abonnement au webhook
 * les comprend). Le refus ne repasse par aucune de nos routes quand la personne réessaie sur la même page.
 *
 * Trois sources, une seule ligne par essai (clé : l'identifiant de l'essai, `attemptId`) :
 *   · les événements du webhook ;
 *   · l'intention relue par create-payment-intent / confirm-payment (`latest_payment_attempt`) ;
 *   · au paiement réussi, la liste des essais de l'intention (GET /pa/payment_attempts, lecture seule) : elle retrouve
 *     le 1er refus même si aucun événement n'est arrivé.
 * Jamais bloquant, jamais d'exception, aucune donnée de carte : un code de refus, un montant, une devise.
 */
const logger = require('../utils/logger');

const up = (v) => String(v == null ? '' : v).trim().toUpperCase();
const FAILED = new Set(['FAILED', 'AUTHENTICATION_FAILED', 'AUTHORIZATION_FAILED', 'CAPTURE_FAILED', 'RISK_DECLINED', 'DECLINED', 'EXPIRED']);
const FAILED_EVENTS = new Set([
  'payment_attempt.authentication_failed', 'payment_attempt.authorization_failed', 'payment_attempt.capture_failed',
  'payment_attempt.failed_to_process', 'payment_attempt.risk_declined', 'payment_attempt.expired',
]);

/** Code de refus lisible, sans donnée personnelle (ex. INSUFFICIENT_FUNDS, AUTHORIZATION_FAILED). */
const codeOf = (a) => up((a && ((a.failure && a.failure.code) || a.failure_code
  || (a.authentication_data && a.authentication_data.failure_code))) || '').replace(/[^A-Z0-9_.-]/g, '_').slice(0, 50);
const messageOf = (a) => String((a && ((a.failure && a.failure.message) || a.failure_message)) || '').slice(0, 250);

/** Cet essai est-il un refus ? Un essai abandonné (CANCELLED) ou en cours n'en est pas un. */
const isFailed = (a) => !!a && (FAILED.has(up(a.status)) || (!up(a.status) && !!codeOf(a)));

/** Écrit UNE ligne pour un essai refusé. Renvoie une promesse qui ne rejette jamais. */
async function recordFailed(attempt, { booking = null, intentId = '', step = 'webhook', eventName = '', force = false } = {}) {
  try {
    if (!attempt || (!force && !isFailed(attempt))) return null;
    const code = codeOf(attempt) || up(String(eventName).split('.')[1]) || up(attempt.status) || 'UNKNOWN';
    return await require('./paymentAttempt0412').record({
      step,
      code: `CARD_REFUSED:${code}`,
      message: [eventName, messageOf(attempt)].filter(Boolean).join(' — '),
      attemptId: String(attempt.id || ''),
      bookingId: booking ? (booking._id || booking) : null,
      ownerId: booking && booking.ownerId ? (booking.ownerId._id || booking.ownerId) : null,
      paymentIntentId: String(attempt.payment_intent_id || intentId || ''),
      currency: attempt.currency || '',
      amount: attempt.amount === undefined ? null : attempt.amount,
      at: attempt.created_at || null,
    });
  } catch (e) {
    logger.warn(`[cardAttempts667] ligne non écrite : ${e && e.message ? e.message : e}`);
    return null;
  }
}

/** Dernier essai d'une intention relue : journalisé s'il est refusé. */
const recordFromIntent = (pi, opts = {}) => recordFailed(pi && (pi.latest_payment_attempt || pi.latestPaymentAttempt), { intentId: pi && pi.id, ...opts });

/**
 * Paiement RÉUSSI : les essais refusés qui l'ont précédé (lecture de la liste chez Airwallex). Arrière-plan.
 * @returns {Promise<number>} lignes écrites
 */
async function recordHistory(intentId, { booking = null, step = 'confirm', list } = {}) {
  try {
    if (!intentId) return 0;
    const fn = list || require('./airwallexService').listPaymentAttempts;
    if (typeof fn !== 'function') return 0;
    const r = await fn(intentId);
    const items = Array.isArray(r) ? r : ((r && r.items) || []);
    let n = 0;
    for (const a of items) {
      if (!isFailed(a)) continue;
      // eslint-disable-next-line no-await-in-loop
      if (await recordFailed(a, { booking, intentId, step })) n += 1;
    }
    return n;
  } catch (e) {
    logger.warn(`[cardAttempts667] essais de ${intentId} non relus : ${e && e.message ? e.message : e}`);
    return 0;
  }
}

module.exports = { FAILED_EVENTS, isFailed, codeOf, recordFailed, recordFromIntent, recordHistory };
