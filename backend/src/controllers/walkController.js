const WalkSession = require('../models/WalkSession');
const Booking = require('../models/Booking');
require('../models/Pet'); // 0912 — populate('petIds') de GET /walks/pawmap
const { emitToWalk } = require('../sockets/emitter');
const logger = require('../utils/logger');
// 0912 (lot H) — arrêt automatique du direct après 3 h sans activité (règles en tête du module).
const live0912 = require('../services/walkLive0912');

const startWalk = async (req, res) => {
  try {
    const { bookingId } = req.body || {};
    if (!bookingId) return res.status(400).json({ error: 'bookingId is required.' });
    // 0412 (B4) — le prestataire d'une promenade est dans `walkerId` (pas `sitterId`) : on compare les deux.
    const booking = await Booking.findById(bookingId).select('ownerId sitterId walkerId paymentStatus status confirmationStatus');
    if (!booking) return res.status(404).json({ error: 'Booking not found.' });
    const providerId = booking.walkerId || booking.sitterId;
    const providerRole = booking.walkerId ? 'walker' : 'sitter';
    if (!providerId || String(providerId) !== req.user.id) {
      return res.status(403).json({ error: 'Only the assigned sitter can start a walk.' });
    }
    if (booking.paymentStatus !== 'paid') {
      return res.status(400).json({ error: 'Booking payment must be completed to start a walk.' });
    }
    // 0912 (lot H) — relance possible tant que la promenade reste éligible (payée,
    // service ni rendu ni confirmé, ni annulé) : jamais de direct sur un service fini.
    if (!live0912.isBookingEligible(booking)) {
      return res.status(409).json({ error: 'This booking can no longer be followed live.', code: 'WALK_NOT_ELIGIBLE' });
    }
    const now = live0912.clock.now();

    // Close any previously active session for the same booking.
    // 0912 — fermée avec endReason 'restarted' et annoncée (les autres réservations ne bougent pas).
    const previous = await WalkSession.find({ bookingId, status: 'active' }).select('_id').lean();
    for (const p of previous) {
      // eslint-disable-next-line no-await-in-loop
      await live0912.closeWalk(p._id, 'restarted', now);
    }

    const walk = await WalkSession.create({
      bookingId,
      // `sitterId` de la session = le prestataire qui promène, gardien OU promeneur (champ historique, requis).
      sitterId: providerId,
      ownerId: booking.ownerId,
      startedAt: now,
      status: 'active',
      positions: [],
      // 0912 — le démarrage compte comme activité : le délai de 3 h part d'ici.
      ...live0912.initialLiveFields(now),
    });
    // v552 — Daniel : « faut-il un bouton on/off dans les messages pour être
    // prévenu quand il promène ? ». Réponse produit : non — le propriétaire ne
    // veut pas s'abonner à quelque chose, il veut être prévenu pendant SA
    // réservation, et le promeneur ne doit rien avoir à faire de plus que
    // « Démarrer la balade ». On notifie donc automatiquement, ici.
    try {
      const { sendNotification } = require('../services/notificationSender');
      await sendNotification({
        userId: booking.ownerId,
        role: 'owner',
        type: 'walk_started',
        data: { bookingId: String(bookingId), walkId: String(walk._id) },
        actor: { role: providerRole, id: req.user.id },
      });
    } catch (nerr) {
      logger.warn(`[startWalk] notify owner failed : ${nerr?.message || nerr}`);
    }

    res.status(201).json({ walk: live0912.serializeWalk(walk, now, { withPositions: true }) });
  } catch (e) {
    logger.error('startWalk error', e);
    res.status(500).json({ error: 'Unable to start walk.' });
  }
};

const pushPosition = async (req, res) => {
  try {
    const { id } = req.params;
    const { lat, lng, accuracy } = req.body || {};
    if (typeof lat !== 'number' || typeof lng !== 'number') {
      return res.status(400).json({ error: 'lat and lng (numbers) are required.' });
    }
    if (!live0912.isValidPosition(lat, lng)) {
      return res.status(400).json({ error: 'Invalid position.' });
    }
    let walk = await WalkSession.findById(id);
    if (!walk) return res.status(404).json({ error: 'Walk not found.' });
    if (String(walk.sitterId) !== req.user.id) {
      return res.status(403).json({ error: 'Only the sitter can push positions.' });
    }
    const now = live0912.clock.now();
    // 0912 — l'échéance de 3 h est vérifiée AVANT d'accepter le point : une
    // position arrivée après l'échéance (téléphone revenu en ligne) ne rouvre rien.
    walk = await live0912.closeIfExpired(walk, now);
    if (!walk || walk.status !== 'active') {
      // 410 + code : le client arrête sa collecte GPS dès qu'il le lit.
      return res.status(410).json({
        error: 'Walk is not active.',
        code: 'WALK_LIVE_ENDED',
        endReason: walk?.endReason || 'ended',
        walk: live0912.serializeWalk(walk, now),
      });
    }
    const result = live0912.applyPosition(walk, { lat, lng, accuracy }, now);
    await walk.save();
    const position = { lat, lng, timestamp: now };
    if (!result.duplicate) emitToWalk(id, 'walk.position', { walkId: id, ...position });
    res.json({
      ok: true,
      positionsCount: walk.positions.length,
      counted: result.counted,
      walk: live0912.serializeWalk(walk, now),
    });
  } catch (e) {
    logger.error('pushPosition error', e);
    res.status(500).json({ error: 'Unable to push position.' });
  }
};

const endWalk = async (req, res) => {
  try {
    const { id } = req.params;
    const walk = await WalkSession.findById(id);
    if (!walk) return res.status(404).json({ error: 'Walk not found.' });
    if (String(walk.sitterId) !== req.user.id) {
      return res.status(403).json({ error: 'Only the sitter can end the walk.' });
    }
    // 0912 — déjà arrêté (3 h sans activité, fin de service, relance) : rien à
    // refaire, pas de 2e notification « balade terminée ».
    const closed = await live0912.closeIfExpired(walk, live0912.clock.now());
    if (!closed || closed.status !== 'active') {
      return res.json({ walk: live0912.serializeWalk(closed || walk, live0912.clock.now()) });
    }
    walk.status = 'ended';
    walk.endedAt = live0912.clock.now();
    walk.endReason = 'manual';
    await walk.save();
    // 0912 — annoncé à la salle de la promenade ET aux deux comptes (PawMap).
    live0912.announceEnded(walk, req.user.role === 'walker' ? 'walker' : 'sitter');

    // v552 — résumé de fin de balade au propriétaire (durée + points GPS).
    try {
      const { sendNotification } = require('../services/notificationSender');
      const minutes = walk.startedAt
        ? Math.max(1, Math.round((walk.endedAt - walk.startedAt) / 60000))
        : 0;
      await sendNotification({
        userId: walk.ownerId,
        role: 'owner',
        type: 'walk_finished',
        data: {
          bookingId: String(walk.bookingId),
          walkId: String(walk._id),
          minutes,
        },
        actor: { role: req.user.role === 'walker' ? 'walker' : 'sitter', id: req.user.id },
      });
    } catch (nerr) {
      logger.warn(`[endWalk] notify owner failed : ${nerr?.message || nerr}`);
    }

    res.json({ walk: live0912.serializeWalk(walk, live0912.clock.now()) });
  } catch (e) {
    logger.error('endWalk error', e);
    res.status(500).json({ error: 'Unable to end walk.' });
  }
};

const getActiveWalk = async (req, res) => {
  try {
    const { bookingId } = req.query || {};
    if (!bookingId) return res.status(400).json({ error: 'bookingId is required.' });
    const now = live0912.clock.now();
    let walk = await WalkSession.findOne({ bookingId, status: 'active' })
      .sort({ startedAt: -1 });
    const uid = req.user.id;
    if (walk) {
      const isParticipant =
        String(walk.sitterId) === uid || String(walk.ownerId) === uid;
      if (!isParticipant) return res.status(403).json({ error: 'Not a participant.' });
      // 0912 — une lecture ne prolonge jamais le direct ; elle applique l'échéance.
      walk = await live0912.closeIfExpired(walk, now);
      if (walk && walk.status === 'active') {
        return res.json({ walk: live0912.serializeWalk(walk, now, { withPositions: true }) });
      }
    }
    // Pas de direct ouvert : le dernier direct arrêté (état clair côté app).
    const last = await WalkSession.findOne({ bookingId, status: 'ended' })
      .sort({ endedAt: -1 })
      .lean();
    const lastVisible = last
      && (String(last.sitterId) === uid || String(last.ownerId) === uid)
      && last.endedAt && now.getTime() - new Date(last.endedAt).getTime() <= live0912.ENDED_VISIBLE_MS;
    res.json({ walk: null, lastEnded: lastVisible ? live0912.serializeWalk(last, now) : null });
  } catch (e) {
    logger.error('getActiveWalk error', e);
    res.status(500).json({ error: 'Unable to fetch active walk.' });
  }
};

// 0912 (lot H) — REPRISE EXPLICITE du prestataire (« Je suis toujours en
// promenade ») : seule action, avec le déplacement confirmé, qui relance le délai.
const resumeWalk = async (req, res) => {
  try {
    const { id } = req.params;
    let walk = await WalkSession.findById(id);
    if (!walk) return res.status(404).json({ error: 'Walk not found.' });
    if (String(walk.sitterId) !== req.user.id) {
      return res.status(403).json({ error: 'Only the provider can resume the walk.' });
    }
    const now = live0912.clock.now();
    walk = await live0912.closeIfExpired(walk, now);
    if (!walk || walk.status !== 'active') {
      return res.status(410).json({
        error: 'Walk is not active.',
        code: 'WALK_LIVE_ENDED',
        endReason: walk?.endReason || 'ended',
        walk: live0912.serializeWalk(walk, now),
      });
    }
    live0912.applyResume(walk, now);
    await walk.save();
    res.json({ walk: live0912.serializeWalk(walk, now) });
  } catch (e) {
    logger.error('resumeWalk error', e);
    res.status(500).json({ error: 'Unable to resume walk.' });
  }
};

const _petNames = (booking) => (Array.isArray(booking?.petIds) ? booking.petIds : [])
  .map((p) => (p && typeof p === 'object' ? String(p.petName || p.name || '').trim() : ''))
  .filter(Boolean);

// 0912 (lot H) — ce que la PawMap affiche pour le direct des promenades :
//   · prestataire (sitter / walker) : ses promenades EN COURS (payées, service non
//     terminé, dans le créneau ou « animal récupéré ») avec leur direct éventuel ;
//   · propriétaire : ses directs ouverts, et ceux arrêtés depuis moins de 6 h
//     (« Direct arrêté après 3 h sans activité », « Le direct est terminé »).
// Une lecture ne prolonge rien ; elle ferme les directs échus ou devenus inéligibles.
const pawmapWalks = async (req, res) => {
  try {
    const now = live0912.clock.now();
    const uid = String(req.user.id);
    const role = String(req.user.role || '');
    const items = [];
    if (role === 'sitter' || role === 'walker') {
      const field = role === 'walker' ? 'walkerId' : 'sitterId';
      const bookings = await Booking.find({
        [field]: uid,
        paymentStatus: 'paid',
        status: 'paid',
        confirmationStatus: { $in: ['none', 'awaiting_start', 'in_progress', null] },
        paidAt: { $gte: new Date(now.getTime() - live0912.LOOKBACK_PAID_MS) },
      }).populate('petIds', 'petName').limit(50);
      const ids = bookings.map((b) => b._id);
      const actives = await WalkSession.find({ bookingId: { $in: ids }, status: 'active' });
      const activeBy = new Map();
      for (const w0 of actives) {
        // eslint-disable-next-line no-await-in-loop
        const w = await live0912.closeIfExpired(w0, now);
        if (w && w.status === 'active') activeBy.set(String(w.bookingId), w);
      }
      for (const b of bookings) {
        const key = String(b._id);
        const active = activeBy.get(key) || null;
        if (!active && !live0912.isBookingInProgress(b, now)) continue;
        let lastEnded = null;
        if (!active) {
          const last = await WalkSession.findOne({ bookingId: b._id, status: 'ended' })
            .sort({ endedAt: -1 }).lean();
          if (last && last.endedAt && now.getTime() - new Date(last.endedAt).getTime() <= live0912.ENDED_VISIBLE_MS) {
            lastEnded = live0912.serializeWalk(last, now);
          }
        }
        items.push({
          bookingId: key,
          petNames: _petNames(b),
          eligible: true,
          walk: live0912.serializeWalk(active, now),
          lastEnded,
        });
      }
    } else if (role === 'owner') {
      const since = new Date(now.getTime() - live0912.ENDED_VISIBLE_MS);
      const sessions = await WalkSession.find({
        ownerId: uid,
        $or: [{ status: 'active' }, { endedAt: { $gte: since } }],
      }).sort({ startedAt: -1 }).limit(30);
      const seen = new Set();
      for (const w0 of sessions) {
        const key = String(w0.bookingId);
        if (seen.has(key)) continue; // la plus récente par réservation
        seen.add(key);
        // eslint-disable-next-line no-await-in-loop
        let w = await live0912.closeIfExpired(w0, now);
        // eslint-disable-next-line no-await-in-loop
        const b = await Booking.findById(w0.bookingId)
          .select('ownerId paymentStatus status confirmationStatus petIds')
          .populate('petIds', 'petName');
        if (!b || String(b.ownerId) !== uid) continue;
        if (w && w.status === 'active' && !live0912.isBookingEligible(b)) {
          // eslint-disable-next-line no-await-in-loop
          w = (await live0912.closeWalk(w._id, 'service_end', now)) || w;
        }
        const active = w && w.status === 'active';
        items.push({
          bookingId: key,
          petNames: _petNames(b),
          eligible: live0912.isBookingEligible(b),
          walk: active ? live0912.serializeWalk(w, now) : null,
          lastEnded: active ? null : live0912.serializeWalk(w, now),
        });
      }
    }
    res.json({
      role,
      items,
      serverNow: now,
      inactivityMs: live0912.INACTIVITY_MS,
      signalStaleMs: live0912.SIGNAL_STALE_MS,
    });
  } catch (e) {
    logger.error('pawmapWalks error', e);
    res.status(500).json({ error: 'Unable to load live walks.' });
  }
};

module.exports = { startWalk, pushPosition, endWalk, getActiveWalk, resumeWalk, pawmapWalks };
