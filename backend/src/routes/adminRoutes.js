const express = require('express');
const { retryBookingPayout, resolveDispute, adminReleasePayout669 } = require('../controllers/bookingController');
const { requireAuth, requireRole } = require('../middleware/auth');
const Booking = require('../models/Booking');
const Sitter = require('../models/Sitter');
const Owner = require('../models/Owner');
const Walker = require('../models/Walker');
const Pet = require('../models/Pet');
const { decrypt } = require('../utils/encryption');
const { sendTestEmail } = require('../services/emailService');
const pricingService = require('../services/pricingService');
const serviceCatalogService = require('../services/serviceCatalogService');
const mapPoiSeedService = require('../services/mapPoiSeedService');
const logger = require('../utils/logger');
const { isInternalEmail } = require('../utils/userCounts'); // 08/12 — paiements de test interne repérés

const router = express.Router();

// ─── ADMIN AUTH MIDDLEWARE ───────────────────────────────────────────────────
// JWT-based: requireAuth verifies token, requireRole('admin') checks payload.role.
// Admin JWTs are issued by POST /auth/admin/login (see authController.adminLogin).
const requireAdmin = [requireAuth, requireRole('admin')];
const { auditAdmin } = require('../middleware/auditAdmin');

// v565 — lot admin (points 21/31/24). Helpers partagés par les listes et les
// détails : e-mail en clair (decrypt tolère le texte brut historique), chronologie
// de remise/rendu (contrat §7) reconstruite depuis `handover` + horodatages.
const _plainEmail = (v) => {
  try { return decrypt(v || '') || ''; } catch (_) { return ''; }
};
const _withPlainEmail = (u) => (u ? { ...u, email: _plainEmail(u.email) } : u);
const _slimUser = (u) => (u ? { _id: u._id, name: u.name || '', email: _plainEmail(u.email) } : null);
const _adminTimeline = (b) => {
  if (!b) return [];
  const h = b.handover || {};
  const steps = [];
  const push = (step, at, by) => { if (at) steps.push({ step, at, by: by || null }); };
  push('planned', b.paidAt || b.createdAt, 'system');
  push('picked_up', h.pickupProviderAt || (b.pickupProof && b.pickupProof.at) || b.serviceStartedAt, 'provider');
  if (h.pickupOwnerConfirmedAt) push('pickup_confirmed', h.pickupOwnerConfirmedAt, 'owner');
  else if (h.pickupAutoConfirmedAt) push('pickup_confirmed', h.pickupAutoConfirmedAt, 'auto');
  push('returned', h.returnProviderAt || (b.returnProof && b.returnProof.at) || b.serviceEndedAt, 'provider');
  if (h.returnOwnerConfirmedAt) push('return_confirmed', h.returnOwnerConfirmedAt, 'owner');
  else if (h.returnAutoConfirmedAt) push('return_confirmed', h.returnAutoConfirmedAt, 'auto');
  else if (b.ownerConfirmedAt) push('return_confirmed', b.ownerConfirmedAt, 'owner');
  if (b.status === 'completed') push('completed', b.completedAt || b.updatedAt, 'system');
  return steps;
};

// ─── SMTP TEST ───────────────────────────────────────────────────────────────
// POST /admin/test-email?to=someone@example.com
// Lets admins verify the SMTP configuration by sending a test email.
// Reports success, or returns the underlying SMTP error so it can be diagnosed
// from the admin dashboard without SSH access to Render.
router.post('/test-email', requireAdmin, async (req, res) => {
  const to = req.body?.to || req.query?.to;
  if (!to || !/^\S+@\S+\.\S+$/.test(String(to))) {
    return res.status(400).json({ error: 'Provide a valid recipient email as ?to=... or { to: ... }' });
  }
  const smtpConfigured = Boolean(process.env.SMTP_HOST);
  try {
    const result = await sendTestEmail(to);
    return res.json({
      ok: true,
      smtpConfigured,
      host: process.env.SMTP_HOST || null,
      from: process.env.SMTP_FROM || process.env.SMTP_USER || null,
      messageId: result?.messageId || null,
      skipped: result?.skipped || false,
      reason: result?.reason || null,
    });
  } catch (err) {
    logger.error('[admin/test-email] failed', err);
    return res.status(500).json({
      ok: false,
      smtpConfigured,
      host: process.env.SMTP_HOST || null,
      error: err?.message || String(err),
      code: err?.code || null,
      response: err?.response || null,
    });
  }
});

// ─── E-MAIL D'ESSAI « PAIEMENT REÇU » (04/10/2026, FLO) ─────────────────────
// POST /admin/payment-alert/test — envoie UN e-mail d'exemple, marqué
// « 🧪 ESSAI » dans l'objet et le corps, à PAYMENT_ALERT_EMAIL (défaut
// contact@hopetsit.com). Aucun paiement, aucune écriture en base.
router.post('/payment-alert/test', requireAdmin, async (req, res) => {
  try {
    const { sendTestPaymentAlert } = require('../services/paymentAlert0410');
    const r = await sendTestPaymentAlert();
    return res.json({ ok: true, to: r.to, subject: r.subject, smtpConfigured: Boolean(process.env.SMTP_HOST) });
  } catch (err) {
    logger.error('[admin/payment-alert/test] failed', err);
    return res.status(500).json({ ok: false, error: err?.message || String(err) });
  }
});

// ─── PROMOTIONS (v402, Chantier 2) ───────────────────────────────────────────
// 100% additif. Génère/gère des codes promo + envoie des campagnes email.
// Expéditeur = adresse de marque (SPF/DKIM OK), Reply-To = adresse choisie.
const _promoAlphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sans 0/O/1/I ambigus
function _genPromoCode(prefix) {
  const crypto = require('crypto');
  const bytes = crypto.randomBytes(6);
  let s = '';
  for (let i = 0; i < 6; i += 1) s += _promoAlphabet[bytes[i] % _promoAlphabet.length];
  const clean = String(prefix || 'HOPE').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || 'HOPE';
  return `${clean}-${s}`;
}

// POST /admin/promo/generate — crée N codes (ou 1 code multi-usages).
router.post('/promo/generate', requireAdmin, async (req, res) => {
  try {
    const PromoCode = require('../models/PromoCode');
    const b = req.body || {};
    const rewardType = b.rewardType === 'percent_discount' ? 'percent_discount' : 'free_subscription';
    const plan = String(b.plan || '').trim();
    const intervalDays = Number(b.intervalDays) || 30;
    const boostTier = String(b.boostTier || '').trim();
    const discountPercent = Number(b.discountPercent) || 0;
    const maxUses = (b.maxUses === 0 || b.maxUses) ? Number(b.maxUses) : 1;
    const count = Math.min(Math.max(Number(b.count) || 1, 1), 1000);
    const campaign = String(b.campaign || '').trim();
    const expiresAt = b.expiresAt ? new Date(b.expiresAt) : null;
    const createdBy = req.user?.email || req.user?.id || 'admin';
    // v541 — Daniel : « créer le MÊME code que sur Apple » (ex. HOPDALIOS).
    // Code exact fourni → un seul code, texte imposé (MAJUSCULES A-Z 0-9 -).
    const customCode = String(b.customCode || '').trim().toUpperCase();
    if (customCode && !/^[A-Z0-9-]{4,24}$/.test(customCode)) {
      return res.status(400).json({ error: 'Code personnalisé invalide (4-24 caractères, lettres/chiffres/tirets).' });
    }

    if (rewardType === 'free_subscription' && !plan) {
      return res.status(400).json({ error: 'Choisis un forfait (plan).' });
    }
    if (rewardType === 'percent_discount' && !(discountPercent > 0)) {
      return res.status(400).json({ error: 'Indique un pourcentage de réduction (>0).' });
    }

    if (customCode) {
      try {
        const saved = await PromoCode.create({
          code: customCode,
          campaign, rewardType, plan, intervalDays, boostTier, discountPercent,
          maxUses, expiresAt, createdBy,
        });
        return res.json({ ok: true, count: 1, codes: [saved.code] });
      } catch (e) {
        if (e && e.code === 11000) {
          return res.status(409).json({ error: 'Ce code existe déjà.' });
        }
        throw e;
      }
    }

    const created = [];
    for (let i = 0; i < count; i += 1) {
      let saved = null;
      for (let attempt = 0; attempt < 6 && !saved; attempt += 1) {
        try {
          // eslint-disable-next-line no-await-in-loop
          saved = await PromoCode.create({
            code: _genPromoCode(campaign || 'HOPE'),
            campaign, rewardType, plan, intervalDays, boostTier, discountPercent,
            maxUses, expiresAt, createdBy,
          });
        } catch (e) {
          if (!(e && e.code === 11000)) throw e; // retry uniquement sur collision de code
        }
      }
      if (saved) created.push(saved.code);
    }
    return res.json({ ok: true, count: created.length, codes: created });
  } catch (e) {
    logger.error('[admin/promo/generate]', e);
    return res.status(500).json({ error: 'Génération échouée.' });
  }
});

// GET /admin/promo/list — codes récents + compteurs d'usage.
router.get('/promo/list', requireAdmin, async (req, res) => {
  try {
    const PromoCode = require('../models/PromoCode');
    const codes = await PromoCode.find().sort({ createdAt: -1 }).limit(500).lean();
    return res.json({ codes });
  } catch (e) {
    logger.error('[admin/promo/list]', e);
    return res.status(500).json({ error: 'Erreur.' });
  }
});

// POST /admin/promo/revoke { id } — désactive un code.
router.post('/promo/revoke', requireAdmin, async (req, res) => {
  try {
    const PromoCode = require('../models/PromoCode');
    const id = req.body?.id;
    if (!id) return res.status(400).json({ error: 'id requis.' });
    const updated = await PromoCode.findByIdAndUpdate(id, { isActive: false }, { new: true });
    if (!updated) return res.status(404).json({ error: 'Code introuvable.' });
    return res.json({ ok: true });
  } catch (e) {
    logger.error('[admin/promo/revoke]', e);
    return res.status(500).json({ error: 'Erreur.' });
  }
});

// v512 — Daniel : « j'ai généré 100 codes et aucun moyen de les effacer ou
// masquer ». Suppression (une ou plusieurs). Garde-fou : un code DÉJÀ
// UTILISÉ n'est pas effacé (on garde l'historique) → désactivé à la place.
router.post('/promo/delete', requireAdmin, async (req, res) => {
  try {
    const PromoCode = require('../models/PromoCode');
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.filter(Boolean) : [];
    if (!ids.length) return res.status(400).json({ error: 'ids requis.' });
    const del = await PromoCode.deleteMany({
      _id: { $in: ids },
      $or: [{ usedCount: 0 }, { usedCount: { $exists: false } }],
    });
    const deact = await PromoCode.updateMany(
      { _id: { $in: ids }, usedCount: { $gt: 0 } },
      { $set: { isActive: false } },
    );
    return res.json({
      ok: true,
      deleted: del.deletedCount || 0,
      deactivated: deact.modifiedCount || 0,
    });
  } catch (e) {
    logger.error('[admin/promo/delete]', e);
    return res.status(500).json({ error: 'Suppression échouée.' });
  }
});

// 09/12 — Daniel : « envoie un message sur toute l'app de mettre à jour l'app » + « fais les 2 » (push + e-mail).
// Une fois par personne, langue de la personne, seulement l'app sur un build < 660 (services/appUpdateBroadcast0912).
router.get('/app-update-0912/preview', requireAdmin, async (req, res) => {
  try { res.json(await require('../services/appUpdateBroadcast0912').preview((req.query || {}).campaign)); } catch (e) { res.status(500).json({ error: e?.message || 'Erreur.' }); }
});
router.post('/app-update-0912/send', requireAdmin, async (req, res) => {
  try { res.json(await require('../services/appUpdateBroadcast0912').sendBatch({ limit: (req.body || {}).limit, campaign: (req.body || {}).campaign })); } catch (e) { res.status(500).json({ error: e?.message || 'Erreur.' }); }
});

// POST /admin/promo/send-campaign — email promo à une liste de clients.
// body: { recipients:[email], subject, message, replyTo?, promoCode?, ctaUrl? }
router.post('/promo/send-campaign', requireAdmin, async (req, res) => {
  try {
    const { sendCampaignEmail } = require('../services/emailService');
    const b = req.body || {};
    const recipients = Array.isArray(b.recipients)
      ? [...new Set(b.recipients.map((e) => String(e || '').trim().toLowerCase())
          .filter((e) => /^\S+@\S+\.\S+$/.test(e)))]
      : [];
    const subject = String(b.subject || '').trim();
    const message = String(b.message || '').trim();
    const replyTo = String(b.replyTo || '').trim() || undefined;
    const promoCode = String(b.promoCode || '').trim() || undefined;
    const ctaUrl = String(b.ctaUrl || '').trim() || undefined;

    if (!recipients.length) return res.status(400).json({ error: 'Aucun destinataire valide.' });
    if (recipients.length > 2000) return res.status(400).json({ error: 'Trop de destinataires (max 2000 par envoi).' });
    if (!subject || !message) return res.status(400).json({ error: 'Sujet et message requis.' });

    let sent = 0;
    let failed = 0;
    // Lots de 10 pour ne pas saturer le pool SMTP (maxConnections 5).
    for (let i = 0; i < recipients.length; i += 10) {
      const batch = recipients.slice(i, i + 10);
      // eslint-disable-next-line no-await-in-loop
      const results = await Promise.allSettled(
        batch.map((to) => sendCampaignEmail(to, subject, message, { replyTo, promoCode, ctaUrl })),
      );
      results.forEach((r) => {
        if (r.status === 'fulfilled' && !(r.value && r.value.skipped)) sent += 1;
        else failed += 1;
      });
    }
    return res.json({ ok: true, sent, failed, total: recipients.length });
  } catch (e) {
    logger.error('[admin/promo/send-campaign]', e);
    return res.status(500).json({ error: 'Envoi échoué.' });
  }
});

// ─── MODÉRATION : mots interdits (v404) ───────────────────────────────────────
// Liste éditable, traduite 6 langues, lue par textModerationService → s'applique
// aux annonces + messages, côté APP comme côté WEB (modération serveur).
async function refreshBannedWords() {
  const BannedWord = require('../models/BannedWord');
  const { setExtraWords } = require('../services/textModerationService');
  const docs = await BannedWord.find().lean();
  const all = [];
  // v406 — on PURGE les variantes « [auto] » (fallback non traduit) et on
  // ÉCLATE toute entrée multi-mots (ex : bloc d'insultes collé d'un coup) en
  // mots individuels → chacun devient détectable token par token. On garde
  // aussi la phrase entière (utile si c'est une vraie expression).
  const pushItem = (raw) => {
    const s = String(raw || '').trim();
    if (!s || s.toLowerCase().startsWith('[auto]')) return;
    all.push(s);
    if (/\s/.test(s)) {
      // v465 — on n'éclate plus en fragments TROP COURTS (≥ 4 au lieu de ≥ 2) :
      // « de », « la », « el », « con »… devenaient des mots interdits et
      // masquaient du texte innocent. La phrase entière reste gardée (ci-dessus).
      s.split(/[\s,;]+/).forEach((tok) => {
        const t = tok.trim();
        if (t.length >= 4) all.push(t);
      });
    }
  };
  docs.forEach((d) => {
    pushItem(d.word);
    (d.variants || []).forEach(pushItem);
  });
  setExtraWords(Array.from(new Set(all)));
}

router.get('/moderation/words', requireAdmin, async (req, res) => {
  try {
    const BannedWord = require('../models/BannedWord');
    const words = await BannedWord.find().sort({ createdAt: -1 }).lean();
    return res.json({ words });
  } catch (e) {
    logger.error('[admin/moderation/words]', e);
    return res.status(500).json({ error: 'Erreur.' });
  }
});

// POST { word, translate } — ajoute un mot interdit, traduit en 6 langues.
router.post('/moderation/words', requireAdmin, async (req, res) => {
  try {
    const BannedWord = require('../models/BannedWord');
    const raw = String(req.body?.word || '').trim().toLowerCase();
    const translate = req.body?.translate !== false;
    if (!raw) return res.status(400).json({ error: 'Mot requis.' });
    let variants = [];
    // v406 — si l'admin colle PLUSIEURS mots d'un coup, on les éclate en mots
    // individuels (variants) → chacun bloque token par token. Sinon, on tente
    // la traduction (best-effort) en filtrant les fallbacks « [auto] ».
    if (/\s/.test(raw)) {
      variants = Array.from(new Set(
        raw.split(/[\s,;]+/).map((t) => t.trim()).filter((t) => t.length >= 2),
      ));
    } else if (translate) {
      try {
        const { translateToAll } = require('../services/translationService');
        const out = await translateToAll(raw, 'fr');
        variants = Array.from(new Set(
          Object.values(out.translations || {})
            .map((v) => String(v || '').trim().toLowerCase())
            .filter((v) => v && v !== raw && !v.startsWith('[auto]')),
        ));
      } catch (_) { /* traduction best-effort */ }
    }
    const doc = await BannedWord.findOneAndUpdate(
      { word: raw },
      { word: raw, variants, createdBy: req.user?.email || 'admin' },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    await refreshBannedWords();
    return res.json({ ok: true, word: doc });
  } catch (e) {
    logger.error('[admin/moderation/words POST]', e);
    return res.status(500).json({ error: 'Ajout échoué.' });
  }
});

router.delete('/moderation/words/:id', requireAdmin, async (req, res) => {
  try {
    const BannedWord = require('../models/BannedWord');
    await BannedWord.findByIdAndDelete(req.params.id);
    await refreshBannedWords();
    return res.json({ ok: true });
  } catch (e) {
    logger.error('[admin/moderation/words DELETE]', e);
    return res.status(500).json({ error: 'Suppression échouée.' });
  }
});

// ─── DASHBOARD STATS ─────────────────────────────────────────────────────────
router.get('/stats', requireAdmin, async (req, res) => {
  try {
    // v18.6 — walker ajouté + paiements du jour (paidToday + todayRevenue).
    const Walker = require('../models/Walker');
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const [totalBookings, totalSitters, totalWalkers, totalOwners, totalPets,
           pendingBookings, paidBookings, paidToday, revenue, todayRevenueAgg] =
      await Promise.all([
        Booking.countDocuments(),
        Sitter.countDocuments(),
        Walker.countDocuments(),
        Owner.countDocuments(),
        Pet.countDocuments(),
        Booking.countDocuments({ status: 'pending' }),
        Booking.countDocuments({ paymentStatus: 'paid' }),
        Booking.countDocuments({
          paymentStatus: 'paid',
          paidAt: { $gte: todayStart },
        }),
        Booking.aggregate([
          { $match: { paymentStatus: 'paid' } },
          { $group: { _id: null, total: { $sum: '$pricing.totalPrice' } } },
        ]),
        Booking.aggregate([
          {
            $match: {
              paymentStatus: 'paid',
              paidAt: { $gte: todayStart },
            },
          },
          { $group: { _id: null, total: { $sum: '$pricing.totalPrice' } } },
        ]),
      ]);

    // v23.1.312 — Daniel : "rajoute carte boutique bénéfice, à reverser aux
    // prestataires, et le nombre d'abonnements + quel plan". Agrégations
    // additionnelles (best-effort : si une échoue, les stats de base restent).
    let commissionTotal = 0;
    let boutiqueTotal = 0;
    let providerWalletTotal = 0;
    let subscriptions = { total: 0, totalRevenue: 0, byPlan: [] };
    let chatAddon = { count: 0, total: 0 };
    try {
      const UserSubscription = require('../models/UserSubscription');
      let UserChatAddon = null;
      try { UserChatAddon = require('../models/UserChatAddon'); } catch (_) {}

      const aggBoostKind = async (Model, kind) => {
        const r = await Model.aggregate([
          { $match: { 'boostPurchases.0': { $exists: true } } },
          { $unwind: '$boostPurchases' },
          { $match: { 'boostPurchases.kind': kind } },
          { $group: { _id: null, t: { $sum: { $ifNull: ['$boostPurchases.amount', 0] } } } },
        ]);
        return r[0]?.t || 0;
      };
      const sumWallet = async (Model) => {
        const r = await Model.aggregate([
          { $group: { _id: null, t: { $sum: { $ifNull: ['$walletBalance', 0] } } } },
        ]);
        return r[0]?.t || 0;
      };

      const [
        commAgg, pO, pS, pW, mO, mS, mW, subPlanAgg, swSitter, swWalker,
      ] = await Promise.all([
        Booking.aggregate([
          { $match: { paymentStatus: 'paid' } },
          { $group: { _id: null, t: { $sum: { $ifNull: ['$pricing.commission', 0] } } } },
        ]),
        aggBoostKind(Owner, 'profile'), aggBoostKind(Sitter, 'profile'), aggBoostKind(Walker, 'profile'),
        aggBoostKind(Owner, 'map'), aggBoostKind(Sitter, 'map'), aggBoostKind(Walker, 'map'),
        UserSubscription.aggregate([
          { $unwind: { path: '$payments', preserveNullAndEmptyArrays: false } },
          { $group: {
            _id: '$payments.plan',
            count: { $sum: 1 },
            total: { $sum: { $ifNull: ['$payments.amount', 0] } },
            // v562 — Daniel : « combien de PERSONNES et quel plan » : count =
            // nombre de paiements (renouvellements inclus), people = titulaires distincts.
            people: { $addToSet: '$userId' },
          } },
        ]),
        sumWallet(Sitter), sumWallet(Walker),
      ]);

      commissionTotal = commAgg[0]?.t || 0;
      // v532 — « À reverser aux prestataires » ne comptait QUE les soldes de
      // portefeuille, c'est-à-dire l'argent DÉJÀ libéré. Tout l'argent
      // séquestré — gardes payées par le client mais pas encore confirmées —
      // était absent du chiffre, alors que c'est exactement ce qu'on doit
      // encore verser. Le tableau de bord sous-estimait donc la dette envers
      // les prestataires, et laissait croire à un bénéfice retirable plus
      // élevé qu'en réalité. On ajoute le séquestre en attente.
      let escrowTotal = 0;
      try {
        const escAgg = await Booking.aggregate([
          {
            $match: {
              paymentStatus: 'paid',
              payoutStatus: { $nin: ['completed', 'cancelled'] },
            },
          },
          { $group: { _id: null, t: { $sum: { $ifNull: ['$pricing.netPayout', 0] } } } },
        ]);
        escrowTotal = escAgg[0]?.t || 0;
      } catch (_) { /* best-effort */ }
      providerWalletTotal = parseFloat(
        ((swSitter || 0) + (swWalker || 0) + escrowTotal).toFixed(2),
      );

      let chatTotal = 0; let chatCount = 0;
      if (UserChatAddon) {
        try {
          const cA = await UserChatAddon.aggregate([
            { $unwind: { path: '$payments', preserveNullAndEmptyArrays: false } },
            { $group: { _id: null, count: { $sum: 1 }, total: { $sum: { $ifNull: ['$payments.amount', 0] } } } },
          ]);
          chatTotal = cA[0]?.total || 0;
          chatCount = cA[0]?.count || 0;
        } catch (_) {}
      }
      chatAddon = { count: chatCount, total: parseFloat(chatTotal.toFixed(2)) };

      // Répartition abonnements par plan (monthly / yearly / famille...).
      const byPlan = (subPlanAgg || []).map((r) => ({
        plan: r._id || 'inconnu',
        count: r.count || 0,
        people: Array.isArray(r.people) ? r.people.length : (r.count || 0),
        total: parseFloat((r.total || 0).toFixed(2)),
      }));
      const subsCount = byPlan.reduce((s, p) => s + p.count, 0);
      const subsRevenue = byPlan.reduce((s, p) => s + p.total, 0);
      subscriptions = {
        total: subsCount,
        totalRevenue: parseFloat(subsRevenue.toFixed(2)),
        byPlan,
      };

      const boostProfile = (pO || 0) + (pS || 0) + (pW || 0);
      const boostMap = (mO || 0) + (mS || 0) + (mW || 0);
      // v503 — Daniel : « tableau de bord à jour » → la boutique inclut aussi
      // les vérifications d'identité (3 EUR × payées) et les dons, comme
      // /admin/payouts (Mes revenus / Comptabilité).
      let kycT = 0;
      try {
        kycT = (await require('../utils/kycAmount667').totalsFromDb()).eur; // 667 — euros réellement encaissés
      } catch (_) {}
      let donT = 0;
      try {
        const DonationM = require('../models/Donation');
        const dA = await DonationM.aggregate([
          { $match: { status: 'succeeded' } },
          { $group: { _id: null, t: { $sum: { $ifNull: ['$amount', 0] } } } },
        ]);
        donT = dA[0]?.t || 0;
      } catch (_) {}
      boutiqueTotal = parseFloat(
        (boostProfile + boostMap + subsRevenue + chatTotal + kycT + donT).toFixed(2),
      );
    } catch (e) {
      // best-effort : on n'empêche jamais le dashboard de charger.
    }

    // v589 — compteurs utilisateurs JUSTES : même règle d'exclusion pour les
    // 3 rôles (comptes de test / internes exclus, cf. utils/userCounts) +
    // personnes uniques. totalOwners/Sitters/Walkers restent les comptes bruts.
    let users = null;
    try {
      const { countUsers } = require('../utils/userCounts');
      users = await countUsers({ Owner, Sitter, Walker, decrypt, DeletedAccount: require('../models/DeletedAccount') });
    } catch (e) {
      logger.warn(`[admin/stats] users count failed: ${e.message}`);
    }

    res.json({
      totalBookings,
      totalSitters,
      totalWalkers,
      totalOwners,
      users,
      totalPets,
      pendingBookings,
      paidBookings,
      paidToday,
      totalRevenue: revenue[0]?.total ?? 0,
      todayRevenue: todayRevenueAgg[0]?.total ?? 0,
      // v23.1.312 — nouveaux indicateurs dashboard.
      commissionTotal: parseFloat((commissionTotal || 0).toFixed(2)),
      boutiqueTotal,
      providerWalletTotal: parseFloat((providerWalletTotal || 0).toFixed(2)),
      subscriptions,
      chatAddon,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ─── ADMIN : RE-SYNCHRONISER LES PAIEMENTS EN ATTENTE ────────────────────────
// v23.1.305 — Daniel : "des transactions de juin n'apparaissent pas". CAUSE :
// le webhook Airwallex live n'a pas marqué certains paiements → bookings restées
// "pending" → invisibles dans les stats "payées" et la boutique. Ce bouton
// re-vérifie chaque booking en attente DIRECTEMENT auprès d'Airwallex
// (retrievePaymentIntent) et, si le PaymentIntent est SUCCEEDED, la marque payée
// avec la MÊME logique idempotente que le webhook / sync-path (status +
// paymentStatus = 'paid', crédit wallet provider, payout programmé).
router.post('/reconcile-pending-payments', requireAdmin, async (req, res) => {
  try {
    const airwallex = require('../services/airwallexService');
    const { creditWallet } = require('../services/walletService');
    let schedulePayoutForBooking = null;
    try {
      ({ schedulePayoutForBooking } = require('../controllers/bookingController'));
    } catch (_) {/* defensive */}

    const limit = Math.min(Number(req.body?.limit) || 200, 500);
    const pending = await Booking.find({
      paymentStatus: { $ne: 'paid' },
      airwallexPaymentIntentId: { $exists: true, $nin: [null, ''] },
    })
      .sort({ createdAt: -1 })
      .limit(limit);

    const summary = { checked: pending.length, reconciled: 0, stillPending: 0, errors: [] };
    for (const booking of pending) {
      try {
        const pi = await airwallex.retrievePaymentIntent(booking.airwallexPaymentIntentId);
        const piStatus = (pi?.status || '').toUpperCase();
        if (piStatus !== 'SUCCEEDED') {
          summary.stillPending += 1;
          continue;
        }
        // Marque payée (idempotent : status + paymentStatus + paidAt).
        booking.status = 'paid';
        booking.paymentStatus = 'paid';
        booking.paidAt = booking.paidAt || new Date();
        booking.paymentProvider = 'airwallex';
        await booking.save();

        // Crédit wallet provider (idempotent via bookingId+type+withdrawable).
        const providerId = booking.sitterId || booking.walkerId;
        const providerRole = booking.sitterId ? 'sitter' : (booking.walkerId ? 'walker' : null);
        const netPayout = Number(booking?.pricing?.netPayout) || 0;
        if (providerId && providerRole && netPayout > 0) {
          try {
            await creditWallet({
              userId: String(providerId),
              userRole: providerRole,
              amount: netPayout,
              currency: (booking?.pricing?.currency || 'EUR').toUpperCase(),
              type: 'credit_booking',
              bookingId: String(booking._id),
              meta: { source: 'admin_reconcile', autoPayout: false },
              // v23.1.341 — Daniel : "le paiement se débloque APRÈS la
              // confirmation de fin du service". Cette route rejoue la logique
              // du webhook pour les paiements manqués → comme le webhook, le
              // crédit au PAIEMENT est HISTORIQUE SEULEMENT (withdrawable:false,
              // n'incrémente pas le solde retirable). La libération passe par le
              // chokepoint gated processProviderPayoutForBooking (confirmation
              // owner / auto-release 48h) via le schedulePayoutForBooking appelé
              // juste en dessous. Le `true` ici était la même faille que
              // confirmBookingPayment, corrigée en v339.
              withdrawable: false,
            });
          } catch (we) {
            logger.warn(`[admin/reconcile] wallet credit skipped ${booking._id}: ${we.message}`);
          }
        }
        // Programme le payout (idempotent).
        try {
          if (typeof schedulePayoutForBooking === 'function') {
            await schedulePayoutForBooking(booking);
          }
        } catch (pe) {
          logger.warn(`[admin/reconcile] schedulePayout skipped ${booking._id}: ${pe.message}`);
        }
        summary.reconciled += 1;
      } catch (e) {
        summary.errors.push({ bookingId: String(booking._id), error: e.message });
      }
    }
    logger.info(
      `[admin/reconcile-pending-payments] checked=${summary.checked} ` +
      `reconciled=${summary.reconciled} stillPending=${summary.stillPending}`,
    );
    res.json(summary);
  } catch (e) {
    logger.error('[admin/reconcile-pending-payments]', e);
    res.status(500).json({ error: e.message });
  }
});

// ─── LIST ALL BOOKINGS ────────────────────────────────────────────────────────
router.get('/bookings', requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 20, status, paymentStatus } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (paymentStatus) filter.paymentStatus = paymentStatus;
    const bookings = await Booking.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .lean();
    const total = await Booking.countDocuments(filter);
    // v565 — l'admin lisait `b.owner.name` / `b.sitter.name` qui n'ont jamais
    // existé sur le document (seuls ownerId/sitterId/walkerId) : la colonne
    // affichait « - ». On résout les parties + les animaux en un lot.
    try {
      const ids = (k) => [...new Set(bookings.map((b) => b[k] && String(b[k])).filter(Boolean))];
      const petIds = [...new Set(bookings.flatMap((b) => (b.petIds || []).map(String)))];
      const [owners, sitters, walkers, pets] = await Promise.all([
        Owner.find({ _id: { $in: ids('ownerId') } }).select('name email').lean(),
        Sitter.find({ _id: { $in: ids('sitterId') } }).select('name email').lean(),
        Walker.find({ _id: { $in: ids('walkerId') } }).select('name email').lean(),
        petIds.length ? Pet.find({ _id: { $in: petIds } }).select('petName category avatar').lean() : [],
      ]);
      const m = (arr) => new Map(arr.map((u) => [String(u._id), u]));
      const oM = m(owners), sM = m(sitters), wM = m(walkers), pM = m(pets);
      for (const b of bookings) {
        b.owner = _slimUser(oM.get(String(b.ownerId)));
        b.sitter = _slimUser(sM.get(String(b.sitterId)));
        b.walker = _slimUser(wM.get(String(b.walkerId)));
        b.provider = b.walker || b.sitter || null;
        b.providerRole = b.walkerId ? 'walker' : (b.sitterId ? 'sitter' : null);
        b.pets = (b.petIds || []).map((id) => pM.get(String(id))).filter(Boolean)
          .map((p) => ({ _id: p._id, petName: p.petName || '', category: p.category || '', avatar: (p.avatar && p.avatar.url) || '' }));
        b.timeline = _adminTimeline(b);
      }
    } catch (e) {
      logger.warn(`[admin/bookings] enrich failed: ${e.message}`);
    }
    res.json({ bookings, total, page: Number(page), limit: Number(limit) });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ─── LIST ALL SITTERS ────────────────────────────────────────────────────────
router.get('/sitters', requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 20, verified } = req.query;
    const filter = {};
    if (verified !== undefined) filter.verified = verified === 'true';
    const sitters = await Sitter.find(filter)
      .select('-password -bankAccount.numberEnc')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .lean();
    const total = await Sitter.countDocuments(filter);
    // 0111 (ADA) — `person` : appareils, rôles et « vérifié » de la PERSONNE (3 profils, même e-mail).
    const { withPerson } = require('../utils/personAdmin0111');
    const rows = await withPerson(sitters, () => 'sitter').catch(() => sitters);
    res.json({ sitters: rows.map(_withPlainEmail), total, page: Number(page), limit: Number(limit) });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ─── LIST ALL OWNERS ─────────────────────────────────────────────────────────
router.get('/owners', requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const owners = await Owner.find()
      .select('-password')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .lean();
    const total = await Owner.countDocuments();
    const { withPerson } = require('../utils/personAdmin0111'); // 0111 (ADA) — faits de la PERSONNE
    const rows = await withPerson(owners, () => 'owner').catch(() => owners);
    res.json({ owners: rows.map(_withPlainEmail), total, page: Number(page), limit: Number(limit) });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ─── VERIFY / UNVERIFY SITTER ─────────────────────────────────────────────────
router.patch('/sitters/:id/verify', requireAdmin, async (req, res) => {
  try {
    const { verified } = req.body;
    const sitter = await Sitter.findByIdAndUpdate(
      req.params.id,
      { verified: Boolean(verified) },
      { new: true }
    ).select('-password');
    if (!sitter) return res.status(404).json({ error: 'Sitter not found.' });
    res.json({ sitter });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ─── DELETE USER ─────────────────────────────────────────────────────────────
// 676 — le fil privé avec l'équipe HoPetSit part avec le DERNIER profil de la personne, comme quand elle efface elle-même son
// compte (services/teamChat676). Avant l'effacement du profil ; un échec n'empêche jamais l'effacement demandé.
const forgetTeam676 = async (role, id) => {
  try { await require('../services/teamChat676').forgetProfile(id, role); } catch (e) { logger.warn(`[admin] fil de l'équipe non purgé (${role}) : ${e?.message || e}`); }
};
router.delete('/sitters/:id', requireAdmin, async (req, res) => {
  try {
    await forgetTeam676('sitter', req.params.id);
    const doc = await Sitter.findByIdAndDelete(req.params.id);
    // v530 — journal des désinscriptions (bloc « Dernières désinscriptions »).
    if (doc) {
      const { logDeletedAccount } = require('../utils/deletedAccountLog');
      await logDeletedAccount({ role: 'sitter', doc, source: 'admin' });
    }
    try { require('../sockets/emitter').disconnectUser2812('sitter', req.params.id); } catch (_) { /* jamais bloquant */ }
    res.json({ message: 'Sitter deleted.' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.delete('/owners/:id', requireAdmin, async (req, res) => {
  try {
    await forgetTeam676('owner', req.params.id);
    const doc = await Owner.findByIdAndDelete(req.params.id);
    // v530 — journal des désinscriptions.
    if (doc) {
      const { logDeletedAccount } = require('../utils/deletedAccountLog');
      await logDeletedAccount({ role: 'owner', doc, source: 'admin' });
    }
    try { require('../sockets/emitter').disconnectUser2812('owner', req.params.id); } catch (_) { /* jamais bloquant */ }
    res.json({ message: 'Owner deleted.' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// v530 — Daniel : « je veux voir qui se désinscrit ». Journal des comptes
// supprimés (app/site ET admin), rempli par utils/deletedAccountLog au moment
// de chaque suppression — les docs étant effacés physiquement, c'est la seule
// trace restante.
router.get('/deleted-accounts', requireAdmin, async (req, res) => {
  try {
    const DeletedAccount = require('../models/DeletedAccount');
    const { purgeOldSnapshots, restoreBlocker } = require('../utils/accountRestore590');
    await purgeOldSnapshots().catch(() => {});
    const limit = Math.min(Number(req.query.limit) || 50, 200);
    const deletions = await DeletedAccount.find({})
      .select('+snapshot')
      .sort({ deletedAt: -1 })
      .limit(limit)
      .lean();
    // v590 — la copie ne sort jamais du serveur : seulement « restaurable ? ».
    for (const d of deletions) {
      d.hasSnapshot = Boolean(d.snapshot);
      delete d.snapshot;
      d.restorable = restoreBlocker({ ...d, snapshot: d.hasSnapshot }) === null;
    }
    res.json({ deletions });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// v590 — Daniel : « un bouton restaurer le compte, j'ai effacé un compte sans
// vouloir ». Suppressions faites depuis l'admin uniquement (voir accountRestore590).
router.post('/deleted-accounts/:id/restore', requireAdmin, async (req, res) => {
  try {
    const { restoreDeletedAccount } = require('../utils/accountRestore590');
    const adminId = (req.user && req.user.id) || null;
    const r = await restoreDeletedAccount(req.params.id, { adminId });
    if (!r.ok) return res.status(r.status || 409).json({ error: r.error });
    try {
      const AdminAuditLog = require('../models/AdminAuditLog');
      await AdminAuditLog.create({
        adminId,
        action: 'account_restore',
        targetType: { owner: 'Owner', sitter: 'Sitter', walker: 'Walker' }[r.role] || '',
        targetId: r.userId,
        method: 'POST',
        path: req.originalUrl,
        params: { mode: r.mode },
        createdAt: new Date(),
      });
    } catch (_) { /* journal d'audit best-effort */ }
    res.json(r);
  } catch (e) {
    if (e && e.code === 11000) return res.status(409).json({ error: 'e-mail ou identifiant déjà utilisé' });
    res.status(500).json({ error: e.message });
  }
});

// ─── WALKERS (session v3.2) ──────────────────────────────────────────────────
router.get('/walkers', requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 20, verified } = req.query;
    const filter = {};
    if (verified !== undefined) filter.verified = verified === 'true';
    const walkers = await Walker.find(filter)
      .select('-password -bankAccount.numberEnc')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .lean();
    const total = await Walker.countDocuments(filter);
    const { withPerson } = require('../utils/personAdmin0111'); // 0111 (ADA) — faits de la PERSONNE
    const rows = await withPerson(walkers, () => 'walker').catch(() => walkers);
    res.json({ walkers: rows.map(_withPlainEmail), total, page: Number(page), limit: Number(limit) });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// v538 — modération vitrine : masquer/afficher un profil des listes
// publiques (mode invité + app). Utilisé pour les comptes de test/amis.
const _publicVisibility = (Model) => async (req, res) => {
  try {
    const hidden = req.body?.hidden === true;
    const doc = await Model.findByIdAndUpdate(
      req.params.id,
      { $set: { hiddenFromPublic: hidden } },
      { new: true },
    ).select('name email hiddenFromPublic');
    if (!doc) return res.status(404).json({ error: 'Not found.' });
    res.json({ ok: true, id: doc._id, name: doc.name, hiddenFromPublic: doc.hiddenFromPublic });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};
router.patch('/sitters/:id/public-visibility', requireAdmin, _publicVisibility(require('../models/Sitter')));
router.patch('/walkers/:id/public-visibility', requireAdmin, _publicVisibility(require('../models/Walker')));

router.patch('/walkers/:id/verify', requireAdmin, async (req, res) => {
  try {
    const { verified } = req.body;
    const walker = await Walker.findByIdAndUpdate(
      req.params.id,
      { verified: Boolean(verified) },
      { new: true }
    ).select('-password');
    if (!walker) return res.status(404).json({ error: 'Walker not found.' });
    res.json({ walker });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.delete('/walkers/:id', requireAdmin, async (req, res) => {
  try {
    await forgetTeam676('walker', req.params.id);
    const doc = await Walker.findByIdAndDelete(req.params.id);
    // v530 — journal des désinscriptions.
    if (doc) {
      const { logDeletedAccount } = require('../utils/deletedAccountLog');
      await logDeletedAccount({ role: 'walker', doc, source: 'admin' });
    }
    try { require('../sockets/emitter').disconnectUser2812('walker', req.params.id); } catch (_) { /* jamais bloquant */ }
    res.json({ message: 'Walker deleted.' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ─── LITIGES (v532) ───────────────────────────────────────────────────────────
// Un litige gelait l argent DEFINITIVEMENT : aucune route, aucun ecran, aucun
// SLA n en sortait. Ces deux endpoints donnent enfin la main a l administrateur.
router.get('/disputes', requireAdmin, async (req, res) => {
  try {
    const Booking = require('../models/Booking');
    const disputes = await Booking.find({ confirmationStatus: 'disputed' })
      .populate('ownerId', 'name email')
      .populate('sitterId', 'name email')
      .populate('walkerId', 'name email')
      .sort({ disputedAt: -1 })
      .limit(200)
      .lean();
    res.json({
      disputes: disputes.map((b) => ({
        id: String(b._id),
        disputedAt: b.disputedAt,
        disputeReason: b.disputeReason || '',
        amount: b.pricing?.totalPrice ?? b.totalAmount ?? 0,
        currency: b.pricing?.currency || 'EUR',
        serviceStartedAt: b.serviceStartedAt,
        serviceEndedAt: b.serviceEndedAt,
        pickupProofUrl: b.pickupProof?.url || null,
        returnProofUrl: b.returnProof?.url || null,
        owner: b.ownerId ? { name: b.ownerId.name } : null,
        provider: b.walkerId
          ? { name: b.walkerId.name, role: 'walker' }
          : b.sitterId
            ? { name: b.sitterId.name, role: 'sitter' }
            : null,
      })),
      count: disputes.length,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post('/bookings/:id/resolve-dispute', requireAdmin, resolveDispute);
router.post('/bookings/:id/release-payout669', requireAdmin, adminReleasePayout669);

// ─── UPDATE BOOKING STATUS ────────────────────────────────────────────────────
router.patch('/bookings/:id', requireAdmin, async (req, res) => {
  try {
    const { status, paymentStatus, payoutStatus } = req.body;
    const update = {};
    if (status) update.status = status;
    if (paymentStatus) update.paymentStatus = paymentStatus;
    if (payoutStatus) update.payoutStatus = payoutStatus;
    const booking = await Booking.findByIdAndUpdate(req.params.id, update, { new: true }).lean();
    if (!booking) return res.status(404).json({ error: 'Booking not found.' });
    res.json({ booking });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ─── ADMIN MANUAL REFUND ─────────────────────────────────────────────────────
// Allows admin to issue a full refund for any paid booking (conflict resolution).
router.post('/bookings/:id/refund', requireAdmin, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ error: 'Booking not found.' });
    if (booking.paymentStatus === 'refunded') {
      return res.status(409).json({ error: 'Booking already refunded.' });
    }
    if (booking.paymentStatus !== 'paid') {
      return res.status(409).json({ error: `Cannot refund — payment status is "${booking.paymentStatus}".` });
    }

    const reason = req.body?.reason || 'admin_manual_refund';
    const outcome = {
      provider: booking.paymentProvider || 'unknown',
      providerRefunded: false,
      walletReversed: false,
      warnings: [],
    };

    // 1) Remboursement côté PROVIDER (l'argent revient réellement au client).
    let refundResult = null;
    try {
      if (booking.paymentProvider === 'airwallex') {
        // v23.1.298 — Daniel : "rembourser client ... que tout soit bien
        // connecté". AVANT : la branche airwallex n'existait pas → la booking
        // était marquée "refunded" en DB SANS jamais rembourser sur Airwallex
        // (le client ne récupérait pas son argent). On appelle maintenant le
        // vrai endpoint Airwallex refunds/create.
        const { createRefund } = require('../services/airwallexService');
        if (booking.airwallexPaymentIntentId) {
          refundResult = await createRefund({
            paymentIntentId: booking.airwallexPaymentIntentId,
            reason: 'requested_by_customer',
          });
          outcome.providerRefunded = true;
        } else {
          outcome.warnings.push('Aucun airwallexPaymentIntentId sur la booking — remboursement DB seulement.');
        }
      } else if (booking.paymentProvider === 'paypal') {
        const { refundPaypalCapture } = require('../services/paypalService');
        if (booking.paypalCaptureId) {
          refundResult = await refundPaypalCapture(booking.paypalCaptureId);
          outcome.providerRefunded = true;
        } else {
          outcome.warnings.push('Aucun paypalCaptureId sur la booking — remboursement DB seulement.');
        }
      } else if (booking.paymentProvider === 'stripe') {
        outcome.warnings.push('Stripe désactivé (Airwallex only) — remboursement DB seulement.');
      } else {
        outcome.warnings.push(`Provider inconnu "${booking.paymentProvider}" — remboursement DB seulement.`);
      }
    } catch (refundErr) {
      logger.error('[admin/refund] Provider refund failed', refundErr);
      // On marque quand même remboursée en DB — l'admin réconcilie à la main.
      outcome.warnings.push(`Échec remboursement provider : ${refundErr.message}. DB marquée remboursée — à réconcilier manuellement.`);
    }

    // 2) Reprise du crédit wallet du provider SI l'argent y dort encore
    //    (pas déjà versé). Best-effort : si le provider a déjà retiré son
    //    solde, on ne peut pas reprendre → on le signale dans les warnings.
    try {
      const providerId = booking.sitterId || booking.walkerId;
      const providerRole = booking.sitterId ? 'sitter' : (booking.walkerId ? 'walker' : null);
      const net = Number(booking?.pricing?.netPayout) || 0;
      // v532 — CETTE CONDITION PRENAIT L'ARGENT DES AUTRES RÉSERVATIONS.
      // Elle déduisait « l'argent dort encore dans le wallet » de
      // payoutStatus. Or le crédit posé au PAIEMENT est `withdrawable:false`
      // (historique seulement, walletBalance INCHANGÉ — cf. v23.1.330) : tant
      // que le service n'est pas confirmé, RIEN n'a été ajouté au solde.
      // L'ancien test débitait précisément dans ce cas-là → le solde du
      // prestataire baissait de `net` alors que cette réservation ne lui avait
      // jamais rien versé : on lui reprenait les gains d'AUTRES gardes déjà
      // terminées et confirmées.
      // On interroge maintenant le journal : on ne reprend que ce qui a
      // réellement incrémenté le solde (crédit withdrawable), et jamais deux
      // fois (reprise déjà enregistrée).
      let reclaimable = 0;
      if (providerId && providerRole && net > 0) {
        const WalletTransaction = require('../models/WalletTransaction');
        const [credited, alreadyReversed] = await Promise.all([
          WalletTransaction.findOne({
            userId: providerId,
            bookingId: booking._id,
            type: 'credit_booking',
            status: { $in: ['completed', 'pending'] },
            'meta.withdrawable': true,
          }).lean(),
          WalletTransaction.findOne({
            userId: providerId,
            bookingId: booking._id,
            type: 'admin_adjustment',
            'meta.reason': 'admin_refund_reversal',
          }).lean(),
        ]);
        if (!credited) {
          outcome.warnings.push(
            'Aucun crédit encaissable pour cette réservation (argent encore séquestré) — rien à reprendre sur le wallet.',
          );
        } else if (alreadyReversed) {
          outcome.warnings.push('Crédit wallet déjà repris pour cette réservation — pas de double reprise.');
        } else if (booking.payoutStatus === 'completed' || booking.payoutStatus === 'processing') {
          // L'argent est parti vers l'IBAN : impossible de le reprendre ici.
          outcome.warnings.push(
            'Virement déjà envoyé au prestataire (payoutStatus=' + booking.payoutStatus + ') — reprise impossible, à réclamer manuellement.',
          );
        } else {
          reclaimable = Math.min(net, Number(credited.amount) || net);
        }
      }
      if (reclaimable > 0) {
        const { debitWallet } = require('../services/walletService');
        await debitWallet({
          userId: String(providerId),
          userRole: providerRole,
          amount: reclaimable,
          currency: booking?.pricing?.currency || 'EUR',
          type: 'admin_adjustment',
          bookingId: String(booking._id),
          meta: { reason: 'admin_refund_reversal' },
        });
        outcome.walletReversed = true;
      }
    } catch (walletErr) {
      if (walletErr.code === 'INSUFFICIENT_BALANCE') {
        outcome.warnings.push('Solde wallet provider insuffisant (déjà retiré ?) — crédit non repris.');
      } else {
        logger.error('[admin/refund] Wallet reversal failed', walletErr);
        outcome.warnings.push(`Reprise du crédit wallet échouée : ${walletErr.message}`);
      }
    }

    // 3) Marquage booking remboursée + annulation du payout.
    booking.paymentStatus = 'refunded';
    booking.status = 'cancelled';
    booking.payoutStatus = 'cancelled';
    booking.cancelledAt = new Date();
    booking.cancelledBy = 'admin';
    booking.cancellationReason = reason;
    await booking.save();

    // 04/10/2026 (FLO) — e-mail interne « ↩️ Remboursement », seulement si
    // l'argent est réellement reparti chez le prestataire de paiement.
    if (outcome.providerRefunded) {
      try {
        require('../services/paymentAlert0410').alertBookingRefund(booking, {
          amount: refundResult?.amount,
          currency: refundResult?.currency,
          refundId: refundResult?.id || null,
          by: `remboursement manuel depuis l'admin (${reason})`,
        });
      } catch (_) { /* jamais bloquant */ }
    }

    // 4) Trace d'audit immutable.
    try {
      const AdminAuditLog = require('../models/AdminAuditLog');
      await AdminAuditLog.create({
        adminId: req.user?.id,
        adminEmail: req.user?.email || '',
        action: 'refund',
        targetType: 'Booking',
        targetId: booking._id,
        method: 'POST',
        path: req.originalUrl,
        ip: req.ip,
        userAgent: req.get('user-agent') || '',
        statusCode: 200,
        params: { reason, outcome },
        notes: outcome.warnings.join(' | '),
      });
    } catch (_) {/* audit best-effort, ne bloque jamais le refund */}

    logger.info(`[admin] Manual refund for booking ${req.params.id} by admin ${req.user?.id} — provider=${outcome.providerRefunded} wallet=${outcome.walletReversed}`);
    res.json({
      message: outcome.providerRefunded
        ? 'Remboursement effectué — le client a été recrédité.'
        : 'Booking marquée remboursée (voir avertissements).',
      outcome,
      refundResult,
      booking: { _id: booking._id, paymentStatus: booking.paymentStatus, status: booking.status },
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ─── ADMIN CANCEL PENDING PAYMENT ────────────────────────────────────────────
// v23.1.298 — Daniel : "annuler paiement". Annule un paiement NON capturé
// (booking en attente / échouée) : on annule l'intent Airwallex côté provider
// si possible, puis on marque la booking annulée. Pour une booking DÉJÀ payée,
// on refuse ici → l'admin doit utiliser le remboursement (/refund).
router.post('/bookings/:id/cancel-payment', requireAdmin, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ error: 'Booking not found.' });
    if (booking.paymentStatus === 'paid') {
      return res.status(409).json({ error: 'Booking déjà payée — utilisez le remboursement.' });
    }
    if (booking.paymentStatus === 'refunded' || booking.paymentStatus === 'cancelled') {
      return res.status(409).json({ error: `Rien à annuler — statut paiement "${booking.paymentStatus}".` });
    }

    const reason = req.body?.reason || 'admin_cancel_payment';
    const outcome = {
      provider: booking.paymentProvider || 'unknown',
      providerCancelled: false,
      warnings: [],
    };

    try {
      if (booking.paymentProvider === 'airwallex' && booking.airwallexPaymentIntentId) {
        const { cancelPaymentIntent } = require('../services/airwallexService');
        await cancelPaymentIntent(booking.airwallexPaymentIntentId, {
          reason: 'requested_by_customer',
        });
        outcome.providerCancelled = true;
      } else {
        outcome.warnings.push('Aucun intent provider à annuler — annulation DB seulement.');
      }
    } catch (cancelErr) {
      // Airwallex renvoie 400 si le PI n'est pas annulable (déjà SUCCEEDED /
      // CANCELLED) → on traite comme un soft no-op.
      logger.warn(`[admin/cancel-payment] provider cancel soft-fail : ${cancelErr.message}`);
      outcome.warnings.push(`Annulation provider impossible (${cancelErr.message}) — DB annulée.`);
    }

    booking.paymentStatus = 'cancelled';
    booking.status = 'cancelled';
    booking.payoutStatus = 'cancelled';
    booking.cancelledAt = new Date();
    booking.cancelledBy = 'admin';
    booking.cancellationReason = reason;
    await booking.save();

    // v23.1.317 — Daniel (audit) : restituer le crédit fidélité/parrainage
    // consommé (paiement jamais abouti, on annule).
    try {
      const { restoreLoyaltyDiscount } = require('../services/loyaltyService');
      await restoreLoyaltyDiscount(booking._id);
    } catch (_) { /* best-effort */ }

    try {
      const AdminAuditLog = require('../models/AdminAuditLog');
      await AdminAuditLog.create({
        adminId: req.user?.id,
        adminEmail: req.user?.email || '',
        action: 'cancel_payment',
        targetType: 'Booking',
        targetId: booking._id,
        method: 'POST',
        path: req.originalUrl,
        ip: req.ip,
        userAgent: req.get('user-agent') || '',
        statusCode: 200,
        params: { reason, outcome },
        notes: outcome.warnings.join(' | '),
      });
    } catch (_) {/* best-effort */}

    logger.info(`[admin] Cancel payment for booking ${req.params.id} by admin ${req.user?.id} — provider=${outcome.providerCancelled}`);
    res.json({
      message: outcome.providerCancelled
        ? 'Paiement annulé côté Airwallex.'
        : 'Booking annulée (voir avertissements).',
      outcome,
      booking: { _id: booking._id, paymentStatus: booking.paymentStatus, status: booking.status },
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ─── IBAN: ADMIN VIEW SITTER IBAN (masked) ────────────────────────────────────
router.get('/sitters/:id/iban', requireAdmin, async (req, res) => {
  try {
    const sitter = await Sitter.findById(req.params.id).select('ibanHolder ibanNumber ibanBic ibanVerified payoutMethod billingMandateAcceptedAt billingMandateVersion bankAccount airwallexBeneficiaryCurrency');
    if (!sitter) return res.status(404).json({ error: 'Sitter not found.' });
    // Mask IBAN for display: decrypt then show first 4 + last 4
    const iban = decrypt(sitter.ibanNumber);
    const masked = iban
      ? iban.slice(0, 4) + '****' + iban.slice(-4)
      : '';
    res.json({
      ibanHolder: sitter.ibanHolder,
      ibanNumberMasked: masked,
      ibanBic: sitter.ibanBic,
      ibanVerified: sitter.ibanVerified,
      payoutMethod: sitter.payoutMethod,
      // 09/12 — compte bancaire international : pays, type, devise, 4 derniers
      // chiffres (jamais le numéro complet).
      ...(require('../utils/bankAccount0912').bankSummary(sitter, { decryptFn: decrypt }) || {}),
      // 616 (FLO) — mandat de facturation (fiche prestataire).
      ...require('../utils/billingMandate').billingMandateView(sitter),
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ─── IBAN: ADMIN VERIFY SITTER IBAN ──────────────────────────────────────────
router.patch('/sitters/:id/iban/verify', requireAdmin, async (req, res) => {
  try {
    const sitter = await Sitter.findByIdAndUpdate(
      req.params.id,
      { ibanVerified: true },
      { new: true }
    ).select('-password');
    if (!sitter) return res.status(404).json({ error: 'Sitter not found.' });
    res.json({ message: 'IBAN verified.', ibanVerified: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ─── RETRY PAYOUT ─────────────────────────────────────────────────────────────
// v532 — cette route ADMIN était gardée par `requireRole('owner')`. Deux
// conséquences : (1) l'admin ne pouvait pas s'en servir s'il n'était pas
// connecté en profil propriétaire ; (2) surtout, N'IMPORTE QUEL propriétaire
// connecté pouvait relancer le virement de n'importe quelle réservation, sans
// le moindre lien avec elle. On aligne sur le reste du dashboard : requireAdmin.
router.post('/bookings/:id/retry-payout', requireAdmin, retryBookingPayout);

// Sprint 5 step 7 — identity verification admin review.
// Session v3.2 — now aggregates Sitter AND Walker submissions so the admin
// dashboard sees every pending ID, no matter which role uploaded it.
router.get('/identity-verifications', requireAdmin, async (req, res) => {
  try {
    const { status = 'pending' } = req.query;
    // v23.1 part 112 — La queue admin doit afficher BOTH :
    //   1. Les users qui ont uploadé manuellement (identityVerification.status='pending')
    //   2. Les users en cours de vérification Persona (kycStatus='pending_verification')
    // Avant : on ne voyait que les manuels → les Persona étaient orphelins.
    // Le mapping de status query :
    //   pending  → identityVerification.status='pending' OU kycStatus='pending_verification'
    //   verified → identityVerification.status='verified' OU kycStatus='verified'
    //   rejected → identityVerification.status='rejected' OU kycStatus='rejected'
    const ivStatusMap = { pending: 'pending', verified: 'verified', rejected: 'rejected' };
    const kycStatusMap = {
      pending: 'pending_verification',
      verified: 'verified',
      rejected: 'rejected',
    };
    const filter = {
      $or: [
        { 'identityVerification.status': ivStatusMap[status] || 'pending' },
        { kycStatus: kycStatusMap[status] || 'pending_verification' },
      ],
    };
    const [sitters, walkers] = await Promise.all([
      Sitter.find(filter)
        .select('name email identityVerification kycStatus kycPaidAt kycVerifiedAt kycRejectionReason kycApplicantId')
        .sort({ 'identityVerification.submittedAt': -1 })
        .lean(),
      Walker.find(filter)
        .select('name email identityVerification kycStatus kycPaidAt kycVerifiedAt kycRejectionReason kycApplicantId')
        .sort({ 'identityVerification.submittedAt': -1 })
        .lean(),
    ]);
    const mapDoc = (role) => (u) => {
      const iv = u.identityVerification || {};
      const isManualPending = iv.status && iv.status !== 'none';
      // Pour Persona-only : pas de documentUrl, source = 'persona'.
      const source = isManualPending ? 'manual' : 'persona';
      return {
        id: u._id.toString(),
        name: u.name,
        email: u.email || '',
        role,
        source, // 'manual' (upload direct) | 'persona' (KYC payant)
        submittedAt:
          iv.submittedAt ||
          u.kycPaidAt ||
          null,
        status: isManualPending ? iv.status : (
          u.kycStatus === 'pending_verification' ? 'pending' :
          u.kycStatus === 'verified' ? 'verified' :
          u.kycStatus === 'rejected' ? 'rejected' : 'none'
        ),
        rejectionReason: iv.rejectionReason || u.kycRejectionReason || '',
        documentUrl: iv.documentUrl ? decrypt(iv.documentUrl) : '',
        // Persona-specific fields (utiles pour le diagnostic admin).
        kycApplicantId: u.kycApplicantId || null,
        kycVerifiedAt: u.kycVerifiedAt || null,
        kycPaidAt: u.kycPaidAt || null, // 21/12 (ADA, V4) — paiement du contrôle, séparé de la décision
      };
    };
    const payload = [
      ...sitters.map(mapDoc('sitter')),
      ...walkers.map(mapDoc('walker')),
    ].sort((a, b) => {
      const da = a.submittedAt ? new Date(a.submittedAt).getTime() : 0;
      const db = b.submittedAt ? new Date(b.submittedAt).getTime() : 0;
      return db - da;
    });
    res.json({ verifications: payload });
  } catch (e) {
    logger.error('[admin/identity-verifications GET]', e);
    res.status(500).json({ error: e.message });
  }
});

// Sprint 7 step 5 — review moderation.
const Review = require('../models/Review');

// Sprint 7 step 6 — platform stats + user moderation.
// v18.6 — walker parity ajouté aux stats (total users, revenue aujourd'hui).
router.get('/platform-stats', requireAdmin, async (req, res) => {
  try {
    const Walker = require('../models/Walker');
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const [
      totalOwners, totalSitters, totalWalkers,
      totalBookings, totalBookingsCompleted,
      premiumCount, topSitterCount, topWalkerCount,
      revAgg, todayRevAgg,
    ] = await Promise.all([
      Owner.countDocuments(),
      Sitter.countDocuments(),
      Walker.countDocuments(),
      Booking.countDocuments(),
      Booking.countDocuments({ status: 'completed' }),
      Owner.countDocuments({ isPremium: true }),
      Sitter.countDocuments({ isTopSitter: true }),
      Walker.countDocuments({ isTopWalker: true }).catch(() => 0),
      Booking.aggregate([
        { $match: { paymentStatus: 'paid' } },
        { $group: { _id: null, total: { $sum: '$pricing.commission' } } },
      ]).catch(() => []),
      Booking.aggregate([
        {
          $match: {
            paymentStatus: 'paid',
            paidAt: { $gte: todayStart },
          },
        },
        { $group: { _id: null, total: { $sum: '$pricing.commission' } } },
      ]).catch(() => []),
    ]);
    // v589 — même règle que /admin/stats (utils/userCounts) : les chiffres
    // affichés ici et sur le tableau de bord sont identiques.
    let users = null;
    try {
      const { countUsers } = require('../utils/userCounts');
      users = await countUsers({ Owner, Sitter, Walker, decrypt, DeletedAccount: require('../models/DeletedAccount') });
    } catch (_) { /* repli : comptes bruts */ }
    res.json({
      totalUsers: users ? users.total : totalOwners + totalSitters + totalWalkers,
      totalOwners: users ? users.owners : totalOwners,
      totalSitters: users ? users.sitters : totalSitters,
      totalWalkers: users ? users.walkers : totalWalkers,
      users,
      totalBookings,
      totalBookingsCompleted,
      premiumCount,
      topSitterCount,
      topWalkerCount,
      platformRevenue: revAgg?.[0]?.total ?? 0,
      todayPlatformRevenue: todayRevAgg?.[0]?.total ?? 0,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// v18.6 — walker ajouté à userModelFor pour que suspend / restore / delete
// marchent aussi pour les walkers dans admin.
const userModelFor = (role) => {
  const Walker = require('../models/Walker');
  if (role === 'sitter') return Sitter;
  if (role === 'owner') return Owner;
  if (role === 'walker') return Walker;
  return null;
};

router.post('/users/:id/suspend', requireAdmin, async (req, res) => {
  try {
    const { role, reason = '' } = req.body || {};
    const Model = userModelFor(role);
    if (!Model) return res.status(400).json({ error: "role must be 'owner' or 'sitter'." });
    const user = await Model.findByIdAndUpdate(
      req.params.id,
      { status: 'suspended', banReason: String(reason) },
      { new: true }
    ).select('status banReason').lean();
    if (!user) return res.status(404).json({ error: 'User not found.' });
    logger.info(`[admin] suspended ${role} ${req.params.id} by ${req.user?.id} — reason: ${reason}`);
    // 28/12/2026 (Daniel : « Oui, toute la personne ») — les autres profils de la même personne suivent. La réponse ne change pas.
    try { await require('../utils/userBlock590').setPersonStatus2812(role, req.params.id, 'suspend', reason); } catch (_) { /* jamais bloquant */ }
    try { await require('../utils/blockedPosts2912').sync(role, req.params.id); } catch (_) { /* jamais bloquant */ } // 29/12 — ses publications en ligne suivent son statut
    // 28/12 — ses connexions en temps réel sont fermées tout de suite (il ne peut plus ni lire ni écrire en direct).
    try { require('../sockets/emitter').disconnectUser2812(role, req.params.id); } catch (_) { /* jamais bloquant */ }
    res.json(user);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/users/:id/reactivate', requireAdmin, async (req, res) => {
  try {
    const { role } = req.body || {};
    const Model = userModelFor(role);
    if (!Model) return res.status(400).json({ error: "role must be 'owner' or 'sitter'." });
    // 28/12/2026 — état du profil AVANT la réactivation : les autres profils de la personne ne suivent que s'ils étaient
    // fermés avec le même statut et le même motif (utils/userBlock590.setPersonStatus2812).
    const was2812 = await Model.findById(req.params.id).select('status banReason').lean().catch(() => null);
    const user = await Model.findByIdAndUpdate(
      req.params.id,
      { status: 'active', banReason: '', bannedAt: null },
      { new: true }
    ).select('status').lean();
    if (!user) return res.status(404).json({ error: 'User not found.' });
    logger.info(`[admin] reactivated ${role} ${req.params.id} by ${req.user?.id}`);
    // 28/12/2026 (Daniel : « Oui, toute la personne ») — les autres profils de la même personne suivent. La réponse ne change pas.
    try { await require('../utils/userBlock590').setPersonStatus2812(role, req.params.id, 'reactivate', '', was2812); } catch (_) { /* jamais bloquant */ }
    try { await require('../utils/blockedPosts2912').sync(role, req.params.id); } catch (_) { /* jamais bloquant */ } // 29/12 — ses publications en ligne suivent son statut
    res.json(user);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/users/:id/ban', requireAdmin, async (req, res) => {
  try {
    const { role, reason = '' } = req.body || {};
    const Model = userModelFor(role);
    if (!Model) return res.status(400).json({ error: "role must be 'owner' or 'sitter'." });
    const user = await Model.findByIdAndUpdate(
      req.params.id,
      { status: 'banned', banReason: String(reason), bannedAt: new Date() },
      { new: true }
    ).select('status banReason bannedAt').lean();
    if (!user) return res.status(404).json({ error: 'User not found.' });
    logger.info(`[admin] banned ${role} ${req.params.id} by ${req.user?.id} — reason: ${reason}`);
    // 28/12/2026 (Daniel : « Oui, toute la personne ») — les autres profils de la même personne suivent. La réponse ne change pas.
    try { await require('../utils/userBlock590').setPersonStatus2812(role, req.params.id, 'ban', reason); } catch (_) { /* jamais bloquant */ }
    try { await require('../utils/blockedPosts2912').sync(role, req.params.id); } catch (_) { /* jamais bloquant */ } // 29/12 — ses publications en ligne suivent son statut
    // 30/12/2026 (Daniel : « Oui, automatise ») — les personnes à qui ce compte a écrit sont prévenues dans leur conversation.
    // Lancé sans attendre : la réponse de l'admin ne change pas et n'est pas retardée (services/closedAccountNotice3012).
    require('../services/closedAccountNotice3012').notify(role, req.params.id, { adminId: req.user && req.user.id }).catch(() => {});
    try { require('../sockets/emitter').disconnectUser2812(role, req.params.id); } catch (_) { /* jamais bloquant */ }
    res.json(user);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// v590 — Daniel : « Bloquer dans Utilisateurs + onglet Profils bloqués, contre
// les spams et les robots ». Bloque/débloque les 3 profils de la personne.
router.post('/users/:id/block', requireAdmin, async (req, res) => {
  try {
    const { setBlocked } = require('../utils/userBlock590');
    const { role, reason = '' } = req.body || {};
    const r = await setBlocked(role, req.params.id, true, reason);
    if (!r.ok) return res.status(r.status).json({ error: r.error });
    // 30/12/2026 (Daniel : « Oui, automatise ») — les personnes à qui ce compte a écrit sont prévenues dans leur conversation.
    // Lancé sans attendre : la réponse de l'admin ne change pas et n'est pas retardée (services/closedAccountNotice3012).
    require('../services/closedAccountNotice3012').notify(role, req.params.id, { adminId: req.user && req.user.id }).catch(() => {});
    logger.info(`[admin] blocked ${role} ${req.params.id} (${r.profiles.length} profil(s)) by ${req.user?.id}`);
    res.json(r);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/users/:id/unblock', requireAdmin, async (req, res) => {
  try {
    const { setBlocked } = require('../utils/userBlock590');
    const { role } = req.body || {};
    // 21/12/2026 (ADA, refonte V4 — règle « pas de déblocage en un clic ») : motif obligatoire, journalisé.
    const reason = String((req.body && req.body.reason) || '').trim();
    if (reason.length < 5) return res.status(400).json({ error: 'Motif du déblocage obligatoire (5 caractères au moins).', code: 'REASON_REQUIRED' });
    const r = await setBlocked(role, req.params.id, false);
    if (!r.ok) return res.status(r.status).json({ error: r.error });
    logger.info(`[admin] unblocked ${role} ${req.params.id} (${r.profiles.length} profil(s)) by ${req.user?.id} — motif : ${reason.slice(0, 300)}`);
    res.json(r);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// 29/12/2026 (BOB, ordre de Daniel) — publications ENCORE EN LIGNE de comptes bloqués AVANT la règle du masquage
// automatique (utils/blockedPosts2912). GET = relevé seul, rien n'est modifié ; POST = les masquer (même marque,
// donc remises en ligne si le compte est débloqué).
router.get('/blocked-posts-2912', requireAdmin, async (req, res) => {
  try { res.json(await require('../utils/blockedPosts2912').backlog({ apply: false })); } catch (e) { res.status(500).json({ error: e.message }); }
});
router.post('/blocked-posts-2912/apply', requireAdmin, async (req, res) => {
  try {
    const r = await require('../utils/blockedPosts2912').backlog({ apply: true });
    logger.info(`[admin] publications de comptes déjà bloqués masquées par ${req.user?.id} : ${r.hidden}`);
    res.json(r);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// v590 — « Dernière connexion : date, heure, lieu, qu'on voie l'activité ».
router.get('/activity', requireAdmin, async (req, res) => {
  try {
    const { activitySummary } = require('../utils/activity590');
    const users = (await activitySummary({ days: Number(req.query.days) || 30 }))
      .map((u) => ({ ...u, email: _plainEmail(u.email) }));
    res.json({ users });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/activity/:userId', requireAdmin, async (req, res) => {
  try {
    const { userSessions } = require('../utils/activity590');
    res.json({ sessions: await userSessions(req.params.userId) });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// v590 — rattrapage : badge staff posé sur les 3 profils de chaque personne staff.
router.post('/staff/sync', requireAdmin, async (req, res) => {
  try {
    const { propagateAllStaff } = require('../utils/staffSync590');
    res.json({ fixed: await propagateAllStaff() });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/blocked-users', requireAdmin, async (req, res) => {
  try {
    const { listBlocked } = require('../utils/userBlock590');
    const users = (await listBlocked()).map((u) => ({ ...u, email: _plainEmail(u.email) }));
    res.json({ users });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/users/search', requireAdmin, async (req, res) => {
  try {
    const { q = '' } = req.query;
    const regex = new RegExp(String(q).trim(), 'i');
    // v565 — les promeneurs manquaient (suspend/ban/reactivate les acceptent
    // déjà) + nombre d'appareils push (fcmTokens) pour diagnostiquer les notifs.
    const sel = 'name email status fcmTokens fcmDevices isStaff createdAt';
    const [owners, sitters, walkers] = await Promise.all([
      Owner.find({ $or: [{ email: regex }, { name: regex }] }).select(sel).limit(20).lean(),
      Sitter.find({ $or: [{ email: regex }, { name: regex }] }).select(sel).limit(20).lean(),
      Walker.find({ $or: [{ email: regex }, { name: regex }] }).select(sel).limit(20).lean(),
    ]);
    // 0111 (ADA, règle Daniel 31/10 « toujours les 3 profils ») : `devices` / `platforms` = ceux de
    // la PERSONNE (jetons distincts de ses profils au même e-mail) ; le compte du seul profil reste
    // dans `profileDevices`.
    const { personFacts } = require('../utils/personAdmin0111');
    const all = [...owners.map((u) => [u, 'owner']), ...sitters.map((u) => [u, 'sitter']), ...walkers.map((u) => [u, 'walker'])];
    const facts = await personFacts(all.map(([u, role]) => ({ role, id: String(u._id) }))).catch(() => new Map());
    const shape = (u, role) => {
      const own = Array.isArray(u.fcmTokens) ? u.fcmTokens.length : 0;
      const ownPlatforms = Array.isArray(u.fcmDevices)
        ? [...new Set(u.fcmDevices.filter((d) => (u.fcmTokens || []).includes(d.token)).map((d) => d.platform).filter(Boolean))]
        : [];
      const p = facts.get(`${role}:${u._id}`);
      return {
        ...u, role, email: _plainEmail(u.email),
        devices: p ? p.devices : own,
        profileDevices: own,
        // v565 — plateformes connues des jetons (ios/android), pour le diagnostic push.
        platforms: p ? p.platforms : ownPlatforms,
        roles: p ? p.roles : [role],
        fcmTokens: undefined, fcmDevices: undefined,
      };
    };
    res.json({ results: all.map(([u, role]) => shape(u, role)) });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/reviews', requireAdmin, async (req, res) => {
  try {
    const { status = 'all', page = 1, limit = 30 } = req.query;
    const filter = {};
    if (status === 'reported') filter.reportedCount = { $gte: 1 };
    else if (status === 'hidden') filter.hidden = true;
    const reviews = await Review.find(filter)
      .sort({ reportedCount: -1, createdAt: -1 })
      .skip((Number(page) - 1) * Number(limit))
      .limit(Number(limit))
      .lean();
    const total = await Review.countDocuments(filter);
    res.json({ reviews, total, page: Number(page), limit: Number(limit) });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.patch('/reviews/:id/hide', requireAdmin, async (req, res) => {
  try {
    const { reason = '' } = req.body || {};
    const review = await Review.findByIdAndUpdate(
      req.params.id,
      { hidden: true, hiddenReason: String(reason), hiddenAt: new Date() },
      { new: true }
    ).lean();
    if (!review) return res.status(404).json({ error: 'Review not found.' });
    res.json({ review });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.patch('/reviews/:id/restore', requireAdmin, async (req, res) => {
  try {
    const review = await Review.findByIdAndUpdate(
      req.params.id,
      { hidden: false, hiddenReason: '', hiddenAt: null },
      { new: true }
    ).lean();
    if (!review) return res.status(404).json({ error: 'Review not found.' });
    res.json({ review });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.delete('/reviews/:id', requireAdmin, async (req, res) => {
  try {
    const review = await Review.findByIdAndDelete(req.params.id).lean();
    if (!review) return res.status(404).json({ error: 'Review not found.' });
    logger.info(`[admin] deleted review ${review._id} by user ${req.user?.id}`);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.patch('/identity-verifications/:id', requireAdmin, async (req, res) => {
  try {
    const { action, reason = '' } = req.body || {};
    if (!['approve', 'reject'].includes(action)) {
      return res.status(400).json({ error: "action must be 'approve' or 'reject'." });
    }
    // v23.1 part 112 — Daniel : "la verification id ne marche pas".
    // Bug : on ne touchait QUE identityVerification.status, mais le
    // reste de l'app (badge Verified sur les cartes, écran KYC user)
    // lit `verified` ET `kycStatus`. Du coup admin approuvait mais le
    // sitter restait "non vérifié" partout. Maintenant on sync les 3
    // sources de vérité dans une seule requête atomique.
    const now = new Date();
    const isApprove = action === 'approve';
    // 23/12/2026 (BOB, ordre de Daniel « Oui, lance-le ») — avant de donner le badge à la main, dire ce que le
    // prestataire de vérification a répondu (rien envoyé, en cours, refusé…) : 409 IDENTITY_NOT_CHECKED tant que
    // l'administrateur n'a pas confirmé (`confirmUnchecked: true`). Détail et interrupteur : utils/kycManual2312.
    if (isApprove) {
      try {
        const g2312 = require('../utils/kycManual2312');
        let target2312 = await Sitter.findById(req.params.id).select(g2312.FIELDS).lean();
        if (!target2312) target2312 = await Walker.findById(req.params.id).select(g2312.FIELDS).lean();
        const c2312 = target2312 ? await g2312.check(target2312, req.body || {}) : { ok: true };
        if (!c2312.ok) return res.status(c2312.status).json(c2312.body);
      } catch (e2312) {
        logger.warn(`[admin/identity-verifications] contrôle 2312 impossible, approbation comme avant : ${e2312 && e2312.message}`);
      }
    }
    const update = {
      'identityVerification.status': isApprove ? 'verified' : 'rejected',
      'identityVerification.reviewedAt': now,
      'identityVerification.rejectionReason': isApprove ? '' : String(reason || ''),
      // Sync legacy "verified" flag (utilisé par sitter_card / walker_card
      // / admin lists pour afficher le badge "Vérifié ✓").
      // 677 — plus « adresse confirmée », ni posé ni RETIRÉ : refuser une pièce rendait « jamais confirmée » une personne qui l'était.
      ...(require('../utils/kycVerified677').kycSetsVerified677() ? { verified: isApprove } : {}),
      // Sync kycStatus (utilisé par l'écran KYC mobile pour afficher
      // l'état actuel à l'utilisateur).
      kycStatus: isApprove ? 'verified' : 'rejected',
      kycVerifiedAt: isApprove ? now : null,
      kycRejectionReason: isApprove ? null : String(reason || ''),
    };
    // Session v3.2 — try Sitter first, then Walker. Same doc id space.
    let role = 'sitter';
    let doc = await Sitter.findByIdAndUpdate(req.params.id, { $set: update }, { new: true })
      .select('name email identityVerification verified kycStatus');
    if (!doc) {
      role = 'walker';
      doc = await Walker.findByIdAndUpdate(req.params.id, { $set: update }, { new: true })
        .select('name email identityVerification verified kycStatus');
    }
    if (!doc) return res.status(404).json({ error: 'Verification target not found.' });
    logger.info(
      `[admin/identity-verifications] ${action} ${role} ${req.params.id} (${doc.email || '?'})${reason ? ' — ' + reason : ''}`,
    );

    // v23.1 part 123 — Daniel : "profil verifier par admin mais pas de
    // badge vérifié". Le badge se met à jour quand le client refetch
    // /users/me/benefits — déclenchons-le via FCM. Réutilise le même
    // type que Persona pour que le handler client soit unique.
    try {
      const { sendNotification } = require('../services/notificationSender');
      sendNotification({
        userId: req.params.id,
        role,
        type: isApprove ? 'kyc_verified' : 'kyc_rejected',
        data: {
          kycStatus: isApprove ? 'verified' : 'rejected',
          reason: isApprove ? '' : String(reason || ''),
          source: 'admin_manual',
        },
        actor: { role: 'admin', id: req.user?.id || null },
      }).catch(() => {});
    } catch (_) { /* non-critical */ }

    res.json({
      status: doc.identityVerification.status,
      reviewedAt: doc.identityVerification.reviewedAt,
      rejectionReason: doc.identityVerification.rejectionReason,
      verified: doc.verified,
      kycStatus: doc.kycStatus,
    });
  } catch (e) {
    logger.error('[admin/identity-verifications]', e);
    res.status(500).json({ error: e.message });
  }
});

// ─── REPORTS (abuse signals from users) ──────────────────────────────────────
// Daniel's request: centralize "Signaler" reports from profile / comment /
// message / photo into a single admin queue with status transitions.
const Report = require('../models/Report');

router.get('/reports', requireAdmin, async (req, res) => {
  try {
    const { status = 'open', targetType, page = 1, limit = 50 } = req.query;
    const filter = {};
    if (status && status !== 'all') filter.status = status;
    if (targetType) filter.targetType = targetType;
    const reports = await Report.find(filter)
      .sort({ createdAt: -1 })
      .skip((Number(page) - 1) * Number(limit))
      .limit(Number(limit))
      .lean();
    const total = await Report.countDocuments(filter);
    const openCount = await Report.countDocuments({ status: 'open' });
    res.json({
      reports,
      total,
      openCount,
      page: Number(page),
      limit: Number(limit),
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.patch('/reports/:id', requireAdmin, async (req, res) => {
  try {
    const { status, resolution = '' } = req.body || {};
    if (!['open', 'reviewing', 'resolved', 'dismissed'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status.' });
    }
    const resolvedBy = req.user?.email || req.user?.id || 'admin';
    const update = {
      status,
      resolution: String(resolution || ''),
    };
    if (status === 'resolved' || status === 'dismissed') {
      update.resolvedAt = new Date();
      update.resolvedBy = resolvedBy;
    }
    const report = await Report.findByIdAndUpdate(
      req.params.id,
      { $set: update },
      { new: true }
    ).lean();
    if (!report) return res.status(404).json({ error: 'Report not found.' });
    logger.info(
      `[admin] report ${report._id} -> ${status} by ${resolvedBy}`
    );
    res.json({ report });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.delete('/reports/:id', requireAdmin, async (req, res) => {
  try {
    const r = await Report.findByIdAndDelete(req.params.id).lean();
    if (!r) return res.status(404).json({ error: 'Report not found.' });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ─── TERMS & CONDITIONS (admin-editable) ─────────────────────────────────────
// Daniel's request: let admin edit the T&C text from the dashboard instead of
// re-building the app every time. The public GET /terms/:lang endpoint is
// served by routes/termsRoutes.js; these admin endpoints let us list and
// upsert documents per language.
const TermsDocument = require('../models/TermsDocument');
const TERMS_LANGS = ['en', 'fr', 'es', 'it', 'de', 'pt'];

// v23.1.288 — Daniel : "cgv et confidentialité page pas remplies". Quand AUCUNE
// version éditée n'existe en base, l'éditeur admin affichait un textarea VIDE,
// alors que l'app montre bel et bien le texte légal intégré dans l'APK
// (backend/legal/*.md). Ces .md sont censés être importés en base par
// seedLegalDocs.js, qui n'a jamais tourné en prod → base vide → admin vide.
// On retombe donc directement sur le fichier .md pour PRÉ-REMPLIR l'éditeur
// avec le contenu réel. `source:'bundled'` indique que ça vient du fichier (pas
// encore stocké/édité en base) ; un Enregistrer le persiste alors en Mongo.
const _fsLegal = require('fs');
const _pathLegal = require('path');
const LEGAL_DIR = _pathLegal.join(__dirname, '..', '..', 'legal');
function readBundledLegal(kind, lang) {
  try {
    const fp = _pathLegal.join(LEGAL_DIR, `${kind}_${String(lang || '').toLowerCase()}.md`);
    if (!_fsLegal.existsSync(fp)) return '';
    return _fsLegal.readFileSync(fp, 'utf8').trim();
  } catch (e) {
    return '';
  }
}

router.get('/terms', requireAdmin, async (req, res) => {
  try {
    const docs = await TermsDocument.find().lean();
    const byLang = {};
    for (const d of docs) byLang[d.language] = d;
    const payload = TERMS_LANGS.map((lang) => {
      const has = Boolean(byLang[lang]);
      const bundled = has ? '' : readBundledLegal('terms', lang);
      return {
        language: lang,
        content: has ? byLang[lang].content : bundled,
        version: byLang[lang]?.version ?? '',
        updatedAt: byLang[lang]?.updatedAt ?? null,
        updatedBy: byLang[lang]?.updatedBy ?? '',
        exists: has,
        source: has ? 'db' : (bundled ? 'bundled' : 'empty'),
      };
    });
    res.json({ languages: TERMS_LANGS, documents: payload });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.get('/terms/:lang', requireAdmin, async (req, res) => {
  try {
    const lang = String(req.params.lang || '').toLowerCase();
    if (!TERMS_LANGS.includes(lang)) {
      return res.status(400).json({ error: 'Unsupported language.' });
    }
    const doc = await TermsDocument.findOne({ language: lang }).lean();
    if (!doc) {
      const bundled = readBundledLegal('terms', lang);
      return res.json({
        language: lang,
        content: bundled,
        version: '',
        updatedAt: null,
        exists: false,
        source: bundled ? 'bundled' : 'empty',
      });
    }
    res.json({ ...doc, exists: true, source: 'db' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.put('/terms/:lang', requireAdmin, async (req, res) => {
  try {
    const lang = String(req.params.lang || '').toLowerCase();
    if (!TERMS_LANGS.includes(lang)) {
      return res.status(400).json({ error: 'Unsupported language.' });
    }
    const { content = '', version = '' } = req.body || {};
    if (typeof content !== 'string') {
      return res.status(400).json({ error: 'content must be a string.' });
    }
    const updatedBy = req.user?.email || req.user?.id || 'admin';
    const doc = await TermsDocument.findOneAndUpdate(
      { language: lang },
      {
        $set: {
          content,
          version: String(version || '1.0'),
          updatedBy,
        },
        $setOnInsert: { language: lang },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    ).lean();
    logger.info(`[admin] terms updated lang=${lang} by ${updatedBy} (len=${content.length})`);
    res.json({ ...doc, exists: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.delete('/terms/:lang', requireAdmin, async (req, res) => {
  try {
    const lang = String(req.params.lang || '').toLowerCase();
    if (!TERMS_LANGS.includes(lang)) {
      return res.status(400).json({ error: 'Unsupported language.' });
    }
    await TermsDocument.deleteOne({ language: lang });
    res.json({ ok: true, language: lang, reverted: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ─── PRIVACY POLICY (admin-editable, session v3.2) ───────────────────────────
// Same pattern as TERMS above but against PrivacyPolicyDocument. Public read
// lives in routes/privacyPolicyRoutes.js.
const PrivacyPolicyDocument = require('../models/PrivacyPolicyDocument');
const PRIVACY_LANGS = ['en', 'fr', 'es', 'it', 'de', 'pt'];

router.get('/privacy-policy', requireAdmin, async (req, res) => {
  try {
    const docs = await PrivacyPolicyDocument.find().lean();
    const byLang = {};
    for (const d of docs) byLang[d.language] = d;
    const payload = PRIVACY_LANGS.map((lang) => {
      const has = Boolean(byLang[lang]);
      const bundled = has ? '' : readBundledLegal('privacy', lang);
      return {
        language: lang,
        content: has ? byLang[lang].content : bundled,
        version: byLang[lang]?.version ?? '',
        updatedAt: byLang[lang]?.updatedAt ?? null,
        updatedBy: byLang[lang]?.updatedBy ?? '',
        exists: has,
        source: has ? 'db' : (bundled ? 'bundled' : 'empty'),
      };
    });
    res.json({ languages: PRIVACY_LANGS, documents: payload });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.get('/privacy-policy/:lang', requireAdmin, async (req, res) => {
  try {
    const lang = String(req.params.lang || '').toLowerCase();
    if (!PRIVACY_LANGS.includes(lang)) {
      return res.status(400).json({ error: 'Unsupported language.' });
    }
    const doc = await PrivacyPolicyDocument.findOne({ language: lang }).lean();
    if (!doc) {
      const bundled = readBundledLegal('privacy', lang);
      return res.json({
        language: lang,
        content: bundled,
        version: '',
        updatedAt: null,
        exists: false,
        source: bundled ? 'bundled' : 'empty',
      });
    }
    res.json({ ...doc, exists: true, source: 'db' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.put('/privacy-policy/:lang', requireAdmin, async (req, res) => {
  try {
    const lang = String(req.params.lang || '').toLowerCase();
    if (!PRIVACY_LANGS.includes(lang)) {
      return res.status(400).json({ error: 'Unsupported language.' });
    }
    const { content = '', version = '' } = req.body || {};
    if (typeof content !== 'string') {
      return res.status(400).json({ error: 'content must be a string.' });
    }
    const updatedBy = req.user?.email || req.user?.id || 'admin';
    const doc = await PrivacyPolicyDocument.findOneAndUpdate(
      { language: lang },
      {
        $set: {
          content,
          version: String(version || '1.0'),
          updatedBy,
        },
        $setOnInsert: { language: lang },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    ).lean();
    logger.info(`[admin] privacy-policy updated lang=${lang} by ${updatedBy} (len=${content.length})`);
    res.json({ ...doc, exists: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.delete('/privacy-policy/:lang', requireAdmin, async (req, res) => {
  try {
    const lang = String(req.params.lang || '').toLowerCase();
    if (!PRIVACY_LANGS.includes(lang)) {
      return res.status(400).json({ error: 'Unsupported language.' });
    }
    await PrivacyPolicyDocument.deleteOne({ language: lang });
    res.json({ ok: true, language: lang, reverted: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ─── PAYMENT ANALYTICS ───────────────────────────────────────────────────────
// Full payment/payout overview for admin dashboard
// 17/12/2026 (BOB, Daniel) — GET /admin/suivi1712 : les réservations du paiement à la fin de la garde
// (à payer, payée à venir, en cours, terminée, annulée), qu'elles viennent d'une annonce ou d'un profil.
// Lecture seule. Calcul : services/suivi1712.js.
router.get('/suivi1712', requireAdmin, async (req, res) => {
  try {
    const { buildSuivi } = require('../services/suivi1712');
    const { isInternalDoc } = require('../utils/userCounts');
    const Application = require('../models/Application');
    const since = new Date(Date.now() - 120 * 86400000);
    const raw = await Booking.find({
      createdAt: { $gte: since },
      $or: [
        { paymentStatus: { $in: ['paid', 'refunded', 'refund', 'failed'] } },
        { status: { $in: ['accepted', 'agreed', 'paid', 'completed', 'payment_failed', 'cancelled', 'refunded'] } },
      ],
    })
      .select('status paymentStatus payoutStatus pricing serviceType date startDate endDate createdAt updatedAt acceptedAt agreedAt '
        + 'paidAt serviceStartedAt serviceEndedAt ownerConfirmedAt scheduledPayoutAt autoReleaseAt payoutAt cancelledAt refundedAt '
        + 'payLater2211 paymentReminder2910 petIds ownerId sitterId walkerId')
      .populate('ownerId', 'name email isStaff location city')
      .populate('sitterId', 'name email isStaff')
      .populate('walkerId', 'name email isStaff')
      .lean();
    const ids = raw.map((x) => x._id);
    const apps = await Application.find({ bookingId: { $in: ids } }).select('bookingId postId').lean().catch(() => []);
    const postOf = new Map(apps.filter((a) => a.postId).map((a) => [String(a.bookingId), String(a.postId)]));
    const bookings = raw.map((x) => {
      const o = x.ownerId || {}; const p = x.sitterId || x.walkerId || {};
      return {
        ...x,
        owner: o.name || '', provider: p.name || '', providerRole: x.walkerId ? 'walker' : 'sitter',
        city: (o.location && o.location.city) || o.city || '',
        animals: Array.isArray(x.petIds) ? x.petIds.length : null,
        postId: postOf.get(String(x._id)) || null,
        internal: isInternalDoc(x.ownerId) || isInternalDoc(x.sitterId) || isInternalDoc(x.walkerId),
      };
    });
    res.json({ generatedAt: new Date().toISOString(), ...buildSuivi(bookings) });
  } catch (e) {
    logger.error('[admin/suivi1712]', e);
    res.status(500).json({ error: e.message });
  }
});

// 17/12/2026 (BOB, design admin V6) — GET /admin/pilotage1712?period=today|yesterday|7d|month|custom&from=&to=
// Revenus bruts de la période (heure de Paris) en 3 catégories : boutique, commissions, vérifications.
// Lecture seule. Calcul : services/pilotage1712.js (tests exclus, un paiement = une ligne, devises séparées,
// frais inconnus = null).
router.get('/pilotage1712', requireAdmin, async (req, res) => {
  try {
    const P = require('../services/pilotage1712');
    const { isInternalEmail, isInternalDoc } = require('../utils/userCounts');
    const b = P.periodBounds(String(req.query.period || 'today'), new Date(), req.query.from, req.query.to);
    const { shopRevenue, rates, catalog } = await loadShopRevenueContext();
    const purchases = (await collectShopPurchases()).map((p) => shopRevenue.enrichPurchase(p, { rates, catalog }));
    const raw = await Booking.find({
      paidAt: { $gte: b.from, $lt: b.to },
      paymentStatus: { $in: ['paid', 'refunded', 'refund'] },
    })
      .select('paidAt paymentStatus pricing serviceType paymentProvider ownerId sitterId walkerId')
      .populate('ownerId', 'name email isStaff')
      .populate('sitterId', 'name email isStaff')
      .populate('walkerId', 'name email isStaff')
      .lean();
    const bookings = raw.map((x) => ({
      _id: x._id, paidAt: x.paidAt, paymentStatus: x.paymentStatus, pricing: x.pricing,
      serviceType: x.serviceType, paymentProvider: x.paymentProvider,
      owner: (x.ownerId && x.ownerId.name) || '', provider: ((x.sitterId || x.walkerId) || {}).name || '',
      // Un essai de l'équipe = compte interne d'UN des deux côtés (ex. john C → Daniel C).
      internal: isInternalDoc(x.ownerId) || isInternalDoc(x.sitterId) || isInternalDoc(x.walkerId),
    }));
    const out = P.buildPilotage({
      purchases, bookings, from: b.from, to: b.to, isInternal: (email) => isInternalEmail(email),
    });
    res.json({
      generatedAt: new Date().toISOString(),
      period: { key: b.key, fromDay: b.fromDay, toDay: b.toDay, from: b.from, to: b.to, timeZone: b.timeZone },
      ...out,
      notes: {
        feesUnknown: 'Frais de carte (Airwallex) non transmis : net direct impossible sans saisie.',
        kycAmount: 'Montant des vérifications = prix enregistré (3 EUR) tant que le montant réel n\'est pas lu.',
      },
    });
  } catch (e) {
    logger.error('[admin/pilotage1712]', e);
    res.status(500).json({ error: e.message });
  }
});

router.get('/payments', requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 30, paymentStatus, payoutStatus, paymentProvider, from, to } = req.query;
    // v23.1.298 — Daniel : "annuler paiement". On inclut 'pending' + 'cancelled'
    // pour que les paiements en attente / annulés soient visibles et que le
    // bouton "Annuler le paiement" soit atteignable depuis l'onglet Paiements.
    const filter = { paymentStatus: { $in: ['paid', 'failed', 'refunded', 'refund', 'pending', 'cancelled'] } };
    if (paymentStatus) filter.paymentStatus = paymentStatus;
    if (payoutStatus) filter.payoutStatus = payoutStatus;
    if (paymentProvider) filter.paymentProvider = paymentProvider;
    if (from || to) {
      filter.paidAt = {};
      if (from) filter.paidAt.$gte = new Date(from);
      if (to) filter.paidAt.$lte = new Date(to);
    }

    // v524 — Daniel : « je veux que les vérifications d'identité apparaissent
    // dans mes paiements ». Les paiements KYC (3 EUR one-shot, kycPaidAt sur
    // Sitter/Walker) sont fusionnés avec les réservations : pas de prestataire
    // ni de payout, la commission = 100 % du montant. Masqués seulement si un
    // filtre les exclut par nature (statut != paid, filtre payout, provider
    // != airwallex). Pagination : on récupère les réservations jusqu'à la fin
    // de la page demandée, on fusionne avec les lignes KYC triées par date,
    // puis on découpe la fenêtre de page.
    const kycVisible =
      (!paymentStatus || paymentStatus === 'paid') &&
      !payoutStatus &&
      (!paymentProvider || ['airwallex', 'wallet'].includes(paymentProvider));
    const kycProvider667 = (u) => (String(u.kycPaymentIntentId || '').startsWith('wallet_') ? 'wallet' : 'airwallex'); // 667
    const inKycRange = (d) => {
      if (!from && !to) return true;
      if (!d) return false;
      const ts = new Date(d).getTime();
      if (from && ts < new Date(from).getTime()) return false;
      if (to && ts > new Date(to).getTime()) return false;
      return true;
    };
    const pageN = Math.max(1, Number(page) || 1);
    const limitN = Math.max(1, Number(limit) || 30);

    const [bookings, total, aggregates, kycSitters, kycWalkers] = await Promise.all([
      Booking.find(filter)
        .sort({ paidAt: -1, createdAt: -1 })
        .limit(pageN * limitN)
        .populate('ownerId', 'name email isStaff')
        .populate('sitterId', 'name email payoutMethod')
        // 08/12 — essai réel : une PROMENADE affichait « Unknown » (seul le
        // gardien était résolu).
        .populate('walkerId', 'name email payoutMethod')
        .lean(),
      Booking.countDocuments(filter),
      Booking.aggregate([
        { $match: { paymentStatus: 'paid' } },
        {
          $group: {
            _id: null,
            totalRevenue: { $sum: '$pricing.totalPrice' },
            totalCommission: { $sum: '$pricing.commission' },
            totalPayouts: { $sum: '$pricing.netPayout' },
            count: { $sum: 1 },
          },
        },
      ]),
      Sitter.find({ kycPaidAt: { $ne: null } })
        .select('name email kycPaidAt kycPaymentIntentId kycPaidAmount kycPaidCurrency')
        .lean(),
      Walker.find({ kycPaidAt: { $ne: null } })
        .select('name email kycPaidAt kycPaymentIntentId kycPaidAmount kycPaidCurrency')
        .lean(),
    ]);

    // Provider breakdown
    const providerBreakdown = await Booking.aggregate([
      { $match: { paymentStatus: 'paid' } },
      {
        $group: {
          _id: '$paymentProvider',
          count: { $sum: 1 },
          total: { $sum: '$pricing.totalPrice' },
          commission: { $sum: '$pricing.commission' },
        },
      },
    ]);

    // 667 — totaux PAR DEVISE (une réservation en dollars ne s'additionne pas à des euros).
    const currencyAgg667 = await Booking.aggregate([
      { $match: { paymentStatus: 'paid' } },
      { $group: { _id: '$pricing.currency', count: { $sum: 1 }, total: { $sum: '$pricing.totalPrice' }, commission: { $sum: '$pricing.commission' }, netPayout: { $sum: '$pricing.netPayout' } } },
    ]);

    // Payout status breakdown
    const payoutBreakdown = await Booking.aggregate([
      { $match: { paymentStatus: 'paid' } },
      {
        $group: {
          _id: '$payoutStatus',
          count: { $sum: 1 },
          total: { $sum: '$pricing.netPayout' },
        },
      },
    ]);

    const agg = aggregates[0] || { totalRevenue: 0, totalCommission: 0, totalPayouts: 0, count: 0 };

    // v524 — lignes KYC fusionnées avec les réservations (voir plus haut).
    // 667 — montant et devise RÉELLEMENT encaissés (utils/kycAmount667), plus de « 3 EUR » en dur.
    const kycUsersAll = [...kycSitters, ...kycWalkers];
    const kyc667 = require('../utils/kycAmount667');
    await kyc667.preload(kycUsersAll);
    const kycSum667 = kyc667.totals(kycUsersAll);
    const kycRows = !kycVisible
      ? []
      : kycUsersAll
          .filter((u) => inKycRange(u.kycPaidAt) && (!paymentProvider || kycProvider667(u) === paymentProvider))
          .map((u) => ({
            ...(() => { const a = kyc667.paidOf(u); return { totalPrice: a.amount, commission: a.amount, currency: a.currency, estimated: a.source !== 'paid' }; })(),
            _id: `kyc_${u._id}`,
            type: 'kyc',
            ownerName: u.name || '-',
            ownerEmail: u.email || '',
            sitterName: '—',
            sitterEmail: '',
            sitterPayoutMethod: '-',
            serviceType: 'kyc',
            date: u.kycPaidAt,
            netPayout: 0,
            paymentStatus: 'paid',
            payoutStatus: 'none',
            paymentProvider: kycProvider667(u),
            paidAt: u.kycPaidAt,
            payoutAt: null,
            payoutError: null,
            airwallexPaymentIntentId: u.kycPaymentIntentId || null,
            paypalOrderId: null,
          }));

    const bookingRows = bookings.map((b) => ({
      _id: b._id,
      type: 'booking',
      ownerName: b.ownerId?.name || 'Unknown',
      ownerEmail: b.ownerId?.email || '',
      sitterName: (b.sitterId || b.walkerId)?.name || 'Unknown',
      sitterEmail: (b.sitterId || b.walkerId)?.email || '',
      sitterPayoutMethod: b.payoutMethod || (b.sitterId || b.walkerId)?.payoutMethod || 'stripe',
      providerRole: b.walkerId ? 'walker' : 'sitter',
      ownerInternal: require('../utils/userCounts').isInternalDoc(b.ownerId),
      serviceType: b.serviceType || '-',
      date: b.date,
      totalPrice: b.pricing?.totalPrice || 0,
      commission: b.pricing?.commission || 0,
      netPayout: b.pricing?.netPayout || 0,
      extraPets: require('../utils/directPrice667').extraPetsView(b.pricing), // 667 — compris dans netPayout, null si aucun
      currency: b.pricing?.currency || 'EUR',
      paymentStatus: b.paymentStatus,
      payoutStatus: b.payoutStatus || 'pending',
      paymentProvider: b.paymentProvider || '-',
      payMethod666: (b.paidClaim661 && b.paidClaim661.method) || '', // 666 : googlepay, applepay, card
      paidAt: b.paidAt,
      payoutAt: b.payoutAt,
      payoutError: b.payoutError,
      airwallexPaymentIntentId: b.airwallexPaymentIntentId,
      paypalOrderId: b.paypalOrderId,
    }));
    // 17/12/2026 (BOB, Daniel : « j'ai eu un paiement boutique mais je n'ai pas la ligne ») — les achats de la
    // boutique (Apple, carte, portefeuille) payés pour de vrai rejoignent la liste, comme les vérifications
    // d'identité : pas de prestataire ni de versement ; « Ma commission » = ce qui reste après la part du store.
    // Offerts, comptes de test (exclus), remboursés et vérifications d'identité (déjà listées) : non.
    const shopVisible = (!paymentStatus || paymentStatus === 'paid') && !payoutStatus;
    let shopRows = [];
    if (shopVisible) {
      try {
        const { shopRevenue, rates, catalog } = await loadShopRevenueContext();
        shopRows = (await collectShopPurchases())
          .map((p) => shopRevenue.enrichPurchase(p, { rates, catalog }))
          .filter((p) => p.channel !== 'promo' && !p.excluded && !p.refunded && Number(p.gross) > 0
            && String(p.shopProduct || p.product || '') !== 'kyc'
            && (!paymentProvider || p.channel === paymentProvider || p.paymentProvider === paymentProvider)
            && inKycRange(p.purchasedAt))
          .map((p, i) => ({
            _id: `shop_${p.paymentId || i}`,
            type: 'shop',
            ownerName: p.userName || '-',
            ownerEmail: p.userEmail || '',
            sitterName: '—',
            sitterEmail: '',
            sitterPayoutMethod: '-',
            providerRole: p.role || '',
            serviceType: String(p.shopProduct || p.product || 'boutique'),
            shopTier: p.tier || null,
            date: p.purchasedAt,
            totalPrice: Number(p.gross) || 0,
            commission: Number(p.net) || 0,
            storeFee: Number(p.storeFee) || 0,
            netPayout: 0,
            currency: p.currency || 'EUR',
            paymentStatus: 'paid',
            payoutStatus: 'none',
            paymentProvider: p.channel || p.paymentProvider || '-',
            paidAt: p.purchasedAt,
            payoutAt: null,
            payoutError: null,
            airwallexPaymentIntentId: p.paymentId || null,
            paypalOrderId: null,
          }));
      } catch (e) {
        logger.warn(`[admin/payments] achats boutique non ajoutés : ${e && e.message}`);
      }
    }
    const merged = [...bookingRows, ...kycRows, ...shopRows].sort(
      (x, y) =>
        new Date(y.paidAt || y.date || 0).getTime() -
        new Date(x.paidAt || x.date || 0).getTime(),
    );
    const start = (pageN - 1) * limitN;

    res.json({
      payments: merged.slice(start, start + limitN),
      total: total + kycRows.length + shopRows.length,
      page: pageN,
      limit: limitN,
      summary: {
        totalRevenue: agg.totalRevenue,
        totalCommission: agg.totalCommission,
        totalPayouts: agg.totalPayouts,
        paidCount: agg.count,
        // v524 — vérifs d'identité payées (all-time). Champs SÉPARÉS : l'UI
        // les ajoute dans les cartes de l'onglet Paiements, mais la vue
        // d'ensemble Finances garde totalCommission = réservations seules
        // (le KYC est déjà compté dans les revenus boutique → pas de double
        // comptage dans « Total HoPetSit »).
        kycCount: kycUsersAll.length,
        // 667 — `kycTotal` = les euros seulement ; les autres devises dans `kycByCurrency` (aucune conversion).
        kycTotal: kycSum667.eur,
        kycByCurrency: kycSum667.byCurrency,
        // 667 — les réservations par devise : `totalRevenue` additionne encore euros et dollars.
        byCurrency: currencyAgg667.reduce((acc, x) => {
          acc[String(x._id || 'EUR').toUpperCase()] = { count: x.count, total: x.total, commission: x.commission, netPayout: x.netPayout };
          return acc;
        }, {}),
      },
      providerBreakdown: (() => {
        const map = providerBreakdown.reduce((acc, p) => {
          acc[p._id || 'unknown'] = { count: p.count, total: p.total, commission: p.commission };
          return acc;
        }, {});
        if (kycUsersAll.length) {
          const aw = map.airwallex || { count: 0, total: 0, commission: 0 };
          aw.count += kycUsersAll.length;
          aw.total += kycSum667.eur;
          aw.commission += kycSum667.eur;
          map.airwallex = aw;
        }
        return map;
      })(),
      payoutBreakdown: payoutBreakdown.reduce((acc, p) => {
        acc[p._id || 'pending'] = { count: p.count, total: p.total };
        return acc;
      }, {}),
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ─── RETRY SITTER PAYOUT (admin) ────────────────────────────────────────────
router.post('/payments/:id/retry-payout', requireAdmin, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ error: 'Booking not found.' });
    if (booking.payoutStatus === 'completed') return res.status(400).json({ error: 'Payout already completed.' });
    booking.payoutStatus = 'pending';
    booking.payoutError = null;
    await booking.save();
    // Trigger payout processing (same as automatic flow)
    const { processSitterPayoutForBooking } = require('../controllers/bookingController');
    if (typeof processSitterPayoutForBooking === 'function') {
      processSitterPayoutForBooking(booking._id).catch(() => {});
    }
    res.json({ message: 'Payout retry queued.', payoutStatus: 'pending' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ─── BOOST ACTIVITY ─────────────────────────────────────────────────────────
// Session v3.3 — now aggregates EVERY shop purchase, not just profile boosts:
//   * Profile boost (Sitter/Owner/Walker.boostPurchases, kind === 'profile')
//   * Map boost   (Sitter/Owner/Walker.boostPurchases, kind === 'map')
//   * Premium subscription (UserSubscription.payments)
//   * Chat add-on (UserChatAddon.payments)
//
// Each entry carries a `product` field ('profile_boost' | 'map_boost' |
// 'premium' | 'chat_addon') so the admin UI can filter / color-code.
//
// v566 — la collecte des achats est sortie dans collectShopPurchases() pour
// être partagée avec GET /admin/shop-revenue (mêmes lignes, mêmes chiffres
// dans le tableau de bord, Mes revenus, la Comptabilité et l'Activité boutique).
async function collectShopPurchases() {
    const now = new Date();

    const UserSubscription = require('../models/UserSubscription');
    const UserChatAddon = require('../models/UserChatAddon');
    const Donation = require('../models/Donation');

    // Fetch boost purchases from all 3 user collections
    // v500 — Daniel : « ni les dons ni les paiements de vérification
    // d'identité n'apparaissent dans l'activité boutique ». On agrège
    // désormais AUSSI : les paiements KYC 3 EUR (kycPaidAt sur Sitter/Walker)
    // + les dons (collection Donation, alimentée par le webhook Airwallex).
    const [sitters, owners, walkers, subs, chatAddons, kycSitters, kycWalkers, donations] = await Promise.all([
      Sitter.find({ 'boostPurchases.0': { $exists: true } })
        .select('name email boostExpiry boostTier boostPurchases')
        .lean(),
      Owner.find({ 'boostPurchases.0': { $exists: true } })
        .select('name email boostExpiry boostTier boostPurchases')
        .lean(),
      Walker.find({ 'boostPurchases.0': { $exists: true } })
        .select('name email boostExpiry boostTier boostPurchases')
        .lean(),
      // v566 — + `history` / `pawspotHistory` : les activations par le webhook
      // Airwallex, par code promo et par cadeau admin n'écrivent QUE là
      // (jamais dans `payments`) et étaient donc invisibles ici.
      UserSubscription.find({
        $or: [
          { 'payments.0': { $exists: true } },
          { 'history.0': { $exists: true } },
          { 'pawspotHistory.0': { $exists: true } },
        ],
      })
        .select('userId userModel payments history pawspotHistory pawspotExpiry currentPeriodEnd status plan')
        .lean(),
      UserChatAddon.find({ 'payments.0': { $exists: true } })
        .select('userId userModel payments currentPeriodEnd status')
        .lean(),
      Sitter.find({ kycPaidAt: { $ne: null } })
        .select('name email kycPaidAt kycPaymentIntentId kycPaidAmount kycPaidCurrency kycStatus')
        .lean(),
      Walker.find({ kycPaidAt: { $ne: null } })
        .select('name email kycPaidAt kycPaymentIntentId kycPaidAmount kycPaidCurrency kycStatus')
        .lean(),
      Donation.find({}).lean().catch(() => []),
    ]);

    // Build a quick lookup for sub/addon userId → name+email so the UI
    // doesn't need a second round-trip per row.
    const allUserIds = new Set();
    [...subs, ...chatAddons].forEach((d) => {
      if (d.userId) allUserIds.add(String(d.userId));
    });
    const [sitterMap, ownerMap, walkerMap] = await Promise.all([
      Sitter.find({ _id: { $in: [...allUserIds] } })
        .select('name email')
        .lean()
        .then((a) => new Map(a.map((u) => [String(u._id), u]))),
      Owner.find({ _id: { $in: [...allUserIds] } })
        .select('name email')
        .lean()
        .then((a) => new Map(a.map((u) => [String(u._id), u]))),
      Walker.find({ _id: { $in: [...allUserIds] } })
        .select('name email')
        .lean()
        .then((a) => new Map(a.map((u) => [String(u._id), u]))),
    ]);
    const resolveUser = (userId, userModel) => {
      const map =
        userModel === 'Owner'
          ? ownerMap
          : userModel === 'Walker'
          ? walkerMap
          : sitterMap;
      return map.get(String(userId)) || {};
    };

    // Flatten profile + map boost purchases
    const pushBoosts = (arr, role, users) => {
      for (const u of users) {
        for (const p of u.boostPurchases || []) {
          const kind = p.kind || 'profile';
          arr.push({
            userId: u._id,
            userName: u.name,
            userEmail: u.email,
            role,
            product: kind === 'map' ? 'map_boost' : 'profile_boost',
            tier: p.tier,
            amount: p.amount,
            currency: p.currency || 'EUR',
            days: p.days,
            purchasedAt: p.purchasedAt,
            paymentProvider: p.paymentProvider || '-',
            paymentId: p.paymentId || '-',
            platform: p.platform || null,
            amountSource: p.amountSource || null,
            excludedFromRevenue: p.excludedFromRevenue === true,
            refundedAt: p.refundedAt || null,
            environment: p.environment || null,
            storefront: p.storefront || null,
            currentBoostTier: u.boostTier,
            boostExpiry: u.boostExpiry,
            isActive: u.boostExpiry ? new Date(u.boostExpiry) > now : false,
          });
        }
      }
    };
    let allPurchases = [];
    pushBoosts(allPurchases, 'sitter', sitters);
    pushBoosts(allPurchases, 'owner', owners);
    pushBoosts(allPurchases, 'walker', walkers);

    // Flatten premium subscription payments
    for (const sub of subs) {
      const u = resolveUser(sub.userId, sub.userModel);
      const isActive =
        sub.status === 'active' &&
        sub.currentPeriodEnd &&
        new Date(sub.currentPeriodEnd) > now;
      for (const p of sub.payments || []) {
        allPurchases.push({
          userId: sub.userId,
          userName: u.name || '-',
          userEmail: u.email || '-',
          role: (sub.userModel || '').toLowerCase(),
          // v23.1.393 — Paw Premium = produit distinct dans l'activité.
          product: /^pawspot_/.test(String(p.plan || sub.plan || '')) ? 'pawspot_sub' : /^premium_/.test(String(p.plan || sub.plan || '')) ? 'pawpremium' : 'premium',
          tier: p.plan || sub.plan || 'monthly',
          amount: p.amount,
          currency: p.currency || 'EUR',
          days: p.periodStart && p.periodEnd
            ? Math.round(
                (new Date(p.periodEnd) - new Date(p.periodStart)) / 86400000,
              )
            : null,
          purchasedAt: p.paidAt,
          paymentProvider: p.paymentProvider || 'stripe',
          paymentId: p.paymentIntentId || '-',
          platform: p.platform || null,
          amountSource: p.amountSource || null,
          excludedFromRevenue: p.excludedFromRevenue === true,
          refundedAt: p.refundedAt || null,
          environment: p.environment || null,
          storefront: p.storefront || null,
          isActive,
        });
      }

      // v566 — activations tracées UNIQUEMENT dans `history` (webhook
      // Airwallex, portefeuille, code promo, cadeau admin) : aucun montant
      // n'y est stocké → shopRevenueService applique le prix catalogue et
      // marque la ligne « estimé » (ou 0 € pour un offert). Dédoublonnage
      // sur l'identifiant de paiement : un achat Apple est dans les DEUX
      // listes (history + payments), on ne le compte qu'une fois.
      const paidIds = new Set(
        (sub.payments || []).map((p) => String(p.paymentIntentId || '')).filter(Boolean),
      );
      for (const h of sub.history || []) {
        const pid = String(h.paymentId || '');
        if (pid && paidIds.has(pid)) continue;
        const hPlan = h.plan || sub.plan || 'monthly';
        allPurchases.push({
          userId: sub.userId,
          userName: u.name || '-',
          userEmail: u.email || '-',
          role: (sub.userModel || '').toLowerCase(),
          product: /^pawspot_/.test(String(hPlan)) ? 'pawspot_sub' : /^premium_/.test(String(hPlan)) ? 'pawpremium' : 'premium',
          tier: hPlan,
          amount: 0,
          currency: h.currency || 'EUR',
          days: h.intervalDays || null,
          purchasedAt: h.activatedAt,
          paymentProvider: h.paymentProvider || 'airwallex',
          paymentId: pid || '-',
          isActive,
          fromHistory: true,
        });
        if (pid) paidIds.add(pid);
      }
      // Abonnement PawSpot payé par carte : seul `pawspotHistory` en garde la
      // trace (paymentId + jours, ni montant ni prestataire). Les achats Apple
      // y figurent aussi mais sont déjà comptés via `payments`.
      const pawspotActive = sub.pawspotExpiry && new Date(sub.pawspotExpiry) > now;
      for (const h of sub.pawspotHistory || []) {
        const pid = String(h.paymentId || '');
        if (!pid || paidIds.has(pid)) continue;
        allPurchases.push({
          userId: sub.userId,
          userName: u.name || '-',
          userEmail: u.email || '-',
          role: (sub.userModel || '').toLowerCase(),
          product: 'pawspot_sub',
          tier: Number(h.days) >= 365 ? 'pawspot_yearly' : 'pawspot_monthly',
          amount: 0,
          currency: 'EUR',
          days: h.days || null,
          purchasedAt: h.at,
          paymentProvider: 'airwallex',
          paymentId: pid,
          isActive: !!pawspotActive,
          fromHistory: true,
        });
        paidIds.add(pid);
      }
    }

    // Flatten chat add-on payments
    for (const addon of chatAddons) {
      const u = resolveUser(addon.userId, addon.userModel);
      const isActive =
        addon.status === 'active' &&
        addon.currentPeriodEnd &&
        new Date(addon.currentPeriodEnd) > now;
      for (const p of addon.payments || []) {
        allPurchases.push({
          userId: addon.userId,
          userName: u.name || '-',
          userEmail: u.email || '-',
          role: (addon.userModel || '').toLowerCase(),
          product: 'chat_addon',
          tier: 'monthly',
          amount: p.amount,
          currency: p.currency || 'EUR',
          days: 30,
          purchasedAt: p.paidAt,
          paymentProvider: p.paymentProvider || 'stripe',
          paymentId: p.paymentIntentId || '-',
          platform: p.platform || null,
          amountSource: p.amountSource || null,
          excludedFromRevenue: p.excludedFromRevenue === true,
          refundedAt: p.refundedAt || null,
          environment: p.environment || null,
          storefront: p.storefront || null,
          isActive,
        });
      }
    }

    // v500 — paiements KYC (vérification d'identité, 3 EUR one-shot).
    const kyc667 = require('../utils/kycAmount667');
    await kyc667.preload([...kycSitters, ...kycWalkers]);
    const pushKyc = (users, role) => {
      for (const u of users) {
        allPurchases.push({
          userId: u._id,
          userName: u.name || '-',
          userEmail: u.email || '-',
          role,
          product: 'kyc',
          tier: null,
          ...(() => { const a = kyc667.paidOf(u); return { amount: a.amount, currency: a.currency, amountSource: a.source === 'paid' ? 'psp' : null }; })(), // 667 — montant réel
          days: null,
          purchasedAt: u.kycPaidAt,
          paymentProvider: 'airwallex',
          paymentId: u.kycPaymentIntentId || '-',
          isActive: true,
          oneShot: true, // achat unique → l'UI affiche « Payé » (pas Actif/Expiré)
        });
      }
    };
    pushKyc(kycSitters, 'sitter');
    pushKyc(kycWalkers, 'walker');

    // v500 — dons (collection Donation, alimentée par le webhook Airwallex).
    for (const d of donations) {
      allPurchases.push({
        userId: d.userId,
        userName: d.name || '-',
        userEmail: d.email || '-',
        role: d.userRole || 'owner',
        product: 'donation',
        tier: null,
        amount: d.amount,
        currency: d.currency || 'EUR',
        days: null,
        purchasedAt: d.paidAt,
        paymentProvider: 'airwallex',
        paymentId: d.paymentIntentId || '-',
        isActive: true,
        oneShot: true,
      });
    }

    // 17/12/2026 (BOB) — un même paiement (même référence Apple / carte) ne
    // compte qu'UNE fois, même s'il apparaît sur deux profils de la personne
    // (restauration d'achat depuis un autre rôle). On garde la ligne la plus
    // ancienne = le vrai jour du paiement.
    const SKIP_DEDUP = /^(-|adminpremium_|admin_gift|gift_|staff_free_|promo_)/i;
    const firstById = new Map();
    allPurchases
      .slice()
      .sort((x, y) => new Date(x.purchasedAt || 0) - new Date(y.purchasedAt || 0))
      .forEach((p) => {
        const id = String(p.paymentId || '');
        if (!id || SKIP_DEDUP.test(id)) return;
        if (!firstById.has(id)) firstById.set(id, p);
      });
    return allPurchases.filter((p) => {
      const id = String(p.paymentId || '');
      if (!id || SKIP_DEDUP.test(id)) return true;
      return firstById.get(id) === p;
    });
}

// v566 — taux de commission des stores (réglables dans l'admin) + catalogue de
// prix, passés au calcul unique de shopRevenueService.
async function loadShopRevenueContext() {
  const shopRevenue = require('../services/shopRevenueService');
  let rates = { ...shopRevenue.DEFAULT_STORE_FEES };
  try {
    const ShopFeeConfig = require('../models/ShopFeeConfig');
    const cfg = await ShopFeeConfig.findOne({ key: 'singleton' }).lean();
    if (cfg) rates = { ...rates, ...shopRevenue.sanitizeRates(cfg) };
  } catch (e) {
    logger.warn(`[admin/shop-revenue] taux non lus, défauts utilisés : ${e.message}`);
  }
  let pricing = {};
  try { pricing = require('../services/pricingService').getAll(); } catch (_) { /* best-effort */ }
  let apple = {};
  try { apple = require('../services/appleIapService').PRODUCT_MAP || {}; } catch (_) { /* best-effort */ }
  return { shopRevenue, rates, catalog: { pricing, apple } };
}

router.get('/boosts', requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 30, tier, role, product, channel } = req.query;
    // v566 — chaque ligne passe par le calcul unique : canal, brut retenu,
    // commission du store, net, « estimé » / « non tracé ». `amount` devient le
    // brut retenu (montant enregistré, sinon prix catalogue) ; le montant
    // d'origine reste dans `amountRecorded`.
    const { shopRevenue, rates, catalog } = await loadShopRevenueContext();
    let allPurchases = (await collectShopPurchases()).map((p) =>
      shopRevenue.enrichPurchase(p, { rates, catalog }),
    );

    // Filter by tier / role / product / canal
    if (tier) allPurchases = allPurchases.filter((p) => p.tier === tier);
    if (role) allPurchases = allPurchases.filter((p) => p.role === role);
    if (product) allPurchases = allPurchases.filter((p) => p.product === product);
    if (channel) allPurchases = allPurchases.filter((p) => p.channel === channel);

    // Sort newest first
    allPurchases.sort(
      (a, b) => new Date(b.purchasedAt || 0) - new Date(a.purchasedAt || 0),
    );

    // Summary stats
    const totalRevenue = allPurchases.reduce((s, p) => s + (p.amount || 0), 0);
    const activeKeys = new Set();
    for (const p of allPurchases) {
      if (p.isActive) activeKeys.add(`${p.product}_${p.role}_${p.userId}`);
    }
    const tierBreakdown = {};
    for (const p of allPurchases) {
      const key = p.tier || 'unknown';
      if (!tierBreakdown[key]) tierBreakdown[key] = { count: 0, revenue: 0 };
      tierBreakdown[key].count++;
      tierBreakdown[key].revenue += p.amount || 0;
    }
    const productBreakdown = {};
    for (const p of allPurchases) {
      const key = p.product || 'unknown';
      if (!productBreakdown[key])
        productBreakdown[key] = { count: 0, revenue: 0 };
      productBreakdown[key].count++;
      productBreakdown[key].revenue += p.amount || 0;
    }

    // Paginate
    const totalCount = allPurchases.length;
    const skip = (Number(page) - 1) * Number(limit);
    const paginated = allPurchases.slice(skip, skip + Number(limit));

    res.json({
      purchases: paginated,
      total: totalCount,
      page: Number(page),
      limit: Number(limit),
      summary: {
        totalRevenue,
        totalPurchases: totalCount,
        activeBoostsCount: activeKeys.size,
        tierBreakdown,
        productBreakdown,
        // v566 — même agrégat que /admin/shop-revenue, sur les lignes filtrées.
        shop: shopRevenue.aggregate(allPurchases),
        rates,
      },
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ─── v566 — REVENUS BOUTIQUE PAR CANAL ──────────────────────────────────────
// Daniel (18/09) : « je vois les chiffres boutique Apple et Play Store, et que
// tout soit synchronisé dans la comptabilité, l'onglet revenus aussi ».
//
// GET /admin/shop-revenue?from=YYYY-MM-DD&to=YYYY-MM-DD[&lines=1]
//   → par canal (apple · google_play · airwallex · paypal · promo · autre) et
//     par produit : ventes, brut, commission du store estimée, net estimé,
//     part « estimée », lignes « non tracées » ; périodes fixes (mois, 30 j,
//     7 j, depuis le début) + fenêtre demandée ; commissions de réservation
//     sur les mêmes fenêtres et total combiné. UN seul calcul
//     (services/shopRevenueService.js), réutilisé par les 4 vues de l'admin.
//   `to` est inclusif (fin de journée), comme /admin/payouts.
// GET/PATCH /admin/shop-revenue/fees → taux de commission des stores.
router.get('/shop-revenue/fees', requireAdmin, async (req, res) => {
  try {
    const { shopRevenue, rates } = await loadShopRevenueContext();
    res.json({ rates, defaults: shopRevenue.DEFAULT_STORE_FEES });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.patch('/shop-revenue/fees', requireAdmin, async (req, res) => {
  try {
    const shopRevenue = require('../services/shopRevenueService');
    const patch = shopRevenue.sanitizeRates(req.body || {});
    if (!Object.keys(patch).length) {
      return res.status(400).json({ error: 'Taux invalide (attendu : apple et/ou google_play, entre 0 et 50 %).' });
    }
    const ShopFeeConfig = require('../models/ShopFeeConfig');
    await ShopFeeConfig.updateOne({ key: 'singleton' }, { $set: patch }, { upsert: true });
    const { rates } = await loadShopRevenueContext();
    logger.info(`[admin/shop-revenue/fees] taux mis à jour : ${JSON.stringify(patch)}`);
    res.json({ rates, defaults: shopRevenue.DEFAULT_STORE_FEES });
  } catch (e) {
    logger.error('[admin/shop-revenue/fees]', e);
    res.status(500).json({ error: e.message });
  }
});

router.get('/shop-revenue', requireAdmin, async (req, res) => {
  try {
    const from = req.query.from ? new Date(String(req.query.from)) : null;
    const to = req.query.to
      ? new Date(new Date(String(req.query.to)).getTime() + 24 * 3600 * 1000 - 1)
      : null;
    if ((from && Number.isNaN(from.getTime())) || (to && Number.isNaN(to.getTime()))) {
      return res.status(400).json({ error: 'Dates invalides (format attendu : YYYY-MM-DD).' });
    }
    const now = new Date();
    const { shopRevenue, rates, catalog } = await loadShopRevenueContext();
    const report = shopRevenue.buildReport(await collectShopPurchases(), { from, to, rates, catalog, now });

    // Commissions de réservation sur les MÊMES fenêtres (même agrégation que
    // /admin/payouts : réservations payées, datées par paidAt).
    const commissionFor = async (gte, lte) => {
      const match = { paymentStatus: 'paid' };
      if (gte || lte) {
        match.paidAt = {};
        if (gte) match.paidAt.$gte = gte;
        if (lte) match.paidAt.$lte = lte;
      }
      const r = await Booking.aggregate([
        { $match: match },
        { $group: { _id: null, commission: { $sum: { $ifNull: ['$pricing.commission', 0] } }, count: { $sum: 1 } } },
      ]);
      return { commission: Math.round((r[0]?.commission || 0) * 100) / 100, count: r[0]?.count || 0 };
    };
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const [cRange, cAll, cMonth, c30, c7] = await Promise.all([
      commissionFor(from, to),
      commissionFor(null, null),
      commissionFor(monthStart, null),
      commissionFor(new Date(now.getTime() - 30 * 86400000), null),
      commissionFor(new Date(now.getTime() - 7 * 86400000), null),
    ]);
    const combine = (c, agg) => ({
      commission: c.commission,
      bookingCount: c.count,
      shopGross: agg.totals.gross,
      shopStoreFee: agg.totals.storeFee,
      shopNet: agg.totals.net,
      // Total HoPetSit = commissions des réservations + boutique.
      totalGross: Math.round((c.commission + agg.totals.gross) * 100) / 100,
      totalNet: Math.round((c.commission + agg.totals.net) * 100) / 100,
    });

    const wantLines = String(req.query.lines || '') === '1';
    const inWindow = (l) => {
      if (!from && !to) return true;
      const d = l.purchasedAt ? new Date(l.purchasedAt).getTime() : NaN;
      if (Number.isNaN(d)) return false;
      return (!from || d >= from.getTime()) && (!to || d <= to.getTime());
    };
    res.json({
      generatedAt: now.toISOString(),
      currency: shopRevenue.MAIN_CURRENCY,
      rates: report.rates,
      defaultRates: shopRevenue.DEFAULT_STORE_FEES,
      channels: report.channels,
      range: report.range,
      periods: report.periods,
      combined: {
        range: combine(cRange, report.range),
        allTime: combine(cAll, report.periods.allTime),
        thisMonth: combine(cMonth, report.periods.thisMonth),
        last30d: combine(c30, report.periods.last30d),
        last7d: combine(c7, report.periods.last7d),
      },
      // Ce qui est réellement tracé aujourd'hui (affiché tel quel dans l'admin).
      tracking: {
        apple: 'catalog_price', // prix catalogue EUR, pas le prix payé dans le store
        google_play: 'not_integrated', // aucun Google Play Billing : Android paie par carte
        airwallex: 'recorded_or_catalog',
        refunds: 'not_tracked',
        catalogHistory: false, // prix catalogue COURANT (pas d'historique des prix)
      },
      ...(wantLines
        ? {
            lines: report.lines
              .filter(inWindow)
              .sort((a, b) => new Date(b.purchasedAt || 0) - new Date(a.purchasedAt || 0))
              .map((l) => ({
                purchasedAt: l.purchasedAt,
                userName: l.userName,
                userEmail: l.userEmail,
                role: l.role,
                channel: l.channel,
                platform: l.platform,
                paymentProvider: l.paymentProvider,
                product: l.shopProduct,
                tier: l.tier,
                currency: l.currency,
                gross: l.gross,
                storeFeeRate: l.storeFeeRate,
                storeFee: l.storeFee,
                net: l.net,
                estimated: l.estimated,
                untraced: l.untraced,
                giftedValue: l.giftedValue,
                paymentId: l.paymentId,
              })),
          }
        : {}),
    });
  } catch (e) {
    logger.error('[admin/shop-revenue]', e);
    res.status(500).json({ error: e.message });
  }
});

// ─── PREMIUM SUBSCRIPTIONS — aggregated stats ───────────────────────────────
// GET /admin/subscriptions/stats
// Returns totals per plan and per user role (Owner / Sitter / Walker), plus
// a currency breakdown and the number of currently active subscriptions.
router.get('/subscriptions/stats', requireAdmin, async (req, res) => {
  try {
    const UserSubscription = require('../models/UserSubscription');

    const now = new Date();
    const all = await UserSubscription.find({}).lean();

    const breakdown = {
      active: 0,
      expired: 0,
      canceled: 0,
      pending: 0,
      byPlan: { monthly: 0, yearly: 0, none: 0 },
      byRole: { Owner: 0, Sitter: 0, Walker: 0 },
      byCurrency: {},
      totalRevenueByCurrency: {},
      totalPayments: 0,
    };

    for (const sub of all) {
      const isActive = sub.status === 'active' && sub.currentPeriodEnd && new Date(sub.currentPeriodEnd) > now;
      if (isActive) breakdown.active += 1;
      else if (sub.status === 'expired') breakdown.expired += 1;
      else if (sub.status === 'canceled') breakdown.canceled += 1;
      else breakdown.pending += 1;

      if (breakdown.byPlan[sub.plan] !== undefined) breakdown.byPlan[sub.plan] += 1;
      if (breakdown.byRole[sub.userModel] !== undefined) breakdown.byRole[sub.userModel] += 1;

      for (const p of sub.payments || []) {
        const cur = (p.currency || 'EUR').toUpperCase();
        breakdown.byCurrency[cur] = (breakdown.byCurrency[cur] || 0) + 1;
        breakdown.totalRevenueByCurrency[cur] = +(
          (breakdown.totalRevenueByCurrency[cur] || 0) + (p.amount || 0)
        ).toFixed(2);
        breakdown.totalPayments += 1;
      }
    }

    res.json({ stats: breakdown, totalSubscriptions: all.length });
  } catch (e) {
    logger.error('[admin/subscriptions/stats]', e);
    res.status(500).json({ error: e.message });
  }
});

// GET /admin/subscriptions — paginated list of all subs (latest first)
router.get('/subscriptions', requireAdmin, async (req, res) => {
  try {
    const UserSubscription = require('../models/UserSubscription');
    const page = Math.max(1, parseInt(req.query.page || '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit || '25', 10)));
    const filter = {};
    if (req.query.role && ['Owner', 'Sitter', 'Walker'].includes(req.query.role)) {
      filter.userModel = req.query.role;
    }
    if (req.query.status) filter.status = req.query.status;

    const [items, total] = await Promise.all([
      UserSubscription.find(filter)
        .sort({ updatedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      UserSubscription.countDocuments(filter),
    ]);

    res.json({
      items,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (e) {
    logger.error('[admin/subscriptions]', e);
    res.status(500).json({ error: e.message });
  }
});

// GET /admin/walkers — list walker accounts with boost + premium summary
router.get('/walkers', requireAdmin, async (req, res) => {
  try {
    const Walker = require('../models/Walker');
    const UserSubscription = require('../models/UserSubscription');
    const page = Math.max(1, parseInt(req.query.page || '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit || '25', 10)));

    const [walkers, total] = await Promise.all([
      Walker.find({})
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .select('-password -paypalEmail -ibanNumber -bankAccount.numberEnc -insuranceCertUrl')
        .lean(),
      Walker.countDocuments(),
    ]);

    // Enrich with subscription status
    const walkerIds = walkers.map((w) => w._id);
    const subs = await UserSubscription.find({
      userModel: 'Walker',
      userId: { $in: walkerIds },
    }).lean();
    const subByUser = new Map(subs.map((s) => [String(s.userId), s]));

    const enriched = walkers.map((w) => {
      const sub = subByUser.get(String(w._id));
      const now = new Date();
      const isPremium = sub && sub.status === 'active' && sub.currentPeriodEnd && new Date(sub.currentPeriodEnd) > now;
      return {
        ...w,
        subscription: sub
          ? {
              plan: sub.plan,
              status: sub.status,
              isPremium,
              currentPeriodEnd: sub.currentPeriodEnd,
              totalPayments: (sub.payments || []).length,
            }
          : null,
      };
    });

    res.json({
      items: enriched,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (e) {
    logger.error('[admin/walkers]', e);
    res.status(500).json({ error: e.message });
  }
});

// ─── MAP POI MODERATION ────────────────────────────────────────────────────
// GET /admin/map-pois?status=pending|active|rejected
router.get('/map-pois', requireAdmin, async (req, res) => {
  try {
    const MapPOI = require('../models/MapPOI');
    const page = Math.max(1, parseInt(req.query.page || '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit || '25', 10)));
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.category) filter.category = req.query.category;

    const [items, total] = await Promise.all([
      MapPOI.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      MapPOI.countDocuments(filter),
    ]);
    res.json({
      items,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (e) {
    logger.error('[admin/map-pois]', e);
    res.status(500).json({ error: e.message });
  }
});

// POST /admin/map-pois/:id/validate — approve a pending submission
router.post('/map-pois/:id/validate', requireAdmin, async (req, res) => {
  try {
    const MapPOI = require('../models/MapPOI');
    const poi = await MapPOI.findById(req.params.id);
    if (!poi) return res.status(404).json({ error: 'POI not found.' });
    poi.status = 'active';
    poi.validatedBy = req.user.id;
    poi.validatedAt = new Date();
    await poi.save();
    res.json({ poi });
  } catch (e) {
    logger.error('[admin/map-pois/validate]', e);
    res.status(500).json({ error: e.message });
  }
});

// POST /admin/map-pois/:id/reject — reject a pending submission
router.post('/map-pois/:id/reject', requireAdmin, async (req, res) => {
  try {
    const MapPOI = require('../models/MapPOI');
    const poi = await MapPOI.findById(req.params.id);
    if (!poi) return res.status(404).json({ error: 'POI not found.' });
    poi.status = 'rejected';
    poi.rejectionReason = req.body.reason || '';
    poi.validatedBy = req.user.id;
    poi.validatedAt = new Date();
    await poi.save();
    res.json({ poi });
  } catch (e) {
    logger.error('[admin/map-pois/reject]', e);
    res.status(500).json({ error: e.message });
  }
});

// ─── MAP REPORT MODERATION ─────────────────────────────────────────────────
// GET /admin/map-reports?hidden=true|false
router.get('/map-reports', requireAdmin, async (req, res) => {
  try {
    const MapReport = require('../models/MapReport');
    const page = Math.max(1, parseInt(req.query.page || '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit || '25', 10)));
    const filter = {};
    if (req.query.hidden === 'true') filter.hidden = true;
    if (req.query.hidden === 'false') filter.hidden = false;
    if (req.query.type) filter.type = req.query.type;

    const [items, total] = await Promise.all([
      MapReport.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      MapReport.countDocuments(filter),
    ]);
    res.json({
      items,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (e) {
    logger.error('[admin/map-reports]', e);
    res.status(500).json({ error: e.message });
  }
});

// DELETE /admin/map-reports/:id — hard-delete (admin override)
router.delete('/map-reports/:id', requireAdmin, async (req, res) => {
  try {
    const MapReport = require('../models/MapReport');
    const r = await MapReport.findByIdAndDelete(req.params.id);
    if (!r) return res.status(404).json({ error: 'Not found.' });
    res.json({ ok: true });
  } catch (e) {
    logger.error('[admin/map-reports/delete]', e);
    res.status(500).json({ error: e.message });
  }
});

// POST /admin/map-reports/:id/restore — unhide a flagged report
router.post('/map-reports/:id/restore', requireAdmin, async (req, res) => {
  try {
    const MapReport = require('../models/MapReport');
    const r = await MapReport.findById(req.params.id);
    if (!r) return res.status(404).json({ error: 'Not found.' });
    r.hidden = false;
    r.flags = []; // clear flag log after moderator review
    await r.save();
    res.json({ ok: true });
  } catch (e) {
    logger.error('[admin/map-reports/restore]', e);
    res.status(500).json({ error: e.message });
  }
});

// ═════════════════════════════════════════════════════════════════════════════
//  PRICING — shop price grid (Boost / Map Boost / Premium) x 4 currencies
// ═════════════════════════════════════════════════════════════════════════════

/**
 * GET /admin/pricing — returns the current pricing grid used by the shop.
 * Shape:
 *   {
 *     pricing: {
 *       boost:    { EUR: {bronze,silver,gold,platinum}, GBP: {...}, CHF: {...}, USD: {...} },
 *       mapBoost: { same shape },
 *       premium:  { EUR: {monthly,yearly}, GBP: {...}, CHF: {...}, USD: {...} }
 *     },
 *     defaults: { same shape },          // what "Reset" would restore to
 *     currencies: ['EUR','GBP','CHF','USD']
 *   }
 */
// v561 — Versions de l'app (mise à jour dans l'app). GET/PATCH du singleton.
router.get('/app-version', requireAdmin, async (req, res) => {
  try {
    const AppVersionConfig = require('../models/AppVersionConfig');
    const doc = await AppVersionConfig.getSingleton();
    res.json({ android: doc.android, ios: doc.ios, updatedAt: doc.updatedAt });
  } catch (e) {
    logger.error('[admin/app-version:get]', e);
    res.status(500).json({ error: e.message });
  }
});

router.patch('/app-version', requireAdmin, async (req, res) => {
  try {
    const AppVersionConfig = require('../models/AppVersionConfig');
    const doc = await AppVersionConfig.getSingleton();
    const clean = (p) => {
      if (!p || typeof p !== 'object') return null;
      const out = {};
      if (p.latest !== undefined) out.latest = Math.max(0, parseInt(p.latest, 10) || 0);
      if (p.minimum !== undefined) out.minimum = Math.max(0, parseInt(p.minimum, 10) || 0);
      if (typeof p.url === 'string') out.url = p.url.trim().slice(0, 300);
      if (typeof p.message === 'string') out.message = p.message.trim().slice(0, 300);
      return out;
    };
    for (const plat of ['android', 'ios']) {
      const c = clean(req.body?.[plat]);
      if (c) doc[plat] = { ...(doc[plat]?.toObject ? doc[plat].toObject() : doc[plat]), ...c };
    }
    await doc.save();
    try { require('./appVersionRoutes').invalidateCache(); } catch (_) { /* noop */ }
    res.json({ android: doc.android, ios: doc.ios, updatedAt: doc.updatedAt });
  } catch (e) {
    logger.error('[admin/app-version:patch]', e);
    res.status(500).json({ error: e.message });
  }
});

router.get('/pricing', requireAdmin, (req, res) => {
  try {
    res.json({
      pricing: pricingService.getAll(),
      defaults: pricingService.DEFAULTS,
      currencies: pricingService.CURRENCIES,
    });
  } catch (e) {
    logger.error('[admin/pricing:get]', e);
    res.status(500).json({ error: e.message });
  }
});

/**
 * PATCH /admin/pricing — partial update of the pricing grid.
 * Accepts the same shape as GET.pricing; only provided keys are updated.
 * Example body:
 *   { "boost": { "EUR": { "bronze": 5.99 } } }
 */
router.patch('/pricing', requireAdmin, async (req, res) => {
  try {
    const patch = req.body || {};
    const updated = await pricingService.update(patch);
    res.json({ ok: true, pricing: updated });
  } catch (e) {
    logger.warn('[admin/pricing:patch]', e);
    res.status(400).json({ error: e.message });
  }
});

/**
 * POST /admin/pricing/reset — wipes any admin customizations and restores the
 * hardcoded defaults. Useful if the grid gets fat-fingered.
 */
router.post('/pricing/reset', requireAdmin, async (req, res) => {
  try {
    const restored = await pricingService.resetToDefaults();
    res.json({ ok: true, pricing: restored });
  } catch (e) {
    logger.error('[admin/pricing:reset]', e);
    res.status(500).json({ error: e.message });
  }
});

// ═════════════════════════════════════════════════════════════════════════════
//  ANNONCES (Post) MODERATION — list, ban/unban, hard-delete a reservation
//  request. Uses soft-delete (hidden=true) by default so the post remains
//  in the DB for audit + data history; hard-delete is reserved for clearly
//  malicious content.
// ═════════════════════════════════════════════════════════════════════════════

router.get('/posts', requireAdmin, async (req, res) => {
  try {
    const Post = require('../models/Post');
    const {
      page = 1,
      limit = 30,
      status = 'all',     // all | live | banned
      postType,           // request | media
      q,                  // search in body
    } = req.query;

    const filter = {};
    if (status === 'live') filter.hidden = { $ne: true };
    if (status === 'banned') filter.hidden = true;
    if (postType) filter.postType = postType;
    if (q && q.trim().length > 0) {
      filter.body = { $regex: q.trim(), $options: 'i' };
    }

    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10)));
    const skip = (pageNum - 1) * limitNum;

    const [rows, total] = await Promise.all([
      Post.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .populate('ownerId', 'name email avatar')
        .lean(),
      Post.countDocuments(filter),
    ]);

    const posts = rows.map((p) => ({
      id: p._id.toString(),
      postType: p.postType,
      body: p.body,
      notes: p.notes || '',
      serviceTypes: p.serviceTypes || [],
      serviceLocation: p.serviceLocation,
      // 01/01/2027 (BOB) — l'autre champ du lieu, le choix du propriétaire, le point de rendez-vous, l'état : lecture seule.
      houseSittingVenue: p.houseSittingVenue || null,
      placeChosen667: p.placeChosen667 === true,
      meetingPoint: p.meetingPoint || '',
      requestState: p.status === 'closed' || p.closedAt ? 'closed' : (p.reservedBy && p.reservedBy.bookingId ? 'reserved' : 'open'),
      startDate: p.startDate,
      endDate: p.endDate,
      // 620 (ZOE, relevé ADA) — mode de dates, visites/jour, code postal.
      dateMode: require('../utils/pricingEngine620').effectiveDateMode(p),
      visitsPerDay: [1, 2].includes(Number(p.visitsPerDay)) ? Number(p.visitsPerDay) : null,
      postalCode: p.location?.postalCode || '',
      city: p.location?.city || '',
      owner: {
        id: p.ownerId?._id?.toString() || '',
        name: p.ownerId?.name || '',
        email: p.ownerId?.email || '',
        avatar: p.ownerId?.avatar?.url || '',
      },
      hidden: p.hidden === true,
      bannedAt: p.bannedAt,
      bannedBy: p.bannedBy,
      bannedReason: p.bannedReason,
      moderationNote: p.moderationNote || '', // 21/12 (ADA, V4) — historique des décisions de modération
      moderationNote: p.moderationNote,
      createdAt: p.createdAt,
    }));

    res.json({
      posts,
      total,
      page: pageNum,
      limit: limitNum,
      pages: Math.ceil(total / limitNum),
    });
  } catch (e) {
    logger.error('[admin/posts:get]', e);
    res.status(500).json({ error: e.message });
  }
});

router.post('/posts/:id/ban', requireAdmin, async (req, res) => {
  try {
    const Post = require('../models/Post');
    const { reason = '', note = '' } = req.body || {};
    // 21/12/2026 (ADA, refonte V4) — raison obligatoire, ajoutée à l'historique de modération de l'annonce.
    if (String(reason).trim().length < 3) return res.status(400).json({ error: 'Raison obligatoire.', code: 'REASON_REQUIRED' });
    const p = await Post.findById(req.params.id);
    if (!p) return res.status(404).json({ error: 'Post not found.' });
    p.moderationNote = (String(p.moderationNote || '') + '\n' + new Date().toISOString().slice(0, 16) + ' masquée : ' + String(reason).trim().slice(0, 300)).trim().slice(-1000);

    p.hidden = true;
    p.hiddenWhy2712 = ''; // 2712 — masquée par la modération : l'ouverture de l'app ne la remettra JAMAIS en ligne
    p.blockedHidden2912At = null; // 2912 — masquée À LA MAIN : le déblocage du compte ne la remettra jamais en ligne
    p.bannedAt = new Date();
    p.bannedBy = req.user?.email || req.user?.id || 'admin';
    p.bannedReason = String(reason).slice(0, 500);
    if (note) p.moderationNote = String(note).slice(0, 1000);
    await p.save();

    res.json({ ok: true, postId: p._id.toString(), bannedAt: p.bannedAt });
  } catch (e) {
    logger.error('[admin/posts/ban]', e);
    res.status(500).json({ error: e.message });
  }
});

router.post('/posts/:id/unban', requireAdmin, async (req, res) => {
  try {
    const Post = require('../models/Post');
    // 21/12/2026 (ADA, refonte V4) — remise en ligne avec raison ; l'ancienne raison reste dans l'historique.
    const reason = String((req.body && req.body.reason) || '').trim();
    if (reason.length < 3) return res.status(400).json({ error: 'Raison obligatoire.', code: 'REASON_REQUIRED' });
    const p = await Post.findById(req.params.id);
    if (!p) return res.status(404).json({ error: 'Post not found.' });
    // 2712 (ordre de Daniel « app obligatoire ») — demande qui ATTEND l'app (jamais masquée par la modération) : la
    // remettre en ligne depuis l'admin = la publier vraiment, gardiens prévenus (utils/appOnly2712).
    if (require('../utils/appOnly2712').isWaiting(p)) {
      const done = await require('../utils/appOnly2712').activateOwner(String(p.ownerId), { via: 'admin' });
      return res.json({ ok: true, postId: p._id.toString(), appActivated: done.length });
    }
    p.moderationNote = (String(p.moderationNote || '') + '\n' + new Date().toISOString().slice(0, 16) + ' remise en ligne : ' + reason.slice(0, 300)).trim().slice(-1000);
    p.hidden = false;
    p.bannedAt = null;
    p.bannedBy = '';
    p.bannedReason = '';
    p.blockedHidden2912At = null; // 2912 — remise en ligne à la main : la marque du masquage automatique s'efface
    await p.save();
    res.json({ ok: true, postId: p._id.toString() });
  } catch (e) {
    logger.error('[admin/posts/unban]', e);
    res.status(500).json({ error: e.message });
  }
});

router.delete('/posts/:id', requireAdmin, async (req, res) => {
  try {
    const Post = require('../models/Post');
    const p = await Post.findByIdAndDelete(req.params.id);
    if (!p) return res.status(404).json({ error: 'Post not found.' });
    // 29/12/2026 (contrôle de ZOE, C4) — comme la suppression par le propriétaire (postController.deletePost) : les
    // candidatures de la demande sont ARCHIVÉES (jamais supprimées). Sans cela, le candidat gardait dans son fil le
    // créneau et le prix d'une demande supprimée par la modération. Jamais bloquant : la demande est déjà effacée.
    let archivedApplications = 0;
    try {
      archivedApplications = await require('../utils/applicationsVisible3110').archiveApplicationsOfPost(p._id, 'post_deleted_admin');
    } catch (e) {
      logger.warn(`[admin/posts/delete] candidatures non archivées (${e && e.message ? e.message : e})`);
    }
    logger.info(`[admin/posts/delete] ${req.params.id} by ${req.user?.id} — ${archivedApplications} candidature(s) archivée(s) — raison : ${String((req.body && req.body.reason) || '').slice(0, 300)}`); // 21/12 (ADA, V4)
    res.json({ ok: true, deleted: p._id.toString(), archivedApplications });
  } catch (e) {
    logger.error('[admin/posts/delete]', e);
    res.status(500).json({ error: e.message });
  }
});

// ═════════════════════════════════════════════════════════════════════════════
//  PAWMAP AGGREGATED STATS — admin dashboard for map POIs + reports.
//  Returns counts grouped by category / type, live vs expired, and recent
//  activity trend so admin can monitor community contributions. Post-TTL-
//  removal, all historical reports are kept in the DB — the "expired" bucket
//  is the bulk of the dataset (future data treasure per Daniel's ask).
// ═════════════════════════════════════════════════════════════════════════════

// ── Seed controls (OSM import) ──────────────────────────────────────────────
// Populates the mappois collection from OpenStreetMap via Overpass. Runs
// async in the background (Overpass can take 60-120s per country × category
// so we never wait on the HTTP response).

router.get('/pawmap/seed/countries', requireAdmin, (req, res) => {
  res.json({
    countries: mapPoiSeedService.ALL_EU_COUNTRIES,
    // v503 — Daniel : USA + tous les états, comme les pays européens.
    usStates: mapPoiSeedService.ALL_US_STATES,
    // v505 — Daniel : Canada (provinces + territoires).
    caProvinces: mapPoiSeedService.ALL_CA_PROVINCES,
    categories: Object.keys(mapPoiSeedService.CATEGORY_TAGS),
    bboxes: mapPoiSeedService.COUNTRY_BBOX,
  });
});

router.post('/pawmap/seed', requireAdmin, (req, res) => {
  try {
    const { country, categories, limit } = req.body || {};
    if (!country) return res.status(400).json({ error: 'Missing country.' });
    const jobId = mapPoiSeedService.runSeed({
      country,
      categories: Array.isArray(categories) ? categories : null,
      limit: limit ? parseInt(limit, 10) : null,
    });
    res.json({ ok: true, jobId });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// v509 — Daniel : « ajouter ville ou pays que je tape et rajoute ds la paw
// map ». Géocode le texte (Nominatim/OSM) puis lance le même seed OSM sur la
// zone trouvée (ville, région ou pays). Répond après le géocodage pour
// pouvoir dire à l'admin ce qui a été trouvé ; le seed tourne en fond.
router.post('/pawmap/seed/place', requireAdmin, async (req, res) => {
  try {
    const { query, categories, limit } = req.body || {};
    const q = String(query || '').trim();
    if (q.length < 2) return res.status(400).json({ error: 'Missing place query.' });
    const place = await mapPoiSeedService.geocodePlace(q);
    if (!place) {
      return res.status(404).json({ error: `Lieu introuvable : « ${q} »` });
    }
    const jobId = mapPoiSeedService.runSeedPlace({
      bbox: place.bbox,
      label: place.displayName,
      countryCode: place.countryCode,
      categories: Array.isArray(categories) ? categories : null,
      limit: limit ? parseInt(limit, 10) : null,
    });
    res.json({ ok: true, jobId, place: place.displayName });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.post('/pawmap/seed/batch', requireAdmin, (req, res) => {
  try {
    const { countries, categories, limit } = req.body || {};
    const jobId = mapPoiSeedService.runSeedBatch({
      countries: Array.isArray(countries) ? countries : null, // null = ALL EU
      categories: Array.isArray(categories) ? categories : null,
      limit: limit ? parseInt(limit, 10) : null,
    });
    res.json({ ok: true, jobId });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.get('/pawmap/seed/jobs', requireAdmin, (req, res) => {
  res.json({ jobs: mapPoiSeedService.listJobs() });
});

router.get('/pawmap/seed/jobs/:jobId', requireAdmin, (req, res) => {
  const job = mapPoiSeedService.getJobStatus(req.params.jobId);
  if (!job) return res.status(404).json({ error: 'Job not found.' });
  res.json({ job });
});

router.get('/pawmap/stats', requireAdmin, async (req, res) => {
  try {
    const MapPOI = require('../models/MapPOI');
    const MapReport = require('../models/MapReport');
    const now = new Date();
    const last7d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    // POIs: group by category + moderation status.
    const [poiByCategory, poiByStatus, poiTotal] = await Promise.all([
      MapPOI.aggregate([
        { $group: { _id: '$category', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      MapPOI.aggregate([
        { $group: { _id: '$moderationStatus', count: { $sum: 1 } } },
      ]),
      MapPOI.countDocuments(),
    ]);

    // Reports: group by type + live/expired/hidden breakdown.
    const [
      reportByType,
      reportTotal,
      reportLive,
      reportExpired,
      reportHidden,
      reportLast7d,
    ] = await Promise.all([
      MapReport.aggregate([
        {
          $group: {
            _id: '$type',
            total: { $sum: 1 },
            live: {
              $sum: {
                $cond: [
                  { $and: [{ $gt: ['$expiresAt', now] }, { $ne: ['$hidden', true] }] },
                  1,
                  0,
                ],
              },
            },
            expired: {
              $sum: { $cond: [{ $lte: ['$expiresAt', now] }, 1, 0] },
            },
            hidden: {
              $sum: { $cond: [{ $eq: ['$hidden', true] }, 1, 0] },
            },
          },
        },
        { $sort: { total: -1 } },
      ]),
      MapReport.countDocuments(),
      MapReport.countDocuments({ expiresAt: { $gt: now }, hidden: false }),
      MapReport.countDocuments({ expiresAt: { $lte: now } }),
      MapReport.countDocuments({ hidden: true }),
      MapReport.countDocuments({ createdAt: { $gte: last7d } }),
    ]);

    // Cities with the most reports (top 10) — useful to spot active zones.
    const topCities = await MapReport.aggregate([
      { $match: { 'location.city': { $ne: '' } } },
      { $group: { _id: '$location.city', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 },
    ]);

    res.json({
      pois: {
        total: poiTotal,
        byCategory: poiByCategory.map((x) => ({
          category: x._id,
          count: x.count,
        })),
        byStatus: poiByStatus.map((x) => ({
          status: x._id || 'unknown',
          count: x.count,
        })),
      },
      reports: {
        total: reportTotal,
        live: reportLive,
        expired: reportExpired,
        hidden: reportHidden,
        last7d: reportLast7d,
        byType: reportByType.map((x) => ({
          type: x._id,
          total: x.total,
          live: x.live,
          expired: x.expired,
          hidden: x.hidden,
        })),
      },
      topReportCities: topCities.map((x) => ({
        city: x._id,
        count: x.count,
      })),
    });
  } catch (e) {
    logger.error('[admin/pawmap/stats]', e);
    res.status(500).json({ error: e.message });
  }
});

// ═════════════════════════════════════════════════════════════════════════════
//  SERVICE CATALOG — bookable services (dog_walking / day_care / pet_sitting)
//  + duration presets for Promenade / Sortie longue
// ═════════════════════════════════════════════════════════════════════════════

router.get('/services', requireAdmin, (req, res) => {
  try {
    res.json({
      catalog: serviceCatalogService.getAll(),
      defaults: serviceCatalogService.DEFAULTS,
      serviceKeys: serviceCatalogService.SERVICE_KEYS,
      languages: serviceCatalogService.SUPPORTED_LANGS,
    });
  } catch (e) {
    logger.error('[admin/services:get]', e);
    res.status(500).json({ error: e.message });
  }
});

router.patch('/services', requireAdmin, async (req, res) => {
  try {
    const updated = await serviceCatalogService.update(req.body || {});
    res.json({ ok: true, catalog: updated });
  } catch (e) {
    logger.warn('[admin/services:patch]', e);
    res.status(400).json({ error: e.message });
  }
});

router.post('/services/reset', requireAdmin, async (req, res) => {
  try {
    const restored = await serviceCatalogService.resetToDefaults();
    res.json({ ok: true, catalog: restored });
  } catch (e) {
    logger.error('[admin/services:reset]', e);
    res.status(500).json({ error: e.message });
  }
});

// ─── v18.9.8 — IBAN Manual Payouts (Mark as Paid) ───────────────────────────
// Liste des bookings en attente de virement manuel (payoutStatus =
// 'pending_manual_transfer'). Ces bookings ont été payées par l'owner mais
// le provider reçoit par IBAN → transfer à faire à la main côté admin.
router.get('/iban-payouts/pending', requireAdmin, async (req, res) => {
  try {
    const bookings = await Booking.find({
      payoutStatus: 'pending_manual_transfer',
    })
      .sort({ 'manualPayoutDetails.queuedAt': 1 })
      .populate('ownerId', 'name email')
      .populate('sitterId', 'name email ibanHolder ibanNumber ibanBic')
      .populate('walkerId', 'name email ibanHolder ibanNumber ibanBic')
      .limit(200)
      .lean();

    const items = bookings.map((b) => {
      const provider = b.walkerId || b.sitterId;
      return {
        bookingId: b._id,
        providerName: provider?.name || '-',
        providerEmail: provider?.email || '-',
        providerRole: b.walkerId ? 'walker' : 'sitter',
        ownerName: b.ownerId?.name || '-',
        amount: b.manualPayoutDetails?.amount ?? b.pricing?.netPayout ?? 0,
        currency: b.manualPayoutDetails?.currency || b.pricing?.currency || 'EUR',
        ibanHolder: b.manualPayoutDetails?.holderName || provider?.ibanHolder || '-',
        ibanMasked: b.manualPayoutDetails?.ibanMasked || '-',
        ibanBic: b.manualPayoutDetails?.bic || provider?.ibanBic || '-',
        queuedAt: b.manualPayoutDetails?.queuedAt || b.updatedAt,
        serviceType: b.serviceType || '',
      };
    });

    res.json({
      count: items.length,
      totalPending: items.reduce((s, i) => s + (i.amount || 0), 0),
      items,
    });
  } catch (e) {
    logger.error('[admin/iban-payouts/pending]', e);
    res.status(500).json({ error: e.message });
  }
});

// Marque un booking comme payé manuellement. On passe payoutStatus de
// 'pending_manual_transfer' → 'completed' et on stocke payoutAt + optionnel
// reference (numéro de virement SEPA pour trace).
router.post(
  '/iban-payouts/:bookingId/mark-paid',
  requireAdmin,
  async (req, res) => {
    try {
      const { bookingId } = req.params;
      const { reference } = req.body || {};
      const booking = await Booking.findById(bookingId);
      if (!booking) {
        return res.status(404).json({ error: 'Booking not found.' });
      }
      if (booking.payoutStatus !== 'pending_manual_transfer') {
        return res.status(400).json({
          error: `Booking is not in pending_manual_transfer state (current: ${booking.payoutStatus}).`,
        });
      }
      booking.payoutStatus = 'completed';
      booking.payoutAt = new Date();
      if (reference && typeof reference === 'string') {
        booking.manualPayoutDetails = {
          ...(booking.manualPayoutDetails || {}),
          paidReference: reference.trim(),
          paidAt: new Date(),
        };
      }
      await booking.save();
      res.json({
        ok: true,
        bookingId: booking._id,
        payoutStatus: booking.payoutStatus,
        payoutAt: booking.payoutAt,
      });
    } catch (e) {
      logger.error('[admin/iban-payouts/mark-paid]', e);
      res.status(500).json({ error: e.message });
    }
  },
);

// ─── v19.0 — Wallet withdrawals pending (Mark as Paid) ──────────────────────
// Comme les bookings manual transfers mais pour les retraits wallet déclenchés
// par le provider. Même flow : admin voit les pending, exécute SEPA/PayPal,
// clique Mark as Paid → transaction passe de pending à completed.
const WalletTransaction = require('../models/WalletTransaction');
const SitterModel = require('../models/Sitter');
const WalkerModel = require('../models/Walker');

router.get('/wallet/withdrawals/pending', requireAdmin, async (req, res) => {
  try {
    const items = await WalletTransaction.find({
      type: 'debit_withdrawal',
      status: 'pending',
    })
      .sort({ createdAt: 1 })
      .limit(200)
      .lean();

    // Hydrate les infos user (nom, email, IBAN/PayPal).
    const hydrated = await Promise.all(
      items.map(async (tx) => {
        const Model = tx.userRole === 'walker' ? WalkerModel : SitterModel;
        const u = await Model.findById(tx.userId).select(
          'name email ibanHolder ibanNumber ibanBic paypalEmail bankAccount airwallexBeneficiaryCurrency',
        );
        // 09/12 — pays / type / devise / 4 derniers chiffres du compte.
        const bankInfo = u
          ? (require('../utils/bankAccount0912').bankSummary(u, { decryptFn: decrypt }) || {})
          : {};
        return {
          ...bankInfo,
          transactionId: tx._id,
          userId: tx.userId,
          userRole: tx.userRole,
          userName: u?.name || '-',
          userEmail: u?.email || '-',
          amount: tx.amount,
          currency: tx.currency,
          method: tx.withdrawalMethod,
          ibanHolder: u?.ibanHolder || '-',
          ibanBic: u?.ibanBic || '-',
          paypalEmail: u?.paypalEmail || '-',
          queuedAt: tx.createdAt,
        };
      }),
    );

    res.json({
      count: hydrated.length,
      totalPending: hydrated.reduce((s, i) => s + i.amount, 0),
      items: hydrated,
    });
  } catch (e) {
    logger.error('[admin/wallet/withdrawals/pending]', e);
    res.status(500).json({ error: e.message });
  }
});

// 08/12 (essai réel de Daniel : « Portefeuille / Retrait n'affiche pas que le promeneur a retiré ses
// sous ») — la page ne montrait que les retraits « pending » : dès que le virement partait
// (processing / completed) ou échouait, la ligne disparaissait. Historique COMPLET, tous statuts,
// LECTURE SEULE. ?days=1..730 (défaut 180).
router.get('/wallet/withdrawals', requireAdmin, async (req, res) => {
  try {
    const days = Math.min(730, Math.max(1, parseInt(req.query.days, 10) || 180));
    const since = new Date(Date.now() - days * 86400000);
    const items = await WalletTransaction.find({ type: 'debit_withdrawal', createdAt: { $gte: since } })
      .sort({ createdAt: -1 }).limit(500).lean();
    const { isInternalEmail } = require('../utils/userCounts');
    const cache = new Map();
    const userOf = async (tx) => {
      const key = `${tx.userRole}:${tx.userId}`;
      if (!cache.has(key)) {
        const Model = tx.userRole === 'walker' ? WalkerModel : SitterModel;
        cache.set(key, await Model.findById(tx.userId).select('name email isStaff walletBalance walletCurrency').lean());
      }
      return cache.get(key);
    };
    const rows = [];
    for (const tx of items) {
      const u = await userOf(tx);
      const amount = Math.abs(Number(tx.amount) || 0);
      rows.push({
        transactionId: tx._id,
        userId: tx.userId,
        userRole: tx.userRole,
        userName: u?.name || '-',
        userEmail: u?.email || '-',
        internal: require('../utils/userCounts').isInternalDoc(u),
        amount,
        currency: tx.currency || 'EUR',
        method: tx.withdrawalMethod || '',
        status: tx.status,
        referenceId: tx.referenceId || '',
        failureReason: tx.failureReason || '',
        // 21/12 (FLO) — attend le règlement Airwallex (pas un échec) + date prévue du virement.
        awaitingSettlement: tx.status === 'pending' && tx.awaitingSettlement === true,
        expectedSettlementAt: tx.expectedSettlementAt || null,
        requestedAt: tx.createdAt,
        completedAt: tx.completedAt || null,
        balanceAfter: tx.balanceAfter,
        currentBalance: Number(u?.walletBalance || 0),
      });
    }
    const sum = (st) => Math.round(rows.filter((r) => st.includes(r.status)).reduce((a, r) => a + r.amount, 0) * 100) / 100;
    res.json({
      days,
      count: rows.length,
      totals: {
        pending: sum(['pending']),
        processing: sum(['processing']),
        completed: sum(['completed']),
        failed: sum(['failed', 'cancelled']),
      },
      items: rows,
    });
  } catch (e) {
    logger.error('[admin/wallet/withdrawals]', e);
    res.status(500).json({ error: e.message });
  }
});

router.post(
  '/wallet/withdrawals/:transactionId/mark-paid',
  requireAdmin,
  async (req, res) => {
    try {
      // 21/12/2026 (FLO, V4) — FINANCE_V4=on : marquage manuel ATOMIQUE (seulement si le retrait est encore 'pending',
      // donc jamais pendant qu'Airwallex l'envoie), référence du virement obligatoire (preuve), journalisé.
      if (require('../utils/financeV4Switch').isOn()) {
        const ref = typeof (req.body && req.body.reference) === 'string' ? req.body.reference.trim() : '';
        if (!/^[A-Za-z0-9 _.:/-]{4,80}$/.test(ref)) {
          return res.status(400).json({ error: 'Référence du virement obligatoire (preuve), 4 à 80 caractères.', code: 'PROOF_REQUIRED' });
        }
        if (!/^[a-f0-9]{24}$/i.test(String(req.params.transactionId))) return res.status(400).json({ error: 'Identifiant invalide.' });
        const now = new Date();
        const done = await WalletTransaction.findOneAndUpdate(
          { _id: req.params.transactionId, type: 'debit_withdrawal', status: 'pending' },
          { $set: { status: 'completed', completedAt: now, referenceId: ref, lastProof: `virement manuel ${ref}`, lastProofAt: now, 'meta.manualBy': String((req.user && req.user.id) || '') } },
          { new: true },
        );
        await require('../services/financeJournalV4').journal({ scope: 'provider', actor: `admin:${(req.user && req.user.id) || '?'}`, action: 'transition', decision: done ? 'manual_completed' : 'refused:not_pending', currency: done ? done.currency : '', ref: String(req.params.transactionId), proof: ref });
        if (!done) return res.status(409).json({ error: 'Ce retrait n\'est plus en attente (déjà en cours d\'envoi, envoyé ou annulé) : rien n\'a été marqué.', code: 'NOT_PENDING' });
        return res.json({ ok: true, transactionId: done._id, status: done.status, completedAt: done.completedAt });
      }
      const tx = await WalletTransaction.findById(req.params.transactionId);
      if (!tx) {
        return res.status(404).json({ error: 'Transaction not found.' });
      }
      if (tx.type !== 'debit_withdrawal' || tx.status !== 'pending') {
        return res.status(400).json({
          error: `Transaction is not a pending withdrawal (${tx.type}/${tx.status}).`,
        });
      }
      tx.status = 'completed';
      tx.completedAt = new Date();
      if (req.body?.reference && typeof req.body.reference === 'string') {
        tx.referenceId = req.body.reference.trim();
      }
      await tx.save();
      res.json({
        ok: true,
        transactionId: tx._id,
        status: tx.status,
        completedAt: tx.completedAt,
      });
    } catch (e) {
      logger.error('[admin/wallet/withdrawals/mark-paid]', e);
      res.status(500).json({ error: e.message });
    }
  },
);

// ============================================================================
// v19.1.3 - Chat moderation panel
// ============================================================================
const Message = require('../models/Message');
const Conversation = require('../models/Conversation');

// GET /admin/conversations — list recent conversations with metadata
router.get('/conversations', requireAdmin, async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit, 10) || 100, 500);
    // 18/12 — noms, photos, qui doit répondre : services/adminConversations1812.
    res.json({ conversations: await require('../services/adminConversations1812').listConversations(limit) });
  } catch (e) {
    logger.error('[admin/conversations]', e);
    res.status(500).json({ error: e.message });
  }
});

// GET /admin/conversations/:id/messages — full message history for moderation
// (includes soft-deleted messages so admins can audit content that was hidden
// from end users).
router.get('/conversations/:id/messages', requireAdmin, async (req, res) => {
  try {
    const messages = await Message.find({ conversationId: req.params.id })
      .sort({ createdAt: 1 })
      .lean();
    res.json({
      messages: messages.map((m) => ({
        id: m._id.toString(),
        conversationId: m.conversationId.toString(),
        senderRole: m.senderRole,
        senderId: m.senderId ? m.senderId.toString() : null,
        body: m.body || '',
        attachments: m.attachments || [],
        type: m.type || 'text',
        replyTo: m.replyTo || null,
        createdAt: m.createdAt,
        deletedAt: m.deletedAt || null,
        deletedBy: m.deletedBy || null,
        // 663 (consolidation) — bulles système : kind, réservation, créneau (relire « quel paiement, quelle réservation »).
        metadata: m.metadata || null,
      })),
    });
  } catch (e) {
    logger.error('[admin/conversation/messages]', e);
    res.status(500).json({ error: e.message });
  }
});

// POST /admin/conversations/:id/messages — 19/12 (BOB, Daniel) : message de l'équipe HoPetSit, vu par les deux personnes.
router.post('/conversations/:id/messages', requireAdmin, async (req, res) => {
  try {
    const { text, key } = req.body || {};
    res.json(await require('../services/adminChatMessage1912').postAdminMessage({
      conversationId: req.params.id, text, key, adminId: req.user && req.user.id,
    }));
  } catch (e) {
    if (!e.status) logger.error('[admin/conversation/post]', e);
    res.status(e.status || 500).json({ error: e.status ? e.message : 'Envoi échoué.' });
  }
});

// 27/12/2026 (BOB, Daniel : « écris à Alex seul… crée-moi un onglet ») — message PRIVÉ de HoPetSit à UNE personne.
router.use('/private-message-2712', require('./adminPrivateMessage2712'));
// 27/12/2026 — contrôle de l'adresse du client vue par le serveur (lecture seule, admin).
router.use('/client-ip-2712', require('./adminClientIp2712'));

// 669 — demandes d'aide du chat : celles qui attendent, et « Classer ».
router.get('/chat-help-669', requireAdmin, async (req, res) => {
  try { res.json({ items: await require('../services/chatHelp669').listOpen() }); } catch (e) { logger.error('[admin/chat-help-669]', e); res.status(500).json({ error: e.message }); }
});
router.post('/chat-help-669/:conversationId/close', requireAdmin, async (req, res) => {
  try {
    if (!/^[a-f0-9]{24}$/i.test(req.params.conversationId)) return res.status(400).json({ error: 'Conversation invalide.' });
    return res.json({ closed: await require('../services/chatHelp669').close(req.params.conversationId, 'admin') });
  } catch (e) { logger.error('[admin/chat-help-669/close]', e); return res.status(500).json({ error: e.message }); }
});

// v19.1.3 — Admin Wallet overview. Lists provider wallet balances joined
// with Stripe Connect account status so admin can audit who has money
// waiting vs. who has auto-managed payouts enabled.
// 21/12/2026 (FLO, Daniel) — « Retirer mes bénéfices société » : 3 montants justes par devise (retirable maintenant,
// ce qui attend pour les prestataires, ce qui attend pour toi), sources séparées. Lecture seule.
async function loadCompanyBalance2112() {
  const { loadCompanyBalance } = require('../services/companyBalance2112');
  return loadCompanyBalance({
    collectShopLines: async () => {
      const { shopRevenue, rates, catalog } = await loadShopRevenueContext();
      return (await collectShopPurchases()).map((p) => shopRevenue.enrichPurchase(p, { rates, catalog }));
    },
  });
}
// 21/12/2026 (FLO, V4) — registre « à qui appartient chaque euro » (financeLedgerV4) : même source de lignes boutique.
async function loadLedgerV4() {
  return require('../services/financeLedgerV4').loadLedger({
    collectShopLines: async () => {
      const { shopRevenue, rates, catalog } = await loadShopRevenueContext();
      return (await collectShopPurchases()).map((p) => shopRevenue.enrichPurchase(p, { rates, catalog }));
    },
  });
}
router.loadLedgerV4 = loadLedgerV4;
// 21/12/2026 (FLO) — plafond actuel (companyBalance2112, « Tu peux retirer maintenant ») au format attendu par
// companyWithdrawalV4 ({ currencies: [{ currency, capMinor }] }). Les retraits 'reserved' / 'sending' y comptent déjà
// comme retirés (companyBalance2112), donc deux demandes simultanées ne réservent pas deux fois le même argent.
async function loadLedgerFromCompanyBalance2112() {
  return require('../services/companyProfitAccount2112Cap').capFromCompanyBalance(await loadCompanyBalance2112());
}
router.loadLedgerFromCompanyBalance2112 = loadLedgerFromCompanyBalance2112;
router.collectShopLinesV4 = async () => {
  const { shopRevenue, rates, catalog } = await loadShopRevenueContext();
  return (await collectShopPurchases()).map((p) => shopRevenue.enrichPurchase(p, { rates, catalog }));
};
router.get('/company-balance', requireAdmin, async (req, res) => {
  try {
    const out = await loadCompanyBalance2112();
    // 21/12 (FLO, Daniel) — où part le retrait société : 2e compte Airwallex « HoPetSit Bénéfices » ou ancien IBAN.
    out.destination = require('../services/companyProfitAccount').destinationView();
    try { Object.assign(out.destination, await require('../services/companyProfitAccount').destinationStatus()); } catch (e) { Object.assign(out.destination, { ready: false, code: 'CHECK_FAILED', why: e.message }); }
    // Solde du compte « HoPetSit Benefices » (lecture seule, 2e clé). Illisible → ok:false, l'admin écrit « Inconnu ».
    try {
      const pa = await require('../services/profitAccountReader').readProfitAccount();
      const cfg = require('../services/companyProfitAccount').profitAccountConfig();
      out.profitAccount = {
        configured: pa.configured, ok: pa.ok, balances: pa.balances, error: pa.error, at: pa.at,
        walletNumberMasked: pa.walletNumberMasked, walletName: pa.walletName,
        // Tant que la destination n'est pas posée sur Render, le numéro complet est montré à l'admin pour la copier.
        walletNumberToCopy: cfg ? null : pa.walletNumber,
        matchesDestination: cfg && pa.walletNumber ? pa.walletNumber === cfg.accountNumber : null,
      };
    } catch (e) { out.profitAccount = { configured: false, ok: false, balances: null, error: e.message }; }
    // 21/12 (FLO, V4) — plafond V4 à côté de l'actuel, pour rapprocher AVANT d'allumer FINANCE_V4 (lecture seule).
    try {
      const v4 = await loadLedgerV4();
      out.v4 = { active: require('../utils/financeV4Switch').isOn(), ...v4 };
    } catch (e) { out.v4 = { active: require('../utils/financeV4Switch').isOn(), error: e.message }; }
    // 30/12/2026 (BOB, Daniel : « jpeux pas retirer ») — un seul chiffre partout : celui que le serveur applique vraiment.
    require('../services/companyBalanceAlign3012').alignWithV4(out);
    res.json(out);
  } catch (e) {
    logger.error('[admin/company-balance]', e);
    res.status(500).json({ error: e.message });
  }
});

// 21/12/2026 (FLO) — AUDIT DE L'ARGENT en lecture seule (règles R1…R10, utils/moneyAudit2112.js) : lu chaque jour par
// ~/hopetsit-social/argent_invariants.py (vigie 11 h 20) ; toute anomalie = « ALERTE ARGENT ». Rien n'est écrit.
router.get('/money-audit', requireAdmin, async (req, res) => {
  try {
    res.json(await require('../utils/moneyAudit2112').loadMoneyAudit());
  } catch (e) {
    logger.error('[admin/money-audit]', e);
    res.status(500).json({ error: e.message });
  }
});

router.get('/wallets', requireAdmin, async (req, res) => {
  try {
    const Sitter = require('../models/Sitter');
    const Walker = require('../models/Walker');
    // 08/12 (essai réel) — un prestataire qui a tout retiré (solde 0) et dont l'IBAN n'est pas
    // en clair (bénéficiaire Airwallex seulement) disparaissait de la page : on garde aussi tous
    // ceux qui ont au moins un mouvement de portefeuille, avec gagné / retiré / dernier retrait.
    const WT = require('../models/WalletTransaction');
    // 21/12 (FLO) — « crédité » ne compte plus la ligne d'historique posée au paiement (Alex : 320 affiché pour 160).
    const moves = await WT.aggregate(require('../utils/walletMoves2112').walletMovesPipeline()).catch(() => []);
    const moveOf = new Map(moves.map((m) => [`${m._id.r}:${m._id.u}`, m]));
    const idsOf = (role) => moves.filter((m) => m._id.r === role).map((m) => m._id.u);
    const [sitters, walkers] = await Promise.all([
      // v23.1.380 — Daniel : "dans Portefeuilles y a plus rien". Un solde à 0
      // est NORMAL après un retrait (le débit part en demande pending) — mais
      // la page devenait vide. On liste aussi les providers qui ont un IBAN
      // (donc une vie financière), même à solde nul.
      Sitter.find({ $or: [{ walletBalance: { $gt: 0 } }, { ibanNumber: { $nin: ['', null] } }, { _id: { $in: idsOf('sitter') } }] })
        .select('name email isStaff walletBalance walletCurrency airwallexBeneficiaryId')
        .limit(200)
        .lean(),
      Walker.find({ $or: [{ walletBalance: { $gt: 0 } }, { ibanNumber: { $nin: ['', null] } }, { _id: { $in: idsOf('walker') } }] })
        .select('name email isStaff walletBalance walletCurrency airwallexBeneficiaryId')
        .limit(200)
        .lean(),
    ]);
    // v286 — Daniel : "le solde des portefeuilles est erroné" (0 par ligne
    // alors que le total = 21). CAUSE : le dashboard lit w.balance / w.currency
    // alors que la DB expose walletBalance / walletCurrency. On ajoute les alias
    // balance / currency pour que chaque ligne affiche le bon solde.
    const rows = [
      ...sitters.map((s) => ({
        role: 'sitter', ...s, id: s._id.toString(),
        balance: s.walletBalance || 0, currency: s.walletCurrency || 'EUR',
        // v23.1.377 — badge front : bénéficiaire Airwallex (IBAN) configuré.
        hasIban: !!s.airwallexBeneficiaryId,
      })),
      ...walkers.map((w) => ({
        role: 'walker', ...w, id: w._id.toString(),
        balance: w.walletBalance || 0, currency: w.walletCurrency || 'EUR',
        hasIban: !!w.airwallexBeneficiaryId,
      })),
    ].map((r) => {
      const m = moveOf.get(`${r.role}:${r.id}`);
      return {
        ...r,
        credited: Math.round(Number(m?.credited || 0) * 100) / 100,
        withdrawn: Math.round(Number(m?.withdrawn || 0) * 100) / 100,
        lastWithdrawalAt: m?.lastWithdrawalAt || null,
        internal: require('../utils/userCounts').isInternalDoc(r), // 09/12 : staff aussi ; 08/12 nuit — comptes de test masqués par défaut dans l'admin
      };
    }).sort((a, b) => (b.walletBalance || 0) - (a.walletBalance || 0)
      || (new Date(b.lastWithdrawalAt || 0) - new Date(a.lastWithdrawalAt || 0)));

    const totalBalance = rows.reduce((sum, r) => sum + (r.walletBalance || 0), 0);
    // v23.1.377 — Stripe purgé : l'indicateur devient le bénéficiaire Airwallex (IBAN prêt pour les virements).
    const connectedCount = rows.filter((r) => !!r.airwallexBeneficiaryId).length;

    // v23.1.380 — total des retraits EN ATTENTE (l'argent "disparu" des
    // soldes est ici : débité du wallet à la demande, en route vers l'IBAN).
    let pendingWithdrawalsTotal = 0;
    try {
      const WalletTransaction = require('../models/WalletTransaction');
      const agg = await WalletTransaction.aggregate([
        { $match: { type: 'debit_withdrawal', status: { $in: ['pending', 'processing'] } } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]);
      pendingWithdrawalsTotal = Math.round(Number(agg[0]?.total || 0) * 100) / 100;
    } catch (_) {/* défensif */}

    res.json({
      wallets: rows,
      summary: {
        totalBalance: Math.round(totalBalance * 100) / 100,
        providerCount: rows.length,
        ibanConnectedCount: connectedCount,
        stripeConnectedCount: connectedCount, // alias rétro-compat front
        pendingWithdrawalsTotal,
      },
    });
  } catch (e) {
    logger.error('[admin/wallets]', e);
    res.status(500).json({ error: e.message });
  }
});

router.delete('/messages/:id', requireAdmin, async (req, res) => {
  try {
    const msg = await Message.findById(req.params.id);
    if (!msg) return res.status(404).json({ error: 'Message not found.' });
    if (!msg.deletedAt) {
      msg.deletedAt = new Date();
      msg.deletedBy = 'admin';
      await msg.save();
    }
    try {
      const { emitToConversation } = require('../sockets/emitter');
      emitToConversation(msg.conversationId.toString(), 'message:deleted', {
        conversationId: msg.conversationId.toString(),
        messageId: msg._id.toString(),
      });
    } catch (_) {}
    res.json({ deleted: true, messageId: msg._id.toString() });
  } catch (e) {
    logger.error('[admin/messages/delete]', e);
    res.status(500).json({ error: e.message });
  }
});

// v19.1.5 — Toggle isStaff flag on a user (owner/sitter/walker). Staff users
// get Premium + Chat + all paywalls bypassed for free. Reserved to Daniel
// (platform owner) and HoPetSit employees.
router.post('/users/:role/:id/staff', requireAdmin, async (req, res) => {
  try {
    const { role, id } = req.params;
    const { isStaff } = req.body || {};
    const Model = role === 'sitter'
      ? require('../models/Sitter')
      : role === 'walker'
        ? require('../models/Walker')
        : role === 'owner'
          ? require('../models/Owner')
          : null;
    if (!Model) return res.status(400).json({ error: 'Invalid role.' });
    const updated = await Model.findByIdAndUpdate(
      id,
      { $set: { isStaff: !!isStaff } },
      { new: true },
    ).select('name email isStaff oldId');
    if (!updated) return res.status(404).json({ error: 'User not found.' });
    let profiles = null;
    // v494 — Daniel : « j'ai mis mon ami premium staff mais le badge / la
    // couronne n'apparaît pas ». CAUSE RACINE : isStaff n'était posé QUE sur le
    // doc du rôle ciblé. 1 compte = 3 docs (Owner/Sitter/Walker séparés) → si
    // l'ami se connecte sous un AUTRE rôle, ce doc gardait isStaff=false → pas
    // de premium/couronne/badge. On propage le flag sur les 3 docs de la MÊME
    // personne (même _id / email / oldId), comme gatherFcmTokens pour le push.
    try {
      const OwnerM = require('../models/Owner');
      const SitterM = require('../models/Sitter');
      const WalkerM = require('../models/Walker');
      // 677 (A3) — la personne, jamais un profil jamais confirmé créé à part avec son adresse. Retirer le badge : toute l'adresse.
      const { ids: ids676 } = await require('../utils/identityGroup')[isStaff ? 'personForWrite676' : 'groupToClose676'](id);
      const or = [{ _id: { $in: ids676 } }];
      const results = await Promise.all([
        OwnerM.updateMany({ $or: or }, { $set: { isStaff: !!isStaff } }),
        SitterM.updateMany({ $or: or }, { $set: { isStaff: !!isStaff } }),
        WalkerM.updateMany({ $or: or }, { $set: { isStaff: !!isStaff } }),
      ]);
      // 610 (ADA, 04/10) — l'admin affiche combien de profils de la personne
      // portent maintenant le badge (propriétaire / gardien / promeneur).
      profiles = {
        owner: results[0].matchedCount || 0,
        sitter: results[1].matchedCount || 0,
        walker: results[2].matchedCount || 0,
      };
    } catch (propErr) {
      logger.warn(
        `[admin/users/staff] cross-role propagation failed : ${propErr?.message || propErr}`,
      );
    }
    logger.info(`[admin] ${role} ${id} isStaff=${!!isStaff} (propagé 3 rôles)`);
    res.json({
      id: updated._id.toString(),
      name: updated.name,
      email: updated.email,
      isStaff: updated.isStaff,
      profiles,
    });
  } catch (e) {
    logger.error('[admin/users/staff]', e);
    res.status(500).json({ error: e.message });
  }
});

// 610 (ADA, 04/10) — Daniel : « dans Utilisateurs et Inscriptions je n'ai plus
// mettre en staff / premium / tout débloquer ». Lecture seule : les Premium
// OFFERTS par l'admin (POST /admin/pawpremium/grant, historique
// paymentProvider = 'admin_gift', aucun paiement) encore en cours, pour la
// pastille « 👑 Premium offert » des deux listes. Ne renvoie aucun e-mail.
router.get('/premium-gifts', requireAdmin, async (req, res) => {
  try {
    // 612 (ADA) — un cadeau retiré, ou dont seul le temps PAYÉ reste à courir,
    // ne compte plus ; giftUntil = fin du cadeau (pastille « 👑 Premium offert → date »).
    const { activeGifts } = require('../services/adminPremiumGift612');
    res.json({ gifts: await activeGifts(new Date()) });
  } catch (e) {
    logger.error('[admin/premium-gifts]', e);
    res.status(500).json({ error: e.message });
  }
});

// 612 (ADA, 04/10) — Daniel : « je ne peux pas séparer ; si je la mets Premium,
// elle apparaîtra ? ». « 👑 Offrir Premium » : Paw Premium offert à la PERSONNE
// (3 profils) SANS isStaff — elle reste un vrai compte (classement, statistiques).
// Corps : { months: 1 | 3 | 12 } (défaut 3). Aucun paiement créé. Abonnement payant
// en cours : prolongé à la suite. DELETE = retire le cadeau seulement.
router.post('/users/:role/:id/premium-gift', requireAdmin, async (req, res) => {
  try {
    const { grantPremiumGift, tellPremiumGift669 } = require('../services/adminPremiumGift612');
    const r = await grantPremiumGift(req.params.role, req.params.id, (req.body || {}).months, new Date());
    r.message = await tellPremiumGift669({ role: String(req.params.role).toLowerCase(), id: req.params.id, days: r.days });
    res.json(r);
  } catch (e) {
    if (e.status) return res.status(e.status).json({ error: e.message });
    logger.error('[admin/users/premium-gift]', e);
    res.status(500).json({ error: e.message });
  }
});
// 2910 (BOB) — Daniel : « étends-le » (PawBoost d'Agnès acheté sur son profil promeneuse,
// elle candidate en gardienne). Offre le PawBoost PROFIL à un profil gardien/promeneur
// jusqu'à `until` (90 j max). N'écrit AUCUNE ligne boostPurchases : rien ne s'ajoute aux
// revenus de la boutique. Ne raccourcit jamais un boost déjà plus long.
router.post('/users/:role/:id/boost-gift', requireAdmin, auditAdmin, async (req, res) => {
  try {
    const Model = { sitter: Sitter, walker: Walker }[req.params.role];
    if (!Model) return res.status(400).json({ error: 'role must be sitter or walker' });
    const until = new Date((req.body || {}).until);
    const now = new Date();
    if (!(until > now) || until - now > 90 * 86400000) {
      return res.status(400).json({ error: 'until must be in the next 90 days' });
    }
    const tier = ['bronze', 'silver', 'gold', 'platinum'].includes((req.body || {}).tier) ? req.body.tier : 'gold';
    const doc = await Model.findById(req.params.id).select('name boostExpiry boostTier');
    if (!doc) return res.status(404).json({ error: 'not found' });
    const before = doc.boostExpiry || null;
    if (!(before && new Date(before) >= until)) {
      doc.boostExpiry = until;
      doc.boostTier = tier;
      await doc.save();
    }
    logger.info(`[admin/boost-gift] ${req.params.role} ${req.params.id} ${before ? new Date(before).toISOString() : 'none'} -> ${new Date(doc.boostExpiry).toISOString()} (${doc.boostTier})`);
    res.json({ ok: true, role: req.params.role, id: String(doc._id), boostExpiry: doc.boostExpiry, boostTier: doc.boostTier, before });
  } catch (e) {
    logger.error('[admin/users/boost-gift]', e);
    res.status(500).json({ error: e.message });
  }
});

router.delete('/users/:role/:id/premium-gift', requireAdmin, async (req, res) => {
  try {
    const { revokePremiumGift } = require('../services/adminPremiumGift612');
    res.json(await revokePremiumGift(req.params.role, req.params.id, new Date()));
  } catch (e) {
    if (e.status) return res.status(e.status).json({ error: e.message });
    logger.error('[admin/users/premium-gift/delete]', e);
    res.status(500).json({ error: e.message });
  }
});

// v566 — informations de facturation d'un compte (lecture seule) : NIF, SIRET,
// TVA… résolues sur les 3 profils de la personne. Fiche utilisateur de l'admin.
router.get(
  '/users/:role/:id/billing-info',
  requireAdmin,
  require('../controllers/billingInfoController').adminGetBillingInfo,
);

// v562 — Daniel : « le client s'est trompé de mail, je peux pas le modifier
// dans l'admin ? » → PATCH /admin/users/:role/:id/email { email }. Vérifie le
// format et l'unicité sur les 3 collections, propage sur les 3 docs de la même
// personne (_id / ancien e-mail / oldId, comme le flag staff) et renvoie un
// nouveau code de vérification à la bonne adresse (l'ancien est parti dans le vide).
router.patch('/users/:role/:id/email', requireAdmin, async (req, res) => {
  try {
    const { role, id } = req.params;
    const email = String((req.body || {}).email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) {
      return res.status(400).json({ error: 'Adresse e-mail invalide.' });
    }
    const OwnerM = require('../models/Owner');
    const SitterM = require('../models/Sitter');
    const WalkerM = require('../models/Walker');
    const Model = role === 'sitter' ? SitterM : role === 'walker' ? WalkerM : role === 'owner' ? OwnerM : null;
    if (!Model) return res.status(400).json({ error: 'Invalid role.' });
    const current = await Model.findById(id).select('name email oldId').lean();
    if (!current) return res.status(404).json({ error: 'User not found.' });
    const oldEmail = String(current.email || '').toLowerCase();
    if (oldEmail === email) return res.json({ id, email, changed: 0 });
    const taken = await Promise.all([OwnerM, SitterM, WalkerM].map((M) => M.findOne({ email }).select('_id oldId').lean()));
    const sameOwner = (d) => d && ((current.oldId && String(d.oldId) === String(current.oldId)) || String(d._id) === String(id));
    if (taken.some((d) => d && !sameOwner(d))) {
      return res.status(409).json({ error: 'Cette adresse est déjà utilisée par un autre compte.' });
    }
    const or = [{ _id: { $in: (await require('../utils/identityGroup').personForWrite676(id)).ids } }]; // 677 — la personne (e-mail ou lien), jamais un profil créé à part
    const results = await Promise.all([OwnerM, SitterM, WalkerM].map((M) => M.updateMany({ $or: or }, { $set: { email } })));
    const changed = results.reduce((n, r) => n + (r.modifiedCount || 0), 0);
    // Le nouveau code de vérification est demandé par l'admin via POST /auth/resend-code?email=… (même flux que l'app).
    logger.info(`[admin] ${role} ${id} email ${oldEmail} -> ${email} (${changed} doc(s))`);
    res.json({ id, email, oldEmail, changed });
  } catch (e) {
    logger.error('[admin/users/email]', e);
    res.status(500).json({ error: e.message });
  }
});

// 04/11 (BOB) — Daniel : « voir et modifier e-mail et mot de passe ». Le mot de passe
// est chiffré : on ne peut que le REMPLACER, sur les 3 profils de la personne.
// Corps : { password } (8 caractères minimum). Le mot de passe n'est jamais journalisé.
router.post('/users/:role/:id/password', requireAdmin, auditAdmin, async (req, res) => {
  try {
    const { setPassword } = require('../services/adminCredentials0411');
    const r = await setPassword(req.params.role, req.params.id, (req.body || {}).password);
    logger.info(`[admin] ${req.params.role} ${req.params.id} mot de passe remplacé (${JSON.stringify(r.profiles)})`);
    res.json(r);
  } catch (e) {
    if (e.status) return res.status(e.status).json({ error: e.message });
    logger.error('[admin/users/password]', e);
    res.status(500).json({ error: 'Impossible de changer le mot de passe.' });
  }
});

// v20 — Loyalty stats for the admin "Avantages" tab.
// Returns counts + top lists for: owners with isPremium (10+ bookings),
// sitters with isTopSitter (20+ completed + 4.5 rating), walkers with isTopWalker.
router.get('/loyalty', requireAdmin, async (req, res) => {
  try {
    const Owner = require('../models/Owner');
    const Sitter = require('../models/Sitter');
    const Walker = require('../models/Walker');

    const [ownersPremium, sittersTop, walkersTop,
           ownerTotal, sitterTotal, walkerTotal] = await Promise.all([
      Owner.find({ isPremium: true })
        .select('name email createdAt')
        .sort({ createdAt: -1 })
        .limit(200)
        .lean(),
      Sitter.find({ isTopSitter: true })
        .select('name email completedServicesCount averageRating createdAt')
        .sort({ averageRating: -1, completedServicesCount: -1 })
        .limit(200)
        .lean(),
      Walker.find({ isTopWalker: true })
        .select('name email completedWalksCount averageRating createdAt')
        .sort({ averageRating: -1, completedWalksCount: -1 })
        .limit(200)
        .lean(),
      Owner.countDocuments({}),
      Sitter.countDocuments({}),
      Walker.countDocuments({}),
    ]);

    res.json({
      summary: {
        ownerTotal,
        sitterTotal,
        walkerTotal,
        ownersPremiumCount: ownersPremium.length,
        sittersTopCount: sittersTop.length,
        walkersTopCount: walkersTop.length,
      },
      ownersPremium: ownersPremium.map((o) => ({
        id: o._id.toString(), name: o.name, email: o.email, createdAt: o.createdAt,
      })),
      sittersTop: sittersTop.map((s) => ({
        id: s._id.toString(), name: s.name, email: s.email,
        completed: s.completedServicesCount || 0,
        rating: s.averageRating || 0,
      })),
      walkersTop: walkersTop.map((w) => ({
        id: w._id.toString(), name: w.name, email: w.email,
        completed: w.completedWalksCount || 0,
        rating: w.averageRating || 0,
      })),
    });
  } catch (e) {
    logger.error('[admin/loyalty]', e);
    res.status(500).json({ error: e.message });
  }
});

// ── v20.0.8 — BUG REPORTS ─────────────────────────────────────────────────────
const BugReport = require('../models/BugReport');

// v585 (lot D) — boîte à idées : filtre `?kind=idea|bug`, compteur d'idées
// nouvelles, statut validé (nouvelle / retenue / faite pour une idée).
const {
  adminListFilter,
  adminUpdateFromBody,
} = require('../utils/bugReportKind');

router.get('/bug-reports', requireAdmin, async (req, res) => {
  try {
    const { filter, bugOpenFilter, ideaOpenFilter } = adminListFilter(req.query);
    const [reports, openCount, totalCount, ideaOpenCount] = await Promise.all([
      BugReport.find(filter).sort({ createdAt: -1 }).limit(300).lean(),
      BugReport.countDocuments(bugOpenFilter),
      BugReport.countDocuments({}),
      BugReport.countDocuments(ideaOpenFilter),
    ]);
    res.json({ reports, openCount, totalCount, ideaOpenCount });
  } catch (e) {
    logger.error('[admin/bug-reports]', e);
    res.status(500).json({ error: e.message });
  }
});

router.patch('/bug-reports/:id', requireAdmin, async (req, res) => {
  try {
    const { error, update } = adminUpdateFromBody(req.body);
    if (error) return res.status(400).json({ error });
    const doc = await BugReport.findByIdAndUpdate(req.params.id, update, {
      new: true,
      runValidators: true,
    });
    if (!doc) return res.status(404).json({ error: 'Report not found.' });
    res.json({ report: doc });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.delete('/bug-reports/:id', requireAdmin, async (req, res) => {
  try {
    await BugReport.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── v20.0.8 — PLATFORM PAYOUTS / REVENUE ─────────────────────────────────────
router.get('/payouts', requireAdmin, async (req, res) => {
  try {
    const Subscription = require('../models/UserSubscription');
    let Donation = null;
    try { Donation = require('../models/Donation'); } catch (_) {}
    let UserChatAddon = null;
    try { UserChatAddon = require('../models/UserChatAddon'); } catch (_) {}
    const Owner = require('../models/Owner');
    const Sitter = require('../models/Sitter');
    const Walker = require('../models/Walker');
    const CompanySweep = require('../models/CompanySweep');

    const now = new Date();
    const start30d = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const start7d = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const startMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    // v507 — Daniel : « export CSV avec choix des dates (ex. un fichier de
    // 3 mois) ». Fenêtre OPTIONNELLE ?from=YYYY-MM-DD&to=YYYY-MM-DD appliquée
    // à toutes les agrégations « depuis le début » (commissions, boutique,
    // KYC, dons, retraits). Sans paramètres → comportement inchangé (la page
    // charge sans dates). `to` est inclusif (fin de journée).
    const qFrom = req.query.from ? new Date(String(req.query.from)) : null;
    const qTo = req.query.to
      ? new Date(new Date(String(req.query.to)).getTime() + 24 * 3600 * 1000 - 1)
      : null;
    const hasRange = !!(qFrom || qTo);
    const rangeCond = () => {
      const m = {};
      if (qFrom) m.$gte = qFrom;
      if (qTo) m.$lte = qTo;
      return m;
    };
    // Étape $match optionnelle à insérer dans un pipeline (spread).
    const rangeStage = (field) =>
      hasRange ? [{ $match: { [field]: rangeCond() } }] : [];
    // 21/12/2026 (FLO, V4) — DEVISES SÉPARÉES : avant, EUR et USD étaient additionnés dans les mêmes totaux. Les
    // champs historiques (affichés « € ») ne comptent plus que l'euro ; les autres devises sont dans `byCurrency`.
    const eurOnly = (field) => ({ [field]: { $in: ['EUR', 'eur', null, ''] } });

    // v20.0.19 — CRITICAL FIX : le schéma Booking stocke les prix sous
    // `pricing.totalPrice` / `pricing.commission` / `pricing.netPayout`
    // (nested). L'aggregation admin sommait `$totalAmount` / `$commissionAmount`
    // qui N'EXISTENT PAS dans le schéma → "Commissions booking: 0.00 EUR"
    // en permanence même avec 16 bookings payés. On utilise les bons champs.
    const [agg, last30Agg, last7Agg, monthAgg] = await Promise.all([
      Booking.aggregate([
        { $match: { paymentStatus: 'paid', ...eurOnly('pricing.currency'), ...(hasRange ? { paidAt: rangeCond() } : {}) } },
        { $group: {
            _id: null,
            totalGross: { $sum: { $ifNull: ['$pricing.totalPrice', 0] } },
            totalCommission: { $sum: { $ifNull: ['$pricing.commission', 0] } },
            count: { $sum: 1 },
        } },
      ]),
      Booking.aggregate([
        { $match: { paymentStatus: 'paid', ...eurOnly('pricing.currency'), paidAt: { $gte: start30d } } },
        { $group: { _id: null, commission: { $sum: { $ifNull: ['$pricing.commission', 0] } }, count: { $sum: 1 } } },
      ]),
      Booking.aggregate([
        { $match: { paymentStatus: 'paid', ...eurOnly('pricing.currency'), paidAt: { $gte: start7d } } },
        { $group: { _id: null, commission: { $sum: { $ifNull: ['$pricing.commission', 0] } }, count: { $sum: 1 } } },
      ]),
      Booking.aggregate([
        { $match: { paymentStatus: 'paid', ...eurOnly('pricing.currency'), paidAt: { $gte: startMonth } } },
        { $group: { _id: null, commission: { $sum: { $ifNull: ['$pricing.commission', 0] } }, count: { $sum: 1 } } },
      ]),
    ]);

    const subAgg = await Subscription.aggregate([
      { $unwind: { path: '$payments', preserveNullAndEmptyArrays: false } },
      { $match: eurOnly('payments.currency') },
      ...rangeStage('payments.paidAt'),
      { $group: { _id: null, total: { $sum: { $ifNull: ['$payments.amount', 0] } }, count: { $sum: 1 } } },
    ]);

    // v23.1.320 — Daniel : "il n'y a pas PawFamily dans la compta boutique".
    // On répartit les abonnements par plan : PawFollow (mensuel + annuel) vs
    // PawFamily (famille). Le plan 'family'/'famille' = PawFamily.
    const subByPlan = await Subscription.aggregate([
      { $unwind: { path: '$payments', preserveNullAndEmptyArrays: false } },
      { $match: eurOnly('payments.currency') },
      ...rangeStage('payments.paidAt'),
      { $group: {
        _id: '$payments.plan',
        total: { $sum: { $ifNull: ['$payments.amount', 0] } },
        count: { $sum: 1 },
      } },
    ]);
    // v23.1.393 — + family_yearly côté Famille, et Paw Premium séparé.
    const isFamilyPlan = (p) => ['family', 'famille', 'family_yearly'].includes(String(p || '').toLowerCase());
    const isPremiumBundle = (p) => /^premium_/.test(String(p || '').toLowerCase());
    // v508 - plans pawspot_* (achats Apple IAP) = bucket PawSpot dedie.
    const isPawSpotPlan = (pl) => /^pawspot_/.test(String(pl || '').toLowerCase());
    let pawFamilyTotal = 0; let pawFamilyCount = 0;
    let pawFollowTotal = 0; let pawFollowCount = 0;
    let pawPremiumTotal = 0; let pawPremiumCount = 0;
    let pawSpotSubsTotal = 0; let pawSpotSubsCount = 0;
    for (const r of (subByPlan || [])) {
      if (isPremiumBundle(r._id)) { pawPremiumTotal += r.total || 0; pawPremiumCount += r.count || 0; }
      else if (isFamilyPlan(r._id)) { pawFamilyTotal += r.total || 0; pawFamilyCount += r.count || 0; }
      else if (isPawSpotPlan(r._id)) { pawSpotSubsTotal += r.total || 0; pawSpotSubsCount += r.count || 0; }
      else { pawFollowTotal += r.total || 0; pawFollowCount += r.count || 0; }
    }

    let donationsTotal = 0; let donationsCount = 0;
    if (Donation) {
      try {
        const dAgg = await Donation.aggregate([
          { $match: { status: 'succeeded', ...eurOnly('currency'), ...(hasRange ? { paidAt: rangeCond() } : {}) } },
          { $group: { _id: null, total: { $sum: { $ifNull: ['$amount', 0] } }, count: { $sum: 1 } } },
        ]);
        donationsTotal = dAgg[0]?.total || 0;
        donationsCount = dAgg[0]?.count || 0;
      } catch (_) {}
    }

    // v23.1 part 99 — Daniel : "dans revenus je veux voir juste mes
    // commission et les paiement boutique et pouvoir retirer". On ajoute
    // l'agrégation boutique : Boost profil + PawSpot (map boost) +
    // Premium (subscriptions ci-dessus) + Chat add-on. + le total déjà
    // retiré (CompanySweep) → solde net retirable.
    const aggBoost = async (Model, kind) => {
      const r = await Model.aggregate([
        { $match: { 'boostPurchases.0': { $exists: true } } },
        { $unwind: '$boostPurchases' },
        { $match: { 'boostPurchases.kind': kind, ...eurOnly('boostPurchases.currency'), ...(hasRange ? { 'boostPurchases.purchasedAt': rangeCond() } : {}) } },
        { $group: { _id: null, count: { $sum: 1 }, total: { $sum: { $ifNull: ['$boostPurchases.amount', 0] } } } },
      ]);
      return r[0] || { count: 0, total: 0 };
    };
    const [pBoO, pBoS, pBoW, mBoO, mBoS, mBoW] = await Promise.all([
      aggBoost(Owner, 'profile'),
      aggBoost(Sitter, 'profile'),
      aggBoost(Walker, 'profile'),
      aggBoost(Owner, 'map'),
      aggBoost(Sitter, 'map'),
      aggBoost(Walker, 'map'),
    ]);
    const profileBoostTotal = pBoO.total + pBoS.total + pBoW.total;
    const profileBoostCount = pBoO.count + pBoS.count + pBoW.count;
    const mapBoostTotal = mBoO.total + mBoS.total + mBoW.total;
    const mapBoostCount = mBoO.count + mBoS.count + mBoW.count;

    let chatAddonTotal = 0; let chatAddonCount = 0;
    if (UserChatAddon) {
      try {
        const cA = await UserChatAddon.aggregate([
          { $unwind: { path: '$payments', preserveNullAndEmptyArrays: false } },
          { $match: eurOnly('payments.currency') },
          ...rangeStage('payments.paidAt'),
          { $group: { _id: null, count: { $sum: 1 }, total: { $sum: { $ifNull: ['$payments.amount', 0] } } } },
        ]);
        chatAddonTotal = cA[0]?.total || 0;
        chatAddonCount = cA[0]?.count || 0;
      } catch (_) {}
    }

    // v500 — Daniel : « les paiements de vérification d'identité n'apparaissent
    // pas dans mes revenus ». KYC = 3 EUR one-shot par sitter/walker ayant payé
    // (kycPaidAt posé par le webhook Airwallex).
    let kycTotal = 0; let kycCount = 0; let kycByCurrency = {};
    try {
      const kycCond = { $ne: null, ...(hasRange ? rangeCond() : {}) };
      const sum667 = await require('../utils/kycAmount667').totalsFromDb(kycCond); // 667 — montants réels, euros seulement
      kycCount = sum667.count;
      kycTotal = sum667.eur;
      kycByCurrency = sum667.byCurrency;
    } catch (_) { /* best-effort */ }

    // v508 - Apple IAP : ventes realisees DANS l'app iOS (App Store). Ces
    // montants sont encaisses par APPLE (verses ensuite par Apple sur le
    // compte bancaire, nets de sa commission) : ils comptent dans les
    // REVENUS mais sont EXCLUS du solde retirable Airwallex.
    let appleTotal = 0; let appleCount = 0;
    try {
      const apSubs = await Subscription.aggregate([
        { $unwind: { path: '$payments', preserveNullAndEmptyArrays: false } },
        { $match: { 'payments.paymentProvider': 'apple_iap', ...eurOnly('payments.currency') } },
        ...rangeStage('payments.paidAt'),
        { $group: { _id: null, total: { $sum: { $ifNull: ['$payments.amount', 0] } }, count: { $sum: 1 } } },
      ]);
      appleTotal += apSubs[0]?.total || 0;
      appleCount += apSubs[0]?.count || 0;
      const apBoost = async (Model) => {
        const r = await Model.aggregate([
          { $match: { 'boostPurchases.0': { $exists: true } } },
          { $unwind: '$boostPurchases' },
          { $match: { 'boostPurchases.paymentProvider': 'apple_iap', ...eurOnly('boostPurchases.currency'), ...(hasRange ? { 'boostPurchases.purchasedAt': rangeCond() } : {}) } },
          { $group: { _id: null, total: { $sum: { $ifNull: ['$boostPurchases.amount', 0] } }, count: { $sum: 1 } } },
        ]);
        return r[0] || { total: 0, count: 0 };
      };
      const [apO, apS, apW] = await Promise.all([apBoost(Owner), apBoost(Sitter), apBoost(Walker)]);
      appleTotal += apO.total + apS.total + apW.total;
      appleCount += apO.count + apS.count + apW.count;
    } catch (_) { /* best-effort */ }

    const a = agg[0] || {};
    const commissionAllTime = a.totalCommission || 0;
    const subscriptionAllTime = subAgg[0]?.total || 0;
    // v500 — boutique inclut désormais les vérifications d'identité (KYC) et
    // les dons : c'est de l'argent réellement encaissé sur le compte Airwallex
    // HoPetSit, donc compté dans les revenus et le solde retirable.
    const boutiqueAllTime =
      profileBoostTotal + mapBoostTotal + subscriptionAllTime + chatAddonTotal +
      kycTotal + donationsTotal;
    const platformRevenue = commissionAllTime + boutiqueAllTime;

    // v23.1 part 99 — déjà retiré via le bouton « Retirer mes bénéfices »
    // (toutes les CompanySweep status != failed comptent comme déjà parti).
    const sweepAgg = await CompanySweep.aggregate([
      { $match: { status: { $in: ['initiated', 'completed'] }, currency: 'EUR', ...(hasRange ? { createdAt: rangeCond() } : {}) } },
      { $group: { _id: null, total: { $sum: { $ifNull: ['$amount', 0] } }, count: { $sum: 1 } } },
    ]);
    // 30/12/2026 (BOB) — les retraits revenus sur le même compte ne sont pas « déjà retirés » : comptés à part.
    // `sweptAll` garde l'ancien total pour l'ancien calcul de `hopetsitNetAvailable` (inchangé).
    const sweptAll = Number(sweepAgg[0]?.total || 0);
    let sweptReturned = 0; let sweptReturnedCount = 0; let sweptReturnedFees = 0;
    try {
      const { returnedSweep, RETURNED } = require('../services/companySweepReturns3012');
      for (const s of await CompanySweep.find({ payoutId: { $in: [...RETURNED.keys()] }, ...(hasRange ? { createdAt: rangeCond() } : {}) }).select('status currency amount amountMinor payoutId').lean()) {
        const back = returnedSweep(s);
        if (back) { sweptReturned += back.amountMinor / 100; sweptReturnedFees += back.feeMinor / 100; sweptReturnedCount += 1; }
      }
    } catch (_) { sweptReturned = 0; sweptReturnedCount = 0; sweptReturnedFees = 0; }
    const cumulativeSwept = Math.round((sweptAll - sweptReturned) * 100) / 100;
    const cumulativeSweepsCount = Number(sweepAgg[0]?.count || 0) - sweptReturnedCount;
    // v522 — ajustements comptables (reconstitution des commissions de
    // paiements de test supprimés + corrections manuelles). Sans eux, les
    // retraits historiques « mangent » les nouveaux revenus dès qu'on
    // nettoie des paiements déjà encaissés.
    let adjustmentsTotal = 0; let adjustmentsCount = 0;
    try {
      const AccountingAdjustment = require('../models/AccountingAdjustment');
      const adjAgg = await AccountingAdjustment.aggregate([
        ...(hasRange ? [{ $match: { createdAt: rangeCond() } }] : []),
        { $group: { _id: null, t: { $sum: { $ifNull: ['$amount', 0] } }, n: { $sum: 1 } } },
      ]);
      adjustmentsTotal = Number(adjAgg[0]?.t || 0);
      adjustmentsCount = Number(adjAgg[0]?.n || 0);
    } catch (_) { /* best-effort */ }
    // Solde net HoPetSit retirable = revenus accumulés moins déjà retiré.
    // v508 - le solde retirable est sur AIRWALLEX : on exclut les ventes
    // Apple (encaissees par Apple, versees separement sur le compte bancaire).
    const hopetsitNetAvailable = Math.max(
      0,
      platformRevenue + adjustmentsTotal - appleTotal - sweptAll,
    );

    // 21/12/2026 (FLO, V4) — mêmes chiffres, PAR DEVISE (jamais additionnés).
    const byCurrency = {};
    const curRow = (c) => { const k = String(c || 'EUR').toUpperCase() || 'EUR'; if (!byCurrency[k]) byCurrency[k] = { bookingGross: 0, commission: 0, bookingCount: 0, boutique: 0, boutiqueCount: 0, swept: 0 }; return byCurrency[k]; };
    const r2c = (n) => Math.round((Number(n) || 0) * 100) / 100;
    try {
      const [bk, sw, subs, boosts, addons, dons] = await Promise.all([
        Booking.aggregate([{ $match: { paymentStatus: 'paid', ...(hasRange ? { paidAt: rangeCond() } : {}) } },
          { $group: { _id: { $toUpper: { $ifNull: ['$pricing.currency', 'EUR'] } }, g: { $sum: { $ifNull: ['$pricing.totalPrice', 0] } }, c: { $sum: { $ifNull: ['$pricing.commission', 0] } }, n: { $sum: 1 } } }]),
        CompanySweep.aggregate([{ $match: { status: { $in: ['initiated', 'completed'] }, ...(hasRange ? { createdAt: rangeCond() } : {}) } },
          { $group: { _id: { $toUpper: { $ifNull: ['$currency', 'EUR'] } }, t: { $sum: { $ifNull: ['$amount', 0] } } } }]),
        Subscription.aggregate([{ $unwind: '$payments' }, ...rangeStage('payments.paidAt'),
          { $group: { _id: { $toUpper: { $ifNull: ['$payments.currency', 'EUR'] } }, t: { $sum: { $ifNull: ['$payments.amount', 0] } }, n: { $sum: 1 } } }]),
        Promise.all([Owner, Sitter, Walker].map((M) => M.aggregate([{ $match: { 'boostPurchases.0': { $exists: true } } }, { $unwind: '$boostPurchases' },
          ...(hasRange ? [{ $match: { 'boostPurchases.purchasedAt': rangeCond() } }] : []),
          { $group: { _id: { $toUpper: { $ifNull: ['$boostPurchases.currency', 'EUR'] } }, t: { $sum: { $ifNull: ['$boostPurchases.amount', 0] } }, n: { $sum: 1 } } }]))),
        UserChatAddon ? UserChatAddon.aggregate([{ $unwind: '$payments' }, ...rangeStage('payments.paidAt'),
          { $group: { _id: { $toUpper: { $ifNull: ['$payments.currency', 'EUR'] } }, t: { $sum: { $ifNull: ['$payments.amount', 0] } }, n: { $sum: 1 } } }]) : [],
        Donation ? Donation.aggregate([{ $match: { status: 'succeeded', ...(hasRange ? { paidAt: rangeCond() } : {}) } },
          { $group: { _id: { $toUpper: { $ifNull: ['$currency', 'EUR'] } }, t: { $sum: { $ifNull: ['$amount', 0] } }, n: { $sum: 1 } } }]) : [],
      ]);
      for (const x of bk) { const r = curRow(x._id); r.bookingGross = r2c(x.g); r.commission = r2c(x.c); r.bookingCount = x.n; }
      for (const x of sw) curRow(x._id).swept = r2c(x.t);
      for (const x of [...subs, ...boosts.flat(), ...addons, ...dons]) { const r = curRow(x._id); r.boutique = r2c(r.boutique + x.t); r.boutiqueCount += x.n; }
      for (const [c, v] of Object.entries(kycByCurrency || {})) {
        const r = curRow(c);
        const amt = typeof v === 'object' && v !== null ? Number(v.total || v.amount || 0) : Number(v) || 0;
        const cnt = typeof v === 'object' && v !== null ? Number(v.count || 0) : 0;
        r.boutique = r2c(r.boutique + amt); r.boutiqueCount += cnt;
      }
    } catch (e) { logger.warn(`[admin/payouts] totaux par devise : ${e.message}`); }

    res.json({
      // 21/12 (FLO, V4) — les montants de `summary` / `bookings` sont en EUR seulement ; les autres devises ici.
      currencyNote: 'Montants de summary et bookings : EUR seulement. Autres devises : byCurrency (jamais additionnées).',
      byCurrency,
      summary: {
        platformRevenue,
        commissionAllTime,
        subscriptionAllTime,
        donationsTotal,
        bookingCount: a.count || 0,
        subscriptionPaymentCount: subAgg[0]?.count || 0,
        donationsCount,
        // v23.1 part 99 — nouveaux champs
        boutiqueAllTime,
        // v508 - ventes Apple (incluses dans les revenus, EXCLUES du retirable).
        appleTotal,
        appleCount,
        boutiqueBreakdown: {
          profileBoost: { total: profileBoostTotal, count: profileBoostCount },
          mapBoost:     { total: mapBoostTotal,     count: mapBoostCount },
          // premium = total abonnements (rétro-compat) ; pawFollow + pawFamily
          // = répartition demandée par Daniel.
          premium:      { total: subscriptionAllTime, count: subAgg[0]?.count || 0 },
          pawFollow:    { total: pawFollowTotal, count: pawFollowCount },
          pawFamily:    { total: pawFamilyTotal, count: pawFamilyCount },
          pawPremium:   { total: pawPremiumTotal, count: pawPremiumCount },
          chatAddon:    { total: chatAddonTotal,    count: chatAddonCount },
          // v500 — vérifications d'identité + dons visibles dans le détail.
          kyc:          { total: kycTotal,          count: (kycByCurrency && kycByCurrency.EUR && kycByCurrency.EUR.count) || 0, countAllCurrencies: kycCount, byCurrency: kycByCurrency }, // 667 — total = euros seulement ; 21/12 V4 : count = euros aussi
          // v508 - abos PawSpot achetes via Apple + total Apple.
          pawSpotSubs:  { total: pawSpotSubsTotal,  count: pawSpotSubsCount },
          apple:        { total: appleTotal,        count: appleCount },
          donations:    { total: donationsTotal,    count: donationsCount },
        },
        cumulativeSwept,
        cumulativeSweepsCount,
        sweptReturned: Math.round(sweptReturned * 100) / 100, sweptReturnedCount, sweptReturnedFees: Math.round(sweptReturnedFees * 100) / 100,
        // v522 — ajustements comptables inclus dans le retirable.
        adjustmentsTotal,
        adjustmentsCount,
        hopetsitNetAvailable,
      },
      bookings: {
        grossAllTime: a.totalGross || 0,
        commissionAllTime,
        count: a.count || 0,
        last7d: { commission: last7Agg[0]?.commission || 0, count: last7Agg[0]?.count || 0 },
        last30d: { commission: last30Agg[0]?.commission || 0, count: last30Agg[0]?.count || 0 },
        thisMonth: { commission: monthAgg[0]?.commission || 0, count: monthAgg[0]?.count || 0 },
      },
    });
  } catch (e) {
    logger.error('[admin/payouts]', e);
    res.status(500).json({ error: e.message });
  }
});

// ─── v23.1 part 79 — Company payouts (sweep platform balance) ──────────────
//
// Daniel : "verifie les payout pour ma societer". Until now there was no
// way for HoPetSit to actually receive its accumulated 20% commissions
// + boutique revenue (Boost, PawSpot, PawFollow, Chat-Add-on, KYC) —
// the money sat in the Airwallex platform wallet indefinitely.
//
// These two endpoints close the loop :
//
// GET  /admin/platform-balance  → returns the per-currency balance.
// POST /admin/sweep-platform-balance { beneficiaryId?, minSweepAmount?,
//                                      currencies? }
//      → transfers the available balance to the configured company
//        beneficiary (Daniel's company bank account, saved as an
//        Airwallex Beneficiary). One Airwallex Payout per currency.
//
// Setup once on Airwallex dashboard → Beneficiaries → create
// "HoPetSit company bank" → save the resulting `ben_xxx` id either
// as env COMPANY_AIRWALLEX_BENEFICIARY_ID OR pass it in the request
// body.
const _airwallex = require('../services/airwallexService');

router.get('/platform-balance', requireAdmin, async (req, res) => {
  try {
    const data = await _airwallex.getPlatformBalance();
    // v23.1 part 86 — also expose beneficiary configuration so the UI
    // knows whether the "Retirer" button can work end-to-end.
    // v23.1 part 103 — Daniel a Render env var = literal "undefined". On
    // valide maintenant que l'env var commence par "ben" (préfixe Airwallex
    // pour les beneficiary ids) — sinon on traite comme non-configuré.
    const rawBenefId = (process.env.COMPANY_AIRWALLEX_BENEFICIARY_ID || '').trim();
    const beneficiaryConfigured = !!rawBenefId &&
      rawBenefId !== 'undefined' &&
      rawBenefId !== 'null' &&
      rawBenefId.length > 6;
    // v23.1 part 98 — Daniel : "solde airwallex est a 0 mais jai fai
    // paiement reel". On expose le mode (live/demo) + le préfixe du
    // client_id pour qu'il vérifie d'un coup d'œil que Render appelle le
    // bon environnement Airwallex.
    const baseUrl = process.env.AIRWALLEX_BASE_URL || 'https://api-demo.airwallex.com';
    const isDemoMode = baseUrl.includes('demo');
    const clientId = process.env.AIRWALLEX_CLIENT_ID || '';
    const clientIdPrefix = clientId ? clientId.slice(0, 6) + '...' : '(non défini)';
    res.json({
      raw: data?.raw || null,
      items: (data && data.items) || [],
      beneficiaryConfigured,
      beneficiaryId: beneficiaryConfigured
        ? process.env.COMPANY_AIRWALLEX_BENEFICIARY_ID
        : null,
      diagnostic: {
        baseUrl,
        mode: isDemoMode ? 'DEMO (test)' : 'LIVE (production)',
        isDemoMode,
        clientIdPrefix,
        clientIdConfigured: !!clientId,
        apiKeyConfigured: !!process.env.AIRWALLEX_API_KEY,
        sourceEndpoint: data?.sourceEndpoint || null,
        endpointsProbed: data?.diagnosticEndpoints || [],
      },
    });
  } catch (e) {
    logger.error('[admin/platform-balance]', e);
    res.status(500).json({ error: e.message });
  }
});

// v23.1 part 88 — Daniel : "jai deja un compte ouvert je veux recevoir
// les sous sur ce compte". List les beneficiaries existants Airwallex
// pour que Daniel choisisse depuis l'app.
router.get('/list-beneficiaries', requireAdmin, async (req, res) => {
  try {
    const r = await _airwallex.listBeneficiaries({ pageSize: 100 });
    // v23.1 part 104 — Daniel : "le pop up dis tjr undefinided".
    // Airwallex peut renvoyer la liste sous différentes shapes selon la
    // version d'API : { items: [...] }, [...], { data: [...] },
    // { beneficiaries: [...] }. On normalise + on cherche l'id à 5
    // positions plausibles, comme on l'avait fait pour setup-beneficiary.
    let rawList = [];
    if (Array.isArray(r)) rawList = r;
    else if (Array.isArray(r?.items)) rawList = r.items;
    else if (Array.isArray(r?.data)) rawList = r.data;
    else if (Array.isArray(r?.beneficiaries)) rawList = r.beneficiaries;

    logger.info('[admin/list-beneficiaries] response shape: ' +
      'isArray=' + Array.isArray(r) +
      ' keys=' + (r && typeof r === 'object' ? JSON.stringify(Object.keys(r)) : 'n/a') +
      ' itemsCount=' + rawList.length);

    const items = rawList.map((b) => {
      // Multiple paths to find the id (depending on Airwallex API version).
      const id = b?.id || b?.beneficiary_id || b?.beneficiary?.id || b?.data?.id || null;
      const bd = b?.beneficiary?.bank_details || b?.bank_details || {};
      const beneficiary = b?.beneficiary || b;
      const masked = (bd.account_number || bd.iban || '').replace(/(.{4})(.*)(.{4})/, '$1****$3');
      return {
        id,
        nickname: b?.nickname || beneficiary?.nickname || '',
        type: beneficiary?.type || beneficiary?.entity_type || '',
        accountName: bd.account_name || '',
        accountNumberMasked: masked,
        currency: bd.account_currency || '',
        country: bd.bank_country_code || '',
        bankName: bd.bank_name || '',
        // v23.1 part 104 — debug : on inclut une copie réduite du raw
        // Airwallex pour les éléments où id manque, pour diagnostic.
        _rawKeys: !id ? Object.keys(b || {}).slice(0, 10) : undefined,
      };
    });
    return res.json({ items, rawCount: rawList.length });
  } catch (e) {
    logger.error('[admin/list-beneficiaries]', e);
    return res.status(500).json({ error: e.message });
  }
});

// v23.1 part 100 — Daniel : "rien que aujourdhui jai payer plus de 30e
// et je peux meme pas retirer". On expose un endpoint debug qui montre
// les bookings paid récents + un endpoint cleanup pour supprimer les
// transactions de test.

// GET /admin/payouts-debug — liste les bookings paid des 7 derniers jours
// avec tous les détails (pricing + emails) pour vérifier ce que la DB
// contient vraiment vs ce que les stats agrégées disent.
router.get('/payouts-debug', requireAdmin, async (req, res) => {
  try {
    const days = Math.min(parseInt(req.query.days, 10) || 7, 90);
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    // v23.1 part 102 — fix : schema uses ownerId/sitterId/walkerId, not
    // owner/sitter/walker. Mongoose strictPopulate rejects the bad path.
    const bookings = await Booking.find({
      paymentStatus: 'paid',
      paidAt: { $gte: since },
    })
      .sort({ paidAt: -1 })
      .limit(200)
      .populate('ownerId', 'firstName lastName email')
      .populate('sitterId', 'firstName lastName email')
      .populate('walkerId', 'firstName lastName email')
      .lean();
    const items = bookings.map((b) => {
      const o = b.ownerId;
      const p = b.sitterId || b.walkerId;
      return {
        _id: b._id,
        role: b.sitterId ? 'sitter' : (b.walkerId ? 'walker' : '?'),
        paidAt: b.paidAt,
        paymentStatus: b.paymentStatus,
        payoutStatus: b.payoutStatus,
        bookingStatus: b.status,
        owner: o ? {
          id: String(o._id),
          name: ((o.firstName || '') + ' ' + (o.lastName || '')).trim() || null,
          email: o.email || null,
        } : null,
        provider: p ? {
          id: String(p._id),
          name: ((p.firstName || '') + ' ' + (p.lastName || '')).trim() || null,
          email: p.email || null,
        } : null,
        pricing: {
          totalPrice: Number(b.pricing?.totalPrice || 0),
          commission: Number(b.pricing?.commission || 0),
          netPayout: Number(b.pricing?.netPayout || 0),
        },
      };
    });
    const totals = items.reduce((acc, it) => {
      acc.totalGross += it.pricing.totalPrice;
      acc.totalCommission += it.pricing.commission;
      acc.totalNetPayout += it.pricing.netPayout;
      return acc;
    }, { totalGross: 0, totalCommission: 0, totalNetPayout: 0 });
    res.json({ since, days, count: items.length, items, totals });
  } catch (e) {
    logger.error('[admin/payouts-debug]', e);
    res.status(500).json({ error: e.message });
  }
});

// ─── v522 — AJUSTEMENTS COMPTABLES (solde retirable) ────────────────────────
// GET liste / POST création manuelle / DELETE suppression. Les ajustements
// s'ajoutent aux revenus dans /admin/payouts et dans le cap de retrait.
router.get('/adjustments', requireAdmin, async (req, res) => {
  try {
    const AccountingAdjustment = require('../models/AccountingAdjustment');
    const items = await AccountingAdjustment.find().sort({ createdAt: -1 }).limit(100).lean();
    const total = items.reduce((s, a) => s + (Number(a.amount) || 0), 0);
    return res.json({ items, total: Number(total.toFixed(2)) });
  } catch (e) {
    logger.error('[admin/adjustments:list]', e);
    return res.status(500).json({ error: e.message });
  }
});

router.post('/adjustments', requireAdmin, async (req, res) => {
  try {
    const amount = Number(req.body?.amount);
    const note = String(req.body?.note || '').trim();
    if (!Number.isFinite(amount) || amount === 0) {
      return res.status(400).json({ error: 'Montant requis (≠ 0).' });
    }
    if (!note) return res.status(400).json({ error: 'Motif requis.' });
    const AccountingAdjustment = require('../models/AccountingAdjustment');
    const item = await AccountingAdjustment.create({
      amount: Number(amount.toFixed(2)),
      note,
      source: 'manual',
      createdBy: req.user?.email || 'admin',
    });
    logger.info(`[admin/adjustments] +${amount}€ (${note})`);
    return res.status(201).json({ ok: true, item });
  } catch (e) {
    logger.error('[admin/adjustments:create]', e);
    return res.status(500).json({ error: e.message });
  }
});

router.delete('/adjustments/:id', requireAdmin, async (req, res) => {
  try {
    const AccountingAdjustment = require('../models/AccountingAdjustment');
    const r = await AccountingAdjustment.findByIdAndDelete(req.params.id);
    if (!r) return res.status(404).json({ error: 'Ajustement introuvable.' });
    return res.json({ ok: true });
  } catch (e) {
    logger.error('[admin/adjustments:delete]', e);
    return res.status(500).json({ error: e.message });
  }
});

// POST /admin/cleanup-test-data — supprime les bookings (et donc leur
// commission comptée) selon plusieurs critères. NON destructif sur les
// utilisateurs/IBAN/etc — uniquement les bookings + leurs traces.
//
// Body :
//   { mode: 'self-payments' }    → supprime les bookings où owner.email === provider.email
//   { mode: 'before', date }     → supprime tous les bookings paid avant `date`
//   { mode: 'byEmail', email }   → supprime les bookings où owner.email === email (ou provider.email)
//   { mode: 'byIds', ids: [...]} → supprime les bookings dont l'ID est dans la liste
router.post('/cleanup-test-data', requireAdmin, async (req, res) => {
  try {
    const mode = (req.body?.mode || '').toString();
    let filter = null;
    let description = '';

    if (mode === 'self-payments') {
      // owner.email === provider.email. On loop : récupère les bookings
      // paid + populate, puis on filtre ceux dont owner.email matche
      // sitter.email OU walker.email.
      // v23.1 part 102 — schema uses ownerId/sitterId/walkerId.
      const all = await Booking.find({ paymentStatus: 'paid' })
        .populate('ownerId', 'email')
        .populate('sitterId', 'email')
        .populate('walkerId', 'email')
        .lean();
      const idsToDelete = [];
      for (const b of all) {
        const oEmail = (b.ownerId?.email || '').toLowerCase();
        const pEmail = ((b.sitterId?.email || b.walkerId?.email || '')).toLowerCase();
        if (oEmail && pEmail && oEmail === pEmail) idsToDelete.push(b._id);
      }
      filter = { _id: { $in: idsToDelete } };
      description = `self-payments (owner === provider) → ${idsToDelete.length} match(s)`;
    } else if (mode === 'before') {
      const date = new Date(req.body?.date);
      if (Number.isNaN(date.getTime())) {
        return res.status(400).json({ error: 'Invalid date for mode=before.' });
      }
      filter = { paidAt: { $lt: date } };
      description = `paid before ${date.toISOString()}`;
    } else if (mode === 'byEmail') {
      const email = (req.body?.email || '').toString().toLowerCase().trim();
      if (!email) return res.status(400).json({ error: 'email required for mode=byEmail.' });
      const Owner = require('../models/Owner');
      const Sitter = require('../models/Sitter');
      const Walker = require('../models/Walker');
      const [oRows, sRows, wRows] = await Promise.all([
        Owner.find({ email: { $regex: email, $options: 'i' } }, '_id').lean(),
        Sitter.find({ email: { $regex: email, $options: 'i' } }, '_id').lean(),
        Walker.find({ email: { $regex: email, $options: 'i' } }, '_id').lean(),
      ]);
      const userIds = [
        ...oRows.map((u) => u._id), ...sRows.map((u) => u._id), ...wRows.map((u) => u._id),
      ];
      // v23.1 part 102 — fix field names (ownerId / sitterId / walkerId).
      filter = { $or: [
        { ownerId: { $in: userIds } },
        { sitterId: { $in: userIds } },
        { walkerId: { $in: userIds } },
      ] };
      description = `bookings where owner/provider email matches "${email}"`;
    } else if (mode === 'byIds') {
      const ids = Array.isArray(req.body?.ids) ? req.body.ids : [];
      if (!ids.length) return res.status(400).json({ error: 'ids[] required.' });
      filter = { _id: { $in: ids } };
      description = `bookings with ids: ${ids.join(', ')}`;
    } else {
      return res.status(400).json({
        error: 'mode is required. Allowed: self-payments | before | byEmail | byIds',
      });
    }

    const candidatesBefore = await Booking.countDocuments(filter);
    if (candidatesBefore === 0) {
      return res.json({ deleted: 0, description, message: 'Aucun booking ne matche le critère.' });
    }

    // Dry-run par défaut. Pour vraiment supprimer, body.confirm doit être true.
    if (!req.body?.confirm) {
      return res.json({
        dryRun: true,
        wouldDelete: candidatesBefore,
        description,
        hint: 'Re-envoie la même requête avec { confirm: true } pour effectuer la suppression.',
      });
    }

    // v522 — Daniel : « mes 7 € de commission n'apparaissent pas dans le
    // retirable ». CAUSE : supprimer des paiements DÉJÀ ENCAISSÉS efface
    // leur commission des livres alors que les retraits (sweeps) restent
    // comptés → le solde retirable écrase les revenus suivants. FIX : on
    // re-crédite AUTOMATIQUEMENT la commission des réservations payées
    // supprimées via un AccountingAdjustment (l'argent, lui, est bien passé
    // par Airwallex).
    let deletedCommission = 0;
    try {
      const cAgg = await Booking.aggregate([
        { $match: { ...filter, paymentStatus: 'paid' } },
        { $group: { _id: null, c: { $sum: { $ifNull: ['$pricing.commission', 0] } }, n: { $sum: 1 } } },
      ]);
      deletedCommission = Number((cAgg[0]?.c || 0).toFixed(2));
      if (deletedCommission > 0) {
        const AccountingAdjustment = require('../models/AccountingAdjustment');
        await AccountingAdjustment.create({
          amount: deletedCommission,
          source: 'cleanup',
          note: `Auto : commissions de ${cAgg[0]?.n || 0} paiement(s) supprimé(s) — ${description}`,
          createdBy: req.user?.email || 'admin',
        });
        logger.info(`[admin/cleanup-test-data] adjustment auto +${deletedCommission}€ (commissions supprimées)`);
      }
    } catch (adjErr) {
      logger.warn(`[admin/cleanup-test-data] adjustment auto failed: ${adjErr.message}`);
    }

    const r = await Booking.deleteMany(filter);
    logger.info(`[admin/cleanup-test-data] mode=${mode} deleted=${r.deletedCount} (${description})`);
    return res.json({ deleted: r.deletedCount, description, adjustmentCreated: deletedCommission });
  } catch (e) {
    logger.error('[admin/cleanup-test-data]', e);
    return res.status(500).json({ error: e.message });
  }
});

// v23.1 part 88 — set the chosen beneficiary id as the active company
// beneficiary in DB (we use a tiny KV via the existing PricingConfig
// model... actually let's just save it in a CompanySweep doc as a
// "config" row, OR write directly to a dedicated config). Simpler :
// we don't actually persist server-side — Daniel just copies the id
// to Render env. But we provide a one-click "test it" flow.
router.post('/test-beneficiary', requireAdmin, async (req, res) => {
  try {
    const id = (req.body?.beneficiaryId || '').toString().trim();
    if (!id) return res.status(400).json({ error: 'beneficiaryId required.' });
    const data = await _airwallex.getBeneficiary(id);
    return res.json({ ok: true, raw: data });
  } catch (e) {
    return res.status(404).json({ error: 'Beneficiary not found or invalid.' });
  }
});

// v23.1 part 87 — Daniel : "comment crrer sur airwallex ton lien me
// donne page blanche". On crée le beneficiary société directement via
// l'API Airwallex (depuis l'admin Daniel). Daniel n'a qu'à remplir un
// formulaire dans l'app.
router.post('/setup-company-beneficiary', requireAdmin, async (req, res) => {
  try {
    const {
      companyName,
      iban,
      bic,
      bankName,
      bankCountryCode,
      currency,
      addressLine,
      addressCity,
      addressCountryCode,
      postalCode,
    } = req.body || {};

    if (!companyName || !iban) {
      return res.status(400).json({
        error: 'companyName + iban are required (BIC recommended).',
      });
    }
    const result = await _airwallex.createCompanyBeneficiary({
      companyName,
      iban,
      bic,
      bankName,
      bankCountryCode,
      currency: currency || 'EUR',
      addressLine,
      addressCity,
      addressCountryCode,
      postalCode,
    });
    // v23.1 part 95 — Airwallex peut renvoyer l'id à différents endroits
    // selon la version d'API : top-level `id`, ou imbriqué dans `beneficiary.id`,
    // ou dans `data.id`. On cherche partout avant de baisser les bras.
    logger.info('[admin/setup-company-beneficiary] raw response keys: ' +
      JSON.stringify(Object.keys(result || {})));
    const beneficiaryId =
      result?.id ||
      result?.beneficiary_id ||
      result?.beneficiary?.id ||
      result?.data?.id ||
      result?.data?.beneficiary?.id ||
      null;
    if (!beneficiaryId) {
      return res.status(502).json({
        error: 'Airwallex n\'a pas renvoyé d\'id de bénéficiaire dans la réponse. Vois `raw` ci-dessous pour la structure réelle.',
        raw: result,
      });
    }
    logger.info(`✅ [admin/setup-company-beneficiary] created ${beneficiaryId} for ${companyName}`);
    return res.json({
      beneficiaryId,
      message:
        'Bénéficiaire créé. ⚠️ AJOUTE MAINTENANT cette ligne dans Render → Environment :\n' +
        `COMPANY_AIRWALLEX_BENEFICIARY_ID=${beneficiaryId}\n` +
        'Render redéploiera tout seul puis le bouton "Retirer" deviendra cliquable.',
    });
  } catch (e) {
    // v23.1 part 90 — Daniel : "sa marche pa". On renvoie maintenant le
    // détail Airwallex (e.details) pour qu'on voie quel champ est rejeté
    // côté front (ex : "iban_invalid", "bic_required", "country_mismatch").
    // v23.1 part 94 — on inclut aussi `sentBody` (avec IBAN masqué) pour
    // que Daniel voie ce qui a été envoyé sans ouvrir Render logs.
    logger.error('[admin/setup-company-beneficiary]', {
      message: e.message,
      status: e.status,
      code: e.code,
      details: e.details,
      sentBody: e.sentBody,
    });
    return res.status(e.status && e.status >= 400 && e.status < 600 ? e.status : 500).json({
      error: e.message,
      code: e.code || null,
      details: e.details || null,
      sentBody: e.sentBody || null,
    });
  }
});

// v23.1 part 86 — historique des "Retirer mes bénéfices" passés.
// v23.1.386 — Daniel : « mon retrait société reste En cours depuis des
// jours ». CAUSE : le statut était écrit UNE FOIS à la création
// ('initiated') et plus jamais relu — personne ne redemandait à Airwallex
// où en était le virement (probablement arrivé depuis longtemps).
// SYNC-À-LA-LECTURE : à chaque affichage de l'historique on interroge
// GET /transfers/{id} pour les sweeps encore 'initiated' et on persiste
// le statut réel.
const SWEEP_DONE_ST = new Set(['PAID', 'SETTLED', 'DISPATCHED', 'CONFIRMED', 'SENT', 'COMPLETED', 'SUCCEEDED']);
const SWEEP_FAIL_ST = new Set(['FAILED', 'CANCELLED', 'CANCELED', 'REJECTED', 'RETURNED', 'ERROR']);
async function syncInitiatedSweeps() {
  const CompanySweep = require('../models/CompanySweep');
  const airwallex = require('../services/airwallexService');
  const pending = await CompanySweep.find({ status: 'initiated', payoutId: { $ne: '' } })
    .sort({ createdAt: -1 })
    .limit(10);
  for (const sweep of pending) {
    try {
      const t = await airwallex.retrievePayout(sweep.payoutId, { airwallexPay: String(sweep.beneficiaryId || '').startsWith('awxpay:') });
      const st = String(t?.status || '').toUpperCase();
      if (SWEEP_DONE_ST.has(st)) {
        sweep.status = 'completed';
        sweep.completedAt = new Date();
        sweep.failureReason = '';
        await sweep.save();
        logger.info(`[admin/syncInitiatedSweeps] sweep ${sweep._id} → completed (Airwallex ${st})`);
      } else if (SWEEP_FAIL_ST.has(st)) {
        sweep.status = 'failed';
        sweep.failureReason = `Airwallex : ${st}`;
        await sweep.save();
        logger.warn(`[admin/syncInitiatedSweeps] sweep ${sweep._id} → failed (Airwallex ${st})`);
      }
      // PENDING / PROCESSING / IN_REVIEW… → on laisse 'initiated', le
      // prochain affichage revérifiera.
    } catch (e) {
      logger.warn(`[admin/syncInitiatedSweeps] ${sweep._id}: ${e.message}`);
    }
  }
}

router.get('/sweep-history', requireAdmin, async (req, res) => {
  try {
    const CompanySweep = require('../models/CompanySweep');
    // v23.1.386 — statuts rafraîchis depuis Airwallex avant lecture.
    try { await syncInitiatedSweeps(); } catch (_) { /* non bloquant */ }
    const limit = Math.min(parseInt(req.query.limit, 10) || 50, 200);
    const items = await CompanySweep.find({})
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
    // 21/12/2026 (FLO, Daniel) — vers quel compte chaque retrait est parti (2e compte Bénéfices / aller-retour).
    const PA = require('../services/companyProfitAccount');
    let legacy = null; try { legacy = await PA.legacyBeneficiaryIsPaymentsAccount(); } catch (_) { legacy = null; }
    res.json({ items: items.map((x) => ({ ...x, destination: PA.sweepDestination(x, { legacy }) })) });
  } catch (e) {
    logger.error('[admin/sweep-history]', e);
    res.status(500).json({ error: e.message });
  }
});

// ─── v23.1 part 80 — admin v2 unified dashboard endpoints ──────────────────
//
// Daniel : "mettre a jour tout ladmin car tout est melanger ... 2 pages
// au lieu de 4". This commit replaces the scattered Bookings / Sitters /
// Owners / Walkers / Payouts tabs with a 2-page model the admin actually
// uses :
//   1. /admin/v2/activity  — every transaction (booking + wallet) with
//      role / amount / status / dates / payment status. Filterable.
//   2. /admin/v2/revenue  — split-view of HoPetSit revenue : commissions
//      from bookings vs. boutique sales. Per-period totals.

router.get('/v2/activity', requireAdmin, async (req, res) => {
  try {
    const role = (req.query.role || 'all').toString().toLowerCase();
    const status = (req.query.status || 'all').toString().toLowerCase();
    const from = req.query.from ? new Date(req.query.from) : null;
    const to   = req.query.to   ? new Date(req.query.to)   : null;
    const limit = Math.min(parseInt(req.query.limit, 10) || 200, 1000);

    const Booking = require('../models/Booking');
    const WalletTransaction = require('../models/WalletTransaction');

    // ── Bookings rows (one per booking) ────────────────────────────────
    const bookingFilter = {};
    if (from || to) {
      bookingFilter.createdAt = {};
      if (from) bookingFilter.createdAt.$gte = from;
      if (to)   bookingFilter.createdAt.$lte = to;
    }
    const bookings = await Booking.find(bookingFilter)
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate('ownerId', 'name email')
      .populate('sitterId', 'name email')
      .populate('walkerId', 'name email')
      .lean();

    const bookingRows = bookings.map((b) => {
      const provider = b.walkerId || b.sitterId;
      const providerRole = b.walkerId ? 'walker' : 'sitter';
      const owner = b.ownerId;
      // Row-level status the UI displays.
      let rowStatus = 'unknown';
      const pay = (b.paymentStatus || '').toLowerCase();
      const st  = (b.status || '').toLowerCase();
      if (pay === 'refunded' || st === 'refunded') rowStatus = 'refunded';
      else if (st === 'completed') rowStatus = 'completed';
      else if (st === 'cancelled') rowStatus = 'cancelled';
      else if (pay === 'paid') rowStatus = 'paid';
      else if (st === 'paid') rowStatus = 'paid';
      else if (pay === 'pending' || pay === 'pending_payment') rowStatus = 'pending_payment';
      else rowStatus = st || pay || 'unknown';

      return {
        kind: 'booking',
        id: b._id?.toString(),
        date: b.createdAt,
        serviceDate: b.date || b.startDate || null,
        ownerName: owner?.name || '—',
        ownerEmail: owner?.email || '',
        ownerId: owner?._id?.toString(),
        providerRole,
        providerName: provider?.name || '—',
        providerEmail: provider?.email || '',
        providerId: provider?._id?.toString(),
        gross: (b.pricing && b.pricing.totalPrice) || b.totalAmount || 0,
        commission: (b.pricing && b.pricing.commission) || 0,
        netPayout: (b.pricing && b.pricing.netPayout) || 0,
        currency: (b.pricing && b.pricing.currency) || 'EUR',
        status: rowStatus,
        paidAt: b.paidAt || null,
        refundedAt: b.refundedAt || null,
        scheduledPayoutAt: b.scheduledPayoutAt || null,
      };
    });

    // ── Wallet withdrawals rows ─────────────────────────────────────────
    const wdFilter = { type: 'debit_withdrawal' };
    if (from || to) {
      wdFilter.createdAt = {};
      if (from) wdFilter.createdAt.$gte = from;
      if (to)   wdFilter.createdAt.$lte = to;
    }
    const withdrawals = await WalletTransaction.find(wdFilter)
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
    const Sitter = require('../models/Sitter');
    const Walker = require('../models/Walker');
    const wdRows = await Promise.all(
      withdrawals.map(async (w) => {
        const Model = w.userRole === 'walker' ? Walker : Sitter;
        const u = await Model.findById(w.userId).select('name email').lean();
        return {
          kind: 'withdrawal',
          id: w._id?.toString(),
          date: w.createdAt,
          ownerName: '—',
          ownerEmail: '',
          ownerId: null,
          providerRole: w.userRole,
          providerName: u?.name || '—',
          providerEmail: u?.email || '',
          providerId: u?._id?.toString() || null,
          gross: -Math.abs(w.amount || 0), // negative = outflow from platform
          commission: 0,
          netPayout: w.amount || 0,
          currency: w.currency || 'EUR',
          status: w.status || 'pending', // pending | processing | completed | failed
          paidAt: w.completedAt || null,
          refundedAt: null,
          scheduledPayoutAt: null,
          method: w.withdrawalMethod || '',
        };
      }),
    );

    let rows = [...bookingRows, ...wdRows];
    if (role !== 'all') {
      rows = rows.filter(
        (r) =>
          (role === 'owner' && r.kind === 'booking') ||
          (role === 'walker' && r.providerRole === 'walker') ||
          (role === 'sitter' && r.providerRole === 'sitter'),
      );
    }
    if (status !== 'all') {
      rows = rows.filter((r) => r.status === status);
    }
    rows.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    rows = rows.slice(0, limit);

    res.json({
      rows,
      counts: {
        total: rows.length,
        bookings: rows.filter((r) => r.kind === 'booking').length,
        withdrawals: rows.filter((r) => r.kind === 'withdrawal').length,
      },
    });
  } catch (e) {
    logger.error('[admin/v2/activity]', e);
    res.status(500).json({ error: e.message });
  }
});

router.get('/v2/revenue', requireAdmin, async (req, res) => {
  try {
    const Booking = require('../models/Booking');
    const Donation = require('../models/Donation').default || require('../models/Donation');
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const last7 = new Date(now.getTime() - 7 * 86_400_000);
    const last30 = new Date(now.getTime() - 30 * 86_400_000);

    // ── Commissions from bookings (payments to HoPetSit's 20% cut) ─────
    const sumBy = async (matchExtra = {}) => {
      const r = await Booking.aggregate([
        { $match: { paymentStatus: 'paid', ...matchExtra } },
        {
          $group: {
            _id: null,
            count: { $sum: 1 },
            gross: { $sum: { $ifNull: ['$pricing.totalPrice', '$totalAmount'] } },
            commission: { $sum: '$pricing.commission' },
          },
        },
      ]);
      return r[0] || { count: 0, gross: 0, commission: 0 };
    };
    const [allTime, m, last7d, last30d] = await Promise.all([
      sumBy(),
      sumBy({ paidAt: { $gte: monthStart } }),
      sumBy({ paidAt: { $gte: last7 } }),
      sumBy({ paidAt: { $gte: last30 } }),
    ]);

    // ── Boutique : Boost / MapBoost / Premium / ChatAddon / KYC / Donations
    const Owner = require('../models/Owner');
    const Sitter = require('../models/Sitter');
    const Walker = require('../models/Walker');

    const aggBoostPurchases = async (Model, kind = null) => {
      const match = kind ? { 'boostPurchases.kind': kind } : { 'boostPurchases.0': { $exists: true } };
      const r = await Model.aggregate([
        { $match: match },
        { $unwind: '$boostPurchases' },
        ...(kind ? [{ $match: { 'boostPurchases.kind': kind } }] : []),
        {
          $group: {
            _id: null,
            count: { $sum: 1 },
            total: { $sum: '$boostPurchases.amount' },
          },
        },
      ]);
      return r[0] || { count: 0, total: 0 };
    };
    const [boostOwner, boostSitter, boostWalker, mapBoostOwner, mapBoostSitter, mapBoostWalker] =
      await Promise.all([
        aggBoostPurchases(Owner, 'profile'),
        aggBoostPurchases(Sitter, 'profile'),
        aggBoostPurchases(Walker, 'profile'),
        aggBoostPurchases(Owner, 'map'),
        aggBoostPurchases(Sitter, 'map'),
        aggBoostPurchases(Walker, 'map'),
      ]);
    const profileBoost = {
      count: boostOwner.count + boostSitter.count + boostWalker.count,
      total: boostOwner.total + boostSitter.total + boostWalker.total,
    };
    const mapBoost = {
      count: mapBoostOwner.count + mapBoostSitter.count + mapBoostWalker.count,
      total: mapBoostOwner.total + mapBoostSitter.total + mapBoostWalker.total,
    };

    // Subscriptions (PawFollow / Premium)
    const UserSubscription = require('../models/UserSubscription');
    const subAgg = await UserSubscription.aggregate([
      { $unwind: '$history' },
      {
        $group: {
          _id: '$plan',
          count: { $sum: 1 },
          // Note : history rows don't store amount, so we estimate via plan label.
          // For an exact figure we'd need a server-side price lookup ; left
          // as count-only for now (frontend can multiply by price to estimate).
        },
      },
    ]);

    // Donations
    let donations = { count: 0, total: 0 };
    try {
      const dAgg = await Donation.aggregate([
        { $match: { status: 'paid' } },
        { $group: { _id: null, count: { $sum: 1 }, total: { $sum: '$amount' } } },
      ]);
      donations = dAgg[0] || donations;
    } catch (_) { /* model may not exist */ }

    res.json({
      commissions: {
        allTime: allTime.commission || 0,
        thisMonth: m.commission || 0,
        last7d: last7d.commission || 0,
        last30d: last30d.commission || 0,
        bookingCount: allTime.count || 0,
        grossAllTime: allTime.gross || 0,
      },
      boutique: {
        profileBoost,
        mapBoost,
        subscriptionsByPlan: subAgg,
        donations,
        // Estimated total = boutique known absolute amounts (boost is tracked,
        // subscriptions count-only — frontend can compute estimate).
        knownTotal: profileBoost.total + mapBoost.total + (donations.total || 0),
      },
      generatedAt: now.toISOString(),
    });
  } catch (e) {
    logger.error('[admin/v2/revenue]', e);
    res.status(500).json({ error: e.message });
  }
});

// v23.1.303 — Daniel : "je peux pas retirer alors que tout est bon". CAUSE :
// Airwallex renvoie son message BRUT (« Admin permissions required ») quand la
// clé API peut LIRE le solde mais n'a pas la permission d'ENVOYER un payout.
// L'admin croyait que c'était un souci de droits HoPetSit. On traduit le message
// pour expliquer que c'est un réglage Airwallex (scope clé API + produit Payouts).
function explainPayoutError(e) {
  const raw = (e && e.message) || 'Erreur inconnue.';
  const blob = `${raw} ${(e && e.code) || ''} ${(e && e.status) || ''}`.toLowerCase();
  // v23.1.304 — "Not Found" : soit l'endpoint (corrigé : transfers/create), soit
  // le bénéficiaire société introuvable (souvent créé en DEMO, absent en LIVE).
  const isNotFound = /not[_ ]?found|404|does not exist|no such|introuvable/.test(blob);
  if (isNotFound) {
    return {
      error:
        `Airwallex : ressource introuvable (« ${raw} »). Cause la plus fréquente : ` +
        `le bénéficiaire société (COMPANY_AIRWALLEX_BENEFICIARY_ID) a été créé en ` +
        `DEMO et n'existe pas dans ton compte LIVE. → Dans l'admin, clique « Voir ` +
        `tous les bénéficiaires » : si ton IBAN société n'y est pas, recrée-le ` +
        `(setup compte société), puis mets le NOUVEL id (live) dans Render et ` +
        `redéploie.`,
      rawError: raw,
      code: (e && e.code) || 'AIRWALLEX_RESOURCE_NOT_FOUND',
      airwallexBeneficiaryIssue: true,
    };
  }
  const isPerm = /permission|unauthorized|forbidden|not[_ ]?allowed|scope|denied|403|401/.test(blob);
  if (isPerm) {
    return {
      error:
        `Airwallex REFUSE le virement (« ${raw} »). Le solde s'affiche car la ` +
        `LECTURE est autorisée, mais l'ENVOI d'argent (payout) ne l'est pas. ` +
        `À régler côté Airwallex : (1) active le produit « Payouts / Transfers » ` +
        `sur ton compte (vérification KYB entreprise complète), (2) utilise une ` +
        `clé API avec la permission « Payouts » dans AIRWALLEX_API_KEY (Render), ` +
        `puis redéploie. ⚠️ Ce même blocage empêche aussi les virements vers les ` +
        `prestataires.`,
      rawError: raw,
      code: (e && e.code) || 'AIRWALLEX_PAYOUT_PERMISSION',
      airwallexPermissionIssue: true,
    };
  }
  // v23.1.306/309 — surface le DÉTAIL exact d'Airwallex. validation_failed range
  // les champs fautifs dans details.errors (tableau ou objet) → on les formate
  // pour ne plus deviner.
  const details = (e && e.details) || {};
  let fieldErrors = '';
  // v23.1.311 — Airwallex imbrique : details.details.errors (pas details.errors).
  const errs = details.errors || (details.details && details.details.errors) || null;
  if (Array.isArray(errs)) {
    fieldErrors = errs
      .map((x) => `${x.source || x.field || x.parameter || '?'} → ${x.message || x.code || ''}`)
      .join(' | ');
  } else if (errs && typeof errs === 'object') {
    fieldErrors = Object.entries(errs)
      .map(([k, v]) => `${k} → ${typeof v === 'object' ? JSON.stringify(v) : v}`)
      .join(' | ');
  }
  const src = details.source || details.field || null;
  let msg = raw;
  if (fieldErrors) msg += ` — Champs : ${fieldErrors}`;
  else if (src) msg += ` (champ Airwallex : ${src})`;
  else {
    // v23.1.310 — DERNIER RECOURS : on dumpe le corps d'erreur Airwallex BRUT
    // (la structure des champs varie selon la version d'API du compte ; on ne
    // devine plus, on affiche tout). Tronqué à 700 car. + logué côté serveur.
    try {
      const dump = JSON.stringify(details);
      if (dump && dump !== '{}' && dump !== 'null') {
        msg += ` — Détail Airwallex : ${dump.slice(0, 700)}`;
      }
    } catch (_) {/* ignore */}
  }
  try {
    logger.error('[admin/payout] Airwallex error détail', {
      message: raw,
      code: e && e.code,
      status: e && e.status,
      details,
    });
  } catch (_) {/* logger optional */}
  return {
    error: msg,
    code: (e && e.code) || 'AIRWALLEX_PAYOUT_FAILED',
    rawError: raw,
    airwallexSource: src,
    airwallexErrors: errs || null,
    airwallexDetails: details || null,
  };
}

router.post('/sweep-platform-balance', requireAdmin, async (req, res) => {
  // 21/12/2026 (FLO, refonte admin V4) — FINANCE_V4=on : retrait société sous verrou, plafond recalculé sur tout
  // l'historique (02-FINANCES.md), réservation atomique avant l'appel, clé d'idempotence (en-tête Idempotency-Key ou
  // body.idempotencyKey), destination = compte société configuré seulement. Éteint : chemin d'avant, inchangé.
  if (require('../utils/financeV4Switch').isOn()) {
    try {
      const r = await require('../services/companyWithdrawalV4').requestCompanyWithdrawal({
        actor: `admin:${(req.user && (req.user.id || req.user._id)) || '?'}`,
        amount: req.body && req.body.amount,
        currency: (req.body && req.body.currency) || 'EUR',
        idempotencyKey: req.get('Idempotency-Key') || (req.body && req.body.idempotencyKey),
        beneficiaryId: req.body && req.body.beneficiaryId,
        loadLedger: loadLedgerV4,
      });
      return res.status(r.httpStatus).json(r.body);
    } catch (e) {
      logger.error('[admin/sweep-platform-balance V4]', e);
      return res.status(500).json({ error: 'Erreur serveur : rien n\'a été envoyé.', detail: e.message });
    }
  }
  // 21/12/2026 (FLO, Daniel) — 2e compte Airwallex « HoPetSit Bénéfices » configuré (COMPANY_PROFIT_ACCOUNT_ID) et
  // FINANCE_V4 éteint : même plafond qu'aujourd'hui (« Tu peux retirer maintenant », companyBalance2112), mais envoi
  // par le chemin SÛR de companyWithdrawalV4 (verrou, réservation atomique, idempotence, request_id persisté,
  // garde-fou « jamais vers le compte des paiements »). Le chemin ci-dessous (payout vers le bénéficiaire) reste
  // inchangé tant que la variable n'est pas posée.
  if (require('../services/companyProfitAccount').profitAccountConfig()) {
    try {
      const r = await require('../services/companyWithdrawalV4').requestCompanyWithdrawal({
        actor: `admin:${(req.user && (req.user.id || req.user._id)) || '?'}`,
        amount: req.body && req.body.amount,
        currency: (req.body && req.body.currency) || 'EUR',
        idempotencyKey: req.get('Idempotency-Key') || (req.body && req.body.idempotencyKey),
        beneficiaryId: req.body && req.body.beneficiaryId,
        loadLedger: loadLedgerFromCompanyBalance2112,
      });
      return res.status(r.httpStatus).json(r.body);
    } catch (e) {
      logger.error('[admin/sweep-platform-balance profit-account]', e);
      return res.status(500).json({ error: 'Erreur serveur : rien n\'a été envoyé.', detail: e.message });
    }
  }
  // 30/12/2026 (BOB, ordre de Daniel) — FINANCE_V4 éteint ET compte Bénéfices pas branché : refus, comme sur le chemin V4.
  // L'ancien bénéficiaire renvoyait l'argent sur le compte des paiements (55 € aller-retour, 18,76 € de frais).
  if (require('../services/companyProfitAccount').onlyProfitAccount()) {
    return res.status(409).json({ ...require('../services/companyProfitAccount').NOT_CONNECTED });
  }
  try {
    const CompanySweep = require('../models/CompanySweep');
    // v23.1 part 103 — defense contre env var = chaîne "undefined" sur Render.
    let beneficiaryId =
      (req.body && req.body.beneficiaryId) ||
      process.env.COMPANY_AIRWALLEX_BENEFICIARY_ID ||
      '';
    beneficiaryId = String(beneficiaryId).trim();
    const isInvalidId = !beneficiaryId ||
      beneficiaryId === 'undefined' ||
      beneficiaryId === 'null' ||
      beneficiaryId.length < 6;
    if (isInvalidId) {
      return res.status(400).json({
        error:
          'Beneficiary ID invalide ou non configuré sur Render (actuellement : "' + beneficiaryId + '"). ' +
          'Mets COMPANY_AIRWALLEX_BENEFICIARY_ID dans Render avec le vrai ID Airwallex (commence par "ben...").',
        currentEnvValue: beneficiaryId,
      });
    }

    // 21/12/2026 (FLO, Daniel) — plafond = « ce que tu peux retirer maintenant » (companyBalance2112) : ton bénéfice
    // RÉGLÉ chez Airwallex, jamais l'argent des prestataires, par devise. Remplace l'ancien calcul « commissions +
    // boutique − déjà retiré » qui ignorait le règlement Airwallex (~10 jours) et l'argent dû aux prestataires.
    let company2112 = null;
    try {
      company2112 = await loadCompanyBalance2112();
    } catch (e) {
      logger.warn('[admin/sweep] calcul du retirable impossible :', e.message);
    }
    const capOf = (c) => {
      const row = company2112 && company2112.currencies.find((x) => x.currency === String(c || '').toUpperCase());
      return row ? row : null;
    };
    const hopetsitCap = capOf('EUR') ? capOf('EUR').withdrawable : null; // compat : journal + ancien chemin
    // v23.1 part 86 — Daniel : "controle des retrait pour ma societer".
    // Optional partial sweep — body { amount: 100, currency: 'EUR' }
    // pour ne retirer qu'une partie. Si absent, on sweep tout (minSweepAmount).
    const partialAmount = Number(req.body?.amount);
    const partialCurrency = (req.body?.currency || '').toString().toUpperCase();
    if (Number.isFinite(partialAmount) && partialAmount > 0 && partialCurrency) {
      // v23.1 part 99 — cap au solde HoPetSit net (anti-pioche dans le
      // compte perso de Daniel ou dans la part des providers).
      const row2112 = capOf(partialCurrency);
      if (!company2112) {
        return res.status(503).json({
          error: 'Impossible de calculer ce que tu peux retirer pour le moment. Rien n\'a été envoyé.',
          hint: 'Réessaie dans un instant.',
        });
      }
      const cap2112 = row2112 ? row2112.withdrawable : 0;
      if (partialAmount > cap2112 + 1e-9) {
        const waitLine = row2112 && row2112.pendingForYou.byDate.length
          ? ' Ensuite : ' + row2112.pendingForYou.byDate.slice(0, 3).map((x) => `${x.amount.toFixed(2)} ${partialCurrency} vers le ${x.date.slice(8, 10)}/${x.date.slice(5, 7)}`).join(', ') + '.'
          : '';
        return res.status(400).json({
          error: `Tu peux retirer au maximum ${cap2112.toFixed(2)} ${partialCurrency} maintenant (${partialAmount.toFixed(2)} demandés). Rien n'a été envoyé.`,
          code: 'OVER_WITHDRAWABLE',
          withdrawable: cap2112,
          currency: partialCurrency,
          hint: 'Ce montant est ton bénéfice déjà réglé par Airwallex, sans l\'argent des prestataires. '
            + 'Les paiements par carte ou Apple Pay mettent environ ' + (company2112.delayDays || 10) + ' jours à être réglés.' + waitLine,
        });
      }
      const balance = await _airwallex.getPlatformBalance();
      const item = (balance.items || []).find(
        (i) => (i.currency || '').toUpperCase() === partialCurrency,
      );
      const available = Number(item?.available_amount || 0);
      const total = Number(item?.total_amount || 0);
      if (available < partialAmount) {
        // v23.1 part 97 — Daniel : "le sold nest pas crediter pourtant ya
        // bien 94e". L'écart vient de Airwallex qui distingue total_amount
        // (brut, fonds reçus) et available_amount (dispo pour payout).
        // Les fonds passent du total au dispo après settlement (T+1 à T+7
        // selon les paiements). On l'explique clairement dans l'erreur.
        const pending = Math.max(0, total - available);
        return res.status(400).json({
          error: `Solde ${partialCurrency} insuffisant : ${available.toFixed(2)} disponible (sur ${total.toFixed(2)} total), ${partialAmount.toFixed(2)} demandé.`,
          breakdown: {
            currency: partialCurrency,
            available,
            total,
            pendingSettlement: pending,
            requested: partialAmount,
          },
          hint: pending > 0
            ? 'Une partie de l\'argent est encore en cours de règlement chez Airwallex (environ 10 jours après le paiement).'
            : 'Aucun fonds disponible pour le moment.',
        });
      }
      const sweepDoc = await CompanySweep.create({
        triggeredBy: 'admin',
        beneficiaryId,
        currency: partialCurrency,
        amount: partialAmount,
        requestedAmount: partialAmount,
        status: 'initiated',
      });
      try {
        const payout = await _airwallex.createPayout({
          beneficiaryId,
          amount: Math.round(partialAmount * 100),
          currency: partialCurrency,
          // v23.1.304 — sweep = virement de MES bénéfices vers MON compte société.
          reason: 'transfer_to_own_account',
          reference: `HoPetSit sweep ${new Date().toISOString().slice(0, 10)}`.slice(0, 35),
          metadata: { type: 'company_sweep', sweepId: String(sweepDoc._id) },
        });
        sweepDoc.payoutId = payout?.id || '';
        await sweepDoc.save();
        return res.json({
          swept: [{ currency: partialCurrency, amount: partialAmount, payoutId: payout?.id || null }],
          skipped: [],
          partial: true,
          sweepId: sweepDoc._id,
        });
      } catch (e) {
        sweepDoc.status = 'failed';
        sweepDoc.failureReason = e.message;
        await sweepDoc.save();
        return res.status(502).json(explainPayoutError(e));
      }
    }
    const minSweepAmount = Number(req.body?.minSweepAmount) || 10;
    const currencies = Array.isArray(req.body?.currencies) ? req.body.currencies : null;
    // v532 — TROU GRAVE : le retrait PARTIEL était plafonné à hopetsitCap
    // (bénéfices nets) depuis la v99, mais le « tout retirer » — juste ici —
    // appelait sweepPlatformBalance SANS plafond. Il vidait donc l'intégralité
    // du solde Airwallex : commissions ET argent séquestré des réservations en
    // cours ET portefeuilles des prestataires. Conséquence : les virements
    // suivants aux gardiens/promeneurs échouaient faute de fonds, alors que
    // leurs clients avaient bien payé. Le même plafond s'applique désormais
    // aux deux chemins.
    if (hopetsitCap == null) {
      // Le calcul du plafond a échoué (base indisponible) : on refuse plutôt
      // que de retirer à l'aveugle l'argent des prestataires.
      return res.status(503).json({
        error: 'Impossible de calculer le solde HoPetSit retirable pour le moment.',
        hint: 'Réessaie dans un instant, ou retire un montant précis (retrait partiel).',
      });
    }
    if (hopetsitCap <= 0) {
      return res.status(400).json({
        error: 'Rien à retirer maintenant : ton bénéfice déjà réglé par Airwallex est à 0 (ou entièrement dû aux prestataires).',
        breakdown: { hopetsitNetAvailable: 0 },
        hint: 'Le solde Airwallex restant appartient aux prestataires (réservations en cours et portefeuilles) : il ne doit pas être retiré.',
      });
    }
    // 21/12 — « tout retirer » = l'EUR retirable seulement (le plafond est calculé par devise ; une autre devise se
    // retire en indiquant son montant et sa devise).
    const result = await _airwallex.sweepPlatformBalance({
      beneficiaryId,
      minSweepAmount,
      currencies: ['EUR'],
      maxTotalAmount: hopetsitCap,
    });
    // Persist each swept currency to history.
    for (const s of result.swept) {
      await CompanySweep.create({
        triggeredBy: 'admin',
        beneficiaryId,
        currency: s.currency,
        amount: s.amount,
        requestedAmount: null,
        payoutId: s.payoutId || '',
        status: 'initiated',
      });
    }
    logger.info(
      `[admin/sweep-platform-balance] swept ${result.swept.length} payout(s), ` +
      `skipped ${result.skipped.length} (beneficiary=${beneficiaryId})`,
    );
    res.json(result);
  } catch (e) {
    logger.error('[admin/sweep-platform-balance]', e);
    res.status(502).json(explainPayoutError(e));
  }
});

// ════════════════════════════════════════════════════════════════════════════
// v23.1.365 — Daniel : onglets admin PawFollow & PawSpot.
// ════════════════════════════════════════════════════════════════════════════

// 11/12/2026 (ADA, build 661) — nom + e-mail des abonnés en UNE requête par type de compte.
// Avant : un findById par abonnement, l'un après l'autre → onglets PawFollow et PawSpot à ~70 s
// (mesuré le 11/12 : 72 s et 70 s pour ~680 abonnements). Même résultat, même repli Owner.
async function namesForSubs1112(subs, Models) {
  const byModel = new Map();
  for (const sub of subs) {
    const key = Models[sub.userModel] ? sub.userModel : 'Owner';
    if (!sub.userId) continue;
    if (!byModel.has(key)) byModel.set(key, new Set());
    byModel.get(key).add(String(sub.userId));
  }
  const out = new Map(); // `${model}:${id}` → { name, email }
  for (const [key, ids] of byModel) {
    let docs = [];
    try {
      docs = await Models[key].find({ _id: { $in: [...ids] } }).select('name email').lean();
    } catch (_) { docs = []; }
    for (const u of docs) {
      let email = '';
      try { email = decrypt(u.email || '') || ''; } catch (_) { email = ''; }
      out.set(key + ':' + String(u._id), { name: u.name || '', email });
    }
  }
  return (sub) => {
    const key = Models[sub.userModel] ? sub.userModel : 'Owner';
    return out.get(key + ':' + String(sub.userId)) || { name: '', email: '' };
  };
}

// GET /admin/pawfollow-subscriptions — abos PawFollow (mensuel/annuel) et
// PawFamily ACTIFS, par type de compte (owner/sitter/walker). Compteurs
// rôle × plan + liste détaillée.
router.get('/pawfollow-subscriptions', requireAdmin, async (req, res) => {
  try {
    const UserSubscription = require('../models/UserSubscription');
    const { familyActiveMatch, familyExpiryOf } = require('../models/UserSubscription');
    const now = new Date();
    const subs = await UserSubscription.find({
      $or: [
        { currentPeriodEnd: { $gt: now } },
        { premiumExpiry: { $gt: now } },
        familyActiveMatch(now),
      ],
    }).select('userId userModel plan currentPeriodEnd familyExpiry premiumExpiry status').lean();

    const Models = {
      Owner: require('../models/Owner'),
      Sitter: require('../models/Sitter'),
      Walker: require('../models/Walker'),
    };
    const rows = [];
    // v23.1.387 — + compteur Paw Premium (bundle).
    const counts = {
      owner: { monthly: 0, yearly: 0, family: 0, premium: 0 },
      sitter: { monthly: 0, yearly: 0, family: 0, premium: 0 },
      walker: { monthly: 0, yearly: 0, family: 0, premium: 0 },
    };
    const who1112 = await namesForSubs1112(subs, Models);
    for (const sub of subs) {
      const role = String(sub.userModel || 'Owner').toLowerCase();
      const { name, email } = who1112(sub);

      // v23.1.387 — un abonné Premium est listé UNE fois (ligne premium) :
      // son tracking individuel est inclus dans le bundle.
      const premiumActive =
        sub.premiumExpiry && new Date(sub.premiumExpiry) > now;
      if (premiumActive) {
        if (counts[role]) counts[role].premium += 1;
        rows.push({
          name, email, role,
          plan: /^premium_/.test(sub.plan) ? sub.plan : 'premium_monthly',
          expiry: sub.premiumExpiry,
        });
      }
      const indivActive =
        !premiumActive &&
        sub.currentPeriodEnd && new Date(sub.currentPeriodEnd) > now &&
        sub.plan !== 'famille' && sub.plan !== 'family';
      if (indivActive) {
        const plan = sub.plan === 'yearly' ? 'yearly' : 'monthly';
        if (counts[role]) counts[role][plan] += 1;
        rows.push({ name, email, role, plan, expiry: sub.currentPeriodEnd });
      }
      const famExp = familyExpiryOf(sub);
      if (famExp && new Date(famExp) > now) {
        if (counts[role]) counts[role].family += 1;
        rows.push({ name, email, role, plan: 'family', expiry: famExp });
      }
    }
    rows.sort((a, b) => new Date(b.expiry) - new Date(a.expiry));
    res.json({ counts, rows });
  } catch (e) {
    logger.error('[admin/pawfollow-subscriptions]', e);
    res.status(500).json({ error: e.message });
  }
});

// POST /admin/pawpremium/grant — v23.1.387. Offre/prolonge Paw Premium à un
// utilisateur par EMAIL (les emails sont chiffrés non-déterministes en base
// → scan + decrypt, acceptable pour un geste admin ponctuel). Étend les
// 3 timers du bundle (tracking + PawSpot + Premium) de `days` jours.
router.post('/pawpremium/grant', requireAdmin, async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const days = Math.max(1, Math.min(3650, parseInt(req.body?.days, 10) || 30));
    if (!email) return res.status(400).json({ error: 'email requis' });

    const Models = {
      Owner: require('../models/Owner'),
      Sitter: require('../models/Sitter'),
      Walker: require('../models/Walker'),
    };
    const matches = [];
    for (const [modelName, Model] of Object.entries(Models)) {
      const users = await Model.find({}).select('email name').lean();
      for (const u of users) {
        let plain = '';
        try { plain = (decrypt(u.email || '') || '').toLowerCase(); } catch (_) { /* */ }
        if (plain === email) matches.push({ modelName, userId: u._id, name: u.name || '' });
      }
    }
    if (!matches.length) {
      return res.status(404).json({ error: `Aucun compte trouvé pour ${email}.` });
    }

    const UserSubscription = require('../models/UserSubscription');
    const now = new Date();
    const granted = [];
    for (const m of matches) {
      let sub = await UserSubscription.findOne({ userId: m.userId, userModel: m.modelName });
      if (!sub) sub = new UserSubscription({ userId: m.userId, userModel: m.modelName });
      const { migrateLegacyFamily } = require('../models/UserSubscription');
      migrateLegacyFamily(sub, now);
      const extendFrom = (d) =>
        new Date((d && new Date(d) > now ? new Date(d) : now).getTime() + days * 86_400_000);
      sub.plan = days >= 365 ? 'premium_yearly' : 'premium_monthly';
      sub.status = 'active';
      sub.currentPeriodStart = sub.currentPeriodStart || now;
      sub.currentPeriodEnd = extendFrom(sub.currentPeriodEnd);
      sub.pawspotExpiry = extendFrom(sub.pawspotExpiry);
      sub.premiumExpiry = extendFrom(sub.premiumExpiry);
      sub.history = sub.history || [];
      sub.history.push({
        plan: sub.plan,
        paymentProvider: 'admin_gift',
        paymentId: `gift_${Date.now()}_${m.modelName}`,
        activatedAt: now,
        expiresAt: sub.premiumExpiry,
        intervalDays: days,
        currency: 'EUR',
      });
      await sub.save();
      granted.push({ role: m.modelName.toLowerCase(), name: m.name, premiumExpiry: sub.premiumExpiry });
    }
    logger.info(`[admin/pawpremium/grant] ${email} +${days}j → ${granted.length} compte(s)`);
    const to = matches[0]; // une personne = un message, même avec trois profils
    const message = await require('../services/adminPremiumGift612').tellPremiumGift669({ role: to.modelName.toLowerCase(), id: to.userId, days });
    res.json({ granted, days, message });
  } catch (e) {
    logger.error('[admin/pawpremium/grant]', e);
    res.status(500).json({ error: e.message });
  }
});

// GET /admin/pawpremium/diag?email= — v23.1.394. Diagnostic Paw Premium :
// pour chaque rôle du compte, montre points + timers + si le ×2 points est
// actif. Daniel : « points/badge/classement n'apparaissent plus et ne se
// comptabilisent pas » → cet outil tranche en un clic, sans logs Render.
router.get('/pawpremium/diag', requireAdmin, async (req, res) => {
  try {
    const email = String(req.query.email || '').trim().toLowerCase();
    if (!email) return res.status(400).json({ error: 'email requis' });
    const Models = {
      owner: require('../models/Owner'),
      sitter: require('../models/Sitter'),
      walker: require('../models/Walker'),
    };
    const UserSubscription = require('../models/UserSubscription');
    const pawPointsSvc = require('../services/pawPointsService');
    const now = new Date();
    const out = [];
    for (const [role, Model] of Object.entries(Models)) {
      const u = await Model.findOne({ email })
        .select('name isStaff pawPoints countryCode location.city')
        .lean();
      if (!u) { out.push({ role, exists: false }); continue; }
      const userModel = role === 'walker' ? 'Walker' : role === 'sitter' ? 'Sitter' : 'Owner';
      const sub = await UserSubscription.findOne({ userId: u._id, userModel })
        .select('plan status currentPeriodEnd pawspotExpiry premiumExpiry familyExpiry')
        .lean();
      const premiumActive = !!(sub?.premiumExpiry && new Date(sub.premiumExpiry) > now);
      out.push({
        role,
        exists: true,
        name: u.name || '',
        isStaff: u.isStaff === true,
        pawPoints: u.pawPoints || 0,
        badge: pawPointsSvc.badgeFor(u.pawPoints),
        // 611 (PAM) — rang Chiot → Légende (remplace les anciens badges).
        rank: require('../services/ranks611').rankFor(u.pawPoints),
        rankLabel: (() => {
          const rk = require('../services/ranks611');
          const r = rk.rankFor(u.pawPoints);
          return (rk.RANKS.find((x) => x.key === r.key) || {}).texts?.fr || '';
        })(),
        countryCode: u.countryCode || '',
        city: u.location?.city || '',
        plan: sub?.plan || 'none',
        currentPeriodEnd: sub?.currentPeriodEnd || null,
        pawspotExpiry: sub?.pawspotExpiry || null,
        premiumExpiry: sub?.premiumExpiry || null,
        familyExpiry: sub?.familyExpiry || null,
        pointsX2Actif: premiumActive,
      });
    }
    res.json({ email, accounts: out, now });
  } catch (e) {
    logger.error('[admin/pawpremium/diag]', e);
    res.status(500).json({ error: e.message });
  }
});

// GET /admin/pawspot-subscriptions — abos PawSpot actifs (mensuel/annuel/
// essai, plan inféré du dernier paiement) par type de compte + CLASSEMENT
// PawPoints (pays dérivé de l'indicatif téléphonique).
router.get('/pawspot-subscriptions', requireAdmin, async (req, res) => {
  try {
    const UserSubscription = require('../models/UserSubscription');
    const { countryFromPhone } = require('../utils/countryFromPhone');
    const now = new Date();
    const subs = await UserSubscription.find({
      pawspotExpiry: { $gt: now },
    }).select('userId userModel pawspotExpiry pawspotHistory pawspotTrialUsedAt').lean();

    const Models = {
      Owner: require('../models/Owner'),
      Sitter: require('../models/Sitter'),
      Walker: require('../models/Walker'),
    };
    const rows = [];
    const counts = {
      owner: { monthly: 0, yearly: 0, trial: 0 },
      sitter: { monthly: 0, yearly: 0, trial: 0 },
      walker: { monthly: 0, yearly: 0, trial: 0 },
    };
    const who1112 = await namesForSubs1112(subs, Models);
    for (const sub of subs) {
      const role = String(sub.userModel || 'Owner').toLowerCase();
      const hist = Array.isArray(sub.pawspotHistory) ? sub.pawspotHistory : [];
      const last = hist.length ? hist[hist.length - 1] : null;
      const plan = !last
        ? 'trial'
        : Number(last.days) >= 300
          ? 'yearly'
          : Number(last.days) >= 25
            ? 'monthly'
            : 'trial';
      if (counts[role]) counts[role][plan] += 1;
      const { name, email } = who1112(sub);
      rows.push({ name, email, role, plan, expiry: sub.pawspotExpiry });
    }
    rows.sort((a, b) => new Date(b.expiry) - new Date(a.expiry));

    // Classement PawPoints global (top 100, pays + ville).
    const leaderboard = [];
    for (const [modelName, role] of [['Owner', 'owner'], ['Sitter', 'sitter'], ['Walker', 'walker']]) {
      const docs = await Models[modelName]
        .find({ pawPoints: { $gt: 0 } })
        .sort({ pawPoints: -1 })
        .limit(100)
        .select('name pawPoints countryCode location.city isStaff')
        .lean();
      for (const d of docs) {
        const c = countryFromPhone(d.countryCode);
        leaderboard.push({
          name: d.name || '',
          role,
          points: d.pawPoints || 0,
          countryFlag: c?.flag || '',
          countryName: c?.name || '',
          city: d.location?.city || '',
          isStaff: d.isStaff === true,
        });
      }
    }
    leaderboard.sort((a, b) => b.points - a.points);
    res.json({ counts, rows, leaderboard: leaderboard.slice(0, 100) });
  } catch (e) {
    logger.error('[admin/pawspot-subscriptions]', e);
    res.status(500).json({ error: e.message });
  }
});

// v23.1.375 — Daniel : "y a-t-il une sauvegarde de sécurité de tous les
// lieux ?" Export JSON COMPLET des PawSpots (tous champs, y compris
// likes/validations/commentaires) pour sauvegarde manuelle depuis l'admin.
// En cas de pépin, ce fichier permet de réimporter les lieux.
router.get('/export/pawspots', requireAdmin, async (req, res) => {
  try {
    const PawSpot = require('../models/PawSpot');
    const spots = await PawSpot.find({}).lean();
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="hopetsit-pawspots-backup.json"',
    );
    res.send(JSON.stringify({
      exportedAt: new Date().toISOString(),
      count: spots.length,
      spots,
    }, null, 2));
  } catch (e) {
    logger.error('[admin/export/pawspots]', e);
    res.status(500).json({ error: e.message });
  }
});

// ════════════════════════════════════════════════════════════════════════════
// v23.1.376 — Daniel (partie 1 admin) : payouts prestataires par catégorie
// (sitter/walker) + relance en cas d'échec + historique retraits société.
// ════════════════════════════════════════════════════════════════════════════

// GET /admin/provider-payouts?role=all|sitter|walker — tous les MOUVEMENTS
// d'argent vers les prestataires : (a) payouts de réservations (libération
// escrow → wallet/IBAN) avec statut + erreur, (b) retraits wallet (virements
// IBAN demandés par les prestataires) avec statut + raison d'échec.
router.get('/provider-payouts', requireAdmin, async (req, res) => {
  try {
    const role = String(req.query.role || 'all').toLowerCase();
    const Booking = require('../models/Booking');
    const WalletTransaction = require('../models/WalletTransaction');
    const Sitter = require('../models/Sitter');
    const Walker = require('../models/Walker');

    // (a) Payouts de réservations.
    const bookingFilter = {
      paymentStatus: 'paid',
      payoutStatus: { $in: ['scheduled', 'processing', 'completed', 'failed', 'held'] },
    };
    if (role === 'sitter') bookingFilter.sitterId = { $ne: null };
    if (role === 'walker') bookingFilter.walkerId = { $ne: null };
    const bookings = await Booking.find(bookingFilter)
      .sort({ updatedAt: -1 })
      .limit(500)
      .populate('sitterId', 'name')
      .populate('walkerId', 'name')
      .populate('ownerId', 'name email isStaff')
      .lean();
    // 08/12 (Daniel : « je vois pas les payouts, que tout soit plus clair ») — + date du service,
    // payé le, versé le, service, total / commission, compte de test.
    const { isInternalEmail: isInternal0812 } = require('../utils/userCounts');
    const bookingPayouts = bookings.map((b) => ({
      bookingId: String(b._id),
      role: b.walkerId ? 'walker' : 'sitter',
      providerName: (b.walkerId && b.walkerId.name) || (b.sitterId && b.sitterId.name) || '—',
      ownerName: (b.ownerId && b.ownerId.name) || '—',
      ownerInternal: require('../utils/userCounts').isInternalDoc(b.ownerId),
      serviceType: b.serviceType || '',
      serviceDate: b.serviceDay || b.startDate || b.date || null,
      timeSlot: b.timeSlot || '',
      paidAt: b.paidAt || null,
      payoutAt: b.payoutAt || null,
      total: b.pricing && b.pricing.totalPrice != null ? b.pricing.totalPrice : null,
      commission: b.pricing && b.pricing.commission != null ? b.pricing.commission : null,
      net: b.pricing && b.pricing.netPayout != null ? b.pricing.netPayout : null,
      currency: (b.pricing && b.pricing.currency) || 'EUR',
      payoutStatus: b.payoutStatus || '—',
      payoutError: b.payoutError || '',
      scheduledPayoutAt: b.scheduledPayoutAt || null,
      updatedAt: b.updatedAt,
    }));

    // (b) Retraits wallet des prestataires.
    const wdFilter = { type: 'debit_withdrawal' };
    if (role === 'sitter' || role === 'walker') wdFilter.userRole = role;
    const txs = await WalletTransaction.find(wdFilter)
      .sort({ createdAt: -1 })
      .limit(500)
      .lean();
    const nameCache = new Map();
    const bankCache = new Map();
    const withdrawals = [];
    // 21/12 (FLO, Daniel : « que chaque paiement va à la bonne personne ») — rapprochement de chaque retrait avec les
    // réservations qui l'ont financé (lecture seule), pour les 100 plus récents.
    const { withdrawalFunding } = require('../services/walletService');
    let fundedRows = 0;
    for (const t of txs) {
      const key = String(t.userId);
      if (!nameCache.has(key)) {
        try {
          const Model = t.userRole === 'walker' ? Walker : Sitter;
          const u = await Model.findById(t.userId)
            .select('name ibanNumber bankAccount airwallexBeneficiaryCurrency').lean();
          // 09/12 — on met aussi en cache le résumé du compte bancaire
          // (pays, type, devise, 4 derniers chiffres).
          nameCache.set(key, (u && u.name) || '—');
          bankCache.set(key, (u && require('../utils/bankAccount0912').bankSummary(u, { decryptFn: decrypt })) || null);
        } catch (_) { nameCache.set(key, '—'); bankCache.set(key, null); }
      }
      const bk = bankCache.get(key);
      withdrawals.push({
        txId: String(t._id),
        role: t.userRole,
        userName: nameCache.get(key),
        bankCountry: (bk && bk.bankCountry) || '',
        bankAccountTypeLabel: (bk && bk.bankAccountTypeLabel) || '',
        bankAccountMasked: (bk && bk.bankAccountMasked) || '',
        bankAccountCurrency: (bk && bk.bankAccountCurrency) || '',
        amount: t.amount,
        currency: t.currency || 'EUR',
        status: t.status || '—',
        method: t.withdrawalMethod || 'iban',
        airwallexId: t.referenceId || '',
        failureReason: t.failureReason || '',
        // 21/12 (FLO) — attend le règlement Airwallex (pas un échec) + date prévue du virement.
        awaitingSettlement: t.status === 'pending' && t.awaitingSettlement === true,
        expectedSettlementAt: t.expectedSettlementAt || null,
        createdAt: t.createdAt,
        completedAt: t.completedAt || null,
        sources: await (async () => {
          if (fundedRows >= 100) return null;
          fundedRows += 1;
          try {
            const f = await withdrawalFunding(t, { withOwners: true });
            return {
              settled: f.settled,
              uncovered: f.uncovered,
              items: f.sources.map((x) => ({
                bookingId: x.bookingId, ownerName: x.ownerName || '—', part: x.part, currency: x.currency,
                total: x.total, commission: x.commission, net: x.net, paidAt: x.paidAt, settleAt: x.settleAt,
                ownBooking: x.ownBooking,
              })),
            };
          } catch (_) { return null; }
        })(),
      });
    }

    res.json({ role, bookingPayouts, withdrawals });
  } catch (e) {
    logger.error('[admin/provider-payouts]', e);
    res.status(500).json({ error: e.message });
  }
});

// POST /admin/provider-payouts/:bookingId/retry — relance un payout en
// ÉCHEC : repasse payoutStatus à 'scheduled' (updateOne atomique, pas de
// validators — cf. boucle v374) → retraité au prochain tick du scheduler.
router.post('/provider-payouts/:bookingId/retry', requireAdmin, async (req, res) => {
  try {
    const Booking = require('../models/Booking');
    const r = await Booking.updateOne(
      { _id: req.params.bookingId, payoutStatus: 'failed' },
      { $set: { payoutStatus: 'scheduled', payoutError: '', scheduledPayoutAt: new Date() } },
    );
    if (!r.matchedCount) {
      return res.status(409).json({ error: "Ce payout n'est pas en échec (rien à relancer)." });
    }
    res.json({ retried: true });
  } catch (e) {
    logger.error('[admin/provider-payouts/retry]', e);
    res.status(500).json({ error: e.message });
  }
});

// POST /admin/withdrawals/process-now — v23.1.384. Exécute IMMÉDIATEMENT le
// même traitement des retraits que le scheduler (5 min) et renvoie la trace
// pas-à-pas de chaque transaction. Daniel n'a pas accès aux logs Render :
// c'est SON outil de diagnostic quand des retraits semblent figés.
// lastSchedulerRunAt === null ⇒ le scheduler n'a jamais tourné depuis le boot.
router.post('/withdrawals/process-now', requireAdmin, async (req, res) => {
  try {
    const { processPendingWithdrawals } = require('../services/walletService');
    const result = await processPendingWithdrawals('manual');
    res.json(result || { error: 'Aucun résultat retourné.' });
  } catch (e) {
    logger.error('[admin/withdrawals/process-now]', e);
    res.status(500).json({ error: e.message });
  }
});

// GET /admin/company-sweeps — historique COMPLET des retraits société
// (sweeps Airwallex → compte bancaire) pour l'onglet « Mes revenus ».
router.get('/company-sweeps', requireAdmin, async (req, res) => {
  try {
    const CompanySweep = require('../models/CompanySweep');
    // v23.1.386 — statuts rafraîchis depuis Airwallex avant lecture.
    try { await syncInitiatedSweeps(); } catch (_) { /* non bloquant */ }
    const sweeps = await CompanySweep.find({})
      .sort({ createdAt: -1 })
      .limit(500)
      .lean();
    // 21/12/2026 (FLO, Daniel) — vers quel compte chaque retrait est parti (2e compte Bénéfices / aller-retour).
    const PA = require('../services/companyProfitAccount');
    let legacy = null; try { legacy = await PA.legacyBeneficiaryIsPaymentsAccount(); } catch (_) { legacy = null; }
    res.json({
      sweeps: sweeps.map((s) => ({
        destination: PA.sweepDestination(s, { legacy }),
        id: String(s._id),
        date: s.createdAt,
        amount: s.amount,
        requestedAmount: s.requestedAmount,
        currency: s.currency,
        status: s.status,
        payoutId: s.payoutId || '',
        failureReason: s.failureReason || '',
        triggeredBy: s.triggeredBy || 'admin',
      })),
    });
  } catch (e) {
    logger.error('[admin/company-sweeps]', e);
    res.status(500).json({ error: e.message });
  }
});

// ─── v23.1.379 — IBAN walkers (miroir des routes sitters : la page admin
// « Virements IBAN » n'affichait QUE les sitters, les walkers étaient
// invisibles) ──────────────────────────────────────────────────────────────
router.get('/walkers/:id/iban', requireAdmin, async (req, res) => {
  try {
    const Walker = require('../models/Walker');
    const walker = await Walker.findById(req.params.id).select('ibanHolder ibanNumber ibanBic ibanVerified payoutMethod billingMandateAcceptedAt billingMandateVersion bankAccount airwallexBeneficiaryCurrency');
    if (!walker) return res.status(404).json({ error: 'Walker not found.' });
    const iban = decrypt(walker.ibanNumber);
    const masked = iban ? iban.slice(0, 4) + '****' + iban.slice(-4) : '';
    res.json({
      ibanHolder: walker.ibanHolder,
      ibanNumberMasked: masked,
      ibanBic: walker.ibanBic,
      ibanVerified: walker.ibanVerified,
      payoutMethod: walker.payoutMethod,
      // 09/12 — compte bancaire international : pays, type, devise, 4 derniers
      // chiffres (jamais le numéro complet).
      ...(require('../utils/bankAccount0912').bankSummary(walker, { decryptFn: decrypt }) || {}),
      // 616 (FLO) — mandat de facturation (fiche prestataire).
      ...require('../utils/billingMandate').billingMandateView(walker),
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.patch('/walkers/:id/iban/verify', requireAdmin, async (req, res) => {
  try {
    const Walker = require('../models/Walker');
    const walker = await Walker.findByIdAndUpdate(
      req.params.id,
      { ibanVerified: true },
      { new: true },
    ).select('-password');
    if (!walker) return res.status(404).json({ error: 'Walker not found.' });
    res.json({ message: 'IBAN verified.', ibanVerified: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ─── v413 — SIGNALEMENTS : stats par type (Daniel : "savoir lesquels sont
// utilisés / fonctionnent"). Compte tous les MapReport par type (y compris les
// types JAMAIS utilisés, count 0) + dernière utilisation + masqués.
router.get('/reports/stats', requireAdmin, async (req, res) => {
  try {
    const MapReport = require('../models/MapReport');
    const REPORT_TYPES = MapReport.REPORT_TYPES || [];
    const agg = await MapReport.aggregate([
      {
        $group: {
          _id: '$type',
          count: { $sum: 1 },
          last: { $max: '$createdAt' },
          hidden: { $sum: { $cond: ['$hidden', 1, 0] } },
        },
      },
    ]);
    const byType = new Map(agg.map((a) => [a._id, a]));
    const types = (REPORT_TYPES.length ? REPORT_TYPES : [...byType.keys()]).map((t) => {
      const a = byType.get(t);
      return {
        type: t,
        count: a ? a.count : 0,
        hidden: a ? a.hidden : 0,
        last: a ? a.last : null,
      };
    }).sort((x, y) => y.count - x.count);
    const total = types.reduce((s, t) => s + t.count, 0);
    return res.json({ types, total });
  } catch (e) {
    logger.error('[admin/reports/stats]', e);
    return res.status(500).json({ error: 'Erreur.' });
  }
});

// ─── v413 — PAWPOINTS : classement (Daniel : "voir le classement"). Top users
// par pawPoints sur les 3 collections. La gestion des récompenses éditables
// (sans rebuild) suivra avec un modèle Reward dédié.
router.get('/pawpoints/leaderboard', requireAdmin, async (req, res) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 100, 500);
    const proj = 'name email pawPoints pawBadgeColor';
    const [owners, sitters, walkers] = await Promise.all([
      Owner.find({ pawPoints: { $gt: 0 } }).select(proj).sort({ pawPoints: -1 }).limit(limit).lean(),
      Sitter.find({ pawPoints: { $gt: 0 } }).select(proj).sort({ pawPoints: -1 }).limit(limit).lean(),
      Walker.find({ pawPoints: { $gt: 0 } }).select(proj).sort({ pawPoints: -1 }).limit(limit).lean(),
    ]);
    const tag = (arr, role) => (arr || []).map((u) => ({
      id: String(u._id), role, name: u.name || '', email: u.email || '',
      pawPoints: u.pawPoints || 0, badge: u.pawBadgeColor || '',
    }));
    const all = [...tag(owners, 'owner'), ...tag(sitters, 'sitter'), ...tag(walkers, 'walker')]
      .sort((a, b) => b.pawPoints - a.pawPoints)
      .slice(0, limit);
    return res.json({ leaderboard: all, total: all.length });
  } catch (e) {
    logger.error('[admin/pawpoints/leaderboard]', e);
    return res.status(500).json({ error: 'Erreur.' });
  }
});

// 619 (BOB, 19/10) — Daniel : « problème de 10 points de Cam » (PawSpot sans
// points). LECTURE SEULE : journal des points d'UNE personne (3 profils) +
// ses 30 derniers PawSpots avec ce qu'ils ont rapporté. Jamais tout PawSpot
// (437 611 lieux : la route cities/non-canonical a fait tomber le serveur).
// GET /admin/pawpoints/person?userId=<id>&role=owner
router.get('/pawpoints/person', requireAdmin, async (req, res) => {
  try {
    const userId = String(req.query.userId || '');
    if (!/^[a-f0-9]{24}$/i.test(userId)) return res.status(400).json({ error: 'userId requis.' });
    const role = String(req.query.role || 'owner').toLowerCase();
    const Model = role === 'walker' ? Walker : role === 'sitter' ? Sitter : Owner;
    const me = await Model.findById(userId).select('email').lean();
    if (!me) return res.status(404).json({ error: 'Introuvable.' });
    const { personKeyFromEmail } = require('../services/pawPointsActivity607');
    const pk = personKeyFromEmail(me.email) || `id:${userId}`;
    const { personIds } = require('../utils/personScope');
    let ids = [];
    try { ids = await personIds(userId); } catch (_) { /* repli */ }
    if (!ids.length) ids = [userId];
    const PawPointsLog611 = require('../models/PawPointsLog611');
    const PawSpot = require('../models/PawSpot');
    const [logs, spots] = await Promise.all([
      PawPointsLog611.find({ personKey: pk }).sort({ at: -1 }).limit(100).lean(),
      PawSpot.find({ creatorId: { $in: ids } })
        .select('name type createdAt deletedAt hidden pointsAwarded likesCount communityValidated photoUrl')
        .sort({ createdAt: -1 }).limit(30).lean(),
    ]);
    return res.json({
      logs: logs.map((l) => ({ key: l.key, role: l.role, points: l.points, at: l.at })),
      spots: spots.map((s) => ({
        id: String(s._id), name: s.name, type: s.type, createdAt: s.createdAt,
        deleted: !!s.deletedAt, hidden: !!s.hidden, pointsAwarded: s.pointsAwarded || 0,
        likes: s.likesCount || 0, validated: !!s.communityValidated, photo: !!s.photoUrl,
      })),
    });
  } catch (e) {
    logger.error('[admin/pawpoints/person]', e);
    return res.status(500).json({ error: 'Erreur.' });
  }
});

// ─── v414 — PAWPOINTS : gestion des RÉCOMPENSES éditables sans rebuild (Daniel :
// "je peux aussi gérer les offres et récompenses directement de l'admin"). CRUD
// complet sur le modèle PawReward + suivi des échanges (PawRewardRedemption).
const PawReward = require('../models/PawReward');
const PawRewardRedemption = require('../models/PawRewardRedemption');

const REWARD_FIELDS = [
  'title', 'description', 'icon', 'cost', 'kind', 'valueLabel', 'plan',
  'intervalDays', 'boostTier', 'discountPercent', 'discountAmount',
  'sortOrder', 'isActive', 'stock',
];
const pickReward = (body) => {
  const out = {};
  for (const k of REWARD_FIELDS) {
    if (body[k] !== undefined) out[k] = body[k];
  }
  return out;
};

// Liste TOUTES les récompenses (actives + inactives) pour l'admin.
router.get('/pawpoints/rewards', requireAdmin, async (req, res) => {
  try {
    const rewards = await PawReward.find({}).sort({ sortOrder: 1, cost: 1 }).lean();
    return res.json({ rewards, total: rewards.length });
  } catch (e) {
    logger.error('[admin/pawpoints/rewards GET]', e);
    return res.status(500).json({ error: 'Erreur.' });
  }
});

router.post('/pawpoints/rewards', requireAdmin, async (req, res) => {
  try {
    const data = pickReward(req.body || {});
    if (!data.title || String(data.title).trim() === '') {
      return res.status(400).json({ error: 'Titre requis.' });
    }
    if (data.cost === undefined || Number(data.cost) < 0) {
      return res.status(400).json({ error: 'Coût invalide.' });
    }
    const reward = await PawReward.create(data);
    return res.json({ reward });
  } catch (e) {
    logger.error('[admin/pawpoints/rewards POST]', e);
    return res.status(500).json({ error: 'Erreur création.' });
  }
});

router.put('/pawpoints/rewards/:id', requireAdmin, async (req, res) => {
  try {
    const data = pickReward(req.body || {});
    const reward = await PawReward.findByIdAndUpdate(req.params.id, { $set: data }, { new: true });
    if (!reward) return res.status(404).json({ error: 'Récompense introuvable.' });
    return res.json({ reward });
  } catch (e) {
    logger.error('[admin/pawpoints/rewards PUT]', e);
    return res.status(500).json({ error: 'Erreur mise à jour.' });
  }
});

router.delete('/pawpoints/rewards/:id', requireAdmin, async (req, res) => {
  try {
    const r = await PawReward.findByIdAndDelete(req.params.id);
    if (!r) return res.status(404).json({ error: 'Récompense introuvable.' });
    return res.json({ ok: true });
  } catch (e) {
    logger.error('[admin/pawpoints/rewards DELETE]', e);
    return res.status(500).json({ error: 'Erreur suppression.' });
  }
});

// Échanges effectués (qui a échangé quoi) + marquer comme traité.
router.get('/pawpoints/redemptions', requireAdmin, async (req, res) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 200, 1000);
    const redemptions = await PawRewardRedemption.find({})
      .sort({ createdAt: -1 }).limit(limit).lean();
    return res.json({ redemptions, total: redemptions.length });
  } catch (e) {
    logger.error('[admin/pawpoints/redemptions GET]', e);
    return res.status(500).json({ error: 'Erreur.' });
  }
});

router.put('/pawpoints/redemptions/:id', requireAdmin, async (req, res) => {
  try {
    const status = String(req.body?.status || '').toLowerCase();
    if (!['pending', 'fulfilled', 'cancelled'].includes(status)) {
      return res.status(400).json({ error: 'Statut invalide.' });
    }
    const r = await PawRewardRedemption.findByIdAndUpdate(
      req.params.id, { $set: { status } }, { new: true },
    );
    if (!r) return res.status(404).json({ error: 'Échange introuvable.' });
    return res.json({ redemption: r });
  } catch (e) {
    logger.error('[admin/pawpoints/redemptions PUT]', e);
    return res.status(500).json({ error: 'Erreur.' });
  }
});

// ─── 607 (ZOE, 02/10) — AJUSTEMENT PawPoints des COMPTES DE TEST seulement ─
// Demande de Daniel : vérifier toutes les récompenses en production sans
// tricher sur les règles. Fixe le total à vie et/ou le solde dépensable d'un
// compte `+test` (ses 3 profils, même e-mail) ; refusé (403) pour tout autre
// compte. Chaque appel est journalisé (journal PawPointsEvent + logs) avec
// l'avant / après, pour remettre le compte dans son état de départ.
router.post('/pawpoints/test-adjust', requireAdmin, async (req, res) => {
  try {
    const role = String(req.body?.role || '').toLowerCase();
    const userId = String(req.body?.userId || '');
    const set = req.body?.set || {};
    const M = role === 'walker' ? Walker : role === 'sitter' ? Sitter : role === 'owner' ? Owner : null;
    if (!M || !require('mongoose').isValidObjectId(userId)) return res.status(400).json({ error: 'role/userId invalide.' });
    const doc = await M.findById(userId).select('email pawPoints pawPointsSpendable').lean();
    if (!doc) return res.status(404).json({ error: 'Compte introuvable.' });
    const { isPlusTestEmail } = require('../utils/testAccount2809');
    if (!isPlusTestEmail(doc.email)) {
      return res.status(403).json({ error: 'Comptes de test seulement.', code: 'TEST_ACCOUNTS_ONLY' });
    }
    const $set = {};
    for (const k of ['lifetime', 'spendable']) {
      if (set[k] === undefined) continue;
      const n = Math.floor(Number(set[k]));
      if (!Number.isFinite(n) || n < 0 || n > 10000000) return res.status(400).json({ error: `${k} invalide.` });
      $set[k === 'lifetime' ? 'pawPoints' : 'pawPointsSpendable'] = n;
    }
    if (!Object.keys($set).length) return res.status(400).json({ error: 'Rien à changer.' });
    const before = { lifetime: Number(doc.pawPoints) || 0, spendable: Number(doc.pawPointsSpendable ?? doc.pawPoints) || 0 };
    await Promise.all([Owner, Sitter, Walker].map((X) => X.updateMany({ email: doc.email }, { $set })));
    const after = await M.findById(userId).select('pawPoints pawPointsSpendable').lean();
    try {
      const PawPointsEvent = require('../models/PawPointsEvent');
      const crypto = require('crypto');
      await PawPointsEvent.create({
        personKey: `admin:${userId}`, userId, role, key: 'admin_test_adjust', points: 0, credited: 0,
        refId: JSON.stringify({ before, set }), dedupeKey: `admin_test_adjust:${crypto.randomBytes(8).toString('hex')}`,
      });
    } catch (_) { /* journal best-effort */ }
    logger.info(`[admin/pawpoints/test-adjust] ${role}:${userId} ${JSON.stringify(before)} → ${JSON.stringify(set)}`);
    return res.json({ ok: true, before, after: { lifetime: after.pawPoints || 0, spendable: after.pawPointsSpendable || 0 } });
  } catch (e) {
    logger.error('[admin/pawpoints/test-adjust]', e);
    return res.status(500).json({ error: 'Erreur.' });
  }
});

// ─── 607 (ZOE, 02/10) — PAWPOINTS : catalogue UNIQUE + activité ──────────
// Ce que voit l'admin = ce que voient l'app et le site (pawPointsCatalog607).
// Gains d'activité récents (journal PawPointsEvent), captures de peluches
// (modèle PawPlush de PAM, s'il est en ligne), anciennes réductions encore
// valables (migration douce : échangées avant le 607, non utilisées).
router.get('/pawpoints/overview', requireAdmin, async (req, res) => {
  try {
    const pawPointsSvc = require('../services/pawPointsService');
    const catalog = pawPointsSvc.CATALOG607.buildCatalog607(pawPointsSvc.LEVELS);
    const since30 = new Date(Date.now() - 30 * 86400000);
    let events = [];
    let gains30 = [];
    try {
      const PawPointsEvent = require('../models/PawPointsEvent');
      // Ajustements des comptes de test (vérifications) : jamais mêlés aux gains.
      events = await PawPointsEvent.find({ key: { $ne: 'admin_test_adjust' } }).sort({ at: -1 }).limit(100)
        .select('userId role key points credited at').lean();
      gains30 = await PawPointsEvent.aggregate([
        { $match: { at: { $gte: since30 }, key: { $ne: 'admin_test_adjust' } } },
        { $group: { _id: '$key', count: { $sum: 1 }, points: { $sum: '$credited' } } },
        { $sort: { count: -1 } },
      ]);
    } catch (_) { /* journal vide */ }
    let plush = { available: false, recent: [], byDay: [] };
    try {
      const PawPlush = require('../models/PawPlush');
      const recent = await PawPlush.find({ caughtByPerson: { $type: 'string' } })
        .sort({ 'caughtBy.at': -1 }).limit(50)
        .select('type cityLabel day caughtBy').lean();
      const byDay = await PawPlush.aggregate([
        { $match: { caughtByPerson: { $type: 'string' }, 'caughtBy.at': { $gte: since30 } } },
        { $group: { _id: '$day', count: { $sum: 1 } } },
        { $sort: { _id: -1 } },
        { $limit: 30 },
      ]);
      plush = {
        available: true,
        recent: recent.map((r) => ({
          type: r.type, city: r.cityLabel || '', day: r.day,
          userId: r.caughtBy && r.caughtBy.userId, role: r.caughtBy && r.caughtBy.role,
          at: r.caughtBy && r.caughtBy.at,
        })),
        byDay: byDay.map((d) => ({ day: d._id, count: d.count })),
      };
    } catch (_) { /* peluches pas encore en ligne */ }
    const redemptions = await PawRewardRedemption.find({}).sort({ createdAt: -1 }).limit(50)
      .select('rewardKey title cost userName role status createdAt').lean();
    const legacyDiscountsPending = await PawRewardRedemption.countDocuments({
      rewardKey: { $regex: '^sub_disc_' }, status: 'pending',
    });
    return res.json({ catalog, events, gains30, plush, redemptions, legacyDiscountsPending });
  } catch (e) {
    logger.error('[admin/pawpoints/overview]', e);
    return res.status(500).json({ error: 'Erreur.' });
  }
});

// ─── v565 — LOT ADMIN : ANIMAUX + DÉTAIL RÉSERVATION ────────────────────────
// GET /admin/pets?withOwner=1&limit=500&page=1&q=rex&ownerId=…
// Point 31 : le compteur « Animaux » du tableau de bord ouvre cette liste, avec
// l'e-mail du compte propriétaire de chaque animal.
router.get('/pets', requireAdmin, async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page || '1', 10));
    const limit = Math.min(1000, Math.max(1, parseInt(req.query.limit || '200', 10)));
    const withOwner = String(req.query.withOwner || '1') !== '0';
    const filter = {};
    if (req.query.ownerId) filter.ownerId = req.query.ownerId;
    if (req.query.category) filter.category = new RegExp('^' + String(req.query.category).trim(), 'i');
    if (req.query.q) {
      const rx = new RegExp(String(req.query.q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ petName: rx }, { breed: rx }, { category: rx }, { chipNumber: rx }];
    }
    const [pets, total] = await Promise.all([
      Pet.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .select('petName breed category gender dob weight colour avatar chipNumber ownerId createdAt updatedAt')
        .lean(),
      Pet.countDocuments(filter),
    ]);
    let ownerMap = new Map();
    if (withOwner && pets.length) {
      const ownerIds = [...new Set(pets.map((p) => p.ownerId && String(p.ownerId)).filter(Boolean))];
      const owners = await Owner.find({ _id: { $in: ownerIds } }).select('name email country location.city').lean();
      ownerMap = new Map(owners.map((o) => [String(o._id), o]));
    }
    res.json({
      pets: pets.map((p) => {
        const o = ownerMap.get(String(p.ownerId));
        return {
          ...p,
          avatarUrl: (p.avatar && p.avatar.url) || '',
          owner: o ? {
            _id: o._id, name: o.name || '', email: _plainEmail(o.email),
            country: o.country || '', city: (o.location && o.location.city) || '',
          } : null,
          ownerEmail: o ? _plainEmail(o.email) : '',
        };
      }),
      total, page, limit,
    });
  } catch (e) {
    logger.error('[admin/pets]', e);
    res.status(500).json({ error: e.message });
  }
});

// GET /admin/bookings/:id — détail pour la modale admin (point 24, contrat §7) :
// parties (nom + e-mail), animaux, `handover`, `timeline`, preuves photo.
router.get('/bookings/:id', requireAdmin, async (req, res) => {
  try {
    const b = await Booking.findById(req.params.id).lean();
    if (!b) return res.status(404).json({ error: 'Booking not found.' });
    const [o, s, w, pets] = await Promise.all([
      b.ownerId ? Owner.findById(b.ownerId).select('name email mobile country location.city').lean() : null,
      b.sitterId ? Sitter.findById(b.sitterId).select('name email mobile country location.city').lean() : null,
      b.walkerId ? Walker.findById(b.walkerId).select('name email mobile country location.city').lean() : null,
      (b.petIds || []).length ? Pet.find({ _id: { $in: b.petIds } }).select('petName category breed avatar').lean() : [],
    ]);
    const person = (u) => (u ? {
      _id: u._id, name: u.name || '', email: _plainEmail(u.email), mobile: u.mobile || '',
      country: u.country || '', city: (u.location && u.location.city) || '',
    } : null);
    res.json({
      booking: {
        ...b,
        owner: person(o),
        sitter: person(s),
        walker: person(w),
        provider: person(w || s),
        providerRole: b.walkerId ? 'walker' : (b.sitterId ? 'sitter' : null),
        pets: (pets || []).map((p) => ({
          _id: p._id, petName: p.petName || '', category: p.category || '', breed: p.breed || '',
          avatar: (p.avatar && p.avatar.url) || '',
        })),
        handover: b.handover || null,
        timeline: _adminTimeline(b),
      },
    });
  } catch (e) {
    logger.error('[admin/bookings/:id]', e);
    res.status(500).json({ error: e.message });
  }
});

// 09/12 — Daniel : « rajoute-moi dans l'admin l'historique de remise de l'animal, fais un onglet ».
// GET /admin/handovers?days=180&limit=300 : toutes les réservations payées (ou avec une remise commencée),
// la plus récente d'abord, avec les jalons remise / rendu (même chronologie que la modale), les preuves
// (photo, GPS), les essais de code faux, et un état lisible. `test` = compte équipe / test (utils/userCounts).
const _handoverState0912 = (b) => {
  const h = b.handover || {};
  const st = String(b.status || '').toLowerCase();
  const picked = h.pickupProviderAt || (b.pickupProof && b.pickupProof.at) || b.serviceStartedAt;
  const returned = h.returnProviderAt || (b.returnProof && b.returnProof.at) || b.serviceEndedAt;
  const returnOk = h.returnOwnerConfirmedAt || h.returnAutoConfirmedAt || b.ownerConfirmedAt;
  if (st === 'completed') return 'completed';
  if (['cancelled', 'refunded', 'rejected', 'expired'].includes(st)) return picked ? 'cancelled_after_pickup' : 'cancelled';
  if (returned && returnOk) return 'returned_confirmed';
  if (returned) return 'returned_waiting_owner';
  if (picked) return 'with_provider';
  if (h.pickupOverdueAt) return 'pickup_late';
  return 'to_come';
};
router.get('/handovers', requireAdmin, async (req, res) => {
  try {
    const days = Math.min(Math.max(Number(req.query.days) || 180, 1), 730);
    const limit = Math.min(Math.max(Number(req.query.limit) || 300, 1), 1000);
    const since = new Date(Date.now() - days * 24 * 3600 * 1000);
    const bks = await Booking.find({
      $and: [
        { $or: [{ paidAt: { $gte: since } }, { 'handover.pickupProviderAt': { $gte: since } }, { 'pickupProof.at': { $gte: since } }, { serviceStartedAt: { $gte: since } }] },
      ],
    }).sort({ paidAt: -1, createdAt: -1 }).limit(limit)
      .select('ownerId sitterId walkerId petIds status paymentStatus paidAt createdAt updatedAt completedAt startDate endDate timeSlot serviceType '
        + 'handover handoverCodeFails handoverCodeLockedUntil pickupProof returnProof serviceStartedAt serviceEndedAt ownerConfirmedAt pricing.totalPrice pricing.currency totalPrice currency')
      .lean();
    const ids = (k) => [...new Set(bks.map((b) => b[k]).filter(Boolean).map(String))];
    const { isInternalDoc } = require('../utils/userCounts');
    const [owners, sitters, walkers, pets] = await Promise.all([
      Owner.find({ _id: { $in: ids('ownerId') } }).select('name email isStaff').lean(),
      Sitter.find({ _id: { $in: ids('sitterId') } }).select('name email isStaff').lean(),
      Walker.find({ _id: { $in: ids('walkerId') } }).select('name email isStaff').lean(),
      Pet.find({ _id: { $in: [...new Set(bks.flatMap((b) => (b.petIds || []).map(String)))] } }).select('petName').lean(),
    ]);
    const map = (list) => new Map(list.map((u) => [String(u._id), u]));
    const O = map(owners); const S = map(sitters); const W = map(walkers); const P = map(pets);
    const person = (u) => (u ? { _id: u._id, name: u.name || '', email: _plainEmail(u.email), test: isInternalDoc(u, _plainEmail(u.email)) } : null);
    const items = bks.map((b) => {
      const owner = person(O.get(String(b.ownerId)));
      const provider = person(b.walkerId ? W.get(String(b.walkerId)) : S.get(String(b.sitterId)));
      const h = b.handover || {};
      return {
        _id: b._id,
        state: _handoverState0912(b),
        status: b.status || '', paymentStatus: b.paymentStatus || '',
        paidAt: b.paidAt || null, startDate: b.startDate || null, endDate: b.endDate || null, timeSlot: b.timeSlot || '',
        serviceType: typeof b.serviceType === 'string' ? b.serviceType : (b.serviceType && b.serviceType.type) || '',
        amount: (b.pricing && b.pricing.totalPrice) || b.totalPrice || null,
        currency: (b.pricing && b.pricing.currency) || b.currency || 'EUR',
        owner, provider, providerRole: b.walkerId ? 'walker' : (b.sitterId ? 'sitter' : null),
        pets: (b.petIds || []).map((x) => (P.get(String(x)) || {}).petName).filter(Boolean),
        test: !!((owner && owner.test) || (provider && provider.test)),
        timeline: _adminTimeline(b),
        handover: h,
        pickupProof: b.pickupProof && b.pickupProof.url ? { url: b.pickupProof.url, at: b.pickupProof.at } : null,
        returnProof: b.returnProof && b.returnProof.url ? { url: b.returnProof.url, at: b.returnProof.at } : null,
        codeFails: b.handoverCodeFails || 0,
        codeLockedUntil: b.handoverCodeLockedUntil || null,
      };
    });
    const counts = {};
    for (const it of items) if (!it.test) counts[it.state] = (counts[it.state] || 0) + 1;
    res.json({ days, total: items.length, real: items.filter((i) => !i.test).length, counts, items });
  } catch (e) {
    logger.error('[admin/handovers]', e);
    res.status(500).json({ error: e.message });
  }
});

// v567 — Daniel : « si quelqu'un supprime son compte, demander 3 raisons et que
// ça me le dise dans l'admin ». Motifs de départ collectés par la feuille
// « Avant de partir… » de l'app (modèle AccountDeletion — e-mail haché, jamais
// en clair). Renvoie le total, les 30 derniers jours, le décompte par raison et
// la liste triée du plus récent au plus ancien.
router.get('/account-deletions', requireAdmin, async (req, res) => {
  try {
    const {
      AccountDeletion,
      ACCOUNT_DELETION_REASONS,
    } = require('../models/AccountDeletion');
    const limit = Math.min(Math.max(Number(req.query.limit) || 200, 1), 500);
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const [total, last30d, items] = await Promise.all([
      AccountDeletion.countDocuments({}),
      AccountDeletion.countDocuments({ deletedAt: { $gte: since } }),
      AccountDeletion.find({}).sort({ deletedAt: -1 }).limit(limit).lean(),
    ]);

    // Décompte par raison sur TOUT le journal (pas seulement la page affichée).
    const byReason = {};
    for (const id of ACCOUNT_DELETION_REASONS) byReason[id] = 0;
    try {
      const grouped = await AccountDeletion.aggregate([
        { $unwind: '$reasons' },
        { $group: { _id: '$reasons', n: { $sum: 1 } } },
      ]);
      for (const g of grouped || []) {
        if (g && g._id) byReason[g._id] = (byReason[g._id] || 0) + g.n;
      }
    } catch (_) {
      // Repli : agrégat indisponible → on compte sur la page chargée.
      for (const it of items) {
        for (const id of it.reasons || []) byReason[id] = (byReason[id] || 0) + 1;
      }
    }

    // 21/12/2026 (ADA, refonte V4) — désabonnement des e-mails ≠ suppression du compte : compté à part.
    let optOut = null;
    try {
      const [o, s, w] = await Promise.all([Owner, Sitter, Walker].map((M) => M.countDocuments({ marketingOptOut: true })));
      optOut = { owners: o, sitters: s, walkers: w, profiles: o + s + w };
    } catch (_) { optOut = null; }
    res.json({ total, last30d, byReason, items, optOut });
  } catch (e) {
    logger.error('[admin/account-deletions]', e);
    res.status(500).json({ error: e.message });
  }
});

// 2711 (BOB, accord de Daniel « oui fais les 5 points ») — notification DANS L'APP « publie ta demande » aux propriétaires
// vérifiés qui ont l'app et aucune demande en ligne (services/ownerPublishNudge2711). Jamais d'e-mail, une fois par personne.
// GET  /admin/owner-publish-nudge-2711/preview — qui la recevrait (aucun envoi, ne dépend pas de l'interrupteur).
// POST /admin/owner-publish-nudge-2711/send    — corps { confirm: true, limit, countries, minBuild, ownerProfileOnly } (minBuild absent = 648, jamais moins) ; refusé tant que OWNER_PUBLISH_NUDGE_2711 n'est pas « on ».
router.get('/owner-publish-nudge-2711/preview', requireAdmin, async (req, res) => {
  try {
    res.json(await require('../services/ownerPublishNudge2711').preview());
  } catch (e) {
    logger.error('[admin/owner-publish-nudge-2711/preview]', e);
    res.status(500).json({ error: e.message });
  }
});
router.post('/owner-publish-nudge-2711/send', requireAdmin, async (req, res) => {
  try {
    const svc = require('../services/ownerPublishNudge2711');
    if (!req.body || req.body.confirm !== true) return res.status(400).json({ error: 'confirm:true requis', code: 'CONFIRM_REQUIRED' });
    if (!svc.enabled()) return res.status(409).json({ error: 'Interrupteur OWNER_PUBLISH_NUDGE_2711 éteint : rien envoyé.', code: 'NUDGE_OFF', sent: 0 });
    const lim = req.body.limit;
    if (lim !== undefined && lim !== null && svc.strictInt(lim) === null) return res.status(400).json({ error: 'limit doit être un entier ≥ 1 (ou absent) : rien envoyé.', code: 'BAD_LIMIT', sent: 0 });
    const out = await svc.sendAll({ limit: lim, countries: req.body.countries, minBuild: req.body.minBuild, ownerProfileOnly: req.body.ownerProfileOnly });
    if (out.reason === 'bad_filter') return res.status(400).json({ error: `ownerProfileOnly (true / false), countries (liste de codes pays à 2 lettres) ou minBuild (entier ≥ ${svc.MIN_BUILD_FLOOR}) illisible ou trop bas : rien envoyé`, code: 'BAD_FILTER' });
    logger.info(`[admin/owner-publish-nudge-2711/send] ${JSON.stringify(out)}`);
    res.json(out);
  } catch (e) {
    logger.error('[admin/owner-publish-nudge-2711/send]', e);
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
