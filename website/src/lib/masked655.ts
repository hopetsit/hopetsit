// 06/12/2026 (LEO, demandé par BOB — serveur 655e) — avant paiement, le serveur remplace un téléphone, un e-mail,
// un lien ou une adresse écrits dans un texte libre (demande, candidature, suppléments, commentaires, fiche de
// l'animal) par le marqueur « [MASQUÉ] », en français quelle que soit la langue. Comme l'app
// (frontend/lib/utils/name_dots655.dart, masked655) : le marqueur devient « (coordonnées masquées) » dans la langue
// de la personne, et plusieurs marqueurs à la suite n'en font qu'un. Mêmes mots que l'app (clé lot10_masked,
// comparés par scripts/test-leo0612b.mjs).
//
// Deux temps :
//   1. request() (lib/api.ts) traduit le marqueur dès la réception de TOUTE réponse du serveur (deepMask655) ;
//   2. startMaskedSync655(lang), lancé par LanguageProvider, fait suivre la langue sans rechargement : au changement
//      de langue, chaque libellé déjà à l'écran (dans n'importe laquelle des 9 langues) passe dans la nouvelle, et un
//      MutationObserver garde la même règle pour ce que React (ou le chat en direct) affiche ensuite.
// Fichier léger (chargé sur toutes les pages) : les 9 libellés sont ici, pas dans un dictionnaire.

export const MASKED_TOKEN_655 = "[MASQUÉ]";
export const MASK_LABELS_655: Record<string, string> = {
  fr: "(coordonnées masquées)",
  en: "(contact details hidden)",
  es: "(datos de contacto ocultos)",
  de: "(Kontaktdaten verborgen)",
  it: "(contatti nascosti)",
  pt: "(contactos ocultos)",
  pl: "(dane kontaktowe ukryte)",
  ko: "(연락처 숨김)",
  ja: "(連絡先は非表示)",
};
const labelOf = (lang: string) => MASK_LABELS_655[lang] || MASK_LABELS_655.fr;
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const RUN_655 = /\[MASQUÉ\](?:[\s,;/]*\[MASQUÉ\])+/g;
/** Le marqueur OU l'un des 9 libellés (pour repasser un texte déjà traduit dans une autre langue). */
const ANY_655 = new RegExp([MASKED_TOKEN_655, ...Object.values(MASK_LABELS_655)].map(esc).join("|"), "g");

/** Un texte : « [MASQUÉ] » → « (coordonnées masquées) » (langue donnée), plusieurs à la suite = un seul. */
export function maskText655(s: string, lang: string): string {
  if (!s || !s.includes(MASKED_TOKEN_655)) return s;
  return s.replace(RUN_655, MASKED_TOKEN_655).split(MASKED_TOKEN_655).join(labelOf(lang));
}

/** Un texte déjà affiché : marqueur ou libellé d'une autre langue → libellé de la langue donnée. */
export function relabel655(s: string, lang: string): string {
  if (!s || (!s.includes("(") && !s.includes(MASKED_TOKEN_655))) return s;
  const label = labelOf(lang);
  return s.replace(RUN_655, MASKED_TOKEN_655).replace(ANY_655, label);
}

/** Toute une réponse du serveur (objets, listes) : chaque texte qui porte le marqueur. Copie seulement si besoin. */
export function deepMask655<T>(v: T, lang: string, depth = 0): T {
  if (depth > 40 || v == null) return v;
  if (typeof v === "string") return (v.includes(MASKED_TOKEN_655) ? maskText655(v, lang) : v) as unknown as T;
  if (Array.isArray(v)) {
    let out: unknown[] | null = null;
    v.forEach((x, i) => { const y = deepMask655(x, lang, depth + 1); if (y !== x) { out = out || v.slice(); out[i] = y; } });
    return (out || v) as unknown as T;
  }
  if (typeof v === "object") {
    let out: Record<string, unknown> | null = null;
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
      const y = deepMask655(x, lang, depth + 1);
      if (y !== x) { out = out || { ...(v as Record<string, unknown>) }; out[k] = y; }
    }
    return (out || v) as T;
  }
  return v;
}

/** Langue affichée (data-ui-lang posée par LanguageProvider), sinon celle retenue, sinon le français. */
export function uiLang655(): string {
  if (typeof document === "undefined") return "fr";
  const d = document.documentElement.dataset.uiLang;
  if (d) return d;
  try { return window.localStorage.getItem("hopetsit_lang") || "fr"; } catch { return "fr"; }
}

/** Le libellé suit la langue affichée, sans rechargement (voir l'en-tête). Renvoie la fonction d'arrêt. */
export function startMaskedSync655(lang: string): () => void {
  if (typeof document === "undefined" || typeof MutationObserver === "undefined" || !document.body) return () => {};
  const fixText = (n: Node) => {
    const v = n.nodeValue;
    if (!v) return;
    const nv = relabel655(v, lang);
    if (nv !== v) n.nodeValue = nv;
  };
  const walk = (root: Node) => {
    if (root.nodeType === Node.TEXT_NODE) { fixText(root); return; }
    if (root.nodeType !== Node.ELEMENT_NODE) return;
    const tag = (root as Element).tagName;
    if (tag === "SCRIPT" || tag === "STYLE" || tag === "TEXTAREA") return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const p = n.parentElement?.tagName;
      if (p !== "SCRIPT" && p !== "STYLE" && p !== "TEXTAREA") fixText(n);
    }
  };
  walk(document.body);
  const obs = new MutationObserver((muts) => {
    for (const m of muts) {
      if (m.type === "characterData") fixText(m.target);
      else m.addedNodes.forEach(walk);
    }
  });
  obs.observe(document.body, { subtree: true, childList: true, characterData: true });
  return () => obs.disconnect();
}
