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
 * verrou contacts est levé — EXACTEMENT la décision de contactsAllowedForBooking /
 * share-phone (chatAccessService.evaluateContactsAccess) : sous le seuil
 * CONTACTS_FREE_UNTIL_USERS, staff, abonnement actif, add-on chat, ou une
 * réservation PAYÉE entre les deux personnes. Une réservation dont la réponse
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
  let globalP = null;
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
      if (!globalP) globalP = cas.isContactsLockedGlobally();
      if (!(await globalP)) return true;
      if (!unlockP) unlockP = cas.hasContactsUnlock(viewerId).then((u) => !!(u && u.unlocked));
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

/**
 * Parcourt une réponse JSON et masque le nom de chaque partie (owner / sitter /
 * walker / otherParty / provider) qui n'est pas le lecteur, sauf accès accordé.
 */
async function maskBody655(body, viewerId, access) {
  if (!enabled() || !body || typeof body !== 'object' || !viewerId) return body;
  const acc = access || accessFor(String(viewerId));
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
      await maskBody655(body, viewerId, acc);
      // 655 — point de rendez-vous (texte libre) : même limite que la position exacte.
      await require('../utils/meetingPoint655').maskBodyMeetingPoint655(body, req, await acc.selfIds());
      // 655 — animaux peuplés (passeport, puce, vétérinaires) : même règle que GET /pets/:id.
      await require('../utils/petPrivate655').maskBodyPets655(body, req);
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
  namesMiddleware655,
  maskNotificationData655,
};
