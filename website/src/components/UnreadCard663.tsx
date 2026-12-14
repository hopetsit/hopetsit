"use client";

// 663 (LEO, 12/12/2026 — lot ACCUEIL de PAM repris sur le site ; carte validée par Daniel le 12/12 : en décembre,
// 50 conversations sur 90 actives portent un message de gardien que le propriétaire n'a jamais lu) —
// « N gardiens t'ont écrit », en haut du tableau de bord. Même carte que l'app (frontend/lib/widgets/
// home_alerts663.dart, MessagesCard663) : pastille « À lire », les visages (3 au plus, cerclés de la couleur de LEUR
// profil), le titre (« Paul t'a écrit » / « 2 gardiens t'ont écrit »), le sous-titre (« Gardien · 2 messages non lus »
// ou les prénoms) et UN bouton à la couleur du profil de la personne qui regarde. Toute la carte est le lien :
// une seule personne → sa conversation ; plusieurs → la liste des messages. Rien à lire → rien n'est affiché.
// Mots de l'app (lib/i18n/app663.ts). Zéro gris : teintes pleines des trois profils.
import { useState } from "react";
import Link from "@/components/SiteLink";
import { AppIcon } from "@/components/AppIcon";
import { trackSiteEvent } from "@/components/SiteAnalytics";
import { w663 } from "@/lib/slot663";
import { firstName663, unreadCardText663, unreadHref663, type UnreadWriter663 } from "@/lib/homeUnread663";

type Role = "owner" | "sitter" | "walker";
const TONE: Record<Role, { main: string; dark: string; pale: string; line: string; grad: string }> = {
  owner: { main: "#CF3A0B", dark: "#A82E06", pale: "#FFEBDE", line: "#FFD7BE", grad: "linear-gradient(135deg,#F5551A,#E53715)" },
  sitter: { main: "#2765F7", dark: "#1A4FC9", pale: "#E6EEFF", line: "#CCDCFF", grad: "linear-gradient(135deg,#2B6AFD,#215DEB)" },
  walker: { main: "#078A3C", dark: "#066230", pale: "#D9F8E6", line: "#A9ECC6", grad: "linear-gradient(135deg,#0A9A45,#078A3C)" },
};

/** Visage d'une personne : sa photo, sinon son initiale, cerclée de la couleur de SON profil. */
function Face({ w, offset }: { w: UnreadWriter663; offset: boolean }) {
  const [broken, setBroken] = useState(false);
  const tone = TONE[w.otherRole];
  const initial = (firstName663(w.name).charAt(0) || "•").toUpperCase();
  return (
    <span
      className={`grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full text-[15px] font-extrabold ${offset ? "-ml-2.5" : ""}`}
      style={{ background: tone.pale, color: tone.dark, boxShadow: `0 0 0 2px ${tone.main}` }}
      aria-hidden
    >
      {w.avatar && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={w.avatar} alt="" className="h-full w-full object-cover" onError={() => setBroken(true)} />
      ) : initial}
    </span>
  );
}

export function UnreadCard663({ lang, role, writers, roleWord }: {
  lang: string;
  /** Profil de la personne qui regarde (couleur de la carte et du bouton). */
  role: Role;
  /** Les personnes non lues, déjà filtrées pour ce profil, la plus récente d'abord. */
  writers: UnreadWriter663[];
  /** « Gardien » / « Promeneur » / « Propriétaire » dans la langue affichée. */
  roleWord: (r: UnreadWriter663["otherRole"]) => string;
}) {
  if (!writers.length) return null;
  const tone = TONE[role];
  const t = unreadCardText663(writers, { tr: (k, v) => w663(lang, k, v), roleWord });
  const href = unreadHref663(writers);
  return (
    <Link
      href={href}
      onClick={() => trackSiteEvent("cta_click", { label: writers.length === 1 ? "dash_non_lu_un_663" : "dash_non_lus_663" })}
      className="mb-4 block rounded-[24px] bg-white p-4 transition hover:-translate-y-px md:p-5"
      style={{ boxShadow: `inset 0 0 0 2px ${tone.main}, 0 10px 24px -18px ${tone.dark}` }}
      data-dash="unread-663"
      data-unread-count={writers.length}
      aria-label={`${t.title}${t.sub ? ` · ${t.sub}` : ""} · ${t.cta}`}
    >
      <span className="flex items-center gap-2.5">
        <span className="inline-flex min-h-[28px] items-center gap-1.5 rounded-full px-2.5 text-[12px] font-extrabold" style={{ background: tone.pale, color: tone.dark }}>
          <AppIcon name="chat" size={14} color={tone.dark} />
          {w663(lang, "acc663_msg_chip")}
        </span>
        <span className="flex items-center pl-0.5">
          {writers.slice(0, 3).map((w, i) => <Face key={w.conversationId} w={w} offset={i > 0} />)}
        </span>
      </span>
      <span className="mt-3 block font-display text-[19px] font-extrabold leading-snug tracking-[-0.01em] text-[#210702] md:text-[21px]" data-unread-title-663="">{t.title}</span>
      {t.sub && <span className="mt-0.5 block text-[14px] font-semibold leading-snug text-[#6A3825]" data-unread-sub-663="">{t.sub}</span>}
      <span className="mt-3.5 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[16px] px-4 text-center text-[15px] font-extrabold leading-tight text-white" style={{ background: tone.grad }} data-unread-cta-663="">
        {t.cta}
        <AppIcon name="arrow-right" size={16} color="#fff" />
      </span>
    </Link>
  );
}

export default UnreadCard663;
