/**
 * 29/12/2026 (relevés des contrôles de ZOE du 29/12) — DEMANDE MASQUÉE OU SUPPRIMÉE : les règles communes.
 *
 * Une demande masquée (`hidden: true` : modération, compte bloqué, ou demande qui attend l'ouverture de l'app) n'existe
 * plus pour un tiers : GET /posts/by-id/:id répond 404. Une demande supprimée non plus. Deux règles, une par question.
 *
 * 1) « Ce candidat peut-il encore LIRE quelque chose de cette demande ? » — maskedForCandidate2912.
 *    Demande masquée, ou supprimée alors que la candidature garde son identifiant, ET aucune réservation QUI TIENT sur
 *    cette candidature → non. Une réservation refusée, annulée ou remboursée ne protège plus (elle se lit toujours par
 *    ses propres routes, dans Réservations). Une réservation en cours, payée ou terminée garde l'accès.
 *    Sert à : la réponse à une proposition de prix par l'app (montants), l'avis « les dates ont changé », l'avis
 *    « le service a changé ». Le résumé du fil applique la même règle sur ses propres lectures
 *    (services/chatContext0812.hiddenForCandidate2812).
 *    · Réservation illisible (erreur de lecture) : on masque, jamais l'inverse.
 *    · `app` = la candidature telle qu'en base (postId et bookingId NON peuplés).
 *
 * 2) « Peut-on encore RÉPONDRE par un lien d'e-mail ? » — closedForLink2912.
 *    Demande introuvable, masquée ou fermée → la page du lien signé n'affiche plus rien et ne propose plus de bouton
 *    (410, « cette demande n'est plus ouverte »), avec ou sans réservation : c'est la condition sous laquelle la
 *    réponse elle-même échouerait (services/priceOffer2211.respond, services/sitterFree1011.postBlocker).
 *    Une demande seulement retirée des listes pour silence (`silentMasked2712At`) n'est pas concernée : voulu.
 *    Pages : GET /price-offer/:token et GET /sitter-free/:token. Le lecteur d'un tel lien est toujours le candidat.
 *
 * Lecture seule : rien n'est écrit. Les réponses elles-mêmes (respond, answerYes, answerNo) ne sont pas touchées.
 * Tests : tests/emailLinksHidden2912.test.js, tests/hiddenRequestRest2912.test.js.
 */
const DEAD_BOOKING_2912 = ['rejected', 'cancelled', 'refunded'];

async function maskedForCandidate2912({ app, post } = {}) {
  const gone = !post && !!(app && app.postId);
  if (!gone && !(post && post.hidden === true)) return false;
  const raw = app && app.bookingId;
  const id = raw ? String(raw._id || raw) : '';
  if (!id) return true;
  try {
    return !(await require('../models/Booking').exists({ _id: id, status: { $nin: DEAD_BOOKING_2912 } }));
  } catch (_) {
    return true;
  }
}

/** Pur. Vrai = la page du lien d'e-mail ne montre plus rien de la demande. */
const closedForLink2912 = (post) => !post || post.hidden === true || post.status === 'closed' || !!post.closedAt;

// Refus du choix d'un candidat sur une demande qui n'est plus en ligne (code REQUEST_OFFLINE), dans la langue du propriétaire.
const OFFLINE_MSG_2912 = {
  fr: "Cette demande n'est plus en ligne. Tu ne peux pas choisir de candidat pour l'instant.",
  en: "This request is no longer online. You can't choose a candidate right now.",
  es: 'Esta solicitud ya no está en línea. Por ahora no puedes elegir a un candidato.',
  de: 'Diese Anfrage ist nicht mehr online. Du kannst im Moment keinen Bewerber auswählen.',
  it: 'Questa richiesta non è più online. Per ora non puoi scegliere un candidato.',
  pt: 'Este pedido já não está online. Por agora não podes escolher um candidato.',
  ko: '이 요청은 더 이상 온라인에 없습니다. 지금은 지원자를 선택할 수 없습니다.',
  ja: 'この依頼は現在公開されていません。今は候補者を選べません。',
  pl: 'Ta prośba nie jest już online. Na razie nie możesz wybrać kandydata.',
};
const requestOfflineMessage2912 = (locale) => OFFLINE_MSG_2912[String(locale || '').slice(0, 2).toLowerCase()] || OFFLINE_MSG_2912.en;

module.exports = { DEAD_BOOKING_2912, maskedForCandidate2912, closedForLink2912, requestOfflineMessage2912 };
