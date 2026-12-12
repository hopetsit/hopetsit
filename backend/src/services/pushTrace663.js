/**
 * 663 (lot PUSH, 12/12/2026) — trace des push (C) et appareils déconnectés (D). Voir models/PushTrace663.js et
 * models/SignedOutDevice663.js. Tout est « au mieux » : ne lève jamais, n'attend jamais une base absente
 * (sans connexion Mongo ouverte — bancs de test à modèles simulés — rien n'est lu ni écrit).
 */
const logger = require('../utils/logger');

const off = (k) => String(process.env[k] || '').trim().toLowerCase() === 'off';
const traceEnabled = () => !off('PUSH_TRACE_663');
const signedOutEnabled = () => !off('SIGNED_OUT_PUSH_663');
const purgeAllEnabled = () => !off('PUSH_PURGE_663');

const dbReady = () => {
  try {
    return require('mongoose').connection.readyState === 1;
  } catch (_) {
    return false;
  }
};

const platformOf = (p) => {
  const s = String(p || '').toLowerCase();
  return s === 'ios' || s === 'android' ? s : 'other';
};

/**
 * Résumé SANS jeton d'un envoi : appareils visés par plateforme et par build, succès / échecs, codes d'erreur.
 * @param {{results?:Array<{token:string,success:boolean,code?:string,generic?:boolean}>,
 *          platformByToken?:Map, buildByToken?:Map}} a
 */
const summarize = ({ results = [], platformByToken = null, buildByToken = null } = {}) => {
  const tokens = { total: 0, ios: 0, android: 0, other: 0, signedOut: 0 };
  const builds = new Map();
  const errs = new Map();
  let ok = 0;
  let fail = 0;
  for (const r of results || []) {
    if (!r) continue;
    const plat = platformOf(platformByToken && platformByToken.get ? platformByToken.get(r.token) : '');
    const build = Number((buildByToken && buildByToken.get ? buildByToken.get(r.token) : 0) || 0);
    tokens.total += 1;
    tokens[plat] += 1;
    if (r.generic) tokens.signedOut += 1;
    const bk = `${plat}|${build}`;
    const b = builds.get(bk) || { platform: plat, build, count: 0, ok: 0, fail: 0 };
    b.count += 1;
    if (r.success) { ok += 1; b.ok += 1; } else {
      fail += 1;
      b.fail += 1;
      const code = String(r.code || 'unknown').slice(0, 80);
      const ek = `${code}|${plat}|${build}`;
      const e = errs.get(ek) || { code, platform: plat, build, count: 0 };
      e.count += 1;
      errs.set(ek, e);
    }
    builds.set(bk, b);
  }
  return { tokens, byBuild: [...builds.values()], successCount: ok, failureCount: fail, fcmErrors: [...errs.values()] };
};

/** Écrit une ligne de trace (sans jamais l'attendre ni lever). */
const record = (entry) => {
  if (!traceEnabled() || !dbReady() || !entry) return Promise.resolve(null);
  try {
    const PushTrace = require('../models/PushTrace663');
    return PushTrace.create(entry).catch((e) => {
      logger.warn(`[push663] trace non écrite : ${e && e.message ? e.message : e}`);
      return null;
    });
  } catch (e) {
    return Promise.resolve(null);
  }
};

/** Appareils déconnectés (push générique) des profils [ids]. */
const signedOutDevicesFor = async (ids) => {
  if (!signedOutEnabled() || !dbReady()) return [];
  const list = [...new Set((ids || []).map(String).filter(Boolean))];
  if (!list.length) return [];
  try {
    return await require('../models/SignedOutDevice663').find({ ids: { $in: list } })
      .select('token platform appBuild').lean();
  } catch (e) {
    logger.warn(`[push663] appareils déconnectés illisibles : ${e && e.message ? e.message : e}`);
    return [];
  }
};

/** Retire ces jetons des appareils déconnectés (connexion d'un compte, retrait de l'autorisation, jeton mort). */
const revokeSignedOut = async (tokens) => {
  const list = (Array.isArray(tokens) ? tokens : [tokens]).map((t) => String(t || '').trim()).filter(Boolean);
  if (!list.length || !dbReady()) return 0;
  try {
    const r = await require('../models/SignedOutDevice663').deleteMany({ token: { $in: list } });
    return (r && r.deletedCount) || 0;
  } catch (e) {
    logger.warn(`[push663] révocation impossible : ${e && e.message ? e.message : e}`);
    return 0;
  }
};

/** Inscrit l'appareil (déconnexion avec le réglage allumé). */
const keepSignedOut = async ({ token, ids, role, platform, appBuild }) => {
  if (!signedOutEnabled() || !dbReady()) return false;
  const t = String(token || '').trim();
  if (!t) return false;
  const SignedOut = require('../models/SignedOutDevice663');
  await SignedOut.updateOne(
    { token: t },
    { $set: { token: t, ids: [...new Set((ids || []).map(String))], role: String(role || ''), platform: String(platform || '').slice(0, 12), appBuild: Number(appBuild || 0), at: new Date() } },
    { upsert: true },
  );
  return true;
};

module.exports = {
  traceEnabled, signedOutEnabled, purgeAllEnabled, summarize, record, signedOutDevicesFor, revokeSignedOut, keepSignedOut,
};
