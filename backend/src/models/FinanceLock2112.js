/**
 * 21/12/2026 (FLO, refonte admin V4) — VERROU des opérations d'argent (retrait société par devise, demande de retrait
 * d'un prestataire). Un document par clé ; pris par un findOneAndUpdate atomique (upsert sur _id = clé), avec un bail :
 * un processus mort ne bloque pas plus de `expiresAt`. Aucun montant ici.
 */
const mongoose = require('mongoose');

const schema = new mongoose.Schema(
  {
    // La clé EST l'_id : unique par construction (aucun index à construire avant le premier usage — un index unique
    // pas encore bâti laissait deux processus créer chacun « leur » verrou, vu en test le 21/12).
    _id: { type: String, required: true },
    owner: { type: String, default: '' }, // jeton du détenteur
    expiresAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false },
);

module.exports = mongoose.models.FinanceLock2112 || mongoose.model('FinanceLock2112', schema);
