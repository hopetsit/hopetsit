'use strict';

/**
 * 23/12/2026 (BOB, accord écrit de Daniel : « Oui, prépare-la ») — CONFIRMATION D'UN BADGE « IDENTITÉ VÉRIFIÉE » DONNÉ À LA MAIN.
 *
 * Relevé du 23/12 : sur 37 personnes « identité vérifiée », 19 vrais comptes portent un badge posé à la main dans l'admin
 * sans aucun contrôle (aucune pièce déposée, pas d'approbation de Didit) : la liste « À valider » montrait des comptes qui
 * attendaient simplement de faire leur vérification. Décision de Daniel : leur demander la vraie vérification, offerte.
 *
 * Comment, SANS build et SANS retirer le badge à personne :
 *   · la personne est « invitée » (kycConfirmAskedAt) et reçoit la notification `kyc_confirm_2312` ;
 *   · son badge public ne change pas (kycStatus reste « verified » en base) ;
 *   · pour elle seule, l'écran d'identité de l'app (GET /kyc/status) répond « pending_verification » : l'app 675 affiche
 *     alors « Lancer la vérification Didit » ; POST /kyc/start lui ouvre une session offerte ;
 *   · quand Didit répond « Approved » sur cette session (webhook, ou relecture au retour dans l'app), le badge est
 *     CONFIRMÉ (kycConfirmedAt) et l'écran redevient « Vérifié ✓ » ;
 *   · un refus de Didit ne retire RIEN (le serveur ignore déjà un refus pour un compte vérifié) : l'écran propose de
 *     relancer. Ce qu'on fait de ceux qui ne confirment pas reste une décision de Daniel.
 *
 * Rien ne part tout seul : l'invitation est envoyée par une route d'administration, essai à blanc par défaut.
 * KYC_CONFIRM_2312=off → l'écran et le lancement se comportent comme avant (les dates déjà posées ne sont pas effacées).
 */
const logger = require('./logger');
const didit = require('../services/diditService');

const NOTIF_TYPE = 'kyc_confirm_2312';
const enabled = () => !/^(off|0|false|no)$/i.test(String(process.env.KYC_CONFIRM_2312 || '').trim());
const isVerified = (d) => !!d && (d.kycStatus === 'verified' || !!(d.identityVerification && d.identityVerification.status === 'verified'));
const sessionOf = (d) => {
  const id = String((d && d.kycApplicantId) || '');
  return id && !id.startsWith('inq_') ? id : '';
};
const last6 = (id) => String(id || '').slice(-6);

/**
 * La personne a été invitée à confirmer son badge et Didit ne l'a pas encore confirmé. Définition STRICTE : le compte
 * est « verified » en base (kycStatus). Un vieux compte dont seule l'ancienne fiche dit « vérifié » n'entre pas ici :
 * son écran et son parcours restent ceux d'aujourd'hui (et il n'est pas invité, voir listPeople).
 */
const inCampaign = (d) => enabled() && !!d && !!d.kycConfirmAskedAt && !d.kycConfirmedAt && d.kycStatus === 'verified';

/**
 * Ce que l'écran d'identité doit montrer à une personne invitée : « pending_verification » (bouton « Lancer la
 * vérification »), ou « rejected » (bouton « Relancer ») quand Didit a refusé sa dernière tentative.
 */
function screenStatus(d) {
  return sessionOf(d) && didit.stateOf(d.kycProviderStatus) === 'declined' ? 'rejected' : 'pending_verification';
}

/** Marque le badge confirmé (une seule fois), sur ce profil et sur l'autre profil de prestataire de la même personne. */
async function markConfirmed({ Model, user, role, now = new Date(), notify } = {}) {
  const claim = await Model.updateOne(
    { _id: user._id, kycConfirmAskedAt: { $ne: null }, kycConfirmedAt: null },
    { $set: { kycConfirmedAt: now } },
  );
  if (!claim || !(claim.modifiedCount || claim.nModified)) return false;
  try {
    const Other = role === 'sitter' ? require('../models/Walker') : require('../models/Sitter');
    const only = user.email ? await require('./conversationIdentity599').allowedByEmail676(user) : null; // 677
    if (user.email) await Other.updateMany({ email: user.email, ...(only ? { _id: { $in: [...only] } } : {}), kycConfirmAskedAt: { $ne: null }, kycConfirmedAt: null }, { $set: { kycConfirmedAt: now } });
  } catch (e) {
    logger.warn(`[kycConfirm2312] autre profil non marqué (${(e && e.message) || e})`);
  }
  logger.info(`[kycConfirm2312] badge CONFIRMÉ par Didit pour ${role} …${last6(user._id)}`);
  try {
    const send = notify || require('../services/notificationSender').sendNotification;
    Promise.resolve(send({
      userId: String(user._id), role, type: 'kyc_verified', data: { kycStatus: 'verified', confirm2312: true }, actor: { role: 'system', id: null },
    })).catch(() => {});
  } catch (_) { /* jamais bloquant */ }
  return true;
}

/**
 * Didit vient de dire quelque chose sur une session : si la personne est invitée, que c'est SA session en cours et que
 * Didit approuve, le badge est confirmé. Tout autre état ne change rien. @returns {Promise<boolean>} confirmé à l'instant
 */
async function onProviderStatus({ Model, user, role, sessionId, diditStatus, now, notify } = {}) {
  try {
    if (!inCampaign(user)) return false;
    if (!sessionId || sessionOf(user) !== String(sessionId)) return false;
    if (didit.stateOf(diditStatus) !== 'approved') return false;
    return await markConfirmed({ Model, user, role, now, notify });
  } catch (e) {
    logger.warn(`[kycConfirm2312] confirmation non enregistrée (${(e && e.message) || e})`);
    return false;
  }
}

// ─────────────────────────── administration : qui inviter, et l'envoi ───────────────────────────

const FIELDS = 'name email status appLocale language currency location country countryCode kycStatus kycPaidAt kycPaymentIntentId '
  + 'kycApplicantId kycProviderStatus kycProviderStatusAt identityVerification kycConfirmAskedAt kycConfirmedAt fcmTokens';

const plainEmail = (stored) => {
  let e = stored;
  try { e = require('./encryption').decrypt(stored); } catch (_) { /* illisible */ }
  return typeof e === 'string' ? e.trim().toLowerCase() : '';
};
const isTestOrStaff = (mail) => {
  if (!mail) return false;
  try { if (require('./testAccount2809').TEST_EMAIL_RE.test(mail)) return true; } catch (_) { /* pas de règle */ }
  try { return !!require('./userCounts').isInternalEmail(mail); } catch (_) { return false; }
};

/**
 * Les personnes dont le badge porte une revue par un administrateur, une ligne par PERSONNE (même e-mail), avec ce qui
 * couvre le badge et si elle est à inviter. Lecture seule (Didit lu en direct pour les profils qui ont une session).
 */
async function listPeople({ models, readState, live = true } = {}) {
  const M = models || { sitter: require('../models/Sitter'), walker: require('../models/Walker') };
  const read = readState || require('./kycManual2312').readState;
  const byPerson = new Map();
  for (const role of ['sitter', 'walker']) {
    const docs = await M[role].find({
      $or: [{ kycStatus: 'verified' }, { 'identityVerification.status': 'verified' }],
      'identityVerification.reviewedAt': { $ne: null },
    }).select(FIELDS).lean();
    for (const d of docs) {
      const mail = plainEmail(d.email);
      const key = mail || `id:${d._id}`;
      if (!byPerson.has(key)) byPerson.set(key, { mail, profiles: [] });
      byPerson.get(key).profiles.push({ role, d });
    }
  }
  const people = [];
  for (const { mail, profiles } of byPerson.values()) {
    const states = [];
    for (const p of profiles) {
      if (!sessionOf(p.d)) continue;
      // eslint-disable-next-line no-await-in-loop
      const r = await read(p.d, { live });
      states.push(r.state);
    }
    const iv = (p) => p.d.identityVerification || {};
    const hasDocument = profiles.some((p) => !!iv(p).documentUrl);
    const approved = states.includes('approved');
    const confirmedAt = profiles.map((p) => p.d.kycConfirmedAt).filter(Boolean).sort()[0] || null;
    const askedAt = profiles.map((p) => p.d.kycConfirmAskedAt).filter(Boolean).sort()[0] || null;
    const isTest = isTestOrStaff(mail);
    const blocked = profiles.every((p) => p.d.status === 'suspended' || p.d.status === 'banned');
    let covered = 'rien';
    if (approved) covered = 'didit_approuve';
    else if (hasDocument) covered = 'piece_deposee';
    else if (states.length) covered = `didit_${[...new Set(states)].sort().join('+')}`;
    let reason = 'a_inviter';
    if (isTest) reason = 'compte_de_test';
    else if (approved || confirmedAt) reason = 'deja_couvert_par_didit';
    else if (hasDocument) reason = 'piece_deposee';
    else if (blocked) reason = 'compte_suspendu';
    else if (profiles.some((p) => p.d.kycStatus !== 'verified')) reason = 'etat_a_regarder'; // fiche « vérifié » mais compte pas « verified » : pas d'invitation automatique
    else if (askedAt) reason = 'deja_invitee';
    const target = profiles.find((p) => p.role === 'sitter' && p.d.status !== 'suspended' && p.d.status !== 'banned')
      || profiles.find((p) => p.d.status !== 'suspended' && p.d.status !== 'banned') || profiles[0];
    people.push({
      id: String(target.d._id),
      role: target.role,
      roles: profiles.map((p) => p.role),
      profileIds: profiles.map((p) => String(p.d._id)),
      reviewedAt: profiles.map((p) => iv(p).reviewedAt).filter(Boolean).sort()[0] || null,
      paid: profiles.some((p) => !!p.d.kycPaidAt),
      covered,
      providerStates: [...new Set(states)],
      eligible: reason === 'a_inviter',
      reason,
      askedAt,
      confirmedAt,
      locale: String(target.d.appLocale || target.d.language || '').slice(0, 5),
      hasDevice: profiles.some((p) => Array.isArray(p.d.fcmTokens) && p.d.fcmTokens.length > 0),
      isTest,
      _target: target, _profiles: profiles, // internes : retirés avant de répondre
    });
  }
  people.sort((a, b) => String(a.reviewedAt || '').localeCompare(String(b.reviewedAt || '')));
  return people;
}
const publicRow = (p) => { const { _target, _profiles, ...rest } = p; return rest; };

/**
 * Invite les personnes à confirmer leur badge. ESSAI À BLANC par défaut (rien n'est écrit ni envoyé).
 * @param {{ids?: string[]|null, dryRun?: boolean, includeTest?: boolean, now?: Date, models?, send?, readState?}} o
 *   ids = identifiants de profil ; null = toutes les personnes à inviter. includeTest : un compte de TEST peut être invité,
 *   seulement s'il est nommé dans `ids` (essai du parcours en vrai, jamais par l'envoi général).
 */
async function invite({ ids = null, dryRun = true, includeTest = false, now = new Date(), models, send, readState, live = true } = {}) {
  const out = { enabled: enabled(), dryRun: !!dryRun, invited: 0, would: 0, skipped: { not_eligible: 0, night: 0, taken: 0, error: 0 }, people: [] };
  if (!out.enabled) return out;
  const M = models || { sitter: require('../models/Sitter'), walker: require('../models/Walker') };
  const notify = send || require('../services/notificationSender').sendNotification;
  const wanted = Array.isArray(ids) && ids.length ? new Set(ids.map(String)) : null;
  const people = await listPeople({ models: M, readState, live });
  let zoneOf = () => 'EUR'; let isNight = () => false;
  try { zoneOf = require('../services/kycReminder2312').zoneOf; isNight = require('../services/paymentReminder2910').isNight; } catch (_) { /* pas d'heure locale */ }
  for (const p of people) {
    if (wanted && !p.profileIds.some((id) => wanted.has(id))) continue;
    const row = publicRow(p);
    const essaiSurTest = !!(includeTest && wanted && p.reason === 'compte_de_test' && !p.askedAt && !p.confirmedAt);
    if (!p.eligible && !essaiSurTest) { out.skipped.not_eligible += 1; out.people.push({ ...row, result: 'non_concernee' }); continue; }
    try {
      if (isNight(zoneOf(p._target.d), now)) { out.skipped.night += 1; out.people.push({ ...row, result: 'nuit_chez_elle' }); continue; }
      if (dryRun) { out.would += 1; out.people.push({ ...row, result: 'serait_invitee' }); continue; }
      // Le registre d'abord, de façon atomique : une personne n'est invitée qu'une fois.
      // eslint-disable-next-line no-await-in-loop
      const claim = await M[p.role].updateOne({ _id: p._target.d._id, kycConfirmAskedAt: null }, { $set: { kycConfirmAskedAt: now } });
      if (!claim || !(claim.modifiedCount || claim.nModified)) { out.skipped.taken += 1; out.people.push({ ...row, result: 'deja_invitee' }); continue; }
      for (const o of p._profiles) {
        if (String(o.d._id) === String(p._target.d._id)) continue;
        // eslint-disable-next-line no-await-in-loop
        await M[o.role].updateOne({ _id: o.d._id, kycConfirmAskedAt: null }, { $set: { kycConfirmAskedAt: now } });
      }
      // eslint-disable-next-line no-await-in-loop
      await notify({ userId: p.id, role: p.role, type: NOTIF_TYPE, data: { kycStatus: 'pending_verification', confirm2312: true }, actor: { role: 'system', id: null } });
      out.invited += 1;
      out.people.push({ ...row, askedAt: now, result: 'invitee' });
      logger.info(`[kycConfirm2312] invitation à confirmer le badge envoyée à ${p.role} …${last6(p.id)}`);
    } catch (e) {
      out.skipped.error += 1;
      out.people.push({ ...row, result: 'erreur' });
      logger.warn(`[kycConfirm2312] invitation en échec pour ${p.role} …${last6(p.id)} : ${(e && e.message) || e}`);
    }
  }
  return out;
}

/**
 * Annule l'invitation de personnes NOMMÉES (identifiants de profil) qui n'ont pas encore confirmé : leur écran d'identité
 * redevient « Vérifié ✓ ». Ne retire aucun badge, n'envoie rien. Une confirmation déjà faite n'est jamais effacée.
 */
async function cancel({ ids, models } = {}) {
  const out = { cancelled: 0, profiles: 0, kept_confirmed: 0 };
  const wanted = new Set((Array.isArray(ids) ? ids : []).map(String));
  if (!wanted.size) return out;
  const M = models || { sitter: require('../models/Sitter'), walker: require('../models/Walker') };
  const people = await listPeople({ models: M, live: false });
  for (const p of people) {
    if (!p.profileIds.some((id) => wanted.has(id))) continue;
    if (p.confirmedAt) { out.kept_confirmed += 1; continue; }
    if (!p.askedAt) continue;
    let touched = 0;
    for (const o of p._profiles) {
      // eslint-disable-next-line no-await-in-loop
      const r = await M[o.role].updateOne({ _id: o.d._id, kycConfirmedAt: null, kycConfirmAskedAt: { $ne: null } }, { $set: { kycConfirmAskedAt: null } });
      touched += (r && (r.modifiedCount || r.nModified)) ? 1 : 0;
    }
    if (touched) { out.cancelled += 1; out.profiles += touched; logger.info(`[kycConfirm2312] invitation annulée pour ${p.role} …${last6(p.id)}`); }
  }
  return out;
}

module.exports = { NOTIF_TYPE, enabled, inCampaign, screenStatus, markConfirmed, onProviderStatus, listPeople, publicRow, invite, cancel, isVerified };
