'use strict';

/**
 * 667 (17/12/2026) — PRIX D'UNE RÉSERVATION DIRECTE CHEZ UN GARDIEN, à un seul endroit : la réservation enregistrée
 * (bookingController.createBooking) et son aperçu (POST /pricing/estimate avec `direct: true`) passent par `directTier`.
 *
 *   · garde à la journée → pricingEngine620.directStay (jour, semaine, mois : le moins cher) ;
 *   · visite à domicile chez un gardien qui a un tarif PAR VISITE → `directVisit` ;
 *   · tout le reste (garderie, visite sans tarif par visite, tarif à l'heure seul) → calcul d'avant, utils/tierPricing.
 * Les deux premiers suivent la bascule DAY_RULE_667_FROM : éteinte, tout passe par le calcul d'avant.
 *
 * SUPPLÉMENT PAR ANIMAL (Daniel, 17/12 : « Oui, l'appliquer ») — affiché depuis toujours (« Animal supplémentaire + 5 € »),
 * jamais facturé. Une fois par animal au-delà du premier, pour toute la réservation (les textes ne disent jamais « par
 * jour »), avec les mêmes frais que le service. Facturé SEULEMENT si l'écran l'a montré (`extraPet667: true`) : apps ≤ 666
 * et ancien site paient ce qu'ils voient. Réservations directes seulement ; EXTRA_PET_667=off le coupe.
 */
const { calculateTierBasePrice } = require('./tierPricing');
const { directPlaceSide } = require('./serviceCurrency667');
const { SERVICE_TYPES, calculateTotalWithAddOns } = require('./pricing');
const { roundMajor } = require('./currency');
const { normalizeServiceType } = require('./bookingAgreementFields');

const pos = (v) => (Number(v) > 0 ? Number(v) : 0);
const isDayCare = (serviceType) => ['day_care', 'garderie'].includes(String(serviceType || '').toLowerCase());

/** Garderie sans heure de fin : une plage de 8 h (anciens clients). */
const dayCareEnd = (serviceType, startDate, endDate) => {
  if (!isDayCare(serviceType) || endDate || !startDate) return endDate;
  const ms = new Date(startDate).getTime();
  return Number.isFinite(ms) ? new Date(ms + 8 * 60 * 60 * 1000) : endDate;
};

const MAX_ONE_VISIT_MIN = 300; // une visite qui passe minuit reste une visite (même règle que les promenades, 663)

/**
 * VISITE À DOMICILE RÉSERVÉE EN DIRECT. Avant : comptée à l'heure (3 € les 30 min chez un gardien qui affiche 12 € la
 * visite). Maintenant : jusqu'à la durée de SA visite (30 ou 60 min) = son tarif ; plus longue = au prorata (60 min à 12 €
 * les 30 min = 24 €). Une visite par jour demandé, comme pour une demande.
 * Le site envoie un seul jour, début + durée (30 ou 60) ; l'app ne propose pas la visite en direct (17/12/2026).
 * @returns {object|null} null = pas une visite, pas de tarif par visite, règle éteinte ou date illisible
 */
function directVisit({ provider, serviceType, startDate, endDate, startDay, endDay, dayOnly, durationMinutes, place, country }) {
  const engine = require('./pricingEngine620');
  const rule = require('./dayRule667');
  if (engine.serviceKey(serviceType) !== 'home_visit' || !rule.active()) return null;
  const r = engine.rateFor(provider, 'home_visit');
  const start = startDate ? new Date(startDate) : null;
  if (!r || !start || Number.isNaN(start.getTime())) return null;
  const end = endDate ? new Date(endDate) : null;
  const span = end && end > start ? Math.round((end.getTime() - start.getTime()) / 60000) : 0;
  const noHour = require('./serviceDay650').boolOrNull(dayOnly) === true;
  // Jours de la période, au calendrier du lieu.
  const tz = rule.zoneOf(place, country);
  const wall = (d) => rule.wallMs(d, tz);
  const dayOf = (d) => new Date(wall(d)).toISOString().slice(0, 10);
  let visits = 1;
  if (span && (noHour || span > MAX_ONE_VISIT_MIN)) {
    visits = engine.dayCount({ startDate: start, endDate: end, startDay: startDay || (noHour ? '' : dayOf(start)), endDay: endDay || (noHour ? '' : dayOf(end)) }) || 1;
  }
  // Durée d'une visite : celle choisie, sinon l'écart entre les deux heures (5 h au plus : au-delà, c'est une plage où
  // passer, pas une durée), sinon celle de son tarif.
  const day = 86400000;
  const between = noHour || !span ? 0 : visits > 1 ? Math.round(((wall(end) % day) - (wall(start) % day)) / 60000) : span;
  const gap = between > 0 && between <= MAX_ONE_VISIT_MIN ? between : 0;
  const minutes = pos(durationMinutes) || gap || r.durationMinutes;
  const each = minutes <= r.durationMinutes ? r.rate : engine.round2((r.rate * minutes) / r.durationMinutes);
  return {
    pricingTier: 'visit', appliedRate: each, basePrice: engine.round2(each * visits), quantity: visits, totalDays: visits,
    totalHours: engine.round2((minutes * visits) / 60), visitMinutes: minutes,
  };
}

/**
 * @param {object} p  provider, owner (profils : tarifs, position), providerType, serviceType, houseSittingVenue,
 *   serviceLocation, startDate, endDate, serviceDate, startDay, endDay, dayOnly, durationMinutes
 * @returns {object} { pricingTier, appliedRate, totalHours, totalDays, basePrice, quantity } ; quantity = jours ou visites
 *   facturés, null quand le calcul est à l'heure
 */
function directTier({ provider, owner, providerType = 'sitter', serviceType, houseSittingVenue, serviceLocation, startDate, endDate, serviceDate, startDay, endDay, dayOnly, durationMinutes }) {
  const sittersHome = directPlaceSide({ serviceLocation, houseSittingVenue }) === 'provider';
  const home = (sittersHome ? provider : owner) || {};
  const stay = providerType === 'walker' ? null : require('./pricingEngine620').directStay({
    provider, serviceType, startDate: startDate || serviceDate, endDate, startDay, endDay,
    dayOnly: require('./serviceDay650').boolOrNull(dayOnly), sittersHome, place: home.location, country: home.country,
  });
  if (stay) return { ...stay, quantity: stay.totalDays };
  const visit = providerType === 'walker' ? null : directVisit({
    provider, serviceType, startDate: startDate || serviceDate, endDate, startDay, endDay, dayOnly, durationMinutes, place: home.location, country: home.country,
  });
  if (visit) return visit;
  // Ni tarif à l'heure ni tarif jour : l'heure est déduite de la semaine ou du mois, comme avant.
  const hourly = pos(provider.hourlyRate) || (pos(provider.dailyRate) ? 0 : pos(provider.weeklyRate) / 56 || pos(provider.monthlyRate) / 240);
  return {
    ...calculateTierBasePrice({
      hourlyRate: hourly, dailyRate: provider.dailyRate, weeklyRate: provider.weeklyRate, monthlyRate: provider.monthlyRate,
      startDate, endDate: dayCareEnd(serviceType, startDate, endDate), serviceDate,
      durationMinutes: normalizeServiceType(serviceType) === SERVICE_TYPES.DAY_CARE ? null : durationMinutes,
    }),
    quantity: null,
  };
}

/** Tarifs d'un promeneur sous la forme d'un gardien : le palier de la durée demandée, ramené à l'heure (utils/walkDuration). */
const walkerRates = (walker, durationMinutes) => {
  const w = require('./walkDuration').resolveWalkPricing(walker.walkRates, durationMinutes);
  return { hourlyRate: w ? w.hourlyRate : 0, dailyRate: 0, weeklyRate: 0, monthlyRate: 0, extraPetRate: walker.extraPetRate, location: walker.location, country: walker.country };
};

const MAX_PETS = 50;
/** { count, rate, total } pour les animaux au-delà du premier, ou null (un seul animal, pas de supplément, coupé). */
const extraPetsFor = ({ provider, petCount, currency }) => {
  if (/^(off|0|false|no)$/i.test(String(process.env.EXTRA_PET_667 || '').trim())) return null;
  const count = Math.min(Math.floor(Number(petCount)) || 0, MAX_PETS) - 1;
  const rate = roundMajor(pos(provider && provider.extraPetRate), currency);
  return count >= 1 && rate > 0 ? { count, rate, total: roundMajor(rate * count, currency) } : null;
};

/**
 * Bloc `pricing` : service (et ses options) + supplément. `basePrice` reste le service seul ; frais, total et part du
 * prestataire comprennent le supplément. Sans supplément : exactement calculateTotalWithAddOns.
 */
const directTotals = ({ basePrice, addOns = [], currency, commissionRate, extraPets = null }) => {
  const b = calculateTotalWithAddOns(basePrice, addOns, currency, commissionRate);
  if (!extraPets) return { ...b, extraPets: null };
  const all = calculateTotalWithAddOns(b.netPayout + extraPets.total, [], currency, commissionRate);
  return { ...b, commission: all.commission, netPayout: all.netPayout, ownerTotal: all.ownerTotal, totalPrice: all.totalPrice, providerGross: all.providerGross, extraPets };
};

/** Copie simple { count, rate, total } d'un supplément enregistré, ou null. */
const extraPetsView = (pricing) => {
  const x = pricing && pricing.extraPets;
  return x && Number(x.total) > 0 ? { count: Number(x.count) || 0, rate: Number(x.rate) || 0, total: Number(x.total) } : null;
};

module.exports = { directTier, directVisit, dayCareEnd, isDayCare, walkerRates, extraPetsFor, directTotals, extraPetsView };
