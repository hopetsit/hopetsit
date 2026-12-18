// 18/12/2026 — textes NOUVEAUX de la PawMap du site 667 (9 langues). Repris des clés de l'app
// (frontend/lib/localization/v565/pawmap667_i18n.dart : pm667_night_*) ; seule la ligne « Automatique » change :
// le site n'a pas de thème sombre, il suit l'heure (nuit de 20 h à 7 h). Anglais américain : 8 PM / 7 AM.

export type Lang667 = "fr" | "en" | "es" | "de" | "it" | "pt" | "pl" | "ko" | "ja";
type Key = "title" | "auto" | "auto_b" | "day" | "day_b" | "night" | "night_b";

const T: Record<Lang667, Record<Key, string>> = {
  fr: { title: "Couleurs de la carte", auto: "Automatique", auto_b: "Couleurs de nuit le soir, de 20 h à 7 h.", day: "Jour", day_b: "Toujours en couleurs de jour.", night: "Nuit", night_b: "Toujours en couleurs de nuit." },
  en: { title: "Map colors", auto: "Automatic", auto_b: "Night colors in the evening, from 8 PM to 7 AM.", day: "Day", day_b: "Always in day colors.", night: "Night", night_b: "Always in night colors." },
  es: { title: "Colores del mapa", auto: "Automático", auto_b: "Colores de noche por la tarde, de 20:00 a 7:00.", day: "Día", day_b: "Siempre con colores de día.", night: "Noche", night_b: "Siempre con colores de noche." },
  de: { title: "Kartenfarben", auto: "Automatisch", auto_b: "Nachtfarben am Abend, von 20 bis 7 Uhr.", day: "Tag", day_b: "Immer in Tagesfarben.", night: "Nacht", night_b: "Immer in Nachtfarben." },
  it: { title: "Colori della mappa", auto: "Automatico", auto_b: "Colori della notte la sera, dalle 20 alle 7.", day: "Giorno", day_b: "Sempre con i colori del giorno.", night: "Notte", night_b: "Sempre con i colori della notte." },
  pt: { title: "Cores do mapa", auto: "Automático", auto_b: "Cores de noite ao fim do dia, das 20h às 7h.", day: "Dia", day_b: "Sempre com cores de dia.", night: "Noite", night_b: "Sempre com cores de noite." },
  pl: { title: "Kolory mapy", auto: "Automatycznie", auto_b: "Kolory nocne wieczorem, od 20:00 do 7:00.", day: "Dzień", day_b: "Zawsze w kolorach dziennych.", night: "Noc", night_b: "Zawsze w kolorach nocnych." },
  ko: { title: "지도 색상", auto: "자동", auto_b: "저녁 8시부터 아침 7시까지 어두운 색으로 보여요.", day: "주간", day_b: "항상 밝은 색으로 보여요.", night: "야간", night_b: "항상 어두운 색으로 보여요." },
  ja: { title: "地図の色", auto: "自動", auto_b: "夜20時から朝7時までは夜の色で表示します。", day: "昼", day_b: "いつも昼の色で表示します。", night: "夜", night_b: "いつも夜の色で表示します。" },
};

export function nightText667(lang: string | null | undefined, k: Key): string {
  const l = (String(lang || "fr").slice(0, 2).toLowerCase()) as Lang667;
  return (T[l] || T.en)[k];
}

/** Dessin de chaque choix (mêmes icônes et teintes que l'app : soleil-lune orange, soleil or, lune bleue). */
export const NIGHT_LOOK_667 = {
  auto: { icon: "sunMoon", fg: "#C9410A", bg: "#FFE2CE", fgN: "#FFA473", bgN: "#6B3320" },
  day: { icon: "sun", fg: "#884508", bg: "#FFEFBF", fgN: "#FFD77A", bgN: "#64420A" },
  night: { icon: "moon", fg: "#2057C8", bg: "#E3EDFF", fgN: "#A9C6FF", bgN: "#24397A" },
} as const;

export const I18N_PAWMAP_SITE_667 = T;
