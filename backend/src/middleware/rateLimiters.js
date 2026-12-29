const rateLimit = require('express-rate-limit');

const jsonResponse = (message) => (req, res) => {
  res.status(429).json({
    error: 'Too many requests',
    message,
    retryAfter: res.getHeader('Retry-After'),
  });
};

// v532 — le tunnel d'inscription (signup → verify → resend → auto-login) tient
// en 4 à 6 appels et passait TOUS par la même limite de 5/min/IP : un
// utilisateur qui se trompait d'un chiffre dans son code OTP se faisait
// éjecter en 429 « Too many authentication attempts » AVANT l'auto-login,
// compte vérifié mais session perdue. Aggravant : la limite est par IP, donc
// deux personnes sur le même WiFi (ou derrière un CGNAT opérateur) se
// bloquaient mutuellement.
// On sépare désormais :
//   - authLimiter (12/min)         : login, mots de passe oubliés, OAuth…
//   - signupFlowLimiter (30/min)   : signup, vérification email, renvoi de code
// Le brute-force reste couvert : 12 essais de mot de passe par minute et par
// IP n'ouvrent aucune attaque réaliste, et /auth/admin/login garde sa limite
// dédiée de 3 essais / 15 min.
const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 12,
  standardHeaders: true,
  legacyHeaders: false,
  handler: jsonResponse('Too many authentication attempts. Try again in a minute.'),
});

const SIGNUP_FLOW_PATHS = new Set([
  '/signup',
  '/verify',
  '/resend-code',
]);

/** Vrai pour les endpoints du tunnel d'inscription (montés sous /auth). */
const isSignupFlow = (req) => SIGNUP_FLOW_PATHS.has(req.path);

const signupFlowLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  handler: jsonResponse('Too many verification attempts. Try again in a minute.'),
});

const sensitiveLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  handler: jsonResponse('Too many requests on sensitive endpoint. Slow down.'),
});

// v23.1 part 128 — Phase 4 audit P4-2 : rate-limit dédié et plus strict
// pour /auth/admin/login. 3 tentatives par 15 minutes — un admin légitime
// connaît ses creds ; au-delà c'est du brute-force.
//
// 29/12/2026 (BOB, ordre de Daniel bloqué une 2e fois hors de son admin : « enlève-moi ce truc ») — LA LIMITE NE COMPTE
// PLUS QUE LES MOTS DE PASSE REFUSÉS. Elle comptait TOUTES les connexions, réussies comprises : Daniel, ses autres
// navigateurs et les scripts de son Mac se partageaient 3 entrées par quart d'heure, et la 4e connexion — avec le bon
// mot de passe — était refusée 15 minutes. La limite n'est pas retirée (c'est elle qui empêche d'essayer des mots de
// passe sur l'admin) :
//   - une connexion acceptée ne compte plus (elle est décomptée dès la réponse) ;
//   - seul un refus d'identifiants (401) compte : 10 par 15 minutes et par adresse, au lieu de 3 ;
//   - au-delà, même réponse 429 qu'avant, même texte, même compte à rebours sur l'écran de connexion.
// Retour à l'ancienne règle sans republier : ADMIN_LOGIN_2912=off (3 par 15 minutes, tout compté).
// Plafond réglable : ADMIN_LOGIN_2912_MAX (10 par défaut).
const adminLoginFailedOnly2912 = String(process.env.ADMIN_LOGIN_2912 || '').trim().toLowerCase() !== 'off';
const ADMIN_LOGIN_MAX_2912 = (() => { const n = parseInt(process.env.ADMIN_LOGIN_2912_MAX, 10); return Number.isInteger(n) && n > 0 ? n : 10; })();
const adminLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: adminLoginFailedOnly2912 ? ADMIN_LOGIN_MAX_2912 : 3,
  standardHeaders: true,
  legacyHeaders: false,
  ...(adminLoginFailedOnly2912 ? { skipSuccessfulRequests: true, requestWasSuccessful: (req, res) => res.statusCode !== 401 } : {}),
  handler: jsonResponse('Too many admin login attempts. Try again in 15 minutes.'),
});

// v23.1 part 128 — Phase 4 audit P4-20 : rate-limit pour le namespace
// /admin/* entier. Si le token admin fuit (XSS, etc.), au moins
// l'attaquant ne peut pas spammer 1000 deletes/s.
const adminActionLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120, // 2 actions/sec en moyenne, suffit pour le panel admin légitime
  standardHeaders: true,
  legacyHeaders: false,
  handler: jsonResponse('Too many admin requests. Slow down.'),
});

// 27/12/2026 (BOB, ordre de Daniel « Oui, corrige » — capture « Une partie de la page n'a pas pu être lue (30) …
// Too many requests » sur son tableau de bord) — LES LECTURES DE L'ADMIN NE MANGENT PLUS LE QUOTA DES ACTIONS.
// Les 120 demandes par minute et par adresse comptaient TOUT /admin/*. Mesuré au banc sur la page publiée : 61 lectures
// à l'ouverture, 28 par minute sans rien toucher, 25 par « Actualiser », 23 au retour sur le tableau de bord — et les
// scripts des agents, sur le même Mac, comptent dans le même total. Ouvrir, actualiser et changer de page dans la
// même minute suffisait à vider des chiffres de la page.
// Désormais :
//   - les LECTURES (GET / HEAD) ont leur compteur : 600 par minute et par adresse ;
//   - tout le reste (POST / PUT / PATCH / DELETE : supprimer, envoyer, modifier, rembourser…) GARDE les 120 par
//     minute, inchangés : c'est la protection d'origine (jeton volé → pas de rafale de suppressions) ;
//   - quelques lectures RESTENT dans les 120 : coordonnées bancaires (…/iban), exports en bloc (/export/…) et celles
//     qui interrogent le prestataire de paiement (solde, bénéficiaires).
// Même réponse 429, même texte. Coupe-circuit sans republier : ADMIN_READ_LIMIT_2712=off (tout repasse par les 120,
// comme avant). Plafond réglable : ADMIN_READ_LIMIT_2712_MAX (600 par défaut).
const ADMIN_READ_MAX_2712 = (() => { const n = parseInt(process.env.ADMIN_READ_LIMIT_2712_MAX, 10); return Number.isInteger(n) && n > 0 ? n : 600; })();
const adminReadLimiter2712 = rateLimit({
  windowMs: 60 * 1000,
  max: ADMIN_READ_MAX_2712,
  standardHeaders: true,
  legacyHeaders: false,
  handler: jsonResponse('Too many admin requests. Slow down.'),
});
const adminReadLimitEnabled2712 = () => String(process.env.ADMIN_READ_LIMIT_2712 || '').trim().toLowerCase() !== 'off';
// Chemins relatifs à /admin (le limiteur est monté sur ce préfixe).
const ADMIN_SENSITIVE_GET_2712 = [/\/iban\/?$/i, /\/export\//i, /\/(platform-balance|company-balance|list-beneficiaries)\/?$/i];
const adminLimiter = (req, res, next) => {
  const isRead = req.method === 'GET' || req.method === 'HEAD';
  if (!isRead || !adminReadLimitEnabled2712() || ADMIN_SENSITIVE_GET_2712.some((rx) => rx.test(req.path))) return adminActionLimiter(req, res, next);
  return adminReadLimiter2712(req, res, next);
};

// 657 (07/12/2026, trouvé au banc, tranché par BOB) — LES LECTURES NE MANGENT PLUS LE QUOTA DES PAIEMENTS.
// `sensitiveLimiter` est UN seul compteur (20 appels / minute / adresse IP) partagé par TOUS les routeurs où il est
// monté : /bookings, /subscriptions, /map-boost, /chat-addon, /owner/payments, /donations, /reports… L'app lit au
// démarrage /bookings/my (deux fois), /subscriptions/status, /map-boost/status, /chat-addon/status, puis relit
// /bookings/my à chaque arrivée sur l'onglet et par deux minuteries de 30 s. Une famille ou un bureau derrière la
// même adresse dépassait 20 → 429, liste vide… et le paiement suivant refusé aussi (même compteur).
// Désormais, sur les routeurs qui le demandent (readsApart657) :
//   - les LECTURES (GET / HEAD) passent par `readLimiter657` : 90 / minute, comptées par COMPTE quand le jeton est
//     valable (signature vérifiée — un faux jeton ne donne pas un quota neuf), sinon par adresse IP ;
//   - tout le reste (POST / PUT / PATCH / DELETE : paiement, annulation, remboursement…) et les lectures nommées
//     « sensibles » (ex. /bookings/:id/payment-status, qui interroge le prestataire de paiement) GARDENT
//     `sensitiveLimiter`, inchangé.
// La réponse 429 a la même forme et le même texte. Coupe-circuit sans republier : READ_LIMIT_657=off (tout repasse
// par `sensitiveLimiter`, comme avant). Plafond réglable : READ_LIMIT_657_MAX (90 par défaut).
const READ_MAX_657 = (() => { const n = parseInt(process.env.READ_LIMIT_657_MAX, 10); return Number.isInteger(n) && n > 0 ? n : 90; })();
// Adresse IPv6 regroupée par sous-réseau (ipKeyGenerator du limiteur) : un téléphone change de suffixe sans cesse.
const ipKeyGenerator = typeof rateLimit.ipKeyGenerator === 'function' ? rateLimit.ipKeyGenerator : (ip) => String(ip || '');
const readKey657 = (req) => {
  try {
    // Même lecture du jeton que middleware/auth (« Bearer <jeton> », signature vérifiée avec JWT_SECRET).
    const header = String((req.headers && req.headers.authorization) || '').trim();
    if (process.env.JWT_SECRET && header.toLowerCase().startsWith('bearer ')) {
      const payload = require('jsonwebtoken').verify(header.slice(7).trim(), process.env.JWT_SECRET);
      if (payload && payload.id && /^[A-Za-z0-9_-]{1,64}$/.test(String(payload.id))) return `u:${payload.id}`;
    }
  } catch (_) { /* jeton absent, expiré ou faux : compté par adresse */ }
  return `ip:${ipKeyGenerator(req.ip)}`;
};
const readLimiter657 = rateLimit({
  windowMs: 60 * 1000,
  max: READ_MAX_657,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: readKey657,
  handler: jsonResponse('Too many requests on sensitive endpoint. Slow down.'),
});
const readLimitEnabled657 = () => String(process.env.READ_LIMIT_657 || '').trim().toLowerCase() !== 'off';
/**
 * À monter À LA PLACE de `sensitiveLimiter` sur un routeur dont les lectures de liste ne doivent plus partager le
 * quota sensible. `sensitiveGet` : expressions (sur le chemin relatif au routeur) des lectures qui RESTENT sensibles.
 */
const readsApart657 = ({ sensitiveGet = [] } = {}) => (req, res, next) => {
  const isRead = req.method === 'GET' || req.method === 'HEAD';
  if (!readLimitEnabled657() || !isRead || sensitiveGet.some((rx) => rx.test(req.path))) return sensitiveLimiter(req, res, next);
  return readLimiter657(req, res, next);
};

module.exports = {
  readLimiter657,
  readsApart657,
  readKey657,
  READ_MAX_657,
  authLimiter,
  signupFlowLimiter,
  isSignupFlow,
  sensitiveLimiter,
  adminLoginLimiter,
  ADMIN_LOGIN_MAX_2912,
  adminLimiter,
  adminActionLimiter,
  adminReadLimiter2712,
  ADMIN_READ_MAX_2712,
  ADMIN_SENSITIVE_GET_2712,
};
