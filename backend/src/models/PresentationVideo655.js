/**
 * 655 (05/12/2026) — présentation vidéo : journal des envois (limite 5 / 24 h par compte) et
 * signalements (un par utilisateur et par vidéo). Voir services/presentationVideo655.js.
 */
const mongoose = require('mongoose');

const uploadSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    role: { type: String, enum: ['sitter', 'walker'], required: true },
    // ok | too_long | failed — chaque envoi au stockage compte dans la limite, réussi ou non.
    outcome: { type: String, default: 'ok' },
    createdAt: { type: Date, default: Date.now },
  },
  { versionKey: false },
);
// Purge automatique au bout de 7 jours (la limite ne regarde que les dernières 24 h).
uploadSchema.index({ createdAt: 1 }, { expireAfterSeconds: 7 * 24 * 3600 });

const reportSchema = new mongoose.Schema(
  {
    reporterId: { type: String, required: true },
    reporterRole: { type: String, default: '' },
    providerRole: { type: String, enum: ['sitter', 'walker'], required: true },
    providerId: { type: String, required: true, index: true },
    // Identifie LA vidéo signalée : une nouvelle vidéo repart de zéro.
    videoKey: { type: String, required: true },
    reason: { type: String, default: '' },
    createdAt: { type: Date, default: Date.now },
  },
  { versionKey: false },
);
reportSchema.index({ reporterId: 1, providerRole: 1, providerId: 1, videoKey: 1 }, { unique: true });

const PresentationVideoUpload655 = mongoose.models.PresentationVideoUpload655
  || mongoose.model('PresentationVideoUpload655', uploadSchema);
const PresentationVideoReport655 = mongoose.models.PresentationVideoReport655
  || mongoose.model('PresentationVideoReport655', reportSchema);

module.exports = { PresentationVideoUpload655, PresentationVideoReport655 };
