/**
 * Invoice — v23.1
 *
 * Auto-generated when a booking payment succeeds. One row is created per
 * booking, holding the snapshot needed for both the owner-facing invoice
 * and the provider-facing payout note. Visible in-app under "Mes
 * Réservations → onglet Factures" for the owner, sitter and walker, and
 * in the admin dashboard under Invoices.
 */

const mongoose = require('mongoose');
const { billingSnapshotSchemaFields } = require('../utils/billingInfo');

const invoiceSchema = new mongoose.Schema(
  {
    // HOP-YYYY-NNNN — unique, human-readable.
    invoiceNumber: { type: String, required: true, unique: true, index: true },

    // Linked booking.
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      required: true,
      index: true,
    },
    airwallexPaymentIntentId: { type: String, default: '', index: true },

    // Parties (snapshot — names/emails captured at issue time so a later
    // profile change doesn't rewrite history).
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Owner',
      required: true,
      index: true,
    },
    ownerName: { type: String, default: '' },
    ownerEmail: { type: String, default: '' },

    providerId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true,
    },
    providerRole: {
      type: String,
      enum: ['sitter', 'walker'],
      required: true,
      index: true,
    },
    providerName: { type: String, default: '' },
    providerEmail: { type: String, default: '' },

    // v566 — instantanés des informations de facturation, copiés à la
    // CRÉATION de la facture : `issuerBilling` = le prestataire (émetteur),
    // `customerBilling` = le propriétaire (client). Un instantané figé
    // (`snapshotAt` non nul) ne change plus jamais. Pour les factures
    // antérieures (ou une partie qui n'avait encore rien saisi), remplissage
    // UNE seule fois à la première lecture où des données existent.
    issuerBilling: billingSnapshotSchemaFields(),
    customerBilling: billingSnapshotSchemaFields(),

    // Service summary (snapshot).
    serviceType: { type: String, default: '' },
    serviceDate: { type: Date, default: null },
    startDate: { type: Date, default: null },
    endDate: { type: Date, default: null },
    // 30/11/2026 (build 650) — jour de fin local (« YYYY-MM-DD ») ; '' = inconnu (lu alors depuis endDate, comme avant).
    endDay: { type: String, default: '' },
    petNames: { type: [String], default: [] },

    // Amounts (in major units, EUR by default).
    grossAmount: { type: Number, required: true },
    commission: { type: Number, default: 0 }, // 20% platform fee
    netPayout: { type: Number, default: 0 }, // 80% to provider
    currency: { type: String, default: 'EUR' },
    // 667 — supplément par animal compris dans netPayout (réservation directe) ; null = aucun.
    extraPets: {
      type: new mongoose.Schema({ count: { type: Number, default: 0 }, rate: { type: Number, default: 0 }, total: { type: Number, default: 0 } }, { _id: false }),
      default: null,
    },

    // Status: 'paid' (owner has paid) | 'refunded' (cancellation refund issued).
    status: {
      type: String,
      enum: ['paid', 'refunded'],
      default: 'paid',
    },

    // Issued / paid timestamps.
    issuedAt: { type: Date, default: Date.now },
    paidAt: { type: Date, default: null },
    refundedAt: { type: Date, default: null },

    // Optional cached PDF URL (Cloudinary / S3). Generated lazily on first
    // download request to keep the booking flow fast.
    pdfUrl: { type: String, default: '' },
  },
  { timestamps: true },
);

// Compound indexes for the "my invoices" queries.
invoiceSchema.index({ ownerId: 1, issuedAt: -1 });
invoiceSchema.index({ providerId: 1, issuedAt: -1 });

// 23/12/2026 (BOB, accord de Daniel : « Oui, corrige ») — UNE SEULE FACTURE PAR RÉSERVATION, garantie par la base.
// Avant : « chercher puis créer » (invoiceController) sans rien d'unique sur la réservation : quand l'app confirmait le
// paiement au même instant que l'appel d'Airwallex, les deux créaient chacun leur facture (39 fois sur 200 au banc de ZOE).
// L'ancien index non unique { bookingId: 1 } n'est PAS touché (le remplacer sous le même nom ferait échouer le démarrage
// des index) : l'unicité est un index À PART, en sens inverse. S'il existe déjà des doublons en base, cet index ne se
// crée pas, le serveur démarre quand même (essayé sur une base en mémoire) et rien n'est effacé : l'état se lit par
// GET /admin/invoices-2312 (utils/invoiceUnique2312).
invoiceSchema.index({ bookingId: -1 }, { unique: true, name: 'bookingId_unique_2312' });

const Invoice = mongoose.model('Invoice', invoiceSchema);
// Un index qui ne se crée pas ne doit jamais passer inaperçu ni faire tomber le serveur.
Invoice.on('index', (err) => { if (err) require('../utils/logger').warn(`[facture] index non créé : ${err.message}`); });

module.exports = Invoice;
