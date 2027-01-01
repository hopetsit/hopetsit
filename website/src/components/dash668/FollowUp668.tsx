"use client";

// 18/12/2026 (DASH, refonte « 668 », maquette 02) — « À suivre » : d'abord les actions en attente (classement hub664, le
// même que Réservations), puis le prochain rendez-vous, puis les demandes / candidatures encore ouvertes. Chaque carte :
// photo de l'animal si elle existe, service et animal, date dans la langue, ville seulement quand elle est due (la
// demande du propriétaire lui-même, jamais une adresse), statut, UN bouton précis qui OUVRE le parcours existant.
// Jamais le code de remise ici (seulement « Code disponible demain », 672), jamais de paiement / acceptation / annulation lancé depuis la carte.
// États distincts : chargement, erreur avec « Réessayer », vide (l'action utile au rôle), liste.
// ⚠️ Tous les hooks en tête du composant, avant tout retour.
import { useEffect, useRef, useState } from "react";
import Link from "@/components/SiteLink";
import { AppIcon } from "@/components/AppIcon";
import { Tenu677 } from "@/components/Tenu677";
import { SignatureButton } from "@/components/SignatureButton";
import { trackSiteEvent } from "@/components/SiteAnalytics";
import { PetNudge0612, PetThumbs0612, petsOf0612 } from "@/components/Pet0612";
import { StatusPill664, action664, facts664 } from "@/components/Hub664";
import { MyMeetsGate667 } from "@/components/MeetGate667";
import { applicationId, applicationProvider, type ApplicationItem, type AuthRole, type RequestPost } from "@/lib/api";
import { point3110, sortCandidates3110 } from "@/lib/cand3110";
import type { HubItem664 } from "@/lib/hub664";
import { codeOpens664, itemWhen664, status664 } from "@/lib/hubText664";
import { CodeSoon672 } from "@/components/CodeSoon672";
import { ROLE_COLOR } from "@/lib/pawmapLegend";
import { parseReach0512 } from "@/lib/reach0512";
import type { Lang } from "@/lib/i18n/langs";
import { w668, w668n } from "@/lib/i18n/web668";
import { itemTitle668 } from "@/lib/i18n/dash668";
import { dz } from "@/lib/i18n/dash3110";
import { h664 } from "@/lib/i18n/hub664";
import { upper677 } from "@/lib/care677";
import { pet677 } from "@/lib/pet677";
import { l0512 } from "@/lib/i18n/leo0512";
import { city668, link668, ROLE668 } from "./model668";
import { primary668 } from "./Hello668";

const INK = "#2b1712";
const INK2 = "#704136";
const SHADOW = "0 10px 28px -18px rgba(124,47,12,.32)";

function Face({ a }: { a: ApplicationItem }) {
  const { role, who } = applicationProvider(a);
  const name = who?.name || "";
  const ini = name.split(/\s+/).map((w) => w[0] || "").slice(0, 2).join("").toUpperCase() || "·";
  const ring = ROLE_COLOR[role];
  return who?.avatar ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={who.avatar} alt="" width={44} height={44} loading="lazy" className="h-11 w-11 shrink-0 rounded-full object-cover" style={{ boxShadow: `0 0 0 2.5px #fff, 0 0 0 4px ${ring}` }} />
  ) : (
    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-[13px] font-bold text-white" style={{ background: ring, boxShadow: "0 0 0 2.5px #fff" }}>{ini}</span>
  );
}

/** « 12 personnes prévenues · 2 candidats » — chiffres du serveur (reach0512), seulement pour une demande. */
function Reach({ post, lang }: { post: RequestPost; lang: Lang }) {
  const r = parseReach0512(post);
  if (!r) return null;
  const text = r.notified === 0 && r.candidates === 0
    ? l0512(lang, "reach_none")
    : r.notified === 0
      ? (r.candidates === 1 ? l0512(lang, "reach_cands_one") : l0512(lang, "reach_cands_many", { n: r.candidates }))
      : l0512(lang, "reach_line", {
          notified: r.notified === 1 ? l0512(lang, "reach_notified_one") : l0512(lang, "reach_notified_many", { n: r.notified }),
          cands: r.candidates === 0 ? l0512(lang, "reach_cands_zero") : r.candidates === 1 ? l0512(lang, "reach_cands_one") : l0512(lang, "reach_cands_many", { n: r.candidates }),
        });
  return (
    <p className="mt-2 flex items-start gap-1.5 text-[13.5px] font-semibold leading-snug" style={{ color: INK2 }} data-dash668-reach={`${r.notified}/${r.candidates}`}>
      <AppIcon name="people" size={15} color="#c33110" className="mt-[2px]" /><span className="min-w-0">{text}</span>
    </p>
  );
}

export function FollowCard668({ item, role, lang, posts, now, nudgeOk = true }: { item: HubItem664; role: AuthRole; lang: Lang; posts: RequestPost[]; now: Date; nudgeOk?: boolean }) {
  const isOwner = role === "owner";
  const f = facts664(item, role, lang);
  const st = status664(item, { isOwner, lang, now, name: f.name, pet: f.pet, walk: f.walk });
  const sorted = item.situation === "chooseCandidate" ? sortCandidates3110(item.apps, point3110(item.post?.location || null)) : [];
  const L = link668(item, sorted[0] ? applicationId(sorted[0]) : undefined);
  const label = L.kind === "candidates"
    ? w668n(lang, "count.view", L.count || item.apps.length)
    : L.kind === "action" ? action664(item, role, lang, f.pet).label
      : item.view === "rdv" ? w668(lang, "dash.details") : h664(lang, "details");
  const when = itemWhen664(item, { now, lang });
  const city = city668(item, role, posts);
  // 677 — « Garde de Rex · chez le gardien » : le lieu APRÈS l'animal, jamais « Garde · chez le gardien de Rex ».
  const title = [itemTitle668(lang, f.care, f.pet) || f.petName || upper677(pet677(lang, isOwner)), f.where].filter(Boolean).join(" · ");
  const pets = f.pets;
  const nudge = nudgeOk && isOwner && item.kind === "post" && item.post ? petsOf0612(item.post).pets.slice(0, 1) : [];
  const faces = sorted.length > 0 ? (
    <span className="flex -space-x-2.5 pr-1" aria-hidden="true" data-dash668-faces={sorted.length}>
      {sorted.slice(0, 3).map((a) => <Face key={applicationId(a)} a={a} />)}
    </span>
  ) : null;
  // 672 — « Code disponible demain dès 9 h » en tête de la carte (comme l'accueil de l'app). Jamais le code lui-même.
  const opens672 = item.situation === "confirmed" && item.booking && item.view !== "history" ? codeOpens664(item.booking, { now, lang }) : "";
  return (
    <li className="rounded-[24px] bg-white p-3 sm:p-4" style={{ boxShadow: SHADOW }} data-dash668-item={item.key} data-dash668-situation={item.situation}>
      {opens672 && <CodeSoon672 text={opens672} role={role} lang={lang} compact className="mb-3" />}
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-3 sm:gap-x-4 lg:grid-cols-[auto_minmax(0,1fr)_auto_auto]">
        <PetThumbs0612 pets={pets.pets} species={pets.species} count={pets.count} tone={role} size={64} />
        <div className="min-w-0">
          <p className="break-words font-display text-[17.5px] font-bold leading-snug md:text-[19px]" style={{ color: INK }} data-dash668-title=""><Tenu677 text={title} /></p>
          {(when || city) && (
            <p className="mt-0.5 text-[14.5px] font-semibold leading-snug" style={{ color: INK2 }} data-dash668-when="">
              <Tenu677 text={[when, city].filter(Boolean).join(" · ")} />
            </p>
          )}
          <div className="mt-2 flex min-w-0 flex-wrap items-center gap-2">
            <StatusPill664 tone={st.tone} text={st.text} />
            {faces && <span className="lg:hidden">{faces}</span>}
          </div>
        </div>
        {faces ? <span className="hidden lg:block">{faces}</span> : <span className="hidden lg:block" aria-hidden="true" />}
        <div className="col-span-2 lg:col-span-1 lg:min-w-[220px] lg:max-w-[300px]">
          <SignatureButton
            tone={role}
            kind={L.primary ? "primary" : "secondary"}
            icon={L.kind === "candidates" ? "people" : "arrow-right"}
            label={label}
            href={L.href}
            onClick={() => trackSiteEvent("cta_click", { label: `dash668_suivre_${L.kind}` })}
            className="w-full"
          />
        </div>
      </div>
      {item.kind === "post" && item.post && <Reach post={item.post} lang={lang} />}
      {nudge.map((p) => <PetNudge0612 key={p.id} pet={p} />)}
      {/* Rien ici ne montre le code de remise : il ne s'ouvre que dans la fiche, le jour venu. */}
    </li>
  );
}

export type FollowState668 = "loading" | "error" | "ready";

export function FollowUp668({ role, lang, state, items, posts, now, onRetry, profileTodo }: {
  role: AuthRole; lang: Lang; state: FollowState668; items: HubItem664[]; posts: RequestPost[]; now: Date; onRetry: () => void; profileTodo: boolean;
}) {
  const meetBox = useRef<HTMLDivElement | null>(null);
  const [meetShown, setMeetShown] = useState(false);
  useEffect(() => {
    const el = meetBox.current;
    if (!el) return;
    const read = () => setMeetShown(!!el.querySelector("[data-mes-rencontres-667]"));
    read();
    const mo = new MutationObserver(read);
    mo.observe(el, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, []);
  const R = ROLE668[role];
  const go = primary668(role, lang);
  const shown = items.slice(0, 5);
  // « Complète la fiche de Rex » : une seule fois par animal dans la liste (pas à chaque demande).
  const nudgeFor = (i: HubItem664, k: number) => {
    const ids = i.kind === "post" && i.post ? petsOf0612(i.post).pets.map((p) => p.id) : [];
    if (!ids.length) return false;
    return !shown.slice(0, k).some((o) => o.kind === "post" && o.post && petsOf0612(o.post).pets.some((p) => ids.includes(p.id)));
  };
  return (
    <section className="mt-7" aria-labelledby="dash668-next" data-dash668-follow={state}>
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <h2 id="dash668-next" className="font-display text-[24px] font-bold leading-tight tracking-[-0.02em] md:text-[30px]" style={{ color: INK }}>{w668(lang, "dash.next")}</h2>
        <Link href="/bookings" className="inline-flex min-h-[44px] items-center gap-1.5 text-[15.5px] font-bold underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2" style={{ color: R.action, outlineColor: R.action }} data-dash668-all="">
          {w668(lang, "dash.all")}<AppIcon name="arrow-right" size={17} color={R.action} />
        </Link>
      </div>
      {/* Rencontre gratuite à venir, à confirmer ou à suivre (rien si le serveur l'a éteinte). */}
      <div ref={meetBox} className="[&>section]:mt-3"><MyMeetsGate667 lang={lang} /></div>
      {state === "loading" && (
        <div className="mt-3 space-y-3" role="status" aria-busy="true" aria-label={w668(lang, "common.loading")} data-dash668-follow-loading="">
          {[0, 1].map((i) => <div key={i} className="h-[112px] rounded-[24px] motion-safe:animate-pulse" style={{ background: R.tint }} />)}
        </div>
      )}
      {state === "error" && (
        <div className="mt-3 flex flex-col gap-3 rounded-[24px] p-4 sm:flex-row sm:items-center" style={{ background: "#ffe0dc" }} role="alert" data-dash668-follow-error="">
          <p className="min-w-0 flex-1 text-[15.5px] font-bold" style={{ color: "#8e1717" }}>{w668(lang, "error.load")}</p>
          <button type="button" onClick={onRetry} className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-white px-6 text-[15.5px] font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2" style={{ color: "#8e1717", outlineColor: "#8e1717" }} data-dash668-retry="">
            {w668(lang, "common.retry")}
          </button>
        </div>
      )}
      {state === "ready" && shown.length > 0 && (
        <ul className="mt-3 space-y-3" data-dash668-list={shown.length}>
          {shown.map((i, k) => <FollowCard668 key={i.key} item={i} role={role} lang={lang} posts={posts} now={now} nudgeOk={nudgeFor(i, k)} />)}
        </ul>
      )}
      {state === "ready" && shown.length === 0 && !meetShown && (
        <div className="mt-3 flex flex-col items-center gap-3 rounded-[24px] bg-white p-5 text-center sm:flex-row sm:text-left" style={{ boxShadow: SHADOW }} data-dash668-empty={role}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={R.rex} alt="" aria-hidden="true" width={88} height={88} loading="lazy" className="h-[88px] w-[88px] shrink-0 object-contain" />
          <p className="min-w-0 flex-1 font-display text-[18px] font-bold leading-snug" style={{ color: INK }}>{w668(lang, "dash.empty")}</p>
          <div className="w-full sm:w-auto sm:min-w-[240px]">
            <SignatureButton tone={role} icon={role === "owner" ? "megaphone" : "search"} label={go.label} href={go.href} className="w-full" />
          </div>
        </div>
      )}
      {state === "ready" && profileTodo && (
        <Link href="/profile" className="mt-3 flex min-h-[64px] items-center gap-3 rounded-[24px] bg-white p-3 pr-4 transition hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2" style={{ boxShadow: SHADOW, outlineColor: R.action }} data-dash668-profile-todo="">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[14px]" style={{ background: R.tint }}><AppIcon name="profile" size={21} color={R.action} /></span>
          <span className="min-w-0 flex-1">
            <span className="block font-display text-[16px] font-bold leading-snug" style={{ color: INK }}>{dz(lang, "todo_profile")}</span>
            <span className="block text-[14px] leading-snug" style={{ color: INK2 }}>{dz(lang, "todo_profile_sub")}</span>
          </span>
          <AppIcon name="arrow-right" size={18} color={R.action} />
        </Link>
      )}
    </section>
  );
}
