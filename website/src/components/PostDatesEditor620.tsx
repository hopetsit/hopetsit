"use client";

// 24/10/2026 (620, LEO — §B.2) : poser les dates d'une demande « à prévoir » depuis la page des candidatures.
// 17/12/2026 (667, LEO — cas réel de Nina, Paris) : les CHANGER aussi quand elles sont déjà posées et que la demande n'est
// pas payée, avec l'ancien et le nouveau prix de chaque candidat AVANT d'enregistrer. PATCH /posts/:id : le serveur
// recalcule les candidatures en attente et prévient les candidats. Le NOMBRE D'ANIMAUX se change au même endroit (Nina :
// deux chihuahuas, la demande disait 1) ; seul, il part sans toucher aux dates. Hooks en tête, aucun retour conditionnel avant.

import { useEffect, useMemo, useRef, useState } from "react";
import { AppIcon } from "@/components/AppIcon";
import { SignatureButton } from "@/components/SignatureButton";
import type { Lang } from "@/lib/i18n/langs";
import { d620 } from "@/lib/i18n/dates620";
import { ApiError, applicationId, applicationProvider, updatePostDates620, type ApplicationItem, type RequestPost } from "@/lib/api";
import { dateModeOf620, datesValid620 } from "@/lib/services620";
import { c2610 } from "@/lib/i18n/cand2610";
import { p0412 } from "@/lib/i18n/pay0412";
import { u667 } from "@/lib/i18n/us667";
import { errText667 } from "@/lib/err667";
import { money667 } from "@/lib/fmt667";
import { petsOf0612 } from "@/lib/pet0612";
import { localDay663 } from "@/lib/slot663";
import { pay667 } from "@/lib/i18n/pay667";
import { readDatesResult667, type DatesResult667 } from "@/lib/payState667";
import { datesPayload667, isWalk667, postDays667, postTime667, previewDates667, sameDates667, type DatesPayload667, type PriceMove667 } from "@/lib/datesPreview667";

/** « 112,00 € → 160,00 € » pour chaque candidat (avant d'enregistrer, puis après, avec les vrais prix du serveur). */
export function PriceMoves667({ moves, apps, lang, title }: { moves: PriceMove667[]; apps: ApplicationItem[]; lang: string; title?: string }) {
  if (!moves.length) return null;
  const nameOf = (id: string) => (applicationProvider(apps.find((a) => applicationId(a) === id) || ({} as ApplicationItem)).who?.name || "").split(" ")[0];
  return (
    <div className="mt-3 rounded-[20px] p-3" style={{ background: "var(--z-tint-soft)" }} data-prix-avant-apres-667="" aria-live="polite">
      {title && <p className="mb-2 text-[14px] font-bold">{title}</p>}
      <ul className="space-y-2">
        {moves.map((m) => {
          const same = m.before != null && m.after != null && Math.abs(m.before - m.after) < 0.005;
          return (
            <li key={m.id} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5" data-move-667={m.id}>
              <span className="text-[15px] font-bold">{nameOf(m.id)}</span>
              <span className="text-[15px]">
                {m.before != null && !same && (
                  <><span className="sr-only">{u667(lang, "dates_before")} </span><s className="text-ink-muted">{money667(m.before, m.currency, lang, { cents: true })}</s><span aria-hidden="true"> → </span></>
                )}
                <span className="sr-only">{u667(lang, "dates_after")} </span>
                <b className="k667-price">{m.after == null ? u667(lang, "dates_price_tbc") : `${m.exact ? "" : "≈ "}${money667(m.after, m.currency, lang, { cents: true })}`}</b>
                {same && <span className="ml-1.5 text-[13px] font-semibold text-ink-muted">{u667(lang, "dates_same")}</span>}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Après l'enregistrement : le candidat DÉJÀ choisi (ancien → nouveau total, ou choix annulé) et les prix négociés tombés. */
export function datesNotes667(lang: string, r: DatesResult667 | undefined, nameOf: (id: string) => string, currency: string): string[] {
  if (!r) return [];
  const out: string[] = [];
  const c = r.chosen;
  if (c) {
    const name = nameOf(c.applicationId);
    if (c.released) out.push(pay667(lang, "chosen_released", { name }));
    else if (!c.updated) out.push(pay667(lang, "chosen_failed", { name }));
    else if (c.before != null && c.after != null) out.push(pay667(lang, "chosen_moved", { name, before: money667(c.before, currency, lang, { cents: true }), after: money667(c.after, currency, lang, { cents: true }) }));
  }
  if (r.deals > 0) out.push(pay667(lang, r.deals === 1 ? "deals_1" : "deals_n", { n: r.deals }));
  if (r.rule) out.push(r.rule);
  if (r.pets) out.push(u667(lang, "pets_saved", { n: r.pets }));
  return out;
}
export function DatesNotes667({ notes }: { notes: string[] }) {
  if (!notes.length) return null;
  return (
    <ul className="mt-3 space-y-1.5 rounded-[20px] p-3.5 text-[15px] font-bold leading-snug" style={{ background: "#FFEBB5", color: "#5E3A00" }} role="status" data-dates-choisi-667="">
      {notes.map((n) => <li key={n}>{n}</li>)}
    </ul>
  );
}

export function PostDatesEditor620({
  post, lang, onSaved, onCancel, startLabel, endLabel, applications,
}: {
  post: RequestPost;
  lang: Lang;
  onSaved: (p: RequestPost, moves?: PriceMove667[], result?: DatesResult667) => void;
  onCancel?: () => void;
  startLabel: string;
  endLabel: string;
  /** 667 — candidats de la demande : leurs prix avant / après s'affichent dès que les dates changent. */
  applications?: ApplicationItem[];
}) {
  const days0 = postDays667(post);
  const isWalk = isWalk667(post);
  const dated = dateModeOf620(post) !== "tbd" && !!post.startDate;
  const [mode, setMode] = useState<"exact" | "approx">(post.dateMode === "approx" ? "approx" : "exact");
  const [start, setStart] = useState(days0.start);
  const [end, setEnd] = useState(days0.end);
  const [time, setTime] = useState(postTime667(post) || "10:00");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [moves, setMoves] = useState<PriceMove667[]>([]);
  const [asking, setAsking] = useState(false);
  const asked = useRef(0);
  // Jamais moins que les fiches jointes à la demande : retirer un animal précis se fait sur sa fiche, pas avec un compteur.
  const pets0 = petsOf0612(post as never);
  const minPets = Math.max(1, pets0.pets.length), count0 = Math.max(minPets, pets0.count);
  const [count, setCount] = useState(count0);
  const petsMoved = count !== count0;
  const id = String(post.id || post._id || "");
  const today = localDay663(new Date());
  const endDay = isWalk ? start : end;
  const draft = useMemo<DatesPayload667 | null>(
    () => (start && endDay && datesValid620(isWalk ? "exact" : mode, start, endDay) ? datesPayload667(post, { mode, start, end: endDay, time }) : null),
    [post, mode, start, endDay, time, isWalk],
  );
  const same = dated && !!draft && sameDates667(post, draft) && (isWalk || mode === (post.dateMode === "approx" ? "approx" : "exact"));
  const apps = applications;

  // Prix avant / après : demandés au serveur dès que les dates sont complètes et différentes (une pause de 450 ms).
  useEffect(() => {
    const n = ++asked.current;
    if (!draft || same || !apps || !apps.some((a) => a.status === "pending" || a.status === "accepted")) { setMoves([]); setAsking(false); return; }
    setAsking(true);
    const t = window.setTimeout(() => {
      void previewDates667(post, apps, draft).then((l) => { if (asked.current === n) { setMoves(l); setAsking(false); } });
    }, 450);
    return () => window.clearTimeout(t);
  }, [draft, same, apps, post]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    const petsOnly = petsMoved && (same || (!dated && !start && !endDay));
    if (petsOnly) { /* les dates ne bougent pas */ } else if (!start || !endDay || (isWalk && !/^\d{2}:\d{2}$/.test(time))) return setErr(d620(lang, "dates_period_required"));
    if (!petsOnly && !draft) return setErr(d620(lang, "dates_order"));
    if (same && !petsMoved) { onCancel?.(); return; }
    const dates = petsOnly ? null : draft;
    setBusy(true);
    try {
      let result: DatesResult667 | undefined;
      const updated = await updatePostDates620(id, dates, (raw) => { result = { ...readDatesResult667(raw), pets: petsMoved ? count : null, petsOnly }; }, petsMoved ? count : undefined);
      onSaved({ ...post, ...updated, animalCount: updated.animalCount || count, ...(dates ? { dateMode: updated.dateMode || dates.dateMode, startDate: updated.startDate || dates.startDate, endDate: updated.endDate || dates.endDate, startDay: updated.startDay || dates.startDay, endDay: updated.endDay || dates.endDay, dayOnly: updated.dayOnly ?? dates.dayOnly } : {}) }, dates ? moves : [], result);
    } catch (ex) {
      const code = String((ex instanceof ApiError && (ex.details as { code?: string } | null)?.code) || "");
      setErr(code === "PAYMENT_IN_PROGRESS" ? pay667(lang, "in_progress") : code === "POST_PAID_LOCKED" ? p0412(lang, "err_already_paid") : ex instanceof ApiError && (ex.status === 0 || ex.status >= 500) ? errText667(ex, lang) : ex instanceof ApiError && ex.message && !/^request failed/i.test(ex.message) && code === "START_IN_PAST" ? ex.message : dates ? d620(lang, "editor_error") : errText667(ex, lang));
    } finally {
      setBusy(false);
    }
  }

  const field = "mt-1 w-full rounded-[16px] border px-3 text-[16px] font-semibold min-h-[48px]";
  return (
    <form onSubmit={save} data-testid="dates-editor-620" className="mt-3 rounded-[24px] bg-white p-4">
      <p className="flex items-center gap-2 text-[16px] font-bold">
        <span className="k667-tile" aria-hidden="true"><AppIcon name="calendar" size={18} color="currentColor" /></span>
        {d620(lang, "editor_title")}
      </p>
      {!isWalk && (
        <div className="k667-seg mt-3" role="radiogroup" aria-label={d620(lang, "editor_title")}>
          {(["exact", "approx"] as const).map((m) => (
            <button key={m} type="button" role="radio" aria-checked={mode === m} data-mode={m} onClick={() => setMode(m)}>{d620(lang, `mode_${m}`)}</button>
          ))}
        </div>
      )}
      <div className="mt-3 grid grid-cols-1 gap-3 min-[400px]:grid-cols-2" data-walk-time-2610={isWalk ? "" : undefined}>
        <label className="block min-w-0">
          <span className="block text-[13px] font-bold">{isWalk ? c2610(lang, "date_label") : mode === "approx" ? d620(lang, "approx_from") : startLabel}</span>
          <input type="date" value={start} min={today} onChange={(e) => { const v = e.target.value; setStart(v); if (v && (!end || end < v)) setEnd(v); }} data-testid="editor-start-620" className={field} />
        </label>
        {isWalk ? (
          <label className="block min-w-0">
            <span className="block text-[13px] font-bold">{c2610(lang, "time_label")}</span>
            <input type="time" value={time} step={900} onChange={(e) => setTime(e.target.value)} data-testid="editor-time-2610" className={field} />
          </label>
        ) : (
          <label className="block min-w-0">
            <span className="block text-[13px] font-bold">{mode === "approx" ? d620(lang, "approx_to") : endLabel}</span>
            <input type="date" value={end} min={start || today} onChange={(e) => setEnd(e.target.value)} data-testid="editor-end-620" className={field} />
          </label>
        )}
      </div>
      <div className="mt-3 flex items-center justify-between gap-3" role="group" aria-label={u667(lang, "pets_count")} data-animaux-667={count}>
        <span className="text-[15px] font-bold">{u667(lang, "pets_count")}</span>
        <span className="flex items-center gap-1">
          {([[-1, "pets_less", "−", count <= minPets], [1, "pets_more", "+", count >= 50]] as const).map(([d, k, sign, off], i) => (
            <button key={k} type="button" aria-label={u667(lang, k)} disabled={off} onClick={() => setCount((c) => Math.min(50, Math.max(minPets, c + d)))}
              className="k667-step" style={{ order: i * 2 }}>{sign}</button>
          ))}
          <output className="w-9 text-center text-[19px] font-extrabold" style={{ order: 1 }} aria-live="polite">{count}</output>
        </span>
      </div>
      {asking && !moves.length && <p className="mt-3 text-[14px] font-semibold text-ink-muted" role="status">{u667(lang, "dates_recalc")}</p>}
      {!same && moves.length > 0 && <PriceMoves667 moves={moves} apps={apps || []} lang={lang} />}
      {dated && !same && moves.length > 0 && <p className="mt-2 text-[13px] leading-snug text-ink-muted">{u667(lang, "dates_change_sub")}</p>}
      {err && <p role="alert" className="k667-alert mt-3">{err}</p>}
      <div className="mt-4">
        <SignatureButton tone="owner" icon="check" type="submit" label={busy ? d620(lang, "editor_saving") : petsMoved ? u667(lang, "pets_save") : d620(lang, "editor_save")} loading={busy} disabled={busy || (dated && same && !petsMoved)} />
        {onCancel && (
          <button type="button" onClick={onCancel} className="k667-link mx-auto mt-1 flex min-h-[44px] items-center justify-center px-3 text-[14px]">
            {d620(lang, "editor_cancel")}
          </button>
        )}
      </div>
    </form>
  );
}

export default PostDatesEditor620;
