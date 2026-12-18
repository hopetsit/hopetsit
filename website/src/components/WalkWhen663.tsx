"use client";

// 663 (LEO, 12/12/2026 — cahier de Daniel après l'essai sur deux téléphones, §2 « Rends la date et l'heure de
// publication évidentes ») — « Quand ? » d'une PROMENADE, en trois blocs bien séparés, comme dans l'app
// (frontend/lib/views/pet_owner/reservation_request/widgets/walk_when663.dart) :
//   Jour            : Aujourd'hui · Demain · Choisir une date   (+ la date complète choisie, en clair)
//   Heure de départ : Dès que possible · Dans 30 min (l'heure obtenue) · Choisir une heure   (aujourd'hui)
//                     Choisir une heure                                                      (autre jour)
//                     + le délai avant le départ (« Départ dans 30 min »), distinct de la durée
//                     + la correction quand le départ est déjà passé
//   Durée           : 30 min · 1 h · 1 h 30 · … (vert promeneur)
// Mêmes mots que l'app (lib/i18n/app663.ts, recopié de l'app). Composant contrôlé : jour, mode, heure et durée
// vivent dans la page ; ici seulement l'ouverture des deux sélecteurs. Tous les hooks en tête (règle de l'équipe).
// Zéro gris : encres chaudes, filets et fonds teintés orange (propriétaire), vert promeneur pour la durée.
import { useRef, useState } from "react";
import { AppIcon, type AppIconName } from "@/components/AppIcon";
import {
  WALK_DURATIONS_663, asapStart663, clockOf663, clockText663, dayKind663, dayPlus663, dayText663, durationText663,
  in30Start663, leadText663, localDay663, parseDay663, w663, walkStartAt663, type WalkStartMode663,
} from "@/lib/slot663";
import { s663 } from "@/lib/i18n/site663";

const OWNER = "#CF3A0B";
const OWNER_DARK = "#A82E06";
const OWNER_PALE = "#FFEBDE";
const LINE = "#FFC49F";
const WALKER = "#078A3C";
const ERR = "#E22F2F";
const ERR_DARK = "#C82525";

export type WalkWhenProps663 = {
  lang: string;
  /** Horloge de la page (rafraîchie toutes les 20 s) : « Dans 30 min · 15 h 25 » suit l'heure qui passe. */
  now: Date;
  /** Jour choisi « AAAA-MM-JJ » (jour LOCAL), '' = rien. */
  day: string;
  mode: WalkStartMode663;
  /** Heure choisie « HH:MM » (mode « at »). */
  time: string;
  /** Durée en minutes (0 = rien de choisi). */
  duration: number;
  /** Le départ choisi est déjà passé (au moment de publier, ou refus du serveur) : la correction s'affiche. */
  past: boolean;
  /** Le bouton a été appuyé sans jour / sans heure / sans durée : le bloc se marque (cadre rouge) et dit ce qui
   *  manque, dans le bloc même (message '' = rien à signaler). */
  missingDay?: string;
  missingTime?: string;
  missingDuration?: string;
  onDay: (day: string) => void;
  onMode: (mode: WalkStartMode663) => void;
  onTime: (hhmm: string) => void;
  onDuration: (minutes: number) => void;
  /** « Dès que possible · 15 h 10 » de l'encadré « heure passée » : jour = aujourd'hui, mode = dès que possible. */
  onFixAsap: () => void;
};

function Chip({ on, onClick, children, testId, color = OWNER, icon }: { on: boolean; onClick: () => void; children: React.ReactNode; testId: string; color?: string; icon?: AppIconName }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      data-testid={testId}
      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 text-[14px] font-bold leading-tight transition active:scale-[0.97]"
      style={on ? { background: color, color: "#fff", boxShadow: `inset 0 0 0 1.5px ${color}` } : { background: "#fff", color: "#210702", boxShadow: "0 8px 24px -16px rgba(124,34,4,.28)" }}
    >
      {icon && <AppIcon name={icon} size={16} color={on ? "#fff" : OWNER_DARK} />}
      <span>{children}</span>
    </button>
  );
}

function Block({ icon, title, error, missing, missKey, children, testId }: { icon: AppIconName; title: string; error?: boolean; missing?: string; missKey?: string; children: React.ReactNode; testId: string }) {
  return (
    <div data-testid={testId} className="rounded-[18px] p-3" style={{ background: "#FFF6ED", boxShadow: error || missing ? `inset 0 0 0 2px ${ERR}` : `inset 0 0 0 1px ${LINE}` }}>
      <p className="flex items-center gap-2 text-[14.5px] font-extrabold leading-tight" style={{ color: "#210702" }}>
        <AppIcon name={icon} size={18} color={OWNER_DARK} />
        <span>{title}</span>
      </p>
      <div className="mt-2.5">{children}</div>
      {missing ? <p className="mt-2 text-[13px] font-bold leading-snug" style={{ color: ERR_DARK }} role="alert" data-testid={missKey}>{missing}</p> : null}
    </div>
  );
}

function Pill({ icon, text, testId }: { icon: AppIconName; text: string; testId: string }) {
  return (
    <p data-testid={testId} className="mt-2.5 inline-flex max-w-full items-center gap-2 rounded-full px-3 py-2 text-[14px] font-bold leading-snug" style={{ background: OWNER_PALE, color: OWNER_DARK }}>
      <AppIcon name={icon} size={16} color={OWNER_DARK} />
      <span className="min-w-0">{text}</span>
    </p>
  );
}

export default function WalkWhen663(p: WalkWhenProps663) {
  const [pickDay, setPickDay] = useState(false);
  const [pickTime, setPickTime] = useState(false);
  const dayRef = useRef<HTMLInputElement>(null);
  const timeRef = useRef<HTMLInputElement>(null);

  const { lang, now } = p;
  const kind = dayKind663(p.day, now);
  const hasDay = kind !== "";
  const today = kind === "today";
  const dayDate = parseDay663(p.day);
  const start = walkStartAt663({ day: p.day, mode: p.mode, time: p.time, now });
  const asap = clockOf663(asapStart663(now), lang);
  const in30 = clockOf663(in30Start663(now), lang);
  const tm = /^(\d{2}):(\d{2})$/.exec(p.time || "");
  const timeLabel = p.mode === "at" && tm ? clockText663(Number(tm[1]), Number(tm[2]), lang) : "";
  const lead = start && today ? leadText663(start, now, lang) : "";
  const todayKey = localDay663(now);
  // Sélecteur de date ouvert : jour « autre », ou la puce vient d'être touchée.
  const showDayInput = pickDay || kind === "other";
  const showTimeInput = hasDay && (pickTime || p.mode === "at");

  /** Ouvre le sélecteur natif quand le navigateur le permet (sinon le champ a le focus : un appui l'ouvre). */
  function openPicker(ref: React.RefObject<HTMLInputElement>) {
    window.setTimeout(() => {
      const el = ref.current;
      if (!el) return;
      try { el.focus({ preventScroll: true }); } catch { /* champ absent */ }
      try { (el as HTMLInputElement & { showPicker?: () => void }).showPicker?.(); } catch { /* navigateur sans showPicker */ }
    }, 30);
  }
  // « Choisir une heure » : le champ s'ouvre, RIEN n'est choisi à la place de la personne (plus d'heure pré-remplie :
  // c'était la cause du départ déjà passé du 12/12). L'heure reste obligatoire tant qu'elle n'est pas saisie.
  function choosePickTime() {
    setPickTime(true);
    if (p.mode !== "at") p.onMode("at");
    openPicker(timeRef);
  }

  return (
    <div data-testid="walk-when-663" className="space-y-2.5">
      {/* ── Jour ── */}
      <Block icon="calendar" title={w663(lang, "form663_day")} missing={p.missingDay} missKey="miss-wday-652" testId="walk-day-663">
        <div className="flex flex-wrap gap-2">
          <Chip on={kind === "today"} testId="walk-today-663" onClick={() => { setPickDay(false); p.onDay(todayKey); }}>{w663(lang, "form663_today")}</Chip>
          <Chip on={kind === "tomorrow"} testId="walk-tomorrow-663" onClick={() => { setPickDay(false); p.onDay(dayPlus663(now, 1)); }}>{w663(lang, "form663_tomorrow")}</Chip>
          <Chip on={kind === "other"} icon="calendar" testId="walk-pick-date-663" onClick={() => { setPickDay(true); openPicker(dayRef); }}>{w663(lang, "form663_pick_date")}</Chip>
        </div>
        {showDayInput && (
          <input
            ref={dayRef}
            type="date"
            aria-label={w663(lang, "form663_pick_date")}
            data-testid="walk-date-input-663"
            min={todayKey}
            value={p.day}
            onChange={(e) => p.onDay(e.target.value)}
            className="mt-2.5 block min-h-[44px] w-full max-w-[240px] rounded-xl bg-white px-3 py-2 text-[15px] font-semibold text-ink focus:outline-none"
            style={{ boxShadow: "0 8px 24px -16px rgba(124,34,4,.28)" }}
          />
        )}
        {dayDate && (
          <p data-testid="walk-day-value-663" className="mt-2.5 text-[16.5px] font-extrabold leading-snug" style={{ color: "#210702" }}>
            {dayText663(dayDate, now, lang)}
          </p>
        )}
      </Block>

      {/* ── Heure de départ ── */}
      <Block icon="clock" title={w663(lang, "form663_start")} error={p.past} missing={p.past ? "" : p.missingTime} missKey="miss-wtime-652" testId="walk-start-663">
        {!hasDay ? (
          <p className="text-[13.5px] font-semibold leading-snug" style={{ color: "#6A3825" }}>{w663(lang, "form663_choose_time_hint")}</p>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              {(today || p.mode === "asap" || p.mode === "in30") && (
                <>
                  <Chip on={p.mode === "asap"} testId="walk-asap-663" onClick={() => { setPickTime(false); p.onMode("asap"); }}>{w663(lang, "form663_asap")}</Chip>
                  <Chip on={p.mode === "in30"} testId="walk-in30-663" onClick={() => { setPickTime(false); p.onMode("in30"); }}>{`${w663(lang, "form663_in30")} · ${in30}`}</Chip>
                </>
              )}
              <Chip on={p.mode === "at" && !!timeLabel} icon="clock" testId="walk-pick-time-663" onClick={choosePickTime}>
                {p.mode === "at" && timeLabel ? timeLabel : w663(lang, "form663_pick_time")}
              </Chip>
            </div>
            {showTimeInput && (
              <input
                ref={timeRef}
                type="time"
                step={300}
                aria-label={w663(lang, "form663_pick_time")}
                data-testid="walk-time-input-663"
                value={p.mode === "at" ? p.time : ""}
                onChange={(e) => { p.onTime(e.target.value); p.onMode("at"); }}
                className="mt-2.5 block min-h-[44px] w-full max-w-[160px] rounded-xl bg-white px-3 py-2 text-[15px] font-semibold text-ink focus:outline-none"
                style={{ boxShadow: `inset 0 0 0 1.5px ${p.past ? ERR : LINE}` }}
              />
            )}
            {p.mode === "asap" && !p.past ? (
              <Pill icon="walker" testId="walk-asap-hint-663" text={w663(lang, "form663_asap_hint", { time: asap })} />
            ) : lead && !p.past ? (
              <Pill icon="clock" testId="walk-lead-663" text={lead} />
            ) : p.mode === "at" && timeLabel && !p.past ? (
              <Pill icon="walker" testId="walk-at-hint-663" text={w663(lang, "form663_at_hint", { time: timeLabel })} />
            ) : null}
            {p.past && (
              <div data-testid="walk-past-663" role="alert" className="mt-2.5 rounded-2xl bg-white p-3" style={{ boxShadow: `inset 0 0 0 1.5px ${ERR}` }}>
                <p className="text-[14.5px] font-extrabold leading-snug" style={{ color: ERR_DARK }}>{w663(lang, "form663_past_title")}</p>
                <p className="mt-0.5 text-[13.5px] font-semibold leading-snug" style={{ color: "#6A3825" }}>{w663(lang, "form663_past_body")}</p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <Chip on testId="walk-past-asap-663" onClick={() => { setPickTime(false); p.onFixAsap(); }}>{w663(lang, "form663_past_asap", { time: asap })}</Chip>
                  <Chip on={false} testId="walk-past-pick-663" onClick={choosePickTime}>{w663(lang, "form663_past_pick")}</Chip>
                </div>
              </div>
            )}
          </>
        )}
      </Block>

      {/* ── Durée ── */}
      <Block icon="route" title={w663(lang, "form663_duration")} missing={p.missingDuration} missKey="miss-wdur-652" testId="walk-duration-663">
        <div className="flex flex-wrap gap-2">
          {WALK_DURATIONS_663.map((m) => (
            <Chip key={m} on={p.duration === m} color={WALKER} testId={`walk-dur-${m}-663`} onClick={() => p.onDuration(m)}>{durationText663(m, lang)}</Chip>
          ))}
        </div>
      </Block>
    </div>
  );
}

/** Ligne du lieu retenu, écrite en clair, avec « Changer » : « Pego · 03780 — ta position actuelle ». */
export function PlaceLine663({ lang, city, postal, source, locating, onChange, onUseGps, denied }: {
  lang: string; city: string; postal: string;
  /** D'où vient le lieu : position du navigateur, ville du profil, lieu choisi à la main ; '' = inconnu. */
  source: "" | "gps" | "profile" | "manual";
  locating?: boolean;
  onChange: () => void;
  /** Présent = bouton « Utiliser ma position » (la personne n'a pas encore partagé sa position). */
  onUseGps?: () => void;
  denied?: boolean;
}) {
  const place = [city.trim(), postal.trim()].filter(Boolean).join(" · ");
  const src = locating ? w663(lang, "form663_locating")
    : source === "gps" ? w663(lang, "form663_place_gps")
      : source === "profile" ? w663(lang, "form663_place_profile")
        : source === "manual" ? w663(lang, "form663_place_chosen") : "";
  return (
    <div data-testid="place-line-663" data-place-source={source} className="rounded-[18px] p-3" style={{ background: "#FFF6ED", boxShadow: `inset 0 0 0 1px ${LINE}` }}>
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full" style={{ background: OWNER_PALE }}>
          <AppIcon name={source === "gps" ? "locate" : "pin"} size={17} color={OWNER_DARK} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-bold uppercase tracking-wide" style={{ color: OWNER_DARK }}>{s663(lang, "place_title")}</p>
          <p className="text-[15.5px] font-extrabold leading-snug" style={{ color: "#210702" }} data-testid="place-value-663">
            {place || (locating ? w663(lang, "form663_locating") : s663(lang, denied ? "place_denied" : "place_none"))}
          </p>
          {place && src && <p className="text-[13px] font-semibold leading-snug" style={{ color: "#6A3825" }} data-testid="place-source-663">{src}</p>}
        </div>
        <button type="button" onClick={onChange} data-testid="place-change-663" className="min-h-[44px] shrink-0 px-1 text-[13.5px] font-extrabold underline underline-offset-2" style={{ color: OWNER_DARK }}>
          {s663(lang, "change")}
        </button>
      </div>
      {onUseGps && !locating && source !== "gps" && (
        <button type="button" onClick={onUseGps} data-testid="place-gps-663" className="mt-2 inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-white px-4 text-[13.5px] font-bold" style={{ color: OWNER_DARK, boxShadow: `inset 0 0 0 1.5px ${OWNER}` }}>
          <AppIcon name="locate" size={16} color={OWNER_DARK} />
          {s663(lang, "place_use_gps")}
        </button>
      )}
    </div>
  );
}

/** Créneau et prix, juste au-dessus du bouton : « Demain, dimanche 13 décembre · 10 h 30–11 h 30 · 1 h · 12 € ».
 *  Chaque morceau (heures, durée, prix) reste d'un seul tenant : la ligne ne se coupe qu'entre deux morceaux. */
export function SlotRecap663({ text }: { text: string }) {
  if (!text) return null;
  const parts = text.split(" · ");
  return (
    <p data-testid="slot-recap-663" className="rounded-[14px] px-3 py-2.5 text-center text-[14px] font-extrabold leading-snug" style={{ background: OWNER_PALE, color: OWNER_DARK }}>
      {parts.map((part, i) => (
        <span key={i}>
          {i > 0 ? " · " : ""}
          <span className={i === 0 ? "" : "whitespace-nowrap"}>{part}</span>
        </span>
      ))}
    </p>
  );
}
