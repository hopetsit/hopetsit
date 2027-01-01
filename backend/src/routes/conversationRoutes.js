const express = require('express');
const multer = require('multer');

const {
  listConversations,
  getChatList,
  getConversationMessages,
  createConversationMessage,
  createConversationAttachmentMessage,
  markConversationRead,
  startConversation,
  startConversationBySitter,
  startConversationByWalker,
  startFriendConversation,
  getConversationContext0812,
} = require('../controllers/conversationController');
const { requireAuth, requireRole } = require('../middleware/auth');
const { requirePaidBooking, checkContactsLock } = require('../middleware/chatAccess');
const logger = require('../utils/logger');
// 676 (lot K) — vue « une conversation par personne » : écrire avec MON profil du fil (sans effet sans par=personne).
const person676 = require('../services/personThreads676');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 15 * 1024 * 1024, // 15MB per file
    files: 5,
  },
});

/**
 * @swagger
 * /conversations/start:
 *   post:
 *     summary: Start a new conversation with a sitter (Owner only)
 *     tags: [Conversations]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: sitterId
 *         required: true
 *         schema:
 *           type: string
 *         description: Sitter ID to start conversation with
 *         example: 507f1f77bcf86cd799439011
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - message
 *             properties:
 *               message:
 *                 type: string
 *                 example: Hello, I'm interested in your services!
 *     responses:
 *       201:
 *         description: Conversation started successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Conversation started successfully.
 *                 conversation:
 *                   $ref: '#/components/schemas/Conversation'
 *                 sentMessage:
 *                   $ref: '#/components/schemas/Message'
 *       400:
 *         description: Invalid input
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Only owners can start conversations
 *       404:
 *         description: Sitter not found
 */
router.post('/start', requireAuth, requireRole('owner'), startConversation);

// v23.1.200 — Daniel : "bouton 💬 sur friend + family member" pour ouvrir
// un chat 1-to-1 ami/famille (any-role ↔ any-role, owner↔owner inclus).
// POST /api/v1/conversations/friend body: { targetUserId, targetUserRole }
router.post(
  '/friend',
  requireAuth,
  requireRole('owner', 'sitter', 'walker'),
  startFriendConversation,
);

/**
 * @swagger
 * /conversations/start-by-sitter:
 *   post:
 *     summary: Start a new conversation with an owner (Sitter only)
 *     tags: [Conversations]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: ownerId
 *         required: true
 *         schema:
 *           type: string
 *         description: Owner ID to start conversation with
 *         example: 507f1f77bcf86cd799439011
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - message
 *             properties:
 *               message:
 *                 type: string
 *                 example: Hello, I'm available to help with your pet!
 *     responses:
 *       201:
 *         description: Conversation started successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Conversation started successfully.
 *                 conversation:
 *                   $ref: '#/components/schemas/Conversation'
 *                 sentMessage:
 *                   $ref: '#/components/schemas/Message'
 *       400:
 *         description: Invalid input (missing ownerId, message, or invalid ID format)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       401:
 *         description: Unauthorized - Authentication required
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       403:
 *         description: Only sitters can start conversations with owners, or users are blocked
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       404:
 *         description: Owner or Sitter not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       409:
 *         description: Conversation already exists
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.post('/start-by-sitter', requireAuth, requireRole('sitter'), startConversationBySitter);

// v18.8 — miroir walker. Fix le 403 que recevait le walker en cliquant
// "Discuter avec le propriétaire" depuis sa fiche booking.
router.post('/start-by-walker', requireAuth, requireRole('walker'), startConversationByWalker);

/**
 * @swagger
 * /conversations/list:
 *   get:
 *     summary: Get chat list for authenticated user
 *     tags: [Conversations]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Chat list retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 conversations:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Conversation'
 *                 count:
 *                   type: number
 *       401:
 *         description: Unauthorized
 */
router.get('/list', requireAuth, getChatList);

/**
 * @swagger
 * /conversations:
 *   get:
 *     summary: List conversations (requires role and userId query params)
 *     tags: [Conversations]
 *     parameters:
 *       - in: query
 *         name: role
 *         required: true
 *         schema:
 *           type: string
 *           enum: [owner, sitter]
 *         description: User role
 *       - in: query
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *         description: User ID
 *     responses:
 *       200:
 *         description: Conversations retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 conversations:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Conversation'
 *       400:
 *         description: Invalid input
 */
// v23.1 part 127 — Phase 3 audit P3-28 : auth obligatoire. AVANT
// renvoyait toutes les conversations de tout user via ?ownerId/sitterId.
router.get('/', requireAuth, listConversations);

/**
 * @swagger
 * /conversations/{id}/messages:
 *   get:
 *     summary: Get all messages in a conversation
 *     tags: [Conversations]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Conversation ID
 *       - in: query
 *         name: role
 *         required: true
 *         schema:
 *           type: string
 *           enum: [owner, sitter]
 *         description: User role
 *       - in: query
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *         description: User ID
 *     responses:
 *       200:
 *         description: Messages retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 messages:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Message'
 *       403:
 *         description: Access denied
 *       404:
 *         description: Conversation not found
 */
router.get('/:id/messages', requireAuth, requirePaidBooking, getConversationMessages);

/**
 * @swagger
 * /conversations/{id}/messages:
 *   post:
 *     summary: Send a text message in a conversation
 *     tags: [Conversations]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Conversation ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - senderRole
 *               - senderId
 *               - body
 *             properties:
 *               senderRole:
 *                 type: string
 *                 enum: [owner, sitter]
 *                 example: owner
 *               senderId:
 *                 type: string
 *                 example: 507f1f77bcf86cd799439011
 *               body:
 *                 type: string
 *                 example: Hello, how are you?
 *               attachments:
 *                 type: array
 *                 items:
 *                   type: object
 *     responses:
 *       201:
 *         description: Message sent successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   $ref: '#/components/schemas/Message'
 *                 conversation:
 *                   $ref: '#/components/schemas/Conversation'
 *       400:
 *         description: Invalid input
 *       403:
 *         description: Access denied or user blocked
 */
router.post('/:id/messages', requireAuth, requirePaidBooking, person676.actInThread, createConversationMessage);

/**
 * @swagger
 * /conversations/{id}/messages/attachments:
 *   post:
 *     summary: Send a message with attachments (images/videos)
 *     tags: [Conversations]
 *     consumes:
 *       - multipart/form-data
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Conversation ID
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - senderRole
 *               - senderId
 *               - files
 *             properties:
 *               senderRole:
 *                 type: string
 *                 enum: [owner, sitter]
 *               senderId:
 *                 type: string
 *               body:
 *                 type: string
 *               files:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *               folder:
 *                 type: string
 *     responses:
 *       201:
 *         description: Message with attachments sent successfully
 *       400:
 *         description: Invalid input or no files provided
 *       403:
 *         description: Access denied
 */
router.post('/:id/messages/attachments', requireAuth, requirePaidBooking, person676.actInThread, upload.array('files', 5), createConversationAttachmentMessage);

/**
 * @swagger
 * /conversations/{id}/read:
 *   post:
 *     summary: Mark conversation as read
 *     tags: [Conversations]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Conversation ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - role
 *               - userId
 *             properties:
 *               role:
 *                 type: string
 *                 enum: [owner, sitter]
 *               userId:
 *                 type: string
 *     responses:
 *       200:
 *         description: Conversation marked as read
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 updated:
 *                   type: boolean
 *                 conversation:
 *                   $ref: '#/components/schemas/Conversation'
 *       400:
 *         description: Invalid input
 */
// v23.1 part 127 — Phase 3 audit P3-28/P3-41 : auth obligatoire.
// Le handler doit vérifier que l'user est partie à la conversation.
// 08/12 (ZOE, lot C) — résumé de la demande liée au fil + prochaine action (lecture seule, sans verrou
// de paiement : il ne montre ni message, ni adresse, ni téléphone).
router.get('/:id/context0812', requireAuth, getConversationContext0812);

router.post('/:id/read', requireAuth, markConversationRead);

// 669 (Daniel, 19/12) — bouton « Aide » du chat : prévient l'équipe HoPetSit, qui répond dans la conversation.
router.post('/:id/help669', requireAuth, async (req, res) => {
  try {
    res.json(await require('../services/chatHelp669').ask({ conversationId: req.params.id, userId: req.user.id, note: (req.body || {}).note, topic: (req.body || {}).topic }));
  } catch (e) {
    if (!e.status && !e.statusCode) logger.error('[chatHelp669]', e);
    res.status(e.status || e.statusCode || 500).json({ error: e.status || e.statusCode ? e.message : 'Unable to ask for help.', code: e.code });
  }
});

// v566 — accusé de réception par HTTP (secours du socket `message:delivered`,
// p. ex. un client dont le socket n'est pas encore connecté). Corps :
// `{ messageIds: [...] }` ou `{ messageId }`. Identité = JWT. Idempotent :
// répond `{ count: 0 }` quand tout est déjà remis. Seul un participant de la
// conversation peut accuser réception (vérifié dans le service).
router.post('/:id/delivered', requireAuth, async (req, res) => {
  try {
    const { markMessagesDelivered } = require('../services/messageReceiptService');
    const body = req.body || {};
    const ids = Array.isArray(body.messageIds) && body.messageIds.length
      ? body.messageIds
      : [body.messageId];
    const result = await markMessagesDelivered({
      conversationId: req.params.id,
      messageIds: ids,
      recipientId: req.user?.id,
    });
    res.json(result);
  } catch (error) {
    if (error?.name === 'CastError') {
      return res.status(400).json({ error: 'Invalid id.' });
    }
    logger.error('Mark messages delivered error', error);
    res.status(500).json({ error: 'Unable to mark messages as delivered.' });
  }
});

// v23.1.195 — Daniel : "dans le message chat ajouter effacer pour
// effacer la conversation en entier". DELETE /conversations/:id.
//
// v23.1.255 — ce n'est PAS un hard delete : on masque la conversation pour
// CET utilisateur (clearedFor) ; l'autre garde sa copie et peut continuer à
// écrire (un nouveau message vide clearedFor → la conversation revient chez
// moi). Purge réelle seulement quand tous les participants l'ont masquée.
//
// v569 — toute la logique vit dans `services/conversationDeleteService.js`
// (testable, et c'est elle qui émet `conversation:deleted` vers MES autres
// appareils). La route ne fait plus que traduire les erreurs en statuts HTTP.
router.delete('/:id', requireAuth, async (req, res) => {
  try {
    const { deleteConversationForUser, deletePersonForUser676 } = require('../services/conversationDeleteService');
    const result = await (person676.wantedBy(req) ? deletePersonForUser676 : deleteConversationForUser)({
      conversationId: req.params.id,
      userId: req.user.id,
    });
    return res.status(200).json(result);
  } catch (e) {
    if (e && e.status) {
      return res.status(e.status).json({ error: e.message });
    }
    if (e && e.name === 'CastError') {
      return res.status(400).json({ error: 'Invalid id.' });
    }
    logger.error('delete conversation error', e);
    return res.status(500).json({ error: 'Unable to delete conversation.' });
  }
});

// v23.1 part 239 — Daniel : "voir la carte sa mouvre la carte google
// dans la ville au lieu de mouvrir le paw map sur la position excat du
// sitter". Endpoint qui retourne la position FRESH du peer de la
// conversation (User.location.coordinates mis a jour par mapSocket
// map:position-update toutes les 10s). Plus fiable que le metadata
// lastLat/Lng du message (qui est fige au moment de la creation).
//
// Retourne :
//   200 { lat, lng, peerId, peerRole } si trackable + position connue
//   200 { lat: null, lng: null, peerId, peerRole } si trackable mais pas de pos
//   403 si pas autorise (non-participant)
//   404 si pas de peer trouve
/**
 * v532 — autorisation d'accès à la position de l'interlocuteur.
 *
 * Deux cas légitimes, et deux seulement :
 *  1. conversation entre amis → l'amitié doit autoriser le partage dans le sens
 *     demandé (l'autre ne doit pas avoir coupé le partage vers moi) ;
 *  2. conversation liée à une garde → il faut une réservation PAYÉE dont le
 *     service est en cours entre ces deux personnes.
 *
 * En dehors de ça, on refuse : une conversation ancienne ne doit jamais donner
 * accès à la position (ni au domicile) de quelqu'un.
 */
const _peerPositionAllowed = async ({ conv, myId, peerId, peerRole, isFriendChat }) => {
  if (isFriendChat) {
    try {
      const Friendship = require('../models/Friendship');
      const f = await Friendship.findOne({
        status: 'accepted',
        $or: [
          { requesterId: myId, addresseeId: peerId },
          { requesterId: peerId, addresseeId: myId },
        ],
      }).lean();
      if (!f) return { ok: false, code: 'NOT_FRIENDS' };
      // Le drapeau qui compte est celui de L'AUTRE : c'est lui qui décide
      // s'il me laisse voir sa position.
      const iAmRequester = String(f.requesterId) === String(myId);
      const peerShares = iAmRequester ? f.addresseeSharesPosition : f.requesterSharesPosition;
      if (peerShares === false) return { ok: false, code: 'SHARING_DISABLED' };
      return { ok: true };
    } catch (e) {
      logger.warn('[peer-position] vérification amitié impossible', e?.message || e);
      return { ok: false, code: 'SHARING_CHECK_FAILED' };
    }
  }

  try {
    const Booking = require('../models/Booking');
    const providerField = peerRole === 'walker'
      ? 'walkerId'
      : peerRole === 'sitter' ? 'sitterId' : null;
    // Selon que je suis le propriétaire ou le prestataire, la réservation
    // pointe l'autre dans un champ différent.
    const query = providerField
      ? { ownerId: myId, [providerField]: peerId }
      : {
        ownerId: peerId,
        $or: [{ sitterId: myId }, { walkerId: myId }],
      };
    const booking = await Booking.findOne({
      ...query,
      paymentStatus: 'paid',
      confirmationStatus: { $nin: ['confirmed', 'disputed', 'awaiting_confirmation'] },
      status: { $nin: ['completed', 'cancelled', 'refunded'] },
      // v534 — le prestataire a refusé le suivi depuis le chat : sa décision
      // doit valoir ici aussi, sinon le bouton « Refuser » reste décoratif.
      trackingRefusedAt: null,
    })
      .sort({ createdAt: -1 })
      .select('_id')
      .lean();
    if (!booking) return { ok: false, code: 'NO_ACTIVE_SERVICE' };
    return { ok: true };
  } catch (e) {
    logger.warn('[peer-position] vérification réservation impossible', e?.message || e);
    return { ok: false, code: 'SHARING_CHECK_FAILED' };
  }
};

router.get('/:id/peer-position', requireAuth, async (req, res) => {
  try {
    const conv = await Conversation.findById(req.params.id).lean();
    if (!conv) return res.status(404).json({ error: 'Conversation not found.' });
    const myId = String(req.user?.id || '');
    const idStr = (v) => v ? (v._id ? v._id.toString() : v.toString()) : null;

    // Resolve peer id + role.
    let peerId = null;
    let peerRole = null;
    if (conv.friendChat === true && Array.isArray(conv.participants)) {
      const isParticipant = conv.participants.some((p) => idStr(p.userId) === myId);
      if (!isParticipant) {
        return res.status(403).json({ error: 'Not a chat participant.' });
      }
      const other = conv.participants.find((p) => idStr(p.userId) !== myId);
      if (other) {
        peerId = idStr(other.userId);
        peerRole = String(other.userModel || 'Owner').toLowerCase();
      }
    } else {
      const ownerIdValue = idStr(conv.ownerId);
      const sitterIdValue = idStr(conv.sitterId);
      const walkerIdValue = idStr(conv.walkerId);
      const isOwner = ownerIdValue === myId;
      const isSitter = sitterIdValue === myId;
      const isWalker = walkerIdValue === myId;
      if (!isOwner && !isSitter && !isWalker) {
        return res.status(403).json({ error: 'Not a chat participant.' });
      }
      if (isOwner) {
        if (sitterIdValue) { peerId = sitterIdValue; peerRole = 'sitter'; }
        else if (walkerIdValue) { peerId = walkerIdValue; peerRole = 'walker'; }
      } else {
        peerId = ownerIdValue;
        peerRole = 'owner';
      }
    }

    if (!peerId || !peerRole) {
      return res.status(404).json({ error: 'No peer found in conversation.' });
    }

    // v532 — TROU DE CONFIDENTIALITÉ MAJEUR. Jusqu'ici, être participant de la
    // conversation SUFFISAIT pour obtenir les coordonnées exactes de l'autre.
    // Aucun contrôle : ni service en cours, ni abonnement, ni accord de
    // partage. Un gardien contacté une seule fois six mois plus tôt pouvait
    // continuer à interroger cette route et suivre la personne. Pire :
    // `location` est aussi l'adresse renseignée au profil, donc même quelqu'un
    // n'ayant JAMAIS activé le suivi exposait son DOMICILE. Cette route
    // court-circuitait entièrement les gardes de `getProviderLocation`
    // (service terminé, demande refusée, désabonnement).
    // On applique désormais les mêmes règles :
    //   - conversation d'amis  → l'amitié doit autoriser le partage ;
    //   - conversation de garde → une réservation payée doit être EN COURS.
    const allowed = await _peerPositionAllowed({
      conv,
      myId,
      peerId,
      peerRole,
      isFriendChat: conv.friendChat === true,
    });
    if (!allowed.ok) {
      return res.status(403).json({
        error: 'Position sharing is not enabled for this conversation.',
        code: allowed.code,
      });
    }

    // Load peer User doc + return last known position.
    const ModelByRole = {
      owner: require('../models/Owner'),
      sitter: require('../models/Sitter'),
      walker: require('../models/Walker'),
    };
    const PeerModel = ModelByRole[peerRole];
    if (!PeerModel) {
      return res.status(404).json({ error: 'Invalid peer role.' });
    }
    const peer = await PeerModel.findById(peerId)
      .select('location name firstName lastName avatar profilePicture').lean();
    if (!peer) {
      return res.status(404).json({ error: 'Peer not found.' });
    }
    // v599 — nom + photo du correspondant : la PawMap ouverte depuis le chat
    // dessine son rond avec sa photo dès le premier instant.
    const card = require('../utils/personCard599').pickCard(peer);
    const coords = peer.location?.coordinates;
    if (!Array.isArray(coords) || coords.length < 2) {
      return res.json({ lat: null, lng: null, peerId, peerRole, ...card });
    }
    return res.json({
      lat: Number(coords[1]), // GeoJSON [lng, lat]
      lng: Number(coords[0]),
      peerId,
      peerRole,
      city: peer.location?.city || '',
      ...card,
    });
  } catch (e) {
    logger.error('[conversations/peer-position]', e);
    res.status(500).json({ error: e.message });
  }
});

// v604 (ZOE, 30/09) — ÉTAT RÉEL du suivi en direct de la conversation.
// Daniel : l'en-tête montrait encore « En direct » après l'arrêt du direct.
// L'app relit cette route à l'ouverture du fil (jamais un cache seul), puis
// suit l'événement socket `pawfollow:state`. Voir utils/pawfollowState604.js.
//   GET  /conversations/:id/pawfollow-state
//     → { conversationId, outgoing: Dir, incoming: Dir } POUR LE LECTEUR
//       outgoing = ma position part vers l'autre ; incoming = je suis l'autre
//       Dir = { status: none|pending|accepted|refused|expired|ended,
//               following, live, messageId, sharerId, followerId, since,
//               endedAt, endReason }
//   POST /conversations/:id/pawfollow/stop  body { scope?, messageId? }
//     scope 'following' (défaut) = j'arrête de suivre l'autre (mon sens
//     entrant seulement) ; 'sharing' = je coupe le partage de MA position
//     vers lui ; 'all' = les deux. Réponse : même forme + `ended` (nombre).
//     Les deux téléphones reçoivent `message:updated` + `pawfollow:state`.
const _pf604Participant = async (req, conv) => {
  const { participantIds } = require('../utils/pawfollowRespond599');
  let myIds = [String(req.user?.id || '')];
  try {
    myIds = [...(await require('../utils/conversationIdentity599').identityIds(req.user.id))]; // 676 — jamais un profil non confirmé
  } catch (_) { /* id de session seul */ }
  const parts = participantIds(conv);
  return parts.some((p) => myIds.includes(p));
};

router.get('/:id/pawfollow-state', requireAuth, async (req, res) => {
  try {
    const conv = await Conversation.findById(req.params.id).lean();
    if (!conv) return res.status(404).json({ error: 'Conversation not found.' });
    if (!(await _pf604Participant(req, conv))) {
      return res.status(403).json({ error: 'Not a chat participant.' });
    }
    const st = await require('../utils/pawfollowState604').readConversationState(conv._id, req.user.id);
    return res.json({ conversationId: String(conv._id), ...st });
  } catch (e) {
    if (e && e.name === 'CastError') return res.status(400).json({ error: 'Invalid id.' });
    logger.error('[conversations/pawfollow-state]', e);
    return res.status(500).json({ error: 'Unable to read follow state.' });
  }
});

router.post('/:id/pawfollow/stop', requireAuth, async (req, res) => {
  try {
    const conv = await Conversation.findById(req.params.id).lean();
    if (!conv) return res.status(404).json({ error: 'Conversation not found.' });
    if (!(await _pf604Participant(req, conv))) {
      return res.status(403).json({ error: 'Not a chat participant.' });
    }
    const pf = require('../utils/pawfollowState604');
    const body = req.body || {};
    const scope = ['following', 'sharing', 'all'].includes(body.scope) ? body.scope : 'following';
    const messageId = body.messageId ? String(body.messageId) : null;
    const ended = await pf.endPawfollowInConversation({
      conversation: conv, userId: req.user.id, scope, messageId,
    });
    const st = await pf.readConversationState(conv._id, req.user.id);
    return res.json({ conversationId: String(conv._id), ended, ...st });
  } catch (e) {
    if (e && e.name === 'CastError') return res.status(400).json({ error: 'Invalid id.' });
    logger.error('[conversations/pawfollow/stop]', e);
    return res.status(500).json({ error: 'Unable to stop following.' });
  }
});

// v23.1.182 — Daniel : "sa mouvre pas de balade en cour au lieu denvoyer
// linviutation au walker ou sitter". Le bouton "Suivre en direct mon
// animal" dans le chat doit pouvoir envoyer la demande même SANS booking
// payé (= chat libre découvert via PawMap ou friend). Le controller
// crée un message pawfollow_request dans la conversation + notifie le
// destinataire (push + email + in-app + socket).
router.post(
  '/:id/follow-request',
  requireAuth,
  requireRole('owner', 'sitter', 'walker'),
  require('../controllers/bookingController').requestLiveTrackingByConversation,
);

// Sprint 3 step 6 — partage du numéro de téléphone dans le chat.
// v449 — Daniel : « améliore le partage de mon numéro sur les 3 profils ».
// Auparavant SITTER UNIQUEMENT + gated requirePaidBooking. Désormais
// role-agnostic (owner / sitter / walker), exactement comme share-address :
// le chat est déjà verrouillé en amont (paiement OU abonnement), donc on
// laisse l'expéditeur partager son numéro librement. On lit son numéro
// depuis le bon Model selon son rôle et on crée un message type
// 'phone_share' (rendu en carte stylée + bouton Appeler côté app).
const Sitter = require('../models/Sitter');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
router.post(
  '/:id/share-phone',
  requireAuth,
  person676.actInThread,
  requireRole('owner', 'sitter', 'walker'),
  async (req, res) => {
    try {
      const conversation = await Conversation.findById(req.params.id);
      if (!conversation) return res.status(404).json({ error: 'Conversation not found.' });

      const myId = String(req.user.id);
      const myRole = String(req.user.role || '').toLowerCase();

      // Vérifie que l'expéditeur est bien un participant de la conversation.
      const idStr = (v) => v ? (v._id ? v._id.toString() : v.toString()) : null;
      let isParticipant = false;
      if (conversation.friendChat === true && Array.isArray(conversation.participants)) {
        isParticipant = conversation.participants.some((p) => idStr(p.userId) === myId);
      } else {
        isParticipant =
          idStr(conversation.ownerId) === myId ||
          idStr(conversation.sitterId) === myId ||
          idStr(conversation.walkerId) === myId;
      }
      if (!isParticipant) {
        return res.status(403).json({ error: 'Not a chat participant.' });
      }

      // v565 §4 — verrou contacts à CONTACTS_FREE_UNTIL_USERS comptes (700) :
      // 402 CONTACTS_LOCKED sauf réservation payée entre les deux personnes,
      // abonnement actif de l'expéditeur ou staff. Rien ne change sous le seuil.
      const contactsDenied = await checkContactsLock(req, conversation);
      if (contactsDenied) return res.status(contactsDenied.status).json(contactsDenied.body);

      // Lit le numéro depuis le profil de l'expéditeur (3 modèles supportés).
      const ModelByRole = { owner: Owner, sitter: Sitter, walker: Walker };
      const SenderModel = ModelByRole[myRole];
      if (!SenderModel) {
        return res.status(400).json({ error: 'Unsupported sender role.' });
      }
      const senderDoc = await SenderModel.findById(myId)
        .select('mobile countryCode')
        .lean();
      if (!senderDoc || !senderDoc.mobile) {
        return res.status(400).json({ error: 'No phone number on profile to share.' });
      }
      const phone = [senderDoc.countryCode, senderDoc.mobile]
        .filter(Boolean)
        .join(' ')
        .trim();

      const message = await Message.create({
        conversationId: conversation._id,
        senderRole: myRole,
        senderId: myId,
        body: phone,
        attachments: [],
        type: 'phone_share',
        metadata: { phone },
      });

      conversation.lastMessage = phone;
      conversation.lastMessageAt = new Date();
      if (myRole === 'owner') {
        if (conversation.sitterId) {
          conversation.sitterUnreadCount = (conversation.sitterUnreadCount || 0) + 1;
        }
        if (conversation.walkerId) {
          conversation.walkerUnreadCount = (conversation.walkerUnreadCount || 0) + 1;
        }
      } else if (myRole === 'sitter' || myRole === 'walker') {
        conversation.ownerUnreadCount = (conversation.ownerUnreadCount || 0) + 1;
      }
      await conversation.save();
      // v23.1.255 — broadcast temps réel (il MANQUAIT totalement → le
      // partage de téléphone n'apparaissait pas avant de rouvrir le chat).
      // emitChatMessage = room conversation + user-rooms des 3 participants.
      try {
        const { emitChatMessage } = require('../sockets/emitter');
        emitChatMessage(conversation, 'message:new', {
          conversationId: conversation._id.toString(),
          message: typeof message.toObject === 'function'
            ? message.toObject()
            : message,
        });
      } catch (_) {/* defensive */}
      res.status(201).json({ message: person676.echo(req, message) });
    } catch (e) {
      logger.error('share-phone error', e);
      res.status(500).json({ error: 'Unable to share phone number.' });
    }
  }
);

// v23.1 part 240 — Daniel : "sur les 3 profile rajoute partager mon
// adresse pour rdv fais un truc styler pour les 3 profile qduand y font
// recuperer lanimal y senvoi ladresse directement dans le chat".
// Endpoint disponible pour les 3 roles (owner / sitter / walker). Le
// service lit l'adresse du profil de l'expediteur depuis le bon Model
// selon son role, puis cree un message type 'address_share' dans la
// conversation. La carte chat le rend de facon stylee avec un bouton
// "Itineraire" qui ouvre Google Maps (cf address_share_card.dart).
const Owner = require('../models/Owner');
const Walker = require('../models/Walker');
router.post(
  '/:id/share-address',
  requireAuth,
  person676.actInThread,
  requireRole('owner', 'sitter', 'walker'),
  async (req, res) => {
    try {
      const conversation = await Conversation.findById(req.params.id);
      if (!conversation) return res.status(404).json({ error: 'Conversation not found.' });

      const myId = String(req.user.id);
      const myRole = String(req.user.role || '').toLowerCase();

      // Verify the user is a participant of this conversation.
      const idStr = (v) => v ? (v._id ? v._id.toString() : v.toString()) : null;
      let isParticipant = false;
      if (conversation.friendChat === true && Array.isArray(conversation.participants)) {
        isParticipant = conversation.participants.some((p) => idStr(p.userId) === myId);
      } else {
        isParticipant =
          idStr(conversation.ownerId) === myId ||
          idStr(conversation.sitterId) === myId ||
          idStr(conversation.walkerId) === myId;
      }
      if (!isParticipant) {
        return res.status(403).json({ error: 'Not a chat participant.' });
      }

      // v565 §4 — même verrou que share-phone (402 CONTACTS_LOCKED).
      const contactsDenied = await checkContactsLock(req, conversation);
      if (contactsDenied) return res.status(contactsDenied.status).json(contactsDenied.body);

      // Read sender's address from their profile (3 models supported).
      const ModelByRole = { owner: Owner, sitter: Sitter, walker: Walker };
      const SenderModel = ModelByRole[myRole];
      if (!SenderModel) {
        return res.status(400).json({ error: 'Unsupported sender role.' });
      }
      const senderDoc = await SenderModel.findById(myId)
        .select('address location city')
        .lean();
      if (!senderDoc) {
        return res.status(404).json({ error: 'Sender profile not found.' });
      }

      const address = (senderDoc.address || '').trim();
      const city = (senderDoc.location && senderDoc.location.city) || senderDoc.city || '';
      const coords = senderDoc.location && senderDoc.location.coordinates;
      const lat = Array.isArray(coords) && coords.length >= 2 ? Number(coords[1]) : null;
      const lng = Array.isArray(coords) && coords.length >= 2 ? Number(coords[0]) : null;

      if (!address && !city && (lat === null || lng === null)) {
        return res.status(400).json({ error: 'No address on profile to share.' });
      }

      const body = [address, city].filter(Boolean).join(', ').trim()
        || 'Adresse partagée';

      const message = await Message.create({
        conversationId: conversation._id,
        senderRole: myRole,
        senderId: myId,
        body,
        attachments: [],
        type: 'address_share',
        metadata: {
          address,
          city,
          lat,
          lng,
        },
      });

      // Update conv lastMessage + unread counters of the other side.
      conversation.lastMessage = body;
      conversation.lastMessageAt = new Date();
      if (myRole === 'owner') {
        if (conversation.sitterId) {
          conversation.sitterUnreadCount = (conversation.sitterUnreadCount || 0) + 1;
        }
        if (conversation.walkerId) {
          conversation.walkerUnreadCount = (conversation.walkerUnreadCount || 0) + 1;
        }
      } else if (myRole === 'sitter' || myRole === 'walker') {
        conversation.ownerUnreadCount = (conversation.ownerUnreadCount || 0) + 1;
      }
      await conversation.save();

      // Fan out real-time — sender + receiver voient la carte adresse
      // instantanément.
      // v23.1.255 — Daniel : "vérifie que l'envoi de mon adresse s'affiche
      // sur tous les profils". On passe de emitToConversation (room chat
      // seulement) à emitChatMessage (room conversation + user-rooms des
      // participants) → la carte arrive en direct ET bump le badge même si
      // le destinataire n'a pas le chat ouvert, sur owner/sitter/walker.
      // + message.toObject() pour une sérialisation propre.
      try {
        const { emitChatMessage } = require('../sockets/emitter');
        emitChatMessage(conversation, 'message:new', {
          conversationId: conversation._id.toString(),
          message: typeof message.toObject === 'function'
            ? message.toObject()
            : message,
        });
      } catch (_) {/* defensive */}

      res.status(201).json({ message: person676.echo(req, message) });
    } catch (e) {
      logger.error('share-address error', e);
      res.status(500).json({ error: 'Unable to share address.' });
    }
  }
);

// v19.1.3 — Soft-delete a message. Only the original sender can delete their
// own message. Admins have their own admin-only endpoint (see adminRoutes).
// Socket fans out `message:deleted` so the other party sees the placeholder
// appear in realtime.
const { emitToConversation } = require('../sockets/emitter');
router.delete(
  '/:id/messages/:messageId',
  requireAuth,
  person676.actInThread,
  async (req, res) => {
    try {
      const { id, messageId } = req.params;
      const conversation = await Conversation.findById(id);
      if (!conversation) {
        return res.status(404).json({ error: 'Conversation not found.' });
      }

      const idToString = (v) =>
        v ? (v._id ? v._id.toString() : v.toString()) : null;
      const userId = req.user.id;
      // v23.1 part 240 — meme fix que DELETE /:id : on autorise les
      // friendChat (Daniel screenshot 403 sur "Effacer" message dans le
      // chat ami avec witoulek).
      let isParticipant =
        idToString(conversation.ownerId) === userId ||
        idToString(conversation.sitterId) === userId ||
        idToString(conversation.walkerId) === userId;
      if (!isParticipant && conversation.friendChat === true && Array.isArray(conversation.participants)) {
        isParticipant = conversation.participants.some(
          (p) => idToString(p.userId) === userId
        );
      }
      if (!isParticipant) {
        return res.status(403).json({ error: 'Not a conversation participant.' });
      }

      const message = await Message.findById(messageId);
      if (!message || message.conversationId.toString() !== conversation._id.toString()) {
        return res.status(404).json({ error: 'Message not found.' });
      }

      // Only the sender can delete their own message.
      // 676 — ou depuis un autre de MES profils confirmés (vue « par personne »).
      const mine676 = !!req.person676 && message.senderRole !== 'system' && req.person676.trusted.has(message.senderId.toString());
      if (message.senderId.toString() !== userId && !mine676) {
        return res.status(403).json({ error: 'Only the sender can delete this message.' });
      }
      if (message.deletedAt) {
        return res.status(200).json({ deleted: true, messageId });
      }

      message.deletedAt = new Date();
      message.deletedBy = 'sender';
      await message.save();

      try {
        emitToConversation(id, 'message:deleted', {
          conversationId: id,
          messageId,
        });
      } catch (socketErr) {
        logger.warn('emit message:deleted failed', socketErr?.message || socketErr);
      }

      return res.status(200).json({ deleted: true, messageId });
    } catch (error) {
      logger.error('delete message error', error);
      if (error.name === 'CastError') {
        return res.status(400).json({ error: 'Invalid id.' });
      }
      return res.status(500).json({ error: 'Unable to delete message.' });
    }
  }
);

module.exports = router;

