'use strict';

// 661 (11/12/2026) — RENDEZ-VOUS « DANS LA JOURNÉE » (demande « jour seul », décision de Daniel du 10/12).
//
// Une demande sans heure ne porte que le JOUR, enregistré à minuit UTC (`dayOnly: true`, créneau « All Day »).
// Tout ce qui se calculait sur cet instant partait au mauvais moment : code de remise ouvert « 2 h avant le début »
// = 22 h UTC LA VEILLE (23 h à Paris, 16 h la veille à Dallas), « en retard » à 1 h du matin, suivi en direct fermé
// à midi UTC le jour même…
//
// Règle : pour un rendez-vous sans heure, la journée du rendez-vous va de 7 h à 22 h, heure LOCALE du lieu du
// service. Le code de remise est accepté dès 0 h le jour même (jamais la veille) ; les notifications ne partent
// pas la nuit ; « en retard » et la fin du service se jugent en fin de journée locale.
//
// Une réservation AVEC heure ne passe jamais par ici (isDayOnly === false) : comportement d'avant, à l'identique.
// Fonctions pures, sauf ensureTimeZone (lecture + écriture du fuseau sur la réservation, best-effort).

const sd650 = require('./serviceDay650');

const OPEN_HOUR = 7;           // début « utile » de la journée (rappels aux candidats, demande encore ouverte)
// 11/12 (session, après l'échec de flo2310_fullChain) — la REMISE elle-même n'est jamais refusée le jour du
// rendez-vous : le code est accepté dès 0 h, heure locale (une promenade à 6 h 30 existe, et un fuseau mal deviné
// ne doit pas bloquer une vraie remise ni le paiement qui en dépend). Jamais la veille.
const HANDOVER_OPEN_HOUR = 0;
const MORNING_NOTIFY_HOUR = 8; // premières notifications du jour (fin de la « nuit » des rappels : 22 h – 8 h)
const OVERDUE_HOUR = 21;       // « remise non validée » : en fin de journée, avant la nuit
const CLOSE_HOUR = 22;         // fin de la journée du rendez-vous
const DEFAULT_TZ = 'Europe/Paris';
const CURRENCY_TZ = { USD: 'America/Chicago', GBP: 'Europe/London' };

const r615 = () => require('../services/applicationReminder615');

/** Fuseau IANA utilisable par Intl, sinon ''. */
function validTz(tz) {
  if (typeof tz !== 'string' || !tz.trim()) return '';
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz.trim() }).format(new Date(0));
    return tz.trim();
  } catch (_) {
    return '';
  }
}

/** Le créneau porte-t-il une heure (« 14:00 », « 9h », « 10:00 - 12:00 ») ? Même règle que handoverScheduler. */
function slotHasHour(timeSlot) {
  const slot = String(timeSlot || '').trim().toLowerCase().replace(/\s+/g, '');
  return /^\d{1,2}(?:[:h]\d{0,2})?$|^\d{1,2}[:h]/.test(slot);
}

/** Réservation (ou candidature) « dans la journée » : jour seul ET aucune heure dans le créneau. */
function isDayOnly(b) {
  return !!b && b.dayOnly === true && !slotHasHour(b.timeSlot);
}

/** Jours locaux du rendez-vous : serviceDay / endDay, sinon le jour UTC des dates (minuit UTC = le jour choisi). */
function bookingDays(b) {
  const x = b || {};
  const startDay = sd650.cleanDay(x.serviceDay) || sd650.utcDay(x.startDate || x.date || x.serviceDate);
  let endDay = sd650.cleanDay(x.endDay) || sd650.utcDay(x.endDate) || startDay;
  if (startDay && endDay && endDay < startDay) endDay = startDay;
  return { startDay, endDay };
}

/**
 * Fuseau du lieu du service : celui posé sur la réservation (`timeZone661`), sinon le propriétaire peuplé
 * (position / pays), sinon la devise (USD → Chicago, GBP → Londres), sinon Paris.
 */
function bookingTimeZone(b, owner) {
  const x = b || {};
  const own = validTz(x.timeZone661);
  if (own) return own;
  const o = owner || (x.ownerId && typeof x.ownerId === 'object' && x.ownerId._id ? x.ownerId : null);
  if (o && (o.location || o.country)) {
    try {
      const tz = validTz(r615().ownerTimeZone(null, o));
      if (tz) return tz;
    } catch (_) { /* repli ci-dessous */ }
  }
  const cur = String((x.pricing && x.pricing.currency) || '').toUpperCase();
  return CURRENCY_TZ[cur] || DEFAULT_TZ;
}

/** Instant réel de « jour à HH:00, heure locale de tz ». null si le jour est illisible. */
function localAt(day, hour, tz) {
  const s = sd650.cleanDay(day);
  if (!s) return null;
  const [y, m, d] = s.split('-').map(Number);
  const wall = new Date(Date.UTC(y, m - 1, d, hour, 0, 0, 0));
  return r615().wallToInstant(wall, validTz(tz) || DEFAULT_TZ);
}

/**
 * Fenêtre d'un rendez-vous sans heure : { startDay, endDay, tz, opensAt (7 h le 1er jour), morningAt (8 h le 1er jour),
 * overdueAt (21 h le 1er jour), closesAt (22 h le dernier jour) }. null si ce n'est pas un rendez-vous sans heure ou
 * si le jour est illisible.
 */
function dayWindow(b, owner) {
  if (!isDayOnly(b)) return null;
  const { startDay, endDay } = bookingDays(b);
  if (!startDay) return null;
  const tz = bookingTimeZone(b, owner);
  const opensAt = localAt(startDay, HANDOVER_OPEN_HOUR, tz);
  const closesAt = localAt(endDay || startDay, CLOSE_HOUR, tz);
  if (!opensAt || !closesAt) return null;
  return {
    startDay,
    endDay: endDay || startDay,
    tz,
    opensAt,
    morningAt: localAt(startDay, MORNING_NOTIFY_HOUR, tz),
    overdueAt: localAt(startDay, OVERDUE_HOUR, tz),
    closesAt,
  };
}

/** Début / fin réels d'une DEMANDE « jour seul » (heure murale) : 7 h le 1er jour, 22 h le dernier. null sinon. */
function postWindow(post, tz) {
  const p = post || {};
  if (p.dayOnly !== true) return null;
  const { startDay, endDay } = sd650.postDays(p);
  if (!startDay) return null;
  return {
    start: localAt(startDay, OPEN_HOUR, tz),
    end: localAt(endDay || startDay, CLOSE_HOUR, tz),
  };
}

/**
 * Pose `timeZone661` sur une réservation « dans la journée » qui ne l'a pas encore (réservations créées avant 661) :
 * lieu de la demande liée (candidature → demande), sinon le propriétaire. Best-effort, jamais bloquant ; ne fait
 * rien pour une réservation avec heure. Modifie aussi le document passé, pour les calculs qui suivent.
 */
async function ensureTimeZone(booking) {
  try {
    if (!booking || !isDayOnly(booking) || validTz(booking.timeZone661)) return booking;
    const Application = require('../models/Application');
    const Post = require('../models/Post');
    const Owner = require('../models/Owner');
    const app = await Application.findOne({ bookingId: booking._id }).select('postId').lean();
    const post = app && app.postId ? await Post.findById(app.postId).select('location').lean() : null;
    const ownerId = booking.ownerId && booking.ownerId._id ? booking.ownerId._id : booking.ownerId;
    const owner = ownerId ? await Owner.findById(ownerId).select('location country').lean() : null;
    let tz = '';
    if (post || owner) tz = validTz(r615().ownerTimeZone(post, owner));
    if (!tz) tz = bookingTimeZone(booking, null);
    booking.timeZone661 = tz;
    const Booking = require('../models/Booking');
    await Booking.updateOne({ _id: booking._id }, { $set: { timeZone661: tz } });
  } catch (_) { /* repli : fuseau par défaut dans bookingTimeZone */ }
  return booking;
}

module.exports = {
  OPEN_HOUR, HANDOVER_OPEN_HOUR, MORNING_NOTIFY_HOUR, OVERDUE_HOUR, CLOSE_HOUR, DEFAULT_TZ,
  validTz, slotHasHour, isDayOnly, bookingDays, bookingTimeZone, localAt, dayWindow, postWindow, ensureTimeZone,
};
