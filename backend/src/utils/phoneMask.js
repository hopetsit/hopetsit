// Matches common phone-number shapes:
// - optional leading +
// - digits, spaces, dots, dashes, parentheses
// - at least 8 digits total (after stripping non-digits)
const CANDIDATE = /\+?[\d][\d\s().-]{6,}\d/g;
const MASK = '[MASQUÉ]';

const countDigits = (s) => (s.match(/\d/g) || []).length;

// 667 (15/12/2026) — une DATE n'est pas un numéro : « du 24.12.2026 au 26.12.2026 » était masqué en entier.
// On ne retire que des dates à l'année complète (20xx) : « 06.12.34.56.78 » reste un numéro.
const DATES = new RegExp(
  '(?<!\\d)(?:(?:0?[1-9]|[12]\\d|3[01])[.\\-\\s](?:0?[1-9]|1[0-2])[.\\-\\s]20\\d{2}' +
    '|20\\d{2}[.\\-\\s](?:0[1-9]|1[0-2])[.\\-\\s](?:0[1-9]|[12]\\d|3[01]))(?!\\d)',
  'g'
);

// 19/12/2026 (BOB, accord de Daniel) — « Send your number in words » : après le masquage des chiffres, un compte suspect a
// demandé le numéro EN LETTRES. Une suite d'au moins 7 nombres écrits (en, fr, es, it, de, pt), mélangés ou non à des
// chiffres, est un numéro. Il faut au moins 2 mots ; « deux visites pendant trois jours » n'est pas une suite.
const NUMBER_WORDS = [
  'zero', 'oh', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen',
  'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy',
  'eighty', 'ninety', 'hundred', 'double', 'triple',
  'zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze',
  'seize', 'vingts?', 'trente', 'quarante', 'cinquante', 'soixante', 'et',
  'cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve',
  'due', 'tre', 'quattro', 'cinque', 'sei', 'sette', 'otto', 'nove',
  'null', 'eins', 'zwei', 'drei', 'vier', 'fünf', 'fuenf', 'sechs', 'sieben', 'acht', 'neun',
  'um', 'dois', 'três', 'quatro', 'sete', 'oito',
].sort((a, b) => b.length - a.length).join('|');
const WORD_RUN = new RegExp(`(?<![\\p{L}\\d])(?:(?:${NUMBER_WORDS}|\\d)[\\s.,·_/()*-]{0,4}){7,40}(?!\\p{L})`, 'giu');
const ONE_WORD = new RegExp(`(?:${NUMBER_WORDS})`, 'giu');

const maskSpelledPhones = (input) => input.replace(WORD_RUN, (match) => {
  // 669 — « les 21 et 22 et 23 décembre », « um 18.30, um 19.30 » : « et » / « um » relient des dates, ce ne sont pas des nombres.
  const words = (match.match(ONE_WORD) || []).filter((w) => !/^(?:et|um)$/i.test(w)).length;
  const singles = (match.match(/(?<!\d)\d(?!\d)/g) || []).length;
  // « 06 et 12 et 34 et 56 et 78 » : cinq paires dont la première commence par 0, c'est un numéro, pas des dates.
  const pairs = /^\D*0\d(?!\d)/.test(match) && (match.match(/(?<!\d)\d{2}(?!\d)/g) || []).length >= 5;
  if (words < 2 && !(words + singles >= 7) && !pairs) return match;
  const tail = match.match(/[\s.,·_/()*-]*$/)[0];
  return MASK + tail;
});

// 670 (20/12/2026) — chiffres pleine largeur (« ０９０ー１２３４… ») relus comme des chiffres ordinaires, un signe pour un signe ;
// et numéro écrit en lettres en coréen ou en japonais. Un numéro y commence toujours par zéro : on l'exige, pour ne
// jamais toucher une phrase ordinaire.
const toAscii = (s) => s.replace(/[\uFF10-\uFF19\uFF0B\uFF0D\uFF0E\uFF08\uFF09\u3000]/g, (c) => (c === '\u3000' ? ' ' : String.fromCharCode(c.charCodeAt(0) - 0xfee0)))
  .replace(/(\d)[ー－―‐–](?=\d)/g, '$1-');
const CJK_WORDS = [
  /[공영](?:[\s.,·-]{0,2}[공영일이삼사오육륙칠팔구]){7,14}/g,
  /(?:ゼロ|れい|零|〇)(?:[\s.,、・ー-]{0,2}(?:ゼロ|れい|零|〇|いち|に|さん|よん|し|ご|ろく|なな|しち|はち|きゅう|[一二三四五六七八九])){7,14}/g,
];

const maskPhonesInText = (input) => {
  if (!input || typeof input !== 'string') return input;
  const ascii = toAscii(input);
  const out = CJK_WORDS.reduce((t, re) => t.replace(re, MASK), maskSpelledPhones(ascii.replace(CANDIDATE, (match) =>
    countDigits(match.replace(DATES, ' ')) >= 8 ? MASK : match
  )));
  return out === ascii ? input : out; // rien à masquer : le texte de la personne reste exactement le sien
};

// v19.1.3 — block email addresses in chat to prevent users bypassing the
// platform. Catches standard emails + obfuscations like "user (at) domain",
// "user[dot]com", "user@domain dot com".
// 667 — longueurs bornées (64 avant le @, comme la norme) : un très long texte ne fait plus travailler le serveur pour rien.
const EMAIL_STRICT = /[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9-]{1,63}(?:\.[A-Za-z0-9-]{1,63}){0,4}\.[A-Za-z]{2,24}\b/g;
// 667 (15/12/2026) — l'ancien motif acceptait « at » À L'INTÉRIEUR d'un mot et un point suivi d'un espace :
// « demain matin. Merci » devenait « demain [MASQUÉ] », « bring water. Thanks » → « bring [MASQUÉ] ».
// Maintenant : le « at » est un signe (@), entre parenthèses, ou un mot SÉPARÉ ; le point est collé à la fin de
// l'adresse, entre parenthèses, ou écrit en toutes lettres ; et la terminaison doit exister.
const NAME = '[A-Za-z0-9._%+-]{1,64}';
const HOST = '[A-Za-z0-9-]{1,63}(?:\\.[A-Za-z0-9-]{1,63}){0,3}';
const TLD = '(?:com|fr|net|org|eu|info|io|co|uk|es|de|it|pt|be|ch|ca|us|pl|nl|kr|jp|me|app|dev|gmail|email)';
const SURE_TLD = '(?:com|fr|net|org|eu|info|io|uk|co)';
const DOT_SIGN = '(?:\\.|\\s+\\.\\s*|\\s*[\\[(]\\s*(?:dot|point|punto|ponto|punkt|\\.)\\s*[\\])]\\s*)';
const DOT_WORD = '\\s+(?:dot|point|punto|ponto|punkt)\\s+';
// « at this point it is late », « at some point » : de l'anglais, pas une adresse.
const NOT_HOST = '(?!(?:this|that|some|one|any|a|an|the|which|what|home|noon|night|least|all)\\b)';
const EMAIL_OBFUSCATED = [
  // « jean @ gmail.com », « jean (at) gmail (dot) com », « jean[at]gmail[dot]com »
  `\\b${NAME}\\s*(?:@|[\\[(]\\s*(?:at|arobase|arroba|chiocciola|@)\\s*[\\])])\\s*${HOST}(?:${DOT_SIGN}|${DOT_WORD})${TLD}\\b`,
  // « jean arobase gmail point com » : mots jamais employés ailleurs
  `\\b${NAME}\\s+(?:arobase|arroba|chiocciola)\\s+${HOST}(?:${DOT_SIGN}|${DOT_WORD})${TLD}\\b`,
  // « john at gmail.com », « john at gmail dot com » : « at » est un mot courant en anglais, on reste strict
  `\\b${NAME}\\s+at\\s+${NOT_HOST}${HOST}(?:\\.${TLD}|\\s*[\\[(]\\s*(?:dot|point)\\s*[\\])]\\s*${TLD}|\\s+(?:dot|point)\\s+${SURE_TLD})\\b`,
].map((src) => new RegExp(src, 'gi'));

const maskEmailsInText = (input) => {
  if (!input || typeof input !== 'string') return input;
  return EMAIL_OBFUSCATED.reduce((out, re) => out.replace(re, MASK), input.replace(EMAIL_STRICT, MASK));
};

// Convenience helper: masks both phone numbers and email addresses.
const maskContactInfoInText = (input) => {
  return maskEmailsInText(maskPhonesInText(input));
};

module.exports = {
  maskPhonesInText,
  maskEmailsInText,
  maskContactInfoInText,
  MASK,
};
