"use client";

// 18/12/2026 (DASH, refonte « 668 », maquettes 02 et 03) — le bandeau du rôle : « Bonjour Camille » (prénom réel, sinon la
// salutation générique localisée), le badge du rôle, « En direct » SEULEMENT si la connexion temps réel est établie,
// la phrase du rôle et UNE action principale. Rex à droite (rex-heart / rex-house / rex-leash), décoratif (alt="").
// Remplace l'ancien grand bloc orange : il n'y en a plus qu'un. Aucun hook ici.
import Link from "@/components/SiteLink";
import { AppIcon } from "@/components/AppIcon";
import { trackSiteEvent } from "@/components/SiteAnalytics";
import type { AuthRole } from "@/lib/api";
import type { Lang } from "@/lib/i18n/langs";
import { w668 } from "@/lib/i18n/web668";
import { d668 } from "@/lib/i18n/dash668";
import { ROLE668 } from "./model668";

/** Action principale du rôle : vers les pages existantes (publication, demandes près de chez moi). */
export function primary668(role: AuthRole, lang: Lang): { href: string; label: string } {
  if (role === "owner") return { href: "/posts/create", label: w668(lang, "form.publish") };
  return { href: "/posts", label: w668(lang, role === "walker" ? "dash.walks" : "dash.jobs") };
}

export function Hello668({ role, lang, firstName, live }: { role: AuthRole; lang: Lang; firstName: string; live: boolean }) {
  const R = ROLE668[role];
  const title = firstName ? w668(lang, "dash.hello", { firstName }) : d668(lang, "hello_anon");
  const go = primary668(role, lang);
  const sub = w668(lang, role === "owner" ? "dash.owner" : role === "walker" ? "dash.walker" : "dash.sitter");
  return (
    <section className="relative isolate overflow-hidden rounded-[28px] text-white md:rounded-[32px]" style={{ background: R.grad }} aria-labelledby="dash668-hello" data-dash668-hello={role}>
      {/* Halo clair derrière Rex (ordinateur seulement : aucun texte ne passe dessus). */}
      <span aria-hidden="true" className="pointer-events-none absolute bottom-[-60px] right-[-26px] -z-10 hidden h-[320px] w-[320px] rounded-full md:block" style={{ background: `radial-gradient(circle, ${R.glow} 0%, ${R.glow}00 60%)` }} />
      {/* Patte décorative, très pâle, derrière Rex. */}
      <svg aria-hidden="true" viewBox="0 0 24 24" className="pointer-events-none absolute -right-6 -top-8 -z-10 h-[190px] w-[190px] rotate-[18deg] opacity-[0.16] md:right-[150px] md:top-auto md:bottom-[-30px] md:h-[230px] md:w-[230px]">
        <path fill="#fff" d="M12 12.6c-2.6 0-4.8 2-4.8 4.1 0 1.3 1 2.3 2.3 2.3.9 0 1.6-.4 2.5-.4s1.6.4 2.5.4c1.3 0 2.3-1 2.3-2.3 0-2.1-2.2-4.1-4.8-4.1zM6.2 8.4a1.8 2.3 0 1 0 0 4.6 1.8 2.3 0 1 0 0-4.6zM17.8 8.4a1.8 2.3 0 1 0 0 4.6 1.8 2.3 0 1 0 0-4.6zM9.6 4.8a1.8 2.4 0 1 0 0 4.8 1.8 2.4 0 1 0 0-4.8zM14.4 4.8a1.8 2.4 0 1 0 0 4.8 1.8 2.4 0 1 0 0-4.8z" />
      </svg>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={R.rex} alt="" aria-hidden="true" width={384} height={384} decoding="async" draggable={false}
        className="pointer-events-none absolute right-1 top-2 h-[92px] w-[92px] select-none object-contain sm:right-3 sm:h-[120px] sm:w-[120px] md:bottom-0 md:right-6 md:top-auto md:h-[200px] md:w-[200px] lg:h-[220px] lg:w-[220px]" />
      <div className="relative p-5 sm:p-6 md:py-8 md:pl-9 md:pr-[250px] lg:pr-[270px]">
        <div className="flex min-h-[84px] flex-wrap content-start items-center gap-x-3 gap-y-2 pr-[92px] sm:min-h-[108px] sm:pr-[124px] md:min-h-0 md:pr-0">
          <h1 id="dash668-hello" tabIndex={-1} className="min-w-0 break-words outline-none font-display text-[27px] font-bold leading-[1.12] tracking-[-0.02em] sm:text-[32px] md:text-[42px]" data-dash668-hello-name={firstName ? "prenom" : "generique"}>
            {title}
          </h1>
          <span className="inline-flex min-h-[30px] items-center gap-1.5 whitespace-nowrap rounded-full bg-white px-3 text-[13.5px] font-bold" style={{ color: R.deep }} data-dash668-role-badge={role}>
            <AppIcon name={R.icon} size={15} color={R.action} />{w668(lang, `role.${role}`)}
          </span>
          {live && (
            <span className="inline-flex min-h-[30px] items-center gap-1.5 whitespace-nowrap rounded-full bg-white px-3 text-[13.5px] font-bold text-[#066230]" title={d668(lang, "live_title")} data-dash668-live="">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#0a9a4a] motion-safe:animate-pulse" aria-hidden="true" />{w668(lang, "dash.live")}
            </span>
          )}
        </div>
        <p className="mt-2 max-w-[38rem] text-[16.5px] font-semibold leading-snug md:mt-3 md:text-[20px]">{sub}</p>
        <Link
          href={go.href}
          onClick={() => trackSiteEvent("cta_click", { label: `dash668_action_${role}` })}
          className="mt-4 inline-flex min-h-[50px] max-w-full items-center justify-center gap-2 rounded-full bg-white px-6 py-2.5 text-center font-display text-[16.5px] font-bold leading-tight shadow-[0_8px_22px_-10px_rgba(43,23,18,.55)] transition hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-white md:mt-5 md:min-h-[56px] md:px-7 md:text-[18px]"
          style={{ color: R.action }}
          data-dash668-primary={role}
        >
          <span className="min-w-0">{go.label}</span><AppIcon name="arrow-right" size={19} color={R.action} className="shrink-0" />
        </Link>
      </div>
    </section>
  );
}
