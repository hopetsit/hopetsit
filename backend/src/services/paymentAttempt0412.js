'use strict';

/**
 * 04/12/2026 (analyse des paiements, défaut A9) — journal des refus de paiement.
 *
 *   record({...})                → écrit une ligne, en arrière-plan, sans jamais lever d'erreur ;
 *   track(step, opts)            → middleware Express : observe la réponse de la route et, si elle est un refus
 *                                  (statut ≥ 400), écrit la ligne avec le `code` du corps JSON. Couvre d'un coup
 *                                  tous les `return res.status(4xx)` de la route ET les refus des middlewares placés
 *                                  après lui (ex. requireVerifiedEmail → EMAIL_NOT_VERIFIED) ;
 *   adminSummary({ days })       → lecture seule pour l'admin : compteurs par code / par étape + dernières lignes.
 *
 * Coupe-circuit : PAYMENT_ATTEMPTS_0412=off (plus aucune écriture ; la lecture admin reste possible).
 * Le journal ne change AUCUNE réponse : il lit le statut et le corps après coup.
 */
const mongoose = require('mongoose');
const logger = require('../utils/logger');

const enabled = () => String(process.env.PAYMENT_ATTEMPTS_0412 || '').trim().toLowerCase() !== 'off';
const isId = (v) => !!v && mongoose.Types.ObjectId.isValid(String(v)) && String(v).length === 24;
const oid = (v) => (isId(v) ? new mongoose.Types.ObjectId(String(v)) : null);
const clip = (v, n) => String(v == null ? '' : v).slice(0, n);
const num = (v) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));

const channelOf = (req) => {
  try {
    const p = require('../utils/purchasePlatform').platformFromRequest(req);
    return p === 'ios' || p === 'android' || p === 'web' ? p : '';
  } catch (_) { return ''; }
};

/** Écrit une ligne. Retourne une promesse qui ne rejette jamais (les tests peuvent l'attendre). */
const record = async (entry = {}) => {
  if (!enabled()) return null;
  try {
    const Model = require('../models/PaymentAttempt0412');
    if (Model.db && Model.db.readyState !== 1) return null; // pas de base (bancs à modèles simulés) : rien
    const step = Model.STEPS.includes(entry.step) ? entry.step : null;
    if (!step) return null;
    let { currency, amount } = entry;
    let ownerId = entry.ownerId;
    // Montant / devise / propriétaire lus sur la réservation quand l'appelant ne les connaît pas.
    if (isId(entry.bookingId) && (!currency || amount == null || !ownerId)) {
      try {
        const b = await require('../models/Booking').findById(entry.bookingId).select('pricing.totalPrice pricing.currency ownerId').lean();
        if (b) {
          if (!currency) currency = b.pricing && b.pricing.currency;
          if (amount == null) amount = b.pricing && b.pricing.totalPrice;
          if (!ownerId) ownerId = b.ownerId;
        }
      } catch (_) { /* la ligne part sans montant */ }
    }
    const at = entry.at ? new Date(entry.at) : null;
    const line = {
      step,
      code: clip(entry.code || 'UNKNOWN', 80) || 'UNKNOWN',
      httpStatus: num(entry.httpStatus),
      message: clip(entry.message, 300),
      bookingId: oid(entry.bookingId),
      applicationId: oid(entry.applicationId),
      ownerId: oid(ownerId),
      paymentIntentId: clip(entry.paymentIntentId, 80),
      currency: clip(currency, 8).toUpperCase(),
      amount: num(amount),
      channel: ['web', 'ios', 'android'].includes(entry.channel) ? entry.channel : '',
      ...(at && !Number.isNaN(at.getTime()) ? { createdAt: at } : {}),
    };
    // 667 — essai de carte identifié : une seule ligne, quel que soit le chemin par lequel on l'apprend.
    const attemptId = clip(entry.attemptId, 80);
    if (attemptId) {
      const w = await Model.updateOne({ attemptId }, { $setOnInsert: { createdAt: new Date(), ...line, attemptId } }, { upsert: true });
      return w && w.upsertedCount ? { ...line, attemptId } : null;
    }
    return await Model.create(line);
  } catch (e) {
    if (e && e.code === 11000) return null; // 667 — déjà écrit par un appel simultané
    logger.warn(`[paymentAttempt0412] ligne non écrite : ${e?.message || e}`);
    return null;
  }
};

/**
 * Middleware d'observation.
 * @param {'respond'|'create-payment-intent'|'confirm'} step
 * @param {{ idParam?: string, idKind?: 'booking'|'application', onlyIf?: (req)=>boolean }} [opts]
 */
const track = (step, opts = {}) => (req, res, next) => {
  if (!enabled()) return next();
  try {
    let body = null;
    const origJson = res.json.bind(res);
    res.json = (payload) => { body = payload; return origJson(payload); };
    res.on('finish', () => {
      try {
        if (res.statusCode < 400) return;
        if (typeof opts.onlyIf === 'function' && !opts.onlyIf(req)) return;
        const b = body && typeof body === 'object' ? body : {};
        const rawId = req.params && req.params[opts.idParam || 'id'];
        const kind = opts.idKind || 'booking';
        const pending = record({
          step,
          code: b.code || `HTTP_${res.statusCode}`,
          httpStatus: res.statusCode,
          message: b.error || b.message || '',
          bookingId: kind === 'booking' ? rawId : (b.bookingId || null),
          applicationId: kind === 'application' ? rawId : null,
          ownerId: req.user && req.user.role === 'owner' ? req.user.id : null,
          paymentIntentId: (req.params && req.params.paymentIntentId) || '',
          currency: b.ownerCurrency || '',
          channel: channelOf(req),
        });
        // Les tests attendent cette promesse ; en production personne ne l'attend.
        res.locals.paymentAttempt0412 = pending;
      } catch (e) {
        logger.warn(`[paymentAttempt0412] observation : ${e?.message || e}`);
      }
    });
  } catch (_) { /* jamais bloquant */ }
  return next();
};

/** Lecture seule pour l'admin. */
const adminSummary = async ({ days = 30, limit = 100 } = {}) => {
  const Model = require('../models/PaymentAttempt0412');
  const d = Math.min(90, Math.max(1, Math.round(Number(days)) || 30));
  const lim = Math.min(500, Math.max(1, Math.round(Number(limit)) || 100));
  const since = new Date(Date.now() - d * 24 * 3600 * 1000);
  const match = { createdAt: { $gte: since } };
  const [byCode, byStep, total, owners, rows] = await Promise.all([
    Model.aggregate([{ $match: match }, { $group: { _id: { step: '$step', code: '$code' }, count: { $sum: 1 }, last: { $max: '$createdAt' } } }, { $sort: { count: -1 } }]),
    Model.aggregate([{ $match: match }, { $group: { _id: '$step', count: { $sum: 1 } } }]),
    Model.countDocuments(match),
    Model.distinct('ownerId', { ...match, ownerId: { $ne: null } }),
    Model.find(match).sort({ createdAt: -1 }).limit(lim).lean(),
  ]);
  return {
    days: d,
    since: since.toISOString(),
    recording: enabled(),
    total,
    owners: owners.length,
    byStep: Object.fromEntries(byStep.map((x) => [x._id, x.count])),
    byCode: byCode.map((x) => ({ step: x._id.step, code: x._id.code, count: x.count, lastAt: x.last })),
    rows: rows.map((r) => ({
      id: String(r._id), at: r.createdAt, step: r.step, code: r.code, httpStatus: r.httpStatus, message: r.message,
      bookingId: r.bookingId ? String(r.bookingId) : null,
      applicationId: r.applicationId ? String(r.applicationId) : null,
      ownerId: r.ownerId ? String(r.ownerId) : null,
      paymentIntentId: r.paymentIntentId || null,
      attemptId: r.attemptId || null, // 667 — essai de carte refusé
      currency: r.currency || null, amount: r.amount, channel: r.channel || null,
    })),
  };
};

module.exports = { record, track, adminSummary, enabled, channelOf };
