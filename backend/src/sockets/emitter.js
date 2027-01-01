let ioInstance = null;

const setSocketServer = (io) => {
  ioInstance = io;
};

const getSocketServer = () => ioInstance;

const shouldExcludeSocket = (socket, conversationId, exclude) => {
  if (!exclude?.length) {
    return false;
  }

  const socketId = socket.id;
  const conversationMetadata = socket.data?.conversationMetadata || {};
  const metadata = conversationMetadata[conversationId] || {};
  const { role: socketRole, userId: socketUserId } = metadata;

  return exclude.some((item) => {
    if (item.socketId && item.socketId === socketId) {
      return true;
    }
    if (item.userId && item.userId !== socketUserId) {
      return false;
    }
    if (item.role && item.role !== socketRole) {
      return false;
    }
    if (!item.userId && !item.role && !item.socketId) {
      return false;
    }
    if (item.userId && item.userId === socketUserId && !item.role) {
      return true;
    }
    if (item.role && item.role === socketRole && !item.userId) {
      return true;
    }
    return item.userId === socketUserId && item.role === socketRole;
  });
};

const emitToConversation = (conversationId, event, payload, options = {}) => {
  if (!ioInstance) return;
  const { exclude = [] } = options;

  if (!exclude.length) {
    ioInstance.to(conversationId).emit(event, payload);
    return;
  }

  const room = ioInstance.sockets.adapter.rooms.get(conversationId);
  if (!room) return;

  room.forEach((socketId) => {
    const socket = ioInstance.sockets.sockets.get(socketId);
    if (!socket) return;

    if (shouldExcludeSocket(socket, conversationId, exclude)) {
      return;
    }

    socket.emit(event, payload);
  });
};

// v23.1 part 229 — Daniel : badge unread invisible. Audit room format
// match : on force lowercase role + String userId pour garantir que
// socket.join(userRoom('owner', '...')) et emit ioInstance.to(userRoom('Owner', '...'))
// touchent le MEME room. Avant : si JWT stockait 'Owner' (capital) mais
// emit utilisait 'owner', les 2 rooms etaient differents → badge muet.
const userRoom = (role, userId) =>
  `user:${String(role || '').toLowerCase()}:${String(userId || '')}`;

/**
 * 28/12/2026 (BOB, contrôle de ZOE) — ferme TOUT DE SUITE les connexions en temps réel d'un profil qui vient d'être
 * effacé, suspendu ou banni (salle du profil, rejointe à la connexion). Le balayage de sockets/index.js reste le filet
 * pour les autres chemins. Jamais bloquant, jamais d'exception. Coupe-circuit : SOCKET_ACCOUNT_CHECK_2812=off.
 */
const disconnectUser2812 = (role, userId) => {
  try {
    if (!ioInstance || !role || !userId) return false;
    if (String(process.env.SOCKET_ACCOUNT_CHECK_2812 || '').trim().toLowerCase() === 'off') return false;
    // L'identifiant en minuscules : c'est ainsi que la connexion a rejoint sa salle (identifiant du jeton).
    const room = userRoom(role, String(userId).toLowerCase());
    // D'abord les connexions de CE serveur, sans passer par Redis : avec l'adaptateur, une fermeture « partout » n'est
    // qu'un message publié, et Redis en panne la laisserait sans effet (contrôle de ZOE du 28/12).
    try { if (ioInstance.local && typeof ioInstance.local.in === 'function') ioInstance.local.in(room).disconnectSockets(true); } catch (_) { /* on tente quand même partout */ }
    ioInstance.in(room).disconnectSockets(true);
    return true;
  } catch (_) {
    return false;
  }
};

const emitToUser = (role, userId, event, payload) => {
  if (!ioInstance || !role || !userId) return;
  ioInstance.to(userRoom(role, userId)).emit(event, payload);
};

const walkRoom = (walkId) => `walk:${walkId}`;

const emitToWalk = (walkId, event, payload) => {
  if (!ioInstance || !walkId) return;
  ioInstance.to(walkRoom(walkId)).emit(event, payload);
};

// v23.1 part 227 — Daniel : "lorsque un message chat est recu tjt
// afficher badge 1 dans le menu a coter de l'icone". Root cause :
// emitToConversation cible UNIQUEMENT le room `conversation_<id>`. Or
// les users qui ne sont PAS actuellement dans l'ecran chat (ex : Daniel
// sur Home) ne sont PAS membres de ce room → le message:new ne leur
// arrive jamais → NotificationsController ne bumpe jamais unreadChat
// → badge invisible.
//
// Fix : helper `emitChatMessage(conversation, event, payload)` qui emit
// (a) au conversation-room pour les users actifs dans le chat
// (b) AUSSI a chaque user-room des participants (independamment du tab
//     ouvert dans l'app cote frontend). La dedup cote frontend est
//     basee sur message.id donc pas de risque de double ajout en UI.
//
// Conversation participants resolves :
//   - friendChat=true → conversation.participants[].userModel/userId
//   - sinon (booking conv classique) → ownerId / sitterId / walkerId
// v599 (ZOE) — le message porte `senderId` = l'id de RÔLE utilisé pour l'envoi.
// L'app (598/599) décide « à moi » par senderId == mon id de rôle courant. Une
// personne à plusieurs profils (Daniel : owner + sitter + walker) qui envoie
// depuis son profil propriétaire recevait donc son propre message comme un
// message REÇU sur son profil gardien (badge, bulle à gauche, accusé). On
// personnalise : dans les salles de MES autres profils, senderId = cet id.
const _senderIdsOf = async (senderId) => {
  const set = new Set(senderId ? [String(senderId)] : []);
  if (!senderId) return set;
  try {
    // 676 — le texte d'un message ne part jamais vers un profil jamais confirmé de la même adresse (identityIds).
    for (const id of await require('../utils/conversationIdentity599').identityIds(senderId)) set.add(String(id));
  } catch (_) { /* best-effort */ }
  return set;
};
const _withSenderId = (payload, senderId) => {
  if (!payload || typeof payload !== 'object') return payload;
  const out = { ...payload };
  if (out.senderId) out.senderId = senderId;
  if (out.message && typeof out.message === 'object' && out.message.senderId) {
    out.message = { ...out.message, senderId, mine: true };
  }
  if (out.sentMessage && typeof out.sentMessage === 'object' && out.sentMessage.senderId) {
    out.sentMessage = { ...out.sentMessage, senderId, mine: true };
  }
  return out;
};

const emitChatMessage = (conversation, event, payload) => {
  if (!ioInstance || !conversation) return;
  const convIdRaw = conversation._id || conversation.id;
  if (!convIdRaw) return;
  const convId = String(convIdRaw);
  // v599 — id de rôle de l'expéditeur (pour personnaliser ses autres salles).
  const rawSender = payload && (payload.triggeredBy?.userId
    || payload.message?.senderId || payload.sentMessage?.senderId || payload.senderId);
  const senderRoleId = rawSender ? String(rawSender._id || rawSender) : '';
  // 1) Conversation room (active chat users).
  ioInstance.to(convId).emit(event, payload);
  // 2) Per-participant user rooms (so badge bumps even when on Home).
  const participants = [];
  if (conversation.friendChat === true && Array.isArray(conversation.participants)) {
    for (const p of conversation.participants) {
      if (p?.userId && p?.userModel) {
        participants.push({
          role: String(p.userModel).toLowerCase(),
          userId: String(p.userId._id || p.userId),
        });
      }
    }
  } else {
    // v441 — Daniel : "message reçu en sitter/walker → pas de badge 1". ROOT
    // CAUSE : le chemin socket `message:send` (chatSocket.js) passe ici une
    // conversation SANITISÉE (assertAccessAndFetch → sanitizeConversation).
    // sanitizeConversation SUPPRIME ownerId/sitterId/walkerId quand ils sont
    // peuplés et les remplace par owner/sitter/walker (objets { id, ... }).
    // Du coup ownerId/sitterId/walkerId étaient tous undefined → participants
    // vide → AUCUN emit user-room → badge chat muet quand l'envoi passait par
    // le socket. On résout désormais l'id depuis (a) le champ *Id brut/peuplé
    // OU (b) le champ sanitisé owner/sitter/walker (.id). emitChatMessage
    // devient ainsi tolérant aux 3 formes (raw / populated / sanitized),
    // quel que soit l'appelant.
    const resolveId = (raw, sanitized) => {
      if (raw) return String(raw._id || raw);
      if (sanitized) return String(sanitized.id || sanitized._id || sanitized);
      return null;
    };
    const ownerUid = resolveId(conversation.ownerId, conversation.owner);
    const sitterUid = resolveId(conversation.sitterId, conversation.sitter);
    const walkerUid = resolveId(conversation.walkerId, conversation.walker);
    if (ownerUid) participants.push({ role: 'owner', userId: ownerUid });
    if (sitterUid) participants.push({ role: 'sitter', userId: sitterUid });
    if (walkerUid) participants.push({ role: 'walker', userId: walkerUid });
  }
  // v401 — Daniel : "qd je recoi des messages le badge 1 ds menu ne vient
  // pas". ROOT CAUSE pour les comptes STAFF multi-profils (1 compte = owner +
  // sitter + walker) : l'amitié/conversation stocke le `userModel` figé au
  // moment de sa création (ex. 'Owner'), donc on emit vers user:owner:<id>.
  // Mais le destinataire rejoint sa room avec le rôle de SA SESSION COURANTE
  // (JWT) — s'il est connecté en walker, il est dans user:walker:<id> et ne
  // reçoit JAMAIS le message:new → badge chat muet, alors que le message
  // existe bien (et le resync serveur ne tourne qu'au resume de l'app).
  //
  // FIX (deploy-only, pas de rebuild app) : on emit vers les 3 rooms de rôle
  // (owner/sitter/walker) de chaque userId destinataire. Un socket n'est
  // membre QUE d'une seule de ces rooms (son rôle JWT courant) → exactement
  // UNE livraison, aucune double-incrémentation du badge. On dédup les userId
  // pour ne pas re-emit plusieurs fois au même utilisateur.
  const { isRobotId } = require('../utils/robot1912');
  const seenUserIds = new Set();
  const emitTo = (userId, pl) => {
    for (const r of ['owner', 'sitter', 'walker']) {
      ioInstance.to(userRoom(r, userId)).emit(event, pl);
    }
  };
  const emitAll = (senderIds) => {
    for (const p of participants) {
      if (!p.userId || seenUserIds.has(p.userId)) continue;
      // 19/12 — message d'un téléphone de test de Google : pas de pastille chez une vraie personne.
      if (p.userId !== senderRoleId && isRobotId(senderRoleId) && !isRobotId(p.userId)) continue;
      seenUserIds.add(p.userId);
      // v599 — salle d'un de MES profils (≠ id d'envoi) → senderId = ce profil.
      if (senderIds && senderIds.has(p.userId) && p.userId !== senderRoleId) {
        emitTo(p.userId, _withSenderId(payload, p.userId));
      } else {
        emitTo(p.userId, payload);
      }
    }
    // v599 — mes profils qui ne figurent pas dans le fil (ex. je réponds en
    // propriétaire dans un fil où je suis enregistré gardien) : ils reçoivent
    // aussi l'écho, personnalisé, pour se mettre à jour.
    if (senderIds) {
      for (const id of senderIds) {
        if (seenUserIds.has(id)) continue;
        seenUserIds.add(id);
        emitTo(id, _withSenderId(payload, id));
      }
    }
  };
  // 609 (ZOE, 02/10) — MESURÉ en production (client socket, comptes de test) :
  // un destinataire à plusieurs profils ne recevait message:new QUE sur le
  // profil enregistré dans le fil (ex. propriétaire) ; connecté en promeneur,
  // son app n'avait rien → pastille Chat seulement au retour au premier plan
  // (« en retard »). On ajoute les AUTRES profils de chaque destinataire
  // (même personne, identityGroup), comme pour l'expéditeur et le « lu ».
  const emitRecipientSiblings = async () => {
    for (const p of participants.slice()) {
      if (!p.userId) continue;
      let sib;
      try { sib = await _senderIdsOf(p.userId); } catch (_) { sib = new Set(); }
      for (const id of sib) {
        if (seenUserIds.has(id)) continue;
        seenUserIds.add(id);
        emitTo(id, payload);
      }
    }
  };
  const done = (senderIds) => { emitAll(senderIds); return emitRecipientSiblings(); };
  if (!senderRoleId) { done(null).catch(() => {}); return; }
  _senderIdsOf(senderRoleId).then(done).catch(() => done(null).catch(() => {}));
};

// v566 — accusés de réception/lecture : UNE seule diffusion vers les 3 rooms
// de rôle de chaque destinataire (socket.io dédoublonne les sockets quand
// plusieurs rooms sont passées au même `to([...])`) → une livraison par socket.
const emitToUsersAllRoles = (userIds, event, payload) => {
  if (!ioInstance) return 0;
  const ids = [...new Set((userIds || []).map((v) => (v ? String(v._id || v) : '')).filter(Boolean))];
  if (!ids.length) return 0;
  const rooms = [];
  for (const id of ids) for (const r of ['owner', 'sitter', 'walker']) rooms.push(userRoom(r, id));
  ioInstance.to(rooms).emit(event, payload);
  return ids.length;
};

/**
 * 01/01/2027 (NEO, build 676, défaut vu par LEO) — accusés (`message:read`, `message:delivered`) en vue « par personne » :
 * un message écrit au nom de MON PROFIL DU FIL renvoyait son « Lu » à ce profil seul ; connecté sous un autre de mes
 * profils, je ne le voyais qu'au rechargement. En PLUS de l'envoi habituel, l'accusé va donc aux prises de mes AUTRES
 * profils confirmés (identityIds) qui emploient cette vue (`par676`, posé par conversation:join avec par=personne).
 * Une app qui ne l'emploie pas ne reçoit rien de plus ; interrupteur éteint : rien du tout. Même forme d'événement.
 */
const emitToPersonView676 = async (senderId, event, payload) => {
  try {
    if (!ioInstance || !senderId || !require('../services/personThreads676').on()) return 0;
    const me = String(senderId);
    const ids = await require('../utils/conversationIdentity599').identityIds(me);
    ids.delete(me); // déjà servi par l'envoi habituel
    if (!ids.size) return 0;
    const rooms = [...ids].flatMap((id) => ROLE_KEYS.map((r) => userRoom(r, id)));
    const list = (await ioInstance.in(rooms).fetchSockets()).filter((s) => s.data && s.data.par676 === true);
    for (const s of list) s.emit(event, payload);
    return list.length;
  } catch (_) { return 0; } // au mieux : l'accusé revient au rechargement
};

// v448 — AUDIT MESSAGERIE : présence en ligne pour le gating des emails.
// Un utilisateur est « en ligne » (= app ouverte/connectée) s'il a au moins un
// socket dans l'une de ses 3 rooms de rôle. On teste les 3 rôles car le même
// userId peut être connecté sous owner/sitter/walker. Sert à n'envoyer l'email
// QUE si le destinataire est HORS LIGNE (règle produit : push + in-app en
// direct, email seulement en secours). Best-effort : en cas d'erreur ou d'io
// absent → false (hors ligne) → l'email part (on ne rate jamais un email par
// excès de prudence).
const isUserOnline = async (userId) => {
  if (!ioInstance || !userId) return false;
  const uid = String(userId);
  try {
    const now = Date.now();
    for (const r of ['owner', 'sitter', 'walker']) {
      const sockets = await ioInstance.in(userRoom(r, uid)).fetchSockets();
      // v599 — un socket en arrière-plan ne compte pas comme « en ligne ».
      if (sockets && sockets.some((s) => isSocketPresent(s, now))) return true;
    }
  } catch (_) {
    return false;
  }
  return false;
};

// ─── v565 §6 — présence « en ligne » ────────────────────────────────────────
// Un humain = jusqu'à 3 docs (owner/sitter/walker) ; le socket porte l'id du
// rôle de SA session. Pour répondre « cette personne est-elle en ligne ? »
// on construit UN index (ids des sockets connectés + e-mails/oldId de ces
// docs), mis en cache 10 s, puis chaque doc lu (liste de conversations, amis,
// membres proches) est testé en O(1) — au lieu de 3 fetchSockets par ligne.
const ROLE_KEYS = ['owner', 'sitter', 'walker'];
const socketUserId = (s) => {
  const d = s && s.data;
  if (d?.user?.id) return String(d.user.id);
  if (d?.userRoom?.userId) return String(d.userRoom.userId);
  if (d?.mapIdentity?.userId) return String(d.mapIdentity.userId);
  return null;
};

/**
 * v599 (ZOE) — « en ligne » = un appareil de la personne est RÉELLEMENT devant
 * l'app. Le socket reste connecté en arrière-plan (voulu, part 228 : badges et
 * suivi en direct), donc « socket connecté » ≠ « en ligne » : le point vert
 * restait allumé alors que personne n'était là (capture du 28/09).
 * Un socket est présent si :
 *   - l'app a déclaré `presence:state { foreground: true }` (599+) et n'a pas
 *     déclaré le contraire depuis, et son dernier signe date de < 2 min ;
 *   - ou (client sans déclaration : app 598, site) son dernier signe de vie
 *     (paquet reçu, événement) date de < 2 min.
 */
const PRESENCE_STALE_MS = 2 * 60 * 1000;
const isSocketPresent = (s, now = Date.now()) => {
  const d = (s && s.data) || {};
  if (d.foreground === false) return false;
  const last = Number(d.lastActiveAt || 0);
  if (!last) return true; // socket tout neuf (handshake) : présent
  return now - last < PRESENCE_STALE_MS;
};
/** À appeler sur tout signe de vie d'un socket. */
const markSocketActivity = (s) => {
  if (!s) return;
  s.data = s.data || {};
  s.data.lastActiveAt = Date.now();
};

/** Ids (String) de tous les utilisateurs ayant au moins un socket PRÉSENT. */
const getOnlineUserIds = async () => {
  const set = new Set();
  if (!ioInstance) return set;
  try {
    const sockets = await ioInstance.fetchSockets();
    const now = Date.now();
    for (const s of sockets) {
      if (!isSocketPresent(s, now)) continue;
      const id = socketUserId(s);
      if (id) set.add(id);
    }
  } catch (_) { /* best-effort */ }
  return set;
};

/**
 * v599 — la conversation est-elle OUVERTE à l'écran chez l'une de ces
 * personnes (ids de rôle) ? Sert à ne pas pousser de notification pour un
 * message que le destinataire est en train de lire.
 */
// 612 (ZOE, 05/10) — MESURÉ : les apps ≤ 611 n'émettent JAMAIS
// `conversation:leave` en quittant l'écran de discussion (seulement en ouvrant
// un autre fil). Un fil ouvert UNE fois restait donc « ouvert à l'écran » pour
// le serveur tant que la prise vivait → plus aucune notification du téléphone
// pour ce fil, app devant sur un autre onglet ou gelée par iOS (jusqu'à
// 2 min). « Ouvert » doit désormais être CONFIRMÉ récemment : entrée dans le
// fil, lecture ou envoi par cette personne depuis moins de OPEN_CONFIRM_MS.
// Dans le doute, la notification part (un bandeau de trop vaut mieux qu'un
// message manqué).
const OPEN_CONFIRM_MS = 60 * 1000;
// 676 — vue « par personne » : plusieurs fils ouverts à la fois sur le même écran (`openConversationIds`).
const hasOpen676 = (s, conversationId) => {
  const d = (s && s.data) || {};
  const open = Array.isArray(d.openConversationIds) && d.openConversationIds.length ? d.openConversationIds : [d.openConversationId];
  return open.some((id) => id && String(id) === String(conversationId));
};
const isConversationOpenFor = async (conversationId, userIds) => {
  if (!ioInstance || !conversationId) return false;
  const ids = new Set((userIds || []).map((v) => (v ? String(v._id || v) : '')).filter(Boolean));
  if (!ids.size) return false;
  try {
    const sockets = await ioInstance.in(String(conversationId)).fetchSockets();
    const now = Date.now();
    for (const s of sockets) {
      const uid = socketUserId(s);
      if (!uid || !ids.has(uid)) continue;
      if (!isSocketPresent(s, now)) continue;
      if (!hasOpen676(s, conversationId)) continue;
      const at = Number((s.data && s.data.openConversationAt) || 0);
      if (at && now - at < OPEN_CONFIRM_MS) return true;
    }
  } catch (_) { /* best-effort */ }
  return false;
};

/**
 * 612 — la personne vient de lire / d'écrire dans ce fil par HTTP : ses prises
 * qui ont CE fil ouvert sont confirmées « à l'écran » pour OPEN_CONFIRM_MS.
 * Ne déclare jamais un fil ouvert (seule l'entrée dans le fil le fait).
 */
const touchConversationOpen = async (conversationId, userIds) => {
  if (!ioInstance || !conversationId) return 0;
  const ids = new Set((userIds || []).map((v) => (v ? String(v._id || v) : '')).filter(Boolean));
  if (!ids.size) return 0;
  let n = 0;
  try {
    const sockets = await ioInstance.in(String(conversationId)).fetchSockets();
    const now = Date.now();
    for (const s of sockets) {
      const uid = socketUserId(s);
      if (!uid || !ids.has(uid)) continue;
      if (!hasOpen676(s, conversationId)) continue;
      s.data.openConversationAt = now;
      n += 1;
    }
  } catch (_) { /* best-effort */ }
  return n;
};

/** Nombre de sockets des ids donnés (3 rooms de rôle chacun), hors `excludeSocketId`. */
const countSocketsForIds = async (ids, excludeSocketId = null) => {
  if (!ioInstance || !ids || !ids.length) return 0;
  try {
    const rooms = [];
    for (const id of ids) for (const r of ROLE_KEYS) rooms.push(userRoom(r, id));
    const sockets = await ioInstance.in(rooms).fetchSockets();
    const idSet = new Set(ids.map(String));
    const now = Date.now();
    let n = 0;
    for (const s of sockets) {
      if (excludeSocketId && s.id === excludeSocketId) continue;
      if (!isSocketPresent(s, now)) continue; // v599 — arrière-plan ≠ présent
      n += 1;
    }
    // Sockets connectés mais pas encore dans une room (juste après le handshake).
    const all = await ioInstance.fetchSockets();
    for (const s of all) {
      if (excludeSocketId && s.id === excludeSocketId) continue;
      if (!isSocketPresent(s, now)) continue;
      const uid = socketUserId(s);
      if (uid && idSet.has(uid)) {
        const inRoom = ROLE_KEYS.some((r) => s.rooms && s.rooms.has && s.rooms.has(userRoom(r, uid)));
        if (!inRoom) n += 1;
      }
    }
    return n;
  } catch (_) {
    return 0;
  }
};

/** Étend une liste d'ids de rôle à TOUS les ids de rôle des mêmes personnes. */
const expandIdentityIds = async (ids) => {
  const out = new Set((ids || []).map(String).filter(Boolean));
  if (!out.size) return out;
  try {
    const Owner = require('../models/Owner');
    const Sitter = require('../models/Sitter');
    const Walker = require('../models/Walker');
    const arr = [...out];
    const docs = (await Promise.all([Owner, Sitter, Walker].map((M) =>
      M.find({ _id: { $in: arr } }).select('email oldId verified').lean(),
    ))).flat();
    const emails = [...new Set(docs.map((d) => d.email).filter(Boolean))];
    const oldIds = [...new Set(docs.map((d) => d.oldId).filter((v) => v != null).map(String))];
    const or = [];
    if (emails.length) or.push({ email: { $in: emails } });
    if (oldIds.length) or.push({ oldId: { $in: oldIds } });
    if (or.length) {
      const sib = (await Promise.all([Owner, Sitter, Walker].map((M) =>
        M.find({ $or: or }).select('email oldId verified').lean(),
      ))).flat();
      // 677 (A3) — chaque profil demandé ramène les siens, jamais un profil jamais confirmé créé à part avec son adresse.
      const { sameDocs676 } = require('../utils/identityGroup');
      const byEmail = new Map(); const byOld = new Map();
      const put = (m, k, v) => { if (k) { if (!m.has(k)) m.set(k, []); m.get(k).push(v); } };
      for (const s of sib) { put(byEmail, String(s.email || ''), s); put(byOld, s.oldId != null ? String(s.oldId) : '', s); }
      for (const d of docs) {
        const near = [...new Set([...(byEmail.get(String(d.email || '')) || []), ...((d.oldId != null && byOld.get(String(d.oldId))) || [])])];
        for (const s of sameDocs676(d._id, near)) out.add(String(s._id));
      }
    }
  } catch (_) { /* best-effort */ }
  return out;
};

let _presenceCache = { at: 0, index: null };
const PRESENCE_CACHE_MS = 10 * 1000;
/** Index { ids, emails, oldIds } des personnes en ligne (cache 10 s). */
const buildPresenceIndex = async ({ fresh = false } = {}) => {
  const now = Date.now();
  if (!fresh && _presenceCache.index && now - _presenceCache.at < PRESENCE_CACHE_MS) {
    return _presenceCache.index;
  }
  const ids = await getOnlineUserIds();
  const index = { ids, emails: new Set(), oldIds: new Set() };
  if (ids.size) {
    try {
      const Owner = require('../models/Owner');
      const Sitter = require('../models/Sitter');
      const Walker = require('../models/Walker');
      const arr = [...ids];
      const docs = (await Promise.all([Owner, Sitter, Walker].map((M) =>
        M.find({ _id: { $in: arr } }).select('email oldId').lean(),
      ))).flat();
      for (const d of docs) {
        if (d.email) index.emails.add(String(d.email).toLowerCase());
        if (d.oldId != null) index.oldIds.add(String(d.oldId));
      }
    } catch (_) { /* best-effort */ }
  }
  _presenceCache = { at: now, index };
  return index;
};
const invalidatePresenceIndex = () => { _presenceCache = { at: 0, index: null }; };

/** Vrai si la PERSONNE derrière ce doc ({ _id|id, email, oldId }) est en ligne. */
const isIdentityOnline = (doc, index) => {
  if (!doc || !index) return false;
  const id = doc._id ? String(doc._id) : (doc.id ? String(doc.id) : null);
  if (id && index.ids.has(id)) return true;
  if (doc.email && index.emails.has(String(doc.email).toLowerCase())) return true;
  if (doc.oldId != null && index.oldIds.has(String(doc.oldId))) return true;
  return false;
};

/**
 * Émet `presence:update { userId, userIds, online, at }` aux destinataires
 * (ids de rôle → 3 rooms chacun). `userId` = id du socket, `userIds` = tous
 * les ids de rôle de la personne (pour que le client matche l'id qu'il connaît).
 */
const emitPresenceUpdate = ({ userId, userIds, online, at, recipients }) => {
  if (!ioInstance) return 0;
  const payload = {
    userId: String(userId),
    userIds: [...new Set((userIds || [userId]).map(String))],
    online: !!online,
    at: at || new Date().toISOString(),
  };
  const seen = new Set();
  let n = 0;
  for (const rid of recipients || []) {
    const id = String(rid);
    if (!id || seen.has(id) || payload.userIds.includes(id)) continue;
    seen.add(id);
    // 669 (Daniel : « vérifie que le point passe au vert ») — l'app et le site comparent `userId` au SEUL profil qu'ils
    // connaissent : une personne connectée sous un autre de ses profils restait « Hors ligne ». Un envoi par profil,
    // donc réparé aussi pour les apps déjà installées.
    for (const r of ROLE_KEYS) for (const uid of payload.userIds) ioInstance.to(userRoom(r, id)).emit('presence:update', { ...payload, userId: uid });
    n += 1;
  }
  return n;
};

module.exports = {
  // v599
  isSocketPresent,
  markSocketActivity,
  isConversationOpenFor,
  touchConversationOpen, // 612
  OPEN_CONFIRM_MS, // 612
  PRESENCE_STALE_MS,
  setSocketServer,
  getSocketServer,
  emitToConversation,
  emitToUser,
  disconnectUser2812,
  emitToWalk,
  emitChatMessage,
  emitToUsersAllRoles,
  emitToPersonView676,
  isUserOnline,
  userRoom,
  walkRoom,
  // v565 §6
  getOnlineUserIds,
  countSocketsForIds,
  expandIdentityIds,
  buildPresenceIndex,
  invalidatePresenceIndex,
  isIdentityOnline,
  emitPresenceUpdate,
};

