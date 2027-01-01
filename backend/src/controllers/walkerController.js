const { parseRadiusKm } = require('../utils/searchRadius');
const Walker = require('../models/Walker');
const { selfIdSet } = require('../utils/identityGroup');
const { sanitizeUser } = require('../utils/sanitize');
const { coarsenLocation } = require('../utils/coarseLocation');
// v584 (lot C, 24/09) — règles de visibilité publiques partagées avec la PawMap.
const mapVisibility = require('../utils/mapVisibility');
const { uploadMedia } = require('../services/cloudinary');
const { encrypt, decrypt } = require('../utils/encryption');
const logger = require('../utils/logger');
// v575 — identité partagée entre les 3 profils d'une même personne.
const {
  propagateSharedIdentity,
  groupBeforeWrite676,
  fillMissingIdentityFromSiblings,
} = require('../utils/sharedIdentity');

const bufferToDataUri = (file) => `data:${file.mimetype};base64,${file.buffer.toString('base64')}`;

/**
 * Walker controller — minimal Phase-1 endpoints so the frontend can wire up
 * the walker role. Deeper features (pricing, identity verification, avatar
 * upload, availability calendar) will be added in later sessions mirroring
 * the sitter controller structure.
 */

/**
 * GET /walkers
 * Paginated public list of active walkers, optionally filtered by city.
 */
const listWalkers = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    // Session v15-6 — old walkers created before the `status` field was
    // introduced have the field missing entirely; without this we'd hide
    // them from every owner feed. Treat "missing or active" as active so
    // legacy accounts stay visible until they get their first admin action.
    const filter = {
      // v538 — vitrine : comptes masqués exclus (modération admin).
      hiddenFromPublic: { $ne: true },
      $or: [
        { status: 'active' },
        { status: { $exists: false } },
        { status: null },
      ],
    };
    if (req.query.city) {
      filter['location.city'] = new RegExp(`^${req.query.city}$`, 'i');
    }

    const [walkers, total] = await Promise.all([
      Walker.find(filter)
        .select('-password -ibanNumber -bankAccount -insuranceCertUrl -paypalEmail')
        .sort({ averageRating: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Walker.countDocuments(filter),
    ]);

    // v23.1 part 71 — Daniel : "forfait boost jai ni licone ni lannonce
    // qui remonte". Root cause : this listWalkers (used by the general
    // feed) was returning walkers WITHOUT the isBoosted/boostTier flags.
    // Only findNearbyWalkers had them. Now we enrich + bubble boosted
    // walkers to the top here too. Mirrored on sitterController.
    const _now = new Date();
    // v604 (ZOE) — liste publique sans session : comptes de test retirés.
    const enriched = require('../utils/testAccountMap604').hideTestAccounts(walkers).map((w) => {
      const safe = sanitizeUser(w);
      // v538 — endpoint public : champs sensibles retirés.
      delete safe.firebaseUid;
      delete safe.twoFactorEnabled;
      delete safe.referralCode;
      delete safe.referredBy;
      // 607b (ZOE, 01/10) — prénom + initiale et position floutée ~1 km,
      // comme la fiche et /nearby (cette liste renvoyait l'exact).
      require('../utils/publicListEntry607b').toPublicListEntry(w, safe);
      const isBoosted = w.boostExpiry && new Date(w.boostExpiry) > _now;
      const isMapBoosted = w.mapBoostExpiry && new Date(w.mapBoostExpiry) > _now;
      return {
        ...safe,
        isBoosted: Boolean(isBoosted),
        boostTier: isBoosted ? (w.boostTier || null) : null,
        isMapBoosted: Boolean(isMapBoosted),
        mapBoostTier: isMapBoosted ? (w.mapBoostTier || null) : null,
      };
    });
    // ZOE 05/12 (point (a) de BOB) — liste PUBLIQUE (sans compte) : champs internes retirés,
    // comme /walkers/nearby (isStaff, lastSeenAt, billingMandate*, kycFreeRetries,
    // hiddenFromPublic, status…). Aucun n'est lu par l'app 654 (WalkerModel.fromJson) ni par
    // le site (normalizeProvider) — vérifié sur 1e8e6311 et c87a0217.
    const INTERNAL_655 = ['isStaff', 'lastSeenAt', 'kycFreeRetries', 'hiddenFromPublic', 'status',
      'oldId', 'deletedAt', 'suspendedAt', 'suspensionReason', 'banReason', 'bannedAt',
      'loginAttempts', 'lockUntil', 'lastLoginAt', '__v'];
    for (const e of enriched) {
      for (const k of INTERNAL_655) delete e[k];
      for (const k of Object.keys(e)) if (/^billingMandate/.test(k)) delete e[k];
    }

    enriched.sort((a, b) => {
      const aRank = (a.isMapBoosted ? 2 : 0) + (a.isBoosted ? 1 : 0);
      const bRank = (b.isMapBoosted ? 2 : 0) + (b.isBoosted ? 1 : 0);
      if (aRank !== bRank) return bRank - aRank;
      return 0;
    });

    res.json({
      walkers: enriched,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    logger.error('listWalkers error', error);
    res.status(500).json({ error: 'Unable to list walkers.' });
  }
};

/**
 * GET /walkers/:id
 * Public profile of a single walker by id.
 */
const getWalkerProfile = async (req, res) => {
  try {
    const walker = await Walker.findById(req.params.id)
      .select('-password -ibanNumber -bankAccount -insuranceCertUrl -paypalEmail +homeLocation') // 06/12 — position de profil
      .lean();
    if (!walker) {
      return res.status(404).json({ error: 'Walker not found.' });
    }
    // v23.1.290 — Daniel : les avis (note + commentaire) doivent être visibles
    // par tous sur le détail walker, comme sur le détail sitter. Même format.
    const Review = require('../models/Review');
    const reviewDocs = await Review.find({
      revieweeId: req.params.id,
      revieweeModel: 'Walker',
      hidden: { $ne: true },
    })
      .sort({ createdAt: -1 })
      .populate('reviewerId')
      .lean();
    const formattedReviews = reviewDocs.map((r) => ({
      id: r._id.toString(),
      reviewer: {
        id: r.reviewerId?._id?.toString() || '',
        name: r.reviewerId?.name || '',
        avatar: r.reviewerId?.avatar?.url || '',
      },
      reviewerName: r.reviewerId?.name || '',
      reviewerImage: r.reviewerId?.avatar?.url || '',
      rating: r.rating || 0,
      comment: r.comment || '',
      createdAt: r.createdAt,
    }));
    const payload = sanitizeUser(walker);
    // 22/09/2026 — sanitizeUser retire déjà l'e-mail, le téléphone et la date
    // de naissance, mais PAS la position : les coordonnées exactes (donc le
    // domicile) sortaient pour n'importe quel lecteur. Même arrondi ~1 km que
    // la couche monde de la PawMap ; le promeneur garde sa position exacte.
    let isSelfWalker = false;
    if (req.user && req.user.id) {
      try {
        const { selfIdSet } = require('../utils/identityGroup');
        const ids = await selfIdSet(req);
        isSelfWalker = !!ids && typeof ids.has === 'function'
          && ids.has(String(req.params.id));
      } catch (_) { isSelfWalker = false; }
    }
    // v585 — hors direct actif : la position de PROFIL (personMapPosition).
    if (!isSelfWalker && payload.location) {
      // 06/12 (Daniel, ZOE, PAM) — position de PROFIL lue sur le document brut (`+homeLocation` ajouté à la lecture,
      // sanitizeUser la retire) : même point public que les listes, la carte et utils/pairDistance655.
      payload.location = require('../utils/personMapPosition').displayLocationOf(walker) || payload.location;
    }
    delete payload.homeLocation;
    payload.location = coarsenLocation(payload.location, req.params.id, isSelfWalker);
    // 28/09/2026 — prénom + initiale pour tout autre lecteur que soi.
    if (!isSelfWalker) require('../utils/publicName2809').applyPublicName(payload);
    // 655 (06/12, balayage du point 2 de ZOE) — fiche publique d'un promeneur : mandat de facturation,
    // essais KYC et compteurs de connexion sortaient pour tout lecteur. Aucun lecteur (app 654 : seul l'écran
    // portefeuille lit billingMandate*, sur SA route ; site c87a0217 : aucun). La personne elle-même garde tout.
    if (!isSelfWalker) {
      for (const k of Object.keys(payload)) if (/^billingMandate/.test(k)) delete payload[k];
      for (const k of ['kycFreeRetries', 'loginAttempts', 'lockUntil', 'lastLoginAt']) delete payload[k];
    }
    // 02/10 (NEO) — ville non publiable (e-mail, lien, numéro) retirée pour les autres.
    if (!isSelfWalker) require('../utils/publicCity607').scrubCities(payload);
    payload.reviews = formattedReviews;
    // 628 (PAM, 29/10, point 6 de BOB) — `isBoosted` renvoyait null pour un promeneur (le gardien
    // renvoie true/false) : même calcul que sitterController (boostExpiry > maintenant).
    payload.isBoosted = !!(walker.boostExpiry && new Date(walker.boostExpiry).getTime() > Date.now());
    payload.boostTier = payload.isBoosted ? (walker.boostTier || null) : null;
    // 611 (PAM, demande LEO) — rang toujours présent (champ absent = Chiot).
    payload.rank = require('../services/ranks611').rankFor(walker.pawPoints);
    // v23.1.296 — self-heal : recalcule le statut Top Walker à la lecture du
    // profil pour qu'il reflète toujours les prestations confirmées (même si le
    // recompute à la confirmation n'a pas tourné).
    try {
      const { recomputeWalkerStatus } = require('../services/loyaltyService');
      const loyalty = await recomputeWalkerStatus(req.params.id);
      if (loyalty) {
        payload.completedWalksCount = loyalty.count;
        payload.completedServicesCount = loyalty.count;
        payload.averageRating = loyalty.avgRating;
        payload.isTopWalker = loyalty.isTopWalker ?? payload.isTopWalker;
      }
    } catch (_) {}
    // 0512 (BOB, contrôle de production du lot vie privée) — la FICHE publique gardait les champs internes que ZOE a
    // retirés des listes (isStaff, lastSeenAt, hiddenFromPublic, status…). Même liste, pour tout autre lecteur que soi.
    if (!isSelfWalker) {
      for (const k of ['isStaff', 'lastSeenAt', 'kycFreeRetries', 'hiddenFromPublic', 'status', 'oldId', 'deletedAt',
        'suspendedAt', 'suspensionReason', 'banReason', 'bannedAt', 'loginAttempts', 'lockUntil', 'lastLoginAt', '__v',
        'billingMandateAcceptedAt', 'billingMandateVersion']) delete payload[k];
    }
    res.json({ walker: payload });
  } catch (error) {
    logger.error('getWalkerProfile error', error);
    res.status(500).json({ error: 'Unable to fetch walker profile.' });
  }
};

/**
 * GET /walkers/nearby?lat=&lng=&radiusInMeters=
 * Geospatial lookup of active walkers within a radius. Results sorted by distance.
 */
const findNearbyWalkers = async (req, res) => {
  try {
    const lat = parseFloat(req.query.lat);
    const lng = parseFloat(req.query.lng);
    // v585 (lot D) — règle UNIQUE du rayon (utils/searchRadius) : plafond
    // 500 km comme les curseurs (avant : 200 000 m), défaut 10 km.
    const radiusInMeters = parseRadiusKm(req.query, { defaultKm: 10 }) * 1000;
    // ZOE 05/12 — oracle du rayon : requête élargie de la marge du floutage, rayon demandé
    // jugé ensuite sur le point AFFICHÉ pour les non-amis (coarseLocation.keepInRadius655).
    const { QUERY_MARGIN_M_655, keepInRadius655, byPublicDistance655 } = require('../utils/coarseLocation');
    const queryRadiusM655 = radiusInMeters + QUERY_MARGIN_M_655;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return res.status(400).json({ error: 'Query params `lat` and `lng` are required.' });
    }

    // v23.1 part 108 — recherche en 2 passes pour que les PawSpot avec
    // mapBoostLocation custom apparaissent même si Walker.location est
    // ailleurs (ou pas défini).
    //   Pass 1 : near walker.location (existant)
    //   Pass 2 : near walker.mapBoostLocation, boost actif uniquement
    // On dédupe par _id (la plus proche distance gagne).
    const now = new Date();
    const baseStatusFilter = {
      $or: [
        { status: 'active' },
        { status: { $exists: false } },
        { status: null },
      ],
    };
    const [byLocation, byMapBoost] = await Promise.all([
      Walker.aggregate([
        {
          $geoNear: {
            near: { type: 'Point', coordinates: [lng, lat] },
            distanceField: 'distanceInMeters',
            maxDistance: queryRadiusM655, // ZOE 05/12
            spherical: true,
            query: baseStatusFilter,
            key: 'location',
          },
        },
        { $limit: 50 },
      ]),
      Walker.aggregate([
        {
          $geoNear: {
            near: { type: 'Point', coordinates: [lng, lat] },
            distanceField: 'distanceInMeters',
            maxDistance: queryRadiusM655, // ZOE 05/12
            spherical: true,
            query: {
              ...baseStatusFilter,
              mapBoostExpiry: { $gt: now },
              'mapBoostLocation.coordinates': { $exists: true, $ne: null },
            },
            key: 'mapBoostLocation',
          },
        },
        { $limit: 50 },
      ]).catch(() => []), // si l'index n'existe pas encore, on ignore.
    ]);
    // Dédupe : on garde la plus petite distance par _id.
    const byId = new Map();
    for (const w of byLocation) {
      const id = String(w._id);
      if (!byId.has(id) || w.distanceInMeters < byId.get(id).distanceInMeters) {
        byId.set(id, w);
      }
    }
    for (const w of byMapBoost) {
      const id = String(w._id);
      // Les boostés via PawSpot location sont "vus" depuis ce point custom.
      // On préfère les garder (distance via mapBoostLocation = ce qui compte
      // pour eux).
      if (!byId.has(id) || w.distanceInMeters < byId.get(id).distanceInMeters) {
        byId.set(id, { ...w, _matchedBy: 'mapBoostLocation' });
      }
    }
    // v573 — ne jamais proposer au spectateur ses propres profils (3 rôles).
    const selfIds = await selfIdSet(req);
    // v584 — même règle que /sitters/nearby : amis seulement respecté,
    // position floutée à ~1 km pour les non-amis, test / staff exclus.
    const friendIdsForPrivacy = req.user?.id
      ? await mapVisibility.friendIdsOf(req.user.id)
      : new Set();
    // 18/12 — même règle que les gardiens : comptes bloqués et personnes bloquées entre elles jamais proposés.
    const { isClosedAccount, blockedPeople } = require('../utils/nearbyHidden1812');
    const blocked1812 = await blockedPeople(selfIds);
    const walkers = mapVisibility.applyPublicPrivacy(
      Array.from(byId.values()).filter((w) => !selfIds.has(String(w._id)) && !isClosedAccount(w) && !blocked1812.has(String(w._id))),
      { viewerIds: selfIds, friendIds: friendIdsForPrivacy },
    )
      .map((w) => {
      // Strip sensitive fields
      const { password, ibanNumber, bankAccount, insuranceCertUrl, paypalEmail, ...rest } = w; // 09/12 : bankAccount aussi
      return rest;
    });

    // v23.1 part 65 — Bug 9 : annotate boost flags so the PawMap UI can
    // bubble PawSpot-paid walkers to the top of the list and apply
    // a special pin treatment. Without this, paying for PawSpot had
    // zero visible effect on the map for the walker.
    // v23.1 part 114 — Daniel : "aucun des paw spot ne marche". Quand un
    // walker a un mapBoostLocation custom et que son boost est actif, le
    // marker doit être plotté SUR le PawSpot custom, pas sur son adresse
    // perso. Sinon il achète PawSpot à Pego mais le marker reste chez lui.
    const enriched = walkers.map((w) => {
      const safe = sanitizeUser(w);
      // 28/09/2026 — liste publique : prénom + initiale (règle de Daniel).
      require('../utils/publicName2809').applyPublicName(safe);
      const isBoosted = w.boostExpiry && new Date(w.boostExpiry) > now;
      const isMapBoosted = w.mapBoostExpiry && new Date(w.mapBoostExpiry) > now;
      // Override location.coordinates avec mapBoostLocation quand boost
      // actif ET location custom configurée. La PawMap UI plotte le pin
      // à `safe.location.coordinates`.
      const customCoords = isMapBoosted &&
        w.mapBoostLocation?.coordinates &&
        Array.isArray(w.mapBoostLocation.coordinates) &&
        w.mapBoostLocation.coordinates.length === 2
          ? w.mapBoostLocation.coordinates
          : null;
      const displayLocation = customCoords
        ? {
            type: 'Point',
            coordinates: customCoords,
            city: w.mapBoostLocation?.label || safe.location?.city || '',
          }
        : safe.location;
      return {
        ...safe,
        location: displayLocation,
        // 620 (ZOE) — prix par service (« 10 €/balade ») + priceFrom/priceUnit selon `?service=`.
        ...require('../utils/prices620').priceFromFor(w, 'walker', req.query.priceService || req.query.service),
        prices: require('../utils/prices620').pricesFor(w, 'walker'),
        isBoosted: Boolean(isBoosted),
        boostTier: isBoosted ? (w.boostTier || null) : null,
        isMapBoosted: Boolean(isMapBoosted),
        mapBoostTier: isMapBoosted ? (w.mapBoostTier || null) : null,
        pawSpotLabel: customCoords ? (w.mapBoostLocation?.label || '') : null,
        // 639 (ZOE) — point vert « Disponible aujourd'hui » de la carte publique
        // du site : MÊME règle que la PawMap (mapVisibility.isAvailableDot :
        // promeneur + dispo déclarée aujourd'hui + vu il y a moins de 48 h,
        // coupe-circuit PAWMAP_AVAILABLE_DOT=off). Calculé sur le document
        // d'origine `w` ; aucun autre champ n'est ajouté à la réponse.
        availableDot: mapVisibility.isAvailableDot(w, now, { role: 'walker' }),
        // v23.1 part 240 — Daniel : "barre deconne ... sa met nimporte
        // quoi". Le sitter endpoint exposait `distance` (km) + `distanceInMeters`
        // mais le walker endpoint NE LES EXPOSAIT PAS → la WalkerCard tombait
        // sur distanceKm=null et affichait juste la ville sans km. On
        // expose maintenant les 2 champs pour parite avec sitter.
        // 655 — P1 : position floutée → distance calculée sur le point affiché (jamais au mètre près).
        ...(() => {
          const blurred655 = !!(w.location && w.location.approxKm);
          const exactM = typeof w.distanceInMeters === 'number' ? w.distanceInMeters : null;
          const dm = require('../utils/coarseLocation').publicDistanceMeters(
            lat, lng, displayLocation && displayLocation.coordinates, exactM, blurred655);
          return {
            distance: typeof dm === 'number' ? (dm / 1000).toFixed(2) : null,
            distanceInMeters: typeof dm === 'number' ? dm : null,
            // ZOE 05/12 — rayon jugé sur le point affiché (retiré avant l'envoi).
            _keep655: keepInRadius655(dm, exactM, blurred655, radiusInMeters),
          };
        })(),
        isTopWalker: w.isTopWalker === true,
        // 655 (PAM) — « dès » frais compris pour le propriétaire : `priceFrom` de cette épingle + 20 % (15 % Top).
        ownerPriceFrom655: require('../utils/pricing').ownerPriceFrom655(
          require('../utils/prices620').priceFromFor(w, 'walker', req.query.priceService || req.query.service).priceFrom,
          w.isTopWalker === true,
          require('../utils/serviceCurrency667').currencyOfProfile(w),
        ),
      };
    });

    // ZOE 05/12 — rayon sur le point affiché, tri sur la distance publique, et (point (a) de
    // BOB) champs internes retirés : cette route est PUBLIQUE (sans compte) et renvoyait
    // isStaff, lastSeenAt, billingMandate*, kycFreeRetries, hiddenFromPublic, status…
    // Aucun n'est lu par l'app 654 (WalkerModel.fromJson) ni par le site (normalizeProvider,
    // PublicPawMap) — vérifié sur les commits 1e8e6311 et c87a0217. `mapBoostExpiry` /
    // `boostExpiry` restent (WalkerModel lit mapBoostExpiry).
    const INTERNAL_655 = ['isStaff', 'lastSeenAt', 'kycFreeRetries', 'hiddenFromPublic', 'status',
      'oldId', 'deletedAt', 'suspendedAt', 'suspensionReason', 'banReason', 'bannedAt',
      'loginAttempts', 'lockUntil', 'lastLoginAt', '_matchedBy', '__v'];
    for (let i = enriched.length - 1; i >= 0; i -= 1) {
      const e = enriched[i];
      const keep = e._keep655 !== false;
      delete e._keep655;
      for (const k of INTERNAL_655) delete e[k];
      for (const k of Object.keys(e)) if (/^billingMandate/.test(k)) delete e[k];
      if (!keep) enriched.splice(i, 1);
    }
    enriched.sort(byPublicDistance655);

    enriched.sort((a, b) => {
      const aRank = (a.isMapBoosted ? 2 : 0) + (a.isBoosted ? 1 : 0);
      const bRank = (b.isMapBoosted ? 2 : 0) + (b.isBoosted ? 1 : 0);
      if (aRank !== bRank) return bRank - aRank;
      return 0;
    });

    require('../utils/publicCity607').scrubCities(enriched);
    res.json({ walkers: enriched });
  } catch (error) {
    logger.error('findNearbyWalkers error', error);
    res.status(500).json({ error: 'Unable to fetch nearby walkers.' });
  }
};

/**
 * GET /walkers/me
 * Authenticated walker fetches their own full profile.
 */
const getMyWalkerProfile = async (req, res) => {
  try {
    if (req.user?.role !== 'walker') {
      return res.status(403).json({ error: 'Walker role required.' });
    }
    const walker = await Walker.findById(req.user.id).select('-password').lean();
    if (!walker) {
      return res.status(404).json({ error: 'Walker profile not found.' });
    }
    // v575 — rattrapage À LA LECTURE : un champ d'identité vide ici alors
    // qu'un profil frère le possède est complété (réponse + base, pour ce
    // document seulement). Aucune migration sur la production.
    const { ensureAvatarFromSiblingRoles } = require('../utils/avatarFallback');
    await ensureAvatarFromSiblingRoles(walker, 'walker');
    await fillMissingIdentityFromSiblings(walker, 'walker');
    res.json({ walker: sanitizeUser(walker, { includeEmail: true }) });
  } catch (error) {
    logger.error('getMyWalkerProfile error', error);
    res.status(500).json({ error: 'Unable to fetch walker profile.' });
  }
};

/**
 * PATCH /walkers/me
 * Authenticated walker updates their own editable profile fields.
 */
const updateMyWalkerProfile = async (req, res) => {
  try {
    if (req.user?.role !== 'walker') {
      return res.status(403).json({ error: 'Walker role required.' });
    }

    // Whitelist editable fields to avoid mass-assignment vulnerabilities.
    // Session v16.2 — added `location` and `pickupPreferences` so the walker
    // edit-profile screen stops silently dropping city/lat/lng and the
    // "pickup at owner" toggle on every save.
    const allowed = [
      'name',
      // v575 — « dans mon profil j'ai que "nom" et pas "nom et prénom" ».
      'firstName',
      'lastName',
      'mobile',
      'countryCode',
      // v575 — ces trois champs d'identité manquaient à la liste blanche : un
      // promeneur ne pouvait enregistrer NI son pays, NI sa ville (hors
      // `location.city`), NI sa photo depuis « Modifier le profil ».
      'country',
      'city',
      'avatar',
      'currency',
      'language',
      'appLocale',
      'address',
      'bio',
      'skills',
      'acceptedPetTypes',
      'maxPetsPerWalk',
      'hasInsurance',
      'insuranceExpiresAt',
      'coverageCity',
      'coverageRadiusKm',
      'defaultWalkDurationMinutes',
      'availableTimeSlots',
      'service',
      'location',
      'pickupPreferences',
      // Additif — tarif par animal supplémentaire + temps de réponse + jours
      // dispo + calendrier de dispo (alimente la WalkerCard premium et le
      // détail public, comme côté sitter).
      'extraPetRate',
      'responseTimeMinutes',
      'availableDays',
      'availableDates',
      'unavailableDates',
      // v426 — synchro inscription↔profil : date de naissance + expérience
      // collectées par le wizard 5 étapes, éditables depuis « Modifier le profil ».
      'dateOfBirth',
      'experienceTags',
    ];
    const update = {};
    for (const key of allowed) {
      if (Object.prototype.hasOwnProperty.call(req.body, key)) {
        update[key] = req.body[key];
      }
    }
    // 1011 (BOB) — « J'ai un véhicule » : booléen, ou null pour effacer ; autre valeur ignorée.
    if (typeof req.body.hasVehicle === 'boolean' || req.body.hasVehicle === null) update.hasVehicle = req.body.hasVehicle;

    // 20/12 — rayon changé par la personne : ses alertes le suivent (utils/ownAlertRadius2012).
    if (update.coverageRadiusKm !== undefined) {
      const before = await Walker.findById(req.user.id).select('coverageRadiusKm').lean();
      if (before && require('../utils/ownAlertRadius2012').radiusChanged(before.coverageRadiusKm, update.coverageRadiusKm)) update.coverageRadiusSetAt = new Date();
    }

    // v575 — « prénom » + « nom » : `name` reste la source d'affichage et est
    // recalculé depuis firstName/lastName ; une ancienne app qui n'envoie que
    // `name` voit ses deux parties re-dérivées (utils/personName.js).
    try {
      const { buildNameUpdate } = require('../utils/personName');
      const current = await Walker.findById(req.user.id)
        .select('name firstName lastName appLocale language').lean();
      const nameUpdate = buildNameUpdate(req.body || {}, current || {});
      const r676 = nameUpdate && require('../utils/reservedName676').refusal({ name: nameUpdate.name, current: current && current.name, lang: current && (current.appLocale || current.language) });
      if (r676) return res.status(400).json(r676); // 676 — nom réservé à l'équipe
      if (nameUpdate) Object.assign(update, nameUpdate);
    } catch (nameErr) {
      return res.status(400).json({ error: nameErr.message || 'Name must be a non-empty string.' });
    }

    // Additif — normalise les dates de dispo en UTC midnight (même convention
    // que côté sitter) pour éviter les doublons par fuseau horaire.
    const _toUtcMidnight = (value) => {
      const d = new Date(value);
      if (isNaN(d.getTime())) return null;
      return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
    };
    const _normalizeDateList = (list) =>
      Array.isArray(list)
        ? Array.from(
            new Set(list.map(_toUtcMidnight).filter(Boolean).map((d) => d.toISOString())),
          ).map((s) => new Date(s))
        : [];
    if (update.availableDates !== undefined) {
      update.availableDates = _normalizeDateList(update.availableDates);
    }
    if (update.unavailableDates !== undefined) {
      update.unavailableDates = _normalizeDateList(update.unavailableDates);
    }

    // Session v16.2 — normalise `location`. Frontend sends flat
    // `{lat, lng, city}` but the Walker schema stores GeoJSON
    // `{type:'Point', coordinates:[lng, lat], city}`. Convert here so both
    // shapes are accepted without breaking old clients.
    if (update.location && typeof update.location === 'object') {
      const loc = update.location;
      const hasFlatCoords =
        typeof loc.lat === 'number' && typeof loc.lng === 'number';
      const hasGeoJsonCoords =
        Array.isArray(loc.coordinates) && loc.coordinates.length === 2;
      if (hasFlatCoords && !hasGeoJsonCoords) {
        update.location = {
          type: 'Point',
          coordinates: [loc.lng, loc.lat],
          ...(loc.city ? { city: String(loc.city).trim() } : {}),
          ...(loc.locationType ? { locationType: loc.locationType } : {}),
        };
      } else if (hasGeoJsonCoords) {
        // Already GeoJSON — ensure `type: 'Point'`.
        update.location = {
          type: 'Point',
          coordinates: loc.coordinates,
          ...(loc.city ? { city: String(loc.city).trim() } : {}),
          ...(loc.locationType ? { locationType: loc.locationType } : {}),
        };
      } else if (loc.city) {
        // v20.0.19 — pas de coords mais une ville : on persiste location.city
        // en nested update pour ne pas perdre le champ. Avant, location était
        // intégralement droppé → la ville tapée par l'user disparaissait.
        // v565 — un Point sans coordonnées fait échouer l'index 2dsphere
        // (« can't extract geo keys ») → la ville va dans le champ plat `city`
        // (modèle v565), `location` n'est pas touché.
        delete update.location;
        update.city = String(loc.city).trim();
      } else {
        // No valid coordinates — drop to avoid GeoJSON validation error.
        delete update.location;
      }
    }

    const group676 = await groupBeforeWrite676(req.user.id, update); // 677 — base muette : rien n'est écrit
    const walker = await Walker.findByIdAndUpdate(req.user.id, update, {
      new: true,
      runValidators: true,
    })
      .select('-password')
      .lean();

    if (!walker) {
      return res.status(404).json({ error: 'Walker profile not found.' });
    }

    // v575 — propage les SEULS champs d'identité (nom, prénom, téléphone,
    // indicatif, adresse, ville, pays, langue, devise, date de naissance,
    // photo, position) vers les profils owner + sitter de la même personne.
    // `bio`, `skills`, tarifs et tout ce qui est propre au promeneur restent
    // ici, et une valeur vide n'écrase jamais une valeur existante.
    await propagateSharedIdentity(walker, 'walker', update, { group: group676 });

    res.json({ walker: sanitizeUser(walker, { includeEmail: true }) });
  } catch (error) {
    logger.error('updateMyWalkerProfile error', error);
    if (error.name === 'ValidationError') {
      return res.status(400).json({ error: error.message });
    }
    res.status(500).json({ error: 'Unable to update walker profile.' });
  }
};

/**
 * GET /walkers/me/rates
 * Authenticated walker fetches their walkRates array.
 */
const getMyWalkerRates = async (req, res) => {
  try {
    if (req.user?.role !== 'walker') {
      return res.status(403).json({ error: 'Walker role required.' });
    }
    const walker = await Walker.findById(req.user.id).select('walkRates currency country countryCode location extraPetRate responseTimeMinutes').lean();
    if (!walker) {
      return res.status(404).json({ error: 'Walker profile not found.' });
    }
    res.json({
      walkRates: require('../utils/serviceCurrency667').ratesIn(walker.walkRates || [], require('../utils/serviceCurrency667').currencyOfProfile(walker)), // 667 : une seule devise par promeneur
      currency: require('../utils/serviceCurrency667').currencyOfProfile(walker), // 667 : celle de son pays, jamais l'EUR par défaut
      extraPetRate: walker.extraPetRate || 0,
      responseTimeMinutes: walker.responseTimeMinutes ?? null,
    });
  } catch (error) {
    logger.error('getMyWalkerRates error', error);
    res.status(500).json({ error: 'Unable to fetch walker rates.' });
  }
};

/**
 * PUT /walkers/me/rates
 * Replace the walker's walkRates array. Each entry must be a valid rate object.
 */
const updateMyWalkerRates = async (req, res) => {
  try {
    if (req.user?.role !== 'walker') {
      return res.status(403).json({ error: 'Walker role required.' });
    }
    const { walkRates } = req.body;
    if (!Array.isArray(walkRates)) {
      return res.status(400).json({ error: '`walkRates` must be an array.' });
    }

    // Validate each entry: durationMinutes multiple of 15 between 15 and 300, basePrice >= 0.
    for (const entry of walkRates) {
      if (!entry || typeof entry !== 'object') {
        return res.status(400).json({ error: 'Each walkRate entry must be an object.' });
      }
      const d = Number(entry.durationMinutes);
      if (!Number.isInteger(d) || d < 15 || d > 300 || d % 15 !== 0) {
        return res.status(400).json({
          error: 'durationMinutes must be an integer multiple of 15 between 15 and 300.',
        });
      }
      const p = Number(entry.basePrice);
      if (!Number.isFinite(p) || p < 0) {
        return res.status(400).json({ error: 'basePrice must be a non-negative number.' });
      }
    }

    // 667 — tarif envoyé sans devise : celle du promeneur (pays, sinon réglée), jamais EUR par défaut.
    const me667 = await Walker.findById(req.user.id).select('currency country countryCode location walkRates').lean();
    const myCurrency667 = require('../utils/serviceCurrency667').currencyOfProfile(me667);
    // De-duplicate by durationMinutes (keep the last occurrence).
    const byDuration = new Map();
    for (const entry of walkRates) {
      byDuration.set(Number(entry.durationMinutes), {
        durationMinutes: Number(entry.durationMinutes),
        basePrice: Number(entry.basePrice),
        currency: entry.currency || myCurrency667,
        enabled: entry.enabled !== false,
      });
    }
    const normalized = Array.from(byDuration.values()).sort(
      (a, b) => a.durationMinutes - b.durationMinutes
    );

    const walker = await Walker.findByIdAndUpdate(
      req.user.id,
      { walkRates: normalized },
      { new: true, runValidators: true }
    )
      .select('walkRates currency')
      .lean();

    // 620c (ZOE, 24/10 — décision de Daniel) — tarif de balade posé ou changé : les
    // candidatures « tarif à venir » du promeneur sont recalculées, les deux côtés prévenus.
    const repriced620c = await require('../services/applicationRepricing620')
      .repriceAfterRateChangeSafe(req.body, { providerId: String(req.user.id), providerRole: 'walker' });

    res.json({ walkRates: require('../utils/serviceCurrency667').ratesIn(walker.walkRates || [], myCurrency667), currency: myCurrency667, ...(repriced620c ? { repricedApplications: repriced620c.repriced } : {}) });
  } catch (error) {
    logger.error('updateMyWalkerRates error', error);
    if (error.name === 'ValidationError') {
      return res.status(400).json({ error: error.message });
    }
    res.status(500).json({ error: 'Unable to update walker rates.' });
  }
};

// ── Availability calendar (additif — parité avec le sitter) ──────────────────
// Le walker partage le même écran AvailabilityCalendarScreen côté app ; il lui
// faut donc ses propres endpoints /walkers/me/availability (les /sitters/me/*
// renvoyaient un 403 pour un walker → calendrier silencieusement cassé).

const _toUtcMidnightW = (value) => {
  const d = new Date(value);
  if (isNaN(d.getTime())) return null;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
};
const _normalizeDateListW = (list) =>
  Array.isArray(list)
    ? Array.from(
        new Set(list.map(_toUtcMidnightW).filter(Boolean).map((d) => d.toISOString())),
      ).map((s) => new Date(s))
    : [];

const getMyWalkerAvailability = async (req, res) => {
  try {
    if (req.user?.role !== 'walker') {
      return res.status(403).json({ error: 'Walker role required.' });
    }
    const walker = await Walker.findById(req.user.id)
      .select('availableDates unavailableDates availableTimeSlots')
      .lean();
    if (!walker) return res.status(404).json({ error: 'Walker not found.' });
    res.json({
      availableDates: walker.availableDates || [],
      unavailableDates: walker.unavailableDates || [],
      availableTimeSlots: walker.availableTimeSlots || [],
    });
  } catch (e) {
    logger.error('getMyWalkerAvailability error', e);
    res.status(500).json({ error: 'Unable to fetch availability.' });
  }
};

const updateMyWalkerAvailability = async (req, res) => {
  try {
    if (req.user?.role !== 'walker') {
      return res.status(403).json({ error: 'Walker role required.' });
    }
    const { availableDates, unavailableDates, availableTimeSlots } = req.body || {};
    const update = {};
    if (availableDates !== undefined) update.availableDates = _normalizeDateListW(availableDates);
    if (unavailableDates !== undefined) update.unavailableDates = _normalizeDateListW(unavailableDates);
    if (availableTimeSlots !== undefined && Array.isArray(availableTimeSlots)) {
      update.availableTimeSlots = availableTimeSlots;
    }
    if (!Object.keys(update).length) {
      return res.status(400).json({ error: 'availableDates, unavailableDates or availableTimeSlots required.' });
    }
    const walker = await Walker.findByIdAndUpdate(req.user.id, update, {
      new: true,
      runValidators: true,
    })
      .select('availableDates unavailableDates availableTimeSlots')
      .lean();
    if (!walker) return res.status(404).json({ error: 'Walker not found.' });
    res.json({
      availableDates: walker.availableDates || [],
      unavailableDates: walker.unavailableDates || [],
      availableTimeSlots: walker.availableTimeSlots || [],
    });
  } catch (e) {
    logger.error('updateMyWalkerAvailability error', e);
    if (e.name === 'ValidationError') {
      return res.status(400).json({ error: e.message });
    }
    res.status(500).json({ error: 'Unable to update availability.' });
  }
};

const getWalkerAvailability = async (req, res) => {
  try {
    const walker = await Walker.findById(req.params.id)
      .select('availableDates unavailableDates availableTimeSlots')
      .lean();
    if (!walker) return res.status(404).json({ error: 'Walker not found.' });
    res.json({
      availableDates: walker.availableDates || [],
      unavailableDates: walker.unavailableDates || [],
      availableTimeSlots: walker.availableTimeSlots || [],
    });
  } catch (e) {
    logger.error('getWalkerAvailability error', e);
    res.status(500).json({ error: 'Unable to fetch availability.' });
  }
};

// ── Identity verification (session v3.2) ─────────────────────────────────────
// Mirror of sitterController.submitIdentityVerification so walkers can also
// upload an ID document that the admin dashboard then reviews via the same
// /admin/identity-verifications endpoint (now multi-role aware).

const submitIdentityVerification = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Identity document file is required.' });
    }
    const dataUri = bufferToDataUri(req.file);
    const upload = await uploadMedia({ file: dataUri, folder: 'identity_verification' });
    const walker = await Walker.findByIdAndUpdate(
      req.user.id,
      {
        identityVerification: {
          status: 'pending',
          documentUrl: encrypt(upload.url),
          submittedAt: new Date(),
          reviewedAt: null,
          rejectionReason: '',
        },
      },
      { new: true },
    ).select('identityVerification');
    if (!walker) return res.status(404).json({ error: 'Walker not found.' });
    res.json({
      identityVerification: {
        status: walker.identityVerification.status,
        submittedAt: walker.identityVerification.submittedAt,
      },
    });
  } catch (e) {
    logger.error('walker submitIdentityVerification error', e);
    res.status(500).json({ error: 'Unable to submit identity document.' });
  }
};

const getMyIdentityVerification = async (req, res) => {
  try {
    const walker = await Walker.findById(req.user.id).select('identityVerification');
    if (!walker) return res.status(404).json({ error: 'Walker not found.' });
    const iv = walker.identityVerification || {};
    res.json({
      status: iv.status || 'none',
      submittedAt: iv.submittedAt || null,
      reviewedAt: iv.reviewedAt || null,
      rejectionReason: iv.rejectionReason || '',
      documentUrl: iv.documentUrl ? decrypt(iv.documentUrl) : '',
    });
  } catch (e) {
    logger.error('walker getMyIdentityVerification error', e);
    res.status(500).json({ error: 'Unable to fetch identity verification.' });
  }
};

module.exports = {
  listWalkers,
  getWalkerProfile,
  findNearbyWalkers,
  getMyWalkerProfile,
  updateMyWalkerProfile,
  getMyWalkerRates,
  updateMyWalkerRates,
  getMyWalkerAvailability,
  updateMyWalkerAvailability,
  getWalkerAvailability,
  submitIdentityVerification,
  getMyIdentityVerification,
};
