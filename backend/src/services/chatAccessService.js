const UserSubscription = require('../models/UserSubscription');
const UserChatAddon = require('../models/UserChatAddon');
const Owner = require('../models/Owner');
const Sitter = require('../models/Sitter');
const Walker = require('../models/Walker');

/**
 * chatAccessService — session v3.2.
 *
 * Answers the single question: does this user have a paid chat tier right
 * now? Either via Premium (the full plan) or via the cheap Chat add-on.
 *
 * When BOTH are absent and the caller has no alternate justification (e.g.
 * a paid booking with the other party), the caller should respond with HTTP
 * 402 and the `CHAT_ACCESS_REQUIRED` code so the client can upsell cleanly.
 */

const ROLE_TO_MODEL = { owner: 'Owner', sitter: 'Sitter', walker: 'Walker' };
const MODEL_CTOR = { Owner, Sitter, Walker };

// v550 — Daniel (04/09/2026) : « le chat exige Premium hors réservation :
// pour une app à 40 utilisateurs c'est un mur → gratuit jusqu'à 1 000
// utilisateurs ». PHASE DE LANCEMENT : tant que la base compte moins de
// CHAT_FREE_UNTIL_USERS comptes (surchargeable sur Render),
// tout le monde peut chatter librement. Le compte est mis en cache 10 min.
// Passé le seuil, le gating Premium/add-on historique se réapplique tout seul.
// 17/12/2026 — 1 000 comptes dépassés. Daniel : « Oui, garde gratuit » → seuil par défaut porté à 100 000 (la 1re vraie
// vente est venue d'une réservation directe, sans candidature). Remettre payant : CHAT_FREE_UNTIL_USERS=1000 sur Render.
const CHAT_FREE_UNTIL_USERS = Number(process.env.CHAT_FREE_UNTIL_USERS || 100000);
let _launchCache = { at: 0, free: true };
async function isLaunchPhase() {
  if (!(CHAT_FREE_UNTIL_USERS > 0)) return false;
  const now = Date.now();
  if (now - _launchCache.at < 10 * 60 * 1000) return _launchCache.free;
  try {
    const [o, s, w] = await Promise.all([
      Owner.estimatedDocumentCount(),
      Sitter.estimatedDocumentCount(),
      Walker.estimatedDocumentCount(),
    ]);
    _launchCache = { at: now, free: (o + s + w) < CHAT_FREE_UNTIL_USERS };
  } catch (_) {
    _launchCache = { at: now, free: _launchCache.free };
  }
  return _launchCache.free;
}

async function isStaffUser(userId, userModel) {
  const Model = MODEL_CTOR[userModel];
  if (!Model) return false;
  const doc = await Model.findById(userId).select('isStaff').lean();
  return !!(doc && doc.isStaff);
}

/**
 * Returns a compact descriptor of the user's chat access:
 *   { hasPremium, hasChatAddon, hasAny }
 *
 * v23.1 part 237 — Daniel : "gros bug message chat marche pas".
 * ROOT CAUSE : ce service avait son propre check different du middleware
 * chatAccess.js (v228 bypass aggressif). Resultat : meme avec un
 * PawFollow actif + email staff hardcode + bypass middleware OK, le
 * SERVICE rejetait avec 402 CHAT_ACCESS_REQUIRED quand sendMessage
 * etait appele. Maintenant on aligne les memes 5 niveaux de bypass.
 */
async function getChatAccess(userId, userModelOrRole) {
  const userModel =
    ROLE_TO_MODEL[userModelOrRole] ||
    (['Owner', 'Sitter', 'Walker'].includes(userModelOrRole)
      ? userModelOrRole
      : 'Owner');

  const now = new Date();

  // v23.1 part 237 — email whitelist hardcoded staff + STAFF_EMAILS env.
  // Lookup user once for email + isStaff check.
  const Model = MODEL_CTOR[userModel];
  const me = Model ? await Model.findById(userId).select('isStaff email').lean() : null;
  const staff = !!(me && me.isStaff);
  const HARDCODED_STAFF_EMAILS = new Set(['dadaciao84@gmail.com']);
  const envStaffEmails = String(process.env.STAFF_EMAILS || '')
    .split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  const emailLower = String(me?.email || '').toLowerCase();
  const isStaffByEmail = !!emailLower && (
    HARDCODED_STAFF_EMAILS.has(emailLower) ||
    envStaffEmails.includes(emailLower)
  );

  // v23.1 part 237 — hasActivePawFollow check (userId-only, no userModel
  // filter) + ANY active UserSubscription fallback (for legacy docs
  // without userModel field).
  let iHavePawFollow = false;
  let anyActiveSub = false;
  try {
    const { hasActivePawFollow } = require('../models/UserSubscription');
    iHavePawFollow = await hasActivePawFollow(userId);
  } catch (_) {/* defensive */}
  try {
    // v450 — Daniel : PawSpot (pawspotExpiry) doit aussi débloquer le chat.
    // L'ancien check ne regardait que currentPeriodEnd → un abo PawSpot SEUL
    // ratait. On détecte par DATE sur les 4 timers (PawFollow / PawFamily /
    // PawSpot / Premium) via le helper partagé.
    const { hasAnyActiveSubscription } = require('../models/UserSubscription');
    anyActiveSub = await hasAnyActiveSubscription(userId);
  } catch (_) {/* defensive */}

  const [sub, addon] = await Promise.all([
    UserSubscription.findOne({ userId, userModel })
      .select('status currentPeriodEnd')
      .lean(),
    UserChatAddon.findOne({ userId, userModel })
      .select('status currentPeriodEnd')
      .lean(),
  ]);

  const hasPremium =
    !!sub &&
    sub.status === 'active' &&
    sub.currentPeriodEnd &&
    new Date(sub.currentPeriodEnd) > now;

  const hasChatAddon =
    !!addon &&
    addon.status === 'active' &&
    addon.currentPeriodEnd &&
    new Date(addon.currentPeriodEnd) > now;

  // v23.1 part 237 — bypass chain aligned with chatAccess.js middleware :
  //   - isStaff DB flag
  //   - email whitelist (HARDCODED + env)
  //   - hasActivePawFollow (no userModel filter)
  //   - ANY active UserSubscription
  //   - legacy hasPremium (userModel-filtered) | hasChatAddon
  //   - v550 : phase de lancement (< CHAT_FREE_UNTIL_USERS comptes) → libre
  const launch = await isLaunchPhase();
  const anyBypass = staff || isStaffByEmail || iHavePawFollow || anyActiveSub || launch;

  return {
    hasPremium: hasPremium || anyBypass,
    hasChatAddon: hasChatAddon || anyBypass,
    hasAny: hasPremium || hasChatAddon || anyBypass,
    isStaff: staff || isStaffByEmail,
    launchPhase: launch,
  };
}

/**
 * Convenience boolean — true when the user can chat beyond the basic
 * paid-booking support chat (i.e. friend chat / pre-booking chat).
 */
async function canChatFreely(userId, userModelOrRole) {
  const access = await getChatAccess(userId, userModelOrRole);
  return access.hasAny;
}

// ─── v565 §4 — verrou du partage de contacts (téléphone / adresse) ─────────
// Daniel (14/09) : gratuit jusqu'à CONTACTS_FREE_UNTIL_USERS comptes (700 par
// défaut), puis l'échange de téléphone/adresse se verrouille côté serveur
// (sans rebuild) et ne se débloque qu'après une réservation PAYÉE entre les
// deux personnes ou un abonnement actif de l'expéditeur (ou staff).
// Indépendant de la phase de lancement du chat (CHAT_FREE_UNTIL_USERS).
const CONTACTS_FREE_UNTIL_USERS = Number(process.env.CONTACTS_FREE_UNTIL_USERS || 700);
let _contactsCache = { at: 0, locked: false };
async function isContactsLockedGlobally() {
  if (!(CONTACTS_FREE_UNTIL_USERS > 0)) return false;
  const now = Date.now();
  if (now - _contactsCache.at < 10 * 60 * 1000) return _contactsCache.locked;
  try {
    const [o, s, w] = await Promise.all([
      Owner.estimatedDocumentCount(),
      Sitter.estimatedDocumentCount(),
      Walker.estimatedDocumentCount(),
    ]);
    _contactsCache = { at: now, locked: (o + s + w) >= CONTACTS_FREE_UNTIL_USERS };
  } catch (_) {
    _contactsCache = { at: now, locked: _contactsCache.locked };
  }
  return _contactsCache.locked;
}

const HARDCODED_STAFF_EMAILS = new Set(['dadaciao84@gmail.com']);
function _staffEmailSet() {
  const set = new Set(HARDCODED_STAFF_EMAILS);
  String(process.env.STAFF_EMAILS || '')
    .split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
    .forEach((e) => set.add(e));
  return set;
}

/**
 * Débloquage « global » de l'expéditeur (indépendant du correspondant) :
 * staff (drapeau ou e-mail) OU abonnement actif (PawPremium / PawFollow /
 * Famille / PawSpot, par date) OU add-on chat actif — cherché sur les 3 docs
 * de la personne (identityGroup).
 *
 * 06/12 — « abonnement actif » = abonnement PAYÉ (utils/paidSubscription0612) :
 * un Premium offert (admin, promo, PawPoints) n'ouvre plus. CONTACTS_PAID_SUB_0612=off
 * revient à « tout abonnement actif ».
 */
async function hasContactsUnlock(userId) {
  // 657 — une seule fois par requête de lecture (elle était relue pour chaque réservation et par chaque masque),
  // et les trois recherches partent ensemble ; l'ordre de priorité staff > abonnement > add-on est le même.
  const rm657 = require('../utils/requestMemo657');
  if (rm657.active657()) return rm657.memo657(`unlock:${String(userId)}`, () => _hasContactsUnlockFast657(userId));
  return _hasContactsUnlock(userId);
}

async function _hasContactsUnlockFast657(userId) {
  const { identityGroup } = require('../utils/identityGroup');
  const g = await identityGroup(userId);
  const now = new Date();
  const staffEmails = _staffEmailSet();
  const staffP = (async () => {
    try {
      const docs = (await Promise.all([Owner, Sitter, Walker].map((M) =>
        M.find({ _id: { $in: g.ids } }).select('isStaff email').lean(),
      ))).flat();
      return docs.some((d) => d.isStaff === true || (d.email && staffEmails.has(String(d.email).toLowerCase())));
    } catch (_) { return false; }
  })();
  const subP = (async () => {
    try {
      const { hasAnyActiveSubscription } = require('../models/UserSubscription');
      const paid0612 = require('../utils/paidSubscription0612');
      if (paid0612.enabled()) {
        const subs = await UserSubscription.find({ userId: { $in: g.ids } })
          .select('currentPeriodEnd familyExpiry pawspotExpiry premiumExpiry history payments').lean();
        return paid0612.isPaidActivePerson(subs, now);
      }
      for (const id of g.ids) {
        // eslint-disable-next-line no-await-in-loop
        if (await hasAnyActiveSubscription(id)) return true;
      }
      return false;
    } catch (_) { return false; }
  })();
  const addonP = (async () => {
    try {
      const [addon, legacy] = await Promise.all([
        UserChatAddon.findOne({ userId: { $in: g.ids }, status: 'active', currentPeriodEnd: { $gt: now } }).select('_id').lean(),
        UserSubscription.findOne({ userId: { $in: g.ids }, chatAddonActive: true, chatAddonExpiresAt: { $gt: now } }).select('_id').lean(),
      ]);
      return !!(addon || legacy);
    } catch (_) { return false; }
  })();
  if (await staffP) return { unlocked: true, reason: 'staff' };
  if (await subP) return { unlocked: true, reason: 'subscription' };
  if (await addonP) return { unlocked: true, reason: 'chat_addon' };
  return { unlocked: false, reason: null };
}

async function _hasContactsUnlock(userId) {
  const { identityGroup } = require('../utils/identityGroup');
  const g = await identityGroup(userId);
  const now = new Date();
  const staffEmails = _staffEmailSet();
  try {
    const docs = (await Promise.all([Owner, Sitter, Walker].map((M) =>
      M.find({ _id: { $in: g.ids } }).select('isStaff email').lean(),
    ))).flat();
    if (docs.some((d) => d.isStaff === true || (d.email && staffEmails.has(String(d.email).toLowerCase())))) {
      return { unlocked: true, reason: 'staff' };
    }
  } catch (_) { /* on continue avec les abonnements */ }
  try {
    const { hasAnyActiveSubscription } = require('../models/UserSubscription');
    const paid0612 = require('../utils/paidSubscription0612');
    if (paid0612.enabled()) {
      // 06/12 — un abonnement OFFERT (cadeau admin, code promo, PawPoints) n'ouvre plus
      // les contacts. Décision sur l'ENSEMBLE des profils de la personne : la synchro
      // entre profils recopie les dates sans les lignes d'historique.
      const subs = await UserSubscription.find({ userId: { $in: g.ids } })
        .select('currentPeriodEnd familyExpiry pawspotExpiry premiumExpiry history payments').lean();
      if (paid0612.isPaidActivePerson(subs, now)) return { unlocked: true, reason: 'subscription' };
    } else for (const id of g.ids) {
      // eslint-disable-next-line no-await-in-loop
      if (await hasAnyActiveSubscription(id)) return { unlocked: true, reason: 'subscription' };
    }
  } catch (_) { /* défensif */ }
  try {
    const addon = await UserChatAddon.findOne({
      userId: { $in: g.ids }, status: 'active', currentPeriodEnd: { $gt: now },
    }).select('_id').lean();
    if (addon) return { unlocked: true, reason: 'chat_addon' };
    const legacy = await UserSubscription.findOne({
      userId: { $in: g.ids }, chatAddonActive: true, chatAddonExpiresAt: { $gt: now },
    }).select('_id').lean();
    if (legacy) return { unlocked: true, reason: 'chat_addon' };
  } catch (_) { /* défensif */ }
  return { unlocked: false, reason: null };
}

/**
 * 656 — la personne a-t-elle un abonnement en cours mais seulement OFFERT ? Information
 * d'affichage pour la feuille « contacts verrouillés » de l'app (bouton « Voir les
 * abonnements » masqué). Ne décide de rien : le verrou reste evaluateContactsAccess.
 * Tout doute → false (le bouton reste affiché, comme avant).
 */
async function hasOfferedSubscriptionOnly(userId) {
  try {
    const paid0612 = require('../utils/paidSubscription0612');
    if (!paid0612.enabled()) return false;
    const { identityGroup } = require('../utils/identityGroup');
    const g = await identityGroup(userId);
    const subs = await UserSubscription.find({ userId: { $in: g.ids } })
      .select('currentPeriodEnd familyExpiry pawspotExpiry premiumExpiry history payments').lean();
    return paid0612.isOfferedOnlyPerson(subs, new Date());
  } catch (_) {
    return false;
  }
}

/** Réservation PAYÉE entre deux personnes, quel que soit le rôle de chacune. */
async function hasPaidBookingBetween(userIdA, userIdB) {
  if (!userIdA || !userIdB) return false;
  // 657 — une seule fois par paire et par requête de lecture (peut avoir été posée en lot : primePairs657).
  const rm657 = require('../utils/requestMemo657');
  if (rm657.active657()) return rm657.memo657(`paid:${rm657.idStr(userIdA)}:${rm657.idStr(userIdB)}`, () => _hasPaidBookingBetween(userIdA, userIdB));
  return _hasPaidBookingBetween(userIdA, userIdB);
}

async function _hasPaidBookingBetween(userIdA, userIdB) {
  const { identityGroup } = require('../utils/identityGroup');
  const Booking = require('../models/Booking');
  const [ga, gb] = await Promise.all([identityGroup(userIdA), identityGroup(userIdB)]);
  const A = ga.ids;
  const B = gb.ids;
  const paid = await Booking.exists({
    $and: [
      { $or: [{ paymentStatus: 'paid' }, { status: 'paid' }, { status: 'completed', paymentStatus: 'paid' }] },
      {
        $or: [
          { ownerId: { $in: A }, $or: [{ sitterId: { $in: B } }, { walkerId: { $in: B } }] },
          { ownerId: { $in: B }, $or: [{ sitterId: { $in: A } }, { walkerId: { $in: A } }] },
        ],
      },
    ],
  });
  return !!paid;
}

/**
 * Décision complète pour share-phone / share-address.
 * @returns {{ locked: boolean, reason: string|null, threshold: number }}
 *   reason ∈ 'below_threshold' | 'staff' | 'subscription' | 'chat_addon' | 'paid_booking' | 'locked'
 */
async function evaluateContactsAccess({ userId, otherUserId }) {
  const threshold = CONTACTS_FREE_UNTIL_USERS;
  if (!(await isContactsLockedGlobally())) return { locked: false, reason: 'below_threshold', threshold };
  const unlock = await hasContactsUnlock(userId);
  if (unlock.unlocked) return { locked: false, reason: unlock.reason, threshold };
  if (otherUserId && (await hasPaidBookingBetween(userId, otherUserId))) {
    return { locked: false, reason: 'paid_booking', threshold };
  }
  return { locked: true, reason: 'locked', threshold };
}

// ─── 25/11/2026 (BOB, accord de Daniel) — chat libre entre un propriétaire et SES candidats ──
// Constat : 747 comptes, +347 profils en 30 jours → le seuil CHAT_FREE_UNTIL_USERS (1 000)
// tombait dans ~3 semaines, et plus aucun propriétaire sans abonnement n'aurait pu poser une
// question à un gardien AVANT de payer : un mur juste avant la première vente.
// Règle : dès qu'une candidature existe entre ce propriétaire et ce prestataire (quel que soit
// son statut), les deux peuvent s'écrire, sans abonnement ni réservation payée.
// Coupe-circuit sans republier : CHAT_CANDIDATES_FREE_2511=off sur Render.
async function hasCandidateLink2511({ ownerId, sitterId, walkerId, providerId } = {}) {
  try {
    if (String(process.env.CHAT_CANDIDATES_FREE_2511 || '').toLowerCase() === 'off') return false;
    const idOf = (v) => (v ? String(v._id || v) : '');
    const owner = idOf(ownerId);
    const providers = [idOf(providerId), idOf(sitterId), idOf(walkerId)].filter(Boolean);
    if (!owner || !providers.length) return false;
    const Application = require('../models/Application');
    const found = await Application.exists({
      ownerId: owner,
      $or: [{ sitterId: { $in: providers } }, { walkerId: { $in: providers } }],
    });
    if (found) return true;
    // 08/12 (ZOE, lot C) — une demande de réservation DIRECTE entre eux (sans
    // candidature) est aussi un lien : le propriétaire qui attend la réponse
    // ou qui doit payer peut écrire au gardien / promeneur, et inversement.
    // Coupe-circuit sans rebuild : CHAT_BOOKING_LINK_0812=off.
    if (String(process.env.CHAT_BOOKING_LINK_0812 || '').toLowerCase() === 'off') return false;
    const Booking = require('../models/Booking');
    const booked = await Booking.exists({
      ownerId: owner,
      $or: [{ sitterId: { $in: providers } }, { walkerId: { $in: providers } }],
    });
    return !!booked;
  } catch (_) {
    return false; // doute → règles habituelles
  }
}

module.exports = {
  hasCandidateLink2511,
  getChatAccess,
  canChatFreely,
  isLaunchPhase,
  ROLE_TO_MODEL,
  // v565 §4
  CONTACTS_FREE_UNTIL_USERS,
  isContactsLockedGlobally,
  hasContactsUnlock,
  hasOfferedSubscriptionOnly,
  hasPaidBookingBetween,
  evaluateContactsAccess,
};
