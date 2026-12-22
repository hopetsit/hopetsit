'use strict';

/**
 * 09/12/2026 — Daniel : « envoie un message sur toute l'app de mettre à jour l'app (la nouvelle version a été
 * validée sur Google et Apple), que les paiements sont à jour pour les CB et l'IBAN » puis « fais les 2 »
 * (push + e-mail).
 *
 * UNE fois par PERSONNE (règle des 3 profils : propriétaire + gardien + promeneur du même e-mail = 1 envoi),
 * dans la langue de la personne (sendNotification, type `app_update_0912`, 9 langues) :
 *   · seulement les personnes qui ont l'app (jeton push / appareil) sur un build < 660 (ou build inconnu) ;
 *   · jamais les comptes de test / équipe, ni un compte suspendu ou banni ;
 *   · e-mail seulement si aucun des profils de la personne n'est désabonné (marketingOptOut), avec lien de
 *     désabonnement en pied ; sinon push + cloche seuls.
 * Anti-doublon en base : une ligne LifecycleEmail (step `app_update_0912`) réservée AVANT l'envoi.
 */
const mongoose = require('mongoose');
const logger = require('../utils/logger');

/**
 * 664 (13/12/2026, Daniel : « et envoie un message dans l'app de mettre à jour l'app ») — même outil, nouvelle campagne :
 * cloche + push, SANS e-mail (il a dit « dans l'app »), aux personnes dont la dernière app connue est < 664.
 * À lancer seulement quand la 664 est en vente sur les DEUX stores.
 */
const CAMPAIGNS = {
  '0912': { step: 'app_update_0912', type: 'app_update_0912', target: 660, email: true },
  // 14/12 — jamais envoyée pour la 664 ni la 665 : la 666 (nouvelle identité, nouveau menu) les remplace sur les deux stores.
  664: { step: 'app_update_664', type: 'app_update_664', target: 666, email: false },
  // 18/12 (Daniel : « uniquement aux Android ») — la 668 est en vente sur Google Play, pas encore chez Apple.
  '668-android': { step: 'app_update_668_android', type: 'app_update_668', target: 668, email: false, platform: 'android' },
  // 22/12 (Daniel : « Oui, ajoute-la ») — la 1.70 (675) : cloche + push aux iPhone sur une version plus ancienne, sans e-mail.
  // Texte propre (« sur l'App Store », celui de la 668 dit « sur Google Play »). À lancer seulement quand la 1.70 est en vente.
  '675-ios': { step: 'app_update_675_ios', type: 'app_update_675', target: 675, email: false, platform: 'ios' },
};
const campaignOf = (c) => CAMPAIGNS[String(c === undefined || c === null || c === '' ? '0912' : c)] || null;

const STEP = 'app_update_0912';
const TYPE = 'app_update_0912';
const TARGET_BUILD = 660;
const MAX_PER_CALL = 60;
const plain = (stored) => {
  try { return String(require('../utils/encryption').decrypt(stored || '') || stored || '').trim().toLowerCase(); } catch (_) { return String(stored || '').trim().toLowerCase(); }
};
// Même règle que tout l'admin (utils/userCounts) : équipe OU e-mail interne (+test, hopetsit@, Daniel) = jamais.
const isInternal = (d) => require('../utils/userCounts').isInternalDoc(d, plain(d.email));

/** Liste des personnes à prévenir (une ligne par personne) + ce qui est écarté et pourquoi. */
const select = async (camp = CAMPAIGNS['0912']) => {
  const { personGroups } = require('../utils/person3110');
  const M = { owner: require('../models/Owner'), sitter: require('../models/Sitter'), walker: require('../models/Walker') };
  const skipped = {};
  const skip = (why) => { skipped[why] = (skipped[why] || 0) + 1; };
  const docs = new Map(); // 'role:id' → doc
  for (const role of Object.keys(M)) {
    // eslint-disable-next-line no-await-in-loop
    const list = await M[role].find({}).select('email isStaff status marketingOptOut fcmDevices').lean();
    for (const d of list) docs.set(`${role}:${d._id}`, { role, d });
  }
  const entries = [];
  for (const { role, d } of docs.values()) {
    if (isInternal(d)) { skip('test_ou_equipe'); continue; }
    entries.push({ role, id: String(d._id) });
  }
  const groups = await personGroups(entries);
  const seen = new Set();
  const targets = [];
  const lastSeenOf = (role, id) => {
    const x = docs.get(`${role}:${id}`);
    let at = 0;
    for (const dev of (x && Array.isArray(x.d.fcmDevices) ? x.d.fcmDevices : [])) if (dev && dev.token) at = Math.max(at, new Date(dev.at || 0).getTime() || 0);
    return at;
  };
  for (const e of entries) {
    const g = groups.get(`${e.role}:${e.id}`);
    if (!g) continue;
    const all = [];
    for (const role of ['owner', 'sitter', 'walker']) for (const id of g.ids[role] || []) all.push({ role, id });
    const key = all.map((x) => `${x.role}:${x.id}`).sort()[0];
    if (seen.has(key)) continue; // même personne déjà vue (pas compté : une ligne par profil)
    seen.add(key);
    const members = all.map((x) => docs.get(`${x.role}:${x.id}`)).filter(Boolean);
    if (members.some((x) => isInternal(x.d))) { skip('test_ou_equipe'); continue; }
    if (members.some((x) => ['suspended', 'banned'].includes(String(x.d.status || '')))) { skip('bloque'); continue; }
    if (!(g.device && g.device.has)) { skip('sans_app'); continue; }
    if (camp.platform && String(g.device.platform || '').toLowerCase() !== camp.platform) { skip('autre_plateforme'); continue; }
    if (Number(g.device.appBuild) >= camp.target) { skip('deja_a_jour'); continue; }
    // Profil d'envoi : celui sous lequel le dernier appareil s'est enregistré (l'app ouverte sur ce profil).
    let best = all[0]; let at = -1;
    for (const x of all) { const t = lastSeenOf(x.role, x.id); if (t > at) { at = t; best = x; } }
    const optOut = members.some((x) => x.d.marketingOptOut === true);
    targets.push({ role: best.role, id: best.id, allIds: all, email: camp.email && !optOut, platform: g.device.platform || '', build: Number(g.device.appBuild) || 0 });
  }
  return { targets, skipped };
};

const preview = async (campaign) => {
  const camp = campaignOf(campaign);
  if (!camp) return { reason: 'bad_campaign' };
  const { targets, skipped } = await select(camp);
  const LifecycleEmail = require('../models/LifecycleEmail');
  const done = new Set((await LifecycleEmail.find({ step: camp.step }).select('userId role').lean()).map((x) => `${x.role}:${x.userId}`));
  const todo = targets.filter((t) => !t.allIds.some((x) => done.has(`${x.role}:${x.id}`)));
  const byPlatform = {};
  for (const t of todo) byPlatform[t.platform || '?'] = (byPlatform[t.platform || '?'] || 0) + 1;
  return { persons: targets.length, alreadySent: targets.length - todo.length, toSend: todo.length, withEmail: todo.filter((t) => t.email).length, byPlatform, skipped };
};

let running = false;
/** Envoie à au plus `limit` personnes pas encore prévenues. `send` remplaçable (tests). */
const sendBatch = async ({ limit = MAX_PER_CALL, send, campaign } = {}) => {
  const out = { sent: 0, pushSent: 0, emailSent: 0, noToken: 0, failed: 0, alreadySent: 0, remaining: 0, push: {}, email: {} };
  const camp = campaignOf(campaign);
  if (!camp) return { ...out, reason: 'bad_campaign' };
  const n = Number(limit);
  if (!Number.isInteger(n) || n < 1) return { ...out, reason: 'bad_limit' };
  if (!mongoose.connection || mongoose.connection.readyState !== 1) return { ...out, reason: 'db' };
  if (running) return { ...out, reason: 'busy' };
  running = true;
  try {
    const notify = typeof send === 'function' ? send : require('./notificationSender').sendNotification;
    const LifecycleEmail = require('../models/LifecycleEmail');
    const { unsubscribeUrlFor } = require('./requestAlert612');
    const { targets } = await select(camp);
    const done = new Set((await LifecycleEmail.find({ step: camp.step }).select('userId role').lean()).map((x) => `${x.role}:${x.userId}`));
    const todo = targets.filter((t) => !t.allIds.some((x) => done.has(`${x.role}:${x.id}`)));
    out.alreadySent = targets.length - todo.length;
    const max = Math.min(MAX_PER_CALL, n);
    out.remaining = Math.max(0, todo.length - max);
    for (const t of todo.slice(0, max)) {
      // Réservation AVANT l'envoi (index unique) : jamais deux envois à la même personne.
      try {
        // eslint-disable-next-line no-await-in-loop
        await LifecycleEmail.create({ userId: t.id, role: t.role, step: camp.step, refId: '', skipped: !t.email });
      } catch (e) { out.alreadySent += 1; continue; }
      try {
        // eslint-disable-next-line no-await-in-loop
        const r = await notify({
          userId: t.id, role: t.role, type: camp.type, data: {},
          channels: t.email ? null : { email: false },
          emailExtras: t.email ? { unsubscribeUrl: unsubscribeUrlFor(t.role, t.id) } : null,
        });
        out.sent += 1;
        if (r && r.push === 'sent') out.pushSent += 1;
        else if (r && r.push === 'no_token') out.noToken += 1;
        if (r && r.email === 'sent') out.emailSent += 1;
        // Détail par cause (sent, prefs_off, no_token, unsubscribed, no_email, failed…) : on voit pourquoi rien ne part.
        const pk = String((r && r.push) || 'none'); out.push[pk] = (out.push[pk] || 0) + 1;
        const ek = t.email ? String((r && r.email) || 'none') : (camp.email ? 'desabonne_marketing' : 'sans_email'); out.email[ek] = (out.email[ek] || 0) + 1;
      } catch (e) {
        out.failed += 1;
        logger.warn(`[appUpdate0912] envoi raté ${t.role}:${t.id} : ${e && e.message ? e.message : e}`);
      }
    }
    logger.info(`[appUpdate0912] lot : ${JSON.stringify(out)}`);
  } catch (e) {
    out.reason = 'error';
    logger.warn(`[appUpdate0912] lot interrompu : ${e && e.message ? e.message : e}`);
  } finally { running = false; }
  return out;
};

module.exports = { select, preview, sendBatch, CAMPAIGNS, STEP, TYPE, TARGET_BUILD, MAX_PER_CALL };
