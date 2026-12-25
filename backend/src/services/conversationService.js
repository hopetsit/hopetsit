const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const Booking = require('../models/Booking');
const {
  sanitizeConversation,
  sanitizeMessage,
} = require('../utils/sanitize');
const { HttpError } = require('../utils/errors');
const { maskPhonesInText, maskEmailsInText } = require('../utils/phoneMask');
const { decrypt } = require('../utils/encryption');
const { createNotificationSafe } = require('./notificationService');
const { sendNotification } = require('./notificationSender');
const { getChatAccess, hasCandidateLink2511 } = require('./chatAccessService');
// v599 (ZOE) — une conversation par paire de PERSONNES : accès, côté (owner /
// prestataire / participant) et fil canonique calculés sur les 3 profils.
const {
  resolveConversation,
  sideOf,
  identityIds,
} = require('../utils/conversationIdentity599');

const normalizeId = (value) => {
  if (!value) return null;
  if (typeof value === 'string') return value;
  if (value._id) return value._id.toString();
  if (typeof value.toString === 'function') return value.toString();
  return null;
};

const getConversationOrThrow = async (conversationId, { populate = false } = {}) => {
  // v23.1 part 45 — fix Daniel "je ne reçois pas les notifs message".
  // Root cause for walker conversations : populate() listed only ownerId
  // and sitterId, leaving walkerId as a raw ObjectId. Then sendMessage
  // read `conversation.walkerId?.name` which was undefined → senderName
  // landed as an empty string in the NEW_MESSAGE payload. Android's FCM
  // dispatcher silently drops notifications whose `notification.title`
  // resolves to "Nouveau message de " (empty trailing). Adding walkerId
  // to the populate list fixes the title for walker conversations.
  // v599 — suit `mergedInto` : un ancien id (app 598, webhook) mène au fil
  // canonique où vivent désormais tous les messages de la paire.
  const conversation = await resolveConversation(conversationId, {
    populate: populate ? ['ownerId', 'sitterId', 'walkerId'] : null,
  });

  if (!conversation) {
    throw new HttpError(404, 'Conversation not found.');
  }

  return conversation;
};

/**
 * v599 — participant PAR PERSONNE : mes 3 profils comptent. Renvoie le côté
 * ({ side, myIds, otherIds, otherRole }) ou lève 403.
 */
const assertParticipantByIdentity = async (conversation, userId) => {
  const mine = await identityIds(userId);
  const side = sideOf(conversation, mine);
  if (!side.side) {
    throw new HttpError(403, 'User is not part of this conversation.');
  }
  return { ...side, mine };
};

const assertParticipant = (conversation, role, userId) => {
  const ownerIdValue = normalizeId(conversation.ownerId);
  const sitterIdValue = normalizeId(conversation.sitterId);
  const walkerIdValue = normalizeId(conversation.walkerId);

  if (
    (role === 'owner' && ownerIdValue !== userId) ||
    (role === 'sitter' && sitterIdValue !== userId) ||
    (role === 'walker' && walkerIdValue !== userId)
  ) {
    throw new HttpError(403, 'User is not part of this conversation.');
  }
};

// v18.8 — accepte désormais walker en plus de owner/sitter.
const ensureRole = (role) => {
  if (!['owner', 'sitter', 'walker'].includes(role)) {
    throw new HttpError(400, 'Invalid role. Expected "owner", "sitter" or "walker".');
  }
};

const ensureNonEmpty = (value, message, status = 400) => {
  if (!value) {
    throw new HttpError(status, message);
  }
};

const sanitizeAttachmentsPayload = (attachments) => {
  if (!Array.isArray(attachments)) {
    return [];
  }
  return attachments
    .map((attachment) => ({
      url: typeof attachment.url === 'string' ? attachment.url.trim() : '',
      publicId: typeof attachment.publicId === 'string' ? attachment.publicId.trim() : '',
      resourceType: typeof attachment.resourceType === 'string' ? attachment.resourceType : 'image',
      format: typeof attachment.format === 'string' ? attachment.format : '',
      bytes:
        typeof attachment.bytes === 'number' && Number.isFinite(attachment.bytes)
          ? attachment.bytes
          : null,
      width:
        typeof attachment.width === 'number' && Number.isFinite(attachment.width)
          ? attachment.width
          : null,
      height:
        typeof attachment.height === 'number' && Number.isFinite(attachment.height)
          ? attachment.height
          : null,
      duration:
        typeof attachment.duration === 'number' && Number.isFinite(attachment.duration)
          ? attachment.duration
          : null,
      thumbnailUrl: typeof attachment.thumbnailUrl === 'string' ? attachment.thumbnailUrl : '',
      originalFilename:
        typeof attachment.originalFilename === 'string' ? attachment.originalFilename : '',
      // v599 — forme d'onde d'un vocal (0..1, ≤ 64 valeurs).
      ...(Array.isArray(attachment.waveform) && attachment.waveform.length
        ? { waveform: attachment.waveform.slice(0, 64).map((v) => Math.max(0, Math.min(1, Number(v) || 0))) }
        : {}),
    }))
    .filter((attachment) => attachment.url && attachment.publicId);
};

const buildLastMessagePreview = ({ body, attachments }) => {
  if (body) {
    return body;
  }
  if (!attachments || attachments.length === 0) {
    return '';
  }
  if (attachments.length === 1) {
    const [attachment] = attachments;
    if (attachment.resourceType === 'video') {
      return 'Sent a video';
    }
    return 'Sent a photo';
  }
  const videoCount = attachments.filter((item) => item.resourceType === 'video').length;
  const imageCount = attachments.length - videoCount;
  if (videoCount && imageCount) {
    return `Sent ${attachments.length} attachments`;
  }
  if (videoCount === attachments.length) {
    return `Sent ${videoCount} ${videoCount === 1 ? 'video' : 'videos'}`;
  }
  return `Sent ${attachments.length} ${attachments.length === 1 ? 'photo' : 'photos'}`;
};

/**
 * v575 — audit P2-1 : nature du dernier message (pendant traduisible de
 * `buildLastMessagePreview`). '' = vrai texte → l'app affiche `lastMessage`.
 * Valeurs alignées sur `chatPreviewForKind` côté app.
 */
const buildLastMessageKind = ({ body, attachments }) => {
  if (body) return '';
  const list = Array.isArray(attachments) ? attachments : [];
  if (list.length === 0) return '';
  if (list.length === 1) {
    return list[0]?.resourceType === 'video' ? 'video' : 'image';
  }
  return 'attachment';
};

/**
 * v18.8 — Accepte désormais (ownerId, sitterId[, walkerId]).
 * Quand walkerId est fourni, on match sur walkerId au lieu de sitterId.
 * Conserve la compatibilité avec l'ancienne signature à 2 arguments.
 *
 * @param {string} ownerId - Owner ID
 * @param {string|null} sitterId - Sitter ID (null si c'est un booking walker)
 * @param {string} [walkerId] - Walker ID (optional)
 * @returns {Promise<boolean>} - True if at least one valid paid booking exists
 */
const hasValidPaidBooking = async (ownerId, sitterId, walkerId) => {
  if (!ownerId) return false;
  if (!sitterId && !walkerId) return false;

  // v18.8.1 — booking-id match plus large. Avant, si le provider était un
  // walker mais que son Booking historique stockait l'id sous sitterId
  // (pré-v17, pré-walkerId), le query ne matchait plus → 402
  // CHAT_ACCESS_REQUIRED. On autorise désormais walkerId OU sitterId
  // quand l'un des deux est fourni.
  //
  // v23.1 part 76 — Daniel : "Lorsque le booking est fini rebloquer le
  // chat entre utilisateur". On exclut aussi les bookings 'completed'
  // pour que le chat passe en mode "premium / chat-addon required" une
  // fois la prestation finie. La conversation reste lisible (history),
  // mais l'envoi de nouveaux messages tombe au gate 402 sauf si l'user
  // a un abonnement actif.
  const providerId = walkerId || sitterId;
  const validPaidBooking = await Booking.findOne({
    ownerId,
    status: { $nin: ['cancelled', 'refunded', 'completed'] },
    $and: [
      { $or: [{ status: 'paid' }, { paymentStatus: 'paid' }] },
      { $or: [{ walkerId: providerId }, { sitterId: providerId }] },
    ],
  });
  return !!validPaidBooking;
};

// 661 — `notify: false` : le message est écrit dans le fil (lisible, non lu compté) SANS la notification
// « Nouveau message » (cloche + push + e-mail différé). Utilisé quand l'appelant envoie déjà SA notification pour
// la même information (proposition de prix : services/priceOffer2211.js). Défaut : notifié, comme avant.
const sendMessage = async ({ conversationId, senderRole, senderId, body, attachments, notify = true }) => {
  ensureNonEmpty(conversationId, 'Conversation id is required.');
  ensureNonEmpty(senderRole, 'senderRole is required.');
  ensureNonEmpty(senderId, 'senderId is required.');

  ensureRole(senderRole);

  // v602 — le fil est lu SANS populate ; les noms (populate) arrivent en
  // parallèle des contrôles ci-dessous (−1 aller-retour).
  const conversation = await getConversationOrThrow(conversationId, { populate: false });

  const ownerId = normalizeId(conversation.ownerId);
  const sitterId = normalizeId(conversation.sitterId);
  const walkerId = normalizeId(conversation.walkerId);

  // v18.8 — block rule walker-aware : sitter OU walker en face.
  const otherProviderId = sitterId || walkerId;
  // v602 (ZOE) — « réception molle » : base à ~130 ms du serveur. Les trois
  // lectures indépendantes (participant, blocage, réservation payée) partent
  // ENSEMBLE au lieu de l'une après l'autre (−2 allers-retours). Les décisions
  // restent prises dans le même ordre ci-dessous.
  // v599 — le côté de l'expéditeur se lit sur la PERSONNE (3 profils), pas sur
  // le rôle de la session : Daniel connecté en propriétaire peut répondre dans
  // le fil où il est enregistré comme gardien.
  const [mySideSettled, isBlocked, hasPaidBooking] = await Promise.all([
    assertParticipantByIdentity(conversation, senderId).then(
      (v) => ({ ok: true, v }),
      (e) => ({ ok: false, e }),
    ),
    // 671 (ZOE) — par PERSONNE : un blocage posé depuis un autre profil compte aussi.
    require('./blockService').personsBlocked671(ownerId, otherProviderId),
    hasValidPaidBooking(ownerId, sitterId, walkerId),
    conversation.populate(['ownerId', 'sitterId', 'walkerId']),
  ]);
  if (!mySideSettled.ok) throw mySideSettled.e;
  const mySide = mySideSettled.v;
  const senderIsOwnerSide = mySide.side === 'owner';

  if (isBlocked) {
    throw new HttpError(403, 'Messaging is disabled because one user has been blocked.');
  }

  // Session v3.2 — chat access rule:
  //   * If a paid booking exists → OK (historical support chat).
  //   * Else if sender has Premium OR Chat add-on → OK (friends / pre-booking chat).
  //   * Else → 402 CHAT_ACCESS_REQUIRED so client can upsell.
  if (!hasPaidBooking) {
    const senderUserModel = senderRole === 'owner'
      ? 'Owner'
      : senderRole === 'walker'
        ? 'Walker'
        : 'Sitter';
    const access = await getChatAccess(senderId, senderUserModel);
    // 25/11 — candidature entre les deux → chat libre (hasCandidateLink2511).
    if (!access.hasAny && !(await hasCandidateLink2511({ ownerId, sitterId, walkerId }))) {
      const err = new HttpError(402, 'Chat access required');
      err.code = 'CHAT_ACCESS_REQUIRED';
      err.details = {
        needsPremium: !access.hasPremium,
        needsChatAddon: !access.hasChatAddon,
        upgradeUrl: '/subscriptions/plans',
        addonUrl: '/chat-addon/plans',
      };
      throw err;
    }
  }

  const trimmedBody = typeof body === 'string' ? body.trim() : '';
  const normalizedAttachments = sanitizeAttachmentsPayload(attachments);

  if (!trimmedBody && normalizedAttachments.length === 0) {
    throw new HttpError(400, 'Message body or attachments are required.');
  }

  // Sprint 3 step 6 belt-and-suspenders: mask any phone number in messages
  // when the booking is not paid. Today the check above already rejects
  // unpaid chat, but masking here enforces the rule at the service layer so
  // future changes in the gating policy can't leak phone numbers.
  //
  // v19.1.3 — emails are ALWAYS masked in chat (paid or not) to prevent
  // off-platform contact bypass. Phone numbers still follow the pre-payment
  // gate (allowed once the booking is paid).
  const withPhoneMask = hasPaidBooking
    ? trimmedBody
    : maskPhonesInText(trimmedBody);
  // 25/12 — lien extérieur masqué, faux « HoPetSit Support » refusé (services/chatGuard2512.js).
  const emailMasked = maskEmailsInText(await require('./chatGuard2512').guardText2512({ body: withPhoneMask, senderId }));
  // v23.1.319 — Daniel : auto-modération gros mots/menaces (multilingue). On
  // masque insultes (***) et menaces dans le corps du message avant stockage.
  const effectiveBody = require('./textModerationService').moderateText(emailMasked).clean;

  // 19/12 (BOB, Daniel) — compte suspect : messages en pause (services/chatPause1912.js).
  const risk1912 = { senderRole: senderIsOwnerSide ? 'owner' : senderRole, senderId, conversationId: conversation._id, body: trimmedBody, paid: hasPaidBooking };
  await require('./chatPause1912').guardBefore(risk1912);

  // v602 (ZOE) — le message et la mise à jour du fil s'écrivent EN MÊME TEMPS
  // (−1 aller-retour) ; le fil déjà peuplé n'est plus relu (−1).
  const messagePromise = Message.create({
    conversationId: conversation._id,
    senderRole,
    senderId,
    body: effectiveBody,
    attachments: normalizedAttachments,
  });

  // 667 (15/12/2026) — la LISTE des conversations montre le même texte que la conversation : elle recopiait le texte
  // d'origine, donc une adresse ou un numéro masqués dans le fil restaient lisibles juste à côté.
  conversation.lastMessage = buildLastMessagePreview({
    body: effectiveBody,
    attachments: normalizedAttachments,
  });
  // v575 — audit P2-1 : nature du dernier message, pour que l'app rende
  // l'aperçu dans SA langue au lieu de l'anglais figé ci-dessus.
  // `lastMessage` reste écrit à l'identique pour les versions installées.
  conversation.lastMessageKind = buildLastMessageKind({
    body: trimmedBody,
    attachments: normalizedAttachments,
  });
  conversation.lastMessageAt = new Date();
  // v599 — un nouveau message fait réapparaître le fil chez qui l'avait masqué.
  conversation.clearedFor = [];
  if (senderIsOwnerSide) {
    conversation.sitterUnreadCount = (conversation.sitterUnreadCount || 0) + 1;
  } else {
    conversation.ownerUnreadCount = (conversation.ownerUnreadCount || 0) + 1;
  }
  const [message] = await Promise.all([messagePromise, conversation.save()]);
  require('./chatPause1912').lookAfter(risk1912);
  require('./payReminder2412').lookAfter2412({ conversation, body: trimmedBody, paid: hasPaidBooking }); // 24/12 — « le paiement se fait dans l'app »
  const toPopulate = ['ownerId', 'sitterId', 'walkerId'].filter(
    (p) => conversation[p] && !conversation.populated(p),
  );
  if (toPopulate.length) await conversation.populate(toPopulate);

  // v18.8 — destinataire de la notif NEW_MESSAGE est dynamique :
  // owner → provider (sitter OU walker) ; provider → owner.
  const ownerIdForNotif = normalizeId(conversation.ownerId);
  const sitterIdForNotif = normalizeId(conversation.sitterId);
  const walkerIdForNotif = normalizeId(conversation.walkerId);
  const isWalkerConvo = !!walkerIdForNotif;
  // v599 — destinataire = l'AUTRE côté (par personne).
  const recipientRole = senderIsOwnerSide
    ? (isWalkerConvo ? 'walker' : 'sitter')
    : 'owner';
  const recipientId = senderIsOwnerSide
    ? (isWalkerConvo ? walkerIdForNotif : sitterIdForNotif)
    : ownerIdForNotif;

  if (notify !== false && recipientId && recipientId !== senderId && !mySide.mine.has(String(recipientId))) {
    // v23.1 part 45 — guarantee non-empty senderName + preview so the FCM
    // notification title and body are never empty (Android drops empty
    // notifications). senderName falls back to a localized role label,
    // preview to "📎 Pièce jointe" / "Nouveau message".
    let senderName = senderIsOwnerSide
      ? conversation.ownerId?.name
      : (conversation.walkerId?.name || conversation.sitterId?.name);
    senderName = (senderName && senderName.trim()) || 'HoPetSit';
    let preview = (effectiveBody || conversation.lastMessage || '').trim();
    if (!preview) {
      preview = normalizedAttachments.length > 0
        ? '📎 Pièce jointe'
        : 'Nouveau message';
    }
    preview = preview.slice(0, 120);

    // v23.1 part 45 — drop the silent .catch swallowing : if sendNotification
    // throws (template missing / email decrypt error / FCM credentials), we
    // log it explicitly so the cause is visible in Render logs. Never throw
    // back to the caller — message persistence already succeeded.
    sendNotification({
      userId: recipientId,
      role: recipientRole,
      type: 'NEW_MESSAGE',
      data: {
        conversationId: conversation._id.toString(),
        messageId: message._id.toString(),
        senderName,
        preview,
        // v599 — non lus du destinataire APRÈS ce message : l'e-mail ne part
        // que pour le PREMIER message non lu d'une conversation.
        unreadForRecipient: senderIsOwnerSide
          ? (conversation.sitterUnreadCount || 0)
          : (conversation.ownerUnreadCount || 0),
      },
      actor: { role: senderRole, id: senderId },
    }).catch((e) => {
      try {
        require('../utils/logger').warn(
          `[conversation.sendMessage] NEW_MESSAGE notif failed for recipient=${recipientRole}:${recipientId} : ${e?.message || e}`,
        );
      } catch (_) {}
    });
  }

  return {
    message: sanitizeMessage(message),
    conversation: sanitizeConversation(conversation),
  };
};

const markConversationRead = async ({ conversationId, role, userId }) => {
  ensureNonEmpty(conversationId, 'Conversation id is required.');
  ensureNonEmpty(role, 'role is required.');
  ensureNonEmpty(userId, 'userId is required.');

  ensureRole(role);

  const conversation = await getConversationOrThrow(conversationId, { populate: true });

  // v23.1.317 — Daniel : "les badges chat qui reviennent". CAUSE : pour un chat
  // AMI/FAMILLE, l'unread est stocké dans participants[].unreadCount, PAS dans
  // owner/sitterUnreadCount. markConversationRead ne le gérait pas → /:id/read
  // ne remettait jamais à 0 → au reload/reconnexion le badge revenait.
  // assertParticipant ne connaît pas participants[] non plus → on traite ce cas
  // AVANT (et on évite le 403).
  // v599 — lecture PAR PERSONNE (mes 3 profils).
  const mySide = await assertParticipantByIdentity(conversation, userId);
  if (conversation.friendChat === true && Array.isArray(conversation.participants)) {
    let changed = false;
    for (const p of conversation.participants) {
      if (mySide.mine.has(String(p.userId)) && (p.unreadCount || 0) > 0) {
        p.unreadCount = 0;
        p.lastReadAt = new Date();
        changed = true;
      }
    }
    if (!changed) return { updated: false };
    await conversation.save();
    return { updated: true, conversation: sanitizeConversation(conversation) };
  }

  let updated = false;
  if (mySide.side === 'owner') {
    if (conversation.ownerUnreadCount > 0) {
      conversation.ownerUnreadCount = 0;
      conversation.ownerLastReadAt = new Date();
      updated = true;
    }
  } else {
    if (conversation.sitterUnreadCount > 0) {
      conversation.sitterUnreadCount = 0;
      conversation.sitterLastReadAt = new Date();
      updated = true;
    }
  }

  if (!updated) {
    return { updated: false };
  }

  await conversation.save();
  await conversation.populate(['ownerId', 'sitterId']);

  return {
    updated: true,
    conversation: sanitizeConversation(conversation),
  };
};

const assertAccessAndFetch = async ({ conversationId, role, userId }) => {
  ensureNonEmpty(conversationId, 'Conversation id is required.');
  ensureNonEmpty(role, 'role is required.');
  ensureNonEmpty(userId, 'userId is required.');

  ensureRole(role);

  const conversation = await getConversationOrThrow(conversationId, { populate: true });
  // v599 — accès par personne (tous rôles).
  await assertParticipantByIdentity(conversation, userId);

  return sanitizeConversation(conversation);
};

/** 669 — texte envoyé en OUVRANT une conversation : mêmes protections que sendMessage. '' si vide. */
const cleanFirstMessage669 = async ({ text, senderRole, senderId, conversation }) => {
  const raw = typeof text === 'string' ? text.trim() : '';
  if (!raw) return '';
  const paid = await hasValidPaidBooking(normalizeId(conversation.ownerId), normalizeId(conversation.sitterId), normalizeId(conversation.walkerId));
  const clean = require('./textModerationService').moderateText(maskEmailsInText(await require('./chatGuard2512').guardText2512({ body: paid ? raw : maskPhonesInText(raw), senderId }))).clean;
  const risk = { senderRole, senderId, conversationId: conversation._id, body: raw, paid };
  await require('./chatPause1912').guardBefore(risk);
  require('./chatPause1912').lookAfter(risk);
  return clean;
};

module.exports = {
  cleanFirstMessage669,
  sendMessage,
  markConversationRead,
  assertAccessAndFetch,
  hasValidPaidBooking,
  assertParticipantByIdentity, // v599
};

