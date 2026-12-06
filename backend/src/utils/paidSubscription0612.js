/**
 * 06/12/2026 (BOB, « fais le mieux » de Daniel) — un abonnement OFFERT n'ouvre plus
 * le partage du numéro / de l'adresse avant paiement.
 *
 * Constat mesuré en production : le verrou des contacts (seuil 700 comptes) est actif,
 * mais « abonnement actif » le lève — or le Premium est offert à presque tous les
 * inscrits (bouton admin « Offrir Premium », code promo). Résultat : presque tout le
 * monde pouvait donner son numéro avant de payer, alors que la 655 masque les
 * coordonnées partout ailleurs. Règle : seul un abonnement PAYÉ compte ; une
 * réservation payée entre les deux personnes (et le staff) ouvre toujours.
 *
 * Coupe-circuit sans republier : CONTACTS_PAID_SUB_0612=off sur Render (retour à
 * « tout abonnement actif »).
 */
const FREE_PROVIDERS = new Set([
  'promo', 'admin_gift', 'staff_free', 'premium_credit', 'pawpoints', 'trial', 'free', 'gift',
]);

function enabled() {
  return String(process.env.CONTACTS_PAID_SUB_0612 || '').toLowerCase() !== 'off';
}

function hasActiveDate(sub, now) {
  if (!sub) return false;
  return ['currentPeriodEnd', 'familyExpiry', 'pawspotExpiry', 'premiumExpiry']
    .some((k) => sub[k] && new Date(sub[k]) > now);
}

const providerOf = (line) => String((line && line.paymentProvider) || '').toLowerCase().trim();
const isFreeProvider = (p) => !p || FREE_PROVIDERS.has(p);

/** Identifiants des paiements remboursés (notification Apple REFUND, etc.). */
function refundedIds(subs) {
  const out = new Set();
  for (const sub of subs) {
    for (const pm of (Array.isArray(sub.payments) ? sub.payments : [])) {
      if (pm && pm.refundedAt && pm.paymentIntentId) out.add(String(pm.paymentIntentId));
      if (pm && pm.refundedAt && pm.transactionId) out.add(String(pm.transactionId));
    }
  }
  return out;
}

/** Ligne d'activation (`history`) payante et encore en cours. */
function isPaidLiveHistoryLine(h, now, refunded) {
  if (!h) return false;
  if (isFreeProvider(providerOf(h))) return false;
  if (h.revokedAt) return false;
  if (refunded && h.paymentId && refunded.has(String(h.paymentId))) return false;
  return !h.expiresAt || new Date(h.expiresAt) > now;
}

/**
 * Ligne comptable (`payments`) payante et encore en cours. Le chemin
 * /subscriptions/confirm n'écrit QUE cette liste (pas `history`) : sans elle, un
 * abonné qui a payé par carte après un cadeau resterait verrouillé à tort.
 * Montant 0 (staff_free, PawPoints) = offert. Sans date de fin, la ligne ne prouve rien.
 */
function isPaidLivePaymentLine(pm, now) {
  if (!pm) return false;
  if (isFreeProvider(providerOf(pm))) return false;
  if (pm.refundedAt) return false;
  if (!(Number(pm.amount) > 0)) return false;
  return !!pm.periodEnd && new Date(pm.periodEnd) > now;
}

/**
 * Décision PAR PERSONNE : `subs` = tous les documents d'abonnement de ses profils
 * (propriétaire / gardien / promeneur). Il faut raisonner sur l'ensemble, car la
 * synchronisation entre profils (syncSubscriptionAcrossRoles) recopie les DATES sur
 * les profils frères SANS recopier les lignes : document par document, un cadeau
 * recopié ressemblerait à un « ancien abonnement sans trace », donc payé.
 *  - aucune date en cours sur aucun profil → non ;
 *  - une ligne payante en cours (history ou payments) sur l'un des profils → oui ;
 *  - AUCUNE ligne nulle part (abonnement d'avant le suivi) → considéré payé ;
 *  - des lignes, mais aucune payante en cours (cadeau, promo, PawPoints) → non.
 */
function isPaidActivePerson(subs, now = new Date()) {
  const list = (Array.isArray(subs) ? subs : [subs]).filter(Boolean);
  if (!list.some((sub) => hasActiveDate(sub, now))) return false;
  const refunded = refundedIds(list);
  let lines = 0;
  for (const sub of list) {
    const history = (Array.isArray(sub.history) ? sub.history : []).filter(Boolean);
    const payments = (Array.isArray(sub.payments) ? sub.payments : []).filter(Boolean);
    lines += history.length + payments.length;
    if (history.some((h) => isPaidLiveHistoryLine(h, now, refunded))) return true;
    if (payments.some((pm) => isPaidLivePaymentLine(pm, now))) return true;
  }
  return lines === 0;
}

/** Un seul document (même règle, sans les profils frères). */
function isPaidActiveSubscription(sub, now = new Date()) {
  return isPaidActivePerson([sub], now);
}

/**
 * 656 — la personne a un abonnement EN COURS, mais seulement OFFERT (cadeau admin, code
 * promo, PawPoints) : sert à l'app pour ne pas lui proposer « Voir les abonnements » sur
 * la feuille « contacts verrouillés » (elle en a déjà un). Aucun abonnement → false.
 */
function isOfferedOnlyPerson(subs, now = new Date()) {
  const list = (Array.isArray(subs) ? subs : [subs]).filter(Boolean);
  if (!list.some((sub) => hasActiveDate(sub, now))) return false;
  return !isPaidActivePerson(list, now);
}

module.exports = { enabled, isPaidActiveSubscription, isPaidActivePerson, isOfferedOnlyPerson, FREE_PROVIDERS };
