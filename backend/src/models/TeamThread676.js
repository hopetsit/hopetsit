const mongoose = require('mongoose');

/**
 * 01/01/2027 (NEO, build 676, point 36) — le fil PRIVÉ d'une personne avec l'équipe HoPetSit (services/teamChat676).
 * `anchorId` : un profil de la personne. Ses autres profils y accèdent par la règle du chat (conversationIdentity599
 * .identityIds), jamais par une liste gardée ici. Unique : un seul fil par ancre, même si deux appareils le créent ensemble.
 */
const schema = new mongoose.Schema({
  anchorId: { type: mongoose.Schema.Types.ObjectId, required: true, unique: true },
  lastRole: { type: String, enum: ['owner', 'sitter', 'walker'], required: true }, // dernier profil employé : c'est lui qu'on prévient
  lastUserId: { type: mongoose.Schema.Types.ObjectId, required: true },
  lastFrom: { type: String, enum: ['team', 'user', null], default: null },
  lastText: { type: String, default: '' },
  lastAt: { type: Date, default: null, index: true },
  hasTeam: { type: Boolean, default: false }, // l'équipe a écrit au moins une fois : la personne peut répondre
  unreadUser: { type: Number, default: 0 },
  unreadTeam: { type: Number, default: 0 },
  done: { type: Boolean, default: false },
  // Envois de la personne depuis une heure ({ k: identifiant du message, at }) : comptés et rangés en UNE écriture, pour que
  // trente messages partis au même instant ne passent pas tous (limite par heure).
  sent: { type: [{ _id: false, k: String, at: Date }], default: [] },
}, { timestamps: true });

module.exports = mongoose.models.TeamThread676 || mongoose.model('TeamThread676', schema);
