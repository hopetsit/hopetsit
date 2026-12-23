'use strict';

/**
 * 607 (FLO, 02/10/2026) — GET /admin/kyc-people : LECTURE SEULE.
 *
 *   ?status=all (défaut) | verified | paid_unverified
 *
 * Réponse : { generatedAt, summary, people[] } — 3010 : une ligne par PERSONNE (même e-mail, profils
 * gardien / promeneur / propriétaire regroupés : roles[], rolesVerified{}) vérifiée OU ayant payé (3 €) : nom, rôles, ville,
 * date de vérification, méthode (didit / persona / admin_manual), payé oui/non,
 * date et canal du paiement, blocage éventuel (« session_jamais_creee » = payé
 * il y a plus d'une heure sans session chez le prestataire). Les comptes de
 * test / internes sont marqués `isTest` et exclus du résumé.
 * summary.revenue = revenus KYC par période (allTime, thisMonth, last30d,
 * last7d, today) pour les cartes du tableau de bord.
 *
 * Aucun e-mail, aucun identifiant de paiement ni de session dans la réponse.
 */

const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const Owner = require('../models/Owner');
const Sitter = require('../models/Sitter');
const Walker = require('../models/Walker');
const { isInternalEmail } = require('../utils/userCounts');
const { personRow, summarize, groupByPerson } = require('../utils/kycPeople607');

const router = express.Router();
const requireAdmin = [requireAuth, requireRole('admin')];

const plainEmail = (stored) => {
  try { return require('../utils/encryption').decrypt(stored); } catch (_) { return stored; }
};

const FIELDS = 'name email city location.city coverageCity kycStatus kycPaidAt kycVerifiedAt '
  + 'kycApplicantId kycPaymentIntentId kycPaidAmount kycPaidCurrency identityVerification.status identityVerification.reviewedAt '
  + 'kycProviderStatus kycProviderStatusAt ' // 23/12 — dernier état dit par le prestataire de vérification
  + 'kycConfirmAskedAt kycConfirmedAt'; // 23/12 — confirmation d'un badge donné à la main (utils/kycConfirm2312)

router.get('/', requireAdmin, async (req, res) => {
  try {
    const status = String(req.query.status || 'all');
    if (!['all', 'verified', 'paid_unverified'].includes(status)) {
      return res.status(400).json({ error: "status doit valoir 'all', 'verified' ou 'paid_unverified'." });
    }
    const filter = {
      $or: [
        { kycStatus: 'verified' },
        { 'identityVerification.status': 'verified' },
        { kycPaidAt: { $ne: null } },
      ],
    };
    // 3010 (ADA, Daniel 30/10 15 h) — UNE ligne par PERSONNE (même e-mail), sur les 3 profils : le propriétaire
    // est lu aussi (le serveur recopie l'identité vérifiée entre les profils, boostSync2910). Les e-mails ne
    // sont pas interrogeables (chiffrés, non déterministes) : on lit id + e-mail des 3 collections pour
    // connaître les profils existants de chaque personne, puis on regroupe (utils/kycPeople607.groupByPerson).
    const [sitters, walkers, owners, allO, allS, allW] = await Promise.all([
      Sitter.find(filter).select(FIELDS).lean(),
      Walker.find(filter).select(FIELDS).lean(),
      Owner.find(filter).select(FIELDS).lean(),
      Owner.find({}).select('email').lean(), Sitter.find({}).select('email').lean(), Walker.find({}).select('email').lean(),
    ]);
    await require('../utils/kycAmount667').preload([...sitters, ...walkers]); // 667 — montants des anciens paiements, relus
    // 23/12/2026 (BOB) — comptes payés, pas vérifiés, dont l'état chez le prestataire n'a jamais été gardé (session
    // d'avant le 23/12) : on le lit en direct, pour 8 comptes au plus, sans rien écrire. Échec = état inconnu.
    try {
      const m2312 = require('../utils/kycManual2312');
      const todo = [...sitters, ...walkers].filter((d) => d.kycPaidAt && d.kycStatus !== 'verified'
        && !(d.identityVerification && d.identityVerification.status === 'verified') && d.kycApplicantId && !d.kycProviderStatus).slice(0, 8);
      await Promise.all(todo.map(async (d) => { const r = await m2312.readState(d); if (r.providerStatus) d.kycProviderStatus = r.providerStatus; }));
    } catch (_) { /* la liste s'affiche quand même */ }
    const now = new Date();
    const keyOf = (d) => String(plainEmail(d.email) || '').trim().toLowerCase() || `id:${d._id}`;
    const isInternal = (d) => isInternalEmail(plainEmail(d.email));
    const rolesByKey = new Map();
    const addRole = (docs, role) => docs.forEach((d) => { const k = keyOf(d); if (!rolesByKey.has(k)) rolesByKey.set(k, []); rolesByKey.get(k).push(role); });
    addRole(allS, 'sitter'); addRole(allW, 'walker'); addRole(allO, 'owner');
    const rowOf = (d, role) => ({ ...personRow(d, role, { now, isInternal }), personKey: keyOf(d) });
    const all = groupByPerson([
      ...sitters.map((d) => rowOf(d, 'sitter')),
      ...walkers.map((d) => rowOf(d, 'walker')),
      ...owners.map((d) => rowOf(d, 'owner')),
    ], rolesByKey);
    let people = all;
    if (status === 'verified') people = all.filter((r) => r.verified);
    if (status === 'paid_unverified') people = all.filter((r) => r.paid && !r.verified);
    const ts = (r) => new Date(r.verifiedAt || r.paidAt || 0).getTime();
    people.sort((a, b) => ts(b) - ts(a));
    return res.json({ generatedAt: now, summary: summarize(all, { now }), people });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
});

/**
 * 23/12/2026 (BOB) — GET /admin/kyc-people/state-2312/:id : LECTURE SEULE. Où en est CE profil (gardien ou promeneur)
 * chez le prestataire de vérification, lu en direct, et ce que la validation à la main répondrait aujourd'hui.
 * N'écrit rien, ne renvoie ni nom, ni e-mail, ni identifiant de session.
 */
router.get('/state-2312/:id', requireAdmin, async (req, res) => {
  try {
    const id = String(req.params.id || '');
    if (!/^[a-f0-9]{24}$/i.test(id)) return res.status(400).json({ error: 'Identifiant de profil invalide.' });
    const m = require('../utils/kycManual2312');
    let role = 'sitter';
    let d = await Sitter.findById(id).select(m.FIELDS).lean();
    if (!d) { role = 'walker'; d = await Walker.findById(id).select(m.FIELDS).lean(); }
    if (!d) return res.status(404).json({ error: 'Profil introuvable.' });
    const r = await m.readState(d);
    const iv = d.identityVerification || {};
    const verified = d.kycStatus === 'verified' || iv.status === 'verified';
    return res.json({
      generatedAt: new Date(),
      role,
      kycStatus: d.kycStatus || 'none',
      verified,
      // Badge posé par un administrateur (date de revue présente) alors que le prestataire n'a pas approuvé.
      validatedByHand: verified && !!iv.reviewedAt && r.state !== 'approved',
      state: r.state,
      providerStatus: r.providerStatus,
      source: r.source,
      message: r.state === 'approved' ? 'Didit a approuvé cette vérification.' : m.messageFor(r.state),
      // Ce que « Approuver » répondrait aujourd'hui pour ce profil : un avertissement à confirmer, ou rien.
      wouldWarn: m.enabled() && !verified && !m.isManualUpload(d) && r.state !== 'approved',
    });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
});

/**
 * 23/12/2026 (BOB) — GET /admin/kyc-people/reminder-2312 : LECTURE SEULE. Ce que le rappel « finis ta vérification »
 * (services/kycReminder2312) ferait au prochain passage : qui serait relancé, qui est écarté et pourquoi. N'envoie rien,
 * n'écrit rien. Sert à vérifier en production que le rappel est en ligne.
 */
router.get('/reminder-2312', requireAdmin, async (req, res) => {
  try {
    const r = await require('../services/kycReminder2312').runKycReminders({ dryRun: true });
    return res.json({ generatedAt: new Date(), ...r });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
});

/**
 * 23/12/2026 (BOB, accord de Daniel « Oui, prépare-la ») — CONFIRMATION DES BADGES DONNÉS À LA MAIN (utils/kycConfirm2312).
 *
 * GET  /admin/kyc-people/confirm-2312       : LECTURE SEULE. Une ligne par personne dont le badge porte une revue par un
 *      administrateur : ce qui couvre le badge (rien, pièce déposée, Didit), à inviter ou non et pourquoi, invitée le,
 *      confirmée le. Ni nom ni e-mail.
 * POST /admin/kyc-people/confirm-2312/send  : { dryRun = true, ids = null } — invite à confirmer (notification
 *      `kyc_confirm_2312`, une fois par personne, jamais la nuit chez elle). ESSAI À BLANC tant que `dryRun` n'est pas
 *      explicitement `false`. `ids` = identifiants de profil ; absent = toutes les personnes à inviter.
 *      `includeTest: true` + `ids` : un compte de TEST nommé peut être invité (essai du parcours en vrai).
 * POST /admin/kyc-people/confirm-2312/cancel { ids } : annule une invitation pas encore confirmée.
 * Aucun badge n'est retiré par ces routes.
 */
router.get('/confirm-2312', requireAdmin, async (req, res) => {
  try {
    const c = require('../utils/kycConfirm2312');
    const people = (await c.listPeople()).map(c.publicRow);
    const count = (f) => people.filter(f).length;
    return res.json({
      generatedAt: new Date(),
      enabled: c.enabled(),
      summary: {
        people: people.length,
        toInvite: count((x) => x.eligible),
        invited: count((x) => !!x.askedAt),
        confirmed: count((x) => !!x.confirmedAt),
        coveredByDidit: count((x) => x.covered === 'didit_approuve'),
        test: count((x) => x.isTest),
      },
      people,
    });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
});

router.post('/confirm-2312/send', requireAdmin, async (req, res) => {
  try {
    const b = req.body || {};
    const ids = Array.isArray(b.ids) ? b.ids.map(String).filter((x) => /^[a-f0-9]{24}$/i.test(x)) : null;
    if (Array.isArray(b.ids) && b.ids.length && (!ids || !ids.length)) return res.status(400).json({ error: 'Identifiants de profil invalides.' });
    const r = await require('../utils/kycConfirm2312').invite({ ids, dryRun: b.dryRun !== false, includeTest: b.includeTest === true });
    return res.json({ generatedAt: new Date(), ...r });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
});

// POST /admin/kyc-people/confirm-2312/cancel { ids } — annule l'invitation de personnes NOMMÉES qui n'ont pas encore
// confirmé (leur écran d'identité redevient « Vérifié ✓ »). Aucun badge retiré, rien d'envoyé.
router.post('/confirm-2312/cancel', requireAdmin, async (req, res) => {
  try {
    const raw = Array.isArray((req.body || {}).ids) ? req.body.ids.map(String) : [];
    const ids = raw.filter((x) => /^[a-f0-9]{24}$/i.test(x));
    if (!ids.length) return res.status(400).json({ error: 'Identifiants de profil requis.' });
    const r = await require('../utils/kycConfirm2312').cancel({ ids });
    return res.json({ generatedAt: new Date(), ...r });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
});

module.exports = router;
