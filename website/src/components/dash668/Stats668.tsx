"use client";

// 18/12/2026 (DASH, refonte « 668 », maquette 02) — les trois indicateurs cliquables : vrais nombres (pluriels de la
// langue), chacun ouvre la liste existante filtrée (model668.stats668). Nombre illisible (serveur en panne) : on écrit
// le nom de la liste sans chiffre, jamais un « 0 » inventé. Aucun hook ici.
import Link from "@/components/SiteLink";
import { AppIcon } from "@/components/AppIcon";
import { trackSiteEvent } from "@/components/SiteAnalytics";
import type { AuthRole } from "@/lib/api";
import type { Lang } from "@/lib/i18n/langs";
import { w668, w668n } from "@/lib/i18n/web668";
import { d668, d668n } from "@/lib/i18n/dash668";
import { ROLE668, type Stat668 } from "./model668";

const INK = "#2b1712";

export function statText668(s: Stat668, role: AuthRole, lang: Lang): string {
  const n = s.count;
  switch (s.key) {
    case "requests": return n == null ? w668(lang, "dash.requests") : w668n(lang, "count.requests", n);
    case "applications": return n == null ? w668(lang, "dash.applications") : d668n(lang, "count.apps", n);
    case "upcoming":
      if (n == null) return w668(lang, "dash.bookings");
      return role === "owner" ? w668n(lang, "count.bookings", n) : d668n(lang, role === "walker" ? "count.walks" : "count.sits", n);
    default: return n == null ? w668(lang, "dash.messages") : w668n(lang, "count.messages", n);
  }
}

export function Stats668({ role, lang, stats, loading }: { role: AuthRole; lang: Lang; stats: Stat668[]; loading: boolean }) {
  const R = ROLE668[role];
  if (loading) {
    return (
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3" role="status" aria-busy="true" aria-label={w668(lang, "common.loading")} data-dash668-stats="loading">
        {[0, 1, 2].map((i) => <div key={i} className="h-[84px] rounded-[22px] motion-safe:animate-pulse md:h-[104px]" style={{ background: R.tint }} />)}
      </div>
    );
  }
  return (
    <nav aria-label={d668(lang, "stats_aria")} className="mt-4" data-dash668-stats="ready">
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {stats.map((s) => {
          const pink = s.key === "messages";
          const tile = pink ? { bg: "#ffe4ec", fg: "#c21a55" } : { bg: R.tint, fg: R.action };
          const text = statText668(s, role, lang);
          // « 1 demande en cours » : le nombre en grand, le reste dessous (les langues qui placent le nombre à la fin gardent leur ordre).
          const m = s.count != null ? /^(\d+)\s+(.+)$/.exec(text) : null;
          return (
            <li key={s.key} className="min-w-0">
              <Link
                href={s.href}
                aria-label={text}
                onClick={() => trackSiteEvent("cta_click", { label: `dash668_stat_${s.key}` })}
                className="group relative flex h-full min-h-[84px] items-center gap-3 rounded-[22px] bg-white p-3 pr-4 transition hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 sm:flex-col sm:items-start sm:pr-10 xl:min-h-[104px] xl:flex-row xl:items-center xl:gap-4 xl:p-4 xl:pr-4"
                style={{ boxShadow: "0 10px 28px -18px rgba(124,47,12,.32)", outlineColor: R.action }}
                data-dash668-stat={s.key}
                data-dash668-count={s.count == null ? "" : String(s.count)}
              >
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[16px] xl:h-[60px] xl:w-[60px] xl:rounded-[18px]" style={{ background: tile.bg }}>
                  <AppIcon name={s.icon} size={24} color={tile.fg} />
                </span>
                <span className="min-w-0 flex-1 font-display text-[16.5px] font-bold leading-tight [hyphens:auto] md:text-[17.5px] xl:text-[19px]" style={{ color: INK }} lang={lang}>
                  {m ? (<span className="block"><span className="text-[1.18em]" style={{ color: tile.fg }}>{m[1]}</span> {m[2]}</span>) : <span className="block">{text}</span>}
                </span>
                <AppIcon name="arrow-right" size={18} color={R.action} className="transition group-hover:translate-x-0.5 sm:absolute sm:right-3.5 sm:top-4 xl:static" />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
