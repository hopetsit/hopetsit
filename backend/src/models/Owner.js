const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
// v532 — source unique de vérité des devises. AVANT : l'enum était figé à
// ['EUR','USD'] alors que l'app propose GBP et CHF (currency_helper.dart) et
// que le backend les accepte (utils/currency.js) → un sitter britannique ou
// suisse terminait ses 5 étapes d'inscription puis recevait un 500
// (ValidationError Mongoose). Aucune inscription possible depuis ces pays.
const { SUPPORTED_CURRENCIES } = require('../utils/currency');

const ownerSchema = new mongoose.Schema(
  {
    // Stable identifier used across role switches (owner <-> sitter)
    // Defaults to this document's _id for new accounts.
    oldId: {
      type: mongoose.Schema.Types.ObjectId,
      index: true,
      default: function () {
        return this._id;
      },
    },
    name: { type: String, required: true, trim: true },
    // v575 — « dans mon profil j'ai que "nom" et pas "nom et prénom" »
    // (Daniel, 21/09/2026). `name` reste la source d'affichage PARTOUT (cartes,
    // chat, réservations, factures, e-mails, admin, site) ; ces deux champs
    // l'alimentent. Optionnels : un compte historique n'a que `name`, et le
    // découpage est alors dérivé À LA LECTURE (utils/personName.js) sans
    // migration de données.
    firstName: { type: String, default: '', trim: true },
    lastName: { type: String, default: '', trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    mobile: { type: String, default: '' },
    countryCode: { type: String, default: '' }, // e.g. "+1", "+44"
    country: { type: String, default: '', uppercase: true, trim: true }, // ISO 3166-1 alpha-2, e.g. "FR"
    // v565 — ville du compte (point 1). AVANT : la ville n'existait que dans
    // `location.city`, or les hooks retirent `location` entier dès que
    // [lng, lat] manque (index 2dsphere) → la ville saisie à l'inscription
    // sans GPS était perdue (« ? » dans l'admin). Champ plat, conservé par les
    // hooks et synchronisé sur les 3 profils de la personne.
    city: { type: String, default: '', trim: true },
    // 23/10/2026 (PAM, build 619 — ordre de Daniel « code postal = position ») : code postal du
    // compte (app ≥ 619 et site). La position est géocodée à partir de lui (geocodePostal2310)
    // à l'inscription et dans « Modifier le profil » ; synchronisé sur les 3 profils.
    postalCode: { type: String, default: '', trim: true, maxlength: 12 },
    // v565 §6 — présence : horodatage de la dernière déconnexion socket.
    lastSeenAt: { type: Date, default: null },
    // v566 — informations de facturation (NIF, NIE, CIF, SIRET, TVA, EIN,
    // passeport…), synchronisées sur les 3 docs de la personne et copiées
    // en instantané sur chaque facture. Contrat : utils/billingInfo.js.
    billingInfo: require('../utils/billingInfo').billingInfoSchemaFields(),
    // v565 §2 — préférences de notification (son + catégories), synchronisées
    // sur les 3 docs de la personne. Défauts appliqués côté route si absent.
    notificationPrefs: {
      sound: {
        type: String,
        // v565 — Daniel : grenouille par défaut ; 'tweet' = hibou depuis le 18/09.
        enum: ['default', 'frog', 'bark', 'meow', 'tweet', 'vibrate', 'silent'],
        default: 'default', // 18/12 — Daniel : son HoPetSit par défaut (avant : grenouille)
      },
      categories: {
        messages: { type: Boolean, default: true },
        bookings: { type: Boolean, default: true },
        payments: { type: Boolean, default: true },
        friends: { type: Boolean, default: true },
        pawmap: { type: Boolean, default: true },
        live: { type: Boolean, default: true },
        reviews: { type: Boolean, default: true },
        subscriptions: { type: Boolean, default: true },
      },
      // 664 (Daniel, 13/12) — « E-mail » oui / non dans Profil › Notifications. Absent = oui.
      email: { type: Boolean, default: true },
    },
    // v565 §3 — changement d'e-mail par l'utilisateur : nouvelle adresse en
    // attente + code haché (24 h) + horodatage du dernier envoi (1 / 2 min).
    pendingEmail: { type: String, default: '', lowercase: true, trim: true },
    pendingEmailCodeHash: { type: String, default: '', select: false }, // jamais renvoyé par sanitizeUser
    pendingEmailExpiresAt: { type: Date, default: null },
    pendingEmailSentAt: { type: Date, default: null },
    password: { type: String, required: true, minlength: 8 },
    language: { type: String, default: '' },
    // v23.1.348 — Daniel : 'la langue doit suivre le système dès l'installation'.
    // Code de langue UI de l'app ('fr'|'en'|'es'|'de'|'it'|'pt'), synchronisé
    // par l'app (PATCH /users/me/app-locale) au login + à chaque changement.
    // PRIORITAIRE sur 'language' pour la locale des notifications/emails —
    // 'language' reste le champ libre 'langues parlées' affiché sur les profils.
    appLocale: { type: String, default: '' },
    // v23.1.353 — PawSpot communautaire : PawPoints (+badges 🥉🥈🥇👑) et
    // récompenses premium (couleur badge, cadre doré, bannière).
    pawPoints: { type: Number, default: 0, index: true },
    // v416 — points DÉPENSABLES (échangés contre récompenses). pawPoints reste
    // le total À VIE (= niveau, ne baisse jamais). Backfill paresseux côté
    // pawPointsService.getPawState pour les comptes antérieurs.
    pawPointsSpendable: { type: Number, default: 0 },
    pawBadgeColor: { type: String, default: '' },
    pawGoldFrame: { type: Boolean, default: false },
    pawBannerUrl: { type: String, default: '' },
    currency: { type: String, enum: SUPPORTED_CURRENCIES, default: 'EUR' },
    address: { type: String, default: '' },
    bio: { type: String, default: '' },
    skills: { type: String, default: '' },
    acceptedTerms: { type: Boolean, default: false },
    // Sprint 5 step 4 — traceability of T&C acceptance.
    termsAcceptedAt: { type: Date, default: null },
    termsVersion: { type: String, default: '' },
    service: { type: [String], default: [] },
    verified: { type: Boolean, default: false },
    // 27/10/2026 (SAM, décision de Daniel) — PREUVE que la personne lit cette boîte : posée
    // UNIQUEMENT par un vrai clic (lien d'e-mail ouvert dans un navigateur ou l'app, code ou lien
    // de vérification, mot de passe réinitialisé par code). Jamais par un script ni par la
    // publication automatique d'une demande venue de la pub (`verified` n'en est plus la preuve).
    emailProvenAt: { type: Date, default: null },
    emailProofSource: { type: String, default: '' },
    // 27/10 (SAM) — compte créé (ou repris) par la pub à formulaire Meta : marqueur PERMANENT
    // (les AdLead sont purgés à 60 j). Sert à garder les e-mails de candidatures malgré
    // `verified:false` et à ne PAS envoyer la relance « vérifie ton e-mail » (décision de Daniel).
    adLeadAt: { type: Date, default: null },
    isStaff: { type: Boolean, default: false, index: true },
    // 2711 (BOB) — notification « publie ta demande » déjà envoyée à cette personne (une seule fois, services/ownerPublishNudge2711).
    publishNudge2711At: { type: Date, default: null },
    // v560 — opt-out des e-mails de cycle de vie (lien de désabonnement).
    marketingOptOut: { type: Boolean, default: false },
    // External authentication information
    firebaseUid: { type: String, default: null, index: true },
    authProvider: { type: String, enum: ['password', 'google', 'apple'], default: 'password' },
    // Firebase Cloud Messaging registration tokens (one per device). Deduplicated via $addToSet.
    fcmTokens: { type: [String], default: [] },
    // v565 — plateforme de chaque jeton (diagnostic « notifications Apple ») :
    // renseignée par POST /users/fcm-token { token, platform }.
    fcmDevices: {
      type: [{ token: { type: String, trim: true }, platform: { type: String, default: '' }, appBuild: { type: Number, default: 0 }, permission: { type: String, default: '' }, /* 21/12 — autorisation iOS/Android lue par l'app (654) */ at: { type: Date, default: Date.now } }], // v566 — appBuild : badge iOS réservé aux builds ≥ 566
      default: [],
    },
    // 3010 (BOB, Daniel : « la vérification du profil doit être sur les 3 profils ») — l'identité
    // vérifiée d'une PERSONNE (Didit / validation admin sur son profil gardien ou promeneur) est
    // recopiée sur son profil propriétaire par boostSync2910.syncKycForEmail (jamais vérifiée ici).
    kycStatus: { type: String, enum: ['none', 'pending_payment', 'pending_verification', 'verified', 'rejected'], default: 'none', index: true },
    kycVerifiedAt: { type: Date, default: null },
    kycApplicantId: { type: String, default: null },
    identityVerification: {
      status: { type: String, enum: ['none', 'pending', 'verified', 'rejected'], default: 'none' },
      reviewedAt: { type: Date, default: null },
    },
    // Coin Boost — profile boosting system
    boostExpiry: { type: Date, default: null },
    boostTier: { type: String, enum: [null, 'bronze', 'silver', 'gold', 'platinum'], default: null },
    boostPurchases: [{
      tier: { type: String },
      amount: { type: Number },
      currency: { type: String, default: 'EUR' },
      days: { type: Number },
      purchasedAt: { type: Date, default: Date.now },
      paymentProvider: { type: String },
      paymentId: { type: String },
      kind: { type: String, default: 'profile' }, // 'profile' | 'map'
      // v566 — comptabilité à montants réels (cf UserSubscription.payments).
      amountSource: { type: String },
      platform: { type: String },
      environment: { type: String },
      storefront: { type: String },
      originalTransactionId: { type: String },
      excludedFromRevenue: { type: Boolean, default: false },
      refundedAt: { type: Date, default: null },
    }],
    // Phase 5 — PawMap boost (pin highlighted on the map)
    mapBoostExpiry: { type: Date, default: null },
    mapBoostTier: { type: String, enum: [null, 'bronze', 'silver', 'gold', 'platinum'], default: null },
    // v23.1 part 108 — PawSpot location custom (cf Walker.js).
    mapBoostLocation: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], default: undefined },
      label: { type: String, default: '' },
    },
    // Sprint 7 step 1 — loyalty: true when 10+ completed bookings.
    isPremium: { type: Boolean, default: false },
    // Sprint 7 step 3 — referral program.
    referralCode: { type: String, unique: true, sparse: true, index: true },
    referredBy: { type: String, default: '' },
    // Sprint 7 step 6 — admin moderation.
    status: { type: String, enum: ['active', 'suspended', 'banned'], default: 'active', index: true },
    banReason: { type: String, default: '' },
    bannedAt: { type: Date, default: null },
    // 29/12/2026 — un jeton de session émis AVANT cette date est refusé (utils/sessionCut2912).
    sessionsValidAfter: { type: Date, default: null },
    // Sprint 5 step 2 — where the owner is willing to have the service happen.
    servicePreferences: {
      atOwner: { type: Boolean, default: true },  // service happens at the owner's home
      atSitter: { type: Boolean, default: false }, // service happens at the sitter's home
    },
    // v444 — Favoris prestataires : l'owner peut « liker » (cœur) un sitter ou
    // un walker depuis les cartes de recherche. 100 % ADDITIF (défaut []), aucune
    // casse. providerRole = 'sitter' | 'walker' ; providerId = _id du prestataire
    // (stocké en String pour rester agnostique du modèle référencé).
    favoriteProviders: {
      type: [
        {
          _id: false,
          providerId: { type: String, required: true },
          providerRole: { type: String, enum: ['sitter', 'walker'], required: true },
          addedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    // 655 (05/12/2026) — « Vus récemment » (services/ownerProviders655.js) : 20 au plus, le plus
    // récent d'abord, sans doublon. select:false → jamais chargé ni renvoyé avec le profil.
    viewedProviders655: {
      type: [
        {
          _id: false,
          providerId: { type: String, required: true },
          providerRole: { type: String, enum: ['sitter', 'walker'], required: true },
          applicationId: { type: String, default: null },
          viewedAt: { type: Date, default: Date.now },
        },
      ],
      default: undefined,
      select: false,
    },
    // ─── v405 refonte — préférences owner (toggles maquette) + recherche.
    // 100% ADDITIF, tous avec défauts → aucune casse.
    preferences: {
      sendPhotosVideos: { type: Boolean, default: true },
      quickReplies: { type: Boolean, default: true },
      flexibleCancellation: { type: Boolean, default: true },
      pawMapInsurance: { type: Boolean, default: true },
      notifications: { type: Boolean, default: true },
      // v551 — Daniel : « une ligne dans le profil : masquer mon profil sur la
      // carte, pour quelqu'un qui ne veut pas être vu comme utilisateur sauf
      // par ses amis ». Retire le membre des DEUX couches de la PawMap
      // (/friends/members/world et /members/nearby) ; la couche live entre
      // amis (PawFollow) n'est pas concernée, elle dépend d'un partage que
      // l'utilisateur active lui-même. Défaut false = rien ne change pour les
      // comptes existants.
      hideFromMap: { type: Boolean, default: false },
      // v586 — LA vérité « qui me voit sur la carte » : all / friends / hidden
      // (utils/mapVisibility.js). Absent = lu depuis hideFromMap (migration
      // douce) ; pas de défaut pour distinguer « jamais réglé ».
      mapVisibility: { type: String, enum: ['all', 'friends', 'hidden'] },
      // v585 (lot D, 25/09) — « Mon fond » (NORME_DESIGN.md) : papier peint
      // « à mon animal » sur l'app ET le site : auto (selon mon animal) /
      // paws (pattes seules) / none. Enregistré sur le compte, suivi sur les
      // 3 profils et le site. Défaut auto = le nouveau fond, sans réglage.
      wallpaper: { type: String, enum: ['auto', 'paws', 'none'], default: 'auto' },
      // v584 (lot C, 24/09) — préférences de la PawMap enregistrées sur le
      // COMPTE (caméra, calques, rail, mode nuit…), validées par
      // controllers/mapPrefsController.normalizeMapPrefs, synchronisées sur
      // les 3 profils. Objet libre côté schéma : la validation est ailleurs.
      pawMap: { type: mongoose.Schema.Types.Mixed, default: undefined },
    },
    searchPreferences: {
      // services recherchés (promenade, garderie, garde multi-jours, visite domicile)
      services: [{ type: String, trim: true }],
      radiusKm: { type: Number, default: 20 },
      preferredLanguage: { type: String, default: '' },
    },
    // v405 — date de naissance (affichée dans le profil, maquette).
    dateOfBirth: { type: String, default: '' },
    twoFactorEnabled: { type: Boolean, default: false },
    avatar: {
      url: { type: String, default: '' },
      publicId: { type: String, default: '' },
    },
    card: {
      holderName: { type: String, default: '' },
      number: { type: String, default: '' },
      maskedNumber: { type: String, default: '' },
      last4: { type: String, default: '' },
      brand: { type: String, default: '' },
      expMonth: { type: Number, default: null },
      expYear: { type: Number, default: null },
      expDate: { type: String, default: '' },
      cvc: { type: String, default: '' },
      updatedAt: { type: Date, default: null },
    },
    // v568 — cartes enregistrées Airwallex. Le NUMÉRO de carte ne vit JAMAIS
    // ici : Airwallex détient le jeton (payment_consent), nous ne gardons que
    // des identifiants. `airwallexCustomerId` est PARTAGÉ par les 3 profils
    // (owner / sitter / walker) du même humain — c'est ce qui fait que la
    // carte suit la personne et pas le rôle (cf. utils/airwallexCustomer.js).
    airwallexCustomerId: { type: String, default: '' },
    // Consentement (carte) choisi par défaut au paiement.
    defaultCardConsentId: { type: String, default: '' },
    // Location for geospatial queries (GeoJSON Point format). Optional.
    // Only store when valid [lng, lat] coordinates exist; otherwise field is omitted (2dsphere index).
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number],
        default: undefined,
        validate: {
          validator: function(v) {
            return !v || (Array.isArray(v) && v.length === 2 &&
                   typeof v[0] === 'number' && typeof v[1] === 'number' &&
                   v[0] >= -180 && v[0] <= 180 && v[1] >= -90 && v[1] <= 90);
          },
          message: 'Coordinates must be [longitude, latitude] with valid ranges.',
        },
      },
      city: { type: String, default: '', trim: true },
      // v532 — horodatage de la DERNIERE position en direct. Le filtre de
      // fraicheur (24 h) de /friends/live-positions lisait deja ce champ, mais
      // il n'etait declare nulle part : Mongoose le jetait en silence, `at`
      // valait toujours null et aucune position perimee n'etait ecartee.
      updatedAt: { type: Date, default: null },
      // v532 — le partage en direct est-il actif ? Avant, « passer hors ligne »
      // faisait un $unset de location.coordinates. Mais la recherche de
      // prestataires exige ces coordonnees : le gardien disparaissait des
      // resultats jusqu'a ce qu'il ressaisisse son adresse. On garde donc les
      // coordonnees et on eteint le direct avec ce drapeau.
      liveShareActive: { type: Boolean, default: false },
      // v587 — heure de départ du direct en cours (null hors direct).
      liveShareStartedAt: { type: Date, default: null },
      // v589 — arrêt VOULU du direct (depuis n'importe quel appareil) : le service
      // de fond Android d'un autre téléphone ne peut plus le rallumer.
      liveShareStoppedAt: { type: Date, default: null },
    },

    // v21.1.1 — Stripe fields removed.
  },
  { timestamps: true }
);

// Create geospatial index for location queries (e.g., finding nearby sitters)
ownerSchema.index({ 'location': '2dsphere' });
// v585 — position de PROFIL (`homeLocation`) mémorisée à part du partage en
// direct : la carte pose une personne hors ligne là où elle s'est inscrite
// (utils/personMapPosition.js).
ownerSchema.plugin(require('../utils/personMapPosition').homeLocationPlugin);
ownerSchema.plugin(require('../utils/verifiedAbsent677')); // 677 — un ancien compte sans le champ ne devient pas « jamais confirmé »
// v23.1 part 108 — 2dsphere sur mapBoostLocation (PawSpot custom).
ownerSchema.index({ 'mapBoostLocation': '2dsphere' }, { sparse: true });

// Strip invalid location before save so MongoDB 2dsphere index never sees coordinates: null
ownerSchema.pre('save', function stripInvalidLocation(next) {
  if (!this.location) return next();
  const coords = this.location.coordinates;
  const valid =
    Array.isArray(coords) &&
    coords.length === 2 &&
    typeof coords[0] === 'number' &&
    typeof coords[1] === 'number' &&
    coords[0] >= -180 &&
    coords[0] <= 180 &&
    coords[1] >= -90 &&
    coords[1] <= 90;
  if (!valid) {
    // v565 — on garde la ville avant de jeter l'objet géo.
    if (this.location.city && !this.city) this.city = String(this.location.city).trim();
    this.location = undefined;
  }
  next();
});

// v23.1 part 136 — fix Daniel "Google Login Error: Can't extract geo keys".
// Mongoose initialise auto `location: { type: 'Point' }` à cause du default
// 'Point' sur location.type. Si coordinates sont absentes/cassées, le doc
// devient un GeoJSON partiel que l'index 2dsphere refuse au save (et qui
// fait échouer le Google Sign In, le KYC, le boost, l'update profil...).
// Pre-validate hook : si location.coordinates n'est pas un [lng, lat] valide,
// on supprime tout l'objet location pour que l'index 2dsphere skippe le doc.
ownerSchema.pre('validate', function sanitizeLocation(next) {
  const loc = this.location;
  if (loc) {
    const c = loc.coordinates;
    const valid =
      Array.isArray(c) &&
      c.length === 2 &&
      typeof c[0] === 'number' && Number.isFinite(c[0]) &&
      typeof c[1] === 'number' && Number.isFinite(c[1]);
    if (!valid) {
      // v565 — ville conservée dans le champ plat `city` (point 1).
      if (loc.city && !this.city) this.city = String(loc.city).trim();
      this.location = undefined;
    }
  }
  // v565 — ville plate alignée sur location.city quand elle est vide.
  if (this.location && this.location.city && !this.city) this.city = String(this.location.city).trim();
  // Idem pour mapBoostLocation (PawSpot custom).
  const mloc = this.mapBoostLocation;
  if (mloc) {
    const c = mloc.coordinates;
    const valid =
      Array.isArray(c) &&
      c.length === 2 &&
      typeof c[0] === 'number' && Number.isFinite(c[0]) &&
      typeof c[1] === 'number' && Number.isFinite(c[1]);
    if (!valid) {
      this.mapBoostLocation = undefined;
    }
  }
  next();
});

ownerSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) {
    return next();
  }

  try {
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    return next();
  } catch (error) {
    return next(error);
  }
});

ownerSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

// 04/10/2026 (ZOE) — ville enregistrée sous son nom local (« Parigi » → « Paris »).
ownerSchema.plugin(require('../utils/cityCanonicalPlugin0410').cityCanonicalPlugin);
module.exports = mongoose.model('Owner', ownerSchema);

