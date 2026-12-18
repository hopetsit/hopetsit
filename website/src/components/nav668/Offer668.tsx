"use client";

// 18/12/2026 (NAV, refonte 668) — « Proposer mes services » (visiteur) : choix Gardien ou Promeneur, puis l'inscription
// EXISTANTE avec le rôle déjà choisi (/signup?role=sitter|walker, lu par la page d'inscription). Rien n'est créé ici ;
// l'inscription vérifie déjà l'e-mail et propose la connexion si l'adresse a un compte (pas de compte en double).
import Link from "@/components/SiteLink";
import { AppIcon } from "@/components/AppIcon";
import { useT } from "@/lib/i18n/LanguageProvider";
import { n668 } from "@/lib/i18n/nav668";
import { Chevron668, Dropdown668 } from "./Disclosure668";
import { POP_668 } from "./Parts668";
import type { Model668 } from "./model668";

const TONE = {
  sitter: { bg: "#e7efff", ring: "#c9dafd", hover: "hover:bg-[#dbe7ff]", arrow: "#194ac1" },
  walker: { bg: "#e1f8eb", ring: "#bfe9d1", hover: "hover:bg-[#d2f3e1]", arrow: "#056938" },
} as const;

/** Les deux cartes du choix (menu déroulant et tiroir du téléphone). */
export function OfferCards668({ offer, onPick, title = true }: { offer: Model668["offer"]; onPick?: () => void; title?: boolean }) {
  const { lang } = useT();
  return (
    <div className="flex flex-col gap-1.5">
      {title && <p className="px-1.5 pb-0.5 pt-1 font-display text-[15px] font-bold text-[#2b1712]">{n668(lang, "home.join")}</p>}
      {offer.map((o) => {
        const tone = TONE[o.tone];
        return (
          <Link
            key={o.key}
            href={o.href}
            onClick={onPick}
            data-nav668={o.key}
            className={`flex min-h-[64px] items-center gap-3 rounded-[18px] px-3 py-2.5 ring-1 transition-colors motion-reduce:transition-none ${tone.hover}`}
            style={{ background: tone.bg, ["--tw-ring-color" as string]: tone.ring }}
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-white" style={{ background: o.color }} aria-hidden="true">
              <AppIcon name={o.icon} size={21} color="#ffffff" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-display text-[15.5px] font-bold leading-snug text-[#2b1712]">{o.label}</span>
              <span className="mt-0.5 block text-[13px] font-semibold leading-snug text-[#704136]">{o.text}</span>
            </span>
            <AppIcon name="arrow-right" size={18} color={tone.arrow} />
          </Link>
        );
      })}
    </div>
  );
}

export function OfferMenu668({ offer }: { offer: Model668["offer"] }) {
  const { lang } = useT();
  return (
    <Dropdown668
      id="nav668-offer"
      testId="offer"
      align="right"
      triggerClass={(open) =>
        `inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-full px-5 text-[14.5px] font-extrabold text-white shadow-[0_8px_18px_-10px_rgba(195,49,16,0.9)] transition motion-reduce:transition-none ${
          open ? "bg-[#a82e06]" : "bg-[#c33110] hover:bg-[#a82e06]"
        }`
      }
      trigger={(open) => (
        <>
          {n668(lang, "nav.offer")}
          <Chevron668 open={open} />
        </>
      )}
      panelClass={`${POP_668} w-[min(340px,calc(100vw-16px))] p-2.5`}
    >
      {(close) => <OfferCards668 offer={offer} onPick={close} />}
    </Dropdown668>
  );
}
