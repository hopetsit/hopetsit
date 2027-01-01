"use client";

// 664 (LEO, 13/12/2026 — cahier de Daniel, §4) — cartes et fiche de « Réservations » (les mêmes 3 vues que l'app).
// Une carte = la date d'abord, l'état, l'animal, le service et l'autre personne, UNE ligne utile, UN bouton.
// La fiche (un seul dossier, ouverte par `?id=`) porte les gestes : payer, répondre, code de remise, retour, avis.
// Textes : lib/hubText664 (app) ; classement : lib/hub664 (testé). Teintes pleines des profils, jamais de gris.
import { help669 } from "@/lib/i18n/help669";
import { conversationWith676 } from "@/lib/pair676";
import { PersonLink676, personHref676 } from "@/components/PersonLink676";
import { SendCode676 } from "@/components/SendCode676";
import { codeStep676, takeCode676 } from "@/lib/sendCode676";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AppIcon, type AppIconName } from "@/components/AppIcon";
import { PriceRows667 } from "@/components/PriceRows667";
import { extraOf667, priceRows667 } from "@/lib/extraPets667";
import { PetHeadText0612, PetThumbs0612, petsOf0612, type PetTone0612 } from "@/components/Pet0612";
import { ServiceConfirmationCard } from "@/components/ServiceConfirmation";
import { Tenu677 } from "@/components/Tenu677";
import { solidDay677 } from "@/lib/fmt667";
import { SignatureButton } from "@/components/SignatureButton";
import { Rex667, rexOf667 } from "@/components/Kit667";
import { trackSiteEvent } from "@/components/SiteAnalytics";
import {
  ApiError, answerPriceOffer0512, askCode669, apiErrorCode, applicationId, applicationProvider, confirmPickup664, getConversations, startConversationWithOwner, startProviderConversation, startService,
  type ApplicationItem, type AuthRole, type Booking,
} from "@/lib/api";
import { point3110, sortCandidates3110 } from "@/lib/cand3110";
import type { HubItem664 } from "@/lib/hub664";
import { amount664, codeOpens664, itemWhen664, money664, nextStep664, say664, status664, type Tone664 } from "@/lib/hubText664";
import { names677, where677, type Place677 } from "@/lib/care677";
import { h664 } from "@/lib/i18n/hub664";
import type { Lang } from "@/lib/i18n/langs";
import { l0512 } from "@/lib/i18n/leo0512";
import { v655 } from "@/lib/i18n/v655";
import { pendingOffer0512 } from "@/lib/providerOffer0512";
import { w663, whenText663 } from "@/lib/slot663";
import { useT } from "@/lib/i18n/LanguageProvider";
import { CodeSoon672 } from "@/components/CodeSoon672";

export const ROLE_TONE_664: Record<AuthRole, { main: string; dark: string; light: string; line: string }> = {
  owner: { main: "#C73210", dark: "#A82E06", light: "#FFE5D6", line: "#FFDFCB" },
  sitter: { main: "#204FC4", dark: "#1A47C2", light: "#E3EDFF", line: "#DCE6FF" },
  walker: { main: "#08753B", dark: "#05652B", light: "#DDF7E7", line: "#CFEBDA" },
};
const PILL: Record<Tone664, { bg: string; fg: string; icon: AppIconName }> = {
  ok: { bg: "#D9F8E6", fg: "#054E27", icon: "check" },
  live: { bg: "#FFE5ED", fg: "#C52259", icon: "paw" },
  todo: { bg: "#FFEAC2", fg: "#6C3800", icon: "bell" },
  wait: { bg: "#E6EEFF", fg: "#1643B0", icon: "clock" },
  bad: { bg: "#FFE2D0", fg: "#902705", icon: "question" },
  closed: { bg: "#FFE1CF", fg: "#572716", icon: "lock" },
};
const INK = "#210702";
const INK2 = "#5F2D1B";

const firstName = (s?: string | null) => String(s || "").trim().split(/\s+/)[0] || "";

/** L'autre personne du dossier, l'animal et le service : lus au même endroit pour la carte et la fiche. */
export function facts664(i: HubItem664, role: AuthRole, lang: Lang) {
  const isOwner = role === "owner";
  const app = i.app || null;
  const other = i.booking?.otherParty?.name
    || (i.booking ? (isOwner ? i.booking.sitterName || i.booking.walkerName : i.booking.ownerName) : "")
    || (app ? (isOwner ? applicationProvider(app).who?.name : (app as ApplicationItem & { owner?: { name?: string } }).owner?.name) : "")
    || "";
  const name = firstName(other) || h664(lang, isOwner ? "unknown_o" : "unknown_p");
  const petSrc = i.booking || i.post || app || {};
  const pets = petsOf0612(petSrc as Parameters<typeof petsOf0612>[0]);
  const pet = pets.pets[0]?.name || app?.petName || "";
  const types = i.booking?.serviceType ? [i.booking.serviceType] : i.post?.serviceTypes?.length ? i.post.serviceTypes : app?.serviceType ? [app.serviceType] : [];
  // 677 — « Garde » et, à côté, la maison dite à CELUI QUI LIT (`isOwner` de ce dossier). Réservation : lieu déjà trié par le serveur.
  const src = i.post || app;
  const place: Place677 = i.booking ? { location: i.booking.serviceLocation, chosen: true } : { location: src?.serviceLocation, chosen: src?.placeChosen667 };
  const care = names677(lang, types), where = where677(lang, types, place, isOwner);
  const service = [care, where].filter(Boolean).join(" · ");
  const walk = types.some((s) => String(s).toLowerCase().includes("walk"));
  // « avec Paul » seulement quand UNE personne est en face (une demande à plusieurs candidats n'en a pas encore).
  const withName = firstName(other) && !(i.kind === "post" && i.situation !== "toPay") ? firstName(other) : "";
  return { name, withName, pets, pet, petName: pet || (app?.petName ?? ""), service, care, where, walk };
}

export type HubAction664 = { label: string; icon: AppIconName; primary: boolean; kind: "pay" | "open" | "href"; href?: string };

/** LE bouton du dossier : l'action concrète du profil actif, sinon « Voir le rendez-vous » / « Voir le détail ». */
export function action664(i: HubItem664, role: AuthRole, lang: Lang, pet: string): HubAction664 {
  const t = (k: string, v?: Record<string, string | number>) => h664(lang, k, v);
  if (i.needsAction) {
    switch (i.situation) {
      case "toPay": return i.booking ? { label: t("pay"), icon: "wallet", primary: true, kind: "pay" } : { label: t("pay"), icon: "wallet", primary: true, kind: "href", href: `/application/${applicationId(i.apps[0])}` };
      case "paymentFailed": return { label: t("bh0812_a_retry_pay"), icon: "wallet", primary: true, kind: "pay" };
      case "chooseCandidate": {
        const best = sortCandidates3110(i.apps, point3110(i.post?.location || null))[0] || i.apps[0];
        return { label: t("choose"), icon: "people", primary: true, kind: "href", href: `/application/${applicationId(best)}` };
      }
      case "offerToAnswer": return { label: t("answer_offer"), icon: "coins", primary: true, kind: "open" };
      case "requestPending": return { label: t("answer_ask"), icon: "megaphone", primary: true, kind: "open" };
      case "handoverDue": return { label: t(role === "owner" ? "bh0812_a_show_code" : "bh0812_a_enter_code"), icon: "shield-check", primary: true, kind: "open" };
      case "pickupToConfirm": return { label: t("rdv661_validate"), icon: "check", primary: true, kind: "open" };
      case "returnToConfirm": return { label: t("bh0812_a_confirm_return"), icon: "check", primary: true, kind: "open" };
      case "inProgress": return { label: say664(lang, "rdv661_p_returned", { pet, isOwner: role === "owner" }), icon: "check", primary: true, kind: "open" };
    }
  }
  if (i.kind === "post") return { label: t("details"), icon: "arrow-right", primary: false, kind: "href", href: i.apps.length ? `/application/${applicationId(i.apps[0])}` : "/posts" };
  return { label: t(i.view === "rdv" ? "bh0812_a_see" : "details"), icon: i.view === "rdv" ? "calendar" : "arrow-right", primary: false, kind: "open" };
}

/** Le jour en grand, l'heure (ou « Toute la journée ») dessous : deux lignes nettes, comme l'app. */
function When664({ text: raw }: { text: string }) {
  const text = solidDay677(raw);
  const i = text.indexOf(" · ");
  return i < 0 ? <span className="min-w-0"><Tenu677 text={text} /></span> : (
    <span className="min-w-0"><span className="block"><Tenu677 text={text.slice(0, i)} /></span><span className="block text-[0.86em] font-bold" style={{ color: INK2 }}>{text.slice(i + 3)}</span></span>
  );
}

export function StatusPill664({ tone, text }: { tone: Tone664; text: string }) {
  const p = PILL[tone];
  return (
    <span className="inline-flex max-w-full items-start gap-1.5 rounded-[14px] px-2.5 py-1 text-[13px] font-extrabold leading-snug" style={{ background: p.bg, color: p.fg }} data-hub-status-664={tone}>
      <AppIcon name={p.icon} size={14} color={p.fg} className="mt-[2px] shrink-0" /><span className="min-w-0">{text}</span>
    </span>
  );
}

function Amount({ i, isOwner, lang }: { i: HubItem664; isOwner: boolean; lang: Lang }) {
  const a = amount664(i, isOwner);
  if (!a || ["cancelled", "rejected", "expired", "appRejected", "appCancelled", "askExpired"].includes(i.situation) || (!isOwner && ["refunded", "refundPending"].includes(i.situation))) return null;
  // Trois états de l'argent, trois mots (ceux de l'app) : prix accepté = « Total » / « Gain net » ; payé = « Paiement
  // confirmé · … » ; terminé = « Total payé » / « Gain net ».
  const closed = i.view === "history";
  const key = isOwner ? (a.paid ? (closed ? "total_paid" : "paid_total") : "total") : a.paid && !closed ? "paid_net" : "net";
  // 667 — réservation directe avec un animal en plus : le détail, avant de payer comme après (montants du serveur).
  const p = i.booking?.pricing, extra = extraOf667(p?.extraPets);
  return (
    <>
      <PriceRows667 lang={lang} currency={a.currency} extra={extra} rows={priceRows667({ base: p?.basePrice, fee: p?.platformFee, sum: a.value, extra, isOwner })} className="mb-2 text-[14px] text-[#210702]" />
      <p className="text-[14.5px] font-extrabold leading-snug" style={{ color: a.paid && !closed ? "#054E27" : INK }} data-hub-amount-664={key}>
        {h664(lang, key, { amount: money664(a.value, a.currency, lang) })}{isOwner && !a.paid && <span className="text-[13px] font-semibold" style={{ color: INK2 }}> · {h664(lang, "fees_in")}</span>}
      </p>
    </>
  );
}

export function HubCard664({ item, role, now, paying, onOpen, onPay }: {
  item: HubItem664; role: AuthRole; now: Date; paying: boolean;
  onOpen: (key: string) => void; onPay: (b: Booking) => void;
}) {
  const { lang } = useT();
  const isOwner = role === "owner";
  const T = ROLE_TONE_664[role];
  const f = facts664(item, role, lang);
  const st = status664(item, { isOwner, lang, now, name: f.name, pet: f.pet, walk: f.walk });
  const act = action664(item, role, lang, f.pet);
  const when = itemWhen664(item, { now, lang });
  const later = item.booking?.payLater2211View;
  const due = item.situation === "toPay" && later?.status === "waiting" && later.deadline ? whenText663(new Date(later.deadline), lang, { weekday: true }) : "";
  const petTone: PetTone0612 = role === "owner" ? "owner" : role;
  const showPrice = item.situation === "toPay" && isOwner ? amount664(item, true) : null;
  const past = item.view === "history";
  // 672 — « Code disponible demain dès 9 h » : en tête de la carte, au dégradé du rôle (comme l'app).
  const opens672 = !past && item.situation === "confirmed" && item.booking ? codeOpens664(item.booking, { now, lang }) : "";
  return (
    <li className={`overflow-hidden rounded-[28px] bg-white ${past ? "p-4 md:p-5" : "p-1.5"}`} style={{ boxShadow: "0 8px 24px -16px rgba(124,34,4,.28)" }} data-hub-card-664={item.key} data-hub-situation-664={item.situation}>
      {/* 667 — planches « réservations » validées : la carte teintée (état, quand, Rex), puis l'animal, le montant, UN bouton. */}
      {past ? (
        <>
          {when && <p className="flex items-start gap-2 font-display text-[16.5px] font-bold leading-snug" style={{ color: INK }} data-hub-when-664=""><AppIcon name="calendar" size={18} color={T.main} className="mt-[3px] shrink-0" /><When664 text={when} /></p>}
          <div className={when ? "mt-2" : ""}><StatusPill664 tone={st.tone} text={st.text} /></div>
        </>
      ) : (
        <>
        {opens672 && <CodeSoon672 text={opens672} role={role} lang={lang} compact className="mb-1.5" />}
        <div className={`k667-hero ${item.situation === "inProgress" || st.tone === "live" ? "k-follow" : st.tone === "bad" ? "k-spot" : `k-${role}`}`} style={{ borderRadius: 23 }}>
          <div className="k667-hero-txt">
            <p className="k667-eyebrow" data-hub-status-664={st.tone}>{st.text}</p>
            <div className="font-display text-[19px] font-bold leading-snug md:text-[23px]" style={{ color: INK }} data-hub-when-664="">{when ? <When664 text={when} /> : <Tenu677 text={f.service} />}</div>
          </div>
          <Rex667 pose={st.tone === "live" ? "gps" : rexOf667(role)} size={96} />
        </div>
        </>
      )}
      <div className={past ? "" : "px-3 pb-3 pt-1 md:px-5 md:pb-5"}>
      {st.line && st.line !== opens672 && <p className="mt-2.5 text-[15px] leading-snug" style={{ color: INK2 }} data-hub-line-664="">{st.line}</p>}
      {due && <p className="mt-1.5 text-[14px] font-bold" style={{ color: "#6C3800" }} data-paylater-due-0612={isOwner ? "owner" : "provider"}>{v655(lang, isOwner ? "pay_before" : "pay_expected", { date: due })}</p>}
      <div className="mt-3 flex items-center gap-3">
        {(f.pets.pets.length > 0 || f.pets.species.length > 0) && <PetThumbs0612 pets={f.pets.pets} species={f.pets.species} count={f.pets.count} tone={petTone} size={52} />}
        <div className="min-w-0 flex-1">
          {f.pets.pets.length > 0 || f.pets.species.length > 0
            ? <PetHeadText0612 data={f.pets} className="font-display text-[16px] font-bold leading-snug text-[#210702]" />
            : f.petName ? <p className="font-display text-[16px] font-bold leading-snug" style={{ color: INK }}>{f.petName}</p> : null}
          <p className="text-[15px] font-semibold leading-snug" style={{ color: T.dark }} data-hub-who-664=""><Tenu677 text={[f.service, f.withName].filter(Boolean).join(" · ")} /></p>
        </div>
      </div>
      <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0"><Amount i={item} isOwner={isOwner} lang={lang} /></div>
        <div className="w-full sm:w-auto sm:min-w-[230px]">
          <SignatureButton
            tone={role} kind={act.primary ? "primary" : "secondary"} icon={act.icon} label={act.label}
            price={showPrice ? money664(showPrice.value, showPrice.currency, lang) : undefined}
            href={act.kind === "href" ? act.href : undefined} loading={paying}
            onClick={act.kind === "pay" ? () => { if (item.booking) onPay(item.booking); } : act.kind === "open" ? () => onOpen(item.key) : undefined}
          />
        </div>
      </div>
      </div>
    </li>
  );
}

// ───────────────────────────── La fiche ─────────────────────────────

/** Code de remise. Propriétaire : ses 4 chiffres, SEULEMENT à partir de l'ouverture. Prestataire : la saisie. */
function HandoverBlock({ item, role, now, name, pet, onDone }: { item: HubItem664; role: AuthRole; now: Date; name: string; pet: string; onDone: () => void }) {
  // 676 — arrivée par « Valider la remise » de la conversation : le code est déjà saisi (gardé dans cet onglet, effacé une fois lu).
  const due676 = item.situation === "handoverDue" && role !== "owner" ? String(item.booking?.id || "") : "";
  useEffect(() => { const v = due676 ? takeCode676(due676) : ""; if (v) setCode(v); }, [due676]);
  const { lang } = useT();
  const b = item.booking as Booking;
  const T = ROLE_TONE_664[role];
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [asked, setAsked] = useState(""); // 669 — « Demander le code »
  const isOwner = role === "owner";
  // 672 — « Code disponible demain » vit maintenant EN HAUT de la fiche (CodeSoon672, voir HubFiche664).
  if (item.situation === "confirmed") return null;
  if (item.situation !== "handoverDue") return null;
  if (isOwner) {
    return (
      <div className="mt-4 rounded-[18px] p-4 text-center" style={{ background: T.light }} data-hub-code-664="open">
        <p className="text-[14px] font-extrabold" style={{ color: T.dark }}>{h664(lang, "bh0812_code_title")}</p>
        <p className="mt-1 font-display text-[40px] font-extrabold leading-none tracking-[0.22em]" style={{ color: INK, paddingLeft: "0.22em" }}>{b.handoverCode}</p>
        <p className="mx-auto mt-2 max-w-sm text-[14px] font-semibold leading-snug" style={{ color: INK2 }}>{say664(lang, "bh0812_code_body", { name, pet, isOwner })}</p>
        <SendCode676 booking={b} name={name} pet={pet} when={itemWhen664(item, { now, lang })} className="mx-auto mt-4 max-w-sm" />
      </div>
    );
  }
  const send = async () => {
    if (busy || code.length !== 4) return;
    setBusy(true); setErr("");
    try { await startService(b.id, code); trackSiteEvent("cta_click", { label: "resa_code_664" }); onDone(); } catch (e) {
      const c = apiErrorCode(e);
      const left = e instanceof ApiError ? Number((e.details as { attemptsLeft?: number } | undefined)?.attemptsLeft) : NaN;
      setErr(c === "HANDOVER_CODE_INVALID" ? `${h664(lang, "rdv661_code_wrong", { name })}${left > 0 ? ` ${h664(lang, "rdv661_attempts_left", { n: left })}` : ""}`
        : c === "HANDOVER_CODE_LOCKED" ? h664(lang, "rdv661_code_locked", { name }) : c === "SERVICE_NOT_STARTED_YET" ? h664(lang, "e0812_too_early") : h664(lang, "refresh_fail"));
      setCode("");
    } finally { setBusy(false); }
  };
  const ask = async () => {
    if (asked) return;
    setAsked("…"); setErr("");
    try { const r = await askCode669(b.id); setAsked(help669(lang, r.already ? "code669_already" : "code669_sent", name)); } catch { setAsked(""); setErr(h664(lang, "refresh_fail")); }
  };
  return (
    <form className="mt-4 rounded-[18px] p-4" style={{ background: T.light }} data-hub-code-664="input" onSubmit={(e) => { e.preventDefault(); void send(); }}>
      <label htmlFor="code664" className="text-[14px] font-extrabold" style={{ color: T.dark }}>{h664(lang, "code_input")}</label>
      <div className="mt-2 flex flex-wrap gap-2.5">
        <input id="code664" inputMode="numeric" autoComplete="one-time-code" maxLength={4} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 4))}
          className="min-h-[50px] h-14 w-[150px] rounded-[18px] bg-white text-center font-display text-[28px] font-extrabold tracking-[0.2em] text-[#210702]" style={{ border: `2px solid ${T.main}` }} />
        <div className="min-w-[150px] flex-1"><SignatureButton tone={role} icon="check" label={h664(lang, "rdv661_validate")} loading={busy} disabled={code.length !== 4} type="submit" /></div>
      </div>
      {err && <p className="mt-2 text-[14px] font-bold text-[#A82E06]" role="alert">{err}</p>}
      {asked ? <p className="mt-3 text-[14px] font-semibold" style={{ color: INK2 }} role="status">{asked}</p>
        : <button type="button" onClick={() => void ask()} className="mt-3 min-h-[44px] text-[15px] font-bold underline underline-offset-4" style={{ color: T.dark }} data-ask-669="">{help669(lang, "code669_ask", name)}</button>}
    </form>
  );
}

/** « Répondre à l'offre » : accepter le prix du propriétaire ou garder le sien (même route que le tableau de bord). */
function OfferBlock({ app, role, name, onDone }: { app: ApplicationItem; role: AuthRole; name: string; onDone: () => void }) {
  const { lang } = useT();
  const [st, setSt] = useState<"" | "busy" | "err" | "paying" | "gone" | "paid">("");
  const po = pendingOffer0512(app);
  const T = ROLE_TONE_664[role];
  if (!po) return null;
  const answer = async (v: "accept" | "decline") => {
    setSt("busy");
    try { await answerPriceOffer0512(applicationId(app), v); trackSiteEvent("cta_click", { label: `resa_offre_${v}_664` }); setSt(""); onDone(); } catch (e) {
      const c = apiErrorCode(e);
      setSt(c === "OFFER_PAYMENT_IN_PROGRESS" ? "paying" : c === "OFFER_ALREADY_PAID" ? "paid" : ["OFFER_EXPIRED", "OFFER_ANSWERED", "OFFER_GONE", "NO_OFFER"].includes(String(c)) ? "gone" : "err");
    }
  };
  return (
    <div className="mt-4 rounded-[18px] p-4" style={{ background: T.light }} data-hub-offer-664="">
      <p className="text-[16px] font-extrabold leading-snug" style={{ color: INK }}>{w663(lang, "ux655_offer_title_net", { name, amount: money664(po.net, po.currency, lang) })}</p>
      {po.currentNet != null && Math.abs(po.currentNet - po.net) >= 0.005 && <p className="mt-0.5 text-[14px] font-semibold" style={{ color: INK2 }}>{w663(lang, "ux655_offer_instead", { current: money664(po.currentNet, po.currency, lang) })}</p>}
      {po.expiresAt && <p className="mt-0.5 text-[13px] font-semibold" style={{ color: INK2 }}>{l0512(lang, "offer_until", { date: whenText663(new Date(po.expiresAt), lang) })}</p>}
      <div className="mt-3 flex flex-wrap gap-2.5">
        <div className="min-w-[150px] flex-1"><SignatureButton tone={role} icon="check" label={l0512(lang, "offer_accept")} loading={st === "busy"} onClick={() => answer("accept")} /></div>
        <div className="min-w-[150px] flex-1"><SignatureButton tone={role} kind="secondary" label={l0512(lang, "offer_keep")} disabled={st === "busy"} onClick={() => answer("decline")} className="!min-h-[56px]" /></div>
      </div>
      {st && st !== "busy" && <p className="mt-2 text-[14px] font-bold text-[#A82E06]" role="alert">{st === "paying" ? w663(lang, "prix663_prov_err_paying") : st === "paid" ? w663(lang, "prix663_prov_err_paid") : st === "gone" ? l0512(lang, "offer_err_gone") : l0512(lang, "offer_err")}</p>}
    </div>
  );
}

/** 676 — la personne d'en face : son profil dans CE dossier, et sa photo. */
function personOf676(i: HubItem664, isOwner: boolean): { id: string; role: string; photo: string } {
  const url = (v: unknown): string => { const s = typeof v === "string" ? v : String((v as { url?: string } | null)?.url || ""); return /^https?:\/\//i.test(s) ? s : ""; };
  const b = i.booking, a = i.app || i.apps[0];
  if (b) return { id: String(b.otherParty?.id || (isOwner ? b.walkerId || b.sitterId : b.ownerId) || ""), role: !isOwner ? "owner" : b.walkerId || String(b.serviceType || "").toLowerCase().includes("walk") ? "walker" : "sitter", photo: url(b.otherParty?.avatar) };
  if (!a) return { id: "", role: "", photo: "" };
  if (!isOwner) { const o = (a as ApplicationItem & { owner?: { id?: string; _id?: string; avatar?: unknown } }).owner; return { id: String(o?.id || o?._id || ""), role: "owner", photo: url(o?.avatar) }; }
  const p = applicationProvider(a), w = p.who as { id?: string; _id?: string; avatar?: unknown } | undefined;
  return { id: String(w?.id || w?._id || ""), role: p.role, photo: url(w?.avatar) };
}

export function HubFiche664({ item, role, now, paying, responding, onBack, onPay, onRespond, onChanged }: {
  item: HubItem664; role: AuthRole; now: Date; paying: boolean; responding: boolean;
  onBack: () => void; onPay: (b: Booking) => void; onRespond: (id: string, a: "accept" | "reject") => void; onChanged: () => void;
}) {
  const { t, lang } = useT();
  const router = useRouter();
  const head = useRef<HTMLHeadingElement>(null);
  const [msgBusy, setMsgBusy] = useState(false);
  const [pickBusy, setPickBusy] = useState(false);
  const [pickErr, setPickErr] = useState(false);
  // La fiche s'ouvre en haut, le titre reçoit le focus (lecteurs d'écran, clavier).
  useEffect(() => { head.current?.focus({ preventScroll: true }); }, [item.key]);
  const isOwner = role === "owner";
  const T = ROLE_TONE_664[role];
  const f = facts664(item, role, lang);
  const st = status664(item, { isOwner, lang, now, name: f.name, pet: f.pet, walk: f.walk });
  const next = nextStep664(item, { isOwner, lang, name: f.name, pet: f.pet });
  const when = itemWhen664(item, { now, lang });
  const b = item.booking;
  const petTone: PetTone0612 = role === "owner" ? "owner" : role;
  const price = amount664(item, isOwner);
  const conf = String(b?.confirmationStatus || "").toLowerCase();
  const who = personOf676(item, isOwner);
  const showService = !!b && ["in_progress", "awaiting_confirmation", "confirmed", "disputed"].includes(conf);
  // 672 (Daniel, 21/12 : « plus joli et au-dessus ») — le moment du code, en tête de la fiche.
  const opens672 = b && item.situation === "confirmed" && item.view !== "history" ? codeOpens664(b, { now, lang }) : "";

  const openChat = async () => {
    if (msgBusy) return;
    setMsgBusy(true);
    try {
      const otherId = b?.otherParty?.id || (item.app ? (isOwner ? String(applicationProvider(item.app).who?.id || "") : String((item.app as ApplicationItem & { owner?: { id?: string } }).owner?.id || "")) : "");
      const list = await getConversations().catch(() => []);
      const id = conversationWith676(list, otherId) || (!otherId ? "" : isOwner ? await startProviderConversation(f.walk ? "walker" : "sitter", otherId).catch(() => "") : await startConversationWithOwner(role as "sitter" | "walker", otherId).catch(() => ""));
      router.push(id ? `/chat?c=${encodeURIComponent(id)}` : "/chat");
    } finally { setMsgBusy(false); }
  };

  return (
    <article className="rounded-[26px] bg-white p-5 md:p-7" style={{ boxShadow: "0 8px 24px -16px rgba(124,34,4,.28)" }} data-hub-fiche-664={item.key}>
      <button type="button" onClick={onBack} className="inline-flex min-h-[44px] items-center gap-2 rounded-full py-1 pl-1 pr-4 text-[14px] font-bold" style={{ color: T.dark, background: T.light }} data-hub-back-664="">
        <span className="grid h-9 w-9 place-items-center rounded-full bg-white" aria-hidden="true"><AppIcon name="arrow-right" size={16} color={T.dark} className="rotate-180" /></span>{h664(lang, "back")}
      </button>
      {opens672 && (
        <div className="mt-4" data-hub-code-664="closed">
          <CodeSoon672 text={opens672} role={role} lang={lang} />
          {isOwner && <p className="mt-2 px-1 text-[14px] font-semibold leading-snug" style={{ color: INK2 }}>{h664(lang, "code_hidden")}</p>}
        </div>
      )}
      <h2 ref={head} tabIndex={-1} className="mt-4 font-display text-[24px] font-extrabold leading-tight text-[#210702] focus:outline-none">{when ? <When664 text={when} /> : <Tenu677 text={f.service} />}</h2>
      <div className="mt-2"><StatusPill664 tone={st.tone} text={st.text} /></div>
      <div className="mt-4 flex items-center gap-3.5">
        {(f.pets.pets.length > 0 || f.pets.species.length > 0) && <PetThumbs0612 pets={f.pets.pets} species={f.pets.species} count={f.pets.count} tone={petTone} size={60} />}
        <div className="min-w-0 flex-1">
          {f.pets.pets.length > 0 || f.pets.species.length > 0 ? <PetHeadText0612 data={f.pets} className="text-[18px] font-extrabold leading-snug text-[#210702]" /> : <p className="text-[18px] font-extrabold" style={{ color: INK }}>{f.petName}</p>}
          {when && f.service && <p className="text-[15px] font-bold leading-snug" style={{ color: T.dark }}><Tenu677 text={f.service} /></p>}
        </div>
      </div>
      {/* 676 (accord écrit de Daniel) — la personne : toucher sa photo ou son nom ouvre sa fiche. */}
      {f.withName && (
        <PersonLink676 role={who.role} id={who.id} name={f.withName} lang={lang} className="mt-3 inline-flex min-h-[48px] max-w-full items-center gap-3 rounded-full py-1 pr-4">
          <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full font-display text-[17px] font-bold" style={{ background: T.light, color: T.dark }} aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {who.photo ? <img src={who.photo} alt="" className="h-full w-full object-cover" /> : f.withName[0]?.toUpperCase()}
          </span>
          <span className={`min-w-0 truncate font-display text-[16px] font-bold ${personHref676(who.role, who.id) ? "underline decoration-2 underline-offset-4" : ""}`} style={{ color: T.dark }}>{f.withName}</span>
        </PersonLink676>
      )}
      {price && <div className="mt-4"><Amount i={item} isOwner={isOwner} lang={lang} /></div>}

      {item.situation === "offerToAnswer" && item.app && <OfferBlock app={item.app} role={role} name={f.name} onDone={onChanged} />}
      {/* 676 — au retour aussi, le code sert : on peut l'envoyer. */}
      {b && isOwner && codeStep676(b) === "return" && <SendCode676 booking={b} name={f.name} pet={f.pet} when={when} secondary={item.situation === "pickupToConfirm"} className="mt-4" />}
      {b && <HandoverBlock item={item} role={role} now={now} name={f.name} pet={f.pet} onDone={onChanged} />}

      {item.situation === "requestPending" && !isOwner && b && (
        <div className="mt-4 flex flex-wrap gap-2.5">
          <div className="min-w-[150px] flex-1"><SignatureButton tone={role} icon="check" label={t("bookings_accept")} loading={responding} onClick={() => onRespond(b.id, "accept")} /></div>
          <div className="min-w-[150px] flex-1"><SignatureButton tone={role} kind="secondary" label={t("bookings_reject")} disabled={responding} onClick={() => onRespond(b.id, "reject")} className="!min-h-[56px]" /></div>
        </div>
      )}
      {b && isOwner && (item.situation === "toPay" || item.situation === "paymentFailed") && (
        <div className="mt-4">
          <SignatureButton tone="owner" icon="wallet" earns label={h664(lang, item.situation === "toPay" ? "pay" : "bh0812_a_retry_pay")} price={price ? money664(price.value, price.currency, lang) : undefined} loading={paying} onClick={() => onPay(b)} />
          <p className="mt-1.5 text-center text-[13px] font-semibold" style={{ color: INK2 }}>{t("bookings_pay_secure")}</p>
        </div>
      )}
      {b && isOwner && item.situation === "pickupToConfirm" && (
        <div className="mt-4">
          <SignatureButton tone="owner" icon="check" label={say664(lang, "pickup_ok", { name: f.name, pet: f.pet, isOwner })} loading={pickBusy}
            onClick={async () => { setPickBusy(true); setPickErr(false); try { await confirmPickup664(b.id); onChanged(); } catch { setPickErr(true); } finally { setPickBusy(false); } }} />
          {pickErr && <p className="mt-2 text-[14px] font-bold text-[#A82E06]" role="alert">{h664(lang, "refresh_fail")}</p>}
        </div>
      )}
      {showService && b && <ServiceConfirmationCard booking={b} role={role} onChanged={onChanged} />}

      {next && (
        <div className="mt-4 rounded-[18px] p-4" style={{ background: T.light }} data-hub-next-664="">
          <p className="text-[14px] font-extrabold" style={{ color: T.dark }}>{h664(lang, "next")}</p>
          <p className="mt-1 text-[15px] font-semibold leading-snug" style={{ color: INK }}>{next}</p>
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2.5">
        {f.withName && <div className="min-w-[150px] flex-1"><SignatureButton tone={role} kind="secondary" icon="chat" label={h664(lang, "bh0812_a_message")} loading={msgBusy} onClick={openChat} /></div>}
        {b && isOwner && f.walk && item.ongoing && <div className="min-w-[150px] flex-1"><SignatureButton tone="follow" kind="secondary" icon="map" label={say664(lang, "rdv661_follow_live", { pet: f.pet, isOwner })} href={`/walk/${b.id}`} /></div>}
        {item.kind === "app" && item.app?.postId && item.view === "asks" && <div className="min-w-[150px] flex-1"><SignatureButton tone={role} kind="secondary" icon="megaphone" label={h664(lang, "details")} href={`/posts?open=${encodeURIComponent(String(item.app.postId))}`} /></div>}
      </div>
      {b && <p className="mt-4 text-[12px] font-semibold" style={{ color: INK2 }}>#{b.id.slice(-6)}</p>}
    </article>
  );
}
