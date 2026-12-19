const mongoose = require('mongoose');

/** 19/12/2026 (BOB) — messages d'un compte mis en pause automatiquement, en attente de la décision de Daniel. */
const schema = new mongoose.Schema({
  senderId: { type: mongoose.Schema.Types.ObjectId, required: true, unique: true },
  profileIds: { type: [String], default: [] }, // les 3 profils de la personne
  conversationId: { type: mongoose.Schema.Types.ObjectId, required: true },
  state: { type: String, enum: ['pause', 'libre'], default: 'pause' }, // libre : débloqué par l'admin, plus jamais mis en pause seul
  score: { type: Number, default: 0 },
  reasons: { type: [String], default: [] },
  excerpt: { type: String, default: '', maxlength: 220 },
  decidedAt: { type: Date, default: null },
}, { timestamps: true });

module.exports = mongoose.model('ChatPause1912', schema);
