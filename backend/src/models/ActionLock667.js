'use strict';

const mongoose = require('mongoose');

/**
 * 667 — verrou court d'une action (double appui). Une ligne = une action en cours ; effacée à la fin, et toute seule
 * après 10 minutes si le serveur s'arrête au milieu (index TTL). Aucune donnée personnelle : des identifiants.
 */
const actionLock667Schema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    token: { type: String, required: true },
    at: { type: Date, default: Date.now, expires: 600 },
  },
  { versionKey: false },
);

module.exports = mongoose.models.ActionLock667 || mongoose.model('ActionLock667', actionLock667Schema);
