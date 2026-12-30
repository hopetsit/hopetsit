'use strict';

/**
 * 2910 (BOB, ordre de Daniel « fais tout pour que les propriétaires reviennent et paient ») —
 * RELANCE DE PAIEMENT : un propriétaire a CHOISI un gardien (réservation `agreed` / `accepted`,
 * paiement `pending`) puis s'est arrêté devant la page de carte. Rien ne le rattrapait.
 *
 *   · r1 : 1 h après le choix ; r2 : 24 h après r1 ; 2 au maximum, jamais 2 fois le même créneau ;
 *   · arrêt dès que la réservation est payée, annulée, refusée, ou que le service a commencé ;
 *   · jamais la nuit (21 h → 9 h, fuseau du propriétaire : sa position, sinon son pays, sinon la devise :
 *     New York en USD, Paris sinon) ; comptes test et staff exclus ;
 *   · contenu = la notification existante `booking_accepted` (« Réservation acceptée · procède au
 *     paiement », bouton Payer → /bookings/<id>), dans la langue du compte, par les 3 canaux du
 *     notificationSender (e-mail, cloche, téléphone si l'app est installée).
 * 2211 — réservation « payer plus tard » (`payLater2211`) : mêmes 2 relances au maximum, mais à la moitié du délai
 * puis à 44/48 du délai (24 h et 44 h pour 48 h), avec le gabarit qui dit le temps restant. Les autres : inchangé.
 * Registre sur la réservation : `paymentReminder2910.sent[]`. PAYMENT_REMINDER_2910=off pour couper.
 * 30/12/2026 (BOB, ordre écrit de Daniel : « Oui, corrige ») — PAGE DE CARTE REFERMÉE. Quand le propriétaire referme la
 * page de carte, l'app appelle `POST /bookings/:id/cancel-payment-intent`, qui passe le PAIEMENT à `cancelled` (la
 * réservation, elle, reste `agreed` / `accepted` et se paie toujours). La règle ne lisait que `pending` : le cas pour
 * lequel elle existe (« s'est arrêté devant la page de carte ») n'était donc jamais relancé. Vu sur un vrai compte le
 * 30/12 (choix 14 h 03, page refermée 14 h 04, simulation : réservation absente). Désormais ce cas est relancé comme
 * les autres, mêmes créneaux, mêmes garde-fous. Une réservation ANNULÉE (statut `cancelled`) ou un paiement ÉCHOUÉ
 * (`failed`) ne le sont toujours pas. Coupe-circuit sans republier : PAYMENT_REMINDER_CLOSED_3012=off.
 * Simulation : GET /admin/payment-reminder-2910 (routes/adminPaymentReminder2910.js).
 */
const logger = require('../utils/logger');
const { decrypt } = require('../utils/encryption');
const { TEST_EMAIL_RE } = require('../utils/testAccount2809');

const TICK_MS = 30 * 60 * 1000;
const R1_DELAY = 60 * 60 * 1000;          // 1 h après le choix
const R2_DELAY = 24 * 60 * 60 * 1000;     // 24 h après r1
const MAX = 2;
const enabled = () => String(process.env.PAYMENT_REMINDER_2910 || 'on').toLowerCase() !== 'off';
/** 30/12 — relancer aussi une réservation ouverte dont la page de carte a été refermée (paiement `cancelled`). */
const closedPayOn3012 = () => String(process.env.PAYMENT_REMINDER_CLOSED_3012 || '').trim().toLowerCase() !== 'off';

const plainEmail = (stored) => {
  let e = stored;
  try { e = decrypt(stored); } catch (_) { /* illisible */ }
  return typeof e === 'string' ? e.trim().toLowerCase() : '';
};

/** 668 — fuseau du propriétaire : sa position, sinon son pays, sinon (rien de connu) la devise de la réservation. */
function ownerZone668(owner, currency) {
  const o = owner || {};
  const c = o.location && (Array.isArray(o.location.coordinates) ? o.location.coordinates : [o.location.lng, o.location.lat]);
  const placed = !!c && Number.isFinite(Number(c[0])) && Number.isFinite(Number(c[1])) && !(Number(c[0]) === 0 && Number(c[1]) === 0) && c[0] != null && c[1] != null;
  if (!placed && !o.country) return currency;
  try { return require('./applicationReminder615').ownerTimeZone(null, o) || currency; } catch (_) { return currency; }
}

/** 21 h → 9 h = nuit, heure locale. `zone` = fuseau (« Asia/Seoul ») ou, à défaut, devise (USD = New York, sinon Paris). */
function isNight(zone, now) {
  const tz = String(zone || '').includes('/') ? String(zone) : (String(zone || 'EUR').toUpperCase() === 'USD' ? 'America/New_York' : 'Europe/Paris');
  try {
    const h = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone: tz }).format(now));
    return h >= 21 || h < 9;
  } catch (_) { return false; }
}

/** Créneau dû maintenant ('r1' | 'r2') ou null. */
function dueSlot(chosenAt, sent, now) {
  const t = now.getTime();
  const done = (sent || []).map((s) => new Date(s.at || s).getTime()).filter((x) => Number.isFinite(x));
  if (done.length >= MAX) return null;
  if (done.length === 0) return t >= new Date(chosenAt).getTime() + R1_DELAY ? 'r1' : null;
  return t >= Math.max(...done) + R2_DELAY ? 'r2' : null;
}

// ─── 0412 (B7) — relance « payer plus tard » qui tombait la nuit ──────────────────────────────────────────
// La 2e relance est due à 44/48 du délai. Quand ce moment tombe en heures calmes (21 h → 9 h) et que l'échéance
// arrive avant 9 h, elle n'était JAMAIS envoyée (ex. choix à 2 h du matin : relance due à 22 h, échéance à 2 h).
// Règle : si aucun moment permis d'au moins 40 min n'existe entre l'heure due et l'échéance, la relance part
// dans l'heure qui PRÉCÈDE le début de ces heures calmes (le balayage passe toutes les 30 min). Le texte dit le
// temps réellement restant (« Il te reste N h »), calculé à l'envoi. Jamais deux relances à moins de 3 h.
// Coupe-circuit : PAY_LATER_NIGHT_REMINDER_0412=off.
const STEP_0412 = 5 * 60 * 1000;
const EARLY_WINDOW_0412 = 60 * 60 * 1000;
const MIN_OPEN_0412 = 40 * 60 * 1000;
const MIN_GAP_0412 = 3 * 60 * 60 * 1000;
const nightReminderOn0412 = () => String(process.env.PAY_LATER_NIGHT_REMINDER_0412 || '').trim().toLowerCase() !== 'off';

function earlySlotBeforeNight0412(payLater, sent, now, currency) {
  if (!nightReminderOn0412()) return null;
  const pl = require('./payLater2211');
  const at = new Date(payLater && payLater.at).getTime();
  const deadline = new Date(payLater && payLater.deadline).getTime();
  const t = now.getTime();
  if (!Number.isFinite(at) || !Number.isFinite(deadline) || deadline <= at || t >= deadline) return null;
  const list = sent || [];
  if (list.length >= MAX) return null;
  if (isNight(currency, now)) return null;
  const slot = list.length === 0 ? 'r1' : 'r2';
  const due = at + (deadline - at) * (slot === 'r1' ? pl.R1_SHARE : pl.R2_SHARE);
  if (t >= due) return null; // l'heure due est passée : c'est la règle ordinaire qui décide
  // Temps permis (hors heures calmes) entre l'heure due et l'échéance.
  let open = 0;
  for (let x = due; x < deadline; x += STEP_0412) {
    if (!isNight(currency, new Date(x))) open += STEP_0412;
    if (open >= MIN_OPEN_0412) return null; // la relance aura sa place à son heure normale
  }
  // Début des heures calmes qui bloquent : en reculant si l'heure due est de nuit, en avançant sinon.
  let nightStart = due;
  if (isNight(currency, new Date(due))) {
    while (nightStart - STEP_0412 > at - 24 * 3600 * 1000 && isNight(currency, new Date(nightStart - STEP_0412))) nightStart -= STEP_0412;
  } else {
    while (nightStart < deadline && !isNight(currency, new Date(nightStart))) nightStart += STEP_0412;
  }
  if (t < nightStart - EARLY_WINDOW_0412 || t >= nightStart) return null;
  if (t < at) return null;
  const last = Math.max(0, ...list.map((s) => new Date(s.at || s).getTime()).filter((x) => Number.isFinite(x)));
  if (last && t - last < MIN_GAP_0412) return null;
  return slot;
}

/** 0412 (B8) — ce que `sendNotification` a réellement fait : '' = rien n'est parti (utilisateur ou gabarit introuvable). */
function deliveredChannels0412(r) {
  if (!r) return '';
  const known = ['bell', 'push', 'email'].some((k) => Object.prototype.hasOwnProperty.call(r, k));
  if (!known) return 'sent'; // ancien format de retour (objet sans détail par canal)
  const out = [];
  if (r.bell) out.push('bell');
  if (r.push === 'sent') out.push('push');
  if (r.email === 'sent') out.push('email');
  return out.join('+');
}

// (retouche de ZOE, 30/12) — une réservation d'un seul jour n'a pas de `startDate` : son jour est dans `date`, toujours
// rempli (`serviceDate` n'existe pas dans le modèle Booking). Sans cette lecture, elle était relancée même le jour passé.
const serviceStarted = (b, now) => {
  const raw = b.startDate || b.serviceDate || b.date;
  const d = raw ? new Date(raw) : null;
  return !!(d && !isNaN(d) && d.getTime() <= now.getTime());
};

async function runPaymentReminders(opts = {}) {
  const now = opts.now instanceof Date ? opts.now : new Date();
  const dryRun = opts.dryRun === true;
  const report = { enabled: enabled(), dryRun, examined: 0, sent: [], wouldSend: [], skipped: {} };
  if (!dryRun && !enabled() && opts.force !== true) return report;
  const Booking = require('../models/Booking');
  const Owner = require('../models/Owner');
  const skip = (why) => { report.skipped[why] = (report.skipped[why] || 0) + 1; };
  // ZOE 22/11 — « payer plus tard » : un essai de paiement raté ou un formulaire de carte refermé (paiement
  // `failed` / `cancelled`, réservation toujours ouverte) ne coupe pas les relances annoncées avant l'échéance.
  // Réservations ordinaires : paiement `pending`, et depuis le 30/12 `cancelled` = page de carte refermée (le statut
  // `agreed` / `accepted` garantit que la réservation elle-même n'est pas annulée). Un paiement `failed` : toujours non.
  const bookings = await Booking.find({
    status: { $in: ['agreed', 'accepted'] },
    $or: [
      { paymentStatus: closedPayOn3012() ? { $in: ['pending', 'cancelled'] } : 'pending' },
      { 'payLater2211.at': { $ne: null }, paymentStatus: { $in: ['failed', 'cancelled'] } },
    ],
  }).select('ownerId sitterId walkerId status paymentStatus date startDate serviceDate createdAt acceptedAt agreedAt pricing paymentReminder2910 payLater2211').lean();
  for (const b of bookings) {
    report.examined += 1;
    try {
      if (serviceStarted(b, now)) { skip('service_started'); continue; }
      const chosenAt = b.agreedAt || b.acceptedAt || b.createdAt;
      if (!chosenAt) { skip('no_date'); continue; }
      const sentSoFar = (b.paymentReminder2910 && b.paymentReminder2910.sent) || [];
      // 2211 — « payer plus tard » : relances calées sur l'échéance (24 h / 44 h), pas sur 1 h / 24 h.
      const later = b.payLater2211 && b.payLater2211.at ? b.payLater2211 : null;
      let slot = later ? require('./payLater2211').dueReminderSlot(later, sentSoFar, now) : dueSlot(chosenAt, sentSoFar, now);
      // 0412 (B7) — relance « payer plus tard » dont l'heure tombe la nuit, échéance avant 9 h : elle part juste
      // avant le début des heures calmes au lieu de ne jamais partir.
      let early0412 = false;
      const currency = (b.pricing && b.pricing.currency) || 'EUR';
      const owner = slot || later ? await Owner.findById(b.ownerId).select('email isStaff location country').lean() : null;
      const zone = ownerZone668(owner, currency);
      if (!slot && later) {
        slot = earlySlotBeforeNight0412(later, sentSoFar, now, zone);
        early0412 = !!slot;
      }
      if (!slot) { skip('not_due'); continue; }
      if (!owner) { skip('no_owner'); continue; }
      const oe = plainEmail(owner.email);
      if (owner.isStaff || !oe || TEST_EMAIL_RE.test(oe)) { skip('test'); continue; }
      if (isNight(zone, now)) { skip('night'); continue; }
      const line = { bookingId: String(b._id), slot, amount: b.pricing && b.pricing.totalPrice, currency, ...(early0412 ? { beforeNight0412: true } : {}), ...(b.paymentStatus === 'cancelled' ? { payClosed3012: true } : {}) };
      if (dryRun) { report.wouldSend.push(line); continue; }
      const ns = require('./notificationSender');
      const extra = later ? require('./payLater2211').reminderExtras(later, now) : null;
      const r = await ns.sendNotification({
        userId: String(b.ownerId),
        role: 'owner',
        type: 'booking_accepted',
        data: { bookingId: String(b._id), amount: line.amount, currency, reminder: slot, ...(extra ? extra.data : {}) },
        ...(extra ? { templateType: extra.templateType } : {}),
      });
      // 0412 (B8) — le registre n'écrit « envoyé » que si quelque chose est RÉELLEMENT parti. Avant : la ligne
      // était écrite même quand sendNotification ne renvoyait rien (propriétaire ou gabarit introuvable), et le
      // créneau était consommé pour rien. Désormais : rien n'est parti → créneau gardé, nouvel essai au passage suivant.
      const delivered = deliveredChannels0412(r);
      if (!delivered) {
        skip('not_sent');
        logger.warn(`[relancePaiement2910] réservation ${b._id} : relance ${slot} NON partie (rien envoyé) — créneau conservé`);
        continue;
      }
      await Booking.updateOne({ _id: b._id }, { $push: { 'paymentReminder2910.sent': { at: now, slot, result: delivered } } });
      report.sent.push({ ...line, result: delivered });
    } catch (e) {
      logger.warn(`[relancePaiement2910] réservation ${b && b._id} : ${e && e.message ? e.message : e}`);
    }
  }
  return report;
}

let timer = null;
let running = false;
const tick = async () => {
  if (running) return;
  running = true;
  try {
    const r = await runPaymentReminders();
    if (r.sent.length) logger.info(`[relancePaiement2910] passage : ${r.sent.length} relance(s), ${r.examined} réservation(s) examinée(s)`);
  } catch (e) {
    logger.warn(`[relancePaiement2910] passage échoué : ${e && e.message ? e.message : e}`);
  } finally {
    running = false;
  }
};
/** Balayage toutes les 30 min, sauf si PAYMENT_REMINDER_2910=off. */
const startPaymentReminderScheduler = (opts = {}) => {
  if (timer) return;
  if (!enabled()) { logger.info('[relancePaiement2910] désactivé (PAYMENT_REMINDER_2910 = off)'); return; }
  const first = setTimeout(tick, opts.firstDelayMs != null ? opts.firstDelayMs : 4 * 60 * 1000);
  if (typeof first.unref === 'function') first.unref();
  timer = setInterval(tick, opts.intervalMs || TICK_MS);
  if (typeof timer.unref === 'function') timer.unref();
  logger.info('💳 Relance de paiement 2910 démarrée (toutes les 30 min)');
};
const stopPaymentReminderScheduler = () => { if (timer) { clearInterval(timer); timer = null; } };

module.exports = { enabled, closedPayOn3012, dueSlot, isNight, ownerZone668, earlySlotBeforeNight0412, deliveredChannels0412, runPaymentReminders, startPaymentReminderScheduler, stopPaymentReminderScheduler, R1_DELAY, R2_DELAY, MAX };
