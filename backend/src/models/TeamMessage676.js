const mongoose = require('mongoose');

/**
 * 01/01/2027 (NEO, build 676, point 36) — un message du fil de l'équipe. `from` est posé par la ROUTE (admin → 'team',
 * personne → 'user'), jamais lu dans la demande : c'est ce qui rend « HoPetSit » impossible à imiter.
 */
const schema = new mongoose.Schema({
  threadId: { type: mongoose.Schema.Types.ObjectId, required: true },
  from: { type: String, enum: ['team', 'user'], required: true },
  text: { type: String, required: true, maxlength: 1000 },
  role: { type: String, default: '' }, // profil qui a écrit (personne) ou à qui l'équipe a écrit
  profileId: { type: mongoose.Schema.Types.ObjectId, default: null },
  adminId: { type: String, default: '' }, // jamais renvoyé à la personne
  emailed: { type: Boolean, default: false },
}, { timestamps: true });
schema.index({ threadId: 1, createdAt: -1 });

module.exports = mongoose.models.TeamMessage676 || mongoose.model('TeamMessage676', schema);
