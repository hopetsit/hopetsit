/**
 * 2810 (BOB) — registre des e-mails « N gardiens ont répondu — choisissez le vôtre »
 * (services/candidatesReminder2810.js) : une place par demande et par envoi (`e1`, `e2`, `e3`),
 * réservée AVANT l'envoi → jamais deux fois, jamais plus de 3 par demande.
 * 3110 (ADA) — REGISTRE COMMUN avec la relance « posez vos dates » (services/datesReminder3110,
 * place `dates`) : la règle de Daniel du 28/10 est 3 e-mails de relance AU TOTAL par demande,
 * les deux balayages comptent toutes les lignes de la demande avant d'envoyer.
 * 0311 (Daniel : « oui, ajoute-la ») — place `j10` : relance « ta garde commence dans N jours »,
 * 4e e-mail permis HORS du plafond de 3 (une fois par demande).
 * 0112 (Daniel : « rajoute un bouton relance des propriétaires ») — places `m1`, `m2`, `m3` : relance
 * MANUELLE depuis l'admin (services/ownerManualRemind0112), hors du plafond automatique de 3.
 */
const mongoose = require('mongoose');

const schema = new mongoose.Schema(
  {
    postId: { type: mongoose.Schema.Types.ObjectId, ref: 'Post', required: true },
    slot: { type: String, enum: ['e1', 'e2', 'e3', 'dates', 'j10', 'm1', 'm2', 'm3'], required: true },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Owner', default: null },
    candidates: { type: Number, default: 0 },
    status: { type: String, enum: ['sent', 'failed'], default: 'sent' },
    error: { type: String, default: '' },
    createdAt: { type: Date, default: Date.now },
  },
  { versionKey: false },
);
schema.index({ postId: 1, slot: 1 }, { unique: true });

/** Places qui ne comptent pas dans le plafond automatique de 3 relances. */
const OUT_OF_CAP = ['j10', 'm1', 'm2', 'm3'];

module.exports = mongoose.models.CandidatesReminder2810 || mongoose.model('CandidatesReminder2810', schema);
module.exports.OUT_OF_CAP = OUT_OF_CAP;
