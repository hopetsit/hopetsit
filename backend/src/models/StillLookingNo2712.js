'use strict';
/**
 * 28/12/2026 (BOB, ordre de Daniel « Oui, ajoute-la ») — « Tu as trouvé comment ? »
 * Une ligne par demande retirée par « Non, j'ai trouvé » (services/stillLooking2712), avec la raison quand la personne
 * la donne. La demande elle-même est effacée 48 h après sa fermeture : sans cette ligne, le compte des « Non » et des
 * raisons disparaîtrait avec elle. Aucune donnée personnelle : ni nom, ni e-mail, ni identifiant de compte.
 */
const mongoose = require('mongoose');

const WHYS = ['relative', 'other_site', 'hopetsit', 'no_need'];

const schema = new mongoose.Schema({
  postId: { type: mongoose.Schema.Types.ObjectId, required: true, unique: true },
  // '' = « Non » confirmé, raison pas (encore) donnée.
  why: { type: String, enum: ['', ...WHYS], default: '' },
  at: { type: Date, default: Date.now },
  whyAt: { type: Date, default: null },
}, { versionKey: false });

const Model = mongoose.models.StillLookingNo2712 || mongoose.model('StillLookingNo2712', schema);
module.exports = Model;
module.exports.WHYS = WHYS;
