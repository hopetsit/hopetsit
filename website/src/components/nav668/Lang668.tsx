"use client";

// 18/12/2026 (NAV, refonte 668) — choix de la langue : menu déroulant (≥ 768 px) et grille du tiroir (téléphone).
// Même mécanique que l'ancien LangSwitcher (LanguageProvider.setLang) : la langue change SANS navigation, donc la route
// et ses paramètres (?…, #…) restent tels quels ; le choix est mémorisé et envoyé au compte connecté par le provider.
import { useT } from "@/lib/i18n/LanguageProvider";
import { LANGUAGES, type Lang } from "@/lib/i18n/langs";
import { n668 } from "@/lib/i18n/nav668";
import { Chevron668, Dropdown668 } from "./Disclosure668";
import { POP_668 } from "./Parts668";

function Check() {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true" className="shrink-0">
      <path d="M3 8.5l3 3 7-7" stroke="currentColor" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function LangMenu668() {
  const { lang, setLang } = useT();
  const current = LANGUAGES.find((l) => l.code === lang) ?? LANGUAGES[0];
  return (
    <Dropdown668
      id="nav668-lang"
      testId="lang"
      align="right"
      ariaLabel={`${n668(lang, "nav.language")} : ${current.label}`}
      triggerClass={(open) =>
        `inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-full bg-white px-3 text-[14px] font-extrabold text-[#2b1712] ring-1 transition motion-reduce:transition-none ${
          open ? "ring-[#fd9a66]" : "ring-[#ffd9c2] hover:ring-[#fd9a66]"
        }`
      }
      trigger={(open) => (
        <>
          <span aria-hidden="true" className="text-[17px] leading-none">{current.flag}</span>
          <span>{current.code.toUpperCase()}</span>
          <Chevron668 open={open} />
        </>
      )}
      panelClass={`${POP_668} w-56`}
    >
      {(close) => (
        <ul className="flex flex-col gap-0.5" aria-label={n668(lang, "nav.language")}>
          {LANGUAGES.map((l) => {
            const active = l.code === lang;
            return (
              <li key={l.code}>
                <button
                  type="button"
                  lang={l.code}
                  aria-current={active ? "true" : undefined}
                  data-nav668-lang={l.code}
                  onClick={() => {
                    close();
                    if (l.code !== lang) setLang(l.code as Lang);
                    document.getElementById("nav668-lang-btn")?.focus({ preventScroll: true });
                  }}
                  className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-[14px] px-3 text-left text-[15px] transition-colors motion-reduce:transition-none ${
                    active ? "bg-[#ffeadc] font-extrabold text-[#a82e06]" : "font-semibold text-[#2b1712] hover:bg-[#fff1e6] focus-visible:bg-[#fff1e6]"
                  }`}
                >
                  <span aria-hidden="true" className="text-[17px] leading-none">{l.flag}</span>
                  <span className="flex-1">{l.label}</span>
                  {active && <Check />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Dropdown668>
  );
}

/** Grille des 9 langues dans le tiroir du téléphone. */
export function LangGrid668() {
  const { lang, setLang } = useT();
  return (
    <div role="group" aria-label={n668(lang, "nav.language")} className="grid grid-cols-3 gap-1.5">
      {LANGUAGES.map((l) => {
        const active = l.code === lang;
        return (
          <button
            key={l.code}
            type="button"
            lang={l.code}
            aria-pressed={active}
            data-nav668-lang={l.code}
            onClick={() => { if (!active) setLang(l.code as Lang); }}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-[14px] px-1.5 text-[13.5px] ring-1 transition-colors motion-reduce:transition-none ${
              active ? "bg-[#ffeadc] font-extrabold text-[#a82e06] ring-[#fd9a66]" : "bg-white font-bold text-[#2b1712] ring-[#ffe1cc] hover:bg-[#fff1e6]"
            }`}
          >
            <span aria-hidden="true" className="text-[16px] leading-none">{l.flag}</span>
            <span className="truncate">{l.label}</span>
          </button>
        );
      })}
    </div>
  );
}
