const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const Owner = require('../models/Owner');
const Sitter = require('../models/Sitter');
const Walker = require('../models/Walker');
const OneTimeToken = require('../models/OneTimeToken');
const { sanitizeUser } = require('../utils/sanitize');
const logger = require('../utils/logger');

/**
 * v23.1 part 146 — Bridge de session web → app via deep link.
 * Voir docstring détaillée dans `models/OneTimeToken.js`.
 */

const TTL_SECONDS = 60;
const TOKEN_HEX_REGEX = /^[a-f0-9]{64}$/;

const ROLE_TO_MODEL = {
  owner: Owner,
  sitter: Sitter,
  walker: Walker,
};

const signAuthToken = (payload, options = {}) => {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET environment variable is not configured.');
  }
  // 29/12/2026 — `iatMs` : voir controllers/authController.signAuthToken et utils/sessionCut2912.
  return jwt.sign({ iatMs: Date.now(), ...payload }, process.env.JWT_SECRET, {
    // v23.1.254 — token de session aligné sur authController : 365j (avant 30j).
    expiresIn: '365d',
    ...options,
  });
};

/**
 * POST /auth/one-time-token
 * Body: aucun (auth requise via `requireAuth` middleware)
 * Réponse: { ott: '<64 hex>', expiresIn: 60 }
 *
 * Le token brut n'est retourné qu'UNE seule fois ici. Le site doit
 * immédiatement l'utiliser pour rediriger vers `hopetsit://auth?ott=...`.
 */
const createOneTimeToken = async (req, res) => {
  try {
    const { id, role } = req.user; // posé par requireAuth
    if (!id || !ROLE_TO_MODEL[role]) {
      return res.status(400).json({ error: 'Invalid auth context.' });
    }

    // 32 bytes = 256 bits d'entropie, 64 chars hex.
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto
      .createHash('sha256')
      .update(rawToken)
      .digest('hex');

    const expiresAt = new Date(Date.now() + TTL_SECONDS * 1000);

    await OneTimeToken.create({
      tokenHash,
      userId: id,
      role,
      expiresAt,
      // 27/12/2026 — req.ip (adresse du client posée par utils/clientIp2712) ; avant : la 1re entrée de
      // X-Forwarded-For, que le client peut écrire lui-même.
      issuedFromIp: String(req.ip || '').slice(0, 64) || undefined,
      issuedUserAgent: req.headers['user-agent']
        ? String(req.headers['user-agent']).slice(0, 256)
        : undefined,
    });

    logger.info(
      { userId: id, role, expiresIn: TTL_SECONDS },
      '[one-time-token] issued',
    );

    return res.json({
      ott: rawToken,
      expiresIn: TTL_SECONDS,
    });
  } catch (error) {
    logger.error({ err: error }, '[createOneTimeToken] failed');
    if (error.message && error.message.includes('JWT_SECRET')) {
      return res
        .status(500)
        .json({ error: 'Server misconfigured (JWT_SECRET missing).' });
    }
    return res
      .status(500)
      .json({ error: 'Failed to create one-time token. Please try again.' });
  }
};

/**
 * POST /auth/exchange
 * Body: { token: '<64 hex>' }
 * Réponse: { token: '<JWT 30j>', role, user }
 *
 * Pas d'auth requise — c'est justement ce endpoint qui CRÉE l'auth.
 * Le token est validé + marqué `used` de manière atomique pour
 * empêcher tout double-spending.
 */
const exchangeOneTimeToken = async (req, res) => {
  try {
    const { token } = req.body || {};

    // Validation format STRICTE avant query Mongo (anti-injection).
    if (
      !token ||
      typeof token !== 'string' ||
      !TOKEN_HEX_REGEX.test(token)
    ) {
      return res.status(400).json({ error: 'Invalid token format.' });
    }

    const tokenHash = crypto
      .createHash('sha256')
      .update(token)
      .digest('hex');

    // Atomic find + mark used. Si le token est expiré ou déjà utilisé,
    // findOneAndUpdate retourne null.
    const tokenDoc = await OneTimeToken.findOneAndUpdate(
      {
        tokenHash,
        used: false,
        expiresAt: { $gt: new Date() },
      },
      { $set: { used: true } },
      { new: true },
    ).lean();

    if (!tokenDoc) {
      return res
        .status(401)
        .json({ error: 'Invalid, expired, or already used token.' });
    }

    const Model = ROLE_TO_MODEL[tokenDoc.role];
    if (!Model) {
      return res.status(500).json({ error: 'Invalid role on token.' });
    }

    const account = await Model.findById(tokenDoc.userId);
    if (!account) {
      return res.status(404).json({ error: 'User not found.' });
    }

    // v23.1 part 146 — refuse les comptes suspended/banned, comme le
    // fait `requireAuth` pour les autres endpoints. Sinon un attaquant
    // qui a obtenu un OTT avant la suspension pourrait s'en servir
    // pour se reconnecter dans la fenêtre TTL.
    if (account.status && account.status !== 'active') {
      return res
        .status(401)
        .json({
          error:
            account.status === 'suspended'
              ? 'Account suspended. Please contact support.'
              : 'Account banned.',
          status: account.status,
        });
    }

    // 29/12/2026 (BOB, contrôle de ZOE) — un jeton à usage unique demandé AVANT une coupure des accès ne rouvre pas
    // la porte après : la session rendue est datée de la création de ce jeton (une seconde plus tôt, par prudence), et
    // l'échange est refusé si elle tombe avant la coupure (utils/sessionCut2912).
    const made2912 = new Date(tokenDoc.createdAt || Date.now()).getTime() - 1000;
    if (require('../utils/sessionCut2912').isRevoked({ iatMs: made2912 }, account)) {
      return res.status(401).json({ error: 'Invalid or expired authorization token.', code: 'SESSION_REVOKED' });
    }
    const newJwt = signAuthToken({ id: account._id, role: tokenDoc.role, iatMs: made2912 });

    logger.info(
      { userId: tokenDoc.userId, role: tokenDoc.role },
      '[one-time-token] exchanged successfully',
    );

    return res.json({
      token: newJwt,
      role: tokenDoc.role,
      user: sanitizeUser(account.toObject(), tokenDoc.role),
    });
  } catch (error) {
    logger.error({ err: error }, '[exchangeOneTimeToken] failed');
    return res
      .status(500)
      .json({ error: 'Failed to exchange token. Please try again.' });
  }
};

/**
 * 31/10/2026 (LEO, feu vert BOB) — échange du LIEN SIGNÉ d'un e-mail « candidats » contre une
 * session propriétaire : POST /auth/application-link { token, applicationId }.
 * Le jeton (utils/applicationLink3110) est lié au propriétaire ET à la candidature ; il n'ouvre
 * une session que pour la page /application/<cette candidature> (applicationId doit concorder),
 * tant que la demande n'est ni close ni payée. Réutilisable jusqu'à sa date (voir l'utilitaire).
 */
const exchangeApplicationLink = async (req, res) => {
  try {
    const { token, applicationId } = req.body || {};
    if (!token || typeof token !== 'string' || token.length > 600) {
      return res.status(400).json({ error: 'Invalid token format.', code: 'LINK_INVALID' });
    }
    const { checkApplicationLink } = require('../utils/applicationLink3110');
    const chk = await checkApplicationLink(token);
    if (!chk.ok) return res.status(chk.status).json({ error: chk.error, code: chk.error });
    if (applicationId && String(applicationId) !== String(chk.application._id)) {
      return res.status(401).json({ error: 'LINK_INVALID', code: 'LINK_INVALID' });
    }
    const account = await Owner.findById(chk.ownerId);
    if (!account) return res.status(404).json({ error: 'User not found.', code: 'LINK_INVALID' });
    if (account.status && account.status !== 'active') {
      return res.status(401).json({ error: 'Account not active.', status: account.status, code: 'LINK_INVALID' });
    }
    // 03/11 — ce lien n'existe QUE dans nos e-mails « candidats » : l'ouvrir depuis un vrai
    // navigateur ou l'app PROUVE la boîte (même règle que le lien de la pub, Daniel 27/10).
    // Sans ça, le propriétaire non vérifié arrivait sur la page « choisir → payer » et le
    // paiement répondait 403 EMAIL_NOT_VERIFIED (/bookings/:id/create-payment-intent).
    // L'échange est un POST lancé par le JS de la page : un scanner d'e-mails ne le déclenche pas.
    if (account.verified !== true) {
      const { classifyOrigin, isRealOrigin } = require('../utils/ownerReturn2610');
      const origin = classifyOrigin(req);
      if (isRealOrigin(origin)) {
        const { markVerifiedAcrossRoles } = require('./authController');
        await markVerifiedAcrossRoles(account.email, `applink_${origin}`);
        account.verified = true;
        logger.info({ userId: String(account._id) }, `[application-link] e-mail prouvé par le lien (${origin}) → compte vérifié`);
      }
    }
    const newJwt = signAuthToken({ id: account._id, role: 'owner' });
    logger.info({ userId: String(account._id), applicationId: String(chk.application._id) }, '[application-link] session ouverte par lien signé');
    return res.json({ token: newJwt, role: 'owner', user: sanitizeUser(account.toObject(), { includeEmail: true }), applicationId: String(chk.application._id), postId: chk.application.postId ? String(chk.application.postId) : null });
  } catch (error) {
    logger.error({ err: error }, '[exchangeApplicationLink] failed');
    return res.status(500).json({ error: 'Failed to open session. Please try again.' });
  }
};

module.exports = {
  createOneTimeToken,
  exchangeOneTimeToken,
  exchangeApplicationLink,
};
