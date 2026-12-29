'use strict';

/**
 * 29/12/2026 (BOB, ordre écrit de Daniel : « Oui, corrige ») — PRISE DE COMPTE PAR L'INSCRIPTION.
 *
 * Trouvée par ZOE le 28/12 pendant le contrôle de « toute la personne », rejouée par BOB sur la version publiée
 * (4107f4d2, base en mémoire, jamais en production) : avec la SEULE adresse e-mail de quelqu'un,
 *   1. POST /auth/signup sous un rôle que la personne n'a pas, avec son adresse et un mot de passe au choix :
 *      le serveur créait le profil sans rien vérifier, y recopiait téléphone, adresse, carte, compte bancaire et
 *      « e-mail vérifié » du vrai profil, et rendait un jeton ;
 *   2. POST /users/switch-role : le serveur rendait alors un jeton du VRAI profil de la personne.
 * Même endroit : une personne suspendue ou bannie se réinscrivait sous un rôle qu'elle n'avait pas encore.
 *
 * Règle, pour POST /auth/signup :
 *   - une adresse dont un profil est suspendu ou banni ne crée ni ne réclame plus rien, même avec la preuve de la
 *     boîte : c'est l'admin qui rend l'accès (avec la preuve : 403 ACCOUNT_BLOCKED ; sans : le même 409 qu'une adresse
 *     déjà prise, pour ne pas dire à n'importe qui qu'une adresse est bannie) ;
 *   - sous une adresse qui a déjà un profil, un AUTRE profil ne naît qu'avec la preuve de la boîte (`emailProof`,
 *     le code à 6 chiffres de l'inscription « e-mail d'abord ») ; sans elle : 409, rien n'est créé, rien n'est
 *     recopié, aucun jeton, aucun e-mail. La personne se connecte puis active son autre profil dans « Mes profils »
 *     (POST /users/switch-role, qui demande déjà d'être connecté) ;
 *   - le mot de passe du compte existant n'est PAS accepté comme preuve ici : l'inscription est limitée à
 *     30 demandes par minute, la connexion à 12 ; l'accepter aurait offert un moyen plus rapide d'essayer des mots
 *     de passe.
 * Le site et l'app (build 643 et suivants) envoient déjà la preuve ; les apps plus anciennes reçoivent le même 409
 * que pour une adresse déjà prise (« connecte-toi »).
 *
 * Coupe-circuit sans republier : SIGNUP_SIBLING_2912=off (retour au comportement d'avant).
 */

const ROLES = ['owner', 'sitter', 'walker'];

const on = () => String(process.env.SIGNUP_SIBLING_2912 || '').trim().toLowerCase() !== 'off';

/** Adresse telle que les modèles la rangent (`lowercase: true, trim: true`) : la recherche doit porter sur la même. */
const normalizeEmail = (raw) => (typeof raw === 'string' ? raw.trim().toLowerCase() : '');

/** Même lecture que la connexion : tout statut renseigné autre que « active » ferme le compte. */
const isBlocked = (account) => !!account && !!account.status && String(account.status) !== 'active';

/**
 * @param {{role:string, accounts:{owner?:object, sitter?:object, walker?:object}, proofOk:boolean}} p
 * @returns {null | {status:number, body:object}} le refus à renvoyer tel quel, ou null : l'inscription continue.
 */
function check({ role, accounts, proofOk } = {}) {
  if (!on()) return null;
  const acc = accounts || {};
  const blocked = ROLES.map((r) => acc[r]).find(isBlocked);
  const hasSibling = ROLES.some((r) => r !== role && !!acc[r]);
  // Même réponse qu'une adresse déjà prise : elle ne dit ni « banni » ni « suspendu » à qui n'a pas prouvé la boîte.
  const taken = { status: 409, body: { error: 'User with this email already exists.', ...(acc[role] ? {} : { code: 'ACCOUNT_EXISTS_OTHER_ROLE' }) } };
  if (blocked) {
    // Contrôle de ZOE (29/12, D8) : sans preuve de la boîte, n'importe qui aurait appris qu'une adresse est bannie.
    // La connexion, elle, ne le dit qu'avec le bon mot de passe.
    if (proofOk !== true) return taken;
    const suspended = String(blocked.status) === 'suspended';
    return {
      status: 403,
      body: {
        error: suspended ? 'Account suspended. Please contact support.' : 'Account banned.',
        status: String(blocked.status),
        code: 'ACCOUNT_BLOCKED',
      },
    };
  }
  if (hasSibling && !acc[role] && proofOk !== true) return taken;
  return null;
}

/**
 * Compte du même rôle déjà créé mais jamais confirmé, demande SANS preuve : la réponse ne porte plus le profil
 * rangé en base (téléphone, adresse… lisibles par quiconque connaissait l'adresse), seulement ce que la demande
 * vient elle-même d'envoyer. Ni le site ni l'app ne lisent autre chose que `needsVerification`.
 */
function echoUser(email, typed) {
  return { email: normalizeEmail(email), name: String((typed && typed.name) || '').slice(0, 120), verified: false };
}

/**
 * Pour les routes qui créent ou reprennent un profil AILLEURS que par POST /auth/signup (demande du site, contact de la
 * pub) : le profil suspendu ou banni parmi les TROIS profils de cette adresse, ou null. Contrôle de ZOE (29/12, D4) :
 * une personne bannie comme gardienne, sans profil propriétaire, s'en recréait un par la demande du site.
 */
async function blockedForEmail(email) {
  if (!on()) return null;
  const e = normalizeEmail(email);
  if (!e) return null;
  const docs = await Promise.all(['Owner', 'Sitter', 'Walker'].map((m) => require(`../models/${m}`).findOne({ email: e }).select('status').lean()));
  return docs.find(isBlocked) || null;
}

module.exports = { on, check, echoUser, normalizeEmail, isBlocked, blockedForEmail };
