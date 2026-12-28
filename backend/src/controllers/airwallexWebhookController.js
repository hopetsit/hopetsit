/**
 * v21 — Airwallex webhook controller.
 *
 * Receives PaymentIntent / Payout / Refund events from Airwallex and
 * updates the matching Booking / WalletTransaction / etc. accordingly.
 *
 * Mirror of stripeWebhookController, narrower scope :
 *   - payment_intent.succeeded     → booking paymentStatus = 'paid', enqueue payout
 *   - payment_intent.failed        → booking paymentStatus = 'failed'
 *   - payout.succeeded / completed → booking payoutStatus  = 'completed'
 *   - payout.failed                → booking payoutStatus  = 'failed'
 *
 * The endpoint is mounted at POST /webhooks/airwallex and uses the raw body
 * (no JSON middleware) so signature verification can read the exact bytes
 * Airwallex signed.
 */
const airwallex = require('../services/airwallexService');
const Booking = require('../models/Booking');
const Sitter = require('../models/Sitter');
const Walker = require('../models/Walker');
const logger = require('../utils/logger');
const { failedEventStatus } = require('../utils/webhookPaidGuard599'); // v599 FLO
const { claimPaidSave661, webhookObject661 } = require('../utils/paymentClaim661'); // 661 FLO

// 04/10/2026 (FLO) — achats hors réservation qui déclenchent l'e-mail interne.
const SHOP_ALERT_TYPES = new Set([
  'map_boost_purchase',
  'subscription_purchase',
  'premium_purchase',
  'boost_purchase',
  'pawspot_purchase',
  'chat_addon_purchase',
  'kyc',
  'donation',
]);

// ─── 0412 — rejouabilité (A10), journal des refus (A9), paiement échoué (B1) ───────────────────────────────
const replayEnabled0412 = () => String(process.env.WEBHOOK_REPLAY_0412 || '').trim().toLowerCase() !== 'off';
const maxAttempts0412 = () => {
  const n = Math.round(Number(process.env.WEBHOOK_MAX_ATTEMPTS_0412));
  return Number.isFinite(n) && n >= 1 && n <= 20 ? n : 5;
};
// Une marque « processing » plus vieille que ça = traitement interrompu (redémarrage du serveur) → reprenable.
const PROCESSING_STALE_MS_0412 = 2 * 60 * 1000;

const failureCode0412 = (data) => {
  const a = (data && (data.latest_payment_attempt || data.last_payment_error || data.failure_details)) || {};
  const raw = a.failure_code || a.code || (a.authentication_data && a.authentication_data.failure_code)
    || (data && (data.failure_code || data.failure_reason)) || '';
  return String(raw || '').trim().replace(/[^A-Za-z0-9_.-]/g, '_').slice(0, 50).toUpperCase();
};
const failureMessage0412 = (data) => {
  const a = (data && (data.latest_payment_attempt || data.last_payment_error || data.failure_details)) || {};
  return String(a.failure_message || a.message || a.provider_original_response_code || (data && data.cancellation_reason) || '').slice(0, 300);
};

/** Ligne au journal des refus de paiement — en arrière-plan, jamais bloquant. */
const journal0412 = ({ code, eventName, data, booking = null, message = '', httpStatus = null }) => {
  try {
    const md = (data && data.metadata) || {};
    const p = require('../services/paymentAttempt0412').record({
      step: 'webhook',
      code,
      httpStatus,
      message: [eventName, message].filter(Boolean).join(' — '),
      bookingId: booking ? booking._id : (md.bookingId || null),
      ownerId: booking ? booking.ownerId : null,
      paymentIntentId: (data && (data.id || data.payment_intent_id)) || '',
      currency: (data && data.currency) || '',
      amount: data && data.amount !== undefined && data.amount !== null && data.amount !== '' ? data.amount : null,
      channel: ['web', 'ios', 'android'].includes(String(md.platform || '').toLowerCase()) ? String(md.platform).toLowerCase() : '',
    });
    if (p && typeof p.catch === 'function') p.catch(() => {});
    return p;
  } catch (_) { return null; }
};

/**
 * Réservation d'une intention de paiement : par `airwallexPaymentIntentId`, sinon (0412) par `metadata.bookingId`.
 * Le repli n'est tenté que pour une intention de réservation (metadata.type absent ou « booking »), jamais pour
 * un achat de la boutique. Coupe-circuit du repli : WEBHOOK_BOOKING_FALLBACK_0412=off.
 */
const findBookingForIntent0412 = async (piId, metadata) => {
  const direct = await Booking.findOne({ airwallexPaymentIntentId: piId });
  if (direct) return direct;
  if (String(process.env.WEBHOOK_BOOKING_FALLBACK_0412 || '').trim().toLowerCase() === 'off') return null;
  const md = metadata || {};
  const type = String(md.type || '').toLowerCase();
  if (type && type !== 'booking') return null;
  const id = String(md.bookingId || '').trim();
  if (!/^[a-f0-9]{24}$/i.test(id)) return null;
  return Booking.findById(id);
};

/** B1 — prévient le propriétaire (seul) qu'un paiement a échoué. Une fois par intention. */
const notifyPaymentFailed0412 = async (booking, piId) => {
  if (String(process.env.PAYMENT_FAILED_NOTIFY_0412 || '').trim().toLowerCase() === 'off') return { sent: false, reason: 'off' };
  const ownerId = booking && booking.ownerId ? String(booking.ownerId._id || booking.ownerId) : null;
  if (!ownerId || !piId) return { sent: false, reason: 'no_owner' };
  // Anti-répétition : la marque est posée de façon atomique AVANT l'envoi (relivraison, deux événements
  // « failed » pour la même intention…). Si l'envoi ne produit rien, la marque est retirée.
  const claimed = await Booking.updateOne(
    { _id: booking._id, paymentFailedNotifiedIntents0412: { $ne: String(piId) } },
    { $addToSet: { paymentFailedNotifiedIntents0412: String(piId) } },
  );
  if (!claimed || !(claimed.modifiedCount > 0)) return { sent: false, reason: 'already_notified' };
  const providerRole = booking.walkerId ? 'walker' : 'sitter';
  const providerId = booking.walkerId ? String(booking.walkerId._id || booking.walkerId)
    : (booking.sitterId ? String(booking.sitterId._id || booking.sitterId) : null);
  let out = null;
  try {
    const { sendNotification } = require('../services/notificationSender');
    out = await sendNotification({
      userId: ownerId,
      role: 'owner',
      type: 'payment_failed',
      data: { bookingId: String(booking._id), providerRole, paymentIntentId: String(piId) },
      actor: { role: providerRole, id: providerId },
    });
  } catch (e) {
    logger.warn(`[airwallex.webhook] payment_failed notif failed for owner=${ownerId} : ${e?.message || e}`);
  }
  if (!out) {
    await Booking.updateOne({ _id: booking._id }, { $pull: { paymentFailedNotifiedIntents0412: String(piId) } }).catch(() => {});
    return { sent: false, reason: 'not_sent' };
  }
  return { sent: true, out };
};

const handleAirwallexWebhook = async (req, res) => {
  // 1. Verify signature.
  let event;
  try {
    event = airwallex.constructWebhookEvent(req.body, req.headers);
  } catch (err) {
    // v23.1 part 41 — diagnostic to help Daniel pinpoint why the signature
    // mismatch persists (most likely : wrong secret in Render env).
    // 28/12/2026 (BOB) — ce journal n'écrit plus aucun morceau de secret : ni le début ni la longueur du secret
    // du webhook (« secret_starts », « secret_len »), ni le début des signatures ATTENDUES que le message
    // d'erreur du service énumère après son premier « | » (une par format essayé). On garde la raison du refus
    // et de quoi diagnostiquer : secret réglé ou non, horodatage reçu, longueur de la signature reçue, taille
    // du corps. La vérification de la signature elle-même n'est pas touchée. Test : airwallexWebhookLog2812.
    const secretSet = !!process.env.AIRWALLEX_WEBHOOK_SECRET;
    const sigHeader = req.headers['x-signature'] || req.headers['X-Signature'] || '';
    const tsHeader  = req.headers['x-timestamp'] || req.headers['X-Timestamp'] || '';
    const bodyLen   = Buffer.isBuffer(req.body) ? req.body.length : (req.body || '').length;
    const reason    = String((err && err.message) || 'unknown error').split(' | ')[0];
    logger.warn(
      `[airwallex.webhook] signature failed : ${reason} | ` +
      `secret_set=${secretSet ? 'yes' : 'NO'} | ` +
      `x-timestamp=${tsHeader || 'MISSING'} | ` +
      `x-signature_len=${(sigHeader || '').length} | ` +
      `body_bytes=${bodyLen}`
    );
    return res.status(400).json({ error: 'Invalid webhook signature' });
  }

  const eventName = event?.name || event?.type || '';
  // 661 (FLO) — l'objet (intention, versement, remboursement) peut être dans `event.data.object` (format de la
  // documentation Airwallex) ou directement dans `event.data` (format lu depuis l'origine) : les deux sont lus.
  const data      = webhookObject661(event);

  // v23.1.321 — Daniel (scale) : IDEMPOTENCE. Airwallex peut re-livrer le même
  // événement (retry réseau). On enregistre l'eventId AVANT de traiter ; si déjà
  // vu → on renvoie 200 sans re-traiter (évite double crédit/notif/activation).
  //
  // 0412 (A10) — AVANT : la marque était posée avant le traitement et TOUTE erreur répondait 200 ; un paiement
  // réussi dont le traitement plantait (base indisponible une seconde…) n'était donc jamais rejoué.
  // MAINTENANT la marque porte un état :
  //   processing → en cours (une relivraison simultanée reçoit 503 : Airwallex réessaiera plus tard) ;
  //   done       → traité, toute relivraison est ignorée (200) ;
  //   failed     → le traitement a planté : on répond 500, Airwallex relivre, et la relivraison RETRAITE
  //                (au plus WEBHOOK_MAX_ATTEMPTS_0412 fois, puis 200 + ligne au journal des refus).
  // Un paiement n'est jamais traité deux fois : l'anti-doublon « déjà payé » (wasAlreadyPaid), le crédit
  // portefeuille dédoublonné par réservation et les messages système dédoublonnés restent en place.
  // Coupe-circuit : WEBHOOK_REPLAY_0412=off → comportement d'avant (marque définitive, 200 sur erreur).
  const eventId = event?.id || event?.event_id || data?.event_id || null;
  const replayOn = replayEnabled0412();
  let markId = null; // _id de la marque posée / reprise par CETTE livraison
  let replay661 = false; // 661 — relivraison d'un événement dont le traitement avait échoué
  if (eventId) {
    const ProcessedWebhook = require('../models/ProcessedWebhook');
    try {
      const mark = await ProcessedWebhook.create({
        eventId: String(eventId), source: 'airwallex', eventName,
        ...(replayOn ? { status: 'processing', attempts: 1, updatedAt: new Date() } : {}),
      });
      markId = mark && mark._id;
    } catch (dupErr) {
      if (dupErr && dupErr.code === 11000) {
        let reclaimed = null;
        let existing = null;
        if (replayOn) {
          try {
            const staleBefore = new Date(Date.now() - PROCESSING_STALE_MS_0412);
            reclaimed = await ProcessedWebhook.findOneAndUpdate(
              {
                eventId: String(eventId),
                attempts: { $lt: maxAttempts0412() },
                $or: [{ status: 'failed' }, { status: 'processing', updatedAt: { $lt: staleBefore } }],
              },
              { $set: { status: 'processing', updatedAt: new Date() }, $inc: { attempts: 1 } },
              { new: true },
            );
            if (!reclaimed) existing = await ProcessedWebhook.findOne({ eventId: String(eventId) }).lean();
          } catch (e) {
            logger.warn(`[airwallex.webhook] reprise de la marque impossible (${e.message}) → événement ignoré`);
          }
        }
        if (reclaimed) {
          markId = reclaimed._id;
          replay661 = true;
          logger.warn(`[airwallex.webhook] événement ${eventId} REJOUÉ (essai ${reclaimed.attempts}) après un traitement en échec`);
        } else if (existing && existing.status === 'processing'
          && existing.updatedAt && Date.now() - new Date(existing.updatedAt).getTime() < PROCESSING_STALE_MS_0412) {
          // Une autre livraison du même événement est en cours de traitement : pas de double traitement,
          // et pas de 200 non plus (si elle plante, il faut qu'Airwallex relivre).
          logger.info(`[airwallex.webhook] événement ${eventId} déjà en cours de traitement → 503 (réessai plus tard)`);
          return res.status(503).json({ received: false, retry: true });
        } else {
          if (existing && (existing.status === 'failed' || existing.status === 'processing')) {
            logger.error(`[airwallex.webhook] événement ${eventId} abandonné après ${existing.attempts} essais (${existing.lastError || 'erreur inconnue'})`);
            journal0412({ code: 'WEBHOOK_GAVE_UP', eventName, data, message: existing.lastError || '' });
          } else {
            logger.info(`[airwallex.webhook] événement ${eventId} déjà traité → ignoré (idempotence)`);
          }
          return res.status(200).json({ received: true, duplicate: true });
        }
      } else {
        // Autre erreur (DB momentanément indispo) : on logge mais on continue de
        // traiter — mieux vaut un éventuel double que rater un paiement.
        logger.warn(`[airwallex.webhook] idempotence non enregistrée (${dupErr.message}) — on traite quand même`);
      }
    }
  }
  const settleMark = async (status, err) => {
    if (!replayOn || !markId) return;
    try {
      await require('../models/ProcessedWebhook').updateOne(
        { _id: markId },
        { $set: { status, updatedAt: new Date(), ...(err ? { lastError: String(err.message || err).slice(0, 300) } : {}) } },
      );
    } catch (e) {
      logger.warn(`[airwallex.webhook] état de la marque non écrit (${e.message})`);
    }
  };
  // Étapes d'un paiement de réservation qui ont échoué SANS interrompre le traitement (crédit du portefeuille,
  // programmation du versement, facture) : elles rendent l'événement rejouable (toutes sont idempotentes).
  const softFailures = [];

  try {
    switch (eventName) {
      // ─── PaymentIntent ─────────────────────────────────────────────────
      case 'payment_intent.succeeded': {
        const piId = data?.id || data?.payment_intent_id;
        if (!piId) break;

        // v23.1 — route by metadata.type so non-booking purchases
        // (map_boost / subscription / premium / coins) are activated server-side
        // even if the client-side /confirm call never fires.
        // v566 — comptabilité à montants réels : on joint aux métadonnées le
        // montant et la devise RÉELLEMENT débités (lus sur l'événement
        // Airwallex, unités majeures) pour que chaque activation boutique
        // écrive sa ligne de paiement avec le vrai montant. `platform`
        // (ios|android|web) est déjà dans les métadonnées, posé à la création.
        const piMetadata = { ...(data?.metadata || {}) };
        if (Number.isFinite(Number(data?.amount)) && data?.amount !== null && data?.amount !== '') {
          piMetadata.providerAmount = String(data.amount);
          if (data?.currency) piMetadata.providerCurrency = String(data.currency).toUpperCase();
        }
        const purchaseType = (piMetadata.type || '').toLowerCase();

        // 04/10/2026 (FLO) — e-mail interne « 💰 Paiement reçu » pour tout
        // achat hors réservation (boutique, abonnements, KYC, dons). Clé
        // `pi:<id>` partagée avec les /confirm → un seul e-mail. Les
        // réservations passent par le crochet du modèle Booking. Arrière-plan,
        // jamais bloquant.
        if (SHOP_ALERT_TYPES.has(purchaseType)) {
          try {
            require('../services/paymentAlert0410').alertIntentPaid({
              piId,
              metadata: piMetadata,
              amount: data?.amount,
              currency: data?.currency,
            });
          } catch (_) { /* jamais bloquant */ }
        }

        if (purchaseType === 'map_boost_purchase') {
          try {
            const { activateMapBoostFromWebhook } = require('./purchaseActivationController');
            await activateMapBoostFromWebhook({ piId, metadata: piMetadata });
            logger.info(`✅ [airwallex.webhook] map_boost activated from PI ${piId} for user ${piMetadata.userId}`);
          } catch (e) {
            logger.error(`[airwallex.webhook] map_boost activation failed for PI ${piId} : ${e.message}`);
          }
          break;
        }

        if (purchaseType === 'subscription_purchase' || purchaseType === 'premium_purchase') {
          try {
            const { activateSubscriptionFromWebhook } = require('./purchaseActivationController');
            await activateSubscriptionFromWebhook({ piId, metadata: piMetadata });
            logger.info(`✅ [airwallex.webhook] subscription activated from PI ${piId} for user ${piMetadata.userId}`);
          } catch (e) {
            logger.error(`[airwallex.webhook] subscription activation failed for PI ${piId} : ${e.message}`);
          }
          break;
        }

        // v23.1 part 67 — Daniel : "Jai aussi payer le forfait boost ne
        // fonctionne pas". Profile Boost & Chat Add-on PIs were never
        // activated by the webhook (handler missing). Money in, no
        // benefit out. Now wired.
        if (purchaseType === 'boost_purchase') {
          try {
            const { activateBoostFromWebhook } = require('./purchaseActivationController');
            await activateBoostFromWebhook({ piId, metadata: piMetadata });
            logger.info(`✅ [airwallex.webhook] profile boost activated from PI ${piId} for user ${piMetadata.userId}`);
          } catch (e) {
            logger.error(`[airwallex.webhook] profile boost activation failed for PI ${piId} : ${e.message}`);
          }
          break;
        }

        // v23.1.353 — abonnement PawSpot communautaire.
        if (purchaseType === 'pawspot_purchase') {
          try {
            const { activatePawSpotFromWebhook } = require('./purchaseActivationController');
            await activatePawSpotFromWebhook({ piId, metadata: piMetadata });
            logger.info(`✅ [airwallex.webhook] pawspot activated from PI ${piId} for user ${piMetadata.userId}`);
          } catch (e) {
            logger.error(`[airwallex.webhook] pawspot activation failed for PI ${piId} : ${e.message}`);
          }
          break;
        }

        if (purchaseType === 'chat_addon_purchase') {
          try {
            const { activateChatAddonFromWebhook } = require('./purchaseActivationController');
            await activateChatAddonFromWebhook({ piId, metadata: piMetadata });
            logger.info(`✅ [airwallex.webhook] chat addon activated from PI ${piId} for user ${piMetadata.userId}`);
          } catch (e) {
            logger.error(`[airwallex.webhook] chat addon activation failed for PI ${piId} : ${e.message}`);
          }
          break;
        }

        // v23.1 part 36 — KYC payment (3 EUR sitter/walker identity verification).
        if (purchaseType === 'kyc' || piMetadata.type === 'kyc') {
          try {
            const { onKycPaymentSucceeded } = require('./kycController');
            await onKycPaymentSucceeded({ id: piId, amount: data?.amount, currency: data?.currency, metadata: piMetadata }); // 667 : + montant réel
            logger.info(`✅ [airwallex.webhook] KYC payment activated from PI ${piId} for ${piMetadata.role} ${piMetadata.userId}`);
          } catch (e) {
            logger.error(`[airwallex.webhook] KYC activation failed for PI ${piId} : ${e.message}`);
          }
          break;
        }

        // v500 — Daniel : « les dons n'apparaissent pas dans l'activité
        // boutique admin ». Un don n'était JAMAIS persisté en Mongo (PI
        // Airwallex seulement) → on l'enregistre ici (upsert idempotent sur le
        // paymentIntentId) pour que /admin/boosts puisse le lister.
        if (purchaseType === 'donation') {
          try {
            const Donation = require('../models/Donation');
            const roleToModel = { owner: 'Owner', sitter: 'Sitter', walker: 'Walker' };
            const role = String(piMetadata.userRole || piMetadata.role || '').toLowerCase();
            await Donation.updateOne(
              { paymentIntentId: piId },
              {
                $setOnInsert: {
                  paymentIntentId: piId,
                  userId: piMetadata.userId || null,
                  userModel: roleToModel[role] || null,
                  userRole: role,
                  name: piMetadata.userName || '',
                  email: piMetadata.userEmail || '',
                  // v532 — CORRECTION : Airwallex parle en unités MAJEURES
                  // (20.00 = 20 €), pas en centimes — c'est d'ailleurs pour ça
                  // que le service convertit avec centsToMajor() à l'envoi et
                  // que le solde plateforme est lu tel quel. Diviser par 100
                  // enregistrait un don de 20 € comme 0,20 € : les dons
                  // comptent dans le revenu « boutique », donc ce chiffre
                  // faussait aussi le bénéfice retirable du tableau de bord.
                  amount: Math.round(Number(data?.amount || 0) * 100) / 100,
                  currency: (data?.currency || piMetadata.currency || 'EUR').toUpperCase(),
                  paidAt: new Date(),
                },
              },
              { upsert: true },
            );
            logger.info(`✅ [airwallex.webhook] donation recorded from PI ${piId} (${Number(data?.amount || 0).toFixed(2)} ${data?.currency || 'EUR'})`);
          } catch (e) {
            logger.error(`[airwallex.webhook] donation record failed for PI ${piId} : ${e.message}`);
          }
          break;
        }

        // v23.1 — card verification flow ("Add card without payment").
        // We charged €0.50 just to attach a payment_consent ; the user
        // never agreed to be charged. Refund immediately so the bank entry
        // disappears and only the saved card remains.
        if (purchaseType === 'card_verification' || piMetadata.verifyCardAutoRefund === 'true') {
          try {
            const refund = await airwallex.createRefund({
              paymentIntentId: piId,
              amount: data?.amount || 50, // refund full amount
              reason: 'requested_by_customer',
              metadata: {
                type: 'card_verification_refund',
                originalPiId: piId,
                userId: piMetadata.userId || '',
              },
            });
            logger.info(
              `✅ [airwallex.webhook] auto-refund issued for card verification ` +
              `PI ${piId} → refund ${refund?.id || '?'} (user ${piMetadata.userId})`,
            );
          } catch (e) {
            logger.error(
              `[airwallex.webhook] auto-refund failed for verification PI ${piId} : ${e.message}`,
            );
          }
          break;
        }

        // 0412 (A10) — repli : si aucune réservation ne porte cet identifiant d'intention (intention recréée,
        // identifiant détaché entre-temps), on la retrouve par `metadata.bookingId`, posé à la création.
        let booking = await findBookingForIntent0412(piId, piMetadata);
        if (!booking) {
          logger.info(`[airwallex.webhook] no booking found for PI ${piId} (purchaseType=${purchaseType || 'unknown'})`);
          // 0412 (A9) — un paiement RÉUSSI sans réservation : à voir dans l'admin (argent reçu, rien d'activé).
          journal0412({ code: 'NO_BOOKING_FOUND', eventName, data, message: `purchaseType=${purchaseType || 'unknown'}` });
          break;
        }
        if (String(booking.airwallexPaymentIntentId || '') !== String(piId)) {
          if (booking.paymentStatus === 'paid') {
            // Réservation DÉJÀ payée par une AUTRE intention : possible double débit. On ne touche à rien
            // (la première intention reste la référence du remboursement) et on le signale dans l'admin.
            logger.error(`[airwallex.webhook] booking ${booking._id} déjà payée (PI ${booking.airwallexPaymentIntentId}) et 2e paiement réussi sur PI ${piId} : à contrôler`);
            journal0412({ code: 'SECOND_PAYMENT_ON_PAID_BOOKING', eventName, data, booking, message: `PI stockée ${booking.airwallexPaymentIntentId || 'aucune'}` });
            break;
          }
          // ZOE 04/12 — le repli ne RÉVEILLE jamais une réservation close (annulée, refusée, remboursée, délai
          // « payer plus tard » passé) : elle serait repassée « payée » et le prestataire aurait reçu « c'est payé »
          // pour une réservation annulée. L'argent est reçu : ligne d'alerte dans l'admin, à rembourser à la main.
          if (['cancelled', 'rejected', 'refunded'].includes(String(booking.status))
            || ['refunded', 'refund'].includes(String(booking.paymentStatus))) {
            logger.error(`[airwallex.webhook] paiement réussi (PI ${piId}) sur une réservation CLOSE ${booking._id} (status=${booking.status}) : rien n'est activé, à contrôler`);
            journal0412({ code: 'PAYMENT_ON_CLOSED_BOOKING', eventName, data, booking, message: `status=${booking.status} paymentStatus=${booking.paymentStatus}` });
            break;
          }
          logger.warn(`[airwallex.webhook] booking ${booking._id} retrouvée par metadata.bookingId (PI ${piId}, PI stockée ${booking.airwallexPaymentIntentId || 'aucune'})`);
          booking.airwallexPaymentIntentId = piId;
        }
        // v23.1 part 45 — fix Daniel "wallet, notif paiement, page Payée
        // tout cassé". Root cause : the webhook flipped paymentStatus to
        // 'paid' but left booking.status at 'accepted' / 'agreed'. The
        // downstream gate processProviderPayoutForBooking checks
        // `booking.status === 'paid' && booking.paymentStatus === 'paid'`
        // (PayPal flow sets BOTH, see line ~2944), so the payout was
        // silently skipped — no Airwallex Payout, no creditWallet, no
        // sitterPayoutCompleted notif. Setting status='paid' here mirrors
        // what PayPal already does and unblocks the rest of the chain.
        // v448 — AUDIT : anti-doublon notification. Le chemin SYNC (/confirm)
        // et CE webhook peuvent tous deux marquer payé pour le même paiement
        // (déclencheurs différents → ProcessedWebhook ne dédoublonne que la
        // même livraison d'event). On mémorise si la résa était DÉJÀ payée
        // AVANT : si oui, ce webhook est un retard/retry → on NE renvoie PAS
        // les notifications « Paiement reçu/effectué » (sinon push+email en
        // double). Le crédit wallet reste, lui, idempotent (dédup bookingId).
        // 661 (FLO, contrôle ZOE) — `wasAlreadyPaid` était lu sur le document chargé AVANT : si /confirm de
        // l'app tournait au même moment, les deux lisaient « pas encore payée » et envoyaient tout en double
        // (e-mails, push, chat, historique). La transition est maintenant une écriture CONDITIONNELLE
        // (claimPaidSave661) : un seul gagnant lance les effets visibles.
        let wasAlreadyPaid = booking.paymentStatus === 'paid';
        if (!wasAlreadyPaid) {
          booking.status = 'paid';
          booking.paymentStatus = 'paid';
          booking.paidAt = booking.paidAt || new Date();
          // 04/10/2026 (FLO) — montant réellement débité, lu par l'e-mail
          // interne « Paiement reçu » (crochet du modèle Booking).
          booking.$locals.paymentAlertAmount = { amount: data?.amount, currency: data?.currency };
          const won661 = await claimPaidSave661(booking, { source: 'webhook', intentId: piId, pi: data });
          // 663 — écart entre le montant débité et le total : alerte admin seulement (la réservation reste payée).
          if (won661) require('../services/amountGuard663').checkCharged663(booking, { amount: data?.amount, currency: data?.currency, source: 'webhook', intentId: piId });
          // 667 — les cartes refusées AVANT celle qui est passée : au journal de l'admin (arrière-plan, lecture seule).
          if (won661) require('../services/cardAttempts667').recordHistory(piId, { booking, step: 'webhook' });
          if (!won661) {
            wasAlreadyPaid = true;
            logger.info(`[airwallex.webhook] booking ${booking._id} marquée payée par un autre appel (confirm) pendant ce traitement → aucun effet en double`);
            booking = await Booking.findById(booking._id);
            if (!booking) break;
          }
        } else if (booking.isModified()) {
          await booking.save(); // ex. intention recopiée par le repli : rien d'autre ne change
        }
        logger.info(
          `✅ [airwallex.webhook] booking ${booking._id} marked as paid (PI ${piId})` +
          (wasAlreadyPaid ? ' [already paid → notifs suppressed]' : ''),
        );
        // 0611 (SAM, ordre de Daniel) — Meta Conversions API : « Purchase » UNE fois, quand la réservation
        // passe en payée (eventId = id de la réservation, dédoublonné avec le pixel du site). Jamais bloquant.
        if (!wasAlreadyPaid) { try { void require('../services/metaCapi0611').bookingPaid(booking, { amount: data?.amount, currency: data?.currency }); } catch (_) { /* jamais bloquant */ } }

        // v23.1 part 68 — Daniel correction : "ancinne publication sefface
        // apres le booking FINI" (pas payé). On ne ferme PAS le post au
        // paiement (un booking peut être payé puis annulé/remboursé). On
        // le ferme quand le booking passe en 'completed' (cf bookingController
        // .completeBooking). Le code de close-post est déplacé dans
        // completeBooking — voir bookingController.js.

        // v23.1 part 47 — credit wallet immediately on payment success,
        // independent of payout outcome (mirror of the confirmBookingPayment
        // sync-path fix). Idempotent via creditWallet's (bookingId, type)
        // dedup so the webhook + sync-path can both fire safely.
        try {
          const { creditWallet } = require('../services/walletService');
          const providerRole = booking.walkerId ? 'walker' : 'sitter';
          const providerId = booking.walkerId
            ? booking.walkerId.toString()
            : (booking.sitterId ? booking.sitterId.toString() : null);
          const netPayout = booking.pricing?.netPayout;
          const currency = booking.pricing?.currency || 'EUR';
          if (
            providerId &&
            typeof netPayout === 'number' &&
            Number.isFinite(netPayout) &&
            netPayout > 0
          ) {
            // v23.1 part 81 — history-only credit. The auto-payout to
            // walker's IBAN happens later in processProviderPayoutForBooking,
            // which actually moves the money. If we credited the balance
            // here, the walker could double-withdraw.
            // 0412 (A10) — la ligne d'HISTORIQUE (withdrawable:false) n'est pas dédoublonnée par creditWallet
            // (sa dédup ne vise que les crédits retirables) : un événement rejoué, ou un 2e événement pour la
            // même intention, ajoutait une 2e ligne « gain » identique dans l'historique du prestataire. On
            // n'écrit la ligne que si la réservation n'en a encore aucune.
            // 661 (FLO) — la vérification « déjà une ligne ? » ne protège pas de /confirm qui écrit AU MÊME
            // moment. La ligne n'est donc écrite que par le gagnant de la transition « payée », ou par la
            // relivraison d'un événement dont le traitement avait échoué (rattrapage, plus de course alors).
            const mayLog661 = !wasAlreadyPaid || replay661;
            const alreadyLogged0412 = !mayLog661 || await require('../models/WalletTransaction').exists({
              userId: providerId, bookingId: booking._id.toString(), type: 'credit_booking',
            });
            if (!alreadyLogged0412) await creditWallet({
              userId: providerId,
              userRole: providerRole,
              amount: netPayout,
              currency: currency.toUpperCase(),
              type: 'credit_booking',
              bookingId: booking._id.toString(),
              meta: { source: 'airwallex_webhook', autoPayout: false },
              // v23.1.330 — Daniel : "l'argent est venu direct dans mon wallet et
              // j'ai pu retirer, alors qu'il doit attendre la confirmation de fin
              // de service". CORRECTION : au PAIEMENT, le crédit est HISTORIQUE
              // SEULEMENT (withdrawable:false → n'incrémente PAS le solde
              // retirable). La libération (withdrawable:true) se fait UNIQUEMENT
              // à la confirmation du service par l'owner (confirmService ->
              // processProviderPayoutForBooking). Conforme au commentaire
              // "history-only" ci-dessus (le true était un bug).
              withdrawable: false,
            });
          }
        } catch (walletErr) {
          logger.warn(
            `[airwallex.webhook] wallet credit failed for booking ${booking._id}: ${walletErr?.message || walletErr}`,
          );
          softFailures.push(`wallet: ${walletErr?.message || walletErr}`);
        }

        // v23.1 — push FCM + email + bell to BOTH parties on payment success.
        // v448 — AUDIT anti-doublon : on n'envoie ces notifs QUE si CE webhook
        // vient de faire la transition vers payé (wasAlreadyPaid=false). Si la
        // résa était déjà payée (chemin sync /confirm passé avant), on saute →
        // plus de « Paiement reçu » en double (push + email).
        if (!wasAlreadyPaid) try {
          const { sendNotification } = require('../services/notificationSender');
          const providerRole2 = booking.walkerId ? 'walker' : 'sitter';
          const providerId2 = booking.walkerId
            ? booking.walkerId.toString()
            : (booking.sitterId ? booking.sitterId.toString() : null);
          const ownerId2 = booking.ownerId ? booking.ownerId.toString() : null;
          if (providerId2) {
            sendNotification({
              userId: providerId2,
              role: providerRole2,
              type: 'booking_paid',
              data: { bookingId: booking._id.toString(), providerRole: providerRole2 },
              actor: { role: 'owner', id: ownerId2 },
            }).catch((e) => {
              logger.warn(
                `[airwallex.webhook] booking_paid notif failed for ${providerRole2}=${providerId2} : ${e?.message || e}`,
              );
            });
          }
          if (ownerId2) {
            sendNotification({
              userId: ownerId2,
              role: 'owner',
              type: 'booking_paid_owner',
              data: { bookingId: booking._id.toString(), providerRole: providerRole2 },
              actor: { role: providerRole2, id: providerId2 },
            }).catch((e) => {
              logger.warn(
                `[airwallex.webhook] booking_paid_owner notif failed for owner=${ownerId2} : ${e?.message || e}`,
              );
            });
          }
        } catch (e) {
          logger.warn(`[airwallex.webhook] sendNotification failed : ${e.message}`);
        }

        // v22.4 — Bug A2 : push real-time event so the "Action requise" /
        // "Paiement reçu" banners refresh immediately (instead of waiting
        // up to 30s for the periodic refresh).
        // v23.1 part 53 — fix Daniel "walker n'a ni le badge ni le banner
        // Paiement reçu". Previously we only emitted to owner ; the
        // provider (walker/sitter) had to wait for the 30s polling tick
        // to see the green "Paiement reçu" banner. Now we emit to both
        // sides so the banner appears within ~1s for the provider too.
        // 661 — seulement par le gagnant de la transition (l'autre appel a déjà prévenu les deux apps).
        if (!wasAlreadyPaid) try {
          const { emitToUser } = require('../sockets/emitter'); // 612 (ZOE) — '../sockets' n'exporte PAS emitToUser : l'émission échouait en silence depuis avril (mesuré : 0 événement reçu)
          if (booking.ownerId) {
            emitToUser('owner', booking.ownerId.toString(), 'booking:paid', {
              bookingId: booking._id.toString(),
              paymentStatus: 'paid',
            });
          }
          if (booking.walkerId) {
            emitToUser('walker', booking.walkerId.toString(), 'booking:paid', {
              bookingId: booking._id.toString(),
              paymentStatus: 'paid',
            });
          } else if (booking.sitterId) {
            emitToUser('sitter', booking.sitterId.toString(), 'booking:paid', {
              bookingId: booking._id.toString(),
              paymentStatus: 'paid',
            });
          }
        } catch (e) {
          logger.warn(`[airwallex.webhook] booking:paid emit failed : ${e.message}`);
        }

        // v22.1 — Bug 14c : auto-message système dans le chat owner+provider
        // pour confirmer le paiement aux 2 parties, fiable (déclenché par
        // webhook, pas par UI conditionnel).
        // v23.1 — body localisé selon la langue de l'owner (was: hardcoded FR
        // → emoji prefix could render as empty in some Flutter setups).
        // 661 (FLO) — seulement par le gagnant de la transition « payée », ou à la relivraison d'un événement
        // dont le traitement avait échoué : la recherche « message déjà posté ? » ne protégeait pas de /confirm
        // qui postait au même moment (les deux lisaient « aucun »).
        if (!wasAlreadyPaid || replay661) try {
          const Conversation = require('../models/Conversation');
          const { emitToUser } = require('../sockets/emitter'); // 612 (ZOE) — '../sockets' n'exporte PAS emitToUser : l'émission échouait en silence depuis avril (mesuré : 0 événement reçu)

          const ownerId = booking.ownerId;
          const sitterId = booking.sitterId || null;
          const walkerId = booking.walkerId || null;
          const providerId = sitterId || walkerId;

          if (ownerId && providerId) {
            const providerField = sitterId ? 'sitterId' : 'walkerId';
            const providerRole  = sitterId ? 'sitter'   : 'walker';

            let conversation = await Conversation.findOne({
              ownerId,
              [providerField]: providerId,
            });

            if (!conversation) {
              conversation = await Conversation.create({
                ownerId,
                [providerField]: providerId,
                bookingId: booking._id,
              });
              logger.info(`[airwallex.webhook] conversation created ${conversation._id} for booking ${booking._id}`);
            }

            // v23.1 part 65 — Bug 4 : idempotency guard. Daniel reported
            // the auto chat messages appearing TWICE after payment. Root
            // cause : Airwallex retries the payment_intent.succeeded
            // webhook (or our /confirm endpoint runs in parallel) and
            // both code paths posted the system messages.
            //
            // Strategy : look for an existing system message that
            // mentions the booking id in its body OR whose timestamp is
            // very close to the current payment time. If we find one,
            // skip the message creation entirely. We use the booking id
            // as a stable marker — every payment has a unique booking
            // id, and we tag the metadata with `bookingId`. Falls back
            // to a body-substring match for legacy messages without
            // metadata.
            // 667 — même écriture unique que la confirmation immédiate (services/paymentChatMessages667).
            const posted667 = await require('../services/paymentChatMessages667').postPaymentMessages667({
              conversation, booking, intentId: piId, ownerId,
            });
            const skipSystemMessages = !posted667.created;
            const [systemMessage = null, rendezvousMessage = systemMessage] = posted667.messages;
            const localizedBody = systemMessage ? systemMessage.body : '';
            const rendezvousBody = rendezvousMessage ? rendezvousMessage.body : '';
            if (skipSystemMessages) {
              logger.info(`[airwallex.webhook] system messages already posted for booking ${booking._id} — skipping duplicates`);
            }

            // v23.1 part 65 — Bug 4 : skip ALL badge / socket / notif
            // logic when system messages were already posted to avoid
            // double pushes / double FCM / double emails on webhook
            // retry. Idempotent end-to-end.
            if (!skipSystemMessages && systemMessage && rendezvousMessage) {
              // v23.1 part 41 — fix Daniel "badge message marche pas" :
              // increment BOTH ownerUnreadCount and sitterUnreadCount.
              try {
                conversation.lastMessage = rendezvousBody;
                conversation.lastMessageAt = new Date();
                conversation.ownerUnreadCount = (conversation.ownerUnreadCount || 0) + 2;
                conversation.sitterUnreadCount = (conversation.sitterUnreadCount || 0) + 2;
                await conversation.save();
              } catch (e) {
                logger.warn(`[airwallex.webhook] conversation badge update failed : ${e.message}`);
              }

              // Push temps réel vers les 2 parties (les 2 messages).
              try {
                for (const msg of [systemMessage, rendezvousMessage]) {
                  emitToUser('owner', ownerId.toString(), 'message:new', {
                    conversationId: conversation._id.toString(),
                    message: msg.toObject(),
                  });
                  emitToUser(providerRole, providerId.toString(), 'message:new', {
                    conversationId: conversation._id.toString(),
                    message: msg.toObject(),
                  });
                }
              } catch (_) { /* socket non-critique */ }

              // Fire NEW_MESSAGE notification to BOTH parties.
              // 663 — sauf quand l'événement a déjà son push dédié (booking_paid / booking_paid_owner) : plus de
              // « Nouveau message de HoPetSit » en double (utils/systemChatPush663, coupe-circuit SYSTEM_CHAT_PUSH_663=off).
              if (require('../utils/systemChatPush663').shouldNotifySystemMessage('payment_confirmed')) try {
                const { sendNotification } = require('../services/notificationSender');
                const senderName = 'HoPetSit';
                const previewText = (localizedBody || '').slice(0, 120);
                await Promise.allSettled([
                  sendNotification({
                    userId: ownerId.toString(),
                    role: 'owner',
                    type: 'NEW_MESSAGE',
                    data: {
                      conversationId: conversation._id.toString(),
                      messageId: systemMessage._id.toString(),
                      senderName,
                      preview: previewText,
                    },
                    actor: { role: 'system', id: null },
                  }),
                  sendNotification({
                    userId: providerId.toString(),
                    role: providerRole,
                    type: 'NEW_MESSAGE',
                    data: {
                      conversationId: conversation._id.toString(),
                      messageId: systemMessage._id.toString(),
                      senderName,
                      preview: previewText,
                    },
                    actor: { role: 'system', id: null },
                  }),
                ]);
              } catch (e) {
                logger.warn(`[airwallex.webhook] system message notification failed: ${e.message}`);
              }

              logger.info(`✅ [airwallex.webhook] system message sent in conv ${conversation._id} (booking ${booking._id})`);
            }
          }
        } catch (e) {
          logger.error(`[airwallex.webhook] auto chat message failed : ${e.message}`);
        }

        // v23.1 — schedule payout for endDate + 24h (policy submitted to
        // Airwallex risk team). Previously this directly triggered the
        // payout, which violated the dispute window policy. The scheduler
        // will now release the funds once the 24h window has elapsed.
        // For legacy bookings whose endDate + 24h is already in the past,
        // schedulePayoutForBooking() releases immediately.
        try {
          const {
            schedulePayoutForBooking,
          } = require('./bookingController');
          if (typeof schedulePayoutForBooking === 'function') {
            await schedulePayoutForBooking(booking);
          }
        } catch (e) {
          logger.error(`[airwallex.webhook] payout scheduling failed : ${e.message}`);
          // 0412 (A10) — rejouable seulement si la PROGRAMMATION n'a pas été enregistrée (erreur de base).
          // Un versement déjà programmé / tenté a son propre balayage (payoutScheduler) : le webhook ne le
          // relance jamais, pour ne pas risquer deux ordres de versement.
          try {
            const fresh = await Booking.findById(booking._id).select('payoutStatus').lean();
            if (!fresh || !['scheduled', 'processing', 'completed', 'held', 'failed'].includes(String(fresh.payoutStatus || ''))) {
              softFailures.push(`payout: ${e.message}`);
            }
          } catch (_) { softFailures.push(`payout: ${e.message}`); }
        }

        // v23.1 — auto-create the Invoice so it appears under
        // "Mes Réservations → Factures" for owner + provider in real time.
        try {
          const {
            createInvoiceForBooking,
          } = require('./invoiceController');
          // Reload with populated parties so invoice can snapshot names/emails.
          const populated = await Booking.findById(booking._id)
            .populate('ownerId')
            .populate('sitterId')
            .populate('walkerId')
            .populate('petIds');
          await createInvoiceForBooking(populated);
        } catch (e) {
          logger.error(`[airwallex.webhook] invoice auto-creation failed : ${e.message}`);
          softFailures.push(`invoice: ${e.message}`);
        }
        break;
      }

      // 667 — CARTE REFUSÉE. Airwallex ne fait pas échouer l'intention : elle redevient « à payer » et c'est CET événement
      // qui part (aussi à la création de l'intention, sans essai : ignoré), plus `payment_attempt.*` si le webhook y est
      // abonné. Une ligne au journal de l'admin par essai ; ni l'état de la réservation ni personne n'est touché.
      case 'payment_intent.requires_payment_method':
      case 'payment_attempt.authentication_failed':
      case 'payment_attempt.authorization_failed':
      case 'payment_attempt.capture_failed':
      case 'payment_attempt.failed_to_process':
      case 'payment_attempt.risk_declined':
      case 'payment_attempt.expired': {
        const isAttempt667 = eventName.startsWith('payment_attempt.');
        const attempt667 = isAttempt667 ? data : (data?.latest_payment_attempt || null);
        const intentId667 = isAttempt667 ? data?.payment_intent_id : data?.id;
        if (!attempt667 || !intentId667) break;
        const booking667 = await findBookingForIntent0412(intentId667, { ...(data?.metadata || {}) });
        if (!booking667) break; // achat de la boutique : pas une réservation, pas journalisé ici (règle du 04/12)
        await require('../services/cardAttempts667').recordFailed(attempt667, {
          booking: booking667, intentId: intentId667, eventName, force: isAttempt667,
        });
        break;
      }

      case 'payment_intent.failed':
      case 'payment_intent.cancelled': {
        const piId = data?.id || data?.payment_intent_id;
        if (!piId) break;
        const isFailed = eventName === 'payment_intent.failed';
        const piMetadata = { ...(data?.metadata || {}) };
        const purchaseType = String(piMetadata.type || '').toLowerCase();
        // 0412 (A10) — même repli que pour un paiement réussi, réservé aux intentions de réservation.
        const booking = await findBookingForIntent0412(piId, piMetadata);
        if (!booking) {
          // 0412 (A9) — échec / abandon d'une intention qui n'est rattachée à aucune réservation. Les achats de
          // la boutique (abonnement, boost…) ne sont pas des réservations : ils ne sont pas journalisés ici.
          if (!purchaseType || purchaseType === 'booking') {
            journal0412({ code: isFailed ? 'INTENT_FAILED_NO_BOOKING' : 'INTENT_CANCELLED_NO_BOOKING', eventName, data });
          }
          break;
        }
        // 0412 (A9) — ligne au journal des refus (échec ou abandon), avec le code d'erreur d'Airwallex s'il existe.
        journal0412({
          code: isFailed ? `INTENT_FAILED${failureCode0412(data) ? `:${failureCode0412(data)}` : ''}` : 'INTENT_CANCELLED',
          eventName, data, booking, message: failureMessage0412(data),
        });
        // v599 — FLO : un failed/cancelled TARDIF n'écrase jamais une
        // réservation déjà payée (cf. utils/webhookPaidGuard599.js).
        const nextStatus = failedEventStatus(booking, eventName);
        if (!nextStatus) {
          logger.info(
            `[airwallex.webhook] ${eventName} ignoré pour booking ${booking._id} : déjà payée`,
          );
          break;
        }
        // Un événement d'une ANCIENNE intention (détachée ou remplacée depuis) ne touche pas au paiement en
        // cours : comme avant le 04/12, seul l'événement de l'intention ACTUELLE change l'état. Le repli par
        // metadata.bookingId ne sert ici qu'au journal.
        if (String(booking.airwallexPaymentIntentId || '') !== String(piId)) {
          logger.info(`[airwallex.webhook] ${eventName} d'une ancienne intention (${piId}) ignoré pour booking ${booking._id}`);
          break;
        }
        booking.paymentStatus = nextStatus;
        await booking.save();
        // v23.1.317 — Daniel (audit) : restituer le crédit fidélité/parrainage
        // consommé si le paiement n'aboutit pas (sinon l'owner le perd).
        try {
          const { restoreLoyaltyDiscount } = require('../services/loyaltyService');
          await restoreLoyaltyDiscount(booking._id);
        } catch (_) { /* best-effort */ }
        logger.warn(`⚠️ [airwallex.webhook] booking ${booking._id} → ${booking.paymentStatus}`);
        // 0412 (B1) — paiement ÉCHOUÉ (pas un abandon) : le PROPRIÉTAIRE seul est prévenu (cloche + push +
        // e-mail) : « Le paiement n'est pas passé. Rien n'a été débité. Tu peux réessayer. », lien vers le
        // paiement de la réservation. Une seule fois par intention. Coupe-circuit : PAYMENT_FAILED_NOTIFY_0412=off.
        if (isFailed) {
          try {
            await notifyPaymentFailed0412(booking, piId);
          } catch (e) {
            logger.warn(`[airwallex.webhook] payment_failed notif : ${e?.message || e}`);
          }
        }
        break;
      }

      // ─── Payouts (sitter cut) ──────────────────────────────────────────
      // Airwallex names these events `payment.*` (not `payout.*`) — they
      // refer to outgoing payments from our wallet to a beneficiary.
      // payment.dispatched = bank received it → payout completed
      // payment.failed     = could not be sent
      // payment.recalled   = bank returned the funds after dispatch
      case 'payment.dispatched':
      case 'payout.succeeded':       // legacy / alternative naming
      case 'payout.completed': {
        const payoutId = data?.id;
        if (!payoutId) break;
        // v23.1 part 82 — try booking payout first ; fall back to wallet
        // withdrawal payout if no booking matches.
        const booking = await Booking.findOne({ airwallexPayoutId: payoutId });
        if (booking) {
          booking.payoutStatus = 'completed';
          booking.payoutCompletedAt = new Date();
          await booking.save();
          logger.info(`✅ [airwallex.webhook] payout ${payoutId} → booking ${booking._id} marked paid out`);
          // Notify the provider that the money landed in their bank.
          try {
            const { sendNotification } = require('../services/notificationSender');
            const providerRole = booking.walkerId ? 'walker' : 'sitter';
            const providerId = booking.walkerId
              ? booking.walkerId.toString()
              : (booking.sitterId ? booking.sitterId.toString() : null);
            if (providerId) {
              const amt = booking.pricing?.netPayout || 0;
              const cur = (booking.pricing?.currency || 'EUR').toUpperCase();
              await sendNotification({
                userId: providerId,
                role: providerRole,
                type: 'payout_completed',
                data: {
                  bookingId: booking._id.toString(),
                  amount: String(amt),
                  currency: cur,
                  payoutId,
                },
                actor: { role: 'system', id: null },
              });
            }
          } catch (e) {
            logger.warn(`[airwallex.webhook] payout notif failed : ${e.message}`);
          }
          break;
        }
        // Wallet withdrawal payout case
        try {
          const WalletTransaction = require('../models/WalletTransaction');
          // 21/12/2026 (FLO, V4) — FINANCE_V4=on : passage à « completed » dans l'ordre seulement (jamais après un
          // rejet déjà recrédité), une seule fois, notification seulement sur le vrai changement.
          if (require('../utils/financeV4Switch').isOn()) {
            const t = await require('../services/withdrawalTransitionsV4').markCompleted(
              { referenceId: payoutId }, { source: 'webhook', proof: `Airwallex ${eventName} ${payoutId}` });
            if (t.changed) {
              const { sendNotification } = require('../services/notificationSender');
              await sendNotification({
                userId: t.doc.userId.toString(), role: t.doc.userRole, type: 'withdrawal_completed',
                data: { transactionId: t.doc._id.toString(), amount: String(t.doc.amount), currency: (t.doc.currency || 'EUR').toUpperCase() },
                actor: { role: 'system', id: null },
              });
            }
            break;
          }
          const wd = await WalletTransaction.findOne({
            referenceId: payoutId,
            type: 'debit_withdrawal',
          });
          if (wd) {
            wd.status = 'completed';
            wd.completedAt = new Date();
            await wd.save();
            const { sendNotification } = require('../services/notificationSender');
            await sendNotification({
              userId: wd.userId.toString(),
              role: wd.userRole,
              type: 'withdrawal_completed',
              data: {
                transactionId: wd._id.toString(),
                amount: String(wd.amount),
                currency: (wd.currency || 'EUR').toUpperCase(),
              },
              actor: { role: 'system', id: null },
            });
            logger.info(`✅ [airwallex.webhook] withdrawal ${wd._id} → completed (Airwallex payout ${payoutId})`);
          }
        } catch (e) {
          logger.warn(`[airwallex.webhook] withdrawal completion notif failed : ${e.message}`);
        }
        break;
      }

      case 'payment.failed':
      case 'payment.recalled':
      case 'payout.failed': {
        const payoutId = data?.id;
        if (!payoutId) break;
        const booking = await Booking.findOne({ airwallexPayoutId: payoutId });
        if (booking) {
          booking.payoutStatus = 'failed';
          booking.payoutError =
            (data?.failure_reason || data?.last_error || `airwallex ${eventName}`).toString();
          await booking.save();
          logger.error(
            `❌ [airwallex.webhook] payout ${payoutId} (${eventName}) for booking ${booking._id} : ${booking.payoutError}`,
          );
          // Notify provider that the bank rejected the transfer.
          try {
            const { sendNotification } = require('../services/notificationSender');
            const providerRole = booking.walkerId ? 'walker' : 'sitter';
            const providerId = booking.walkerId
              ? booking.walkerId.toString()
              : (booking.sitterId ? booking.sitterId.toString() : null);
            if (providerId) {
              await sendNotification({
                userId: providerId,
                role: providerRole,
                type: 'payout_failed',
                data: {
                  bookingId: booking._id.toString(),
                  reason: booking.payoutError,
                },
                actor: { role: 'system', id: null },
              });
            }
          } catch (_) { /* non-critical */ }
          break;
        }
        // Wallet withdrawal failure
        try {
          const WalletTransaction = require('../models/WalletTransaction');
          // ZOE 04/12 — passage à « failed » ATOMIQUE et une seule fois. Depuis que le webhook se rejoue (A10 :
          // traitement interrompu → relivraison retraitée), un simple findOne + save recréditait le portefeuille
          // à CHAQUE passage (interruption entre le crédit et la marque « done » = solde rendu deux fois).
          // Seul le passage qui fait réellement la transition recrédite et prévient.
          if (require('../utils/financeV4Switch').isOn()) {
            // 21/12/2026 (FLO, V4) — rejet / retour bancaire : recrédit UNE fois, transition dans l'ordre seulement.
            const t = await require('../services/withdrawalTransitionsV4').markFailed(
              { referenceId: payoutId },
              { source: 'webhook', reason: (data?.failure_reason || data?.last_error || eventName).toString(), proof: `Airwallex ${eventName} ${payoutId}` });
            if (t.changed) {
              const { sendNotification } = require('../services/notificationSender');
              await sendNotification({
                userId: t.doc.userId.toString(), role: t.doc.userRole, type: 'withdrawal_failed',
                data: { transactionId: t.doc._id.toString(), amount: String(t.doc.amount), currency: (t.doc.currency || 'EUR').toUpperCase(), reason: t.doc.failureReason },
                actor: { role: 'system', id: null },
              });
            }
            break;
          }
          const wd = await WalletTransaction.findOneAndUpdate(
            { referenceId: payoutId, type: 'debit_withdrawal', status: { $ne: 'failed' } },
            { $set: { status: 'failed', failureReason: (data?.failure_reason || data?.last_error || eventName).toString() } },
            { new: true },
          );
          if (wd) {
            // Re-credit the wallet so the user can retry.
            const Model = wd.userRole === 'walker'
              ? require('../models/Walker')
              : require('../models/Sitter');
            await Model.findByIdAndUpdate(wd.userId, {
              $inc: { walletBalance: Math.abs(wd.amount) },
            });
            const { sendNotification } = require('../services/notificationSender');
            await sendNotification({
              userId: wd.userId.toString(),
              role: wd.userRole,
              type: 'withdrawal_failed',
              data: {
                transactionId: wd._id.toString(),
                amount: String(wd.amount),
                currency: (wd.currency || 'EUR').toUpperCase(),
                reason: wd.failureReason,
              },
              actor: { role: 'system', id: null },
            });
            logger.error(
              `❌ [airwallex.webhook] withdrawal ${wd._id} failed (${wd.failureReason}) — balance restored.`,
            );
          }
        } catch (_) { /* non-critical */ }
        break;
      }

      // ─── Beneficiary side-effects (rare) ───────────────────────────────
      case 'beneficiary.created':
      case 'beneficiary.updated':
        // Already handled inline in iban routes ; no-op here.
        break;

      default:
        logger.info(`[airwallex.webhook] unhandled event ${eventName}`);
    }

    // 0412 (A10) — une étape « tolérée » d'un paiement de réservation a échoué : l'événement doit être rejoué.
    if (replayOn && softFailures.length) {
      const err = new Error(`étapes en échec : ${softFailures.join(' | ')}`);
      err.soft0412 = true;
      throw err;
    }
    await settleMark('done');
    return res.status(200).json({ received: true });
  } catch (e) {
    logger.error(`[airwallex.webhook] handler error : ${e.message}`);
    if (replayOn && eventId) {
      // 0412 (A10) — marque « failed » + 500 : Airwallex relivre l'événement et la relivraison retraite.
      // Borné par WEBHOOK_MAX_ATTEMPTS_0412 (au-delà : 200, ligne WEBHOOK_GAVE_UP au journal).
      await settleMark('failed', e);
      journal0412({ code: e.soft0412 ? 'WEBHOOK_STEP_FAILED' : 'WEBHOOK_PROCESSING_ERROR', eventName, data, message: e.message, httpStatus: 500 });
      return res.status(500).json({ received: false, retry: true });
    }
    // Return 200 anyway so Airwallex doesn't retry endlessly on transient
    // bugs ; we have logs to investigate.
    return res.status(200).json({ received: true, error: e.message });
  }
};

module.exports = { handleAirwallexWebhook, findBookingForIntent0412, notifyPaymentFailed0412 };
// touch Sitter/Walker imports to silence lint (kept for future enrichments)
void Sitter; void Walker;
