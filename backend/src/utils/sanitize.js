const { DEFAULT_CURRENCY } = require('./currency');
const { formatLocationForResponse } = require('./location');
// v469 — Daniel : « des annonces sortent des étoiles alors qu'il n'y a rien à
// censurer ». RACINE : la modération était DESTRUCTIVE à l'écriture (on stockait
// déjà le texte étoilé → impossible de récupérer l'original quand la règle se
// corrige). On passe au modèle NON-DESTRUCTIF (comme PawSpot) : le texte BRUT
// est stocké et on ne censure qu'À LA LECTURE, ici, dans le sérialiseur partagé.
// Ainsi toute amélioration du filtre (mots blancs, ancrage) s'applique
// rétroactivement aux annonces existantes — plus de faux positifs figés.
const { moderateText: _moderatePostText } = require('./../services/textModerationService');
const _cleanPostText = (v) =>
  (typeof v === 'string' && v ? _moderatePostText(v).clean : v);

const sanitizeDoc = (doc, { omit = [] } = {}) => {
  if (!doc) return null;
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  const result = { ...plain };
  omit.forEach((field) => {
    delete result[field];
  });
  delete result.__v;
  if (result._id) {
    result.id = result._id.toString();
    delete result._id;
  }
  return result;
};

const buildMaskedNumber = (number, last4) => {
  const digits = typeof number === 'string' ? number.replace(/\D/g, '') : '';
  const tail = last4 || digits.slice(-4);
  if (!tail) return '';
  const leadingLength = Math.max(digits.length - tail.length, 0);
  const maskedLeading = leadingLength > 0 ? '*'.repeat(leadingLength) : '';
  const combined = `${maskedLeading}${tail}`;
  return combined.replace(/(.{4})/g, '$1 ').trim();
};

const sanitizeCard = (cardDoc) => {
  if (!cardDoc) return null;
  const holderName = cardDoc.holderName || '';
  const last4 = cardDoc.last4 || (cardDoc.number ? cardDoc.number.slice(-4) : '');
  const brand = cardDoc.brand || '';
  const expMonth = cardDoc.expMonth ?? null;
  const expYear = cardDoc.expYear ?? null;
  const expDate =
    cardDoc.expDate ||
    (typeof expMonth === 'number' && typeof expYear === 'number'
      ? `${String(expMonth).padStart(2, '0')}/${String(expYear).slice(-2)}`
      : '');
  const updatedAt =
    cardDoc.updatedAt instanceof Date
      ? cardDoc.updatedAt.toISOString()
      : typeof cardDoc.updatedAt === 'string'
        ? cardDoc.updatedAt
        : null;
  const maskedNumber =
    cardDoc.maskedNumber ||
    buildMaskedNumber(cardDoc.number, last4);

  if (!holderName && !last4 && !brand && !maskedNumber) {
    return null;
  }

  return {
    holderName,
    brand,
    last4: last4 || '',
    maskedNumber: maskedNumber || '',
    expMonth: expMonth ?? null,
    expYear: expYear ?? null,
    expDate: expDate || '',
    updatedAt,
  };
};

const sanitizeUser = (userDoc, { includeCard = false, includeEmail = false, includeIdentityDoc = false } = {}) => {
  if (!userDoc) return null;
  const sanitized = sanitizeDoc(userDoc, { omit: ['password'] });
  delete sanitized.password;
  // 667 — la devise AFFICHÉE est celle du PAIEMENT (utils/serviceCurrency667) : un compte resté en EUR par défaut
  // (Google / Apple) aux États-Unis montrait « 80 € » et faisait payer 80 $. La devise rangée par tarif (walkRates,
  // servicePricing : « EUR » par défaut) suit celle du profil. Rien n'est écrit en base.
  require('./serviceCurrency667').showOneCurrency(sanitized);

  // Sprint 3 step 5: never expose email publicly. Callers serving the
  // authenticated user's own profile (or admin) must opt in with includeEmail.
  if (!includeEmail) {
    delete sanitized.email;
  }

  // v535 — FUITE DE DONNÉES (découverte en préparant le guest mode) : la
  // liste PUBLIQUE des sitters renvoyait ~87 champs par profil, dont le
  // NUMÉRO DE TÉLÉPHONE, les champs IBAN, l'email PayPal, les jetons de
  // notification FCM, le solde du portefeuille et les identifiants KYC —
  // accessibles à n'importe qui, sans compte. `sanitizeUser` ne retirait que
  // mot de passe / email / carte.
  // Règle : ces champs ne sortent QUE dans les contextes « mon propre profil
  // ou admin », qui sont exactement ceux qui passent déjà `includeEmail:
  // true`. Partout ailleurs (listes, profils publics, cartes), on les retire.
  // NB : `kycStatus` est volontairement ABSENT de cette liste — le badge
  // public `identityVerified` en est dérivé quelques lignes plus bas ; il est
  // retiré juste après cette dérivation.
  if (!includeEmail) {
    for (const k of [
      'mobile', 'phone', 'phoneNumber', 'countryCode',
      'address', 'postalCode', 'dateOfBirth', 'dob',
      'ibanNumber', 'ibanBic', 'ibanHolder', 'ibanVerified', 'payoutMethod',
      // 09/12 — compte bancaire international (n° chiffré + 4 derniers chiffres).
      'bankAccount', 'airwallexBeneficiaryCurrency',
      'paypalEmail', 'paypalConnectedAt',
      // v568 — `defaultCardConsentId` est un identifiant de moyen de
      // paiement : réservé au profil propre / admin, comme le client
      // Airwallex juste à côté.
      'airwallexBeneficiaryId', 'airwallexCustomerId', 'defaultCardConsentId',
      'fcmTokens', 'fcmToken',
      // 25/09/2026 (BOB, build 584) — `fcmDevices` (plateformes des jetons
      // push) et `firebaseUid` sortaient encore sur la fiche publique d'un
      // promeneur (vérifié en production sans connexion) : identifiants
      // techniques, jamais publics.
      'fcmDevices', 'firebaseUid',
      'walletBalance', 'walletCurrency',
      'kycApplicantId', 'kycCheckId', 'kycPaymentIntentId',
      'kycWorkflowRunId', 'kycRejectionReason', 'kycPaidAt', 'kycPaidAmount', 'kycPaidCurrency', 'kycQuote667', 'kycVerifiedAt',
      'boostPurchases',
      'acceptedTerms', 'termsAcceptedAt', 'termsVersion',
      'banReason', 'bannedAt', 'sessionsValidAfter', 'oldId', 'authProvider', 'appLocale',
      'blockedUsers', 'notificationPreferences',
      // v566 — données fiscales (NIF, SIRET, TVA…) : profil propre / admin seulement.
      'billingInfo',
      // 607b (ZOE, 01/10/2026) — FUITE relevée par PAM : GET /sitters (public,
      // sans connexion) renvoyait les réglages de compte de chaque gardien.
      // Aucun écran de l'app ni du site ne lit ces champs pour une AUTRE
      // personne (vérifié : ProfileModel, SitterModel, WalkerModel,
      // RawProvider du site) ; la personne les reçoit toujours par son propre
      // profil (includeEmail: true). `pendingEmailCodeHash` et `homeLocation`
      // sont `select: false`, mais une agrégation $geoNear (promeneurs
      // proches) ignore `select: false` : on les retire aussi ici.
      'preferences', 'notificationPrefs', 'searchPreferences', 'servicePreferences',
      'pendingEmail', 'pendingEmailExpiresAt', 'pendingEmailSentAt', 'pendingEmailCodeHash',
      'marketingOptOut', 'twoFactorEnabled', 'referralCode', 'referredBy',
      'favoriteProviders', 'homeLocation',
      // 655 — P1 : dernière position GPS (`lastGps`, exacte, réservée aux amis) et centre-ville
      // de secours (`positionFromCity`) sont `select: false`, mais les agrégations $geoNear
      // (promeneurs proches) les lisent quand même : jamais dans une réponse publique.
      'lastGps', 'positionFromCity',
    ]) {
      delete sanitized[k];
    }
  }

  // Sprint 5 step 7 — redact identity-verification document URL everywhere
  // except for the sitter themselves or the admin; expose a boolean flag only.
  //
  // v23.1 part 251 — Daniel : "jai verifier cardelli hermanos, mais tout
  // les profile on le badge verifier a corriger". Root cause : identityVerified
  // etait calcule depuis l'ANCIEN champ identityVerification.status (flow
  // upload manuel SUPPRIME en v131 — "verification uniquement par Persona").
  // Le vrai flag KYC du flow Persona actuel est kycStatus === 'verified'.
  // On base donc identityVerified sur kycStatus en PRIORITE, avec fallback
  // sur l'ancien identityVerification.status pour les rares users verifies
  // manuellement avant v131. Le flag legacy `verified` (mis a true par
  // diverses actions admin/IBAN) n'est PLUS utilise pour ce badge.
  const kycVerified = sanitized.kycStatus === 'verified';
  const legacyManualVerified =
    sanitized.identityVerification &&
    typeof sanitized.identityVerification === 'object' &&
    sanitized.identityVerification.status === 'verified';
  // 02/10 (FLO) — toujours un booléen : `false || undefined` donnait
  // undefined → la clé disparaissait du JSON public.
  sanitized.identityVerified = !!(kycVerified || legacyManualVerified);
  if (sanitized.identityVerification && typeof sanitized.identityVerification === 'object') {
    if (!includeIdentityDoc) {
      delete sanitized.identityVerification.documentUrl;
    }
  }
  // 611 (PAM) — RANG (Chiot → Légende) sur les PawPoints GAGNÉS depuis
  // toujours (`pawPoints`), jamais sur le solde. Seulement quand le champ a été
  // lu : une projection partielle ne doit pas afficher un faux « Chiot ».
  // BOB (04/10) : un profil SANS le champ (vieux compte) se lit comme 0 →
  // Chiot. Un document complet porte toujours `createdAt` ; une projection
  // partielle (nom + photo d'un participant…) n'en a pas : aucun rang inventé.
  const _has = (k) => Object.prototype.hasOwnProperty.call(sanitized, k);
  if (_has('pawPoints') || _has('createdAt')) {
    sanitized.rank = require('../services/ranks611').rankFor(sanitized.pawPoints);
  }
  if (!includeEmail) {
    // le solde dépensable est une donnée du compte, pas de la fiche publique
    delete sanitized.pawPointsSpendable;
  }

  // v535 — le badge dérivé suffit au public ; le statut KYC brut (et l'objet
  // identityVerification complet) restent réservés au profil propre / admin.
  if (!includeEmail) {
    delete sanitized.kycStatus;
    delete sanitized.identityVerification;
  }
  
  // Only include card if explicitly requested (for card endpoints)
  if (includeCard && sanitized.card) {
    const card = sanitizeCard(sanitized.card);
    if (card) {
      sanitized.card = card;
    } else {
      delete sanitized.card;
    }
  } else {
    // Remove card from all other responses
    delete sanitized.card;
  }

  // Ensure service is always returned as array (for backward compatibility with legacy string)
  if (sanitized.service !== undefined) {
    sanitized.service = Array.isArray(sanitized.service)
      ? sanitized.service
      : sanitized.service
        ? [String(sanitized.service).trim()].filter(Boolean)
        : [];
  }

  // v575 — « dans mon profil j'ai que "nom" et pas "nom et prénom" ».
  // `name` reste la source d'affichage. On expose EN PLUS les deux parties,
  // dérivées de `name` quand le compte est antérieur au champ (1er mot =
  // prénom, le reste = nom). Aucune écriture en base : la dérivation n'est
  // persistée que lorsque l'utilisateur enregistre son profil.
  if (Object.prototype.hasOwnProperty.call(sanitized, 'name')) {
    require('./personName').withDerivedNameParts(sanitized);
  }

  // 655 (05/12/2026) — présentation vidéo : jamais le bloc brut (publicId = chemin de stockage).
  // Profil propre / admin (includeEmail) → + status et hiddenReason ; ailleurs → vue publique,
  // absente si masquée ou interrupteur PRESENTATION_VIDEO_655=off.
  require('../services/presentationVideo655').applyToSanitized(sanitized, { self: includeEmail === true });
  // 655 — « Vus récemment » du propriétaire : donnée de navigation, jamais renvoyée avec un profil.
  delete sanitized.viewedProviders655;

  // Format location for API response (lat, lng, city) - always include for consistent API shape
  const rawLocation = sanitized.location;
  const formattedLocation = formatLocationForResponse(rawLocation);
  sanitized.location = formattedLocation || {
    lat: null,
    lng: null,
    city: '',
    coordinates: [],
    ...(rawLocation?.locationType && { locationType: rawLocation.locationType }),
  };

  return sanitized;
};

// ZOE (05/12/2026, point (b) de BOB) — réservation et conversation : la position de PROFIL
// de l'autre partie (domicile) sortait au mètre près dès l'acceptation, avant tout paiement
// (et dans toute conversation, même sans réservation). Aucun écran ne lit ces coordonnées
// (app 654 : BookingUser / BookingSitter / chat ne lisent que `location.city` ; site
// c87a0217 : aucune lecture de owner|sitter|walker.location.lat/lng) — vérifié.
// Limite retenue : floutée (~1 km, même point que la fiche publique) tant que la
// réservation n'est pas PAYÉE ; exacte une fois payée (le contrat est conclu, une garde à
// domicile a besoin du lieu). Dans une conversation, toujours floutée : l'adresse se donne
// dans le chat, par la personne. La forme du bloc (objet { lat, lng, city, coordinates })
// ne change pas.
function blurParty655(party, keepExact) {
  if (keepExact || !party || typeof party !== 'object' || !party.location) return;
  const { coarsenLocation } = require('./coarseLocation');
  const out = coarsenLocation(party.location, String(party.id || party._id || ''), false);
  if (out && out !== party.location) party.location = out;
}

const sanitizeBooking = (bookingDoc) => {
  if (!bookingDoc) return null;
  const booking = sanitizeDoc(bookingDoc);
  // 669 — le code de remise ne sort JAMAIS par ici (réponses lues aussi par le prestataire) : seule la liste « Mes
  // réservations » du propriétaire le remet (bookingController._formatBookingForUser).
  delete booking.handoverCode;
  const paid655 = String((bookingDoc && bookingDoc.paymentStatus) || '').toLowerCase() === 'paid';
  // 30/11/2026 (build 650) — jour du calendrier toujours présent ('' / null = inconnu : document ancien, app ≤ 649).
  {
    const sd650 = require('./serviceDay650');
    booking.serviceDay = sd650.cleanDay(booking.serviceDay);
    booking.endDay = sd650.cleanDay(booking.endDay);
    booking.dayOnly = typeof booking.dayOnly === 'boolean' ? booking.dayOnly : null;
  }
  if (booking.ownerId && typeof booking.ownerId === 'object' && booking.ownerId._id) {
    booking.owner = sanitizeUser(booking.ownerId);
    delete booking.ownerId;
  }
  if (booking.sitterId && typeof booking.sitterId === 'object' && booking.sitterId._id) {
    booking.sitter = sanitizeUser(booking.sitterId);
    delete booking.sitterId;
  }
  // Session v17 — expose walker as a first-class field when the booking
  // targets a walker instead of a sitter. Mirrors the sitter handling
  // above so the frontend can rely on `booking.walker` being populated
  // when relevant. Same pattern as sanitizeApplication below (L.249-251).
  if (booking.walkerId && typeof booking.walkerId === 'object' && booking.walkerId._id) {
    booking.walker = sanitizeUser(booking.walkerId);
    delete booking.walkerId;
  }
  // ZOE 05/12 — position de l'autre partie floutée tant que la réservation n'est pas payée.
  blurParty655(booking.owner, paid655);
  blurParty655(booking.sitter, paid655);
  blurParty655(booking.walker, paid655);
  // Include pet details if available (petIds array)
  if (bookingDoc.petIds && Array.isArray(bookingDoc.petIds)) {
    booking.pets = bookingDoc.petIds.map(pet => {
      if (pet && typeof pet === 'object' && pet._id) {
        // Pet is populated, return full pet details
        return sanitizePet(pet);
      }
      // Pet is just an ID, return the ID
      return pet?.toString() || pet;
    });
    booking.petIds = bookingDoc.petIds.map(pet => {
      return pet?._id?.toString() || pet?.toString() || pet;
    });
  } else {
    booking.pets = [];
    booking.petIds = [];
  }
  // Include pricing information if available
  if (bookingDoc.pricing) {
    booking.pricing = {
      basePrice: bookingDoc.pricing.basePrice || 0,
      pricingTier: bookingDoc.pricing.pricingTier || 'hourly',
      appliedRate: bookingDoc.pricing.appliedRate || 0,
      totalHours: bookingDoc.pricing.totalHours || 0,
      totalDays: bookingDoc.pricing.totalDays || 0,
      addOns: Array.isArray(bookingDoc.pricing.addOns) ? bookingDoc.pricing.addOns : [],
      addOnsTotal: bookingDoc.pricing.addOnsTotal || 0,
      extraPets: require('./directPrice667').extraPetsView(bookingDoc.pricing), // 667 — supplément par animal, null si aucun
      totalPrice: bookingDoc.pricing.totalPrice || 0,
      commission: bookingDoc.pricing.commission || 0,
      netPayout: bookingDoc.pricing.netPayout || 0,
      // v20.0.11 — alias explicite `netAmount` pour le frontend Flutter
      // qui lit ce champ (BookingPricing.netAmount). Avant cet alias le
      // frontend retombait sur `total * 0.8` et faisait toucher 4.80€ au
      // lieu de 5€ pour un tarif walker de 5€ + 20% commission.
      netAmount: bookingDoc.pricing.netPayout || 0,
      commissionRate: bookingDoc.pricing.commissionRate || 0.2,
      currency: bookingDoc.pricing.currency || DEFAULT_CURRENCY,
    };
  }
  // Include service details if available
  if (bookingDoc.serviceType) {
    booking.serviceType = bookingDoc.serviceType;
  }
  if (bookingDoc.duration !== undefined && bookingDoc.duration !== null) {
    booking.duration = bookingDoc.duration;
  }
  if (bookingDoc.locationType) {
    booking.locationType = bookingDoc.locationType;
  }
  booking.houseSittingVenue = bookingDoc.houseSittingVenue || null;
  if (bookingDoc.recommendedPriceRange) {
    booking.recommendedPriceRange = bookingDoc.recommendedPriceRange;
  }
  // Include status change timestamps
  if (bookingDoc.acceptedAt) {
    booking.acceptedAt = bookingDoc.acceptedAt instanceof Date 
      ? bookingDoc.acceptedAt.toISOString() 
      : bookingDoc.acceptedAt;
  }
  if (bookingDoc.rejectedAt) {
    booking.rejectedAt = bookingDoc.rejectedAt instanceof Date 
      ? bookingDoc.rejectedAt.toISOString() 
      : bookingDoc.rejectedAt;
  }
  if (bookingDoc.agreedAt) {
    booking.agreedAt = bookingDoc.agreedAt instanceof Date 
      ? bookingDoc.agreedAt.toISOString() 
      : bookingDoc.agreedAt;
  }
  if (bookingDoc.paidAt) {
    booking.paidAt = bookingDoc.paidAt instanceof Date 
      ? bookingDoc.paidAt.toISOString() 
      : bookingDoc.paidAt;
  }
  if (bookingDoc.paymentFailedAt) {
    booking.paymentFailedAt = bookingDoc.paymentFailedAt instanceof Date 
      ? bookingDoc.paymentFailedAt.toISOString() 
      : bookingDoc.paymentFailedAt;
  }
  // Include payment status
  if (bookingDoc.paymentStatus) {
    booking.paymentStatus = bookingDoc.paymentStatus;
  }
  // Include cancellation status (without sensitive Stripe IDs)
  if (bookingDoc.cancellation) {
    booking.cancellation = {
      ownerRequested: bookingDoc.cancellation.ownerRequested || false,
      sitterRequested: bookingDoc.cancellation.sitterRequested || false,
      ownerConfirmed: bookingDoc.cancellation.ownerConfirmed || false,
      sitterConfirmed: bookingDoc.cancellation.sitterConfirmed || false,
      requestedAt: bookingDoc.cancellation.requestedAt 
        ? (bookingDoc.cancellation.requestedAt instanceof Date 
          ? bookingDoc.cancellation.requestedAt.toISOString() 
          : bookingDoc.cancellation.requestedAt)
        : null,
      confirmedAt: bookingDoc.cancellation.confirmedAt 
        ? (bookingDoc.cancellation.confirmedAt instanceof Date 
          ? bookingDoc.cancellation.confirmedAt.toISOString() 
          : bookingDoc.cancellation.confirmedAt)
        : null,
      // Note: refundId is not included for security reasons
    };
  }
  // v462 — Daniel : « le bouton annulation avant 72h ne marche pas + pop up
  // en anglais ». Cause racine RÉCURRENTE (v161 / v254 / v449) : le frontend
  // RE-CALCULAIT lui-même l'éligibilité 72h à partir de booking.date seul
  // (minuit, sans timeSlot, en fuseau LOCAL) — un calcul DIFFÉRENT de celui
  // du backend (resolveBookingStartDate = date + timeSlot). Quand les deux
  // divergeaient, le bouton « Confirmer » s'affichait alors que le backend
  // refusait → réponse 409 affichée telle quelle (message backend en ANGLAIS).
  // Fix : le backend devient AUTORITAIRE et expose directement canSelfCancel
  // + hoursUntilStart, calculés EXACTEMENT comme selfCancelWithRefund
  // (mêmes règles : payé + statut non terminal + > 72h). Le frontend n'a plus
  // qu'à lire le booléen → « bouton affiché » ⟺ « le backend acceptera ».
  try {
    const SEVENTY_TWO_HOURS = 72 * 60 * 60 * 1000;
    // Réplique fidèle de parseTimeSlotToHoursMinutes (bookingController.js).
    const parseSlot = (timeSlot) => {
      if (!timeSlot || typeof timeSlot !== 'string') return null;
      const cleaned = timeSlot.trim().toLowerCase().replace(/\s+/g, '');
      const m = cleaned.match(/^(\d{1,2})[:h](\d{0,2})/);
      if (!m) {
        const ho = cleaned.match(/^(\d{1,2})h$/);
        if (ho) {
          const h = Number(ho[1]);
          if (Number.isInteger(h) && h >= 0 && h <= 23) return { h, m: 0 };
        }
        return null;
      }
      const h = Number(m[1]);
      const mm = m[2] === '' ? 0 : Number(m[2]);
      if (!Number.isInteger(h) || !Number.isInteger(mm) || h < 0 || h > 23 || mm < 0 || mm > 59) {
        return null;
      }
      return { h, m: mm };
    };
    // Réplique fidèle de resolveBookingStartDate (bookingController.js).
    const raw = bookingDoc.startDate || bookingDoc.date || null;
    let startMs = null;
    if (raw) {
      const parsed = new Date(raw);
      if (!Number.isNaN(parsed.getTime())) {
        const hasTimePart = typeof raw === 'string' && /T\d{2}:/.test(raw);
        if (!hasTimePart) {
          const hm = parseSlot(bookingDoc.timeSlot);
          if (hm) parsed.setHours(hm.h, hm.m, 0, 0);
          else parsed.setHours(0, 0, 0, 0);
        }
        startMs = parsed.getTime();
      }
    }
    const statusLower = String(bookingDoc.status || '').toLowerCase();
    const isPaidForCancel =
      statusLower === 'paid' ||
      String(bookingDoc.paymentStatus || '').toLowerCase() === 'paid' ||
      !!bookingDoc.paidAt;
    const notTerminal = !['cancelled', 'completed', 'refunded'].includes(statusLower);
    if (startMs != null) {
      const msUntilStart = startMs - Date.now();
      booking.hoursUntilStart = Math.max(0, Math.round(msUntilStart / 3600000));
      booking.canSelfCancel =
        isPaidForCancel && notTerminal && msUntilStart > SEVENTY_TWO_HOURS;
    } else {
      booking.hoursUntilStart = null;
      booking.canSelfCancel = false;
    }
  } catch (_) {
    booking.hoursUntilStart = null;
    booking.canSelfCancel = false;
  }
  return booking;
};

const sanitizeApplication = (applicationDoc) => {
  if (!applicationDoc) return null;
  const application = sanitizeDoc(applicationDoc);
  if (application.ownerId && typeof application.ownerId === 'object' && application.ownerId._id) {
    application.owner = sanitizeUser(application.ownerId);
    delete application.ownerId;
    // 655 — position de PROFIL du propriétaire (son domicile, le plus souvent) : floutée
    // pour le prestataire tant que la réservation liée n'est pas PAYÉE — même limite que
    // les réservations (blurParty655). Aucun écran ne lit ces coordonnées dans une
    // candidature (app 654 : ApplicationUser ne lit aucune position ; site c87a0217 non plus).
    const bk655 = applicationDoc && applicationDoc.bookingId;
    const paid655 = !!(bk655 && typeof bk655 === 'object'
      && String(bk655.paymentStatus || '').toLowerCase() === 'paid');
    blurParty655(application.owner, paid655);
  }
  // 628 (PAM, 29/10) — PawBoost ACTIF du candidat (boostExpiry > maintenant), même calcul que
  // sitterController / walkerController : l'app met les candidats boostés en tête (tri stable).
  const boostedNow = (doc) => !!(doc && doc.boostExpiry && new Date(doc.boostExpiry).getTime() > Date.now());
  if (application.sitterId && typeof application.sitterId === 'object' && application.sitterId._id) {
    application.sitter = sanitizeUser(application.sitterId);
    application.sitter.isBoosted = boostedNow(application.sitterId);
    delete application.sitterId;
  }
  // Session v16.3b - expose walker as a first-class field when present.
  if (application.walkerId && typeof application.walkerId === 'object' && application.walkerId._id) {
    application.walker = sanitizeUser(application.walkerId);
    application.walker.isBoosted = boostedNow(application.walkerId);
    delete application.walkerId;
  }
  // Session v17.1 — ensure postId is always a plain string so the frontend
  // can do equality checks without worrying about ObjectId vs String.
  if (application.postId) {
    application.postId = application.postId.toString();
  } else {
    application.postId = null;
  }
  if (application.serviceDate instanceof Date) {
    application.serviceDate = application.serviceDate.toISOString();
  } else if (!application.serviceDate) {
    application.serviceDate = null;
  }
  if (application.startDate instanceof Date) {
    application.startDate = application.startDate.toISOString();
  } else if (!application.startDate) {
    application.startDate = null;
  }
  if (application.endDate instanceof Date) {
    application.endDate = application.endDate.toISOString();
  } else if (!application.endDate) {
    application.endDate = null;
  }
  // 30/11/2026 (build 650) — jour du calendrier toujours présent ('' / null = inconnu : document ancien, app ≤ 649).
  {
    const sd650 = require('./serviceDay650');
    application.serviceDay = sd650.cleanDay(application.serviceDay);
    application.endDay = sd650.cleanDay(application.endDay);
    application.dayOnly = typeof application.dayOnly === 'boolean' ? application.dayOnly : null;
  }
  if (application.pricing && typeof application.pricing === 'object') {
    application.pricing.pricingTier = application.pricing.pricingTier || 'hourly';
    application.pricing.appliedRate = application.pricing.appliedRate || 0;
    application.pricing.totalHours = application.pricing.totalHours || 0;
    application.pricing.totalDays = application.pricing.totalDays || 0;
    // 620 (ZOE) — quantité / unité / indicatif toujours présents (anciennes candidatures : non indicatives).
    application.pricing.indicative = application.pricing.indicative === true;
    application.pricing.quantity = typeof application.pricing.quantity === 'number' ? application.pricing.quantity : null;
    application.pricing.unit = application.pricing.unit || '';
    application.pricing.stale = application.pricing.stale === true; // 620b — « tarif à venir »
    // 2610 (ZOE, test de FLO) — tarif unitaire FRAIS COMPRIS (ce que paie le propriétaire :
    // 24 €/jour pour 20 €/jour + 20 %) ; `appliedRate` reste le tarif net du prestataire.
    application.pricing.ownerUnitRate = application.pricing.stale ? 0 : require('./applicationNewText617').ownerUnitRate(application.pricing);
  }
  return application;
};

const sanitizePet = (petDoc) => {
  if (!petDoc) return null;
  return sanitizeDoc(petDoc);
};

// 655 (05/12/2026) — `opts.exact` : le lecteur a droit à la position EXACTE de la demande
// (son propriétaire, ou le prestataire dont la réservation liée est payée). Par défaut
// (oubli compris) : position FLOUTÉE ~1 km et position de profil du propriétaire peuplé
// floutée — voir utils/postPrivacy655.js.
const sanitizePost = (postDoc, opts) => {
  if (!postDoc) return null;
  const exact655 = !!(opts && typeof opts === 'object' && opts.exact === true);
  // 655 (point 5) — fiche propriétaire complète pour LUI seul ; tout autre lecteur : liste blanche.
  const self655 = !!(opts && typeof opts === 'object' && opts.self === true);
  const post = sanitizeDoc(postDoc);
  // 27/12/2026 (contrôle ZOE) — ce que la modération écrit pour elle-même ne sort JAMAIS par ici, quel que soit le
  // lecteur : `moderationNote` (historique interne, conservé après une remise en ligne : il partait donc chez tout
  // gardien qui lisait la demande redevenue visible) et `bannedBy` (e-mail de l'admin). L'admin les lit par ses propres
  // routes (/admin/posts), qui ne passent pas par cette fonction. `bannedReason` est écrit pour le propriétaire
  // (models/Post.js) : lui seul le reçoit. Test : tests/moderationLeaks2712.test.js.
  delete post.moderationNote;
  delete post.bannedBy;
  if (!self655) delete post.bannedReason;
  // Only treat as populated owner document when it looks like a user (has name/email), not a raw ObjectId
  const isOwnerDocument =
    post.ownerId &&
    typeof post.ownerId === 'object' &&
    post.ownerId._id &&
    (post.ownerId.name !== undefined || post.ownerId.email !== undefined);
  if (isOwnerDocument) {
    post.owner = sanitizeUser(post.ownerId);
    post.ownerId = post.owner.id;
  } else if (post.ownerId) {
    post.ownerId = post.ownerId.toString();
  }
  post.postType = postDoc.postType || 'request';
  // 27/12/2026 (SAM, « app obligatoire ») — vrai seulement pour une demande créée sur le site qui attend l'app
  // (lue par son propriétaire : elle est absente des listes de tout le monde d'autre).
  post.appPending2712 = postDoc.hidden === true && postDoc.hiddenWhy2712 === 'app' && !postDoc.bannedAt;
  if (Array.isArray(postDoc.images)) {
    post.images = postDoc.images.map((image) => ({
      url: image.url || '',
      publicId: image.publicId || '',
      uploadedAt: image.uploadedAt || null,
    }));
  } else {
    post.images = [];
  }
  if (Array.isArray(postDoc.videos)) {
    post.videos = postDoc.videos.map((video) => ({
      url: video.url || '',
      publicId: video.publicId || '',
      uploadedAt: video.uploadedAt || null,
    }));
  } else {
    post.videos = [];
  }
  // v575 — audit P1-7 : durée de promenade portée par l'annonce (ou null).
  // Exposée explicitement pour que le prestataire envoie la VRAIE durée voulue
  // par le propriétaire au lieu de la deviner.
  post.walkDurationMinutes =
    typeof postDoc.walkDurationMinutes === 'number' ? postDoc.walkDurationMinutes : null;
  // 620 (ZOE) — mode de dates toujours renseigné (ancienne demande : déduit des dates)
  // et visites par jour (null = 1).
  post.dateMode = require('./pricingEngine620').effectiveDateMode(postDoc);
  post.visitsPerDay = [1, 2].includes(Number(postDoc.visitsPerDay)) ? Number(postDoc.visitsPerDay) : null;
  // 667 — nombre facturé, compté par le SERVEUR ({ quantity, unit, rule }) : l'app et le site l'affichent, ils ne le
  // recomptent plus. quantity null = dates à prévoir.
  try {
    const e667 = require('./pricingEngine620');
    const q667 = e667.quantityFor(postDoc, e667.mainService(postDoc));
    post.billing667 = { quantity: q667.quantity, unit: q667.unit, rule: require('./dayRule667').ruleOf(postDoc) };
  } catch (_) { post.billing667 = null; }
  delete post.dayRuleAt667;
  // v587 — budget facultatif du propriétaire (0 / '' sans budget).
  {
    const n = Number(postDoc.budget);
    post.budget = Number.isFinite(n) && n > 0 ? n : 0;
    post.budgetCurrency = post.budget > 0 ? String(postDoc.budgetCurrency || '').toUpperCase() : '';
    // 661 (contrôle ZOE sur simulateur, 10/12) — GET /posts et /posts/requests ne renvoyaient pas `ownerPriceFixed`
    // (seule la liste « nearby » passait par publicBudget) : le promeneur lisait « Tu touches 15 € » (son tarif)
    // sur une demande au prix fixé à 5 €, jusqu'à l'envoi de sa candidature. Même règle partout.
    if (post.budget > 0 && require('./ownerPrice661').fixedBase(postDoc) != null) post.ownerPriceFixed = true;
  }
  // 639 — « nourriture fournie » : toujours true / false / null (null = non
  // précisé, ancienne demande, ou coupe-circuit POST_FOOD_PROVIDED=off).
  post.foodProvided = require('./postExtras1011').publicExtras(postDoc).foodProvided;
  // 30/11 (ZOE) — dates « jour seul » (minuit UTC, sans heure) : true → l'app lit le jour tel quel, sans conversion de
  // fuseau ; false → vraie heure ; null → inconnu (l'app déduit comme avant).
  post.dayOnly = typeof postDoc.dayOnly === 'boolean' ? postDoc.dayOnly : null;
  // 30/11/2026 (build 650) — jours locaux « YYYY-MM-DD » ('' = inconnu ; demande jour seul → jour UTC de ses dates).
  { const d650 = require('./serviceDay650').postDays(postDoc); post.startDay = d650.startDay; post.endDay = d650.endDay; }
  // 28/09 (NEO) — prestataire ciblé par « Demander à <prénom> » ({ role, id } ou null).
  post.targetProvider = require('./targetProvider2809').publicTargetProvider(postDoc);
  // v404 — Daniel : nombre d'animaux + types (chien/chat/NAC…) sur l'annonce.
  post.animalCount = typeof postDoc.animalCount === 'number' ? postDoc.animalCount : 0;
  post.animalTypes = Array.isArray(postDoc.animalTypes) ? postDoc.animalTypes : [];
  if (Array.isArray(postDoc.likes)) {
    post.likes = postDoc.likes.map((like) => ({
      userId: like.userId?.toString() || '',
      userRole: like.userRole || 'Owner',
      createdAt: like.createdAt || null,
    }));
    post.likesCount = post.likes.length;
  } else {
    post.likes = [];
    post.likesCount = 0;
  }
  if (Array.isArray(postDoc.comments)) {
    post.comments = postDoc.comments.map((comment) => ({
      id: comment._id?.toString() || undefined,
      userId: comment.userId?.toString() || '',
      userRole: comment.userRole || 'Owner',
      authorName: comment.authorName || '',
      authorAvatar: comment.authorAvatar?.url || '',
      body: _cleanPostText(comment.body || ''),
      createdAt: comment.createdAt || null,
    }));
    post.commentsCount = post.comments.length;
  } else {
    post.comments = [];
    post.commentsCount = 0;
  }

  // Session v17.1 — reservation marker. Expose as a compact, front-end
  // friendly shape so PetPostCard can render a badge without knowing the
  // underlying Booking / Provider ref types.
  const rb = postDoc.reservedBy;
  if (rb && rb.bookingId) {
    post.reservedBy = {
      bookingId: rb.bookingId.toString(),
      providerRole: rb.providerRole || null,
      providerId: rb.providerId ? rb.providerId.toString() : null,
      // 655 (06/12, BOB) — demande publique : jamais le nom complet du prestataire retenu (« Prénom X. »).
      providerName: rb.providerName ? require('./publicName2809').publicNameFields({ name: rb.providerName }).name : '',
      reservedAt: rb.reservedAt instanceof Date
        ? rb.reservedAt.toISOString()
        : (rb.reservedAt || null),
    };
  } else {
    post.reservedBy = null;
  }

  // Additional optional metadata
  // Dates: return as ISO strings or null
  if (postDoc.startDate instanceof Date) {
    post.startDate = postDoc.startDate.toISOString();
  } else if (postDoc.startDate) {
    post.startDate = String(postDoc.startDate);
  } else {
    post.startDate = null;
  }

  if (postDoc.endDate instanceof Date) {
    post.endDate = postDoc.endDate.toISOString();
  } else if (postDoc.endDate) {
    post.endDate = String(postDoc.endDate);
  } else {
    post.endDate = null;
  }

  const rawServices =
    Array.isArray(postDoc.serviceTypes)
      ? postDoc.serviceTypes
      : postDoc.serviceTypes != null
        ? [postDoc.serviceTypes]
        : [];
  post.serviceTypes = rawServices
    .map((s) => (typeof s === 'string' ? s.trim() : String(s).trim()))
    .filter(Boolean);
  post.houseSittingVenue = postDoc.houseSittingVenue || null;
  post.placeChosen667 = postDoc.placeChosen667 === true; // 667

  if (postDoc.petId) {
    if (typeof postDoc.petId === 'object' && postDoc.petId._id) {
      post.petId = postDoc.petId._id.toString();
    } else {
      post.petId = postDoc.petId.toString();
    }
  } else {
    post.petId = null;
  }

  // Return location object as-is (or null) so frontend gets exactly what it sent
  // 655 — tel quel pour le propriétaire / prestataire payé seulement ; flouté sinon (fin de fonction).
  post.location = postDoc.location || null;

  if (postDoc.notes !== undefined && postDoc.notes !== null) {
    post.notes = typeof postDoc.notes === 'string' ? postDoc.notes : String(postDoc.notes);
  } else {
    post.notes = '';
  }

  // v469 — censure NON-DESTRUCTIVE à la lecture (corps + notes). Le texte
  // stocké reste BRUT ; on n'étoile que l'affichage utilisateur, avec la règle
  // courante (mots blancs + ancrage mot entier) → fini les faux positifs figés.
  post.body = _cleanPostText(post.body);
  post.notes = _cleanPostText(post.notes);

  // 655 — vie privée de la demande (postPrivacy655) : flouté sauf lecteur autorisé.
  require('./postPrivacy655').applyPostPrivacy(post, postDoc, exact655);
  // 655e — texte libre de la DEMANDE (body, notes, traductions) : intact pour le propriétaire, le prestataire payé
  // (exact) et le staff ; nettoyé (téléphone, e-mail, lien, pseudo, adresse) pour tout autre lecteur.
  const staff655e = !!(opts && typeof opts === 'object' && opts.staff === true);
  if (!exact655 && !staff655e && post.postType === 'request') {
    require('./postText655e').cleanPostTexts655e(post);
    require('./postText655e').cleanPostComments655e(post); // ZOE 655e — commentaires d'une demande
  }
  if (!self655 && post.owner && typeof post.owner === 'object') {
    post.owner = require('./postPrivacy655').publicPostOwner655(post.owner);
  }

  return post;
};

const sanitizeConversation = (conversationDoc) => {
  if (!conversationDoc) return null;
  const conversation = sanitizeDoc(conversationDoc);
  if (conversation.ownerId && typeof conversation.ownerId === 'object' && conversation.ownerId._id) {
    conversation.owner = sanitizeUser(conversation.ownerId);
    delete conversation.ownerId;
  } else if (conversation.ownerId) {
    conversation.ownerId = conversation.ownerId.toString();
  }
  if (conversation.sitterId && typeof conversation.sitterId === 'object' && conversation.sitterId._id) {
    conversation.sitter = sanitizeUser(conversation.sitterId);
    delete conversation.sitterId;
  } else if (conversation.sitterId) {
    conversation.sitterId = conversation.sitterId.toString();
  }
  // v18.7 — walker support in sanitize.
  if (conversation.walkerId && typeof conversation.walkerId === 'object' && conversation.walkerId._id) {
    conversation.walker = sanitizeUser(conversation.walkerId);
    delete conversation.walkerId;
  } else if (conversation.walkerId) {
    conversation.walkerId = conversation.walkerId.toString();
  }
  // ZOE 05/12 — conversation : position de profil des participants toujours floutée.
  blurParty655(conversation.owner, false);
  blurParty655(conversation.sitter, false);
  blurParty655(conversation.walker, false);
  conversation.ownerUnreadCount = conversation.ownerUnreadCount || 0;
  conversation.sitterUnreadCount = conversation.sitterUnreadCount || 0;
  return conversation;
};

const sanitizeMessage = (messageDoc) => {
  if (!messageDoc) return null;
  const message = sanitizeDoc(messageDoc);
  if (message.conversationId && typeof message.conversationId === 'object') {
    message.conversationId = message.conversationId.toString();
  }
  if (message.senderId && typeof message.senderId === 'object') {
    message.senderId = message.senderId.toString();
  }
  if (Array.isArray(message.attachments)) {
    message.attachments = message.attachments.map((attachment) => ({
      url: attachment.url || '',
      publicId: attachment.publicId || '',
      resourceType: attachment.resourceType || 'image',
      format: attachment.format || '',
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
      thumbnailUrl: attachment.thumbnailUrl || '',
      originalFilename: attachment.originalFilename || '',
      // v599 — forme d'onde d'un vocal (absente pour les anciens vocaux).
      ...(Array.isArray(attachment.waveform) && attachment.waveform.length
        ? { waveform: attachment.waveform.map((v) => Number(v) || 0) }
        : {}),
    }));
  } else {
    message.attachments = [];
  }
  if (typeof message.body !== 'string') {
    message.body = '';
  }
  // v19.1.3 — soft-deleted messages: hide body + attachments, keep metadata
  // so the chat still renders a "[message supprimé]" placeholder in order
  // (admin can still see the full body from the moderation panel).
  if (message.deletedAt) {
    message.body = '';
    message.attachments = [];
    message.isDeleted = true;
  } else {
    message.isDeleted = false;
  }
  return message;
};

const sanitizeReview = (reviewDoc) => {
  if (!reviewDoc) return null;
  const review = sanitizeDoc(reviewDoc);
  if (review.reviewerId && typeof review.reviewerId === 'object' && review.reviewerId._id) {
    review.reviewer = sanitizeUser(review.reviewerId);
    delete review.reviewerId;
  } else if (review.reviewerId) {
    review.reviewerId = review.reviewerId.toString();
  }
  if (review.revieweeId && typeof review.revieweeId === 'object' && review.revieweeId._id) {
    review.reviewee = sanitizeUser(review.revieweeId);
    delete review.revieweeId;
  } else if (review.revieweeId) {
    review.revieweeId = review.revieweeId.toString();
  }
  review.verifiedBooking = !!review.bookingId; // 667 — « Avis vérifié · réservation payée sur HoPetSit »
  return review;
};

module.exports = {
  sanitizeDoc,
  sanitizeUser,
  sanitizeCard,
  sanitizeBooking,
  sanitizeApplication,
  sanitizeConversation,
  sanitizeMessage,
  sanitizePost,
  sanitizePet,
  sanitizeReview,
};

