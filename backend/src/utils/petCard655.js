'use strict';

/**
 * 655 (06/12/2026, Daniel : « l'animal est essentiel dans l'annonce » ; relevé de LEO) — FICHE DE L'ANIMAL
 * dans chaque demande. L'app et le site affichent un bloc « Fiche de Rex » en haut de la demande ; nos réponses
 * n'en portaient qu'une partie (et `/posts/requests/nearby` seulement les ids).
 *
 * AJOUTS SEULEMENT : les clés que l'app 654 / le site c87a0217 lisent déjà (id, petName, avatar, photos,
 * category, characterTraits, breed, bio, weight, height, age, sex, compatibilities, vaccinationStatus,
 * sterilized, microchipped) gardent leur forme. On ajoute :
 *   dob, gender, color, vaccinations[{ name, date }], sterilizedState655 / microchippedState655
 *   ('yes' | 'no' | 'unknown'), currentTreatments, medicationAllergies, foodRestrictions, behavior, history,
 *   particularities[], notes, habits{…, tags[]}, gallery655[{ url }].
 * Jamais : passeport, numéro de puce, vétérinaires (téléphone / adresse), assurance, groupe sanguin,
 * identifiants de stockage (publicId) en plus de ceux qui sortaient déjà.
 *
 * Vie privée : les TEXTES LIBRES (traitements, allergies, alimentation, comportement, histoire, notes,
 * particularités, habitudes en texte) passent, pour tout lecteur autre que le propriétaire, par
 * `cleanPetText655` : téléphones et e-mails (utils/phoneMask, le nettoyeur du chat), liens, adresses
 * (numéro + voie), codes d'accès (digicode, code porte…). Le propriétaire reçoit tout, intact.
 * Visiteur sans compte (`publicPetCard655`) : espèce, prénom, race, âge, UNE photo — aucun texte libre.
 *
 * Trois états stérilisé / pucé : l'app 654 envoie TOUJOURS le booléen (false par défaut du formulaire), donc
 * `false` ne veut pas dire « non ». État enregistré `sterilizedState655` / `microchippedState655` (envoyé par
 * une app à venir) ; sinon `true` → 'yes', tout le reste → 'unknown'. Un booléen true l'emporte toujours.
 * Coupe-circuit sans republier : PET_CARD_655=off (les ajouts disparaissent, l'existant reste).
 */

const MASK = '[MASQUÉ]';
const enabled = () => String(process.env.PET_CARD_655 || '').toLowerCase() !== 'off';

const URL_RE = /\b(?:https?:\/\/|www\.)\S+|\b[\w-]+\.(?:com|fr|net|org|io|es|de|it|co|uk|us|pl|pt|be|ch|eu|me|ly)\b(?:\/\S*)?/gi;
const STREET_WORDS = 'rue|r\\.|avenue|av\\.?|bd|boulevard|chemin|ch\\.|impasse|imp\\.|all[ée]e|place|pl\\.|route|rte|quai|cours|square|sq\\.|passage|r[ée]sidence|lotissement|lieu[- ]dit|street|st\\.|road|rd\\.|lane|drive|dr\\.|court|ct\\.|calle|avenida|via|viale|piazza|stra(?:ss|ß)e|weg|platz|straat|laan|rua|travessa';
const ADDRESS_RE = new RegExp(`\\b\\d{1,4}\\s*(?:bis|ter|[a-c])?\\s*,?\\s*(?:${STREET_WORDS})\\s+[^,.;\\n]{2,60}`, 'gi');
// Sans numéro : le mot de voie (minuscule OU majuscule initiale) suivi d'un nom propre (« rue Lepic »).
const STREET_WORDS_CI = STREET_WORDS.split('|').filter((w) => !['st\\.', 'dr\\.', 'ct\\.', 'r\\.'].includes(w)).map((w) => (/^[a-z]/.test(w) ? `[${w[0]}${w[0].toUpperCase()}]${w.slice(1)}` : w)).join('|');
const ADDRESS_NO_NUM_RE = new RegExp(`\\b(?:${STREET_WORDS_CI})\\s+(?:de\\s+la\\s+|de\\s+l'|du\\s+|des\\s+|de\\s+)?[A-ZÀ-Ý][\\wÀ-ÿ'’-]*(?:\\s+[A-ZÀ-Ý][\\wÀ-ÿ'’-]*){0,3}`, 'g');
// Nom d'un tiers introduit par une civilité (« chez Mme Durand », « Mr Smith »).
const TITLE_NAME_RE = /\b(?:M\.|Mme|Mlle|Mr\.?|Mrs\.?|Ms\.?|Monsieur|Madame|Mademoiselle|Dr\.?|Docteur|Sr\.?|Sra\.?|Herr|Frau|Sig\.?|Sig\.ra)\s+[A-ZÀ-Ý][\wÀ-ÿ'’-]+(?:\s+[A-ZÀ-Ý][\wÀ-ÿ'’-]+)?/g;
const ACCESS_CODE_RE = /\b(?:digicode|digi-code|code\s*(?:d['’]\s*)?(?:porte|portail|entr[ée]e|acc[eè]s|immeuble|interphone|bo[iî]te)|door\s*code|gate\s*code|access\s*code|entry\s*code|interphone|bo[iî]te\s+[àa]\s+cl[ée]s?|key\s*box|lockbox|cl[ée]\s+(?:sous|dans)\s+[^,.;\n]{2,40})\s*[:=\-–]?\s*[\w#*-]{0,12}/gi;
const POSTCODE_RE = /\b\d{5}\b(?=\s+(?!(?:km|kg|g|gr|grammes?|m|mètres?|metres?|euros?|€|calories?|kcal|pas|steps)\b)[A-Za-zÀ-ÿ])/g; // « 75011 Paris », « 75011 paris »
// ZOE 06/12 (contrôle 655d) — contournements mesurés : « code 4589 », « le code est 4589 », « digicode : 45 89 B »
// (seul « 45 » partait), numéro écrit en lettres, pseudo de réseau social.
const CODE_DIGITS_RE = /\b(?:digi-?code|code)\b[^.;\n\d]{0,20}?\d(?:[\d#*-]|\s(?=[\d#*]))*(?:\s?[A-Za-z]\b)?/gi;
const NUM_WORDS = 'z[ée]ro|un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|treize|quatorze|quinze|seize|'
  + 'vingt|trente|quarante|cinquante|soixante|cent|zero|oh|one|two|three|four|five|seven|eight|nine|ten|eleven|twelve|'
  + 'thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|'
  + 'cero|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|null|eins|zwei|drei|vier|f[üu]nf|sechs|sieben|acht|neun|zehn|'
  + 'zéro|et|\\d';
const SPELLED_NUMBER_RE = new RegExp(`\\b(?:(?:${NUM_WORDS})(?:[\\s,.-]+|$)){5,}`, 'gi');
const HANDLE_RE = /(?:^|[\s(:])@[A-Za-z0-9._]{3,}|\b(?:insta(?:gram)?|snap(?:chat)?|whats\s*app|telegram|facebook|tiktok|messenger|skype|discord|wechat|kakao(?:talk)?)\b\s*[:=-]?\s*@?[A-Za-z0-9._]{3,}/gi;

/** Texte libre d'un animal tel qu'un autre que le propriétaire le reçoit. */
function cleanPetText655(input) {
  if (input == null) return '';
  // NFKC : chiffres pleine chasse (０６…), chiffres mathématiques (𝟎𝟔…), arobase pleine chasse (＠) → ASCII.
  let s = String(input).normalize('NFKC');
  if (!s.trim()) return '';
  const { maskContactInfoInText } = require('./phoneMask');
  s = s.replace(SPELLED_NUMBER_RE, `${MASK} `);
  s = maskContactInfoInText(s);
  s = s.replace(URL_RE, MASK)
    .replace(HANDLE_RE, (m) => `${/^[\s(:]/.test(m) ? m[0] : ''}${MASK}`)
    .replace(CODE_DIGITS_RE, MASK)
    .replace(ACCESS_CODE_RE, MASK)
    .replace(ADDRESS_RE, MASK)
    .replace(ADDRESS_NO_NUM_RE, MASK)
    .replace(POSTCODE_RE, MASK)
    .replace(TITLE_NAME_RE, MASK);
  return s.replace(/(\[MASQUÉ\]\s*){2,}/g, `${MASK} `).trim();
}

const STATES = new Set(['yes', 'no', 'unknown']);
/** 'yes' | 'no' | 'unknown' (voir l'en-tête). */
function triState655(pet, key) {
  if (!pet) return 'unknown';
  if (pet[key] === true) return 'yes';
  const s = String(pet[`${key}State655`] || '');
  if (s === 'no') return 'no';
  return 'unknown';
}

/** Normalise `sterilizedState655` / `microchippedState655` d'un formulaire (création / modification). */
function normalizeStates655(payload, result) {
  for (const key of ['sterilized', 'microchipped']) {
    const sk = `${key}State655`;
    if (payload && payload[sk] !== undefined) {
      const v = String(payload[sk] || '').toLowerCase();
      if (STATES.has(v)) {
        result[sk] = v;
        result[key] = v === 'yes';
      } else {
        delete result[sk];
      }
    } else if (payload && payload[key] === true) {
      result[sk] = 'yes';
    }
  }
  return result;
}

const HABIT_KEYS = ['energyLevel', 'preferredActivity', 'education', 'aloneTolerance', 'barking', 'likes', 'dislikes',
  'transport', 'brushing', 'food', 'allowedTreats', 'favoriteObjects', 'favoritePlaces', 'remarks', 'sleep',
  'housetrained', 'leashBehaviour', 'fears'];

const isoOrNull = (d) => {
  if (!d) return null;
  const t = new Date(d);
  return Number.isNaN(t.getTime()) ? null : t.toISOString();
};

function vaccinationsOf(pet) {
  if (Array.isArray(pet.vaccinations) && pet.vaccinations.length) {
    return pet.vaccinations
      .filter((v) => v && String(v.name || '').trim())
      .map((v) => ({ name: String(v.name).trim(), date: isoOrNull(v.date) }));
  }
  if (typeof pet.vaccination === 'string' && pet.vaccination.trim()) {
    return pet.vaccination.split(/[,;\n]/).map((x) => x.trim()).filter(Boolean).map((name) => ({ name, date: null }));
  }
  return [];
}

function galleryOf(pet) {
  const urls = [];
  const add = (u) => { const s = String(u || '').trim(); if (s && !urls.includes(s)) urls.push(s); };
  add(pet.avatar && pet.avatar.url);
  (Array.isArray(pet.photos) ? pet.photos : []).forEach((p) => add(p && p.url));
  return urls.map((url) => ({ url }));
}

/**
 * Clés AJOUTÉES à une entrée de `pets[]` d'une demande.
 * @param {object} pet  document Pet (lean ou mongoose)
 * @param {{owner?: boolean}} opts  owner = le lecteur est le propriétaire de l'animal (textes intacts)
 */
function petCardExtras655(pet, { owner = false } = {}) {
  if (!pet || !enabled()) return {};
  const t = owner ? (v) => String(v == null ? '' : v) : cleanPetText655;
  const habits = pet.habits || {};
  const out = {
    dob: String(pet.dob || ''),
    gender: pet.gender || '',
    color: owner ? String(pet.colour || '') : cleanPetText655(pet.colour),
    vaccinations: owner ? vaccinationsOf(pet) : vaccinationsOf(pet).map((v) => ({ ...v, name: cleanPetText655(v.name) })),
    sterilizedState655: triState655(pet, 'sterilized'),
    microchippedState655: triState655(pet, 'microchipped'),
    currentTreatments: t(pet.currentTreatments),
    medicationAllergies: t(pet.medicationAllergies),
    foodRestrictions: t(pet.foodRestrictions),
    behavior: t(pet.behavior),
    history: t(pet.history),
    notes: t(pet.notes),
    particularities: (Array.isArray(pet.particularities) ? pet.particularities : []).map(t).filter((x) => x.trim()),
    habits: {
      ...Object.fromEntries(HABIT_KEYS.map((k) => [k, t(habits[k])])),
      tags: Array.isArray(habits.tags) ? habits.tags.map((x) => t(x)).filter((x) => x.trim()) : [],
    },
    gallery655: galleryOf(pet),
  };
  return out;
}

const idOf = (v) => (v && typeof v === 'object' ? String(v._id || v.id || '') : String(v || ''));

function ageYearsOf(pet) {
  const n = Number(pet && pet.age);
  if (pet && pet.age != null && Number.isFinite(n) && n > 0) return Math.round(n);
  const d = pet && pet.dob ? new Date(String(pet.dob).trim()) : null;
  if (d && !Number.isNaN(d.getTime())) {
    const now = new Date();
    let y = now.getFullYear() - d.getFullYear();
    const m = now.getMonth() - d.getMonth();
    if (m < 0 || (m === 0 && now.getDate() < d.getDate())) y -= 1;
    if (y > 0) return y;
  }
  return null;
}

/**
 * Entrée complète de `pets[]` pour les routes qui n'en avaient pas (nearby, by-owner, candidatures) :
 * mêmes clés de base que /posts (sans publicId), plus les ajouts 655.
 */
function petEntry655(pet, opts = {}) {
  return {
    id: idOf(pet),
    petName: pet.petName || '',
    avatar: (pet.avatar && pet.avatar.url) || '',
    photos: (Array.isArray(pet.photos) ? pet.photos : []).map((p) => ({ url: (p && p.url) || '', uploadedAt: (p && p.uploadedAt) || null })),
    category: pet.category || '',
    characterTraits: Array.isArray(pet.characterTraits) ? pet.characterTraits : [],
    breed: pet.breed || '',
    bio: opts.owner ? (pet.bio || '') : cleanPetText655(pet.bio),
    weight: pet.weight || '',
    height: pet.height || '',
    age: ageYearsOf(pet),
    sex: pet.gender || '',
    compatibilities: {
      withDogs: (pet.compatibilities && pet.compatibilities.withDogs) || '',
      withCats: (pet.compatibilities && pet.compatibilities.withCats) || '',
      withChildren: (pet.compatibilities && pet.compatibilities.withChildren) || '',
      withNac: (pet.compatibilities && pet.compatibilities.withNac) || '',
    },
    vaccinationStatus: pet.vaccinationStatus || '',
    sterilized: pet.sterilized === true,
    microchipped: pet.microchipped === true,
    ...petCardExtras655(pet, opts),
  };
}

/** Visiteur sans compte : espèce, prénom, race, âge, UNE photo. Rien d'autre. */
function publicPetCard655(pet) {
  const g = galleryOf(pet);
  return {
    category: pet.category || '',
    petName: pet.petName || '',
    breed: pet.breed || '',
    age: ageYearsOf(pet),
    photo: g.length ? g[0].url : '',
  };
}

/** Champs Pet lus par les lectures groupées (jamais passeport, puce, vétérinaires, assurance). */
const PET_CARD_SELECT = 'ownerId petName avatar photos category characterTraits breed bio weight height age dob gender colour '
  + 'compatibilities vaccinationStatus vaccination vaccinations sterilized microchipped sterilizedState655 microchippedState655 '
  + 'currentTreatments medicationAllergies foodRestrictions behavior history notes particularities habits createdAt';
const PUBLIC_PET_SELECT = 'ownerId petName avatar photos category breed age dob createdAt';

/**
 * UNE lecture pour N demandes : animaux choisis (petIds / petId), sinon (ancienne demande) tous ceux du
 * propriétaire — même règle que resolvePostPets. Renvoie Map postId → [pet].
 */
async function petsForPosts655(posts, select = PET_CARD_SELECT) {
  const out = new Map();
  const list = (Array.isArray(posts) ? posts : []).filter(Boolean);
  if (!list.length) return out;
  const ids = new Set(); const legacyOwners = new Set();
  for (const p of list) {
    const pids = Array.isArray(p.petIds) && p.petIds.length ? p.petIds : (p.petId ? [p.petId] : []);
    if (pids.length) pids.forEach((x) => ids.add(idOf(x)));
    else if (p.ownerId) legacyOwners.add(idOf(p.ownerId));
  }
  const or = [];
  if (ids.size) or.push({ _id: { $in: [...ids] } });
  if (legacyOwners.size) or.push({ ownerId: { $in: [...legacyOwners] } });
  let pets = [];
  if (or.length) {
    const Pet = require('../models/Pet');
    pets = await Pet.find(or.length === 1 ? or[0] : { $or: or }).select(select).sort({ createdAt: -1 }).lean();
  }
  const byId = new Map(pets.map((x) => [String(x._id), x]));
  for (const p of list) {
    const pids = Array.isArray(p.petIds) && p.petIds.length ? p.petIds : (p.petId ? [p.petId] : []);
    const chosen = pids.length
      ? pids.map((x) => byId.get(idOf(x))).filter(Boolean)
      : pets.filter((x) => idOf(x.ownerId) === idOf(p.ownerId));
    out.set(idOf(p), chosen);
  }
  return out;
}

/** animalTypes / animalCount d'une demande (champs de la demande, sinon déduits de ses animaux). */
function animalSummary655(post, pets) {
  const types = Array.isArray(post && post.animalTypes) ? post.animalTypes.filter(Boolean).map(String) : [];
  const count = Number(post && post.animalCount) || 0;
  const list = Array.isArray(pets) ? pets : [];
  return {
    animalTypes: types.length ? types : [...new Set(list.map((x) => String(x.category || '').trim()).filter(Boolean))],
    animalCount: count > 0 ? count : list.length,
  };
}

/** Lecteur = propriétaire de l'animal ? (une lecture pour la requête : ses 3 profils). */
async function ownerReaderFn655(req) {
  let self = new Set();
  try {
    if (req && req.user && req.user.id) self = await require('./identityGroup').selfIdSet(req);
  } catch (_) { self = new Set(); }
  if (req && req.user && req.user.id) self.add(String(req.user.id));
  return (ownerRef) => !!ownerRef && self.has(idOf(ownerRef));
}

module.exports = {
  ownerReaderFn655,
  enabled, cleanPetText655, triState655, normalizeStates655, petCardExtras655, petEntry655, publicPetCard655,
  petsForPosts655, animalSummary655, PET_CARD_SELECT, PUBLIC_PET_SELECT, MASK,
};
