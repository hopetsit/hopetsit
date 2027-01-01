'use strict';

/**
 * 30/12/2026 (BOB, ordre écrit de Daniel : « Oui, coupe-les ») — UN COMPTE BLOQUÉ OU SUSPENDU EST HORS DU CHAT.
 *
 * Constat du 30/12 : un compte banni ne peut plus se connecter, mais il recevait encore, pour chaque message qu'on lui
 * écrivait, un push, une notification dans l'app et l'e-mail « message non lu » (un faux propriétaire bloqué en a reçu
 * un pour la réponse d'une gardienne, puis une soixantaine pour l'avis « compte fermé » posté à la main le matin).
 * Plus grave, vu en lisant le code : cet e-mail porte une adresse de réponse, et un message arrivé par e-mail était
 * posté dans la conversation sans regarder le statut du compte — le compte bloqué pouvait donc encore écrire.
 *
 * Ici : une seule question, « ce profil est-il fermé ? » (statut `banned` ou `suspended`). Trois endroits s'en servent :
 *   · services/notificationSender.sendNotification : rien du chat (type NEW_MESSAGE) ne part vers un profil fermé ;
 *   · services/notificationSender.sendDeferredChatEmail : l'e-mail « non lu » déjà en attente au moment du blocage ne
 *     part pas non plus ;
 *   · services/inboundReply2411 : une réponse par e-mail venant d'un profil fermé est refusée, rien n'est posté.
 * Les autres notifications (paiement, remboursement, réservation…) ne sont PAS touchées : un compte fermé doit encore
 * pouvoir être prévenu d'un remboursement.
 * En cas de panne de lecture : « pas fermé » (on ne coupe jamais la parole à quelqu'un par erreur).
 * Coupe-circuit sans republier : CLOSED_ACCOUNT_3012=off.
 */
const MODEL = { owner: 'Owner', sitter: 'Sitter', walker: 'Walker' };
const CLOSED = ['banned', 'suspended'];
const CHAT_TYPES = ['NEW_MESSAGE'];

const on = () => String(process.env.CLOSED_ACCOUNT_3012 || '').trim().toLowerCase() !== 'off';
const isChatType = (type) => CHAT_TYPES.includes(String(type || ''));
const closedStatus = (status) => CLOSED.includes(String(status || ''));

/** Ce profil (rôle + identifiant) est-il banni ou suspendu ? Jamais d'exception. */
async function isClosed(role, id) {
  try {
    if (!on() || !MODEL[role] || !id) return false;
    const mongoose = require('mongoose');
    if (!mongoose.isValidObjectId(String(id))) return false;
    const doc = await require(`../models/${MODEL[role]}`).findById(id).select('status').lean();
    return !!doc && closedStatus(doc.status);
  } catch (_) {
    return false;
  }
}

/** Faut-il taire cette notification ? Vrai seulement pour le chat, vers un profil fermé. */
async function mutedChat({ role, userId, type, data }) {
  // 676 — le fil de l'équipe HoPetSit aussi (services/teamChat676 refuse déjà d'écrire à un compte fermé).
  if (!isChatType(type) && String((data && data.teamChat) || '') !== '1') return false;
  return isClosed(role, userId);
}

module.exports = { on, isClosed, mutedChat, isChatType, closedStatus, CLOSED, CHAT_TYPES };
