'use strict';

/**
 * 23/12/2026 (BOB, ordre de Daniel : « réponds au bug de la cliente », Rafaella C., gardienne à Paris 17e) — REMETTRE LA
 * DEVISE D'UN PROFIL quand elle ne correspond pas au pays où la personne vit.
 *
 * Cas réel : inscription par Apple avec un téléphone réglé sur une autre région → profil en USD, alors que tout le reste
 * est français (indicatif +33, Paris, IBAN français, portefeuille en EUR). Le serveur refuse alors ses candidatures aux
 * demandes en euros (CURRENCY_MISMATCH, règle 667) et lui dit « change la devise de ton profil ». Or, dans l'app 675, le
 * choix de devise de « Mes tarifs » du GARDIEN n'est jamais envoyé (setMyRates sans devise, « Modifier le profil » avec
 * currency: null) : elle ne peut pas se corriger seule. Aucune autre voie depuis l'admin.
 *
 *   POST /admin/currency2312/:role/:id  { currency, dryRun = true, force = false }
 *     role : sitter | walker | owner.
 *   → Rien n'est écrit tant que dryRun n'est pas explicitement false.
 *   → Refusé (409) si de l'argent ou un engagement existe dans l'ancienne devise : solde de portefeuille non nul,
 *     réservation en cours ou versement en route, candidature en attente ou acceptée.
 *   → Refusé (409 PLACE_MISMATCH) si le lieu de vie connu du compte (position, pays, indicatif) dit une AUTRE devise
 *     que celle demandée, sauf force: true.
 *   → Un tarif n'est JAMAIS converti : seule l'étiquette change (10 reste 10). La réponse rappelle les tarifs pour que
 *     l'on prévienne la personne.
 *   Journalisé (auditAdmin). Retour arrière : le même appel avec l'ancienne devise.
 */
const express = require('express');
const mongoose = require('mongoose');
const { requireAuth, requireRole } = require('../middleware/auth');
const { auditAdmin } = require('../middleware/auditAdmin');
const logger = require('../utils/logger');
const { normalizeCurrency } = require('../utils/currency');

const router = express.Router();
const requireAdmin = [requireAuth, requireRole('admin'), auditAdmin];
const isId = (s) => mongoose.Types.ObjectId.isValid(s) && /^[a-f0-9]{24}$/i.test(String(s));
const up = (v) => String(v || '').trim().toUpperCase();

const MODELS = {
  sitter: () => require('../models/Sitter'),
  walker: () => require('../models/Walker'),
  owner: () => require('../models/Owner'),
};
const FIELD = { sitter: 'sitterId', walker: 'walkerId', owner: 'ownerId' };
const BOOKING_OPEN = ['pending', 'accepted', 'agreed', 'paid'];
const PAYOUT_MOVING = ['pending', 'scheduled', 'processing', 'held', 'pending_manual_transfer'];
const RATE_FIELDS = ['hourlyRate', 'dailyRate', 'weeklyRate', 'monthlyRate', 'visitRate', 'extraPetRate'];

/** Ce que l'on écrirait, sans rien écrire. */
function planFor(role, doc, target) {
  const set = {};
  if (up(doc.currency) !== target) set.currency = target;
  if (role === 'sitter' && doc.servicePricing && typeof doc.servicePricing === 'object') {
    for (const [k, v] of Object.entries(doc.servicePricing)) {
      if (v && typeof v === 'object' && typeof v.currency === 'string' && v.currency && up(v.currency) !== target) set[`servicePricing.${k}.currency`] = target;
    }
  }
  let walkRates = null;
  if (role === 'walker' && Array.isArray(doc.walkRates) && doc.walkRates.some((r) => r && up(r.currency) !== target)) {
    walkRates = doc.walkRates.map((r) => (r && typeof r === 'object' ? { ...r, currency: target } : r));
    set.walkRates = walkRates;
  }
  // Portefeuille vide : son étiquette suit le profil (un portefeuille non vide a déjà fait refuser l'appel).
  if (doc.walletCurrency !== undefined && up(doc.walletCurrency) !== target && !(Number(doc.walletBalance) > 0)) set.walletCurrency = target;
  return set;
}

/**
 * POST /admin/currency2312/rule  { proposed, lat, lng, country, countryCode, amounts }
 * LECTURE SEULE, sans aucun compte : ce que la règle « la monnaie suit le pays » (utils/homeCurrency2312) répondrait pour
 * ces valeurs. Sert à vérifier en production que la règle est bien en ligne et allumée, sans créer de compte de test.
 */
router.post('/rule', requireAdmin, (req, res) => {
  try {
    const hc = require('../utils/homeCurrency2312');
    const b = req.body || {};
    const n = (v) => (v === null || v === undefined || v === '' ? undefined : Number(v));
    const location = Number.isFinite(n(b.lat)) && Number.isFinite(n(b.lng)) ? { lat: n(b.lat), lng: n(b.lng) } : null;
    const acc = { location, country: b.country, countryCode: b.countryCode };
    return res.json({
      enabled: hc.enabled(),
      home: hc.homeOf(acc),
      decision: hc.guard({ proposed: b.proposed, ...acc, amounts: b.amounts === true, where: 'admin:rule' }),
    });
  } catch (error) {
    logger.error('[adminCurrency2312] rule', error);
    return res.status(500).json({ error: 'Impossible de lire la règle.' });
  }
});

router.post('/:role/:id', requireAdmin, async (req, res) => {
  try {
    const role = String(req.params.role || '').toLowerCase();
    const { id } = req.params;
    if (!MODELS[role]) return res.status(400).json({ error: 'role invalide (sitter, walker, owner).' });
    if (!isId(id)) return res.status(400).json({ error: 'id invalide.' });
    const b = req.body || {};
    const dryRun = b.dryRun !== false;
    let target;
    try { target = normalizeCurrency(b.currency, { required: true }); } catch (e) { return res.status(400).json({ error: e.message }); }

    const Model = MODELS[role]();
    const doc = await Model.findById(id).select(`name currency walletCurrency walletBalance country countryCode city postalCode location servicePricing walkRates ${RATE_FIELDS.join(' ')}`).lean();
    if (!doc) return res.status(404).json({ error: 'Compte introuvable.' });

    const cur667 = require('../utils/serviceCurrency667');
    // Lieu de vie SEUL (position, sinon pays ou indicatif) : ni la devise rangée ni celle des tarifs ne comptent ici.
    const placeCurrency = cur667.currencyOfHome({ ...doc, currency: '', walkRates: [] });
    const before = {
      currency: doc.currency || '',
      effective: cur667.currencyOfProfile(doc),
      walletCurrency: doc.walletCurrency || '',
      walletBalance: Number(doc.walletBalance) || 0,
      country: doc.country || '',
      countryCode: doc.countryCode || '',
      placeCurrency: placeCurrency || null,
    };

    // Garde-fous : rien ne doit exister dans l'ancienne devise.
    const Booking = require('../models/Booking');
    const Application = require('../models/Application');
    const who = { [FIELD[role]]: doc._id };
    const [openBookings, movingPayouts, openApplications] = await Promise.all([
      Booking.countDocuments({ ...who, status: { $in: BOOKING_OPEN } }),
      Booking.countDocuments({ ...who, status: 'completed', payoutStatus: { $in: PAYOUT_MOVING } }),
      Application.countDocuments({ ...who, status: { $in: ['pending', 'accepted'] } }),
    ]);
    const facts = { openBookings, movingPayouts, openApplications };
    const refuse = (code, error) => res.status(409).json({ code, error, role, id, dryRun, before, facts });
    if (before.walletBalance > 0 && up(before.walletCurrency) !== target) return refuse('WALLET_NOT_EMPTY', `Portefeuille non vide (${before.walletBalance} ${before.walletCurrency}) : la devise ne peut pas changer.`);
    if (openBookings > 0) return refuse('OPEN_BOOKINGS', `${openBookings} réservation(s) en cours : la devise ne peut pas changer.`);
    if (movingPayouts > 0) return refuse('PAYOUT_MOVING', `${movingPayouts} versement(s) en route : la devise ne peut pas changer.`);
    if (openApplications > 0) return refuse('OPEN_APPLICATIONS', `${openApplications} candidature(s) en attente ou acceptée(s) : la devise ne peut pas changer.`);
    if (placeCurrency && placeCurrency !== target && b.force !== true) return refuse('PLACE_MISMATCH', `Le lieu de vie de ce compte dit ${placeCurrency}, pas ${target} (force: true pour passer outre).`);

    const set = planFor(role, doc, target);
    const changed = Object.keys(set).length > 0;
    if (changed && !dryRun) await Model.updateOne({ _id: doc._id }, { $set: set });

    const rates = Object.fromEntries(RATE_FIELDS.filter((k) => Number(doc[k]) > 0).map((k) => [k, Number(doc[k])]));
    logger.info(`[admin/currency2312] ${role}=${id} ${before.currency || '∅'} → ${target} dryRun=${dryRun} changed=${changed}`);
    return res.json({
      role, id, dryRun, changed, written: changed && !dryRun,
      before, facts,
      after: { currency: target, set: Object.keys(set) },
      // Les montants ne sont pas convertis : à dire à la personne.
      rates, ratesNote: 'Tarifs non convertis : seule la devise change.',
    });
  } catch (e) {
    logger.error('[admin/currency2312]', e);
    return res.status(500).json({ error: e.message });
  }
});

module.exports = router;
module.exports.planFor = planFor;
