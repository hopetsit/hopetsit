'use strict';

/**
 * 667 (17/12/2026, mission « argent ») — LE PROPRIÉTAIRE CHANGE LES DATES (ou le service) : deux trous fermés.
 *
 * 1. CANDIDAT DÉJÀ CHOISI, PAS ENCORE PAYÉ. Depuis le 16/12 les candidatures en attente sont recalculées, mais pas celle
 *    qui est « acceptée » : la demande disait 15 jours, la réservation à payer restait à 1 jour, à l'ancien prix et aux
 *    anciennes dates. Maintenant la candidature ET la réservation suivent (même moteur, même devise, même commission),
 *    sous le verrou de paiement ; une page de paiement ouverte à l'ancien prix est fermée (aucun argent n'a bougé).
 *    Paiement en cours ou fait → la modification est refusée AVANT d'être enregistrée (`preflight`).
 * 2. LE PRESTATAIRE N'ÉTAIT PAS PRÉVENU. Il reçoit une notification (cloche + téléphone, jamais d'e-mail) : nouvelles
 *    dates, ce qu'il touche maintenant, et « le prix convenu valait pour les anciennes dates » si un accord tombe.
 *
 * Aucune réservation payée n'est jamais touchée. Coupe-circuit : CHOSEN_REPRICE_667=off (1) et DATES_NOTIFY_667=off (2).
 */
const logger = require('../utils/logger');
const engine = require('../utils/pricingEngine620');

const off = (name) => /^(off|0|false|no)$/i.test(String(process.env[name] || '').trim());
const idOf = (v) => String(v && v._id ? v._id : v || '');
const RATES = 'name firstName hourlyRate dailyRate weeklyRate monthlyRate visitRate visitDurationMinutes walkRates currency country countryCode location isTopSitter isTopWalker appLocale language';
const providerOf = (app) => ({ role: app.walkerId ? 'walker' : 'sitter', id: idOf(app.walkerId || app.sitterId) });
const loadProvider = ({ role, id }) => (role === 'walker' ? require('../models/Walker') : require('../models/Sitter')).findById(id).select(RATES).lean();

/** Candidature choisie (réservation « agreed », non payée) de cette demande, ou null. */
async function chosenOf(postId) {
  const Application = require('../models/Application');
  const Booking = require('../models/Booking');
  const apps = await Application.find({ postId, status: 'accepted', bookingId: { $ne: null } }).sort({ updatedAt: -1 }).limit(5);
  for (const app of apps) {
    if (app.archivedAt) continue;
    // eslint-disable-next-line no-await-in-loop
    const b = await Booking.findById(app.bookingId).select('status paymentStatus paidAt pricing').lean();
    if (b && b.status === 'agreed' && b.paymentStatus !== 'paid' && !b.paidAt) return { app, booking: b };
  }
  return null;
}

/**
 * AVANT d'enregistrer de nouvelles dates : un paiement est-il en cours sur le candidat choisi ?
 * @returns {Promise<{ok:true}|{ok:false, status:number, body:object}>}
 */
async function preflight(postId, deps = {}) {
  if (off('CHOSEN_REPRICE_667')) return { ok: true };
  try {
    const chosen = await chosenOf(postId);
    if (!chosen) return { ok: true };
    const st = await require('./priceOffer2211').chosenState663(chosen.app, { deps });
    if (st.ok) return { ok: true };
    const paid = st.code === 'OFFER_ALREADY_PAID';
    if (!paid && st.code !== 'OFFER_PAYMENT_IN_PROGRESS') return { ok: true };
    return {
      ok: false, status: 409,
      body: paid
        ? { error: 'This reservation is already paid and can no longer be edited.', code: 'POST_PAID_LOCKED' }
        : { error: 'A payment is in progress for this request. Try again in a moment.', code: 'PAYMENT_IN_PROGRESS' },
    };
  } catch (e) {
    logger.warn(`[dates667] contrôle avant modification (demande ${postId}) : ${e && e.message ? e.message : e}`);
    return { ok: true };
  }
}

/** 677 — le lieu de la demande, à écrire sur la candidature choisie et sur sa réservation ({} si la demande n'en dit pas). */
const placeOf677 = (post) => require('../utils/serviceLocation587').copyServiceLocation(post, {});

/**
 * 677 (D7, décision de BOB : « la demande fait foi tant que rien n'est payé ») — le lieu a changé mais PAS le prix (point de
 * rendez-vous corrigé, ou prix convenu toujours valable) : le candidat choisi et sa réservation non payée prennent le lieu, sous
 * le même verrou de paiement et la même condition que le recalcul du prix. Paiement fait ou en cours : rien ne bouge.
 */
async function placeChosen(post, { deps = {}, now = new Date() } = {}) {
  if (off('CHOSEN_REPRICE_667') || !post) return false;
  try {
    const place = placeOf677(post);
    const chosen = place.serviceLocation ? await chosenOf(post._id) : null;
    if (!chosen) return false;
    const { app } = chosen;
    const Booking = require('../models/Booking');
    const done = await require('./priceOffer2211').underPaymentLock663(app, {
      deps, now, closeOpen: 'always',
      fn: async (booking, token) => {
        const w = await Booking.updateOne({ _id: booking._id, status: 'agreed', paymentStatus: { $ne: 'paid' }, 'paymentIntentLock661.token': token }, { $set: place });
        if (!w || !w.matchedCount) return false;
        Object.assign(app, place);
        await app.save();
        return true;
      },
    });
    if (!done.ok || done.value !== true) { logger.error(`[dates667] lieu NON écrit sur la réservation ${idOf(app.bookingId)} (${done.code || 'a bougé'}) : demande ${post._id}`); return false; }
    return true;
  } catch (e) {
    logger.error(`[dates667] lieu du candidat choisi, demande ${post && post._id} : ${e && e.message ? e.message : e}`);
    return false;
  }
}

/**
 * Recalcule le candidat choisi et sa réservation non payée. Jamais d'exception.
 * @returns {Promise<null|{applicationId:string, bookingId:string, before:number, after:number|null, released:boolean, negotiationDropped:boolean, state:string}>}
 */
async function repriceChosen(post, { deps = {}, now = new Date(), placeMoved = false } = {}) {
  if (off('CHOSEN_REPRICE_667') || !post || engine.effectiveDateMode(post) === 'tbd') return null;
  const place = placeMoved ? placeOf677(post) : {}; // 677 — le lieu d'après va avec le prix d'après, dans la même écriture
  try {
    const chosen = await chosenOf(post._id);
    if (!chosen) return null;
    const { app } = chosen;
    const offers = require('./priceOffer2211');
    const before = Number(chosen.booking.pricing && chosen.booking.pricing.totalPrice) || 0;
    const negotiationDropped = !!(app.pricing && app.pricing.negotiated2211 === true) && !offers.isNegotiatedValid(app, post);
    if (offers.isNegotiatedValid(app, post)) { // mêmes dates, même service : le prix convenu tient
      if (placeMoved) await placeChosen(post, { deps, now });
      return null;
    }
    const who = providerOf(app);
    const provider = await loadProvider(who);
    if (!provider) return null;
    offers.dropNegotiated(app, 'request_changed', now);
    const pricing = require('./applicationRepricing620').priceApplication({ application: app, post, provider, providerRole: who.role });
    const key = engine.mainService(post) || app.serviceType;
    const out = { applicationId: idOf(app), bookingId: idOf(app.bookingId), before, after: pricing ? pricing.totalPrice : null, released: !pricing, negotiationDropped, state: 'ok' };
    const Booking = require('../models/Booking');
    const done = await offers.underPaymentLock663(app, {
      deps, now, closeOpen: 'always',
      fn: async (booking, token) => {
        const guard = { _id: booking._id, status: 'agreed', paymentStatus: { $ne: 'paid' }, 'paymentIntentLock661.token': token };
        if (!pricing) {
          // Plus aucun tarif pour le nouveau service : le choix est rendu, la candidature repasse « tarif à venir ».
          const w = await Booking.updateOne(guard, { $set: { status: 'cancelled', paymentStatus: 'cancelled' } });
          if (!w || !w.modifiedCount) return false;
          app.status = 'pending';
          app.bookingId = null;
          app.serviceType = key;
          Object.assign(app, place);
          app.pricing = { ...require('./applicationRepricing620').indicativePricing({ post, provider, providerRole: who.role, serviceType: key }), currency: app.pricing && app.pricing.currency, stale: true };
          await app.save();
          await require('../models/Post').updateOne({ _id: post._id, 'reservedBy.bookingId': booking._id }, { $set: { 'reservedBy.bookingId': null, 'reservedBy.providerId': null, 'reservedBy.providerRole': null, 'reservedBy.providerName': '', 'reservedBy.reservedAt': null } });
          return true;
        }
        app.serviceType = key;
        app.houseSittingVenue = key === 'house_sitting' ? (post.houseSittingVenue || app.houseSittingVenue || null) : null;
        Object.assign(app, place);
        app.pricing = { ...pricing, stale: false, negotiated2211: false };
        require('../utils/serviceDay650').copyPostDatesTo(app, post);
        const iso = (d) => (d instanceof Date ? d.toISOString() : (d ? new Date(d).toISOString() : null));
        const set = {
          date: iso(app.startDate || app.serviceDate), startDate: iso(app.startDate), endDate: iso(app.endDate),
          serviceDay: app.serviceDay || '', endDay: app.endDay || '', dayOnly: typeof app.dayOnly === 'boolean' ? app.dayOnly : null,
          serviceType: key, houseSittingVenue: app.houseSittingVenue || null, ...place,
        };
        for (const f of ['basePrice', 'pricingTier', 'appliedRate', 'totalDays', 'addOns', 'addOnsTotal', 'totalPrice', 'commission', 'netPayout', 'commissionRate', 'currency']) {
          if (pricing[f] !== undefined && pricing[f] !== null) set[`pricing.${f}`] = pricing[f];
        }
        const w = await Booking.updateOne(guard, { $set: set });
        if (!w || !w.matchedCount) return false;
        await app.save();
        return true;
      },
    });
    if (!done.ok || done.value !== true) {
      logger.error(`[dates667] réservation ${out.bookingId} NON recalculée (${done.code || 'a bougé'}) : demande ${post._id}`);
      return { ...out, state: 'failed', after: before };
    }
    logger.info(`[dates667] candidat choisi recalculé : réservation ${out.bookingId}, ${before} → ${out.after}${out.released ? ' (choix rendu : aucun tarif)' : ''}`);
    return out;
  } catch (e) {
    logger.error(`[dates667] candidat choisi de la demande ${post && post._id} : ${e && e.message ? e.message : e}`);
    return null;
  }
}

// ───────────────────────────── prévenir le prestataire ─────────────────────────────
const T = {
  fr: { title: 'Les dates ont changé', body: (d, n) => `${d}${n ? ` · tu touches maintenant ${n}` : ''}.`, deal: ' Le prix convenu valait pour les anciennes dates.' },
  en: { title: 'The dates have changed', body: (d, n) => `${d}${n ? ` · you now earn ${n}` : ''}.`, deal: ' The agreed price was for the previous dates.' },
  es: { title: 'Las fechas han cambiado', body: (d, n) => `${d}${n ? ` · ahora recibes ${n}` : ''}.`, deal: ' El precio acordado era para las fechas anteriores.' },
  de: { title: 'Die Daten haben sich geändert', body: (d, n) => `${d}${n ? ` · du bekommst jetzt ${n}` : ''}.`, deal: ' Der vereinbarte Preis galt für die alten Daten.' },
  it: { title: 'Le date sono cambiate', body: (d, n) => `${d}${n ? ` · ora ricevi ${n}` : ''}.`, deal: ' Il prezzo concordato valeva per le date precedenti.' },
  pt: { title: 'As datas mudaram', body: (d, n) => `${d}${n ? ` · agora recebes ${n}` : ''}.`, deal: ' O preço combinado era para as datas anteriores.' },
  ko: { title: '날짜가 변경되었어요', body: (d, n) => `${d}${n ? ` · 이제 받는 금액은 ${n}입니다` : ''}.`, deal: ' 합의한 가격은 이전 날짜 기준이었어요.' },
  ja: { title: '日程が変わりました', body: (d, n) => `${d}${n ? ` · 受け取る金額は${n}になります` : ''}。`, deal: '合意した料金は以前の日程のものでした。' },
  pl: { title: 'Daty się zmieniły', body: (d, n) => `${d}${n ? ` · teraz otrzymasz ${n}` : ''}.`, deal: ' Uzgodniona cena dotyczyła poprzednich dat.' },
};
/** « 2 jours partout » (17/12) — dite quand une demande d'avant la règle change de dates. {n} = jours facturés. */
const RULE = {
  fr: (n) => `Nouveau calcul : une garde se paie par tranche de 24 h commencée. Ici : ${n} ${n > 1 ? 'jours' : 'jour'}.`,
  en: (n) => `New calculation: a stay is paid per started 24 hours. Here: ${n} ${n > 1 ? 'days' : 'day'}.`,
  es: (n) => `Nuevo cálculo: el cuidado se paga por cada tramo de 24 h empezado. Aquí: ${n} ${n > 1 ? 'días' : 'día'}.`,
  de: (n) => `Neue Berechnung: Die Betreuung wird je angefangene 24 Stunden bezahlt. Hier: ${n} ${n > 1 ? 'Tage' : 'Tag'}.`,
  it: (n) => `Nuovo calcolo: il soggiorno si paga ogni 24 ore iniziate. Qui: ${n} ${n > 1 ? 'giorni' : 'giorno'}.`,
  pt: (n) => `Novo cálculo: a estadia paga-se por cada período de 24 h iniciado. Aqui: ${n} ${n > 1 ? 'dias' : 'dia'}.`,
  ko: (n) => `새로운 계산 방식: 돌봄 요금은 시작된 24시간 단위로 계산됩니다. 이번에는 ${n}일입니다.`,
  ja: (n) => `新しい計算方法：お預かりは開始した24時間ごとの料金です。今回は${n}日分です。`,
  pl: (n) => `Nowe zasady: za opiekę płaci się za każdą rozpoczętą dobę. Tutaj: ${n} ${n > 1 ? 'dni' : 'dzień'}.`,
};
/** 667 — le propriétaire change le NOMBRE d'animaux : une phrase simple au candidat. (a = maintenant, b = avant) */
const plPets = (n) => (n === 1 ? 'zwierzę' : ([2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'zwierzęta' : 'zwierząt'));
const ANIMALS = {
  fr: { title: 'La demande a changé', s: (w, a, b) => `${w} a changé sa demande : ${a} ${a > 1 ? 'animaux' : 'animal'} au lieu de ${b}. Vérifie ton prix.`, who: 'Le propriétaire' },
  en: { title: 'The request has changed', s: (w, a, b) => `${w} changed the request: ${a} ${a > 1 ? 'pets' : 'pet'} instead of ${b}. Check your price.`, who: 'The owner' },
  es: { title: 'La solicitud ha cambiado', s: (w, a, b) => `${w} ha cambiado su solicitud: ${a} ${a > 1 ? 'animales' : 'animal'} en lugar de ${b}. Revisa tu precio.`, who: 'El dueño' },
  de: { title: 'Die Anfrage hat sich geändert', s: (w, a, b) => `${w} hat die Anfrage geändert: ${a} ${a > 1 ? 'Tiere' : 'Tier'} statt ${b}. Prüfe deinen Preis.`, who: 'Der Halter' },
  it: { title: 'La richiesta è cambiata', s: (w, a, b) => `${w} ha modificato la richiesta: ${a} ${a > 1 ? 'animali' : 'animale'} invece di ${b}. Controlla il tuo prezzo.`, who: 'Il proprietario' },
  pt: { title: 'O pedido mudou', s: (w, a, b) => `${w} alterou o pedido: ${a} ${a > 1 ? 'animais' : 'animal'} em vez de ${b}. Verifica o teu preço.`, who: 'O dono' },
  pl: { title: 'Zapytanie się zmieniło', s: (w, a, b) => `${w} – zmiana w zapytaniu: ${a} ${plPets(a)} zamiast ${b}. Sprawdź swoją cenę.`, who: 'Właściciel' },
  ko: { title: '요청이 변경되었어요', s: (w, a, b) => `${w}님이 요청을 변경했어요: 반려동물 ${b}마리 → ${a}마리. 가격을 확인해 주세요.`, who: '보호자' },
  ja: { title: 'リクエストが変わりました', s: (w, a, b) => `${w}さんがリクエストを変更しました：ペット${b}匹→${a}匹。料金を確認してください。`, who: '飼い主' },
};
const animalsSentence = (lang, name, after, before) => {
  const l = ANIMALS[String(lang || '').slice(0, 2).toLowerCase()] ? String(lang).slice(0, 2).toLowerCase() : 'en';
  const w = String(name || '').trim() || ANIMALS[l].who;
  return ANIMALS[l].s(w, Number(after), Number(before));
};
const firstNameOf = (o) => (o && (String(o.firstName || '').trim() || String(o.name || '').trim().split(/\s+/)[0])) || '';

const lang2 = (v) => (T[String(v || '').slice(0, 2).toLowerCase()] ? String(v).slice(0, 2).toLowerCase() : 'en');
const ruleSentence = (lang, n) => RULE[lang2(lang)](n);
const ownerLang = (o) => (o && (o.appLocale || o.language)) || 'en';

const textFor = ({ lang, post, net, currency, dropped, newDays, animals = null, datesChanged = true, ownerName = '' }) => {
  const l = T[String(lang || '').slice(0, 2).toLowerCase()] ? String(lang).slice(0, 2).toLowerCase() : 'en';
  const pets = animals ? animalsSentence(l, ownerName, animals.after, animals.before) : '';
  // 667 — seul le nombre d'animaux a changé : une phrase, le prix du candidat ne bouge pas.
  if (pets && !datesChanged) return { title: ANIMALS[l].title, body: pets };
  const d = require('../utils/serviceDay650').postDisplayDates(post);
  const dates = require('../utils/requestAlertText612').formatDates(d.start, d.end, l);
  const { money } = require('../utils/priceOfferText2211');
  const rule = newDays ? `${l === 'ja' ? '' : ' '}${RULE[l](newDays)}` : '';
  const petsTail = pets ? `${l === 'ja' ? '' : ' '}${pets}` : '';
  return { title: T[l].title, body: `${T[l].body(dates, Number(net) > 0 ? money(net, currency, l) : '')}${dropped ? T[l].deal : ''}${rule}${petsTail}`.trim() };
};

/**
 * Prévient chaque candidat dont la candidature suit les nouvelles dates (une notification, jamais d'e-mail).
 * @param {object} post
 * @param {{applicationIds:string[], droppedIds?:string[], newDays?:number|null, send?:Function}} p  newDays : compte selon la nouvelle règle, à dire
 * 29/12/2026 (contrôle de ZOE, C2) — demande MASQUÉE : le candidat sans réservation qui tient n'est plus prévenu (l'avis
 * lui donnait les nouvelles dates et son net d'une demande qui n'existe plus pour lui). Le candidat choisi, dont la
 * réservation suit les dates, reste prévenu. Règle : utils/hiddenLink2912.maskedForCandidate2912.
 */
async function tellProviders(post, { applicationIds = [], droppedIds = [], newDays = null, animals = null, datesChanged = true, send } = {}) {
  if (off('DATES_NOTIFY_667') || !applicationIds.length) return 0;
  const fn = send || require('./notificationSender').sendNotification;
  const dropped = new Set(droppedIds.map(String));
  let ownerName = '';
  if (animals) {
    try { ownerName = firstNameOf(await require('../models/Owner').findById(idOf(post.ownerId)).select('firstName name').lean()); } catch (_) { ownerName = ''; }
  }
  let n = 0;
  const apps = await require('../models/Application').find({ _id: { $in: [...new Set(applicationIds.map(String))] } }).lean();
  const { maskedForCandidate2912 } = require('../utils/hiddenLink2912');
  for (const app of apps) {
    const who = providerOf(app);
    try {
      // eslint-disable-next-line no-await-in-loop
      if (await maskedForCandidate2912({ app, post })) continue; // 2912 — demande masquée : rien à dire à ce candidat
      // eslint-disable-next-line no-await-in-loop
      const p = await loadProvider(who);
      const pr = app.pricing || {};
      const t = textFor({ lang: (p && (p.appLocale || p.language)) || 'en', post, net: pr.netPayout, currency: pr.currency, dropped: dropped.has(String(app._id)), newDays, animals, datesChanged, ownerName });
      // eslint-disable-next-line no-await-in-loop
      await fn({
        userId: who.id, role: who.role, type: 'application_pricing_updated', templateType: 'application_reminder_615', channels: { email: false },
        data: { postId: String(post._id), applicationId: String(app._id), ...(app.bookingId ? { bookingId: String(app.bookingId) } : {}), ...(datesChanged ? { datesChanged667: '1' } : {}), ...(animals ? { animalsChanged667: '1' } : {}), reminderTitle: t.title, reminderBody: t.body },
      });
      n += 1;
    } catch (e) {
      logger.warn(`[dates667] prestataire ${who.id} non prévenu : ${e && e.message ? e.message : e}`);
    }
  }
  return n;
}

/** 667 — candidatures ouvertes d'une demande (en attente + choisie non payée) : ceux à prévenir quand le nombre d'animaux change. */
async function openApplicationIds(postId) {
  const pending = await require('../models/Application').find({ postId, status: 'pending', archivedAt: null }).select('_id').lean();
  const chosen = await chosenOf(postId);
  return [...new Set([...pending.map((a) => String(a._id)), ...(chosen ? [idOf(chosen.app)] : [])])];
}

/** Le propriétaire d'une demande d'avant la règle : ses prix ont été recalculés, et pourquoi (cloche + téléphone, jamais d'e-mail). */
async function tellOwnerNewRule(post, { days, applicationId, send } = {}) {
  if (off('DATES_NOTIFY_667')) return false;
  const ownerId = idOf(post.ownerId);
  const owner = await require('../models/Owner').findById(ownerId).select('appLocale language').lean();
  const lang = lang2(ownerLang(owner));
  await (send || require('./notificationSender').sendNotification)({
    userId: ownerId, role: 'owner', type: 'application_pricing_updated', templateType: 'application_reminder_615', channels: { email: false },
    data: { postId: String(post._id), applicationId: String(applicationId || ''), datesChanged667: '1', reminderTitle: T[lang].title, reminderBody: RULE[lang](days) },
  });
  return true;
}

module.exports = { preflight, repriceChosen, placeChosen, tellProviders, tellOwnerNewRule, textFor, ruleSentence, ownerLang, chosenOf, animalsSentence, openApplicationIds };
