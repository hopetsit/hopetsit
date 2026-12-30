// 17/12/2026 (BOB, Daniel : « en attente de paiement et les demandes payées en cours, que je voie quand
// c'est fini, plus clair ») — suivi des RÉSERVATIONS, du paiement à la fin de la garde, qu'elles viennent
// d'une annonce ou d'un profil. Fonctions pures, testées dans tests/suivi1712.test.js.
//
// Une réservation = UNE étape actuelle :
//   to_pay       prestataire choisi, paiement pas encore reçu (ni annulé)
//   upcoming     payée, la garde n'a pas commencé
//   in_progress  payée, la garde est en cours
//   done         garde finie (terminée par l'app, ou date de fin passée)
//   closed       annulée, refusée, remboursée ou paiement échoué
// Un paiement échoué n'est « échec » que si le serveur l'a marqué failed ; sinon il reste « à payer ».

const PAID = new Set(['paid']);
const REFUND = new Set(['refunded', 'refund']);

// Calendrier des relances de paiement (copie des réglages de services/paymentReminder2910 et payLater2211,
// vérifiée par tests/suivi1712.test.js) : réservation ordinaire = 1 h après le choix puis 24 h après la 1re ;
// « payer plus tard » = à la moitié puis à 44/48 du délai. Pas d'envoi de 21 h à 9 h chez le propriétaire
// (son fuseau ; à défaut, New York pour un compte en dollars) : la relance part alors au matin, ou juste avant la nuit
// si l'échéance tombe avant 9 h. Le balayage passe toutes les 30 min : l'heure affichée est approximative.
const R1_DELAY = 60 * 60 * 1000;
const R2_DELAY = 24 * 60 * 60 * 1000;
const PL_R1 = 0.5;
const PL_R2 = 44 / 48;
// 668 — même règle que l'envoi (fuseau du propriétaire, sinon la devise) : une seule fonction, jamais deux copies.
function nightAt(b, currency, d) {
  const pr = require('./paymentReminder2910');
  return pr.isNight(pr.ownerZone668(b.ownerId && typeof b.ownerId === 'object' ? b.ownerId : null, currency), d);
}
/** Relances envoyées et prévues d'une réservation à payer. */
function remindersOf(b, now = Date.now()) {
  const sent = ((b.paymentReminder2910 && b.paymentReminder2910.sent) || [])
    .map((x) => ({ at: x.at || x, slot: x.slot || null })).filter((x) => t(x.at) !== null)
    .sort((x, y) => t(x.at) - t(y.at));
  const cur = (b.pricing && b.pricing.currency) || 'EUR';
  const pl = b.payLater2211 && b.payLater2211.at ? b.payLater2211 : null;
  const planned = [];
  if (sent.length < 2) {
    let times;
    if (pl) {
      const at = t(pl.at); const dl = t(pl.deadline);
      if (at !== null && dl !== null && dl > at) times = [at + (dl - at) * PL_R1, at + (dl - at) * PL_R2];
    } else {
      const chosen = t(b.agreedAt || b.acceptedAt || b.createdAt);
      if (chosen !== null) times = [chosen + R1_DELAY, (sent[0] ? t(sent[0].at) : chosen + R1_DELAY) + R2_DELAY];
    }
    (times || []).slice(sent.length).forEach((ms, i) => {
      const d = new Date(Math.max(ms, now));
      planned.push({ slot: 'r' + (sent.length + i + 1), at: d.toISOString(), night: nightAt(b, cur, d) });
    });
  }
  return { sent, planned, max: 2 };
}

function t(x) { const v = x ? new Date(x).getTime() : NaN; return Number.isFinite(v) ? v : null; }

const payClosedOpen3012 = () => { try { return require('./paymentReminder2910').closedPayOn3012(); } catch (_) { return true; } };

function phaseOf(b, now = Date.now()) {
  const st = String(b.status || '');
  const ps = String(b.paymentStatus || '');
  if (st === 'rejected' || st === 'cancelled' || st === 'refunded' || REFUND.has(ps)) return 'closed';
  if (b.payLater2211 && b.payLater2211.releasedAt) return 'closed';
  if (!PAID.has(ps)) {
    // 30/12/2026 (BOB, ordre de Daniel « Oui, corrige ») — page de carte REFERMÉE : le paiement passe à `cancelled` mais la
    // réservation reste choisie et se paie toujours (elle est relancée : services/paymentReminder2910). Elle était
    // rangée ici dans « closes / annulée », ce qui est faux. Même coupe-circuit : PAYMENT_REMINDER_CLOSED_3012=off.
    // (remarque de ZOE) seulement si la garde n'a pas commencé : passée, elle n'est plus relancée et reste « close »,
    // sinon de vieilles réservations abandonnées reviendraient pour toujours dans « à payer ».
    if ((st === 'accepted' || st === 'agreed') && ps === 'cancelled' && payClosedOpen3012()) {
      const start3012 = t(b.startDate || b.date);
      if (start3012 === null || start3012 > now) return 'to_pay';
    }
    if (ps === 'failed' || ps === 'cancelled' || st === 'payment_failed') return 'closed';
    if (st === 'accepted' || st === 'agreed' || st === 'pending') return st === 'pending' ? null : 'to_pay';
    return null;
  }
  if (st === 'completed' || b.serviceEndedAt) return 'done';
  const start = t(b.startDate || b.date); const end = t(b.endDate) || start;
  if (b.serviceStartedAt && !(end !== null && end <= now)) return 'in_progress';
  if (end !== null && end <= now) return 'done';
  if (start !== null && start <= now) return 'in_progress';
  return 'upcoming';
}

function closedWhy(b) {
  const st = String(b.status || ''); const ps = String(b.paymentStatus || '');
  if (REFUND.has(ps) || st === 'refunded') return ps === 'refund' ? 'refund_failed' : 'refunded';
  if (b.payLater2211 && b.payLater2211.releasedAt) return 'released';
  if (st === 'rejected') return 'rejected';
  if (ps === 'failed' || st === 'payment_failed') return 'payment_failed';
  return 'cancelled';
}

/**
 * @param {object[]} bookings  réservations « lean » + { owner, provider, providerRole, city, internal, postId }
 * @param {object} o { now, doneDays = 30, closedDays = 30 }
 */
function buildSuivi(bookings, { now = Date.now(), doneDays = 30, closedDays = 30 } = {}) {
  const out = { to_pay: [], upcoming: [], in_progress: [], done: [], closed: [], excludedTest: 0 };
  for (const b of bookings) {
    const ph = phaseOf(b, now);
    if (!ph) continue;
    if (b.internal) { out.excludedTest += 1; continue; }
    const end = t(b.endDate) || t(b.startDate || b.date);
    const last = t(b.serviceEndedAt) || end || t(b.updatedAt);
    if (ph === 'done' && last !== null && last < now - doneDays * 86400000) continue;
    if (ph === 'closed' && (t(b.cancelledAt) || t(b.refundedAt) || t(b.updatedAt) || 0) < now - closedDays * 86400000) continue;
    const pr = b.pricing || {};
    out[ph].push({
      id: String(b._id),
      phase: ph,
      why: ph === 'closed' ? closedWhy(b) : null,
      source: b.postId ? 'annonce' : 'profil',
      postId: b.postId ? String(b.postId) : null,
      owner: b.owner || '', provider: b.provider || '', providerRole: b.providerRole || '', city: b.city || '',
      service: b.serviceType || '', animals: b.animals || null,
      start: b.startDate || b.date || null, end: b.endDate || null,
      createdAt: b.createdAt || null, acceptedAt: b.acceptedAt || b.agreedAt || null,
      payDeadline: (b.payLater2211 && b.payLater2211.deadline) || null,
      remindersSent: ((b.paymentReminder2910 && b.paymentReminder2910.sent) || []).length,
      reminders: ph === 'to_pay' ? remindersOf(b, now) : null,
      paidAt: b.paidAt || null,
      total: typeof pr.totalPrice === 'number' ? pr.totalPrice : null,
      commission: typeof pr.commission === 'number' ? pr.commission : null,
      net: typeof pr.netPayout === 'number' ? pr.netPayout : null,
      currency: String(pr.currency || 'EUR').toUpperCase(),
      startedAt: b.serviceStartedAt || null, endedAt: b.serviceEndedAt || null, ownerConfirmedAt: b.ownerConfirmedAt || null,
      payoutStatus: b.payoutStatus || null, scheduledPayoutAt: b.scheduledPayoutAt || b.autoReleaseAt || null, payoutAt: b.payoutAt || null,
      cancelledAt: b.cancelledAt || null, refundedAt: b.refundedAt || null,
    });
  }
  const by = (k, dir = 1) => (x, y) => dir * ((t(x[k]) || 0) - (t(y[k]) || 0));
  out.to_pay.sort(by('acceptedAt', -1));
  out.upcoming.sort(by('start'));
  out.in_progress.sort(by('end'));
  out.done.sort(by('end', -1));
  out.closed.sort(by('createdAt', -1));
  out.counts = { to_pay: out.to_pay.length, upcoming: out.upcoming.length, in_progress: out.in_progress.length, done: out.done.length, closed: out.closed.length };
  return out;
}

module.exports = { phaseOf, buildSuivi, remindersOf, R1_DELAY, R2_DELAY, PL_R1, PL_R2 };
