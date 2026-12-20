// 671 (ZOE, X21) — « [MASQUÉ] » (utils/phoneMask) dit dans la langue du destinataire, avec les mots de l'app
// (frontend lot10_masked). Les données enregistrées gardent le marqueur brut : l'app le traduit elle-même.
const { MASK } = require('./phoneMask');

const LABEL = {
  fr: '(coordonnées masquées)', en: '(contact details hidden)', es: '(datos de contacto ocultos)', de: '(Kontaktdaten verborgen)',
  it: '(contatti nascosti)', pt: '(contactos ocultos)', pl: '(dane kontaktowe ukryte)', ko: '(연락처 숨김)', ja: '(連絡先は非表示)',
};
const label = (locale) => LABEL[String(locale || '').slice(0, 2).toLowerCase()] || LABEL.en;
const RUN = /\[MASQUÉ\](?:[\s,;/]*\[MASQUÉ\])*/g;

/** Copie de `data` dont les textes n'ont plus de marqueur brut ; le même objet s'il n'y a rien à changer. */
function unmaskLabels671(data, locale) {
  if (!data || typeof data !== 'object') return data;
  let out = data;
  for (const [k, v] of Object.entries(data)) {
    if (typeof v !== 'string' || !v.includes(MASK)) continue;
    if (out === data) out = { ...data };
    out[k] = v.replace(RUN, label(locale));
  }
  return out;
}

module.exports = { unmaskLabels671, LABEL };
