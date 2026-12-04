// 653 (04/12/2026, ordre de Daniel « faut repenser ce truc code postal ville pays ») — mêmes textes que l'app pour le
// bloc lieu : pays visible et modifiable, « introuvable dans ce pays », « Ou plutôt ici ? ». 9 langues.
type D = Record<string, string>;
export const LOT653: Record<string, D> = {
  fr: { unk: "Rien trouvé pour « {q} » ({country}) 🤔", els: "C'est peut-être ici ?", orr: "Ou plutôt ici ?", cc: "Pays" },
  en: { unk: "Nothing found for “{q}” ({country}) 🤔", els: "Maybe here?", orr: "Or here instead?", cc: "Country" },
  es: { unk: "Nada encontrado para «{q}» ({country}) 🤔", els: "¿Quizá aquí?", orr: "¿O mejor aquí?", cc: "País" },
  de: { unk: "Nichts gefunden für „{q}“ ({country}) 🤔", els: "Vielleicht hier?", orr: "Oder eher hier?", cc: "Land" },
  it: { unk: "Nessun risultato per «{q}» ({country}) 🤔", els: "Forse qui?", orr: "O piuttosto qui?", cc: "Paese" },
  pt: { unk: "Nada encontrado para «{q}» ({country}) 🤔", els: "Talvez aqui?", orr: "Ou antes aqui?", cc: "País" },
  ko: { unk: "“{q}” 검색 결과가 없어요 ({country}) 🤔", els: "혹시 여기인가요?", orr: "아니면 여기인가요?", cc: "국가" },
  ja: { unk: "「{q}」は見つかりません（{country}）🤔", els: "こちらですか？", orr: "それともこちら？", cc: "国" },
  pl: { unk: "Nic nie znaleziono dla „{q}” ({country}) 🤔", els: "Może tutaj?", orr: "A może tutaj?", cc: "Kraj" },
};
export function l653(lang: string, key: string, vars?: Record<string, string>): string {
  const L = LOT653[lang] || LOT653.fr;
  let s = L[key] ?? LOT653.fr[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(v);
  return s;
}
/** Pays « naturel » d'une langue du site (pour « Ou plutôt ici ? »). */
export const LANG_HOME_653: Record<string, string> = { fr: "FR", en: "US", es: "ES", de: "DE", it: "IT", pt: "PT", ko: "KR", ja: "JP", pl: "PL" };
/** Drapeau d'un pays ISO-2. */
export function flag653(cc: string): string {
  const c = String(cc || "").toUpperCase();
  return /^[A-Z]{2}$/.test(c) ? String.fromCodePoint(...[...c].map((x) => 0x1f1e6 + x.charCodeAt(0) - 65)) : "🌍";
}
