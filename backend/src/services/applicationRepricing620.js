/**
 * 620 (ZOE, 24/10/2026 — ordre de Daniel « dates à prévoir ») — CANDIDATURES SUR UNE
 * DEMANDE SANS DATES.
 *
 *   · Tant que la demande est « dates à prévoir » (`dateMode: 'tbd'`), chaque candidature
 *     est INDICATIVE : seul le tarif unitaire est connu (`pricing.indicative = true`,
 *     totaux null) et l'acceptation répond 409 `DATES_REQUIRED`.
 *   · Quand le propriétaire pose ses dates (PATCH /posts/:id → exact | approx), les
 *     candidatures en attente sont RECALCULÉES par le moteur unique
 *     (utils/pricingEngine620 : quantité × tarif unitaire, commission 20 % / 15 % Top,
 *     suppléments conservés) puis le propriétaire reçoit UNE notification
 *     `application_pricing_updated` (9 langues : « Vos dates sont posées, voici le prix de
 *     chaque candidat »). Devise : règle du 16/10 inchangée (la candidature garde la sienne).
 *
 * Testé dans tests/dates620.test.js.
 */
const logger = require('../utils/logger');
const engine = require('../utils/pricingEngine620');
const { calculateTotalWithAddOns, commissionRateForProvider } = require('../utils/pricing');
const { ownerUnitRate } = require('../utils/applicationNewText617');

const TYPE_PRICING_UPDATED = 'application_pricing_updated';

const DATES_REQUIRED_MSG = {
  fr: 'Pose d’abord les dates de ta demande : le prix de chaque candidat sera calculé, puis tu pourras choisir.',
  en: 'Set the dates of your request first: each candidate’s price will be calculated, then you can choose.',
  es: 'Pon primero las fechas de tu solicitud: se calculará el precio de cada candidato y luego podrás elegir.',
  de: 'Lege zuerst die Daten deiner Anfrage fest: der Preis jedes Kandidaten wird berechnet, dann kannst du wählen.',
  it: 'Imposta prima le date della tua richiesta: il prezzo di ogni candidato verrà calcolato, poi potrai scegliere.',
  pt: 'Define primeiro as datas do teu pedido: o preço de cada candidato será calculado e depois podes escolher.',
  ko: '먼저 요청 날짜를 정해 주세요. 각 후보의 가격이 계산된 후 선택할 수 있습니다.',
  ja: 'まずリクエストの日程を設定してください。各応募者の料金が計算された後に選べます。',
  pl: 'Najpierw ustaw daty swojego zgłoszenia: cena każdego kandydata zostanie obliczona, potem wybierzesz.',
};
const datesRequiredMessage = (locale) => DATES_REQUIRED_MSG[String(locale || '').slice(0, 2)] || DATES_REQUIRED_MSG.en;

/**
 * 2810 (ZOE, ordre de BOB — Lili, Marine, Svitlana) — candidature « tarif à venir » : le
 * prestataire n'a PAS de tarif pour le service de la demande (ex. aucun tarif par visite sur
 * une demande de visites). Avant : 400 en anglais technique (« missing valid pricing »).
 * Désormais 409 `RATE_PENDING` avec une phrase claire dans la langue du propriétaire.
 * Le choix se débloque tout seul dès que le prestataire ajoute son tarif (620c).
 */
const RATE_PENDING_MSG = {
  fr: '{name} n’a pas encore de tarif {unit} : son prix sera calculé dès qu’il l’aura ajouté, puis tu pourras le choisir.',
  en: '{name} has not set a price {unit} yet: their total will be calculated as soon as they add it, then you can choose them.',
  es: '{name} aún no tiene tarifa {unit}: su precio se calculará en cuanto la añada y luego podrás elegirle.',
  de: '{name} hat noch keinen Preis {unit}: der Gesamtpreis wird berechnet, sobald er hinzugefügt ist, dann kannst du wählen.',
  it: '{name} non ha ancora una tariffa {unit}: il prezzo sarà calcolato appena la aggiunge, poi potrai sceglierlo.',
  pt: '{name} ainda não tem tarifa {unit}: o preço será calculado assim que a adicionar e depois podes escolher.',
  ko: '{name}님은 아직 {unit} 요금이 없습니다. 요금을 추가하면 가격이 계산되고 선택할 수 있습니다.',
  ja: '{name}さんはまだ{unit}の料金を設定していません。料金が追加されると価格が計算され、選べるようになります。',
  pl: '{name} nie ma jeszcze stawki {unit}: cena zostanie obliczona, gdy ją doda, wtedy będziesz mógł wybrać.',
};
const ratePendingMessage = (locale, name, unit) => {
  const l = String(locale || '').slice(0, 2);
  const tpl = RATE_PENDING_MSG[l] || RATE_PENDING_MSG.en;
  const label = (UNIT_LABEL[unit] || UNIT_LABEL.day)[RATE_PENDING_MSG[l] ? l : 'en'];
  const who = String(name || '').trim().split(/\s+/)[0] || (l === 'fr' ? 'Ce candidat' : 'This candidate');
  return tpl.replace('{name}', who).replace('{unit}', label);
};

/** Tier enregistré selon l'unité facturée. */
const tierForUnit = (unit) => (unit === 'visit' ? 'visit' : unit === 'walk' ? 'walk' : 'daily');

/**
 * 2810b (BOB, ordre de Daniel du 28/10 « HoPetSit doit réussir un petsitting payé ») — TARIF
 * D'UNE CANDIDATURE. Visite à domicile et gardien SANS tarif par visite : on reprend SON tarif
 * jour (le prix de sa candidature d'origine — les demandes de visites ont été requalifiées
 * garde → visites le 24/10, après les candidatures), facturé PAR JOUR de la période (jamais par
 * visite : 2 visites par jour ne doublent pas le prix). Résultat : plus de « tarif à venir »
 * tant que le gardien a un tarif jour, et le propriétaire peut « Choisir et payer ».
 * Les NOUVELLES candidatures restent refusées sans tarif par visite (VISIT_RATE_REQUIRED,
 * createApplication) : elles portent toujours un vrai prix visite. Aucun tarif, aucune
 * commission modifiés : seul le tarif DÉJÀ saisi par le gardien est appliqué.
 * @returns {{ r: object|null, pricingKey: string }}
 */
const DAY_FALLBACK_KEY = 'day_care'; // unité jour, jamais « chez le gardien » (pas de nuit)
function rateForApplication(provider, serviceType, opts = {}) {
  const r = engine.rateFor(provider, serviceType, opts);
  if (r || engine.unitFor(serviceType) !== 'visit') return { r, pricingKey: serviceType };
  const day = engine.rateFor(provider, DAY_FALLBACK_KEY);
  return day ? { r: { ...day, unit: 'day', fallbackFromVisit: true }, pricingKey: DAY_FALLBACK_KEY } : { r: null, pricingKey: serviceType };
}

/**
 * 16/12/2026 (BOB, décision de Daniel « on garde le tarif annoncé ») — tarif unitaire ANNONCÉ par le prestataire dans
 * sa candidature, ou null s'il ne vaut plus : « tarif à venir », autre unité (jour / nuit / visite / balade), autre
 * durée de balade, prix fixé ou négocié, ou ancien prix incohérent (calcul horaire d'avant le 26/10, « heure × 8 »).
 * @returns {{ rate:number, weeklyRate:number|null }|null}
 */
function announcedRate1612({ application, provider, unit, duration }) {
  const p = (application && application.pricing) || {};
  const rate = Number(p.appliedRate);
  if (!(rate > 0) || p.stale === true || p.negotiated2211 === true || p.ownerPrice661 === true) return null;
  if (p.unit !== unit) return null;
  if (unit === 'walk' && Number(application.duration) !== Number(duration)) return null;
  const hourly = Number(provider && provider.hourlyRate) || 0;
  if ((unit === 'day' || unit === 'night') && hourly > 0 && Math.abs(rate - hourly * 8) < 0.011) return null;
  if (p.indicative !== true) {
    const coherent = p.weeklyApplied === true || Math.abs(Number(p.basePrice) - rate * Number(p.quantity)) <= 0.011;
    if (!(Number(p.quantity) > 0) || !coherent) return null;
  }
  return { rate, weeklyRate: p.weeklyApplied === true && Number(p.weeklyRate) > 0 ? Number(p.weeklyRate) : null };
}

/**
 * Prix d'une candidature pour une demande DATÉE, par le moteur unique.
 * @returns {object|null} bloc `pricing` complet, ou null si le prestataire n'a pas de tarif pour ce service
 */
function priceApplication({ application, post, provider, providerRole, useProfileRate = false }) {
  // 2610 — le service facturé est celui de la DEMANDE (le candidat répond à cette demande) ;
  // celui de la candidature ne sert qu'à défaut (index d'app ancienne parfois faux).
  const serviceType = engine.mainService(post) || engine.serviceKey(application.serviceType);
  const duration = Number(post.walkDurationMinutes || application.duration) || undefined;
  const isTop = providerRole === 'walker' ? provider.isTopWalker === true : provider.isTopSitter === true;
  const commissionRate = Number(application.pricing && application.pricing.commissionRate) || commissionRateForProvider(isTop);
  const currency = (application.pricing && application.pricing.currency) || require('../utils/serviceCurrency667').currencyOfProfile(provider);
  // 661 — le PROPRIÉTAIRE a fixé le prix de sa demande : ce prix est la base (ce que touche le prestataire),
  // quel que soit le tarif de profil du prestataire ou son rôle actif. Frais et total en découlent seuls.
  const ownerBase = require('../utils/ownerPrice661').fixedBase(post, currency);
  if (ownerBase != null && engine.effectiveDateMode(post) !== 'tbd') {
    const b661 = calculateTotalWithAddOns(ownerBase, [], currency, commissionRate);
    let q661 = { quantity: null, unit: '' };
    try { q661 = engine.quantityFor(post, serviceType) || q661; } catch (_) { /* demande incomplète */ }
    return {
      basePrice: b661.basePrice,
      pricingTier: tierForUnit(q661.unit),
      weeklyApplied: false,
      weeklyRate: null,
      weeks: null,
      appliedRate: ownerBase,
      totalHours: 0,
      totalDays: q661.days || engine.dayCount(post) || 0,
      quantity: q661.quantity == null ? null : q661.quantity,
      unit: q661.unit || '',
      indicative: false,
      addOns: [], // prix global fixé par le propriétaire : aucun supplément ne s'y ajoute
      addOnsTotal: 0,
      totalPrice: b661.totalPrice,
      commission: b661.commission,
      netPayout: b661.netPayout,
      commissionRate: b661.commissionRate,
      currency: b661.currency,
      ownerPrice661: true,
    };
  }
  const { r, pricingKey } = rateForApplication(provider, serviceType, { durationMinutes: duration });
  if (!r) return null;
  // 16/12/2026 (Daniel) — une offre faite reste une offre : le tarif ANNONCÉ à la candidature, pas celui que le
  // prestataire a pu changer depuis dans son profil (dates changées, ou simple choix du candidat).
  const kept = useProfileRate ? null : announcedRate1612({ application, provider, unit: r.unit, duration });
  const est = engine.estimate({
    serviceType: pricingKey, rate: kept ? kept.rate : r.rate, post, commissionRate, currency,
    weeklyRate: kept && kept.weeklyRate ? kept.weeklyRate : provider.weeklyRate,
  });
  if (est.indicative) return null;
  const addOns = Array.isArray(application.pricing && application.pricing.addOns) ? application.pricing.addOns : [];
  const breakdown = calculateTotalWithAddOns(est.unitTotal, addOns, currency, commissionRate);
  const days = est.days || engine.dayCount(post) || 0; // 667 — jours facturés (garde), jours de la période sinon
  return {
    basePrice: breakdown.basePrice,
    pricingTier: est.weeklyApplied ? 'weekly' : tierForUnit(est.unit),
    weeklyApplied: est.weeklyApplied === true,
    weeklyRate: est.weeklyApplied ? est.weeklyRate : null,
    weeks: est.weeklyApplied ? est.weeks : null,
    appliedRate: kept ? kept.rate : r.rate,
    totalHours: 0,
    totalDays: days,
    quantity: est.quantity,
    unit: est.unit,
    indicative: false,
    addOns: breakdown.addOns || [],
    addOnsTotal: breakdown.addOnsTotal || 0,
    totalPrice: breakdown.totalPrice,
    commission: breakdown.commission,
    netPayout: breakdown.netPayout,
    commissionRate: breakdown.commissionRate,
    currency: breakdown.currency,
  };
}

/**
 * Recalcule les candidatures en attente d'une demande qui vient de recevoir ses dates.
 * @param {object} post  document Post (après enregistrement des dates)
 * @param {{notify?:boolean, send?:Function, onlyIndicative?:boolean}} [opts]
 * @returns {Promise<{repriced:string[], skipped:string[], notified:boolean}>}
 */
async function repriceApplicationsForPost(post, opts = {}) {
  const Application = require('../models/Application');
  const out = { repriced: [], skipped: [], notified: false };
  if (!post || engine.effectiveDateMode(post) === 'tbd') return out;
  const filter = { postId: post._id, status: 'pending' };
  if (opts.onlyIndicative) filter['pricing.indicative'] = true;
  const pending = await Application.find(filter);
  if (!pending.length) return out;
  const Sitter = require('../models/Sitter');
  const Walker = require('../models/Walker');
  for (const app of pending) {
    try {
      const providerRole = app.walkerId ? 'walker' : 'sitter';
      const Model = providerRole === 'walker' ? Walker : Sitter;
      // eslint-disable-next-line no-await-in-loop
      const provider = await Model.findById(providerRole === 'walker' ? app.walkerId : app.sitterId)
        .select('hourlyRate dailyRate weeklyRate monthlyRate visitRate visitDurationMinutes walkRates currency isTopSitter isTopWalker').lean();
      if (!provider) { out.skipped.push(String(app._id)); continue; }
      // 2211 — prix négocié encore valable pour cette demande : jamais recalculé. Plus valable (la
      // demande a changé) : annulé ici, puis recalculé ci-dessous comme les autres.
      if (negotiatedGuard2211(app, post) === 'keep') { out.skipped.push(String(app._id)); continue; }
      const pricing = priceApplication({ application: app, post, provider, providerRole });
      if (!pricing) {
        // 2610 (ZOE, relevé de LEO) — le candidat n'a AUCUN tarif pour le service de la demande
        // (ex. promeneur sur une garde) : avant, la candidature restait « indicative » sur une
        // demande datée → « pose tes dates » alors que les dates étaient posées, Choisir bloqué
        // sans explication. Elle passe en « tarif à venir » (stale), comme au changement de service.
        if (!(app.pricing && app.pricing.stale === true)) {
          const unit = engine.quantityFor(post, engine.mainService(post)).unit;
          app.pricing = {
            ...indicativePricing({ post, provider, providerRole, serviceType: engine.mainService(post), duration: post.walkDurationMinutes, addOns: Array.isArray(app.pricing && app.pricing.addOns) ? app.pricing.addOns : [] }),
            appliedRate: 0, unit, indicative: true, stale: true, totalPrice: null, commission: null, netPayout: null, basePrice: null, quantity: null,
          };
          // eslint-disable-next-line no-await-in-loop
          await app.save();
        }
        out.skipped.push(String(app._id));
        continue;
      }
      app.pricing = pricing;
      // Une candidature posée sans dates n'a ni date ni créneau : la réservation les exige.
      if (!app.timeSlot) app.timeSlot = 'flexible';
      // 30/11/2026 (build 650) — instants comme avant + jours locaux de la demande ; serviceDate = minuit UTC du
      // jour quand il est connu, sinon post.startDate (utils/serviceDay650.copyPostDatesTo).
      require('../utils/serviceDay650').copyPostDatesTo(app, post);
      // eslint-disable-next-line no-await-in-loop
      await app.save();
      out.repriced.push(String(app._id));
    } catch (e) {
      out.skipped.push(String(app._id));
      logger.warn(`[reprice620] candidature ${app._id} : ${e && e.message ? e.message : e}`);
    }
  }
  if (out.repriced.length && opts.notify !== false) {
    // 2610 (ZOE, relevé de LEO : « enregistrer mes dates » prenait 1,3 à 9,8 s) — la notification
    // (cloche + push + e-mail SMTP) partait AVANT la réponse au propriétaire. Elle part désormais
    // en arrière-plan ; `opts.await === true` garde l'ancien comportement (tests).
    const notifyNow = async () => {
      const send = typeof opts.send === 'function' ? opts.send : require('./notificationSender').sendNotification;
      await send({
        userId: String(post.ownerId && post.ownerId._id ? post.ownerId._id : post.ownerId),
        role: 'owner',
        type: TYPE_PRICING_UPDATED,
        data: {
          postId: String(post._id),
          applicationId: out.repriced[0],
          candidates: String(out.repriced.length),
          pricing620: '1',
        },
      });
    };
    out.notified = true;
    const run = notifyNow().catch((e) => logger.warn(`[reprice620] notification : ${e && e.message ? e.message : e}`));
    if (opts.await === true) await run;
  }
  return out;
}

/**
 * Bloc `pricing` INDICATIF d'une candidature sur une demande « dates à prévoir ».
 * @returns {object} (appliedRate = tarif unitaire, 0 si le prestataire n'en a pas pour ce service)
 */
function indicativePricing({ post, provider, providerRole, serviceType, duration, addOns = [] }) {
  const key = engine.mainService(post) || engine.serviceKey(serviceType);
  const { r, pricingKey } = rateForApplication(provider, key, { durationMinutes: Number(duration) || undefined });
  const isTop = providerRole === 'walker' ? provider.isTopWalker === true : provider.isTopSitter === true;
  const q = engine.quantityFor(post, pricingKey);
  return {
    basePrice: null,
    pricingTier: 'indicative',
    appliedRate: r ? r.rate : 0,
    totalHours: 0,
    totalDays: 0,
    quantity: null,
    unit: r ? r.unit : q.unit,
    indicative: true,
    addOns: addOns.map((a) => ({ type: a.type || '', description: a.description || '', amount: Number(a.amount) || 0 })),
    addOnsTotal: addOns.reduce((s, a) => s + (Number(a.amount) || 0), 0),
    totalPrice: null,
    commission: null,
    netPayout: null,
    commissionRate: commissionRateForProvider(isTop),
  };
}

/* ─────────────────────────────────────────────────────────────────────────────
 * 620b (ZOE, 24/10/2026 — ordre de Daniel « requalifie la demande de Svitlana en visites à
 * domicile, 1 par jour, et préviens les gardiens ») — LA DEMANDE CHANGE DE SERVICE.
 *
 * Quand `updatePost` change le service (`serviceTypes`), les visites par jour ou le lieu de
 * garde d'une demande qui a des candidatures EN ATTENTE, chacune est recalculée par le
 * moteur unique pour le NOUVEAU service :
 *   · le prestataire a un tarif pour ce service (ex. visitRate > 0) → nouveaux totaux
 *     (ou tarif unitaire indicatif si la demande est « dates à prévoir ») ; notification
 *     `application_pricing_updated` au prestataire (gabarit application_service_repriced)
 *     et UNE au propriétaire (gabarit application_service_repriced_owner) ;
 *   · sinon → `pricing.indicative = true`, `pricing.stale = true`, totaux null (« tarif à
 *     venir » côté propriétaire) ; notification `application_service_changed` au prestataire
 *     (« ajoute ton tarif par visite pour rester candidat »).
 * Idempotent : une candidature déjà alignée sur le nouveau service (même service, même
 * unité, ou déjà marquée stale) n'est ni réécrite ni re-notifiée → aucun double envoi.
 * ───────────────────────────────────────────────────────────────────────────── */
const TYPE_SERVICE_CHANGED = 'application_service_changed';
const TEMPLATE_SERVICE_REPRICED = 'application_service_repriced';
const TEMPLATE_SERVICE_REPRICED_OWNER = 'application_service_repriced_owner';

const UNIT_LABEL = {
  visit: { fr: 'par visite', en: 'per visit', es: 'por visita', de: 'pro Besuch', it: 'a visita', pt: 'por visita', ko: '방문당', ja: '訪問ごと', pl: 'za wizytę' },
  day: { fr: 'par jour', en: 'per day', es: 'por día', de: 'pro Tag', it: 'al giorno', pt: 'por dia', ko: '일당', ja: '1日ごと', pl: 'za dzień' },
  night: { fr: 'par nuit', en: 'per night', es: 'por noche', de: 'pro Nacht', it: 'a notte', pt: 'por noite', ko: '1박당', ja: '1泊ごと', pl: 'za noc' },
  walk: { fr: 'par balade', en: 'per walk', es: 'por paseo', de: 'pro Spaziergang', it: 'a passeggiata', pt: 'por passeio', ko: '산책당', ja: '散歩ごと', pl: 'za spacer' },
};

/**
 * Libellé du service dans la langue du lecteur : catalogue 620, sinon le nom des alertes (utils/requestAlertText612), sinon
 * « Garde ». 01/01/2027 (BOB) — JAMAIS la clé : un candidat lisait « La demande est passée en pet_sitting ».
 */
function serviceLabel(serviceType, lang) {
  const key = engine.serviceKey(serviceType);
  const l = String(lang || 'fr').slice(0, 2);
  try {
    const cat = require('./serviceCatalogService').getServices620();
    const list = Array.isArray(cat) ? cat : (cat && Array.isArray(cat.all) ? cat.all : []);
    const entry = list.find((x) => x && x.key === key);
    if (entry && entry.label) { const word = entry.label[l] || entry.label.en || entry.label.fr; if (word) return word; }
  } catch (_) { /* catalogue indisponible : noms des alertes */ }
  const names = require('../utils/requestAlertText612');
  const known = names.serviceKey(key);
  if (!known) logger.warn(`[service] clé de service inconnue, « Garde » écrit à la place : « ${String(key).slice(0, 60)} »`);
  const n = names.SERVICE_NAMES[known || 'pet_sitting'];
  return n[l] || n.en;
}
const unitLabel = (unit, lang) => (UNIT_LABEL[unit] || UNIT_LABEL.day)[String(lang || 'fr').slice(0, 2)] || UNIT_LABEL[unit].fr;

/**
 * 677 — le lieu d'une garde, LU PAR LE PRESTATAIRE (« chez toi » = chez lui), quand il est SÛR ; '' sinon. Mots :
 * build_677/contrat_mots.md, décision D1. Une promenade ou une visite n'en a pas besoin ici.
 */
const PLACE_YOURS = { fr: 'chez toi', en: 'at your home', es: 'en tu casa', de: 'bei dir zu Hause', it: 'a casa tua', pt: 'em tua casa', pl: 'u ciebie w domu', ko: '내 집', ja: '自宅' };
const PLACE_OWNER = { fr: 'chez le propriétaire', en: "at the owner's home", es: 'en casa del dueño', de: 'beim Tierhalter', it: 'a casa del proprietario', pt: 'em casa do dono', pl: 'u właściciela', ko: '반려인 집', ja: '飼い主の自宅' };
function placeForProvider677(post, lang) {
  if (!post || require('../utils/serviceLocation587').serviceFamily(post.serviceTypes) !== 'sitting') return '';
  const words = post.serviceLocation === 'at_sitter' ? PLACE_YOURS : (post.serviceLocation === 'at_owner' && post.placeChosen667 === true ? PLACE_OWNER : null);
  return words ? (words[String(lang || 'fr').slice(0, 2)] || words.en) : '';
}

/**
 * 677 (D7 de ZOE, ordre écrit de Daniel : « Dans le 677 ») — LA DEMANDE FAIT FOI. Le propriétaire change le lieu : toutes les
 * candidatures EN ATTENTE de cette demande le prennent (une seule écriture). Jamais une candidature refusée ou archivée. Le
 * candidat choisi et sa réservation NON PAYÉE suivent avec leur prix (services/datesChanged667). Un échec est écrit au journal : au choix, la réservation relit la demande.
 * @returns {Promise<number>} candidatures changées
 */
async function copyPlaceToPending677(post) {
  const place = require('../utils/serviceLocation587').copyServiceLocation(post, {});
  if (!place.serviceLocation) return 0;
  const Application = require('../models/Application');
  const open = { postId: post._id, status: 'pending', archivedAt: null };
  const r = await Application.updateMany(open, { $set: place });
  if (post.houseSittingVenue) await Application.updateMany({ ...open, serviceType: 'house_sitting' }, { $set: { houseSittingVenue: post.houseSittingVenue } });
  return r.modifiedCount || 0;
}

/** Empreinte « service » d'une demande : service principal, visites/jour, lieu de garde. */
function serviceFingerprint(post) {
  const key = engine.mainService(post || {});
  return [key, engine.visitsPerDayOf(post || {}), (post && post.houseSittingVenue) || '', (post && post.serviceLocation) || ''].join('|');
}

/**
 * Une candidature déjà alignée sur le service actuel de la demande n'est pas retouchée.
 * `hasRate` : le prestataire a maintenant un tarif pour ce service → une candidature
 * « tarif à venir » (stale) n'est plus alignée, on la recalcule.
 */
function isAligned(app, post, hasRate = false, pricingKey = null) {
  const key = engine.mainService(post);
  const q = engine.quantityFor(post, pricingKey || key);
  const sameService = engine.serviceKey(app.serviceType) === key;
  const p = app.pricing || {};
  if (!sameService) return false;
  if (p.stale === true) return !hasRate;
  if (engine.effectiveDateMode(post) === 'tbd') return p.indicative === true && p.unit === q.unit;
  return p.indicative !== true && p.unit === q.unit && Number(p.quantity) === Number(q.quantity);
}

const near = (a, b) => Math.abs((Number(a) || 0) - (Number(b) || 0)) <= 0.011;

/**
 * 2211 (« Proposer mon prix ») — garde-fou commun des recalculs : 'keep' = prix négocié (proposé par
 * le propriétaire, accepté par le prestataire) toujours valable pour cette demande → ne pas y toucher ;
 * 'dropped' = il ne l'est plus (dates / service / visites changés) → annulé sur le document, le
 * recalcul habituel continue ; 'none' = candidature ordinaire. Jamais d'exception.
 */
function negotiatedGuard2211(app, post) {
  try { return require('./priceOffer2211').guardNegotiated(app, post); } catch (_) { return 'none'; }
}

/**
 * 2610 (ZOE) — le bloc `pricing` stocké correspond-il au prix que calcule le moteur unique
 * aujourd'hui ? (tarif unitaire, quantité, unité, total). Une candidature « tarif à venir »
 * sans tarif connu est conforme ; avec un tarif désormais connu, elle ne l'est plus.
 */
function matchesExpected(app, post, provider, providerRole, r) {
  const p = app.pricing || {};
  // 2211 — un prix négocié valable EST le prix attendu (lecture seule : rien n'est modifié ici).
  try { if (require('./priceOffer2211').isNegotiatedValid(app, post)) return true; } catch (_) { /* contrôle habituel */ }
  if (!r) return p.stale === true;
  if (p.stale === true) return false;
  const isTbd = engine.effectiveDateMode(post) === 'tbd';
  if (isTbd) {
    return p.indicative === true && p.totalPrice == null && near(p.appliedRate, r.rate);
  }
  const expected = priceApplication({ application: app, post, provider, providerRole });
  if (!expected) return false;
  return p.indicative !== true
    && p.unit === expected.unit
    && Number(p.quantity) === Number(expected.quantity)
    && near(p.appliedRate, expected.appliedRate)
    && near(p.totalPrice, expected.totalPrice);
}

/** Total incohérent : inférieur au tarif unitaire, ou absent sur une demande datée. */
function isIncoherentTotal(pricing) {
  const p = pricing || {};
  if (p.indicative === true || p.stale === true) return false;
  const total = Number(p.totalPrice);
  const rate = Number(p.appliedRate);
  if (!(total > 0)) return true;
  return rate > 0 && total + 0.001 < rate;
}

const fmtMoney = (n, currency, lang) => {
  try { return new Intl.NumberFormat(String(lang || 'fr').slice(0, 2), { style: 'currency', currency: currency || 'EUR' }).format(Number(n) || 0); }
  catch (_) { return `${Number(n) || 0} ${currency || 'EUR'}`; }
};

/**
 * 01/01/2027 (décision de BOB) — le candidat CHOISI a perdu sa réservation parce que le service a changé : ajouté à la fin de
 * l'avis du service, pour lui seul. « Le propriétaire » = le mot du contrat (build_677/contrat_mots.md, `svc677_at_owner`).
 */
const CHOOSE_AGAIN = {
  fr: 'Le propriétaire devra te choisir de nouveau.', en: 'The owner will need to choose you again.', es: 'El dueño tendrá que elegirte de nuevo.',
  de: 'Der Tierhalter muss dich erneut auswählen.', it: 'Il proprietario dovrà sceglierti di nuovo.', pt: 'O dono terá de te escolher de novo.',
  pl: 'Właściciel będzie musiał wybrać Cię ponownie.', ko: '반려인이 회원님을 다시 선택해야 해요.', ja: '飼い主さんにもう一度選んでもらう必要があります。',
};
/** Le texte de l'avis du service, tel qu'il est dans locales/<langue>/notifications.json, suivi de la phrase du choix rendu. */
function releasedText(template, lang, data) {
  const two = String(lang || '').slice(0, 2).toLowerCase();
  const l = Object.prototype.hasOwnProperty.call(CHOOSE_AGAIN, two) ? two : 'en';
  const t = require(`../locales/${l}/notifications.json`)[template];
  const fill = (x) => String(x || '').replace(/\{\{(\w+)\}\}/g, (_, k) => (data[k] == null ? '' : String(data[k])));
  return { reminderTitle: fill(t.title), reminderBody: `${fill(t.body).replace(/[.。]$/, '')}${l === 'ja' ? '。' : '. '}${CHOOSE_AGAIN[l]}` };
}

/**
 * « La demande est passée en … » à UN candidat : recalculé (son net), ou « ajoute ton tarif ». Sert aussi au candidat choisi
 * (services/datesChanged667). 29/12/2026 (contrôle de ZOE, C2) — demande MASQUÉE : le candidat sans réservation qui tient n'est
 * pas prévenu (utils/hiddenLink2912). c = { app, providerId, providerRole, lang, kind, pricing?, unit?, released? } ;
 * released : choix rendu par ce changement de service, la phrase CHOOSE_AGAIN est ajoutée.
 * @returns {Promise<boolean>} envoyé
 */
async function tellServiceChanged(post, c, send, extra = {}) {
  if (await require('../utils/hiddenLink2912').maskedForCandidate2912({ app: c.app, post })) return false;
  const key = engine.mainService(post);
  const data = { postId: String(post._id), applicationId: String(c.app._id), service: [serviceLabel(key, c.lang), placeForProvider677(post, c.lang)].filter(Boolean).join(' · '), serviceKey: key, serviceChanged: '1' }; // 677 — avec le lieu, s'il est sûr
  if (c.kind === 'repriced') {
    const p = c.pricing;
    const total = p.indicative ? `${fmtMoney(p.appliedRate, p.currency, c.lang)} ${unitLabel(p.unit, c.lang)}` : fmtMoney(p.netPayout, p.currency, c.lang); // 667 — son net, pas le total du propriétaire
    const d = { ...data, total, candidates: '1', pricing620: '1' };
    const again = c.released ? releasedText(TEMPLATE_SERVICE_REPRICED, c.lang, d) : null;
    await send({ userId: c.providerId, role: c.providerRole, type: TYPE_PRICING_UPDATED, templateType: again ? 'application_reminder_615' : TEMPLATE_SERVICE_REPRICED, ...extra, data: { ...d, ...again } });
  } else {
    const d = { ...data, unitLabel: unitLabel(c.unit, c.lang) };
    const again = c.released ? releasedText(TYPE_SERVICE_CHANGED, c.lang, d) : null;
    await send({ userId: c.providerId, role: c.providerRole, type: TYPE_SERVICE_CHANGED, ...(again ? { templateType: 'application_reminder_615' } : {}), ...extra, data: { ...d, ...again } });
  }
  return true;
}

/**
 * Recalcule / marque les candidatures en attente après un changement de service de la demande.
 * @param {object} post   document Post (après enregistrement)
 * @param {{notify?:boolean, send?:Function, force?:boolean, dryRun?:boolean, quiet?:Function}} [opts]
 * @returns {Promise<{repriced:string[], stale:string[], skipped:string[], aligned:string[], notified:{owner:boolean, providers:number}}>}
 */
async function repriceAfterServiceChange(post, opts = {}) {
  const Application = require('../models/Application');
  const out = { repriced: [], stale: [], skipped: [], aligned: [], notified: { owner: false, providers: 0 }, details: [] };
  if (!post) return out;
  // 3110 (FLO, décision de BOB) — `includeRejected` (recalcul SILENCIEUX seulement) : les candidatures
  // refusées gardaient l'ancien prix « 1 heure » (2,70 € pour 8 mois) ; on les aligne aussi pour
  // qu'aucun prix absurde ne reste affiché. Jamais d'envoi pour elles (notify doit valoir false).
  const statuses = opts.includeRejected === true && opts.notify === false ? ['pending', 'rejected'] : ['pending'];
  const pending = await Application.find({ postId: post._id, status: { $in: statuses } });
  if (!pending.length) return out;
  const Sitter = require('../models/Sitter');
  const Walker = require('../models/Walker');
  const Owner = require('../models/Owner');
  const key = engine.mainService(post);
  const isTbd = engine.effectiveDateMode(post) === 'tbd';
  const send = opts.notify === false ? null : (typeof opts.send === 'function' ? opts.send : require('./notificationSender').sendNotification);
  const ownerId = String(post.ownerId && post.ownerId._id ? post.ownerId._id : post.ownerId);
  let ownerLang = 'fr';
  try { const o = await Owner.findById(ownerId).select('appLocale language').lean(); ownerLang = (o && (o.appLocale || o.language)) || 'fr'; } catch (_) { /* fr */ }
  const changed = [];
  for (const app of pending) {
    try {
      const providerRole = app.walkerId ? 'walker' : 'sitter';
      const Model = providerRole === 'walker' ? Walker : Sitter;
      // eslint-disable-next-line no-await-in-loop
      const provider = await Model.findById(providerRole === 'walker' ? app.walkerId : app.sitterId)
        .select('hourlyRate dailyRate weeklyRate monthlyRate visitRate visitDurationMinutes walkRates currency isTopSitter isTopWalker appLocale language').lean();
      if (!provider) { out.skipped.push(String(app._id)); continue; }
      // 2211 — prix négocié valable : « aligné », même avec `force` (il n'est pas le prix du moteur, et
      // c'est voulu). Plus valable : annulé sur le document, puis recalculé ci-dessous.
      if (negotiatedGuard2211(app, post) === 'keep') { out.aligned.push(String(app._id)); continue; }
      const { r, pricingKey } = rateForApplication(provider, key, { durationMinutes: Number(post.walkDurationMinutes || app.duration) || undefined });
      // 2610 — « aligné » = le prix STOCKÉ est celui que donne le moteur aujourd'hui (tarif,
      // quantité, total). Avant, seuls le service et l'unité étaient comparés : 2,70 € pour un
      // tarif de 18 €/jour passait pour « aligné » et n'était jamais corrigé.
      if (!opts.force && isAligned(app, post, !!r, pricingKey) && matchesExpected(app, post, provider, providerRole, r)) { out.aligned.push(String(app._id)); continue; }
      const providerId = String(providerRole === 'walker' ? app.walkerId : app.sitterId);
      const lang = provider.appLocale || provider.language || 'fr';
      const before = app.serviceType;
      const totalBefore = app.pricing && typeof app.pricing.totalPrice === 'number' ? app.pricing.totalPrice : null;
      const rateBefore = app.pricing && typeof app.pricing.appliedRate === 'number' ? app.pricing.appliedRate : null;
      app.serviceType = key;
      app.houseSittingVenue = key === 'house_sitting' ? (post.houseSittingVenue || app.houseSittingVenue || null) : null;
      let pricing = null;
      if (r) {
        pricing = isTbd
          ? indicativePricing({ post, provider, providerRole, serviceType: key, duration: post.walkDurationMinutes, addOns: Array.isArray(app.pricing && app.pricing.addOns) ? app.pricing.addOns : [] })
          : priceApplication({ application: app, post, provider, providerRole });
      }
      if (pricing) {
        pricing.stale = false;
        app.pricing = pricing;
        if (!isTbd) {
          if (!app.timeSlot) app.timeSlot = 'flexible';
          // 30/11/2026 (build 650) — instants comme avant + jours locaux de la demande ; serviceDate = minuit UTC du
          // jour quand il est connu, sinon post.startDate (utils/serviceDay650.copyPostDatesTo).
          require('../utils/serviceDay650').copyPostDatesTo(app, post);
        }
        out.repriced.push(String(app._id));
        changed.push({ app, providerId, providerRole, lang, kind: 'repriced', pricing });
      } else {
        const unit = engine.quantityFor(post, key).unit;
        app.pricing = {
          ...indicativePricing({ post, provider, providerRole, serviceType: key, duration: post.walkDurationMinutes, addOns: Array.isArray(app.pricing && app.pricing.addOns) ? app.pricing.addOns : [] }),
          appliedRate: 0, unit, indicative: true, stale: true, totalPrice: null, commission: null, netPayout: null, basePrice: null, quantity: null,
        };
        out.stale.push(String(app._id));
        changed.push({ app, providerId, providerRole, lang, kind: 'stale', unit });
      }
      out.details.push({ id: String(app._id), providerId, role: providerRole, from: before, to: key, kind: pricing ? 'repriced' : 'stale', total: pricing ? pricing.totalPrice : null, rate: pricing ? pricing.appliedRate : 0, totalBefore, rateBefore, quantity: pricing ? pricing.quantity : null, unit: pricing ? pricing.unit : null, indicative: pricing ? !!pricing.indicative : true, currency: pricing ? pricing.currency : null });
      // eslint-disable-next-line no-await-in-loop
      if (!opts.dryRun) await app.save();
    } catch (e) {
      out.skipped.push(String(app._id));
      logger.warn(`[reprice620b] candidature ${app._id} : ${e && e.message ? e.message : e}`);
    }
  }
  // 01/01/2027 — `quiet(id)` : ce candidat RECALCULÉ lit l'avis du lieu à la place (services/datesChanged667) ; un « tarif à
  // venir » garde toujours l'avis qui lui demande son tarif.
  const told = (c) => c.kind !== 'repriced' || !(typeof opts.quiet === 'function' && opts.quiet(String(c.app._id)));
  out.told = changed.filter(told).map((c) => String(c.app._id));
  if (opts.dryRun || !send || !changed.length) return out;
  for (const c of changed) {
    try {
      // eslint-disable-next-line no-await-in-loop
      if (told(c) && await tellServiceChanged(post, c, send)) out.notified.providers += 1;
    } catch (e) {
      logger.warn(`[reprice620b] notification prestataire ${c.providerId} : ${e && e.message ? e.message : e}`);
    }
  }
  if (out.repriced.length) {
    try {
      await send({
        userId: ownerId, role: 'owner', type: TYPE_PRICING_UPDATED, templateType: TEMPLATE_SERVICE_REPRICED_OWNER,
        data: { postId: String(post._id), applicationId: out.repriced[0], candidates: String(out.repriced.length), service: serviceLabel(key, ownerLang), serviceKey: key, serviceChanged: '1', pricing620: '1' },
      });
      out.notified.owner = true;
    } catch (e) {
      logger.warn(`[reprice620b] notification propriétaire : ${e && e.message ? e.message : e}`);
    }
  }
  return out;
}

/* ─────────────────────────────────────────────────────────────────────────────
 * 620c (ZOE, 24/10/2026 — décision de Daniel, 21 h, via BOB) — LE PRESTATAIRE AJOUTE OU
 * CHANGE SON TARIF.
 *
 * À chaque PUT qui pose ou change un tarif (PUT /users/me/profile, /sitters/me/pricing|rates,
 * /sitters/me/profile, /walkers/me/rates), ses candidatures EN ATTENTE marquées « tarif à
 * venir » (`pricing.stale = true`) sur une demande dont il tarife désormais le service sont
 * recalculées par le moteur unique (totaux réels, ou tarif unitaire indicatif si la demande
 * est « dates à prévoir »), `stale = false`, puis :
 *   · le propriétaire reçoit `application_pricing_updated` (gabarit application_rate_added_owner :
 *     « <Prénom> a ajouté son tarif : <total> ») ;
 *   · le prestataire reçoit `application_pricing_updated` (gabarit application_rate_added).
 * Une candidature qui n'était PAS stale n'est jamais retouchée : une offre faite reste une
 * offre, et rien n'est envoyé. Idempotent : `stale` passe à false, un second PUT identique ne
 * trouve plus rien (0 envoi). Comptes de test : aucun e-mail (règle +test du notificationSender).
 * ───────────────────────────────────────────────────────────────────────────── */
const TEMPLATE_RATE_ADDED = 'application_rate_added';
const TEMPLATE_RATE_ADDED_OWNER = 'application_rate_added_owner';
const RATE_FIELDS = ['hourlyRate', 'dailyRate', 'weeklyRate', 'monthlyRate', 'visitRate', 'visitDurationMinutes', 'walkRates'];

/** Le corps d'une requête pose ou change un tarif (champs de la grille 620). */
function touchesRates(body) {
  const b = body && typeof body === 'object' ? body : {};
  return RATE_FIELDS.some((k) => Object.prototype.hasOwnProperty.call(b, k) && b[k] !== undefined);
}

const firstNameOf = (p) => {
  const f = String((p && p.firstName) || '').trim();
  if (f) return f;
  return String((p && p.name) || '').trim().split(/\s+/)[0] || 'HoPetSit';
};

/**
 * Recalcule les candidatures « tarif à venir » d'un prestataire qui vient de poser un tarif.
 * @param {{providerId:string, providerRole:'sitter'|'walker'}} who
 * @param {{notify?:boolean, send?:Function, dryRun?:boolean}} [opts]
 * @returns {Promise<{repriced:string[], kept:string[], skipped:string[], notified:{owners:number, provider:number}, details:object[]}>}
 */
async function repriceAfterRateChange({ providerId, providerRole } = {}, opts = {}) {
  const out = { repriced: [], kept: [], skipped: [], notified: { owners: 0, provider: 0 }, details: [] };
  if (!providerId) return out;
  const role = providerRole === 'walker' ? 'walker' : 'sitter';
  const Application = require('../models/Application');
  const Post = require('../models/Post');
  const Model = role === 'walker' ? require('../models/Walker') : require('../models/Sitter');
  const provider = await Model.findById(providerId)
    .select('name firstName hourlyRate dailyRate weeklyRate monthlyRate visitRate visitDurationMinutes walkRates currency isTopSitter isTopWalker appLocale language').lean();
  if (!provider) return out;
  // 2810b — + les candidatures de visites facturées au tarif JOUR faute de tarif par visite :
  // dès que le gardien pose son tarif par visite, elles passent à son vrai prix visite.
  const filter = { status: 'pending', $or: [{ 'pricing.stale': true }, { serviceType: 'home_visit', 'pricing.unit': 'day' }] };
  // 2511 (BOB) — + les candidatures restées au prix « tarif d'une heure × 8 » (repli supprimé le 25/11) : dès que le
  // gardien pose son vrai tarif à la journée, elles passent à ce tarif, comme promis dans la notification.
  const fallback2511 = Number(provider.hourlyRate) > 0 ? Math.round(Number(provider.hourlyRate) * 8 * 100) / 100 : 0;
  if (fallback2511 > 0) filter.$or.push({ 'pricing.unit': { $in: ['day', 'night'] }, 'pricing.appliedRate': fallback2511 });
  filter[role === 'walker' ? 'walkerId' : 'sitterId'] = provider._id;
  const stale = await Application.find(filter);
  if (!stale.length) return out;
  const send = opts.notify === false ? null : (typeof opts.send === 'function' ? opts.send : require('./notificationSender').sendNotification);
  const lang = provider.appLocale || provider.language || 'fr';
  const changed = [];
  for (const app of stale) {
    try {
      // eslint-disable-next-line no-await-in-loop
      const post = await Post.findById(app.postId).lean();
      if (!post || post.status === 'closed') { out.skipped.push(String(app._id)); continue; }
      // 2211 — le tarif du PROFIL change, la demande non : un prix négocié valable reste.
      if (negotiatedGuard2211(app, post) === 'keep') { out.kept.push(String(app._id)); continue; }
      const key = engine.mainService(post);
      const { r } = rateForApplication(provider, key, { durationMinutes: Number(post.walkDurationMinutes || app.duration) || undefined });
      if (!r) { out.kept.push(String(app._id)); continue; } // toujours pas de tarif pour ce service
      // 2810b — déjà au tarif jour et toujours pas de tarif par visite : rien ne change, rien n'est envoyé.
      if (r.fallbackFromVisit && !(app.pricing && app.pricing.stale === true)) { out.kept.push(String(app._id)); continue; }
      const isTbd = engine.effectiveDateMode(post) === 'tbd';
      const addOns = Array.isArray(app.pricing && app.pricing.addOns) ? app.pricing.addOns : [];
      const pricing = isTbd
        ? indicativePricing({ post, provider, providerRole: role, serviceType: key, duration: post.walkDurationMinutes, addOns })
        : priceApplication({ application: app, post, provider, providerRole: role, useProfileRate: true }); // il vient de poser son tarif
      if (!pricing) { out.skipped.push(String(app._id)); continue; }
      // 2511 — candidature déjà au bon prix (tarif à la journée égal à 8 heures) : rien ne change, rien n'est envoyé.
      if (!(app.pricing && app.pricing.stale === true) && !isTbd && Number(app.pricing && app.pricing.totalPrice) === Number(pricing.totalPrice)) { out.kept.push(String(app._id)); continue; }
      pricing.stale = false;
      app.serviceType = key;
      app.pricing = pricing;
      if (!isTbd) {
        if (!app.timeSlot) app.timeSlot = 'flexible';
        // 30/11/2026 (build 650) — instants comme avant + jours locaux de la demande ; serviceDate = minuit UTC du
        // jour quand il est connu, sinon post.startDate (utils/serviceDay650.copyPostDatesTo).
        require('../utils/serviceDay650').copyPostDatesTo(app, post);
      }
      // eslint-disable-next-line no-await-in-loop
      if (!opts.dryRun) await app.save();
      out.repriced.push(String(app._id));
      out.details.push({ id: String(app._id), postId: String(post._id), service: key, total: pricing.totalPrice, rate: pricing.appliedRate, unit: pricing.unit, indicative: !!pricing.indicative });
      changed.push({ app, post, pricing, key });
    } catch (e) {
      out.skipped.push(String(app._id));
      logger.warn(`[reprice620c] candidature ${app._id} : ${e && e.message ? e.message : e}`);
    }
  }
  if (opts.dryRun || !send || !changed.length) return out;
  const Owner = require('../models/Owner');
  const providerName = firstNameOf(provider);
  // 29/12/2026 (2e contrôle de ZOE) — demande MASQUÉE : le prix est recalculé comme avant (il sera juste si elle revient
  // en ligne), mais personne n'est prévenu. Le candidat n'a plus rien à lire de cette demande (utils/hiddenLink2912), et
  // le propriétaire ne peut ni voir cette candidature dans sa liste ni la choisir (REQUEST_OFFLINE) : l'avis ne menait
  // nulle part.
  const { maskedForCandidate2912: masked2912 } = require('../utils/hiddenLink2912');
  for (const c of changed) {
    // eslint-disable-next-line no-await-in-loop
    if (await masked2912({ app: c.app, post: c.post })) continue;
    const ownerId = String(c.post.ownerId && c.post.ownerId._id ? c.post.ownerId._id : c.post.ownerId);
    let ownerLang = 'fr';
    try {
      // eslint-disable-next-line no-await-in-loop
      const o = await Owner.findById(ownerId).select('appLocale language').lean();
      ownerLang = (o && (o.appLocale || o.language)) || 'fr';
    } catch (_) { /* fr */ }
    // 2610 — tarif indicatif FRAIS COMPRIS pour le propriétaire, net pour le prestataire.
    const totalIn = (l, forOwner = false) => (c.pricing.indicative
      ? `${fmtMoney(forOwner ? ownerUnitRate(c.pricing) : c.pricing.appliedRate, c.pricing.currency, l)} ${unitLabel(c.pricing.unit, l)}`
      : fmtMoney(forOwner ? c.pricing.totalPrice : c.pricing.netPayout, c.pricing.currency, l)); // 667 — net pour le prestataire
    const base = { postId: String(c.post._id), applicationId: String(c.app._id), serviceKey: c.key, rateAdded: '1', pricing620: '1', candidates: '1' };
    try {
      // eslint-disable-next-line no-await-in-loop
      await send({
        userId: ownerId, role: 'owner', type: TYPE_PRICING_UPDATED, templateType: TEMPLATE_RATE_ADDED_OWNER,
        data: { ...base, providerName, total: totalIn(ownerLang, true), service: serviceLabel(c.key, ownerLang) },
      });
      out.notified.owners += 1;
    } catch (e) {
      logger.warn(`[reprice620c] notification propriétaire ${ownerId} : ${e && e.message ? e.message : e}`);
    }
    try {
      // eslint-disable-next-line no-await-in-loop
      await send({
        userId: String(provider._id), role, type: TYPE_PRICING_UPDATED, templateType: TEMPLATE_RATE_ADDED,
        data: { ...base, total: totalIn(lang), service: serviceLabel(c.key, lang) },
      });
      out.notified.provider += 1;
    } catch (e) {
      logger.warn(`[reprice620c] notification prestataire ${provider._id} : ${e && e.message ? e.message : e}`);
    }
  }
  return out;
}

/**
 * Appel « jamais bloquant » depuis les contrôleurs de profil / tarifs : ne lève pas, renvoie
 * `{ repriced: n }` quand au moins une candidature a été recalculée, sinon null.
 */
async function repriceAfterRateChangeSafe(body, who) {
  try {
    if (!touchesRates(body)) return null;
    const r = await repriceAfterRateChange(who);
    return r.repriced.length ? { repriced: r.repriced.length, notified: r.notified } : null;
  } catch (e) {
    logger.warn(`[reprice620c] ${e && e.message ? e.message : e}`);
    return null;
  }
}

/**
 * 2511 (BOB, ordre de Daniel du 25/11/2026 « résous le problème, corrige tout proprement ») — les candidatures EN ATTENTE
 * restées au prix « tarif d'une heure × 8 » (repli supprimé) d'un gardien qui n'a toujours pas de tarif à la journée passent
 * en « tarif à venir » : le propriétaire ne voit plus 240 €/jour, rien n'est payable à ce prix, et le gardien reçoit UNE fois
 * la marche à suivre (gabarit rate_to_confirm_2511). Dès qu'il pose son tarif, repriceAfterRateChange les recalcule.
 * Jamais une candidature acceptée, payée, ou au prix négocié. Renvoie les anciennes valeurs (pour un retour arrière).
 * @param {{dryRun?:boolean, notify?:boolean, send?:Function}} [opts]
 */
async function markHourlyFallbackStale2511(opts = {}) {
  const out = { examined: 0, changed: [], notified: 0, skipped: 0 };
  const Application = require('../models/Application');
  const Sitter = require('../models/Sitter');
  const Post = require('../models/Post');
  const apps = await Application.find({
    status: 'pending', sitterId: { $ne: null }, 'pricing.unit': { $in: ['day', 'night'] }, 'pricing.stale': { $ne: true }, 'pricing.appliedRate': { $gt: 0 },
  });
  const sitters = new Map();
  const toNotify = new Map();
  for (const app of apps) {
    out.examined += 1;
    try {
      const sid = String(app.sitterId);
      if (!sitters.has(sid)) {
        // eslint-disable-next-line no-await-in-loop
        sitters.set(sid, await Sitter.findById(sid).select('hourlyRate dailyRate weeklyRate monthlyRate email').lean());
      }
      const s = sitters.get(sid);
      const n = (v) => (Number(v) > 0 ? Number(v) : 0);
      if (!s || n(s.dailyRate) || n(s.weeklyRate) || n(s.monthlyRate) || !n(s.hourlyRate)) continue; // il a un vrai tarif à la journée
      const fb = Math.round(n(s.hourlyRate) * 8 * 100) / 100;
      if (Math.abs(Number(app.pricing.appliedRate) - fb) > 0.011) continue; // pas le prix « heure × 8 »
      // eslint-disable-next-line no-await-in-loop
      const post = await Post.findById(app.postId).lean();
      if (!post) { out.skipped += 1; continue; }
      if (negotiatedGuard2211(app, post) === 'keep') { out.skipped += 1; continue; }
      const before = { id: String(app._id), sitterId: sid, appliedRate: app.pricing.appliedRate, totalPrice: app.pricing.totalPrice, basePrice: app.pricing.basePrice, commission: app.pricing.commission, netPayout: app.pricing.netPayout, quantity: app.pricing.quantity };
      if (!opts.dryRun) {
        app.pricing.appliedRate = 0; app.pricing.indicative = true; app.pricing.stale = true;
        app.pricing.totalPrice = null; app.pricing.basePrice = null; app.pricing.commission = null; app.pricing.netPayout = null; app.pricing.quantity = null;
        app.markModified('pricing');
        // eslint-disable-next-line no-await-in-loop
        await app.save();
      }
      out.changed.push(before);
      if (!toNotify.has(sid)) toNotify.set(sid, { applicationId: String(app._id), postId: String(app.postId), email: s.email });
    } catch (e) {
      out.skipped += 1;
      logger.warn(`[reprice2511] candidature ${app._id} : ${e && e.message ? e.message : e}`);
    }
  }
  if (opts.dryRun || opts.notify === false) return out;
  const send = typeof opts.send === 'function' ? opts.send : require('./notificationSender').sendNotification;
  for (const [sid, d] of toNotify) {
    try {
      // eslint-disable-next-line no-await-in-loop
      await send({ userId: sid, role: 'sitter', type: 'application_service_changed', templateType: 'rate_to_confirm_2511', data: { applicationId: d.applicationId, postId: d.postId } });
      out.notified += 1;
    } catch (e) { logger.warn(`[reprice2511] notification ${sid} : ${e && e.message ? e.message : e}`); }
  }
  return out;
}

module.exports = {
  markHourlyFallbackStale2511,
  rateForApplication,
  TYPE_PRICING_UPDATED,
  TYPE_SERVICE_CHANGED,
  TEMPLATE_SERVICE_REPRICED,
  TEMPLATE_SERVICE_REPRICED_OWNER,
  TEMPLATE_RATE_ADDED,
  TEMPLATE_RATE_ADDED_OWNER,
  RATE_FIELDS,
  touchesRates,
  repriceAfterRateChange,
  repriceAfterRateChangeSafe,
  serviceFingerprint,
  serviceLabel,
  unitLabel,
  isAligned,
  matchesExpected,
  isIncoherentTotal,
  repriceAfterServiceChange,
  datesRequiredMessage,
  ratePendingMessage,
  priceApplication,
  indicativePricing,
  repriceApplicationsForPost,
  copyPlaceToPending677,
  placeForProvider677,
  tellServiceChanged,
  releasedText,
  CHOOSE_AGAIN,
  tierForUnit,
};
