'use strict';

/**
 * 666 (14/12/2026, Daniel : « vérifie que les mails de notif et les push ont le nouveau logo ») — identité officielle
 * dans TOUS les e-mails, posée au seul point d'envoi (emailService.sendEmail) : les gabarits sont nombreux
 * (notifications des 9 langues, codes, relances, campagnes), ils gardent leur contenu.
 *   · en-tête : le chiot officiel + « HoPetSit » (à la place de « 🐾 HoPetSit » en texte) ;
 *   · couleurs : anciens rouges, gris et violet → la charte (orange, brun, crème ; zéro gris, zéro violet).
 * Les liens et les adresses ne sont jamais touchés. EMAIL_BRAND_666=off pour couper.
 */
const LOGO = 'https://www.hopetsit.com/email/logo-hopetsit-666.png';

const HEADER = `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 18px" data-hps-logo="666"><tr>`
  + `<td style="padding:0 12px 0 0"><img src="${LOGO}" width="48" height="48" alt="HoPetSit" style="display:block;width:48px;height:48px;border:0"></td>`
  + `<td style="font-family:Poppins,-apple-system,'Segoe UI',Arial,Helvetica,sans-serif;font-size:22px;font-weight:800;letter-spacing:-0.4px;color:#210702">Ho<span style="color:#E53715">Pet</span>Sit</td>`
  + `</tr></table>`;

const MAP = {
  // anciens rouges et oranges → orange de la marque
  D83C28: 'E53715', C92A12: 'E53715', EF4324: 'E53715', E8590C: 'E53715', E8651A: 'F5551A', E07A2E: 'F5551A',
  '9E1F0B': 'CF3A0B', A3261A: 'CF3A0B', '7A3FB8': 'B91D50', EC407A: 'E02F68',
  // encres
  231715: '210702', '1D1D1F': '210702', '17141F': '210702', 222222: '210702', 333333: '210702',
  // gris → bruns
  '6E6E73': '6A3825', '6E4F48': '6A3825', '5B5B66': '6A3825', 666666: '6A3825', 888888: '8C5640', 999999: '8C5640', '8E8E93': '8C5640',
  // fonds et filets gris → crème et pêche
  F5F5F7: 'FDF6EE', F7F7F7: 'FDF6EE', F6F6F8: 'FDF6EE', F2F2F5: 'FDF6EE', F5F5F5: 'FDF6EE', EEEEEE: 'FFDCC8', EEEEF0: 'FFDCC8', DDDDDD: 'FFDCC8',
  FFF4EE: 'FFEEE2', FFF6F2: 'FFEEE2', FBE9E5: 'FFEEE2', FDECEA: 'FFEEE2', FDEDED: 'FFEEE2',
  // bleu et vert officiels
  '2563EB': '215DEB', '16A34A': '078A3C', '15803D': '077A38',
};

const long = (h) => (h.length === 3 ? h.split('').map((c) => c + c).join('') : h).toUpperCase();

/** Couleurs : seulement dans les attributs style / bgcolor / color, jamais dans un lien (« …#abc123 »). */
const recolor = (html) => html.replace(/\b(style|bgcolor|color)=("|')(.*?)\2/gi, (all, name, q, val) => `${name}=${q}${
  val.replace(/#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})(?![0-9a-fA-F])/g, (m, h) => (MAP[long(h)] ? `#${MAP[long(h)]}` : m))}${q}`);

const withLogo = (html) => {
  if (html.includes('data-hps-logo')) return html;
  const text = /<(p|h1|h2|h3|div)\b[^>]*>\s*(?:🐾\s*)?HoPetSit\s*<\/\1>/;
  if (text.test(html)) return html.replace(text, HEADER);
  // Pas d'en-tête : le logo entre dans la carte (premier bloc à largeur limitée), sinon tout en haut.
  const card = html.match(/<(div|td|table)\b[^>]*max-width[^>]*>/i);
  if (card && card[1].toLowerCase() === 'div') return html.replace(card[0], `${card[0]}${HEADER}`);
  const body = html.match(/<body\b[^>]*>/i);
  if (body) return html.replace(body[0], `${body[0]}${HEADER}`);
  return `${HEADER}${html}`;
};

/** E-mail HTML prêt à partir. Une erreur ici n'empêche jamais l'envoi : l'original part tel quel. */
const brandEmailHtml = (html) => {
  if (!html || typeof html !== 'string' || String(process.env.EMAIL_BRAND_666 || '').toLowerCase() === 'off') return html;
  try { return withLogo(recolor(html)); } catch (_) { return html; }
};

module.exports = { brandEmailHtml, HEADER, LOGO };
