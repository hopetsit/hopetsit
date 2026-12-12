/**
 * 663 (lot PUSH, 12/12/2026) — TRACE DES PUSH. Daniel : « aucun push » et « bien vérifier les push ».
 * Avant : la réponse de Firebase n'était écrite que dans les journaux Render (illisibles d'ici). Une ligne par
 * appel à sendNotification : à qui, quel type, combien d'appareils visés (par plateforme et par build), ce que
 * Firebase a répondu (succès, codes d'erreur), ou pourquoi le push a été sauté. JAMAIS de jeton d'appareil.
 * Durée de vie : 30 jours (index TTL). Lecture : GET /api/v1/admin/push-trace-663 (requireAdmin).
 * Coupe-circuit : PUSH_TRACE_663=off → plus rien n'est écrit.
 */
const mongoose = require('mongoose');

const TTL_DAYS = 30;

const pushTraceSchema = new mongoose.Schema(
  {
    type: { type: String, default: '' },
    templateKey: { type: String, default: '' },
    recipientRole: { type: String, default: '' },
    recipientId: { type: String, default: '', index: true },
    notificationId: { type: String, default: '' },
    // 'sent' (au moins un appareil a accepté) | 'failed' (tous refusés) | 'skipped' (rien envoyé)
    outcome: { type: String, default: '' },
    // Raison quand le push est sauté : no_tokens, prefs_category_off:<cat>, conversation_open, error…
    skipReason: { type: String, default: '' },
    tokens: {
      total: { type: Number, default: 0 },
      ios: { type: Number, default: 0 },
      android: { type: Number, default: 0 },
      other: { type: Number, default: 0 },
      // Appareils déconnectés qui ont gardé les alertes (push générique, sans nom ni prix).
      signedOut: { type: Number, default: 0 },
    },
    // Un élément par (plateforme, build) : nombre d'appareils visés, acceptés, refusés.
    byBuild: [{ _id: false, platform: String, build: Number, count: Number, ok: Number, fail: Number }],
    successCount: { type: Number, default: 0 },
    failureCount: { type: Number, default: 0 },
    // Codes d'erreur Firebase (ex. messaging/registration-token-not-registered), par plateforme et build.
    fcmErrors: [{ _id: false, code: String, platform: String, build: Number, count: Number }],
    sound: { type: String, default: '' },
    route: { type: String, default: '' },
    createdAt: { type: Date, default: Date.now },
  },
  { versionKey: false },
);

pushTraceSchema.index({ createdAt: 1 }, { expireAfterSeconds: TTL_DAYS * 24 * 60 * 60 });
pushTraceSchema.index({ type: 1, createdAt: -1 });
pushTraceSchema.index({ recipientId: 1, createdAt: -1 });

module.exports = mongoose.models.PushTrace663 || mongoose.model('PushTrace663', pushTraceSchema);
module.exports.TTL_DAYS = TTL_DAYS;
