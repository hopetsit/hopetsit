'use strict';

/**
 * 29/12/2026 (BOB, ordre écrit de Daniel : « Oui, corrige ») — « CONTINUER AVEC GOOGLE / APPLE » : LE JETON DOIT
 * VRAIMENT VENIR DE GOOGLE OU D'APPLE.
 *
 * Trouvé en relisant les autres entrées avant de publier la fermeture de la prise de compte par l'inscription.
 * POST /auth/google et POST /auth/apple vérifiaient seulement que le jeton était un jeton valable DU PROJET Firebase,
 * puis connectaient le compte HoPetSit qui porte l'adresse du jeton. Or le projet acceptait aussi l'entrée
 * « e-mail + mot de passe » côté Firebase, que ni l'app ni le site n'ont jamais utilisée (Daniel l'a désactivée dans
 * la console le 29/12 ; relu ensuite : une connexion par mot de passe répond PASSWORD_LOGIN_DISABLED). Tant qu'elle
 * était ouverte, n'importe qui pouvait y créer un utilisateur au nom de l'adresse d'autrui (non confirmée), présenter
 * son jeton à /auth/google et recevoir une session du vrai compte. Le contrôle ci-dessous ne dépend pas de ce réglage.
 *
 * Règle (la même que POST /auth/email-first/social, contrôlée par ZOE le 30/11) :
 *   - le jeton doit avoir été émis par une connexion Google (« google.com ») ou Apple (« apple.com ») ;
 *   - Google : l'adresse doit être confirmée par Google (`email_verified === true`, exactement) ;
 *   - Apple : Apple ne délivre que des adresses qu'il a confirmées (Firebase le classe « toujours vérifié ») ; sont
 *     acceptés `email_verified === true` ou le champ ABSENT (pour ne pas fermer la porte aux iPhone s'il manquait) ;
 *     toute autre valeur (false, « false », 0, null) est refusée — contrôle de ZOE du 29/12.
 * Sinon : 401 SOCIAL_TOKEN_REFUSED, rien n'est lu ni écrit, aucune session.
 * Coupe-circuit sans republier : SOCIAL_TOKEN_2912=off (retour au comportement d'avant — ce n'est PAS un mode sûr).
 */

const TRUSTED = new Set(['google.com', 'apple.com']);

const on = () => String(process.env.SOCIAL_TOKEN_2912 || '').trim().toLowerCase() !== 'off';

/**
 * @param {object} decoded le jeton Firebase déjà vérifié (signature, projet, expiration)
 * @returns {{ok: true, provider: string} | {ok: false, status: number, body: object, why: string}}
 */
function check(decoded) {
  const provider = String((decoded && decoded.firebase && decoded.firebase.sign_in_provider) || '');
  if (!on()) return { ok: true, provider };
  const refuse = (why) => ({
    ok: false,
    why,
    status: 401,
    body: { error: 'This sign-in could not be verified. Please sign in with your email and password.', code: 'SOCIAL_TOKEN_REFUSED' },
  });
  if (!TRUSTED.has(provider)) return refuse(`provider:${provider || 'absent'}`);
  const v = decoded.email_verified;
  if (provider === 'google.com' && v !== true) return refuse('google:email_not_verified');
  if (provider === 'apple.com' && v !== true && v !== undefined) return refuse('apple:email_not_verified');
  return { ok: true, provider };
}

module.exports = { on, check, TRUSTED };
