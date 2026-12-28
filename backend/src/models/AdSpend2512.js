'use strict';

/**
 * 25/12/2026 (BOB, demande de Daniel : onglet « Performance & Conversion ») — une DÉPENSE PUBLICITAIRE : un jour, une
 * campagne, un lieu. Saisie à la main dans l'admin ou importée (une ligne importée porte `importKey`, unique : la
 * réimporter la met à jour au lieu de la doubler). Aucun lien avec un paiement : c'est un relevé.
 */
const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  day: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/, index: true }, // jour de Paris
  amount: { type: Number, required: true, min: 0 },
  currency: { type: String, required: true, uppercase: true, trim: true, maxlength: 3, default: 'EUR' },
  source: { type: String, default: 'manuel', trim: true, lowercase: true, maxlength: 30 }, // meta | google | manuel…
  campaign: { type: String, default: '', trim: true, maxlength: 120 },
  country: { type: String, default: '', trim: true, uppercase: true, maxlength: 2 },
  city: { type: String, default: '', trim: true, maxlength: 80 },
  district: { type: String, default: '', trim: true, maxlength: 80 },
  platform: { type: String, default: '', enum: ['', 'ios', 'android', 'web'] },
  installs: { type: Number, default: null, min: 0 },
  clicks: { type: Number, default: null, min: 0 },
  impressions: { type: Number, default: null, min: 0 },
  note: { type: String, default: '', trim: true, maxlength: 200 },
  importKey: { type: String, default: undefined, maxlength: 200 },
}, { timestamps: true, versionKey: false });

schema.index({ importKey: 1 }, { unique: true, sparse: true });

module.exports = mongoose.models.AdSpend2512 || mongoose.model('AdSpend2512', schema);
