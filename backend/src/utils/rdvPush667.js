'use strict';
/**
 * 667 (14/12/2026, paquet « HoPetSit-Push » de Daniel) — les notifications de rendez-vous parlent de l'animal et de la
 * personne : « Garde de Milo confirmée · Inès gardera Milo… », « Milo sort dans 30 min · Rendez-vous avec Inès à 17 h ».
 *
 *   · `build667` (à l'envoi) lit la réservation une fois et range tout dans `data.push667` (une chaîne JSON) ;
 *   · `render667` (à l'envoi ET à chaque lecture de la cloche) écrit le texte dans la langue du lecteur ;
 *   · prénom, animal ou heure inconnus, plusieurs animaux → null : le texte d'avant est gardé, jamais un trou ;
 *   · rappel de balade et départ de balade : grande image et deux boutons (`rich667`), pour les apps ≥ 667.
 *
 * Types, destinataires et moments d'envoi ne changent pas. Coupe-circuits sans republier : PUSH_NAMES_667=off (textes
 * d'avant), PUSH_RICH_667=off (ni image ni boutons).
 */
const logger = require('./logger');

const on = (name) => String(process.env[name] || '').trim().toLowerCase() !== 'off';
const RICH_MIN_BUILD_667 = 667;
const IMAGE_URL_667 = 'https://www.hopetsit.com/push/balade.jpg';
const KIND = { handover_pickup_soon: 'soon', booking_paid_owner: 'paidOwner', booking_paid: 'paidProvider', walk_started: 'walkStarted' };
const INTL = { fr: 'fr-FR', en: 'en-US', es: 'es-ES', de: 'de-DE', it: 'it-IT', pt: 'pt-PT', ko: 'ko-KR', ja: 'ja-JP', pl: 'pl-PL' };
const lang = (l) => { const x = String(l || '').toLowerCase().slice(0, 2); return INTL[x] ? x : 'en'; };

// {pet} l'animal, {of} « de Milo » / « d'Oscar » (français), {other} le prénom, {m} minutes, {time} heure, {when} date.
const T = {
  fr: {
    soonWalk: ['{pet} sort dans {m} min', 'Rendez-vous avec {other} à {time}.'], soonCare: ['Garde {of} dans {m} min', 'Rendez-vous avec {other} à {time}.'],
    ownerWalk: ['Balade {of} confirmée', '{other} promènera {pet} : {when}.'], ownerCare: ['Garde {of} confirmée', '{other} gardera {pet} : {when}.'],
    provWalk: ['Balade {of} confirmée', '{other} a payé. Rendez-vous : {when}. Le jour J, appuie sur « Saisir le code ».'],
    provCare: ['Garde {of} confirmée', '{other} a payé. Rendez-vous : {when}. Le jour J, appuie sur « Saisir le code ».'],
    started: ['{pet} est en balade', 'En route avec {other} ! Suis le trajet en direct sur la PawMap.'], open: 'Voir la balade', write: 'Écrire à {other}',
  },
  en: {
    soonWalk: ["{pet}'s walk is in {m} min", 'Meet {other} at {time}.'], soonCare: ["{pet}'s pet sitting is in {m} min", 'Meet {other} at {time}.'],
    ownerWalk: ["{pet}'s walk is confirmed", '{other} will walk {pet}: {when}.'], ownerCare: ["{pet}'s pet sitting is confirmed", '{other} will look after {pet}: {when}.'],
    provWalk: ["{pet}'s walk is confirmed", '{other} has paid. When: {when}. On the day, tap "Enter the code".'],
    provCare: ["{pet}'s pet sitting is confirmed", '{other} has paid. When: {when}. On the day, tap "Enter the code".'],
    started: ['{pet} is out for a walk', 'On the way with {other}! Follow the route live on the PawMap.'], open: 'See the walk', write: 'Message {other}',
  },
  es: {
    soonWalk: ['{pet} sale en {m} min', 'Cita con {other} a las {time}.'], soonCare: ['Cuidado de {pet} en {m} min', 'Cita con {other} a las {time}.'],
    ownerWalk: ['Paseo de {pet} confirmado', '{other} paseará a {pet}: {when}.'], ownerCare: ['Cuidado de {pet} confirmado', '{other} cuidará de {pet}: {when}.'],
    provWalk: ['Paseo de {pet} confirmado', '{other} ha pagado. Cita: {when}. Ese día, pulsa «Introducir el código».'],
    provCare: ['Cuidado de {pet} confirmado', '{other} ha pagado. Cita: {when}. Ese día, pulsa «Introducir el código».'],
    started: ['{pet} está de paseo', '¡En camino con {other}! Sigue el recorrido en directo en la PawMap.'], open: 'Ver el paseo', write: 'Escribir a {other}',
  },
  de: {
    soonWalk: ['{pet} geht in {m} Min. raus', 'Treffen mit {other} um {time}.'], soonCare: ['Betreuung von {pet} in {m} Min.', 'Treffen mit {other} um {time}.'],
    ownerWalk: ['Spaziergang von {pet} bestätigt', '{other} geht mit {pet} Gassi: {when}.'], ownerCare: ['Betreuung von {pet} bestätigt', '{other} passt auf {pet} auf: {when}.'],
    provWalk: ['Spaziergang von {pet} bestätigt', '{other} hat bezahlt. Termin: {when}. Tippe an dem Tag auf „Code eingeben“.'],
    provCare: ['Betreuung von {pet} bestätigt', '{other} hat bezahlt. Termin: {when}. Tippe an dem Tag auf „Code eingeben“.'],
    started: ['{pet} ist unterwegs', 'Los geht’s mit {other}! Verfolge die Route live auf der PawMap.'], open: 'Spaziergang ansehen', write: '{other} schreiben',
  },
  it: {
    soonWalk: ['{pet} esce tra {m} min', 'Appuntamento con {other} alle {time}.'], soonCare: ['Custodia di {pet} tra {m} min', 'Appuntamento con {other} alle {time}.'],
    ownerWalk: ['Passeggiata di {pet} confermata', '{other} porterà a spasso {pet}: {when}.'], ownerCare: ['Custodia di {pet} confermata', '{other} si prenderà cura di {pet}: {when}.'],
    provWalk: ['Passeggiata di {pet} confermata', '{other} ha pagato. Appuntamento: {when}. Quel giorno, tocca «Inserisci il codice».'],
    provCare: ['Custodia di {pet} confermata', '{other} ha pagato. Appuntamento: {when}. Quel giorno, tocca «Inserisci il codice».'],
    started: ['{pet} è a passeggio', 'In cammino con {other}! Segui il percorso in diretta sulla PawMap.'], open: 'Vedi la passeggiata', write: 'Scrivi a {other}',
  },
  pt: {
    soonWalk: ['{pet} sai daqui a {m} min', 'Encontro com {other} às {time}.'], soonCare: ['Cuidados de {pet} daqui a {m} min', 'Encontro com {other} às {time}.'],
    ownerWalk: ['Passeio de {pet} confirmado', '{other} vai passear {pet}: {when}.'], ownerCare: ['Cuidados de {pet} confirmados', '{other} vai cuidar de {pet}: {when}.'],
    provWalk: ['Passeio de {pet} confirmado', '{other} já pagou. Encontro: {when}. Nesse dia, toca em «Introduzir o código».'],
    provCare: ['Cuidados de {pet} confirmados', '{other} já pagou. Encontro: {when}. Nesse dia, toca em «Introduzir o código».'],
    started: ['{pet} está a passear', 'A caminho com {other}! Segue o percurso em direto na PawMap.'], open: 'Ver o passeio', write: 'Escrever a {other}',
  },
  ko: {
    soonWalk: ['{m}분 뒤 {pet} 산책', '{time}에 {other}님과 만나요.'], soonCare: ['{m}분 뒤 {pet} 돌봄', '{time}에 {other}님과 만나요.'],
    ownerWalk: ['{pet} 산책이 확정됐어요', '{other}님이 {pet}와(과) 산책해요: {when}.'], ownerCare: ['{pet} 돌봄이 확정됐어요', '{other}님이 {pet}을(를) 돌봐요: {when}.'],
    provWalk: ['{pet} 산책이 확정됐어요', '{other}님이 결제했어요. 일정: {when}. 당일에는 「코드 입력」을 눌러 주세요.'],
    provCare: ['{pet} 돌봄이 확정됐어요', '{other}님이 결제했어요. 일정: {when}. 당일에는 「코드 입력」을 눌러 주세요.'],
    started: ['{pet} 산책 중', '{other}님과 출발했어요! PawMap에서 실시간으로 경로를 볼 수 있어요.'], open: '산책 보기', write: '{other}님에게 메시지',
  },
  ja: {
    soonWalk: ['あと{m}分で{pet}のお散歩', '{time}に{other}さんと待ち合わせです。'], soonCare: ['あと{m}分で{pet}のお世話', '{time}に{other}さんと待ち合わせです。'],
    ownerWalk: ['{pet}のお散歩が確定しました', '{other}さんが{pet}とお散歩します：{when}。'], ownerCare: ['{pet}のお世話が確定しました', '{other}さんが{pet}をお世話します：{when}。'],
    provWalk: ['{pet}のお散歩が確定しました', '{other}さんの支払いが済みました。日時：{when}。当日は「コードを入力」をタップしてください。'],
    provCare: ['{pet}のお世話が確定しました', '{other}さんの支払いが済みました。日時：{when}。当日は「コードを入力」をタップしてください。'],
    started: ['{pet}はお散歩中', '{other}さんと出発しました！PawMapでルートをリアルタイムに見られます。'], open: 'お散歩を見る', write: '{other}さんに連絡',
  },
  pl: {
    soonWalk: ['{pet} wychodzi za {m} min', 'Spotkanie z: {other}, godz. {time}.'], soonCare: ['Opieka ({pet}) za {m} min', 'Spotkanie z: {other}, godz. {time}.'],
    ownerWalk: ['Spacer potwierdzony: {pet}', '{other} wyprowadzi na spacer: {pet}, {when}.'], ownerCare: ['Opieka potwierdzona: {pet}', '{other} zaopiekuje się: {pet}, {when}.'],
    provWalk: ['Spacer potwierdzony: {pet}', 'Płatność od: {other}. Termin: {when}. Tego dnia kliknij „Wpisz kod”.'],
    provCare: ['Opieka potwierdzona: {pet}', 'Płatność od: {other}. Termin: {when}. Tego dnia kliknij „Wpisz kod”.'],
    started: ['{pet} jest na spacerze', 'W drodze: {other}! Śledź trasę na żywo na PawMap.'], open: 'Zobacz spacer', write: 'Napisz: {other}',
  },
};

const firstName = (v) => String(v || '').trim().split(/\s+/)[0].slice(0, 24);
const frHour = (s) => s.replace(/(\d{1,2}):(\d{2})/g, (_, h, m) => `${Number(h)} h${m === '00' ? '' : ` ${m}`}`);

/** « 17 h », « 5:00 PM »… heure du lieu. */
function timeText667(ms, tz, l) {
  const k = lang(l);
  const s = new Intl.DateTimeFormat(INTL[k], { hour: 'numeric', minute: '2-digit', timeZone: tz }).format(new Date(ms));
  return k === 'fr' ? frHour(s) : s;
}

/** « samedi 19 décembre, 10 h – 18 h », « 17–19 décembre », « samedi 19 décembre »… */
function whenText667(p, l) {
  const k = lang(l); const tz = p.tz;
  const a = new Date(p.a); const z = p.z ? new Date(p.z) : null;
  const day = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(d);
  if (z && day(a) !== day(z)) return new Intl.DateTimeFormat(INTL[k], { day: 'numeric', month: 'long', timeZone: tz }).formatRange(a, z);
  const base = { weekday: 'long', day: 'numeric', month: 'long', timeZone: tz };
  if (p.d) return new Intl.DateTimeFormat(INTL[k], base).format(a);
  const f = new Intl.DateTimeFormat(INTL[k], { ...base, hour: 'numeric', minute: '2-digit' });
  const s = z && z > a && p.s === 'care' ? f.formatRange(a, z) : f.format(a);
  return k === 'fr' ? frHour(s) : s;
}

const parse = (raw) => {
  if (!raw) return null;
  try { const p = typeof raw === 'string' ? JSON.parse(raw) : raw; return p && p.k && p.pet && p.other ? p : null; } catch (_) { return null; }
};
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => (v[k] == null ? '' : String(v[k])));

/** Titre et corps dans la langue du lecteur, ou null (→ texte d'avant). Pure. */
function render667(raw, locale) {
  const p = parse(raw);
  if (!p || !on('PUSH_NAMES_667')) return null;
  try {
    const t = T[lang(locale)]; const w = p.s === 'walk';
    const pair = { soon: w ? t.soonWalk : t.soonCare, paidOwner: w ? t.ownerWalk : t.ownerCare, paidProvider: w ? t.provWalk : t.provCare, walkStarted: t.started }[p.k];
    if (!pair) return null;
    const v = {
      pet: p.pet, other: p.other, m: p.m,
      of: /^[aeiouàâäéèêëîïôöùûü]/i.test(p.pet) ? `d'${p.pet}` : `de ${p.pet}`,
      time: pair[1].includes('{time}') ? timeText667(p.a, p.tz, locale) : '',
      when: pair[1].includes('{when}') ? whenText667(p, locale) : '',
    };
    return { title: fill(pair[0], v), body: fill(pair[1], v) };
  } catch (e) {
    logger.warn(`[push667] texte : ${e && e.message ? e.message : e}`);
    return null;
  }
}

// Une annonce de paiement n'attend jamais un prénom : au-delà de ce délai (base lente ou coupée), texte d'avant.
const READ_BUDGET_MS = 2000;
async function within(ms, work) {
  if (require('mongoose').connection.readyState !== 1) return null;
  let timer;
  try {
    return await Promise.race([work(), new Promise((resolve) => { timer = setTimeout(() => resolve(null), ms); if (timer.unref) timer.unref(); })]);
  } finally { clearTimeout(timer); }
}

/** Range l'animal, le prénom et l'heure du rendez-vous dans une chaîne ; null s'il manque quoi que ce soit. */
const build667 = (args = {}) => (KIND[String(args.type || '')] ? within(READ_BUDGET_MS, () => readBooking667(args)) : Promise.resolve(null));
async function readBooking667({ type, role, data, now = Date.now() } = {}) {
  const k = KIND[String(type || '')];
  const id = String((data && data.bookingId) || '');
  if (!k || !on('PUSH_NAMES_667') || !/^[a-f0-9]{24}$/i.test(id)) return null;
  try {
    const M = (n) => require(`../models/${n}`);
    const b = await M('Booking').findById(id).lean();
    if (!b) return null;
    const ids = (b.petIds || []).filter(Boolean);
    if (ids.length !== 1) return null; // plusieurs animaux : le texte général reste juste
    const provRole = b.walkerId ? 'Walker' : 'Sitter';
    const [pet, owner, provider] = await Promise.all([
      M('Pet').findById(ids[0]).select('petName').lean(),
      M('Owner').findById(b.ownerId).select('name location country').lean(),
      M(provRole).findById(b.walkerId || b.sitterId).select('name').lean(),
    ]);
    const other = firstName((role === 'owner' ? provider : owner || {})?.name);
    const petName = String((pet && pet.petName) || '').trim().slice(0, 24);
    if (!petName || !other) return null;
    const rdv = require('./rdvDay661');
    const ctl = require('../controllers/bookingController');
    const dayOnly = rdv.isDayOnly(b);
    const win = dayOnly ? rdv.dayWindow(b, owner) : null;
    if (dayOnly && !win) return null;
    const noon = (d) => new Date(d).getTime() + 12 * 3600 * 1000; // « jour seul » : midi, jamais la veille au soir
    const a = dayOnly ? noon(win.opensAt) : ctl.resolveBookingStartDate(b).getTime();
    const z = dayOnly ? new Date(win.closesAt).getTime() : (b.endDate || /[-–]/.test(String(b.timeSlot || '')) ? ctl.resolveBookingEndDate(b).getTime() : 0);
    if (!Number.isFinite(a)) return null;
    if (k === 'soon' && (dayOnly || a <= now)) return null;
    return JSON.stringify({
      k, pet: petName, other, a, z: Number.isFinite(z) && z > a ? z : 0, d: dayOnly ? 1 : 0,
      tz: rdv.bookingTimeZone(b, owner),
      s: require('./requestAlertText612').isWalkingService(b.serviceType) ? 'walk' : 'care',
      ...(k === 'soon' ? { m: Math.max(1, Math.round((a - now) / 60000)) } : {}),
    });
  } catch (e) {
    logger.warn(`[push667] réservation ${id} : ${e && e.message ? e.message : e}`);
    return null;
  }
}

/** Grande image et boutons : rappel et départ d'une BALADE. `chat` = conversation des deux, si elle existe. */
async function rich667({ type, data, locale } = {}) {
  const p = parse(data && data.push667);
  if (!p || p.s !== 'walk' || !['soon', 'walkStarted'].includes(p.k) || !on('PUSH_RICH_667')) return null;
  const t = T[lang(locale)];
  let chat = '';
  try {
    const c = await within(READ_BUDGET_MS, async () => {
      const b = await require('../models/Booking').findById(data.bookingId).select('ownerId sitterId walkerId').lean();
      return b && require('../models/Conversation').findOne({ ownerId: b.ownerId, ...(b.walkerId ? { walkerId: b.walkerId } : { sitterId: b.sitterId }) }).select('_id').lean();
    });
    if (c) chat = `/chat/${c._id}`;
  } catch (_) { /* pas de conversation : un seul bouton */ }
  return {
    ttlSec: p.k === 'soon' ? Math.max(60, p.m * 60) : 0, // « dans 30 min » ne doit pas arriver deux heures plus tard
    image: IMAGE_URL_667,
    data: { rich667: 'walk', open667: t.open, ...(chat ? { write667: fill(t.write, { other: p.other }), chat667: chat } : {}) },
  };
}

/** Ce qu'un appareil sait afficher : 'data' (Android ≥ 667), 'ios' (iPhone ≥ 667), 'image' (Android d'avant), '' sinon. */
function capability667(platform, build) {
  const p = String(platform || '').toLowerCase();
  if (p === 'android') return Number(build) >= RICH_MIN_BUILD_667 ? 'data' : 'image';
  return p === 'ios' && Number(build) >= RICH_MIN_BUILD_667 ? 'ios' : '';
}

module.exports = { T, KIND, RICH_MIN_BUILD_667, IMAGE_URL_667, build667, render667, rich667, capability667, timeText667, whenText667 };
