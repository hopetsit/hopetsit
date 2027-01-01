"use client";

// 676 (LEO, 01/01/2027, décision de Daniel) — LA CONVERSATION « HoPetSit » : un fil privé entre la personne et l'équipe, épinglé
// en tête de Messages. Contrat : build_676/contrat_equipe.md ; mêmes phrases que l'app (lib/i18n/team676).
//   · interrupteur éteint, ancien serveur (404) ou panne : `team` est null et RIEN ne s'affiche (ni ligne, ni bouton, ni pastille) ;
//   · logo officiel, pas de fiche, pas de point « en ligne », ni photo, ni réponse citée, ni suppression ; texte simple, sans lien.
import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { AppIcon } from "@/components/AppIcon";
import { Logo } from "@/components/Logo";
import { ApiError, getTeamChat676, readTeamChat676, sendTeamChat676, type TeamChat676, type TeamMsg676 } from "@/lib/api";
import { clockOf663 } from "@/lib/clock663";
import { date667 } from "@/lib/fmt667";
import { t676 } from "@/lib/i18n/team676";
import { w663 } from "@/lib/slot663";
import { addTeam676, joinTeam676, teamErrKey676, teamKey676 } from "@/lib/teamChat676";
import { useSocketEvent } from "@/lib/useSocket";

const visible = () => typeof document === "undefined" || document.visibilityState === "visible";
const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

/** Le fil et son compteur. `open` = le fil est à l'écran. `ready` = le serveur a répondu (ou pas) une première fois. */
export function useTeamChat676(on: boolean, open: boolean) {
  const [team, setTeam] = useState<TeamChat676 | null>(null);
  const [ready, setReady] = useState(false);
  const openRef = useRef(open); openRef.current = open;
  const fullOnce = useRef(false); // première page lue en entier : `hasMore` est alors connu
  const markRead = useCallback(() => { setTeam((t) => (t ? { ...t, unread: 0 } : t)); void readTeamChat676(); }, []);
  // Une réponse remplace le résumé ; les messages déjà à l'écran (direct, page d'avant) restent.
  const load = useCallback(async (full: boolean) => {
    const r = await getTeamChat676(full ? {} : { resume: true });
    const first = full && !fullOnce.current;
    if (full && r) fullOnce.current = true;
    setTeam((t) => (!r ? null : { ...r, messages: joinTeam676(t?.messages || [], r.messages), hasMore: first ? r.hasMore : !!t?.hasMore }));
    setReady(true);
    return r;
  }, []);
  useEffect(() => { if (on) void load(false); }, [on, load]);
  useEffect(() => { if (on && open) void load(true).then((r) => { if (r?.unread && visible()) markRead(); }); }, [on, open, load, markRead]);
  useEffect(() => {
    if (!on) return;
    const back = () => { if (visible()) void load(openRef.current).then((r) => { if (openRef.current && r?.unread) markRead(); }); };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [on, load, markRead]);
  useSocketEvent<{ message?: TeamMsg676; unread?: number; canWrite?: boolean }>("team:message", (d) => {
    const m = d?.message;
    if (!m?.id) return;
    if (!team) { void load(openRef.current); return; }
    setTeam((t) => (t ? addTeam676(t, m, { unread: d.unread, canWrite: d.canWrite }) : t));
    if (openRef.current && visible() && m.from === "team") markRead();
  });
  useSocketEvent<unknown>("team:read", () => setTeam((t) => (t ? { ...t, unread: 0 } : t)));
  return { team, setTeam, ready, load };
}

/** La ligne épinglée. Même forme que les autres, logo officiel à la place de la photo. */
export function TeamRow676({ team, lang, active, onOpen }: { team: TeamChat676; lang: string; active: boolean; onOpen: () => void }) {
  const d = team.lastAt ? new Date(team.lastAt) : null;
  return (
    <div className="relative rounded-[24px] bg-white" style={active ? { background: "var(--k-tint)" } : undefined} data-equipe-ligne-676="">
      <button type="button" onClick={onOpen} aria-current={active ? "true" : undefined} className="flex min-h-[78px] w-full items-center gap-3 rounded-[24px] px-3.5 py-3 text-left">
        <Logo size={52} />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-2">
            <span className="truncate font-display text-[16px] font-bold text-ink">{t676(lang, "team676_name")}</span>
            {d && <span className="shrink-0 text-[12.5px] font-semibold text-ink-muted">{sameDay(d, new Date()) ? clockOf663(d, lang) : date667(d, lang, { year: false })}</span>}
          </span>
          <span className="mt-0.5 flex items-center gap-1.5 text-[14.5px] text-ink-muted">
            <span className={`min-w-0 flex-1 truncate ${team.unread > 0 ? "font-bold text-ink" : ""}`}>{team.lastText || t676(lang, "team676_sub")}</span>
            {team.unread > 0 && <span className="k667-count">{team.unread}</span>}
          </span>
        </span>
      </button>
    </div>
  );
}

/** Aucun message encore, mais la personne peut écrire la première : une entrée discrète en bas de la liste. */
export function TeamStart676({ lang, onOpen }: { lang: string; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className="k667-link mx-auto flex min-h-[48px] items-center gap-2 px-3 text-[15px]" data-equipe-ecrire-676="">
      <Logo size={26} />{t676(lang, "team676_start")}
    </button>
  );
}

export function TeamThread676({ chat, lang, backLabel, sendLabel, onBack, onClosed }: {
  chat: ReturnType<typeof useTeamChat676>; lang: string; backLabel: string; sendLabel: string; onBack: () => void; /** Le serveur a éteint le fil. */ onClosed: () => void;
}) {
  const { team, setTeam } = chat;
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [older, setOlder] = useState(false);
  const key = useRef({ text: "", key: "" });
  const box = useRef<HTMLDivElement>(null);
  const keep = useRef<number | null>(null); // page d'avant : la lecture ne saute pas
  const list = team?.messages || [];
  const last = list[list.length - 1];
  // Téléphone : ouvert depuis le bas de la liste, l'en-tête et la phrase de sécurité restent visibles.
  useEffect(() => { if (window.innerWidth < 768) window.scrollTo({ top: 0 }); }, []);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    if (keep.current != null) { el.scrollTop = el.scrollHeight - keep.current; keep.current = null; } else el.scrollTop = el.scrollHeight;
  }, [list.length, last?.id]);

  async function more() {
    const el = box.current;
    if (!team?.hasMore || older || !list[0] || !el) return;
    setOlder(true);
    const r = await getTeamChat676({ before: list[0].id });
    if (r) { keep.current = el.scrollHeight - el.scrollTop; setTeam((t) => (t ? { ...t, messages: joinTeam676(r.messages, t.messages), hasMore: r.hasMore } : t)); }
    setOlder(false);
  }
  async function send() {
    const text = draft.trim();
    if (!text || busy || !team) return;
    if (text.length > team.maxLength) { setErr(t676(lang, "team676_too_long")); return; }
    if (key.current.text !== text) key.current = { text, key: teamKey676() };
    setBusy(true); setErr("");
    try {
      const r = await sendTeamChat676(text, key.current.key);
      key.current = { text: "", key: "" };
      setDraft("");
      if (r?.message?.id) setTeam((t) => (t ? addTeam676(t, r.message) : t));
    } catch (e) {
      const code = e instanceof ApiError ? String((e.details as { code?: string } | null)?.code || "") : "";
      if (code === "TEAM_CHAT_OFF") { setTeam(null); onClosed(); return; }
      if (code === "TEAM_CHAT_CANNOT_WRITE") setTeam((t) => (t ? { ...t, canWrite: false } : t));
      const k = teamErrKey676(code);
      if (k) setErr(t676(lang, k)); // le texte reste dans le champ
    } finally { setBusy(false); }
  }

  return (
    <>
      <div className="flex min-w-0 items-center gap-2.5 px-2.5 py-2.5 md:px-4" data-equipe-tete-676="">
        <button type="button" onClick={onBack} aria-label={backLabel} title={backLabel} className="grid h-11 w-9 shrink-0 place-items-center rounded-full md:hidden">
          <span className="k667-chevron !m-0 !rotate-[225deg]" aria-hidden="true" />
        </button>
        <Logo size={44} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-display text-[16.5px] font-bold leading-tight text-ink">{t676(lang, "team676_name")}</span>
          <span className="block truncate text-[13px] font-semibold text-ink-muted">{t676(lang, "team676_sub")}</span>
        </span>
      </div>
      <p className="mx-3 mb-2.5 rounded-[18px] px-4 py-2.5 text-center text-[13.5px] font-semibold leading-snug md:mx-4" style={{ background: "var(--k-tint)", color: "var(--k-deep)" }} data-equipe-securite-676="">{t676(lang, "team676_safe")}</p>
      <div ref={box} onScroll={(e) => { if (e.currentTarget.scrollTop < 60) void more(); }} className="min-h-0 flex-1 space-y-2.5 overflow-y-auto bg-tint-soft p-3 md:p-5" data-equipe-fil-676="">
        {list.map((m, i) => {
          const day = new Date(m.createdAt), before = i > 0 ? new Date(list[i - 1].createdAt) : null, mine = m.from === "user";
          return (
            <Fragment key={m.id}>
              {(!before || !sameDay(before, day)) && <p className="py-1 text-center text-[12.5px] font-bold text-ink-muted">{sameDay(day, new Date()) ? w663(lang, "form663_s_today") : date667(day, lang, { weekday: true, year: day.getFullYear() !== new Date().getFullYear() })}</p>}
              <div className={`flex ${mine ? "justify-end" : "justify-start"}`} data-equipe-msg-676={m.from}>
                <div className={`max-w-[85%] px-4 py-2.5 text-[15.5px] leading-snug text-ink ${mine ? "rounded-[20px] rounded-br-[6px]" : "rounded-[20px] rounded-bl-[6px] bg-white"}`} style={mine ? { background: "var(--k-tile)" } : undefined}>
                  <div className="whitespace-pre-wrap break-words">{m.text}</div>
                  <div className={`mt-1 text-[12px] font-semibold ${mine ? "text-right" : "text-ink-muted"}`} style={mine ? { color: "var(--k-deep)" } : undefined}>{clockOf663(day, lang)}</div>
                </div>
              </div>
            </Fragment>
          );
        })}
        {last?.from === "user" && <p className="pt-0.5 text-center text-[13.5px] font-semibold text-ink-muted" data-equipe-bientot-676="">{t676(lang, "team676_soon")}</p>}
      </div>
      {err && <p className="k667-alert mx-3 mt-2.5" role="alert">{err}</p>}
      {team?.canWrite && (
        <form onSubmit={(e) => { e.preventDefault(); void send(); }} className="flex items-end gap-2 p-2.5 md:p-3.5">
          <textarea value={draft} rows={1} onChange={(e) => { setDraft(e.target.value); if (err) setErr(""); }} placeholder={t676(lang, "team676_hint")} aria-label={t676(lang, "team676_hint")}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia("(hover: hover)").matches) { e.preventDefault(); void send(); } }}
            ref={(el) => { if (el) { el.style.height = "auto"; el.style.height = `${Math.min(132, Math.max(48, el.scrollHeight + 2))}px`; } }}
            className="min-h-[48px] min-w-0 flex-1 resize-none rounded-[24px] border border-line bg-tint-soft px-4 py-[11px] text-[16px] leading-snug" data-equipe-champ-676="" />
          <button type="submit" disabled={busy || !draft.trim()} className="k667-btn !min-h-[48px] !w-auto shrink-0 !px-5 !text-[15px]" aria-label={sendLabel}>{busy ? <AppIcon name="clock" size={19} color="currentColor" /> : sendLabel}</button>
        </form>
      )}
    </>
  );
}
