'use strict';
/**
 * 655 — BOB (06/12/2026, règle de Daniel « rien n'est remis à plus tard ») :
 * fermeture de GET /pets/:id et GET /pets?ownerId= .
 *
 * Trois niveaux de lecture d'un animal :
 *  - 'full'     : le propriétaire (ses 3 profils) et le staff → tout, comme avant ;
 *  - 'provider' : un prestataire qui a une réservation PAYÉE avec ce propriétaire →
 *                 fiche complète + vétérinaires + assurance, JAMAIS passeport ni puce ;
 *  - 'card'     : tout autre lecteur connecté → la vue petCard655 (textes nettoyés),
 *                 rien de plus.
 * Les clés restent présentes (valeurs vides) : l'app 654 lit ces champs sans
 * garde de type (PetModel.fromJson attend des String / Map).
 * Coupe-circuit sans republier : PET_PRIVATE_655=off sur Render.
 */
const { cleanPetText655 } = require('./petCard655');

const enabled = () => String(process.env.PET_PRIVATE_655 || '').toLowerCase() !== 'off';

const HABIT_KEYS = ['energyLevel', 'preferredActivity', 'education', 'aloneTolerance', 'barking', 'likes', 'dislikes',
  'transport', 'brushing', 'food', 'allowedTreats', 'favoriteObjects', 'favoritePlaces', 'remarks', 'sleep',
  'housetrained', 'leashBehaviour', 'fears'];
const TEXT_KEYS = ['bio', 'currentTreatments', 'medicationAllergies', 'foodRestrictions', 'behavior', 'history', 'notes'];
const FREE_KEYS = ['colour', 'color', 'vaccination', 'weight', 'height', 'dob'];

const idOf = (v) => {
  if (!v) return '';
  if (typeof v === 'object') {
    if (typeof v.toHexString === 'function') return v.toHexString();
    const inner = v._id || (typeof v.id === 'string' ? v.id : '');
    if (inner && inner !== v) return idOf(inner);
    return '';
  }
  return String(v);
};

/**
 * Niveau de lecture de `req.user` sur les animaux du propriétaire `ownerId`.
 * Dans le doute (erreur), 'card'.
 */
async function petReaderLevel655(req, ownerId) {
  if (!enabled()) return 'full';
  const readerId = req && req.user && req.user.id ? String(req.user.id) : '';
  const owner = idOf(ownerId);
  if (!readerId) return 'card';
  try {
    if (owner && readerId === owner) return 'full';
    if (owner) {
      const self = await require('./identityGroup').selfIdSet(req);
      if (self && self.has(owner)) return 'full';
    }
    if (String(req.user.role || '').toLowerCase() === 'admin') return 'full';
    const { isStaffPerson } = require('./staffAccess589');
    if (await isStaffPerson(readerId)) return 'full';
    const { hasContactsUnlock, hasPaidBookingBetween } = require('../services/chatAccessService');
    // Staff reconnu par e-mail (STAFF_EMAILS) : même source que les coordonnées.
    const unlock = await hasContactsUnlock(readerId);
    if (unlock && unlock.reason === 'staff') return 'full';
    if (owner && (await hasPaidBookingBetween(readerId, owner))) return 'provider';
  } catch (_) {
    return 'card';
  }
  return 'card';
}

/**
 * Applique le niveau à un animal déjà sérialisé (réponse de GET /pets/:id ou
 * document brut de GET /pets). Retourne une COPIE ; garde toutes les clés.
 */
function redactPet655(pet, level) {
  if (!pet || level === 'full' || !enabled()) return pet;
  const out = { ...pet };
  // Jamais à un autre que le propriétaire / le staff.
  if ('passportNumber' in out) out.passportNumber = '';
  if ('chipNumber' in out) out.chipNumber = '';
  if ('passportImage' in out) out.passportImage = null;
  if (out.owner && typeof out.owner === 'object') out.owner = { ...out.owner, email: '' };
  if (level === 'provider') return out;

  // 'card' : la vue petCard655, rien de plus.
  const emptyVet = { name: '', phone: '', address: '' };
  if ('regularVet' in out) out.regularVet = { ...emptyVet };
  if ('emergencyVet' in out) out.emergencyVet = { ...emptyVet };
  if ('healthInsurance' in out) out.healthInsurance = { name: '', number: '' };
  if ('bloodGroup' in out) out.bloodGroup = '';
  if ('emergencyAuthorizationText' in out) out.emergencyAuthorizationText = '';
  if ('emergencyInterventionAuthorization' in out) out.emergencyInterventionAuthorization = false;
  if ('documentTypes' in out) out.documentTypes = [];
  if ('videos' in out) out.videos = [];
  if ('deworming' in out) out.deworming = { lastDate: null, frequency: '' };
  for (const k of TEXT_KEYS) if (k in out) out[k] = cleanPetText655(out[k]);
  // ZOE 06/12 (contrôle 655d) — autres champs saisis librement : un numéro écrit dans la couleur ou la liste des
  // vaccins sortait tel quel (mesuré sur /pets/:id, /pets?ownerId= et les animaux d'une réservation non payée).
  for (const k of FREE_KEYS) if (typeof out[k] === 'string') out[k] = cleanPetText655(out[k]);
  if (Array.isArray(out.vaccinations)) {
    out.vaccinations = out.vaccinations.map((v) => {
      if (typeof v === 'string') return cleanPetText655(v);
      if (v && typeof v === 'object') return { ...v, name: cleanPetText655(v.name) };
      return v;
    });
  }
  if (Array.isArray(out.particularities)) {
    out.particularities = out.particularities.map(cleanPetText655).filter((x) => String(x).trim());
  }
  if (out.habits && typeof out.habits === 'object') {
    const h = { ...out.habits };
    for (const k of HABIT_KEYS) if (k in h) h[k] = cleanPetText655(h[k]);
    if (Array.isArray(h.tags)) h.tags = h.tags.map(cleanPetText655).filter((x) => String(x).trim());
    out.habits = h;
  }
  if (out.owner && typeof out.owner === 'object') {
    try { require('../services/bookingNames655').maskPartyName(out.owner); } catch (_) { /* nom laissé tel quel */ }
  }
  return out;
}

const SENSITIVE_KEYS = ['passportNumber', 'chipNumber', 'passportImage', 'regularVet', 'emergencyVet', 'healthInsurance', 'bloodGroup'];

/**
 * Réponses /bookings, /applications, /conversations : les animaux PEUPLÉS
 * (sanitizeBooking → document Pet complet dans `pets[]`) suivent la même règle.
 * Seules les entrées qui portent au moins un champ sensible sont touchées.
 */
async function maskBodyPets655(body, req) {
  if (!enabled() || !body || typeof body !== 'object' || !req || !req.user || !req.user.id) return body;
  const levels = new Map();
  const levelOf = (ownerId) => {
    const k = idOf(ownerId);
    if (!levels.has(k)) levels.set(k, k ? petReaderLevel655(req, k) : Promise.resolve('card'));
    return levels.get(k);
  };
  const seen = new Set();
  const visit = async (node, depth) => {
    if (!node || typeof node !== 'object' || depth > 7 || seen.has(node)) return;
    seen.add(node);
    if (Array.isArray(node)) {
      for (const it of node) await visit(it, depth + 1);
      return;
    }
    for (const [k, v] of Object.entries(node)) {
      if (k === 'pets' && Array.isArray(v)) {
        for (let i = 0; i < v.length; i += 1) {
          const pet = v[i];
          if (!pet || typeof pet !== 'object' || Array.isArray(pet)) continue;
          // ZOE 06/12 — une projection réduite (sans champ médical) porte aussi des textes libres : traitée.
          if (!SENSITIVE_KEYS.some((s) => s in pet) && !TEXT_KEYS.concat(FREE_KEYS, ['habits', 'particularities']).some((s) => s in pet)) continue;
          // eslint-disable-next-line no-await-in-loop
          const level = await levelOf(pet.ownerId || pet.owner);
          if (level !== 'full') v[i] = redactPet655(pet, level);
        }
      } else if (v && typeof v === 'object') {
        await visit(v, depth + 1);
      }
    }
  };
  try {
    await visit(body, 0);
  } catch (_) { /* réponse laissée telle quelle */ }
  return body;
}

module.exports = { enabled, petReaderLevel655, redactPet655, maskBodyPets655, SENSITIVE_KEYS };
