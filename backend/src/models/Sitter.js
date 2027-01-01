const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { encrypt, isEncrypted } = require('../utils/encryption');
// v532 — cf. Owner.js : l'enum figé ['EUR','USD'] faisait échouer en 500
// l'inscription de tout prestataire choisissant GBP ou CHF dans le wizard.
const { SUPPORTED_CURRENCIES } = require('../utils/currency');

const sitterSchema = new mongoose.Schema(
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
    // v416 — points DÉPENSABLES (cf Owner.js + pawPointsService).
    pawPointsSpendable: { type: Number, default: 0 },
    pawBadgeColor: { type: String, default: '' },
    pawGoldFrame: { type: Boolean, default: false },
    pawBannerUrl: { type: String, default: '' },
    currency: { type: String, enum: SUPPORTED_CURRENCIES, default: 'EUR' },
    address: { type: String, default: '' },
    rate: { type: String, default: '' },
    // v23.1 part 130 — Phase 6 audit P6-4 : cap les champs texte
    // long-format pour éviter le stockage abusif.
    skills: { type: String, default: '', maxlength: 1000 },
    bio: { type: String, default: '', maxlength: 3000 },
    acceptedTerms: { type: Boolean, default: false },
    // Sprint 5 step 4 — traceability of T&C acceptance.
    termsAcceptedAt: { type: Date, default: null },
    termsVersion: { type: String, default: '' },
    service: { type: [String], default: [] },
    verified: { type: Boolean, default: false },
    // v23.1 part 36 — KYC Onfido (paid 3 EUR before verification).
    kycStatus: {
      type: String,
      enum: ['none', 'pending_payment', 'pending_verification', 'verified', 'rejected'],
      default: 'none',
      index: true,
    },
    kycPaymentIntentId: { type: String, default: null },
    kycPaidAt: { type: Date, default: null },
    // 667 — montant et devise RÉELLEMENT encaissés (lus dans le paiement) ; null = paiement d'avant le 17/12 (utils/kycAmount667).
    kycPaidAmount: { type: Number, default: null },
    // 667 — prix de la vérification montré à cette personne (3 € dans sa devise), honoré 24 h (utils/kycAmount667.quoteFor).
    kycQuote667: { amount: { type: Number, default: null }, currency: { type: String, default: '' }, at: { type: Date, default: null } },
    kycPaidCurrency: { type: String, default: '' },
    // v538 — modération vitrine : true = jamais visible dans les listes
    // publiques/app (comptes de test, amis). Basculable depuis l'admin.
    hiddenFromPublic: { type: Boolean, default: false },
    kycApplicantId: { type: String, default: null }, // Onfido applicant id
    kycCheckId: { type: String, default: null }, // Onfido check id
    kycWorkflowRunId: { type: String, default: null }, // Onfido workflow run id
    kycVerifiedAt: { type: Date, default: null },
    kycRejectionReason: { type: String, default: null },
    kycFreeRetries: { type: Number, default: 0 }, // 30/11 (BOB) — relances gratuites après un refus (utils/kycFree1711)
    // 23/12/2026 (BOB, ordre de Daniel « Oui, lance-le ») — dernier état renvoyé par le prestataire de vérification
    // (Didit : Not Started, In Progress, In Review, Approved, Declined…) et rappel « finis ta vérification » (une fois).
    kycProviderStatus: { type: String, default: '' },
    kycProviderStatusAt: { type: Date, default: null },
    kycReminderAt: { type: Date, default: null },
    // 23/12/2026 (BOB, accord de Daniel « Oui, prépare-la ») — badge donné à la main : la personne a été invitée à le
    // confirmer par la vraie vérification (offerte) le… / Didit l'a confirmé le… (utils/kycConfirm2312). Badge jamais retiré ici.
    kycConfirmAskedAt: { type: Date, default: null },
    kycConfirmedAt: { type: Date, default: null },
    isStaff: { type: Boolean, default: false, index: true },
    // v560 — opt-out des e-mails de cycle de vie (lien de désabonnement).
    marketingOptOut: { type: Boolean, default: false },
    rating: { type: Number, default: 0 },
    reviewsCount: { type: Number, default: 0 },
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
    // Sprint 5 step 2 — where the sitter accepts to work.
    canServiceAtOwner: { type: Boolean, default: true },
    canServiceAtSitter: { type: Boolean, default: true },
    // 1011 (BOB) — « J'ai un véhicule (je peux venir chercher l'animal) » ; null = pas répondu.
    hasVehicle: { type: Boolean, default: null },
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
    // Sprint 7 step 2 — Top sitter flag (completed>=20 && avgRating>4.5).
    isTopSitter: { type: Boolean, default: false },
    completedServicesCount: { type: Number, default: 0 },
    averageRating: { type: Number, default: 0 },
    // Sprint 7 step 3 — referral program.
    referralCode: { type: String, unique: true, sparse: true, index: true },
    // 607 (NEO, 02/10) — lien personnel public hopetsit.com/s/<publicSlug>
    // (« ramène tes clients »). Créé à la volée au 1er appel, stable, unique
    // sur gardiens ET promeneurs (contrôle dans utils/publicSlug607.js).
    publicSlug: { type: String, unique: true, sparse: true, trim: true, lowercase: true },
    referredBy: { type: String, default: '' },
    // Sprint 7 step 6 — admin moderation.
    status: { type: String, enum: ['active', 'suspended', 'banned'], default: 'active', index: true },
    banReason: { type: String, default: '' },
    bannedAt: { type: Date, default: null },
    // 29/12/2026 — un jeton de session émis AVANT cette date est refusé (utils/sessionCut2912).
    sessionsValidAfter: { type: Date, default: null },
    // Sprint 5 step 6 — availability calendar. Dates are stored as UTC midnight.
    availableDates: { type: [Date], default: [] },
    unavailableDates: { type: [Date], default: [] },
    // Recurring weekly time-slots during which the sitter is available.
    // Mirror of Walker.availableTimeSlots — additif, alimente l'éditeur de
    // créneaux horaires (jours + heures) de l'écran "Mes tarifs".
    availableTimeSlots: [
      {
        day: {
          type: String,
          enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
          required: true,
        },
        startHour: { type: Number, min: 0, max: 23, required: true },
        endHour: { type: Number, min: 1, max: 24, required: true },
        _id: false,
      },
    ],
    // Sprint 5 step 7 — identity verification. documentUrl is stored encrypted
    // (AES-256-GCM via utils/encryption) and is only readable by the sitter
    // themselves and admins. Never exposed via sanitizeUser.
    identityVerification: {
      status: {
        type: String,
        enum: ['none', 'pending', 'verified', 'rejected'],
        default: 'none',
      },
      documentUrl: { type: String, default: '' },
      submittedAt: { type: Date, default: null },
      reviewedAt: { type: Date, default: null },
      rejectionReason: { type: String, default: '' },
      // v21.1.1 — Stripe Identity removed. Identity verification now uses manual upload.
      provider: { type: String, default: '' },
    },
    avatar: {
      url: { type: String, default: '' },
      publicId: { type: String, default: '' },
    },
    // 655 (05/12/2026) — présentation vidéo (services/presentationVideo655.js). publicId ne sort jamais
    // d'une réponse : utils/sanitize remplace ce bloc par la vue publique ou la vue du prestataire.
    presentationVideo655: {
      type: new mongoose.Schema({
        url: { type: String, default: '' },
        thumbUrl: { type: String, default: '' },
        durationSec: { type: Number, default: 0 },
        uploadedAt: { type: Date, default: null },
        publicId: { type: String, default: '' },
        status: { type: String, enum: ['visible', 'hidden'], default: 'visible' },
        hiddenReason: { type: String, default: '' },
        hiddenAt: { type: Date, default: null },
        reviewedAt: { type: Date, default: null },
      }, { _id: false }),
      default: undefined,
    },
    // PayPal payout destination email for this sitter
    paypalEmail: { type: String, default: '' },
    // IBAN bank transfer payout (like Vinted)
    ibanHolder: { type: String, default: '' },
    ibanNumber: { type: String, default: '' },
    ibanBic: { type: String, default: '' },
    ibanVerified: { type: Boolean, default: false },
    // v21 — Airwallex Beneficiary tied to this IBAN. Created on first IBAN
    // save when PAYMENT_PROVIDER=airwallex ; reused for every payout.
    airwallexBeneficiaryId: { type: String, default: '' },
    // 09/12 — devise du bénéficiaire Airwallex (USD, KRW, JPY, CHF, PLN…).
    // Vide pour les bénéficiaires créés avant le 09/12 : relue chez Airwallex
    // au premier retrait (lecture seule) puis mémorisée.
    airwallexBeneficiaryCurrency: { type: String, default: '' },
    // 09/12 — compte bancaire international (pays sans IBAN : US, KR, JP, CA,
    // AU ; sort code GB ; ou IBAN saisi par le nouvel écran). Voir
    // models/bankAccountSchema0912.js. null / absent = ancien compte IBAN seul.
    bankAccount: { type: require('./bankAccountSchema0912'), default: undefined },
    // 661 — plusieurs comptes (utils/bankAccounts661.js). Absent = ancien compte
    // unique ; les champs ci-dessus restent la vérité du compte PAR DÉFAUT.
    // select:false : jamais renvoyé par une requête existante (profils publics,
    // admin) — seul utils/bankAccounts661.js le lit, avec '+bankAccounts'.
    bankAccounts: { type: [require('./bankAccountListSchema661')], default: undefined, select: false },
    payoutMethod: { type: String, enum: ['stripe', 'paypal', 'iban'], default: 'stripe' },
    // 616 (FLO) — mandat de facturation accepté explicitement au premier retrait
    // (date + version des CGU). Sans date : retrait refusé (BILLING_MANDATE_REQUIRED).
    billingMandateAcceptedAt: { type: Date, default: null },
    billingMandateVersion: { type: String, default: '' },
    // v19.0 — Wallet Vinted-style. Crédité automatiquement quand owner paye
    // une booking (via stripeWebhookController). Le provider peut retirer
    // (SEPA/PayPal) ou payer ses options shop avec. Source de vérité =
    // collection WalletTransaction. Ce champ est un cache pour lookup rapide.
    walletBalance: { type: Number, default: 0, min: 0 },
    walletCurrency: { type: String, default: 'EUR' },
    feedback: [
      {
        reviewerName: { type: String, default: '' },
        rating: { type: Number, default: 0 },
        comment: { type: String, default: '' },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    hourlyRate: { type: Number, default: 0 },
    dailyRate: { type: Number, default: 0 },
    weeklyRate: { type: Number, default: 0 },
    monthlyRate: { type: Number, default: 0 },
    // Premium card — surcharge per extra animal (0 = not configured / hidden).
    // Additif : alimente SitterCard "+X€ / animal" et le détail public.
    extraPetRate: { type: Number, default: 0, min: 0 },
    // 620 (ZOE, 24/10/2026) — tarif PAR VISITE à domicile (`home_visit`) : 0 = non
    // proposé. `visitDurationMinutes` = durée d'une visite (30 ou 60 min).
    // Les tarifs existants (hourly/daily/weekly/monthly) ne bougent pas.
    visitRate: { type: Number, default: 0, min: 0 },
    visitDurationMinutes: { type: Number, enum: [30, 60], default: 30 },
    defaultRateType: {
      type: String,
      enum: ['hour', 'day', 'week', 'month', 'visit'], // 620 — + 'visit'
      default: 'hour',
    },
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
      locationType: { type: String, enum: ['standard', 'large_city'], default: 'standard' },
    },
    servicePricing: {
      homeVisit: {
        basePrice: { type: Number, default: null },
        currency: { type: String, default: 'EUR' },
      },
      dogWalking30: {
        basePrice: { type: Number, default: null },
        currency: { type: String, default: 'EUR' },
      },
      dogWalking60: {
        basePrice: { type: Number, default: null },
        currency: { type: String, default: 'EUR' },
      },
      overnightStay: {
        basePrice: { type: Number, default: null },
        currency: { type: String, default: 'EUR' },
      },
      longStay: {
        basePrice: { type: Number, default: null },
        currency: { type: String, default: 'EUR' },
      },
    },
    // v21.1.1 — Stripe Connect fields removed.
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
    // v568 — cartes enregistrées Airwallex (jetons uniquement, jamais de PAN).
    // Partagé avec les profils owner / walker du même humain.
    airwallexCustomerId: { type: String, default: '' },
    defaultCardConsentId: { type: String, default: '' },
    // ─── v405 refonte — champs additifs (maquettes). 100% ADDITIF.
    dateOfBirth: { type: String, default: '' },
    experienceTags: [{ type: String, trim: true }], // passionate, owner, former_pro, training, educator, volunteer
    acceptedPetTypes: [{ type: String, trim: true }],
    availableDays: [{ type: String, trim: true }], // monday..sunday
    coverageRadiusKm: { type: Number, default: 20 },
    coverageRadiusSetAt: { type: Date, default: null }, // 20/12 — rayon changé par la personne : utils/ownAlertRadius2012
    responseTimeMinutes: { type: Number, default: null },
    twoFactorEnabled: { type: Boolean, default: false },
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
  },
  { timestamps: true }
);

// Strip invalid location before save so MongoDB 2dsphere index never sees coordinates: null
// v23.1 part 136 — passé en pre('validate') pour s'exécuter AVANT la validation
// + ajout de mapBoostLocation (PawSpot custom) qui a le même 2dsphere index.
const _isValidGeoCoord = (coords) =>
  Array.isArray(coords) &&
  coords.length === 2 &&
  typeof coords[0] === 'number' && Number.isFinite(coords[0]) &&
  typeof coords[1] === 'number' && Number.isFinite(coords[1]) &&
  coords[0] >= -180 && coords[0] <= 180 &&
  coords[1] >= -90 && coords[1] <= 90;

sitterSchema.pre('validate', function stripInvalidLocation(next) {
  if (this.location && !_isValidGeoCoord(this.location.coordinates)) {
    // v565 — ville conservée dans le champ plat `city` (point 1).
    if (this.location.city && !this.city) this.city = String(this.location.city).trim();
    this.location = undefined;
  }
  if (this.location && this.location.city && !this.city) this.city = String(this.location.city).trim(); // v565
  if (this.mapBoostLocation && !_isValidGeoCoord(this.mapBoostLocation.coordinates)) {
    this.mapBoostLocation = undefined;
  }
  next();
});

sitterSchema.pre('save', async function hashPassword(next) {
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

sitterSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

// Encrypt sensitive payout fields at rest (AES-256-GCM).
sitterSchema.pre('save', function encryptSensitive(next) {
  if (this.isModified('paypalEmail') && this.paypalEmail && !isEncrypted(this.paypalEmail)) {
    this.paypalEmail = encrypt(this.paypalEmail);
  }
  if (this.isModified('ibanNumber') && this.ibanNumber && !isEncrypted(this.ibanNumber)) {
    this.ibanNumber = encrypt(this.ibanNumber);
  }
  next();
});

// Create geospatial index for location queries (e.g., finding nearby sitters)
sitterSchema.index({ 'location': '2dsphere' });
// v585 — position de PROFIL (`homeLocation`) mémorisée à part du partage en
// direct : la carte pose une personne hors ligne là où elle s'est inscrite
// (utils/personMapPosition.js).
sitterSchema.plugin(require('../utils/personMapPosition').homeLocationPlugin);
sitterSchema.plugin(require('../utils/verifiedAbsent677')); // 677 — un ancien compte sans le champ ne devient pas « jamais confirmé »
// v23.1 part 108 — 2dsphere sur mapBoostLocation (PawSpot custom).
sitterSchema.index({ 'mapBoostLocation': '2dsphere' }, { sparse: true });

// 04/10/2026 (ZOE) — ville enregistrée sous son nom local (« Parigi » → « Paris »).
sitterSchema.plugin(require('../utils/cityCanonicalPlugin0410').cityCanonicalPlugin);
module.exports = mongoose.model('Sitter', sitterSchema);

