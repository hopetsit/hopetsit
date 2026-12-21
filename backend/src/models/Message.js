const mongoose = require('mongoose');

const attachmentSchema = new mongoose.Schema(
  {
    url: { type: String, required: true, trim: true },
    publicId: { type: String, required: true, trim: true },
    resourceType: { type: String, default: 'image', trim: true },
    format: { type: String, default: '', trim: true },
    bytes: { type: Number, default: null },
    width: { type: Number, default: null },
    height: { type: Number, default: null },
    duration: { type: Number, default: null },
    thumbnailUrl: { type: String, default: '', trim: true },
    originalFilename: { type: String, default: '', trim: true },
    // v599 (ZOE) — vocal : forme d'onde réelle captée à l'enregistrement
    // (jusqu'à 64 valeurs 0..1). Absente pour les vocaux antérieurs.
    waveform: { type: [Number], default: undefined },
  },
  { _id: false }
);

// v565 §5 — instantané du message cité (« répondre à », style WhatsApp).
// Stocké en entier pour que le rendu ne dépende pas d'une relecture du
// message d'origine (qui peut être supprimé ensuite).
const replyToSchema = new mongoose.Schema(
  {
    messageId: { type: mongoose.Schema.Types.ObjectId, required: true },
    body: { type: String, default: '', trim: true, maxlength: 120 },
    senderRole: { type: String, enum: ['owner', 'sitter', 'walker', 'system'], default: 'owner' },
    senderId: { type: mongoose.Schema.Types.ObjectId, default: null },
    kind: {
      type: String,
      enum: ['text', 'image', 'video', 'audio', 'phone_share', 'address_share'],
      default: 'text',
    },
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Conversation',
      required: true,
    },
    senderRole: {
      // v18.6 — walker + system support.
      // 'system' est utilisé pour les messages auto (ex: chat unlock welcome).
      type: String,
      enum: ['owner', 'sitter', 'walker', 'system'],
      required: true,
    },
    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    body: {
      type: String,
      trim: true,
      default: '',
      // v23.1 part 130 — Phase 6 audit P6-4 : cap à 4000 chars (~750 mots,
      // largement suffisant pour un message de chat). AVANT pas de limite
      // → un attaquant pouvait pousser 10MB de texte dans un message →
      // doc Mongo gonflé, UI ralentie, coût stockage.
      maxlength: 4000,
    },
    attachments: {
      type: [attachmentSchema],
      default: [],
    },
    // Special content types; 'text' is the default, 'phone_share' marks an
    // explicit post-payment phone-number share (see sprint3/step6).
    // v23.1.176 — Daniel : "demande suivre votre animale ds le chat ya pas".
    // Ajout du type 'pawfollow_request' pour les cartes Accepter/Refuser
    // dans le chat. metadata contient { status, direction, bookingId,
    // requesterId, requesterRole, responderRole, expiresAt }.
    // v23.1 part 240 — Daniel : "sur les 3 profile rajoute partager mon
    // adresse pour rdv fais un truc styler pour les 3 profile qduand y
    // font recuperer lanimal y senvoi ladresse directement dans le chat".
    // Type 'address_share' = card chat dediee qui rend l'adresse du
    // sender (Owner/Sitter/Walker .address) avec un bouton "Itineraire"
    // (deep-link Google Maps).
    type: {
      type: String,
      // v565 §5 — 'voice' : message vocal (attachments[0].resourceType = 'audio').
      // 672 — 'handover_code' : carte « code de remise » envoyée par le propriétaire (metadata.code, jamais dans body).
      enum: ['text', 'attachment', 'phone_share', 'pawfollow_request', 'address_share', 'voice', 'handover_code'],
      default: 'text',
    },
    // v565 §5 — réponse à un message précis (null = message simple).
    replyTo: { type: replyToSchema, default: null },
    // v566 — accusés façon WhatsApp. `deliveredAt` = le message a atteint
    // l'appareil du destinataire (événement socket `message:delivered` ou
    // rattrapage à la lecture de la liste) ; `readAt` = le destinataire a
    // ouvert la conversation (`POST /conversations/:id/read`). null = pas encore.
    deliveredAt: { type: Date, default: null },
    readAt: { type: Date, default: null },
    // v19.1.3 — soft-delete so history stays available for admin moderation
    // even after the sender removes the message on their phone.
    deletedAt: { type: Date, default: null },
    deletedBy: {
      type: String,
      enum: ['sender', 'admin', null],
      default: null,
    },
    // v23.1 part 76 — Daniel : "messages auto envoye en double". The
    // v23.1.65 idempotency guard wrote { metadata: { kind, bookingId,
    // intentId } } on each system message and queried it back to skip
    // duplicates. Problem : Message had no `metadata` field defined,
    // so Mongoose strict-mode dropped it. Every payment-confirmed pair
    // got duplicated on webhook retry. Adding a Mixed metadata field
    // makes the dedup actually persist + match.
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
  },
  { timestamps: true }
);

messageSchema.index({ conversationId: 1, createdAt: 1 });
// v23.1 part 76 — quick dedup lookup by bookingId in metadata.
messageSchema.index({ 'metadata.bookingId': 1, senderRole: 1 });

module.exports = mongoose.model('Message', messageSchema);

