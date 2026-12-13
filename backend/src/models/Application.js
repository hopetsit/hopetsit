const mongoose = require('mongoose');

const applicationSchema = new mongoose.Schema(
  {
    // Session v16.3b - support both sitter and walker applications.
    // Exactly ONE of sitterId/walkerId must be set (enforced by pre-validate).
    sitterId: { type: mongoose.Schema.Types.ObjectId, ref: 'Sitter', default: null },
    walkerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Walker', default: null },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Owner', required: true },
    bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', default: null },
    // Session v17.1 — stable reference back to the owner's Post that the
    // sitter/walker applied to. Frontend uses this id (not a fragile
    // multi-field fingerprint) to decide whether to show "Cancel" vs "Send
    // request" on a post card after the sitter logs back in. Indexed so
    // `getMyApplications` can cheaply aggregate per-post state later.
    postId: { type: mongoose.Schema.Types.ObjectId, ref: 'Post', default: null, index: true },
    postBody: { type: String, default: '' },
    petName: { type: String, trim: true, default: '' },
    petIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Pet' }],
    description: { type: String, trim: true, default: '' },
    serviceDate: { type: Date, default: null },
    startDate: { type: Date, default: null },
    endDate: { type: Date, default: null },
    timeSlot: { type: String, trim: true, default: '' },
    // 30/11/2026 (build 650) — JOUR DU CALENDRIER au lieu de la garde (« YYYY-MM-DD », utils/serviceDay650.js) :
    // `serviceDay` = jour du début, `endDay` = jour de fin ; '' = inconnu (app ≤ 649, site). `dayOnly` = demande
    // « jour seul » (true), vraie heure (false), inconnu (null). Les instants startDate / endDate ne changent pas.
    serviceDay: { type: String, default: '' },
    endDay: { type: String, default: '' },
    dayOnly: { type: Boolean, default: null },
    serviceType: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    houseSittingVenue: {
      type: String,
      enum: ['owners_home', 'sitters_home'],
      default: null,
    },
    // v587 (point 8) — lieu du service recopié de l'annonce (postId) :
    // at_owner | at_sitter | both | pickup | meeting_point (+ meetingPoint).
    serviceLocation: {
      type: String,
      enum: ['at_owner', 'at_sitter', 'both', 'pickup', 'meeting_point', null],
      default: null,
    },
    meetingPoint: { type: String, trim: true, maxlength: 200, default: '' },
    requestFingerprint: {
      type: String,
      default: null,
      index: true,
    },
    duration: { type: Number, default: null },
    locationType: {
      type: String,
      enum: ['standard', 'large_city'],
      default: 'standard',
    },
    requestedRateType: {
      type: String,
      enum: ['hour', 'day', 'week', 'month'],
      default: null,
    },
    pricing: {
      basePrice: { type: Number, default: null },
      // 620 (ZOE) — + 'visit' (à la visite), 'walk' (à la balade), 'indicative'
      // (demande « dates à prévoir » : seul le tarif unitaire est connu).
      pricingTier: { type: String, enum: ['hourly', 'daily', 'weekly', 'monthly', 'visit', 'walk', 'indicative'], default: 'hourly' },
      appliedRate: { type: Number, default: 0 },
      // 620 — quantité facturée (jours, nuits, visites, balades) et son unité ;
      // null tant que la demande n'a pas ses dates. `indicative` = totaux inconnus
      // (totalPrice / commission / netPayout = null), recalculés quand le
      // propriétaire pose ses dates (services/applicationRepricing620.js).
      quantity: { type: Number, default: null },
      unit: { type: String, default: '' },
      indicative: { type: Boolean, default: false },
      // 620b (ZOE, 24/10) — la demande a changé de service (ex. garde → visites) et le
      // prestataire n'a pas de tarif pour le nouveau : totaux inconnus, « tarif à venir »
      // (services/applicationRepricing620.repriceAfterServiceChange).
      stale: { type: Boolean, default: false },
      // 2610 (ZOE, décision de Daniel) — tarif SEMAINE appliqué (garde ≥ 7 jours, moins cher
      // que jours × tarif jour) : semaines entières × weeklyRate + jours restants × appliedRate.
      weeklyApplied: { type: Boolean, default: false },
      weeklyRate: { type: Number, default: null },
      weeks: { type: Number, default: null },
      totalHours: { type: Number, default: 0 },
      totalDays: { type: Number, default: 0 },
      addOns: [
        {
          type: { type: String, default: '' },
          description: { type: String, default: '' },
          amount: { type: Number, default: 0 },
          currency: { type: String, default: 'EUR' },
        },
      ],
      addOnsTotal: { type: Number, default: 0 },
      totalPrice: { type: Number, default: null },
      commission: { type: Number, default: null },
      netPayout: { type: Number, default: null },
      commissionRate: { type: Number, default: 0.2 },
      currency: { type: String, default: 'EUR' },
      // 2211 (« Proposer mon prix ») — total NÉGOCIÉ : proposé par le propriétaire et ACCEPTÉ par le
      // prestataire (services/priceOffer2211.js). Les garde-fous de prix le respectent tant que la
      // demande n'a pas changé ; le taux de commission n'est jamais modifié.
      negotiated2211: { type: Boolean },
      // 661 — prix FIXÉ par le propriétaire dans sa demande (utils/ownerPrice661.js) : basePrice = ce prix.
      ownerPrice661: { type: Boolean },
    },
    // 2211 — propositions de prix du propriétaire (2 au plus, 1 en attente à la fois) et bloc
    // `pricing` d'avant la 1re acceptation (pour revenir au prix du moteur). Ni e-mail ni téléphone.
    priceOffer2211: {
      offers: {
        default: undefined, // pas de bloc vide sur les candidatures sans proposition
        type: [{
          _id: false,
          amount: { type: Number, required: true },
          currency: { type: String, default: 'EUR' },
          status: { type: String, enum: ['pending', 'accepted', 'declined', 'expired', 'cancelled'], default: 'pending' },
          originalTotal: { type: Number, default: null },
          requestKey: { type: String, default: '' },
          createdAt: { type: Date, default: Date.now },
          expiresAt: { type: Date, default: null },
          respondedAt: { type: Date, default: null },
          reason: { type: String, default: '' },
        }],
      },
      previousPricing: { type: mongoose.Schema.Types.Mixed, default: undefined },
    },
    // 665 — prix proposé par le PRESTATAIRE (services/providerPrice665.js) : ce qu'il veut toucher (net), le total
    // du propriétaire, l'empreinte de la demande, et le bloc `pricing` d'avant.
    providerPrice665: {
      net: { type: Number, default: undefined },
      total: { type: Number, default: undefined },
      currency: { type: String, default: undefined },
      requestKey: { type: String, default: undefined },
      at: { type: Date, default: undefined },
      count: { type: Number, default: undefined },
      // Tous ses prix, dans l'ordre (3 au plus), avec le total d'avant : lecture de l'admin.
      history: { type: [{ _id: false, net: Number, total: Number, before: { type: Number, default: null }, at: Date }], default: undefined },
      previousPricing: { type: mongoose.Schema.Types.Mixed, default: undefined },
    },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'rejected'],
      default: 'pending',
    },
    // 3110 (ADA, ordre de Daniel 31/10 « enlève-les ») — candidature ARCHIVÉE : sa demande a été effacée
    // (postController.deletePost) ou masquée ; jamais renvoyée à l'app, jamais comptée, jamais supprimée.
    archivedAt: { type: Date, default: null, index: true },
    archivedReason: { type: String, default: '' },
  },
  { timestamps: true }
);

applicationSchema.index({ ownerId: 1, sitterId: 1, status: 1, requestFingerprint: 1 });
applicationSchema.index({ ownerId: 1, walkerId: 1, status: 1, requestFingerprint: 1 });

// Session v16.3b - require exactly one of sitterId / walkerId.
applicationSchema.pre('validate', function enforceExactlyOneProvider(next) {
  const hasSitter = !!this.sitterId;
  const hasWalker = !!this.walkerId;
  if (hasSitter === hasWalker) {
    return next(new Error('Application must reference exactly one of sitterId or walkerId.'));
  }
  next();
});

module.exports = mongoose.model('Application', applicationSchema);

