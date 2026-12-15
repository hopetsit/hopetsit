// 15/12/2026 (BOB, Daniel : « ça aussi mettre à jour ») — le mois en cours de la collection, calculé sur la date de
// Paris comme le serveur (plushService607.js, MONTH_THEMES) : la carte « collection du mois » se met à jour TOUTE SEULE
// le 1er de chaque mois (avant : « À partir du 1er novembre 2026 » restait affiché en décembre).
// Images : public/plush/mois/<thème>_<peluche>.webp = les dessins de l'app (pawmap_plush_month618.dart), 12 mois × 5.
export const MONTH_THEMES_1910 = ["snow", "hearts", "spring", "flowers", "picnic", "beach", "summer", "holidays", "back_to_school", "halloween", "autumn", "winter"] as const;
export type MonthTheme1910 = (typeof MONTH_THEMES_1910)[number];

/** Couleurs de l'app (kPawMonthThemeColors618), assombries quand il faut pour un texte blanc lisible (≥ 4,5:1). */
const COLORS: Record<MonthTheme1910, string> = {
  snow: "#1F57C8", hearts: "#C71F55", spring: "#077A35", flowers: "#C71F55", picnic: "#B93A0B", beach: "#1B4FC9",
  summer: "#8F5200", holidays: "#1745B4", back_to_school: "#B81F50", halloween: "#B8330D", autumn: "#B5330A", winter: "#1F57C8",
};

const LABELS: Record<MonthTheme1910, Record<string, string>> = {
  snow: { fr: "Neige", en: "Snow", es: "Nieve", de: "Schnee", it: "Neve", pt: "Neve", ko: "눈", ja: "雪", pl: "Śnieg" },
  hearts: { fr: "Cœurs", en: "Hearts", es: "Corazones", de: "Herzen", it: "Cuori", pt: "Corações", ko: "하트", ja: "ハート", pl: "Serca" },
  spring: { fr: "Printemps", en: "Spring", es: "Primavera", de: "Frühling", it: "Primavera", pt: "Primavera", ko: "봄", ja: "春", pl: "Wiosna" },
  flowers: { fr: "Fleurs", en: "Flowers", es: "Flores", de: "Blumen", it: "Fiori", pt: "Flores", ko: "꽃", ja: "花", pl: "Kwiaty" },
  picnic: { fr: "Pique-nique", en: "Picnic", es: "Pícnic", de: "Picknick", it: "Picnic", pt: "Piquenique", ko: "소풍", ja: "ピクニック", pl: "Piknik" },
  beach: { fr: "Plage", en: "Beach", es: "Playa", de: "Strand", it: "Spiaggia", pt: "Praia", ko: "해변", ja: "ビーチ", pl: "Plaża" },
  summer: { fr: "Été", en: "Summer", es: "Verano", de: "Sommer", it: "Estate", pt: "Verão", ko: "여름", ja: "夏", pl: "Lato" },
  holidays: { fr: "Vacances", en: "Holidays", es: "Vacaciones", de: "Ferien", it: "Vacanze", pt: "Férias", ko: "휴가", ja: "夏休み", pl: "Wakacje" },
  back_to_school: { fr: "Rentrée", en: "Back to school", es: "Vuelta al cole", de: "Schulanfang", it: "Ritorno a scuola", pt: "Regresso às aulas", ko: "새 학기", ja: "新学期", pl: "Powrót do szkoły" },
  halloween: { fr: "Halloween", en: "Halloween", es: "Halloween", de: "Halloween", it: "Halloween", pt: "Halloween", ko: "핼러윈", ja: "ハロウィン", pl: "Halloween" },
  autumn: { fr: "Automne", en: "Autumn", es: "Otoño", de: "Herbst", it: "Autunno", pt: "Outono", ko: "가을", ja: "秋", pl: "Jesień" },
  winter: { fr: "Hiver", en: "Winter", es: "Invierno", de: "Winter", it: "Inverno", pt: "Inverno", ko: "겨울", ja: "冬", pl: "Zima" },
};

export type CurrentMonth1910 = { month: number; theme: MonthTheme1910; color: string; chip: string };

/** « Décembre · Hiver ». À appeler APRÈS le montage (la page est fabriquée à l'avance : le mois du serveur serait faux). */
export function currentMonth1910(lang: string, now: Date = new Date()): CurrentMonth1910 {
  const month = Number(new Intl.DateTimeFormat("en-US", { month: "numeric", timeZone: "Europe/Paris" }).format(now));
  const theme = MONTH_THEMES_1910[month - 1];
  let name = "";
  try { name = new Intl.DateTimeFormat(lang, { month: "long", timeZone: "Europe/Paris" }).format(now); } catch { /* langue inconnue */ }
  if (name) name = name.charAt(0).toLocaleUpperCase(lang) + name.slice(1);
  const label = LABELS[theme][lang] || LABELS[theme].en;
  return { month, theme, color: COLORS[theme], chip: name ? `${name} · ${label}` : label };
}

/** Image d'une peluche habillée ; thème inconnu (pas encore monté) → la peluche seule. */
export function monthPlushSrc1910(type: string, theme: string | null | undefined): string {
  return theme && (MONTH_THEMES_1910 as readonly string[]).includes(theme) ? `/plush/mois/${theme}_${type}.webp` : `/plush/v667/${type}.png`;
}
