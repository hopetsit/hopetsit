"use client";

// 652 (LEO, ordre de Daniel du 02/12/2026, PROCHAIN_LOT_APP.md point 2) — la VILLE s'affiche sous le code postal,
// comme dans l'app : dès que le code est complet, GET /geo/postal (route de PAM) →
//   · 1 ville      → « 📍 Saint-Laurent-du-Var, France » + « Pas ça ? » ;
//   · plusieurs    → petite liste à choisir (fréquent en France) ;
//   · code inconnu → message tout de suite (plus d'attente jusqu'à la publication) ;
//   · route absente (404), réseau, délai → RIEN ne s'affiche et rien n'est bloqué (comportement d'avant).
// Le choix remonte au formulaire par `onPick` (ville + pays + lat/lng si le serveur les donne). Une seule requête
// par code (cache de la page), 350 ms après la dernière frappe, la dernière réponse gagne.
// Tous les hooks en tête, aucun retour conditionnel avant (piège connu : page blanche en production).

import { useEffect, useRef, useState } from "react";
import { lookupPostal652, type PostalPlace652 } from "@/lib/api";
import { cleanPostal652, countryFor652, l652, postalComplete652 } from "@/lib/i18n/lot652";

type Status = "idle" | "looking" | "ok" | "unknown" | "unavailable";
const CACHE_652 = new Map<string, { status: Status; places: PostalPlace652[] }>();

function countryName(cc: string, lang: string): string {
  try {
    const n = new Intl.DisplayNames([lang], { type: "region" }).of(cc);
    return n && n !== cc ? n : cc;
  } catch { return cc; }
}

export default function PostalCity652({ code, country, lang, onPick, onRetype, onStatus, compact = false }: {
  code: string;
  /** Pays de la page ou de la ville choisie (ISO2) ; à défaut, déduit de la forme du code et de la langue. */
  country?: string | null;
  /** Langue affichée (9 langues du site). */
  lang: string;
  onPick: (p: PostalPlace652 | null) => void;
  /** « Pas ça ? » quand il n'y a qu'une ville : le formulaire remet le curseur dans le champ du code. */
  onRetype?: () => void;
  onStatus?: (s: Status) => void;
  compact?: boolean;
}) {
  const [status, setStatus] = useState<Status>("idle");
  const [places, setPlaces] = useState<PostalPlace652[]>([]);
  const [chosen, setChosen] = useState<number>(-1);
  const [listOpen, setListOpen] = useState(false);
  const [retyped, setRetyped] = useState(false);
  const pickRef = useRef(onPick);
  const statusRef = useRef(onStatus);
  pickRef.current = onPick;
  statusRef.current = onStatus;
  const seq = useRef(0);

  const clean = cleanPostal652(code);
  const cc = countryFor652(clean, country, lang);
  const ready = !!cc && postalComplete652(clean, cc);

  useEffect(() => {
    const mine = ++seq.current;
    setRetyped(false);
    if (!ready || !cc) {
      setStatus("idle"); setPlaces([]); setChosen(-1); setListOpen(false);
      pickRef.current(null); statusRef.current?.("idle");
      return;
    }
    const key = `${cc}|${clean}`;
    const apply = (s: Status, ps: PostalPlace652[]) => {
      if (mine !== seq.current) return;
      setStatus(s); setPlaces(ps); statusRef.current?.(s);
      // ZOE 02/12 (contrôle 652) — une ville d'un AUTRE pays n'est jamais retenue d'office : le site n'a pas la question
      // « C'est bien là ? » de l'app, et le pays envoyé changerait en silence (mesuré : page Paris + « 99999 » → seule
      // réponse « Muskingum County, US » → demande placée dans l'Ohio, compte en dollars). Elle se choisit d'un clic.
      if (s === "ok" && ps.length === 1 && ps[0].country === cc) { setChosen(0); setListOpen(false); pickRef.current(ps[0]); }
      else { setChosen(-1); setListOpen(s === "ok" && ps.length >= 1); pickRef.current(null); }
    };
    const hit = CACHE_652.get(key);
    if (hit) { apply(hit.status, hit.places); return; }
    setStatus("looking"); statusRef.current?.("looking");
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => {
      lookupPostal652(clean, cc, ctrl.signal).then((r) => {
        const s: Status = r.status === "ok" ? "ok" : r.status === "unknown" ? "unknown" : "unavailable";
        const ps = r.status === "ok" ? r.places : [];
        if (s !== "unavailable") CACHE_652.set(key, { status: s, places: ps });
        apply(s, ps);
      });
    }, 350);
    return () => { window.clearTimeout(timer); ctrl.abort(); };
  }, [clean, cc, ready]);

  function choose(i: number) {
    setChosen(i);
    setListOpen(false);
    pickRef.current(places[i] || null);
  }
  function notThis() {
    if (places.length > 1) { setListOpen(true); return; }
    setRetyped(true);
    onRetype?.();
  }

  const text = compact ? "text-[12px]" : "text-[13px]";
  const place = chosen >= 0 ? places[chosen] : null;

  return (
    <div aria-live="polite" data-postal-city-652={status} data-postal-country-652={cc || ""} className="min-h-0">
      {status === "looking" && (
        <p className={`mt-1 ${text} font-semibold`} style={{ color: "#6E4F48" }}>{l652(lang, "pc_looking")}</p>
      )}
      {status === "unknown" && (
        <p className={`mt-1 ${text} font-bold`} style={{ color: "#B91C1C" }} role="alert" data-testid="postal-unknown-652">{l652(lang, "pc_unknown")}</p>
      )}
      {status === "ok" && place && !listOpen && (
        <p className={`mt-1 flex flex-wrap items-baseline gap-x-2 ${text} font-bold`} style={{ color: "#15803D" }} data-testid="postal-city-652">
          <span className="min-w-0 break-words">📍 {place.city}, {countryName(place.country, lang)}</span>
          <button type="button" onClick={notThis} className="min-h-[32px] font-bold underline decoration-1 underline-offset-2" style={{ color: "#9E1F0B" }} data-testid="postal-not-this-652">
            {l652(lang, "pc_not_this")}
          </button>
        </p>
      )}
      {retyped && status === "ok" && places.length <= 1 && (
        <p className={`mt-0.5 ${text} font-semibold`} style={{ color: "#9E1F0B" }}>{l652(lang, "pc_fix")}</p>
      )}
      {status === "ok" && places.length >= 1 && listOpen && (
        <div className="mt-1 rounded-xl bg-white p-2" style={{ boxShadow: "inset 0 0 0 1.5px #F3D2C8" }} data-testid="postal-list-652">
          {places.length > 1 && <p className={`${text} font-bold text-ink`}>{l652(lang, "pc_many")}</p>}
          <div className="mt-1.5 flex flex-wrap gap-1.5" role="listbox">
            {places.map((p, i) => (
              <button key={`${p.city}|${p.country}`} type="button" role="option" aria-selected={i === chosen} onClick={() => choose(i)}
                className="min-h-[36px] rounded-full px-3 text-[13px] font-bold"
                style={i === chosen ? { background: "#C92A12", color: "#fff" } : { background: "#FFF6F2", color: "#231715", boxShadow: "inset 0 0 0 1px #EBCFC6" }}>
                {places.length === 1 ? "📍 " : ""}{p.city}{p.country !== cc ? ` (${countryName(p.country, lang)})` : ""}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
