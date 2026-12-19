'use strict';

/**
 * 19/12/2026 (BOB, ordre de Daniel) — pause automatique des messages d'un propriétaire qui se comporte comme un
 * arnaqueur (règle : utils/chatRisk1912.js). Le compte n'est PAS bloqué : il peut se connecter et publier une demande ;
 * seuls ses messages s'arrêtent. Daniel reçoit un e-mail et décide dans l'admin (Messages suspects).
 *
 * Coupe-circuit Render : CHAT_PAUSE_1912=off (rien) ; =alerte (e-mail et admin, sans pause).
 * Épargnés : équipe, comptes de test, réservation déjà payée, personne débloquée par l'admin. En panne : rien n'est arrêté.
 */
const logger = require('../utils/logger');
const { HttpError } = require('../utils/errors');
const { riskOf, signalsOf, WINDOW_DAYS } = require('../utils/chatRisk1912');

// Affiché tel quel par l'app et le site : 190 caractères au plus.
const TEXTS = {
  fr: 'Tes messages sont en pause, le temps d’une vérification. Tu peux publier ta demande : les gardiens te répondront. Une erreur ? contact@hopetsit.com',
  en: 'Your messages are on hold while we check them. You can still post your request: sitters will reply. A mistake? contact@hopetsit.com',
  es: 'Tus mensajes están en pausa mientras los revisamos. Puedes publicar tu solicitud: los cuidadores te responderán. ¿Un error? contact@hopetsit.com',
  de: 'Deine Nachrichten sind pausiert, während wir sie prüfen. Du kannst deine Anfrage veröffentlichen: Sitter antworten dir. Ein Fehler? contact@hopetsit.com',
  it: 'I tuoi messaggi sono in pausa per un controllo. Puoi pubblicare la tua richiesta: i pet sitter ti risponderanno. Un errore? contact@hopetsit.com',
  pt: 'As tuas mensagens estão em pausa enquanto as verificamos. Podes publicar o teu pedido: os cuidadores respondem. Foi engano? contact@hopetsit.com',
  ko: '확인하는 동안 메시지가 일시 중지되었습니다. 요청을 게시하면 시터가 답변합니다. 오류라면 contact@hopetsit.com',
  ja: '確認のため、メッセージを一時停止しています。依頼を投稿すれば、シッターから返信が届きます。誤りの場合は contact@hopetsit.com',
  pl: 'Twoje wiadomości są wstrzymane na czas sprawdzenia. Możesz opublikować zlecenie: opiekunowie odpowiedzą. Pomyłka? contact@hopetsit.com',
};
const REFRESH_MS = 60 * 1000;
let paused = new Set(); // ids de tous les profils en pause
let timer = null;

const mode = () => String(process.env.CHAT_PAUSE_1912 || 'alerte').trim().toLowerCase();
const Pause = () => require('../models/ChatPause1912');

async function refresh() {
  try {
    const rows = mode() === 'on' ? await Pause().find({ state: 'pause' }).select('senderId profileIds').lean() : [];
    paused = new Set(rows.flatMap((r) => [String(r.senderId), ...r.profileIds]));
  } catch (e) { logger.warn(`[chatPause1912] liste non relue : ${e.message}`); }
}
function start() {
  if (timer) return;
  refresh();
  timer = setInterval(refresh, REFRESH_MS);
  if (timer.unref) timer.unref();
}

async function refusal(senderId) {
  let lang = 'en';
  for (const M of ['Owner', 'Sitter', 'Walker']) {
    // eslint-disable-next-line no-await-in-loop
    const d = await require(`../models/${M}`).findById(senderId).select('appLocale').lean().catch(() => null);
    if (d) { lang = String(d.appLocale || 'en').slice(0, 2).toLowerCase(); break; }
  }
  const err = new HttpError(403, TEXTS[lang] || TEXTS.en);
  err.code = 'CHAT_PAUSED_1912';
  return err;
}

/** Arrête l'envoi si la personne est déjà en pause. Sans lecture en base pour tout le monde. */
async function assertNotPaused(senderId) {
  if (mode() === 'on' && paused.has(String(senderId))) throw await refusal(senderId);
}

/** Demande publiée, candidature reçue ou réservation : un vrai client. */
async function knownOwners(ids) {
  const own = { ownerId: { $in: ids } };
  const [posts, apps, bookings] = await Promise.all([
    require('../models/Post').distinct('ownerId', { ...own, postType: { $in: ['request', null] } }),
    require('../models/Application').distinct('ownerId', own),
    require('../models/Booking').distinct('ownerId', own),
  ]);
  return new Set([...posts, ...apps, ...bookings].map(String));
}

const exempt = (doc) => !doc || doc.isStaff === true || require('../utils/userCounts').isInternalDoc(doc, plain(doc.email));
const plain = (v) => { try { return require('../utils/encryption').decrypt(v) || ''; } catch (_) { return String(v || ''); } };

async function tellDaniel(doc, r, excerpt, on) {
  if (process.env.NODE_ENV === 'test' && process.env.CHAT_PAUSE_MAIL_IN_TEST !== '1') return;
  const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const who = `${doc.name || 'Sans nom'} (propriétaire${doc.city ? `, ${doc.city}` : ''})`;
  const what = on ? 'Ses messages sont en pause. Le compte n\'est pas bloqué.' : 'Simple alerte : rien n\'a été arrêté.';
  const lines = [`${who} se comporte comme un compte suspect.`, what, `Pourquoi : ${r.reasons.join(' · ')}.`, `Dernier message : « ${excerpt} »`,
    'À toi de décider dans l\'admin, page Chat, « Messages suspects » : bloquer le compte ou débloquer ses messages.'];
  const to = String(process.env.PAYMENT_ALERT_EMAIL || 'contact@hopetsit.com').trim();
  await require('./emailService').sendEmail(to, `🚨 Compte suspect ${on ? 'mis en pause' : 'à regarder'} : ${doc.name || 'sans nom'}`,
    lines.join('\n\n'), lines.map((l) => `<p style="font-size:16px;line-height:1.5">${esc(l)}</p>`).join(''));
}

/**
 * Regarde les messages récents de cette personne, le nouveau compris. Vrai si elle vient d'être mise en pause.
 * Une seule ligne par personne : un compte débloqué par l'admin n'est plus jamais repris.
 */
async function evaluate({ senderId, conversationId, body, stored }) {
  const id = String(senderId);
  if (await Pause().exists({ senderId: id })) return false;
  const doc = await require('../models/Owner').findById(id).select('name email isStaff status city').lean();
  if (exempt(doc)) return false;
  const convs = await require('../models/Conversation').distinct('_id', { ownerId: id });
  const since = new Date(Date.now() - WINDOW_DAYS * 864e5);
  const [messages, known] = await Promise.all([
    require('../models/Message').find({ conversationId: { $in: convs }, senderRole: 'owner', senderId: id, createdAt: { $gte: since } })
      .select('conversationId body').sort({ createdAt: -1 }).limit(400).lean(),
    knownOwners([id]),
  ]);
  if (!stored) messages.push({ conversationId, body });
  const r = riskOf(messages, known.has(id));
  if (!r.pause) return false;
  const on = mode() === 'on';
  const excerpt = String(body || '').replace(/\s+/g, ' ').trim().slice(0, 220);
  const profiles = await require('../utils/userBlock590').personProfiles('owner', id).catch(() => [{ id }]);
  const profileIds = profiles.map((p) => String(p.id));
  try {
    await Pause().create({ senderId: id, profileIds, conversationId, score: r.score, reasons: r.reasons, excerpt });
  } catch (e) { if (e.code === 11000) return on; throw e; }
  if (on) [id, ...profileIds].forEach((x) => paused.add(x));
  logger.info(`[chatPause1912] ${on ? 'pause' : 'alerte'} owner ${id} score ${r.score} : ${r.reasons.join(' ; ')}`);
  tellDaniel(doc, r, excerpt, on).catch((e) => logger.warn(`[chatPause1912] e-mail non parti : ${e.message}`));
  return on;
}

/** Avant l'enregistrement : seul un message qui porte lui-même un signal attend le contrôle. */
async function guardBefore({ senderRole, senderId, conversationId, body, paid }) {
  await assertNotPaused(senderId);
  if (mode() === 'off' || paid || senderRole !== 'owner') return;
  const s = signalsOf(body);
  if (!s.dodge && !s.asksNumber && !s.offApp) return;
  let stop = false;
  try { stop = await evaluate({ senderId, conversationId, body, stored: false }); } catch (e) { logger.warn(`[chatPause1912] contrôle sauté : ${e.message}`); }
  if (stop) throw await refusal(senderId);
}

/** Après l'enregistrement, en arrière-plan : le même texte envoyé en masse. N'attend ni ne casse jamais un envoi. */
function lookAfter({ senderRole, senderId, conversationId, body, paid }) {
  if (mode() === 'off' || paid || senderRole !== 'owner' || String(body || '').trim().length < 12) return;
  setImmediate(() => { evaluate({ senderId, conversationId, body, stored: true }).catch((e) => logger.warn(`[chatPause1912] ${e.message}`)); });
}

/** Admin : rend la parole, définitivement. */
async function release(senderId) {
  const row = await Pause().findOneAndUpdate({ senderId }, { $set: { state: 'libre', decidedAt: new Date() } }, { new: true }).lean();
  await refresh();
  return row;
}

/** Admin : qui aurait été mis en pause sur les [days] derniers jours, et à quel message. Lecture seule. */
async function replay(days = 60) {
  const since = new Date(Date.now() - days * 864e5);
  const all = await require('../models/Message').find({ createdAt: { $gte: since }, senderRole: 'owner', deletedAt: null, type: { $in: ['text', null] }, body: { $nin: ['', null] } })
    .select('conversationId senderId body createdAt').sort({ createdAt: 1 }).limit(40000).lean();
  const by = new Map();
  for (const m of all) { const k = String(m.senderId); if (!by.has(k)) by.set(k, []); by.get(k).push(m); }
  const ids = [...by.keys()];
  const [docs, known] = await Promise.all([
    require('../models/Owner').find({ _id: { $in: ids } }).select('name email isStaff status city').lean(), knownOwners(ids),
  ]);
  const items = [];
  for (const d of docs) {
    if (exempt(d)) continue;
    const list = by.get(String(d._id));
    for (let i = 0; i < list.length; i += 1) {
      const from = new Date(list[i].createdAt).getTime() - WINDOW_DAYS * 864e5;
      const r = riskOf(list.slice(0, i + 1).filter((m) => new Date(m.createdAt).getTime() >= from), known.has(String(d._id)));
      if (r.pause) {
        items.push({ id: String(d._id), name: d.name, status: d.status || 'active', city: d.city || '', known: known.has(String(d._id)), score: r.score, reasons: r.reasons,
          at: list[i].createdAt, messageNo: i + 1, of: list.length, excerpt: String(list[i].body).slice(0, 160) });
        break;
      }
    }
  }
  return { days, mode: mode(), owners: docs.length, items };
}

module.exports = { TEXTS, mode, start, refresh, assertNotPaused, guardBefore, lookAfter, evaluate, release, replay };
