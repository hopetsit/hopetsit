// 1011 (BOB, 10/11/2026 — plan validé par Daniel « il faut que les gens concluent ») —
// précisions FACULTATIVES d'une demande, nées du cas réel d'une propriétaire qui avait
// besoin d'une garde EN JOURNÉE (10 h – 18 h 30), sans voiture, et ne pouvait le dire nulle part :
//   · timeFrom / timeTo : heures « HH:MM » (24 h) ;
//   · ownerNoCar        : le propriétaire n'a pas de voiture (le gardien vient chercher l'animal) ;
//   · foodProvided      : 639 — « Je fournis la nourriture » : true / false, null = non précisé.
//                         Coupe-circuit POST_FOOD_PROVIDED=off → ignoré à l'écriture, null à la lecture.
//
// RÉTROCOMPATIBLE : champ absent → rien à écrire ; heure invalide → ignorée, jamais un 400.
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

/** « 9:30 » → « 09:30 » ; valeur illisible → null ; vide → ''. */
function cleanTime(v) {
  const s = String(v == null ? '' : v).trim();
  if (!s) return '';
  const m = /^(\d{1,2})[:hH](\d{2})$/.exec(s);
  if (!m) return null;
  const out = `${m[1].padStart(2, '0')}:${m[2]}`;
  return HHMM.test(out) ? out : null;
}

/** true / 'true' / 1 / '1' → true ; false / 'false' / 0 / '0' → false ; autre → null. */
function toBool(v) {
  if (v === true || v === 'true' || v === 1 || v === '1') return true;
  if (v === false || v === 'false' || v === 0 || v === '0') return false;
  return null;
}

/** 639 — coupe-circuit de « nourriture fournie » (POST_FOOD_PROVIDED=off). */
const foodOn = () => String(process.env.POST_FOOD_PROVIDED || '').toLowerCase() !== 'off';

/**
 * Champs à écrire à partir du corps de requête (création ou modification).
 * Absent ou invalide → clé absente (rien ne change) ; heure vide → '' (effacée).
 */
function resolveExtras(body, target) {
  const b = body || {};
  const out = {};
  for (const k of ['timeFrom', 'timeTo']) {
    if (!Object.prototype.hasOwnProperty.call(b, k)) continue;
    const t = cleanTime(b[k]);
    if (t !== null) out[k] = t;
  }
  if (Object.prototype.hasOwnProperty.call(b, 'ownerNoCar')) {
    const v = toBool(b.ownerNoCar);
    if (v !== null) out.ownerNoCar = v;
  }
  // 30/11 (ZOE) — marqueur « date seule » (voir models/Post.js) : true / false écrits tels quels ; des dates envoyées
  // SANS lui le remettent à « inconnu » (null) : on ne sait pas si elles portent une heure.
  if (Object.prototype.hasOwnProperty.call(b, 'dayOnly') && toBool(b.dayOnly) !== null) {
    out.dayOnly = toBool(b.dayOnly);
  } else if (Object.prototype.hasOwnProperty.call(b, 'startDate') || Object.prototype.hasOwnProperty.call(b, 'endDate')) {
    out.dayOnly = null;
  }
  // 30/11/2026 (build 650) — jours LOCAUX choisis par le propriétaire (« YYYY-MM-DD »), à côté de `dayOnly`. Gardés
  // s'ils sont valides ET à 1 jour au plus du jour UTC de la date correspondante (`target` = la demande, dates déjà
  // posées), sinon ''. Dates modifiées sans eux → '' (inconnus). Demande « jour seul » → jour UTC de ses dates.
  {
    const sd = require('./serviceDay650');
    const t = target || {};
    const has = (k) => Object.prototype.hasOwnProperty.call(b, k);
    const datesSent = has('startDate') || has('endDate');
    for (const [k, dk] of [['startDay', 'startDate'], ['endDay', 'endDate']]) {
      if (has(k)) out[k] = sd.dayFor(b[k], t[dk]);
      else if (datesSent) out[k] = '';
    }
    const only = Object.prototype.hasOwnProperty.call(out, 'dayOnly') ? out.dayOnly : t.dayOnly;
    if (only === true) {
      for (const [k, dk] of [['startDay', 'startDate'], ['endDay', 'endDate']]) {
        const cur = Object.prototype.hasOwnProperty.call(out, k) ? out[k] : sd.dayFor(t[k], t[dk]);
        if (!cur && t[dk]) out[k] = sd.utcDay(t[dk]);
      }
    }
  }
  // 639 — nourriture : true / false écrits tels quels ; `null` explicite = « non précisé » (remise à zéro) ;
  // champ absent ou valeur illisible → rien ne change.
  if (foodOn() && Object.prototype.hasOwnProperty.call(b, 'foodProvided')) {
    const v = toBool(b.foodProvided);
    if (v !== null) out.foodProvided = v;
    else if (b.foodProvided === null) out.foodProvided = null;
  }
  return out;
}

/** Champs publics d'une demande (toujours présents, valeurs neutres par défaut). */
function publicExtras(post) {
  const p = post || {};
  return {
    timeFrom: HHMM.test(String(p.timeFrom || '')) ? p.timeFrom : '',
    timeTo: HHMM.test(String(p.timeTo || '')) ? p.timeTo : '',
    ownerNoCar: p.ownerNoCar === true,
    dayOnly: typeof p.dayOnly === 'boolean' ? p.dayOnly : null, // 30/11 (ZOE) — true = jour seul (minuit UTC), false = vraie heure, null = inconnu
    // 30/11/2026 (build 650) — jours locaux « YYYY-MM-DD » de la demande ('' = inconnu ; demande jour seul → jour UTC).
    startDay: require('./serviceDay650').postDays(p).startDay,
    endDay: require('./serviceDay650').postDays(p).endDay,
    // 639 — true / false / null (non précisé → rien à afficher).
    foodProvided: foodOn() && typeof p.foodProvided === 'boolean' ? p.foodProvided : null,
  };
}

/** Phrase lisible par une ANCIENNE app (ajoutée au texte de la demande). '' si rien à dire. */
function extrasSentence({ timeFrom, timeTo, noCar, food } = {}, lang = 'fr') {
  const fr = lang === 'fr';
  const f = cleanTime(timeFrom) || '';
  const t = cleanTime(timeTo) || '';
  const h = (x) => (fr ? x.replace(':', ' h ').replace(/ h 00$/, ' h') : x);
  const parts = [];
  if (f && t) parts.push(fr ? `Horaires : de ${h(f)} à ${h(t)}.` : `Hours: ${f} to ${t}.`);
  else if (f) parts.push(fr ? `À partir de ${h(f)}.` : `From ${f}.`);
  else if (t) parts.push(fr ? `Jusqu'à ${h(t)}.` : `Until ${t}.`);
  // 639 — nourriture : dite seulement si le propriétaire a répondu (true / false).
  if (foodOn() && food === true) parts.push(fr ? 'Je fournis la nourriture.' : 'I provide the food.');
  else if (foodOn() && food === false) parts.push(fr ? 'Nourriture à prévoir.' : 'Food to be provided by the sitter.');
  if (noCar === true) parts.push(fr ? "Je n'ai pas de voiture." : "I don't have a car.");
  return parts.join(' ');
}

module.exports = { resolveExtras, publicExtras, extrasSentence, cleanTime, toBool, foodOn, HHMM };
