'use strict';

/**
 * 655 (06/12/2026, décision de BOB, Daniel : « fais le mieux que tu penses »).
 *
 * NOM COMPLET AVANT PAIEMENT. Dans une réservation acceptée mais pas encore
 * payée, chaque partie voyait le nom complet de l'autre (liste et détail des
 * réservations, réponse d'acceptation, conversation liée, accord, e-mails).
 *
 * Règle : tant que rien n'est payé entre les deux personnes, chacune voit
 * l'autre en « Prénom X. » (utils/publicName2809). Nom complet dès que le
 * lecteur est staff, ou dès qu'une réservation PAYÉE lie les deux personnes
 * (655e : plus d'exception « sous le seuil CONTACTS_FREE_UNTIL_USERS » ni par
 * abonnement — le nom n'est pas une coordonnée, la règle est la même dans les deux sens). Une réservation dont la réponse
 * dit elle-même `paymentStatus: 'paid'` suffit aussi.
 * Soi-même (toutes ses identités de rôle) : toujours son nom complet.
 * Conversation entre AMIS (friendChat) : inchangée (ils se connaissent).
 *
 * La forme des réponses ne change pas : `name`, `firstName`, `lastName` restent
 * des chaînes (app 654 et site c87a0217 ne font qu'afficher `name`).
 * Coupe-circuit sans republier : BOOKING_NAMES_655=off.
 */

const { publicNameFields } = require('../utils/publicName2809');
const logger = (() => { try { return require('../utils/logger'); } catch (_) { return console; } })();

const enabled = () => String(process.env.BOOKING_NAMES_655 || '').toLowerCase() !== 'off';
const idOf = (v) => {
  if (!v) return '';
  if (typeof v === 'object') return String(v.id || v._id || '');
  return String(v);
};

const PARTY_KEYS = ['owner', 'sitter', 'walker', 'otherParty', 'provider'];
// 655e — champs de nom « à plat » → rôle de la personne qu'ils désignent.
const FLAT_NAME_KEYS = [['ownerName', 'owner'], ['sitterName', 'sitter'], ['walkerName', 'walker'], ['providerName', 'provider'],
  ['candidateName', 'provider'], ['otherPartyName', 'other']];
const NAME_KEYS = ['name', 'firstName', 'lastName', 'fullName', 'displayName'];

const isPaidContainer = (node) => {
  if (!node || typeof node !== 'object') return false;
  const ps = String(node.paymentStatus || '').toLowerCase();
  const st = String(node.status || '').toLowerCase();
  return ps === 'paid' || st === 'paid';
};

/** « Prénom X. » sur un objet personne (modifié sur place). */
function maskPartyName(party) {
  if (!party || typeof party !== 'object') return party;
  const hasName = NAME_KEYS.some((k) => typeof party[k] === 'string' && party[k].trim());
  if (!hasName) return party;
  const pub = publicNameFields({
    name: party.name || party.fullName || party.displayName || '',
    firstName: party.firstName || '',
    lastName: party.lastName || '',
  });
  if ('name' in party) party.name = pub.name;
  if ('firstName' in party) party.firstName = pub.firstName;
  if ('lastName' in party) party.lastName = pub.lastName;
  if ('fullName' in party) party.fullName = pub.name;
  if ('displayName' in party) party.displayName = pub.name;
  // Contact : jamais l'e-mail de l'autre tant que le nom est masqué (aucun lecteur, vérifié).
  if (typeof party.email === 'string' && party.email) party.email = '';
  return party;
}

/** « Prénom X. » d'un nom libre (« Camille Durand » → « Camille D. »). */
const publicNameOf = (name) => publicNameFields({ name: String(name || '') }).name;

/**
 * Décideur mis en cache pour UN lecteur (une requête) : nom complet de `otherId` ?
 */
function accessFor(viewerId) {
  const cas = require('./chatAccessService');
  let unlockP = null;
  let selfP = null;
  const pairs = new Map();
  const selfIds = async () => {
    if (!selfP) {
      selfP = (async () => {
        const set = new Set([String(viewerId)]);
        try {
          const { identityGroup } = require('../utils/identityGroup');
          const g = await identityGroup(viewerId);
          (g && g.ids ? g.ids : []).forEach((x) => set.add(String(x)));
        } catch (_) { /* soi-même = au moins l'id du jeton */ }
        return set;
      })();
    }
    return selfP;
  };
  const allowed = async (otherId) => {
    if (!viewerId) return false;
    try {
      // 655e (BOB, contrôle de production) — plus de nom complet « sous le seuil » ni par abonnement : un gardien
      // voyait « Test Sitter » sans rien de payé, quand le propriétaire, lui, était déjà « Camille D. ». Règle unique,
      // dans les deux sens : nom complet seulement au staff et entre deux personnes liées par une réservation PAYÉE.
      // Base non connectée (scripts, tests unitaires) : aucune lecture possible → « Prénom X. » sans attendre.
      if (require('mongoose').connection.readyState !== 1) return false;
      if (!unlockP) unlockP = cas.hasContactsUnlock(viewerId).then((u) => !!(u && u.unlocked && u.reason === 'staff'));
      if (await unlockP) return true;
      if (!otherId) return false;
      if (!pairs.has(otherId)) pairs.set(otherId, cas.hasPaidBookingBetween(viewerId, otherId).then(Boolean));
      return await pairs.get(otherId);
    } catch (_) {
      return false; // dans le doute : « Prénom X. »
    }
  };
  return { allowed, selfIds };
}

/** 657 — identifiants des personnes citées dans une réponse (parties, auteurs, propriétaires des animaux) : 400 au plus. */
function collectPartyIds657(body) {
  const out = new Set();
  const seen = new Set();
  const ID_KEYS = ['ownerId', 'sitterId', 'walkerId', 'providerId', 'otherPartyId'];
  const add = (v) => { const x = idOf(v); if (/^[a-f0-9]{24}$/i.test(x) && out.size < 400) out.add(x); };
  const visit = (node, depth) => {
    if (!node || typeof node !== 'object' || depth > 8 || seen.has(node) || out.size >= 400) return;
    seen.add(node);
    if (Array.isArray(node)) { for (const it of node) visit(it, depth + 1); return; }
    for (const k of PARTY_KEYS) if (node[k] && typeof node[k] === 'object' && !Array.isArray(node[k])) add(node[k]);
    for (const k of ID_KEYS) if (node[k]) add(node[k]);
    for (const v of Object.values(node)) if (v && typeof v === 'object') visit(v, depth + 1);
  };
  try { visit(body, 0); } catch (_) { /* liste partielle */ }
  return [...out];
}

/**
 * Parcourt une réponse JSON et masque le nom de chaque partie (owner / sitter /
 * walker / otherParty / provider) qui n'est pas le lecteur, sauf accès accordé.
 */
async function maskBody655(body, viewerId, access, role) {
  if (!enabled() || !body || typeof body !== 'object' || !viewerId) return body;
  const viewerRole = String(role || '').toLowerCase();
  const acc = access || accessFor(String(viewerId));
  // 657 — toutes les personnes citées dans la réponse sont vérifiées en UN lot (avant : une lecture par personne,
  // l'une après l'autre — 15 correspondants = 2 s). Hors requête de lecture, ou PERF_657=off : rien ne change.
  try {
    const rm657 = require('../utils/requestMemo657');
    if (rm657.active657()) await rm657.primePairs657(String(viewerId), collectPartyIds657(body));
  } catch (_) { /* lectures une par une, comme avant */ }
  const self = await acc.selfIds();
  const seen = new Set();
  const visit = async (node, depth, paidAbove) => {
    if (!node || typeof node !== 'object' || depth > 7 || seen.has(node)) return;
    seen.add(node);
    if (Array.isArray(node)) {
      for (const it of node) await visit(it, depth + 1, paidAbove);
      return;
    }
    if (node.friendChat === true) return; // amis : inchangé
    const paid = paidAbove || isPaidContainer(node);
    for (const k of PARTY_KEYS) {
      const party = node[k];
      if (!party || typeof party !== 'object' || Array.isArray(party)) continue;
      const pid = idOf(party);
      if (!pid || self.has(pid)) continue;
      if (paid) continue;
      if (await acc.allowed(pid)) continue;
      maskPartyName(party);
    }
    // 655e (BOB, contrôle de production) — noms « à plat » (sitterName, providerName, ownerName…) : même règle.
    if (!paid) {
      for (const [k, role] of FLAT_NAME_KEYS) {
        const v = node[k];
        if (typeof v !== 'string' || !v.trim() || v === 'HoPetSit') continue;
        const pid = role === 'provider'
          ? (idOf(node.providerId) || idOf(node.sitterId) || idOf(node.walkerId) || idOf(node.provider) || idOf(node.sitter) || idOf(node.walker))
          : role === 'other' ? idOf(node.otherParty) || idOf(node.otherPartyId) : (idOf(node[`${role}Id`]) || idOf(node[role]));
        if (pid && self.has(pid)) continue;
        if (!pid && role !== 'other' && (role === viewerRole || (role === 'provider' && (viewerRole === 'sitter' || viewerRole === 'walker')))) continue;
        if (pid && await acc.allowed(pid)) continue;
        node[k] = publicNameOf(v);
      }
    }
    for (const [k, v] of Object.entries(node)) {
      if (v && typeof v === 'object' && !PARTY_KEYS.includes(k)) await visit(v, depth + 1, paid);
    }
  };
  try {
    await visit(body, 0, false);
  } catch (e) {
    logger.warn && logger.warn(`[bookingNames655] ${e && e.message ? e.message : e}`);
  }
  return body;
}

/** Middleware de routeur : noms + point de rendez-vous, avant l'envoi de toute réponse JSON 2xx. */
function namesMiddleware655(req, res, next) {
  const json = res.json.bind(res);
  res.json = (body) => {
    const viewerId = req.user && req.user.id ? String(req.user.id) : '';
    if (!viewerId || !body || typeof body !== 'object' || res.statusCode >= 400) return json(body);
    const acc = accessFor(viewerId);
    (async () => {
      await maskBody655(body, viewerId, acc, req.user && req.user.role);
      // 655 — point de rendez-vous (texte libre) : même limite que la position exacte.
      await require('../utils/meetingPoint655').maskBodyMeetingPoint655(body, req, await acc.selfIds());
      // 655 — animaux peuplés (passeport, puce, vétérinaires) : même règle que GET /pets/:id.
      await require('../utils/petPrivate655').maskBodyPets655(body, req);
      // 655e — description des candidatures / réservations (texte libre) : nettoyée avant paiement pour l'autre partie.
      await require('../utils/postText655e').maskBodyTexts655e(body, req);
    })().then(() => json(body), () => json(body));
    return res;
  };
  next();
}

/**
 * Notifications (push, cloche, e-mail) : le nom de l'AUTRE personne dans `data`
 * (senderName, ownerName, sitterName, walkerName, providerName, candidateName)
 * passe en « Prénom X. » si le destinataire n'a pas l'accès. Le nom du
 * destinataire lui-même (ownerName quand il est propriétaire, etc.) n'est pas touché.
 */
async function maskNotificationData655({ userId, role, data, actor }) {
  if (!enabled() || !data || typeof data !== 'object' || !userId) return data;
  const r = String(role || '').toLowerCase();
  const own = { owner: 'ownerName', sitter: 'sitterName', walker: 'walkerName' }[r];
  const keys = ['senderName', 'ownerName', 'sitterName', 'walkerName', 'providerName', 'candidateName']
    .filter((k) => k !== own && typeof data[k] === 'string' && data[k].trim() && data[k] !== 'HoPetSit');
  if (!keys.length) return data;
  try {
    let ok = false;
    if (data.bookingId && /^[a-fA-F0-9]{24}$/.test(String(data.bookingId))) {
      const Booking = require('../models/Booking');
      const b = await Booking.findById(String(data.bookingId)).select('paymentStatus status').lean();
      ok = isPaidContainer(b);
    }
    let otherId = actor && actor.id ? String(actor.id) : '';
    if (!otherId && data.messageId && /^[a-fA-F0-9]{24}$/.test(String(data.messageId))) {
      const Message = require('../models/Message');
      const m = await Message.findById(String(data.messageId)).select('senderId').lean();
      otherId = m && m.senderId ? String(m.senderId) : '';
    }
    if (!ok) ok = await accessFor(String(userId)).allowed(otherId);
    if (ok) return data;
  } catch (_) { /* doute → masqué */ }
  const out = { ...data };
  keys.forEach((k) => { out[k] = publicNameOf(out[k]); });
  return out;
}

module.exports = {
  enabled,
  maskPartyName,
  publicNameOf,
  accessFor,
  maskBody655,
  collectPartyIds657,
  namesMiddleware655,
  maskNotificationData655,
};
