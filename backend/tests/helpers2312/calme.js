// 23/12/2026 (ZOE) — la cloche, le push et l'e-mail partent sans être attendus par le serveur (voulu). Un test qui COMPTE les envois
// avant et après une action attend d'abord que plus rien n'arrive : 1,5 s sans changement, 15 s au plus. Sans cela, un envoi en
// retard d'une étape précédente comptait en trop quand le Mac est chargé.
const calme = async (compter) => {
  let vu = await compter();
  for (let tours = 0, i = 0; tours < 15 && i < 150; i += 1) {
    await new Promise((r) => setTimeout(r, 100)); // eslint-disable-line no-await-in-loop
    const n = await compter(); // eslint-disable-line no-await-in-loop
    tours = n === vu ? tours + 1 : 0;
    vu = n;
  }
  return vu;
};
/** À poser dans beforeAll. Renvoie de quoi attendre que les e-mails « X peut garder ton chat » déjà lancés soient partis. */
const suivreMailsCandidature = () => {
  const espion = jest.spyOn(require('../../src/services/applicationEmail2610'), 'onApplicationCreated');
  return () => Promise.allSettled(espion.mock.results.map((r) => r.value));
};
module.exports = { calme, suivreMailsCandidature };
