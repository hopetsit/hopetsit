/**
 * 28/09/2026 — Daniel : « oui fais-le ». Sur la fiche PUBLIQUE d'un gardien ou
 * d'un promeneur, le nom de famille complet sortait (champ `lastName` et nom
 * affiché `name`). Pour tout autre lecteur que la personne elle-même : prénom
 * + initiale du nom (« Sasha B. »). La personne elle-même garde son nom
 * complet (écran « Modifier le profil »).
 */
const initialOf = (s) => {
  const t = String(s || '').trim();
  return t ? `${Array.from(t)[0].toUpperCase()}.` : '';
};

const publicNameFields = ({ name, firstName, lastName }) => {
  let first = String(firstName || '').trim();
  let last = String(lastName || '').trim();
  if (!first) {
    // Anciens comptes : seul `name` existe (« Prénom Nom … »).
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    first = parts[0] || '';
    if (!last) last = parts.slice(1).join(' ');
  }
  // 0612 (BOB, contrôle de production) — nom complet tapé dans le champ « prénom » et nom de famille vide
  // (« Camille Durand » + '') : sortait en entier pour les tiers. Le premier mot est le prénom, le reste donne l'initiale.
  if (first && !last) {
    const parts = first.split(/\s+/).filter(Boolean);
    if (parts.length > 1) { first = parts[0]; last = parts.slice(1).join(' '); }
  }
  // 655e (BOB, contrôle de production) — prénom rempli, nom de famille vide, mais `name` complet (« Test Sitter ») :
  // l'initiale vient du reste de `name` (avant : « Test » seul, ou le `name` complet laissé tel quel ailleurs).
  if (first && !last && name) {
    const parts = String(name).trim().split(/\s+/).filter(Boolean);
    if (parts.length > 1 && parts[0].toLowerCase() === first.split(/\s+/)[0].toLowerCase()) last = parts.slice(1).join(' ');
  }
  const initial = initialOf(last);
  return {
    name: [first, initial].filter(Boolean).join(' '),
    firstName: first,
    lastName: initial,
  };
};

/** Applique la règle sur un objet réponse (modifié sur place). */
const applyPublicName = (payload) => {
  if (!payload) return payload;
  Object.assign(payload, publicNameFields(payload));
  return payload;
};

module.exports = { publicNameFields, applyPublicName };
