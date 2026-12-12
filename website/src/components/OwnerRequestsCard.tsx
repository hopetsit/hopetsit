"use client";

// 25/09/2026 (PawMap 586, point 9) — « Demandes en cours » d'un PROPRIÉTAIRE,
// vues par un gardien / promeneur connecté (fiche de la carte et /p/owner/:id).
// Service, dates, animal, budget, distance ou ville — jamais l'adresse. Bouton
// signature à la couleur du rôle du VISITEUR : « Proposer mes services » en un
// clic (même contrat que l'app). Rien à afficher → `onEmpty` (la fiche montre
// alors « Message »).
import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n/LanguageProvider";
import { ApiError, getOwnerActiveRequests, getStoredUser, myBasePrice, proposeMyServices, type OwnerActiveRequest } from "@/lib/api";
import { AppIcon } from "@/components/AppIcon";
import { d620 } from "@/lib/i18n/dates620";
import { dateModeOf620 } from "@/lib/services620";
import { hourSlot663, slotNoBreak663, w663 } from "@/lib/slot663";
import { tooFarProvider663 } from "@/lib/i18n/site663";

const GRAD = { sitter: "linear-gradient(90deg,#2F6FD6,#1E4FB0)", walker: "linear-gradient(90deg,#2FAE4E,#15803D)" } as const;
const DARK = { sitter: "#1E4FB0", walker: "#15803D" } as const;
type St = "idle" | "busy" | "sent" | "sent_rate" | "already" | "accepted" | "rejected" | "error" | "noprice";
// 2511b — page des tarifs du site (grille « Mes tarifs » du tableau de bord).
const RATES_HREF = "/dashboard#rates-620";
// 2511b — garde à la journée ou à la nuit (ni visite à domicile, ni balade) : le serveur accepte un gardien sans
// prix par jour et crée sa candidature en « tarif à venir ».
const isDaySitting = (p: OwnerActiveRequest) => { const s = p.serviceTypes[0] || "house_sitting"; return s !== "home_visit" && s !== "dog_walking"; };

function stateFrom(s?: string | null): St {
  return s === "pending" ? "already" : s === "accepted" ? "accepted" : s === "rejected" ? "rejected" : "idle";
}

// 3011 (ZOE, cas Nisus) — `postId` : n'afficher QUE cette demande (fil « Annonces » /posts, une carte par demande).
export function onlyThisRequest3011<T extends { id: string }>(list: T[], postId?: string): T[] {
  return postId ? list.filter((p) => String(p.id) === String(postId)) : list;
}

export function OwnerRequestsCard({ ownerId, from, onLoaded, postId }: { ownerId: string; from?: { lat: number; lng: number } | null; onLoaded?: (count: number) => void; postId?: string }) {
  const { t, lang } = useT();
  const [role, setRole] = useState<"sitter" | "walker" | null>(null);
  const [posts, setPosts] = useState<OwnerActiveRequest[] | null>(null);
  const [st, setSt] = useState<Record<string, St>>({});
  const [why, setWhy] = useState<Record<string, string>>({}); // 2511b — phrase du serveur (déjà dans la langue du compte) quand il refuse

  useEffect(() => {
    const u = getStoredUser();
    const r = u && (u.role === "sitter" || u.role === "walker") ? u.role : null;
    setRole(r);
    if (!r) { setPosts([]); onLoaded?.(0); return; }
    let alive = true;
    getOwnerActiveRequests(ownerId, from).then(({ posts: all }) => {
      if (!alive) return;
      const list = onlyThisRequest3011(all, postId);
      setPosts(list);
      setSt(Object.fromEntries(list.map((p) => [p.id, stateFrom(p.myApplication)])));
      onLoaded?.(list.length);
    });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ownerId, postId]);

  if (!role || !posts || posts.length === 0) return null;

  const svc = (s: string) => (s === "home_visit" ? d620(lang, "svc_home_visit") : t(s === "dog_walking" ? "posts_svc_dog_walking" : s === "day_care" ? "posts_svc_day_care" : "posts_svc_house_sitting"));
  const day = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString(lang, { day: "numeric", month: "short" }) : "");
  const money = (v: number, c?: string) => { try { return new Intl.NumberFormat(lang, { style: "currency", currency: c || "EUR", maximumFractionDigits: 0 }).format(v); } catch { return `${v} ${c || "€"}`; } };

  async function offer(p: OwnerActiveRequest) {
    const u = getStoredUser();
    if (!u || !role) return;
    setSt((m) => ({ ...m, [p.id]: "busy" }));
    const base = await myBasePrice(role, u.id);
    // 2511b (BOB, constat de ZOE) — un gardien sans tarif n'est plus arrêté ici sur une garde à la journée ou à la
    // nuit : le serveur décide (candidature en « tarif à venir »). Visites, balades, promeneurs : inchangé.
    // 661 — demande au prix FIXÉ par le propriétaire (dates posées) : le serveur ne demande plus de tarif
    // (applicationController, ownerFixed661) ; le site ne doit plus répondre « ajoute tes tarifs ».
    const fixed661 = p.ownerPriceFixed === true && dateModeOf620(p) !== "tbd";
    if (base <= 0 && !fixed661 && !(role === "sitter" && isDaySitting(p))) { setSt((m) => ({ ...m, [p.id]: "noprice" })); return; }
    try {
      const r = await proposeMyServices(p, role, Math.max(0, base));
      setSt((m) => ({ ...m, [p.id]: r }));
    } catch (e) {
      const msg = e instanceof Error ? e.message.toLowerCase() : "";
      // Refus « il manque un tarif » (400) : le serveur l'explique dans la langue du compte → on l'affiche tel quel.
      // 663 (essai de Daniel du 12/12 : « Erreur » trois fois de suite sur une demande à 150 km) — refus « trop
      // loin » (403 TOO_FAR) : la distance et la limite que le serveur vient de donner, mêmes mots que l'app.
      const det = e instanceof ApiError && e.details && typeof e.details === "object" ? (e.details as Record<string, unknown>) : {};
      const far = det.code === "TOO_FAR" ? tooFarProvider663(lang, det, w663) : "";
      const told = far || (e instanceof ApiError && e.status === 400 && e.message && !/^request failed/i.test(e.message) ? e.message : "");
      setWhy((m) => ({ ...m, [p.id]: told }));
      setSt((m) => ({ ...m, [p.id]: msg.includes("already") || msg.includes("duplicate") ? "already" : "error" }));
    }
  }

  return (
    <section className="rounded-2xl bg-[#FFF3EE] p-3 ring-1 ring-[#F6D9CF]" aria-label={t("m586_req_title")}>
      <h3 className="flex items-center gap-1.5 text-[13px] font-bold text-[#9E1F0B]">
        <AppIcon name="megaphone" size={15} color="#C92A12" />{t("m586_req_title")}
        <span className="rounded-full bg-white px-1.5 text-[11px] text-[#9E1F0B]">{posts.length}</span>
      </h3>
      <ul className="mt-2 space-y-2">
        {posts.map((p) => {
          const s = st[p.id] || "idle";
          // 620 — « Dates à prévoir » / « Période approximative » selon le mode de dates.
          const mode = dateModeOf620(p as { dateMode?: string | null; startDate?: string | null; endDate?: string | null });
          const range = [day(p.startDate), day(p.endDate)].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(" → ");
          // 663 — demande d'un jour avec une heure : le créneau exact, comme dans l'app (« Demain, dimanche 13
          // décembre · 10 h 30–11 h 30 · 1 h »), calculé à partir de l'instant réel.
          const slot = slotNoBreak663(hourSlot663(p, { now: new Date(), lang }));
          const dates = slot || (mode === "tbd" ? d620(lang, "card_tbd") : mode === "approx" && range ? `${d620(lang, "card_approx")} · ${range}` : range);
          const where = p.distanceKm ? t("m586_km").replace("{km}", String(p.distanceKm)) : p.city || "";
          const done = s === "sent" || s === "sent_rate" || s === "already" || s === "accepted";
          return (
            <li key={p.id} className="rounded-xl bg-white p-2.5">
              <p className="text-[13px] font-bold text-[#231715]">{p.serviceTypes.map(svc).join(" · ") || svc(role === "walker" ? "dog_walking" : "house_sitting")}</p>
              <p className="mt-0.5 text-[12px] leading-snug text-[#6E4F48]">
                {[dates, p.pets.map((x) => x.name).filter(Boolean).join(", "), where].filter(Boolean).join(" · ")}
              </p>
              {(p.budget ?? 0) > 0 && <p className="mt-0.5 text-[12px] font-bold text-[#9E1F0B]">{t(p.ownerPriceFixed ? "b661_price_fixed" : "m586_req_budget")} : {money(p.budget!, p.budgetCurrency || p.currency)}</p>}
              {done || s === "rejected" ? (
                <p className="mt-2 flex min-h-[40px] items-center justify-center gap-1.5 rounded-[14px] px-3 text-center text-[13px] font-bold" style={s === "rejected" ? { background: "#FBE9E5", color: "#9E1F0B" } : { background: role === "walker" ? "#E8F8EE" : "#EAF1FE", color: DARK[role] }}>
                  {s !== "rejected" && <AppIcon name="check" size={15} color={DARK[role]} />}
                  {t(s === "sent" || s === "sent_rate" ? "m586_req_sent" : s === "already" ? "m586_req_already" : s === "accepted" ? "m586_req_accepted" : "m586_req_rejected")}
                </p>
              ) : (
                <button
                  type="button"
                  onClick={() => void offer(p)}
                  disabled={s === "busy"}
                  className="relative mt-2 flex min-h-[46px] w-full items-center justify-center gap-2 overflow-hidden rounded-[16px] px-3 text-center text-[14px] font-bold leading-tight text-white transition active:scale-[0.97]"
                  style={{ background: GRAD[role] }}
                >
                  <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-white/15" />
                  <span className="relative grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white"><AppIcon name={role === "walker" ? "walker" : "home"} size={15} color={DARK[role]} /></span>
                  <span className="relative">{s === "busy" ? "…" : t("m586_req_offer")}</span>
                </button>
              )}
              {s === "sent_rate" && (
                <p className="mt-1.5 text-[12px] font-bold leading-snug" style={{ color: DARK[role] }} data-testid="req-sent-rate-2511">
                  {t("m586_req_sent_rate")}{" "}
                  <a href={RATES_HREF} className="underline underline-offset-2">{t("m586_req_sent_rate_link")}</a>
                </p>
              )}
              {s === "noprice" && <p className="mt-1.5 text-[12px] font-bold text-[#9A3412]">{t("m586_req_no_price")}</p>}
              {s === "error" && <p className="mt-1.5 text-[12px] font-bold text-[#B42318]" role="alert" data-testid="req-error-663">{why[p.id] || t("m586_req_error")}</p>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default OwnerRequestsCard;
