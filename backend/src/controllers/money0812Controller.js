/**
 * 08/12 (lot B) — GET /bookings/:id/price-summary (LECTURE SEULE).
 *
 * Le récapitulatif avant « Payer » relit ici le prix enregistré par le serveur
 * (prix convenu, frais, total) et le budget INDICATIF de la demande d'origine,
 * pour afficher « Budget indiqué » face au « Prix convenu ». Rien n'est calculé
 * ni écrit : aucun argent ne bouge.
 *
 * Accès : le propriétaire ou le prestataire de la réservation (même règle que
 * GET /bookings/:id/payment-status).
 */
const logger = require('../utils/logger');
const { buildPriceSummary0812 } = require('../utils/money0812');

const idOf = (v) => {
  if (!v) return '';
  if (typeof v === 'object' && v._id) return String(v._id);
  return String(v);
};

/**
 * Fabrique du gestionnaire (modèles injectables pour les tests).
 */
function makePriceSummaryHandler0812(deps = {}) {
  const Booking = deps.Booking || require('../models/Booking');
  const Application = deps.Application || require('../models/Application');
  const Post = deps.Post || require('../models/Post');

  return async function priceSummary0812(req, res) {
    try {
      const userId = req.user && req.user.id ? String(req.user.id) : '';
      if (!userId) return res.status(401).json({ error: 'Authentication required.' });
      const { id } = req.params || {};
      if (!id || !/^[a-f0-9]{24}$/i.test(String(id))) {
        return res.status(400).json({ error: 'Invalid booking id.', code: 'INVALID_ID' });
      }
      const booking = await Booking.findById(id)
        .select('ownerId sitterId walkerId pricing status paymentStatus paidAt refundedAt payoutStatus payoutAt')
        .lean();
      if (!booking) return res.status(404).json({ error: 'Booking not found.', code: 'NOT_FOUND' });
      const ownerId = idOf(booking.ownerId);
      const providerId = idOf(booking.walkerId) || idOf(booking.sitterId);
      if (userId !== ownerId && userId !== providerId) {
        return res.status(403).json({ error: 'Not allowed.', code: 'FORBIDDEN' });
      }
      let post = null;
      try {
        const app = await Application.findOne({ bookingId: booking._id }).select('postId').lean();
        if (app && app.postId) {
          post = await Post.findById(app.postId).select('budget budgetCurrency').lean();
        }
      } catch (e) {
        // Budget facultatif : une lecture ratée ne bloque jamais le résumé.
        logger.warn(`[price-summary0812] budget lookup failed for ${id}: ${e && e.message}`);
      }
      const summary = buildPriceSummary0812(booking, post);
      return res.json({ ...summary, viewer: userId === ownerId ? 'owner' : 'provider' });
    } catch (e) {
      logger.error('[price-summary0812]', e);
      return res.status(500).json({ error: 'Unable to read the price summary.' });
    }
  };
}

const priceSummary0812 = makePriceSummaryHandler0812();

module.exports = { makePriceSummaryHandler0812, priceSummary0812 };
