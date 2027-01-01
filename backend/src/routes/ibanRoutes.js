/**
 * IBAN Payout Routes.
 *
 * Session v18.1 changes (summary):
 *   - Removed the manual-admin verification step. When the IBAN passes the
 *     mod97 checksum validation (validateIBAN), it is persisted with
 *     ibanVerified=true immediately. Format-valid IBANs are trustworthy
 *     enough for an MVP; the first actual Stripe transfer will reject
 *     structurally-broken IBANs anyway.
 *   - Added walker support to every endpoint: sitter and walker hit the
 *     same URLs, the backend routes to the right collection based on
 *     req.user.role (sitter / walker). Previously walker got a 403 and
 *     had no way to configure a payout method.
 */
const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const Sitter = require('../models/Sitter');
const Walker = require('../models/Walker');
const { validateIBAN, cleanIban } = require('../utils/ibanValidator');
const { encrypt, decrypt } = require('../utils/encryption');
const airwallex = require('../services/airwallexService');
const logger = require('../utils/logger');
const bank = require('../utils/bankAccount0912');
// 676 (ZOE, A2) — le compte bancaire ne se recopie qu'entre profils de la même PERSONNE, plus de la même adresse seulement.
const { allowedByEmail676 } = require('../utils/conversationIdentity599');

const router = express.Router();

// Pick the right collection for the authenticated provider.
const getProviderModel = (role) => (role === 'walker' ? Walker : Sitter);

const requireProviderRole = requireRole('sitter', 'walker');

// 661 (FLO, contrôle ZOE) — garde « versement en cours » sur les ANCIENNES routes de l'app 660.
// Un retrait IBAN en attente ou en traitement part vers le compte par défaut : tant qu'il est en cours, ce
// compte ne peut être ni supprimé (DELETE /iban) ni remplacé (PUT /iban). Même règle et même réponse que
// les nouvelles routes /bank-accounts (utils/bankAccounts661.js : 409 PAYOUT_IN_PROGRESS), pour la personne
// entière (profil gardien + profil promeneur, même e-mail). Vaut que MULTI_IBAN_661 soit allumé ou non.
async function payoutInProgressFor661(role, doc) {
  const { payoutInProgress } = require('../utils/bankAccounts661');
  const ids = [doc._id];
  if (doc.email) {
    const Other = role === 'walker' ? Sitter : Walker;
    const sib = await Other.findOne({ email: doc.email }).select('_id').lean();
    const allowed = sib ? await allowedByEmail676(doc) : null; // 676
    if (sib && (!allowed || allowed.has(String(sib._id)))) ids.push(sib._id);
  }
  return payoutInProgress(ids);
}
const PAYOUT_IN_PROGRESS_661 = { error: 'PAYOUT_IN_PROGRESS', code: 'PAYOUT_IN_PROGRESS' };

// ─── 09/12 — comptes bancaires internationaux ───────────────────────────────
// Daniel : « vérifie que l'ajout d'IBAN étranger est compatible : USA, Corée,
// Japon, Pologne, Suisse, etc. ». Avant : IBAN seul (mod 97) → un compte US /
// KR / JP était refusé, et le bénéficiaire Airwallex était toujours en EUR.
// Désormais : IBAN (UE, CH, GB, PL, NO…) OU compte local selon le pays de la
// banque (utils/bankAccount0912.js), bénéficiaire créé dans la devise du
// compte. Les anciennes apps (ibanHolder / ibanNumber / ibanBic) marchent
// toujours : leur IBAN suit exactement le même chemin.

const PROVIDER_FIELDS =
  'email name address postalCode city country countryCode currency walkRates location '
  + 'walletBalance walletCurrency airwallexBeneficiaryId airwallexBeneficiaryCurrency '
  + 'ibanHolder ibanNumber ibanBic ibanVerified payoutMethod bankAccount';

/**
 * Devise « naturelle » des virements d'un prestataire : celle de son
 * portefeuille dès qu'il a été crédité, sinon celle de son profil (déduite du
 * pays / de l'indicatif si elle est restée sur EUR par défaut).
 */
function providerPayoutCurrency(doc) {
  if (!doc) return 'EUR';
  const w = String(doc.walletCurrency || '').toUpperCase();
  if (w && (Number(doc.walletBalance || 0) > 0 || w !== 'EUR')) return w;
  try {
    const { resolveCurrency } = require('../utils/applicationCurrency1610');
    return resolveCurrency(doc).currency || 'EUR';
  } catch (_) {
    return w || 'EUR';
  }
}

/** Pays de banque proposé par défaut : compte déjà enregistré, sinon pays du profil. */
function defaultBankCountry(doc) {
  const ba = doc && doc.bankAccount;
  if (ba && ba.country) return ba.country;
  if (doc && doc.ibanNumber) {
    try {
      const plain = decrypt(doc.ibanNumber);
      if (plain) return plain.slice(0, 2).toUpperCase();
    } catch (_) { /* illisible */ }
  }
  const c = String((doc && doc.country) || '').trim().toUpperCase();
  if (/^[A-Z]{2}$/.test(c)) return c === 'UK' ? 'GB' : c;
  const byCurrency = { USD: 'US', GBP: 'GB', CHF: 'CH', KRW: 'KR', JPY: 'JP' };
  return byCurrency[providerPayoutCurrency(doc)] || 'FR';
}

// ─── GET /iban/bank-fields?country=XX (sitter + walker) ──────────────────────
// Champs à demander pour le pays de la banque (table fixe + repli IBAN), liste
// des pays pris en charge, pays et devise par défaut, adresse pré-remplie.
router.get('/iban/bank-fields', requireAuth, requireProviderRole, async (req, res) => {
  try {
    const Model = getProviderModel(req.user.role);
    const provider = await Model.findById(req.user.id).select(PROVIDER_FIELDS).lean();
    if (!provider) return res.status(404).json({ error: 'Provider not found.' });
    const walletCurrency = providerPayoutCurrency(provider);
    const defaultCountry = defaultBankCountry(provider);
    const asked = String(req.query.country || '').trim().toUpperCase();
    const country = /^[A-Z]{2}$/.test(asked) ? asked : defaultCountry;
    const ba = provider.bankAccount || {};
    res.json({
      ...bank.bankFieldsFor(country, { walletCurrency }),
      countries: bank.SUPPORTED_COUNTRIES,
      defaultCountry,
      walletCurrency,
      prefill: {
        street: ba.street || provider.address || '',
        city: ba.city || (provider.location && provider.location.city) || provider.city || '',
        state: ba.state || '',
        postcode: ba.postcode || provider.postalCode || '',
      },
    });
  } catch (e) {
    logger.error('[iban.bank-fields]', e);
    res.status(500).json({ error: e.message });
  }
});

// ─── Save / Update the bank account (sitter + walker) ───────────────────────
router.put('/iban', requireAuth, requireProviderRole, async (req, res) => {
  try {
    const Model = getProviderModel(req.user.role);
    const current = await Model.findById(req.user.id).select(PROVIDER_FIELDS);
    if (!current) return res.status(404).json({ error: 'Provider not found.' });

    const legacyClient = !req.body || !req.body.bankCountry;
    const holderRaw = (req.body && (req.body.accountHolder || req.body.ibanHolder)) || '';
    if (!String(holderRaw).trim()) {
      return res.status(400).json({
        error: 'Account holder name is required.',
        code: 'BANK_ACCOUNT_INVALID',
        errors: { accountHolder: 'holder_required' },
      });
    }

    const walletCurrency = providerPayoutCurrency(current);
    const { ok, errors, account } = bank.validateBankAccount(req.body || {}, { walletCurrency });
    // 661 — remplacer le compte vers lequel un versement est en cours : refusé (409), comme /bank-accounts.
    if (ok && bank.hasBankAccount(current) && await payoutInProgressFor661(req.user.role, current)) {
      return res.status(409).json(PAYOUT_IN_PROGRESS_661);
    }
    if (!ok) {
      // Ancien format de réponse conservé pour les anciennes apps (reason / country).
      let reason;
      let country;
      const rawIban = req.body && (req.body.iban || req.body.ibanNumber);
      if (rawIban) {
        const r = validateIBAN(rawIban);
        reason = r.reason;
        country = r.country;
      }
      return res.status(400).json({
        error: legacyClient || errors.iban ? 'Invalid IBAN.' : 'Invalid bank account.',
        code: 'BANK_ACCOUNT_INVALID',
        errors,
        ...(reason ? { reason } : {}),
        ...(country ? { country } : {}),
      });
    }

    const isIban = account.type === 'iban';
    const addr = account.address || {};
    const ibanUpdate = {
      ibanHolder: account.holder,
      ibanNumber: isIban ? encrypt(account.iban) : '',
      ibanBic: isIban ? account.bic : '',
      // Session v18.1 — auto-verify on mod97 pass instead of waiting for an
      // admin. 09/12 — idem pour un compte local validé (ABA avec clé de
      // contrôle, longueurs officielles) : Airwallex refuse de toute façon un
      // compte incohérent à la création du bénéficiaire.
      ibanVerified: true,
      payoutMethod: 'iban',
      bankAccount: {
        country: account.country,
        type: account.type,
        currency: account.currency,
        // IBAN : la valeur chiffrée reste dans `ibanNumber` (une seule copie).
        numberEnc: isIban ? '' : encrypt(account.accountNumber),
        last4: bank.last4(isIban ? account.iban : account.accountNumber),
        routing1Type: account.routing1Type,
        routing1: account.routing1,
        routing2Type: account.routing2Type,
        routing2: account.routing2,
        category: account.category,
        street: addr.street || '',
        city: addr.city || '',
        state: addr.state || '',
        postcode: addr.postcode || '',
        updatedAt: new Date(),
      },
    };

    const provider = await Model.findByIdAndUpdate(req.user.id, ibanUpdate, {
      new: true,
    }).select('-password');

    if (!provider) return res.status(404).json({ error: 'Provider not found.' });

    // v21 — When PAYMENT_PROVIDER=airwallex, lazy-create (or refresh) the
    // Airwallex Beneficiary tied to this account so we can later trigger
    // automatic payouts.
    // v23.1 part 42 — on AWAIT la création du beneficiary AVANT de répondre
    // 200 ; si Airwallex refuse, on renvoie beneficiarySynced=false.
    // 09/12 — bénéficiaire dans la DEVISE DU COMPTE (USD, KRW, JPY, CHF, PLN…)
    // et non plus toujours en EUR ; bank_details selon le pays (ABA, code
    // banque, agence, sort code…) ; adresse avec État pour les USA / le Canada.
    const PAYMENT_PROVIDER = (process.env.PAYMENT_PROVIDER || 'airwallex').toLowerCase();
    let beneficiarySynced = false;
    let beneficiaryError = null;
    let beneficiaryId = '';
    if (PAYMENT_PROVIDER === 'airwallex') {
      try {
        if (provider.airwallexBeneficiaryId) {
          try { await airwallex.deleteBeneficiary(provider.airwallexBeneficiaryId); }
          catch (_) { /* tolerate 404 (already gone) */ }
        }
        const ben = await airwallex.createBeneficiary({
          providerId: provider._id.toString(),
          holderName: account.holder,
          bankDetails: bank.toAirwallexBankDetails(account),
          currency: account.currency,
          // v23.1.380 — adresse (Airwallex exige beneficiary.address) : celle
          // saisie dans l'écran du compte, sinon celle du profil.
          addressLine: addr.street || provider.address || '',
          addressCity: addr.city || (provider.location && provider.location.city) || '',
          addressCountryCode: addr.countryCode || account.country,
          postalCode: addr.postcode || provider.postalCode || '',
          addressState: addr.state || '',
          addressCoordinates: provider.location && provider.location.coordinates,
          residenceCountry: addr.postcode ? '' : provider.country,
        });
        if (ben && ben.id) {
          beneficiaryId = ben.id;
          await Model.findByIdAndUpdate(provider._id, {
            airwallexBeneficiaryId: ben.id,
            airwallexBeneficiaryCurrency: account.currency,
          });
          beneficiarySynced = true;
          logger.info(
            `[iban] airwallex beneficiary ${ben.id} created/updated for `
            + `${req.user.role} ${provider._id} (${account.country} ${account.type} ${account.currency})`,
          );
        } else {
          beneficiaryError = 'Airwallex beneficiary creation returned no id';
          logger.warn(`[iban] ${beneficiaryError}`);
        }
      } catch (awxErr) {
        beneficiaryError = awxErr?.message || String(awxErr);
        logger.error('[iban] failed to sync Airwallex beneficiary', beneficiaryError);
      }
      if (!beneficiarySynced) {
        // L'ancien bénéficiaire vient d'être supprimé (ou pointe vers l'ancien
        // compte) : on l'oublie, le premier retrait le recréera (auto-réparation
        // de walletService.processPendingWithdrawals).
        await Model.findByIdAndUpdate(provider._id, {
          airwallexBeneficiaryId: '',
          airwallexBeneficiaryCurrency: '',
        });
      }
    }

    // v18.9.8 — le compte enregistré côté sitter est aussi celui du walker (et
    // inversement) pour la MÊME personne. 09/12 — on propage aussi le
    // bénéficiaire Airwallex : avant, le profil frère gardait l'ANCIEN
    // bénéficiaire et un retrait de ce profil partait vers l'ancien compte.
    try {
      const { syncSharedFields } = require('../utils/userSyncService');
      await syncSharedFields({
        email: provider.email,
        update: {
          ...ibanUpdate,
          airwallexBeneficiaryId: beneficiaryId,
          airwallexBeneficiaryCurrency: beneficiaryId ? account.currency : '',
        },
        excludeRole: req.user.role,
        onlyIds: await allowedByEmail676(provider),
      });
    } catch (syncErr) {
      // Non-bloquant.
    }

    const summary = bank.bankSummary(
      { bankAccount: ibanUpdate.bankAccount },
    );
    res.json({
      message: 'Bank account saved and verified. Your future payouts will be sent there.',
      payoutMethod: 'iban',
      ibanHolder: account.holder,
      // Masque : IBAN = « FR76****1234 » comme avant (anciennes apps) ; compte
      // local = 4 derniers chiffres seulement.
      ibanNumberMasked: isIban
        ? account.iban.slice(0, 4) + '****' + account.iban.slice(-4)
        : summary.bankAccountMasked,
      ibanVerified: true,
      ...summary,
      beneficiarySynced,
      beneficiaryError,
    });
  } catch (e) {
    logger.error('[iban.put]', e);
    res.status(500).json({ error: e.message });
  }
});

// ─── Delete own bank account (sitter + walker) ──────────────────────────────
//
// v23.1 part 44 — suppression : on efface IBAN + titulaire + BIC, on retire
// ibanVerified, payoutMethod=iban, et on détache le bénéficiaire Airwallex.
// 09/12 — efface aussi le compte international (`bankAccount`, devise du
// bénéficiaire) et propage l'effacement au profil frère (même personne, même
// compte) : sinon le profil frère pouvait encore être payé sur ce compte.
router.delete('/iban', requireAuth, requireProviderRole, async (req, res) => {
  try {
    const Model = getProviderModel(req.user.role);
    const provider = await Model.findById(req.user.id)
      .select('airwallexBeneficiaryId payoutMethod email');
    if (!provider) return res.status(404).json({ error: 'Provider not found.' });
    // 661 — supprimer le compte d'un versement en cours : refusé (avant : 200, compte effacé en plein virement).
    if (await payoutInProgressFor661(req.user.role, provider)) {
      return res.status(409).json(PAYOUT_IN_PROGRESS_661);
    }

    if (provider.airwallexBeneficiaryId) {
      try {
        await airwallex.deleteBeneficiary(provider.airwallexBeneficiaryId);
      } catch (e) {
        logger.warn(
          `[iban.delete] Airwallex beneficiary detach failed (${provider.airwallexBeneficiaryId}): ${e.message}`,
        );
      }
    }

    const cleared = {
      ibanHolder: '',
      ibanNumber: '',
      ibanBic: '',
      ibanVerified: false,
      airwallexBeneficiaryId: '',
      airwallexBeneficiaryCurrency: '',
      bankAccount: null,
    };
    const update = { $set: { ...cleared } };
    // Don't leave payoutMethod=iban dangling — fall back to paypal so the
    // scheduler doesn't try to release funds to a deleted account.
    if (provider.payoutMethod === 'iban') {
      update.$set.payoutMethod = 'paypal';
    }
    await Model.updateOne({ _id: req.user.id }, update);
    try {
      const { syncSharedFields } = require('../utils/userSyncService');
      await syncSharedFields({ email: provider.email, update: cleared, excludeRole: req.user.role, onlyIds: await allowedByEmail676(provider) });
    } catch (_) { /* non bloquant */ }
    res.json({ message: 'IBAN deleted.' });
  } catch (e) {
    logger.error('[iban.delete]', e);
    res.status(500).json({ error: e.message });
  }
});

// ─── Get own bank account info (masked) (sitter + walker) ───────────────────
router.get('/iban', requireAuth, requireProviderRole, async (req, res) => {
  try {
    const Model = getProviderModel(req.user.role);
    const provider = await Model.findById(req.user.id)
      .select('ibanHolder ibanNumber ibanBic ibanVerified payoutMethod bankAccount airwallexBeneficiaryCurrency');
    if (!provider) return res.status(404).json({ error: 'Provider not found.' });

    const iban = decrypt(provider.ibanNumber);
    const summary = bank.bankSummary(provider, { decryptFn: decrypt });
    const masked = iban
      ? iban.slice(0, 4) + '****' + iban.slice(-4)
      : (summary && summary.bankAccountMasked) || '';
    const ba = provider.bankAccount || null;

    res.json({
      ibanHolder: provider.ibanHolder,
      ibanNumberMasked: masked,
      ibanBic: provider.ibanBic,
      ibanVerified: provider.ibanVerified,
      payoutMethod: provider.payoutMethod || 'stripe',
      // 09/12 — compte international (jamais le numéro : 4 derniers chiffres).
      bankCountry: (summary && summary.bankCountry) || '',
      bankAccountType: (summary && summary.bankAccountType) || '',
      bankAccountCurrency: (summary && summary.bankAccountCurrency) || '',
      bankAccountMasked: (summary && summary.bankAccountMasked) || '',
      usesIban: summary ? summary.usesIban : true,
      accountCategory: (ba && ba.category) || '',
      payoutAddress: ba
        ? { street: ba.street || '', city: ba.city || '', state: ba.state || '', postcode: ba.postcode || '' }
        : null,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ─── Set payout method preference (sitter + walker) ──────────────────────────
router.patch('/payout-method', requireAuth, requireProviderRole, async (req, res) => {
  try {
    const { payoutMethod } = req.body;
    if (!['stripe', 'paypal', 'iban'].includes(payoutMethod)) {
      return res.status(400).json({ error: 'payoutMethod must be stripe, paypal, or iban.' });
    }
    const Model = getProviderModel(req.user.role);
    const provider = await Model.findById(req.user.id)
      .select('ibanNumber ibanVerified paypalEmail bankAccount');
    if (!provider) return res.status(404).json({ error: 'Provider not found.' });

    // Guard: can't switch to iban if not set. ibanVerified is now auto-set on
    // save (see PUT /iban) so we only need the presence check.
    // 09/12 — un compte local (US, KR, JP…) compte aussi.
    if (payoutMethod === 'iban' && !bank.hasBankAccount(provider)) {
      return res.status(400).json({
        error: 'Please save your IBAN first.',
      });
    }
    if (payoutMethod === 'paypal' && !provider.paypalEmail) {
      return res.status(400).json({
        error: 'Please save your PayPal email first.',
      });
    }

    await Model.findByIdAndUpdate(req.user.id, { payoutMethod });
    res.json({ message: 'Payout method updated.', payoutMethod });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
