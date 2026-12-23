const mongoose = require('mongoose');

/**
 * 667 (17/12/2026, Daniel) — RENCONTRE GRATUITE avant de réserver. Ce n'est NI une réservation NI un paiement, et
 * ce n'est pas « Mon rendez-vous » (meeting661 / rdv661), qui est la remise de l'animal APRÈS paiement.
 * Une seule rencontre active par conversation (index unique partiel).
 */
const slot = { startAt: Date, durationMin: Number, tz: String, placeLabel: String, lat: Number, lng: Number, by: String, at: Date };
const schema = new mongoose.Schema({
  conversationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', required: true, index: true },
  messageId: { type: mongoose.Schema.Types.ObjectId, default: null },
  postId: { type: mongoose.Schema.Types.ObjectId, default: null },
  applicationId: { type: mongoose.Schema.Types.ObjectId, default: null },
  ownerId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  providerId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  providerRole: { type: String, enum: ['sitter', 'walker'], required: true },
  proposedBy: { type: String, enum: ['owner', 'provider'], required: true },
  // Qui doit répondre maintenant ('' = personne).
  turn: { type: String, enum: ['owner', 'provider', ''], default: '' },
  status: {
    type: String,
    enum: ['PENDING', 'ACCEPTED', 'RESCHEDULE_PROPOSED', 'DECLINED', 'CANCELLED', 'COMPLETED', 'NO_SHOW', 'EXPIRED'],
    default: 'PENDING',
    index: true,
  },
  active: { type: Boolean, default: true },
  startAt: { type: Date, required: true, index: true },
  durationMin: { type: Number, default: 30 },
  tz: { type: String, default: 'Europe/Paris' },
  placeLabel: { type: String, default: '', maxlength: 140 },
  // 23/12/2026 (BOB, « Oui, sans build » de Daniel) — rencontre CHEZ LE PROPRIÉTAIRE (chat, visite à domicile) : choisie par
  // le propriétaire seul. `homeAddress` n'est jamais dans la carte ni dans la vue du prestataire avant l'accord des deux.
  placeKind: { type: String, enum: ['', 'home'], default: '' },
  homeAddress: { type: String, default: '', maxlength: 140 },
  lat: { type: Number, default: null },
  lng: { type: Number, default: null },
  note: { type: String, default: '', maxlength: 300 },
  history: { type: [new mongoose.Schema(slot, { _id: false })], default: [] },
  acceptedAt: { type: Date, default: null },
  endedBy: { type: String, default: '' },
  // Réponse après coup, une par côté : happened | postponed | not_happened | stop. `outcome` = celle du propriétaire,
  // sinon celle du prestataire (affichage admin) ; la réponse de l'un ne ferme jamais celle de l'autre.
  outcomes: { owner: { type: String, default: '' }, provider: { type: String, default: '' } },
  outcome: { type: String, default: '' },
  outcomeBy: { type: String, default: '' },
  outcomeAt: { type: Date, default: null },
  reminders: { h24: { type: Date, default: null }, h1: { type: Date, default: null }, a30: { type: Date, default: null }, a24: { type: Date, default: null }, a48: { type: Date, default: null } },
  // Horodatage de l'ouverture de « Alors, cette rencontre ? » (mesure du parcours, jamais le contenu des messages).
  reviewOpenedAt: { type: Date, default: null },
}, { timestamps: true });

schema.index({ conversationId: 1 }, { unique: true, partialFilterExpression: { active: true }, name: 'one_active_per_conversation' });
schema.index({ active: 1, status: 1, startAt: 1 });

module.exports = mongoose.model('PreMeet667', schema);
