'use strict';

/**
 * 18/12/2026 (BOB, ordre de Daniel : « affiche téléphone, mail, insta = blocage instantané », « pour nous protéger »).
 *
 * Cas réel : une gardienne envoyait à 9 propriétaires des affiches avec téléphone, e-mail et QR code Instagram.
 * Le chat masque les coordonnées écrites, pas celles qui sont DANS une photo.
 *
 * Décision (fonction PURE `decide`) pour une photo envoyée avant toute réservation payée :
 *   - 'bloquer' : gardien ou promeneur + coordonnées + affiche (POSTER_WORDS mots ou plus), ou QR code de réseau social ;
 *   - 'retenir' : la photo n'est pas envoyée et une alerte part dans l'admin, sans toucher au compte. C'est le cas
 *                 d'un propriétaire, d'un document (carnet de vaccination, attestation : le téléphone est celui du
 *                 vétérinaire ou de l'assureur) et d'un numéro isolé (médaille de collier) ;
 *   - 'ok'      : rien trouvé.
 */

const { maskContactInfoInText, MASK } = require('./phoneMask');
const { maskLinks2512 } = require('./chatLinks2512');

const linksOn2512 = () => String(process.env.CHAT_LINKS_2512 || '').trim().toLowerCase() !== 'off';

const POSTER_WORDS = 8;
const SOCIAL_URL = /(?:instagram\.com|instagr\.am|facebook\.com|fb\.me|m\.me|wa\.me|whatsapp\.com|t\.me|telegram\.me|tiktok\.com|snapchat\.com|linktr\.ee)\//i;
const CONTACT_URL = /^(?:tel|mailto|sms|smsto|matmsg|mecard):|^BEGIN:VCARD/i;
const DOCUMENT = /vaccinat|rabies|\brage\b|passe?port|microchip|puce [eé]lectronique|identification n|i-cad|\bacaced\b|attestation|certificat|dipl[oô]me|assurance|insurance|ordonnance|facture|invoice/i;

const wordCount = (text) => (String(text || '').match(/\p{L}{3,}/gu) || []).length;

/** Ce que la photo contient : 'telephone_ou_email', 'reseau_social', 'qr_contact'. */
function findContacts(text, qr) {
  const found = [];
  if (maskContactInfoInText(String(text || '')).includes(MASK)) found.push('telephone_ou_email');
  if (/(?:^|\s)@[a-z0-9_.]{6,30}\b/i.test(String(text || '')) && !found.length) found.push('reseau_social');
  // « @nom_prenom » dont le @ est mal lu (« Gnom_prenom ») : indice faible, la photo est retenue, jamais le compte bloqué.
  if (!found.length && /(?:^|\s)[a-z]{3,}(?:_[a-z]{2,})+(?=\s|$)/i.test(String(text || ''))) found.push('pseudo_probable');
  if (qr && SOCIAL_URL.test(qr)) found.push('qr_reseau_social');
  else if (qr && CONTACT_URL.test(qr)) found.push('qr_contact');
  // 25/12 (BOB, Daniel : « Oui, bloque ») — QR code vers un site extérieur (faux « HoPetSit Support » du 11/12). La photo est
  // retenue, jamais le compte bloqué pour lui seul : la médaille d'un collier peut porter un tel QR code.
  else if (qr && linksOn2512() && maskLinks2512(String(qr)) !== String(qr)) found.push('lien_qr');
  return found;
}

function decide({ text = '', qr = '', senderRole = '' } = {}) {
  const contacts = findContacts(text, qr);
  if (!contacts.length) return { action: 'ok', contacts };
  const provider = senderRole === 'sitter' || senderRole === 'walker';
  if (!provider) return { action: 'retenir', contacts };
  if (contacts.some((c) => c.startsWith('qr_'))) return { action: 'bloquer', contacts };
  if (contacts.every((c) => c === 'pseudo_probable' || c === 'lien_qr')) return { action: 'retenir', contacts };
  if (DOCUMENT.test(text)) return { action: 'retenir', contacts };
  return { action: wordCount(text) >= POSTER_WORDS ? 'bloquer' : 'retenir', contacts };
}

module.exports = { decide, findContacts, wordCount, POSTER_WORDS };
