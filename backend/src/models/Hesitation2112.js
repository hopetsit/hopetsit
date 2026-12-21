const mongoose = require('mongoose');

// 21/12/2026 (LEO, contrat BOB « Qu'est-ce qui vous retient ? », ordre de Daniel « site et app de suite ») —
// UNE réponse par (demande, propriétaire) : pourquoi le propriétaire qui regarde ses candidats ne choisit pas.
// Ni IP, ni User-Agent, ni texte libre : la raison (5 valeurs), le canal, l'origine, la version de l'app.
// `ownerId` = propriétaire de la DEMANDE (Post.ownerId), même si la réponse vient d'un autre de ses profils.
const REASONS = ['price', 'trust', 'dates', 'searching', 'dismissed'];

const schema = new mongoose.Schema(
  {
    postId: { type: String, required: true },
    ownerId: { type: String, required: true, index: true },
    reason: { type: String, enum: REASONS, required: true },
    channel: { type: String, default: '' }, // web | app
    origin: { type: String, default: '' }, // web | app (les scripts ne sont jamais enregistrés)
    appVersion: { type: String, default: '' },
    at: { type: Date, default: Date.now, index: true },
  },
  { versionKey: false },
);
schema.index({ postId: 1, ownerId: 1 }, { unique: true });

module.exports = mongoose.models.Hesitation2112 || mongoose.model('Hesitation2112', schema);
module.exports.REASONS = REASONS;
