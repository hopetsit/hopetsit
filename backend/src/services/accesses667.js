'use strict';

/**
 * 667 (BOB, Daniel 17/12 : « Paw Premium offert · encore 84 jours », jours calculés par le serveur) — ACCÈS EN COURS.
 * Lecture seule, ajoutée à GET /users/me/benefits sous `accesses`, du plus complet au moins complet :
 *   { key: premium | family | pawfollow | pawspot | boost | mapboost, origin: gift | trial | paid | null, daysLeft, endsAt }
 *
 *   · un accès déjà compris dans un plus complet n'est listé que s'il dure plus longtemps que lui ;
 *   · `origin` n'est donné que s'il est CERTAIN : tout le temps restant vient de la même source. Un mois payé suivi d'un
 *     cadeau, un ancien achat sans trace, une famille dont on est seulement membre → null (l'app dit « encore N jours »).
 * L'historique d'un achat reste sur le profil qui l'a fait : on lit les 3 profils de la personne.
 */
const DAY_MS = 86_400_000;
const SLACK_MS = 36 * 3600 * 1000; // écart toléré entre la fin notée à l'achat et la fin réelle
const TRIAL_DAYS = 7; // routes/pawSpotRoutes.js

const GIFT = new Set(['admin_gift', 'promo', 'staff_free']);
const PAID = new Set(['airwallex', 'apple_iap', 'google_play', 'stripe', 'paypal', 'wallet']);
const kindOf = (provider) => (GIFT.has(provider) ? 'gift' : (PAID.has(provider) ? 'paid' : 'other'));

const ms = (d) => { const t = d ? new Date(d).getTime() : NaN; return Number.isFinite(t) ? t : 0; };
const daysLeft = (endsAt, now) => Math.max(1, Math.ceil((ms(endsAt) - now.getTime()) / DAY_MS));
const isPremium = (plan) => /^premium/.test(String(plan || ''));
const isFamily = (plan) => /^famil/.test(String(plan || ''));

/** Sources du temps restant d'un accès : [{ kind, end }]. */
function sources(key, subs) {
  const out = [];
  for (const s of subs) {
    for (const h of s.history || []) {
      if (h.revokedAt) continue;
      const ok = key === 'premium' ? isPremium(h.plan)
        : key === 'family' ? isFamily(h.plan)
          : key === 'pawfollow' ? !isFamily(h.plan)
            : isPremium(h.plan);
      if (ok) out.push({ kind: kindOf(h.paymentProvider), end: ms(h.expiresAt) || ms(h.activatedAt) + (Number(h.intervalDays) || 0) * DAY_MS });
    }
    if (key === 'pawspot') {
      for (const h of s.pawspotHistory || []) out.push({ kind: 'paid', end: ms(h.at) + (Number(h.days) || 0) * DAY_MS });
      if (s.pawspotTrialUsedAt) out.push({ kind: 'trial', end: ms(s.pawspotTrialUsedAt) + TRIAL_DAYS * DAY_MS });
    }
  }
  return out;
}

function originOf(key, endsAt, subs, now) {
  const live = sources(key, subs).filter((x) => x.end > now.getTime());
  if (!live.length) return null;
  if (Math.max(...live.map((x) => x.end)) < ms(endsAt) - SLACK_MS) return null; // une partie du temps n'a pas de trace
  const kinds = new Set(live.map((x) => x.kind));
  const only = kinds.size === 1 ? [...kinds][0] : null;
  return only === 'other' ? null : only;
}

/**
 * @param {object} p  subs (abonnements des 3 profils), premiumExpiry, familyExpiry, familyOwner (titulaire ?),
 *   pawFollowExpiry, pawspotExpiry, boostExpiry, mapBoostExpiry, isStaff
 */
function buildAccesses(p, now = new Date()) {
  const subs = (p.subs || []).filter(Boolean);
  const live = (d) => ms(d) > now.getTime();
  const out = [];
  const add = (key, endsAt, origin) => out.push({ key, origin: origin || null, daysLeft: daysLeft(endsAt, now), endsAt: new Date(endsAt).toISOString() });
  let covered = 0; // fin de l'accès plus complet déjà listé
  if (p.isStaff) { out.push({ key: 'premium', origin: null, daysLeft: null, endsAt: null }); covered = Infinity; } else if (live(p.premiumExpiry)) {
    add('premium', p.premiumExpiry, originOf('premium', p.premiumExpiry, subs, now)); covered = ms(p.premiumExpiry);
  }
  if (live(p.familyExpiry)) add('family', p.familyExpiry, p.familyOwner ? originOf('family', p.familyExpiry, subs, now) : null);
  if (live(p.pawFollowExpiry) && ms(p.pawFollowExpiry) > covered + SLACK_MS) add('pawfollow', p.pawFollowExpiry, originOf('pawfollow', p.pawFollowExpiry, subs, now));
  if (live(p.pawspotExpiry) && ms(p.pawspotExpiry) > covered + SLACK_MS) add('pawspot', p.pawspotExpiry, originOf('pawspot', p.pawspotExpiry, subs, now));
  if (live(p.boostExpiry)) add('boost', p.boostExpiry, null);
  if (live(p.mapBoostExpiry)) add('mapboost', p.mapBoostExpiry, null);
  return out;
}

/** Version route : lit les abonnements des 3 profils. Ne lève jamais ([] si la lecture échoue). */
async function accessesFor(userId, data, now = new Date()) {
  try {
    const UserSubscription = require('../models/UserSubscription');
    const ids = await require('../utils/personScope').personIds(userId);
    const subs = await UserSubscription.find({ userId: { $in: ids } })
      .select('history.plan history.paymentProvider history.activatedAt history.expiresAt history.intervalDays history.revokedAt pawspotHistory pawspotTrialUsedAt')
      .lean();
    return buildAccesses({ ...data, subs }, now);
  } catch (e) {
    require('../utils/logger').warn(`[accesses667] lecture impossible : ${e.message}`);
    return [];
  }
}

module.exports = { buildAccesses, accessesFor, originOf };
