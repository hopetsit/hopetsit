// 18/12/2026 (BOB, Daniel) — mode sombre du site : choix mémorisé sur CE navigateur. Clair tant que la personne n'a rien
// choisi. Les couleurs sombres sont calculées à la construction (website/dark1812/).
export const THEME_KEY_1812 = "hps_theme_1812";
export const THEME_EVENT_1812 = "hps:theme1812";

/** Posé dans <head>, avant le premier affichage : sinon la page s'allumerait en blanc avant de passer au sombre. */
export const THEME_SCRIPT_1812 = `try{if(localStorage.getItem("${THEME_KEY_1812}")==="dark")document.documentElement.dataset.theme="dark"}catch(e){}`;

export const isDark1812 = () => typeof document !== "undefined" && document.documentElement.dataset.theme === "dark";

export function setDark1812(on: boolean) {
  const html = document.documentElement;
  // Passage net : sans ça, les éléments animés traversent un mélange sale entre les deux couleurs.
  const still = document.createElement("style");
  still.textContent = "*,*::before,*::after{transition:none!important}";
  document.head.appendChild(still);
  if (on) html.dataset.theme = "dark";
  else delete html.dataset.theme;
  void getComputedStyle(document.body).opacity; // applique les nouvelles couleurs avant de rendre les animations
  setTimeout(() => still.remove(), 400); // le temps que darkInline1812 ait fini aussi
  try { localStorage.setItem(THEME_KEY_1812, on ? "dark" : "light"); } catch { /* navigation privée : vaut pour cette page */ }
  window.dispatchEvent(new Event(THEME_EVENT_1812));
}

/** « Mode sombre » / « Mode clair » : ce que fait le bouton, dans les 9 langues. */
export const THEME_LABEL_1812: Record<string, [toDark: string, toLight: string]> = {
  fr: ["Passer en mode sombre", "Passer en mode clair"],
  en: ["Switch to dark mode", "Switch to light mode"],
  es: ["Activar el modo oscuro", "Activar el modo claro"],
  de: ["Dunkles Design einschalten", "Helles Design einschalten"],
  it: ["Attiva la modalità scura", "Attiva la modalità chiara"],
  pt: ["Ativar o modo escuro", "Ativar o modo claro"],
  ko: ["다크 모드로 전환", "라이트 모드로 전환"],
  ja: ["ダークモードに切り替え", "ライトモードに切り替え"],
  pl: ["Włącz tryb ciemny", "Włącz tryb jasny"],
};
