'use strict';
/**
 * 664 (13/12/2026, ordre de Daniel : « une fois les actions exécutées, uniquement, que ça mette la notification
 * comme lue, comme ça n'apparaît pas 15 notifications »).
 *
 * RÈGLE
 *   · une notification qui DEMANDE une action reste non lue tant que l'action n'est pas faite ; elle passe en lue
 *     toute seule dès que c'est fait, ou que ce n'est plus possible (demande pourvue, annulée, passée…) ;
 *   · une fois une étape du dossier franchie, les notifications des étapes d'AVANT (même demande, même
 *     réservation) passent aussi en lues ; celle de l'étape en cours reste non lue ;
 *   · 667 (Daniel, 14/12 : « qui sont lues une fois l'action finie ou validée ») — fin d'un service : seule la
 *     DERNIÈRE information du dossier reste non lue (« Réservation terminée · laisse un avis », jusqu'à l'avis) ;
 *     « Retour confirmé », « Crédité sur le wallet »… passent en lues dès que la suivante est arrivée ;
 *   · les autres informations finales (remboursé, versé, refusé…) : lues quand on les ouvre ;
 *   · dans le doute (dossier illisible, type inconnu) : on ne touche à rien.
 *
 * L'état vient TOUJOURS de la base (réservation, candidature, demande, amitié, avis…), jamais du texte. Décision
 * = fonction pure `decide664`. Lectures en lot : 1 lecture des non lues, puis 2 à 3 lectures groupées, quel que
 * soit le nombre de notifications. Rien à faire → une seule lecture indexée.
 *
 * QUAND
 *   · avant la liste et le compteur de la cloche (donc aussi pour les apps déjà installées) ;
 *   · juste après une action réussie de la personne (middleware, `res.finish` 2xx) ;
 *   · juste après l'envoi d'une notification de dossier à une personne (paiement confirmé par webhook compris).
 *
 * Le « lu » part par le mécanisme existant (`notifPerson610.syncPerson`) : cloche, site, notification du
 * téléphone et pastille de l'icône baissent sur tous les appareils de la personne, sans relancer l'app.
 * `autoReadAt` distingue ce « lu » d'une vraie ouverture (mesures de l'admin « ont ouvert »).
 *
 * Coupe-circuit sans republier : NOTIF_AUTOREAD_664=off.
 */
const logger = require('../utils/logger');

const enabled664 = () => String(process.env.NOTIF_AUTOREAD_664 || '').trim().toLowerCase() !== 'off';

const MAX_UNREAD = 300;          // non lues regardées par passage (les plus récentes)
const THROTTLE_MS = 45 * 1000;   // une personne n'est relue qu'une fois par 45 s… sauf événement
const READ_BUDGET_MS = 1200;     // la cloche n'attend jamais plus longtemps (le passage finit derrière)
const PAST_GRACE_MS = 30 * 3600 * 1000; // même marge que utils/openRequest1111 (jour entier, tous fuseaux)

const OID = /^[a-f0-9]{24}$/i;
const idOf = (v) => {
  if (!v) return '';
  if (typeof v === 'object' && typeof v.toHexString === 'function') return v.toHexString();
  if (typeof v === 'object') { const i = v._id || v.id; return i && i !== v ? idOf(i) : ''; }
  return String(v);
};
const oid = (v) => { const s = idOf(v); return OID.test(s) ? s : ''; };
const toMs = (v) => { if (!v) return NaN; const d = v instanceof Date ? v : new Date(v); return d.getTime(); };

// ───────────────────────────── état d'un dossier ─────────────────────────────
const STAGE = { UNPAID: 1, PAID: 2, PICKED: 3, RETURNED: 4, DONE: 5, CLOSED: 9 };

/** Étape réelle d'une réservation. Réservation introuvable = fermée (plus rien à y faire). Pure. */
function stageOf664(b, now = Date.now()) {
  if (!b) return STAGE.CLOSED;
  const s = String(b.status || ''); const p = String(b.paymentStatus || '');
  if (['cancelled', 'rejected', 'refunded'].includes(s) || ['cancelled', 'refunded', 'refund'].includes(p)) return STAGE.CLOSED;
  const h = b.handover || {};
  if (s === 'completed' || b.confirmationStatus === 'confirmed' || h.returnOwnerConfirmedAt || h.returnAutoConfirmedAt) return STAGE.DONE;
  if (h.returnProviderAt || b.serviceEndedAt || ['awaiting_confirmation', 'disputed'].includes(b.confirmationStatus)) return STAGE.RETURNED;
  if (h.pickupProviderAt || b.serviceStartedAt || b.confirmationStatus === 'in_progress') return STAGE.PICKED;
  if (s === 'paid' || p === 'paid' || b.paidAt) return STAGE.PAID;
  // Jamais payée et dates entièrement passées : plus payable (« Date passée sans paiement »).
  const end = Math.max(...[b.endDay, b.serviceDay, b.endDate, b.startDate, b.date].map(toMs).filter(Number.isFinite), -Infinity);
  if (Number.isFinite(end) && end + PAST_GRACE_MS < now) return STAGE.CLOSED;
  return STAGE.UNPAID;
}

/** Une demande (Post) accepte-t-elle encore une action ? Introuvable (effacée) = non. Pure. */
function postOpen664(post, now = Date.now()) {
  if (!post || post.status === 'closed') return false;
  const end = toMs(post.endDate || post.startDate);
  return !(Number.isFinite(end) && end + PAST_GRACE_MS < now);
}

// ───────────────────────────── règles par type ─────────────────────────────
// Réservation : la notification est « faite » dès que l'étape atteinte vaut au moins ce nombre.
const BOOKING_DONE_AT = {
  booking_new: STAGE.PAID, // + statut ≠ pending (accepter / refuser), plus bas
  booking_accepted: STAGE.PAID, booking_mutually_accepted: STAGE.PAID, application_accepted: STAGE.PAID,
  payment_failed: STAGE.PAID, payment_required: STAGE.PAID,
  booking_paid: STAGE.PICKED, booking_paid_owner: STAGE.PICKED, booking_paid_chat_unlocked: STAGE.PICKED,
  payment_success: STAGE.PICKED, chat_auto_welcome: STAGE.PICKED,
  service_start_t72h: STAGE.PICKED, service_start_due: STAGE.PICKED,
  handover_code_669: STAGE.PICKED, handover_pickup_soon: STAGE.PICKED, handover_pickup_overdue: STAGE.PICKED,
  handover_picked_up: STAGE.RETURNED, // + remise confirmée, plus bas
  handover_pickup_confirmed: STAGE.RETURNED, handover_pickup_auto: STAGE.RETURNED,
  service_started: STAGE.RETURNED, walk_started: STAGE.RETURNED,
  service_end_soon: STAGE.RETURNED, handover_return_soon: STAGE.RETURNED,
  handover_returned: STAGE.DONE, service_completion_request: STAGE.DONE, // + litige déjà signalé, plus bas
};
const NEW_REQUEST = new Set(['new_request_nearby', 'new_request_for_you', 'post_new', 'post_application_eligible']);
const REVIEW = new Set(['booking_completed', 'review_request_617']);
const OTHER = new Set(['new_message', 'application_new', 'application_pricing_updated', 'application_service_changed',
  'price_offer_2211', 'post_published_617', 'post_dates_required', 'friend_request_received', 'family_invitation_received',
  'live_tracking_request_received', 'kyc_rejected', 'kyc_payment_succeeded', 'kyc_reminder_2312', 'owner_publish_nudge_2711',
  'app_update_675', 'app_update_668', 'app_update_664', 'app_update_0912', 'service_disputed', 'payout_failed']);
const APP_TARGET = { app_update_675: 675, app_update_668: 668, app_update_664: 666, app_update_0912: 660 };
// 667 — informations de fin de service : remplacées par la suivante du même dossier.
const FINAL_INFO = new Set(['handover_return_confirmed', 'handover_return_auto', 'service_confirmed', 'walk_finished', 'wallet_credited', 'booking_completed']);
// Ne fait pas avancer le dossier : ne « remplace » donc rien.
const NOT_A_STEP = new Set(['new_message', 'live_session_ended', 'live_still_active', 'live_tracking_request_received', 'live_tracking_accepted', 'live_tracking_refused']);
// 21/12 (ZOE, Daniel : « vérifie que les notifications se mettent en lu quand les actions sont faites »).
// Rappels à l'heure d'une même étape (« J-3 », « C'est aujourd'hui », « Remise dans 30 min », « Remise pas encore
// validée », « Fin bientôt ») : un rappel plus récent du même dossier remplace le précédent, une seule reste à voir.
// Les autres (paiement confirmé et son code, à confirmer, à payer) ne sont jamais remplacées par un rappel.
const TIME_REMINDER = new Set(['service_start_t72h', 'service_start_due', 'handover_pickup_soon', 'handover_pickup_overdue',
  'service_end_soon', 'handover_return_soon']);
// Rencontre gratuite (667) : répondre, rencontre passée ou annulée, réservation payée, réponse « après ».
const PRE_MEET_ASK = new Set(['pre_meet_proposed', 'pre_meet_rescheduled']);
const PRE_MEET_SOON = new Set(['pre_meet_accepted', 'pre_meet_h24', 'pre_meet_h1']);
const PRE_MEET_AFTER = new Set(['pre_meet_after_owner', 'pre_meet_after_owner_pet', 'pre_meet_after_sitter',
  'pre_meet_after_sitter_pet', 'pre_meet_after_walker', 'pre_meet_after_walker_pet']);
const PRE_MEET = new Set([...PRE_MEET_ASK, ...PRE_MEET_SOON, ...PRE_MEET_AFTER]);
const known664 = (type) => {
  const t = String(type || '').toLowerCase();
  return t in BOOKING_DONE_AT || NEW_REQUEST.has(t) || REVIEW.has(t) || OTHER.has(t) || FINAL_INFO.has(t) || PRE_MEET.has(t);
};

/** Réponse du prestataire à un prix proposé (envoyée sous le type `application_new`). */
const isOfferReply = (d) => (d.offerReply664 ? d.offerReply664 === 'accepted'
  : d.templateKey === 'application_reminder_615' && !d.reminder615); // envois d'avant le 664 : sans marqueur
/** Rappels qui parlent de TOUS les candidats de la demande, pas d'un seul. */
const isWholeRequest = (d) => !!d.reminder615 || d.reminder617 === 'x48' || !!d.reminder3110 || !!d.payLater2211;

/**
 * Décision pour UNE notification. Pure. Renvoie la raison (chaîne) si elle doit passer en lue, sinon null.
 * ctx : { now, mine:Set<id>, bookings, apps, appsByPost, posts, friendships, invites, conversations, messages :
 *         Map (id → document ou null si lu et introuvable ; absent = pas lu → on ne décide rien),
 *         reviewed:Set<bookingId>, steps:Map<bookingId, [{ id, type }]> (notifications du dossier, lues ou non), me:{ kycVerified, appBuild, lastPublishedAt } }
 */
function decide664(n, ctx) {
  const t = String((n && n.type) || '').toLowerCase();
  const d = (n && n.data) || {};
  const role = String((n && n.recipientRole) || '').toLowerCase();
  const now = ctx.now || Date.now();
  const seen = (map, id) => !!(id && map && map.has(id)); // réellement lu en base (présent ou introuvable)
  const bookingId = oid(d.bookingId); const appId = oid(d.applicationId);
  const app = appId ? ctx.apps.get(appId) : undefined;
  const postId = oid(d.postId) || oid(app && app.postId);

  const stage = (id) => stageOf664(ctx.bookings.get(id), now);
  // Choix en cours sur une demande : { paid, chosen }.
  const choices = (pid) => {
    let paid = false; let chosen = false; let since = Infinity;
    for (const a of ctx.appsByPost.get(pid) || []) {
      if (a.status !== 'accepted' || a.archivedAt) continue;
      const bid = oid(a.bookingId);
      const s = bid ? (seen(ctx.bookings, bid) ? stage(bid) : 0) : STAGE.UNPAID;
      if (s === 0 || s === STAGE.CLOSED) continue;
      chosen = true;
      const at = toMs((bid && (ctx.bookings.get(bid) || {}).createdAt) || a.createdAt);
      if (Number.isFinite(at) && at < since) since = at;
      if (s >= STAGE.PAID) paid = true;
    }
    return { paid, chosen, since };
  };
  const postGone = () => (seen(ctx.posts, postId) && !postOpen664(ctx.posts.get(postId), now) ? 'request_closed' : null);

  // ── réservation ──
  if (t in BOOKING_DONE_AT) {
    if (!seen(ctx.bookings, bookingId)) return null;
    const b = ctx.bookings.get(bookingId);
    const s = stage(bookingId);
    if (s === STAGE.CLOSED) return 'booking_closed';
    if (s >= BOOKING_DONE_AT[t]) return 'step_done';
    if (t === 'booking_new' && role !== 'owner' && b.status && b.status !== 'pending') return 'answered';
    const h = b.handover || {};
    if (t === 'handover_picked_up' && (h.pickupOwnerConfirmedAt || h.pickupAutoConfirmedAt)) return 'step_done';
    if ((t === 'handover_returned' || t === 'service_completion_request') && b.confirmationStatus === 'disputed') return 'answered';
    // 21/12 — rappel à l'heure : remplacé par un avis plus récent de la même étape (ou d'une suivante) du même dossier.
    if (TIME_REMINDER.has(t) && n._id) {
      const self = String(n._id);
      const later = ((ctx.steps && ctx.steps.get(bookingId)) || [])
        .some((x) => x.id > self && x.type in BOOKING_DONE_AT && BOOKING_DONE_AT[x.type] >= BOOKING_DONE_AT[t]);
      if (later) return 'next_step';
    }
    return null;
  }
  // ── rencontre gratuite (667) ──
  if (PRE_MEET.has(t)) {
    const mid = oid(d.meetId);
    if (!seen(ctx.meets, mid)) return null;
    const m = ctx.meets.get(mid);
    if (!m) return 'gone';
    const side = ctx.mine.has(oid(m.ownerId)) ? 'owner' : (ctx.mine.has(oid(m.providerId)) ? 'provider' : '');
    if (!side) return null;
    const self = String(n._id || '');
    const newer = !!self && ((ctx.meetSteps && ctx.meetSteps.get(mid)) || []).some((x) => x.id > self);
    const start = toMs(m.startAt);
    const end = start + (Number(m.durationMin) || 30) * 60 * 1000;
    if (PRE_MEET_ASK.has(t)) { // « Accepte ou propose un autre créneau »
      if (!m.active || !['PENDING', 'RESCHEDULE_PROPOSED'].includes(m.status) || m.turn !== side) return 'answered';
      if (Number.isFinite(start) && start <= now) return 'meet_passed';
      return newer ? 'next_step' : null;
    }
    if (PRE_MEET_SOON.has(t)) { // « Rencontre confirmée », « Demain », « Dans 1 h »
      if (!['ACCEPTED', 'COMPLETED'].includes(m.status)) return 'meet_closed';
      if (Number.isFinite(end) && end <= now) return 'meet_passed';
      return newer ? 'next_step' : null;
    }
    // « Alors, le courant est bien passé ? » / « Confirme tes disponibilités »
    if (m.outcomes && m.outcomes[side]) return 'answered';
    if (ctx.meetBooked && ctx.meetBooked.has(mid)) return 'booked';
    return newer ? 'next_step' : null;
  }
  // 667 — fin de service : remplacée par une information plus récente du même dossier ? « Réservation terminée »
  // demande un avis : seule la demande d'avis nommée (« Comment s'est passée la garde avec Inès ? ») la remplace.
  if (FINAL_INFO.has(t) && bookingId) {
    const self = String(n._id || '');
    const next = ((ctx.steps && ctx.steps.get(bookingId)) || []).some((x) => x.id > self && x.type !== t
      && (t === 'booking_completed' ? x.type === 'review_request_617' : !NOT_A_STEP.has(x.type)));
    if (self && next) return 'next_step';
  }
  if (REVIEW.has(t)) {
    if (!bookingId) return null;
    if (ctx.reviewed.has(bookingId)) return 'reviewed';
    return seen(ctx.bookings, bookingId) && stage(bookingId) === STAGE.CLOSED ? 'booking_closed' : null;
  }
  if (t === 'service_disputed') {
    const b = ctx.bookings.get(bookingId);
    return b && b.disputeResolvedAt ? 'dispute_resolved' : null;
  }
  if (t === 'payout_failed') {
    const b = ctx.bookings.get(bookingId);
    return b && b.payoutStatus === 'completed' ? 'paid_out' : null;
  }

  // ── annonce reçue par un prestataire : postuler ──
  if (NEW_REQUEST.has(t)) {
    if (!seen(ctx.posts, postId)) return null;
    const post = ctx.posts.get(postId);
    if (!postOpen664(post, now)) return 'request_closed';
    if (!require('../utils/openRequest1111').isDateOpen(post, new Date(now))) return 'request_started';
    const apps = ctx.appsByPost.get(postId) || [];
    if (apps.some((a) => !a.archivedAt && (ctx.mine.has(oid(a.sitterId)) || ctx.mine.has(oid(a.walkerId))))) return 'applied';
    return choices(postId).paid ? 'request_taken' : null;
  }

  // ── demande du propriétaire ──
  if (t === 'post_published_617') {
    return postGone() || (seen(ctx.posts, postId) && choices(postId).chosen ? 'candidate_chosen' : null);
  }
  if (t === 'post_dates_required') {
    if (!seen(ctx.posts, postId)) return null;
    return postGone() || (ctx.posts.get(postId).startDate ? 'dates_set' : null);
  }

  // ── candidatures ──
  if (t === 'application_new' || t === 'application_pricing_updated') {
    if (appId && !seen(ctx.apps, appId)) return null;
    const gone = postId ? postGone() : null;
    if (gone) return gone;
    const c = postId ? choices(postId) : { paid: false, chosen: false };
    if (c.paid) return 'request_taken';
    if (role === 'owner') {
      if (isWholeRequest(d)) {
        if (c.chosen) return 'candidate_chosen';
        const list = postId && ctx.appsByPost.get(postId);
        return list && !list.some((a) => a.status === 'pending' && !a.archivedAt) ? 'no_candidate_left' : null;
      }
      if (appId) {
        if (!app || app.archivedAt) return 'application_gone';
        if (app.status === 'rejected') return 'answered';
        const bid = oid(app.bookingId);
        const s = app.status === 'accepted' && bid && seen(ctx.bookings, bid) ? stage(bid) : 0;
        if (s === STAGE.CLOSED) return 'booking_closed';
        // « Ton prix est accepté · Payer 9 € » : l'action est de PAYER, pas de choisir.
        const last = ((app.priceOffer2211 && app.priceOffer2211.offers) || []).slice(-1)[0];
        if (isOfferReply(d) && last && last.status === 'accepted') return s >= STAGE.PAID ? 'step_done' : null;
        if (app.status === 'accepted') return 'candidate_chosen';
        if (!postId) {
          const end = toMs(app.endDate || app.startDate || app.serviceDate);
          if (Number.isFinite(end) && end + PAST_GRACE_MS < now) return 'request_past';
        }
      }
      // ZOE 664 — un candidat arrivé APRÈS le choix (pas encore payé) est une vraie nouveauté : elle reste à voir.
      if (c.chosen && app && app.status === 'pending' && toMs(app.createdAt) > c.since) return null;
      return c.chosen ? 'candidate_chosen' : null;
    }
    // Prestataire : rappels « écris au propriétaire », « ta candidature est recalculée ».
    if (!appId) return null;
    if (!app || app.archivedAt) return 'application_gone';
    return app.status !== 'pending' ? 'answered' : null;
  }
  if (t === 'application_service_changed') {
    if (!seen(ctx.apps, appId)) return null;
    if (!app || app.archivedAt) return 'application_gone';
    if (app.status !== 'pending') return 'answered';
    return postGone() || (app.pricing && app.pricing.stale === true ? null : 'rate_added');
  }
  if (t === 'price_offer_2211') {
    if (!seen(ctx.apps, appId)) return null;
    if (!app || app.archivedAt) return 'application_gone';
    const gone = postId ? postGone() : null;
    if (gone) return gone;
    const open = ((app.priceOffer2211 && app.priceOffer2211.offers) || [])
      .some((o) => o.status === 'pending' && !(o.expiresAt && toMs(o.expiresAt) <= now));
    return open ? null : 'answered';
  }

  // ── relations, messages, compte ──
  if (t === 'friend_request_received') {
    const id = oid(d.friendshipId);
    if (!seen(ctx.friendships, id)) return null;
    const f = ctx.friendships.get(id);
    return !f || f.status !== 'pending' ? 'answered' : null;
  }
  if (t === 'family_invitation_received') {
    const id = oid(d.invitationId);
    if (!seen(ctx.invites, id)) return null;
    const m = ctx.invites.get(id);
    return !m || m.status !== 'pending' ? 'answered' : null;
  }
  if (t === 'live_tracking_request_received') {
    const mid = oid(d.messageId);
    if (seen(ctx.messages, mid)) {
      const m = ctx.messages.get(mid);
      if (!m) return 'gone';
      const st = m.metadata && m.metadata.status;
      if (st && st !== 'pending') return 'answered';
    }
    return seen(ctx.bookings, bookingId) && stage(bookingId) >= STAGE.RETURNED ? 'step_done' : null;
  }
  if (t === 'new_message') {
    const cid = oid(d.conversationId);
    if (!seen(ctx.conversations, cid)) return null;
    const c = ctx.conversations.get(cid);
    if (!c) return 'gone';
    const reads = c.friendChat === true
      ? (c.participants || []).filter((p) => ctx.mine.has(oid(p.userId))).map((p) => toMs(p.lastReadAt))
      : [ctx.mine.has(oid(c.ownerId)) ? toMs(c.ownerLastReadAt) : NaN,
        ctx.mine.has(oid(c.sitterId)) || ctx.mine.has(oid(c.walkerId)) ? toMs(c.sitterLastReadAt) : NaN];
    // ZOE 664 — un avis de conversation non lu est MIS À JOUR à chaque nouveau message (notificationSender) et sa
    // `createdAt` ne bouge pas (immuable dans Mongoose) : c'est la dernière mise à jour qui date le dernier message.
    const lastMessageAt = Math.max(...[n.createdAt, n.updatedAt].map(toMs).filter(Number.isFinite), -Infinity);
    return Number.isFinite(lastMessageAt) && reads.some((x) => Number.isFinite(x) && x >= lastMessageAt) ? 'conversation_read' : null;
  }
  if (t === 'kyc_rejected' || t === 'kyc_payment_succeeded' || t === 'kyc_reminder_2312') return ctx.me.kycVerified ? 'identity_verified' : null;
  if (t === 'owner_publish_nudge_2711') {
    return Number.isFinite(toMs(ctx.me.lastPublishedAt)) && toMs(ctx.me.lastPublishedAt) > toMs(n.createdAt) ? 'published' : null;
  }
  if (t in APP_TARGET) return Number(ctx.me.appBuild) >= APP_TARGET[t] ? 'app_updated' : null;
  return null;
}

// ───────────────────────────── lecture en lot ─────────────────────────────
const uniq = (list) => [...new Set(list.map(oid).filter(Boolean))];
/** Lit des documents par id et pose `null` pour ceux qui n'existent pas. Lève si la base ne répond pas. */
async function loadMap(Model, ids, select) {
  const map = new Map();
  if (!ids.length) return map;
  const rows = await Model.find({ _id: { $in: ids } }).select(select).lean();
  for (const id of ids) map.set(id, null);
  for (const r of rows) map.set(String(r._id), r);
  return map;
}

const APP_FIELDS = 'createdAt postId bookingId status archivedAt sitterId walkerId startDate endDate serviceDate pricing.stale priceOffer2211.offers.status priceOffer2211.offers.expiresAt';
const BOOKING_FIELDS = 'createdAt status paymentStatus paidAt confirmationStatus serviceStartedAt serviceEndedAt handover.pickupProviderAt handover.pickupOwnerConfirmedAt handover.pickupAutoConfirmedAt handover.returnProviderAt handover.returnOwnerConfirmedAt handover.returnAutoConfirmedAt date startDate endDate serviceDay endDay disputeResolvedAt payoutStatus';

async function loadContext664(notifs, profiles, now) {
  const has = (...types) => notifs.some((n) => types.includes(String(n.type).toLowerCase()));
  const pick = (key, filter) => uniq(notifs.filter(filter || (() => true)).map((n) => (n.data || {})[key]));
  const mine = new Set(profiles.map((p) => String(p.id)));
  const mineIds = [...mine];
  const M = (name) => require(`../models/${name}`);
  const ctx = {
    now, mine, bookings: new Map(), apps: new Map(), appsByPost: new Map(), posts: new Map(), friendships: new Map(),
    invites: new Map(), conversations: new Map(), messages: new Map(), reviewed: new Set(), steps: new Map(), me: {},
    meets: new Map(), meetSteps: new Map(), meetBooked: new Set(),
  };

  const appIds = pick('applicationId');
  let postIds = pick('postId');
  const inviteIds = pick('invitationId', (n) => String(n.type).toLowerCase() === 'family_invitation_received');
  const appsOfPosts = async (ids) => {
    if (!ids.length) return;
    for (const id of ids) ctx.appsByPost.set(id, []);
    const rows = await M('Application').find({ postId: { $in: ids } }).select(APP_FIELDS).lean();
    for (const a of rows) ctx.appsByPost.get(String(a.postId))?.push(a);
  };
  const postFields = 'status startDate endDate';

  const [apps, posts] = await Promise.all([
    loadMap(M('Application'), appIds, APP_FIELDS),
    loadMap(M('Post'), postIds, postFields),
    appsOfPosts(postIds),
    (async () => { ctx.friendships = await loadMap(M('Friendship'), pick('friendshipId', (n) => String(n.type).toLowerCase() === 'friend_request_received'), 'status'); })(),
    (async () => { ctx.conversations = await loadMap(M('Conversation'), pick('conversationId', (n) => String(n.type).toLowerCase() === 'new_message'), 'friendChat ownerId sitterId walkerId ownerLastReadAt sitterLastReadAt participants.userId participants.lastReadAt'); })(),
    (async () => { ctx.messages = await loadMap(M('Message'), pick('messageId', (n) => String(n.type).toLowerCase() === 'live_tracking_request_received'), 'metadata.status'); })(),
    (async () => {
      if (!inviteIds.length) return;
      const subs = await M('UserSubscription').find({ 'familyMembers._id': { $in: inviteIds } }).select('familyMembers._id familyMembers.status').lean();
      for (const id of inviteIds) ctx.invites.set(id, null);
      for (const s of subs) for (const m of s.familyMembers || []) if (ctx.invites.has(String(m._id))) ctx.invites.set(String(m._id), m);
    })(),
    (async () => {
      const ids = pick('bookingId', (n) => REVIEW.has(String(n.type).toLowerCase()));
      if (!ids.length) return;
      for (const r of await M('Review').find({ bookingId: { $in: ids }, reviewerId: { $in: mineIds } }).select('bookingId').lean()) ctx.reviewed.add(String(r.bookingId));
    })(),
    (async () => {
      // 21/12 — aussi les rappels à l'heure : un avis plus récent du même dossier les remplace.
      const ids = pick('bookingId', (n) => { const t = String(n.type).toLowerCase(); return FINAL_INFO.has(t) || TIME_REMINDER.has(t); });
      if (!ids.length) return;
      const { recipientFilter } = require('../utils/notifPerson610');
      for (const x of await M('Notification').find({ ...recipientFilter(profiles), 'data.bookingId': { $in: ids } }).select('type data.bookingId').lean()) {
        const k = oid(x.data && x.data.bookingId);
        if (!ctx.steps.has(k)) ctx.steps.set(k, []);
        ctx.steps.get(k).push({ id: String(x._id), type: String(x.type).toLowerCase() });
      }
    })(),
    (async () => {
      if (!has('kyc_rejected', 'kyc_payment_succeeded', 'kyc_reminder_2312', 'app_update_675', 'app_update_668', 'app_update_664', 'app_update_0912')) return;
      const byRole = { owner: 'Owner', sitter: 'Sitter', walker: 'Walker' };
      const docs = await Promise.all(profiles.map((p) => M(byRole[p.role]).findById(p.id).select('kycStatus identityVerification.status fcmDevices.appBuild fcmDevices.at').lean()));
      let last = -Infinity;
      for (const x of docs.filter(Boolean)) {
        if (x.kycStatus === 'verified' || (x.identityVerification && x.identityVerification.status === 'verified')) ctx.me.kycVerified = true;
        // Même règle que la campagne « mets à jour » : l'appareil vu le plus récemment.
        for (const dev of x.fcmDevices || []) {
          const at = toMs(dev.at) || 0;
          if (Number(dev.appBuild) > 0 && at >= last) { last = at; ctx.me.appBuild = Number(dev.appBuild); }
        }
      }
    })(),
    // 21/12 — rencontre gratuite : la rencontre, les notifications plus récentes de la même rencontre, et une
    // réservation payée entre les deux personnes depuis (« Finalise ta réservation » est alors faite).
    (async () => {
      const ids = pick('meetId', (n) => PRE_MEET.has(String(n.type).toLowerCase()));
      if (!ids.length) return;
      const { recipientFilter } = require('../utils/notifPerson610');
      const [meets, steps] = await Promise.all([
        loadMap(M('PreMeet667'), ids, 'createdAt ownerId providerId status active turn startAt durationMin outcomes outcome'),
        M('Notification').find({ ...recipientFilter(profiles), 'data.meetId': { $in: ids } }).select('type data.meetId').lean(),
      ]);
      ctx.meets = meets;
      for (const x of steps) {
        const k = oid(x.data && x.data.meetId);
        if (!ctx.meetSteps.has(k)) ctx.meetSteps.set(k, []);
        ctx.meetSteps.get(k).push({ id: String(x._id), type: String(x.type).toLowerCase() });
      }
      const after = [...meets.values()].filter((m) => m && notifs.some((n) => PRE_MEET_AFTER.has(String(n.type).toLowerCase()) && oid((n.data || {}).meetId) === String(m._id)));
      if (!after.length) return;
      const since = Math.min(...after.map((m) => toMs(m.createdAt) - 30 * 24 * 3600 * 1000).filter(Number.isFinite));
      const paid = await M('Booking').find({
        ownerId: { $in: uniq(after.map((m) => m.ownerId)) },
        $or: [{ sitterId: { $in: uniq(after.map((m) => m.providerId)) } }, { walkerId: { $in: uniq(after.map((m) => m.providerId)) } }],
        paymentStatus: 'paid',
        ...(Number.isFinite(since) ? { createdAt: { $gte: new Date(since) } } : {}),
      }).select('ownerId sitterId walkerId createdAt').lean();
      for (const m of after) {
        const from = toMs(m.createdAt) - 30 * 24 * 3600 * 1000;
        if (paid.some((b) => oid(b.ownerId) === oid(m.ownerId) && [oid(b.sitterId), oid(b.walkerId)].includes(oid(m.providerId))
          && !(toMs(b.createdAt) < from))) ctx.meetBooked.add(String(m._id));
      }
    })(),
    (async () => {
      if (!has('owner_publish_nudge_2711')) return;
      const p = await M('Post').findOne({ ownerId: { $in: mineIds }, postType: 'request' }).sort({ createdAt: -1 }).select('createdAt').lean();
      ctx.me.lastPublishedAt = p ? p.createdAt : null;
    })(),
  ]);
  ctx.apps = apps; ctx.posts = posts;

  // Demandes connues seulement par la candidature (anciennes notifications sans `postId`).
  const missing = uniq([...apps.values()].map((a) => a && a.postId)).filter((id) => !posts.has(id));
  if (missing.length) {
    const [more] = await Promise.all([loadMap(M('Post'), missing, postFields), appsOfPosts(missing)]);
    for (const [k, v] of more) ctx.posts.set(k, v);
    postIds = postIds.concat(missing);
  }
  const bookingIds = uniq([
    ...notifs.map((n) => (n.data || {}).bookingId),
    ...[...apps.values()].map((a) => a && a.bookingId),
    ...[...ctx.appsByPost.values()].flat().filter((a) => a.status === 'accepted').map((a) => a.bookingId),
  ]);
  ctx.bookings = await loadMap(M('Booking'), bookingIds, BOOKING_FIELDS);
  return ctx;
}

// ───────────────────────────── passage ─────────────────────────────
const _last = new Map();    // clé personne → dernier passage (ms)
const _running = new Map(); // clé personne → promesse en cours
const _timers = new Map();  // id → minuterie (anti-rafale)
const keyOf = (profiles) => profiles.map((p) => p.id).sort()[0] || '';

async function _pass({ userId, role, profiles, now }) {
  const Notification = require('../models/Notification');
  const { recipientFilter, syncPerson } = require('../utils/notifPerson610');
  const unread = await Notification.find({ readAt: null, ...recipientFilter(profiles) })
    .select('type data recipientRole recipientId createdAt updatedAt').sort({ _id: -1 }).limit(MAX_UNREAD).lean();
  const todo = (unread || []).filter((n) => known664(n.type));
  if (!todo.length) return { read: 0, ids: [] };
  const ctx = await loadContext664(todo, profiles, now);
  const done = [];
  for (const n of todo) {
    let why = null;
    try { why = decide664(n, ctx); } catch (e) { logger.warn(`[notif.autoread664] ${n.type} : ${e && e.message ? e.message : e}`); }
    if (why) done.push({ id: String(n._id), type: n.type, why });
  }
  if (!done.length) return { read: 0, ids: [] };
  const ids = done.map((x) => x.id);
  const at = new Date();
  const r = await Notification.updateMany({ _id: { $in: ids }, readAt: null }, { $set: { readAt: at, autoReadAt: at } });
  const read = (r && (r.modifiedCount ?? r.nModified)) || 0;
  if (read) {
    logger.info(`[notif.autoread664] ${read} lue(s) pour ${role || '?'}:${userId} — ${done.map((x) => `${x.type}:${x.why}`).join(', ').slice(0, 400)}`);
    await syncPerson('notification.read', { role, userId, ids });
  }
  return { read, ids, reasons: done };
}

/**
 * Passe en lues les notifications dont l'action est faite, pour une PERSONNE (ses 3 profils).
 * `force` : ignore l'anti-rafale (événement). Ne lève jamais.
 */
async function autoRead664({ userId, role, force = false, now = Date.now() } = {}) {
  if (!enabled664() || !oid(userId)) return { read: 0, skipped: 'off' };
  try {
    const { personProfiles } = require('../utils/notifPerson610');
    const profiles = (await personProfiles(String(userId), role)).filter((p) => oid(p.id));
    if (!profiles.length) return { read: 0, skipped: 'no_profile' };
    const key = keyOf(profiles);
    if (_running.has(key)) {
      const r = await _running.get(key);
      if (!force) return r; // un passage vient de finir : il suffit
    }
    const t = Date.now();
    if (!force && t - (_last.get(key) || 0) < THROTTLE_MS) return { read: 0, skipped: 'recent' };
    _last.set(key, t);
    if (_last.size > 5000) for (const [k, v] of _last) if (t - v > THROTTLE_MS) _last.delete(k);
    const p = _pass({ userId: String(userId), role, profiles, now });
    _running.set(key, p);
    try { return await p; } finally { if (_running.get(key) === p) _running.delete(key); }
  } catch (e) {
    logger.warn(`[notif.autoread664] passage abandonné (${userId}) : ${e && e.message ? e.message : e}`);
    return { read: 0, skipped: 'error' };
  }
}

/** Avant la liste / le compteur : attend au plus READ_BUDGET_MS, le reste finit derrière. */
async function beforeBell664({ userId, role }) {
  if (!enabled664()) return;
  let timer;
  await Promise.race([
    autoRead664({ userId, role }),
    new Promise((resolve) => { timer = setTimeout(resolve, READ_BUDGET_MS); if (timer.unref) timer.unref(); }),
  ]).catch(() => {});
  clearTimeout(timer);
}

const schedulingOn = () => enabled664() && (process.env.NODE_ENV !== 'test' || process.env.NOTIF_AUTOREAD_TIMERS_664 === '1');

/** Après un événement de dossier pour cette personne : un passage, regroupé (anti-rafale). */
function scheduleAutoRead664({ userId, role, delayMs = 800 } = {}) {
  const id = oid(userId);
  if (!id || !schedulingOn()) return false;
  clearTimeout(_timers.get(id));
  const timer = setTimeout(() => {
    _timers.delete(id);
    autoRead664({ userId: id, role, force: true }).catch(() => {});
  }, delayMs);
  if (timer.unref) timer.unref();
  _timers.set(id, timer);
  return true;
}

// Actions qui font avancer un dossier. Positions, présence, lectures et brouillons de paiement : exclus.
// 21/12 — + pre-meet667 (répondre à une rencontre gratuite ne déclenchait aucun passage).
const ACTION_RE = /^(?:\/api\/v1)?\/(?:bookings|applications|posts|reviews|friends|kyc|walks|pre-meet667)(?:\/|\?|$)/i;
const NOT_ACTION_RE = /\/(?:position|live-position|live-takeover|follow-presence|follow-stop|presence|location|typing|like|dislike|comments|share|create-payment-intent|cancel-payment-intent|create-order|candidates-view|media)(?:\/|\?|$)/i;

/** Monté avant les routes : après une action réussie (2xx), les notifications réglées passent en lues. */
function notifAutoReadMiddleware664(req, res, next) {
  try {
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      const url = String(req.originalUrl || req.url || '');
      if (ACTION_RE.test(url) && !NOT_ACTION_RE.test(url)) {
        res.on('finish', () => {
          if (res.statusCode >= 200 && res.statusCode < 300 && req.user && req.user.id) {
            scheduleAutoRead664({ userId: req.user.id, role: req.user.role });
          }
        });
      }
    }
  } catch (_) { /* jamais bloquant */ }
  next();
}

/** Tests : oublie l'anti-rafale. */
function _reset664() { _last.clear(); _running.clear(); for (const t of _timers.values()) clearTimeout(t); _timers.clear(); }

module.exports = {
  enabled664, STAGE, stageOf664, postOpen664, known664, decide664, loadContext664,
  autoRead664, beforeBell664, scheduleAutoRead664, notifAutoReadMiddleware664, ACTION_RE, NOT_ACTION_RE, _reset664,
};
