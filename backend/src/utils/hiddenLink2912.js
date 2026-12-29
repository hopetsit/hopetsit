/**
 * 29/12/2026 (relevé du contrôle de ZOE du 29/12, constats C1 et C3) — LIENS D'E-MAIL SUR UNE DEMANDE MASQUÉE.
 *
 * Une demande masquée (`hidden: true` : modération, ou demande qui attend l'ouverture de l'app) n'existe plus pour un
 * tiers : GET /posts/by-id/:id répond 404 et le résumé du fil ne la montre plus (services/chatContext0812). Les deux
 * pages ouvertes par un lien signé d'e-mail, SANS connexion, la montraient encore au candidat d'avant le masquage :
 *   · « proposition de prix »     GET /price-offer/:token  (dates, ville, prix proposé, ce qu'il toucherait) ;
 *   · « es-tu toujours libre ? »  GET /sitter-free/:token  (dates, ville).
 *
 * Règle — la MÊME que le résumé du fil (chatContext0812.hiddenForCandidate2812) : demande masquée ET aucune
 * réservation sur cette candidature → la page n'affiche plus rien de la demande. Avec une réservation, le candidat
 * garde l'accès, comme dans le fil.
 *   · Le lecteur d'un tel lien est toujours le CANDIDAT (le jeton désigne sa candidature), jamais le propriétaire.
 *   · Une demande introuvable (supprimée) n'est PAS traitée ici : comportement inchangé.
 *   · Réservation illisible (erreur de lecture) : on masque, jamais l'inverse.
 * Lecture seule : rien n'est écrit. Les réponses elles-mêmes (services/priceOffer2211.respond, partagé avec l'app ;
 * services/sitterFree1011.answerYes / answerNo) ne sont pas touchées.
 */
async function maskedForCandidate2912({ app, post } = {}) {
  if (!post || post.hidden !== true) return false;
  const raw = app && app.bookingId;
  const id = raw ? String(raw._id || raw) : '';
  if (!id) return true;
  try {
    return !(await require('../models/Booking').exists({ _id: id }));
  } catch (_) {
    return true;
  }
}

module.exports = { maskedForCandidate2912 };
