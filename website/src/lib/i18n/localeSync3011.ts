// 30/11/2026 (ZOE, cas Nisus) — quelle langue le site a le droit d'écrire dans le COMPTE (appLocale,
// qui décide de la langue des e-mails et des notifications) au CHARGEMENT d'une page.
//
// Avant : chaque chargement poussait la langue « détectée » : choix enregistré, sinon langue du
// navigateur, sinon langue de la page (pages verrouillées en français, villes…). Une gardienne qui
// ouvre le site tantôt dans Chrome (français choisi), tantôt dans le navigateur intégré de Gmail
// (téléphone en polonais, aucun choix enregistré) réécrivait son compte à chaque fois → ses alertes
// « nouvelle annonce » partaient un jour en français, le lendemain en polonais.
//
// Maintenant : au chargement, seul un CHOIX EXPLICITE (enregistré par le sélecteur de langue)
// est poussé. La langue devinée (navigateur, page) sert à l'affichage, jamais au compte. Le compte
// garde la langue de son inscription (signup envoie déjà appLocale) tant que la personne ne
// choisit pas. Le sélecteur (setLang) pousse toujours, comme avant.
export const LOCALE_STORAGE_KEY = "hopetsit_lang";

export function localeToPushOnLoad<L extends string>(
  stored: string | null | undefined,
  isLang: (x: string | null | undefined) => x is L,
): L | null {
  return isLang(stored) ? stored : null;
}
