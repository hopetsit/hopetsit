"use client";

// 17/12/2026 (LEO, consigne de Daniel) — RENCONTRE GRATUITE AVANT DE RÉSERVER, sur le site : la carte dans la conversation
// (elle change sur place), proposer, répondre, déplacer, annuler, puis « Alors, cette rencontre ? » → réserver. Mêmes mots et
// mêmes règles que l'app (frontend/lib/views/meet667/). Chargé seulement si le serveur dit oui (status.enabled).
//   · aucun montant débité, rien de réservé ici ; « Réserver directement » reste toujours là pour le propriétaire ;
//   · heures du LIEU (meet.tz), jamais celles de l'ordinateur ; lieu public, ou — 23/12, vente perdue la veille — « Chez moi »
//     pour le propriétaire seul : son adresse n'est montrée à l'autre qu'une fois la rencontre acceptée par les deux.
import Link from "@/components/SiteLink";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { AppIcon } from "@/components/AppIcon";
import { Tenu677 } from "@/components/Tenu677";
import { Rex667, Row667 } from "@/components/Kit667";
import { useT } from "@/lib/i18n/LanguageProvider";
import type { Lang } from "@/lib/i18n/langs";
import { actMeet667, getMyProfile, getStoredUser, getNearbyPois, myMeets667, proposeMeet667 } from "@/lib/api";
import { trackSiteEvent } from "@/components/SiteAnalytics";
import { money667, pickCurrency667 } from "@/lib/fmt667";
import { m667 } from "@/lib/i18n/meetSite667";
import { service677 } from "@/lib/care677";
import { bookHref667, closedText667, contextDates667, dayAt667, forRole667, isClosed667, isFollowUp667, isOpen667, meetClock667, meetErr667, meetWhen667, myTurn667, otherZone667, parseMeet667, parseMeetConv667, pickMeet667, routeHref667, showInvite667, slotOf667, statusText667, tooSoon667, type MeetAction667, type MeetConv667, type MeetOutcome667, type PreMeet667 } from "@/lib/preMeet667";
import { durationText663 } from "@/lib/slot663";
import { zoneOfProfile664 } from "@/lib/zone664";

export type MeetPeer667 = { name: string; avatar?: string; id: string; role: string };
const firstOf = (n: string) => (n || "").trim().split(/\s+/)[0] || "HoPetSit";
const petsOf = (c: MeetConv667 | null, m?: PreMeet667 | null) => m?.petName || (c?.context?.petNames.length === 1 ? c.context.petNames[0] : c?.context?.petNames.join(", ") || "");

function Sheet({ title, onClose, children, foot, id }: { title: string; onClose: () => void; children: ReactNode; foot?: ReactNode; id: string }) {
  const { t } = useT();
  const box = useRef<HTMLDivElement>(null);
  const label = useId();
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus();
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", esc);
    const over = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", esc); document.body.style.overflow = over; before?.focus?.(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="fixed inset-0 z-[1800] flex items-end justify-center bg-[#210702]/50 md:items-center md:p-6" onClick={onClose}>
      <div ref={box} tabIndex={-1} style={{ outline: "none" }} role="dialog" aria-modal="true" aria-labelledby={label} data-meet-fenetre-667={id} onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-[30px] bg-[#FFF7F0] outline-none md:rounded-[30px]">
        <div className="flex items-center gap-3 px-5 pb-2 pt-4">
          <h2 id={label} className="min-w-0 flex-1 font-display text-[21px] font-bold leading-tight text-ink">{title}</h2>
          <button type="button" onClick={onClose} aria-label={t("common_close")} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white"><AppIcon name="close" size={18} color="#210702" /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4">{children}</div>
        {foot && <div className="px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-3">{foot}</div>}
      </div>
    </div>
  );
}
const Err = ({ text }: { text: string }) => (text ? <p className="k667-alert mb-3" role="alert" data-meet-erreur-667="">{text}</p> : null);
const H = ({ icon, children }: { icon: "calendar" | "clock" | "pin" | "chat"; children: ReactNode }) => <h3 className="mb-2 mt-5 flex items-center gap-2 font-display text-[16px] font-bold text-ink"><AppIcon name={icon} size={19} color="var(--k-action)" />{children}</h3>;

const QUICK = ["10:00", "12:30", "15:00", "18:00"], LENGTHS = [15, 30, 45, 60];
type Place = { label: string; lat: number; lng: number };

/** « Organiser une rencontre » ou « Proposer un autre créneau » (`move`). Gratuit : rien n'est débité ni réservé. */
export function MeetSheet667({ lang, conversationId, conv, peer, move, onClose, onDone }: {
  lang: string; conversationId: string; conv: MeetConv667; peer: MeetPeer667; move?: PreMeet667 | null; onClose: () => void; onDone: (m: PreMeet667 | null) => void;
}) {
  const tz = move?.tz || conv.tz;
  const was = move ? slotOf667(move.startAt, tz) : null;
  const [day, setDay] = useState(() => (was && !tooSoon667(was.day, was.time, tz) ? was.day : dayAt667(tz, new Date(), 1)));
  const [time, setTime] = useState(was?.time || "18:00");
  const [len, setLen] = useState(move && LENGTHS.includes(move.durationMin) ? move.durationMin : 30);
  // Domicile déplacé par le PROPRIÉTAIRE : le champ « lieu public » repart vide (il choisit). Par le prestataire : le lieu affiché
  // reste tel quel, le serveur comprend que seule l'heure change et garde le domicile.
  const [place, setPlace] = useState(move && !(conv.side === "owner" && move.placeKind === "home") ? move.placeLabel : "");
  const [point, setPoint] = useState<Place | null>(move && move.lat != null && move.lng != null ? { label: move.placeLabel, lat: move.lat, lng: move.lng } : null);
  const [near, setNear] = useState<Place[]>([]);
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const canHome = conv.side === "owner";
  const [home, setHome] = useState(canHome && move?.placeKind === "home");
  const [addr, setAddr] = useState(canHome ? move?.homeAddress || "" : "");
  // Lieux publics autour de chez moi (PawMap) : parcs d'abord. Aucune autorisation de position demandée, rien d'obligatoire.
  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const me = await getMyProfile();
        const mine = String((me as { address?: unknown } | null)?.address || "").trim();
        if (alive && canHome && mine) setAddr((a) => a || mine.slice(0, 140)); // proposée, modifiable, jamais envoyée sans « Chez moi »
        const z = zoneOfProfile664(me);
        if (!z) return;
        const l = await getNearbyPois({ lat: z.lat, lng: z.lng, maxDistance: 4000, category: "park" });
        if (alive) setNear(l.filter((p) => p.title && p.location?.coordinates?.length === 2).slice(0, 3).map((p) => ({ label: p.title, lat: p.location.coordinates[1], lng: p.location.coordinates[0] })));
      } catch { /* sans propositions : le champ suffit */ }
    })();
    return () => { alive = false; };
  }, []);
  const now = new Date();
  async function send() {
    if (lock.current) return;
    if (home && addr.trim().length < 5) { setErr(m667(lang, "err_address")); return; }
    if (!home && !place.trim()) { setErr(m667(lang, "err_place")); return; }
    if (tooSoon667(day, time, tz)) { setErr(m667(lang, "err_past")); return; }
    if (day > dayAt667(tz, new Date(), 60)) { setErr(m667(lang, "err_far")); return; }
    lock.current = true; setBusy(true); setErr("");
    const at = point && point.label === place.trim() ? { lat: point.lat, lng: point.lng } : { lat: null, lng: null };
    try {
      const where = home ? { placeKind: "home", homeAddress: addr.trim() } : { placeLabel: place.trim(), ...at };
      const body = { day, time, durationMin: len, ...where, ...(note.trim() && !move ? { note: note.trim() } : {}) };
      const r = move ? await actMeet667(move.id, "reschedule", body) : await proposeMeet667(conversationId, body);
      trackSiteEvent("cta_click", { label: move ? "rencontre_deplacee" : "rencontre_proposee" });
      onDone(parseMeet667(r.meet)); // verrou gardé : un 2e appui n'envoie rien
    } catch (e) { lock.current = false; setBusy(false); setErr(meetErr667(e, lang)); }
  }
  const pet = petsOf(conv, move), first = firstOf(peer.name);
  const chip = (on: boolean) => ({ "aria-pressed": on, className: "min-h-[44px] rounded-[20px] px-4 text-[15px] font-bold", style: on ? { background: "var(--k-action)", color: "#fff" } : { background: "#FFFAF1", color: "#210702" } });
  return (
    <Sheet id={move ? "deplacer" : "proposer"} title={m667(lang, move ? "sheet_move" : "sheet_title")} onClose={onClose}
      foot={<><Err text={err} /><button type="button" className="k667-btn disabled:opacity-60" disabled={busy} onClick={() => void send()} data-meet-envoyer-667=""><AppIcon name="calendar" size={20} color="#fff" />{m667(lang, move ? "send_move" : "send")}</button><p className="mt-2 text-center text-[14px] text-ink-muted">{m667(lang, "free")}</p></>}>
      <div className="flex items-center gap-3 rounded-[24px] p-3.5" style={{ background: "var(--k-tint)" }}>
        <Rex667 pose="heart" size={64} />
        <div className="min-w-0"><p className="font-display text-[17px] font-bold leading-snug text-ink">{pet ? m667(lang, "pair", { pet, name: first }) : m667(lang, "with", { name: first })}</p>
          <p className="text-[14.5px] font-semibold" style={{ color: "var(--k-deep)" }}><Tenu677 text={contextDates667(conv.context, lang)} /></p></div>
      </div>
      <H icon="calendar">{m667(lang, "day")}</H>
      <input type="date" value={day} min={dayAt667(tz, now)} max={dayAt667(tz, now, 59)} onChange={(e) => { setDay(e.target.value); setErr(""); }} aria-label={m667(lang, "day")} data-meet-jour-667="" className="min-h-[50px] w-full rounded-[18px] border border-line bg-white px-4 text-[16px] font-semibold" />
      <H icon="clock">{m667(lang, "time")}</H>
      <div className="flex flex-wrap items-center gap-2">
        {QUICK.filter((t) => !tooSoon667(day, t, tz)).map((t) => <button key={t} type="button" {...chip(time === t)} onClick={() => { setTime(t); setErr(""); }}>{meetClock667(new Date(`${day}T${t}:00Z`), "UTC", lang)}</button>)}
        <label className="inline-flex min-h-[44px] items-center gap-2 rounded-[20px] bg-white pl-4 pr-2 text-[15px] font-bold text-ink">{m667(lang, "time_other")}
          <input type="time" step={900} value={time} onChange={(e) => { setTime(e.target.value); setErr(""); }} data-meet-heure-667="" className="min-h-[40px] rounded-[14px] bg-tint-soft px-2 text-[16px]" /></label>
      </div>
      {otherZone667(now, tz) && <p className="mt-2 text-[14px] font-semibold text-ink-muted" data-meet-fuseau-667={tz}>{m667(lang, "tz_note", { time: meetClock667(now, tz, lang) })}</p>}
      <H icon="clock">{m667(lang, "duration")}</H>
      <div className="flex flex-wrap gap-2">{LENGTHS.map((n) => <button key={n} type="button" {...chip(len === n)} onClick={() => setLen(n)}>{durationText663(n, lang)}</button>)}</div>
      <H icon="pin">{m667(lang, canHome ? "where" : "place")}</H>
      {canHome && <div className="mb-2 flex flex-wrap gap-2" data-meet-ou-667={home ? "home" : "public"}>
        <button type="button" {...chip(!home)} onClick={() => { setHome(false); setErr(""); }}>{m667(lang, "place_public")}</button>
        <button type="button" {...chip(home)} onClick={() => { setHome(true); setErr(""); }} data-meet-chez-moi-667="">{m667(lang, "home_chip")}</button>
      </div>}
      {home ? <>
        <input value={addr} maxLength={140} autoComplete="street-address" placeholder={m667(lang, "address_hint")} aria-label={m667(lang, "address")} onChange={(e) => { setAddr(e.target.value); setErr(""); }} data-meet-adresse-667="" className="min-h-[50px] w-full rounded-[18px] border border-line bg-white px-4 text-[16px] font-semibold" />
        <p className="mt-2 text-[14px] font-semibold leading-snug" style={{ color: "var(--k-deep)" }} data-meet-adresse-note-667="">{m667(lang, "home_safe", { name: first })}</p>
      </> : <>
        <input value={place} maxLength={140} placeholder={m667(lang, "place_hint")} aria-label={m667(lang, "place")} onChange={(e) => { setPlace(e.target.value); setErr(""); }} data-meet-lieu-667="" className="min-h-[50px] w-full rounded-[18px] border border-line bg-white px-4 text-[16px] font-semibold" />
        {near.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{near.map((p) => <button key={p.label} type="button" {...chip(place === p.label)} onClick={() => { setPlace(p.label); setPoint(p); setErr(""); }}>{p.label}</button>)}</div>}
        <p className="mt-2 text-[14px] leading-snug text-ink-muted">{m667(lang, "place_safe")}</p>
      </>}
      {!move && <><H icon="chat">{m667(lang, "note")}</H><textarea value={note} maxLength={300} rows={2} placeholder={m667(lang, "note_hint")} aria-label={m667(lang, "note")} onChange={(e) => setNote(e.target.value)} className="w-full resize-none rounded-[18px] border border-line bg-white px-4 py-3 text-[16px]" /></>}
    </Sheet>
  );
}

/** Invitation : aucune rencontre dans ce fil. Courte, refermable, jamais obligatoire. */
export function MeetInvite667({ lang, conversationId, conv, peer, onChanged, onHide, showBook = true }: { lang: string; conversationId: string; conv: MeetConv667; peer: MeetPeer667; onChanged: () => void; onHide?: () => void; showBook?: boolean }) {
  const [open, setOpen] = useState(false);
  const pet = petsOf(conv), first = firstOf(peer.name), book = showBook ? bookHref667(conv, peer) : null;
  const total = conv.context?.price ? money667(conv.context.price.amount, pickCurrency667(conv.context.price.currency), lang, { cents: true }) : "";
  return (
    <div className="px-3 pb-3 md:px-4" data-meet-invitation-667="">
      <div className="rounded-[24px] p-3.5" style={{ background: "var(--k-tint)" }}>
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1"><p className="k667-eyebrow">{m667(lang, "eyebrow")}</p>
            <p className="mt-0.5 font-display text-[16.5px] font-bold leading-snug text-ink">{m667(lang, "invite_title")}</p>
            <p className="mt-0.5 text-[14.5px] leading-snug text-ink max-md:hidden">{conv.side === "owner" ? m667(lang, "invite_body") : m667(lang, pet ? "invite_body_p" : "invite_body_p0", { pet, name: first })}</p></div>
          <Rex667 pose="heart" size={60} className="shrink-0" />
        </div>
        <button type="button" className="k667-btn mt-2.5 !min-h-[48px] !text-[15px]" onClick={() => { setOpen(true); trackSiteEvent("cta_click", { label: "rencontre_ouvre" }); }} data-meet-organiser-667=""><AppIcon name="calendar" size={19} color="#fff" />{m667(lang, "invite_cta")}</button>
        <div className="mt-1 flex flex-wrap items-center justify-center gap-x-5">
          {book && <Link href={book} className="k667-link inline-flex min-h-[44px] items-center text-[15px]" data-meet-reserver-667="">{m667(lang, "book_direct")}{total && ` · ${total}`}</Link>}
          {onHide && <button type="button" onClick={onHide} className="min-h-[44px] px-2 text-[14.5px] font-semibold text-ink-muted underline underline-offset-2">{m667(lang, "later")}</button>}
        </div>
      </div>
      {open && <MeetSheet667 lang={lang} conversationId={conversationId} conv={conv} peer={peer} onClose={() => setOpen(false)} onDone={() => { setOpen(false); onChanged(); }} />}
    </div>
  );
}

/** LA carte d'une rencontre. `thread` = dans la conversation ; sinon tableau de bord et Réservations (lien vers le fil). */
export function MeetCard667({ lang, meet, conv, peer, thread = true, onChanged, onDraft, now, chooseAbove = false }: {
  lang: string; meet: PreMeet667; conv: MeetConv667 | null; peer: MeetPeer667; thread?: boolean; onChanged: () => void; onDraft?: (t: string) => void; now?: Date; chooseAbove?: boolean;
}) {
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [ask, setAsk] = useState<"" | "decline" | "cancel">("");
  const [win, setWin] = useState<"" | "move" | "again" | "after">("");
  const m = meet, first = firstOf(peer.name), pet = petsOf(conv, m), owner = m.side === "owner";
  const when = meetWhen667(m.startAt, m.tz, lang, { now });
  const done = m.status === "COMPLETED", follow = isFollowUp667(m);
  const chat = `/chat?c=${encodeURIComponent(m.conversationId)}`;
  async function act(a: MeetAction667, body: Record<string, unknown> = {}) {
    if (busy) return;
    setBusy(a); setErr("");
    try { await actMeet667(m.id, a, body); trackSiteEvent("cta_click", { label: `rencontre_${a === "outcome" ? String(body.outcome) : a}` }); setAsk(""); onChanged(); } catch (e) { setErr(meetErr667(e, lang)); onChanged(); } finally { setBusy(""); }
  }
  // Terminée sans suite : une ligne, elle n'occupe plus la conversation.
  if (isClosed667(m) || (done && !follow)) {
    const again = thread && conv?.canPropose && conv.meet?.id === m.id;
    return (
      <div className="flex items-center gap-3 rounded-[24px] bg-white p-3" data-meet-carte-667={m.status} data-meet-id-667={m.id}>
        <Rex667 pose="heart" size={48} />
        <div className="min-w-0"><p className="font-display text-[15.5px] font-bold text-ink">{closedText667(m, lang)}</p><p className="text-[14px] text-ink-muted">{when}</p>
          {again && <button type="button" className="k667-link min-h-[44px] text-[15px]" onClick={() => setWin("again")} data-meet-autre-667="">{m667(lang, "again")}</button>}</div>
        {win === "again" && conv && <MeetSheet667 lang={lang} conversationId={m.conversationId} conv={conv} peer={peer} onClose={() => setWin("")} onDone={() => { setWin(""); onChanged(); }} />}
        {win === "after" && <MeetAfter667 key="apres" lang={lang} meet={m} conv={conv} peer={peer} onClose={() => setWin("")} onChanged={onChanged} onAgain={() => setWin("again")} />}
      </div>
    );
  }
  const before = m.status === "RESCHEDULE_PROPOSED" && m.history.length > 1 ? m.history[m.history.length - 2] : null;
  const book = owner && thread && !chooseAbove ? bookHref667(conv, peer) : null;
  const total = conv?.context?.price ? money667(conv.context.price.amount, pickCurrency667(conv.context.price.currency), lang, { cents: true }) : "";
  const title = follow ? m667(lang, owner ? "after_title" : "after_p_title", { name: first }) : thread ? when : pet ? m667(lang, "pair", { pet, name: first }) : m667(lang, "with", { name: first });
  const status = statusText667(m, lang, first);
  const link = (label: string, on: () => void, id: string) => <button key={id} type="button" disabled={!!busy} onClick={on} className="k667-link min-h-[44px] px-1 text-[15px] disabled:opacity-60" data-meet-geste-667={id}>{label}</button>;
  return (
    <div className="rounded-[28px] bg-white p-1.5" data-meet-carte-667={m.status} data-meet-id-667={m.id} data-meet-suite-667={follow ? "1" : undefined}>
      <div className="flex items-center gap-2 rounded-[23px] py-3.5 pl-4 pr-2" style={{ background: "var(--k-tint)" }}>
        <div className="min-w-0 flex-1">
          <p className="k667-eyebrow">{m667(lang, "eyebrow")}</p>
          <div className="mt-0.5 flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {!thread && peer.avatar && <img src={peer.avatar} alt="" width={36} height={36} className="h-9 w-9 shrink-0 rounded-full object-cover" onError={(e) => { e.currentTarget.style.display = "none"; }} data-meet-photo-667="" />}
            <p className="min-w-0 font-display text-[18px] font-bold leading-snug text-ink" data-meet-titre-667="">{title}</p>
          </div>
          {(!thread || follow) && <p className="mt-1 flex items-start gap-1.5 text-[14.5px] font-semibold text-ink"><AppIcon name="clock" size={16} color="var(--k-deep)" className="mt-0.5" />{when}</p>}
          {m.placeLabel && <p className="mt-1 flex items-start gap-1.5 text-[14.5px] font-semibold text-ink"><AppIcon name="pin" size={16} color="var(--k-deep)" className="mt-0.5" /><span className="min-w-0 break-words">{m.placeLabel}</span></p>}
          {m.placeKind === "home" && isOpen667(m) && <p className="mt-1 text-[13.5px] font-semibold leading-snug" style={{ color: "var(--k-deep)" }} data-meet-adresse-cachee-667="">{owner ? m667(lang, "home_safe", { name: first }) : m667(lang, "home_wait")}</p>}
        </div>
        <Rex667 pose={follow ? "happy" : m.status === "ACCEPTED" && !thread ? "gps" : "heart"} size={84} className="shrink-0" />
      </div>
      <div className="px-3 pb-2 pt-3">
        {status && <p className="text-[15.5px] font-semibold leading-snug text-ink" role="status" data-meet-etat-667="">{status}</p>}
        {before && <p className="mt-1 text-[14px] text-ink-muted">{m667(lang, "before", { when: meetWhen667(before.startAt, m.tz, lang, { now, full: false }), place: before.placeLabel })}</p>}
        {m.note && <p className="mt-2 break-words text-[15px] italic text-ink">{m.note}</p>}
        {err && <p className="k667-alert mt-2" role="alert">{err}</p>}
        {!thread ? (
          <Link href={follow && owner ? `${chat}&rencontre=suite` : chat} className="k667-btn mt-2.5 !min-h-[48px] !text-[15px]" data-meet-voir-667="">{follow && owner ? m667(lang, "after_open") : m667(lang, "see")}</Link>
        ) : follow ? (owner ? (
          <button type="button" className="k667-btn mt-1" onClick={() => setWin("after")} data-meet-apres-667="">{m667(lang, "after_open")}</button>
        ) : (
          <>
            <p className="text-[15px] leading-snug text-ink">{m667(lang, pet ? "after_p_body" : "after_p_body0", { pet, name: first })}</p>
            {onDraft && <button type="button" className="k667-btn mt-2.5 !text-[15px]" onClick={() => onDraft(m667(lang, pet ? "draft_available" : "draft_available0", { pet }))} data-meet-dispo-667="">{m667(lang, "after_available")}</button>}
            {m.can.outcome && <div className="mt-1 flex flex-wrap justify-center gap-x-5">{([["happened", "o_happened"], ["postponed", "o_postponed"], ["not_happened", "o_not"]] as const).map(([o, k]) => link(m667(lang, k), () => void act("outcome", { outcome: o }), o))}</div>}
          </>
        )) : ask ? (
          <div className="mt-2 rounded-[20px] bg-tint-soft p-3.5" data-meet-confirmer-667={ask}>
            <p className="font-display text-[16px] font-bold text-ink">{m667(lang, `${ask}_title`)}</p><p className="mt-1 text-[15px] leading-snug text-ink-muted">{m667(lang, `${ask}_body`, { name: first })}</p>
            <button type="button" className="k667-btn mt-3 !min-h-[48px] !text-[15px] disabled:opacity-60" disabled={!!busy} onClick={() => void act(ask)} data-meet-oui-667="">{m667(lang, `${ask}_yes`)}</button>
            <button type="button" className="k667-link mx-auto mt-1 block min-h-[44px] text-[15px]" onClick={() => setAsk("")}>{m667(lang, "keep")}</button>
          </div>
        ) : (
          <>
            {m.can.accept && <button type="button" className="k667-btn mt-2.5 disabled:opacity-60" disabled={!!busy} onClick={() => void act("accept")} data-meet-accepter-667=""><AppIcon name="check" size={20} color="#fff" />{m667(lang, "accept")}</button>}
            {m.status === "ACCEPTED" && <a className="k667-btn k667-btn--soft mt-2.5" href={routeHref667(m)} target="_blank" rel="noopener noreferrer"><AppIcon name="route" size={19} color="currentColor" />{m667(lang, "route")}</a>}
            <div className="mt-1 flex flex-wrap justify-center gap-x-5">
              {/* À moi de répondre : un autre horaire. C'est moi qui ai proposé, ou c'est confirmé : je corrige. */}
              {m.can.reschedule && link(m667(lang, myTurn667(m) ? "other_time" : "edit"), () => setWin("move"), "deplacer")}
              {m.can.decline && link(m667(lang, "decline"), () => setAsk("decline"), "refuser")}
              {m.can.cancel && !m.can.decline && link(m667(lang, "cancel"), () => setAsk("cancel"), "annuler")}
            </div>
          </>
        )}
        {book && !follow && <Link href={book} className="k667-btn k667-btn--soft mt-1.5 !min-h-[48px] !text-[15px]" data-meet-reserver-667="">{m667(lang, "book_direct")}{total && ` · ${total}`}</Link>}
        {thread && (m.status === "ACCEPTED" || done) && <p className="mt-2 pb-1 text-center text-[14px] leading-snug text-ink-muted">{m667(lang, owner ? "pay_note_owner" : "pay_note_provider")}</p>}
      </div>
      {win === "move" && <MeetSheet667 lang={lang} conversationId={m.conversationId} conv={conv || { side: owner ? "owner" : "provider", canPropose: false, tz: m.tz, meet: m, context: null }} peer={peer} move={m} onClose={() => setWin("")} onDone={() => { setWin(""); onChanged(); }} />}
      {win === "after" && <MeetAfter667 key="apres" lang={lang} meet={m} conv={conv} peer={peer} onClose={() => setWin("")} onChanged={onChanged} onAgain={() => setWin("again")} />}
      {win === "again" && conv && <MeetSheet667 lang={lang} conversationId={m.conversationId} conv={conv} peer={peer} onClose={() => setWin("")} onDone={() => { setWin(""); onChanged(); }} />}
    </div>
  );
}

/** « ALORS, CETTE RENCONTRE ? » (propriétaire) : le total exact du serveur, « Continuer ma réservation », et les autres chemins.
 *  On ne suppose jamais qu'elle a eu lieu ; rien n'est débité avant « Payer ». */
export function MeetAfter667({ lang, meet, conv, peer, onClose, onChanged, onAgain }: { lang: string; meet: PreMeet667; conv: MeetConv667 | null; peer: MeetPeer667; onClose: () => void; onChanged: () => void; onAgain?: () => void }) {
  const [step, setStep] = useState<"" | "postponed" | "stop" | "stopped">("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const x = conv?.context || null, first = firstOf(peer.name), pet = petsOf(conv, meet), book = bookHref667(conv, peer), dates = contextDates667(x, lang);
  const total = x?.price ? money667(x.price.amount, pickCurrency667(x.price.currency), lang, { cents: true }) : "";
  const svc = x ? service677(lang as Lang, [x.serviceType], { location: x.serviceLocation, chosen: x.placeChosen667 }, conv?.side === "owner") : "";
  const choosing = !!x?.applicationId && !x.offline && (x.state === "application_waiting_owner" || x.state === "offer_waiting_provider");
  async function say(o: MeetOutcome667, then?: () => void) {
    if (busy) return;
    setBusy(true); setErr("");
    try { if (meet.can.outcome) await actMeet667(meet.id, "outcome", { outcome: o }); trackSiteEvent("cta_click", { label: `rencontre_${o}` }); then?.(); onChanged(); } catch (e) { setErr(meetErr667(e, lang)); } finally { setBusy(false); }
  }
  const line = (k: string, v: string, strong = false) => v && <div className="flex items-baseline justify-between gap-4 py-1.5"><span className="text-[15px] text-ink-muted">{m667(lang, k)}</span><span className={strong ? "k667-price text-[21px]" : "text-right text-[15.5px] font-bold text-ink"} {...(strong ? { "data-meet-total-667": "" } : {})}><Tenu677 text={v} /></span></div>;
  return (
    <Sheet id="apres" title={m667(lang, "eyebrow")} onClose={onClose}>
      <div className="flex items-center gap-2 rounded-[26px] py-4 pl-5 pr-2" style={{ background: "var(--k-tint)" }}>
        <div className="min-w-0 flex-1"><p className="font-display text-[21px] font-bold leading-tight text-ink">{m667(lang, "after_title", { name: first })}</p><p className="mt-1 text-[15.5px] leading-snug text-ink">{m667(lang, pet ? "after_sub" : "after_sub0", { pet, name: first })}</p></div>
        <Rex667 pose="happy" size={104} className="shrink-0" />
      </div>
      <Err text={err} />
      {step === "postponed" ? (
        <div className="mt-4"><p className="mb-2 font-display text-[17px] font-bold text-ink">{m667(lang, "post_title")}</p><div className="k667-list">
          <Row667 icon="calendar" title={m667(lang, "post_move")} sub={m667(lang, "post_move_sub")} onClick={() => void say("postponed", () => { onClose(); onAgain?.(); })} data={{ "data-meet-reportee-667": "" }} />
          <Row667 icon="close" title={m667(lang, "post_not")} sub={m667(lang, "post_not_sub")} onClick={() => void say("not_happened", onClose)} data={{ "data-meet-pas-eu-lieu-667": "" }} /></div></div>
      ) : step === "stop" ? (
        <div className="mt-4 rounded-[24px] bg-white p-4"><p className="font-display text-[17px] font-bold text-ink">{m667(lang, "stop_title")}</p><p className="mt-1 text-[15px] leading-snug text-ink-muted">{m667(lang, "stop_body", { name: first })}</p>
          <button type="button" className="k667-btn mt-3" disabled={busy} onClick={() => void say("stop", () => setStep("stopped"))} data-meet-stop-oui-667="">{m667(lang, "stop_yes")}</button></div>
      ) : step === "stopped" ? <p className="k667-ok mt-4" role="status">{m667(lang, "stopped")}</p> : (
        <>
          <div className="mt-3 rounded-[24px] bg-white px-4 py-3">{line("l_service", svc)}{line("l_dates", dates)}{line("l_total", total, true)}
            {!dates && <p className="py-1 text-[15px] leading-snug text-ink-muted">{m667(lang, "no_dates")}</p>}{dates && !total && <p className="py-1 text-[15px] leading-snug text-ink-muted">{m667(lang, "no_price", { name: first })}</p>}</div>
          {book && <><Link href={book} className="k667-btn mt-3" onClick={() => { if (meet.can.outcome) void actMeet667(meet.id, "outcome", { outcome: "happened" }).catch(() => { /* la réservation continue */ }); trackSiteEvent("cta_click", { label: "rencontre_reserver" }); }} data-meet-continuer-667="">{m667(lang, "continue")}</Link><p className="mt-2 text-center text-[14px] leading-snug text-ink-muted">{m667(lang, "nodebit")}</p></>}
          <div className="k667-list mt-4">
            {choosing && <Row667 icon="calendar" title={m667(lang, "a_dates")} href={`/application/${x!.applicationId}?dates=1`} />}
            {choosing && <Row667 icon="coins" title={m667(lang, "a_price")} href={`/application/${x!.applicationId}?prix=1`} />}
            <Row667 icon="chat" title={m667(lang, "a_chat")} onClick={onClose} />
            {choosing && <Row667 icon="people" title={m667(lang, "a_others")} href={`/application/${x!.applicationId}`} />}
            {meet.can.outcome && <Row667 icon="clock" title={m667(lang, "a_postponed")} onClick={() => setStep("postponed")} data={{ "data-meet-reporter-667": "" }} />}
            {meet.can.outcome && <Row667 icon="close" title={m667(lang, "a_stop")} onClick={() => setStep("stop")} data={{ "data-meet-stop-667": "" }} />}
          </div>
          <p className="mt-3 text-center text-[14px] leading-snug text-ink-muted">{m667(lang, "pay_note_owner")}</p>
        </>
      )}
    </Sheet>
  );
}

/** Dans la conversation, au-dessus des messages : invitation, ou un rappel d'une ligne de la rencontre en cours.
 *  `raw` = la réponse du serveur, telle quelle (la page du chat ne charge ce fichier que si la rencontre est allumée). */
export function MeetThreadTop667({ raw, ...p }: Omit<Parameters<typeof MeetTop667>[0], "conv" | "inThread"> & { raw: unknown; metas: unknown[] }) {
  const conv = parseMeetConv667(raw);
  if (!conv) return null;
  const inThread = !!conv.meet && p.metas.some((x) => String((x as { meetId?: unknown } | null)?.meetId || "") === conv.meet!.id);
  return <MeetTop667 {...p} conv={conv} inThread={inThread} />;
}
/** Le message du fil : LA carte à jour, ou une ligne pour une ancienne rencontre. */
export function MeetThreadCard667({ raw, meta, body, ...p }: { raw: unknown; meta: unknown; body: string; lang: string; conversationId: string; peer: MeetPeer667; onChanged: () => void; onDraft?: (t: string) => void; chooseAbove?: boolean }) {
  const conv = parseMeetConv667(raw), old = parseMeet667(meta);
  if (conv?.meet && old && conv.meet.id === old.id) return <MeetCard667 {...p} meet={{ ...conv.meet, conversationId: conv.meet.conversationId || p.conversationId }} conv={conv} />;
  if (!old) return <div className="k667-sys"><p className="text-[14px] font-semibold leading-snug">{body}</p></div>;
  return <MeetCard667 {...p} meet={{ ...old, conversationId: p.conversationId, status: isOpen667(old) || old.status === "ACCEPTED" ? "EXPIRED" : old.status }} conv={null} />;
}

export function MeetTop667({ lang, conversationId, conv, peer, inThread, reload, chooseAbove, onDraft, openAfter }: {
  lang: string; conversationId: string; conv: MeetConv667; peer: MeetPeer667; inThread: boolean; reload: () => void; chooseAbove: boolean; onDraft?: (t: string) => void; openAfter?: boolean;
}) {
  const KEY = `hps_meet_plus_tard_667:${conversationId}`;
  const [hidden, setHidden] = useState(true);
  const [after, setAfter] = useState(() => !!openAfter && !!conv.meet && isFollowUp667(conv.meet)); // lien déjà traité : rien ne se rouvre
  useEffect(() => { try { setHidden(window.localStorage.getItem(KEY) === "1"); } catch { setHidden(false); } }, [KEY]);
  const m = conv.meet;
  const sheet = after && m && m.side === "owner" ? <MeetAfter667 key="apres" lang={lang} meet={m} conv={conv} peer={peer} onClose={() => setAfter(false)} onChanged={reload} /> : null;
  if (!m) return !hidden && showInvite667(conv) ? <MeetInvite667 lang={lang} conversationId={conversationId} conv={conv} peer={peer} onChanged={reload} showBook={!chooseAbove} onHide={() => { setHidden(true); try { window.localStorage.setItem(KEY, "1"); } catch { /* pour cette visite */ } }} /> : null;
  // La fenêtre garde TOUJOURS la même place dans l'arbre : sinon, une fois la réponse enregistrée (la carte change de forme),
  // elle repartait à zéro et « C'est noté » disparaissait avant d'être lu.
  const closed = isClosed667(m) || (m.status === "COMPLETED" && !isFollowUp667(m));
  const row = closed ? null : !inThread ? (
    <div className="px-3 pb-3 md:px-4"><MeetCard667 lang={lang} meet={m} conv={conv} peer={peer} onChanged={reload} onDraft={onDraft} chooseAbove={chooseAbove} /></div>
  ) : (
    <div className="px-3 pb-2.5 md:px-4">
      <button type="button" className="k667-row !min-h-[52px] !bg-tint-soft !py-2" data-meet-rappel-667="" onClick={() => document.querySelector(`[data-chat-fil-667] [data-meet-id-667="${m.id}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" })}>
        <span className="k667-tile !h-9 !w-9" aria-hidden="true"><AppIcon name="calendar" size={18} color="currentColor" /></span>
        <span className="min-w-0 flex-1 text-left"><b className="block truncate text-[15px] leading-snug">{isFollowUp667(m) ? m667(lang, m.side === "owner" ? "after_title" : "after_p_title", { name: firstOf(peer.name) }) : meetWhen667(m.startAt, m.tz, lang, { full: false })}</b>
          <span className="block truncate text-[13.5px] text-ink-muted">{m667(lang, "eyebrow")} · {isOpen667(m) ? statusText667(m, lang, firstOf(peer.name)) : isFollowUp667(m) ? meetWhen667(m.startAt, m.tz, lang, { full: false }) : m.placeLabel}</span></span>
        <span className="k667-chevron" aria-hidden="true" />
      </button>
    </div>
  );
  return <>{row}{sheet}</>;
}

/** Tableau de bord (une carte, la plus utile) et Réservations › Rendez-vous (toutes), bien distinctes d'une garde payée. */
export function MyMeets667({ lang, all = false, className = "" }: { lang: string; all?: boolean; className?: string }) {
  const [list, setList] = useState<PreMeet667[]>([]);
  const load = useCallback(async () => {
    try { const r = await myMeets667(); setList(forRole667((r.items || []).map(parseMeet667).filter((m): m is PreMeet667 => !!m), getStoredUser()?.role || "owner")); } catch { /* la page reste intacte */ }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const one = pickMeet667(list);
  const shown = all ? list : one ? [one] : [];
  if (!shown.length) return null;
  return (
    <section className={className} data-mes-rencontres-667={shown.length}>
      {all && <h2 className="mb-2 font-display text-[18px] font-bold text-ink">{m667(lang, "section")}</h2>}
      <div className="space-y-3">{shown.map((m) => <MeetCard667 key={m.id} lang={lang} meet={m} conv={null} thread={false} peer={{ name: m.otherName, avatar: m.otherPhoto, id: m.otherId, role: m.otherRole || (m.side === "owner" ? m.providerRole : "owner") }} onChanged={() => void load()} />)}</div>
    </section>
  );
}
