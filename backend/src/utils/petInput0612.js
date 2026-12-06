'use strict';
/**
 * 06/12/2026 (BOB) — journal de l'app 655, erreur API_500 sur POST /pets/create-pet-profile (un vrai propriétaire,
 * deux essais, fiche jamais enregistrée).
 *
 * Cause : l'app affiche l'indice « JJ/MM/AAAA » sous « Dernier vermifuge » et envoie le texte tel quel ; le modèle
 * attend une Date → « 15/10/2026 » est refusé par Mongoose → 500. Même piège : date d'un vaccin, âge > 60,
 * comportement > 500 caractères, sexe hors liste.
 *
 * Règle : ce que le propriétaire a tapé ne doit JAMAIS faire perdre toute la fiche. On comprend les formats
 * courants ; ce qui reste illisible est laissé vide (le reste de la fiche est enregistré).
 * Coupe-circuit sans republier : PET_INPUT_0612=off.
 */
const enabled = () => String(process.env.PET_INPUT_0612 || '').toLowerCase() !== 'off';

const validYmd = (y, m, d) => {
  if (!(y >= 1990 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31)) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return dt;
};

/** Date tapée à la main → Date (UTC, minuit) ou null. Vide / illisible → null. */
function parseLooseDate(v) {
  if (v === null || v === undefined || v === '') return null;
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v;
  if (typeof v === 'number') {
    const n = new Date(v);
    return Number.isNaN(n.getTime()) ? null : n;
  }
  if (typeof v !== 'string') return null;
  const s = v.trim();
  if (!s) return null;
  // AAAA-MM-JJ (avec ou sans heure), AAAA/MM/JJ
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T\s].*)?$/.exec(s);
  if (m) return validYmd(Number(m[1]), Number(m[2]), Number(m[3]));
  // JJ/MM/AAAA, JJ-MM-AAAA, JJ.MM.AAAA, JJ MM AAAA (année sur 2 ou 4 chiffres)
  m = /^(\d{1,2})[-/.\s](\d{1,2})[-/.\s](\d{2}|\d{4})$/.exec(s);
  if (m) {
    let a = Number(m[1]);
    let b = Number(m[2]);
    let y = Number(m[3]);
    if (m[3].length === 2) y += 2000;
    // Jour d'abord (l'indice de l'app) ; mois d'abord seulement quand c'est la seule lecture possible.
    if (a <= 12 && b > 12) { const t = a; a = b; b = t; }
    return validYmd(y, b, a);
  }
  // MM/AAAA → le 1er du mois
  m = /^(\d{1,2})[-/.\s](\d{4})$/.exec(s);
  if (m) return validYmd(Number(m[2]), Number(m[1]), 1);
  return null;
}

const cut = (v, max) => (typeof v === 'string' && v.length > max ? v.slice(0, max) : v);

/** Nettoie sur place la fiche normalisée (création ET modification). Ne touche qu'aux clés présentes. */
function cleanPetInput0612(pet) {
  if (!pet || typeof pet !== 'object' || !enabled()) return pet;

  if ('deworming' in pet) {
    const d = pet.deworming && typeof pet.deworming === 'object' && !Array.isArray(pet.deworming) ? pet.deworming : {};
    const out = { frequency: typeof d.frequency === 'string' ? d.frequency : '' };
    if ('lastDate' in d) out.lastDate = parseLooseDate(d.lastDate);
    pet.deworming = out;
  }

  if ('vaccinations' in pet) {
    const list = Array.isArray(pet.vaccinations) ? pet.vaccinations : [];
    pet.vaccinations = list
      .map((v) => {
        if (typeof v === 'string') return v.trim() ? { name: v.trim(), date: null } : null;
        if (!v || typeof v !== 'object') return null;
        const name = typeof v.name === 'string' ? v.name.trim() : '';
        if (!name) return null;
        return { name: cut(name, 200), date: parseLooseDate(v.date) };
      })
      .filter(Boolean)
      .slice(0, 50);
  }

  if ('age' in pet) {
    const raw = typeof pet.age === 'string' ? pet.age.trim().replace(',', '.') : pet.age;
    if (raw === '' || raw === null || raw === undefined) {
      pet.age = null; // effacé exprès
    } else {
      const a = Number(raw);
      // ZOE 06/12 — âge illisible ou hors bornes (« 72 ») : on RETIRE la clé au lieu d'écrire null. À la création le
      // modèle met null ; à la modification l'âge déjà enregistré est gardé (null l'effaçait sans rien dire).
      if (Number.isFinite(a) && a >= 0 && a <= 60) pet.age = a;
      else delete pet.age;
    }
  }

  if ('gender' in pet) {
    const g = typeof pet.gender === 'string' ? pet.gender.trim().toLowerCase() : '';
    pet.gender = g === 'male' || g === 'female' ? g : null;
  }

  if ('behavior' in pet) pet.behavior = cut(pet.behavior, 500);
  if ('history' in pet) pet.history = cut(pet.history, 2000);
  if ('notes' in pet) pet.notes = cut(pet.notes, 2000);
  if (pet.habits && typeof pet.habits === 'object' && !Array.isArray(pet.habits) && 'remarks' in pet.habits) {
    pet.habits = { ...pet.habits, remarks: cut(pet.habits.remarks, 2000) };
  }
  return pet;
}

module.exports = { enabled, parseLooseDate, cleanPetInput0612 };
