const Application = require('../models/Application');
const Owner = require('../models/Owner');
const Sitter = require('../models/Sitter');
const Booking = require('../models/Booking');
const Pet = require('../models/Pet');
const Conversation = require('../models/Conversation');
const {
  sanitizeApplication,
  sanitizeConversation,
  sanitizeBooking,
} = require('../utils/sanitize');
const { isOwnerSitterInteractionBlocked } = require('../services/blockService');
const { calculateTotalWithAddOns, SERVICE_TYPES, LOCATION_TYPES, commissionRateForProvider } = require('../utils/pricing');
const { assertSupportedCurrency, DEFAULT_CURRENCY } = require('../utils/currency');
// v575 — audit P0-1 : durées de promenade alignées sur `walkRateEntrySchema`.
const {
  isValidWalkDuration,
  resolveWalkPricing,
  WALK_DURATION_ERROR,
} = require('../utils/walkDuration');
const { normalizeServiceType } = require('../utils/bookingAgreementFields');
const { createNotificationSafe } = require('../services/notificationService');
// Session v17.3 — FCM push + email helper. createNotificationSafe only
// writes the in-app bell record; sendNotification fans out across all
// three channels (in-app socket, FCM push, email) using locale templates.
const { sendNotification } = require('../services/notificationSender');
const { _prepareOwnerPaymentForAgreedBooking } = require('./bookingController');
const {
  buildRequestFingerprint,
  normalizeText,
  normalizeDate,
  normalizeNumber,
  normalizePetIds,
  normalizeAddOns,
} = require('../utils/requestFingerprint');
const { calculateTierBasePrice } = require('../utils/tierPricing');
const logger = require('../utils/logger');
const { filterVisibleApplications } = require('../utils/applicationsVisible3110');
const { copyServiceLocation } = require('../utils/serviceLocation587');

const cancelApplication = async (req, res) => {
  try {
    const { id } = req.params;
    // v23.1 part 127 — Phase 3 audit P3-28 : auth ajoutée au router.
    // L'ownership est désormais validée via le JWT du caller, pas via
    // un sitterId arbitraire dans le body (qui permettait à l'attaquant
    // de prétendre être le propriétaire de l'application).
    const userId = req.user?.id;
    const userRole = req.user?.role;

    if (!userId) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    const application = await Application.findById(id);

    if (!application) {
      return res.status(404).json({ error: 'Application not found.' });
    }

    const ownerField = userRole === 'walker' ? 'walkerId' : 'sitterId';
    const applicationOwnerId = application[ownerField]?.toString();
    if (!applicationOwnerId || applicationOwnerId !== userId) {
      return res.status(403).json({ error: 'You are not allowed to cancel this application.' });
    }

    if (application.status !== 'pending') {
      return res.status(409).json({ error: `Cannot cancel an application that is ${application.status}.` });
    }

    const del667 = await Application.deleteOne({ _id: application._id });
    // 667 (BOB) — le propriétaire l'apprend : ligne dans le fil, notification seulement s'il n'a plus aucune proposition.
    if (del667 && del667.deletedCount) require('../services/withdrawn667').onWithdrawn(application.toObject()).catch(() => {});

    return res.json({ message: 'Application cancelled.' });
  } catch (error) {
    logger.error('Cancel application error', error);
    if (error.name === 'CastError') {
      return res.status(400).json({ error: 'Invalid application id.' });
    }
    return res.status(500).json({ error: 'Unable to cancel application. Please try again later.' });
  }
};

/**
 * Sitter cancels a sent application request (token-based, no body required).
 */
const cancelSitterSentApplicationRequest = async (req, res) => {
  try {
    const sitterId = req.user?.id;
    const { id } = req.params;

    if (!sitterId) {
      return res.status(401).json({ error: 'Authentication required. Please provide a valid token.' });
    }

    const application = await Application.findById(id).populate('ownerId').populate('sitterId').populate('walkerId');
    if (!application) {
      return res.status(404).json({ error: 'Application not found.' });
    }

    // Session v16.3c - support walker cancellation too.
    const providerDoc = application.sitterId || application.walkerId;
    if (!providerDoc) {
      return res.status(404).json({ error: 'Application has no provider reference.' });
    }
    const appSitterId = providerDoc._id
      ? providerDoc._id.toString()
      : providerDoc.toString();
    if (appSitterId !== sitterId) {
      return res.status(403).json({ error: 'You can only cancel your own sent requests.' });
    }

    if (application.status !== 'pending') {
      return res.status(409).json({ error: `Cannot cancel an application that is ${application.status}.` });
    }

    const del667 = await Application.deleteOne({ _id: application._id });
    // 667 (BOB) — le propriétaire l'apprend : ligne dans le fil, notification seulement s'il n'a plus aucune proposition.
    if (del667 && del667.deletedCount) require('../services/withdrawn667').onWithdrawn(application.toObject({ depopulate: true })).catch(() => {});

    return res.json({ message: 'Sent request cancelled successfully.', applicationId: id });
  } catch (error) {
    logger.error('Cancel sitter sent application request error', error);
    if (error.name === 'CastError') {
      return res.status(400).json({ error: 'Invalid application id.' });
    }
    return res.status(500).json({ error: 'Unable to cancel sent request. Please try again later.' });
  }
};

const createApplication = async (req, res) => {
  try {
    const sitterId = req.user?.id;
    const { ownerId: ownerIdQuery } = req.query || {};
    const body = req.body || {};
    const {
      petName,
      description,
      serviceDate,
      startDate,
      endDate,
      houseSittingVenue,
      timeSlot,
      petIds,
      petId,
      duration,
      addOns = [],
      locationType,
      // Session v17.1 — optional stable back-reference to the owner's Post
      // that is being applied to. When present, the frontend can resolve
      // "is this post already applied to?" by Post id instead of a fragile
      // multi-field fingerprint.
      postId,
    } = body;

    const ORDERED_SERVICE_TYPES = ['home_visit', 'dog_walking', 'overnight_stay', 'long_stay'];
    let serviceType =
      body.serviceType ??
      body.service_type ??
      body.type ??
      null;
    if (
      (serviceType === undefined || serviceType === null || serviceType === '') &&
      body.serviceTypeIndex !== undefined &&
      body.serviceTypeIndex !== null
    ) {
      const idx = Number(body.serviceTypeIndex);
      if (Number.isInteger(idx) && idx >= 0 && idx < ORDERED_SERVICE_TYPES.length) {
        serviceType = ORDERED_SERVICE_TYPES[idx];
      }
    }
    if (typeof serviceType === 'number' && Number.isInteger(serviceType)) {
      if (serviceType >= 0 && serviceType < ORDERED_SERVICE_TYPES.length) {
        serviceType = ORDERED_SERVICE_TYPES[serviceType];
      }
    }

    if (!sitterId) {
      return res.status(403).json({ error: 'Sitter context missing.' });
    }

    const ownerId = typeof ownerIdQuery === 'string' ? ownerIdQuery.trim() : '';

    if (!ownerId) {
      return res.status(400).json({ error: 'ownerId query parameter is required.' });
    }

    // v573 — on ne se propose pas sur sa propre annonce (1 personne = jusqu'à
    // 3 documents de rôle reliés par l'e-mail).
    try {
      const { selfIdSet } = require('../utils/identityGroup');
      const mine = await selfIdSet(req);
      if (mine.has(String(ownerId))) {
        return res.status(403).json({
          error: 'You cannot apply to your own request.',
          code: 'OWN_POST',
        });
      }
    } catch (_) { /* non bloquant */ }

    const trimmedPetName = typeof petName === 'string' ? petName.trim() : '';
    const trimmedDescription = typeof description === 'string' ? description.trim() : '';
    const trimmedTimeSlot = typeof timeSlot === 'string' ? timeSlot.trim() : '';

    const owner = await Owner.findById(ownerId);
    if (!owner) {
      return res.status(404).json({ error: 'Owner not found.' });
    }

    // Session v16.3b - support BOTH sitter and walker applications. The
    // previous implementation assumed req.user was always a sitter, which
    // made walkers get a 404 when they tried to apply to an owner's post.
    // We also relax the rate check: sitters can now configure daily/weekly/
    // monthly instead of hourly (v15-6 flexible rates), so we accept ANY
    // non-zero rate. Walkers have their own `walkRates` array.
    const providerRole = req.user?.role;
    const refusal2511 = require('../utils/rateRefusalText2511'); // 2511b — refus « il manque un tarif » dans la langue du prestataire
    let provider = null;
    let noRate2511 = false; // 2511 — gardien sans aucun tarif (refus décidé une fois la demande connue)
    if (providerRole === 'walker') {
      const Walker = require('../models/Walker');
      provider = await Walker.findById(sitterId);
      if (!provider) {
        return res.status(404).json({ error: 'Walker not found.' });
      }
      // v575 — audit P0-1 : même règle que bookingController. La cascade
      // 60 → 30 → 90 → 120 ignorait tous les autres paliers configurables
      // (45, 75, 150…) ; `resolveWalkPricing` les prend tous en compte.
      // La durée demandée n'est validée que plus bas : on dérive donc ici un
      // tarif horaire de référence (palier 60, sinon le plus proche).
      const walkPricing = resolveWalkPricing(provider.walkRates, Number(duration));
      const derivedHourly = walkPricing ? walkPricing.hourlyRate : null;
      // 665 (14/12, Daniel : « on m'oblige à mettre mes tarifs alors que le proprio a mis un tarif ») — le refus tombait
      // ICI, avant même de lire la demande : un promeneur sans tarif ne pouvait pas répondre à une demande au prix
      // fixé. Il est maintenant décidé plus bas, demande connue, comme pour le gardien.
      noRate2511 = !derivedHourly || derivedHourly <= 0;
      // Sitter-shim so the downstream pricing code keeps working.
      if (!noRate2511) provider.hourlyRate = derivedHourly;
    } else {
      // Default sitter path.
      provider = await Sitter.findById(sitterId);
      if (!provider) {
        return res.status(404).json({ error: 'Sitter not found.' });
      }
      const hasAnyRate =
        (provider.hourlyRate && provider.hourlyRate > 0) ||
        (provider.dailyRate && provider.dailyRate > 0) ||
        (provider.weeklyRate && provider.weeklyRate > 0) ||
        (provider.monthlyRate && provider.monthlyRate > 0) ||
        (provider.visitRate && provider.visitRate > 0); // 620 — tarif par visite
      // 2511 (BOB) — sans AUCUN tarif : le refus est décidé plus bas, quand la demande est connue. Sur une garde à la
      // journée, la candidature part en « tarif à venir » avec la marche à suivre au lieu d'un refus sans explication.
      noRate2511 = !hasAnyRate;
      // v18.9.5 — idem bookingController : on ne dérive PLUS hourlyRate
      // depuis dailyRate. tierPricing gère le tier 'daily' directement.
      if ((!provider.hourlyRate || provider.hourlyRate <= 0) &&
          (!provider.dailyRate || provider.dailyRate <= 0)) {
        if (provider.weeklyRate && provider.weeklyRate > 0) {
          provider.hourlyRate = provider.weeklyRate / 56;
        } else if (provider.monthlyRate && provider.monthlyRate > 0) {
          provider.hourlyRate = provider.monthlyRate / 240;
        }
      }
    }
    // Alias so the existing code below reading `sitter.*` keeps working.
    const sitter = provider;

    // 620 (ZOE, 24/10 — ordre de Daniel « dates à prévoir, prix par visite ») — la
    // demande visée décide du calcul : « dates à prévoir » → candidature INDICATIVE
    // (tarif unitaire seul, totaux null, acceptation bloquée) ; visite à domicile →
    // visites × tarif par visite ; sinon le calcul historique (tierPricing) inchangé.
    const engine620 = require('../utils/pricingEngine620');
    const repricing620 = require('../services/applicationRepricing620');
    let post620 = null;
    let postGone2912 = false; // demande lue sans erreur et introuvable : supprimée
    if (typeof postId === 'string' && /^[a-fA-F0-9]{24}$/.test(postId.trim())) {
      try {
        post620 = await require('../models/Post').findById(postId.trim())
          .select(`${require('../utils/dayRule667').POST_FIELDS} visitsPerDay houseSittingVenue serviceLocation serviceTypes walkDurationMinutes budget budgetCurrency ownerPriceFixed661 hidden`) // 650 : + jours locaux (prix) ; 667 : + lieu (devise)
          .lean();
        postGone2912 = !post620;
      } catch (_) { post620 = null; }
      // 29/12/2026 (2e contrôle de ZOE) — demande MASQUÉE ou SUPPRIMÉE : on n'y postule pas, et on n'y re-postule pas.
      // Dit en premier, avant tout autre refus (tarif, devise) et avant le raccourci « doublon » plus bas, qui rendait
      // encore sa candidature (dates, prix) au candidat d'une demande masquée. Une demande supprimée recevait une
      // candidature que plus personne ne peut lire, avec un avis au propriétaire qui ne menait nulle part.
      // Lecture en panne : non bloquant, comme le contrôle plus bas.
      if (postGone2912 || (post620 && post620.hidden === true)) {
        return res.status(404).json({ error: 'This request is not available.', code: 'POST_UNAVAILABLE' });
      }
    }
    const tbd620 = !!post620 && engine620.effectiveDateMode(post620) === 'tbd';
    const visit620 = !!post620 && providerRole !== 'walker' && engine620.mainService(post620) === 'home_visit';
    // 2511 — « tarif à venir » possible : gardien (pas promeneur), demande de garde à la journée ou à la nuit, interrupteur ouvert.
    const confirmOn2511 = !/^(off|0|false|no)$/i.test(String(process.env.RATE_CONFIRM_2511 || 'on').trim());
    let dayService2511 = false;
    try {
      dayService2511 = !!post620 && providerRole !== 'walker' && !visit620
        && ['day', 'night'].includes(engine620.quantityFor(post620, engine620.mainService(post620)).unit);
    } catch (_) { dayService2511 = false; }
    // 2511b — unité du service principal (day | night | visit | walk) : choisit le texte du refus RATE_REQUIRED
    // (un promeneur sur une garde n'a aucun tarif à ajouter : on ne l'envoie pas dans « Mes tarifs »).
    let unit2511b = '';
    try { unit2511b = post620 ? String(engine620.quantityFor(post620, engine620.mainService(post620)).unit || '') : ''; } catch (_) { unit2511b = ''; }
    const rateRequiredText2511 = () => refusal2511.refusalText(provider, refusal2511.rateRequiredKey({ providerRole, unit: unit2511b }));
    // 661 — demande au prix FIXÉ par le propriétaire : le tarif de profil du prestataire ne sert pas au calcul,
    // donc son absence ne bloque plus la candidature (gardien). La devise est contrôlée plus bas (fixedBase).
    const ownerFixed661 = !!post620 && !tbd620 && require('../utils/ownerPrice661').fixedBase(post620) != null;
    // 665 (Daniel, 14/12 : « tu peux postuler sans tarif ou négocier ») — sans prix fixé ET sans tarif, la candidature
    // part aussi en « tarif à venir » pour une balade et une visite à domicile (avant : la garde à la journée seulement).
    // Seule exception : un promeneur sur une garde (ce n'est pas son métier). RATE_LATER_665=off rétablit le refus.
    const rateLater665 = !/^(off|0|false|no)$/i.test(String(process.env.RATE_LATER_665 || 'on').trim())
      && confirmOn2511 && !!post620 && !!unit2511b && (providerRole === 'walker' ? unit2511b === 'walk' : true);
    if (noRate2511 && !ownerFixed661 && !(dayService2511 && confirmOn2511) && !rateLater665) {
      return res.status(400).json({
        error: refusal2511.refusalText(provider, providerRole === 'walker' ? 'walkRate' : 'noRate'), // 2511b — langue du gardien (avant : anglais)
        details: providerRole === 'walker' ? 'Open your profile and set a price for 30 min or 60 min walks.' : 'Update your profile with a non-zero rate and try again.',
        code: 'NO_RATE', // 0712 — le journal de l'app reconnaît ce refus voulu (avant : 400 sans code = « défaut »)
      });
    }
    if (visit620 && !ownerFixed661 && !rateLater665 && !(Number(provider.visitRate) > 0)) {
      return res.status(400).json({
        error: refusal2511.refusalText(provider, 'visitRate'), // 2511b — langue du gardien (avant : anglais)
        code: 'VISIT_RATE_REQUIRED',
      });
    }

    const isBlocked = await isOwnerSitterInteractionBlocked(ownerId, sitterId);
    if (isBlocked) {
      return res.status(403).json({ error: 'You cannot send requests to this owner.' });
    }

    // Parse and validate pet IDs. Supports legacy petId and new petIds array.
    const mongoose = require('mongoose');
    let incomingPetIds = Array.isArray(petIds) && petIds.length > 0
      ? petIds
      : petId
        ? [petId]
        : [];

    // 612 §8 — demande publiée SANS animal enregistré (app 600, site) : on
    // rattache l'animal de l'annonce (créé au besoin) au lieu de refuser la
    // candidature. Avant : 400, et personne ne pouvait postuler (mesuré).
    if (incomingPetIds.length === 0 && postId && mongoose.Types.ObjectId.isValid(String(postId))) {
      try {
        const Post = require('../models/Post');
        const src = await Post.findOne({ _id: postId, ownerId }).select('ownerId petIds petId animalTypes postType').lean();
        if (src) {
          if (Array.isArray(src.petIds) && src.petIds.length) incomingPetIds = src.petIds.map(String);
          else if (src.petId) incomingPetIds = [String(src.petId)];
          else {
            const r = await require('../utils/postPet612').attachPetToExistingPost(src);
            if (r && r.id) incomingPetIds = [r.id];
          }
        }
      } catch (e) {
        logger.warn(`[createApplication] animal de l'annonce introuvable : ${e?.message || e}`);
      }
    }

    if (incomingPetIds.length === 0) {
      return res.status(400).json({ error: 'petIds (or petId) is required.' });
    }

    const validatedPetIds = [];
    const petNames651 = []; // 01/12 (build 651, ZOE) : prénoms des animaux, si l'app n'envoie pas petName
    for (const rawPetId of incomingPetIds) {
      if (!mongoose.Types.ObjectId.isValid(rawPetId)) {
        return res.status(400).json({ error: `Invalid petId format: ${rawPetId}` });
      }
      const pet = await Pet.findOne({ _id: rawPetId, ownerId });
      if (!pet) {
        return res.status(404).json({ error: `Pet ${rawPetId} not found for this owner.` });
      }
      validatedPetIds.push(pet._id);
      const pn = typeof pet.petName === 'string' ? pet.petName.trim() : '';
      if (pn && !petNames651.includes(pn)) petNames651.push(pn);
    }
    const uniquePetIds = [...new Set(validatedPetIds.map((id) => id.toString()))]
      .map((id) => new mongoose.Types.ObjectId(id));

    // Relaxed serviceType handling: accept any value from client.
    const normalizedForInternalChecks = normalizeServiceType(serviceType);
    const normalizedHouseSittingVenue =
      typeof houseSittingVenue === 'string' ? houseSittingVenue.trim().toLowerCase() : '';
    const isHouseSittingType =
      typeof serviceType === 'string' &&
      ['house_sitting', 'house sitting'].includes(serviceType.trim().toLowerCase());
    if (isHouseSittingType) {
      if (!['owners_home', 'sitters_home'].includes(normalizedHouseSittingVenue)) {
        return res.status(400).json({
          error: 'houseSittingVenue is required for house_sitting and must be owners_home or sitters_home.',
        });
      }
    } else if (houseSittingVenue != null && normalizedHouseSittingVenue && !['owners_home', 'sitters_home'].includes(normalizedHouseSittingVenue)) {
      return res.status(400).json({
        error: 'houseSittingVenue must be owners_home or sitters_home when provided.',
      });
    }

    const normalizedTimeSlot = typeof timeSlot === 'string' ? timeSlot.trim() : '';
    // 620 — sur une demande « dates à prévoir », ni créneau ni date ne sont exigés.
    if (!normalizedTimeSlot && !tbd620) {
      return res.status(400).json({ error: 'timeSlot is required.' });
    }

    if (!serviceDate && !tbd620) {
      return res.status(400).json({ error: 'serviceDate is required.' });
    }

    const validLocationType = locationType === LOCATION_TYPES.LARGE_CITY
      ? LOCATION_TYPES.LARGE_CITY
      : LOCATION_TYPES.STANDARD;

    // v575 — audit P0-1 : tout multiple de 15 entre 15 et 300 minutes, comme
    // `walkRateEntrySchema`. 90 et 120 min — proposées par l'app — étaient
    // refusées en 400 alors que le promeneur pouvait les tarifer.
    let durationNum = null;
    if (normalizedForInternalChecks === SERVICE_TYPES.DOG_WALKING) {
      let parsedDuration = Number(duration);
      // 620 — demande « dates à prévoir » sans durée envoyée : celle de la demande, sinon 30 min.
      if (tbd620 && !(parsedDuration > 0)) parsedDuration = Number(post620.walkDurationMinutes) || 30;
      // 3011 (ZOE, test de bout en bout en production) — candidature d'un promeneur depuis le SITE (« Proposer mes
      // services » : fil Annonces, PawMap, profil) : le site n'envoyait jamais `duration` → 400 en anglais pour TOUTE
      // demande de balade datée. Sans durée envoyée, on prend celle de la demande (comme pour « dates à prévoir »).
      if (!(parsedDuration > 0) && post620 && isValidWalkDuration(Number(post620.walkDurationMinutes))) {
        parsedDuration = Number(post620.walkDurationMinutes);
      }
      if (!isValidWalkDuration(parsedDuration)) {
        return res.status(400).json({
          error: WALK_DURATION_ERROR,
          code: 'INVALID_WALK_DURATION',
        });
      }
      durationNum = parsedDuration;
    }

    let bookingCurrency = DEFAULT_CURRENCY; // 667 — décidée juste après par la règle unique (utils/serviceCurrency667)

    // 16/10/2026 (ADA, décision BOB, mesure FLO) — devise du candidat ≠ devise du
    // propriétaire : refus. Le serveur ne convertit pas (tierPricing prend les
    // tarifs tels quels) : une fiche en KRW acceptée par un propriétaire en USD
    // donnait 1 851 428 $ pour 24 jours. Message dans la langue du candidat.
    // 667 — règle unique : pays de la garde (lieu de la demande, sinon celui du propriétaire), sinon devise du
    // prestataire. Une garde à Dallas se paie en USD même si le compte du propriétaire est en euros.
    const rule667 = require('../utils/serviceCurrency667');
    if (rule667.enabled()) {
      const cur = require('../utils/applicationCurrency1610');
      const d667 = await rule667.decide({ place: post620 && post620.location, owner, provider: sitter, side: 'owner' });
      if (!d667.ok) {
        logger.info(`[createApplication] refusée : tarif en ${d667.providerCurrency}, garde en ${d667.placeCurrency} (${d667.via}, ${providerRole} ${sitterId})`);
        return res.status(403).json({
          error: cur.mismatchMessageForProvider(cur.localeOf(sitter), d667.placeCurrency, d667.providerCurrency),
          code: 'CURRENCY_MISMATCH',
          ownerCurrency: d667.placeCurrency,
          providerCurrency: d667.providerCurrency,
        });
      }
      bookingCurrency = assertSupportedCurrency(d667.currency, 'Application currency is not supported.');
    } else {
      bookingCurrency = assertSupportedCurrency(owner.currency || DEFAULT_CURRENCY, 'Owner currency must be USD or EUR.');
      const cur = require('../utils/applicationCurrency1610');
      const check = await cur.checkCurrencies(owner, sitter);
      if (!check.ok) {
        logger.info(`[createApplication] refusée : devise ${check.providerCurrency} (${check.via}) ≠ ${check.ownerCurrency} (${providerRole} ${sitterId})`);
        return res.status(403).json({
          error: cur.mismatchMessageForProvider(cur.localeOf(sitter), check.ownerCurrency, check.providerCurrency),
          code: 'CURRENCY_MISMATCH',
          ownerCurrency: check.ownerCurrency,
          providerCurrency: check.providerCurrency,
        });
      }
      // 0412 (A7) — la devise STOCKÉE du propriétaire contredit son pays (compte Google / Apple resté en EUR aux
      // États-Unis) et c'est la devise de son pays qui correspond à celle du prestataire : la candidature est
      // chiffrée dans CETTE devise (les tarifs du prestataire sont lus tels quels, sans conversion).
      if (check.ownerInferred) {
        try {
          bookingCurrency = assertSupportedCurrency(check.ownerCurrency, 'Owner currency must be USD or EUR.');
          logger.info(`[createApplication] devise du propriétaire déduite du pays : ${check.ownerStored} → ${check.ownerCurrency} (propriétaire ${owner._id})`);
        } catch (_) {
          // Devise déduite non payable : on refuse comme avant le 04/12 plutôt que de chiffrer dans une devise fausse.
          return res.status(403).json({
            error: cur.mismatchMessageForProvider(cur.localeOf(sitter), check.ownerStored, check.providerCurrency),
            code: 'CURRENCY_MISMATCH',
            ownerCurrency: check.ownerStored,
            providerCurrency: check.providerCurrency,
          });
        }
      }
    }

    const normalizedAddOns = Array.isArray(addOns)
      ? addOns.map((addOn) => ({
          type: typeof addOn?.type === 'string' ? addOn.type.trim() : '',
          description: typeof addOn?.description === 'string' ? addOn.description.trim() : '',
          amount: Number.isFinite(Number(addOn?.amount)) && Number(addOn.amount) >= 0 ? Number(addOn.amount) : 0,
        }))
      : [];

    const parsedDate =
      serviceDate && typeof serviceDate === 'string'
        ? new Date(serviceDate)
        : serviceDate instanceof Date
          ? serviceDate
          : null;
    const parsedStartDate =
      startDate && typeof startDate === 'string'
        ? new Date(startDate)
        : startDate instanceof Date
          ? startDate
          : null;
    const parsedEndDate =
      endDate && typeof endDate === 'string'
        ? new Date(endDate)
        : endDate instanceof Date
          ? endDate
          : null;

    // v18.9 — fix prix 30 min walker : si le walker a un walkRate EXPLICITE
    // pour la durée demandée, on utilise ce tarif direct. Avant v18.9,
    // le shim hourlyRate était pris depuis walkRate[60] → owner payait
    // 0.5 × 60-min-rate au lieu du walkRate[30] défini par le walker.
    // Ex : walker a mis 5€ pour 30 min mais 60 min = 7€. Owner 30 min payait
    // 0.5 × 7 = 3.50 € au lieu de 5 €.
    const effectiveDuration = durationNum || Number(duration) || null;
    if (providerRole === 'walker' && effectiveDuration &&
        Array.isArray(provider.walkRates)) {
      const exactRate = provider.walkRates.find(
        (r) => r.durationMinutes === effectiveDuration &&
               r.enabled && r.basePrice > 0,
      );
      if (exactRate) {
        // Reshim hourlyRate pour que tierPricing retombe exactement sur
        // exactRate.basePrice : basePrice = (durationMinutes/60) × hourlyRate.
        sitter.hourlyRate = exactRate.basePrice * 60 / effectiveDuration;
      }
    }

    // v23.1.302 — commission Top (#69) : un Top Sitter / Top Walker est facturé
    // 15% au lieu de 20%, comme promis sur le site. Le tarif net du presta est
    // inchangé (= basePrice) ; seul le supplément payé par l'owner baisse.
    const isTopProvider = providerRole === 'walker'
        ? provider?.isTopWalker === true
        : provider?.isTopSitter === true;
    let tierPricing;
    let pricingBreakdown;
    let pricing620 = null; // 620 — bloc `pricing` complet quand le moteur unique s'applique
    if (tbd620) {
      pricing620 = {
        ...repricing620.indicativePricing({
          post: post620, provider, providerRole, serviceType, duration: effectiveDuration, addOns: normalizedAddOns,
        }),
        currency: bookingCurrency,
      };
      // 2511 — demande sans dates et gardien sans tarif à la journée : « tarif à venir » aussi (plus de « heure × 8 »).
      if (!(Number(pricing620.appliedRate) > 0) && ((dayService2511 && confirmOn2511) || rateLater665)) pricing620.stale = true;
      else if (!(Number(pricing620.appliedRate) > 0) && noRate2511) {
        return res.status(400).json({ error: rateRequiredText2511(), code: 'RATE_REQUIRED' });
      }
      tierPricing = { basePrice: null, pricingTier: 'indicative', appliedRate: pricing620.appliedRate, totalHours: 0, totalDays: 0 };
      pricingBreakdown = { basePrice: null, addOns: pricing620.addOns, addOnsTotal: pricing620.addOnsTotal, totalPrice: null, commission: null, netPayout: null, commissionRate: pricing620.commissionRate, currency: bookingCurrency };
    } else if (post620 && (!visit620 || require('../utils/ownerPrice661').fixedBase(post620, bookingCurrency) != null || (rateLater665 && !(Number(provider.visitRate) > 0)))) {
      // 661 — une visite à domicile dont le prix est FIXÉ par le propriétaire passe aussi par ici (priceApplication).
      // 2610 (ZOE, ordre de Daniel du 26/10 « corrige le bug et les prix de toutes les
      // candidatures ») — CAUSE RACINE des prix faux : sur une demande DATÉE, le prix venait
      // encore de l'ancien calcul horaire (tierPricing) avec les dates envoyées par l'app :
      //   · une seule date (ou fin = début) → 1 heure facturée = tarif jour ÷ 8 → total ≈ 15 %
      //     du tarif jour (Hanene 18 €/j → 2,70 €) ;
      //   · balade sur une période → heures de la période × tarif horaire dérivé (12 €/30 min
      //     → 24 €/h × 336 h = 8 064 €) ;
      //   · tarif semaine/mois appliqué en douce (Sohane 50 €/j → 308,57 € pour 19 jours).
      // Désormais : le MOTEUR UNIQUE (quantité de la demande × tarif unitaire + commission
      // 20 % / 15 % Top), exactement ce que le propriétaire a vu en estimation.
      const priced = repricing620.priceApplication({
        application: { serviceType, pricing: { addOns: normalizedAddOns, currency: bookingCurrency, commissionRate: commissionRateForProvider(isTopProvider) }, duration: effectiveDuration },
        post: post620,
        provider,
        providerRole,
      });
      // 2511 (BOB, décision de Daniel : « ils doivent recevoir tarif à confirmer et savoir comment faire ») — un gardien
      // sans tarif à la journée (tarif à l'heure seul, ou aucun tarif) n'est plus refusé ni tarifé « heure × 8 » : sa candidature part en « tarif à venir »
      // (même état que lors d'un changement de service : le propriétaire voit « Tarif à venir », rien n'est payable) et
      // il reçoit une notification en 3 gestes. Dès qu'il pose son tarif à la journée, repriceAfterRateChange la recalcule
      // et prévient les deux. RATE_CONFIRM_2511=off rétablit le refus.
      const rateToConfirm2511 = !priced && ((dayService2511 && confirmOn2511) || rateLater665);
      if (!priced && !rateToConfirm2511) {
        return res.status(400).json({
          error: rateRequiredText2511(),
          code: 'RATE_REQUIRED',
        });
      }
      if (rateToConfirm2511) {
        const unit2511 = engine620.quantityFor(post620, engine620.mainService(post620)).unit;
        pricingBreakdown = { basePrice: null, addOns: normalizedAddOns, addOnsTotal: 0, totalPrice: null, commission: null, netPayout: null, commissionRate: commissionRateForProvider(isTopProvider), currency: bookingCurrency };
        tierPricing = { basePrice: null, pricingTier: 'indicative', appliedRate: 0, totalHours: 0, totalDays: 0 };
        pricing620 = { quantity: null, unit: unit2511, indicative: true, stale: true };
      } else {
        pricingBreakdown = { basePrice: priced.basePrice, addOns: priced.addOns, addOnsTotal: priced.addOnsTotal, totalPrice: priced.totalPrice, commission: priced.commission, netPayout: priced.netPayout, commissionRate: priced.commissionRate, currency: priced.currency };
        tierPricing = { basePrice: priced.basePrice, pricingTier: priced.pricingTier, appliedRate: priced.appliedRate, totalHours: 0, totalDays: priced.totalDays };
        pricing620 = { quantity: priced.quantity, unit: priced.unit, indicative: false, weeklyApplied: priced.weeklyApplied === true, weeklyRate: priced.weeklyRate, weeks: priced.weeks, ownerPrice661: priced.ownerPrice661 === true };
      }
    } else if (visit620) {
      const r = engine620.rateFor(provider, 'home_visit');
      const est = engine620.estimate({ serviceType: 'home_visit', rate: r.rate, post: post620, commissionRate: commissionRateForProvider(isTopProvider), currency: bookingCurrency });
      pricingBreakdown = calculateTotalWithAddOns(est.unitTotal, normalizedAddOns, bookingCurrency, commissionRateForProvider(isTopProvider));
      tierPricing = { basePrice: pricingBreakdown.basePrice, pricingTier: 'visit', appliedRate: r.rate, totalHours: 0, totalDays: engine620.dayCount(post620) || 0 };
      pricing620 = { quantity: est.quantity, unit: 'visit', indicative: false };
    } else {
      // 667 — proposition directe (sans demande) : mêmes prix qu'une réservation directe (pricingEngine620.directStay, directPrice667.directVisit).
      const atSitter667 = normalizedHouseSittingVenue === 'sitters_home';
      const home667 = (atSitter667 ? sitter : owner) || {};
      const stay667 = providerRole !== 'walker' && !post620 ? engine620.directStay({
        provider: sitter, serviceType, startDate: parsedStartDate || parsedDate || serviceDate, endDate: parsedEndDate,
        startDay: req.body?.serviceDay, endDay: req.body?.endDay, dayOnly: require('../utils/serviceDay650').boolOrNull(req.body?.dayOnly),
        sittersHome: atSitter667, place: home667.location, country: home667.country,
      }) || require('../utils/directPrice667').directVisit({
        provider: sitter, serviceType, startDate: parsedStartDate || parsedDate || serviceDate, endDate: parsedEndDate,
        startDay: req.body?.serviceDay, endDay: req.body?.endDay, dayOnly: req.body?.dayOnly, durationMinutes: effectiveDuration || duration,
        place: home667.location, country: home667.country,
      }) : null;
      tierPricing = stay667 || calculateTierBasePrice({
        hourlyRate: sitter.hourlyRate,
        // v18.9.5 — pass dailyRate.
        dailyRate: sitter.dailyRate,
        weeklyRate: sitter.weeklyRate,
        monthlyRate: sitter.monthlyRate,
        startDate: parsedStartDate,
        endDate: parsedEndDate,
        serviceDate: parsedDate || serviceDate,
        durationMinutes: effectiveDuration || duration,
      });
      pricingBreakdown = calculateTotalWithAddOns(
        tierPricing.basePrice,
        normalizedAddOns,
        bookingCurrency,
        commissionRateForProvider(isTopProvider),
      );
      // 620 — quantité (jours / nuits / balades) ajoutée à titre d'information ; prix inchangé.
      if (post620) {
        const q = engine620.quantityFor(post620, engine620.mainService(post620));
        pricing620 = { quantity: q.quantity, unit: q.unit, indicative: false };
      }
    }

    const requestFingerprint = buildRequestFingerprint({
      ownerId,
      sitterId,
      petIds: normalizePetIds(uniquePetIds),
      serviceDate: normalizeDate(parsedDate || serviceDate),
      startDate: normalizeDate(parsedStartDate || startDate),
      endDate: normalizeDate(parsedEndDate || endDate),
      timeSlot: normalizeText(trimmedTimeSlot),
      serviceType: serviceType == null ? null : String(serviceType),
      houseSittingVenue: normalizedHouseSittingVenue || null,
      duration: normalizeNumber(durationNum ?? duration),
      basePrice: normalizeNumber(tierPricing.basePrice),
      locationType: normalizeText(validLocationType),
      addOns: normalizeAddOns(normalizedAddOns),
      description: normalizeText(trimmedDescription),
    });

    // Strong dedupe: a sitter should never be able to flood an owner with
    // duplicate requests. We block BOTH exact fingerprint matches AND any
    // pending request from the same sitter -> owner for overlapping pets.
    // IMPORTANT: when a duplicate is detected we return the existing
    // application WITHOUT creating a new notification (no push, no badge).
    const dedupeOr = [{ requestFingerprint }];
    if (Array.isArray(uniquePetIds) && uniquePetIds.length > 0) {
      dedupeOr.push({ petIds: { $all: uniquePetIds } });
    }

    // 615 (ZOE, 07/10 — décision BOB) : une candidature SUR UNE DEMANDE n'est un
    // doublon que sur la MÊME demande (postId). Avant, la règle « même animal »
    // renvoyait l'ancienne candidature d'une AUTRE demande du même propriétaire :
    // le promeneur ne pouvait pas candidater à la balade du lendemain (mesuré au
    // banc). Le double appui sur la même demande reste bloqué ; une demande
    // directe (sans postId) garde l'ancienne règle.
    const dedupePostId = typeof postId === 'string' && /^[a-fA-F0-9]{24}$/.test(postId.trim())
      ? postId.trim()
      : null;
    // 29/12/2026 (2e contrôle de ZOE, Q1) — demande DIRECTE (sans identifiant de demande) : la règle « même animal »
    // pouvait encore rendre au candidat sa candidature d'une demande MASQUÉE ou SUPPRIMÉE (identifiant, dates, prix).
    // Une telle candidature n'est plus un doublon : elle est écartée de la recherche. Lecture en panne : comme avant.
    let offlineDup2912 = [];
    if (!dedupePostId) {
      try {
        const linked2912 = await Application.find({
          ownerId, ...(providerRole === 'walker' ? { walkerId: sitterId } : { sitterId }),
          status: 'pending', postId: { $ne: null }, $or: dedupeOr,
        }).select('postId').lean();
        if (linked2912.length) {
          const online2912 = new Set((await require('../models/Post').find({ _id: { $in: linked2912.map((a) => a.postId) }, hidden: { $ne: true } })
            .select('_id').lean()).map((x) => String(x._id)));
          offlineDup2912 = linked2912.filter((a) => !online2912.has(String(a.postId))).map((a) => a._id);
        }
      } catch (_) { offlineDup2912 = []; }
    }
    const duplicatePending = await Application.findOne({
      ownerId,
      // Session v16.3b - dedupe against the correct provider field.
      ...(providerRole === 'walker'
        ? { walkerId: sitterId }
        : { sitterId }),
      status: 'pending',
      ...(offlineDup2912.length ? { _id: { $nin: offlineDup2912 } } : {}),
      ...(dedupePostId
        ? { $or: [{ postId: dedupePostId }, { postId: null, requestFingerprint }] }
        : { $or: dedupeOr }),
    })
      .sort({ createdAt: -1 })
      .populate('ownerId')
      .populate('sitterId')
      .populate('walkerId');

    if (duplicatePending) {
      return res.status(200).json({
        application: sanitizeApplication(duplicatePending),
        duplicatePrevented: true,
        message: 'A pending request already exists for this sitter and pet(s). No new notification was sent.',
      });
    }

    // Session v17.1 — validate postId if the client provided one. Accept a
    // plain 24-char ObjectId string; silently ignore garbage so we never
    // reject a legitimate application on a client-side bug.
    let normalizedPostId = null;
    if (typeof postId === 'string' && /^[a-fA-F0-9]{24}$/.test(postId.trim())) {
      normalizedPostId = postId.trim();
    }
    // v591 — audit du 26/09 : on pouvait candidater sur une annonce déjà
    // réservée ou terminée. Refus clair (l'app affiche le message d'erreur).
    if (normalizedPostId) {
      try {
        const target = await require('../models/Post').findById(normalizedPostId)
          .select('status reservedBy hidden').lean();
        // 27/12/2026 (SAM, contrôle de ZOE) — demande hors ligne (elle attend l'ouverture de l'app, ou la modération
        // l'a masquée) : personne ne peut y postuler.
        if (target && target.hidden === true) {
          return res.status(404).json({ error: 'This request is not available.', code: 'POST_UNAVAILABLE' });
        }
        if (target && (target.status === 'closed' || (target.reservedBy && target.reservedBy.bookingId))) {
          return res.status(409).json({
            error: 'This request has already been booked.',
            code: 'POST_UNAVAILABLE',
          });
        }
      } catch (_) { /* non bloquant */ }

      // 16/10/2026 (ADA, décision de Daniel : 200 km) — pas de candidature à plus
      // de APPLY_MAX_KM (défaut 200 km) de la demande. Mesuré : une garde à New
      // York avait reçu une candidature de Busan, Corée (11 000 km). Sans position connue d'un côté : on laisse
      // passer. Message dans la langue du candidat, code TOO_FAR.
      try {
        const dist = require('../utils/applicationDistance1610');
        const target = await require('../models/Post').findById(normalizedPostId).select('location').lean();
        if (target) {
          const check = await dist.checkApplicantDistance({ post: target, provider: sitter });
          if (!check.ok) {
            logger.info(`[createApplication] refusée : ${check.km} km > ${check.limitKm} km (post ${normalizedPostId}, ${providerRole} ${sitterId})`);
            return res.status(403).json({
              error: dist.tooFarMessage(dist.localeOf(sitter), check.km, check.limitKm),
              code: 'TOO_FAR',
              km: check.km,
              limitKm: check.limitKm,
            });
          }
        }
      } catch (e) {
        logger.warn(`[createApplication] distance non vérifiée : ${e?.message || e}`);
      }
    }

    // v587 (point 8) — le lieu choisi par le propriétaire dans son annonce
    // (chez moi / chez le gardien / récupérer chez moi / point de rendez-vous)
    // suit la candidature puis la réservation. Lu côté serveur : aucune app
    // installée n'a besoin de l'envoyer. Best-effort : jamais bloquant.
    const locationFromPost = {};
    let slotFromPost = null;
    let srcPost650 = null; // 30/11/2026 (build 650) — demande liée, pour ses jours locaux (startDay / endDay / dayOnly)
    if (normalizedPostId) {
      try {
        const Post = require('../models/Post');
        const srcPost = await Post.findById(normalizedPostId)
          .select('serviceLocation meetingPoint dayOnly startDay endDay startDate endDate')
          .lean();
        srcPost650 = srcPost;
        copyServiceLocation(srcPost, locationFromPost);
        // 30/11/2026 (ZOE, contrôle du build 650, vu à l'écran) — demande « jour seul » (dates à minuit UTC, sans heure :
        // parcours court de l'app, formulaire de la pub) : l'app du gardien déduisait un créneau de l'heure LOCALE de
        // minuit UTC (« 1:00 AM » à Paris, « 6:00 PM » à Dallas) et le propriétaire lisait « Créneau horaire 01:00 » sur
        // sa réservation. Aucune heure n'a été demandée : on écrit « All Day » (que toutes les apps savent traduire),
        // quelle que soit la version de l'app du gardien. L'empreinte anti-doublon garde le créneau reçu.
        if (srcPost && srcPost.dayOnly === true) slotFromPost = 'All Day';
      } catch (e) {
        logger.warn('[createApplication] lieu de l\'annonce illisible', e?.message || e);
      }
    }

    // 30/11/2026 (build 650) — JOUR du calendrier de la garde (au lieu du jour UTC de l'instant) : corps valide de
    // l'app 650 (serviceDay / endDay / dayOnly), sinon les jours de la demande, sinon (demande jour seul) le jour UTC
    // de ses dates, sinon '' ; `dayOnly` de la demande en priorité. Jour connu → serviceDate = minuit UTC de ce jour
    // (les apps 649 et le site lisent encore serviceDate). Rien de connu → serviceDate reçu, comme avant. L'empreinte
    // anti-doublon et le prix restent calculés sur les valeurs reçues.
    const sd650 = require('../utils/serviceDay650');
    const days650 = sd650.resolveServiceDays(
      body,
      { startDate: parsedStartDate, serviceDate: parsedDate, endDate: parsedEndDate },
      srcPost650,
    );
    const serviceDate650 = sd650.midnightOf(days650.serviceDay) || parsedDate;

    // 665 (Daniel, 14/12) — le prestataire postule avec SON prix (`proposedNet` = ce qu'il veut toucher). Prix refusé
    // (bornes, demande sans dates) → 4xx clair et aucune candidature créée. PROVIDER_PRICE_665=off → ignoré.
    const basePricing665 = {
      basePrice: pricingBreakdown.basePrice,
      pricingTier: tierPricing.pricingTier,
      appliedRate: tierPricing.appliedRate,
      totalHours: tierPricing.totalHours,
      totalDays: tierPricing.totalDays,
      addOns: pricingBreakdown.addOns || [],
      addOnsTotal: pricingBreakdown.addOnsTotal || 0,
      totalPrice: pricingBreakdown.totalPrice,
      commission: pricingBreakdown.commission,
      netPayout: pricingBreakdown.netPayout,
      commissionRate: pricingBreakdown.commissionRate,
      currency: pricingBreakdown.currency,
      ...(pricing620 ? { quantity: pricing620.quantity, unit: pricing620.unit, indicative: pricing620.indicative === true } : {}),
      ...(pricing620 && pricing620.stale === true ? { stale: true } : {}), // 2511 — « tarif à venir » (gardien sans tarif à la journée)
      ...(pricing620 && pricing620.weeklyApplied ? { weeklyApplied: true, weeklyRate: pricing620.weeklyRate, weeks: pricing620.weeks } : {}),
      ...(pricing620 && pricing620.ownerPrice661 === true ? { ownerPrice661: true } : {}), // 661 — prix fixé par le propriétaire
    };
    let own665 = null;
    const pp665 = require('../services/providerPrice665');
    if (body.proposedNet != null && body.proposedNet !== '' && pp665.enabled() && post620) {
      const built = pp665.build({ pricing: basePricing665, net: body.proposedNet, post: post620 });
      if (!built.ok) return res.status(built.status).json(built.body);
      if (!built.same) {
        own665 = built;
        if (pricing620) pricing620 = { ...pricing620, stale: false, indicative: false }; // il a donné son prix : plus « à venir »
      }
    }

    const application = await Application.create({
      // Session v16.3b - route to the correct provider field based on role.
      sitterId: providerRole === 'walker' ? null : sitterId,
      walkerId: providerRole === 'walker' ? sitterId : null,
      ownerId,
      postId: normalizedPostId,
      // 01/12 (build 651) : sans prénom reçu → prénoms des animaux de la demande (« Rex & Mia »), pour que
      // « Mes candidatures » et la cloche du propriétaire disent de quel animal il s'agit.
      petName: trimmedPetName
        || petNames651.slice(0, 3).join(petNames651.length === 2 ? ' & ' : ', ').slice(0, 80),
      petIds: uniquePetIds,
      description: trimmedDescription,
      serviceDate: serviceDate650,
      startDate: parsedStartDate,
      endDate: parsedEndDate,
      serviceDay: days650.serviceDay,
      endDay: days650.endDay,
      dayOnly: days650.dayOnly,
      timeSlot: slotFromPost || trimmedTimeSlot,
      postBody: trimmedDescription,
      serviceType,
      houseSittingVenue: normalizedHouseSittingVenue || null,
      ...locationFromPost,
      requestFingerprint,
      duration: durationNum,
      locationType: validLocationType,
      pricing: own665 ? own665.pricing : basePricing665,
      ...(own665 ? { providerPrice665: own665.block } : {}),
    });
    await application.populate(['ownerId', 'sitterId', 'walkerId']);

    // Session v18.4 — single notification path. Before v18.4 we were calling
    // createNotificationSafe directly AND sendNotification (which itself
    // calls createNotificationSafe internally), so each event produced TWO
    // in-app notifications — one with a hardcoded English body, one with
    // the locale-rendered body. We now rely on sendNotification alone: it
    // writes the in-app bell entry using the correct locale template AND
    // fires FCM + email.
    // 617 (ADA, 16/10 — §D.3) : « <Prénom du candidat> a répondu » / « N candidat(s)
    // sur ta demande · choisis et paie en 2 minutes ». N = candidatures en attente
    // sur la demande (1 au minimum). Gabarit `application_new_617`, type inchangé.
    let pendingCount617 = 1;
    try {
      if (application.postId) {
        pendingCount617 = await Application.countDocuments({
          postId: application.postId._id || application.postId, status: 'pending',
        });
      }
    } catch (_) { pendingCount617 = 1; }
    const text617 = require('../utils/applicationNewText617');
    const providerDoc617 = providerRole === 'walker' ? application.walkerId : application.sitterId;
    // 2610 (ZOE, décision de Daniel, proposition A de SAM) — candidature SUR UNE DEMANDE :
    // cloche + push inchangés ici, mais l'E-MAIL part par services/applicationEmail2610
    // (1re candidature tout de suite, les suivantes regroupées 1 fois par jour au plus).
    const appEmail2610 = require('../services/applicationEmail2610');
    const grouped2610 = !!application.postId && appEmail2610.enabled();
    const stale2511b = !!(pricing620 && pricing620.stale === true);
    sendNotification({
      userId: ownerId,
      role: 'owner',
      type: 'application_new',
      // 2511b — candidature en « tarif à venir » : le propriétaire ne peut pas encore choisir → gabarit qui le dit
      // (« Son tarif arrive… ») au lieu de « choisis et paie en 2 minutes ». Une candidature avec un prix : inchangé.
      templateType: text617.TEMPLATE,
      ...(stale2511b ? { templateType: text617.TEMPLATE_STALE } : {}),
      ...(grouped2610 ? { channels: { email: false } } : {}),
      data: {
        applicationId: application._id.toString(),
        providerRole: providerRole === 'walker' ? 'walker' : 'sitter',
        providerId: sitterId.toString(),
        // v602 (ZOE) — la demande concernée : l'app ouvre ses candidats.
        ...(application.postId ? { postId: String(application.postId._id || application.postId) } : {}),
        ...text617.applicationNewData617({ provider: providerDoc617, pendingCount: pendingCount617 }),
        // 620 — « 12 €/visite » (indicatif) ou « 72 € au total » (demande datée).
        ...text617.priceData620(application.pricing),
        ...(stale2511b ? { rateStale2511: '1' } : {}),
      },
      actor: {
        role: providerRole === 'walker' ? 'walker' : 'sitter',
        id: sitterId,
      },
    }).catch(() => {});
    if (grouped2610) appEmail2610.onApplicationCreated(application).catch(() => {});
    // 2511 — le gardien dont la candidature part en « tarif à venir » reçoit tout de suite la marche à suivre (9 langues).
    // 30/12 — le message nomme le tarif qui manque vraiment (jour, visite ou promenade) : utils/rateMissingTemplate3012.
    if (pricing620 && pricing620.stale === true) {
      sendNotification({
        userId: sitterId.toString(), role: providerRole === 'walker' ? 'walker' : 'sitter', type: 'application_service_changed', templateType: require('../utils/rateMissingTemplate3012').rateMissingTemplate({ providerRole, unit: unit2511b, tbd: tbd620 }), // ce type ouvre « Mes tarifs » dans l'app déjà installée
        data: { applicationId: application._id.toString(), ...(application.postId ? { postId: String(application.postId._id || application.postId) } : {}) },
      }).catch(() => {});
    }

    // v23.1 — push real-time event so the owner's "applications" list and
    // the multi-candidates banner refresh immediately (instead of waiting for
    // the periodic poll). Bug 17 / B12.
    try {
      const { emitToUser } = require('../sockets/emitter'); // 612 (ZOE) — '../sockets' n'exporte PAS emitToUser : l'émission échouait en silence depuis avril (mesuré : 0 événement reçu)
      emitToUser('owner', ownerId.toString(), 'application:new', {
        applicationId: application._id.toString(),
        postId: application.postId ? application.postId.toString() : null,
        providerRole: providerRole === 'walker' ? 'walker' : 'sitter',
      });
    } catch (e) {
      logger.warn(`[createApplication] socket emit failed: ${e.message}`);
    }

    // 655e — même champ sur la réponse de candidature (le propriétaire a pu retenir quelqu'un d'autre avant).
    const [created655e] = await require('../services/otherChosen655').addOtherChosen655([sanitizeApplication(application)]);
    res.status(201).json({ application: created655e });
  } catch (error) {
    logger.error('Create application error', error);
    if (error.name === 'CastError') {
      return res.status(400).json({ error: 'Invalid sitter or owner id.' });
    }
    if (error.message && (error.message.includes('hourlyRate') || error.message.includes('required for pricing'))) {
      return res.status(400).json({ error: error.message });
    }
    res.status(500).json({ error: 'Unable to send application. Please try again later.' });
  }
};

async function annotatePriceChecks(apps, ownerId) {
  const sanity = require('../utils/priceSanity3110');
  const Post = require('../models/Post');
  const Walker = require('../models/Walker');
  // seules les candidatures à total < 10 sont candidates au garde-fou : on ne charge que celles-là
  const suspects = apps.filter((a) => a && a.postId && a.pricing && (sanity.realTotalOf(a) || Infinity) < sanity.MIN_TOTAL);
  if (!suspects.length) return apps;
  const refId = (x) => (x && typeof x === 'object' ? String(x._id || x.id || '') : String(x || ''));
  const postIds = [...new Set(suspects.map((a) => String(a.postId)))];
  const sitterIds = [...new Set(suspects.map((a) => refId(a.sitterId)).filter(Boolean))];
  const walkerIds = [...new Set(suspects.map((a) => refId(a.walkerId)).filter(Boolean))];
  const fields = 'hourlyRate dailyRate weeklyRate monthlyRate visitRate visitDurationMinutes walkRates currency isTopSitter isTopWalker';
  const [posts, sitters, walkers, owner] = await Promise.all([
    Post.find({ _id: { $in: postIds } }).lean(),
    sitterIds.length ? Sitter.find({ _id: { $in: sitterIds } }).select(fields).lean() : [],
    walkerIds.length ? Walker.find({ _id: { $in: walkerIds } }).select(fields).lean() : [],
    ownerId ? Owner.findById(ownerId).select('appLocale language').lean() : null,
  ]);
  const postById = new Map(posts.map((p) => [String(p._id), p]));
  const provById = new Map([...sitters, ...walkers].map((d) => [String(d._id), d]));
  const label = sanity.priceToConfirmLabel(require('../utils/applicationCurrency1610').localeOf(owner || {}) || 'fr');
  return apps.map((a) => {
    if (!suspects.includes(a)) return a;
    const isWalker = !!refId(a.walkerId);
    const prov = provById.get(isWalker ? refId(a.walkerId) : refId(a.sitterId)) || null;
    const chk = sanity.checkApplication(a, postById.get(String(a.postId)), prov, isWalker ? 'walker' : 'sitter');
    if (!chk.toVerify) return a;
    return { ...a, pricing: { ...a.pricing, priceToConfirm: true, priceCheckReason: chk.reason, priceToConfirmLabel: label } };
  });
}

const listApplications = async (req, res) => {
  try {
    // Check if this is a "my" endpoint request (user authenticated)
    const userId = req.user?.id;
    const userRole = req.user?.role;
    
    const { ownerId, sitterId, status } = req.query;
    const filter = {};
    
    // If user is authenticated (from /my endpoint), filter by their role
    if (userId && userRole) {
      if (userRole === 'owner') {
        filter.ownerId = userId;
      } else if (userRole === 'sitter') {
        filter.sitterId = userId;
      } else if (userRole === 'walker') {
        // Session v16.3b - walker-owned applications live under walkerId.
        filter.walkerId = userId;
      }
    } else {
      // For regular /applications endpoint, require ownerId or sitterId
      if (!ownerId && !sitterId) {
        return res.status(400).json({ error: 'ownerId or sitterId is required.' });
      }
      if (ownerId) {
        filter.ownerId = ownerId;
      }
      if (sitterId) {
        filter.sitterId = sitterId;
      }
    }
    
    if (status) {
      filter.status = status;
    }

    // 657 — les questions qui ne dépendent que du lecteur (staff, abonnement, autres profils) partent pendant la
    // lecture des candidatures ; celles « par autre personne » dès que la liste est connue, pendant la suite.
    const rm657 = require('../utils/requestMemo657');
    if (userId && rm657.active657()) rm657.primePairs657(userId, []).catch(() => {});

    const found = await Application.find(filter)
      .sort({ createdAt: -1 })
      .populate('ownerId')
      .populate('sitterId')
      .populate('walkerId')
      .populate('bookingId');

    if (userId && rm657.active657() && found.length) {
      const ids657 = new Set();
      for (const a of found) [a.ownerId, a.sitterId, a.walkerId].forEach((r) => { const x = rm657.idStr(r); if (x) ids657.add(x); });
      rm657.primePairs657(userId, [...ids657]).catch(() => {});
    }

    // 3110 (ADA, bug vu par ZOE) — une candidature dont la demande a été supprimée (ou masquée,
    // ou fermée et restée `pending`) ne sort plus : l'app en faisait un bandeau « Nouvelle
    // candidature » fantôme et un compteur faux. Filtre à la lecture, rien n'est effacé
    // (utils/applicationsVisible3110.js).
    const applications = require('../utils/robot1912').hidePendingApplications(
      await filterVisibleApplications(found), userId);

    // 2910 (BOB, Daniel : « sa candidature est devant tout le monde ? ») — côté propriétaire,
    // les candidats au PawBoost actif passent en tête ; tri stable, donc du plus récent au
    // plus ancien dans chaque groupe, comme avant.
    const nowB = Date.now();
    const boosted = (a) => {
      const p = a.sitterId || a.walkerId;
      return p && p.boostExpiry && new Date(p.boostExpiry).getTime() > nowB ? 1 : 0;
    };
    const ordered = userRole === 'owner' ? applications.slice().sort((x, y) => boosted(y) - boosted(x)) : applications;

    // 27/12 (LEO pour SAM, Daniel : « Oui, sur le site ») — côté propriétaire, le dernier message de chaque candidat
    // (`providerMessage`, services/candMsg2712.js) est lu PENDANT la suite : lecture groupée, jamais bloquante, ne
    // rejette jamais. CAND_MSG_2712=off → champ absent.
    const candMsg2712 = userRole === 'owner' && userId ? require('../services/candMsg2712').read2712(ordered, userId) : null;

    // 3110 (FLO, alerte prix de BOB) — côté propriétaire, un total suspect est marqué
    // `pricing.priceToConfirm` (+ raison et libellé « prix à confirmer par le gardien ») ;
    // l'acceptation le refuse (409 PRICE_TO_CONFIRM). Aucun prix stocké n'est modifié.
    let out = ordered.map(sanitizeApplication);
    // 655 (point 5, BOB) — côté prestataire, le propriétaire en liste BLANCHE (prénom + initiale, photo, ville
    // floutée, note, identité vérifiée) : avant, nom de famille, statut, dernière connexion, compte staff… sortaient.
    if (userRole !== 'owner' && out.length) {
      const pp655 = require('../utils/postPrivacy655');
      out = out.map((a) => (a && a.owner ? { ...a, owner: pp655.applicationOwner655(a.owner) } : a));
    }
    // 06/12 (Daniel, ZOE, PAM) — côté prestataire, `distanceKm655` sur chaque candidature (la candidature porte
    // `postId`, pas d'objet demande) : distance PUBLIQUE entre la demande et SON profil, la même que celle de la
    // carte de candidat chez le propriétaire. Une lecture groupée des demandes.
    if ((userRole === 'sitter' || userRole === 'walker') && out.length) {
      try {
        const pd655 = require('../utils/pairDistance655');
        const rd655 = await pd655.readerDistanceFn(req);
        // 655 (« l'animal est essentiel dans l'annonce ») — la même lecture groupée des demandes sert aussi la fiche
        // des animaux : `pets[]`, `animalTypes`, `animalCount` à la racine de chaque candidature (AJOUTS ; une
        // lecture groupée des animaux, textes libres nettoyés — le prestataire n'est pas le propriétaire).
        const petCard655 = require('../utils/petCard655');
        const posts655 = await pd655.postDocsFor(out.map((a) => a && a.postId), 'location ownerId petIds petId animalTypes animalCount dateMode startDate endDate serviceLocation placeChosen667');
        const pets655 = petCard655.enabled() ? await petCard655.petsForPosts655([...posts655.values()]).catch(() => null) : null;
        out = out.map((a) => {
          if (!a) return a;
          const post = a.postId ? posts655.get(String(a.postId)) : null;
          const list655 = post && pets655 ? (pets655.get(String(post._id)) || []) : null;
          return {
            ...a,
            ...(rd655 ? { distanceKm655: post ? rd655(post) : null } : {}),
            // 677 — même couple que sur une demande : `serviceLocation` (recopié à la candidature) + `placeChosen667`.
            // true seulement si le propriétaire a choisi CE lieu-là : il a pu en changer depuis la candidature.
            placeChosen667: !!post && post.placeChosen667 === true && !!a.serviceLocation && post.serviceLocation === a.serviceLocation,
            // 665 — « Proposer mon prix » : possible ou non, et entre quelles bornes.
            providerPrice665View: require('../services/providerPrice665').providerView(a, post),
            ...(list655 ? {
              pets: list655.map((pet) => petCard655.petEntry655(pet, { owner: false })),
              ...petCard655.animalSummary655(post, list655),
            } : {}),
          };
        });
      } catch (e) {
        logger.warn(`[listApplications] distance 655 : ${e?.message || e}`);
      }
      // 655e (BOB, PAM) — `otherChosen655` : le propriétaire a retenu un AUTRE candidat de la même demande, sans
      // payer encore (aucun nom ni prix de l'autre ; aucun statut modifié). Deux lectures groupées pour la liste.
      out = await require('../services/otherChosen655').addOtherChosen655(out);
    }
    if (userRole === 'owner' && out.length) {
      // 667 — nombre d'animaux de la demande (modifiable tant que rien n'est payé), lu dans la demande elle-même.
      try {
        const posts667 = await require('../utils/pairDistance655').postDocsFor(out.map((a) => a && a.postId), 'animalCount animalTypes');
        out = out.map((a) => {
          const p667 = a && a.postId ? posts667.get(String(a.postId)) : null;
          return p667 ? { ...a, animalCount: Number(p667.animalCount) || 0, animalTypes: Array.isArray(p667.animalTypes) ? p667.animalTypes : [] } : a;
        });
      } catch (e) {
        logger.warn(`[listApplications] nombre d'animaux 667 : ${e?.message || e}`);
      }
      try {
        out = await annotatePriceChecks(out, req.user && req.user.id);
      } catch (e) {
        logger.warn(`[listApplications] garde-fou prix 3110 : ${e?.message || e}`);
      }
      // 2211 — « Proposer mon prix » : pour chaque candidature, le site sait s'il peut proposer et où
      // en est la dernière proposition (lecture pure, aucune requête). PRICE_OFFER_2211=off → canOffer faux.
      try {
        const offer2211 = require('../services/priceOffer2211');
        const now2211 = Date.now();
        // 663 — la vue dit aussi : candidat déjà choisi et pas encore payé (proposition toujours possible), paiement
        // commencé ou fait, créneau terminé, qui doit agir. PRICE_OFFER_663=off → vue du 11/12 (ownerView seul).
        out = await offer2211.ownerViews663(out, { ownerId: req.user && req.user.id, now: now2211 });
      } catch (e) {
        logger.warn(`[listApplications] proposition de prix 2211 : ${e?.message || e}`);
      }
      // 2211 — « Réserver, payer plus tard » : le site sait s'il peut montrer le bouton (PAY_LATER_2211=off,
      // service dans moins de 6 h, déjà libérée une fois → non) et où en est la réservation (à payer avant
      // l'échéance, payée, libérée). Une requête pour toute la liste.
      try {
        const later2211 = require('../services/payLater2211');
        const ctx2211 = { now: new Date(), releasedIds: await later2211.releasedApplicationIds(out.filter(Boolean).map((a) => a.id)) };
        out = out.map((a) => (a ? { ...a, payLater2211View: later2211.ownerView(a, ctx2211) } : a));
      } catch (e) {
        logger.warn(`[listApplications] payer plus tard 2211 : ${e?.message || e}`);
      }
      // 655 — P2 vie privée : carte de candidat (position floutée comme la fiche publique,
      // liste blanche des champs, + distanceKm655 calculée sur le point affiché — ZOE 05/12).
      // Pas de try/catch silencieux : en cas d'erreur, 500 plutôt qu'une position exacte.
      out = await require('../services/ownerCandidateView655').applyOwnerView(out, ordered);
      // 27/12 — `providerMessage` posé en dernier (champ de la candidature, hors de la carte en liste blanche).
      if (candMsg2712) out = require('../services/candMsg2712').attach2712(out, await candMsg2712);
    }
    res.json({ applications: out });
  } catch (error) {
    logger.error('Fetch applications error', error);
    res.status(500).json({ error: 'Unable to fetch applications. Please try again later.' });
  }
};

const respondToApplication = async (req, res) => {
  try {
    const ownerId = req.user?.id;
    const { id } = req.params;
    const { action } = req.body || {};
    // 2211 — « Réserver, payer plus tard » : option de l'acceptation. Absente (apps installées) = rien ne change.
    const wantsPayLater = !!req.body && (req.body.payLater === true || req.body.payLater === 'true');

    if (!ownerId) {
      return res.status(403).json({ error: 'Owner context missing.' });
    }

    const normalizedAction = typeof action === 'string' ? action.toLowerCase().trim() : '';

    if (!['accept', 'reject'].includes(normalizedAction)) {
      return res.status(400).json({ error: 'Invalid action. Expected "accept" or "reject".' });
    }

    const application = await Application.findById(id).populate('ownerId').populate('sitterId').populate('walkerId');
    if (!application) {
      return res.status(404).json({ error: 'Application not found.' });
    }

    if (application.ownerId._id.toString() !== ownerId) {
      return res.status(403).json({ error: 'You do not have permission to update this application.' });
    }

    if (application.status !== 'pending') {
      return res.status(409).json({ error: `Application already ${application.status}.` });
    }

    // Session v17.1 — walker-aware. The legacy code assumed every Application
    // targets a sitter (sitterId non-null). For walker applications (walkerId
    // set, sitterId null) it crashed at `application.sitterId._id` with a
    // TypeError caught by the 500 handler → "Unable to update application".
    // We resolve the provider side once and use the right fields throughout.
    const isWalkerApp = !!application.walkerId;
    const providerRole = isWalkerApp ? 'walker' : 'sitter';
    const providerDoc = isWalkerApp ? application.walkerId : application.sitterId;
    const providerRefId = providerDoc?._id
      ? providerDoc._id.toString()
      : (providerDoc ? providerDoc.toString() : null);
    if (!providerRefId) {
      return res.status(400).json({
        error: 'Application is missing both sitterId and walkerId — refusing to proceed.',
      });
    }

    if (normalizedAction === 'accept') {
      // 29/12/2026 (contrôle de ZOE, C5) — demande MASQUÉE (modération, compte bloqué), demande SUPPRIMÉE ou candidature
      // archivée : pas de choix, donc ni réservation ni paiement. C'est la règle de la liste du propriétaire, qui ne
      // montre déjà plus ces candidatures (utils/applicationsVisible3110). Refuser une candidature reste permis.
      // Une candidature sans demande (demande directe) n'est pas concernée. Rien n'est écrit.
      {
        let offline2912 = !!application.archivedAt;
        if (!offline2912 && application.postId) {
          const link2912 = require('../utils/hiddenLink2912');
          const p2912 = await require('../models/Post').findById(application.postId).select(`hidden status ${link2912.FINISHED_FIELDS_676}`).lean();
          offline2912 = !p2912 || p2912.hidden === true || p2912.status === 'closed' // 676 — close (« Non, j'ai trouvé », terminée)
            || link2912.finishedStay676(p2912); // 676 — garde FINIE ; une garde commencée reste choisissable
        }
        if (offline2912) {
          logger.info(`[respondToApplication] acceptation refusée : demande plus en ligne (candidature ${id})`);
          return res.status(409).json({
            error: require('../utils/hiddenLink2912').requestOfflineMessage2912(require('../utils/applicationCurrency1610').localeOf(application.ownerId)),
            code: 'REQUEST_OFFLINE',
            postId: application.postId ? String(application.postId) : null,
          });
        }
      }
      // 620 (ZOE, 24/10 — ordre de Daniel) — pas d'acceptation tant que la demande n'a
      // pas ses dates : la candidature est indicative (tarif unitaire seul), le prix
      // réel n'existe pas encore. Le propriétaire pose ses dates (PATCH /posts/:id),
      // les candidatures sont recalculées, puis il choisit.
      try {
        const engine620 = require('../utils/pricingEngine620');
        let tbd = !!(application.pricing && application.pricing.indicative === true);
        if (application.postId) {
          // 2610 — la DEMANDE fait foi : une candidature « tarif à venir » sur une demande datée
          // n'est pas un problème de dates (le prix est recontrôlé plus bas).
          const p = await require('../models/Post').findById(application.postId)
            .select('dateMode startDate endDate').lean();
          if (p) tbd = engine620.effectiveDateMode(p) === 'tbd';
        }
        if (tbd) {
          const rp = require('../services/applicationRepricing620');
          const loc = require('../utils/applicationCurrency1610').localeOf(application.ownerId);
          logger.info(`[respondToApplication] acceptation refusée : dates à prévoir (candidature ${id})`);
          return res.status(409).json({
            error: rp.datesRequiredMessage(loc),
            code: 'DATES_REQUIRED',
            postId: application.postId ? String(application.postId) : null,
          });
        }
      } catch (e) {
        if (e && e.status === 409) throw e;
        logger.warn(`[respondToApplication] contrôle dates 620 : ${e?.message || e}`);
      }
      // 16/10/2026 (ADA, décision BOB, mesure FLO) — couvre les candidatures
      // déjà en attente : devise du prestataire ≠ devise du propriétaire → le
      // prix stocké est faux (aucune conversion), on refuse l'acceptation.
      // 667 — règle unique d'abord : une candidature chiffrée dans la devise de la garde est acceptée, même si le
      // compte du propriétaire est dans une autre devise. Sinon le contrôle du 16/10, à l'identique : une candidature
      // déjà en attente n'est jamais re-chiffrée ni bloquée par la nouvelle règle.
      let okByRule667 = false;
      try {
        const rule667 = require('../utils/serviceCurrency667');
        if (rule667.enabled()) {
          const p667 = application.postId ? await require('../models/Post').findById(application.postId).select('location').lean() : null;
          const d667 = await rule667.decide({ place: p667 && p667.location, owner: application.ownerId, provider: providerDoc, side: 'owner' });
          okByRule667 = d667.ok && String((application.pricing && application.pricing.currency) || '').toUpperCase() === d667.currency;
        }
      } catch (e) {
        logger.warn(`[respondToApplication] règle de devise 667 : ${e?.message || e}`);
      }
      if (!okByRule667) try {
        const cur = require('../utils/applicationCurrency1610');
        const check = await cur.checkCurrencies(application.ownerId, providerDoc);
        if (!check.ok) {
          logger.info(`[respondToApplication] acceptation refusée : devise ${check.providerCurrency} ≠ ${check.ownerCurrency} (candidature ${id})`);
          return res.status(409).json({
            error: cur.mismatchMessageForOwner(cur.localeOf(application.ownerId), check.ownerCurrency, check.providerCurrency),
            code: 'CURRENCY_MISMATCH',
            ownerCurrency: check.ownerCurrency,
            providerCurrency: check.providerCurrency,
          });
        }
        // 0412 (A7) — devise du propriétaire DÉDUITE de son pays : le choix n'est permis que si la candidature a
        // bien été chiffrée dans cette devise. Une candidature plus ancienne, chiffrée dans sa devise stockée
        // (ex. « 40 EUR » avec un tarif de 40 USD), reste refusée comme avant : pas de réservation à un prix faux.
        const pricedIn0412 = String((application.pricing && application.pricing.currency) || '').toUpperCase();
        if (check.ownerInferred && pricedIn0412 && pricedIn0412 !== check.ownerCurrency) {
          logger.info(`[respondToApplication] acceptation refusée : candidature chiffrée en ${pricedIn0412}, prestataire en ${check.providerCurrency} (candidature ${id})`);
          return res.status(409).json({
            error: cur.mismatchMessageForOwner(cur.localeOf(application.ownerId), pricedIn0412, check.providerCurrency),
            code: 'CURRENCY_MISMATCH',
            ownerCurrency: pricedIn0412,
            providerCurrency: check.providerCurrency,
          });
        }
      } catch (e) {
        logger.warn(`[respondToApplication] devise non vérifiée : ${e?.message || e}`);
      }
      // 2610 (ZOE, ordre de Daniel du 26/10) — FILET : au moment du choix, le prix d'une
      // candidature sur une demande datée est recontrôlé par le moteur unique. Un prix stocké
      // faux (ancien calcul horaire : 2,70 € pour 18 €/jour, 8 064 € pour 12 €/balade) est
      // remplacé AVANT de créer la réservation : jamais une réservation à un prix incohérent.
      if (application.postId && !application.bookingId) {
        try {
          const engine620 = require('../utils/pricingEngine620');
          const rp = require('../services/applicationRepricing620');
          const p620 = await require('../models/Post').findById(application.postId).lean();
          // 2211 — un prix NÉGOCIÉ (proposé par le propriétaire, accepté par le prestataire) et toujours
          // valable pour cette demande (mêmes dates, même service, total = montant accepté) n'est PAS
          // remplacé par le prix du moteur. S'il n'est plus valable (la demande a changé), il est annulé
          // ici et le filet ci-dessous recalcule comme pour toute candidature.
          const neg2211 = p620 ? require('../services/priceOffer2211').guardNegotiated(application, p620) : 'none';
          if (neg2211 === 'keep') {
            logger.info(`[respondToApplication] prix négocié 2211 respecté (candidature ${id}) : ${application.pricing && application.pricing.totalPrice}`);
          } else if (p620 && engine620.effectiveDateMode(p620) !== 'tbd') {
            const PM = isWalkerApp ? require('../models/Walker') : Sitter;
            const prov = await PM.findById(providerRefId)
              .select('hourlyRate dailyRate weeklyRate monthlyRate visitRate visitDurationMinutes walkRates currency isTopSitter isTopWalker').lean();
            const priced = prov ? rp.priceApplication({ application, post: p620, provider: prov, providerRole }) : null;
            const cur620 = application.pricing || {};
            if (priced && (Math.abs((Number(cur620.totalPrice) || 0) - priced.totalPrice) > 0.011 || cur620.indicative === true || cur620.stale === true)) {
              logger.info(`[respondToApplication] prix recalculé avant réservation (candidature ${id}) : ${cur620.totalPrice} → ${priced.totalPrice}`);
              application.pricing = { ...priced, stale: false };
              if (!application.timeSlot) application.timeSlot = 'flexible';
              // 30/11/2026 (build 650) — candidature sans date : jours de la demande recopiés avec ses instants ;
              // serviceDate = minuit UTC du jour local quand il est connu (utils/serviceDay650).
              if (!application.serviceDate) {
                const sd650 = require('../utils/serviceDay650');
                const d650 = sd650.postDays(p620);
                application.serviceDate = sd650.midnightOf(d650.startDay) || p620.startDate || application.serviceDate;
                if (!application.serviceDay) {
                  application.serviceDay = d650.startDay;
                  application.endDay = d650.endDay;
                  application.dayOnly = d650.dayOnly;
                }
              }
              if (!application.startDate) application.startDate = p620.startDate || application.startDate;
              if (!application.endDate) application.endDate = p620.endDate || application.endDate;
            }
          }
        } catch (e) {
          logger.warn(`[respondToApplication] contrôle prix 2610 : ${e?.message || e}`);
        }
      }
      // 2810 (ZOE, ordre de BOB — demandes de visites de Lili, Marine, Svitlana) — après le filet,
      // une candidature encore « tarif à venir » (le prestataire n'a toujours pas de tarif pour ce
      // service, ex. aucun tarif par visite) ne peut pas devenir une réservation : 409 clair dans la
      // langue du propriétaire au lieu de l'ancien 400 technique en anglais. Rien n'est écrit.
      if (!application.bookingId && application.pricing && application.pricing.stale === true) {
        const rp = require('../services/applicationRepricing620');
        const loc = require('../utils/applicationCurrency1610').localeOf(application.ownerId);
        const unit = application.pricing.unit || 'day';
        logger.info(`[respondToApplication] acceptation refusée : tarif à venir (candidature ${id})`);
        return res.status(409).json({
          error: rp.ratePendingMessage(loc, providerDoc && (providerDoc.firstName || providerDoc.name), unit),
          code: 'RATE_PENDING',
          unit,
          postId: application.postId ? String(application.postId) : null,
        });
      }
      // 3110 (FLO, alerte prix de BOB du 31/10 + décision du soir) — GARDE-FOU : un total < 10 sur au
      // moins 2 jours ET différent du prix au tarif ACTUEL du gardien (prix périmé) n'est PAS payable.
      // Un vrai tarif de gardien, même bas, n'est jamais bloqué. Rien n'est écrit : 409
      // PRICE_TO_CONFIRM, « prix à confirmer par le gardien » dans la langue du propriétaire.
      if (!application.bookingId && application.postId) {
        try {
          const sanity = require('../utils/priceSanity3110');
          const pS = await require('../models/Post').findById(application.postId).lean();
          const PMs = isWalkerApp ? require('../models/Walker') : Sitter;
          const provS = pS ? await PMs.findById(providerRefId).select('hourlyRate dailyRate weeklyRate monthlyRate visitRate visitDurationMinutes walkRates currency isTopSitter isTopWalker').lean() : null;
          const chk = pS ? sanity.checkApplication(application, pS, provS, providerRole) : { toVerify: false };
          if (chk.toVerify) {
            const loc = require('../utils/applicationCurrency1610').localeOf(application.ownerId);
            logger.info(`[respondToApplication] acceptation refusée : prix à confirmer (${chk.reason}) candidature ${id} total ${application.pricing && application.pricing.totalPrice}`);
            return res.status(409).json({
              error: sanity.priceToConfirmMessage(loc),
              code: 'PRICE_TO_CONFIRM',
              reason: chk.reason,
              postId: String(application.postId),
            });
          }
        } catch (e) {
          logger.warn(`[respondToApplication] garde-fou prix 3110 : ${e?.message || e}`);
        }
      }
      // 1011 (BOB, constat ZOE) — les autres candidats restent en attente jusqu'au paiement ;
      // si la demande a déjà un gardien PAYÉ, on ne choisit plus personne d'autre.
      const siblings1011 = require('../services/siblings1011');
      if (siblings1011.enabled()) {
        try {
          if (await siblings1011.hasPaidChoice(application)) {
            return res.status(409).json({ error: 'This request is already paid.', code: 'ALREADY_PAID' });
          }
        } catch (e) {
          logger.warn(`[respondToApplication] contrôle « déjà payé » 1011 : ${e?.message || e}`);
        }
      }
      // 2211 — « payer plus tard » : contrôlé ici, après tous les contrôles de l'acceptation et AVANT toute
      // écriture (interrupteur, début du service dans moins de 6 h, déjà libérée une fois). Refus = rien n'est écrit.
      let payLater2211 = null;
      if (wantsPayLater) {
        const chk2211 = await require('../services/payLater2211').checkAccept(application, new Date());
        if (!chk2211.ok) {
          logger.info(`[respondToApplication] payer plus tard refusé (${chk2211.code}) candidature ${id}`);
          return res.status(chk2211.status).json({ error: chk2211.error, code: chk2211.code });
        }
        payLater2211 = chk2211;
      }
      application.status = 'accepted';

      // Move accepted application into booking flow so owner can pay.
      let booking = null;
      if (application.bookingId) {
        booking = await Booking.findById(application.bookingId)
          .populate('ownerId')
          .populate('sitterId')
          .populate('walkerId')
          .populate('petIds');
      }

      if (!booking) {
        if (!Array.isArray(application.petIds) || application.petIds.length === 0) {
          return res.status(400).json({
            error: 'Application is missing petIds required to create booking.',
          });
        }
        if (!application.serviceDate || !application.timeSlot || !application.serviceType) {
          return res.status(400).json({
            error: 'Application is missing required booking fields (serviceDate, timeSlot, serviceType).',
          });
        }
        if (!application.pricing || typeof application.pricing.totalPrice !== 'number' || application.pricing.totalPrice <= 0) {
          return res.status(400).json({
            error: 'Application is missing valid pricing required to create booking.',
          });
        }

        // 677 (D7) — LA DEMANDE FAIT FOI : lieu relu à cet instant ; celui de la candidature seulement si la demande a disparu.
        try {
          const now677 = application.postId
            ? await require('../models/Post').findById(application.postId).select('serviceLocation meetingPoint houseSittingVenue').lean() : null;
          if (now677) {
            copyServiceLocation(now677, application);
            if (application.serviceType === 'house_sitting' && now677.houseSittingVenue) application.houseSittingVenue = now677.houseSittingVenue;
          }
        } catch (e) {
          logger.warn(`[respondToApplication] lieu de la demande illisible, celui de la candidature est gardé : ${e?.message || e}`);
        }

        booking = await Booking.create({
          ownerId: application.ownerId._id,
          // Session v17.1 — write the correct provider side (XOR enforced by
          // the Booking schema's pre-validate hook).
          sitterId: isWalkerApp ? null : providerRefId,
          walkerId: isWalkerApp ? providerRefId : null,
          petIds: application.petIds,
          description: application.description || '',
          date: application.startDate instanceof Date
            ? application.startDate.toISOString()
            : application.serviceDate instanceof Date
              ? application.serviceDate.toISOString()
              : String(application.serviceDate),
          startDate: application.startDate instanceof Date ? application.startDate.toISOString() : null,
          endDate: application.endDate instanceof Date ? application.endDate.toISOString() : null,
          timeSlot: application.timeSlot || '',
          // 30/11/2026 (build 650) — jour du calendrier recopié de la candidature ('' / null = inconnu, comme avant).
          serviceDay: application.serviceDay || '',
          endDay: application.endDay || '',
          dayOnly: typeof application.dayOnly === 'boolean' ? application.dayOnly : null,
          // 661 — fuseau du lieu du service, pour un rendez-vous « dans la journée » (7 h – 22 h heure locale).
          timeZone661: await (async () => {
            try {
              if (application.dayOnly !== true) return '';
              const Post661 = require('../models/Post');
              const post661 = application.postId ? await Post661.findById(application.postId).select('location').lean() : null;
              const tz = require('../services/applicationReminder615').ownerTimeZone(post661, application.ownerId);
              return require('../utils/rdvDay661').validTz(tz);
            } catch (_) { return ''; }
          })(),
          serviceType: application.serviceType,
          houseSittingVenue: application.houseSittingVenue || null,
          // v587 (point 8) — lieu du service recopié de la candidature.
          ...copyServiceLocation(application, {}),
          duration: application.duration || null,
          locationType: application.locationType || LOCATION_TYPES.STANDARD,
          pricing: {
            basePrice: application.pricing.basePrice,
            pricingTier: application.pricing.pricingTier || 'hourly',
            appliedRate: application.pricing.appliedRate || 0,
            totalHours: application.pricing.totalHours || 0,
            totalDays: application.pricing.totalDays || 0,
            addOns: Array.isArray(application.pricing.addOns) ? application.pricing.addOns : [],
            addOnsTotal: application.pricing.addOnsTotal || 0,
            totalPrice: application.pricing.totalPrice,
            commission: application.pricing.commission,
            netPayout: application.pricing.netPayout,
            commissionRate: application.pricing.commissionRate || 0.2,
            currency: application.pricing.currency || DEFAULT_CURRENCY,
          },
          status: 'agreed',
          agreedAt: new Date(),
          // 2211 — choisi sans carte : à payer avant l'échéance, sinon libérée (services/payLater2211).
          ...(payLater2211 ? { payLater2211: require('../services/payLater2211').block(payLater2211, application) } : {}),
        });
      } else if (payLater2211 && !(booking.payLater2211 && booking.payLater2211.at)) {
        booking.payLater2211 = require('../services/payLater2211').block(payLater2211, application);
        await booking.save();
      }

      application.bookingId = booking._id;
      await application.save();
      await application.populate(['ownerId', 'sitterId', 'walkerId', 'bookingId']);
      await booking.populate('ownerId');
      await booking.populate('sitterId');
      await booking.populate('walkerId');
      await booking.populate('petIds');

      // Session v17.1 — mark the source Post as reserved so the feed shows
      // the "Réservé" / "Reserved" badge and the card button flips to a
      // non-actionable state on other providers' feeds. Uses
      // application.postId (added in v17.1). Best-effort: if Post.update
      // fails (e.g. applications without a postId because they were created
      // pre-v17.1), the rest of the flow still succeeds.
      if (application.postId) {
        try {
          const Post = require('../models/Post');
          await Post.updateOne(
            { _id: application.postId },
            {
              $set: {
                reservedBy: {
                  bookingId: booking._id,
                  providerRole,
                  providerId: providerRefId,
                  providerName: providerDoc?.name || '',
                  reservedAt: new Date(),
                },
              },
            },
          );
        } catch (reserveErr) {
          logger.warn(
            '[respondToApplication] failed to flag Post as reserved',
            reserveErr?.message || reserveErr,
          );
        }
      }

      // v18.4 — single path via sendNotification (writes bell entry +
      // FCM push + email using the correct locale template). No more
      // double-entry.
      sendNotification({
        userId: providerRefId,
        role: providerRole,
        type: 'application_accepted',
        data: {
          applicationId: application._id.toString(),
          bookingId: booking._id.toString(),
          providerRole,
          // 2211 — « en attente de paiement (sous N h) » : même type, autre gabarit (les apps installées l'ouvrent pareil).
          ...(payLater2211 ? { hours: require('../services/payLater2211').holdHours(payLater2211.holdMs), payLater2211: true } : {}),
        },
        actor: { role: 'owner', id: ownerId },
        ...(payLater2211 ? { templateType: require('../services/payLater2211').TEMPLATES.providerChosen } : {}),
      }).catch(() => {});

      // v23.1 — B5 : auto-reject all other pending applications targeting the
      // same postId, and notify each affected sitter/walker that the mission
      // was assigned to someone else. Best-effort — failures are logged but
      // do not roll back the accept.
      try {
        if (siblings1011.enabled()) {
          // 1011 — rien n'est fermé au choix. Seul un ANCIEN choix non payé est libéré.
          await siblings1011.releasePreviousChoices(application, { ownerId, notify: sendNotification });
        } else if (application.postId) {
          const otherApps = await Application.find({
            postId: application.postId,
            _id: { $ne: application._id },
            status: 'pending',
          });
          if (otherApps.length > 0) {
            await Application.updateMany(
              {
                postId: application.postId,
                _id: { $ne: application._id },
                status: 'pending',
              },
              {
                $set: {
                  status: 'rejected',
                  autoRejectedBecauseAnotherAccepted: true,
                  rejectedAt: new Date(),
                },
              },
            );
            for (const otherApp of otherApps) {
              const otherRole = otherApp.walkerId ? 'walker' : 'sitter';
              const otherId = otherApp.walkerId
                ? otherApp.walkerId.toString()
                : (otherApp.sitterId ? otherApp.sitterId.toString() : null);
              if (otherId) {
                sendNotification({
                  userId: otherId,
                  role: otherRole,
                  type: 'application_rejected_other_accepted',
                  data: {
                    applicationId: otherApp._id.toString(),
                    postId: application.postId.toString(),
                    providerRole: otherRole,
                  },
                  actor: { role: 'owner', id: ownerId },
                }).catch(() => {});
              }
            }
            logger.info(
              `[respondToApplication] auto-rejected ${otherApps.length} other application(s) for post ${application.postId}`,
            );
          }
        }
      } catch (autoRejectErr) {
        logger.warn(
          `[respondToApplication] auto-reject of siblings failed: ${autoRejectErr?.message || autoRejectErr}`,
        );
      }

      // Session v17.1 — Conversation model is sitter-only (sitterId required
      // + unique index). Create the conversation only for sitter applications
      // so we don't crash on walker accept. Walker conversations will land in
      // a future session once the Conversation schema supports walkerId too.
      let conversation = null;
      if (!isWalkerApp) {
        conversation = await Conversation.findOne({
          ownerId: application.ownerId._id,
          sitterId: providerRefId,
        })
          .populate('ownerId')
          .populate('sitterId');

        if (!conversation) {
          conversation = await Conversation.create({
            ownerId: application.ownerId._id,
            sitterId: providerRefId,
            ownerUnreadCount: 0,
            sitterUnreadCount: 0,
          });
          await conversation.populate(['ownerId', 'sitterId']);
        } else {
          conversation.lastMessageAt = new Date();
          conversation.ownerUnreadCount = conversation.ownerUnreadCount || 0;
          conversation.sitterUnreadCount = conversation.sitterUnreadCount || 0;
          await conversation.save();
          await conversation.populate(['ownerId', 'sitterId']);
        }
      }

      // ── UX simplification (Sprint payment-flow) ────────────────────────────
      // The booking is already in 'agreed' state, so we can immediately prepare
      // a Stripe PaymentIntent for the owner. The Flutter client will use the
      // returned clientSecret to open Stripe PaymentSheet directly, without
      // detouring through the "Reservations" tab.
      // Best-effort: if the provider has no active Stripe Connect account (or
      // any other error), we swallow it and return payment:{error} — the UI
      // will still navigate to the PaymentPage and surface a retry.
      let payment = null;
      // 2211 — « payer plus tard » : AUCUNE intention de paiement maintenant ; elle est créée quand le
      // propriétaire appuie sur « Payer maintenant » (POST /bookings/:id/create-payment-intent).
      if (!payLater2211) {
        try {
          payment = await _prepareOwnerPaymentForAgreedBooking(booking, ownerId, {});
        } catch (payErr) {
          logger.warn('[respondToApplication] auto PaymentIntent creation failed, owner will need to retry later', payErr?.message || payErr);
          payment = { error: payErr?.message || 'payment_unavailable' };
        }
      }

      // 655 — P2 : même carte de candidat que GET /applications/my (position floutée, liste blanche).
      const [accepted655] = await require('../services/ownerCandidateView655')
        .applyOwnerView([sanitizeApplication(application)], [application]);
      res.json({
        application: accepted655,
        booking: sanitizeBooking(booking),
        conversation: conversation ? sanitizeConversation(conversation) : null,
        payment, // { clientSecret, paymentIntentId, ... } | { error } | null
        ...(payLater2211 ? { payLater2211: { at: payLater2211.at.toISOString(), deadline: payLater2211.deadline.toISOString(), holdHours: require('../services/payLater2211').holdHours(payLater2211.holdMs) } } : {}),
      });
    } else {
      application.status = 'rejected';
      await application.save();
      await application.populate(['ownerId', 'sitterId', 'walkerId']);

      // v18.4 — single path via sendNotification.
      sendNotification({
        userId: providerRefId,
        role: providerRole,
        type: 'application_rejected',
        data: {
          applicationId: application._id.toString(),
          providerRole,
          // v602 (ZOE) — le tap ouvre la demande refusée, plus la liste.
          ...(application.postId ? { postId: String(application.postId._id || application.postId) } : {}),
        },
        actor: { role: 'owner', id: ownerId },
      }).catch(() => {});

      // 655 — P2 : même carte de candidat que GET /applications/my (position floutée, liste blanche).
      const [rejected655] = await require('../services/ownerCandidateView655')
        .applyOwnerView([sanitizeApplication(application)], [application]);
      res.json({ application: rejected655 });
    }
  } catch (error) {
    logger.error('Respond to application error', error);
    if (error.name === 'CastError') {
      return res.status(400).json({ error: 'Invalid application id.' });
    }
    res.status(500).json({ error: 'Unable to update application. Please try again later.' });
  }
};

/**
 * 2211 — « Proposer mon prix » : POST /applications/:id/price-offer { amount }.
 * Toute la règle est dans services/priceOffer2211.createOffer (appartenance, état, bornes, limites).
 */
const proposePrice2211 = async (req, res) => {
  try {
    const out = await require('../services/priceOffer2211').createOffer({
      applicationId: req.params.id,
      ownerId: req.user?.id,
      amount: req.body ? req.body.amount : undefined,
    });
    return res.status(out.status).json(out.body);
  } catch (error) {
    logger.error('Price offer error', error);
    if (error.name === 'CastError') return res.status(400).json({ error: 'Invalid application id.' });
    return res.status(500).json({ error: 'Unable to send the offer. Please try again later.' });
  }
};

/** 665 — le gardien / promeneur propose SON prix : POST /applications/:id/my-price { net } (services/providerPrice665). */
const proposeMyPrice665 = async (req, res) => {
  try {
    const out = await require('../services/providerPrice665').propose({ applicationId: req.params.id, providerId: req.user?.id, net: req.body ? req.body.net : undefined });
    return res.status(out.status).json(out.ok ? { ok: true, ...out.body } : out.body);
  } catch (error) {
    logger.error('Provider price error', error);
    return res.status(500).json({ error: 'Unable to send your price. Please try again later.' });
  }
};

/**
 * 651 (PAM, ordre de Daniel du 01/12 « build 651 » — défaut vu par ZOE le 30/11) : le GARDIEN / PROMENEUR
 * répond DANS L'APP à la proposition de prix du propriétaire. Avant, seul le lien signé de l'e-mail
 * le permettait (routes/priceOffer2211) ; l'app ne peut pas fabriquer ce jeton.
 *   POST /applications/:id/price-offer/answer { answer: 'accept' | 'decline' }
 * Même règle que le lien de l'e-mail (services/priceOffer2211.respond, inchangé) : SA candidature
 * seulement, la dernière proposition en attente, idempotent, expirée = 410. Rien d'autre n'est écrit.
 * 29/12/2026 (contrôle de ZOE, L6) — demande masquée ou supprimée, sans réservation qui tient : la réponse reste la
 * même (ok, answer, already) mais `view` (montant proposé, net, prix actuel) vaut null, comme par le lien de l'e-mail
 * qui n'affiche plus rien. Règle : utils/hiddenLink2912.maskedForCandidate2912, lue APRÈS la réponse.
 */
const answerPriceOffer651 = async (req, res) => {
  try {
    const answer = String((req.body && req.body.answer) || '').trim().toLowerCase();
    if (answer !== 'accept' && answer !== 'decline') {
      return res.status(400).json({ error: 'answer must be accept or decline.', code: 'BAD_ANSWER' });
    }
    const providerId = String(req.user?.id || '');
    const found = await Application.findById(req.params.id).select('sitterId walkerId priceOffer2211').lean();
    if (!found) return res.status(404).json({ error: 'Application not found.', code: 'NOT_FOUND' });
    if (String(found.walkerId || found.sitterId || '') !== providerId) {
      return res.status(403).json({ error: 'You can only answer offers on your own applications.', code: 'NOT_YOURS' });
    }
    const offers = found.priceOffer2211 && Array.isArray(found.priceOffer2211.offers) ? found.priceOffer2211.offers : [];
    if (!offers.length) return res.status(404).json({ error: 'No price offer on this application.', code: 'NO_OFFER' });
    let index = offers.length - 1;
    for (let i = offers.length - 1; i >= 0; i -= 1) {
      if (offers[i] && offers[i].status === 'pending') { index = i; break; }
    }
    const out = await require('../services/priceOffer2211').respond({ applicationId: found._id, providerId, index, answer });
    if (out.ok) {
      // 2912 (L6) — la réservation est relue APRÈS la réponse (elle vient peut-être de changer) ; lecture en panne = masqué.
      let masked2912 = true;
      try {
        const now2912 = await Application.findById(found._id).select('postId bookingId').lean();
        const post2912 = now2912 && now2912.postId ? await require('../models/Post').findById(now2912.postId).select('hidden').lean() : null;
        masked2912 = await require('../utils/hiddenLink2912').maskedForCandidate2912({ app: now2912, post: post2912 });
      } catch (e) {
        logger.warn(`[answerPriceOffer651] demande illisible, montants non rendus : ${e && e.message ? e.message : e}`);
      }
      return res.json({ ok: true, answer: out.answer, already: out.already === true, view: masked2912 ? null : (out.view || null) });
    }
    const map = {
      expired: [410, 'OFFER_EXPIRED'], answered: [409, 'OFFER_ANSWERED'], gone: [409, 'OFFER_GONE'], invalid: [403, 'NOT_YOURS'],
      // 663 — candidat déjà choisi : un paiement est en cours (rien ne change, réessayer), ou c'est déjà payé.
      payment_in_progress: [409, 'OFFER_PAYMENT_IN_PROGRESS'], paid: [409, 'OFFER_ALREADY_PAID'],
    };
    const [status, code] = map[out.reason] || [409, 'OFFER_GONE'];
    return res.status(status).json({ error: `Offer cannot be answered (${out.reason || 'unknown'}).`, code });
  } catch (error) {
    logger.error('Answer price offer error', error);
    if (error.name === 'CastError') return res.status(400).json({ error: 'Invalid application id.' });
    return res.status(500).json({ error: 'Unable to answer the offer. Please try again later.' });
  }
};

// ───────────────────────────── 667 : double appui ─────────────────────────────
const lock667 = require('../utils/actionLock667');
const REPEAT_MS_667 = 2 * 60 * 1000;

/** Postuler : deux appuis simultanés passent l'un après l'autre ; le 2e retrouve la candidature du 1er. */
const createApplicationOnce667 = (req, res) => {
  const me = req.user?.id;
  if (!me) return createApplication(req, res);
  const target = String(req.body?.postId || req.query?.ownerId || '').trim().slice(0, 40);
  return lock667.once(`apply:${target}:${me}`, () => createApplication(req, res), lock667.busyResponse(res));
};

/**
 * 2e appui sur « Choisir » juste après le 1er : la MÊME réservation et la MÊME intention de paiement. Avant : une 2e
 * réservation et une 2e intention, donc deux débits possibles pour une seule garde. null = ce n'est pas un 2e appui.
 */
const alreadyChosen667 = async (req) => {
  const ownerId = String(req.user?.id || '');
  const application = await Application.findById(req.params.id).populate('ownerId').populate('sitterId').populate('walkerId');
  if (!application || application.status !== 'accepted' || !application.bookingId) return null;
  if (String(application.ownerId?._id || application.ownerId) !== ownerId) return null;
  const booking = await Booking.findById(application.bookingId).populate('ownerId').populate('sitterId').populate('walkerId').populate('petIds');
  if (!booking || booking.status !== 'agreed' || booking.paymentStatus === 'paid') return null;
  if (!booking.agreedAt || Date.now() - new Date(booking.agreedAt).getTime() > REPEAT_MS_667) return null;
  let payment = null;
  if (!(booking.payLater2211 && booking.payLater2211.at)) {
    try { payment = await _prepareOwnerPaymentForAgreedBooking(booking, ownerId, {}); } catch (e) { payment = { error: e?.message || 'payment_unavailable' }; }
  }
  const conversation = application.walkerId ? null
    : await Conversation.findOne({ ownerId, sitterId: application.sitterId?._id || application.sitterId }).populate('ownerId').populate('sitterId');
  const [view] = await require('../services/ownerCandidateView655').applyOwnerView([sanitizeApplication(application)], [application]);
  logger.info(`[respondToApplication] 2e appui : candidature ${application._id} déjà choisie → même réservation ${booking._id}`);
  return { application: view, booking: sanitizeBooking(booking), conversation: conversation ? sanitizeConversation(conversation) : null, payment, alreadyChosen: true };
};

/** Choisir : un seul choix à la fois par demande (deux candidats touchés coup sur coup compris). */
const respondToApplicationOnce667 = async (req, res) => {
  const accept = String(req.body?.action || '').trim().toLowerCase() === 'accept';
  const id = String(req.params?.id || '');
  if (!accept || !req.user?.id || !/^[a-f0-9]{24}$/i.test(id) || require('mongoose').connection.readyState !== 1) return respondToApplication(req, res);
  let key = `choose:${id}`;
  try {
    const a = await Application.findById(id).select('postId').lean();
    if (a && a.postId) key = `choose:${a.postId}`;
  } catch (_) { /* clé = la candidature */ }
  return lock667.once(key, async () => {
    try {
      const again = await alreadyChosen667(req);
      if (again) return res.json(again);
    } catch (e) {
      logger.warn(`[respondToApplication] 2e appui 667 : ${e?.message || e}`);
    }
    return respondToApplication(req, res);
  }, lock667.busyResponse(res));
};

module.exports = {
  proposeMyPrice665,
  answerPriceOffer651,
  proposePrice2211,
  createApplication: createApplicationOnce667,
  listApplications,
  respondToApplication: respondToApplicationOnce667,
  cancelApplication,
  cancelSitterSentApplicationRequest,
};

