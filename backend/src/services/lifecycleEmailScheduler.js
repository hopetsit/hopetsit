const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const logger = require('../utils/logger');
const { sendEmail } = require('./emailService');
const { decrypt } = require('../utils/encryption');
const { render } = require('../utils/i18nTemplate');
const Owner = require('../models/Owner');
const Sitter = require('../models/Sitter');
const Walker = require('../models/Walker');
const Booking = require('../models/Booking');
const Post = require('../models/Post');
const LifecycleEmail = require('../models/LifecycleEmail');

/**
 * v560 — MOTEUR DE CROISSANCE AUTONOME : e-mails de cycle de vie.
 *
 * Mission Daniel (10/09/2026) : « crée du trafic et des clients, des choses
 * que tu feras seul ». Un compte inscrit qui ne fait rien ne rapporte rien :
 * ce planificateur relance chaque compte au bon moment, dans sa langue,
 * une seule fois par étape, avec un lien de désabonnement.
 *
 * Étapes (cf. locales/<lang>/lifecycle.json) :
 *   verify_email_d2       — 48 h à 21 j : e-mail jamais confirmé (UNE seule relance).
 *   welcome_d1            — 20 h après l'inscription : les 3 gestes qui comptent.
 *   profile_incomplete_d3 — prestataire à J+3 sans photo, présentation ou tarif.
 *   first_client_d7       — prestataire à J+7 sans réservation : amener son 1er client.
 *   owner_first_request_d5 — propriétaire à J+5 sans annonce ni réservation.
 *   review_after_booking  — 2 à 6 jours après une réservation terminée : avis + parrainage.
 *
 * Garde-fous : seulement les comptes créés après LIFECYCLE_SINCE (10/09/2026),
 * 6 jours minimum entre deux relances ; comptes test (+test / hopetsit@ / dadaciao84@) et staff exclus ;
 * opt-out via GET /lifecycle/unsubscribe (jeton HMAC) ; envoi uniquement
 * entre 9 h et 19 h (Paris) ; 1 e-mail max par compte et par passage ;
 * plafond global par passage (LIFECYCLE_MAX_PER_RUN, 15) ; désactivable par
 * LIFECYCLE_EMAILS=off. Tout est tracé dans la collection LifecycleEmail.
 */

const HOUR_MS = 60 * 60 * 1000;
// v560 — Daniel : « surtout pas harceler les clients par mail, DE NOUVEAUX
// utilisateurs ». Les relances ne concernent que les comptes créés après la
// mise en service ; les anciens comptes ne reçoivent rien (sauf l'avis après
// une réservation terminée, qui suit un vrai service).
const LIFECYCLE_SINCE = new Date(process.env.LIFECYCLE_SINCE || '2026-09-10T00:00:00Z');
// Fréquence : jamais deux relances à moins de 6 jours d'intervalle par compte.
const MIN_GAP_MS = 6 * 24 * HOUR_MS;
const DAY_MS = 24 * HOUR_MS;
const SITE = 'https://www.hopetsit.com';
const API_BASE = process.env.PUBLIC_API_URL || 'https://hopetsit-backend.onrender.com/api/v1';
const DRY_RUN = String(process.env.LIFECYCLE_DRY_RUN || '') === '1';
const SUPPORTED = ['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
const NAME_TO_LOCALE = {
  french: 'fr', francais: 'fr', 'français': 'fr', english: 'en', anglais: 'en',
  spanish: 'es', espanol: 'es', 'español': 'es', espagnol: 'es', german: 'de', deutsch: 'de',
  allemand: 'de', italian: 'it', italiano: 'it', italien: 'it', portuguese: 'pt',
  portugues: 'pt', 'português': 'pt', portugais: 'pt', korean: 'ko', coreen: 'ko',
  'coréen': 'ko', '한국어': 'ko', japanese: 'ja', japonais: 'ja', '日本語': 'ja',
  polish: 'pl', polonais: 'pl', polski: 'pl',
};
const EXCLUDED_EMAIL_RE = /\+test|hopetsit@gmail\.com|dadaciao84@|jandoe@email\.com/i;

let timer = null;
const catalogs = {};

const loadCatalog = (locale) => {
  if (catalogs[locale]) return catalogs[locale];
  try {
    const file = path.join(__dirname, '..', 'locales', locale, 'lifecycle.json');
    catalogs[locale] = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    catalogs[locale] = null;
  }
  return catalogs[locale];
};

const resolveLocale = (user) => {
  const raw = String(user.appLocale || user.language || '').toLowerCase().trim();
  if (!raw) return 'fr';
  if (NAME_TO_LOCALE[raw]) return NAME_TO_LOCALE[raw];
  const short = raw.slice(0, 2);
  return SUPPORTED.includes(short) ? short : 'fr';
};

const modelFor = (role) => (role === 'owner' ? Owner : role === 'sitter' ? Sitter : Walker);

/** Jeton de désabonnement : HMAC(role:id) — pas de secret dans l'URL. */
const unsubscribeToken = (role, id) =>
  crypto.createHmac('sha256', process.env.JWT_SECRET || 'hopetsit')
    .update(`${role}:${id}`).digest('hex').slice(0, 32);

const unsubscribeUrl = (role, id) =>
  `${API_BASE}/lifecycle/unsubscribe?r=${role}&u=${id}&t=${unsubscribeToken(role, id)}`;

const firstName = (name) => {
  const w = String(name || '').trim().split(/\s+/)[0] || '';
  if (!w || w.includes('@')) return '';
  return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
};

const wrapHtml = ({ title, paragraphs, cta, ctaUrl, footer, unsubscribe, unsubscribeUrl: uUrl }) => `
<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:auto;padding:24px;background:#fff;border:1px solid #eee;border-radius:12px;color:#222">
  <h2 style="color:#C92A12;margin:0 0 14px;font-size:20px">${title}</h2>
  ${paragraphs.map((p) => `<p style="font-size:15px;line-height:1.5;margin:0 0 12px">${p}</p>`).join('')}
  ${cta ? `<p style="margin:20px 0"><a href="${ctaUrl}" style="display:inline-block;padding:12px 22px;background:#C92A12;color:#fff;text-decoration:none;border-radius:999px;font-weight:700">${cta}</a></p>` : ''}
  <p style="color:#999;font-size:12px;margin-top:24px">${footer} <a href="${uUrl}" style="color:#999">${unsubscribe}</a></p>
</div>`;

const providerProfileComplete = (u) =>
  Boolean(u.avatar && u.avatar.url) && String(u.bio || '').trim().length >= 20 &&
  ((u.hourlyRate || 0) > 0 || (u.dailyRate || 0) > 0 || (Array.isArray(u.walkRates) && u.walkRates.length > 0));

/**
 * v574 — bilan du 20/09/2026 : 45 % seulement des nouveaux inscrits confirment
 * leur e-mail. « Un compte, trois profils » (v565) : l'e-mail est vérifié UNE
 * fois pour la PERSONNE (`markVerifiedAcrossRoles` dans authController pose
 * `verified:true` sur les 3 documents du même e-mail). Les comptes créés avant
 * la v565 peuvent toutefois avoir un profil vérifié et un profil frère resté à
 * `verified:false` : on regarde donc aussi les frères avant de relancer.
 * Retourne true = la personne a déjà confirmé → AUCUNE relance.
 */
const personEmailVerified = async (user, role) => {
  if (user.verified === true) return true;
  const stored = String(user.email || '').toLowerCase().trim();
  let plain = stored;
  try { plain = String(decrypt(user.email || '') || '').toLowerCase().trim(); } catch (_) { plain = stored; }
  const emails = [...new Set([stored, plain].filter(Boolean))];
  if (!emails.length) return true; // pas d'e-mail exploitable → on n'écrit pas
  const self = modelFor(role);
  const siblings = [Owner, Sitter, Walker].filter((M) => M !== self);
  const found = await Promise.all(
    siblings.map((M) => M.exists({ email: { $in: emails }, verified: true })),
  );
  return found.some(Boolean);
};

/**
 * 02/11 (BOB, cas Agnès D.) — « un compte, trois profils » : une gardienne au profil complet
 * recevait « ton profil n'est pas encore visible » parce que son profil PROMENEUR, lui, n'avait
 * pas de présentation. Raisonner par PERSONNE : si un autre profil prestataire de la même
 * personne est complet, on n'envoie pas cet e-mail.
 */
const siblingProviderComplete = async (user, role) => {
  const stored = String(user.email || '').toLowerCase().trim();
  let plain = stored;
  try { plain = String(decrypt(user.email || '') || '').toLowerCase().trim(); } catch (_) { plain = stored; }
  const emails = [...new Set([stored, plain].filter(Boolean))];
  if (!emails.length) return false;
  const other = role === 'sitter' ? Walker : role === 'walker' ? Sitter : null;
  if (!other) return false;
  const docs = await other.find({ email: { $in: emails } })
    .select('avatar bio hourlyRate dailyRate walkRates').lean();
  return docs.some(providerProfileComplete);
};

const bookingCountFor = (role, id) =>
  Booking.countDocuments(role === 'owner' ? { ownerId: id } : role === 'sitter' ? { sitterId: id } : { walkerId: id });

/** Envoie (ou marque) une étape pour un utilisateur. Retourne true si un e-mail est parti. */
const deliver = async ({ user, role, step, refId = '', vars = {}, omitReferral = false }) => {
  const id = user._id;
  let email = '';
  try { email = decrypt(user.email || '') || ''; } catch (_) { email = ''; }
  const locale = resolveLocale(user);
  const cat = loadCatalog(locale) || loadCatalog('en');
  const tpl = cat && cat[step];
  const eligible = email && email.includes('@') && !EXCLUDED_EMAIL_RE.test(email) && !require('../utils/robot1912').isRobotEmail(email) && !user.isStaff && !user.marketingOptOut && tpl;
  if (DRY_RUN) {
    // Mode à blanc : on journalise sans rien écrire (ni e-mail ni étape consommée).
    logger.info(`[lifecycle][dry-run] ${eligible ? 'WOULD SEND' : 'skip'} step=${step} role=${role} user=${id} locale=${locale}${eligible ? ` subject="${render(tpl.subject, { name: firstName(user.name) || cat.friend })}"` : ''}`);
    return Boolean(eligible);
  }
  try {
    await LifecycleEmail.create({ userId: id, role, step, refId, locale: '', skipped: true });
  } catch (e) {
    return false; // déjà envoyé (index unique) → on ne renvoie jamais
  }
  if (!eligible) return false;
  const data = { name: firstName(user.name) || (cat.friend || ''), ...vars };
  const html = wrapHtml({
    title: render(tpl.title, data),
    paragraphs: paragraphsFor(tpl, { omitReferral }).map((p) => render(p, data)),
    cta: tpl.cta ? render(tpl.cta, data) : '',
    ctaUrl: tpl.ctaUrl ? render(tpl.ctaUrl, data) : SITE,
    footer: cat.footer || '',
    unsubscribe: cat.unsubscribe || 'unsubscribe',
    unsubscribeUrl: unsubscribeUrl(role, id),
  });
  const text = [render(tpl.title, data), ...paragraphsFor(tpl, { omitReferral }).map((p) => render(p, data).replace(/<[^>]+>/g, ''))].join('\n\n');
  // v566 — audit : en-tête List-Unsubscribe (lien « Se désabonner » natif de Gmail /
  // Apple Mail, meilleure délivrabilité) + le lien de désabonnement aussi dans le repli texte.
  const uUrl = unsubscribeUrl(role, id);
  await sendEmail(
    email,
    render(tpl.subject, data),
    `${text}\n\n${tpl.cta ? `${render(tpl.cta, data)} : ${tpl.ctaUrl ? render(tpl.ctaUrl, data) : SITE}\n\n` : ''}${cat.unsubscribe || 'unsubscribe'} : ${uUrl}`,
    html,
    { headers: { 'List-Unsubscribe': `<${uUrl}>` } },
  );
  await LifecycleEmail.updateOne({ userId: id, role, step, refId }, { $set: { skipped: false, locale, sentAt: new Date() } });
  logger.info(`[lifecycle] sent step=${step} role=${role} user=${id} locale=${locale}`);
  return true;
};

// 607 (ZOE, 02/10) — « ton code de parrainage est dans ton profil » : 2e paragraphe
// de review_after_booking (9 langues). Taire pour une personne dont la dernière
// app connue est iOS ≥ 607 (codes de parrainage masqués sur iPhone/iPad, même
// détection que utils/iosReferralNotice607). Autres comptes : inchangé.
const REVIEW_REFERRAL_PARAGRAPH = 1;
function paragraphsFor(tpl, { omitReferral = false } = {}) {
  const list = (tpl && tpl.paragraphs) || [];
  return omitReferral ? list.filter((_, i) => i !== REVIEW_REFERRAL_PARAGRAPH) : list;
}

const baseFilter = {
  isStaff: { $ne: true },
  marketingOptOut: { $ne: true },
  'notificationPrefs.email': { $ne: false }, // 664 — « E-mail : non » coupe aussi les conseils et relances
};

/** Un passage : parcourt les règles, envoie au plus `max` e-mails. */
async function runLifecycleOnce({ max = Number(process.env.LIFECYCLE_MAX_PER_RUN || 15) } = {}) {
  if (String(process.env.LIFECYCLE_EMAILS || 'on').toLowerCase() === 'off') return { sent: 0, reason: 'disabled' };
  if (mongoose.connection.readyState !== 1) return { sent: 0, reason: 'db' };
  const now = Date.now();
  let sent = 0;
  const budgetLeft = () => sent < max;
  const touched = new Set(); // 1 e-mail max par compte et par passage

  const consider = async (user, role, step, cond, refId = '', vars = {}, opts = {}) => {
    const key = `${role}:${user._id}`;
    if (!budgetLeft() || touched.has(key)) return;
    if (await LifecycleEmail.exists({ userId: user._id, role, step, refId })) return;
    if (await LifecycleEmail.exists({ userId: user._id, role, skipped: false, sentAt: { $gte: new Date(now - MIN_GAP_MS) } })) return;
    if (!(await cond())) return;
    touched.add(key);
    let omitReferral = false;
    if (opts.referralParagraph) {
      try {
        omitReferral = await require('../utils/iosReferralNotice607').shouldSkipReferralNotice(user._id);
      } catch (_) { omitReferral = false; }
    }
    if (await deliver({ user, role, step, refId, vars, omitReferral })) sent += 1;
  };

  for (const role of ['sitter', 'walker', 'owner']) {
    const Model = modelFor(role);
    const users = await Model.find({ ...baseFilter, createdAt: { $lte: new Date(now - 20 * HOUR_MS), $gte: LIFECYCLE_SINCE } })
      .select('name email appLocale language isStaff marketingOptOut verified adLeadAt avatar bio hourlyRate dailyRate walkRates createdAt updatedAt referralCode')
      .sort({ createdAt: -1 }).limit(2000).lean();
    for (const u of users) {
      if (!budgetLeft()) break;
      const age = now - new Date(u.createdAt).getTime();
      const isProvider = role !== 'owner';
      // verify_email_d2 — PRIORITAIRE, donc AVANT « bienvenue » : un compte qui
      // n'a pas confirmé son e-mail ne doit pas recevoir « bienvenue » puis
      // « vérifie ». Les garde-fous existants (1 e-mail par compte et par
      // passage, 6 jours d'écart) font le reste. 48 h à 21 jours ; l'index
      // unique de LifecycleEmail garantit UNE SEULE relance par compte
      // (Daniel : « surtout pas harceler par mail »).
      // 27/10 (SAM, décision de Daniel) — jamais pour un propriétaire venu de la pub (`adLeadAt`) :
      // il prouve son e-mail en cliquant les e-mails de candidatures, pas par une relance de plus.
      if (age >= 2 * DAY_MS && age < 21 * DAY_MS && u.verified !== true && !u.adLeadAt) {
        await consider(u, role, 'verify_email_d2', async () => !(await personEmailVerified(u, role)));
      }
      // welcome_d1 — 20 h à 7 jours après l'inscription (au-delà : trop tard, on n'écrit plus « bienvenue »).
      if (age >= 20 * HOUR_MS && age < 7 * DAY_MS) {
        await consider(u, role, isProvider ? 'welcome_provider_d1' : 'welcome_owner_d1', async () => true);
      }
      if (isProvider && age >= 3 * DAY_MS && age < 30 * DAY_MS) {
        await consider(u, role, 'profile_incomplete_d3', async () => !providerProfileComplete(u) && !(await siblingProviderComplete(u, role)));
      }
      if (isProvider && age >= 7 * DAY_MS && age < 60 * DAY_MS) {
        // 22/09/2026 — cet e-mail dit « partage ton profil » depuis toujours,
        // mais son bouton menait à /profile, une page PRIVÉE : le voisin à qui
        // le gardien envoyait le lien tombait sur un mur de connexion. On lui
        // donne maintenant SON lien public, lisible sans compte et qui mène à
        // la réservation. C'est notre chemin le plus court vers une première
        // transaction : la confiance existe déjà hors de l'application.
        await consider(u, role, 'first_client_d7',
          async () => (await bookingCountFor(role, u._id)) === 0,
          '', { shareUrl: `${SITE}/p/${role}/${u._id}` });
      }
      if (!isProvider && age >= 5 * DAY_MS && age < 60 * DAY_MS) {
        await consider(u, role, 'owner_first_request_d5', async () =>
          (await Post.countDocuments({ ownerId: u._id })) === 0 && (await bookingCountFor(role, u._id)) === 0);
      }
    }
  }

  // review_after_booking — 2 à 6 jours après une réservation terminée, côté propriétaire ET prestataire.
  if (budgetLeft()) {
    // 0412 (B3) — « terminée » = ancien statut `completed` OU service confirmé (`confirmationStatus = 'confirmed'`,
    // statut resté `paid`) : le parcours réel ne pose plus `completed`, donc cet e-mail ne partait jamais.
    // Pour un service confirmé, la fenêtre de 2 à 6 jours se compte depuis la confirmation (`ownerConfirmedAt`),
    // pas depuis la dernière écriture (un versement modifie `updatedAt`). Annulées / remboursées exclues.
    // Coupe-circuit : REVIEW_ON_CONFIRMED_0412=off (retour au seul statut `completed`).
    const reviewWindow = { $lte: new Date(now - 2 * DAY_MS), $gte: new Date(now - 6 * DAY_MS) };
    const confirmedToo = String(process.env.REVIEW_ON_CONFIRMED_0412 || '').trim().toLowerCase() !== 'off';
    const done = await Booking.find(confirmedToo
      ? {
        $or: [
          { status: 'completed', updatedAt: reviewWindow },
          { status: 'paid', paymentStatus: 'paid', confirmationStatus: 'confirmed', ownerConfirmedAt: reviewWindow },
        ],
      }
      : { status: 'completed', updatedAt: reviewWindow }).select('ownerId sitterId walkerId').limit(200).lean();
    for (const b of done) {
      if (!budgetLeft()) break;
      const pairs = [['owner', b.ownerId], ['sitter', b.sitterId], ['walker', b.walkerId]].filter(([, id]) => id);
      for (const [role, id] of pairs) {
        const u = await modelFor(role).findById(id).select('name email appLocale language isStaff marketingOptOut referralCode').lean();
        if (!u) continue;
        await consider(u, role, 'review_after_booking', async () => true, String(b._id), {}, { referralParagraph: true });
      }
    }
  }
  return { sent };
}

function withinSendingHours() {
  // 9 h → 19 h Paris (UTC+2 en été, +1 en hiver) ≈ 7 h → 17 h UTC.
  const h = new Date().getUTCHours();
  return h >= 7 && h < 17;
}

function startLifecycleEmailScheduler({ intervalMs = HOUR_MS, runImmediately = false } = {}) {
  if (timer) return;
  const tick = async () => {
    if (!withinSendingHours()) return;
    try {
      const r = await runLifecycleOnce();
      if (r.sent) logger.info(`[lifecycle] run done : ${r.sent} e-mail(s)`);
    } catch (e) {
      logger.error('[lifecycle] run failed', e);
    }
  };
  if (runImmediately) tick();
  timer = setInterval(tick, intervalMs);
  if (typeof timer.unref === 'function') timer.unref();
  logger.info('[lifecycle] scheduler started (hourly, 9h-19h Paris)');
}

function stopLifecycleEmailScheduler() {
  if (timer) { clearInterval(timer); timer = null; }
}

module.exports = {
  paragraphsFor,
  REVIEW_REFERRAL_PARAGRAPH,
  startLifecycleEmailScheduler,
  stopLifecycleEmailScheduler,
  runLifecycleOnce,
  unsubscribeToken,
};
