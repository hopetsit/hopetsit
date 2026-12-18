'use strict';

/**
 * 667 (17/12/2026, Daniel : « appli fermée pendant le paiement ») — RATTRAPAGE AUTOMATIQUE D'UN PAIEMENT RÉUSSI.
 *
 * Une réservation passe en « payée » par deux chemins : l'app qui confirme au retour de la page de la banque, et le
 * webhook. Si la personne ferme l'app juste après avoir payé ET que le webhook n'arrive pas (ou arrive dans un format
 * non lu, voir utils/paymentClaim661.webhookObject661), la carte est débitée et la réservation reste « à payer ». Le
 * seul rattrapage était un bouton de l'admin.
 *
 * Toutes les 5 minutes (tick du payoutScheduler) : les réservations « à payer » dont l'intention date de moins de 48 h sont
 * relues chez Airwallex (LECTURE SEULE). Réussie → on passe par `confirmBookingPayment`, le chemin de l'app, à l'identique :
 * une seule transition « payée » (claimPaidSave661), donc un seul e-mail, une seule notification, un seul message.
 * Carte refusée → une ligne au journal de l'admin. Tout le reste : rien. Aucun débit, aucune intention créée ici.
 * Coupe-circuit : PAYMENT_SWEEP_667=off.
 */
const logger = require('../utils/logger');
const intentState = require('../utils/intentState667');

const MIN_AGE_MS = 3 * 60 * 1000; // laisse l'app et le webhook faire leur travail
const MAX_AGE_MS = 48 * 60 * 60 * 1000;
const enabled = () => !/^(off|0|false|no)$/i.test(String(process.env.PAYMENT_SWEEP_667 || '').trim());

const confirmAsOwner = async (booking, intentId) => {
  const { confirmBookingPayment } = require('../controllers/bookingController');
  const out = { status: 200, body: null };
  const res = { status(c) { out.status = c; return res; }, json(b) { out.body = b; return res; } };
  await confirmBookingPayment({
    params: { id: String(booking._id), paymentIntentId: intentId }, body: {}, headers: {}, query: {},
    user: { id: String(booking.ownerId), role: 'owner' },
  }, res);
  return out;
};

/** @returns {Promise<{checked:number, paid:string[], refused:number}>} */
async function run({ now = Date.now(), retrieve, confirm = confirmAsOwner, limit = 50 } = {}) {
  const out = { checked: 0, paid: [], refused: 0 };
  if (!enabled()) return out;
  const Booking = require('../models/Booking');
  const read = retrieve || require('./airwallexService').retrievePaymentIntent;
  const rows = await Booking.find({
    paymentStatus: { $in: ['pending', 'failed'] },
    status: { $in: ['agreed', 'accepted'] },
    airwallexPaymentIntentId: { $nin: [null, ''] },
    updatedAt: { $gte: new Date(now - MAX_AGE_MS), $lte: new Date(now - MIN_AGE_MS) },
  }).select('_id ownerId sitterId walkerId airwallexPaymentIntentId').sort({ updatedAt: -1 }).limit(limit).lean();
  for (const b of rows) {
    const intentId = String(b.airwallexPaymentIntentId);
    try {
      // eslint-disable-next-line no-await-in-loop
      const st = await intentState.read(intentId, read);
      out.checked += 1;
      if (st.state === 'open') {
        // eslint-disable-next-line no-await-in-loop
        if (await require('./cardAttempts667').recordFromIntent(st.pi, { booking: b, step: 'webhook' })) out.refused += 1;
        continue;
      }
      if (st.state !== 'paid') continue;
      const md = (st.pi && st.pi.metadata) || {};
      if (String(md.bookingId || md.booking_id || '') !== String(b._id)) continue; // jamais le paiement d'autre chose
      // eslint-disable-next-line no-await-in-loop
      const r = await confirm(b, intentId);
      if (r && r.status === 200 && r.body && r.body.success) {
        out.paid.push(String(b._id));
        logger.warn(`[paymentSweep667] réservation ${b._id} : paiement ${intentId} réussi mais jamais confirmé → marquée payée`);
      }
    } catch (e) {
      logger.warn(`[paymentSweep667] réservation ${b._id} : ${e && e.message ? e.message : e}`);
    }
  }
  return out;
}

module.exports = { run, enabled, MIN_AGE_MS, MAX_AGE_MS };
