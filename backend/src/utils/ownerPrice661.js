/**
 * 661 (prompt de Daniel du 09/12/2026, §5) — LE PROPRIÉTAIRE FIXE LE PRIX DE SA DEMANDE.
 *
 * Cause reproduite : le prix d'une candidature venait TOUJOURS du tarif du prestataire (moteur 620) ;
 * le montant saisi par le propriétaire (`post.budget`, v587) n'était qu'un affichage. Annonce à 5 €,
 * promeneur à 15 € la balade → 15 € net + 20 % = 18 € affichés au propriétaire.
 *
 * Règle : quand la demande porte un prix FIXÉ par le propriétaire (`ownerPriceFixed661` posé à la
 * publication par l'app 661 / le site, avec `budget` > 0), ce montant est le « prix de la prestation »
 * (ce que touche le prestataire) pour TOUTE la demande. Frais = prix × taux de commission (inchangé),
 * total à payer = prix + frais. Le tarif de profil du prestataire n'entre plus dans le calcul.
 * Une ancienne demande (budget indicatif sans le marqueur) garde le calcul du moteur.
 *
 * INTERRUPTEUR : allumé par défaut depuis le 11/12 ; `OWNER_PRICE_661=off` pour couper. Coupé, aucune demande ne reçoit le marqueur ; une demande DÉJÀ marquée
 * garde son prix fixé (le montant vu par le propriétaire ne change jamais après coup). Lecture pure, aucune I/O.
 */
// 11/12 (session, avant la mise en ligne) — ALLUMÉ PAR DÉFAUT, coupe-circuit `OWNER_PRICE_661=off`. Raison : aucun
// accès aux réglages Render depuis le Mac, et l'app 661 comme le site disent « prix fixé » dès leur mise en ligne ;
// éteint par défaut, l'écran aurait menti. Sans risque pour l'existant : le marqueur n'est posé que si le client
// envoie `ownerPriceFixed: true` (app 661 et nouveau site seulement) ; l'app 660 ne l'envoie jamais.
const enabled = () => !/^(off|0|false|no)$/i.test(String(process.env.OWNER_PRICE_661 || '').trim());

/**
 * Prix de la prestation fixé par le propriétaire pour cette demande, ou null.
 * @param {object} post     demande (budget, budgetCurrency, ownerPriceFixed661)
 * @param {string} [currency] devise de la candidature : une devise différente → null (pas de conversion)
 */
function fixedBase(post, currency) {
  // 661 (contrôle de ZOE, 10/12) — le marqueur fait foi MÊME si l'interrupteur est éteint ensuite : sinon un
  // propriétaire qui a vu « 6 € » se voyait demander 18 € après une simple coupure de l'interrupteur.
  // L'interrupteur ne décide que de la POSE du marqueur (resolveFlag) : éteint, aucune nouvelle demande ne l'a.
  if (!post || post.ownerPriceFixed661 !== true) return null;
  const n = Number(post.budget);
  if (!Number.isFinite(n) || !(n > 0)) return null;
  const postCur = String(post.budgetCurrency || '').toUpperCase();
  const cur = String(currency || '').toUpperCase();
  if (postCur && cur && postCur !== cur) return null;
  return n;
}

/** Champ à écrire à la publication / modification : vrai seulement si demandé, allumé et budget > 0. */
function resolveFlag(body, budget) {
  const b = body || {};
  if (!Object.prototype.hasOwnProperty.call(b, 'ownerPriceFixed')) return {};
  const want = b.ownerPriceFixed === true || b.ownerPriceFixed === 'true' || b.ownerPriceFixed === 1 || b.ownerPriceFixed === '1';
  return { ownerPriceFixed661: !!(want && enabled() && Number(budget) > 0) };
}

module.exports = { enabled, fixedBase, resolveFlag };
