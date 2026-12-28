const {
  LOCATION_TYPES,
  SERVICE_TYPES,
  PLATFORM_COMMISSION_RATE,
  commissionRateForProvider,
  getRecommendedPriceRange,
  calculatePricingBreakdown,
  calculateTotalWithAddOns,
  validatePriceAgainstRecommended,
  getAllRecommendedRanges,
} = require('../utils/pricing');
const { assertSupportedCurrency, DEFAULT_CURRENCY } = require('../utils/currency');
const logger = require('../utils/logger');

/**
 * Get recommended price ranges for all services
 * GET /pricing/recommended?locationType=standard|large_city&currency=EUR|USD
 */
const getRecommendedPriceRanges = async (req, res) => {
  try {
    const { locationType, currency } = req.query;
    const validLocationType = locationType === LOCATION_TYPES.LARGE_CITY 
      ? LOCATION_TYPES.LARGE_CITY 
      : LOCATION_TYPES.STANDARD;

    const validatedCurrency = assertSupportedCurrency(
      currency || DEFAULT_CURRENCY,
      'Pricing recommendations support only USD or EUR.'
    );
    const recommendedRanges = getAllRecommendedRanges(validLocationType, validatedCurrency);

    res.json({
      locationType: validLocationType,
      commissionRate: PLATFORM_COMMISSION_RATE,
      recommendedRanges,
      message: 'Recommended price ranges based on service type, duration, and location.',
    });
  } catch (error) {
    logger.error('Get recommended price ranges error', error);
    if (error.message && (error.message.includes('Unsupported') || error.message.includes('currency'))) {
      return res.status(400).json({ error: error.message });
    }
    res.status(500).json({ error: 'Unable to fetch recommended price ranges. Please try again later.' });
  }
};

/**
 * Get recommended price range for a specific service
 * GET /pricing/recommended/:serviceType?locationType=standard|large_city&duration=30|60
 */
const getServiceRecommendedPrice = async (req, res) => {
  try {
    const { serviceType } = req.params;
    const { locationType, duration, currency } = req.query;

    if (!serviceType || !SERVICE_TYPES[serviceType.toUpperCase()]) {
      return res.status(400).json({ 
        error: 'Invalid service type. Valid types: home_visit, dog_walking, overnight_stay, long_stay' 
      });
    }

    const normalizedServiceType = serviceType.toLowerCase();
    const validLocationType = locationType === LOCATION_TYPES.LARGE_CITY 
      ? LOCATION_TYPES.LARGE_CITY 
      : LOCATION_TYPES.STANDARD;

    const validatedCurrency = assertSupportedCurrency(
      currency || DEFAULT_CURRENCY,
      'Pricing recommendations support only USD or EUR.'
    );

    let durationNum = null;
    if (serviceType === SERVICE_TYPES.DOG_WALKING) {
      durationNum = duration ? parseInt(duration, 10) : 30;
      if (durationNum !== 30 && durationNum !== 60) {
        durationNum = 30; // Default to 30 minutes
      }
    }

    const recommended = getRecommendedPriceRange(normalizedServiceType, validLocationType, durationNum, validatedCurrency);

    res.json({
      serviceType: normalizedServiceType,
      locationType: validLocationType,
      duration: durationNum || recommended.duration,
      recommendedRange: {
        min: recommended.min,
        max: recommended.max,
        currency: recommended.currency,
      },
      description: recommended.description,
      addOns: recommended.addOns,
      commissionRate: PLATFORM_COMMISSION_RATE,
    });
  } catch (error) {
    logger.error('Get service recommended price error', error);
    if (error.message && (error.message.includes('Invalid') || error.message.includes('Unsupported') || error.message.includes('currency'))) {
      return res.status(400).json({ error: error.message });
    }
    res.status(500).json({ error: 'Unable to fetch recommended price. Please try again later.' });
  }
};

/**
 * Calculate pricing breakdown with commission
 * POST /pricing/calculate
 * Body: { basePrice: number, addOns?: Array, currency?: string }
 */
const calculatePricing = async (req, res) => {
  try {
    const { basePrice, addOns, currency } = req.body || {};

    if (typeof basePrice !== 'number' || basePrice <= 0) {
      return res.status(400).json({ error: 'basePrice must be a positive number.' });
    }

    const validatedCurrency = assertSupportedCurrency(
      currency || DEFAULT_CURRENCY,
      'Pricing breakdown supports only USD or EUR.'
    );
    const breakdown = calculateTotalWithAddOns(basePrice, addOns || [], validatedCurrency);

    res.json({
      pricing: breakdown,
      message: 'Pricing breakdown calculated successfully.',
    });
  } catch (error) {
    logger.error('Calculate pricing error', error);
    if (error.message && (error.message.includes('must be') || error.message.includes('Unsupported') || error.message.includes('currency'))) {
      return res.status(400).json({ error: error.message });
    }
    res.status(500).json({ error: 'Unable to calculate pricing. Please try again later.' });
  }
};

/**
 * Validate sitter's custom price against recommended range
 * POST /pricing/validate
 * Body: { customPrice: number, serviceType: string, locationType: string, duration?: number, currency?: string }
 */
const validatePrice = async (req, res) => {
  try {
    const { customPrice, serviceType, locationType, duration, currency } = req.body || {};

    if (typeof customPrice !== 'number' || customPrice <= 0) {
      return res.status(400).json({ error: 'customPrice must be a positive number.' });
    }

    const normalizedServiceType = serviceType ? serviceType.toLowerCase() : '';
    if (!serviceType || !['home_visit', 'dog_walking', 'overnight_stay', 'long_stay'].includes(normalizedServiceType)) {
      return res.status(400).json({ 
        error: 'Invalid service type. Valid types: home_visit, dog_walking, overnight_stay, long_stay' 
      });
    }

    if (!locationType || !LOCATION_TYPES[locationType.toUpperCase()]) {
      return res.status(400).json({ 
        error: 'Invalid location type. Valid types: standard, large_city' 
      });
    }

    const validatedCurrency = assertSupportedCurrency(
      currency || DEFAULT_CURRENCY,
      'Price validation supports only USD or EUR.'
    );

    const validation = validatePriceAgainstRecommended(
      customPrice,
      normalizedServiceType,
      locationType,
      duration,
      validatedCurrency
    );

    if (!validation.isValid) {
      return res.status(400).json({ error: validation.error });
    }

    // Calculate pricing breakdown for the custom price
    const breakdown = calculatePricingBreakdown(customPrice, validatedCurrency);

    res.json({
      validation,
      pricing: breakdown,
      message: validation.message,
    });
  } catch (error) {
    logger.error('Validate price error', error);
    if (error.message && (error.message.includes('Invalid') || error.message.includes('Unsupported') || error.message.includes('currency'))) {
      return res.status(400).json({ error: error.message });
    }
    res.status(500).json({ error: 'Unable to validate price. Please try again later.' });
  }
};

/**
 * v613 — taux de commission d'UN prestataire, calculé par la MÊME fonction que
 * la création de réservation / candidature (`commissionRateForProvider`, lue
 * sur isTopSitter / isTopWalker) : 15 % pour un Top, 20 % sinon. L'écran
 * « Envoyer une demande » de l'app l'affiche au lieu d'un 20 % figé.
 * GET /pricing/commission-rate?providerId=<id>&role=sitter|walker
 * Public : le badge Top est déjà visible sur le profil public.
 */
const getProviderCommissionRate = async (req, res) => {
  try {
    const providerId = String(req.query.providerId || '');
    const role = req.query.role === 'walker' ? 'walker' : 'sitter';
    if (!/^[0-9a-fA-F]{24}$/.test(providerId)) {
      return res.status(400).json({ error: 'providerId is required.' });
    }
    // Chargés ici (et non en tête) : ce contrôleur est aussi importé par des
    // tests unitaires sans base.
    const Model = role === 'walker' ? require('../models/Walker') : require('../models/Sitter');
    let provider = await Model.findById(providerId).select('isTopSitter isTopWalker').lean();
    let roleRead = role;
    if (!provider) {
      // 664 — la fiche d'une personne peut être ouverte avec l'id de son AUTRE profil (vu le 13/12 sur l'écran de
      // paiement, 404 dans le journal de l'app) : on lit l'autre profil avant de conclure.
      const Other = role === 'walker' ? require('../models/Sitter') : require('../models/Walker');
      provider = await Other.findById(providerId).select('isTopSitter isTopWalker').lean();
      if (provider) roleRead = role === 'walker' ? 'sitter' : 'walker';
    }
    if (!provider) {
      // 667 (14/12) — la PawMap ouvre la fiche d'un ami avec l'id de son profil PROPRIÉTAIRE : on cherche le profil
      // prestataire de la MÊME personne (le rôle demandé d'abord). Sans ça : 404, et un prestataire Top (15 %) était
      // affiché avec 20 % de frais.
      const { docs = [] } = await require('../utils/identityGroup').identityGroup(providerId);
      for (const r of role === 'walker' ? ['walker', 'sitter'] : ['sitter', 'walker']) {
        const d = docs.find((x) => x.model === (r === 'walker' ? 'Walker' : 'Sitter'));
        // eslint-disable-next-line no-await-in-loop
        provider = d ? await (r === 'walker' ? require('../models/Walker') : require('../models/Sitter')).findById(d.id).select('isTopSitter isTopWalker').lean() : null;
        if (provider) { roleRead = r; break; }
      }
    }
    if (!provider) return res.status(404).json({ error: 'Provider not found.' });
    const isTopProvider = roleRead === 'walker'
      ? provider.isTopWalker === true
      : provider.isTopSitter === true;
    return res.json({
      providerId,
      role: roleRead,
      isTopProvider,
      commissionRate: commissionRateForProvider(isTopProvider),
    });
  } catch (error) {
    logger.error('[pricingController.getProviderCommissionRate]', error);
    return res.status(500).json({ error: 'Unable to read commission rate.' });
  }
};

/**
 * 620 (ZOE, 24/10/2026 — ordre de Daniel « prix par visite, dates à prévoir ») —
 * ESTIMATION UNIQUE pour le site et l'app (plus de copie du calcul côté client).
 * POST /pricing/estimate (auth)
 * Body : { serviceType?, post? | postId?, rate?, unit?, providerId?, providerRole?,
 *          durationMinutes?, currency? }
 *   · `post` = { dateMode, startDate, endDate, visitsPerDay, houseSittingVenue,
 *     serviceLocation, walkDurationMinutes } (formulaire en cours) ou `postId` (demande
 *     enregistrée) ;
 *   · tarif : `rate` explicite, sinon celui du prestataire `providerId`/`providerRole`
 *     (commission 15 % Top / 20 %), sinon celui de l'appelant s'il est gardien/promeneur.
 * Réponse : { serviceType, dateMode, indicative, quantity, unit, unitRate, unitTotal,
 *             commission, ownerTotal, commissionRate, currency, durationMinutes, rateSource }
 *   indicative = true (demande « dates à prévoir ») → quantity / totaux = null.
 */
/**
 * 620b — estimation « à partir de » d'une demande ouverte (sans tarif ni prestataire visé).
 * Position : `post.location` (formulaire ou demande enregistrée), sinon `body.location` /
 * `body.lat,lng,city`, sinon la position / ville du profil de l'appelant. Devise : `body.currency`,
 * sinon celle du profil de l'appelant, sinon EUR. Un compte de test ne regarde que des comptes de test.
 * Réponse (200) : { serviceType, dateMode, indicative:true, fromRate, unit, quantity, ownerTotalFrom,
 *   basedOn, excludedOutliers, median, currency, durationMinutes, radiusKm, rateSource:'market',
 *   unitRate, unitTotal:null, commission:null, ownerTotal:null, commissionRate }
 *   2410b (décision de Daniel, 24/10) : les tarifs < moitié de la médiane du secteur sont écartés
 *   du minimum (services/fromRate620.applyOutlierRule) ; `excludedOutliers` les compte, `median`
 *   donne la médiane des tarifs retenus ; avec 1 ou 2 prestataires, minimum tel quel.
 */
const openEstimate620 = async ({ req, body, post, serviceType, unit, duration, currency, commissionRate }) => {
  const engine = require('../utils/pricingEngine620');
  const fromRate620 = require('../services/fromRate620');
  const { normalizeCurrency } = require('../utils/currency');
  const uid = req.user && req.user.id ? String(req.user.id) : '';
  const role = req.user && req.user.role;
  let me = null;
  if (/^[0-9a-fA-F]{24}$/.test(uid)) {
    const Model = role === 'walker' ? require('../models/Walker') : role === 'sitter' ? require('../models/Sitter') : require('../models/Owner');
    try { me = await Model.findById(uid).select('email currency country countryCode city location').lean(); } catch (_) { me = null; }
  }
  const loc = (post && post.location) || (body.location && typeof body.location === 'object' ? body.location : null)
    || ((body.lat != null || body.lng != null || body.city) ? { lat: body.lat, lng: body.lng, city: body.city } : null);
  let center = fromRate620.centerOf(loc);
  let city = String((loc && loc.city) || '').trim();
  if (!center && !city && me) {
    center = fromRate620.centerOf(me.location);
    city = String(me.city || (me.location && me.location.city) || '').trim();
  }
  // 667 — devise de l'estimation = celle du paiement : pays de la garde, sinon devise demandée, sinon celle du compte
  // (jamais l'EUR par défaut d'un compte Google / Apple).
  const rule667 = require('../utils/serviceCurrency667');
  const cur = normalizeCurrency(rule667.currencyOfPlace(loc) || currency || (me && rule667.currencyOfProfile(me)) || DEFAULT_CURRENCY);
  const ownerIsTest = !!(me && require('../utils/testAccount2809').isTestAccountEmail(me.email));
  const selfIds = new Set(uid ? [uid] : []);
  try {
    const { identityGroup } = require('../utils/identityGroup');
    if (uid) for (const gid of (await identityGroup(uid)).ids) selfIds.add(String(gid));
  } catch (_) { /* non bloquant */ }
  const market = await fromRate620.fromRateFor({
    serviceType, center, city, currency: cur, ownerIsTest, selfIds, durationMinutes: duration,
  });
  const q = engine.quantityFor(post || {}, serviceType);
  const mode = engine.effectiveDateMode(post || {});
  const outUnit = unit || q.unit;
  const quantity = mode === 'tbd' ? null : q.quantity;
  // 667 — « à partir de » : même formule que le prix payé (frais arrondis au centime, à l'unité pour le won et le yen).
  const ownerTotalFrom = market.fromRate && quantity
    ? require('../utils/pricing').calculateTotalWithAddOns(engine.round2(market.fromRate * quantity), [], cur, commissionRate).totalPrice
    : null;
  return {
    serviceType,
    dateMode: mode,
    indicative: true,
    fromRate: market.fromRate,
    unit: outUnit,
    quantity,
    ownerTotalFrom,
    basedOn: market.basedOn,
    excludedOutliers: market.excludedOutliers || 0,
    median: market.median == null ? null : market.median,
    currency: cur,
    durationMinutes: market.durationMinutes,
    radiusKm: market.radiusKm,
    rateSource: 'market',
    unitRate: market.fromRate || 0,
    unitTotal: null,
    commission: null,
    ownerTotal: null,
    commissionRate,
  };
};

/**
 * 28/12/2026 (relevé du contrôle ZOE) — une demande masquée (`hidden: true` : modération, ou demande qui attend l'app)
 * n'existe pas pour un tiers. L'estimation par `postId` lui rendait encore le prix fixé par le propriétaire et la durée
 * de la demande, pour qui en connaissait l'identifiant, alors que `GET /posts/by-id/:id` répond 404. Son propriétaire
 * garde son estimation (ligne « à partir de » de ses demandes, sur le site et dans l'app). Même règle que
 * `hiddenForActor2712` de postController.js, recopiée ici pour ne charger aucun autre fichier. Vrai = répondre 404.
 * Test : tests/pricingHidden2812.test.js. Pur.
 */
const hiddenFromCaller2812 = (post, req) => {
  if (!post || post.hidden !== true) return false;
  const me = req && req.user && req.user.id ? String(req.user.id) : '';
  return !(me && post.ownerId && String(post.ownerId) === me);
};

const estimatePricing620 = async (req, res) => {
  try {
    const engine = require('../utils/pricingEngine620');
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    let post = body.post && typeof body.post === 'object' ? body.post : null;
    if (!post && typeof body.postId === 'string' && /^[0-9a-fA-F]{24}$/.test(body.postId)) {
      post = await require('../models/Post').findById(body.postId)
        .select(`${require('../utils/dayRule667').POST_FIELDS} visitsPerDay houseSittingVenue serviceLocation serviceTypes walkDurationMinutes budget budgetCurrency ownerPriceFixed661 hidden ownerId`).lean(); // 650 : + jours locaux ; 661 : + prix fixé ; 667 : + règle des jours ; 2812 : + masquée, propriétaire
      if (!post) return res.status(404).json({ error: 'Post not found.' });
      // 2812 — demande masquée : elle n'existe pas pour un tiers (même réponse que GET /posts/by-id/:id).
      if (hiddenFromCaller2812(post, req)) return res.status(404).json({ error: 'Post is no longer available.' });
    }
    post = post || {};
    // 667 — brouillon sans position (estimation avant publication) : l'heure du lieu est celle du profil de l'appelant.
    const rule667 = require('../utils/dayRule667');
    if (!post._id && rule667.active() && !rule667.zoneOf(post.location) && req.user && /^[0-9a-fA-F]{24}$/.test(String(req.user.id || ''))) {
      try {
        const Me667 = req.user.role === 'walker' ? require('../models/Walker') : req.user.role === 'sitter' ? require('../models/Sitter') : require('../models/Owner');
        const me667 = await Me667.findById(req.user.id).select('location country').lean();
        const tz667 = me667 && rule667.zoneOf(me667.location, me667.country);
        if (tz667) post = { ...post, timeZone667: tz667 };
      } catch (_) { /* fuseau inconnu : repli de la règle */ }
    }
    const serviceType = engine.serviceKey(body.serviceType) || engine.mainService(post);
    if (!serviceType) return res.status(400).json({ error: 'serviceType is required.', code: 'SERVICE_REQUIRED' });
    const unit = body.unit ? String(body.unit) : undefined;
    const duration = Number(body.durationMinutes || post.walkDurationMinutes) || undefined;

    let rate = Number(body.rate);
    let commissionRate = PLATFORM_COMMISSION_RATE;
    let currency = String(body.currency || '').toUpperCase() || DEFAULT_CURRENCY;
    let rateSource = 'body';
    let durationMinutes = duration || null;
    let providerRole = body.providerRole === 'walker' ? 'walker' : body.providerRole === 'sitter' ? 'sitter' : null;
    let weeklyRate = null; // 2610 — tarif semaine du prestataire visé (garde ≥ 7 jours)
    let providerId = typeof body.providerId === 'string' && /^[0-9a-fA-F]{24}$/.test(body.providerId) ? body.providerId : null;
    if (!providerId && !(rate > 0) && req.user && (req.user.role === 'sitter' || req.user.role === 'walker')) {
      providerId = String(req.user.id);
      providerRole = req.user.role;
    }
    // 667 — `direct: true` : aperçu d'une RÉSERVATION DIRECTE (bouton « Réserver » d'une fiche, gardien ou promeneur). Le
    // calcul est celui de la réservation enregistrée (utils/directPrice667) : semaine, mois, visite, garderie à l'heure, et
    // le supplément par animal (`petCount`, 1 par défaut).
    if (body.direct === true && providerId) {
      const direct667 = require('../utils/directPrice667');
      const walker667 = providerRole === 'walker';
      const pd667 = await (walker667 ? require('../models/Walker') : require('../models/Sitter')).findById(providerId)
        .select('hourlyRate dailyRate weeklyRate monthlyRate visitRate visitDurationMinutes extraPetRate walkRates currency country countryCode location isTopSitter isTopWalker').lean();
      if (!pd667) return res.status(404).json({ error: 'Provider not found.' });
      const me667 = req.user && req.user.role === 'owner' ? await require('../models/Owner').findById(req.user.id).select('location country').lean() : null;
      const cur667 = require('../utils/serviceCurrency667').currencyOfProfile(pd667);
      const top667 = commissionRateForProvider(walker667 ? pd667.isTopWalker === true : pd667.isTopSitter === true);
      const base667 = { serviceType, dateMode: 'exact', direct: true, unit: engine.isStay(serviceType) && post.houseSittingVenue === 'sitters_home' ? 'night' : engine.unitFor(serviceType), commissionRate: top667, currency: cur667, durationMinutes, rateSource: 'direct' };
      let t667 = null;
      if (post.startDate || post.serviceDate) {
        try {
          t667 = direct667.directTier({
            provider: walker667 ? direct667.walkerRates(pd667, duration) : pd667, providerType: walker667 ? 'walker' : 'sitter',
            owner: me667, serviceType, houseSittingVenue: post.houseSittingVenue, serviceLocation: post.serviceLocation,
            startDate: post.startDate, endDate: post.endDate, serviceDate: post.serviceDate || post.startDate,
            startDay: post.startDay || post.serviceDay, endDay: post.endDay, dayOnly: post.dayOnly, durationMinutes: duration,
          });
        } catch (_) { t667 = null; } // aucun tarif ou date illisible : la réservation serait refusée aussi
      }
      if (!t667) return res.json({ ...base667, indicative: true, quantity: null, unitRate: 0, unitTotal: null, commission: null, ownerTotal: null, providerTotal: null, extraPets: null });
      const b667 = direct667.directTotals({
        basePrice: t667.basePrice, currency: cur667, commissionRate: top667,
        extraPets: direct667.extraPetsFor({ provider: pd667, petCount: body.petCount === undefined ? 1 : body.petCount, currency: cur667 }),
      });
      return res.json({
        ...base667, indicative: false, quantity: t667.quantity, days: t667.totalDays,
        pricingTier: t667.pricingTier, unitRate: t667.appliedRate, unitTotal: b667.basePrice,
        weeklyApplied: t667.pricingTier === 'weekly', weeks: t667.weeks || null,
        monthlyApplied: t667.pricingTier === 'monthly', months: t667.months || null,
        extraPets: b667.extraPets, providerTotal: b667.netPayout,
        commission: b667.commission, ownerTotal: b667.totalPrice, commissionRate: b667.commissionRate, currency: b667.currency,
      });
    }
    // 661 — demande ENREGISTRÉE dont le prix est FIXÉ par le propriétaire : l'estimation (« tu touches », total du
    // propriétaire) vient de CE prix, jamais du tarif de profil du prestataire. Même calcul que la candidature.
    const ownerBase661 = (body.postId && post && post._id && engine.effectiveDateMode(post) !== 'tbd')
      ? require('../utils/ownerPrice661').fixedBase(post) : null;
    if (ownerBase661 != null) {
      let top661 = false;
      if (providerId) {
        try {
          const M661 = providerRole === 'walker' ? require('../models/Walker') : require('../models/Sitter');
          const pv = await M661.findById(providerId).select('isTopSitter isTopWalker').lean();
          top661 = !!pv && (providerRole === 'walker' ? pv.isTopWalker === true : pv.isTopSitter === true);
        } catch (_) { top661 = false; }
      }
      const cur661 = String(post.budgetCurrency || currency || DEFAULT_CURRENCY).toUpperCase();
      const b661 = require('../utils/pricing').calculateTotalWithAddOns(ownerBase661, [], cur661, commissionRateForProvider(top661));
      const q661 = engine.quantityFor(post, serviceType) || {};
      return res.json({
        serviceType, dateMode: engine.effectiveDateMode(post), indicative: false,
        quantity: q661.quantity == null ? null : q661.quantity, unit: unit || q661.unit || engine.unitFor(serviceType),
        unitRate: ownerBase661, unitTotal: b661.basePrice, commission: b661.commission, ownerTotal: b661.totalPrice,
        commissionRate: b661.commissionRate, currency: b661.currency, durationMinutes, rateSource: 'owner_price', ownerPriceFixed: true,
      });
    }
    // 667 — tarif donné ET prestataire précisé (aperçu « nouveau total » au tarif ANNONCÉ dans la candidature) : le vrai taux
    // de frais (15 % pour un Top, avant : toujours 20 %) et son tarif semaine, exactement comme priceApplication.
    if (rate > 0 && providerId) {
      const Model667 = providerRole === 'walker' ? require('../models/Walker') : require('../models/Sitter');
      const pv667 = await Model667.findById(providerId).select('weeklyRate currency country countryCode location isTopSitter isTopWalker').lean();
      if (pv667) {
        commissionRate = commissionRateForProvider(providerRole === 'walker' ? pv667.isTopWalker === true : pv667.isTopSitter === true);
        weeklyRate = Number(pv667.weeklyRate) > 0 ? Number(pv667.weeklyRate) : null;
        if (!String(body.currency || '').trim()) currency = require('../utils/serviceCurrency667').currencyOfProfile(pv667);
      }
    }
    if (!(rate > 0) && providerId) {
      const Model = providerRole === 'walker' ? require('../models/Walker') : require('../models/Sitter');
      const provider = await Model.findById(providerId)
        .select('hourlyRate dailyRate weeklyRate monthlyRate visitRate visitDurationMinutes walkRates currency country countryCode location isTopSitter isTopWalker').lean();
      if (!provider) return res.status(404).json({ error: 'Provider not found.' });
      const providerCurrency667 = require('../utils/serviceCurrency667').currencyOfProfile(provider); // 667 : devise du paiement
      const r = engine.rateFor(provider, serviceType, { durationMinutes: duration, unit });
      if (!r) {
        return res.status(200).json({
          serviceType, dateMode: engine.effectiveDateMode(post), indicative: true, quantity: null,
          unit: unit || engine.unitFor(serviceType), unitRate: 0, unitTotal: null, commission: null,
          ownerTotal: null, commissionRate, currency: providerCurrency667, durationMinutes: null,
          rateSource: 'none', code: 'NO_RATE',
        });
      }
      rate = r.rate;
      weeklyRate = Number(provider.weeklyRate) > 0 ? Number(provider.weeklyRate) : null;
      durationMinutes = r.durationMinutes || durationMinutes;
      rateSource = r.source;
      currency = providerCurrency667;
      commissionRate = commissionRateForProvider(providerRole === 'walker' ? provider.isTopWalker === true : provider.isTopSitter === true);
    }
    if (!(rate > 0)) {
      // 620b (ZOE, 24/10 — point relevé par PAM) : demande OUVERTE (aucun prestataire visé)
      // → tarif « à partir de » = minimum des prestataires du rayon d'alerte, devise du
      // propriétaire (services/fromRate620). Toujours 200 : { fromRate: null, basedOn: 0 }
      // quand personne ne propose le service autour de la demande.
      return res.json(await openEstimate620({ req, body, post, serviceType, unit, duration, currency: body.currency, commissionRate }));
    }
    const out = engine.estimate({ serviceType, unit, rate, post, commissionRate, currency, weeklyRate });
    return res.json({ serviceType, ...out, durationMinutes, rateSource });
  } catch (error) {
    logger.error('[pricingController.estimatePricing620]', error);
    return res.status(500).json({ error: 'Unable to estimate.' });
  }
};

/**
 * 2410 (ZOE, 24/10/2026 — demande de BOB, point relevé par LEO) — ESTIMATION PUBLIQUE « à partir de ».
 * POST /pricing/estimate/public — SANS session : les visiteurs de la pub sur /posts/create voient
 * « à partir de 12 €/visite » AVANT de créer leur compte. Limité en débit (routeur) et mis en cache
 * 5 min par (service, pays, devise, position, dates).
 *   corps : { serviceType, city?, postalCode?, country?, lang?, lat?, lng?, startDate?, endDate?,
 *            visitsPerDay?, walkDurationMinutes? }
 *   position : lat/lng, sinon code postal (geocodePostal2310), sinon ville (geocodeCity via le rayon
 *              d'alerte), sinon aucune → basedOn 0 ;
 *   devise : déduite du pays (countryToCurrency), sinon `currency` connue, sinon EUR ;
 *   réponse : la même que la route authentifiée (fromRate, unit, quantity, ownerTotalFrom, basedOn,
 *             indicative…) + positionSource ; JAMAIS de donnée personnelle (ni nom, ni id, ni e-mail) :
 *             seuls des minimums et des compteurs sortent. Visiteur = « vrai » monde (comptes de test exclus).
 */
const PUBLIC_CACHE_TTL_MS = 5 * 60 * 1000;
const PUBLIC_CACHE_MAX = 1000;
const publicCache = new Map(); // clé → { at, value }
const _resetPublicCacheForTest = () => publicCache.clear();

const estimatePublic620 = async (req, res) => {
  try {
    const engine = require('../utils/pricingEngine620');
    const { countryToCurrency, COUNTRY_CURRENCY } = require('../utils/countryCurrency');
    const postal = require('../utils/geocodePostal2310');
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const serviceType = engine.serviceKey(body.serviceType);
    if (!serviceType) return res.status(400).json({ error: 'serviceType is required.', code: 'SERVICE_REQUIRED' });

    const str = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
    const city = str(body.city, 80);
    const postalCode = postal.cleanCode(body.postalCode);
    const lang = str(body.lang, 2).toLowerCase();
    let country = str(body.country, 2).toUpperCase();
    if (!/^[A-Z]{2}$/.test(country)) country = (postal.guessCountry('', lang, postalCode) || '').toUpperCase();
    let lat = Number(body.lat); let lng = Number(body.lng);
    const hasCoords = Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);
    if (!hasCoords) { lat = undefined; lng = undefined; }
    const bodyCurrency = str(body.currency, 3).toUpperCase();
    // 667 — pays, sinon position, sinon devise envoyée ; EUR seulement quand rien n'est connu.
    const currency = (country && countryToCurrency(country))
      || (hasCoords && require('../utils/serviceCurrency667').currencyOfPoint(lat, lng))
      || (Object.values(COUNTRY_CURRENCY).includes(bodyCurrency) ? bodyCurrency : DEFAULT_CURRENCY);
    const dates = engine.resolveDates({ startDate: body.startDate, endDate: body.endDate, visitsPerDay: body.visitsPerDay });
    const d = dates.ok ? dates : { dateMode: 'tbd', startDate: null, endDate: null, visitsPerDay: null };
    // 30/11/2026 (build 650) — jours LOCAUX facultatifs (« YYYY-MM-DD ») : le compte des jours les préfère aux jours UTC
    // quand ils sont valides et proches de leurs dates (pricingEngine620.dayCount) ; absents → calcul d'avant.
    const sd650 = require('../utils/serviceDay650');
    const startDay650 = d.startDate ? sd650.dayFor(body.startDay, d.startDate) : '';
    const endDay650 = d.endDate ? sd650.dayFor(body.endDay, d.endDate) : '';
    const durationRaw = Number(body.walkDurationMinutes != null ? body.walkDurationMinutes : body.durationMinutes);
    const duration = durationRaw > 0 ? durationRaw : undefined;

    const key = [serviceType, country, currency, postalCode, city.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''),
      hasCoords ? `${lat.toFixed(2)},${lng.toFixed(2)}` : '', d.dateMode,
      // 667 — date ET heure : 18 → 20 à 10 h et à 18 h ne font pas le même nombre de jours.
      d.startDate ? d.startDate.toISOString() : '', d.endDate ? d.endDate.toISOString() : '', require('../utils/dayRule667').active() ? 'j667' : '',
      d.visitsPerDay || '', duration || '', startDay650, endDay650].join('|');
    const now = Date.now();
    const hit = publicCache.get(key);
    if (hit && now - hit.at < PUBLIC_CACHE_TTL_MS) return res.json({ ...hit.value, cached: true });

    // Position : coordonnées, sinon code postal, sinon ville (géocodée par le rayon d'alerte).
    let location = null; let positionSource = 'none';
    if (hasCoords) { location = { lat, lng, city }; positionSource = 'coords'; }
    else if (postalCode.length >= 3) {
      let g = null;
      try { g = await postal.locationFromPostal(postalCode, { country, lang, city }); } catch (_) { g = null; }
      if (g) { location = { lat: g.lat, lng: g.lng, city: g.city || city }; positionSource = 'postal'; }
    }
    if (!location && city) { location = { city }; positionSource = 'city'; }

    const post = { ...(typeof body.dayOnly === 'boolean' ? { dayOnly: body.dayOnly } : {}), timeZone667: require('../utils/dayRule667').zoneOf(location, country), dateMode: d.dateMode, startDate: d.startDate, endDate: d.endDate, startDay: startDay650, endDay: endDay650, visitsPerDay: d.visitsPerDay, walkDurationMinutes: duration, location };
    const out = await openEstimate620({
      req: {}, body: {}, post, serviceType, unit: undefined, duration, currency, commissionRate: PLATFORM_COMMISSION_RATE,
    });
    const value = { ...out, positionSource, country: country || null, public: true };
    if (publicCache.size >= PUBLIC_CACHE_MAX) publicCache.delete(publicCache.keys().next().value);
    publicCache.set(key, { at: now, value });
    return res.json({ ...value, cached: false });
  } catch (error) {
    logger.error('[pricingController.estimatePublic620]', error);
    return res.status(500).json({ error: 'Unable to estimate.' });
  }
};

module.exports = {
  estimatePricing620,
  estimatePublic620,
  _resetPublicCacheForTest,
  getProviderCommissionRate,
  getRecommendedPriceRanges,
  getServiceRecommendedPrice,
  calculatePricing,
  validatePrice,
};

