'use strict';

/**
 * 30/12/2026 (BOB, ordre écrit de Daniel : « Oui, automatise ») — QUAND L'ADMIN FERME UN COMPTE, LES PERSONNES À QUI CE
 * COMPTE A ÉCRIT SONT PRÉVENUES DANS LEUR CONVERSATION.
 *
 * Constat (question de Daniel, 30/12) : une gardienne a répondu le 30/12 à un faux propriétaire bloqué depuis le 28/12.
 * Rien ne lui disait que le compte était fermé ; personne ne lirait jamais sa réponse. Sur les 6 faux comptes bloqués :
 * 62 conversations, dont 13 où un gardien avait répondu dans le vide. Ces 62-là ont été prévenues à la main le 30/12
 * (~/hopetsit-social/prevenir_comptes_fermes_3012.py) ; ici, la même chose se fait toute seule.
 *
 * Quand : seulement sur une DÉCISION DE L'ADMIN qui laisse le profil « banned » (« Bloquer » et « Bannir »).
 *   · Jamais sur le blocage automatique (services/imageContactGuard1812) : il peut se tromper, et ce message ne s'efface
 *     pas quand on débloque.
 *   · Jamais sur « Suspendre » : une suspension est provisoire, le compte n'est pas « fermé ».
 * Où : dans les conversations (hors conversations entre amis) où la personne bloquée a ÉCRIT un message tapé depuis
 * moins de 30 jours, quel que soit son profil (propriétaire, gardien, promeneur).
 * Quoi : une bulle « HoPetSit : … » (même type que les messages de l'équipe, que l'app sait déjà afficher), dans la
 * langue de la personne prévenue. SEULE la personne en face reçoit la pastille « non lu », la notification et l'e-mail :
 * rien ne part vers le compte fermé.
 * Jamais deux fois : une conversation déjà prévenue (par ici ou par l'envoi à la main du 30/12) est laissée.
 * Jamais sur une réservation PAYÉE et en cours entre les deux personnes : là, « tu n'as rien à faire » serait faux ; une
 * ligne part au journal et c'est à l'admin d'écrire. L'avis ne ferme pas une demande d'aide ouverte dans la conversation.
 * Jamais d'exception ; ne retarde pas la réponse de l'admin (lancé sans attendre). Coupe-circuit : CLOSED_NOTICE_3012=off.
 */
const logger = require('../utils/logger');

const WINDOW_DAYS = 30;
const MAX_CONVERSATIONS = 200;
const DAY = 86400000;

// Trois phrases pour tout le monde ; la quatrième seulement pour un gardien ou un promeneur prévenu (son onglet Accueil
// liste les demandes). Noms d'onglet repris de l'app (`nav_home`).
const BASE = {
  fr: "Le compte de cette personne a été fermé par notre équipe. Tu n'as rien à faire. N'envoie jamais d'argent ni de coordonnées en dehors de l'app.",
  en: "This person's account has been closed by our team. You don't need to do anything. Never send money or personal details outside the app.",
  es: 'Nuestro equipo ha cerrado la cuenta de esta persona. No tienes que hacer nada. Nunca envíes dinero ni datos personales fuera de la app.',
  de: 'Unser Team hat das Konto dieser Person geschlossen. Du musst nichts tun. Sende niemals Geld oder persönliche Daten außerhalb der App.',
  it: "Il nostro team ha chiuso l'account di questa persona. Non devi fare nulla. Non inviare mai denaro o dati personali fuori dall'app.",
  pt: 'A nossa equipa fechou a conta desta pessoa. Não precisas de fazer nada. Nunca envies dinheiro nem dados pessoais fora da app.',
  ko: '저희 팀이 이 사용자의 계정을 정지했습니다. 따로 하실 일은 없습니다. 앱 밖에서는 절대 돈이나 개인 정보를 보내지 마세요.',
  ja: 'この方のアカウントは運営チームが閉鎖しました。何もする必要はありません。アプリの外でお金や個人情報を送らないでください。',
  pl: 'Nasz zespół zamknął konto tej osoby. Nie musisz nic robić. Nigdy nie wysyłaj pieniędzy ani danych osobowych poza aplikacją.',
};
const PROVIDER_TAIL = {
  fr: ' Les vraies demandes sont dans ton onglet Accueil.',
  en: ' Real requests are on your Home tab.',
  es: ' Las solicitudes reales están en tu pestaña Inicio.',
  de: ' Echte Anfragen findest du im Tab „Start“.',
  it: ' Le richieste vere sono nella scheda Home.',
  pt: ' Os pedidos verdadeiros estão no teu separador Início.',
  ko: ' 실제 요청은 홈 탭에 있습니다.',
  ja: '本物の依頼は「ホーム」タブにあります。',
  pl: ' Prawdziwe zlecenia znajdziesz w zakładce Start.',
};
const MODEL = { owner: 'Owner', sitter: 'Sitter', walker: 'Walker' };

const on = () => String(process.env.CLOSED_NOTICE_3012 || '').trim().toLowerCase() !== 'off';
const textFor = (lang, recipientRole) => {
  const l = BASE[lang] ? lang : 'en';
  return BASE[l] + (recipientRole === 'owner' ? '' : PROVIDER_TAIL[l]);
};
// Textes de l'envoi À LA MAIN du 30/12 (62 conversations en production), figés : ils ne doivent plus jamais changer,
// sinon rebloquer un de ces comptes reposterait un avis. Ne pas « corriger » ces deux phrases.
const MANUAL_3012 = [
  "This account has been closed by our team. You don't need to do anything. Never send money or personal details outside the app. Real requests are on your Home tab.",
  "Ce compte a été fermé par notre équipe. Tu n'as rien à faire. N'envoie jamais d'argent ni de coordonnées en dehors de l'app. Les vraies demandes sont dans ton onglet Accueil.",
];
/** Tous les textes possibles, tels qu'ils sont enregistrés (« HoPetSit : … ») : sert à reconnaître une conversation déjà prévenue. */
const ALL_BODIES = () => {
  const out = new Set(MANUAL_3012.map((t) => `HoPetSit : ${t}`));
  for (const l of Object.keys(BASE)) { out.add(`HoPetSit : ${BASE[l]}`); out.add(`HoPetSit : ${BASE[l]}${PROVIDER_TAIL[l]}`); }
  return out;
};

/**
 * @param {string} role rôle du profil que l'admin vient de bloquer ou de bannir
 * @param {string} id   son identifiant
 * @returns {Promise<{ok:boolean, posted:string[], paid:string[], already:number, skipped:string, examined:number}>}
 */
async function notify(role, id, { adminId = null, now = new Date(), max = MAX_CONVERSATIONS } = {}) {
  const out = { ok: true, posted: [], paid: [], already: 0, examined: 0, skipped: '' };
  try {
    if (!on()) return { ...out, skipped: 'off' };
    const mongoose = require('mongoose');
    const Conversation = require('../models/Conversation');
    const Message = require('../models/Message');
    try { require('../utils/identityGroup').invalidateIdentityGroup(String(id)); } catch (_) { /* pas de mémoire à vider */ }
    const profiles = await require('../utils/userBlock590').personProfiles(role, id);
    // Seuls comptent les profils réellement « banned » en base (l'état fait foi, pas l'action supposée).
    const closed = [];
    for (const p of profiles) {
      if (!MODEL[p.role]) continue;
      // eslint-disable-next-line no-await-in-loop
      const doc = await require(`../models/${MODEL[p.role]}`).findById(p.id).select('status').lean();
      if (doc && doc.status === 'banned') closed.push({ role: p.role, id: String(p.id) });
    }
    if (!closed.length) return { ...out, skipped: 'not_banned' };
    const ids = closed.map((p) => new mongoose.Types.ObjectId(p.id));
    const idSet = new Set(closed.map((p) => p.id));
    const since = new Date(new Date(now).getTime() - WINDOW_DAYS * DAY);

    // Conversations où la personne fermée a TAPÉ un message récent (ni carte de l'app, ni message effacé).
    const convIds = await Message.distinct('conversationId', {
      senderId: { $in: ids }, senderRole: { $in: ['owner', 'sitter', 'walker'] }, createdAt: { $gte: since },
      deletedAt: null, type: { $in: ['text', null] }, body: { $nin: ['', null] }, 'metadata.kind': { $in: [null, ''] },
    });
    if (!convIds.length) return { ...out, skipped: 'no_conversation' };
    const convs = await Conversation.find({ _id: { $in: convIds }, friendChat: { $ne: true } })
      .select('ownerId sitterId walkerId').sort({ lastMessageAt: -1 }).limit(Math.max(1, max) * 10).lean();
    const bodies = [...ALL_BODIES()];
    // Langue de la personne prévenue : celle de son app, sinon son pays, sinon la monnaie de son portefeuille (un gardien
    // payé en dollars lit l'anglais), comme pour les autres messages automatiques du chat.
    const { langOf } = require('./paymentChatMessages667');
    const { postAdminMessage } = require('./adminChatMessage1912');

    for (const c of convs) {
      if (out.posted.length >= max) break; // plafond sur les avis POSTÉS (un second clic prévient les suivantes)
      out.examined += 1;
      const people = [['owner', c.ownerId], [c.walkerId ? 'walker' : 'sitter', c.walkerId || c.sitterId]].filter((x) => x[1]);
      const others = people.filter(([, pid]) => !idSet.has(String(pid)));
      if (people.length < 2 || others.length !== 1) continue; // conversation incomplète, ou les deux côtés sont la personne fermée
      const [otherRole, otherId] = others[0];
      // eslint-disable-next-line no-await-in-loop
      const other = await require(`../models/${MODEL[otherRole]}`).findById(otherId).select('status appLocale language country walletCurrency currency').lean();
      if (!other || other.status === 'banned' || other.status === 'suspended') continue; // personne à prévenir
      // eslint-disable-next-line no-await-in-loop
      if (await Message.exists({ conversationId: c._id, $or: [{ 'metadata.notice3012': true }, { body: { $in: bodies } }] })) { out.already += 1; continue; }
      // Réservation PAYÉE et encore en cours entre les deux : « tu n'as rien à faire » serait faux (un animal est gardé, ou
      // un service payé attend). Pas d'avis automatique : c'est à l'admin d'écrire, à la main (relevé de ZOE, 30/12).
      // eslint-disable-next-line no-await-in-loop
      if (await require('../models/Booking').exists({
        ownerId: c.ownerId, [c.walkerId ? 'walkerId' : 'sitterId']: c.walkerId || c.sitterId,
        paymentStatus: 'paid', status: { $nin: ['completed', 'cancelled', 'refunded', 'rejected', 'payment_failed'] },
      })) {
        out.paid.push(String(c._id));
        logger.warn(`[closedNotice3012] conversation ${c._id} : réservation payée en cours entre les deux, aucun avis automatique — à écrire à la main`);
        continue;
      }
      const closedHere = people.find(([, pid]) => idSet.has(String(pid)));
      try {
        // eslint-disable-next-line no-await-in-loop
        const r = await postAdminMessage({
          conversationId: String(c._id),
          text: textFor(langOf(other, other.walletCurrency || other.currency || ''), otherRole),
          key: `closed3012-${String(closedHere[1])}`.slice(0, 80),
          adminId,
          onlyTo: [[otherRole, otherId]],
          meta: { notice3012: true },
        });
        if (r && r.created) out.posted.push(String(c._id)); else out.already += 1;
      } catch (e) {
        logger.warn(`[closedNotice3012] conversation ${c._id} : ${e && e.message}`);
      }
    }
    if (out.posted.length) logger.info(`[closedNotice3012] compte ${role} ${id} fermé par l'admin : ${out.posted.length} conversation(s) prévenue(s), ${out.already} déjà prévenue(s)`);
    return out;
  } catch (e) {
    try { logger.warn(`[closedNotice3012] ${role} ${id} : personne prévenue (${e && e.message})`); } catch (_) { /* rien */ }
    return { ...out, ok: false, skipped: 'error' };
  }
}

module.exports = { on, notify, textFor, WINDOW_DAYS, MAX_CONVERSATIONS, BASE, PROVIDER_TAIL, MANUAL_3012 };
