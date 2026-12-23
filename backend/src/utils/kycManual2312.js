'use strict';

/**
 * 23/12/2026 (BOB, ordre écrit de Daniel : « Oui, lance-le », chantier identité) — AVANT DE VALIDER UNE IDENTITÉ À LA MAIN.
 *
 * Constat du jour : Daniel a validé une gardienne « à la main » en croyant réparer une panne. Elle avait payé ses 3 €,
 * la page de vérification s'était ouverte, mais elle n'avait rien envoyé (aucune pièce contrôlée). Le 20/12, il avait
 * validé à la main une gardienne que Didit venait de REFUSER. L'admin ne disait ni l'un ni l'autre, et la validation à
 * la main pose « identité vérifiée » sans aucun contrôle.
 *
 * Ici : lire où en est la personne chez le prestataire de vérification (Didit), et dire en clair ce qu'une validation
 * à la main ferait. La route d'approbation (routes/adminRoutes.js) répond 409 IDENTITY_NOT_CHECKED tant que
 * l'administrateur n'a pas confirmé en connaissance de cause (`confirmUnchecked: true`). Rien n'est retiré : il peut
 * toujours valider. Un dépôt manuel de pièce (`identityVerification.documentUrl` en attente) n'est pas concerné :
 * l'administrateur regarde alors la pièce lui-même.
 *
 * Lecture seule, ne lève jamais. KYC_MANUAL_GUARD_2312=off → l'approbation se passe comme avant.
 */
const logger = require('./logger');
const didit = require('../services/diditService');

const enabled = () => !/^(off|0|false|no)$/i.test(String(process.env.KYC_MANUAL_GUARD_2312 || '').trim());

/** Champs du profil dont on a besoin (à passer à `.select()`). */
const FIELDS = 'kycStatus kycPaidAt kycPaymentIntentId kycApplicantId kycProviderStatus kycProviderStatusAt identityVerification';

const MESSAGES = {
  not_paid: "Cette personne n'a ni payé ni commencé la vérification : aucune pièce n'a été contrôlée.",
  // Vaut pour une vérification payée comme pour une vérification offerte (17-30/11) : on ne dit donc pas « a payé ».
  no_session: "Cette personne n'a jamais lancé la vérification : aucune pièce n'a été contrôlée.",
  // « Not Started » chez Didit = session créée, parcours pas commencé (on ne sait pas si la page s'est affichée).
  not_started: "La personne n'a pas commencé la vérification (Didit n'a reçu aucune pièce) : rien n'a été contrôlé.",
  in_progress: 'La vérification est en cours chez Didit : elle se validera toute seule si la personne va au bout.',
  in_review: "Didit examine encore cette vérification : son résultat n'est pas arrivé.",
  declined: 'Didit a REFUSÉ cette vérification (pièce ou selfie non conforme).',
  abandoned: "La personne a commencé la vérification puis l'a quittée avant la fin : aucune pièce n'a été validée.",
  expired: "Le lien de vérification a expiré avant que la personne ne commence : aucune pièce n'a été contrôlée.",
  kyc_expired: "La pièce d'identité que Didit avait contrôlée a dépassé sa date de validité.",
  unknown: "L'état de cette vérification chez Didit n'a pas pu être lu : rien ne prouve qu'une pièce a été contrôlée.",
};
const messageFor = (state) => MESSAGES[state] || MESSAGES.unknown;

/** Un dépôt manuel de pièce attend d'être regardé par l'administrateur : ce n'est pas le parcours payant. */
const isManualUpload = (doc) => {
  const iv = (doc && doc.identityVerification) || {};
  return iv.status === 'pending' && !!iv.documentUrl;
};

/** Promesse bornée dans le temps, sans laisser de minuterie derrière elle. */
const bounded = (promise, ms) => new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error('timeout')), ms);
  if (t.unref) t.unref();
  Promise.resolve(promise).then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
});

/**
 * Où en est la personne chez le prestataire.
 * @returns {Promise<{state: string, providerStatus: string, source: 'live'|'stored'|'none'}>}
 *   state : not_paid | no_session | not_started | in_progress | in_review | approved | declined | abandoned | expired |
 *           kyc_expired | unknown
 */
async function readState(doc, { live = true, fetchDecision = didit.getSessionDecision, timeoutMs = 6000 } = {}) {
  const d = doc || {};
  const id = String(d.kycApplicantId || '');
  const paidOrOffered = !!d.kycPaidAt || String(d.kycPaymentIntentId || '').startsWith('free_');
  if (!id || id.startsWith('inq_')) return { state: paidOrOffered ? 'no_session' : 'not_paid', providerStatus: '', source: 'none' };
  if (live && didit.isConfigured()) {
    try {
      const s = await bounded(fetchDecision(id), timeoutMs);
      const st = didit.stateOf(s && s.status);
      if (st !== 'unknown') return { state: st, providerStatus: String(s.status || ''), source: 'live' };
    } catch (e) {
      logger.warn(`[kycManual2312] état Didit illisible pour la session ${id.slice(0, 8)}… (${(e && e.message) || e})`);
    }
  }
  const stored = didit.stateOf(d.kycProviderStatus);
  if (stored !== 'unknown') return { state: stored, providerStatus: String(d.kycProviderStatus || ''), source: 'stored' };
  return { state: 'unknown', providerStatus: '', source: 'none' };
}

/**
 * L'administrateur demande d'approuver ce profil : peut-on le faire sans le prévenir ?
 * @returns {Promise<{ok: true, state?: string} | {ok: false, status: 409, body: object}>}
 */
async function check(doc, body, opts) {
  try {
    if (!enabled() || !doc) return { ok: true };
    if (doc.kycStatus === 'verified') return { ok: true };       // déjà vérifié : rien ne change
    if (doc.identityVerification && doc.identityVerification.status === 'verified') return { ok: true }; // idem, ancien parcours
    if (isManualUpload(doc)) return { ok: true };                // l'administrateur regarde la pièce déposée
    const confirmed = !!(body && body.confirmUnchecked === true);
    const r = await readState(doc, confirmed ? { ...(opts || {}), live: false } : opts);
    if (r.state === 'approved') return { ok: true, state: r.state }; // Didit a approuvé : le badge est mérité
    if (confirmed) {
      // Trace exacte : « sans approbation de Didit » (pour « declined », une pièce a bien été contrôlée, et refusée).
      logger.warn(`[kycManual2312] validation à la main CONFIRMÉE alors que Didit n'a pas approuvé (état : ${r.state}, profil …${String(doc._id || '').slice(-6)})`);
      return { ok: true, state: r.state };
    }
    const message = messageFor(r.state);
    return { ok: false, status: 409, body: { code: 'IDENTITY_NOT_CHECKED', state: r.state, providerStatus: r.providerStatus, message, error: message } };
  } catch (e) {
    logger.warn(`[kycManual2312] contrôle impossible, approbation comme avant (${(e && e.message) || e})`);
    return { ok: true };
  }
}

module.exports = { enabled, FIELDS, MESSAGES, messageFor, isManualUpload, readState, check };
