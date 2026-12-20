'use strict';
/** 669 (19/12/2026, Daniel) — « Aide HoPetSit » demandée dans une conversation. Une seule demande ouverte par conversation. */
const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  conversationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', required: true },
  requesterId: { type: String, required: true },
  role: { type: String, enum: ['owner', 'sitter', 'walker'], required: true },
  name: { type: String, default: '' },
  note: { type: String, default: '', maxlength: 500 }, // lue par l'équipe seulement, jamais montrée dans le chat
  topic: { type: String, enum: ['', 'booking', 'payment', 'code', 'walk', 'other'], default: '' }, // 670 — motif choisi (app ≥ 670)
  state: { type: String, enum: ['open', 'closed'], default: 'open' },
  closedBy: { type: String, enum: ['reply', 'admin', null], default: null },
  closedAt: { type: Date, default: null },
}, { timestamps: true });
schema.index({ conversationId: 1 }, { unique: true, partialFilterExpression: { state: 'open' } });
schema.index({ state: 1, createdAt: -1 });
schema.index({ requesterId: 1, createdAt: -1 });

module.exports = mongoose.model('ChatHelp669', schema);
