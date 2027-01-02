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
/**
 * 01/01/2027 (après le 677, constat de ZOE) — LE LIEU A CHANGÉ : le candidat choisi et ceux en attente le
 * lisent avec leur nouveau gain. Garde : les mots du contrat (applicationRepricing620.placeForProvider677). Balade : les mots
 * de l'app, relus par ZOE. L'ADRESSE du point de rendez-vous n'est
 * jamais écrite : elle reste cachée jusqu'au paiement (utils/meetingPoint655).
 */
const PLACE = {
  fr: { s: (w) => `${w} a modifié la demande.`, to: (p) => `Nouveau lieu : ${p}`, check: 'Vérifie ton prix.', pickup: 'prise en charge chez le propriétaire', meeting: 'point de rendez-vous', moved: "Le point de rendez-vous a changé.", deal: "Le prix convenu valait pour l'ancien lieu." },
  en: { s: (w) => `${w} changed the request.`, to: (p) => `New location: ${p}`, check: 'Check your price.', pickup: "pick-up at the owner's home", meeting: 'meeting point', moved: "The meeting point has changed.", deal: "The agreed price was for the previous location." },
  es: { s: (w) => `${w} ha cambiado su solicitud.`, to: (p) => `Nuevo lugar: ${p}`, check: 'Revisa tu precio.', pickup: 'recogida en casa del dueño', meeting: 'punto de encuentro', moved: "El punto de encuentro ha cambiado.", deal: "El precio acordado era para el lugar anterior." },
  de: { s: (w) => `${w} hat die Anfrage geändert.`, to: (p) => `Neuer Ort: ${p}`, check: 'Prüfe deinen Preis.', pickup: 'Abholung beim Tierhalter', meeting: 'Treffpunkt', moved: "Der Treffpunkt hat sich geändert.", deal: "Der vereinbarte Preis galt für den alten Ort." },
  it: { s: (w) => `${w} ha modificato la richiesta.`, to: (p) => `Nuovo luogo: ${p}`, check: 'Controlla il tuo prezzo.', pickup: 'ritiro a casa del proprietario', meeting: "punto d'incontro", moved: "Il punto d'incontro è cambiato.", deal: "Il prezzo concordato valeva per il luogo precedente." },
  pt: { s: (w) => `${w} alterou o pedido.`, to: (p) => `Novo local: ${p}`, check: 'Verifica o teu preço.', pickup: 'recolha em casa do dono', meeting: 'ponto de encontro', moved: "O ponto de encontro mudou.", deal: "O preço combinado era para o local anterior." },
  pl: { s: (w) => `${w} – zmiana w zapytaniu.`, to: (p) => `Nowe miejsce: ${p}`, check: 'Sprawdź swoją cenę.', pickup: 'odbiór z domu właściciela', meeting: 'miejsce spotkania', moved: "Miejsce spotkania się zmieniło.", deal: "Uzgodniona cena dotyczyła poprzedniego miejsca." },
  ko: { s: (w) => `${w}님이 요청을 변경했어요.`, to: (p) => `새 장소: ${p}`, check: '가격을 확인해 주세요.', pickup: '반려인 집에서 픽업', meeting: '만남 장소', moved: "만남 장소가 변경되었어요.", deal: "합의한 가격은 이전 장소 기준이었어요." },
  ja: { s: (w) => `${w}さんがリクエストを変更しました。`, to: (p) => `新しい場所：${p}`, check: '料金を確認してください。', pickup: '飼い主の自宅でお迎え', meeting: '待ち合わせ場所', moved: "待ち合わせ場所が変わりました。", deal: "合意した料金は以前の場所のものでした。" },
};
/** Le lieu lu par le prestataire, '' s'il n'est pas sûr (« chez l'un ou l'autre », visite) : rien n'est alors affirmé. */
const placeWords = (post, l) => {
  if (require('../utils/serviceLocation587').serviceFamily(post.serviceTypes) !== 'walk') return require('./applicationRepricing620').placeForProvider677(post, l);
  return post.serviceLocation === 'pickup' ? PLACE[l].pickup : (post.serviceLocation === 'meeting_point' ? PLACE[l].meeting : '');
};
/**
 * Le lieu RÉEL d'une demande, pour savoir s'il a changé. Un lieu jamais précisé vaut celui par défaut (chez le propriétaire) :
 * le formulaire qui le renvoie écrit en toutes lettres ne change rien, personne n'est prévenu. Pure.
 */
const realPlace = (p) => {
  const svc = require('../utils/serviceLocation587');
  const r = svc.resolveServiceLocation(p);
  return [r.serviceLocation || (svc.serviceFamily(p.serviceTypes) === 'walk' ? 'pickup' : 'at_owner'), r.meetingPoint || ''].join('|');
};
const firstNameOf = (o) => (o && (String(o.firstName || '').trim() || String(o.name || '').trim().split(/\s+/)[0])) || '';

const lang2 = (v) => (T[String(v || '').slice(0, 2).toLowerCase()] ? String(v).slice(0, 2).toLowerCase() : 'en');
const ruleSentence = (lang, n) => RULE[lang2(lang)](n);
const ownerLang = (o) => (o && (o.appLocale || o.language)) || 'en';

/**
 * place : null, ou ce qu'il faut dire du lieu : { point : un point de rendez-vous existait déjà, seul l'endroit change ;
 * netMoved : ce qu'il touche a changé ; deal : un prix convenu est tombé avec l'ancien lieu }.
 */
const textFor = ({ lang, post, net, currency, dropped, newDays, animals = null, datesChanged = true, ownerName = '', place = null }) => {
  const l = T[String(lang || '').slice(0, 2).toLowerCase()] ? String(lang).slice(0, 2).toLowerCase() : 'en';
  const pets = animals ? animalsSentence(l, ownerName, animals.after, animals.before) : '';
  const where = place && !place.point ? placeWords(post, l) : '';
  const sep = l === 'ja' ? '' : ' ';
  if (place && !datesChanged) {
    const gain = place.netMoved && Number(net) > 0 ? require('../utils/priceOfferText2211').money(net, currency, l) : '';
    const w = String(ownerName || '').trim() || ANIMALS[l].who;
    const alone = gain ? T[l].body('', gain).replace(/^ · (.)/, (_, c) => c.toUpperCase()) : '';
    const main = where ? [T[l].body(PLACE[l].to(where), gain)] : [place.point ? PLACE[l].moved : '', alone];
    main.push(place.deal ? PLACE[l].deal : '');
    // Le nombre d'animaux a changé aussi : sa phrase dit déjà « a changé sa demande » et « vérifie ton prix ».
    return { title: ANIMALS[l].title, body: (pets ? [...main, pets] : [PLACE[l].s(w), ...main, place.netMoved ? PLACE[l].check : '']).filter(Boolean).join(sep) };
  }
  // 667 — seul le nombre d'animaux a changé : une phrase, le prix du candidat ne bouge pas.
  if (pets && !datesChanged) return { title: ANIMALS[l].title, body: pets };
  const d = require('../utils/serviceDay650').postDisplayDates(post);
  const dates = require('../utils/requestAlertText612').formatDates(d.start, d.end, l);
  const { money } = require('../utils/priceOfferText2211');
  const rule = newDays ? `${l === 'ja' ? '' : ' '}${RULE[l](newDays)}` : '';
  const petsTail = pets ? `${l === 'ja' ? '' : ' '}${pets}` : '';
  const placeSaid = where ? T[l].body(PLACE[l].to(where), '') : (place && place.point ? PLACE[l].moved : '');
  const placeTail = placeSaid ? `${sep}${placeSaid}` : '';
  return { title: place ? ANIMALS[l].title : T[l].title, body: `${T[l].body(dates, Number(net) > 0 ? money(net, currency, l) : '')}${placeTail}${dropped ? T[l].deal : ''}${rule}${petsTail}`.trim() };
};

/**
 * Les candidats ouverts AVANT la modification : ce que chacun touche, s'il a un prix convenu, et lesquels sont choisis. UNE
 * lecture, lancée en même temps que l'enregistrement de la demande : elle ne retarde aucune écriture (ZOE, 01/01/2027 : un
 * retard de quelques millisecondes ici changeait l'issue de deux modifications envoyées ensemble). Sans ce relevé (erreur de
 * lecture), personne n'est prévenu du lieu. Jamais d'exception.
 */
async function openBefore(postId, placeBefore) {
  try {
    const apps = await require('../models/Application').find({ postId, status: { $in: ['pending', 'accepted'] }, archivedAt: null }).select('status bookingId pricing.netPayout pricing.negotiated2211').lean();
    return {
      chosenIds: apps.filter((a) => a.status === 'accepted' && a.bookingId).map((a) => String(a._id)),
      place: placeBefore,
      apps: new Map(apps.map((a) => [String(a._id), { net: Number(a.pricing && a.pricing.netPayout) || 0, deal: !!(a.pricing && a.pricing.negotiated2211 === true) }])),
    };
  } catch (e) {
    logger.warn(`[dates667] candidats de la demande ${postId} avant la modification : ${e && e.message ? e.message : e}`);
    return null;
  }
}

/**
 * Après les écritures : qui lit quoi ? Tout est relu en base, une écriture refusée ne donne jamais d'avis.
 *   · candidat choisi dont la réservation tient, service inchangé, lieu changé → l'avis du LIEU ;
 *   · candidat choisi dont le service a changé, ou dont le choix est rendu → l'avis du SERVICE qui existait déjà ;
 *   · candidats en attente, service inchangé → l'avis du lieu, sauf `told` (déjà prévenus par l'avis du service).
 * @returns {Promise<{place:string[], service:{app:object, released:boolean}[]}>}  released : choix rendu PARCE QUE le service a changé
 */
async function audience(post, { before, placeChanged, sameService, told = [] }) {
  const out = { place: [], service: [] };
  if (!before) return out;
  try {
    const Application = require('../models/Application');
    const place = placeOf677(post);
    const wereChosen = before.chosenIds.length ? await Application.find({ _id: { $in: before.chosenIds }, archivedAt: null }).lean() : [];
    for (const chosen of wereChosen) {
      // eslint-disable-next-line no-await-in-loop
      const b = chosen.bookingId ? await require('../models/Booking').findById(chosen.bookingId).select('status serviceLocation meetingPoint').lean() : null;
      const released = chosen.status === 'pending' && !b;
      const holds = chosen.status === 'accepted' && !!b && b.status === 'agreed';
      const key = engine.mainService(post);
      // Garde « chez le gardien » → visite sans renvoyer le lieu : la demande garde l'ancien lieu, défaut ancien noté par BOB, rien ici.
      const oldPlaceKept = require('../utils/serviceLocation587').serviceFamily(post.serviceTypes) === 'visit' && post.serviceLocation !== 'at_owner';
      if (released || (holds && !sameService && engine.serviceKey(chosen.serviceType) === key && !oldPlaceKept)) out.service.push({ app: chosen, released: released && !sameService });
      else if (holds && sameService && placeChanged && place.serviceLocation && b.serviceLocation === place.serviceLocation && (b.meetingPoint || '') === place.meetingPoint) out.place.push(String(chosen._id));
    }
    if (sameService && placeChanged && place.serviceLocation) {
      const pending = await Application.find({ postId: post._id, status: 'pending', archivedAt: null, ...place }).select('_id').lean();
      out.place.push(...pending.map((a) => String(a._id)).filter((x) => !before.chosenIds.includes(x) && !told.includes(x)));
    }
  } catch (e) {
    logger.warn(`[dates667] qui prévenir, demande ${post._id} : ${e && e.message ? e.message : e}`);
  }
  return out;
}

/** Candidat choisi dont le service a changé ou dont le choix est rendu : l'avis du service, cloche + téléphone, jamais d'e-mail. */
async function tellChosenService(post, list, { send } = {}) {
  if (off('DATES_NOTIFY_667')) return 0;
  let n = 0;
  for (const { app, released } of list) {
    const who = providerOf(app);
    try {
      // eslint-disable-next-line no-await-in-loop
      if (await require('../utils/closedAccount3012').isClosed(who.role, who.id)) continue;
      // eslint-disable-next-line no-await-in-loop
      const p = await loadProvider(who);
      const pr = app.pricing || {};
      const priced = pr.stale !== true && Number(pr.netPayout) > 0;
      // eslint-disable-next-line no-await-in-loop
      if (await require('./applicationRepricing620').tellServiceChanged(post, {
        app, providerId: who.id, providerRole: who.role, lang: (p && (p.appLocale || p.language)) || 'en',
        kind: priced ? 'repriced' : 'stale', pricing: pr, unit: engine.quantityFor(post, engine.mainService(post)).unit, released,
      }, send || require('./notificationSender').sendNotification, { channels: { email: false } })) n += 1;
    } catch (e) {
      logger.warn(`[dates667] prestataire ${who.id} non prévenu du service : ${e && e.message ? e.message : e}`);
    }
  }
  return n;
}

/**
 * Prévient chaque candidat dont la candidature suit les nouvelles dates (une notification, jamais d'e-mail).
 * @param {object} post
 * @param {{applicationIds:string[], droppedIds?:string[], newDays?:number|null, before?:object|null, send?:Function}} p  newDays : compte selon la nouvelle règle, à dire ;
 *   before (openBefore) : donné = le LIEU a changé, à dire aussi ; un compte fermé (banni, suspendu) n'en est pas prévenu
 * 29/12/2026 (contrôle de ZOE, C2) — demande MASQUÉE : le candidat sans réservation qui tient n'est plus prévenu (l'avis
 * lui donnait les nouvelles dates et son net d'une demande qui n'existe plus pour lui). Le candidat choisi, dont la
 * réservation suit les dates, reste prévenu. Règle : utils/hiddenLink2912.maskedForCandidate2912.
 */
async function tellProviders(post, { applicationIds = [], droppedIds = [], newDays = null, animals = null, datesChanged = true, before = null, send } = {}) {
  if (off('DATES_NOTIFY_667') || !applicationIds.length) return 0;
  const fn = send || require('./notificationSender').sendNotification;
  const dropped = new Set(droppedIds.map(String));
  let ownerName = '';
  if (animals || before) {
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
      if (before && await require('../utils/closedAccount3012').isClosed(who.role, who.id)) continue;
      // eslint-disable-next-line no-await-in-loop
      const p = await loadProvider(who);
      const pr = app.pricing || {};
      const was = before && before.apps.get(String(app._id));
      const place = before ? {
        point: post.serviceLocation === 'meeting_point' && before.place.startsWith('meeting_point|'),
        netMoved: !!was && was.net !== (Number(pr.netPayout) || 0),
        deal: !!was && was.deal && pr.negotiated2211 !== true,
      } : null;
      const t = textFor({ lang: (p && (p.appLocale || p.language)) || 'en', post, net: pr.netPayout, currency: pr.currency, dropped: dropped.has(String(app._id)), newDays, animals, datesChanged, ownerName, place });
      // eslint-disable-next-line no-await-in-loop
      await fn({
        userId: who.id, role: who.role, type: 'application_pricing_updated', templateType: 'application_reminder_615', channels: { email: false },
        data: { postId: String(post._id), applicationId: String(app._id), ...(app.bookingId ? { bookingId: String(app.bookingId) } : {}), ...(datesChanged ? { datesChanged667: '1' } : {}), ...(animals ? { animalsChanged667: '1' } : {}), ...(before ? { placeChanged677: '1' } : {}), reminderTitle: t.title, reminderBody: t.body },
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

module.exports = { preflight, repriceChosen, placeChosen, tellProviders, tellOwnerNewRule, textFor, ruleSentence, ownerLang, chosenOf, animalsSentence, openApplicationIds, realPlace, openBefore, audience, tellChosenService, notifyOn: () => !off('DATES_NOTIFY_667') };
