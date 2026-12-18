'use strict';

const mongoose = require('mongoose');

/**
 * 04/12/2026 (analyse des paiements, défaut A9) — JOURNAL DES REFUS DE PAIEMENT.
 *
 * Avant : quand un propriétaire était refusé (e-mail non vérifié, devise, tarif à venir, intention échouée…),
 * rien n'était écrit nulle part ; l'admin ne pouvait pas voir où un paiement s'arrêtait.
 * Une ligne par refus, écrite en arrière-plan (jamais bloquante) par services/paymentAttempt0412.
 * Aucune adresse e-mail, aucun nom, aucun numéro de carte : des identifiants et des codes seulement.
 * Effacement automatique après 90 jours (index TTL sur createdAt).
 */
const STEPS = ['respond', 'create-payment-intent', 'confirm', 'webhook'];

const paymentAttempt0412Schema = new mongoose.Schema(
  {
    step: { type: String, enum: STEPS, required: true, index: true },
    code: { type: String, required: true, index: true }, // ex. EMAIL_NOT_VERIFIED, CURRENCY_MISMATCH, HTTP_400
    httpStatus: { type: Number, default: null },
    message: { type: String, default: '' }, // message technique du serveur, tronqué à 300 caractères
    bookingId: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
    applicationId: { type: mongoose.Schema.Types.ObjectId, default: null },
    ownerId: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
    paymentIntentId: { type: String, default: '' },
    attemptId: { type: String, default: '' }, // 667 — essai de carte chez Airwallex (att_…) : une seule ligne par essai
    currency: { type: String, default: '' },
    amount: { type: Number, default: null }, // unités majeures (12.5 = 12,50)
    channel: { type: String, enum: ['web', 'ios', 'android', ''], default: '' }, // '' = inconnu, rien n'est inventé
    createdAt: { type: Date, default: Date.now, expires: 90 * 24 * 3600 },
  },
  { versionKey: false },
);

// 667 — le même refus arrive par le webhook, la relecture de l'intention et la liste des essais : une seule ligne.
paymentAttempt0412Schema.index({ attemptId: 1 }, { unique: true, partialFilterExpression: { attemptId: { $gt: '' } } });

module.exports = mongoose.model('PaymentAttempt0412', paymentAttempt0412Schema);
module.exports.STEPS = STEPS;
