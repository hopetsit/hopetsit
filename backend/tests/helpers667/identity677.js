'use strict';
/**
 * 677 — pour les essais qui remplacent utils/identityGroup par un groupe décidé à l'avance : le reste du module suit ce même
 * groupe (écriture, rattrapage, fermeture), et la règle pure reste la vraie. Ce fichier n'est pas un test.
 */
const full = (fakes) => {
  const group = (id) => fakes.identityGroup(id);
  return {
    ...jest.requireActual('../../src/utils/identityGroup'),
    personForWrite676: async (id) => group(id),
    groupToClose676: async (id) => group(id),
    personIds676: async (id) => (await group(id)).ids,
    apartIds676: async () => new Set(),
    ...fakes,
  };
};
module.exports = { full };
