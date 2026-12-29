const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const registerChatHandlers = require('./chatSocket');
const registerMapHandlers = require('./mapSocket');
const { setSocketServer } = require('./emitter');
const logger = require('../utils/logger');

// v23.1 part 128 — Phase 4 audit P4-14 : whitelist explicite des origins
// pour Socket.IO. AVANT : cors.origin='*' par défaut → tout site externe
// pouvait initier une connexion WS et tenter du DoS (la JWT-auth bloque
// les events utiles mais pas le coût de connexion).
const _parseAllowedOrigins = () => {
  const fromEnv = (
    process.env.SOCKET_IO_ORIGIN ||
    process.env.ALLOWED_ORIGINS ||
    ''
  )
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  // Auto-allow le propre URL Render comme pour CORS REST.
  const renderOwnUrl = (process.env.RENDER_EXTERNAL_URL || '').replace(/\/$/, '');
  if (renderOwnUrl && !fromEnv.includes(renderOwnUrl)) {
    fromEnv.push(renderOwnUrl);
  }
  return fromEnv;
};

// 28/12/2026 (BOB, ordre de Daniel « fini tout, l'app doit être nickel ») — COMPTE EFFACÉ, SUSPENDU OU BANNI : PLUS DE
// CONNEXION EN TEMPS RÉEL. Le 28/12 au matin, les routes ont appris à refuser le jeton d'un compte effacé
// (middleware/auth, 401 ACCOUNT_DELETED) ; ici, seule la signature du jeton était vérifiée : un compte effacé, suspendu
// ou banni pouvait encore ouvrir une connexion et écouter ses propres événements jusqu'à la fin de son jeton.
//   - à la connexion : même règle que requireAuth (fiche du rôle du jeton absente → ACCOUNT_DELETED ; statut autre
//     qu'« active » → ACCOUNT_BLOCKED). Les rôles sans fiche (admin) ne sont pas concernés ;
//   - connexions déjà ouvertes : fermées TOUT DE SUITE là où le compte est effacé, suspendu ou banni (admin, « Bloquer »,
//     « Supprimer mon compte » : emitter.disconnectUser2812), et un balayage chaque minute ferme celles qui auraient été
//     manquées (quelle que soit la façon dont le compte a été effacé ou bloqué : script, autre chemin).
// Une panne de la base ne coupe PAS le chat : dans le doute, la connexion passe (les routes, elles, restent fermées).
// Coupe-circuit sans republier : SOCKET_ACCOUNT_CHECK_2812=off.
const ROLE_MODEL_2812 = { owner: '../models/Owner', sitter: '../models/Sitter', walker: '../models/Walker' };
const SWEEP_MS_2812 = 60 * 1000;
const DB_WAIT_MS_2812 = 4000;
// Les seuls rôles que le serveur pose dans un jeton (signAuthToken). Tout autre rôle, ou une autre casse, est refusé.
const TOKEN_ROLES_2812 = ['owner', 'sitter', 'walker', 'admin'];
/** Une base qui ne répond plus ne doit pas faire attendre l'entrée du chat : au-delà du délai, on rend `fallback`. */
const orAfter2812 = (promise, ms, fallback) => new Promise((resolve, reject) => {
  const t = setTimeout(() => resolve(fallback), ms);
  if (t.unref) t.unref();
  Promise.resolve(promise).then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
});
const socketAccountCheckEnabled2812 = () => String(process.env.SOCKET_ACCOUNT_CHECK_2812 || '').trim().toLowerCase() !== 'off';
const isId2812 = (s) => /^[a-f0-9]{24}$/i.test(String(s || ''));

/** 'ok' | 'deleted' | 'blocked' pour le compte d'un jeton déjà vérifié. */
async function socketAccountState2812(user, payload) {
  const path = user && Object.prototype.hasOwnProperty.call(ROLE_MODEL_2812, user.role) ? ROLE_MODEL_2812[user.role] : null;
  if (!path || !socketAccountCheckEnabled2812()) return 'ok';
  if (!isId2812(user.id)) return 'deleted';
  try {
    const LENT = Symbol('lent');
    const doc = await orAfter2812(require(path).findById(user.id).select('status sessionsValidAfter').lean(), DB_WAIT_MS_2812, LENT);
    if (doc === LENT) { logger.warn('[socket] contrôle du compte : base trop lente, connexion laissée ouverte'); return 'ok'; }
    if (!doc) return 'deleted';
    // Vieux comptes sans champ `status` : en règle (`.lean()` n'applique pas la valeur par défaut du modèle).
    if (doc.status && doc.status !== 'active') return 'blocked';
    // 29/12/2026 — accès annulé (utils/sessionCut2912) : seulement à l'entrée, où le jeton est connu.
    return payload && require('../utils/sessionCut2912').isRevoked(payload, doc) ? 'revoked' : 'ok';
  } catch (e) {
    logger.warn(`[socket] contrôle du compte impossible (${e?.message || e}) : connexion laissée ouverte`);
    return 'ok';
  }
}

/** Contrôle d'entrée d'une connexion (io.use) : jeton valable ET compte toujours là, non bloqué. */
async function socketAuth2812(socket, next) {
  try {
    const authToken =
      socket.handshake?.auth?.token ||
      ((socket.handshake?.headers?.authorization || '')
        .replace(/^Bearer\s+/i, '')
        .trim());
    if (!authToken) {
      return next(new Error('AUTH_REQUIRED'));
    }
    if (!process.env.JWT_SECRET) {
      return next(new Error('JWT_SECRET not configured'));
    }
    const payload = jwt.verify(authToken, process.env.JWT_SECRET);
    if (!payload?.id || !payload?.role) {
      return next(new Error('AUTH_INVALID'));
    }
    const user = { id: String(payload.id), role: String(payload.role) };
    // Rôle inconnu ou écrit autrement (« Owner ») : jamais posé par le serveur, donc refusé — il sauterait le contrôle du compte.
    if (socketAccountCheckEnabled2812() && !TOKEN_ROLES_2812.includes(user.role)) {
      return next(new Error('AUTH_INVALID'));
    }
    const state = await socketAccountState2812(user, payload);
    if (state === 'revoked') { logger.info(`[socket] connexion refusée : accès annulé (${user.role})`); return next(new Error('AUTH_FAILED')); }
    if (state !== 'ok') {
      logger.info(`[socket] connexion refusée : compte ${state === 'deleted' ? 'effacé' : 'suspendu ou banni'} (${user.role})`);
      return next(new Error(state === 'deleted' ? 'ACCOUNT_DELETED' : 'ACCOUNT_BLOCKED'));
    }
    // ignore: no-param-reassign
    socket.data = socket.data || {};
    socket.data.user = user;
    return next();
  } catch (e) {
    logger.warn(`[socket] auth rejected : ${e?.message || e}`);
    return next(new Error('AUTH_FAILED'));
  }
}

/** Ferme les connexions ouvertes d'un compte effacé ou bloqué depuis. Rend { checked, closed }. Jamais d'exception. */
async function sweepSockets2812(io) {
  const out = { checked: 0, closed: 0 };
  if (!io || !socketAccountCheckEnabled2812()) return out;
  let sockets = [];
  try { sockets = await io.fetchSockets(); } catch (e) {
    // Liste de tous les serveurs illisible (Redis en panne, ou un serveur compté en trop) : on balaie au moins celui-ci.
    logger.warn(`[socket] balayage : ${e?.message || e} — connexions de ce serveur seulement`);
    try { sockets = io.local && typeof io.local.fetchSockets === 'function' ? await io.local.fetchSockets() : []; } catch (_) { return out; }
  }
  const byRole = {};
  for (const s of sockets) {
    const u = s && s.data && s.data.user;
    if (!u || !Object.prototype.hasOwnProperty.call(ROLE_MODEL_2812, u.role) || !isId2812(u.id)) continue;
    const map = byRole[u.role] || (byRole[u.role] = new Map());
    map.set(String(u.id), [...(map.get(String(u.id)) || []), s]);
  }
  for (const [role, map] of Object.entries(byRole)) {
    out.checked += map.size;
    let docs;
    // Panne de la base : on ne coupe personne.
    try {
      const LENT = Symbol('lent');
      docs = await orAfter2812(require(ROLE_MODEL_2812[role]).find({ _id: { $in: [...map.keys()] } }).select('status').lean(), DB_WAIT_MS_2812, LENT);
      if (docs === LENT) { logger.warn(`[socket] balayage ${role} : base trop lente, personne n'est coupé`); continue; }
    } catch (e) { logger.warn(`[socket] balayage ${role} : ${e?.message || e}`); continue; }
    const ok = new Set(docs.filter((d) => !d.status || d.status === 'active').map((d) => String(d._id)));
    for (const [id, list] of map) {
      if (ok.has(id)) continue;
      for (const s of list) { try { s.disconnect(true); out.closed += 1; } catch (_) { /* déjà partie */ } }
    }
  }
  if (out.closed) logger.info(`[socket] balayage : ${out.closed} connexion(s) fermée(s) (compte effacé, suspendu ou banni)`);
  return out;
}

const createSocketServer = (httpServer) => {
  const allowList = _parseAllowedOrigins();
  const io = new Server(httpServer, {
    cors: {
      origin(origin, callback) {
        // Connexions natives mobiles (Flutter via socket_io_client) ne
        // passent pas d'Origin header → on les autorise systématiquement.
        if (!origin) return callback(null, true);
        if (allowList.includes(origin)) return callback(null, true);
        return callback(new Error(`Socket.IO CORS: origin ${origin} not allowed`));
      },
      credentials: true,
    },
  });

  setSocketServer(io);

  // v23.1.322 — Daniel (scale) : adaptateur Redis pour le MULTI-INSTANCE. Quand
  // l'app tourne sur PLUSIEURS instances Render, sans adaptateur un socket émis
  // par l'instance A n'atteint pas un user connecté à l'instance B → chat, carte
  // live et notifs cassés entre instances. Avec REDIS_URL défini, on branche
  // @socket.io/redis-adapter (pub/sub). Sans REDIS_URL → mono-instance (comme
  // aujourd'hui), aucun changement. Tout est en try/catch : si Redis/le package
  // échoue, on dégrade proprement en mono-instance au lieu de crasher le backend.
  const REDIS_URL = process.env.REDIS_URL || process.env.UPSTASH_REDIS_URL || '';
  if (REDIS_URL) {
    (async () => {
      try {
        const { createAdapter } = require('@socket.io/redis-adapter');
        const Redis = require('ioredis');
        const pubClient = new Redis(REDIS_URL, { lazyConnect: false, maxRetriesPerRequest: 3 });
        const subClient = pubClient.duplicate();
        pubClient.on('error', (e) => logger.warn(`[socket.redis] pub error: ${e.message}`));
        subClient.on('error', (e) => logger.warn(`[socket.redis] sub error: ${e.message}`));
        io.adapter(createAdapter(pubClient, subClient));
        logger.info('[socket.redis] adaptateur Redis ACTIVÉ → sockets multi-instance OK');
      } catch (e) {
        logger.warn(`[socket.redis] Redis indisponible (${e.message}) — fallback mono-instance`);
      }
    })();
  } else {
    logger.info('[socket.redis] REDIS_URL absent → mode mono-instance (OK pour 1 instance Render)');
  }

  // v23.1 part 130 — Phase 6 audit P6-1 (BLOCKER) :
  // AVANT : pas d'auth socket → un attaquant pouvait envoyer
  // `user:identify {role:'admin', userId:<anyone>}` puis recevoir tous
  // les évènements de cet user (chat, notif, paiements). De même
  // `conversation:join` acceptait un userId arbitraire du payload.
  // MAINTENANT : middleware io.use qui valide le JWT au handshake
  // exactement comme requireAuth REST. Le token doit arriver via
  //   - socket.handshake.auth.token  (recommandé, socket.io v3+)
  //   - OU socket.handshake.headers.authorization (Bearer …) en
  //     fallback (compat avec setExtraHeaders côté Flutter).
  // Le payload {id, role} décodé est stocké sur socket.data.user et
  // les handlers (chatSocket, mapSocket) doivent désormais utiliser
  // CETTE source de vérité, pas le payload client.
  io.use(socketAuth2812);
  // 28/12 — filet : les connexions d'un compte effacé ou bloqué qui n'auraient pas été fermées à la source le sont dans la minute.
  const sweep2812 = setInterval(() => { sweepSockets2812(io).catch(() => {}); }, SWEEP_MS_2812);
  if (sweep2812.unref) sweep2812.unref();

  io.on('connection', (socket) => {
    registerChatHandlers(io, socket);
    registerMapHandlers(io, socket);
  });

  return io;
};

module.exports = createSocketServer;
module.exports.socketAuth2812 = socketAuth2812;
module.exports.socketAccountState2812 = socketAccountState2812;
module.exports.sweepSockets2812 = sweepSockets2812;
module.exports.SWEEP_MS_2812 = SWEEP_MS_2812;
module.exports.orAfter2812 = orAfter2812;

