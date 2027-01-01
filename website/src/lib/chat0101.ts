// 01/01/2027 (BOB — deux défauts du chat du site relevés par ZOE le 30/12/2026 ; accord écrit de Daniel : « Oui, corrige »).
//   1. « Choisir <prénom> et payer » du chat ouvrait la page des candidats EN HAUT : le vrai bouton « Choisir à … » de ce
//      candidat restait sous l'écran (1 134 px pour un écran de 812).
//   2. Une conversation avec une rencontre s'ouvrait trop haut : la carte « Accepter la rencontre » prenait sa hauteur
//      (≈ 300 px) APRÈS le placement du fil en bas, et restait cachée sous le champ de saisie.
// Ici : les deux règles, pures et testées (scripts/test-chat0101.mjs). Le défilement lui-même est dans les deux pages
// (app/(site)/chat/page.tsx et components/OwnerCandidatesPay3110.tsx).

/**
 * D'où vient une arrivée « Choisir <prénom> » sur /application/<id> :
 *   "chat"  — bouton « Choisir <prénom> et payer » d'une conversation (?choose=1&from=chat) ;
 *   "email" — bouton « Choisir <prénom> » de nos e-mails, candidats reçus et « gardien libre » (?from=email&choose=1 ;
 *             ajouté le 01/01/2027, 2e accord écrit de Daniel : « Oui, corrige ») ;
 *   ""      — toute autre arrivée, qui garde son comportement (retour du profil, SMS, adresse nue, « choose=1 » seul).
 * Une intention plus précise garde la main : « ask=1 » (question ouverte), « prix=1 » (autre prix), « dates=1 » (dates).
 * Quand la réponse n'est pas "" : amener le bouton principal de CE candidat à l'écran. Rien n'est choisi ni payé à la place
 * de la personne.
 */
export function chooseFrom0101(search: string | null | undefined): "chat" | "email" | "" {
  let q: URLSearchParams;
  try { q = new URLSearchParams(String(search || "")); } catch { return ""; }
  if (q.get("choose") !== "1" || q.get("ask") === "1" || q.get("prix") === "1" || q.get("dates") === "1") return "";
  const from = q.get("from");
  return from === "chat" || from === "email" ? from : "";
}

/** Arrivée par le bouton du chat seulement (règle du premier lot, gardée pour ses tests). */
export function chooseFromChat0101(search: string | null | undefined): boolean {
  return chooseFrom0101(search) === "chat";
}

/** Hauteurs du fil d'une conversation : tout son contenu, et la partie visible à l'écran. */
export type FilSize0101 = { content: number; view: number };

/**
 * Le fil est « collé en bas » tant que la personne n'a rien touché depuis l'ouverture : faut-il redescendre ?
 * Oui seulement si une hauteur a changé depuis le dernier placement (la carte de la rencontre prend sa taille, un bandeau
 * du haut réduit le fil, une photo finit de charger). Rien n'a changé : on laisse tranquille le défilement en cours
 * (arrivée animée d'un nouveau message). Jamais placé encore : on descend.
 */
export function mustStayDown0101(placed: FilSize0101 | null | undefined, now: FilSize0101): boolean {
  if (!placed) return true;
  return now.content !== placed.content || now.view !== placed.view;
}

/**
 * Petit téléphone (retouche de ZOE, 01/01/2027) : collé tout en bas, le fil montrait « Refuser » et coupait le bouton
 * « Accepter la rencontre » (41 à 57 px à 375 × 548, 360 × 560 et 320 × 568). De combien de pixels remonter le fil pour
 * montrer ce bouton en entier ? 0 s'il est déjà entier, ou s'il est plus haut qu'un écran de fil (on ne remonte jamais loin).
 * @param filTop haut de la partie visible du fil · @param boutonTop haut du bouton · @param view hauteur visible du fil
 */
export function acceptShift0101(filTop: number, boutonTop: number, view: number): number {
  const cut = filTop - boutonTop;
  if (!Number.isFinite(cut) || !Number.isFinite(view) || cut <= 0 || cut >= view) return 0;
  return Math.ceil(cut) + 8;
}
