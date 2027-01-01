/**
 * 667 (17/12/2026, consigne de Daniel) — RENCONTRE GRATUITE avant de réserver.
 *
 *   · proposer (propriétaire OU prestataire) → accepter / autre créneau / refuser → annuler à tout moment ;
 *   · une carte dans la conversation, mise à jour sur place ; un texte lisible pour les anciennes apps ;
 *   · rappels : −24 h et −1 h ; après la fin prévue : +30 min, +24 h, +48 h (propriétaire), +30 min (prestataire),
 *     arrêtés dès que c'est payé, annulé, reporté, refusé, qu'un autre est choisi ou que les dates sont passées.
 *     Jamais d'e-mail (NO_EMAIL_TYPES). On ne suppose JAMAIS que la rencontre a eu lieu ;
 *   · aucune écriture dans une réservation, une candidature ou un paiement : réserver sans rencontre reste possible.
 *
 * Le serveur est seul juge : droits (les deux personnes du fil), à qui de répondre, créneau passé, blocage, doubles
 * appuis (transitions conditionnelles). Coordonnées masquées dans le lieu et le message, comme dans le chat.
 * INTERRUPTEUR : PRE_MEET_667=on (ÉTEINT par défaut). Éteint : 404 PRE_MEET_OFF, aucun rappel, rien ne s'affiche.
 *
 * 23/12/2026 (BOB, accord de Daniel « Oui, sans build ») — RENCONTRE « CHEZ MOI ». Vente perdue le 22/12 : un propriétaire
 * voulait montrer son chat chez lui, le lieu public était obligatoire. Le PROPRIÉTAIRE (lui seul) peut choisir son domicile :
 * `placeKind: 'home'` + `homeAddress`. Le lieu affiché est « Chez Max » ; l'adresse n'entre dans la carte, le texte et la vue
 * du prestataire QU'UNE FOIS la rencontre acceptée par les deux, et en ressort si elle est annulée ou déplacée.
 * Les apps déjà installées lisent `placeLabel` : elles affichent donc l'adresse au bon moment, sans mise à jour.
 * INTERRUPTEUR : MEET_HOME_2312=off (allumé par défaut). Éteint : 400 MEET_PLACE_REQUIRED comme avant.
 */
const mongoose = require('mongoose');
const logger = require('../utils/logger');
const identity599 = require('../utils/conversationIdentity599');

const enabled = () => String(process.env.PRE_MEET_667 || '').trim().toLowerCase() === 'on';
const homeEnabled = () => String(process.env.MEET_HOME_2312 || '').trim().toLowerCase() !== 'off';
const HOME = { fr: 'Chez {n}', en: "At {n}'s home", es: 'En casa de {n}', de: 'Bei {n} zu Hause', it: 'A casa di {n}', pt: 'Em casa de {n}', ko: '{n} 님 댁', ja: '{n}さんのご自宅', pl: 'W domu: {n}' };
const HOME_NONAME = { fr: 'Chez le propriétaire', en: "At the owner's home", es: 'En casa del dueño', de: 'Beim Tierhalter zu Hause', it: 'A casa del proprietario', pt: 'Em casa do dono', ko: '보호자 댁', ja: '飼い主さんのご自宅', pl: 'W domu właściciela' };
/** L'adresse du domicile est-elle visible de l'autre ? Seulement quand les deux sont d'accord (et après la rencontre). */
const homeShown = (m) => m.placeKind === 'home' && !!m.homeAddress && ['ACCEPTED', 'COMPLETED'].includes(m.status);
/** 676 — la position du domicile, pour « Voir l'itinéraire » : les MÊMES conditions que l'adresse, jamais avant l'accord. */
const homePointOf676 = (m) => (homeShown(m) ? require('../utils/meetRoute667').knownPoint676(m) : null);
/** 676 — la cherche si besoin ; on ne fait jamais attendre la conversation plus de `waitMs`. */
async function warmHome676(m, waitMs = 0) {
  if (!m || !homeShown(m) || m.status !== 'ACCEPTED') return;
  const p = require('../utils/meetRoute667').homePoint676(m).catch(() => null);
  if (!waitMs) return;
  let t; await Promise.race([p, new Promise((ok) => { t = setTimeout(ok, waitMs); })]); clearTimeout(t);
}
/** Le lieu tel que LES DEUX le lisent (carte du fil, anciennes apps, notifications). */
const shownPlace = (m) => (homeShown(m) ? str(`${m.placeLabel} · ${m.homeAddress}`, 300) : m.placeLabel);
const MIN = 60 * 1000; const HOUR = 60 * MIN; const DAY = 24 * HOUR;
const MIN_LEAD = 15 * MIN; const MAX_AHEAD = 60 * DAY;
const DURATIONS = [15, 30, 45, 60];
const OPEN = ['PENDING', 'RESCHEDULE_PROPOSED'];
const KIND = 'pre_meet_667';

class MeetError extends Error { constructor(status, code, message) { super(message); this.status = status; this.code = code; } }
const fail = (status, code, message) => { throw new MeetError(status, code, message); };
const other = (side) => (side === 'owner' ? 'provider' : 'owner');
const str = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);

// ───────────────────────────── dates ─────────────────────────────
const YMD = /^\d{4}-\d{2}-\d{2}$/; const HM = /^([01]\d|2[0-3]):[0-5]\d$/;
const tzOk = (tz) => { try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return !!tz; } catch (_) { return false; } };
/** Jour + heure affichés (heure du lieu) → instant réel. Exact aussi les jours de changement d'heure. */
function toInstant(day, time, tz) {
  const { wallToInstant } = require('./applicationReminder615');
  const d = wallToInstant(new Date(`${day}T${time}:00Z`), tz);
  return d ? new Date(d) : null;
}
const INTL = { fr: 'fr-FR', en: 'en-US', es: 'es-ES', de: 'de-DE', it: 'it-IT', pt: 'pt-PT', ko: 'ko-KR', ja: 'ja-JP', pl: 'pl-PL' };
const when = (d, tz, lang) => {
  const l = INTL[lang] || INTL.en;
  try { return new Intl.DateTimeFormat(l, { timeZone: tz, weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(d); } catch (_) { return new Date(d).toISOString(); }
};

function readSlot(input, tz, now) {
  const day = str(input && input.day, 10); const time = str(input && input.time, 5);
  if (!YMD.test(day) || !HM.test(time)) fail(400, 'MEET_DATE_INVALID', 'Choose a day and a time.');
  const startAt = toInstant(day, time, tz);
  if (!startAt || Number.isNaN(startAt.getTime())) fail(400, 'MEET_DATE_INVALID', 'Choose a day and a time.');
  if (startAt.getTime() < now.getTime() + MIN_LEAD) fail(400, 'MEET_DATE_PAST', 'Choose a later time.');
  if (startAt.getTime() > now.getTime() + MAX_AHEAD) fail(400, 'MEET_DATE_FAR', 'Choose a date within 60 days.');
  const durationMin = DURATIONS.includes(Number(input.durationMin)) ? Number(input.durationMin) : 30;
  const { maskContactInfoInText } = require('../utils/phoneMask');
  if (input.placeKind === 'home') {
    // Domicile du propriétaire : jamais de point sur la carte, l'adresse reste à part (voir `homeShown`).
    const homeAddress = str(maskContactInfoInText(str(input.homeAddress, 140)), 140);
    if (homeAddress.length < 5) fail(400, 'MEET_ADDRESS_REQUIRED', 'Enter your address.');
    return { startAt, durationMin, tz, placeLabel: str(input.homeLabel, 140) || HOME_NONAME.en, lat: null, lng: null, placeKind: 'home', homeAddress };
  }
  const placeLabel = str(maskContactInfoInText(str(input.placeLabel, 140)), 140);
  if (!placeLabel) fail(400, 'MEET_PLACE_REQUIRED', 'Choose a public place.');
  const lat = Number(input.lat); const lng = Number(input.lng);
  const geo = input.lat != null && input.lng != null && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);
  return { startAt, durationMin, tz, placeLabel, lat: geo ? lat : null, lng: geo ? lng : null, placeKind: '', homeAddress: '' };
}

/** « Chez Max », dans la langue du propriétaire. Demandé par un autre que lui, ou interrupteur éteint : lieu public exigé. */
async function homeInput(input, side, ownerId) {
  if (!input || input.placeKind !== 'home') return { ...(input || {}), placeKind: '' };
  if (side !== 'owner' || !homeEnabled()) fail(400, 'MEET_PLACE_REQUIRED', 'Choose a public place.');
  const [o, lang] = await Promise.all([require('../models/Owner').findById(ownerId).select('name').lean(), langOf('owner', ownerId)]);
  const n = str(o && o.name, 60).split(' ')[0];
  return { ...input, homeLabel: n ? (HOME[lang] || HOME.en).replace('{n}', n) : (HOME_NONAME[lang] || HOME_NONAME.en) };
}

// ───────────────────────────── qui est qui dans ce fil ─────────────────────────────
const MODEL = { Owner: 'owner', Sitter: 'sitter', Walker: 'walker' };
function partiesOf(conv) {
  if (conv.friendChat === true) {
    const p = (conv.participants || []).map((x) => ({ id: String(x.userId), role: MODEL[x.userModel] }));
    const owner = p.find((x) => x.role === 'owner'); const prov = p.find((x) => x.role === 'sitter' || x.role === 'walker');
    return owner && prov ? { ownerId: owner.id, providerId: prov.id, providerRole: prov.role } : null;
  }
  if (!conv.ownerId || !(conv.sitterId || conv.walkerId)) return null;
  return { ownerId: String(conv.ownerId), providerId: String(conv.sitterId || conv.walkerId), providerRole: conv.sitterId ? 'sitter' : 'walker' };
}

async function load(conversationId, user) {
  if (!mongoose.Types.ObjectId.isValid(String(conversationId))) fail(400, 'MEET_BAD_ID', 'Invalid conversation.');
  const conv = await identity599.resolveConversation(String(conversationId));
  if (!conv) fail(404, 'MEET_NO_CONVERSATION', 'Conversation not found.');
  const viewerId = String((user && user.id) || '');
  const mine = new Set([...(await identity599.identityIds(viewerId))].map(String));
  if (!identity599.sideOf(conv, mine).side) fail(403, 'MEET_FORBIDDEN', 'You are not part of this conversation.');
  // 2912 (contrôle de ZOE, C6 et C7) — `context` = le résumé du fil SANS aucune demande hors ligne (masquée ou
  // supprimée, sans réservation qui tient), le même pour les deux personnes (chatContext0812, `common2912`). Toute la
  // logique d'ici s'appuie sur lui seul : qui est qui, déjà payé, fuseau, à quoi la rencontre est rattachée, et c'est
  // lui qui est renvoyé. Une rencontre ne repose donc plus sur une demande masquée, ni d'un côté ni de l'autre.
  const read2912 = await require('./chatContext0812').contextFor({ conversation: conv, viewerId, viewerRole: String((user && user.role) || ''), withInternal2812: true });
  const full2912 = read2912.internal2812; let context = read2912.common2912;
  // 18/12 (BOB) — un fil « amis » ouvert entre deux profils propriétaires peut porter une VRAIE demande (une seule
  // conversation par paire de personnes, v599) : la candidature ou la réservation dit alors qui garde. Avant, 409.
  let parties = await realParties(partiesOf(conv), context);
  const linked = (c) => !!(c && (c.applicationId || c.bookingId));
  // 2912 — quand AUCUN lien en ligne ne dit qui garde, la demande hors ligne le dit encore (deux identifiants de
  // profil, rien de la demande) : masquer une demande ne retourne pas les rôles du fil, ni pour un fil « amis », ni
  // pour un fil ouvert à l'origine dans l'autre sens. La rencontre n'y est plus rattachée pour autant.
  if (!linked(context) && linked(full2912)) parties = await realParties(parties, full2912);
  if (!parties) fail(409, 'MEET_NOT_AVAILABLE', 'A meeting needs a pet owner and a sitter or walker.');
  // 2912 (2e contrôle de ZOE, R1 et R1b) — le résumé en ligne peut être la demande OUVERTE de l'autre, sans candidature
  // (« Postuler » : le lecteur est connecté en gardien ou en promeneur). Son auteur est alors le propriétaire et le
  // lecteur le prestataire. Avant, le CÔTÉ venait de cette demande et les deux IDENTIFIANTS du fil (ou d'une demande
  // masquée) : entre deux personnes à plusieurs profils la rencontre était enregistrée à l'envers, l'avis partait à
  // celui qui proposait, et il pouvait accepter sa propre proposition. Cette règle ne dit que QUI est qui : là où le
  // fil n'ouvrait pas de rencontre (deux amis sans candidature ni réservation, refus juste au-dessus), rien ne change.
  const open2912 = await openParties2912(context, { viewerId, viewerRole: String((user && user.role) || '').toLowerCase(), mine, linked });
  if (open2912) parties = open2912;
  const bySide2912 = mine.has(parties.ownerId) ? 'owner' : (mine.has(parties.providerId) ? 'provider' : null);
  let side = bySide2912;
  // Les deux personnes peuvent avoir plusieurs profils : la demande dit qui est le propriétaire cette fois-ci.
  if (context && context.viewerSide) side = context.viewerSide;
  // 2912 — garde : le côté est TOUJOURS celui des deux identifiants retenus. S'ils se contredisent (demande ouverte
  // illisible à l'instant), les identifiants font foi et la rencontre n'est rattachée à rien.
  if (bySide2912 && side !== bySide2912) { side = bySide2912; context = null; }
  if (!side) fail(403, 'MEET_FORBIDDEN', 'You are not part of this conversation.');
  return { conv, parties, context, side, viewerId, mine };
}

/**
 * 2912 — demande OUVERTE de l'autre, sans candidature ni réservation entre eux : qui est qui.
 * Le résumé ne la donne qu'à un lecteur connecté en gardien ou en promeneur (chatContext0812, `openRequests667`) :
 * `viewerId` est donc son profil de prestataire. `null` si le résumé n'est pas une telle demande, ou si elle ne se
 * lit pas : l'appelant garde alors les identifiants du fil.
 */
async function openParties2912(context, { viewerId, viewerRole, mine, linked }) {
  if (!context || linked(context) || context.viewerSide !== 'provider' || !context.postId) return null;
  if (viewerRole !== 'sitter' && viewerRole !== 'walker') return null;
  let post = null;
  try { post = await require('../models/Post').findById(context.postId).select('ownerId').lean(); } catch (_) { post = null; }
  if (!post || !post.ownerId || mine.has(String(post.ownerId))) return null;
  return { ownerId: String(post.ownerId), providerId: String(viewerId), providerRole: viewerRole };
}

/** La candidature ou la réservation en cours fait foi sur les identifiants (une personne peut avoir 3 profils). */
async function realParties(parties, context) {
  const ref = context && (context.applicationId || context.bookingId);
  if (!ref) return parties;
  const M = context.applicationId ? require('../models/Application') : require('../models/Booking');
  const d = await M.findById(ref).select('ownerId sitterId walkerId').lean();
  if (!d || !d.ownerId || !(d.sitterId || d.walkerId)) return parties;
  return { ownerId: String(d.ownerId), providerId: String(d.sitterId || d.walkerId), providerRole: d.sitterId ? 'sitter' : 'walker' };
}

/** L'un des deux a-t-il bloqué l'autre (n'importe lequel de leurs profils) ? */
async function isBlocked(parties) {
  const A = [...(await identity599.identityIds(String(parties.ownerId)))]; const B = [...(await identity599.identityIds(String(parties.providerId)))];
  return !!(await require('../models/Block').exists({ $or: [{ blockerId: { $in: A }, blockedId: { $in: B } }, { blockerId: { $in: B }, blockedId: { $in: A } }] }));
}
async function assertAllowed({ parties, context, side }) {
  if (await isBlocked(parties)) {
    fail(403, 'MEET_BLOCKED', 'You can no longer contact this person.');
  }
  if (context && ['booking_paid', 'booking_done'].includes(context.state)) fail(409, 'MEET_ALREADY_BOOKED', 'This booking is already paid.');
  return side;
}

async function timeZoneFor(context, parties) {
  const { ownerTimeZone } = require('./applicationReminder615');
  const [post, owner] = await Promise.all([
    context && context.postId ? require('../models/Post').findById(context.postId).select('location').lean() : null,
    require('../models/Owner').findById(parties.ownerId).select('location country').lean(),
  ]);
  const tz = ownerTimeZone(post, owner);
  return tzOk(tz) ? tz : 'Europe/Paris';
}

// ───────────────────────────── ce que voit chacun ─────────────────────────────
/** Vue d'une rencontre pour un côté. `can` = les seuls gestes que le serveur acceptera. */
function view(m, side, now = new Date()) {
  if (!m) return null;
  const end = new Date(m.startAt).getTime() + (m.durationMin || 30) * MIN;
  const open = m.active && OPEN.includes(m.status) && new Date(m.startAt) > now;
  const accepted = m.active && m.status === 'ACCEPTED';
  const after = m.status === 'ACCEPTED' && now.getTime() >= end;
  const said = (m.outcomes && m.outcomes[side]) || ''; // chacun ne voit que SA réponse : celle de l'autre n'est jamais annoncée
  return {
    id: String(m._id), conversationId: String(m.conversationId), postId: m.postId ? String(m.postId) : null,
    status: m.active && OPEN.includes(m.status) && !open ? 'EXPIRED' : m.status,
    side, proposedBy: m.proposedBy, turn: open ? m.turn : '', providerRole: m.providerRole,
    startAt: new Date(m.startAt).toISOString(), endAt: new Date(end).toISOString(), durationMin: m.durationMin, tz: m.tz,
    // Domicile : le propriétaire lit toujours son adresse ; l'autre seulement une fois les deux d'accord.
    placeLabel: shownPlace(m), lat: m.lat, lng: m.lng, note: m.note || '',
    placeKind: m.placeKind || '', homeAddress: m.placeKind === 'home' && (side === 'owner' || homeShown(m)) ? m.homeAddress || '' : '',
    ...(homePointOf676(m) ? { homeLat676: homePointOf676(m).lat, homeLng676: homePointOf676(m).lng } : {}),
    history: (m.history || []).slice(-6).map((h) => ({ startAt: h.startAt && new Date(h.startAt).toISOString(), placeLabel: h.placeLabel, by: h.by })),
    outcome: said, after: after || !!said,
    can: {
      accept: open && m.turn === side, decline: open && m.turn === side, reschedule: open || (accepted && !after), // celui qui a proposé peut aussi corriger son horaire
      cancel: (open || accepted) && !after, outcome: after && !said,
    },
  };
}

/**
 * 2912 (2e contrôle de ZOE) — le côté d'une personne dans une rencontre EXISTANTE : c'est la rencontre qui le dit, par
 * ses deux identifiants, jamais le fil du moment. Le fil peut changer de sens après coup (demande masquée, demandes
 * croisées, nouvelle candidature dans l'autre sens) ; la rencontre, elle, garde son propriétaire et son prestataire.
 * Lue de l'autre côté, elle montrait l'adresse du domicile avant l'accord des deux et inversait les boutons.
 * Ni l'un ni l'autre (ne devrait pas arriver) : « prestataire », le côté qui lit le moins.
 */
const sideIn2912 = (m, mine) => (mine.has(String(m.ownerId)) ? 'owner' : 'provider');

/**
 * 2912 (contrôle de ZOE, C6) — ce qu'on RENVOIE d'une rencontre : la même vue, sans l'identifiant d'une demande
 * supprimée (pour les deux) ni d'une demande masquée (pour le prestataire ; le propriétaire garde la sienne). Vaut
 * pour les rencontres créées avant le masquage. Demande illisible : pas d'identifiant.
 * `posts` (facultatif) : les demandes déjà lues, par identifiant (une seule lecture pour une liste de rencontres).
 */
async function shownView2912(m, side, now = new Date(), posts = null) {
  const v = view(m, side, now);
  if (!v || !v.postId) return v;
  let post = null;
  if (posts) post = posts.get(v.postId) || null;
  else { try { post = await require('../models/Post').findById(m.postId).select('hidden').lean(); } catch (_) { post = null; } }
  if (!post || (post.hidden === true && side !== 'owner')) v.postId = null;
  return v;
}

/** Le minimum pour dessiner la carte, dans `metadata` du message (jamais de coordonnées personnelles). */
const cardMeta = (m) => ({
  kind: KIND, meetId: String(m._id), status: m.status, turn: m.turn, proposedBy: m.proposedBy, providerRole: m.providerRole,
  startAt: new Date(m.startAt).toISOString(), durationMin: m.durationMin, tz: m.tz, placeLabel: shownPlace(m), lat: m.lat, lng: m.lng, placeKind: m.placeKind || '',
});

const langOf = (role, id) => require('./notificationSender').resolveRecipientLocale(role, String(id)).catch(() => null).then((l) => l || 'en');
const roleOf = (m, side) => (side === 'owner' ? 'owner' : m.providerRole);
const idFor = (m, side) => String(side === 'owner' ? m.ownerId : m.providerId);

// Texte lisible par une app ou un site qui ne connaît pas la carte.
// 25/12 (BOB, Daniel « Oui, ajoute-le ») — l'adresse du site pour répondre : avant la 667 l'app n'a pas la carte et le texte du chat
// n'y est pas cliquable, d'où une adresse courte, à taper (elle demande la connexion puis ouvre les messages).
const PLAIN = {
  fr: { p: 'Rencontre gratuite proposée : {w}, {l}. Pour répondre : hopetsit.com/chat, ou mets l\'app à jour.', a: 'Rencontre gratuite confirmée : {w}, {l}.', x: 'La rencontre gratuite n\'aura pas lieu.' },
  en: { p: 'Free meet-up suggested: {w}, {l}. To answer: hopetsit.com/chat, or update the app.', a: 'Free meet-up confirmed: {w}, {l}.', x: 'The free meet-up will not take place.' },
  es: { p: 'Encuentro gratuito propuesto: {w}, {l}. Para responder: hopetsit.com/chat, o actualiza la app.', a: 'Encuentro gratuito confirmado: {w}, {l}.', x: 'El encuentro gratuito no tendrá lugar.' },
  de: { p: 'Kostenloses Kennenlernen vorgeschlagen: {w}, {l}. Zum Antworten: hopetsit.com/chat, oder aktualisiere die App.', a: 'Kostenloses Kennenlernen bestätigt: {w}, {l}.', x: 'Das kostenlose Kennenlernen findet nicht statt.' },
  it: { p: 'Incontro gratuito proposto: {w}, {l}. Per rispondere: hopetsit.com/chat, oppure aggiorna l\'app.', a: 'Incontro gratuito confermato: {w}, {l}.', x: 'L\'incontro gratuito non si terrà.' },
  pt: { p: 'Encontro gratuito proposto: {w}, {l}. Para responder: hopetsit.com/chat, ou atualiza a app.', a: 'Encontro gratuito confirmado: {w}, {l}.', x: 'O encontro gratuito não vai acontecer.' },
  ko: { p: '무료 만남 제안: {w}, {l}. 답하려면 hopetsit.com/chat 에 접속하거나 앱을 업데이트하세요.', a: '무료 만남 확정: {w}, {l}.', x: '무료 만남은 진행되지 않아요.' },
  ja: { p: '無料の顔合わせの提案：{w}、{l}。返信は hopetsit.com/chat から、またはアプリを更新してください。', a: '無料の顔合わせが決まりました：{w}、{l}。', x: '無料の顔合わせは行われません。' },
  pl: { p: 'Propozycja bezpłatnego spotkania: {w}, {l}. Aby odpowiedzieć: hopetsit.com/chat, albo zaktualizuj aplikację.', a: 'Bezpłatne spotkanie potwierdzone: {w}, {l}.', x: 'Bezpłatne spotkanie się nie odbędzie.' },
};
// 19/12 — lieu de la carte sans nom propre : OpenStreetMap n'en connaît pas, notre base écrit « Unnamed ».
const NO_NAME = /^(unnamed|unknown|sans nom)$/i;
const ON_MAP = { fr: 'lieu indiqué sur la carte', en: 'place shown on the map', es: 'lugar indicado en el mapa', de: 'auf der Karte markierter Ort', it: 'luogo indicato sulla mappa', pt: 'local indicado no mapa', ko: '지도에 표시된 장소', ja: '地図に表示された場所', pl: 'miejsce zaznaczone na mapie' };
const placeIn = (label, lang) => (NO_NAME.test(label || '') ? ON_MAP[lang] || ON_MAP.en : label);
/** Remplace « Unnamed » par le parc ou la rue du point choisi, si on les trouve. */
async function nameThePlace(slot, side, parties) {
  if (!NO_NAME.test(slot.placeLabel)) return slot;
  const lang = await langOf(side === 'owner' ? 'owner' : parties.providerRole, side === 'owner' ? parties.ownerId : parties.providerId);
  const found = await require('../utils/cityPosition616').publicPlaceName1912(slot.lat, slot.lng, lang);
  return found ? { ...slot, placeLabel: found } : slot;
}

function plainText(m, lang) {
  const t = PLAIN[lang] || PLAIN.en;
  const k = OPEN.includes(m.status) ? 'p' : (m.status === 'ACCEPTED' || m.status === 'COMPLETED' ? 'a' : 'x');
  return t[k].replace('{w}', when(new Date(m.startAt), m.tz, lang)).replace('{l}', placeIn(shownPlace(m), lang));
}

/**
 * 2912 (3e contrôle de ZOE, B1) — la pastille « non lu » va à la PERSONNE, à la place qu'elle occupe dans le FIL.
 * Avant : le compteur était choisi par le côté de la RENCONTRE. Entre deux personnes à plusieurs profils, les rôles
 * de la rencontre peuvent être l'inverse de ceux du fil (règle du 18/12, demande ouverte de l'autre) : la pastille
 * s'allumait alors chez celui qui propose. Place illisible → comme avant (le côté de la rencontre).
 */
async function seat2912(m, conv, to) {
  try {
    const seat = identity599.sideOf(conv, await identity599.identityIds(idFor(m, to))).side;
    if (seat === 'owner' || seat === 'provider') return seat;
  } catch (_) { /* non bloquant */ }
  return to;
}

/** Crée ou met à jour LA carte du fil, puis prévient les deux écrans. */
async function syncCard(m, conv, actorSide) {
  const Message = require('../models/Message');
  const emitter = require('../sockets/emitter');
  const to = other(actorSide);
  const body = plainText(m, await langOf(roleOf(m, to), idFor(m, to)));
  let msg = m.messageId ? await Message.findByIdAndUpdate(m.messageId, { $set: { body, metadata: cardMeta(m) } }, { returnDocument: 'after' }) : null;
  const created = !msg;
  if (!msg) {
    msg = await Message.create({ conversationId: conv._id, senderRole: roleOf(m, actorSide), senderId: idFor(m, actorSide), body, type: 'text', metadata: cardMeta(m) });
    await require('../models/PreMeet667').updateOne({ _id: m._id }, { $set: { messageId: msg._id } });
  }
  const set = { lastMessage: body, lastMessageAt: new Date(), lastMessageKind: KIND, clearedFor: [] };
  const inc = {};
  if (conv.friendChat !== true) inc[(await seat2912(m, conv, to)) === 'owner' ? 'ownerUnreadCount' : 'sitterUnreadCount'] = 1;
  const Conversation = require('../models/Conversation');
  if (conv.friendChat === true) {
    // 18/12 (BOB) — dans un fil « amis », l'autre peut être inscrit sous un AUTRE de ses profils (propriétaire) que celui de la
    // demande (gardien) : on cherche la personne, pas l'identifiant exact, sinon ni la pastille ni l'aperçu ne bougeaient.
    const ids = new Set([...(await identity599.identityIds(idFor(m, to)))].map(String));
    const seat = (conv.participants || []).find((x) => ids.has(String(x.userId)));
    await Conversation.updateOne({ _id: conv._id, 'participants.userId': seat ? seat.userId : idFor(m, to) }, { $set: set, $inc: { 'participants.$.unreadCount': 1 } });
  } else await Conversation.updateOne({ _id: conv._id }, { $set: set, $inc: inc });
  const payload = { conversationId: String(conv._id), message: msg.toObject ? msg.toObject() : msg, triggeredBy: { role: roleOf(m, actorSide), userId: idFor(m, actorSide) } };
  try {
    if (created) emitter.emitChatMessage(conv, 'message:new', payload);
    emitter.emitChatMessage(conv, 'premeet667:update', { conversationId: String(conv._id), messageId: String(msg._id), metadata: cardMeta(m), body, triggeredBy: payload.triggeredBy });
  } catch (_) { /* temps réel non bloquant */ }
}

const first = (n) => str(n, 60).split(' ')[0];
async function peopleOf(m) {
  const P = require(m.providerRole === 'walker' ? '../models/Walker' : '../models/Sitter');
  const [o, p, post] = await Promise.all([
    require('../models/Owner').findById(m.ownerId).select('name avatar').lean(), P.findById(m.providerId).select('name avatar').lean(),
    m.postId ? require('../models/Post').findById(m.postId).select('petId petIds hidden').lean() : null,
  ]);
  // 2912 (C6) — demande masquée : ses animaux ne sont plus lus, comme s'il n'y avait pas de demande.
  const ids = post && post.hidden !== true ? (post.petIds && post.petIds.length ? post.petIds : [post.petId]).filter(Boolean) : [];
  // Sans demande (réservation directe, simple conversation) : l'animal du propriétaire s'il n'en a qu'un, sinon rien.
  const pets = await require('../models/Pet').find(ids.length ? { _id: { $in: ids } } : { ownerId: m.ownerId }).select('petName').limit(2).lean();
  const pic = (d) => (d && d.avatar && typeof d.avatar === 'object' ? d.avatar.url : d && d.avatar) || '';
  return { owner: first(o && o.name), provider: first(p && p.name), ownerPhoto: pic(o), providerPhoto: pic(p), pet: pets.length === 1 ? str(pets[0].petName, 40) : '' };
}

/** Notification (cloche + téléphone, selon les préférences). Jamais d'e-mail. @returns {Promise<boolean>} */
async function notify(m, toSide, type) {
  try {
    const role = roleOf(m, toSide); const userId = idFor(m, toSide);
    const [lang, who] = await Promise.all([langOf(role, userId), peopleOf(m)]);
    const otherName = (toSide === 'owner' ? who.provider : who.owner) || 'HoPetSit';
    const withPet = type.startsWith('pre_meet_after') && who.pet ? `${type}_pet` : type;
    await require('./notificationSender').sendNotification({
      userId, role, type: withPet,
      data: { conversationId: String(m.conversationId), meetId: String(m._id), name: otherName, pet: who.pet, when: when(new Date(m.startAt), m.tz, lang), place: placeIn(m.placeLabel, lang) },
      actor: { role: roleOf(m, other(toSide)), id: idFor(m, other(toSide)) },
    });
    return true;
  } catch (e) { logger.warn(`[rencontre667] notification ${type} : ${e && e.message}`); return false; }
}

// ───────────────────────────── gestes ─────────────────────────────
async function propose(conversationId, user, input, now = new Date()) {
  const ctx = await load(conversationId, user);
  await assertAllowed(ctx);
  const PreMeet = require('../models/PreMeet667');
  const cur = await PreMeet.findOne({ conversationId: ctx.conv._id, active: true });
  if (cur) {
    const stale = (OPEN.includes(cur.status) && cur.startAt <= now) || (cur.status === 'ACCEPTED' && cur.startAt.getTime() + cur.durationMin * MIN <= now.getTime());
    if (!stale) {
      // Même proposition envoyée deux fois (double appui, réseau) : une seule rencontre, aucune 2e notification.
      // 2912 — la rencontre en cours est lue du côté qu'ELLE dit (sideIn2912), pas de celui du fil du moment.
      const curSide = sideIn2912(cur, ctx.mine);
      if (cur.proposedBy === curSide && now - cur.createdAt < 2 * MIN) return { meet: await shownView2912(cur, curSide, now), already: true };
      fail(409, 'MEET_ALREADY_ACTIVE', 'A meeting is already planned in this conversation.');
    }
    await PreMeet.updateOne({ _id: cur._id, active: true }, { $set: { active: false, ...(OPEN.includes(cur.status) ? { status: 'EXPIRED' } : {}) } });
  }
  const tz = await timeZoneFor(ctx.context, ctx.parties);
  const slot = await nameThePlace(readSlot(await homeInput(input, ctx.side, ctx.parties.ownerId), tz, now), ctx.side, ctx.parties);
  const { maskContactInfoInText } = require('../utils/phoneMask');
  let m;
  try {
    m = await PreMeet.create({
      ...slot, ...ctx.parties, conversationId: ctx.conv._id, proposedBy: ctx.side, turn: other(ctx.side), status: 'PENDING',
      postId: (ctx.context && ctx.context.postId) || null, applicationId: (ctx.context && ctx.context.applicationId) || null,
      note: str(maskContactInfoInText(str(input && input.note, 300)), 300), history: [{ ...slot, by: ctx.side, at: now }],
    });
  } catch (e) {
    if (e && e.code === 11000) { const w = await PreMeet.findOne({ conversationId: ctx.conv._id, active: true }); return { meet: await shownView2912(w, sideIn2912(w, ctx.mine), now), already: true }; }
    throw e;
  }
  await syncCard(m, ctx.conv, ctx.side);
  await notify(m, other(ctx.side), 'pre_meet_proposed');
  return { meet: await shownView2912(m, ctx.side, now) };
}

async function act(meetId, user, action, input = {}, now = new Date()) {
  if (!mongoose.Types.ObjectId.isValid(String(meetId))) fail(400, 'MEET_BAD_ID', 'Invalid meeting.');
  const PreMeet = require('../models/PreMeet667');
  const m = await PreMeet.findById(meetId);
  if (!m) fail(404, 'MEET_NOT_FOUND', 'Meeting not found.');
  const mine = new Set([...(await identity599.identityIds(String(user && user.id)))].map(String));
  const side = mine.has(String(m.ownerId)) ? 'owner' : (mine.has(String(m.providerId)) ? 'provider' : null);
  if (!side) fail(403, 'MEET_FORBIDDEN', 'You are not part of this meeting.');
  const v = view(m, side, now);
  const same = { accept: 'ACCEPTED', decline: 'DECLINED', cancel: 'CANCELLED' }[action];
  if (same && m.status === same) return { meet: await shownView2912(m, side, now), already: true };
  if (!(action in v.can)) fail(400, 'MEET_BAD_ACTION', 'Unknown action.');
  if (!v.can[action]) fail(409, v.status === 'EXPIRED' ? 'MEET_EXPIRED' : 'MEET_NOT_ALLOWED', 'This is no longer possible.');
  const conv = await identity599.resolveConversation(String(m.conversationId));
  if (!conv) fail(404, 'MEET_NO_CONVERSATION', 'Conversation not found.');
  const was = { _id: m._id, active: true, status: m.status, turn: m.turn, updatedAt: m.updatedAt };
  let set; let push = null; let type = null;
  if (action === 'accept') {
    const left = new Date(m.startAt) - now; // rappel inutile si la confirmation arrive après son heure
    set = { status: 'ACCEPTED', turn: '', acceptedAt: now, ...(left < DAY ? { 'reminders.h24': now } : {}), ...(left < HOUR ? { 'reminders.h1': now } : {}) };
    type = 'pre_meet_accepted';
  } else if (action === 'decline') { set = { status: 'DECLINED', turn: '', active: false, endedBy: side }; type = 'pre_meet_declined'; }
  else if (action === 'cancel') { set = { status: 'CANCELLED', turn: '', active: false, endedBy: side }; type = 'pre_meet_cancelled'; }
  else if (action === 'reschedule') {
    await assertAllowed({ parties: { ownerId: String(m.ownerId), providerId: String(m.providerId) }, side });
    // Lieu inchangé (seule l'heure bouge, y compris depuis une app qui renvoie le lieu affiché) : un domicile reste un domicile.
    const typed = str(input.placeLabel, 300);
    const samePlace = input.placeKind !== 'home' && (!typed || typed === m.placeLabel || typed === shownPlace(m));
    const base = samePlace && m.placeKind === 'home'
      ? { ...input, placeKind: 'home', homeAddress: m.homeAddress, homeLabel: m.placeLabel }
      : await homeInput({ placeLabel: m.placeLabel, lat: m.lat, lng: m.lng, ...input }, side, m.ownerId);
    const slot = await nameThePlace(readSlot({ durationMin: m.durationMin, ...base }, m.tz, now), side, m);
    set = { ...slot, status: 'RESCHEDULE_PROPOSED', turn: other(side), acceptedAt: null, reminders: { h24: null, h1: null, a30: null, a24: null, a48: null } };
    push = { history: { ...slot, by: side, at: now } }; type = 'pre_meet_rescheduled';
  } else { // outcome
    const o = str(input.outcome, 20);
    if (!['happened', 'postponed', 'not_happened', 'stop'].includes(o)) fail(400, 'MEET_BAD_OUTCOME', 'Unknown answer.');
    // Une réponse par côté. Celle du propriétaire clôt la rencontre ; celle du prestataire laisse le propriétaire répondre.
    // « Je ne souhaite pas continuer » n'est jamais annoncé à l'autre : rien n'est refusé à sa place.
    set = { [`outcomes.${side}`]: o, outcomeAt: now };
    if (side === 'owner') Object.assign(set, { outcome: o, outcomeBy: side, active: false, status: o === 'happened' || o === 'stop' ? 'COMPLETED' : 'NO_SHOW' });
    else if (!m.outcome) Object.assign(set, { outcome: o, outcomeBy: side });
  }
  const next = await PreMeet.findOneAndUpdate(was, { $set: set, ...(push ? { $push: push } : {}) }, { returnDocument: 'after' });
  if (!next) fail(409, 'MEET_CHANGED', 'This meeting has just changed. Please check it again.');
  if (action === 'outcome') {
    // La carte du fil est lue par les DEUX : elle ne porte aucune réponse, chacun lit la sienne par la route.
    await require('../models/Message').updateOne({ _id: next.messageId }, { $set: { metadata: cardMeta(next) } });
  } else await syncCard(next, conv, side);
  if (type) await notify(next, other(side), type);
  void warmHome676(next);
  return { meet: await shownView2912(next, side, now) };
}

/** Rencontre du fil + de quoi remplir l'écran (service, dates, animal, prix viennent du contexte existant). */
async function forConversation(conversationId, user, now = new Date()) {
  let ctx;
  try { ctx = await load(conversationId, user); } catch (e) {
    // 18/12 (BOB) — simple LECTURE d'un fil entre deux amis : « pas de rencontre ici », pas une erreur (elle remplissait
    // le journal de l'app à chaque ouverture). App et site lisent enabled ≠ true comme « rien à afficher ». Proposer reste 409.
    if (e instanceof MeetError && e.code === 'MEET_NOT_AVAILABLE') return { enabled: false, reason: 'MEET_NOT_AVAILABLE' };
    throw e;
  }
  const m = await require('../models/PreMeet667').findOne({ conversationId: ctx.conv._id }).sort({ active: -1, createdAt: -1 });
  // 2912 (2e contrôle de ZOE) — une rencontre existante est lue du côté qu'ELLE dit. Tant qu'elle est en cours, c'est
  // aussi le côté de l'écran (la fenêtre « autre créneau » s'en sert pour offrir « chez moi », et `act` juge de même) ;
  // sans rencontre en cours, l'écran sert à en proposer une nouvelle : le côté est celui du fil.
  await warmHome676(m, 2500);
  const meet = await shownView2912(m, m ? sideIn2912(m, ctx.mine) : ctx.side, now);
  const live = !!(m && m.active && (meet.status === 'ACCEPTED' || OPEN.includes(meet.status)) && !meet.after);
  let allowed = true;
  try { await assertAllowed(ctx); } catch (e) { if (!(e instanceof MeetError)) throw e; allowed = false; }
  return { enabled: true, side: live ? meet.side : ctx.side, canPropose: allowed && !live, meet, context: ctx.context, tz: await timeZoneFor(ctx.context, ctx.parties) };
}

/** Mes rencontres (accueil, Réservations › Rendez-vous) : à venir d'abord, puis celles qui attendent une réponse. */
async function mine(user, now = new Date()) {
  const ids = [...(await identity599.identityIds(String(user && user.id)))].map(String);
  const list = await require('../models/PreMeet667').find({
    active: true, $or: [{ ownerId: { $in: ids } }, { providerId: { $in: ids } }], startAt: { $gte: new Date(now - 4 * DAY) },
  }).sort({ startAt: 1 }).limit(30);
  // 2912 — les demandes de ces rencontres, lues en UNE fois (illisibles : aucun identifiant de demande n'est rendu).
  const postIds = [...new Set(list.map((m) => (m.postId ? String(m.postId) : '')).filter(Boolean))];
  let posts = new Map();
  try { if (postIds.length) posts = new Map((await require('../models/Post').find({ _id: { $in: postIds } }).select('hidden').lean()).map((p) => [String(p._id), p])); } catch (_) { posts = new Map(); }
  const out = [];
  for (const m of list) {
    const side = ids.includes(String(m.ownerId)) ? 'owner' : 'provider';
    // eslint-disable-next-line no-await-in-loop
    const v = await shownView2912(m, side, now, posts);
    if (v.status === 'EXPIRED') continue;
    void warmHome676(m);
    const who = await peopleOf(m);
    const mineIsOwner = side === 'owner';
    out.push({ ...v, otherName: mineIsOwner ? who.provider : who.owner, otherPhoto: mineIsOwner ? who.providerPhoto : who.ownerPhoto, otherId: idFor(m, other(side)), otherRole: roleOf(m, other(side)), petName: who.pet });
  }
  return out;
}

// ───────────────────────────── rappels ─────────────────────────────
/** Faut-il encore relancer ? Renvoie la raison d'arrêt, ou '' s'il faut continuer. */
async function stopReason(m, now) {
  // Une seule réponse négative, d'un côté ou de l'autre, arrête les relances (jamais « le courant est bien passé ? »).
  const no = [m.outcomes && m.outcomes.owner, m.outcomes && m.outcomes.provider, m.outcome].find((o) => ['postponed', 'not_happened', 'stop'].includes(o));
  if (no) return no;
  if (await isBlocked(m)) return 'blocked'; // 668
  const Booking = require('../models/Booking');
  const A = [...(await identity599.identityIds(String(m.ownerId)))]; const B = [...(await identity599.identityIds(String(m.providerId)))];
  if (await Booking.exists({ ownerId: { $in: A }, $or: [{ sitterId: { $in: B } }, { walkerId: { $in: B } }], createdAt: { $gte: new Date(m.createdAt - 30 * DAY) }, paymentStatus: 'paid' })) return 'paid';
  if (m.postId) {
    const post = await require('../models/Post').findById(m.postId).lean();
    if (!post || post.hidden === true || post.status === 'closed') return 'request_closed';
    const w = require('../utils/slotWindow663').slotWindow(post, m.tz);
    if (w && w.end && new Date(w.end) <= now) return 'dates_passed';
    const apps = await require('../models/Application').find({ postId: m.postId, status: 'accepted', archivedAt: null }).select('sitterId walkerId').lean();
    if (apps.some((a) => !B.map(String).includes(String(a.sitterId || a.walkerId)))) return 'other_chosen';
    if (m.applicationId && await require('../models/Application').exists({ _id: m.applicationId, status: 'rejected' })) return 'declined';
  }
  return '';
}
const isQuiet = (now, tz) => {
  try { const h = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone: tz }).format(now)) % 24; return h >= 22 || h < 8; } catch (_) { return false; }
};
const sameLocalDay = (a, b, tz) => {
  if (!tz) return false;
  try { const f = new Intl.DateTimeFormat('en-CA', { timeZone: tz }); return f.format(a) === f.format(b); } catch (_) { return false; }
};
/** Le rappel dû maintenant pour cette rencontre ('' = aucun). Pure. Un seul à la fois, jamais de rattrapage en rafale. */
function dueStep(m, now) {
  const t = now.getTime(); const start = new Date(m.startAt).getTime(); const end = start + (m.durationMin || 30) * MIN; const r = m.reminders || {};
  if (m.status === 'ACCEPTED' && t < start) {
    if (!r.h1 && t >= start - HOUR) return 'h1';
    // 668 — le texte dit « Demain » : jamais le jour même (rencontre à 22 h 30, rappel retenu la nuit jusqu'à 8 h).
    if (!r.h24 && !r.h1 && t >= start - DAY && t < start - 2 * HOUR && !sameLocalDay(t, start, m.tz)) return 'h24';
    return '';
  }
  if (t < end) return '';
  if (!r.a48 && t >= end + 2 * DAY) return 'a48';
  if (!r.a24 && !r.a48 && t >= end + DAY) return 'a24';
  if (!r.a30 && !r.a24 && !r.a48 && t >= end + 30 * MIN) return 'a30';
  return '';
}

async function tick(now = new Date()) {
  const rep = { expired: 0, sent: [], stopped: 0 };
  if (!enabled()) return rep;
  const PreMeet = require('../models/PreMeet667');
  const ex = await PreMeet.updateMany({ active: true, status: { $in: OPEN }, startAt: { $lte: now } }, { $set: { active: false, status: 'EXPIRED', turn: '' } });
  rep.expired = ex.modifiedCount || 0;
  const list = await PreMeet.find({
    startAt: { $gte: new Date(now - 4 * DAY), $lte: new Date(now.getTime() + DAY) },
    $or: [{ active: true, status: 'ACCEPTED' }, { status: 'COMPLETED', outcome: 'happened' }],
  }).limit(500);
  for (const m of list) {
    try {
      const step = dueStep(m, now);
      if (!step) continue;
      const after = step[0] === 'a';
      if (step !== 'h1' && isQuiet(now, m.tz)) continue; // gardé pour le matin, pas perdu
      if (after) {
        const why = await stopReason(m, now);
        if (why) { await PreMeet.updateOne({ _id: m._id }, { $set: { 'reminders.a30': m.reminders.a30 || now, 'reminders.a24': now, 'reminders.a48': now, active: false } }); rep.stopped += 1; continue; }
      }
      // Réservé AVANT l'envoi : deux serveurs ne peuvent pas envoyer le même rappel.
      const mineNow = await PreMeet.findOneAndUpdate({ _id: m._id, status: m.status, [`reminders.${step}`]: null }, { $set: { [`reminders.${step}`]: now, ...(step === 'a48' ? { active: false } : {}) } }, { returnDocument: 'after' });
      if (!mineNow) continue;
      // 668 — l'un a bloqué l'autre : rappel consommé sans bruit (il ne repart pas en retard si le blocage est levé).
      if (!after && await isBlocked(m)) { rep.stopped += 1; continue; }
      if (!after) { await notify(m, 'owner', `pre_meet_${step}`); await notify(m, 'provider', `pre_meet_${step}`); }
      else {
        await notify(m, 'owner', 'pre_meet_after_owner');
        if (step === 'a30') await notify(m, 'provider', `pre_meet_after_${m.providerRole}`);
      }
      rep.sent.push({ id: String(m._id), step });
    } catch (e) { logger.warn(`[rencontre667] ${m && m._id} : ${e && e.message}`); }
  }
  return rep;
}

/**
 * 25/12 (BOB, Daniel « Oui, corrige-les ») — réécrit le texte d'une carte DÉJÀ envoyée avec la formule d'aujourd'hui, pour les seules
 * rencontres désignées et encore en attente. Rien d'autre ne bouge : ni la date, ni le « non lu », ni une notification.
 * Essai à blanc sauf `apply`.
 */
async function refreshText2512(ids, { apply = false } = {}) {
  const Message = require('../models/Message'); const Conversation = require('../models/Conversation');
  const out = [];
  for (const id of ids) {
    const m = await require('../models/PreMeet667').findById(id).lean();
    const msg = m && m.messageId ? await Message.findById(m.messageId).select('body deletedAt').lean() : null;
    if (!m || !msg || msg.deletedAt || !m.turn || !OPEN.includes(m.status) || new Date(m.startAt) <= new Date()) { out.push({ id, skipped: true }); continue; }
    const after = plainText(m, await langOf(roleOf(m, m.turn), idFor(m, m.turn)));
    const row = { id, before: msg.body, after, changed: msg.body !== after, applied: false };
    if (apply && row.changed) {
      const w = await Message.updateOne({ _id: msg._id, body: msg.body }, { $set: { body: after } }, { timestamps: false });
      row.applied = w.modifiedCount === 1;
      // L'aperçu de la liste, seulement s'il montre encore ce message.
      if (row.applied) await Conversation.updateOne({ _id: m.conversationId, lastMessage: msg.body }, { $set: { lastMessage: after } }, { timestamps: false });
    }
    out.push(row);
  }
  return out;
}

let timer = null; let busy = false;
function startPreMeetScheduler(opts = {}) {
  if (timer) return;
  const run = async () => { if (busy) return; busy = true; try { await tick(); } catch (e) { logger.warn(`[rencontre667] passage : ${e && e.message}`); } finally { busy = false; } };
  timer = setInterval(run, opts.intervalMs || 5 * MIN);
  if (typeof timer.unref === 'function') timer.unref();
}
const stopPreMeetScheduler = () => { if (timer) { clearInterval(timer); timer = null; } };

module.exports = { enabled, homeEnabled, shownPlace, MeetError, KIND, propose, act, forConversation, mine, view, dueStep, stopReason, tick, toInstant, plainText, refreshText2512, startPreMeetScheduler, stopPreMeetScheduler };
