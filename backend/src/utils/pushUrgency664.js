'use strict';

/**
 * 664 (BOB, essai de Daniel du 13/12/2026) — iPhone : la notification arrivait dans le Centre de notifications, sans
 * bannière ni son. La capture montre un mode de concentration (« Pendant W… ») : iOS y range les notifications
 * ordinaires en silence, et le résumé programmé les retarde. Apple prévoit le niveau « time-sensitive » pour ce qui
 * demande d'agir maintenant (rendez-vous, accord, paiement) : il passe le mode de concentration et le résumé, si la
 * personne le permet (iOS lui demande, et elle peut le couper app par app).
 *
 * Réservé aux étapes d'un dossier où quelqu'un attend une réponse. JAMAIS pour une annonce, une alerte « près de chez
 * toi », une relance ou une promotion (règle d'Apple, et respect du mode de concentration choisi par la personne).
 * Une app sans le droit correspondant (≤ 663) reçoit exactement la même notification ordinaire qu'avant.
 * Coupe-circuit sans redéploiement : PUSH_URGENCY_664=off.
 */
const URGENT_TYPES_664 = new Set([
  // quelqu'un attend ma réponse
  'application_new', 'price_offer_2211', 'application_accepted', 'booking_new', 'booking_accepted', 'booking_mutually_accepted',
  'pre_meet_proposed', 'pre_meet_rescheduled', 'pre_meet_h1', // 668 — rencontre gratuite (pas les relances d'après)
  // l'argent du dossier
  'booking_paid', 'booking_paid_owner', 'payment_failed',
  // le jour J
  'service_start_due', 'service_start_due_day661', 'handover_pickup_soon', 'handover_pickup_overdue', 'handover_code_669',
  'handover_pickup_overdue_day661', 'handover_picked_up', 'handover_return_soon', 'handover_returned',
]);

const on = () => String(process.env.PUSH_URGENCY_664 || '').trim().toLowerCase() !== 'off';

/** Champs `aps` à ajouter (vide = notification ordinaire). Pure. */
function apsUrgency664(type) {
  if (!on()) return {};
  return URGENT_TYPES_664.has(String(type || '').trim().toLowerCase()) ? { 'interruption-level': 'time-sensitive' } : {};
}

module.exports = { URGENT_TYPES_664, apsUrgency664 };
