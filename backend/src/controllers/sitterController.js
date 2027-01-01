const searchRadius = require('../utils/searchRadius');
const { parseRadiusKm } = searchRadius;
const Sitter = require('../models/Sitter');
const { selfIdSet } = require('../utils/identityGroup');
const Review = require('../models/Review');
const Owner = require('../models/Owner');
const { sanitizeUser } = require('../utils/sanitize');
const { decrypt, encrypt, maskEmail } = require('../utils/encryption');
const { uploadMedia } = require('../services/cloudinary');
const { normalizeCurrency, DEFAULT_CURRENCY } = require('../utils/currency');
const logger = require('../utils/logger');
// v575 — identité partagée entre les 3 profils d'une même personne.
const {
  propagateSharedIdentity,
  groupBeforeWrite676,
  fillMissingIdentityFromSiblings,
} = require('../utils/sharedIdentity');
// v576 — fiche gardien « vue par moi-même » : l'e-mail, le téléphone et
// l'adresse ne sortent que pour la personne elle-même (cf. sitterSelfView.js).
const { sitterSelfPrivateFields, isSelfProfile } = require('../utils/sitterSelfView');
const { coarsenLocation } = require('../utils/coarseLocation');
// v584 (lot C, 24/09) — règles de visibilité publiques partagées avec la
// PawMap : amis seulement, floutage ~1 km pour les non-amis, test / staff exclus.
const mapVisibility = require('../utils/mapVisibility');
const {
  validatePriceAgainstRecommended,
  getRecommendedPriceRange,
  SERVICE_TYPES,
  LOCATION_TYPES,
} = require('../utils/pricing');

const isValidEmail = (value) => {
  if (!value || typeof value !== 'string') return false;
  const trimmed = value.trim();
  // Simple but robust email validation for PayPal payout email
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
};

const parseSkills = (skillsStr) => {
  if (!skillsStr || typeof skillsStr !== 'string') return [];
  
  // Split by comma, semicolon, or newline, then trim each item
  return skillsStr
    .split(/[,;\n]/)
    .map(s => s.trim())
    .filter(s => s.length > 0);
};

/**
 * Find nearby sitters based on owner's location
 * Uses MongoDB geospatial queries to find sitters within a specified radius
 */
const findNearbySitters = async (req, res) => {
  try {
    const { lat, lng, coordinates, radius, radiusInMeters: radiusInMetersRaw, service, minRating, includeUnverified = false } = req.query;

    // Validate location input - accept either coordinates array or lat/lng
    let longitude = null;
    let latitude = null;

    if (coordinates) {
      // Parse coordinates array [lng, lat]
      try {
        const coords = JSON.parse(coordinates);
        if (Array.isArray(coords) && coords.length === 2) {
          [longitude, latitude] = coords;
        }
      } catch (e) {
        // If not JSON, try splitting by comma
        const coords = coordinates.split(',').map(Number);
        if (coords.length === 2 && !isNaN(coords[0]) && !isNaN(coords[1])) {
          [longitude, latitude] = coords;
        }
      }
    } else if (lat !== undefined && lng !== undefined) {
      latitude = parseFloat(lat);
      longitude = parseFloat(lng);
    }

    // Validate coordinates
    if (
      latitude === null ||
      longitude === null ||
      isNaN(latitude) ||
      isNaN(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      return res.status(400).json({
        error: 'Valid location is required. Provide either coordinates array [lng, lat] or lat and lng query parameters.',
      });
    }

    // v530 — Daniel : « avec un grand rayon je vois les pet-sitters de TOUS
    // les pays ». CAUSE RACINE : l'app envoie `radiusInMeters` (comme pour
    // /walkers/nearby) mais ce endpoint ne lisait QUE `radius` (km) → le rayon
    // était IGNORÉ → aucun maxDistance → résultats du monde entier, quel que
    // soit le slider. On accepte désormais les DEUX paramètres, on CLAMP dans
    // [0.1 ; 200] km au lieu de rejeter en 400 (l'app envoyait jusqu'à 500+ km),
    // et sans paramètre on applique un plafond par défaut de 200 km (fini le
    // « monde entier » silencieux) — aligné sur findNearbyWalkers.
    // v585 (lot D) — règle UNIQUE du rayon (utils/searchRadius) : plafond
    // 500 km comme les curseurs de l'app (avant : 200 km ici → « 250 km »
    // affiché, 200 appliqué), défaut 200 km, borne inclusive.
    let radiusInMeters = null;
    let radiusInKm = parseRadiusKm(
      { radiusInMeters: radiusInMetersRaw, radius },
      { defaultKm: 200 },
    );
    radiusInMeters = radiusInKm * 1000;

    // Build query filter
    const filter = {
      'location.coordinates': { $exists: true, $type: 'array' },
      // v490 — Daniel : « les utilisateurs supprimés réapparaissent sur la
      // carte ». On exclut les comptes suspended/banned du « autour de moi »
      // (les comptes vraiment supprimés sont déjà hard-deletés). $nin garde
      // 'active' ET les docs sans champ status (anciens).
      status: { $nin: ['suspended', 'banned'] },
    };

    // v23.1 part 220 — Daniel : "owner ne voit pas sitter dans la meme
    // ville". Cause : filter verified:true par defaut, mais le sitter
    // Daniel n'a pas complete KYC Persona (env vars manquantes pendant
    // setup). Resultat : sitter cree mais invisible.
    // Nouveau default : on N'EXCLUT PAS les non-verified, on retourne
    // tout. Le frontend peut afficher un badge "Non verifie" sur les
    // sitters sans KYC, mais ils restent decouvrables. Owner garde le
    // choix.
    // Mode strict si onlyVerified=true (opt-in explicite).
    if (req.query.onlyVerified === 'true' || req.query.onlyVerified === true) {
      filter.verified = true;
    }

    // Optional: Filter by service type (sitter.service is array; match if array contains this value)
    if (service && typeof service === 'string' && service.trim()) {
      filter.service = service.trim();
    }

    // Optional: Filter by minimum rating
    if (minRating !== undefined) {
      const minRatingNum = parseFloat(minRating);
      if (!isNaN(minRatingNum) && minRatingNum >= 0) {
        filter.rating = { $gte: minRatingNum };
      }
    }

    // Build $geoNear stage
    const geoNearStage = {
      $geoNear: {
        near: {
          type: 'Point',
          coordinates: [longitude, latitude], // [lng, lat] format
        },
        distanceField: 'distance', // Distance in meters
        spherical: true,
        query: filter,
        key: 'location',
      },
    };

    // Add maxDistance only if radius is provided
    // ZOE 05/12 — requête élargie de la marge du floutage ; le rayon demandé est appliqué
    // plus bas sur le point AFFICHÉ (coarseLocation.keepInRadius655).
    const { QUERY_MARGIN_M_655, keepInRadius655, byPublicDistance655 } = require('../utils/coarseLocation');
    const queryRadiusM655 = radiusInMeters !== null ? radiusInMeters + QUERY_MARGIN_M_655 : null;
    if (radiusInMeters !== null) {
      geoNearStage.$geoNear.maxDistance = queryRadiusM655;
    }

    // Use MongoDB's $geoNear aggregation to find sitters with distance
    // If no radius is provided, show all sitters sorted by distance
    const aggregationPipeline = [
      geoNearStage,
      {
        $sort: { distance: 1 }, // Sort by distance (nearest first)
      },
    ];

    // Optional: Limit results if radius is provided (otherwise show all)
    if (radiusInMeters !== null) {
      aggregationPipeline.push({
        $limit: 500, // Limit to 500 results when radius is specified
      });
    }

    // v23.1 part 108 — 2e passe : sitters avec PawSpot custom
    // (mapBoostLocation) actifs dans le rayon. On les fusionne dans la
    // liste pour qu'ils apparaissent même si leur Sitter.location est
    // ailleurs (ou non défini).
    const nowMb = new Date();
    const mbStage = {
      $geoNear: {
        near: { type: 'Point', coordinates: [longitude, latitude] },
        distanceField: 'distance',
        spherical: true,
        key: 'mapBoostLocation',
        query: {
          ...filter,
          mapBoostExpiry: { $gt: nowMb },
          'mapBoostLocation.coordinates': { $exists: true, $ne: null },
        },
      },
    };
    if (radiusInMeters !== null) mbStage.$geoNear.maxDistance = queryRadiusM655; // ZOE 05/12
    // v23.1 part 220 — Daniel : "owner ne voit pas sitter dans la meme
    // ville". 3eme passe : sitters qui n'ont PAS de location.coordinates
    // (donc rates par $geoNear) mais qui ont la meme city que le viewer.
    // On essaie de detecter la city du owner depuis ses query params
    // (lat/lng inversement geocode pas dispo ici) OU depuis son user.city.
    let viewerCity = '';
    try {
      const Owner = require('../models/Owner');
      const me = await Owner.findById(req.user?.id)
        .select('city location.city')
        .lean();
      viewerCity = String(
        me?.location?.city || me?.city || '',
      ).trim().toLowerCase();
    } catch (_) {/* ignore */}

    const [primary, viaPawSpot, viaCity] = await Promise.all([
      Sitter.aggregate(aggregationPipeline),
      Sitter.aggregate([mbStage, { $sort: { distance: 1 } }, { $limit: 500 }])
        .catch(() => []),
      // Sitters meme city, peu importe leurs coordonnees.
      // v23.1 part 227 — Daniel : "petsitter cree dans la meme ville ne
      // s'affiche pas". On rend le match city PLUS permissif : substring
      // case-insensitive au lieu de equality stricte. Permet de matcher
      // "Pego" avec "Pego (Alicante)", "Pego, Espagne", etc.
      viewerCity
        ? Sitter.find({
            ...(req.query.onlyVerified === 'true' ? { verified: true } : {}),
            $or: [
              { 'location.city': { $regex: viewerCity.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
              { city: { $regex: viewerCity.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
            ],
          }).limit(100).lean().catch(() => [])
        : Promise.resolve([]),
    ]);
    const sittersById = new Map();
    for (const s of primary) sittersById.set(String(s._id), s);
    for (const s of viaPawSpot) {
      const id = String(s._id);
      if (!sittersById.has(id) || s.distance < (sittersById.get(id).distance || Infinity)) {
        sittersById.set(id, { ...s, _matchedBy: 'mapBoostLocation' });
      }
    }
    // v23.1 part 240 — Daniel screenshot : "la barre pres de chez vous
    // deconne regarde le profil est a + de 250 kms de moi et sa met
    // nimporte quoi". Root cause : on stampait `distance: 0` pour les
    // matchs city alors meme que le sitter etait a 250km dans une autre
    // region (le sitter avait juste son champ city qui matche en
    // substring). Resultat : la carte affichait "À 0.0 km".
    //
    // Fix : on calcule la vraie distance Haversine entre [longitude,
    // latitude] (l'owner) et les coords du sitter quand elles existent.
    // Si le sitter n'a pas de coords du tout, on garde distance=null
    // (le frontend affiche alors juste la ville, pas un faux "0 km").
    //
    // ATTENTION : on continue d'inclure les cityMatch dans la liste
    // (Daniel les voulait visibles pour les sitters fraichement crees
    // sans coords), mais on les EXCLUT si leur vraie distance depasse
    // le radius demande — sinon on contredisait le filtre.
    const haversineKm = searchRadius.haversineKm; // v585 — un seul haversine
    for (const s of viaCity) {
      const id = String(s._id);
      if (sittersById.has(id)) continue;
      let realDistanceMeters = null;
      const coords = s.location && s.location.coordinates;
      if (Array.isArray(coords) && coords.length >= 2) {
        const sLng = Number(coords[0]);
        const sLat = Number(coords[1]);
        if (Number.isFinite(sLat) && Number.isFinite(sLng) &&
            Number.isFinite(latitude) && Number.isFinite(longitude)) {
          const km = haversineKm(latitude, longitude, sLat, sLng);
          realDistanceMeters = km * 1000;
          // Respecter le filtre radius si l'owner en a demande un.
          // v585 — borne INCLUSIVE (« à 4 km » reste visible à 4 km).
          // ZOE 05/12 — marge du floutage ici aussi ; le rayon exact est jugé plus bas.
          if (radiusInMeters !== null &&
              !searchRadius.withinRadiusKm(realDistanceMeters / 1000, queryRadiusM655 / 1000)) {
            continue;
          }
        }
      }
      sittersById.set(id, {
        ...s,
        distance: realDistanceMeters, // vraie distance ou null
        _matchedBy: 'cityMatch',
      });
    }
    // v573 — Daniel : « quand j'utilise les 3 rôles, mon profil gardien et
    // promeneur apparaissent comme proposition ». Une personne = jusqu'à 3
    // documents (même e-mail) : on retire ceux du spectateur.
    const selfIds = await selfIdSet(req);
    // v584 — fuite fermée (lot B du 24/09) : cette route PUBLIQUE renvoyait
    // la position EXACTE, ignorait « visible par mes amis seulement » et
    // laissait passer les comptes de test. Un ami (ou moi) garde l'exact ;
    // tout autre lecteur reçoit une position floutée à ~1 km ; un gardien
    // masqué n'apparaît que pour ses amis ; test / staff / masqués jamais.
    // 18/12 — comptes bloqués par l'admin et personnes bloquées entre elles : jamais proposés.
    const { isClosedAccount, blockedPeople } = require('../utils/nearbyHidden1812');
    const blocked1812 = await blockedPeople(selfIds);
    const friendIdsForPrivacy = req.user?.id
      ? await mapVisibility.friendIdsOf(req.user.id)
      : new Set();
    const sitters = mapVisibility.applyPublicPrivacy(
      Array.from(sittersById.values()).filter((s) => !selfIds.has(String(s._id)) && !isClosedAccount(s) && !blocked1812.has(String(s._id))),
      { viewerIds: selfIds, friendIds: friendIdsForPrivacy },
    );

    // Format response with sitter details
    // v23.1 part 65 — Bug 9 : also surface MAP BOOST (PawSpot) data, not
    // only Profile Boost. Daniel paid PawSpot and saw nothing happen on
    // the map because the endpoint only read sitter.boostExpiry/Tier and
    // ignored sitter.mapBoostExpiry/Tier — the field that the
    // /map-boost/confirm endpoint sets. Now both are exposed and the map
    // sort places mapBoosted (PawSpot) above non-boosted profiles.
    const now = new Date();
    const nearbySitters = sitters.map((sitter) => {
      const skills = parseSkills(sitter.skills);
      const isBoosted = sitter.boostExpiry && new Date(sitter.boostExpiry) > now;
      const isMapBoosted =
        sitter.mapBoostExpiry && new Date(sitter.mapBoostExpiry) > now;
      // v23.1 part 114 — override location quand PawSpot custom actif.
      const customCoords = isMapBoosted &&
        sitter.mapBoostLocation?.coordinates &&
        Array.isArray(sitter.mapBoostLocation.coordinates) &&
        sitter.mapBoostLocation.coordinates.length === 2
          ? sitter.mapBoostLocation.coordinates
          : null;
      const displayCoords = customCoords || sitter.location?.coordinates || null;
      const displayCity = customCoords
        ? (sitter.mapBoostLocation?.label || sitter.location?.city || '')
        : (sitter.location?.city || '');

      return {
        id: sitter._id.toString(),
        // 28/09/2026 — liste publique : prénom + initiale (règle de Daniel).
        name: require('../utils/publicName2809').publicNameFields(sitter).name,
        avatar: {
          url: sitter.avatar?.url || '',
          publicId: sitter.avatar?.publicId || '',
        },
        rating: sitter.rating || 0,
        reviewsCount: sitter.reviewsCount || 0,
        service: Array.isArray(sitter.service) ? sitter.service : sitter.service ? [sitter.service] : [],
        skills: skills,
        hourlyRate: sitter.hourlyRate || 0,
        dailyRate: sitter.dailyRate || 0,
        weeklyRate: sitter.weeklyRate || 0,
        monthlyRate: sitter.monthlyRate || 0,
        // 620 (ZOE) — tarif par visite + prix PAR SERVICE (« 18 €/jour », « 12 €/visite ») ;
        // `priceFrom`/`priceUnit` selon `?service=` (sans : le plus bas, comme avant).
        visitRate: sitter.visitRate || 0,
        visitDurationMinutes: sitter.visitDurationMinutes || 30,
        defaultRateType: sitter.defaultRateType || 'hour',
        ...require('../utils/prices620').priceFromFor(sitter, 'sitter', req.query.priceService || req.query.service),
        prices: require('../utils/prices620').pricesFor(sitter, 'sitter'),
        // Additif — la SitterCard premium lit ces champs (tarif/animal,
        // temps de réponse, disponibilité, prestations, note, badge vérifié).
        // Réponse hand-built → ils doivent être ajoutés explicitement ici.
        extraPetRate: sitter.extraPetRate || 0,
        responseTimeMinutes: sitter.responseTimeMinutes ?? null,
        availableDates: Array.isArray(sitter.availableDates) ? sitter.availableDates : [],
        unavailableDates: Array.isArray(sitter.unavailableDates) ? sitter.unavailableDates : [],
        // v440 — la SitterCard owner lit ces champs : petites pastilles
        // d'animaux gardés + détection « Indisponible » (calendrier vide).
        acceptedPetTypes: Array.isArray(sitter.acceptedPetTypes) ? sitter.acceptedPetTypes : [],
        availableTimeSlots: Array.isArray(sitter.availableTimeSlots) ? sitter.availableTimeSlots : [],
        completedServicesCount: sitter.completedServicesCount || 0,
        averageRating: sitter.averageRating || 0,
        identityVerified:
          sitter.kycStatus === 'verified' ||
          sitter.identityVerification?.status === 'verified',
        // 639 (ZOE) — point vert « Disponible aujourd'hui » de la carte publique
        // du site : MÊME règle que la PawMap (mapVisibility.isAvailableDot :
        // gardien + dispo déclarée aujourd'hui + vu il y a moins de 48 h,
        // coupe-circuit PAWMAP_AVAILABLE_DOT=off). `lastSeenAt` sert au
        // calcul et ne sort jamais de cette réponse.
        availableDot: mapVisibility.isAvailableDot(sitter, now, { role: 'sitter' }),
        bio: sitter.bio || '',
        location: {
          coordinates: displayCoords,
          city: displayCity,
          // v584 — présent quand la position est floutée (non-ami).
          ...(sitter.location?.approxKm && !customCoords
            ? { approxKm: sitter.location.approxKm }
            : {}),
        },
        pawSpotLabel: customCoords ? (sitter.mapBoostLocation?.label || '') : null,
        // 655 — P1 : position floutée → distance calculée sur le point affiché (jamais au mètre près).
        ...(() => {
          const blurred655 = !!sitter.location?.approxKm;
          const dm = require('../utils/coarseLocation').publicDistanceMeters(
            latitude, longitude, displayCoords, sitter.distance, blurred655);
          return {
            // ZOE 05/12 — 0 m (recherche centrée sur le point affiché) reste une distance.
            distance: typeof dm === 'number' ? (dm / 1000).toFixed(2) : null,
            distanceInMeters: typeof dm === 'number' ? dm : null,
            // ZOE 05/12 — rayon jugé sur le point affiché (retiré avant l'envoi).
            _keep655: keepInRadius655(dm, sitter.distance, blurred655, radiusInMeters),
          };
        })(),
        // 655 — P3 : badge Top (commission 15 % au lieu de 20 %), comme sur la fiche.
        isTopSitter: sitter.isTopSitter === true,
        // 655 (PAM) — « dès » frais compris pour le propriétaire : `priceFrom` de cette épingle + 20 % (15 % Top).
        ownerPriceFrom655: require('../utils/pricing').ownerPriceFrom655(
          require('../utils/prices620').priceFromFor(sitter, 'sitter', req.query.priceService || req.query.service).priceFrom,
          sitter.isTopSitter === true,
          require('../utils/serviceCurrency667').currencyOfProfile(sitter),
        ),
        verified: sitter.verified || false,
        isBoosted: isBoosted || false,
        boostTier: isBoosted ? (sitter.boostTier || null) : null,
        isMapBoosted: isMapBoosted || false,
        mapBoostTier: isMapBoosted ? (sitter.mapBoostTier || null) : null,
        // 655 — présentation vidéo (vue publique ; absente si aucune, masquée ou interrupteur coupé).
        ...(() => {
          const v655 = require('../services/presentationVideo655').publicView(sitter.presentationVideo655);
          return v655 ? { presentationVideo655: v655 } : {};
        })(),
      };
    });

    // ZOE 05/12 — oracle du rayon / de l'ordre : on ne garde que les fiches dont le point
    // AFFICHÉ est dans le rayon demandé, puis on trie sur la distance PUBLIQUE (avant : ordre
    // du $geoNear = distance exacte).
    for (let i = nearbySitters.length - 1; i >= 0; i -= 1) {
      const keep = nearbySitters[i]._keep655 !== false;
      delete nearbySitters[i]._keep655;
      if (!keep) nearbySitters.splice(i, 1);
    }
    nearbySitters.sort(byPublicDistance655);

    // Sort: mapBoosted (PawSpot — paid for map visibility) > Profile
    // Boosted > distance. PawSpot is the more recent / higher-tier buy.
    nearbySitters.sort((a, b) => {
      const aRank = (a.isMapBoosted ? 2 : 0) + (a.isBoosted ? 1 : 0);
      const bRank = (b.isMapBoosted ? 2 : 0) + (b.isBoosted ? 1 : 0);
      if (aRank !== bRank) return bRank - aRank;
      return 0; // keep original distance order within each rank group
    });

    require('../utils/publicCity607').scrubCities(nearbySitters);
    res.json({
      sitters: nearbySitters,
      count: nearbySitters.length,
      searchLocation: {
        coordinates: [longitude, latitude],
        lat: latitude,
        lng: longitude,
      },
      radius: radiusInKm || null, // null if no radius limit
      radiusInMeters: radiusInMeters || null,
      hasRadiusLimit: radiusInMeters !== null,
    });
  } catch (error) {
    logger.error('Find nearby sitters error', error);
    if (error.message && error.message.includes('index')) {
      return res.status(500).json({
        error: 'Geospatial index not found. Please ensure location index is created.',
      });
    }
    res.status(500).json({ error: 'Unable to find nearby sitters. Please try again later.' });
  }
};

const listSitters = async (req, res) => {
  try {
    // Boosted profiles first, then by rating
    // v538 — vitrine : comptes masqués exclus partout (modération admin).
    // v604 (ZOE) — liste publique sans session : comptes de test retirés.
    const sitters = require('../utils/testAccountMap604').hideTestAccounts(
      await Sitter.find({ hiddenFromPublic: { $ne: true } })
        .sort({ boostExpiry: -1, rating: -1, createdAt: -1 }),
    );
    const now = new Date();
    res.json({ sitters: sitters.map(s => {
      const sanitized = sanitizeUser(s);
      // v538 — endpoint PUBLIC (aussi consommé par le mode invité) : on
      // retire les champs qui n'ont rien à faire dehors.
      delete sanitized.firebaseUid;
      delete sanitized.twoFactorEnabled;
      delete sanitized.referralCode;
      delete sanitized.referredBy;
      const isBoosted = s.boostExpiry && new Date(s.boostExpiry) > now;
      sanitized.isBoosted = isBoosted || false;
      sanitized.boostTier = isBoosted ? (s.boostTier || null) : null;
      // 607b (ZOE, 01/10) — prénom + initiale et position floutée ~1 km,
      // comme la fiche et /nearby (cette liste renvoyait l'exact).
      // 06/12 (ZOE) — champs internes (isStaff, status, lastSeenAt, kycFreeRetries, billingMandate*…) retirés, comme
      // GET /walkers. Liste publique sans session : il n'y a pas de « soi-même » ici.
      return require('../utils/providerInternal655').stripInternal655(
        require('../utils/publicListEntry607b').toPublicListEntry(s, sanitized));
    }) });
  } catch (error) {
    logger.error('Fetch sitters error', error);
    res.status(500).json({ error: 'Unable to fetch sitters. Please try again later.' });
  }
};

const getSitterProfile = async (req, res) => {
  try {
    const { id } = req.params;
    
    // 06/12 (Daniel, ZOE, PAM) — `+homeLocation` : la position de PROFIL (select:false) n'était pas lue ici, donc
    // `displayLocationOf` plus bas retombait sur la dernière position connue (parfois un ancien partage en direct)
    // au lieu de la position de profil des listes et de la carte. Le point public de la fiche est maintenant celui de
    // utils/pairDistance655 (distance demande ↔ prestataire). La position exacte ne sort toujours pas (floutée).
    const q655 = Sitter.findById(id);
    const sitter = await (q655 && typeof q655.select === 'function' ? q655.select('+homeLocation') : q655);
    if (!sitter) {
      return res.status(404).json({ error: 'Sitter not found.' });
    }

    // v576 — « Aucun e-mail ajouté » : cette route sert AUSSI l'écran
    // « Modifier le profil » du gardien. Quand le lecteur est la personne
    // elle-même (l'un des ids de son groupe owner/sitter/walker), on lui rend
    // ses champs privés ET on applique le rattrapage d'identité à la lecture,
    // comme le font déjà `/users/me/profile` et `/walkers/me`. Pour tout autre
    // lecteur, la fiche reste strictement publique (v535).
    let isSelf = false;
    if (req.user && req.user.id) {
      try {
        isSelf = isSelfProfile(await selfIdSet(req), id);
      } catch (_) {
        isSelf = false;
      }
    }
    if (isSelf) {
      try {
        const { ensureAvatarFromSiblingRoles } = require('../utils/avatarFallback');
        await ensureAvatarFromSiblingRoles(sitter, 'sitter');
      } catch (_) {/* best-effort */}
      await fillMissingIdentityFromSiblings(sitter, 'sitter');
    }

    // v23.1.296 — Daniel : "Top Sitter pas à jour après prestation". Double
    // cause : (1) cette réponse était construite À LA MAIN sans
    // completedServicesCount/averageRating/isTopSitter → la carte lisait
    // toujours 0. (2) le recompute à la confirmation pouvait ne pas avoir
    // tourné. On self-heal : on RECALCULE le statut Top Sitter à la lecture et
    // on renvoie ces valeurs (count = services confirmés/terminés, moyenne des
    // avis). Garantit que la carte affiche toujours le bon compteur.
    let loyalty = null;
    try {
      const { recomputeSitterStatus } = require('../services/loyaltyService');
      loyalty = await recomputeSitterStatus(id);
    } catch (_) {}

    // Get reviews for this sitter from Review model
    // v23.1.290 — exclure les avis masqués par l'admin (modération). Sans ce
    // filtre, un avis "hidden" restait visible sur le profil sitter alors que
    // listReviews et le détail walker l'excluent déjà.
    const reviews = await Review.find({
      revieweeId: id,
      revieweeModel: 'Sitter',
      hidden: { $ne: true },
    })
      .sort({ createdAt: -1 })
      .populate('reviewerId');

    // Format reviews with reviewer information
    const formattedReviews = reviews.map((review) => {
      const reviewer = review.reviewerId;
      return {
        id: review._id.toString(),
        reviewer: {
          id: reviewer?._id?.toString() || '',
          name: reviewer?.name || '',
          avatar: reviewer?.avatar?.url || '',
        },
        rating: review.rating || 0,
        comment: review.comment || '',
        createdAt: review.createdAt,
      };
    });

    // Parse skills from string to array
    const skills = parseSkills(sitter.skills);

    // Format sitter profile response
    const sitterProfile = {
      id: sitter._id.toString(),
      name: sitter.name || '',
      // v575 — « nom et prénom » : la complétion du profil juge sur les DEUX
      // parties ; sans elles, l'élément « Nom » du gardien restait rouge.
      firstName: sitter.firstName || '',
      lastName: sitter.lastName || '',
      // v535 — FUITE : cette fiche est PUBLIQUE (route sans requireAuth) et
      // renvoyait l'email, le téléphone (avec indicatif) et l'adresse postale
      // du gardien à n'importe qui. Outre le RGPD, c'est aussi ce qui permet
      // de contourner la plateforme (contact direct sans commission).
      // v576 — ces champs reviennent UNIQUEMENT pour la personne elle-même
      // (`isSelf`), parce que son propre écran d'édition se charge ici.
      ...sitterSelfPrivateFields(sitter, isSelf),
      language: sitter.language || '',
      currency: require('../utils/serviceCurrency667').currencyOfProfile(sitter), // 667 : celle de son pays, jamais l'EUR par défaut
      // v576 — ville PLATE : sans GPS, la ville n'est pas dans `location.city`
      // mais dans le champ plat `city` (modèle v565). Sans cette ligne,
      // l'élément « Ville » de la barre de complétion du gardien ne passait
      // jamais au vert, même après enregistrement.
      city: sitter.city || (sitter.location && sitter.location.city) || '',
      rate: sitter.rate || '',
      hourlyRate: sitter.hourlyRate || 0,
      dailyRate: sitter.dailyRate || 0,
      weeklyRate: sitter.weeklyRate || 0,
      monthlyRate: sitter.monthlyRate || 0,
      // Additif — surcharge par animal supplémentaire (carte/détail public).
      // ⚠️ Réponse hand-built → SANS cette ligne le champ disparaît de l'API
      // publique (cf mémoire getSitterProfile).
      extraPetRate: sitter.extraPetRate || 0,
      // 667 — tarif par visite : facturé en réservation directe, donc montré sur la fiche.
      visitRate: sitter.visitRate || 0,
      visitDurationMinutes: sitter.visitDurationMinutes || 30,
      // Main profile image
      avatar: {
        url: sitter.avatar?.url || '',
        publicId: sitter.avatar?.publicId || '',
      },
      // Rating information
      rating: sitter.rating || 0,
      reviewsCount: sitter.reviewsCount || 0,
      // v23.1.296 — statut Top Sitter (manquait → carte bloquée à 0/20). Self-
      // heal via recomputeSitterStatus ci-dessus, fallback sur le champ stocké.
      completedServicesCount:
          loyalty?.count ?? sitter.completedServicesCount ?? 0,
      averageRating: loyalty?.avgRating ?? sitter.averageRating ?? 0,
      isTopSitter: loyalty?.isTopSitter ?? sitter.isTopSitter ?? false,
      // About/Bio section
      bio: sitter.bio || '',
      // Skills array
      skills: skills,
      // Service type (array)
      service: Array.isArray(sitter.service) ? sitter.service : sitter.service ? [sitter.service] : [],
      verified: sitter.verified || false,
      // 02/10/2026 (FLO) — badge « Identité vérifiée » ABSENT de la fiche
      // détaillée : l'app (SitterModel.identityVerified) et le site
      // (/p/sitter/:id) lisent `identityVerified`, que seule la LISTE
      // renvoyait. Résultat : aucun gardien vérifié n'avait le badge sur sa
      // fiche. `verified` reste le drapeau « e-mail vérifié ». Même règle que
      // la liste (sitterController.listSitters) et utils/mapVisibility.
      identityVerified:
        sitter.kycStatus === 'verified' ||
        sitter.identityVerification?.status === 'verified',
      // 611 (PAM, demande LEO) — rang Chiot → Légende (réponse construite à
      // la main : sans cette ligne la fiche /p n'avait pas de pastille).
      rank: require('../services/ranks611').rankFor(sitter.pawPoints),
      // Location information
      // 22/09/2026 — la position EXACTE (donc le domicile) sortait ici pour
      // n'importe quel lecteur, alors que la couche monde de la PawMap
      // arrondit volontairement à ~1 km. Même règle partout maintenant ;
      // la personne elle-même continue de voir sa position exacte.
      location: sitter.location ? coarsenLocation({
        // v585 — hors direct actif : la position de PROFIL (personMapPosition).
        coordinates: (isSelf ? sitter.location
          : require('../utils/personMapPosition').displayLocationOf(sitter)).coordinates || null,
        city: sitter.location.city || '',
        locationType: sitter.location.locationType || 'standard',
      }, id, isSelf) : null,
      // Reviews array
      reviews: formattedReviews,
      // Boost status
      isBoosted: sitter.boostExpiry && new Date(sitter.boostExpiry) > new Date() ? true : false,
      boostTier: sitter.boostExpiry && new Date(sitter.boostExpiry) > new Date() ? (sitter.boostTier || null) : null,
      // v406 refonte — champs maquette pour la fiche/carte publique du sitter.
      // ⚠️ Réponse hand-built (pas sanitizeUser) → SANS ces lignes ces champs
      // n'apparaissent jamais dans l'API publique (cf mémoire getSitterProfile).
      // 22/09/2026 — la date de naissance EXACTE sortait publiquement. Elle
      // n'est affichée nulle part (ni app ni site : vérifié) et sert à
      // l'écran d'édition du gardien, donc elle reste pour lui seul.
      // `sanitizeUser` la retire déjà côté promeneur ; cette réponse-ci est
      // écrite à la main et échappait à la règle.
      dateOfBirth: isSelf ? (sitter.dateOfBirth || '') : '',
      experienceTags: Array.isArray(sitter.experienceTags) ? sitter.experienceTags : [],
      acceptedPetTypes: Array.isArray(sitter.acceptedPetTypes) ? sitter.acceptedPetTypes : [],
      availableDays: Array.isArray(sitter.availableDays) ? sitter.availableDays : [],
      // Additif — calendrier de disponibilités (carte = "Dispo aujourd'hui/demain").
      // Hand-built → indispensable ici sinon la carte/détail public ne les voit pas.
      availableDates: Array.isArray(sitter.availableDates) ? sitter.availableDates : [],
      unavailableDates: Array.isArray(sitter.unavailableDates) ? sitter.unavailableDates : [],
      availableTimeSlots: Array.isArray(sitter.availableTimeSlots) ? sitter.availableTimeSlots : [],
      coverageRadiusKm: sitter.coverageRadiusKm ?? 20,
      responseTimeMinutes: sitter.responseTimeMinutes ?? null,
      // v406 — préférences + 2FA (onglets Préférences/Sécurité). Hand-built →
      // SANS ces lignes, le reload après sauvegarde les perdrait (cf mémoire
      // getSitterProfile). preferences a des défauts si absent.
      // 607b (ZOE, 01/10) — réservés à la personne elle-même : cette fiche est
      // PUBLIQUE et les renvoyait à n'importe qui (fuite relevée par PAM).
      ...(isSelf ? {
        preferences: sitter.preferences || {},
        searchPreferences: sitter.searchPreferences || {},
        twoFactorEnabled: sitter.twoFactorEnabled === true,
      } : {}),
      createdAt: sitter.createdAt,
      updatedAt: sitter.updatedAt,
      // 655 — présentation vidéo. Hand-built → SANS cette ligne la fiche /p/sitter/:id ne la montre pas.
      // Soi-même : + status / hiddenReason ; les autres : vue publique (absente si masquée ou interrupteur coupé).
      presentationVideo655: sitter.presentationVideo655,
    };
    require('../services/presentationVideo655').applyToSanitized(sitterProfile, { self: isSelf === true });

    // 28/09/2026 — prénom + initiale pour tout autre lecteur que soi.
    if (!isSelf) require('../utils/publicName2809').applyPublicName(sitterProfile);
    // 02/10 (NEO) — ville non publiable (e-mail, lien, numéro) retirée pour les autres.
    if (!isSelf) require('../utils/publicCity607').scrubCities(sitterProfile);
    res.json({ sitter: sitterProfile });
  } catch (error) {
    logger.error('Fetch sitter profile error', error);
    if (error.name === 'CastError') {
      return res.status(400).json({ error: 'Invalid sitter id.' });
    }
    res.status(500).json({ error: 'Unable to fetch sitter profile. Please try again later.' });
  }
};

const updateSitterPricing = async (req, res) => {
  try {
    const sitterId = req.user?.id;
    const userRole = req.user?.role;

    if (!sitterId) {
      return res.status(401).json({ error: 'Authentication required. Please provide a valid token.' });
    }

    if (userRole !== 'sitter') {
      return res.status(403).json({ error: 'Only sitters can update their pricing.' });
    }

    // v20.0.19 — CRITICAL FIX : dailyRate était absent du destructuring donc
    // le tarif journalier envoyé par le frontend (setMyRates) était ignoré.
    // C'est exactement ce que l'utilisateur a signalé : "le profil petsitter
    // n'enregistre pas le tarif journalier". Désormais dailyRate est parsé
    // et persisté comme les autres tiers.
    const {
      location,
      servicePricing,
      hourlyRate,
      dailyRate,
      weeklyRate,
      monthlyRate,
      // Additif — surcharge par animal supplémentaire + temps de réponse type,
      // tous deux édités depuis "Mes tarifs" (MyRatesScreen).
      extraPetRate,
      responseTimeMinutes,
      // 620 (ZOE) — tarif par visite à domicile (0 = non proposé), durée 30 | 60, unité par défaut.
      visitRate,
      visitDurationMinutes,
      defaultRateType,
    } = req.body || {};

    const sitter = await Sitter.findById(sitterId);
    if (!sitter) {
      return res.status(404).json({ error: 'Sitter not found.' });
    }

    // Update location (city/locationType) only if sitter already has a location with valid coordinates
    if (location && sitter.location && Array.isArray(sitter.location.coordinates) && sitter.location.coordinates.length === 2) {
      if (location.city !== undefined) {
        sitter.location.city = typeof location.city === 'string' ? location.city.trim() : '';
      }
      if (location.locationType !== undefined) {
        if (!LOCATION_TYPES[location.locationType.toUpperCase()]) {
          return res.status(400).json({
            error: 'Invalid locationType. Valid types: standard, large_city',
          });
        }
        sitter.location.locationType = location.locationType;
      }
    }

    // Update service pricing if provided
    if (servicePricing) {
      // Validate and update each service pricing
      if (servicePricing.homeVisit !== undefined) {
        if (servicePricing.homeVisit.basePrice !== undefined) {
          const price = parseFloat(servicePricing.homeVisit.basePrice);
          if (isNaN(price) || price < 0) {
            return res.status(400).json({ error: 'homeVisit.basePrice must be a positive number.' });
          }
          sitter.servicePricing.homeVisit.basePrice = price;
        }
        if (servicePricing.homeVisit.currency !== undefined) {
          sitter.servicePricing.homeVisit.currency = servicePricing.homeVisit.currency;
        }
      }

      if (servicePricing.dogWalking30 !== undefined) {
        if (servicePricing.dogWalking30.basePrice !== undefined) {
          const price = parseFloat(servicePricing.dogWalking30.basePrice);
          if (isNaN(price) || price < 0) {
            return res.status(400).json({ error: 'dogWalking30.basePrice must be a positive number.' });
          }
          sitter.servicePricing.dogWalking30.basePrice = price;
        }
        if (servicePricing.dogWalking30.currency !== undefined) {
          sitter.servicePricing.dogWalking30.currency = servicePricing.dogWalking30.currency;
        }
      }

      if (servicePricing.dogWalking60 !== undefined) {
        if (servicePricing.dogWalking60.basePrice !== undefined) {
          const price = parseFloat(servicePricing.dogWalking60.basePrice);
          if (isNaN(price) || price < 0) {
            return res.status(400).json({ error: 'dogWalking60.basePrice must be a positive number.' });
          }
          sitter.servicePricing.dogWalking60.basePrice = price;
        }
        if (servicePricing.dogWalking60.currency !== undefined) {
          sitter.servicePricing.dogWalking60.currency = servicePricing.dogWalking60.currency;
        }
      }

      if (servicePricing.overnightStay !== undefined) {
        if (servicePricing.overnightStay.basePrice !== undefined) {
          const price = parseFloat(servicePricing.overnightStay.basePrice);
          if (isNaN(price) || price < 0) {
            return res.status(400).json({ error: 'overnightStay.basePrice must be a positive number.' });
          }
          sitter.servicePricing.overnightStay.basePrice = price;
        }
        if (servicePricing.overnightStay.currency !== undefined) {
          sitter.servicePricing.overnightStay.currency = servicePricing.overnightStay.currency;
        }
      }

      if (servicePricing.longStay !== undefined) {
        if (servicePricing.longStay.basePrice !== undefined) {
          const price = parseFloat(servicePricing.longStay.basePrice);
          if (isNaN(price) || price < 0) {
            return res.status(400).json({ error: 'longStay.basePrice must be a positive number.' });
          }
          sitter.servicePricing.longStay.basePrice = price;
        }
        if (servicePricing.longStay.currency !== undefined) {
          sitter.servicePricing.longStay.currency = servicePricing.longStay.currency;
        }
      }
    }

    if (hourlyRate !== undefined) {
      const value = Number(hourlyRate);
      if (!Number.isFinite(value) || value < 0) {
        return res.status(400).json({ error: 'hourlyRate must be a non-negative number.' });
      }
      sitter.hourlyRate = value;
    }

    // v20.0.19 — persist dailyRate (était manquant, cf. destructuring ci-dessus).
    if (dailyRate !== undefined) {
      const value = Number(dailyRate);
      if (!Number.isFinite(value) || value < 0) {
        return res.status(400).json({ error: 'dailyRate must be a non-negative number.' });
      }
      sitter.dailyRate = value;
    }

    if (weeklyRate !== undefined) {
      const value = Number(weeklyRate);
      if (!Number.isFinite(value) || value < 0) {
        return res.status(400).json({ error: 'weeklyRate must be a non-negative number.' });
      }
      sitter.weeklyRate = value;
    }

    if (monthlyRate !== undefined) {
      const value = Number(monthlyRate);
      if (!Number.isFinite(value) || value < 0) {
        return res.status(400).json({ error: 'monthlyRate must be a non-negative number.' });
      }
      sitter.monthlyRate = value;
    }

    // Additif — surcharge par animal supplémentaire.
    if (extraPetRate !== undefined) {
      const value = Number(extraPetRate);
      if (!Number.isFinite(value) || value < 0) {
        return res.status(400).json({ error: 'extraPetRate must be a non-negative number.' });
      }
      sitter.extraPetRate = value;
    }
    // 620 — visite à domicile : tarif, durée, unité par défaut (utils/rates620).
    {
      const r620 = require('../utils/rates620').applyRateFields({ visitRate, visitDurationMinutes, defaultRateType }, 'sitter');
      if (!r620.ok) return res.status(400).json({ error: r620.error });
      Object.assign(sitter, r620.update);
    }

    // Additif — temps de réponse type (minutes). null/0 = inconnu.
    if (responseTimeMinutes !== undefined) {
      if (responseTimeMinutes === null || responseTimeMinutes === '') {
        sitter.responseTimeMinutes = null;
      } else {
        const value = Number(responseTimeMinutes);
        if (!Number.isFinite(value) || value < 0) {
          return res.status(400).json({ error: 'responseTimeMinutes must be a non-negative number.' });
        }
        sitter.responseTimeMinutes = Math.round(value);
      }
    }

    await sitter.save();

    // Get recommended ranges for validation feedback
    const locationType = sitter.location?.locationType || LOCATION_TYPES.STANDARD;
    const validationResults = {};

    if (sitter.servicePricing.homeVisit.basePrice) {
      try {
        validationResults.homeVisit = validatePriceAgainstRecommended(
          sitter.servicePricing.homeVisit.basePrice,
          SERVICE_TYPES.HOME_VISIT,
          locationType
        );
      } catch (error) {
        validationResults.homeVisit = { isValid: false, error: error.message };
      }
    }

    if (sitter.servicePricing.dogWalking30.basePrice) {
      try {
        validationResults.dogWalking30 = validatePriceAgainstRecommended(
          sitter.servicePricing.dogWalking30.basePrice,
          SERVICE_TYPES.DOG_WALKING,
          locationType,
          30
        );
      } catch (error) {
        validationResults.dogWalking30 = { isValid: false, error: error.message };
      }
    }

    if (sitter.servicePricing.dogWalking60.basePrice) {
      try {
        validationResults.dogWalking60 = validatePriceAgainstRecommended(
          sitter.servicePricing.dogWalking60.basePrice,
          SERVICE_TYPES.DOG_WALKING,
          locationType,
          60
        );
      } catch (error) {
        validationResults.dogWalking60 = { isValid: false, error: error.message };
      }
    }

    if (sitter.servicePricing.overnightStay.basePrice) {
      try {
        validationResults.overnightStay = validatePriceAgainstRecommended(
          sitter.servicePricing.overnightStay.basePrice,
          SERVICE_TYPES.OVERNIGHT_STAY,
          locationType
        );
      } catch (error) {
        validationResults.overnightStay = { isValid: false, error: error.message };
      }
    }

    if (sitter.servicePricing.longStay.basePrice) {
      try {
        validationResults.longStay = validatePriceAgainstRecommended(
          sitter.servicePricing.longStay.basePrice,
          SERVICE_TYPES.LONG_STAY,
          locationType
        );
      } catch (error) {
        validationResults.longStay = { isValid: false, error: error.message };
      }
    }

    // 620c (ZOE, 24/10 — décision de Daniel) — tarif posé ou changé : les candidatures
    // « tarif à venir » du gardien sont recalculées, propriétaire et gardien prévenus.
    const repriced620c = await require('../services/applicationRepricing620')
      .repriceAfterRateChangeSafe(req.body, { providerId: String(sitter._id), providerRole: 'sitter' });

    res.json({
      message: 'Pricing updated successfully.',
      sitter: sanitizeUser(sitter, { includeEmail: true }),
      location: sitter.location,
      servicePricing: require('../utils/serviceCurrency667').ratesIn(sitter.servicePricing, require('../utils/serviceCurrency667').currencyOfProfile(sitter)), // 667 : devise du profil
      validationResults,
      ...(repriced620c ? { repricedApplications: repriced620c.repriced } : {}),
    });
  } catch (error) {
    logger.error('Update sitter pricing error', error);
    if (error.name === 'CastError') {
      return res.status(400).json({ error: 'Invalid sitter id.' });
    }
    res.status(500).json({ error: 'Unable to update pricing. Please try again later.' });
  }
};

const getSitterPricing = async (req, res) => {
  try {
    const sitterId = req.user?.id;
    const userRole = req.user?.role;

    if (!sitterId) {
      return res.status(401).json({ error: 'Authentication required. Please provide a valid token.' });
    }

    if (userRole !== 'sitter') {
      return res.status(403).json({ error: 'Only sitters can view their pricing.' });
    }

    const sitter = await Sitter.findById(sitterId);
    if (!sitter) {
      return res.status(404).json({ error: 'Sitter not found.' });
    }

    const locationType = sitter.location?.locationType || LOCATION_TYPES.STANDARD;
    
    // Get recommended ranges for comparison
    const cur667 = require('../utils/serviceCurrency667').currencyOfProfile(sitter); // 667 : fourchettes dans la devise du gardien
    const recommendedRanges = {
      homeVisit: getRecommendedPriceRange(SERVICE_TYPES.HOME_VISIT, locationType, null, cur667),
      dogWalking30: getRecommendedPriceRange(SERVICE_TYPES.DOG_WALKING, locationType, 30, cur667),
      dogWalking60: getRecommendedPriceRange(SERVICE_TYPES.DOG_WALKING, locationType, 60, cur667),
      overnightStay: getRecommendedPriceRange(SERVICE_TYPES.OVERNIGHT_STAY, locationType, null, cur667),
      longStay: getRecommendedPriceRange(SERVICE_TYPES.LONG_STAY, locationType, null, cur667),
    };

    res.json({
      location: sitter.location,
      currency: cur667,
      hourlyRate: sitter.hourlyRate || 0,
      dailyRate: sitter.dailyRate || 0,
      weeklyRate: sitter.weeklyRate || 0,
      monthlyRate: sitter.monthlyRate || 0,
      extraPetRate: sitter.extraPetRate || 0,
      // 620 (ZOE) — grille : tarif par visite, durée, unité par défaut, prix par service.
      visitRate: sitter.visitRate || 0,
      visitDurationMinutes: sitter.visitDurationMinutes || 30,
      defaultRateType: sitter.defaultRateType || 'hour',
      prices: require('../utils/prices620').pricesFor(sitter, 'sitter'),
      responseTimeMinutes: sitter.responseTimeMinutes ?? null,
      servicePricing: require('../utils/serviceCurrency667').ratesIn(sitter.servicePricing, require('../utils/serviceCurrency667').currencyOfProfile(sitter)), // 667 : devise du profil
      recommendedRanges,
      message: 'Sitter pricing information retrieved successfully.',
    });
  } catch (error) {
    logger.error('Get sitter pricing error', error);
    if (error.name === 'CastError') {
      return res.status(400).json({ error: 'Invalid sitter id.' });
    }
    res.status(500).json({ error: 'Unable to fetch pricing. Please try again later.' });
  }
};

/**
 * Update sitter PayPal payout email
 * PUT /sitters/paypal-email
 * Body: { paypalEmail: string }
 */
const updateSitterPaypalEmail = async (req, res) => {
  try {
    const sitterId = req.user?.id;
    const userRole = req.user?.role;

    if (!sitterId) {
      return res.status(401).json({ error: 'Authentication required. Please provide a valid token.' });
    }

    if (userRole !== 'sitter') {
      return res.status(403).json({ error: 'Only sitters can update their PayPal email.' });
    }

    const { paypalEmail } = req.body || {};

    if (!paypalEmail || typeof paypalEmail !== 'string' || !isValidEmail(paypalEmail)) {
      return res.status(400).json({ error: 'A valid PayPal email address is required.' });
    }

    const trimmedEmail = paypalEmail.trim().toLowerCase();

    const sitter = await Sitter.findById(sitterId);
    if (!sitter) {
      return res.status(404).json({ error: 'Sitter not found.' });
    }

    sitter.paypalEmail = trimmedEmail;
    await sitter.save();

    res.json({
      message: 'PayPal email updated successfully.',
      paypalEmail: sitter.paypalEmail,
    });
  } catch (error) {
    logger.error('Update sitter PayPal email error', error);
    res.status(500).json({ error: 'Unable to update PayPal email. Please try again later.' });
  }
};

/**
 * Get sitter PayPal payout email
 * GET /sitters/paypal-email
 */
const getSitterPaypalEmail = async (req, res) => {
  try {
    const sitterId = req.user?.id;
    const userRole = req.user?.role;

    if (!sitterId) {
      return res.status(401).json({ error: 'Authentication required. Please provide a valid token.' });
    }

    if (userRole !== 'sitter') {
      return res.status(403).json({ error: 'Only sitters can access their PayPal email.' });
    }

    const sitter = await Sitter.findById(sitterId).select('paypalEmail');
    if (!sitter) {
      return res.status(404).json({ error: 'Sitter not found.' });
    }

    const paypalEmail = decrypt(sitter.paypalEmail || '').trim();
    if (!paypalEmail) {
      return res.json({
        hasPaypalEmail: false,
        paypalEmail: null,
        message: 'PayPal email is not set.',
      });
    }

    // Return masked email only (sprint2/step6 policy: never expose cleartext via API).
    return res.json({
      hasPaypalEmail: true,
      paypalEmail: maskEmail(paypalEmail),
    });
  } catch (error) {
    logger.error('Get sitter PayPal email error', error);
    return res.status(500).json({ error: 'Unable to fetch PayPal email. Please try again later.' });
  }
};

const updateSitterProfile = async (req, res) => {
  try {
    const sitterId = req.user?.id;
    const userRole = req.user?.role;

    if (!sitterId) {
      return res.status(401).json({ error: 'Authentication required. Please provide a valid token.' });
    }

    if (userRole !== 'sitter') {
      return res.status(403).json({ error: 'Only sitters can update their profile.' });
    }

    const sitter = await Sitter.findById(sitterId);
    if (!sitter) {
      return res.status(404).json({ error: 'Sitter not found.' });
    }

    const {
      name,
      email,
      mobile,
      countryCode,
      language,
      address,
      currency,
      rate,
      skills,
      bio,
      service,
      hourlyRate,
      weeklyRate,
      monthlyRate,
      location,
      avatar,
      canServiceAtOwner,
      canServiceAtSitter,
      hasVehicle,
      // v426 — synchro inscription↔profil : champs additifs collectés par le
      // wizard 5 étapes (date de naissance, animaux acceptés, expérience, rayon
      // d'intervention). Édités désormais aussi depuis « Modifier le profil ».
      dateOfBirth,
      experienceTags,
      acceptedPetTypes,
      coverageRadiusKm,
      // v575 — champs d'identité qui manquaient côté gardien : la ville plate
      // et le pays ne pouvaient PAS être enregistrés depuis « Modifier le
      // profil » (seule `location.city` l'était, et seulement avec un GPS).
      city,
      country,
      appLocale,
    } = req.body || {};

    // Build update object with only provided fields
    const updateData = {};

    // Sprint 5 step 2 — sitter service capability.
    if (typeof canServiceAtOwner === 'boolean') updateData.canServiceAtOwner = canServiceAtOwner;
    if (typeof canServiceAtSitter === 'boolean') updateData.canServiceAtSitter = canServiceAtSitter;
    // 1011 — « J'ai un véhicule » : booléen, ou null pour effacer la réponse.
    if (typeof hasVehicle === 'boolean' || hasVehicle === null) updateData.hasVehicle = hasVehicle;

    // Update name — v575 : « prénom » + « nom ». `name` reste la source
    // d'affichage et est recalculé depuis firstName/lastName quand l'app les
    // envoie ; une ancienne app qui n'envoie que `name` voit ses deux parties
    // re-dérivées (utils/personName.js).
    try {
      const { buildNameUpdate } = require('../utils/personName');
      const nameUpdate = buildNameUpdate(req.body || {}, sitter);
      const r676 = nameUpdate && require('../utils/reservedName676').refusal({ name: nameUpdate.name, current: sitter.name, lang: sitter.appLocale || sitter.language });
      if (r676) return res.status(400).json(r676); // 676 — nom réservé à l'équipe
      if (nameUpdate) Object.assign(updateData, nameUpdate);
    } catch (nameErr) {
      return res.status(400).json({ error: nameErr.message || 'Name must be a non-empty string.' });
    }

    // Update email (check uniqueness)
    // v575.1 — Daniel, 21/09 : « Email must be a non-empty string » bloquait
    // TOUT enregistrement du profil gardien. L'écran d'édition envoie
    // `email: ''` quand il ne l'affiche pas (l'e-mail se change par le flux
    // dédié avec code de vérification) : une chaîne vide veut dire « ne
    // touche pas à l'e-mail », jamais « efface-le ». Même règle que les
    // autres champs partagés (utils/sharedIdentity.js).
    // v576 — et l'e-mail INCHANGÉ ne doit RIEN déclencher non plus. Depuis que
    // l'écran d'édition du gardien reçoit enfin l'e-mail réel, il le renvoie
    // tel quel à l'enregistrement ; le contrôle d'unicité ci-dessous trouvait
    // alors le profil PROPRIÉTAIRE de la même personne (un compte = jusqu'à 3
    // documents reliés par l'e-mail) et refusait tout par un 409 « déjà
    // associé à un autre compte ». Un e-mail identique à l'actuel = no-op.
    const trimmedEmailIn =
      typeof email === 'string' ? email.trim().toLowerCase() : '';
    const currentSitterEmail = (sitter.email || '').trim().toLowerCase();
    // 29/12/2026 (BOB, ordre de Daniel « Oui, corrige » ; trouvé par ZOE) — L'E-MAIL NE SE CHANGE PLUS ICI. Cette route
    // l'écrivait sans aucune preuve, en ne cherchant l'unicité que chez les propriétaires et les gardiens : un gardien
    // quelconque prenait l'adresse d'un compte qui n'avait qu'un profil PROMENEUR, puis « changeait de profil » et
    // recevait la session du promeneur de la victime. Le changement d'e-mail passe par le parcours dédié
    // (POST /users/me/email-change : mot de passe, puis code envoyé à la NOUVELLE adresse). L'app envoie ici l'adresse
    // inchangée ou vide (voir plus haut) : pour elle rien ne change. Retour arrière : SITTER_EMAIL_2912=off.
    if (email !== undefined && trimmedEmailIn && trimmedEmailIn !== currentSitterEmail
      && String(process.env.SITTER_EMAIL_2912 || '').trim().toLowerCase() !== 'off') {
      return res.status(409).json({
        error: 'To change your email, use "Change my email" in your profile: a code is sent to the new address.',
        code: 'EMAIL_CHANGE_NEEDS_CODE',
      });
    }
    if (email !== undefined && trimmedEmailIn && trimmedEmailIn !== currentSitterEmail) {
      const trimmedEmail = trimmedEmailIn;
      
      // Check if email is already taken by another user
      const existingOwner = await Owner.findOne({ email: trimmedEmail });
      const existingSitter = await Sitter.findOne({ 
        email: trimmedEmail, 
        _id: { $ne: sitterId } 
      });
      
      if (existingOwner || existingSitter) {
        return res.status(409).json({ error: 'This email is already associated with another account.' });
      }
      
      updateData.email = trimmedEmail;
    }

    // Update mobile — allow same phone on different accounts (email is the unique key)
    if (mobile !== undefined) {
      const trimmedMobile = typeof mobile === 'string' ? mobile.trim() : '';
      updateData.mobile = trimmedMobile;
    }

    // Update language
    if (language !== undefined) {
      updateData.language = typeof language === 'string' ? language.trim() : '';
    }

    // Update currency
    if (currency !== undefined) {
      try {
        updateData.currency = normalizeCurrency(currency, { required: true });
        // 23/12/2026 (BOB, ordre de Daniel « Oui, règle tout ») — la monnaie suit le pays : une devise choisie dans
        // l'app qui contredit le lieu de vie du gardien cède à celle du lieu (utils/homeCurrency2312, ne lève jamais).
        const hc2312 = require('../utils/homeCurrency2312');
        const g2312 = hc2312.guard({
          proposed: updateData.currency,
          location: (location && typeof location === 'object' && hc2312.homeOf({ location }).byPoint) ? location : sitter.location,
          country: country !== undefined ? country : sitter.country,
          countryCode: countryCode !== undefined ? countryCode : sitter.countryCode,
          amounts: hc2312.hasAmounts(sitter) || hc2312.hasAmounts(req.body),
          where: 'profile:sitter',
        });
        if (g2312.changed) updateData.currency = g2312.currency;
      } catch (err) {
        return res.status(400).json({ error: err.message });
      }
    }

    // Update countryCode
    if (countryCode !== undefined) {
      updateData.countryCode = countryCode.toString().trim();
    }

    // Update address
    if (address !== undefined) {
      updateData.address = typeof address === 'string' ? address.trim() : '';
    }

    // v575 — ville plate / pays / locale, acceptés comme côté propriétaire.
    if (city !== undefined) {
      updateData.city = typeof city === 'string' ? city.trim() : '';
    }
    if (country !== undefined) {
      updateData.country = typeof country === 'string'
        ? country.trim().toUpperCase().slice(0, 2)
        : '';
    }
    if (appLocale !== undefined) {
      updateData.appLocale = typeof appLocale === 'string' ? appLocale.trim() : '';
    }

    // Update rate
    if (rate !== undefined) {
      updateData.rate = typeof rate === 'string' ? rate.trim() : '';
    }

    // Update skills
    if (skills !== undefined) {
      updateData.skills = typeof skills === 'string' ? skills.trim() : '';
    }

    // Update bio
    if (bio !== undefined) {
      updateData.bio = typeof bio === 'string' ? bio.trim() : '';
    }

    // v426 — synchro inscription↔profil : champs additifs du wizard 5 étapes.
    if (dateOfBirth !== undefined) {
      updateData.dateOfBirth = typeof dateOfBirth === 'string' ? dateOfBirth.trim() : '';
    }
    if (experienceTags !== undefined) {
      const raw = Array.isArray(experienceTags) ? experienceTags : [];
      updateData.experienceTags = raw
        .map((s) => (typeof s === 'string' ? s.trim() : ''))
        .filter(Boolean);
    }
    if (acceptedPetTypes !== undefined) {
      const raw = Array.isArray(acceptedPetTypes) ? acceptedPetTypes : [];
      updateData.acceptedPetTypes = raw
        .map((s) => (typeof s === 'string' ? s.trim() : ''))
        .filter(Boolean);
    }
    if (coverageRadiusKm !== undefined) {
      const km = typeof coverageRadiusKm === 'number' ? coverageRadiusKm : parseInt(coverageRadiusKm, 10);
      if (!isNaN(km) && km > 0) {
        updateData.coverageRadiusKm = km;
        if (require('../utils/ownAlertRadius2012').radiusChanged(sitter.coverageRadiusKm, km)) updateData.coverageRadiusSetAt = new Date();
      }
    }

    // Update service (array)
    if (service !== undefined) {
      const raw = Array.isArray(service) ? service : service != null ? [service] : [];
      updateData.service = raw
        .map((s) => (typeof s === 'string' ? s.trim() : typeof s === 'number' ? String(s).trim() : ''))
        .filter(Boolean);
    }

    // Update hourlyRate
    if (hourlyRate !== undefined) {
      const rateNum = typeof hourlyRate === 'number' ? hourlyRate : parseFloat(hourlyRate);
      if (isNaN(rateNum) || rateNum < 0) {
        return res.status(400).json({ error: 'hourlyRate must be a non-negative number.' });
      }
      updateData.hourlyRate = rateNum;
    }
    if (weeklyRate !== undefined) {
      const rateNum = typeof weeklyRate === 'number' ? weeklyRate : parseFloat(weeklyRate);
      if (isNaN(rateNum) || rateNum < 0) {
        return res.status(400).json({ error: 'weeklyRate must be a non-negative number.' });
      }
      updateData.weeklyRate = rateNum;
    }
    if (monthlyRate !== undefined) {
      const rateNum = typeof monthlyRate === 'number' ? monthlyRate : parseFloat(monthlyRate);
      if (isNaN(rateNum) || rateNum < 0) {
        return res.status(400).json({ error: 'monthlyRate must be a non-negative number.' });
      }
      updateData.monthlyRate = rateNum;
    }
    // 620 (ZOE) — grille de tarifs : dailyRate, visitRate, visitDurationMinutes, defaultRateType
    // acceptés aussi par « Modifier le profil » (utils/rates620, mêmes règles partout).
    {
      const b = req.body || {};
      const r620 = require('../utils/rates620').applyRateFields({
        ...(b.dailyRate !== undefined ? { dailyRate: b.dailyRate } : {}),
        ...(b.visitRate !== undefined ? { visitRate: b.visitRate } : {}),
        ...(b.visitDurationMinutes !== undefined ? { visitDurationMinutes: b.visitDurationMinutes } : {}),
        ...(b.defaultRateType !== undefined ? { defaultRateType: b.defaultRateType } : {}),
      }, 'sitter');
      if (!r620.ok) return res.status(400).json({ error: r620.error });
      Object.assign(updateData, r620.update);
    }

    // Update location: only persist when valid coordinates exist (2dsphere index)
    // v20.0.19 — BUG FIX : accepter lat/lng (envoyés par le city_location_picker
    // de Nominatim) en plus du format GeoJSON coordinates:[lng,lat]. Avant ce
    // fix, le frontend envoyait `{ lat, lng, city }` mais le backend ne lisait
    // que `location.coordinates` → pour un sitter sans position existante, la
    // ville et les coords étaient systématiquement effacées (_unsetLocation).
    // Accepter aussi une ville seule (sans lat/lng) pour permettre à l'user
    // de taper une ville même s'il n'a pas encore activé la géoloc.
    if (location !== undefined && typeof location === 'object' && location !== null) {
      if (location.locationType !== undefined && !LOCATION_TYPES[location.locationType.toUpperCase()]) {
        return res.status(400).json({
          error: 'Invalid locationType. Valid types: standard, large_city',
        });
      }
      const currentLocation = sitter.location || {};
      const city = location.city !== undefined
        ? (typeof location.city === 'string' ? location.city.trim() : '')
        : currentLocation.city || '';
      const locationType = location.locationType !== undefined
        ? location.locationType
        : currentLocation.locationType || LOCATION_TYPES.STANDARD;

      // Coords — accept either `coordinates: [lng, lat]` OR flat `lat` / `lng`.
      let coords = null;
      if (Array.isArray(location.coordinates) && location.coordinates.length === 2) {
        coords = location.coordinates;
      } else if (
        typeof location.lat === 'number' && typeof location.lng === 'number'
      ) {
        coords = [location.lng, location.lat]; // GeoJSON: [longitude, latitude]
      } else if (
        Array.isArray(currentLocation.coordinates) &&
        currentLocation.coordinates.length === 2
      ) {
        coords = currentLocation.coordinates;
      }

      const hasValidCoords = Array.isArray(coords) && coords.length === 2 &&
        typeof coords[0] === 'number' && typeof coords[1] === 'number' &&
        coords[0] >= -180 && coords[0] <= 180 && coords[1] >= -90 && coords[1] <= 90;

      if (hasValidCoords) {
        updateData.location = {
          type: 'Point',
          coordinates: coords,
          city,
          locationType,
        };
      } else if (city) {
        // Pas de coords mais une ville → on persiste la ville sans géoloc
        // pour éviter de perdre le champ (user a juste tapé "Paris").
        // Le 2dsphere reste skippé via _unsetLocation: le city est sauvé
        // directement dans un update séparé après save().
        updateData._cityOnly = city;
      } else {
        updateData._unsetLocation = true;
      }
    }

    // Update avatar
    if (avatar !== undefined) {
      if (avatar === null) {
        updateData.avatar = { url: '', publicId: '' };
      } else if (typeof avatar === 'object' && avatar !== null) {
        const currentAvatar = sitter.avatar || {};
        updateData.avatar = {
          url: avatar.url !== undefined 
            ? (typeof avatar.url === 'string' ? avatar.url.trim() : '') 
            : currentAvatar.url || '',
          publicId: avatar.publicId !== undefined 
            ? (typeof avatar.publicId === 'string' ? avatar.publicId.trim() : '') 
            : currentAvatar.publicId || '',
        };
      }
    }

    const unsetLocation = updateData._unsetLocation;
    delete updateData._unsetLocation;
    // v20.0.19 — city-only path: sitter a tapé une ville sans activer la
    // géoloc. On persiste uniquement location.city sans toucher aux coords.
    const cityOnly = updateData._cityOnly;
    delete updateData._cityOnly;

    if (Object.keys(updateData).length === 0 && !unsetLocation && !cityOnly) {
      return res.status(400).json({ error: 'No profile fields provided to update.' });
    }

    const updateOps = {};
    if (Object.keys(updateData).length > 0) updateOps.$set = updateData;
    if (unsetLocation) updateOps.$unset = { location: '' };
    if (cityOnly) {
      // v565 — un Point sans coordonnées fait échouer l'index 2dsphere → la
      // ville va dans le champ plat `city` ; `location.city` seulement si le
      // doc a déjà des coordonnées (sinon la ville était perdue, point 1).
      updateOps.$set = updateOps.$set || {};
      updateOps.$set.city = cityOnly;
      try {
        const cur = await Sitter.findById(sitterId).select('location.coordinates').lean();
        if (Array.isArray(cur?.location?.coordinates) && cur.location.coordinates.length === 2) {
          updateOps.$set['location.city'] = cityOnly;
        }
      } catch (_) { /* best-effort */ }
    }

    const group676 = await groupBeforeWrite676(sitterId, updateOps.$set); // 677 — base muette : rien n'est écrit
    const updatedSitter = await Sitter.findByIdAndUpdate(
      sitterId,
      updateOps,
      { new: true, runValidators: true }
    );

    if (!updatedSitter) {
      return res.status(404).json({ error: 'Sitter not found.' });
    }

    // v575 — propagation des SEULS champs d'identité vers Owner + Walker de la
    // même personne (e-mail OU oldId). AVANT, `syncSharedFields` propageait
    // aussi `bio`/`skills` (présentation de GARDIEN copiée sur le profil
    // propriétaire) et écrasait les frères par des valeurs vides. On passe
    // `updateOps.$set` et non `updateData` : la ville plate posée par le
    // chemin « ville sans GPS » (cityOnly) n'était sinon jamais propagée.
    await propagateSharedIdentity(updatedSitter, 'sitter', updateOps.$set || {}, { group: group676 });

    // 620c (ZOE, 24/10) — « Modifier le profil » peut aussi poser un tarif : même recalcul.
    const repriced620c = await require('../services/applicationRepricing620')
      .repriceAfterRateChangeSafe(req.body, { providerId: String(updatedSitter._id), providerRole: 'sitter' });

    res.json({
      message: 'Profile updated successfully.',
      sitter: sanitizeUser(updatedSitter, { includeEmail: true }),
      ...(repriced620c ? { repricedApplications: repriced620c.repriced } : {}),
    });
  } catch (error) {
    logger.error('Update sitter profile error', error);
    if (error.name === 'CastError') {
      return res.status(400).json({ error: 'Invalid sitter id.' });
    }
    if (error.name === 'ValidationError') {
      return res.status(400).json({ error: error.message });
    }
    if (error.code === 11000) {
      // Duplicate key error (unique constraint violation)
      const field = Object.keys(error.keyPattern)[0];
      return res.status(409).json({ 
        error: `This ${field} is already associated with another account.` 
      });
    }
    res.status(500).json({ error: 'Unable to update profile. Please try again later.' });
  }
};

const bufferToDataUri = (file) => `data:${file.mimetype};base64,${file.buffer.toString('base64')}`;

const updateSitterAvatar = async (req, res) => {
  try {
    const sitterId = req.user?.id;
    const userRole = req.user?.role;

    if (!sitterId) {
      return res.status(401).json({ error: 'Authentication required. Please provide a valid token.' });
    }

    if (userRole !== 'sitter') {
      return res.status(403).json({ error: 'Only sitters can update their avatar.' });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'Avatar file is required. Please upload an image file.' });
    }

    // Validate file type
    const allowedMimeTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!allowedMimeTypes.includes(req.file.mimetype)) {
      return res.status(400).json({ 
        error: 'Invalid file type. Only JPEG, PNG, and WebP images are allowed.' 
      });
    }

    // Find sitter
    const sitter = await Sitter.findById(sitterId);
    if (!sitter) {
      return res.status(404).json({ error: 'Sitter not found.' });
    }

    // Convert buffer to data URI
    const dataUri = bufferToDataUri(req.file);

    // Upload to Cloudinary
    const folder = `petsinsta/sitters/${sitterId}`;
    const uploadResult = await uploadMedia({
      file: dataUri,
      folder: folder,
      resourceType: 'image',
    });

    const group676 = await groupBeforeWrite676(sitter._id, { avatar: { url: uploadResult.url } }); // 677
    // Delete old avatar from Cloudinary if it exists
    if (sitter.avatar?.publicId) {
      try {
        const cloudinary = require('cloudinary').v2;
        await cloudinary.uploader.destroy(sitter.avatar.publicId);
      } catch (deleteError) {
        logger.error('Error deleting old avatar:', deleteError);
        // Continue even if deletion fails
      }
    }

    // Update avatar in database
    sitter.avatar = {
      url: uploadResult.url,
      publicId: uploadResult.publicId,
    };

    await sitter.save();

    // v532 — même correctif que updateProfilePicture (userController) :
    // l'avatar est un champ PARTAGÉ entre les 3 documents de rôle du même
    // email. Sans cette propagation, changer sa photo en tant que sitter la
    // laissait périmée sur les profils owner/walker — d'où la photo qui
    // « change toute seule » d'un appareil ou d'un profil à l'autre.
    // v575 — une seule voie de propagation : utils/sharedIdentity.
    await propagateSharedIdentity(sitter, 'sitter', { avatar: sitter.avatar }, { group: group676 });

    res.json({
      message: 'Avatar updated successfully.',
      sitter: sanitizeUser(sitter, { includeEmail: true }),
      avatar: {
        url: uploadResult.url,
        publicId: uploadResult.publicId,
      },
    });
  } catch (error) {
    logger.error({ err: error }, 'Update sitter avatar error'); // 27/12/2026 — la raison s'écrit enfin au journal
    if (error.message && error.message.includes('Cloudinary')) {
      return res.status(502).json({ error: 'Media service is unavailable. Please try again later.' });
    }
    if (error.name === 'CastError') {
      return res.status(400).json({ error: 'Invalid sitter id.' });
    }
    res.status(500).json({ error: 'Unable to update avatar. Please try again later.' });
  }
};

// Sprint 5 step 6 — availability calendar
const toUtcMidnight = (value) => {
  const d = new Date(value);
  if (isNaN(d.getTime())) return null;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
};
const normalizeDateList = (list) =>
  Array.isArray(list) ? Array.from(new Set(list.map(toUtcMidnight).filter(Boolean).map((d) => d.toISOString()))).map((s) => new Date(s)) : [];

// Additif — normalise une liste de créneaux horaires hebdomadaires
// { day, startHour, endHour }. Ignore silencieusement les entrées invalides.
const VALID_DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const normalizeTimeSlots = (list) => {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const s of list) {
    if (!s || typeof s !== 'object') continue;
    const day = typeof s.day === 'string' ? s.day.toLowerCase() : '';
    const startHour = Number(s.startHour);
    const endHour = Number(s.endHour);
    if (!VALID_DAYS.includes(day)) continue;
    if (!Number.isInteger(startHour) || startHour < 0 || startHour > 23) continue;
    if (!Number.isInteger(endHour) || endHour < 1 || endHour > 24) continue;
    if (endHour <= startHour) continue;
    out.push({ day, startHour, endHour });
  }
  return out;
};

const getMyAvailability = async (req, res) => {
  try {
    const sitter = await Sitter.findById(req.user.id).select('availableDates unavailableDates availableTimeSlots');
    if (!sitter) return res.status(404).json({ error: 'Sitter not found.' });
    res.json({
      availableDates: sitter.availableDates || [],
      unavailableDates: sitter.unavailableDates || [],
      availableTimeSlots: sitter.availableTimeSlots || [],
    });
  } catch (e) {
    logger.error('getMyAvailability error', e);
    res.status(500).json({ error: 'Unable to fetch availability.' });
  }
};

const updateMyAvailability = async (req, res) => {
  try {
    const { availableDates, unavailableDates, availableTimeSlots } = req.body || {};
    const update = {};
    if (availableDates !== undefined) update.availableDates = normalizeDateList(availableDates);
    if (unavailableDates !== undefined) update.unavailableDates = normalizeDateList(unavailableDates);
    if (availableTimeSlots !== undefined) update.availableTimeSlots = normalizeTimeSlots(availableTimeSlots);
    if (!Object.keys(update).length) {
      return res.status(400).json({ error: 'availableDates, unavailableDates or availableTimeSlots required.' });
    }
    const sitter = await Sitter.findByIdAndUpdate(req.user.id, update, { new: true })
      .select('availableDates unavailableDates availableTimeSlots');
    if (!sitter) return res.status(404).json({ error: 'Sitter not found.' });
    res.json({
      availableDates: sitter.availableDates,
      unavailableDates: sitter.unavailableDates,
      availableTimeSlots: sitter.availableTimeSlots || [],
    });
  } catch (e) {
    logger.error('updateMyAvailability error', e);
    res.status(500).json({ error: 'Unable to update availability.' });
  }
};

const getSitterAvailability = async (req, res) => {
  try {
    const sitter = await Sitter.findById(req.params.id).select('availableDates unavailableDates availableTimeSlots');
    if (!sitter) return res.status(404).json({ error: 'Sitter not found.' });
    res.json({
      availableDates: sitter.availableDates || [],
      unavailableDates: sitter.unavailableDates || [],
      availableTimeSlots: sitter.availableTimeSlots || [],
    });
  } catch (e) {
    logger.error('getSitterAvailability error', e);
    res.status(500).json({ error: 'Unable to fetch availability.' });
  }
};

// Sprint 5 step 7 — identity verification
const submitIdentityVerification = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Identity document file is required.' });
    const dataUri = bufferToDataUri(req.file);
    const upload = await uploadMedia({ file: dataUri, folder: 'identity_verification' });
    const sitter = await Sitter.findByIdAndUpdate(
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
      { new: true }
    ).select('identityVerification');
    if (!sitter) return res.status(404).json({ error: 'Sitter not found.' });
    res.json({
      identityVerification: {
        status: sitter.identityVerification.status,
        submittedAt: sitter.identityVerification.submittedAt,
      },
    });
  } catch (e) {
    logger.error('submitIdentityVerification error', e);
    res.status(500).json({ error: 'Unable to submit identity document.' });
  }
};

const getMyIdentityVerification = async (req, res) => {
  try {
    const sitter = await Sitter.findById(req.user.id).select('identityVerification');
    if (!sitter) return res.status(404).json({ error: 'Sitter not found.' });
    const iv = sitter.identityVerification || {};
    res.json({
      status: iv.status || 'none',
      submittedAt: iv.submittedAt || null,
      reviewedAt: iv.reviewedAt || null,
      rejectionReason: iv.rejectionReason || '',
      documentUrl: iv.documentUrl ? decrypt(iv.documentUrl) : '',
    });
  } catch (e) {
    logger.error('getMyIdentityVerification error', e);
    res.status(500).json({ error: 'Unable to fetch identity verification.' });
  }
};

module.exports = {
  listSitters,
  getSitterProfile,
  findNearbySitters,
  updateSitterPricing,
  getSitterPricing,
  updateSitterProfile,
  updateSitterAvatar,
  updateSitterPaypalEmail,
  getMyAvailability,
  updateMyAvailability,
  getSitterAvailability,
  getSitterPaypalEmail,
  submitIdentityVerification,
  getMyIdentityVerification,
};

