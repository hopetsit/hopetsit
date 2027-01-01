'use strict';

/**
 * 01/01/2027 (NEO, build 676, décision de BOB) — personne ne peut S'APPELER « HoPetSit ». Le garde du chat (chatGuard2512)
 * refuse déjà un MESSAGE écrit au nom de HoPetSit ; rien n'empêchait de prendre ce nom, affiché en tête d'une conversation.
 * Étroit exprès : voir `isReserved` (casse, accents, ponctuation et signes ressemblants ignorés : « H0PetSit »). Ni « support » ni « admin ». Mesuré le 01/01/2027 : aucun des 1 210 profils concerné.
 * Un compte existant n'est jamais touché : un nom déjà enregistré se garde, seul un NOUVEAU nom est contrôlé.
 * Coupe-circuit sans republier : NAME_GUARD_676=off.
 */
const on = () => String(process.env.NAME_GUARD_676 || '').trim().toLowerCase() !== 'off';
// Ce qui se lit comme une lettre latine : chiffres, symboles, petites capitales, lettres barrées, cyrilliques, grecques,
// arméniennes, coptes, cherokee. « l » et « 1 » valent « i ».
const LOOK = Object.fromEntries(Object.entries({
  o: '0οоσөѳøօⲟᴏｏ', i: '1|!lıіιɪɩⲓᎥӏ', e: '3€еεєҽɇᴇⲉᎬ', s: '5$ѕꜱʂꮪᏚꓢՏ', t: '7тτŧᴛⲧᎢꓔ', h: 'һнηħհʜᎻꓧ', p: 'рρᴘⲣᏢꓑþ',
}).flatMap(([latin, signs]) => [...signs].flatMap((c) => [[c, latin], [c.toLowerCase(), latin]])));
/** Lettres dans un carré ou un cercle plein (🅷, 🅗) et lettres-drapeaux (🇭) : pas décomposées par NFKD. */
const boxed = (c) => {
  const n = c.codePointAt(0);
  for (const start of [0x1f150, 0x1f170, 0x1f1e6]) if (n >= start && n < start + 26) return String.fromCharCode(97 + n - start);
  return c;
};
/** Les mots, réduits à des lettres latines ; tout le reste (espace, tiret, point, émoji) sépare. */
const wordsOf = (name) => [...String(name || '').normalize('NFKD').replace(/[\p{Cf}\p{M}]/gu, '')]
  .map((c) => { const x = boxed(c).toLowerCase(); return LOOK[x] || LOOK[c] || x; }).join('')
  .split(/[^a-z]+/).filter(Boolean);
const flat = (name) => wordsOf(name).join('');
const BRAND = 'hopetsit';
/**
 * Dans UN mot (« HoPetSit », « MonHoPetSit »), ou des mots ENTIERS mis bout à bout (« Ho Pet Sit », « Hope Tsit »). Un mot qui
 * continue après est un vrai nom (« Hope Tsitsipas », « Hope T. Sitbon ») : dans le doute on laisse passer, une inscription
 * perdue coûte plus cher qu'une imitation.
 */
const isReserved = (name) => {
  if (!on()) return false;
  const words = wordsOf(name);
  return words.some((w, i) => {
    if (w.includes(BRAND)) return true;
    let run = '';
    for (const x of words.slice(i)) { run += x; if (run === BRAND) return true; if (!BRAND.startsWith(run)) return false; }
    return false;
  });
};

const TEXT = {
  fr: 'Ce nom est réservé à l’équipe HoPetSit. Mets ton prénom et ton nom.',
  en: 'This name is reserved for the HoPetSit team. Please use your first and last name.',
  es: 'Este nombre está reservado al equipo de HoPetSit. Escribe tu nombre y apellido.',
  de: 'Dieser Name ist dem HoPetSit-Team vorbehalten. Gib deinen Vor- und Nachnamen ein.',
  it: 'Questo nome è riservato al team HoPetSit. Inserisci il tuo nome e cognome.',
  pt: 'Este nome está reservado à equipa HoPetSit. Escreve o teu nome e apelido.',
  pl: 'Ta nazwa jest zastrzeżona dla zespołu HoPetSit. Wpisz swoje imię i nazwisko.',
  ko: '이 이름은 HoPetSit 팀만 사용할 수 있어요. 본인의 이름을 입력해 주세요.',
  ja: 'この名前は HoPetSit チーム専用です。ご自身のお名前を入力してください。',
};

/** null : le nom passe. Sinon le corps de la réponse 400 (le texte s'affiche tel quel dans les apps installées). */
const refusal = ({ name, current = '', lang = '' }) => {
  if (!isReserved(name) || flat(name) === flat(current)) return null;
  const l = String(lang || '').slice(0, 2).toLowerCase();
  return { error: TEXT[l] || TEXT.en, code: 'NAME_RESERVED_676' };
};

module.exports = { isReserved, refusal, TEXT };
