/**
 * v590 — « mon frère vit vers Murcia et ça le met vers Valencia » (Daniel,
 * 26/09). La position de PROFIL (inscription) ne suivait pas un déménagement.
 * À l'ouverture de la carte, l'app envoie la position GPS du téléphone ; si
 * elle est à plus de 50 km de la position de profil de la personne, on la
 * prend comme nouvelle position de profil sur ses 3 profils (jamais pendant
 * un direct actif : seul `homeLocation` bouge alors). Dans la même ville, rien
 * ne change : les trajets du quotidien ne sont jamais enregistrés.
 *
 * 663 (PAM, 12/12/2026) — LA VILLE SUIT LES COORDONNÉES. Essai de Daniel à Pego : son compte promeneur avait
 * des coordonnées à Pego et « Alhama de Murcia » écrit à côté (`city`, `location.city`, `coverageCity`) — « j'étais
 * à Pego il me met Murcia ». Cause : l'app n'envoyait que lat/lng, et ce module ne posait `location.city` que si
 * l'app donnait un nom ; `city` (le champ que tout le monde lit en premier) n'était jamais touché.
 * Règle :
 *   · quand la position de profil se déplace (> 50 km, ou remplace un centre-ville approximatif), le nom de la ville
 *     est écrit AVEC les coordonnées sur les 3 profils (`city`, `location.city`, `homeLocation.city`, et
 *     `coverageCity` s'il recopiait l'ancienne ville) : nom donné par l'app (géocodage inverse du téléphone), sinon
 *     retrouvé par le serveur (cityPosition616.reverseCity663) — donc aussi pour les apps ≤ 662 ;
 *   · quand elle ne se déplace pas mais que le nom enregistré CONTREDIT les coordonnées (centre de cette ville à
 *     plus de 50 km de la position de profil, ou ville vide), le nom est réparé de la même façon : c'est le
 *     rattrapage des comptes déjà incohérents, sans script, à la prochaine ouverture de l'app ;
 *   · dans la même zone (< 50 km) avec un nom cohérent : rien ne change (« j'habite Alhama, je suis à Murcia »).
 * Vie privée inchangée : seules la commune et les coordonnées de profil bougent ; la carte floute (~1 km) et
 * respecte « masquer mon profil » comme avant. Coupe-circuit : HOME_CITY_663=off (comportement du 26/09).
 */
const { distanceKm, MOVED_KM, homeOf, isLiveNow, validLngLat } = require('./personMapPosition');
const { isCityApprox } = require('./cityPosition616');

const MODELS = () => ({
  Owner: require('../models/Owner'),
  Sitter: require('../models/Sitter'),
  Walker: require('../models/Walker'),
});

/** Décision pure : faut-il déplacer la position de profil ? */
function shouldMoveHome(currentHome, next, km = MOVED_KM) {
  if (!validLngLat(next)) return false;
  if (!currentHome || !validLngLat(currentHome)) return true;
  return distanceKm(currentHome, next) > km;
}

// ── 663 — la ville suit les coordonnées ──────────────────────────────────────
const cityOn663 = () => String(process.env.HOME_CITY_663 || '').trim().toLowerCase() !== 'off';
const CITY_MISMATCH_KM_663 = MOVED_KM; // au-delà, le nom enregistré ne décrit plus la position de profil

const lower663 = (v) => String(v == null ? '' : v).trim().toLowerCase().replace(/\s+/g, ' ');

/** Nom de ville propre donné par l'app (jamais un e-mail, un lien, une suite de chiffres), ou ''. */
function cleanAppCity663(raw, coords) {
  const s = String(raw == null ? '' : raw).trim().slice(0, 120);
  if (!s) return '';
  try {
    if (require('./publicCity607').isUnsafeCity(s)) return '';
  } catch (_) { /* règle indisponible : on garde le nom */ }
  if (!/\p{L}/u.test(s)) return '';
  try {
    const { canonicalCityName } = require('./canonicalCity0410');
    const c = canonicalCityName(s, coords && validLngLat(coords) ? { lat: Number(coords[1]), lng: Number(coords[0]) } : null);
    return typeof c === 'string' && c.trim() ? c.trim() : s;
  } catch (_) { return s; }
}

/** Ville affichée d'un profil : le champ que tout le monde lit en premier. */
const shownCityOf663 = (doc) => String((doc && (doc.city || (doc.location && doc.location.city))) || '').trim();

/**
 * Le nom [city] contredit-il la position [coords] ? Vrai si la ville est vide, ou si son centre (géocodeur du
 * serveur, mémorisé) est à plus de 50 km. Ville introuvable ou géocodeur muet : faux (dans le doute, on ne touche pas).
 */
async function cityContradicts663(city, coords, geocode) {
  if (!validLngLat(coords)) return false;
  const name = String(city || '').trim();
  if (!name) return true;
  let g = null;
  try {
    const geo = typeof geocode === 'function' ? geocode : require('./geocodeCity').geocodeCity;
    g = await geo(name);
  } catch (_) { g = null; }
  if (!g || !Number.isFinite(Number(g.lat)) || !Number.isFinite(Number(g.lng))) return false;
  return distanceKm([Number(g.lng), Number(g.lat)], coords) > CITY_MISMATCH_KM_663;
}

/** `$set` du nom de ville pour UN profil (les champs lus partout), ou {} si rien à écrire. */
function citySet663(doc, newCity, { withLocation = true } = {}) {
  const set = {};
  if (!newCity) return set;
  const old = shownCityOf663(doc);
  if (lower663(doc.city) !== lower663(newCity)) set.city = newCity;
  if (withLocation && doc.location && validLngLat(doc.location.coordinates)
    && lower663(doc.location.city) !== lower663(newCity)) set['location.city'] = newCity;
  // `coverageCity` (zone de travail du promeneur) : suivie seulement si elle recopiait l'ancienne ville
  // (ou était vide sur un profil qui la porte) ; une zone choisie à part n'est jamais écrasée.
  if (Object.prototype.hasOwnProperty.call(doc, 'coverageCity')) {
    const cov = lower663(doc.coverageCity);
    if (cov !== lower663(newCity) && (cov === '' || cov === lower663(old) || cov === lower663(doc.location && doc.location.city))) {
      set.coverageCity = newCity;
    }
  }
  return set;
}

async function updateHomePosition(userId, { lat, lng, city = '', country = '' } = {}, now = new Date(), opts = {}) {
  const next = [Number(lng), Number(lat)];
  if (!validLngLat(next)) return { updated: 0, reason: 'invalid' };
  // 677 — la position du domicile de LA personne ; base muette = rien n'est écrit, la prochaine ouverture recommencera.
  let g;
  try { g = await require('./identityGroup').personForWrite676(userId); } catch (_) { return { updated: 0, reason: 'unavailable' }; }
  const M = MODELS();
  const docs = [];
  for (const d of g.docs) {
    const Model = M[d.model];
    if (!Model) continue;
    const doc = await Model.findById(d.id)
      .select('+homeLocation +positionFromCity location city coverageCity country appLocale language updatedAt createdAt').lean();
    if (doc) docs.push({ Model, doc });
  }
  if (!docs.length) return { updated: 0, reason: 'none' };
  // 614 (PAM, 07/10) — Daniel : « pourquoi john n'est pas à côté de Cam alors
  // qu'on est à côté ». Hors direct, le serveur ne connaissait que la position
  // de PROFIL (pour john : le centre d'Alhama de Murcia, à 13 km de chez lui) :
  // le GPS envoyé ici était JETÉ dès qu'il restait à moins de 50 km. On le garde
  // désormais à part (`lastGps`, 3 profils), pour ses AMIS seulement.
  try {
    await Promise.all(docs.map(({ Model, doc }) => Model.updateOne(
      { _id: doc._id }, { $set: { lastGps: { coordinates: next, at: now } } },
      // updatedAt intact : il départage les positions de profil (homeOf).
      { timestamps: false },
    )));
  } catch (_) { /* jamais bloquant */ }
  // Position de profil ACTUELLE de la personne = la plus récente de ses profils.
  const homes = docs.map((x) => ({ h: homeOf(x.doc), doc: x.doc })).filter((x) => x.h).sort((a, b) => b.h.at - a.h.at);
  const current = homes.length ? homes[0].h.coordinates : null;
  // 616 — position de profil posée depuis la VILLE (centre-ville approximatif) :
  // la 1re vraie position GPS la remplace toujours, même à moins de 50 km.
  const fromCity = homes.length > 0 && docs.some(({ doc }) => {
    const h = homeOf(doc);
    return h && h.coordinates[0] === current[0] && h.coordinates[1] === current[1] && isCityApprox(doc);
  });
  const moves = fromCity || shouldMoveHome(current, next);
  const cityOn = cityOn663();
  // Nom donné par l'app (commune où se trouve le téléphone), nettoyé et ramené au nom local.
  const appCity = cleanAppCity663(city, next);
  const langOf = () => {
    for (const { doc } of docs) {
      const l = String(doc.appLocale || doc.language || '').trim().toLowerCase().slice(0, 2);
      if (l) return l;
    }
    return 'en';
  };
  const reverse = async (coords) => {
    if (!cityOn) return '';
    try {
      const fn = typeof opts.reverse === 'function' ? opts.reverse : require('./cityPosition616').reverseCity663;
      const r = await fn(Number(coords[1]), Number(coords[0]), { lang: langOf() });
      return r && r.city ? cleanAppCity663(r.city, coords) : '';
    } catch (_) { return ''; }
  };
  void country; // accepté pour compatibilité, jamais écrit (voir plus bas)

  if (!moves) {
    // 663 — même zone : on ne déplace rien, mais un nom qui CONTREDIT la position de profil est réparé.
    const homeDoc = homes.length ? homes[0].doc : docs[0].doc;
    const stored = shownCityOf663(homeDoc) || (homes.length ? String(homes[0].h.city || '').trim() : '');
    const base = { updated: 0, reason: 'same_city', city: stored, cityFixed: false };
    if (!cityOn || !current) return base;
    let wrong = false;
    for (const { doc } of docs) {
      // eslint-disable-next-line no-await-in-loop
      if (await cityContradicts663(shownCityOf663(doc), current, opts.geocode)) { wrong = true; break; }
    }
    if (!wrong) return base;
    // Le nom de la position de PROFIL elle-même d'abord (le téléphone peut être dans la commune voisine).
    const fixed = (await reverse(current)) || appCity;
    if (!fixed) return { ...base, cityStale: true };
    let n = 0;
    for (const { Model, doc } of docs) {
      const set = citySet663(doc, fixed);
      const h = doc.homeLocation;
      if (h && validLngLat(h.coordinates) && lower663(h.city) !== lower663(fixed)) set['homeLocation.city'] = fixed;
      if (!Object.keys(set).length) continue;
      try {
        // eslint-disable-next-line no-await-in-loop
        await Model.updateOne({ _id: doc._id }, { $set: set }, { timestamps: false });
        n += 1;
      } catch (_) { /* un profil illisible n'empêche pas les autres */ }
    }
    return { updated: 0, reason: 'same_city', city: fixed, cityFixed: n > 0, cityProfiles: n };
  }

  // Déplacement : le nom suit les coordonnées (app, sinon serveur). Sans nom trouvé, l'ancien reste et sera
  // réparé au prochain appel (branche ci-dessus) : jamais de ville vidée.
  const newCity = cityOn ? (appCity || await reverse(next)) : String(city || '').trim().slice(0, 120);
  let updated = 0;
  for (const { Model, doc } of docs) {
    const home = { coordinates: next, city: newCity || (doc.location && doc.location.city) || doc.city || '', at: now };
    const set = { homeLocation: home };
    const update = { $set: set };
    const live = isLiveNow(doc, now);
    if (!live) {
      // Hors direct : la position de profil (recherche « près de chez moi »)
      // suit aussi, marquée « profil » (sans horodatage de partage).
      set['location.type'] = 'Point';
      set['location.coordinates'] = next;
      if (newCity) set['location.city'] = newCity;
      update.$unset = { 'location.updatedAt': '' };
    }
    if (cityOn && newCity) {
      Object.assign(set, citySet663(doc, newCity, { withLocation: false }));
      if (live && doc.location && validLngLat(doc.location.coordinates)) set['location.city'] = newCity;
      // Le PAYS du profil n'est jamais changé ici : il pilote la devise et les tarifs (un week-end à l'étranger
      // ne doit pas changer la monnaie d'un compte). `country` est accepté par la route mais ignoré.
    }
    try {
      await Model.updateOne({ _id: doc._id }, update);
      updated += 1;
    } catch (_) { /* un profil illisible n'empêche pas les autres */ }
  }
  return {
    updated,
    reason: fromCity ? 'replaced_city_center' : 'moved',
    fromKm: current ? Math.round(distanceKm(current, next)) : null,
    city: newCity || '',
    cityFixed: cityOn && !!newCity,
    ...(cityOn && !newCity ? { cityStale: true } : {}),
    lat: next[1],
    lng: next[0],
  };
}

module.exports = {
  shouldMoveHome, updateHomePosition, cleanAppCity663, cityContradicts663, citySet663, CITY_MISMATCH_KM_663,
};
