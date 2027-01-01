'use strict';
/**
 * 01/01/2027 (NEO, build 677) — UN ANCIEN COMPTE N'EST PAS UN COMPTE « JAMAIS CONFIRMÉ ».
 * Les profils d'avant le champ `verified` ne l'ont pas en base. Mongoose leur prête la valeur par défaut (`false`) et
 * l'ÉCRIVAIT au premier enregistrement venu (changer sa photo suffisait) : le profil devenait « jamais confirmé », donc
 * séparé des autres profils de la même personne par la règle d'utils/identityGroup (samePerson676).
 * Ici : la valeur par défaut n'est plus écrite sur un document qui n'avait pas le champ. Ce que la réponse affiche ne change
 * pas (toujours `false`), une vraie confirmation ou un nouveau compte s'écrivent comme avant.
 */
module.exports = function verifiedAbsent677(schema) {
  schema.pre('save', function keepVerifiedAbsent(next) {
    if (!this.isNew && this.$isDefault('verified')) this.unmarkModified('verified');
    next();
  });
};
