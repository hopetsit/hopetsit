/**
 * 0912 (lot H) — DIRECT D'UNE PROMENADE RÉSERVÉE (WalkSession) :
 * arrêt automatique après 3 h CONSÉCUTIVES sans activité, décidé par le SERVEUR.
 *
 * Le direct d'une promenade = une WalkSession (POST /walks/start, liée à UNE
 * réservation payée). Ce n'est PAS le partage de position entre amis (PawFollow,
 * sockets/mapSocket.js), qui garde ses propres règles.
 *
 * ── Ce qui COMPTE comme activité (remet le délai de 3 h à zéro) ──────────────
 *   1. Le DÉMARRAGE du direct (POST /walks/start) : le délai part de là. Une
 *      relance après un arrêt crée une NOUVELLE session (délai neuf).
 *   2. Un DÉPLACEMENT SIGNIFICATIF CONFIRMÉ (POST /walks/:id/position) :
 *        · la position est à ≥ MIN_MOVE_M (50 m) de la dernière position UTILE
 *          (l'« ancre » : 1re position reçue, puis chaque déplacement confirmé) ;
 *        · sa précision GPS annoncée (`accuracy`, mètres) est ≤ MAX_ACCURACY_M
 *          (100 m) et le déplacement dépasse aussi cette précision — sans
 *          `accuracy`, la position est jugée sur la distance seule ;
 *        · CONFIRMÉE par un 2e point, DIFFÉRENT du 1er, lui aussi à ≥ 50 m de
 *          l'ancre, reçu moins de CONFIRM_WINDOW_MS (10 min) après le 1er. Un saut
 *          GPS isolé (un point loin puis retour près de l'ancre) ne compte pas.
 *   3. Une REPRISE EXPLICITE du prestataire (POST /walks/:id/resume, bouton
 *      « Je suis toujours en promenade ») tant que le direct est ouvert.
 *
 * ── Ce qui NE compte PAS (ne prolonge jamais le direct) ──────────────────────
 *   · un rafraîchissement de carte, une lecture (GET /walks/active, /walks/pawmap) ;
 *   · une reconnexion (socket `walk:join`, reprise de l'app, renvoi du dernier point) ;
 *   · un battement technique, des coordonnées IDENTIQUES à la dernière reçue ;
 *   · le bruit GPS : point à < 50 m de l'ancre, point trop imprécis, saut isolé.
 *   Ces positions mettent seulement à jour `lastSignalAt` (le signal est vivant).
 *
 * ── Expiration (autorité serveur) ─────────────────────────────────────────────
 *   expiresAt = lastActivityAt + 3 h. Dès que now ≥ expiresAt, la session passe
 *   à `ended` avec endReason = 'inactivity' :
 *     · à CHAQUE lecture ou écriture de la session (closeIfExpired) — exact à la
 *       seconde, même si le téléphone est hors ligne, l'app fermée ou en fond ;
 *     · par le passage périodique de 60 s (services/handoverScheduler.js →
 *       expireInactiveWalks) — l'arrêt a lieu même si plus personne ne lit.
 *   À l'arrêt : `walk.ended` est émis à la salle de la promenade ET aux deux
 *   comptes (owner + prestataire) ; les positions suivantes reçoivent 410
 *   WALK_LIVE_ENDED → le client coupe sa collecte GPS. Relance possible tant que
 *   la réservation reste éligible (payée, service non terminé).
 *
 * ── Ce que l'arrêt du direct NE fait PAS ──────────────────────────────────────
 *   Il ne touche QUE la WalkSession : la réservation n'est ni clôturée ni
 *   modifiée, la restitution n'est pas confirmée, aucun versement n'est déclenché
 *   (tests/walkLive0912.test.js le vérifie champ par champ).
 *   Fin de promenade = fin du direct : règle existante (completeService /
 *   confirmService ferment les sessions actives de la réservation) ; ici, une
 *   réservation qui n'est plus éligible ferme aussi son direct à la lecture
 *   (endReason = 'service_end').
 *
 * Sans signal depuis SIGNAL_STALE_MS (5 min), l'API renvoie `signalStale: true` :
 * l'app affiche « Position indisponible » tant que le direct est actif.
 */
const logger = require('../utils/logger');

const INACTIVITY_MS = 3 * 60 * 60 * 1000;
const MIN_MOVE_M = 50;
const MAX_ACCURACY_M = 100;
const CONFIRM_WINDOW_MS = 10 * 60 * 1000;
const SIGNAL_STALE_MS = 5 * 60 * 1000;
// Fenêtre « promenade en cours » quand le prestataire n'a pas encore appuyé
// « Animal récupéré » : 30 min avant le début → 1 h après la fin prévue.
const BEFORE_START_MS = 30 * 60 * 1000;
const AFTER_END_MS = 60 * 60 * 1000;
// Côté propriétaire : un direct terminé reste visible (état clair) 6 h.
const ENDED_VISIBLE_MS = 6 * 60 * 60 * 1000;
const LOOKBACK_PAID_MS = 60 * 24 * 60 * 60 * 1000;

const ELIGIBLE_CONFIRMATION = ['none', 'awaiting_start', 'in_progress', null, undefined];

/** Horloge remplaçable par les tests (horloge contrôlée). */
const clock = { now: () => new Date() };

const _t = (d) => (d ? new Date(d).getTime() : NaN);

/** Distance en mètres (haversine). */
function distanceM(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = (x) => (x * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

const isValidPosition = (lat, lng) => typeof lat === 'number' && typeof lng === 'number'
  && Number.isFinite(lat) && Number.isFinite(lng)
  && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180
  && !(lat === 0 && lng === 0);

/** Échéance effective (sessions d'avant le 0912 : départ + 3 h). */
function effectiveExpiresAt(walk) {
  if (walk.expiresAt) return new Date(walk.expiresAt);
  const base = walk.lastActivityAt || walk.startedAt || walk.createdAt;
  return base ? new Date(_t(base) + INACTIVITY_MS) : null;
}

function isExpired(walk, now = clock.now()) {
  if (!walk || walk.status !== 'active') return false;
  const exp = effectiveExpiresAt(walk);
  return !!exp && now.getTime() >= exp.getTime();
}

/** Une réservation permet-elle (encore) un direct ? Payée, service pas terminé. */
function isBookingEligible(booking) {
  if (!booking) return false;
  if (booking.paymentStatus !== 'paid') return false;
  if (booking.status && booking.status !== 'paid') return false;
  return ELIGIBLE_CONFIRMATION.includes(booking.confirmationStatus);
}

function _dates(booking) {
  try {
    // 661 — jour seul : 7 h – 22 h heure locale (avant : minuit UTC → « en cours » seulement autour de minuit).
    const { serviceStartAt661, serviceEndAt661 } = require('../controllers/bookingController');
    return { start: serviceStartAt661(booking), end: serviceEndAt661(booking) };
  } catch (e) {
    return { start: null, end: null };
  }
}

/** La promenade est-elle EN COURS (bouton « Lancer le direct » sur la PawMap) ? */
function isBookingInProgress(booking, now = clock.now()) {
  if (!isBookingEligible(booking)) return false;
  if (booking.confirmationStatus === 'in_progress') return true;
  const { start, end } = _dates(booking);
  if (!start || Number.isNaN(start.getTime())) return false;
  const t = now.getTime();
  if (t < start.getTime() - BEFORE_START_MS) return false;
  if (end && !Number.isNaN(end.getTime()) && t > end.getTime() + AFTER_END_MS) return false;
  return true;
}

function _providerOf(walk) {
  return walk.sitterId ? String(walk.sitterId) : null;
}

/** Annonce la fin du direct à tous (salle de la promenade + les deux comptes). */
function announceEnded(walk, providerRole) {
  try {
    const { emitToWalk, emitToUser } = require('../sockets/emitter');
    const id = String(walk._id);
    const payload = {
      walkId: id,
      bookingId: String(walk.bookingId),
      endedAt: walk.endedAt,
      reason: walk.endReason || 'ended',
    };
    emitToWalk(id, 'walk.ended', payload);
    if (walk.ownerId) emitToUser('owner', String(walk.ownerId), 'walk.ended', payload);
    const prov = _providerOf(walk);
    if (prov) {
      for (const r of providerRole ? [providerRole] : ['walker', 'sitter']) {
        emitToUser(r, prov, 'walk.ended', payload);
      }
    }
  } catch (e) {
    logger.warn(`[walkLive0912] annonce fin échouée : ${e?.message || e}`);
  }
}

/**
 * Ferme ATOMIQUEMENT une session encore active. Ne touche à RIEN d'autre que la
 * WalkSession. Renvoie la session à jour (ou null si déjà fermée ailleurs).
 */
async function closeWalk(walkId, reason, now = clock.now(), extraFilter = {}) {
  const WalkSession = require('../models/WalkSession');
  const doc = await WalkSession.findOneAndUpdate(
    { _id: walkId, status: 'active', ...extraFilter },
    { $set: { status: 'ended', endedAt: now, endReason: reason } },
    { new: true },
  );
  if (doc) announceEnded(doc);
  return doc;
}

/** Ferme la session si son délai de 3 h est échu (lecture ou écriture). */
async function closeIfExpired(walk, now = clock.now()) {
  if (!isExpired(walk, now)) return walk;
  const closed = await closeWalk(walk._id, 'inactivity', now);
  if (closed) {
    logger.info(`🐾 [walkLive0912] direct ${walk._id} arrêté après 3 h sans activité`);
    return closed;
  }
  const WalkSession = require('../models/WalkSession');
  return WalkSession.findById(walk._id);
}

/** Passage périodique (60 s, handoverScheduler) : ferme les directs échus. */
async function expireInactiveWalks(now = clock.now()) {
  const WalkSession = require('../models/WalkSession');
  const legacyLimit = new Date(now.getTime() - INACTIVITY_MS);
  const due = await WalkSession.find({
    status: 'active',
    $or: [
      { expiresAt: { $lte: now } },
      { expiresAt: null, lastActivityAt: { $lte: legacyLimit } },
      { expiresAt: null, lastActivityAt: null, startedAt: { $lte: legacyLimit } },
    ],
  }).select('_id').limit(500).lean();
  let closed = 0;
  for (const w of due) {
    // eslint-disable-next-line no-await-in-loop
    const doc = await closeWalk(w._id, 'inactivity', now);
    if (doc) closed += 1;
  }
  if (closed > 0) logger.info(`🐾 [walkLive0912] ${closed} direct(s) arrêté(s) après 3 h sans activité`);
  return closed;
}

/** État d'un nouveau direct : le démarrage compte comme activité. */
function initialLiveFields(now = clock.now()) {
  return {
    lastActivityAt: now,
    expiresAt: new Date(now.getTime() + INACTIVITY_MS),
    lastSignalAt: null,
    anchorLat: null,
    anchorLng: null,
    pendingLat: null,
    pendingLng: null,
    pendingAt: null,
    endReason: null,
  };
}

/**
 * Applique une position reçue à la session (en mémoire, sans sauvegarder).
 * Renvoie { counted, reason, duplicate } — `counted` = activité utile.
 */
function applyPosition(walk, { lat, lng, accuracy }, now = clock.now()) {
  const last = walk.positions && walk.positions.length
    ? walk.positions[walk.positions.length - 1]
    : null;
  const duplicate = !!last && last.lat === lat && last.lng === lng;
  walk.lastSignalAt = now;
  if (!duplicate) {
    walk.positions.push({ lat, lng, timestamp: now });
  }
  // 1re position : elle devient l'ancre (le démarrage a déjà lancé le délai).
  if (walk.anchorLat == null || walk.anchorLng == null) {
    walk.anchorLat = lat;
    walk.anchorLng = lng;
    return { counted: false, reason: 'anchor', duplicate };
  }
  if (duplicate) return { counted: false, reason: 'duplicate', duplicate };
  const acc = typeof accuracy === 'number' && Number.isFinite(accuracy) && accuracy > 0 ? accuracy : null;
  if (acc != null && acc > MAX_ACCURACY_M) return { counted: false, reason: 'inaccurate', duplicate };
  const threshold = Math.max(MIN_MOVE_M, acc || 0);
  const fromAnchor = distanceM(walk.anchorLat, walk.anchorLng, lat, lng);
  if (fromAnchor < threshold) {
    // Retour près de l'ancre : le candidat éventuel était un saut GPS.
    walk.pendingLat = null;
    walk.pendingLng = null;
    walk.pendingAt = null;
    return { counted: false, reason: 'noise', duplicate };
  }
  const hasPending = walk.pendingLat != null && walk.pendingLng != null && walk.pendingAt
    && now.getTime() - _t(walk.pendingAt) <= CONFIRM_WINDOW_MS;
  const samePending = hasPending && walk.pendingLat === lat && walk.pendingLng === lng;
  if (!hasPending || samePending) {
    if (!hasPending) {
      walk.pendingLat = lat;
      walk.pendingLng = lng;
      walk.pendingAt = now;
    }
    return { counted: false, reason: 'pending', duplicate };
  }
  // Déplacement confirmé : activité utile, le délai repart de maintenant.
  walk.anchorLat = lat;
  walk.anchorLng = lng;
  walk.pendingLat = null;
  walk.pendingLng = null;
  walk.pendingAt = null;
  walk.lastActivityAt = now;
  walk.expiresAt = new Date(now.getTime() + INACTIVITY_MS);
  return { counted: true, reason: 'moved', duplicate };
}

/** Reprise explicite par le prestataire : activité utile. */
function applyResume(walk, now = clock.now()) {
  walk.lastActivityAt = now;
  walk.expiresAt = new Date(now.getTime() + INACTIVITY_MS);
}

/** Vue publique d'une session (jamais d'autre donnée de la réservation). */
function serializeWalk(walk, now = clock.now(), { withPositions = false } = {}) {
  if (!walk) return null;
  const w = typeof walk.toObject === 'function' ? walk.toObject() : walk;
  const positions = Array.isArray(w.positions) ? w.positions : [];
  const last = positions.length ? positions[positions.length - 1] : null;
  const active = w.status === 'active';
  const lastSignal = w.lastSignalAt || (last && last.timestamp) || null;
  const exp = effectiveExpiresAt(w);
  const out = {
    _id: String(w._id),
    id: String(w._id),
    bookingId: String(w.bookingId),
    status: w.status,
    startedAt: w.startedAt || null,
    endedAt: w.endedAt || null,
    endReason: w.endReason || (active ? null : 'ended'),
    lastActivityAt: w.lastActivityAt || w.startedAt || null,
    expiresAt: exp,
    remainingMs: active && exp ? Math.max(0, exp.getTime() - now.getTime()) : 0,
    lastSignalAt: lastSignal,
    signalStale: active && (!lastSignal || now.getTime() - _t(lastSignal) > SIGNAL_STALE_MS),
    lastPosition: last ? { lat: last.lat, lng: last.lng, at: last.timestamp || null } : null,
  };
  if (withPositions) out.positions = positions;
  return out;
}

module.exports = {
  INACTIVITY_MS,
  MIN_MOVE_M,
  MAX_ACCURACY_M,
  CONFIRM_WINDOW_MS,
  SIGNAL_STALE_MS,
  ENDED_VISIBLE_MS,
  LOOKBACK_PAID_MS,
  clock,
  distanceM,
  isValidPosition,
  effectiveExpiresAt,
  isExpired,
  isBookingEligible,
  isBookingInProgress,
  closeWalk,
  closeIfExpired,
  expireInactiveWalks,
  initialLiveFields,
  applyPosition,
  applyResume,
  serializeWalk,
  announceEnded,
};
