'use strict';

/**
 * 667 (17/12/2026, Daniel : « jamais deux débits, jamais "payée" sans paiement ») — OÙ EN EST UNE INTENTION DE PAIEMENT ?
 *
 * Avant de créer une NOUVELLE intention, on relit l'ancienne. Trois trous fermés ici :
 *   · intention « en cours » (PENDING, PENDING_REVIEW, REQUIRES_CAPTURE) : elle était jugée « non réutilisable », donc
 *     détachée et remplacée → la personne pouvait payer deux fois ;
 *   · lecture impossible (réseau, panne) : même chose, une nouvelle intention partait sans savoir si la 1re était payée ;
 *   · « Annuler » sur l'écran de paiement alors que la carte venait d'être débitée : Airwallex refusait l'annulation,
 *     le serveur détachait quand même l'intention, et le prochain « Payer » débitait une 2e fois.
 *
 * États : 'paid' (argent pris) | 'processing' (banque en train de répondre : on attend) | 'open' (aucune carte acceptée :
 * on peut la rouvrir) | 'dead' (annulée, expirée) | 'missing' (inconnue d'Airwallex) | 'unknown' (illisible : on ne crée rien).
 * Coupe-circuit : INTENT_STATE_667=off → 'unknown' et 'processing' laissent créer une intention, comme avant.
 */
const enabled = () => !/^(off|0|false|no)$/i.test(String(process.env.INTENT_STATE_667 || '').trim());

const OPEN = new Set(['REQUIRES_PAYMENT_METHOD', 'REQUIRES_CONFIRMATION', 'REQUIRES_CUSTOMER_ACTION']);
const PROCESSING = new Set(['PENDING', 'PENDING_REVIEW', 'PROCESSING', 'REQUIRES_CAPTURE']);
const DEAD = new Set(['CANCELLED', 'CANCELED', 'EXPIRED', 'FAILED']);

const stateOf = (pi) => {
  const st = String((pi && pi.status) || '').trim().toUpperCase();
  if (st === 'SUCCEEDED') return 'paid';
  if (OPEN.has(st)) return 'open';
  if (PROCESSING.has(st)) return 'processing';
  if (DEAD.has(st)) return 'dead';
  return 'unknown';
};

// Inconnue d'Airwallex, ou Airwallex pas configuré du tout (aucun débit possible dans les deux cas).
const isMissing = (e) => !!e && (Number(e.status) === 404 || /not[ _-]?found|does not exist|missing in env/i.test(`${e.code || ''} ${e.message || ''}`));

/** Lit l'intention chez Airwallex. Ne lève jamais. @returns {Promise<{state:string, pi:object|null, error?:Error}>} */
async function read(intentId, retrieve) {
  try {
    const pi = await retrieve(intentId);
    return { state: stateOf(pi), pi: pi || null };
  } catch (error) {
    return { state: isMissing(error) ? 'missing' : 'unknown', pi: null, error };
  }
}

/** Réponse à donner quand on ne doit PAS créer d'intention, ou null s'il n'y a pas de raison de refuser. */
const refusal = (state, intentId) => {
  if (state === 'paid') {
    return { status: 400, body: { error: 'Payment already completed for this booking.', code: 'PAYMENT_ALREADY_SUCCEEDED', paymentIntentId: intentId } };
  }
  if (!enabled()) return null;
  if (state === 'processing') {
    return { status: 409, body: { error: 'Your payment is being processed. Nothing else will be charged. Please check again in a moment.', code: 'PAYMENT_PROCESSING', paymentIntentId: intentId } };
  }
  if (state === 'unknown') {
    return { status: 503, body: { error: 'We could not check your previous payment. Nothing was charged. Please try again in a moment.', code: 'PAYMENT_STATUS_UNKNOWN', paymentIntentId: intentId } };
  }
  return null;
};

module.exports = { enabled, stateOf, isMissing, read, refusal };
