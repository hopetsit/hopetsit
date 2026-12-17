/**
 * v503 — Apple In-App Purchase (StoreKit 2) : vérification + crédit.
 *
 * Contrat (cf Downloads/HoPetSit_Backend_Apple_IAP_Etape_B_v503.pdf) :
 *  - L'app iOS (build 23.1.503) envoie après chaque achat/restauration :
 *      POST /apple-iap/validate { productId, transactionId,
 *        originalTransactionId: null, jws, source }
 *  - Le `jws` est le token SIGNÉ PAR APPLE (serverVerificationData StoreKit 2).
 *    On le vérifie LOCALEMENT (Option A du plan) avec la lib officielle
 *    @apple/app-store-server-library (chaîne x5c → racines Apple embarquées
 *    dans backend/certs/apple/*.cer). Zéro appel réseau, zéro clé .p8 requise.
 *  - environment Sandbox ET Production acceptés (indispensable pour la
 *    review Apple qui achète en sandbox sur le build de prod).
 *  - Crédit : on RÉUTILISE purchaseActivationController (même logique que le
 *    webhook Airwallex, provider 'apple_iap', idempotent sur transactionId).
 *
 * ⚠️ bundle iOS = com.cardellihermanos.hopetsit (renommé sur le Mac, PAS
 * com.hopetsit.app) — un mauvais bundleId ferait échouer TOUTES les
 * validations.
 */

const fs = require('fs');
const path = require('path');
const logger = require('../utils/logger');

const APPLE_BUNDLE_ID =
  process.env.APPLE_BUNDLE_ID || 'com.cardellihermanos.hopetsit';
// App Store ID numérique de l'app (App Store Connect) — requis par la lib
// pour vérifier les NOTIFICATIONS en Production.
const APPLE_APP_APPLE_ID = Number(process.env.APPLE_APP_APPLE_ID || 6763645719);

// ── Mapping Product ID → crédit (source : PDF étape B, tableau §3) ──────────
// kind 'subscription' → activateSubscriptionFromWebhook (plan + intervalDays)
// kind 'pawspot'      → activatePawSpotFromWebhook (days)
// kind 'boost'        → activateBoostFromWebhook (tier + days)
// v508 — `price` = prix catalogue EUR App Store, enregistré dans la compta
// admin (payments/boostPurchases provider 'apple_iap'). NB : Apple encaisse,
// prend sa commission (15-30 %) puis verse le net sur le compte bancaire —
// ces montants sont donc EXCLUS du solde retirable Airwallex côté admin.
const PRODUCT_MAP = {
  hopetsit_pawfollow_monthly: { kind: 'subscription', plan: 'monthly', intervalDays: 30, price: 4.99 },
  hopetsit_pawfollow_yearly: { kind: 'subscription', plan: 'yearly', intervalDays: 365, price: 49.99 },
  hopetsit_pawfamily_monthly: { kind: 'subscription', plan: 'family', intervalDays: 30, price: 9.99 },
  hopetsit_pawfamily_yearly: { kind: 'subscription', plan: 'family_yearly', intervalDays: 365, price: 69.99 },
  hopetsit_pawspot_monthly: { kind: 'pawspot', days: 30, price: 4.99 },
  hopetsit_pawspot_yearly: { kind: 'pawspot', days: 365, price: 39.99 },
  hopetsit_pawpremium_monthly: { kind: 'subscription', plan: 'premium_monthly', intervalDays: 30, price: 7.99 },
  hopetsit_pawpremium_yearly: { kind: 'subscription', plan: 'premium_yearly', intervalDays: 365, price: 59.99 },
  // Tiers réels de l'app : bronze 3 j / silver 7 j / platinum 30 j
  // (gold 15 j masqué sur iOS — pas de produit Apple).
  hopetsit_pawboost_t1: { kind: 'boost', tier: 'bronze', days: 3, price: 3.99 },
  hopetsit_pawboost_t2: { kind: 'boost', tier: 'silver', days: 7, price: 9.99 },
  hopetsit_pawboost_t3: { kind: 'boost', tier: 'platinum', days: 30, price: 19.99 },
};

// ── Vérificateurs Apple (Production + Sandbox), construits paresseusement ───
let _verifiers = null;

function _loadAppleRootCerts() {
  const dir = path.join(__dirname, '..', '..', 'certs', 'apple');
  const certs = [];
  try {
    for (const f of fs.readdirSync(dir)) {
      if (f.toLowerCase().endsWith('.cer')) {
        certs.push(fs.readFileSync(path.join(dir, f)));
      }
    }
  } catch (e) {
    logger.error(`[appleIap] certs Apple introuvables dans ${dir} : ${e.message}`);
  }
  return certs;
}

function _getVerifiers() {
  if (_verifiers) return _verifiers;
  const { SignedDataVerifier, Environment } = require('@apple/app-store-server-library');
  const certs = _loadAppleRootCerts();
  if (!certs.length) {
    throw new Error('Aucun certificat racine Apple (backend/certs/apple/*.cer)');
  }
  const enableOnlineChecks = false; // pas d'OCSP réseau
  _verifiers = {
    production: new SignedDataVerifier(
      certs, enableOnlineChecks, Environment.PRODUCTION, APPLE_BUNDLE_ID, APPLE_APP_APPLE_ID,
    ),
    sandbox: new SignedDataVerifier(
      certs, enableOnlineChecks, Environment.SANDBOX, APPLE_BUNDLE_ID, APPLE_APP_APPLE_ID,
    ),
  };
  return _verifiers;
}

/**
 * Vérifie + décode un JWS de transaction StoreKit 2 (Production PUIS Sandbox).
 * @returns {Promise<{payload: object, environment: 'Production'|'Sandbox'}>}
 * @throws si la signature/le bundle/l'environnement ne collent pas.
 */
async function verifySignedTransaction(jws) {
  const v = _getVerifiers();
  try {
    const payload = await v.production.verifyAndDecodeTransaction(jws);
    return { payload, environment: 'Production' };
  } catch (prodErr) {
    try {
      const payload = await v.sandbox.verifyAndDecodeTransaction(jws);
      return { payload, environment: 'Sandbox' };
    } catch (sbErr) {
      logger.warn(
        `[appleIap] JWS invalide (prod: ${prodErr?.message} / sandbox: ${sbErr?.message})`,
      );
      throw new Error('Transaction Apple invalide (signature/bundle/environnement).');
    }
  }
}

/**
 * Vérifie + décode un signedPayload de notification V2 (Production PUIS Sandbox).
 */
async function verifySignedNotification(signedPayload) {
  const v = _getVerifiers();
  try {
    return await v.production.verifyAndDecodeNotification(signedPayload);
  } catch (_) {
    return v.sandbox.verifyAndDecodeNotification(signedPayload);
  }
}

/**
 * Crédite l'utilisateur pour une transaction Apple VÉRIFIÉE.
 * Réutilise purchaseActivationController (provider 'apple_iap', idempotent).
 * @param {{userId: string, role: string, productId: string,
 *          transactionId: string, originalTransactionId: string}} p
 */
/**
 * v566 — prix RÉEL d'une transaction Apple signée. `price` est exprimé en
 * MILLI-unités de la devise (4990 = 4,99) ; `storefront` = pays du store
 * (ISO-3, ex. FRA / USA). Renvoie amount = null si Apple ne fournit pas le
 * prix (on retombe alors sur le prix catalogue, ligne « estimé »).
 */
function storeInfoFromPayload(payload, environment) {
  const milli = Number(payload?.price);
  const hasPrice = payload?.price !== undefined && payload?.price !== null
    && Number.isFinite(milli) && milli >= 0 && !!payload?.currency;
  return {
    amount: hasPrice ? Math.round(milli / 10) / 100 : null,
    currency: hasPrice ? String(payload.currency).toUpperCase() : '',
    storefront: String(payload?.storefront || ''),
    environment: String(environment || payload?.environment || ''),
  };
}

async function creditForTransaction({
  userId, role, productId, transactionId, originalTransactionId, store,
}) {
  const mapping = PRODUCT_MAP[productId];
  if (!mapping) throw new Error(`productId Apple inconnu : ${productId}`);

  // v566 — montant RÉEL payé dans le store (sinon prix catalogue EUR).
  const info = store || {};
  const real = info.amount !== null && info.amount !== undefined;
  const lineAmount = real ? info.amount : mapping.price;
  const lineCurrency = real ? info.currency : 'EUR';
  // Sandbox = review Apple / tests : tracé, mais à EXCLURE des revenus.
  const sandbox = String(info.environment || '') === 'Sandbox';
  const storeFields = {
    ...(real ? { amountSource: 'store' } : {}),
    platform: 'ios',
    ...(info.environment ? { environment: info.environment } : {}),
    ...(info.storefront ? { storefront: info.storefront } : {}),
    ...(originalTransactionId ? { originalTransactionId: String(originalTransactionId) } : {}),
    ...(sandbox ? { excludedFromRevenue: true } : {}),
  };

  // 17/12/2026 (BOB) — Agnès : l'achat Apple du 26/10 (profil promeneur) a été
  // « restauré » le 17/12 depuis son profil gardien → un 2e an crédité et un
  // 2e 59,99 € compté, sans nouvel argent. Une transaction Apple déjà créditée
  // sur UN AUTRE profil n'est jamais recréditée : on se contente d'aligner les
  // profils de la même personne (même e-mail), comme après un vrai achat.
  if (mapping.kind !== 'boost') {
    try {
      const UserSubscription = require('../models/UserSubscription');
      const tx = String(transactionId);
      const holder = await UserSubscription.findOne({
        userId: { $ne: userId },
        $or: [{ 'history.paymentId': tx }, { 'payments.paymentIntentId': tx }],
      }).select('userId userModel').lean();
      if (holder) {
        logger.info(`[apple-iap] tx ${tx} déjà créditée sur ${holder.userModel}:${holder.userId} → pas de 2e crédit pour ${role}:${userId}`);
        try {
          const { syncSubscriptionAcrossRoles } = require('../models/UserSubscription');
          if (typeof syncSubscriptionAcrossRoles === 'function') {
            await syncSubscriptionAcrossRoles(holder.userId, holder.userModel);
          }
        } catch (_) { /* alignement best-effort */ }
        return { alreadyActivated: true, creditedElsewhere: true };
      }
    } catch (e) {
      logger.warn(`[apple-iap] contrôle « déjà créditée ailleurs » impossible (${e && e.message}) — on continue`);
    }
  }

  const {
    activateSubscriptionFromWebhook,
    activateBoostFromWebhook,
    activatePawSpotFromWebhook,
  } = require('../controllers/purchaseActivationController');

  let result;
  if (mapping.kind === 'subscription') {
    result = await activateSubscriptionFromWebhook({
      piId: transactionId,
      metadata: {
        userId,
        role,
        plan: mapping.plan,
        intervalDays: mapping.intervalDays,
        currency: 'EUR',
        provider: 'apple_iap',
      },
    });
  } else if (mapping.kind === 'pawspot') {
    result = await activatePawSpotFromWebhook({
      piId: transactionId,
      metadata: { userId, role, days: mapping.days, provider: 'apple_iap' },
    });
  } else {
    result = await activateBoostFromWebhook({
      piId: transactionId,
      metadata: {
        userId,
        role,
        tier: mapping.tier,
        days: mapping.days,
        provider: 'apple_iap',
        // v508 — prix enregistré dans boostPurchases.amount ; v566 — prix
        // RÉEL du store + devise, pays, environnement (Sandbox = exclu).
        currency: lineCurrency,
        amount: lineAmount,
        ...storeFields,
      },
    });
  }

  // v508 — comptabilité admin : enregistre le paiement (prix catalogue) dans
  // sub.payments avec provider 'apple_iap' → visible dans Mes revenus /
  // Comptabilité / Activité boutique, et EXCLU du solde retirable Airwallex.
  // Idempotent : paymentIntentId = transactionId Apple.
  const newlyCredited = !(result?.alreadyActivated || result?.deduplicated);

  // 04/10/2026 (FLO) — e-mail interne « 💰 Paiement reçu » pour un achat
  // intégré Apple VALIDÉ côté serveur (transaction signée vérifiée). Clé
  // `apple:<transactionId>` → un seul e-mail même si l'app renvoie la même
  // transaction. Sandbox = marqué test. Arrière-plan, jamais bloquant.
  try {
    const alertType = mapping.kind === 'subscription'
      ? 'subscription_purchase'
      : mapping.kind === 'pawspot' ? 'pawspot_purchase' : 'boost_purchase';
    require('./paymentAlert0410').alertShopPayment({
      key: `apple:${transactionId}`,
      type: alertType,
      metadata: {
        userId, role, plan: mapping.plan, tier: mapping.tier, platform: 'ios',
      },
      amount: lineAmount,
      currency: lineCurrency,
      provider: 'apple',
      environment: info.environment,
      reference: `Apple ${transactionId}${real ? '' : ' (prix catalogue, montant réel non transmis)'}`,
    });
  } catch (_) { /* jamais bloquant */ }

  if (newlyCredited && mapping.kind !== 'boost' && (mapping.price || real)) {
    try {
      const UserSubscription = require('../models/UserSubscription');
      const userModel = role === 'walker' ? 'Walker' : role === 'sitter' ? 'Sitter' : 'Owner';
      const sub = await UserSubscription.findOne({ userId, userModel });
      if (sub && !(sub.payments || []).some((pm) => pm.paymentIntentId === String(transactionId))) {
        sub.payments = sub.payments || [];
        sub.payments.push({
          plan: mapping.kind === 'pawspot'
            ? (mapping.days >= 365 ? 'pawspot_yearly' : 'pawspot_monthly')
            : mapping.plan,
          amount: lineAmount,
          currency: lineCurrency,
          paidAt: new Date(),
          paymentProvider: 'apple_iap',
          paymentIntentId: String(transactionId),
          transactionId: String(transactionId),
          ...storeFields,
        });
        await sub.save();
      }
    } catch (e) {
      logger.warn(`[appleIap] enregistrement compta payments raté : ${e.message}`);
    }
  }

  // Lien webhook : mémorise l'originalTransactionId sur la sub du rôle
  // (abonnements/pawspot — les boosts consommables ne se renouvellent pas).
  if (originalTransactionId && mapping.kind !== 'boost') {
    try {
      const UserSubscription = require('../models/UserSubscription');
      const userModel = role === 'walker' ? 'Walker' : role === 'sitter' ? 'Sitter' : 'Owner';
      await UserSubscription.updateOne(
        { userId, userModel },
        { $set: { appleOriginalTransactionId: String(originalTransactionId) } },
      );
    } catch (e) {
      logger.warn(`[appleIap] set appleOriginalTransactionId failed : ${e.message}`);
    }
  }

  return result;
}

/**
 * Webhook App Store Server Notifications V2 : renouvellements, remboursements…
 * Retrouve l'abonné via appleOriginalTransactionId (posé au 1er achat).
 */
async function handleNotification(signedPayload) {
  const notif = await verifySignedNotification(signedPayload);
  const type = notif?.notificationType || '';
  const subtype = notif?.subtype || '';

  // Décode la transaction jointe (si présente) pour productId + ids.
  let tx = null;
  let txEnvironment = String(notif?.data?.environment || '');
  const signedTx = notif?.data?.signedTransactionInfo;
  if (signedTx) {
    try {
      const decoded = await verifySignedTransaction(signedTx);
      tx = decoded.payload;
      txEnvironment = decoded.environment || txEnvironment;
    } catch (e) {
      logger.warn(`[appleIap][webhook] signedTransactionInfo invalide : ${e.message}`);
    }
  }
  const originalTransactionId = String(
    tx?.originalTransactionId || notif?.data?.originalTransactionId || '',
  );
  const productId = tx?.productId || '';

  logger.info(
    `[appleIap][webhook] ${type}${subtype ? `/${subtype}` : ''} product=${productId} otid=${originalTransactionId}`,
  );
  if (!originalTransactionId) return { handled: false, reason: 'no originalTransactionId' };

  const UserSubscription = require('../models/UserSubscription');
  const sub = await UserSubscription.findOne({
    appleOriginalTransactionId: originalTransactionId,
  });
  if (!sub) {
    logger.warn(`[appleIap][webhook] aucun abonné pour otid=${originalTransactionId}`);
    return { handled: false, reason: 'subscriber not found' };
  }
  const role = String(sub.userModel || 'Owner').toLowerCase();

  const RENEW_TYPES = ['DID_RENEW', 'SUBSCRIBED', 'DID_CHANGE_RENEWAL_STATUS', 'OFFER_REDEEMED'];
  const REVOKE_TYPES = ['EXPIRED', 'REFUND', 'REVOKE', 'GRACE_PERIOD_EXPIRED'];

  if (RENEW_TYPES.includes(type) && tx && PRODUCT_MAP[productId]) {
    // DID_CHANGE_RENEWAL_STATUS sans nouvelle transaction facturée = no-op
    // (le crédit est idempotent sur transactionId de toute façon).
    if (type === 'DID_CHANGE_RENEWAL_STATUS') return { handled: true, noop: true };
    await creditForTransaction({
      userId: String(sub.userId),
      role,
      productId,
      transactionId: String(tx.transactionId),
      originalTransactionId,
      // v566 — prix réel du renouvellement (devise / pays / environnement).
      store: storeInfoFromPayload(tx, txEnvironment),
    });
    return { handled: true, credited: true };
  }

  if (REVOKE_TYPES.includes(type)) {
    // v566 — REFUND : on date le remboursement sur la ligne de paiement de
    // la transaction remboursée (la comptabilité pourra la sortir des
    // revenus). Idempotent : une ligne déjà datée n'est pas re-datée.
    if (type === 'REFUND' && tx?.transactionId) {
      const refundedAt = tx.revocationDate ? new Date(Number(tx.revocationDate)) : new Date();
      const line = (sub.payments || []).find(
        (pm) => String(pm.paymentIntentId || '') === String(tx.transactionId),
      );
      if (line && !line.refundedAt) line.refundedAt = refundedAt;
      // 04/10/2026 (FLO) — e-mail interne « ↩️ Remboursement » (Apple).
      try {
        const m = PRODUCT_MAP[productId] || {};
        require('./paymentAlert0410').alertShopPayment({
          key: `apple-refund:${tx.transactionId}`,
          kind: 'refund',
          type: m.kind === 'pawspot' ? 'pawspot_purchase'
            : m.kind === 'boost' ? 'boost_purchase' : 'subscription_purchase',
          metadata: {
            userId: String(sub.userId), role, plan: m.plan, tier: m.tier, platform: 'ios',
          },
          amount: line ? line.amount : m.price,
          currency: line ? line.currency : 'EUR',
          provider: 'apple',
          environment: txEnvironment,
          reference: `Apple ${tx.transactionId}`,
        });
      } catch (_) { /* jamais bloquant */ }
    }
    // Coupe le timer correspondant au produit (ou tous si produit inconnu).
    const now = new Date();
    const mapping = PRODUCT_MAP[productId];
    const kind = mapping?.kind;
    const plan = mapping?.plan || '';
    if (kind === 'pawspot') {
      sub.pawspotExpiry = now;
    } else if (plan === 'family' || plan === 'family_yearly') {
      sub.familyExpiry = now;
    } else if (plan.startsWith('premium')) {
      sub.premiumExpiry = now;
      sub.currentPeriodEnd = now;
      sub.pawspotExpiry = now;
    } else if (kind === 'subscription') {
      sub.currentPeriodEnd = now;
    } else {
      // Produit inconnu dans la notification → prudence : individuel only.
      sub.currentPeriodEnd = now;
    }
    await sub.save();
    logger.info(`[appleIap][webhook] ${type} → timers coupés (${sub.userModel} ${sub.userId})`);
    return { handled: true, revoked: true };
  }

  return { handled: true, ignoredType: type };
}

module.exports = {
  PRODUCT_MAP,
  verifySignedTransaction,
  verifySignedNotification,
  storeInfoFromPayload,
  creditForTransaction,
  handleNotification,
};
