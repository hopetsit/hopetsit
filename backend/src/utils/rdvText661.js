'use strict';

// 661 (11/12/2026) — TEXTES d'un rendez-vous « dans la journée » (sans heure, utils/rdvDay661.js).
//
// « dans 5 minutes », « une heure après l'heure prévue »… n'ont pas de sens quand le rendez-vous n'a pas d'heure.
// Pour ces réservations, le gabarit `<type>_day661` (locales/<lang>/notifications.json, 9 langues) remplace le texte
// du type. Le TYPE envoyé ne change pas (route, catégorie de préférences, apps installées) : seul le gabarit change,
// par `templateType` de sendNotification (mémorisé dans data.templateKey, la cloche relit le même texte).
// Quand et à qui la notification part : inchangé (décidé ailleurs).

const DAY661_TEMPLATES = new Set([
  'handover_pickup_overdue', // « remise non validée » : 21 h heure locale du jour (handoverScheduler)
  'service_start_due', //       « c'est l'heure » : 8 h heure locale du jour (bookingController)
  'service_end_soon', //        « fin du service » : 21 h 55 heure locale du dernier jour (bookingController)
]);

/** Gabarit à utiliser pour `type` sur cette réservation : `<type>_day661` si jour seul et variante connue, sinon null. */
function dayTemplate661(booking, type) {
  const t = String(type || '');
  if (!DAY661_TEMPLATES.has(t)) return null;
  try {
    return require('./rdvDay661').isDayOnly(booking) ? `${t}_day661` : null;
  } catch (_) {
    return null;
  }
}

module.exports = { DAY661_TEMPLATES, dayTemplate661 };
