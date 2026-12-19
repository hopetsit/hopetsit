'use strict';

const mongoose = require('mongoose');

/**
 * 655 (06/12/2026, ordre de Daniel : « corrige tout, crée le journal de l'app ») — JOURNAL DE L'APP.
 *
 * Chaque erreur qu'un utilisateur voit dans l'app (« Impossible de charger », API en 500, délai dépassé…) est
 * envoyée par POST /api/v1/app-log (services/appLog655 : validation, nettoyage, limite). Aucune donnée personnelle :
 * e-mails, téléphones, jetons, identifiants, adresses d'images et coordonnées sont retirés avant l'écriture ; ni
 * corps de requête ni adresse IP. Le compte est gardé par son identifiant et son rôle (pour pouvoir l'aider).
 *
 *   AppLog655   — une ligne par occurrence, effacée après 30 jours (TTL sur createdAt).
 *   AppLogFp655 — une ligne par « empreinte » (code + écran + route + statut + build + plate-forme) : première et
 *                 dernière fois, « vu / traité » de l'admin. Effacée 30 jours après la dernière occurrence.
 */
const TTL_S = 30 * 24 * 3600;

const appLog655Schema = new mongoose.Schema(
  {
    fp: { type: String, required: true },
    level: { type: String, enum: ['error', 'warn'], required: true },
    code: { type: String, required: true },
    screen: { type: String, default: '' },
    message: { type: String, default: '' },
    detail: { type: String, default: '' },
    route: { type: String, default: '' },
    status: { type: Number, default: null },
    build: { type: Number, default: null },
    version: { type: String, default: '' },
    platform: { type: String, enum: ['ios', 'android', 'web'], required: true },
    os: { type: String, default: '' },
    locale: { type: String, default: '' },
    role: { type: String, enum: ['owner', 'sitter', 'walker', null], default: null }, // rôle déclaré par l'app
    at: { type: Date, default: null }, // heure du téléphone
    cause: { type: String }, // 657 (écrit seulement s'il est renseigné) — cause courte de l'échec (app ≥ 657), nettoyée, ≤ 80 caractères
    // Qui : 'u:<id compte>' (jeton valide), 'd:<empreinte de l'appareil>' (sans compte), '' (inconnu).
    who: { type: String, default: '' },
    userId: { type: String, default: '' },
    userRole: { type: String, default: '' },
    blocked1912: { type: Boolean }, // 19/12 (écrit seulement si vrai) — téléphone d'un compte banni ou suspendu, déjà déconnecté
    createdAt: { type: Date, default: Date.now },
  },
  { versionKey: false, collection: 'applogs655' },
);
appLog655Schema.index({ createdAt: 1 }, { expireAfterSeconds: TTL_S });
appLog655Schema.index({ fp: 1, createdAt: -1 });

const appLogFp655Schema = new mongoose.Schema(
  {
    fp: { type: String, required: true, unique: true },
    code: { type: String, default: '' },
    screen: { type: String, default: '' },
    route: { type: String, default: '' },
    status: { type: Number, default: null },
    build: { type: Number, default: null },
    platform: { type: String, default: '' },
    firstSeenAt: { type: Date, default: Date.now },
    lastSeenAt: { type: Date, default: Date.now },
    messageKey: { type: String, default: '' }, // 657 — clés de texte du bandeau (ERROR_SHOWN)
    ackAt: { type: Date, default: null },
    ackNote: { type: String, default: '' },
    ackBy: { type: String, default: '' },
  },
  { versionKey: false, collection: 'applogfps655' },
);
appLogFp655Schema.index({ lastSeenAt: 1 }, { expireAfterSeconds: TTL_S });
appLogFp655Schema.index({ firstSeenAt: -1 });

module.exports = {
  AppLog655: mongoose.models.AppLog655 || mongoose.model('AppLog655', appLog655Schema),
  AppLogFp655: mongoose.models.AppLogFp655 || mongoose.model('AppLogFp655', appLogFp655Schema),
  TTL_S,
};
