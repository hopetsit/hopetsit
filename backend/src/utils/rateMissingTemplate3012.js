/**
 * 30/12/2026 (BOB, ordre écrit de Daniel : « Oui, corrige-le ») — une candidature part en « tarif à venir » : le message
 * envoyé au prestataire nomme le tarif qui manque VRAIMENT. Avant, il réclamait toujours « ton tarif à la journée »,
 * même pour une promenade ou une visite (vu le 30/12 : une gardienne avec 20 €/jour enregistré, candidate à une promenade).
 *   · promenade + profil gardien   → « Mes candidatures › Proposer mon prix » (665, POST /applications/:id/my-price) : un
 *     gardien n'a AUCUN prix de promenade (modèle Sitter sans walkRates), sa candidature ne se met jamais à jour toute seule.
 *     On ne l'envoie PAS postuler une 2e fois en promeneur : le propriétaire verrait deux fois la même personne, et elle
 *     recevrait « annonce attribuée à un autre » après sa propre vente (constat de ZOE, 30/12) ;
 *     dates pas encore fixées      → le bouton n'existe pas encore : elle dit son prix dans le chat en attendant ;
 *   · promenade + profil promeneur → « ajoute ton prix de promenade » ;
 *   · visite à domicile            → « ajoute ton prix par visite » ;
 *   · garde (jour ou nuit), ou unité inconnue → le message d'avant.
 * RATE_TEXT_3012=off rétablit le message unique d'avant. Aucun calcul de prix ici.
 */
const DAY = 'rate_to_confirm_2511';
const WALK_OFFER = 'rate_walk_offer_3012';
const WALK_DATES = 'rate_walk_dates_3012';
const WALK = 'rate_walk_3012';
const VISIT = 'rate_visit_3012';

function rateMissingTemplate({ providerRole, unit, tbd } = {}) {
  if (/^(off|0|false|no)$/i.test(String(process.env.RATE_TEXT_3012 || 'on').trim())) return DAY;
  if (unit === 'walk') {
    if (providerRole === 'walker') return WALK;
    return tbd ? WALK_DATES : WALK_OFFER;
  }
  if (unit === 'visit') return VISIT;
  return DAY;
}

module.exports = { rateMissingTemplate, DAY, WALK_OFFER, WALK_DATES, WALK, VISIT };
