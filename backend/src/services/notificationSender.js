const path = require('path');
const fs = require('fs');
const Owner = require('../models/Owner');
const Sitter = require('../models/Sitter');
const Walker = require('../models/Walker');
const { createNotificationSafe } = require('./notificationService');
const { sendEmail, buildNotificationEmailHtml, kycLineFor1711 } = require('./emailService');
const { render } = require('../utils/i18nTemplate');
const firebaseAdmin = require('../config/firebaseAdmin');
const { decrypt } = require('../utils/encryption');
const { emitToUser, isUserOnline } = require('../sockets/emitter');

// v448 — AUDIT MESSAGERIE : types pour lesquels l'email n'est envoyé QUE si le
// destinataire est HORS LIGNE (règle produit « email uniquement si hors ligne »).
// On cible les MESSAGES (haut volume + cause des emails 10-20 min de retard et
// du « email reçu alors que je suis dans le chat »). Les emails TRANSACTIONNELS
// (paiement, KYC, retrait, payout, avis...) ne sont PAS gatés → toujours envoyés
// (ce sont des reçus importants). Comparaison en minuscules.
const PRESENCE_GATED_EMAIL_TYPES = new Set(['new_message']);
// 610 (ZOE, 04/10) — types JAMAIS envoyés par e-mail (in-app + push seulement).
// Règle de Daniel du 28/09 : aucun e-mail en plus aux inscrits.
const NO_EMAIL_TYPES = new Set(['good_samaritan_premium', 'handover_code_sent_672', ...require('../utils/preMeetText667').TYPES]); // 672 — code envoyé : jamais d'e-mail // 667 — rencontre gratuite : jamais d'e-mail
const logger = require('../utils/logger');

const SUPPORTED_LOCALES = ['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl']; // v546 — polonais
// v18.5 — fallback changé de 'en' vers 'fr'. HoPetSit est lancé sur le
// marché francophone (Daniel) ; la majorité des users n'ont pas encore
// `language` renseigné côté DB et tombaient sur l'anglais par défaut
// (notif "A provider sent you a request."). FR reste un fallback plus
// utile ; les users réellement anglophones ont leur `language='en'`
// chargé via updateProfile.
const FALLBACK_LOCALE = 'fr';

// ─── v565 §2 — préférences de notification (son + catégories) ───────────────
// Contrat docs/v565_contracts.md §2 : stockage `notificationPrefs` sur les 3
// docs de la personne ; catégorie désactivée → PAS de push ni d'e-mail (la
// notification in-app reste créée) ; son → APNs `aps.sound`, canal Android
// `hopetsit_<son>` + `data.sound` pour l'affichage au premier plan.
const NOTIFICATION_SOUNDS = ['default', 'frog', 'bark', 'meow', 'tweet', 'vibrate', 'silent']; // tweet = hibou
const NOTIFICATION_CATEGORIES = [
  'messages', 'bookings', 'payments', 'friends', 'pawmap', 'live', 'reviews', 'subscriptions',
];
const defaultNotificationPrefs = () => ({
  sound: 'default', // 18/12 — Daniel : « Oui, nouveau son » = son HoPetSit par défaut (avant : grenouille)
  categories: Object.fromEntries(NOTIFICATION_CATEGORIES.map((c) => [c, true])),
  // 664 (Daniel, 13/12 : « rajoute la ligne e-mail, oui ou non ») — recevoir AUSSI les notifications par e-mail.
  // Coupé : plus aucun e-mail de notification, de relance ou de conseil ; la cloche et le push restent. Les e-mails de
  // sécurité (code de connexion, mot de passe, changement d'adresse) ne passent pas par ici et partent toujours.
  email: true,
});
/** Objet complet (défauts + valeurs fournies), tolérant aux entrées partielles. */
const normalizeNotificationPrefs = (raw) => {
  const out = defaultNotificationPrefs();
  if (!raw || typeof raw !== 'object') return out;
  const sound = String(raw.sound || '').toLowerCase().trim();
  if (NOTIFICATION_SOUNDS.includes(sound)) out.sound = sound;
  const cats = raw.categories && typeof raw.categories === 'object' ? raw.categories : {};
  for (const c of NOTIFICATION_CATEGORIES) {
    if (cats[c] === false || cats[c] === 'false' || cats[c] === 0) out.categories[c] = false;
    else if (cats[c] === true || cats[c] === 'true' || cats[c] === 1) out.categories[c] = true;
  }
  if (raw.email === false || raw.email === 'false' || raw.email === 0) out.email = false;
  return out;
};
/** Vrai si le doc porte des préférences explicites (pas seulement des défauts Mongoose absents). */
const hasExplicitPrefs = (doc) =>
  !!(doc && doc.notificationPrefs && typeof doc.notificationPrefs === 'object' &&
    (doc.notificationPrefs.sound || doc.notificationPrefs.categories || typeof doc.notificationPrefs.email === 'boolean'));

/**
 * Catégorie d'un type de notification — mappage FIGÉ par le contrat §2 :
 *   messages = NEW_MESSAGE, CHAT_AUTO_WELCOME, chat_addon_activated, BOOKING_PAID_CHAT_UNLOCKED
 *   bookings = booking_*, application_*, service_*, VISIT_REPORT, BOOKING_*, walk_*, new_request_nearby, new_request_for_you, handover_*
 *   payments = PAYMENT_*, payout_*, withdrawal_*, wallet_credited, kyc_payment_succeeded, REFERRAL_CREDITED
 *   friends = friend_*, family_* ; pawmap = lost_pet_sighting, sos_pet_nearby, map_boost_activated, profile_boost_activated
 *   live = live_tracking_*, live_still_active, live_session_ended ; reviews = NEW_REVIEW, PREMIUM_ACHIEVED, TOP_SITTER_ACHIEVED
 *   subscriptions = subscription_activated, kyc_verified, kyc_rejected ; inconnu = bookings.
 */
const EXACT_CATEGORY = {
  NEW_MESSAGE: 'messages', CHAT_AUTO_WELCOME: 'messages', chat_addon_activated: 'messages',
  BOOKING_PAID_CHAT_UNLOCKED: 'messages',
  admin_private_2712: 'messages', // 676 — un message de l'équipe suit le réglage « messages », plus « réservations »
  VISIT_REPORT: 'bookings', new_request_nearby: 'bookings',
  new_request_for_you: 'bookings', // 28/09 (NEO) — « Demander à <prénom> »
  wallet_credited: 'payments', kyc_payment_succeeded: 'payments', REFERRAL_CREDITED: 'payments',
  kyc_reminder_2312: 'payments', // 23/12 — « finis ta vérification » à qui a payé sans finir (services/kycReminder2312)
  app_update_668: 'bookings',
  app_update_675: 'bookings', // 22/12 — « mets à jour » aux iPhone (1.70)
  app_update_664: 'bookings', // 13/12 — « mets à jour l'app »
  app_update_0912: 'payments', // 09/12 — « mets à jour l'app : paiements CB et IBAN à jour »
  lost_pet_sighting: 'pawmap', sos_pet_nearby: 'pawmap', map_boost_activated: 'pawmap',
  profile_boost_activated: 'pawmap',
  pawspot_validated: 'pawmap', pawspot_popular: 'pawmap', // v567 — récompenses PawSpot
  good_samaritan_premium: 'pawmap', // 610 — geste du bon Samaritain
  live_still_active: 'live', live_session_ended: 'live',
  NEW_REVIEW: 'reviews', PREMIUM_ACHIEVED: 'reviews', TOP_SITTER_ACHIEVED: 'reviews',
  subscription_activated: 'subscriptions', subscription_gift_669: 'subscriptions', kyc_verified: 'subscriptions', kyc_rejected: 'subscriptions',
  kyc_confirm_2312: 'subscriptions', // 23/12 — « confirme ton badge » (utils/kycConfirm2312), rangée avec kyc_verified
};
const PREFIX_CATEGORY = [
  ['booking_', 'bookings'], ['application_', 'bookings'], ['service_', 'bookings'],
  ['BOOKING_', 'bookings'], ['walk_', 'bookings'], ['handover_', 'bookings'],
  ['PAYMENT_', 'payments'], ['payout_', 'payments'], ['withdrawal_', 'payments'],
  ['friend_', 'friends'], ['family_', 'friends'],
  ['live_tracking_', 'live'],
];
const categoryForType = (type) => {
  const t = String(type || '');
  if (EXACT_CATEGORY[t]) return EXACT_CATEGORY[t];
  for (const [prefix, cat] of PREFIX_CATEGORY) {
    if (t.startsWith(prefix)) return cat;
  }
  // Repli insensible à la casse (n'altère aucun mappage listé ci-dessus).
  const lower = t.toLowerCase();
  for (const [k, cat] of Object.entries(EXACT_CATEGORY)) {
    if (k.toLowerCase() === lower) return cat;
  }
  for (const [prefix, cat] of PREFIX_CATEGORY) {
    if (lower.startsWith(prefix.toLowerCase())) return cat;
  }
  return 'bookings';
};

const { sameDocs676 } = require('../utils/identityGroup'); // 677 — jamais un profil jamais confirmé créé à part
/** Profil fermé par l'admin (banni ou suspendu). */
const closed677 = (d) => !!d && ['banned', 'suspended'].includes(String(d.status || ''));
/**
 * Un AUTRE profil de la personne, fermé : ses téléphones ne sonnent plus pour les notifications du profil visé (A6).
 * Le profil visé lui-même garde les siens, même fermé : c'est la règle du 30/12 (utils/closedAccount3012) — rien du chat ne
 * part vers un compte fermé (coupé plus haut, dans sendNotification), mais un remboursement doit encore pouvoir le prévenir.
 */
const closedOther677 = (d, userId) => closed677(d) && String(d._id) !== String(userId);

/**
 * Préférences de la personne : sur le doc résolu, sinon sur ses frères
 * (même email / oldId / _id) — même famille que gatherFcmTokens (v407).
 */
const resolveNotificationPrefsAcrossRoles = async (primary, userId) => {
  if (hasExplicitPrefs(primary)) return normalizeNotificationPrefs(primary.notificationPrefs);
  try {
    const or = [{ _id: userId }];
    if (primary?.email) or.push({ email: primary.email });
    if (primary?.oldId != null) or.push({ oldId: primary.oldId });
    const [owners, sitters, walkers] = await Promise.all([
      Owner.find({ $or: or }).select('notificationPrefs verified oldId').lean(),
      Sitter.find({ $or: or }).select('notificationPrefs verified oldId').lean(),
      Walker.find({ $or: or }).select('notificationPrefs verified oldId').lean(),
    ]);
    const withPrefs = sameDocs676(userId, [...owners, ...sitters, ...walkers]).find(hasExplicitPrefs);
    return normalizeNotificationPrefs(withPrefs ? withPrefs.notificationPrefs : null);
  } catch (e) {
    logger.warn(`[notif.prefs] cross-role prefs lookup failed : ${e?.message || e}`);
    return defaultNotificationPrefs();
  }
};

/** Champs FCM dérivés du son choisi (contrat §2 / §1 pour les canaux). */
const pushSoundConfig = (sound) => {
  // v567 — canaux Android « _v2 » : ceux des builds ≤ 566 ont été créés muets
  // sur les téléphones passés par le build 565 (sons absents de l'AAB) et
  // Android fige un canal à vie. Une ancienne app qui ne connaît pas le canal
  // v2 retombe sur le canal par défaut de son manifeste ; un fichier son
  // absent côté iOS retombe sur le son système.
  const s = NOTIFICATION_SOUNDS.includes(sound) ? sound : 'default';
  if (s === 'default') {
    return {
      android: { channelId: 'hopetsit_default_v2', sound: 'chime' },
      apnsSound: 'chime.caf',
      dataSound: 'default',
    };
  }
  if (s === 'vibrate' || s === 'silent') {
    // Canaux dédiés (vibration seule / silencieux) ; aucun champ `sound`.
    return { android: { channelId: `hopetsit_${s}_v2` }, apnsSound: null, dataSound: s };
  }
  return {
    android: { channelId: `hopetsit_${s}_v2`, sound: s },
    apnsSound: `${s}.caf`,
    dataSound: s,
  };
};

const catalogCache = {};

const loadCatalog = (locale) => {
  if (catalogCache[locale]) return catalogCache[locale];
  try {
    const file = path.join(__dirname, '..', 'locales', locale, 'notifications.json');
    const raw = fs.readFileSync(file, 'utf8');
    const json = { ...require('../utils/preMeetText667').catalogFor(locale), ...JSON.parse(raw || '{}') }; // 667 — rencontre gratuite
    catalogCache[locale] = json;
    return json;
  } catch (e) {
    logger.error('[notif.catalog] notifications.json unavailable locale=' + locale);
    catalogCache[locale] = require('../utils/preMeetText667').catalogFor(locale);
    return catalogCache[locale];
  }
};

// v23.1.293 — Daniel : "les notifs ne sont pas traduites". CAUSE : user.language
// est souvent stocké en MOT COMPLET ("English", "German", "Português"…). Le
// simple slice(0,2) donnait "ge"/"po"/"sp" → codes invalides → fallback FR pour
// tout le monde. On mappe d'abord les noms complets (FR/EN/natifs) vers le code,
// puis on retombe sur le préfixe 2 lettres (gère "fr-FR", "es_ES", "en").
const LANGUAGE_NAME_TO_LOCALE = {
  french: 'fr', francais: 'fr', 'français': 'fr', fr: 'fr',
  english: 'en', anglais: 'en', en: 'en',
  spanish: 'es', espanol: 'es', 'español': 'es', espagnol: 'es', es: 'es',
  german: 'de', deutsch: 'de', allemand: 'de', de: 'de',
  italian: 'it', italiano: 'it', italien: 'it', it: 'it',
  portuguese: 'pt', portugues: 'pt', 'português': 'pt', portugais: 'pt', pt: 'pt',
  // v532 — le champ libre `language` peut contenir le nom natif (il est
  // proposé tel quel dans la liste des langues parlées du profil).
  korean: 'ko', coreen: 'ko', 'coréen': 'ko', '한국어': 'ko', ko: 'ko',
  japanese: 'ja', japonais: 'ja', '日本語': 'ja', ja: 'ja',
  polish: 'pl', polonais: 'pl', polski: 'pl', pl: 'pl', // v546
};
const resolveLocale = (userLanguage) => {
  const raw = String(userLanguage || '').toLowerCase().trim();
  if (!raw) return FALLBACK_LOCALE;
  if (LANGUAGE_NAME_TO_LOCALE[raw]) return LANGUAGE_NAME_TO_LOCALE[raw];
  const short = raw.slice(0, 2);
  return SUPPORTED_LOCALES.includes(short) ? short : FALLBACK_LOCALE;
};

const pickTemplate = (locale, type) => {
  const primary = loadCatalog(locale)[type];
  if (primary) return primary;
  return loadCatalog(FALLBACK_LOCALE)[type] || null;
};

// v530 — Daniel : « notifs mal traduites ». L'appLocale (langue UI synchronisée
// par l'app) n'était lue QUE sur le doc du rôle notifié/lecteur. Or l'app ne la
// synchronise que sur le rôle COURANT (PATCH /users/me/app-locale) → les 2
// autres profils de la même personne gardaient appLocale vide et retombaient
// sur le champ libre `language` (langues PARLÉES du profil, ex. « English »
// chez un utilisateur français) → notifs/push/emails en anglais. On cherche
// l'appLocale sur les 3 docs du groupe d'identité (même _id/email/oldId) —
// même famille de correctifs que gatherFcmTokens (v407) et identityGroup (v526).
const resolveAppLocaleAcrossRoles = async (primary, userId) => {
  if (primary?.appLocale) return primary.appLocale;
  try {
    const or = [{ _id: userId }];
    if (primary?.email) or.push({ email: primary.email });
    if (primary?.oldId != null) or.push({ oldId: primary.oldId });
    const [owners, sitters, walkers] = await Promise.all([
      Owner.find({ $or: or }).select('appLocale verified oldId').lean(),
      Sitter.find({ $or: or }).select('appLocale verified oldId').lean(),
      Walker.find({ $or: or }).select('appLocale verified oldId').lean(),
    ]);
    const withLocale = sameDocs676(userId, [...owners, ...sitters, ...walkers]).find((d) => d.appLocale);
    return withLocale ? withLocale.appLocale : null;
  } catch (e) {
    logger.warn(`[notif.locale] cross-role appLocale lookup failed : ${e?.message || e}`);
    return null;
  }
};

// 619 (BOB, 19/10/2026, capture de Daniel) — un e-mail « partage en direct
// depuis 22 h » est parti vers anthony@gmail.com, adresse inventée à
// l'inscription, jamais vérifiée → retour « Address not found ». Chaque retour
// abîme la réputation de hopetsit@gmail.com (145 comptes non vérifiés en base).
// Règle : pour un compte créé depuis la v565 (vérification fiable, 18/09) dont
// NI le profil NI ses frères (même e-mail) ne sont vérifiés, aucun e-mail de
// notification ne part (in-app et push inchangés). Les e-mails de vérification
// passent ailleurs (authController) et ne sont pas concernés. Coupe-circuit :
// EMAIL_UNVERIFIED_GUARD=off. En cas de doute (erreur base), l'e-mail part.
const UNVERIFIED_GUARD_SINCE = Date.parse('2026-09-18T00:00:00Z');
const UNVERIFIED_BYPASS_TYPES = new Set(['new_request_nearby', 'new_request_for_you']);
const unverifiedEmailBlocked = async (user, role) => {
  if (process.env.EMAIL_UNVERIFIED_GUARD === 'off') return false;
  if (!user || user.verified === true) return false;
  // 27/10/2026 (SAM, décision de Daniel) — propriétaire venu de la pub Meta : il reste NON vérifié
  // tant qu'il n'a pas cliqué, mais ses e-mails (candidatures, réservation, messages) DOIVENT
  // partir : c'est par eux qu'il revient choisir et payer. Le lien de ces e-mails ouvre sa session
  // et prouve la boîte au clic (routes/adLeads2210 /:id/confirm).
  if (role === 'owner' && user.adLeadAt) return false;
  const created = user.createdAt ? new Date(user.createdAt).getTime() : NaN;
  if (!Number.isFinite(created) || created < UNVERIFIED_GUARD_SINCE) return false;
  const stored = String(user.email || '').toLowerCase().trim();
  let plain = stored;
  try { plain = String(decrypt(user.email || '') || '').toLowerCase().trim(); } catch (_) { plain = stored; }
  const emails = [...new Set([stored, plain].filter(Boolean))];
  if (!emails.length) return true;
  const self = role === 'owner' ? Owner : role === 'walker' ? Walker : Sitter;
  const siblings = [Owner, Sitter, Walker].filter((M) => M !== self);
  try {
    const found = await Promise.all(siblings.map((M) => M.exists({ email: { $in: emails }, verified: true })));
    return !found.some(Boolean);
  } catch (_) { return false; }
};

/** 23/10 (BOB) — lien d'e-mail via ouverture de session pour un propriétaire issu de la pub. */
const leadOwnerEmailLink = async (role, userId, link, siteBase) => {
  try {
    if (role !== 'owner' || !userId || !link || typeof link !== 'string') return link;
    // 31/10 (LEO, feu vert BOB) — TOUT lien /application/<id> d'un propriétaire porte un jeton signé
    // (`k=`) : le site ouvre sa session sans mot de passe, même hors pub (utils/applicationLink3110).
    // Appliqué AVANT la réécriture « pub » ci-dessous, dont la cible `next=` garde donc le jeton.
    if (/\/application\/[a-f0-9]{24}(\?|$)/i.test(link)) {
      try { link = await require('../utils/applicationLink3110').withSignedApplicationLink(role, userId, link); } catch (_) { /* lien inchangé */ }
    }
    if (!link.startsWith(siteBase) || link.indexOf('/posts/confirmer') >= 0 || link.indexOf('/app/demande') >= 0) return link;
    const AdLead = require('../models/AdLead2210');
    // Sans connexion à la base (bancs de test à modèles simulés), Mongoose mettrait la requête
    // en attente 10 s : on ne réécrit pas le lien. En production la connexion est ouverte.
    if (AdLead.db && AdLead.db.readyState !== 1) return link;
    const lead = await AdLead.findOne({ ownerId: userId, confirmedAt: { $ne: null } }).select('_id').lean();
    if (!lead || !/^[a-f0-9]{32}$/.test(String(lead._id))) return link;
    const next = link.slice(siteBase.length) || '/';
    // 27/11/2026 (BOB, ordre de Daniel « je veux que les propriétaires passent par l'app », build 647) — même lien, mais
    // sous un chemin que l'app 647 ouvre elle-même (lien universel) : app installée → elle s'ouvre DÉJÀ CONNECTÉE sur la
    // demande ou la candidature ; sans app → la page /app/demande du site renvoie vers /posts/confirmer (inchangé).
    // ÉTEINT par défaut : à allumer (APP_DEMANDE_LINK_647=on) seulement quand la 647 est en vente sur les deux stores,
    // sinon une app plus ancienne s'ouvrirait sans savoir quoi faire du lien.
    // 29/11 (ZOE, contrôle avant bascule) — l'app 647 ne sait ouvrir que 4 familles de cibles (deep_link_service.dart,
    // safeNext647 : /application/<id>, /posts…, /chat…, /bookings…) ; toute autre cible (/pay?bookingId=…, /post/<id>,
    // /wallet, /identity…) finissait sur « Mes demandes » au lieu du bon écran. Ces cibles-là gardent le lien d'aujourd'hui.
    const appKnows647 = next.length <= 600 && (/^\/application\/[a-f0-9]{24}(\?|$)/i.test(next)
      || (/^\/posts(\/|\?|$)/.test(next) && !/^\/posts\/confirmer(\/|\?|$)/.test(next))
      || /^\/(chat|bookings)(\/|\?|$)/.test(next));
    const page647 = appKnows647 && String(process.env.APP_DEMANDE_LINK_647 || '').trim().toLowerCase() === 'on' ? '/app/demande' : '/posts/confirmer';
    return `${siteBase}${page647}?l=${lead._id}&next=${encodeURIComponent(next)}`;
  } catch (e) {
    logger.warn(`[notif.email.lead] lien non réécrit : ${e?.message || e}`);
    return link;
  }
};

const resolveUser = async (role, userId) => {
  // Session v17 — walker added as first-class recipient alongside
  // owner/sitter. Notifications were silently dropped for walker before:
  // the template catalog had entries, but resolveUser returned null and
  // sendNotification bailed out with a "user not found" warning.
  const Model =
    role === 'sitter' ? Sitter :
    role === 'owner' ? Owner :
    role === 'walker' ? Walker :
    null;
  if (!Model) return null;
  const primary = await Model.findById(userId).select('email language appLocale fcmTokens fcmDevices name oldId notificationPrefs verified createdAt adLeadAt kycStatus identityVerification').lean();
  if (primary) return primary;

  // v23.1 part 49 — cross-collection fallback. The destructive switchRole
  // flow deletes the old role's doc and creates a new one in the target
  // collection. Bookings created BEFORE the switch still reference the
  // OLD userId, which now lives in a different collection (e.g. an Owner
  // who switched to Walker — Owner.findById returns null but the same
  // _id exists in Walker). Without this fallback, payment notifs to the
  // owner of an old booking go silently dropped : the booking points
  // to "owner X1", X1 has been migrated to Walker collection, owner
  // collection lookup returns null → notif skipped.
  //
  // We search the other 2 collections by _id ; if found we return it
  // even though the role mismatch is logged at the call site so we know.
  // The recipient still gets the notification on their device (FCM
  // tokens move with the doc on switchRole for owner — see the
  // userController.switchRole owner branch).
  const fallbackModels = [Owner, Sitter, Walker].filter((m) => m !== Model);
  for (const Fb of fallbackModels) {
    try {
      const found = await Fb.findById(userId).select('email language appLocale fcmTokens fcmDevices name oldId notificationPrefs verified createdAt adLeadAt kycStatus identityVerification').lean();
      if (found) {
        logger.warn(
          `[notif.fallback] user ${userId} expected in ${role} collection but ` +
          `found in ${Fb.modelName} (likely a switchRole migration). ` +
          `Notification will still be delivered.`,
        );
        return found;
      }
    } catch (_) { /* try next */ }
  }
  return null;
};

/**
 * v407 — Daniel : "push tel pas reçu alors que l'email oui" (demande de suivi).
 * CAUSE RACINE : registerFcmToken écrit le token UNIQUEMENT sur le doc du rôle
 * COURANT. Avec 1 compte = 3 profils (Owner/Sitter/Walker séparés), notifier le
 * rôle X lit X.fcmTokens — vides si le token a été enregistré sous un autre
 * rôle → sendPush saute ("no_tokens"). L'email partait quand même (résolu
 * cross-collection). FIX : on UNIT les fcmTokens des 3 docs de la MÊME personne
 * (même email / oldId / _id) avant d'envoyer le push → le push atteint le
 * device quel que soit le rôle sous lequel le token a été enregistré.
 * Bénéficie à TOUTES les notifs push, pas seulement au suivi.
 */
// v566 — badge chiffré iOS : réservé aux jetons enregistrés par une app iOS de build
// ≥ 566 (elle sait remettre le badge au bon nombre via le canal natif `hopetsit/badge`).
// Une app plus ancienne garderait un badge figé → on ne lui en envoie pas.
const BADGE_MIN_IOS_BUILD = 566;
const isBadgeCapableDevice = (d) =>
  !!d && !!d.token && String(d.platform || '').toLowerCase() === 'ios' &&
  Number(d.appBuild || 0) >= BADGE_MIN_IOS_BUILD;

// v603 (ZOE) — appareils ACTIFS de la personne (jeton encore enregistré), sur ses
// 3 profils : plateforme + numéro de build, pour savoir si le lien d'un e-mail
// peut viser une cible propre au 602. Best-effort : erreur = [] (lien de repli).
const gatherActiveDevices = async (primary, userId) => {
  try {
    const docs = [primary || {}];
    const or = [{ _id: userId }];
    if (primary?.email) or.push({ email: primary.email });
    if (primary?.oldId) or.push({ oldId: primary.oldId });
    const found = await Promise.all([Owner, Sitter, Walker].map((M) =>
      M.find({ $or: or }).select('fcmTokens fcmDevices verified oldId status').lean()));
    sameDocs676(userId, found.flat().filter(Boolean)).filter((d) => !closedOther677(d, userId)).forEach((d) => docs.push(d)); // 677
    const byToken = new Map();
    docs.forEach((d) => {
      const live = new Set((d.fcmTokens || []).filter(Boolean));
      (d.fcmDevices || []).forEach((dev) => {
        if (dev && dev.token && live.has(dev.token)) byToken.set(dev.token, dev);
      });
      // Jeton sans fiche d'appareil (app très ancienne) : plateforme inconnue.
      live.forEach((t) => { if (!byToken.has(t)) byToken.set(t, { token: t, platform: '', appBuild: 0 }); });
    });
    return [...byToken.values()];
  } catch (e) {
    logger.warn(`[notif.email.link] appareils illisibles : ${e?.message || e}`);
    return [];
  }
};

const gatherFcmTokens = async (primary, userId) => {
  // 677 (A6) — le téléphone rangé sur un profil banni ou suspendu ne sonne plus parce qu'un AUTRE profil de la personne est
  // actif (closedOther677). Le profil visé garde ses propres téléphones, même fermé (règle du 30/12 : un remboursement doit
  // encore le prévenir ; le chat, lui, est coupé avant d'arriver ici). Un téléphone rangé AUSSI sur un profil actif sonne.
  const tokens = new Set((primary?.fcmTokens || []).filter(Boolean));
  const badgeTokens = new Set();
  // 610 — build de l'app par jeton (le plus récent connu) : l'app ≥ 610 affiche sur
  // l'icône le TOTAL des 3 profils, les apps 566-609 le compteur d'un profil.
  const buildByToken = new Map();
  // 663 — plateforme par jeton (trace des push : « 2 iPhone build 662, 1 Android »), jamais écrite avec le jeton.
  const platformByToken = new Map();
  const profileIds = new Set([String(userId)]);
  const noteBuild = (dev) => {
    if (!dev || !dev.token) return;
    const b = Number(dev.appBuild || 0);
    if (!buildByToken.has(dev.token) || b > buildByToken.get(dev.token)) {
      buildByToken.set(dev.token, b);
      if (dev.platform) platformByToken.set(dev.token, String(dev.platform));
    } else if (!platformByToken.has(dev.token) && dev.platform) platformByToken.set(dev.token, String(dev.platform));
  };
  (primary?.fcmDevices || []).forEach((d) => { noteBuild(d); if (isBadgeCapableDevice(d)) badgeTokens.add(d.token); });
  try {
    const or = [{ _id: userId }];
    if (primary?.email) or.push({ email: primary.email });
    if (primary?.oldId) or.push({ oldId: primary.oldId });
    const [owners, sitters, walkers] = await Promise.all([
      Owner.find({ $or: or }).select('fcmTokens fcmDevices verified oldId status').lean(),
      Sitter.find({ $or: or }).select('fcmTokens fcmDevices verified oldId status').lean(),
      Walker.find({ $or: or }).select('fcmTokens fcmDevices verified oldId status').lean(),
    ]);
    // 01/01/2027 (NEO, build 676) — un profil JAMAIS CONFIRMÉ créé à part avec l'adresse de quelqu'un d'autre ne reçoit plus
    // ses notifications (l'aperçu des messages est dedans). Même règle que les fils, même fonction, sur les profils lus
    // ci-dessus (ni lecture ni mémoire de plus). Une personne en règle garde tous ses téléphones. CHAT_VERIFIED_676=off.
    const all676 = [...owners, ...sitters, ...walkers];
    const keep676 = require('../utils/conversationIdentity599').samePerson676(userId, all676.filter((d) => d && d._id));
    all676.filter((d) => !closedOther677(d, userId) && (!keep676 || !d || !d._id || keep676.has(String(d._id)))).forEach((d) => {
      if (d && d._id) profileIds.add(String(d._id));
      (d.fcmTokens || []).forEach((t) => {
        if (t) tokens.add(t);
      });
      (d.fcmDevices || []).forEach((dev) => { noteBuild(dev); if (isBadgeCapableDevice(dev)) badgeTokens.add(dev.token); });
    });
  } catch (e) {
    logger.warn(`[notif.push] gatherFcmTokens failed : ${e?.message || e}`);
  }
  const list = Array.from(tokens);
  // Propriété non énumérable : les appelants existants continuent de recevoir un simple tableau.
  Object.defineProperty(list, 'badgeTokens', {
    value: new Set([...badgeTokens].filter((t) => tokens.has(t))), enumerable: false,
  });
  Object.defineProperty(list, 'buildByToken', { value: buildByToken, enumerable: false });
  // 663 (D) — appareils DÉCONNECTÉS qui ont gardé les alertes : push générique seulement (jamais un jeton déjà actif).
  const signedOut = [];
  try {
    const devs = await require('./pushTrace663').signedOutDevicesFor([...profileIds]);
    for (const dev of devs) {
      if (!dev || !dev.token || tokens.has(dev.token) || signedOut.includes(dev.token)) continue;
      signedOut.push(dev.token);
      if (!buildByToken.has(dev.token)) buildByToken.set(dev.token, Number(dev.appBuild || 0));
      if (!platformByToken.has(dev.token) && dev.platform) platformByToken.set(dev.token, String(dev.platform));
    }
  } catch (_) { /* aucun appareil déconnecté */ }
  Object.defineProperty(list, 'platformByToken', { value: platformByToken, enumerable: false });
  Object.defineProperty(list, 'signedOutTokens', { value: signedOut, enumerable: false });
  return list;
};

// 610 — valeur du badge pour un jeton : app ≥ 610 → total de la personne, sinon
// compteur du profil (comportement 566-609 inchangé).
const makeBadgeForToken = (buildByToken, roleCount, personCount) => (token) => {
  const { PERSON_BADGE_MIN_BUILD } = require('../utils/notifPerson610');
  const b = buildByToken && buildByToken.get ? Number(buildByToken.get(token) || 0) : 0;
  if (b >= PERSON_BADGE_MIN_BUILD && Number.isInteger(personCount)) return personCount;
  return Number.isInteger(roleCount) ? roleCount : null;
};

const { guardedBatch, expiredToken } = require('./pushBatch675');
const dispatchBatch = async (...args) => {
  const result = await guardedBatch(sendPushBatch, ...args);
  if (result.failureCount) logger.warn('[notif.batch] failed=' + result.failureCount);
  return result;
};

const sendPush = async (tokens, title, body, data, opts = {}) => {
  const all = (tokens || []).filter(Boolean);
  // 663 (D) — appareils déconnectés : un lot à part, texte générique (opts.generic).
  const genericList = (opts.generic && Array.isArray(opts.generic.tokens) ? opts.generic.tokens : [])
    .filter((t) => t && !all.includes(t));
  if (!all.length && !genericList.length) {
    logger.warn('[notif.push] skipped : user has no fcmTokens registered');
    return { skipped: true, reason: 'no_tokens' };
  }
  // v566 — deux lots : jetons iOS ≥ 566 AVEC `aps.badge`, tous les autres SANS.
  // 610 — un lot par VALEUR de badge : `opts.badgeForToken(token)` (app ≥ 610 =
  // total des 3 profils, 566-609 = compteur du profil destinataire).
  const badge = Number.isInteger(opts.badge) && opts.badge >= 0 ? opts.badge : null;
  const badgeSet = badge != null && opts.badgeTokens ? new Set(opts.badgeTokens) : new Set();
  const lots = new Map(); // badge|null → [tokens]
  for (const t of all) {
    let b = null;
    if (badgeSet.has(t)) {
      b = badge;
      if (typeof opts.badgeForToken === 'function') {
        const v = opts.badgeForToken(t);
        if (Number.isInteger(v) && v >= 0) b = v;
      }
    }
    if (!lots.has(b)) lots.set(b, []);
    lots.get(b).push(t);
  }
  const withBadgeCount = all.filter((t) => badgeSet.has(t)).length;
  const out = { successCount: 0, failureCount: 0, responses: [], badgeTokens: withBadgeCount, badges: [], results: [] };
  // 663 (C) — résultat PAR APPAREIL (jeton gardé en mémoire seulement : la trace n'écrit que plateforme / build / code).
  const noteResults = (list, r, generic) => {
    list.forEach((t, i) => {
      const resp = r && Array.isArray(r.responses) ? r.responses[i] : null;
      const success = resp ? !!resp.success : false;
      const code = resp && resp.error ? (resp.error.code || (resp.error.errorInfo && resp.error.errorInfo.code) || 'unknown') : (resp ? '' : 'no_response');
      out.results.push({ token: t, success, code, generic: !!generic });
    });
  };
  for (const [b, list] of lots) {
    if (!list.length) continue;
    if (b != null) out.badges.push({ badge: b, tokens: list.length });
    // 667 — un lot par capacité d'affichage quand la notification a une image (sinon un seul lot, comme avant).
    const groups = new Map();
    for (const t of list) {
      const cap = opts.rich ? require('../utils/rdvPush667').capability667(tokens.platformByToken?.get(t), tokens.buildByToken?.get(t)) : '';
      if (!groups.has(cap)) groups.set(cap, []);
      groups.get(cap).push(t);
    }
    for (const [cap, sub] of groups) {
      const r = await dispatchBatch(sub, title, body, data, { ...opts, badge: b, cap });
      out.successCount += r?.successCount || 0;
      out.failureCount += r?.failureCount || 0;
      out.responses.push(...(r?.responses || []));
      noteResults(sub, r, false);
    }
  }
  if (genericList.length) {
    const g = opts.generic;
    const r = await dispatchBatch(genericList, g.title, g.body, g.data || {}, { ...opts, badge: null, collapseId: null, rich: null });
    out.successCount += r?.successCount || 0;
    out.failureCount += r?.failureCount || 0;
    out.responses.push(...(r?.responses || []));
    out.genericSent = genericList.length;
    noteResults(genericList, r, true);
  }
  return out;
};

const purgeAll663 = () => require('./pushTrace663').purgeAllEnabled();

const sendPushBatch = async (list, title, body, data, { userId, role, sound, badge = null, collapseId = null, rich = null, cap = '' } = {}) => {
  // v565 §2 — son choisi par l'utilisateur (défaut = comportement v558).
  const snd = pushSoundConfig(sound);
  // v599 (ZOE) — Daniel : « à chaque message, pas besoin ». Une seule
  // notification PAR CONVERSATION : le 2e message remplace la 1re au lieu de
  // s'empiler (Android : tag + collapseKey ; iOS : apns-collapse-id + thread-id).
  const collapse = collapseId ? String(collapseId).slice(0, 64) : null;
  const message = {
    tokens: list,
    notification: { title, body },
    data: Object.fromEntries(
      Object.entries({ ...(data || {}), sound: snd.dataSound }).map(([k, v]) => [k, String(v ?? '')])
    ),
    // v558 (serveur seul) — Daniel : « je reçois les notifications en retard ».
    // Diagnostic Render : le serveur émet en ~1 s (entrée → push → e-mail
    // accepté par Gmail). Le retard vient (1) d'iOS : Firebase n'avait qu'une
    // clé APNs de DÉVELOPPEMENT → les builds App Store (aps-environment =
    // production) répondent `messaging/third-party-auth-error`, donc AUCUN
    // push iPhone, la notif n'apparaît qu'à l'ouverture de l'app ; (2) côté
    // Android, de l'économie d'énergie (Doze / « applications en veille »).
    // Ici on force explicitement la priorité HAUTE des deux côtés (FCM la met
    // par défaut pour les messages `notification`, mais on ne dépend plus de
    // ce défaut) + canal Android + son + type APNs « alert ».
    android: {
      priority: 'high',
      ...(collapse ? { collapseKey: collapse } : {}),
      notification: { ...snd.android, ...(collapse ? { tag: collapse } : {}) },
    },
    apns: {
      headers: {
        'apns-priority': '10',
        'apns-push-type': 'alert',
        ...(collapse ? { 'apns-collapse-id': collapse } : {}),
      },
      payload: {
        aps: {
          ...(snd.apnsSound ? { sound: snd.apnsSound } : {}),
          ...(badge != null ? { badge } : {}),
          ...(collapse ? { 'thread-id': collapse } : {}),
          ...require('../utils/pushUrgency664').apsUrgency664(data && data.type), // 664 — passe le mode de concentration
        },
      },
    },
  };
  // 667 (paquet « Push » de Daniel) — rappel et départ de balade : grande image + « Voir la balade » / « Écrire à … ».
  if (rich) {
    if (rich.ttlSec) {
      message.android.ttl = rich.ttlSec * 1000;
      message.apns.headers['apns-expiration'] = String(Math.floor(Date.now() / 1000) + rich.ttlSec);
    }
    if (cap === 'ios' || cap === 'data') Object.assign(message.data, rich.data);
    if (cap === 'ios') message.apns.payload.aps['mutable-content'] = 1; // l'extension de l'app pose image et boutons
    if (cap === 'image') message.android.notification.imageUrl = rich.image; // Android sait montrer l'image, pas les boutons
    if (cap === 'data') {
      // Seule l'app sait poser des boutons sur Android : le message part SANS bloc « notification », l'app l'affiche.
      message.data.title = String(title || ''); message.data.body = String(body || '');
      delete message.notification; delete message.android.notification;
    }
  }
  const result = await firebaseAdmin.messaging().sendEachForMulticast(message);
  if (result && (result.failureCount || 0) > 0) {
    logger.warn(
      `[notif.push] partial failure : success=${result.successCount} ` +
      `fail=${result.failureCount} (tokens checked=${list.length})`,
    );
    // v23.1 part 50 — auto-purge of dead FCM tokens. Daniel's walker doc
    // had accumulated 10 tokens (one per install/login over months) and
    // 9 of them were `messaging/registration-token-not-registered` —
    // these are tokens whose app instance has been uninstalled or whose
    // FCM SDK rotated the token. Each push attempt fanout-charges all
    // 10 tokens, even though only the most recent install can actually
    // receive ; over time this hurts delivery latency and Firebase
    // accidentally rate-limits us. We collect the dead tokens here and
    // pull them from the user's doc in a single $pullAll, leaving only
    // the valid ones. Idempotent — running this twice is a no-op.
    const deadTokens = [];
    (result.responses || []).forEach((r, i) => {
      if (r && !r.success && r.error) {
        const code = r.error.code || r.error.errorInfo?.code || 'unknown';
        logger.warn(`[notif.push] token #${i} rejected : ${code}`);
        // Une erreur de contenu ne prouve pas l'expiration du jeton.
        if (expiredToken(code)) {
          if (list[i]) deadTokens.push(list[i]);
        }
      }
    });
    // 663 — jeton mort : retiré de TOUS les profils qui le portent (avant : seulement du profil notifié, alors que
    // les jetons sont lus sur les 3 profils → un jeton mort d'un profil frère était renvoyé à chaque push), et des
    // appareils déconnectés. Coupe-circuit : PUSH_PURGE_663=off → comportement d'avant.
    if (deadTokens.length > 0 && purgeAll663()) {
      try {
        await Promise.all([Owner, Sitter, Walker].map((M) => M.updateMany(
          { fcmTokens: { $in: deadTokens } },
          { $pullAll: { fcmTokens: deadTokens }, $pull: { fcmDevices: { token: { $in: deadTokens } } } },
        )));
        await require('./pushTrace663').revokeSignedOut(deadTokens);
        logger.info(`[notif.push] purged ${deadTokens.length} dead token(s) from every profile`);
      } catch (e) {
        logger.warn(`[notif.push] dead-token purge failed : ${e?.message || e}`);
      }
    } else if (deadTokens.length > 0 && userId && role) {
      try {
        const Model = _roleModelForPurge(role);
        if (Model) {
          await Model.findByIdAndUpdate(userId, {
            $pullAll: { fcmTokens: deadTokens },
          });
          logger.info(
            `[notif.push] purged ${deadTokens.length} dead token(s) from ${role}:${userId}`,
          );
        }
      } catch (e) {
        logger.warn(`[notif.push] dead-token purge failed : ${e?.message || e}`);
      }
    }
  }
  return result;
};

/**
 * v566 — audit : le chat AMIS / FAMILLE (conversationController.sendFriendMessage)
 * émet NEW_MESSAGE sans `senderName` → titre « Nouveau message de » troué (push,
 * cloche et e-mail). Filet de sécurité ici : si le nom manque, on le retrouve par
 * le message (senderId + senderRole) ; à défaut « HoPetSit » (même repli que
 * conversationService). Ne touche à rien quand `senderName` est fourni.
 */
const ensureSenderName = async (type, data) => {
  if (String(type).toLowerCase() !== 'new_message') return data;
  if (data && typeof data.senderName === 'string' && data.senderName.trim()) return data;
  let senderName = '';
  try {
    const messageId = data && data.messageId ? String(data.messageId) : '';
    if (/^[a-fA-F0-9]{24}$/.test(messageId)) {
      const Message = require('../models/Message');
      const msg = await Message.findById(messageId).select('senderId senderRole').lean();
      if (msg && msg.senderId) {
        const order = { owner: [Owner, Sitter, Walker], sitter: [Sitter, Owner, Walker], walker: [Walker, Owner, Sitter] };
        const models = order[String(msg.senderRole || '').toLowerCase()] || order.owner;
        for (const M of models) {
          const u = await M.findById(msg.senderId).select('name').lean();
          if (u && u.name) { senderName = String(u.name).trim(); break; }
        }
      }
    }
  } catch (e) {
    logger.warn(`[notif.senderName] lookup failed : ${e?.message || e}`);
  }
  return { ...(data || {}), senderName: senderName || 'HoPetSit' };
};

const escapeHtmlValue = (v) => String(v)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const _roleModelForPurge = (role) =>
  role === 'sitter' ? Sitter :
  role === 'owner' ? Owner :
  role === 'walker' ? Walker :
  null;

/**
 * v599 (ZOE, 29/09/2026) — résout TOUT ce qu'il faut pour rendre une notification
 * (utilisateur, langue, gabarit, titre/corps, e-mail HTML + texte, adresse,
 * préférences). Partagé par sendNotification (envoi immédiat) et par l'e-mail
 * DIFFÉRÉ des messages (chatUnreadEmailScheduler599) : même contenu, 9 langues,
 * accents, lien vers la conversation. Retourne null si l'utilisateur ou le
 * gabarit manque (déjà journalisé).
 */
// 615 (ZOE, 07/10) — `templateType` : gabarit d'un autre nom que le type
// enregistré (rappel « tu as N candidats » envoyé sous le type `application_new`
// pour que les apps déjà installées ouvrent les candidats de la demande).
// Absent → gabarit = type (comportement inchangé).
const prepareNotification = async ({ userId, role, type, rawData = {}, emailExtras = null, templateType = null, actor = null }) => {
  const user = await resolveUser(role, userId);
  if (!user) {
    logger.warn(
      `[notif.skip] user not found in ${role} collection for userId=${userId} ` +
      `(this happens when the booking references a deleted/migrated user — ` +
      `check whether a switchRole purged the recipient's old doc)`,
    );
    return null;
  }
  // v23.1.348 — Daniel : la langue suit le système. appLocale (code UI synchronisé
  // par l'app : choix manuel OU langue du téléphone) est PRIORITAIRE sur le champ
  // libre language (langues parlées affichées sur les profils prestataires).
  // v530 — appLocale cherchée sur les 3 docs de rôle de la personne.
  const appLocale = await resolveAppLocaleAcrossRoles(user, userId);
  const locale = resolveLocale(appLocale || user.language);
  const tmplKey = templateType || type;
  const tmpl = pickTemplate(locale, tmplKey);
  if (!tmpl) {
    logger.warn(`[notif.skip] template missing type=${tmplKey} locale=${locale}`);
    return null;
  }
  // v23.1.155 — Daniel : "connecte les boutons quon recois par mail a
  // lapp ou le web". On injecte un `emailLink` universel
  // (https://hopetsit.com/...) calcule depuis le type de notif + le payload
  // data. Universal Links iOS / App Links Android → ouvrent l'app si
  // installee, sinon le site web. Les templates JSON utilisent
  // {{emailLink}} a la place des anciens `hopetsit://...` hardcoded.
  // v561 — Daniel : « du mail ou du push, direct sur l'app au thème
  // correspondant ». La route « thème » est calculée UNE fois par type
  // (buildAppRoute) et sert au bouton du mail (lien universel) ET au push
  // (champ `route`). Un `data.emailLink` fourni par l'appelant n'est gardé
  // que si le type n'a pas de route dédiée.
  // 655 (06/12, BOB) — nom de l'AUTRE personne en « Prénom X. » tant que rien n'est payé entre
  // elles (même décision que le verrou contacts) ; le nom du destinataire n'est pas touché.
  const data = await require('./bookingNames655').maskNotificationData655({
    userId, role, actor,
    data: await ensureSenderName(type, rawData && typeof rawData === 'object' ? rawData : {}),
  });
  // 620c (ZOE, 24/10) — le gabarit « autre que le type » est MÉMORISÉ dans `data.templateKey` :
  // la cloche re-rend titre/corps à la lecture (getMyNotifications → renderNotificationContent)
  // et, sans cette clé, affichait le texte du type de base (mesuré en prod le 24/10 : « Tes dates
  // sont posées » à la place de « <Prénom> a ajouté son tarif »). Push et e-mail étaient justes.
  if (templateType && tmplKey === templateType && !data.templateKey) data.templateKey = String(templateType);
  const {
    buildAppRoute, buildEmailRoute, buildPreciseRoute, routeNeedsRecentApp, BASE_URL: SITE_BASE,
  } = require('../utils/emailLinkBuilder');
  // Push : route « thème » historique (lue telle quelle par les apps 598-601).
  let appRoute = buildAppRoute(type, data);
  // v603 (ZOE) — bouton de l'e-mail : la MÊME cible précise que la cloche et le
  // push du 602 (miroir de DeepLinkService.routeForNotification). Les 5 cibles
  // propres au 602 ne sont utilisées que si tous les appareils de la personne
  // savent les ouvrir (voir buildEmailRoute) ; on ne lit les appareils que dans
  // ce cas.
  let devices = null;
  // 663 — route précise du push (candidats, proposition de prix) : les appareils sont aussi lus pour ces types.
  const { PUSH_PRECISE_TYPES_663, buildPushRoute663 } = require('../utils/emailLinkBuilder');
  const precisePush663 = PUSH_PRECISE_TYPES_663.has(String(type)) && String(process.env.PUSH_ROUTE_663 || '').trim().toLowerCase() !== 'off';
  if (precisePush663 || routeNeedsRecentApp(buildPreciseRoute(type, data, role))) {
    devices = await gatherActiveDevices(user, userId);
  }
  const emailRoute = buildEmailRoute(type, data, { role, devices });
  if (precisePush663) {
    const pr = buildPushRoute663(type, data, { role, devices });
    if (pr && pr !== '/notifications') appRoute = pr;
  }
  // 612 (ZOE) — alerte « nouvelle annonce » : service et dates écrits dans la
  // langue du DESTINATAIRE (rendu seulement ; `data` enregistré reste brut).
  const { REQUEST_ALERT_TYPES, enrichRequestAlertData } = require('../utils/requestAlertText612');
  // 663 — à l'ENVOI, le créneau est dit relativement à maintenant (« Départ dans 30 min »).
  let dataForRender = REQUEST_ALERT_TYPES.has(String(type)) ? enrichRequestAlertData(data, locale, { relative: true }) : data;
  // 615 (ZOE) — rappel « tu as N candidats » : phrase écrite dans la langue du
  // propriétaire (nombre, service, heure). `data` enregistré reste brut.
  if (tmplKey === 'application_reminder_615') {
    dataForRender = require('../utils/applicationReminderText615').enrichReminderData(data, locale);
  }
  // 620 (ZOE) — « candidature reçue » : prix dans la langue du propriétaire (« 12 €/visite »).
  if (tmplKey === require('../utils/applicationNewText617').TEMPLATE
    || tmplKey === require('../utils/applicationNewText617').TEMPLATE_STALE) { // 663 — titre « Nouveau candidat pour ta … »
    dataForRender = require('../utils/applicationNewText617').enrichPrice620(dataForRender, locale);
  }
  const renderData = {
    ...require('../utils/maskedLabel671').unmaskLabels671(dataForRender, locale), // 671 — « (coordonnées masquées) »
    emailLink:
      emailRoute !== '/notifications' || !data.emailLink
        ? `${SITE_BASE}${emailRoute}`
        : data.emailLink,
  };
  // 23/10 (BOB, accord de Daniel) — propriétaire créé par la pub à formulaire (AdLead
  // confirmé, mot de passe aléatoire) : le bouton de CHAQUE e-mail passe par la page qui
  // ouvre sa session sans mot de passe (/posts/confirmer?l=<jeton>&next=<cible>), sinon il
  // tombe sur la page de connexion (mesuré le 23/10 : 32 candidatures → 0 réponse).
  renderData.emailLink = await leadOwnerEmailLink(role, userId, renderData.emailLink, SITE_BASE);
  // 667 — l'animal et le prénom dans la notification, quand ils sont connus ; l'e-mail garde son texte complet.
  if (!data.push667) {
    const p667 = await require('../utils/rdvPush667').build667({ type, role, data });
    if (p667) data.push667 = p667;
  }
  const named667 = require('../utils/rdvPush667').render667(data.push667, locale);
  // 669 — le code de remise, pour le propriétaire seulement (utils/handoverCode669).
  const hc669 = require('../utils/handoverCode669');
  const code669 = await hc669.ownerCode669({ type, role, data, userId });
  if (code669) renderData.otherName = renderData.otherName || code669.name;
  const title = named667 ? named667.title : render(tmpl.title, renderData);
  const baseBody = named667 ? named667.body : render(tmpl.body, renderData);
  const body = code669 ? `${baseBody} ${hc669.line669(code669, locale)}` : baseBody;
  const emailSubject = render(tmpl.emailSubject, renderData);
  // v566 — gabarit commun (viewport mobile, bouton centré, lien de secours, pied de
  // page traduit) + repli texte avec le lien (clients mail sans HTML).
  // Les variables viennent en partie des utilisateurs (aperçu d'un message, commentaire
  // d'avis, nom) : elles sont ÉCHAPPÉES avant d'entrer dans le HTML de l'e-mail, sinon un
  // message « <a href=…> » devenait un vrai lien dans un e-mail à l'en-tête HoPetSit.
  // 2610 (ZOE) — seule exception : `candidatesHtml2610`, HTML construit par le SERVEUR
  // (utils/applicationEmailText2610, qui échappe lui-même chaque valeur venue d'un utilisateur).
  const RAW_HTML_KEYS = new Set(['candidatesHtml2610']);
  const htmlData = Object.fromEntries(
    Object.entries(renderData).map(([k, v]) => [k, typeof v === 'string' && !RAW_HTML_KEYS.has(k) ? escapeHtmlValue(v) : v]),
  );
  // 612 — lien de désabonnement en pied d'e-mail quand l'appelant en fournit un.
  const unsubscribeUrl = emailExtras && emailExtras.unsubscribeUrl ? String(emailExtras.unsubscribeUrl) : '';
  const emailBody = buildNotificationEmailHtml((code669 ? hc669.blockHtml669(code669, locale) : '') + render(tmpl.emailBody, htmlData), {
    locale,
    link: renderData.emailLink,
    preheader: baseBody,
    unsubscribeUrl,
    // 1711 — gardien/promeneur sans badge : rappel « identité offerte » dans l'e-mail qu'il reçoit déjà.
    kycLine: kycLineFor1711(role, user, locale),
  });
  const emailText = `${body}\n\n${renderData.emailLink}`;
  let email = decrypt(user.email || '');
  let emailBlocked = null;
  // 25/10/2026 (BOB, décision écrite de Daniel « oui : envoie aussi l'alerte nouvelle
  // demande par e-mail aux prestataires dont l'e-mail n'est pas vérifié ») : les alertes
  // de demande (près de chez vous / adressée) passent le garde-fou 619 ; 19 prestataires
  // sur 104 ne recevaient rien hors de l'app. Les autres types restent bloqués.
  // Coupe-circuit : REQUEST_ALERT_EMAIL_UNVERIFIED=off.
  // 03/11 — même logique que la règle de Daniel du 27/10 (pub Meta) : un propriétaire qui a
  // PUBLIÉ une demande et reçoit des candidats revient par ces e-mails pour choisir et payer.
  // Constaté : un propriétaire de Paris (4 candidats, sans l'app) n'en recevait AUCUN. Seul le
  // type « candidats » (application_new, propriétaire) passe ; le lien ouvert prouve la boîte.
  // Coupe-circuit : OWNER_CANDIDATES_EMAIL_UNVERIFIED=off.
  const ownerCandidatesBypass = role === 'owner' && String(type) === 'application_new'
    && process.env.OWNER_CANDIDATES_EMAIL_UNVERIFIED !== 'off';
  // 10/11/2026 (BOB, décision écrite de Daniel : « Oui, autorise ») — la question « Êtes-vous
  // toujours libre ? » (still_free_1011) part aussi vers un gardien / promeneur dont l'e-mail
  // n'a jamais été validé : il a LUI-MÊME candidaté, et sans sa réponse le propriétaire ne
  // reçoit jamais le message « un gardien est libre → payer ». Mesuré le 10/11 : 9 questions
  // sur 11 bloquées par ce garde-fou. Seul ce type passe, jamais côté propriétaire.
  // Coupe-circuit : SITTER_FREE_EMAIL_UNVERIFIED=off.
  const stillFreeBypass = String(type) === 'still_free_1011' && role !== 'owner'
    && process.env.SITTER_FREE_EMAIL_UNVERIFIED !== 'off';
  // 2211 — « Proposer mon prix » : même exception, même raison (le gardien / promeneur a LUI-MÊME
  // candidaté ; sans cet e-mail il ne peut ni accepter ni refuser le prix proposé). Jamais côté
  // propriétaire. Coupe-circuit : PRICE_OFFER_EMAIL_UNVERIFIED=off.
  const priceOfferBypass = String(type) === 'price_offer_2211' && role !== 'owner'
    && process.env.PRICE_OFFER_EMAIL_UNVERIFIED !== 'off';
  // 04/12/2026 (analyse des paiements, défaut B6) — « tu es choisi » et « c'est payé » partent aussi par e-mail vers
  // un compte jamais vérifié : le prestataire a LUI-MÊME candidaté (application_accepted, y compris son gabarit
  // « payer plus tard », et booking_paid), le propriétaire vient LUI-MÊME de payer (booking_paid_owner). Sans cet
  // e-mail, 128 gardiens et 104 promeneurs non vérifiés n'apprennent le choix que s'ils ouvrent l'app.
  // Rôle strict : jamais application_accepted / booking_paid vers un propriétaire, jamais booking_paid_owner
  // vers un prestataire. Coupe-circuit : CHOSEN_PAID_EMAIL_UNVERIFIED=off.
  const chosenPaidBypass = process.env.CHOSEN_PAID_EMAIL_UNVERIFIED !== 'off' && (
    (role !== 'owner' && (String(type) === 'application_accepted' || String(type) === 'booking_paid'))
    || (role === 'owner' && String(type) === 'booking_paid_owner'));
  const requestAlertBypass = (UNVERIFIED_BYPASS_TYPES.has(type)
    && process.env.REQUEST_ALERT_EMAIL_UNVERIFIED !== 'off') || ownerCandidatesBypass || stillFreeBypass || priceOfferBypass || chosenPaidBypass
    || !!code669; // 669 — il a payé : sans cet e-mail, il n'a pas son code
  if (email && !requestAlertBypass && await unverifiedEmailBlocked(user, role)) {
    emailBlocked = 'unverified';
    logger.info(`[notif.email.skip] compte jamais vérifié → aucun e-mail type=${type} role=${role} userId=${userId}`);
    email = '';
  }
  // v565 §2 — préférences : catégorie coupée → ni push ni e-mail (in-app gardée).
  const prefs = await resolveNotificationPrefsAcrossRoles(user, userId);
  const category = categoryForType(type);
  const categoryEnabled = prefs.categories[category] !== false;
  return {
    user, locale, data, appRoute, emailRoute, renderData, title, body, emailSubject, emailBody, emailText,
    email, emailBlocked, prefs, category, categoryEnabled, unsubscribeUrl,
  };
};

/**
 * Send a notification to a user across three channels: in-app, push (FCM), email.
 * Silent on failures — each channel is wrapped in allSettled and errors are logged.
 *
 * @param {Object} params
 * @param {string} params.userId
 * @param {'owner'|'sitter'} params.role
 * @param {string} params.type     - template key (e.g. 'NEW_MESSAGE')
 * @param {Object} [params.data]   - template variables + notification payload
 * @param {Object} [params.actor]  - { role, id } who triggered the event
 */
const sendNotification = async ({
  userId, role, type, data: rawData = {}, actor = null,
  // 612 — `channels.email === false` : pas d'e-mail pour cet envoi (personne
  // désabonnée) ; `emailExtras.unsubscribeUrl` : lien de désabonnement en pied.
  // Sans ces deux champs, comportement strictement inchangé.
  channels = null, emailExtras = null,
  templateType = null, // 615 — voir prepareNotification
}) => {
  // v23.1 part 48 — entry log fires UNCONDITIONALLY before any early return.
  // Lets us prove from Render logs that sendNotification was actually
  // invoked (vs being skipped upstream). Previous logs only fired once
  // user/template resolved, so a "user not found" path was indistinguishable
  // from a "function never called" one.
  logger.info(`[notif.entry] type=${type} role=${role} userId=${userId}`);
  if (!userId || !role || !type) {
    logger.warn(
      `[notif.skip] missing required fields userId=${userId} role=${role} type=${type}`,
    );
    return;
  }
  // 19/12/2026 (BOB, Daniel) — un téléphone de test de Google ne réveille jamais une vraie personne (utils/robot1912.js).
  if (await require('../utils/robot1912').mutedForReal({ recipientId: userId, actorId: actor?.id || null, data: rawData })) {
    logger.info(`[notif.skip] téléphone de test → vraie personne : type=${type} role=${role} userId=${userId}`);
    return;
  }
  // 30/12/2026 (BOB, Daniel : « Oui, coupe-les ») — un compte bloqué ou suspendu ne reçoit plus rien du chat : ni push,
  // ni notification dans l'app, ni e-mail « non lu » (utils/closedAccount3012). Les autres types ne sont pas touchés.
  if (await require('../utils/closedAccount3012').mutedChat({ role, userId, type, data: rawData })) {
    logger.info(`[notif.skip] compte fermé (banni ou suspendu) : rien du chat ne part — type=${type} role=${role} userId=${userId}`);
    return;
  }
  const prepared = await prepareNotification({ userId, role, type, rawData, emailExtras, templateType, actor });
  if (!prepared) return;
  const {
    user, locale, data, appRoute, renderData, title, body, emailSubject, emailBody, emailText,
    email, prefs, category, categoryEnabled, unsubscribeUrl,
  } = prepared;
  const emailRefused = !!(channels && channels.email === false);
  const emailOff664 = !!prepared.prefs && prepared.prefs.email === false; // 664 — « E-mail : non »
  // v407 — union des fcmTokens sur les 3 docs de rôle (fix push multi-profils).
  const allTokens = await gatherFcmTokens(user, userId);
  const tokenCount = allTokens.length;
  if (!categoryEnabled) {
    logger.info(
      `[notif.prefs.skip] category=${category} disabled → push+email suppressed ` +
      `type=${type} role=${role} userId=${userId} (in-app kept)`,
    );
  }
  logger.info(
    `[notif.send] type=${type} role=${role} userId=${userId} ` +
    `locale=${locale} fcmTokens=${tokenCount} ` +
    `emailReady=${email && email.length > 3 ? 'yes' : 'NO'} ` +
    `category=${category} sound=${prefs.sound} ` +
    `title="${(title || '').slice(0, 60)}"`,
  );

  // v23.1.182 — Daniel : "il faut jme deco et reco pour voir la nouvelle
  // notif au lieu que se soit instentanee". Cause racine : avant on emit
  // 'notification.new' AVANT createNotificationSafe → le payload socket
  // n'avait PAS d'_id. Le frontend listener avait le bug : il ne pouvait
  // pas insérer la notif dans la liste live, juste bump le badge. Daniel
  // voyait donc le badge +1 mais aucune nouvelle ligne dans la bell list
  // tant qu'il n'avait pas reloadInitial (= deco/reco ou refresh écran).
  // Fix : on crée la notif EN PREMIER, on récupère l'id + createdAt, puis
  // on emit le payload COMPLET au socket. Frontend peut alors préfixer
  // direct dans la liste sans refetch.
  const isChatMessage = String(type).toUpperCase() === 'NEW_MESSAGE';
  const conversationIdForPush = isChatMessage && data && data.conversationId
    ? String(data.conversationId) : null;
  // v599 (ZOE) — Daniel : « une cloche ». Tant qu'une conversation est NON LUE,
  // ses nouveaux messages METTENT À JOUR l'entrée « Nouveau message » de la
  // cloche (titre, aperçu, date) au lieu d'en empiler une par message.
  let inAppCreated = null;
  if (conversationIdForPush) {
    try {
      const Notification = require('../models/Notification');
      inAppCreated = await Notification.findOneAndUpdate(
        {
          recipientRole: role,
          recipientId: userId,
          type: { $in: ['NEW_MESSAGE', 'new_message'] },
          'data.conversationId': conversationIdForPush,
          readAt: null,
        },
        { $set: { title, body, data, createdAt: new Date(), updatedAt: new Date() } },
        { new: true, sort: { createdAt: -1 } },
      );
      if (inAppCreated) {
        logger.info(`[notif.bell] conversation ${conversationIdForPush} : entrée de cloche mise à jour (${inAppCreated._id})`);
      }
    } catch (e) {
      logger.warn(`[notif.bell] collapse failed : ${e?.message || e}`);
      inAppCreated = null;
    }
  }
  if (!inAppCreated) {
    inAppCreated = await createNotificationSafe({
      recipientRole: role,
      recipientId: userId,
      actorRole: actor?.role || null,
      actorId: actor?.id || null,
      type,
      title,
      body,
      data,
    });
  }

  // Real-time socket push avec payload complet (id + recipientRole +
  // createdAt) pour insertion live dans la bell list — best-effort.
  try {
    const socketPayload = {
      type,
      title,
      body,
      data,
      recipientRole: role,
      recipientId: String(userId),
      actorRole: actor?.role || null,
      actorId: actor?.id ? String(actor.id) : null,
    };
    if (inAppCreated) {
      socketPayload.id = String(inAppCreated._id);
      socketPayload._id = String(inAppCreated._id);
      socketPayload.notificationId = String(inAppCreated._id);
      socketPayload.createdAt = inAppCreated.createdAt
        ? new Date(inAppCreated.createdAt).toISOString()
        : new Date().toISOString();
      socketPayload.readAt = null;
    }
    emitToUser(role, userId, 'notification.new', socketPayload);
    // 21/12 (ZOE) — app ouverte sur un AUTRE profil de la même personne : la prise temps réel n'arrivait jamais
    // (un téléphone n'est que dans la salle de son profil actif), seule la bannière du push restait. Jamais attendu.
    require('../utils/notifSibling2112')
      .emitToSiblings2112(role, userId, 'notification.new', socketPayload)
      .catch(() => {});
  } catch (_) { /* noop */ }
  // 664 — une étape du dossier vient d'être annoncée (paiement par webhook compris) : les notifications des
  // étapes déjà faites passent en lues chez cette personne. Regroupé, jamais attendu, jamais bloquant.
  if (!isChatMessage) {
    try { require('./notificationAutoRead664').scheduleAutoRead664({ userId, role, delayMs: 2500 }); } catch (_) { /* best-effort */ }
  }

  // v448 — gating email hors-ligne pour les types à fort volume (messages).
  // Si le destinataire a un socket connecté (app ouverte), il voit déjà la
  // notif en direct → on n'envoie PAS l'email (évite le spam + le retard
  // Gmail). Best-effort : en cas de doute, l'email part.
  let sendEmailNow = Boolean(email) && categoryEnabled && !NO_EMAIL_TYPES.has(String(type)) && !emailRefused && !emailOff664;
  // v599 (ZOE) — message de chat : si le destinataire A LA CONVERSATION
  // OUVERTE à l'écran (socket présent dans la salle du fil), il lit le message
  // en direct → ni push ni e-mail (la cloche/in-app garde sa trace).
  let pushNow = categoryEnabled;
  if (conversationIdForPush) {
    try {
      const emitter = require('../sockets/emitter');
      if (typeof emitter.isConversationOpenFor === 'function') {
        let ids = [String(userId)];
        try {
          const { identityGroup } = require('../utils/identityGroup');
          ids = (await identityGroup(userId)).ids;
        } catch (_) { /* id seul */ }
        if (await emitter.isConversationOpenFor(conversationIdForPush, ids)) {
          pushNow = false;
          sendEmailNow = false;
          logger.info(
            `[notif.push.skip] conversation ${conversationIdForPush} OUVERTE chez ${role}:${userId} → push+email supprimés`,
          );
        }
      }
    } catch (_) { /* doute → on pousse */ }
  }
  // v599 (ZOE, 29/09 08 h — décision Daniel) — message de chat : l'e-mail est
  // DIFFÉRÉ. Il ne part que si le premier message non lu est TOUJOURS non lu
  // 15 min plus tard, une seule fois par conversation tant qu'elle n'est pas lue
  // (la lecture, sur n'importe quel appareil, annule l'attente ; le compteur
  // repart après une lecture). Jamais d'e-mail immédiat, jamais par message,
  // jamais aux comptes +test. Mécanique : chatUnreadEmailScheduler599 (attente
  // en base, balayage 1/min, robuste au redémarrage de Render).
  let emailDeferred = null;
  if (isChatMessage && conversationIdForPush) {
    const wanted = Boolean(email) && categoryEnabled && !emailOff664;
    sendEmailNow = false;
    if (wanted) {
      const n = Number(data && data.unreadForRecipient);
      const sched = require('./chatUnreadEmailScheduler599');
      if (Number.isFinite(n) && n > 1) {
        logger.info(`[notif.email.defer] conversation ${conversationIdForPush} déjà non lue (${n}) → pas de nouvelle attente`);
      } else if (sched.isTestEmail(email)) {
        logger.info(`[notif.email.defer] compte de test (+test) → aucun e-mail pour ${role}:${userId}`);
      } else {
        try {
          let ids = [String(userId)];
          try {
            const { identityGroup } = require('../utils/identityGroup');
            ids = (await identityGroup(userId)).ids;
          } catch (_) { /* id seul */ }
          emailDeferred = await sched.scheduleUnreadEmail({
            conversationId: conversationIdForPush,
            recipientId: String(userId),
            recipientRole: role,
            recipientIds: ids,
            payload: { userId: String(userId), role, type, data, actor },
          });
        } catch (e) {
          logger.warn(`[notif.email.defer] attente non posée : ${e?.message || e}`);
        }
      }
    }
  }
  if (sendEmailNow &&
      PRESENCE_GATED_EMAIL_TYPES.has(String(type).toLowerCase())) {
    try {
      const online = await isUserOnline(userId);
      if (online) {
        sendEmailNow = false;
        logger.info(
          `[notif.email.skip] recipient ONLINE → email suppressed type=${type} role=${role} userId=${userId}`,
        );
      }
    } catch (_) {
      /* doute → on laisse partir l'email */
    }
  }

  // v566 — badge de l'icône iOS = notifications non lues de la cloche (celle qu'on vient de
  // créer comprise). Calculé seulement s'il existe un jeton iOS ≥ 566.
  let badgeCount = null;
  let personBadgeCount = null;
  if (categoryEnabled && allTokens.badgeTokens && allTokens.badgeTokens.size > 0) {
    try {
      const { getUnreadCount } = require('./notificationService');
      badgeCount = await getUnreadCount({ recipientRole: role, recipientId: userId });
    } catch (e) {
      logger.warn(`[notif.badge] unread count failed : ${e?.message || e}`);
    }
    // 610 — total des 3 profils pour les apps ≥ 610 (même nombre que leur cloche).
    try {
      const { personProfiles, personUnread } = require('../utils/notifPerson610');
      personBadgeCount = (await personUnread(await personProfiles(userId, role))).total;
    } catch (e) {
      logger.warn(`[notif.badge] person unread failed : ${e?.message || e}`);
    }
  }
  const badgeForToken = makeBadgeForToken(allTokens.buildByToken, badgeCount, personBadgeCount);
  // 663 (D) — push GÉNÉRIQUE pour les appareils déconnectés qui ont gardé les alertes : ni nom, ni adresse, ni prix,
  // ni code ; seulement de quoi ouvrir le bon dossier après connexion (type, route, profil destinataire).
  let generic663 = null;
  const signedOut663 = Array.isArray(allTokens.signedOutTokens) ? allTokens.signedOutTokens : [];
  if (signedOut663.length && !isChatMessage) {
    const gt = pickTemplate(locale, 'push_generic_663');
    if (gt) {
      generic663 = {
        tokens: signedOut663,
        title: gt.title,
        body: gt.body,
        data: {
          type,
          route: appRoute,
          recipientRole: String(role || ''),
          generic663: '1',
          ...(inAppCreated && inAppCreated._id ? { notificationId: String(inAppCreated._id) } : {}),
        },
      };
    }
  }

  const results = await Promise.allSettled([
    Promise.resolve(inAppCreated),
    // v23.1.317 — Daniel : "notifs pas en doublon". CAUSE : le payload FCM ne
    // contenait PAS l'id de la notif → la dédup côté app (_markSeenOrDupe, qui
    // lit data.notificationId) ne pouvait jamais rapprocher le push et l'event
    // socket → badge compté 2×. On injecte notificationId dans le data push.
    pushNow
      ? sendPush(
        allTokens,
        title,
        body,
        {
          type,
          ...data,
          // v561 — même chemin que le bouton du mail : l'app l'ouvre au tap.
          route: appRoute,
          // v575 — audit P1-3 : le push ne disait PAS pour quel profil il
          // était émis. Taper une notif destinée au profil gardien alors que
          // l'app est sur le profil propriétaire ouvrait un écran qui répond
          // 403. L'app compare désormais `recipientRole` au rôle actif.
          recipientRole: String(role || ''),
          ...(inAppCreated && inAppCreated._id
            ? { notificationId: String(inAppCreated._id) }
            : {}),
        },
        {
          userId, role, sound: prefs.sound, badge: badgeCount, badgeTokens: allTokens.badgeTokens,
          badgeForToken, // 610
          rich: await require('../utils/rdvPush667').rich667({ type, data, locale }), // 667 — image et boutons
          // v599 — une notification par conversation.
          collapseId: conversationIdForPush ? `conv:${conversationIdForPush}` : null,
          generic: generic663, // 663
        },
      )
      : Promise.resolve({ skipped: true, reason: categoryEnabled ? 'conversation_open' : `prefs_category_off:${category}` }),
    sendEmailNow
      ? sendEmail(
        email, emailSubject || title,
        unsubscribeUrl ? `${emailText}\n\n${unsubscribeUrl}` : emailText,
        emailBody,
        unsubscribeUrl ? { headers: { 'List-Unsubscribe': `<${unsubscribeUrl}>` } } : {},
      )
      : Promise.resolve({
        skipped: true,
        reason: emailDeferred && emailDeferred.created
          ? 'deferred_15min'
          : (emailOff664 ? 'prefs_email_off' : emailRefused ? 'unsubscribed' : (prepared.emailBlocked ? `email_blocked:${prepared.emailBlocked}` : (categoryEnabled ? 'no_email' : `prefs_category_off:${category}`))),
      }),
  ]);

  // v23.1 part 48 — log success/failure per channel so the Render log
  // explicitly tells us each channel's outcome instead of just complaining
  // when something failed. Helps diagnose "email arrived but push didn't"
  // or vice-versa.
  const channelNames = ['in-app', 'push', 'email'];
  results.forEach((r, idx) => {
    const channel = channelNames[idx];
    if (r.status === 'rejected') {
      logger.warn(
        `[notif.channel] ${channel} FAILED for ${type} → ${r.reason?.message || r.reason}`,
      );
    } else {
      const v = r.value || {};
      const skipped = v.skipped ? ` (skipped: ${v.reason || 'no_email'})` : '';
      logger.info(`[notif.channel] ${channel} ok for ${type}${skipped}`);
    }
  });
  // 612 — bilan par canal (registre des alertes d'annonce, admin). Les appelants
  // existants ignorent la valeur de retour.
  const outcome = (r, okWhen) => {
    if (!r || r.status === 'rejected') return 'failed';
    const v = r.value || {};
    if (v.skipped) {
      const why = String(v.reason || '');
      if (why === 'no_tokens') return 'no_token';
      if (why.startsWith('prefs_category_off')) return 'prefs_off';
      if (why === 'unsubscribed') return 'unsubscribed';
      if (why === 'no-smtp-transporter') return 'no_smtp';
      if (why === 'no_email' || why === 'no-recipient') return 'no_email';
      return why || 'skipped';
    }
    return okWhen(v) ? 'sent' : 'failed';
  };
  // 663 (C) — trace en base (30 jours) : appareils visés, réponse de Firebase, raison d'un push sauté. Sans jeton.
  try {
    const trace = require('./pushTrace663');
    const pr = results[1];
    const v = pr && pr.status === 'fulfilled' ? (pr.value || {}) : null;
    const sum = trace.summarize({
      results: v && Array.isArray(v.results) ? v.results : [],
      platformByToken: allTokens.platformByToken,
      buildByToken: allTokens.buildByToken,
    });
    let outcome663 = 'skipped';
    let skip663 = '';
    if (!v) { outcome663 = 'failed'; skip663 = `error:${String((pr && pr.reason && pr.reason.message) || pr && pr.reason || 'unknown').slice(0, 120)}`; } else if (v.skipped) skip663 = String(v.reason || 'skipped');
    else outcome663 = sum.successCount > 0 ? 'sent' : 'failed';
    trace.record({
      type: String(type),
      templateKey: String(templateType || ''),
      recipientRole: String(role || ''),
      recipientId: String(userId),
      notificationId: inAppCreated && inAppCreated._id ? String(inAppCreated._id) : '',
      outcome: outcome663,
      skipReason: skip663,
      sound: prefs.sound,
      route: String(appRoute || ''),
      ...sum,
    });
  } catch (_) { /* la trace ne bloque jamais un envoi */ }
  return {
    notificationId: inAppCreated && inAppCreated._id ? String(inAppCreated._id) : null,
    locale,
    bell: !!(inAppCreated && inAppCreated._id),
    push: outcome(results[1], (v) => (v.successCount || 0) > 0),
    email: outcome(results[2], () => true),
  };
};

/**
 * 2610 (ZOE, 26/10/2026) — E-MAIL SEUL (ni cloche, ni push) avec les mêmes garde-fous que
 * sendNotification : compte jamais vérifié → rien ; catégorie coupée → rien ; types sans e-mail →
 * rien ; même lien (sans mot de passe pour les propriétaires venus de la pub), même gabarit commun.
 * Sert à l'e-mail « candidats reçus » regroupé (services/applicationEmail2610).
 * @returns {Promise<{sent:boolean, reason?:string, subject?:string}>}
 */
/** 2610 — langue d'envoi d'un destinataire (même règle que prepareNotification). */
const resolveRecipientLocale = async (role, userId) => {
  const user = await resolveUser(role, userId);
  if (!user) return null;
  const appLocale = await resolveAppLocaleAcrossRoles(user, userId);
  return resolveLocale(appLocale || user.language);
};

const sendEmailOnly = async ({ userId, role, type, templateType = null, data = {}, replyTo: replyToOverride = '' } = {}) => {
  if (!userId || !role || !type) return { sent: false, reason: 'bad_args' };
  const prepared = await prepareNotification({ userId, role, type, rawData: data || {}, templateType });
  if (!prepared) return { sent: false, reason: 'unresolved' };
  if (!prepared.categoryEnabled) return { sent: false, reason: `prefs_category_off:${prepared.category}` };
  if (prepared.prefs && prepared.prefs.email === false) return { sent: false, reason: 'prefs_email_off' }; // 664
  if (NO_EMAIL_TYPES.has(String(type))) return { sent: false, reason: 'no_email_type' };
  if (prepared.emailBlocked) return { sent: false, reason: `email_blocked:${prepared.emailBlocked}` };
  const to = prepared.email;
  if (!to || to.length < 4) return { sent: false, reason: 'no_email' };
  // 05/11 (BOB, Daniel « fais les 3 ») — e-mails « candidats » (2610, relances 2810, rappel 3110) :
  // le propriétaire peut RÉPONDRE (réponse sur contact@hopetsit.com au lieu du no-reply) et
  // l'expéditeur affiché est « Daniel de HoPetSit ». Réglables sur Render sans republier :
  // CANDIDATES_REPLY_TO / CANDIDATES_FROM_NAME ('off' = ancien comportement).
  const envOr = (k, d) => { const v = process.env[k]; if (v === undefined) return d; return /^(off|none|)$/i.test(v.trim()) ? '' : v.trim(); };
  // 2511c — Reply-To signé (réponse → conversation avec le candidat) fourni par applicationEmail2610 : il prime.
  const replyTo = (replyToOverride && /^[^\s@]+@[^\s@]+$/.test(String(replyToOverride))) ? String(replyToOverride) : envOr('CANDIDATES_REPLY_TO', 'contact@hopetsit.com');
  const fromName = envOr('CANDIDATES_FROM_NAME', 'Daniel de HoPetSit');
  await sendEmail(to, prepared.emailSubject || prepared.title, prepared.emailText, prepared.emailBody, {
    ...(replyTo ? { replyTo } : {}),
    ...(fromName ? { fromName } : {}),
  });
  logger.info(`[notif.channel] email ok for ${templateType || type} (e-mail seul) role=${role} userId=${userId}`);
  return { sent: true, subject: prepared.emailSubject, html: prepared.emailBody, locale: prepared.locale };
};

/**
 * v599 (ZOE, 29/09/2026) — envoi de l'e-mail « message non lu » à l'échéance
 * (15 min sans lecture), appelé par chatUnreadEmailScheduler599.runOnce. Même
 * gabarit que l'e-mail immédiat d'hier (9 langues, accents, lien vers la
 * conversation), rendu au moment de l'envoi dans la langue COURANTE du compte.
 * Retourne { sent: true } ou { skipped: true, reason } ; lève si le SMTP échoue
 * (le balayage rend alors la réclamation et réessaie, 3 fois au plus).
 */
const sendDeferredChatEmail = async ({ userId, role, type = 'NEW_MESSAGE', data = {} } = {}) => {
  if (!userId || !role) return { skipped: true, reason: 'bad_args' };
  // 30/12/2026 — l'e-mail « non lu » qui attendait déjà quand le compte a été bloqué ne part pas non plus.
  if (await require('../utils/closedAccount3012').mutedChat({ role, userId, type: type || 'NEW_MESSAGE' })) return { skipped: true, reason: 'account_closed' };
  const prepared = await prepareNotification({ userId, role, type: type || 'NEW_MESSAGE', rawData: data || {} });
  if (!prepared) return { skipped: true, reason: 'unresolved' };
  if (!prepared.categoryEnabled) return { skipped: true, reason: `prefs_category_off:${prepared.category}` };
  if (prepared.prefs && prepared.prefs.email === false) return { skipped: true, reason: 'prefs_email_off' }; // 664
  const to = prepared.email;
  if (!to || to.length < 4) return { skipped: true, reason: 'no_email' };
  const { isTestEmail } = require('./chatUnreadEmailScheduler599');
  if (isTestEmail(to)) return { skipped: true, reason: 'test_account' };
  // 2411 (BOB, décision de Daniel) — RÉPONSE PAR E-MAIL : si la boîte est relevée (services/inboundReply2411),
  // l'e-mail porte une adresse de réponse propre à ce fil et à cette personne, et la phrase « ne réponds pas à cet
  // e-mail » devient « réponds simplement à cet e-mail ». Sinon (boîte illisible, interrupteur coupé, fil inconnu) :
  // e-mail strictement comme avant. Jamais bloquant.
  let html = prepared.emailBody;
  let text = prepared.emailText;
  let replyTo = '';
  try {
    const cid = data && data.conversationId ? String(data.conversationId) : '';
    if (cid && (type || 'NEW_MESSAGE') === 'NEW_MESSAGE') {
      replyTo = require('./inboundReply2411').replyToFor({ conversationId: cid, role, userId });
      if (replyTo) {
        const hint = require('../utils/replyHint2411').applyReplyHint({ html, locale: prepared.locale, senderName: data.senderName });
        if (hint.found) { html = hint.html; text = `${text}\n\n${hint.line}`; } else replyTo = '';
      }
    }
  } catch (e) {
    replyTo = ''; html = prepared.emailBody; text = prepared.emailText;
    logger.warn(`[notif.email.reply2411] adresse de réponse non posée : ${e?.message || e}`);
  }
  await sendEmail(to, prepared.emailSubject || prepared.title, text, html, replyTo ? { replyTo } : undefined);
  logger.info(`[notif.channel] email ok for ${type} (différé 15 min${replyTo ? ', réponse par e-mail' : ''}) role=${role} userId=${userId}`);
  return replyTo ? { sent: true, replyByEmail: true } : { sent: true };
};

/**
 * v566 — remet le badge de l'icône iOS au bon nombre sur les AUTRES appareils quand une
 * notification est lue / supprimée ailleurs (app fermée comprise). Push « badge seul »,
 * sans bannière ni son, envoyé UNIQUEMENT aux jetons iOS ≥ 566 (l'app ignore le type
 * `badge_sync` au premier plan). Best-effort, ne lève jamais.
 */
const sendBadgeSync = async ({ role, userId, unreadCount, personUnreadCount = null }) => {
  try {
    const n = Number(unreadCount);
    if (!Number.isInteger(n) || n < 0) return { skipped: true, reason: 'bad_count' };
    const p = Number(personUnreadCount);
    const user = await resolveUser(role, userId);
    if (!user) return { skipped: true, reason: 'no_user' };
    const tokens = await gatherFcmTokens(user, userId);
    const list = [...(tokens.badgeTokens || [])];
    if (!list.length) return { skipped: true, reason: 'no_badge_tokens' };
    // 610 — un envoi par valeur : app ≥ 610 = total des 3 profils, sinon profil.
    const forToken = makeBadgeForToken(tokens.buildByToken, n, Number.isInteger(p) && p >= 0 ? p : null);
    const lots = new Map();
    for (const t of list) {
      const v = forToken(t);
      if (!lots.has(v)) lots.set(v, []);
      lots.get(v).push(t);
    }
    const out = { successCount: 0, failureCount: 0, badges: [] };
    for (const [v, toks] of lots) {
      // eslint-disable-next-line no-await-in-loop
      const r = await guardedBatch(batch => firebaseAdmin.messaging().sendEachForMulticast({
        tokens: batch,
        data: { type: 'badge_sync', unreadCount: String(v) },
        apns: {
          headers: { 'apns-priority': '5', 'apns-push-type': 'alert' },
          payload: { aps: { badge: v } },
        },
      }), toks);
      out.successCount += (r && r.successCount) || 0;
      out.failureCount += (r && r.failureCount) || 0;
      out.badges.push({ badge: v, tokens: toks.length });
    }
    return out;
  } catch (e) {
    logger.warn(`[notif.badge] sync failed : ${e?.message || e}`);
    return { skipped: true, reason: 'error' };
  }
};

// v497 — Daniel : « je suis en espagnol mais les notifs du site sortent en FR ».
// Les notifs sont rendues à l'ENVOI (locale d'alors) puis STOCKÉES → un
// changement de langue ne les retraduisait pas. Ce helper RE-REND le titre/corps
// d'une notif depuis son `type` + `data` dans la langue COURANTE du lecteur
// (utilisé par GET /notifications/my) → la langue des notifs suit l'UI, app+web.
// Retourne null si aucun template (on garde alors le texte stocké).
const renderNotificationContent = (type, data = {}, userLanguage) => {
  try {
    const locale = resolveLocale(userLanguage);
    let safeData = require('../utils/maskedLabel671').unmaskLabels671(data && typeof data === 'object' ? data : {}, locale); // 671
    const named667 = require('../utils/rdvPush667').render667(safeData.push667, locale); // 667 — mêmes mots qu'à l'envoi
    if (named667) return named667;
    // 615 (ZOE) — la cloche RE-REND le texte à la lecture : il faut les mêmes
    // compléments qu'à l'envoi, sinon le texte est troué (mesuré sur le banc :
    // « Camille Durand cherche  · . » pour une alerte 612, et le texte
    // générique d'une candidature au lieu du rappel « tu as N candidats »).
    let tmplKey = type;
    if (safeData.reminder615) {
      tmplKey = 'application_reminder_615';
      safeData = require('../utils/applicationReminderText615').enrichReminderData(safeData, locale);
    } else if (safeData.reminder617 === 'p24') {
      // 617 (ADA) — rappel au gardien « X n'a pas encore répondu » (type application_new).
      tmplKey = 'application_reminder_provider_617';
    } else if (safeData.reminder617 === 'x48') {
      // 617 (ADA) — rappel « ta demande expire dans 2 jours » (type application_new).
      tmplKey = 'request_expiry_617';
    } else if (safeData.appNew617 && safeData.rateStale2511) {
      // 2511b (BOB) — candidature reçue en « tarif à venir » : « Son tarif arrive… » (type application_new).
      tmplKey = require('../utils/applicationNewText617').TEMPLATE_STALE;
      safeData = require('../utils/applicationNewText617').enrichPrice620(safeData, locale); // 663 — titre
    } else if (safeData.appNew617) {
      // 617 (ADA, §D.3) — « <Prénom> a répondu · N candidat(s) » (type application_new).
      tmplKey = require('../utils/applicationNewText617').TEMPLATE;
      safeData = require('../utils/applicationNewText617').enrichPrice620(safeData, locale); // 620 — prix
    } else if (safeData.templateKey && pickTemplate(locale, String(safeData.templateKey))) {
      // 620c (ZOE) — gabarit mémorisé à l'envoi (templateType) : même texte à la lecture.
      tmplKey = String(safeData.templateKey);
      // 663 — alerte « nouvelle demande » au gabarit new_request_nearby_663 : mêmes compléments
      // (service, ville, créneau en heure absolue) qu'à l'envoi, sinon titre troué dans la cloche.
      const { REQUEST_ALERT_TYPES: RAT663, enrichRequestAlertData: enrich663 } = require('../utils/requestAlertText612');
      if (RAT663.has(String(type))) safeData = enrich663(safeData, locale);
    } else {
      const { REQUEST_ALERT_TYPES, enrichRequestAlertData } = require('../utils/requestAlertText612');
      if (REQUEST_ALERT_TYPES.has(String(type))) safeData = enrichRequestAlertData(safeData, locale);
    }
    const tmpl = pickTemplate(locale, tmplKey);
    if (!tmpl) return null;
    return {
      title: render(tmpl.title, safeData),
      body: render(tmpl.body, safeData),
    };
  } catch (_) {
    return null;
  }
};

/**
 * 663 (consolidation) — push « hors gabarit » (ex. utils/postPublished1617) par le MÊME chemin que sendNotification :
 * jetons des 3 profils, appareils déconnectés (avis générique), son de la personne, purge des jetons morts, trace
 * PushTrace663. Ne crée PAS de cloche (l'appelant le fait). Retourne 'sent' | 'failed' | 'no_token'. Ne lève jamais.
 */
const pushAndTrace663 = async ({ user, userId, role, type, title, body, data = {}, route = '', sound = 'default', locale = 'fr', notificationId = '' }) => {
  const trace = require('./pushTrace663');
  let outcome = 'failed';
  let v = null;
  let skip = '';
  let tokens = [];
  try {
    tokens = await gatherFcmTokens(user, userId);
    const signedOut = Array.isArray(tokens.signedOutTokens) ? tokens.signedOutTokens : [];
    const gt = signedOut.length ? pickTemplate(resolveLocale(locale), 'push_generic_663') : null;
    const generic = gt ? {
      tokens: signedOut, title: gt.title, body: gt.body,
      data: { type, route, recipientRole: String(role || ''), generic663: '1', ...(notificationId ? { notificationId } : {}) },
    } : null;
    v = await sendPush(tokens, title, body, {
      ...data, type, route, recipientRole: String(role || ''), ...(notificationId ? { notificationId } : {}),
    }, { userId, role, sound, generic });
    if (v && v.skipped) { outcome = v.reason === 'no_tokens' ? 'no_token' : 'failed'; skip = String(v.reason || 'skipped'); } else outcome = v && v.successCount > 0 ? 'sent' : 'failed';
  } catch (e) {
    skip = `error:${String((e && e.message) || e).slice(0, 120)}`;
    logger.warn(`[push663] envoi hors gabarit ${type} : ${e?.message || e}`);
  }
  try {
    const sum = trace.summarize({
      results: v && Array.isArray(v.results) ? v.results : [],
      platformByToken: tokens.platformByToken, buildByToken: tokens.buildByToken,
    });
    trace.record({
      type: String(type), templateKey: '', recipientRole: String(role || ''), recipientId: String(userId),
      notificationId: String(notificationId || ''), outcome: outcome === 'sent' ? 'sent' : (v && !v.skipped ? 'failed' : (skip.startsWith('error') ? 'failed' : 'skipped')),
      skipReason: skip, sound: String(sound || ''), route: String(route || ''), ...sum,
    });
  } catch (_) { /* trace au mieux */ }
  return outcome;
};

module.exports = {
  ...(process.env.NODE_ENV === 'test' ? { sendPushForTest675: sendPush, gatherForTest676: gatherFcmTokens, resolveForTest677: resolveUser } : {}),
  pushAndTrace663,
  unverifiedEmailBlocked,
  sendNotification,
  renderNotificationContent,
  resolveAppLocaleAcrossRoles,
  // v565 §2
  NOTIFICATION_SOUNDS,
  NOTIFICATION_CATEGORIES,
  defaultNotificationPrefs,
  normalizeNotificationPrefs,
  categoryForType,
  resolveNotificationPrefsAcrossRoles,
  pushSoundConfig,
  sendBadgeSync, // v566
  prepareNotification, // v599 — e-mail différé
  sendDeferredChatEmail, // v599 — e-mail différé
  sendEmailOnly, // 2610 — e-mail « candidats reçus » regroupé
  resolveRecipientLocale, // 2610
  leadOwnerEmailLink, // 2710 — boutons « Choisir <prénom> » de l'e-mail candidats
  BADGE_MIN_IOS_BUILD,
};
