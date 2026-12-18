const mongoose = require('mongoose');

/** 18/12/2026 (BOB) — photo avec coordonnées arrêtée dans le chat : compte bloqué ou photo retenue. */
const schema = new mongoose.Schema({
  conversationId: { type: mongoose.Schema.Types.ObjectId, required: true },
  senderRole: { type: String, enum: ['owner', 'sitter', 'walker'], required: true },
  senderId: { type: mongoose.Schema.Types.ObjectId, required: true },
  action: { type: String, enum: ['bloquer', 'retenir'], required: true },
  contacts: { type: [String], default: [] },
  excerpt: { type: String, default: '', maxlength: 220 },
}, { timestamps: true });
schema.index({ createdAt: -1 });

module.exports = mongoose.model('ImageContactAlert1812', schema);
