"use client";

// 18/12/2026 (BOB, Daniel : « un petit logo dark mode on/off sur le site ») — lune = passer en sombre, soleil = revenir
// en clair. Dans l'en-tête, à toutes les largeurs.
import { useEffect, useSyncExternalStore } from "react";
import { useT } from "@/lib/i18n/LanguageProvider";
import { isDark1812, setDark1812, THEME_EVENT_1812, THEME_LABEL_1812 } from "@/lib/theme1812";

const subscribe = (cb: () => void) => {
  window.addEventListener(THEME_EVENT_1812, cb);
  return () => window.removeEventListener(THEME_EVENT_1812, cb);
};

function useTheme1812() {
  const { lang } = useT();
  const dark = useSyncExternalStore(subscribe, isDark1812, () => false);
  return { dark, label: (THEME_LABEL_1812[lang] ?? THEME_LABEL_1812.en)[dark ? 1 : 0], toggle: () => setDark1812(!dark) };
}

function Sky({ dark }: { dark: boolean }) {
  return (
    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {dark
        ? <><circle cx="12" cy="12" r="4.2" /><path d="M12 2.8v2M12 19.2v2M2.8 12h2M19.2 12h2M5.5 5.5l1.4 1.4M17.1 17.1l1.4 1.4M5.5 18.5l1.4-1.4M17.1 6.9l1.4-1.4" /></>
        : <path d="M20.2 14.2A8.3 8.3 0 0 1 9.8 3.8a8.3 8.3 0 1 0 10.4 10.4z" />}
    </svg>
  );
}

/** Bouton rond de l'en-tête. */
export function ThemeToggle1812({ className = "" }: { className?: string }) {
  const { dark, label, toggle } = useTheme1812();
  return (
    <button type="button" onClick={toggle} aria-label={label} title={label} data-theme-toggle=""
      className={`grid h-11 w-11 shrink-0 place-items-center rounded-full text-[#2b1712] transition motion-reduce:transition-none hover:bg-[#fff1e6] ${className}`}>
      <Sky dark={dark} />
    </button>
  );
}

/** Ligne du tiroir (téléphone), avec le texte. */
export function ThemeRow1812() {
  const { dark, label, toggle } = useTheme1812();
  return (
    <button type="button" onClick={toggle} data-theme-toggle=""
      className="flex min-h-[48px] w-full items-center gap-3 rounded-[16px] px-2.5 text-left text-[15px] font-bold text-[#2b1712] hover:bg-[#fff1e6]">
      <span className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full bg-[#ffeadc] text-[#a82e06]"><Sky dark={dark} /></span>
      {label}
    </button>
  );
}

/** Une fois par page (RootShell) : convertit les couleurs en ligne restantes, seulement en mode sombre. */
export function DarkInline1812() {
  const { dark } = useTheme1812();
  useEffect(() => {
    if (!dark) return;
    let stop: (() => void) | undefined;
    let alive = true;
    import("@/lib/darkInline1812").then((m) => {
      if (!alive) return;
      m.startDarkInline1812();
      stop = m.stopDarkInline1812;
    });
    return () => { alive = false; stop?.(); };
  }, [dark]);
  return null;
}
