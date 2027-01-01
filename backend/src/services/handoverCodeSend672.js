'use strict';
/**
 * 672 (21/12/2026, décision de Daniel en direct : « le 1 c'est bien ») — « ENVOYER MON CODE À <prénom> ».
 *
 * Le cas d'Alex et Craig (19/12) : le gardien n'avait pas le code, le propriétaire ne savait pas comment le lui
 * donner. Ici, c'est le PROPRIÉTAIRE qui choisit d'envoyer son code dans le chat de la réservation : une carte
 * (`type: 'handover_code'`) que le gardien / promeneur valide en un appui (le code est saisi pour lui).
 *
 * Règles :
 *   · seul le propriétaire de la réservation peut l'envoyer (jamais le serveur de lui-même : règle de la 669,
 *     « le code ne sort plus dans aucune réponse au prestataire ») ;
 *   · réservation payée, code à 4 chiffres, et une étape en cours : la REMISE (pas encore récupéré) ou le RETOUR
 *     (récupéré, pas encore rendu). Le code est le même aux deux étapes (règle 667) ; chaque étape a sa carte ;
 *   · UNE seule carte active par étape : un nouvel envoi passe l'ancienne à « replaced » ; deux appuis à moins de
 *     30 s renvoient la même carte ;
 *   · le code n'est QUE dans `metadata.code` de la carte : ni dans le corps du message (« 🔑 Code de remise envoyé »), ni dans l'aperçu de la liste
 *     des chats (« 🔑 Code de remise envoyé »), ni dans la notification, ni dans un e-mail (type sans e-mail), ni
 *     dans le journal. Le corps vide n'est donc jamais touché par le masquage des numéros ;
 *   · la carte passe à « used » quand le prestataire valide l'étape (`markUsed`, appelé par start / complete).
 * Coupe-circuit : HANDOVER_CODE_SEND_672=off (409 FEATURE_OFF).
 */
const logger = require('../utils/logger');
const { HttpError } = require('../utils/errors');

const TYPE = 'handover_code';
const KIND = 'handover_code_672';
const NOTIF = 'handover_code_sent_672';
const DOUBLE_TAP_MS = 30 * 1000;
const err = (status, code, text) => Object.assign(new HttpError(status, text), { code });

/** Aperçu de la liste des chats, dans la langue du propriétaire (les apps ≥ 672 le traduisent elles-mêmes). */
const PREVIEW = {
  fr: '🔑 Code de remise envoyé', en: '🔑 Handover code sent', es: '🔑 Código de entrega enviado',
  de: '🔑 Übergabecode gesendet', it: '🔑 Codice di consegna inviato', pt: '🔑 Código de entrega enviado',
  pl: '🔑 Wysłano kod przekazania', ko: '🔑 인계 코드를 보냈어요', ja: '🔑 お預けコードを送りました',
};
const previewFor = (lang) => PREVIEW[String(lang || '').slice(0, 2).toLowerCase()] || PREVIEW.en;

const idStr = (v) => (v && v._id ? String(v._id) : v ? String(v) : '');

/** L'étape où le code sert, ou '' (rien à envoyer). Pure. */
function stepOf(b) {
  if (!b) return '';
  const st = String(b.status || '').toLowerCase();
  if (['cancelled', 'refunded', 'rejected', 'expired'].includes(st)) return '';
  if (String(b.paymentStatus || '').toLowerCase() !== 'paid') return '';
  if (!/^\d{4}$/.test(String(b.handoverCode || ''))) return '';
  const cs = String(b.confirmationStatus || '');
  if (['confirmed', 'disputed'].includes(cs)) return '';
  const h = b.handover || {};
  if (!h.pickupProviderAt && cs !== 'in_progress') return 'pickup';
  if (h.pickupProviderAt && !h.returnProviderAt && cs === 'in_progress') return 'return';
  return '';
}

/**
 * 676 (BOB, 01/01/2027) — le nom de l'animal écrit sur la carte (« Pour la remise de Rex »), ou ''.
 * Le schéma Booking n'a PAS de champ `petName` (seulement `petIds`) : depuis la 672 la carte écrivait donc toujours
 * « ton animal », y compris chez le gardien, pour qui ce n'est pas le sien. Vu sur les images du site du 01/01.
 * Un animal : son nom. Deux ou trois : « Rex & Mia » (lisible dans les 9 langues). Aucun, ou fiche illisible : ''
 * (l'app et le site écrivent alors leur phrase générale). Une ancienne réservation qui porte encore `petName` le garde.
 * Ne bloque jamais l'envoi du code.
 */
async function petNameOf(b, Pet) {
  const clean = (v) => String(v || '').replace(/\s+/g, ' ').trim();
  const old = clean(b && b.petName);
  if (old) return old.slice(0, 40);
  const ids = (Array.isArray(b && b.petIds) ? b.petIds : []).map(idStr).filter(Boolean).slice(0, 3);
  if (!ids.length) return '';
  try {
    const pets = await Pet.find({ _id: { $in: ids } }).select('petName').lean();
    const byId = new Map((pets || []).map((p) => [idStr(p._id), clean(p.petName)]));
    const names = ids.map((id) => byId.get(id)).filter(Boolean); // l'ordre de la réservation
    if (!names.length) return '';
    return (names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`).slice(0, 40);
  } catch (e) {
    logger.warn(`[code672] nom de l'animal illisible : ${e.message}`);
    return '';
  }
}

function deps(over = {}) {
  return {
    Pet: over.Pet || require('../models/Pet'),
    Booking: over.Booking || require('../models/Booking'),
    Conversation: over.Conversation || require('../models/Conversation'),
    Message: over.Message || require('../models/Message'),
    emitter: over.emitter || require('../sockets/emitter'),
    sendNotification: over.sendNotification || require('./notificationSender').sendNotification,
    firstName: over.firstName || (async (role, id) => {
      const M = require(`../models/${role === 'walker' ? 'Walker' : role === 'sitter' ? 'Sitter' : 'Owner'}`);
      const d = await M.findById(id).select('name appLocale language').lean();
      return {
        name: require('../utils/chatHelpText669').plain(d && d.name).trim().split(/\s+/)[0] || '',
        lang: (d && (d.appLocale || d.language)) || 'fr',
      };
    }),
  };
}

/**
 * Le propriétaire envoie son code. Renvoie `{ ok, step, messageId, conversationId, already }`.
 * Erreurs : 400 BAD_ID, 404 NOT_FOUND, 403 FORBIDDEN, 409 CODE_NOT_NEEDED | FEATURE_OFF.
 */
async function sendCode({ bookingId, userId, userRole, now = new Date() }, over = {}) {
  if (String(process.env.HANDOVER_CODE_SEND_672 || '').trim().toLowerCase() === 'off') {
    throw err(409, 'FEATURE_OFF', 'Sending the code is turned off.');
  }
  if (!/^[a-f0-9]{24}$/i.test(String(bookingId || ''))) throw err(400, 'BAD_ID', 'Invalid booking.');
  const d = deps(over);
  const b = await d.Booking.findById(bookingId).lean();
  if (!b) throw err(404, 'NOT_FOUND', 'Booking not found.');
  if (userRole !== 'owner' || idStr(b.ownerId) !== String(userId)) {
    throw err(403, 'FORBIDDEN', 'Only the owner of this booking can send the code.');
  }
  const step = stepOf(b);
  if (!step) throw err(409, 'CODE_NOT_NEEDED', 'The code is not needed now.');

  const providerRole = b.walkerId ? 'walker' : 'sitter';
  const providerId = idStr(b.walkerId || b.sitterId);
  const providerField = providerRole === 'walker' ? 'walkerId' : 'sitterId';
  if (!providerId) throw err(409, 'CODE_NOT_NEEDED', 'No provider on this booking.');

  // Double appui : la même carte, rien de renvoyé.
  const recent = await d.Message.findOne({
    type: TYPE, 'metadata.bookingId': String(b._id), 'metadata.step': step, 'metadata.status': 'active',
    createdAt: { $gte: new Date(now.getTime() - DOUBLE_TAP_MS) },
  }).lean();
  if (recent) {
    return { ok: true, already: true, step, messageId: idStr(recent._id), conversationId: idStr(recent.conversationId) };
  }

  let conv = await d.Conversation.findOne({ ownerId: b.ownerId, [providerField]: providerId, friendChat: { $ne: true } })
    .sort({ lastMessageAt: -1 });
  if (!conv) conv = await d.Conversation.create({ ownerId: b.ownerId, [providerField]: providerId, bookingId: b._id });

  // Une seule carte active par étape : les précédentes ne servent plus.
  const old = await d.Message.find({ type: TYPE, 'metadata.bookingId': String(b._id), 'metadata.step': step, 'metadata.status': 'active' })
    .select('_id').lean();
  if (old && old.length) {
    await d.Message.updateMany({ _id: { $in: old.map((m) => m._id) } }, { $set: { 'metadata.status': 'replaced' } });
  }

  const [owner, provider, petName] = await Promise.all([
    d.firstName('owner', idStr(b.ownerId)), d.firstName(providerRole, providerId), petNameOf(b, d.Pet),
  ]);
  const msg = await d.Message.create({
    conversationId: conv._id,
    senderRole: 'owner',
    senderId: b.ownerId,
    // Jamais le code ici : une phrase sans chiffres, lue par les apps ≤ 671 (qui ne connaissent pas la carte) et par
    // l'admin. Les apps ≥ 672 dessinent la carte à partir de `metadata`.
    body: previewFor(provider.lang),
    attachments: [],
    type: TYPE,
    metadata: {
      kind: KIND, bookingId: String(b._id), step, code: String(b.handoverCode), status: 'active',
      providerRole, providerName: provider.name, ownerName: owner.name, petName,
    },
  });

  // Compteur du prestataire : `sitterUnreadCount` vaut pour le gardien ET le promeneur (seul champ du schéma, comme
  // la rencontre gratuite 667).
  const unreadField = 'sitterUnreadCount';
  await d.Conversation.updateOne({ _id: conv._id }, {
    $set: { lastMessage: previewFor(owner.lang), lastMessageAt: now, lastMessageKind: TYPE, clearedFor: [] },
    $inc: { [unreadField]: 1 },
  });

  try {
    const plain = typeof msg.toObject === 'function' ? msg.toObject() : msg;
    d.emitter.emitChatMessage(conv, 'message:new', { conversationId: idStr(conv._id), message: plain });
    for (const m of old || []) {
      const up = await d.Message.findById(m._id).lean();
      if (up) d.emitter.emitChatMessage(conv, 'message:updated', { conversationId: idStr(conv._id), message: up });
    }
  } catch (e) { logger.warn(`[code672] temps réel : ${e.message}`); }

  // Notification au prestataire : JAMAIS le code (ni titre, ni corps, ni data), aucun e-mail (NO_EMAIL_TYPES).
  d.sendNotification({
    userId: providerId,
    role: providerRole,
    type: NOTIF,
    data: { bookingId: String(b._id), conversationId: idStr(conv._id), step, otherName: owner.name || 'HoPetSit' },
    actor: { role: 'owner', id: idStr(b.ownerId) },
  }).catch((e) => logger.warn(`[code672] notification : ${e.message}`));

  logger.info(`[code672] code envoyé par le propriétaire ${idStr(b.ownerId)} · réservation ${b._id} · étape ${step} · message ${msg._id}`);
  return { ok: true, already: false, step, messageId: idStr(msg._id), conversationId: idStr(conv._id) };
}

/** Le prestataire a validé l'étape : la carte active de cette étape passe à « used » (meilleur effort). */
async function markUsed(bookingId, step, over = {}) {
  try {
    const d = deps(over);
    const list = await d.Message.find({ type: TYPE, 'metadata.bookingId': String(bookingId), 'metadata.step': step, 'metadata.status': 'active' }).lean();
    if (!list || !list.length) return 0;
    await d.Message.updateMany({ _id: { $in: list.map((m) => m._id) } }, { $set: { 'metadata.status': 'used', 'metadata.usedAt': new Date() } });
    for (const m of list) {
      const conv = await d.Conversation.findById(m.conversationId).lean();
      const up = await d.Message.findById(m._id).lean();
      if (conv && up) d.emitter.emitChatMessage(conv, 'message:updated', { conversationId: idStr(conv._id), message: up });
    }
    return list.length;
  } catch (e) {
    logger.warn(`[code672] markUsed : ${e.message}`);
    return 0;
  }
}

module.exports = { sendCode, markUsed, stepOf, previewFor, petNameOf, TYPE, KIND, NOTIF };
