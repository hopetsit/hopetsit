const mongoose = require('mongoose');

const postSchema = new mongoose.Schema(
  {
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Owner', required: true },
    postType: {
      type: String,
      enum: ['request', 'media'],
      default: 'request',
      required: true,
    },
    body: {
      type: String,
      default: '',
      trim: true,
      // v23.1 part 130 — Phase 6 audit P6-4 : cap à 5000 chars.
      maxlength: 5000,
    },
    // Optional booking-related dates for this post
    startDate: {
      type: Date,
      default: null,
    },
    endDate: {
      type: Date,
      default: null,
    },
    // 620 (ZOE, 24/10/2026 — ordre de Daniel « dates à prévoir ») — mode de dates :
    //   'exact'  : dates précises (début ≤ fin) ;
    //   'approx' : période approximative (les deux dates aussi) ;
    //   'tbd'    : dates à prévoir (startDate / endDate = null ; candidatures
    //              INDICATIVES, acceptation bloquée tant que les dates manquent).
    // null = ancienne demande (avant le 620) : utils/pricingEngine620.effectiveDateMode.
    dateMode: {
      type: String,
      enum: ['exact', 'approx', 'tbd', null],
      default: null,
    },
    // 620 — visites à domicile (`home_visit`) : 1 ou 2 visites par jour ; null = 1.
    visitsPerDay: {
      type: Number,
      enum: [1, 2, null],
      default: null,
    },
    serviceTypes: [
      {
        type: String,
        trim: true,
      },
    ],
    houseSittingVenue: {
      type: String,
      enum: ['owners_home', 'sitters_home'],
      default: null,
    },
    // v575 — audit P1-7 : durée de promenade CHOISIE par le propriétaire.
    // Jusqu'ici l'annonce ne stockait que start/end et le prestataire devait
    // deviner la durée (`_durationForPostService` l'écrasait à 30 ou 60 min).
    // Champ optionnel : absent → on retombe sur la déduction fin − début.
    // Mêmes bornes que `walkRateEntrySchema` (models/Walker.js).
    walkDurationMinutes: {
      type: Number,
      default: null,
      min: 15,
      max: 300,
      validate: {
        validator: (v) => v == null || (Number.isInteger(v) && v % 15 === 0),
        message: 'walkDurationMinutes must be an integer multiple of 15, between 15 and 300.',
      },
    },
    // Associated pet for this post (optional, legacy single-pet field kept
    // for backwards compatibility — new requests prefer the petIds array
    // below for multi-pet support).
    petId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Pet',
      default: null,
    },
    // v23.1 — multi-pet array for owner reservation requests covering more
    // than one animal in a single booking (e.g. cat + dog). When set, takes
    // precedence over petId. Backend createBooking pulls from petIds first,
    // then falls back to [petId] if the array is empty.
    petIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Pet' }],
      default: [],
    },
    // Optional location object as provided by frontend (no geo index needed here)
    location: {
      type: Object,
      default: null,
    },
    // Additional notes from owner (optional)
    notes: {
      type: String,
      default: '',
      trim: true,
    },
    // v404 — Daniel : nombre d'animaux + types (chien/chat/NAC/oiseau/…) que
    // l'annonce concerne. Champs libres (l'owner n'a pas forcément ses animaux
    // enregistrés). Additif → aucun impact sur l'existant.
    animalCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    animalTypes: [
      {
        type: String,
        trim: true,
      },
    ],
    // v405 — afficher le caractère des animaux dans l'annonce (toggle maquette).
    showAnimalCharacter: { type: Boolean, default: true },
    images: [
      {
        url: { type: String, default: '' },
        publicId: { type: String, default: '' },
        uploadedAt: { type: Date, default: Date.now },
      },
    ],
    videos: [
      {
        url: { type: String, default: '' },
        publicId: { type: String, default: '' },
        uploadedAt: { type: Date, default: Date.now },
      },
    ],
    likes: [
      {
        userId: { type: mongoose.Schema.Types.ObjectId, required: true },
        userRole: { type: String, required: true, enum: ['Owner', 'Sitter', 'Walker'] },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    comments: [
      {
        userId: { type: mongoose.Schema.Types.ObjectId, required: true },
        userRole: { type: String, required: true, enum: ['Owner', 'Sitter', 'Walker'] },
        authorName: { type: String, default: '' },
        authorAvatar: {
          url: { type: String, default: '' },
        },
        body: { type: String, required: true, trim: true, maxlength: 2000 },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    // Sprint 4 step 6 — automatic translations of the post body.
    translations: {
      fr: { type: String, default: '' },
      en: { type: String, default: '' },
      es: { type: String, default: '' },
      de: { type: String, default: '' },
      it: { type: String, default: '' },
      pt: { type: String, default: '' },
    },
    sourceLanguage: { type: String, default: '' },
    // Sprint 5 step 2 — where the owner wants the service to happen.
    // v587 (point 8) — promenade : 'pickup' (récupérer chez moi) ou
    // 'meeting_point' (+ meetingPoint = adresse / quartier). Visites : at_owner.
    serviceLocation: {
      type: String,
      enum: ['at_owner', 'at_sitter', 'both', 'pickup', 'meeting_point'],
      default: 'at_owner',
    },
    meetingPoint: { type: String, trim: true, maxlength: 200, default: '' },
    // 667 (14/12/2026, question d'un gardien : « chez le propriétaire ou chez moi ? ») — true = le propriétaire a
    // VRAIMENT choisi le lieu. null = inconnu : `at_owner` est aussi la valeur par défaut des formulaires rapides
    // (pub, site, parcours court de l'app), qui ne posent pas la question. Sans ce marqueur l'app affirmait un choix
    // jamais fait. Écrit par utils/serviceLocation587.placeChosen667.
    placeChosen667: { type: Boolean, default: null },
    // v587 (budget, option A de Daniel) — « Mon budget », facultatif : montant
    // saisi par le propriétaire dans sa devise (utils/postBudget587.js).
    budget: { type: Number, min: 0, default: null },
    budgetCurrency: { type: String, trim: true, uppercase: true, default: '' },
    // 661 — le budget est le PRIX FIXÉ par le propriétaire (prix de la prestation) : il fait foi pour les
    // candidatures (utils/ownerPrice661.js). Faux / absent = budget indicatif d'avant le 661.
    ownerPriceFixed661: { type: Boolean, default: false },
    // 1011 (BOB) — précisions facultatives (utils/postExtras1011.js) : heures « HH:MM »
    // et « je n'ai pas de voiture » (le gardien vient chercher l'animal).
    timeFrom: { type: String, trim: true, maxlength: 5, default: '' },
    timeTo: { type: String, trim: true, maxlength: 5, default: '' },
    ownerNoCar: { type: Boolean, default: false },
    // 30/11/2026 (ZOE, contrôle du build 650) — MARQUEUR « DATE SEULE » : startDate / endDate ne portent qu'un JOUR du
    // calendrier, écrit à minuit UTC (demande née d'un formulaire sans heure : parcours court de l'app, site, pub).
    // Sans lui, l'app devait DEVINER (minuit UTC pile + fuseau à l'ouest de Greenwich) : une vraie garde saisie
    // « 18 h → 18 h » à Dallas tombe aussi à minuit UTC et serait affichée un jour trop tard. Posé par postInputFor
    // (adLeads2210). TROIS états, rendus tels quels dans `dayOnly` : true = jour seul ; false = l'app a dit que ses dates
    // portent une VRAIE heure (à envoyer par le formulaire complet dès le build 651) ; null = inconnu (demande ancienne,
    // ou dates modifiées sans le préciser) → l'app garde sa déduction.
    dayOnly: { type: Boolean, default: null },
    // 667 — dates posées ou changées par le propriétaire à cette date : règle des jours en vigueur ce jour-là
    // (utils/dayRule667). null = jamais changées depuis la publication.
    dayRuleAt667: { type: Date, default: null },
    // 30/11/2026 (build 650) — JOURS LOCAUX choisis par le propriétaire (« YYYY-MM-DD »), à côté des instants
    // startDate / endDate : une garde à 19 h à Dallas le 15 tombe le 16 en UTC. '' = inconnu (demande ancienne, app
    // ≤ 649, dates modifiées sans eux). Écrits par utils/postExtras1011.js (validation utils/serviceDay650.js).
    startDay: { type: String, default: '' },
    endDay: { type: String, default: '' },
    // 639 (BOB, validé par Daniel) — « Je fournis la nourriture » : true / false, null = non précisé
    // (rien à afficher). Écrit par utils/postExtras1011.js ; coupe-circuit POST_FOOD_PROVIDED=off.
    foodProvided: { type: Boolean, default: null },

    // Session avril 2026 — moderation fields for the admin Annonces tab.
    // Soft-delete only so the historical dataset is preserved (same policy
    // as MapReport). `bannedReason` is shown to the offending user.
    hidden: {
      type: Boolean,
      default: false,
      index: true,
    },
    bannedAt: { type: Date, default: null },
    bannedBy: { type: String, default: '' }, // admin email / id for audit
    bannedReason: { type: String, default: '' },
    moderationNote: { type: String, default: '' },
    // 29/12/2026 (BOB, ordre de Daniel) — publication masquée TOUTE SEULE parce que le compte de son propriétaire a été
    // bloqué ou suspendu (utils/blockedPosts2912). Seules les publications qui portent cette date reviennent en ligne
    // au déblocage ; un masquage ou une remise en ligne à la main par l'admin l'efface.
    blockedHidden2912At: { type: Date, default: null },
    // Demande LAISSÉE en ligne au blocage du compte parce que sa réservation est payée et en cours : notée ici pour
    // être revue (utils/blockedPosts2912.recheckKept) si cette réservation est annulée pendant le blocage.
    blockedKept2912At: { type: Date, default: null },

    // v23.1.288 — Daniel : "après 48h que le service soit FINI, les annonces
    // publiées s'effacent automatiquement". Cycle de vie de l'annonce :
    //   • status:'closed' + closedAt sont posés par completeBooking quand le
    //     service est terminé (booking 'completed').
    //   • postCleanupScheduler supprime ensuite l'annonce 48h après closedAt
    //     (ou 48h après endDate pour les demandes dont la période est passée).
    // ⚠️ SANS ces champs au schéma, le $set de completeBooking était
    // SILENCIEUSEMENT ignoré (Mongoose strict mode) → l'annonce ne se
    // fermait/effaçait jamais. C'est la cause du bug signalé.
    status: {
      type: String,
      enum: ['open', 'closed'],
      default: 'open',
      index: true,
    },
    closedAt: { type: Date, default: null, index: true },
    closedReason: { type: String, default: '' },

    // 27/12/2026 (SAM, ordre écrit de Daniel : « on commence par l'app obligatoire, et s'il commence par hasard par le
    // site il faut finir sur l'app sinon ce n'est pas validé ») — une demande créée depuis le SITE est enregistrée
    // mais reste hors ligne (`hidden: true`, `hiddenWhy2712: 'app'`) : aucun gardien prévenu, absente de toutes les
    // listes. Elle passe en ligne à la première requête faite par l'APP avec ce compte (utils/appOnly2712.js).
    // `hiddenWhy2712` distingue ce cas d'une demande masquée par la modération (jamais remise en ligne ici).
    hiddenWhy2712: { type: String, default: '', index: true },
    appPending2712At: { type: Date, default: null },
    appActivated2712At: { type: Date, default: null },
    appMail2712At: { type: Date, default: null }, // e-mail « dernière étape : ouvre l'app » (une fois)
    appRemind2712At: { type: Date, default: null }, // UN rappel
    // 27/12/2026 (SAM, « 1 oui » de Daniel) — propriétaire muet : après 3 jours sans réponse aux gardiens, question
    // « Tu cherches toujours ? » (silentAsked2712At) ; sans réponse sous 48 h la demande est retirée des listes des
    // gardiens (silentMasked2712At) SANS toucher à `hidden` : le propriétaire et les candidats déjà là gardent tout.
    // Remise en ligne : « Oui » de l'e-mail, ou un message à un candidat (services/stillLooking2712.js).
    silentAsked2712At: { type: Date, default: null },
    silentMasked2712At: { type: Date, default: null, index: true },
    silentAnswer2712: { type: String, default: '' }, // 'yes' | 'no' | 'replied'
    silentAnswer2712At: { type: Date, default: null },

    // Session v17.1 — reservation marker. Set when the owner accepts an
    // Application for this post (respondToApplication) and a Booking is
    // created. Cleared when the resulting booking is cancelled. Frontend
    // PetPostCard renders a "Réservé" / "Reserved" badge when non-null.
    //
    // Kept as a single object (not an array) because a post can only host
    // one concurrent confirmed reservation at a time — any subsequent
    // applications stay pending and the owner sees them queued behind the
    // reservation. If the booking is cancelled the field is unset and the
    // post becomes available again.
    // 28/09/2026 (NEO) — « Demander à Sasha » : prestataire ciblé par la
    // demande (facultatif). Il est prévenu en premier, avec une notification
    // distincte ; la diffusion à la ville reste inchangée. Voir
    // utils/targetProvider2809.js (validation) et notifyNearbyProviders.
    targetProvider: {
      role: { type: String, enum: ['sitter', 'walker', null], default: null },
      id: { type: mongoose.Schema.Types.ObjectId, default: null },
    },

    reservedBy: {
      bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', default: null },
      providerRole: { type: String, enum: ['sitter', 'walker', null], default: null },
      providerId: { type: mongoose.Schema.Types.ObjectId, default: null },
      providerName: { type: String, default: '' },
      reservedAt: { type: Date, default: null },
    },
  },
  {
    timestamps: true,
  }
);

// 04/10/2026 (ZOE) — ville enregistrée sous son nom local (« Parigi » → « Paris »).
postSchema.plugin(require('../utils/cityCanonicalPlugin0410').cityCanonicalPlugin);
module.exports = mongoose.model('Post', postSchema);

