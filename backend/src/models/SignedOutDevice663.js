/**
 * 663 (lot PUSH, 12/12/2026) — APPAREILS DÉCONNECTÉS QUI GARDENT LES ALERTES.
 * Réglage de l'app « Recevoir les alertes sur cet appareil après déconnexion » (éteint par défaut). Allumé, la
 * déconnexion retire le téléphone des profils (comme avant) mais l'inscrit ICI : il reçoit encore un push
 * GÉNÉRIQUE (« Tu as une nouvelle notification. Connecte-toi pour la voir. ») — ni nom, ni adresse, ni prix, ni code.
 * Révocation : un compte (le même ou un autre) se connecte sur l'appareil → la ligne est supprimée ; l'app retire
 * l'autorisation ou éteint le réglage → POST /users/fcm-token/signed-out-revoke ; jeton mort → purge. 60 jours max.
 * Coupe-circuit : SIGNED_OUT_PUSH_663=off → plus aucune inscription, plus aucun push générique.
 */
const mongoose = require('mongoose');

const signedOutDeviceSchema = new mongoose.Schema(
  {
    token: { type: String, required: true, unique: true },
    // Profils de la personne (ses 3 profils au moment de la déconnexion).
    ids: { type: [String], default: [], index: true },
    role: { type: String, default: '' },
    platform: { type: String, default: '' },
    appBuild: { type: Number, default: 0 },
    at: { type: Date, default: Date.now },
  },
  { versionKey: false },
);
signedOutDeviceSchema.index({ at: 1 }, { expireAfterSeconds: 60 * 24 * 60 * 60 });

module.exports = mongoose.models.SignedOutDevice663 || mongoose.model('SignedOutDevice663', signedOutDeviceSchema);
