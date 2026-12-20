'use strict';

/**
 * 17/11/2026 (BOB) — vérification d'identité OFFERTE aux gardiens et promeneurs.
 *
 * Mesure du 17/11 : 461 gardiens/promeneurs réels, 10 identités vérifiées (2 %),
 * 24 arrêtés à l'étape « payer 3 € », 0 avis. 41 propriétaires ont ouvert la page de
 * leurs candidats en 30 jours, aucun n'a choisi : on leur demande de payer d'avance un
 * inconnu sans badge ni avis. Le badge « Identité vérifiée » est le seul signal de
 * confiance qu'on peut créer sans première garde.
 *
 * Fonctionnement (aucun changement dans l'app) : l'écran de l'app lit GET /kyc/status ;
 * un compte « none » ou « pending_payment » passe directement à « pending_verification »,
 * donc l'app affiche « Lancer la vérification » sans étape de paiement.
 *
 * On NE pose PAS kycPaidAt : toutes les vues d'argent de l'admin (revenus KYC, liste
 * des paiements, « payés non vérifiés ») filtrent sur kycPaidAt — une vérification
 * offerte n'y apparaît donc jamais comme 3 € encaissés. Le repère est la référence
 * `free_1711_<horodatage>` dans kycPaymentIntentId.
 *
 * 30/11/2026 : PAYANTE de nouveau (décision de Daniel). Gratuité = KYC_FREE_3011=on sur Render.
 * Les comptes déjà passés en offert gardent le droit de lancer leur vérification.
 *
 * Fonctions pures, testées dans tests/kycFree1711.test.js.
 */

const FREE_REF_PREFIX = 'free_1711';

// 30/11/2026 (BOB, décision de Daniel : « je veux remettre payant à 3 € ») — la vérification redevient PAYANTE
// (3 €) pour tout le monde. L'ancien interrupteur KYC_FREE_1711 (allumé par défaut) est IGNORÉ ; la gratuité ne
// revient que si l'on pose KYC_FREE_3011=on sur Render. Les comptes déjà passés en « offert » gardent leur droit de
// lancer la vérification (canStartVerification ne dépend pas de l'interrupteur).
const isFreeEnabled = (env = process.env) =>
  String(env.KYC_FREE_3011 || 'off').trim().toLowerCase() === 'on';

// Exceptions décidées par Daniel le 30/11 : relance gratuite après un refus, même quand la vérification est payante.
// (Promeneuse du 29/11, bloquée par le bouton « Relancer », à qui l'on a écrit que c'était gratuit.)
const FREE_RETRY_EXCEPTIONS = new Set(['6b049b79cb8a7f2b0b8a0e56']);
const isFreeRetryException = (user) => !!user && FREE_RETRY_EXCEPTIONS.has(String(user._id || ''));

// 10/12/2026 (BOB, Daniel : « Oui, on paie ») — HoPetSit offre la vérification (3 €) aux 5 candidates les plus
// actives non vérifiées (≥ 7 candidatures en 30 jours) : Chrystelle, Hanene, Sohane, Nyasia (New York), Noémie.
// Le badge « identité vérifiée » est le seul signal de confiance montrable sans avis. L'offre se pose d'elle-même
// quand la candidate ouvre l'écran de vérification (GET /kyc/status), même si la vérification reste payante.
const FREE_GRANT_1012 = new Set([
  '6adcc56fb7e9fca9415cad10', // Chrystelle
  '6acd6a68cbef88fa5c01443f', // Hanene
  '6ad744d4e58d2c918811cc88', // Sohane
  '6b0f2e47f449a72369ffb141', // Nyasia (New York)
  '6adcbefde4ba7f83e9b8ac52', // Noémie
]);
const isFreeGrantException = (user) => !!user && FREE_GRANT_1012.has(String(user._id || ''));

const isFreeRef = (user) =>
  String((user && user.kycPaymentIntentId) || '').startsWith(FREE_REF_PREFIX);

const newFreeRef = (now = Date.now()) => `${FREE_REF_PREFIX}_${now}`;

// 30/11/2026 (BOB, Daniel : « pourquoi elle peut pas payer 3 € ») — une promeneuse dont la vérification offerte
// a été REFUSÉE par Didit appuyait sur « Relancer » : /kyc/start répondait « paiement requis » (le statut
// `rejected` n'ouvrait aucun droit) et elle croyait devoir payer 3 €. Désormais un refus donne droit à une
// nouvelle tentative GRATUITE, payée ou non avant, dans la limite de KYC_FREE_RETRIES (3 par défaut) — au-delà
// le support humain prend la main (aucun paiement redemandé). Compteur : `kycFreeRetries` sur le profil.
const maxFreeRetries = (env = process.env) => {
  const n = parseInt(String(env.KYC_FREE_RETRIES || '3'), 10);
  return Number.isFinite(n) && n >= 0 ? n : 3;
};

/** Un compte refusé peut-il relancer gratuitement ? */
function canRetryFree(user, env = process.env) {
  if (!user || user.kycStatus !== 'rejected') return false;
  // 20/12/2026 (BOB, Agnès Cataldo : « on me dit de recommencer et de repayer ») — quand la vérification est payante,
  // un compte qui a DÉJÀ PAYÉ ses 3 € puis s'est fait refuser recevait « paiement requis » (5 fois le 20/12) : la
  // relance gratuite ne valait que si la gratuité était allumée. Payer une fois suffit : jamais un 2e paiement.
  if (!isFreeEnabled(env) && !isFreeRetryException(user) && !user.kycPaidAt) return false;
  return (Number(user.kycFreeRetries) || 0) < maxFreeRetries(env);
}

/** Ce compte doit-il passer en « offert » maintenant ? */
function shouldGrantFree(user, env = process.env) {
  if (!user || (!isFreeEnabled(env) && !isFreeGrantException(user))) return false;
  if (user.kycPaidAt) return false; // a déjà payé : son parcours ne change pas
  const s = user.kycStatus || 'none';
  return s === 'none' || s === 'pending_payment';
}

/** Le compte a-t-il le droit de lancer la vérification (payée OU offerte) ? */
function canStartVerification(user) {
  if (!user || user.kycStatus !== 'pending_verification') return false;
  return !!user.kycPaidAt || isFreeRef(user);
}

/** Prix affiché par l'app (elle lit `price` dans GET /kyc/status). */
const displayedPrice = (basePrice, env = process.env) => (isFreeEnabled(env) ? 0 : basePrice);

module.exports = {
  FREE_REF_PREFIX,
  isFreeEnabled,
  isFreeRef,
  newFreeRef,
  shouldGrantFree,
  canStartVerification,
  displayedPrice,
  maxFreeRetries,
  canRetryFree,
  isFreeRetryException,
  isFreeGrantException,
};
