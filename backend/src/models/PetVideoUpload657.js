'use strict';

const mongoose = require('mongoose');

/**
 * 657 (07/12/2026, complément B de BOB) — TRACE DES ENVOIS DIRECTS DE VIDÉOS D'ANIMAL (services/petVideoDirect657).
 *
 * Une ligne par signature délivrée (POST /pets/:id/media/sign) : l'animal, le propriétaire, l'emplacement imposé au
 * stockage, la date, et où en est l'envoi. Sert à effacer du stockage les fichiers envoyés mais JAMAIS rattachés à la
 * fiche (app fermée entre l'envoi et le rattachement) : l'ancien espace Cloudinary a été fermé en octobre pour
 * dépassement de quota, on ne laisse pas d'orphelins s'accumuler.
 *
 *   signed   — signature délivrée ; le fichier est peut-être au stockage, pas encore sur la fiche ;
 *   attached — rattaché à `pet.videos` (ne sera jamais effacé par le nettoyage) ;
 *   rejected — refusé au rattachement (trop lourd, trop long, pas une vidéo, 6e vidéo) ; `stored: true` tant que le
 *              fichier n'a pas pu être effacé du stockage (le nettoyage réessaie) ;
 *   cleaned  — orphelin effacé du stockage par le nettoyage (ou trouvé déjà absent).
 * Effacée 30 jours après la signature (TTL). Aucune donnée personnelle : des identifiants et un chemin de fichier.
 */
const TTL_S = 30 * 24 * 3600;

const schema = new mongoose.Schema(
  {
    publicId: { type: String, required: true, unique: true },
    petId: { type: mongoose.Schema.Types.ObjectId, required: true },
    ownerId: { type: mongoose.Schema.Types.ObjectId, required: true },
    state: { type: String, enum: ['signed', 'attached', 'rejected', 'cleaned'], default: 'signed' },
    signedAt: { type: Date, default: Date.now },
    attachedAt: { type: Date, default: null },
    rejectedAt: { type: Date, default: null },
    rejectCode: { type: String, default: '' },
    stored: { type: Boolean, default: true }, // faux dès que le fichier est effacé du stockage (ou n'y a jamais été)
    cleanedAt: { type: Date, default: null },
    cleanFound: { type: Boolean, default: null }, // le nettoyage a-t-il trouvé un fichier à effacer ?
    cleanTries: { type: Number, default: 0 },
    lastTryAt: { type: Date, default: null },
    lastError: { type: String, default: '' },
    claimedUntil: { type: Date, default: null }, // une seule instance du serveur traite une ligne à la fois
  },
  { versionKey: false, collection: 'petvideouploads657' },
);
schema.index({ signedAt: 1 }, { expireAfterSeconds: TTL_S });
schema.index({ state: 1, signedAt: 1 });

module.exports = mongoose.models.PetVideoUpload657 || mongoose.model('PetVideoUpload657', schema);
