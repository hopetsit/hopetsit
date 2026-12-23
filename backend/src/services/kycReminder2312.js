'use strict';

/**
 * 23/12/2026 (BOB, ordre écrit de Daniel : « Oui, lance-le », chantier identité) — RAPPEL « FINIS TA VÉRIFICATION ».
 *
 * Cas réel du jour : une gardienne paie ses 3 €, la page de vérification s'ouvre 13 secondes après, elle n'envoie
 * rien. Plus rien ne la relançait : le compte restait « payé, pas vérifié » jusqu'à une validation à la main (donc un
 * badge « identité vérifiée » sans contrôle de pièce).
 *
 *   · UN rappel par personne, entre 30 minutes et 72 heures après le paiement (jamais un second, même si elle a un
 *     profil gardien ET un profil promeneur) ;
 *   · seulement si le compte est toujours `pending_verification` et que le prestataire ne dit ni « Approved », ni
 *     « Declined », ni « In Review », ni « Expired » : dans ces cas la personne n'a rien à faire, ou le compte va
 *     changer d'état tout seul (un lien expiré passe en « refusé » avec une relance gratuite, c'est l'autre message).
 *     Parcours quitté en route (« Abandoned ») : le rappel part, « Commencer » ouvre une page neuve ;
 *   · pas pendant que la personne est dessus (la page de vérification a bougé dans les 15 dernières minutes) ;
 *   · jamais la nuit (21 h → 9 h, fuseau de la personne) ; comptes de test, d'équipe, robots, comptes suspendus
 *     ou bannis exclus ;
 *   · paiements d'avant la mise en ligne ignorés (KYC_REMINDER_SINCE, par défaut le 23/12/2026 à 11 h UTC,
 *     midi à Paris : à cette heure aucun compte n'était « payé, pas vérifié ») ;
 *   · contenu : notification `kyc_reminder_2312` (« il ne reste que 2 minutes, rien à repayer »), dans la langue du
 *     compte, par les canaux du notificationSender (cloche, téléphone, e-mail) ; elle mène à l'écran d'identité et
 *     se range toute seule dès que le compte est vérifié (notificationAutoRead664).
 * Registre : `kycReminderAt` sur le profil, posé de façon atomique AVANT l'envoi : jamais deux fois, même si deux
 * passages se croisent. KYC_REMINDER_2312=off pour couper.
 */
const logger = require('../utils/logger');
const { decrypt } = require('../utils/encryption');
const { TEST_EMAIL_RE } = require('../utils/testAccount2809');

const TICK_MS = 10 * 60 * 1000;
const MIN_AGE_MS = 30 * 60 * 1000;
const MAX_AGE_MS = 72 * 60 * 60 * 1000;
/** La page de vérification a bougé il y a moins de 15 min : la personne est peut-être en train de le faire. */
const ACTIVE_MS = 15 * 60 * 1000;
const DEFAULT_SINCE = '2026-12-23T11:00:00.000Z';
/** États du prestataire pour lesquels on ne relance pas. */
const NO_REMINDER_STATES = new Set(['approved', 'declined', 'in_review', 'expired', 'kyc_expired']);

const enabled = () => String(process.env.KYC_REMINDER_2312 || 'on').trim().toLowerCase() !== 'off';
const sinceDate = () => {
  const d = new Date(String(process.env.KYC_REMINDER_SINCE || DEFAULT_SINCE));
  return Number.isFinite(d.getTime()) ? d : new Date(DEFAULT_SINCE);
};

const plainEmail = (stored) => {
  let e = stored;
  try { e = decrypt(stored); } catch (_) { /* illisible */ }
  return typeof e === 'string' ? e.trim().toLowerCase() : '';
};

/** Compte à ne jamais relancer : test, robot, équipe. */
const isExcluded = (doc) => {
  const email = plainEmail(doc && doc.email);
  if (!email) return false;
  if (TEST_EMAIL_RE.test(email)) return true;
  try { return !!require('../utils/userCounts').isInternalEmail(email); } catch (_) { return false; }
};

/** Fuseau de la personne : sa position, sinon son pays ; à défaut sa devise (USD = New York, sinon Paris). */
const zoneOf = (doc) => {
  const d = doc || {};
  const loc = d.location && typeof d.location === 'object' ? d.location : {};
  const geo = Array.isArray(loc.coordinates) && loc.coordinates.length >= 2; // GeoJSON [lng, lat], sinon { lat, lng }
  const lat = Number(geo ? loc.coordinates[1] : loc.lat);
  const lng = Number(geo ? loc.coordinates[0] : loc.lng);
  const hasPoint = Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0);
  // Sans position, un compte en dollars est aux États-Unis : ne pas lui appliquer l'heure de Paris.
  if (!hasPoint && String(d.currency || '').toUpperCase() === 'USD') return 'USD';
  try {
    const z = require('./applicationReminder615').ownerTimeZone(null, d);
    if (z) return z;
  } catch (_) { /* pas de fuseau connu */ }
  return String(d.currency || 'EUR');
};

/**
 * La même personne (même e-mail) sur son AUTRE profil de prestataire : déjà vérifiée, ou déjà relancée ?
 * Dans les deux cas on ne relance pas ce profil-ci. Jamais bloquant.
 */
async function siblingState(M, role, d) {
  const other = role === 'sitter' ? 'walker' : 'sitter';
  if (!d || !d.email || !M[other]) return null;
  try {
    const s = await M[other].findOne({ email: d.email }).select('kycStatus identityVerification.status kycReminderAt').lean();
    if (!s) return null;
    if (s.kycStatus === 'verified' || (s.identityVerification && s.identityVerification.status === 'verified')) return 'verified';
    if (s.kycReminderAt) return 'reminded';
  } catch (_) { /* jamais bloquant */ }
  return null;
}
const isNight = (zone, now) => require('./paymentReminder2910').isNight(zone, now);

/**
 * Un passage. Tout est injectable pour les tests.
 * @returns {Promise<{enabled:boolean, seen:number, sent:number, skipped:object}>}
 */
async function runKycReminders({ now = new Date(), limit = 20, models, send, readState, dryRun = false } = {}) {
  const out = { enabled: enabled(), seen: 0, sent: 0, skipped: { excluded: 0, sibling: 0, active: 0, night: 0, provider: 0, taken: 0, error: 0 }, would: [] };
  if (!out.enabled) return out;
  const M = models || { sitter: require('../models/Sitter'), walker: require('../models/Walker') };
  const notify = send || require('./notificationSender').sendNotification;
  const stateOf = readState || require('../utils/kycManual2312').readState;
  const t = now.getTime();
  const from = new Date(Math.max(t - MAX_AGE_MS, sinceDate().getTime()));
  const to = new Date(t - MIN_AGE_MS);
  if (from.getTime() >= to.getTime()) return out;
  for (const role of ['sitter', 'walker']) {
    let docs = [];
    try {
      docs = await M[role].find({
        kycStatus: 'pending_verification',
        kycPaidAt: { $gte: from, $lte: to },
        status: { $nin: ['suspended', 'banned'] },
        $or: [{ kycReminderAt: null }, { kycReminderAt: { $exists: false } }],
      }).select('email status kycStatus kycPaidAt kycPaymentIntentId kycApplicantId kycProviderStatus kycProviderStatusAt location country countryCode currency')
        .sort({ kycPaidAt: 1 }).limit(limit).lean();
    } catch (e) {
      logger.warn(`[kycReminder2312] lecture ${role} impossible : ${(e && e.message) || e}`);
      out.skipped.error += 1;
      continue;
    }
    for (const d of docs) {
      out.seen += 1;
      try {
        if (isExcluded(d)) { out.skipped.excluded += 1; continue; }
        if (await siblingState(M, role, d)) { out.skipped.sibling += 1; continue; }
        const moved = d.kycProviderStatusAt ? new Date(d.kycProviderStatusAt).getTime() : 0;
        if (moved && t - moved < ACTIVE_MS) { out.skipped.active += 1; continue; } // elle est peut-être dessus : au passage suivant
        if (isNight(zoneOf(d), now)) { out.skipped.night += 1; continue; }
        const st = await stateOf(d);
        if (NO_REMINDER_STATES.has(st.state)) { out.skipped.provider += 1; continue; }
        if (dryRun) { out.would.push({ role, id: String(d._id).slice(-6), state: st.state }); continue; }
        // Le registre d'abord, de façon atomique : un seul passage gagne, jamais deux rappels.
        const claim = await M[role].updateOne(
          { _id: d._id, kycStatus: 'pending_verification', $or: [{ kycReminderAt: null }, { kycReminderAt: { $exists: false } }] },
          { $set: { kycReminderAt: now } },
        );
        if (!claim || !(claim.modifiedCount || claim.nModified)) { out.skipped.taken += 1; continue; }
        await notify({
          userId: String(d._id),
          role,
          type: 'kyc_reminder_2312',
          data: { kycStatus: 'pending_verification', providerState: st.state },
          actor: { role: 'system', id: null },
        });
        out.sent += 1;
        logger.info(`[kycReminder2312] rappel envoyé à ${role} …${String(d._id).slice(-6)} (état chez le prestataire : ${st.state})`);
      } catch (e) {
        out.skipped.error += 1;
        logger.warn(`[kycReminder2312] ${role} …${String(d && d._id).slice(-6)} : ${(e && e.message) || e}`);
      }
    }
  }
  return out;
}

let timer = null;
function startKycReminderScheduler() {
  if (timer || process.env.NODE_ENV === 'test') return;
  const tick = () => runKycReminders().catch((e) => logger.warn(`[kycReminder2312] passage en échec : ${(e && e.message) || e}`));
  const first = setTimeout(tick, 2 * 60 * 1000);
  if (first.unref) first.unref();
  timer = setInterval(tick, TICK_MS);
  if (timer.unref) timer.unref();
  logger.info(`[kycReminder2312] rappel « finis ta vérification » ${enabled() ? 'allumé' : 'éteint (KYC_REMINDER_2312=off)'} — passage toutes les 10 min`);
}
function stopKycReminderScheduler() { if (timer) { clearInterval(timer); timer = null; } }

module.exports = { enabled, runKycReminders, startKycReminderScheduler, stopKycReminderScheduler, isExcluded, zoneOf, MIN_AGE_MS, MAX_AGE_MS, NO_REMINDER_STATES };
