'use strict';

/**
 * 25/12/2026 (BOB, accord de Daniel : « Oui, bloque ») — liens extérieurs et faux « HoPetSit Support » dans le chat. PUR.
 * Cas réel (11/12) : un compte propriétaire écrit à 4 prestataires « It's Official HoPetSit Support! », avec un lien
 * hopetsit.<autre site>.com et un QR code.
 *
 * Un lien extérieur est remplacé par [MASQUÉ], comme un numéro ; le reste du message part. Restent lisibles : hopetsit.com,
 * la fiche de l'app sur les stores, et un point sur Google Maps ou Apple Plans (utile pour se retrouver).
 */
const { MASK } = require('./phoneMask');

const OK_HOST = /^(?:[a-z0-9-]+\.)*hopetsit\.com$/;
const okLink = (host, path) => OK_HOST.test(host)
  || (host === 'apps.apple.com' && /\/id6763645719\b/.test(path)) || (host === 'play.google.com' && /[?&]id=com\.cardellihermanos\.hopetsit\b/.test(path))
  || host === 'maps.app.goo.gl' || host === 'maps.apple.com' || /^maps\.google\.[a-z.]{2,6}$/.test(host) || (/^(?:www\.)?google\.[a-z.]{2,6}$/.test(host) && /^\/maps\b/.test(path));

const LABEL = '[\\p{L}\\p{N}](?:[\\p{L}\\p{N}_-]{0,61}[\\p{L}\\p{N}])?';
// Sans « https:// », un point collé peut n'être qu'une faute de frappe (« demain.Je ») : terminaisons sûres seulement,
// un peu plus nombreuses quand une adresse de page suit (« bit.ly/abc »).
const SURE = 'com|net|org|info|biz|xyz|top|shop|site|online|store|click|link|live|club|vip|icu|cyou|app|dev|io|fr|ru|cn|co\\.uk';
const PAGE = `${SURE}|ly|gg|gl|cc|co|me|tk|to|ws|us|uk|eu|es|it|de|pt|pl|kr|jp|be|ch|ca|tv|ai`;
const STOP = '[^\\s<>"“”«»]';
const URLS = [
  new RegExp(`\\b(?:https?|hxxps?|ftp):?\\s?[/\\\\]{1,3}\\s?${STOP}{2,2000}`, 'giu'),
  new RegExp(`(?<![\\p{L}\\p{N}@._-])www\\.${STOP}{3,2000}`, 'giu'),
  new RegExp(`(?<![\\p{L}\\p{N}@._/-])(?:${LABEL}\\.){1,5}(?:${PAGE})(?::\\d{2,5})?/${STOP}{1,2000}`, 'giu'),
  new RegExp(`(?<![\\p{L}\\p{N}@._/-])(?:${LABEL}\\.){1,5}(?:${SURE})(?![\\p{L}\\p{N}_-]|\\.[\\p{L}\\p{N}])/?`, 'giu'),
  // Écrit pour passer : « monsite (dot) com », « monsite [.] com/abc », « monsite dot com ».
  new RegExp(`(?<![\\p{L}\\p{N}@])${LABEL}(?:\\s?[\\[(]\\s?(?:\\.|dot|point|punto|ponto|punkt)\\s?[\\])]\\s?|\\s(?:dot|punkt)\\s)(?:${SURE})\\b(?:/${STOP}{0,2000})?`, 'giu'),
];
const INVISIBLE = /[\u00ad\u200b-\u200f\u2060-\u2064\ufeff]/g;

function hostAndPath(raw) {
  const s = raw.replace(/^(?:https?|hxxps?|ftp):?\s?[/\\]{1,3}\s?/i, '').replace(/\\/g, '/');
  const cut = s.search(/[/?#]/);
  const authority = cut < 0 ? s : s.slice(0, cut);
  // « hopetsit.com@autre.com » ouvre autre.com : ce qui compte est APRÈS le dernier @.
  const host = authority.slice(authority.lastIndexOf('@') + 1).replace(/:\d+$/, '').replace(/[.,;:!?)\]}'’]+$/, '').toLowerCase();
  return { host, path: cut < 0 ? '' : s.slice(cut) };
}

/** Texte sans lien extérieur ; rendu tel quel, au caractère près, s'il n'y en a pas. */
function maskLinks2512(input) {
  if (!input || typeof input !== 'string') return input;
  const clean = input.replace(INVISIBLE, '').replace(/[。．｡]/g, (c, i, s) => (/[A-Za-z0-9]/.test(s[i - 1] || '') && /[A-Za-z0-9]/.test(s[i + 1] || '') ? '.' : c));
  const keep = []; let hit = false;
  let out = clean;
  for (const re of URLS) {
    out = out.replace(re, (m) => {
      const { host, path } = hostAndPath(m);
      if (okLink(host, path)) { keep.push(m); return `\u0001${keep.length - 1}\u0002`; }
      hit = true;
      const tail = /[.,;:!?)\]}'’]+$/.exec(m); // la ponctuation de la phrase reste
      return MASK + (tail ? tail[0] : '');
    });
  }
  if (!hit) return input;
  return out.replace(/\u0001(\d+)\u0002/g, (_, i) => keep[Number(i)]);
}

// ── Faux HoPetSit ────────────────────────────────────────────────────────────────────────────────────────────────
// Se PRÉSENTER comme HoPetSit, pas en parler : « I contacted HoPetSit support », « l'équipe HoPetSit m'a dit » passent.
const BRAND = 'h[o0][\\s._-]?pet[\\s._-]?s[i1l]t';
const JOB = '(?:customer (?:support|service|care)|support|help ?desk|security|verification|payments?|billing|admin(?:istrat\\w+|istracion|istrazione)?|team|staff|agent|service client|assistance|securite|equipe|soporte|equipo|supporto|assistenza|suporte|kundendienst|kundenservice|obsluga|zespol)';
const ROLE = `(?:(?:the |l'|la |le |el |il |das |der |a |o )?(?:official |officiel(?:le)? |oficial |ufficiale |offizielle[rs]? )?(?:${BRAND}(?:\\.com)?(?:'s)? (?:official )?${JOB}|${JOB} (?:officiel(?:le)? |oficial |ufficiale )?(?:(?:de|d'|of|from|di|da|von|at|by) )?${BRAND}))`;
const FAKE = [
  new RegExp(`\\b(?:it'?s|it is|this is|we are|we're|i am|i'm|you are (?:chatting|talking|speaking) (?:with|to)|welcome to|c'est|ici|nous sommes|je suis|vous etes en contact avec|somos|soy|aqui|le habla|siamo|sono|qui|wir sind|ich bin|hier ist|hier spricht|sou|tu ${JOB}) ${ROLE}`),
  new RegExp(`\\bofficial ${BRAND} ${JOB}\\b`),
  new RegExp(`\\b(?:sincerely|regards|best|thank you|thanks|cordialement|atentamente|saludos|distinti saluti|cordiali saluti|mit freundlichen gru(?:ss|ß)en|atenciosamente)\\s?[,!.]?\\s?${ROLE}\\s?[.!]?$`),
  new RegExp(`\\bofficial (?:message|notice|notification|communication) (?:from|of|by) (?:the )?${BRAND}\\b`),
  new RegExp(`\\bmessage officiel (?:de |d')?${BRAND}\\b`),
];
const flat = (t) => String(t || '').replace(INVISIBLE, '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/ł/gi, 'l').replace(/[’‘`´]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase();
/** Vrai si la personne se fait passer pour HoPetSit. */
const fakeHoPetSit2512 = (text) => { const t = flat(text).slice(0, 6000); return FAKE.some((re) => re.test(t)); };

module.exports = { maskLinks2512, fakeHoPetSit2512 };
