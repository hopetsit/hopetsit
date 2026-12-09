const mongoose = require('mongoose');

const positionSchema = new mongoose.Schema(
  {
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const walkSessionSchema = new mongoose.Schema(
  {
    bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    sitterId: { type: mongoose.Schema.Types.ObjectId, ref: 'Sitter', required: true, index: true },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Owner', required: true, index: true },
    startedAt: { type: Date, default: Date.now },
    endedAt: { type: Date, default: null },
    positions: { type: [positionSchema], default: [] },
    status: { type: String, enum: ['active', 'ended'], default: 'active', index: true },
    // 0912 (lot H) — arrêt automatique du direct après 3 h SANS ACTIVITÉ, décidé par le
    // SERVEUR (services/walkLive0912.js : liste des événements qui comptent).
    // lastActivityAt = dernière activité UTILE (démarrage, déplacement significatif
    // confirmé, reprise explicite) ; expiresAt = lastActivityAt + 3 h.
    lastActivityAt: { type: Date, default: null },
    expiresAt: { type: Date, default: null, index: true },
    // Dernière position REÇUE, utile ou non (sert à « Position indisponible »).
    lastSignalAt: { type: Date, default: null },
    // Ancre = dernière position UTILE ; candidat = 1er point loin de l'ancre, en
    // attente d'un 2e point qui confirme le déplacement (anti-saut GPS).
    anchorLat: { type: Number, default: null },
    anchorLng: { type: Number, default: null },
    pendingLat: { type: Number, default: null },
    pendingLng: { type: Number, default: null },
    pendingAt: { type: Date, default: null },
    // Pourquoi le direct s'est arrêté (null = session d'avant le 0912 ou fin de service).
    endReason: {
      type: String,
      enum: ['manual', 'inactivity', 'service_end', 'restarted', null],
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('WalkSession', walkSessionSchema);
