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
import { COUNTRIES_653, lookupPlace653, lookupPostal652, type PostalPlace652 } from "@/lib/api";
import { flag653, l653, LANG_HOME_653 } from "@/lib/i18n/lot653";
import { cleanPostal652, countryFor652, l652, postalComplete652 } from "@/lib/i18n/lot652";

type Status = "idle" | "looking" | "ok" | "unknown" | "unavailable";
// 653 (04/12/2026, ordre de Daniel « faut repenser ce truc code postal ville pays ») — le PAYS est visible et se change
// (liste déroulante, drapeau + nom) ; la recherche ne se fait que dans ce pays (GET /geo/place, repli /geo/postal) ; si
// le même code existe dans le pays de la langue affichée → « Ou plutôt ici ? » ; introuvable → on le dit AVEC le pays
// et on propose les autres pays où le code existe. Le lieu retenu remonte avec son pays et sa position.
const CACHE_652 = new Map<string, { status: Status; places: PostalPlace652[]; elsewhere: PostalPlace652[] }>();

function countryName(cc: string, lang: string): string {
  try {
    const n = new Intl.DisplayNames([lang], { type: "region" }).of(cc);
    return n && n !== cc ? n : cc;
  } catch { return cc; }
}
// 653 — ville-État (Monaco, Luxembourg) : « Monaco », pas « Monaco, Monaco ».
function cityCountry653(city: string, cc: string, lang: string): string {
  const c = countryName(cc, lang);
  return city.trim().toLowerCase() === c.trim().toLowerCase() ? city : `${city}, ${c}`;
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
  const [ccPick, setCcPick] = useState<string>("");
  const [elsewhere, setElsewhere] = useState<PostalPlace652[]>([]);
  const pickRef = useRef(onPick);
  const statusRef = useRef(onStatus);
  pickRef.current = onPick;
  statusRef.current = onStatus;
  const seq = useRef(0);

  const clean = cleanPostal652(code);
  // Pays choisi à la main : il fait foi (le code est cherché là, quelle que soit sa forme, dès 4 caractères).
  const cc = ccPick || countryFor652(clean, country, lang);
  const shown = ccPick || (country ? String(country).toUpperCase() : "") || cc || LANG_HOME_653[lang] || "FR";
  const ready = !!cc && (ccPick ? clean.length >= 4 && clean.length <= 10 && /\d/.test(clean) : postalComplete652(clean, cc));

  useEffect(() => {
    const mine = ++seq.current;
    setRetyped(false);
    if (!ready || !cc) {
      setStatus("idle"); setPlaces([]); setElsewhere([]); setChosen(-1); setListOpen(false);
      pickRef.current(null); statusRef.current?.("idle");
      return;
    }
    const key = `${cc}|${clean}`;
    const apply = (s: Status, ps: PostalPlace652[], el: PostalPlace652[] = []) => {
      if (mine !== seq.current) return;
      setStatus(s); setPlaces(ps); setElsewhere(el); statusRef.current?.(s);
      // ZOE 02/12 (contrôle 652) — une ville d'un AUTRE pays n'est jamais retenue d'office : le site n'a pas la question
      // « C'est bien là ? » de l'app, et le pays envoyé changerait en silence (mesuré : page Paris + « 99999 » → seule
      // réponse « Muskingum County, US » → demande placée dans l'Ohio, compte en dollars). Elle se choisit d'un clic.
      if (s === "ok" && ps.length === 1 && ps[0].country === cc) { setChosen(0); setListOpen(false); pickRef.current(ps[0]); }
      else { setChosen(-1); setListOpen(s === "ok" && ps.length >= 1); pickRef.current(null); }
    };
    const hit = CACHE_652.get(key);
    if (hit) { apply(hit.status, hit.places, hit.elsewhere); return; }
    setStatus("looking"); statusRef.current?.("looking");
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => {
      lookupPlace653(clean, cc, ctrl.signal).then(async (n) => {
        if (n.status === "unavailable") {
          // serveur pas encore à jour (ou en panne) : l'ancienne route, comme avant le 653
          const r = await lookupPostal652(clean, cc, ctrl.signal);
          const s: Status = r.status === "ok" ? "ok" : r.status === "unknown" ? "unknown" : "unavailable";
          const ps = r.status === "ok" ? r.places : [];
          if (s !== "unavailable") CACHE_652.set(key, { status: s, places: ps, elsewhere: [] });
          apply(s, ps);
          return;
        }
        const ps = n.status === "ok" ? n.places : [];
        const el = n.status === "ok" ? n.elsewhere : [];
        // rien dans ce pays (même si le code existe ailleurs) = « introuvable ici », avec les autres pays proposés
        const s: Status = ps.length ? "ok" : "unknown";
        CACHE_652.set(key, { status: s, places: ps, elsewhere: el });
        apply(s, ps, el);
      });
    }, 350);
    return () => { window.clearTimeout(timer); ctrl.abort(); };
  }, [clean, cc, ready]);

  function choose(i: number) {
    setChosen(i);
    setListOpen(false);
    pickRef.current(places[i] || null);
  }
  /** 653 — un lieu d'un autre pays touché : le pays affiché suit, ce lieu est retenu. */
  function chooseElsewhere(p: PostalPlace652) {
    CACHE_652.set(`${p.country}|${clean}`, { status: "ok", places: [p], elsewhere: [...places, ...elsewhere.filter((x) => x !== p)] });
    setCcPick(p.country);
  }
  const homeAlt = elsewhere.filter((p) => p.country === (LANG_HOME_653[lang] || "") && p.country !== cc);
  function notThis() {
    if (places.length > 1) { setListOpen(true); return; }
    setRetyped(true);
    onRetype?.();
  }

  const text = compact ? "text-[12px]" : "text-[13px]";
  const place = chosen >= 0 ? places[chosen] : null;

  return (
    <div aria-live="polite" data-postal-city-652={status} data-postal-country-652={cc || ""} className="min-h-0">
      {/* 653 — le pays où l'on cherche : toujours visible, un geste pour le changer. */}
      <label className={`mt-1 inline-flex max-w-full items-center gap-1.5 ${text} font-bold text-ink`}>
        <span className="sr-only">{l653(lang, "cc")}</span>
        <span aria-hidden="true">{flag653(shown)}</span>
        <select value={shown} onChange={(e) => setCcPick(e.target.value)} data-testid="postal-country-653" aria-label={l653(lang, "cc")}
          className="min-h-[36px] max-w-[70vw] rounded-lg bg-white px-2 py-1 text-[13px] font-bold text-ink" style={{ boxShadow: "0 8px 24px -16px rgba(124,34,4,.28)" }}>
          {(COUNTRIES_653 as readonly string[]).includes(shown) ? null : <option value={shown}>{countryName(shown, lang)}</option>}
          {COUNTRIES_653.map((c) => <option key={c} value={c}>{countryName(c, lang)}</option>)}
        </select>
      </label>
      {status === "looking" && (
        <p className={`mt-1 ${text} font-semibold`} style={{ color: "#6A3825" }}>{l652(lang, "pc_looking")}</p>
      )}
      {status === "unknown" && (
        <div data-testid="postal-unknown-652">
          <p className={`mt-1 ${text} font-bold`} style={{ color: "#C82525" }} role="alert">{l653(lang, "unk", { q: clean, country: countryName(cc || shown, lang) })}</p>
          {elsewhere.length > 0 && (
            <div className="mt-1">
              <p className={`${text} font-semibold`} style={{ color: "#6A3825" }}>{l653(lang, "els")}</p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {elsewhere.map((p) => (
                  <button key={`${p.city}|${p.country}`} type="button" onClick={() => chooseElsewhere(p)} data-testid="postal-elsewhere-653"
                    className="min-h-[36px] rounded-full px-3 text-[13px] font-bold" style={{ background: "#FFF4EA", color: "#210702", boxShadow: "0 8px 24px -16px rgba(124,34,4,.28)" }}>
                    {flag653(p.country)} {cityCountry653(p.city, p.country, lang)}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      {status === "ok" && place && !listOpen && (
        <p className={`mt-1 flex flex-wrap items-baseline gap-x-2 ${text} font-bold`} style={{ color: "#077A38" }} data-testid="postal-city-652">
          <span className="min-w-0 break-words">{flag653(place.country)} {cityCountry653(place.city, place.country, lang)}</span>
          <button type="button" onClick={notThis} className="min-h-[32px] font-bold underline decoration-1 underline-offset-2" style={{ color: "#A82E06" }} data-testid="postal-not-this-652">
            {l652(lang, "pc_not_this")}
          </button>
        </p>
      )}
      {status === "ok" && place && !listOpen && homeAlt.length > 0 && (
        <div className="mt-0.5">
          <p className={`${text} font-semibold`} style={{ color: "#6A3825" }}>{l653(lang, "orr")}</p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {homeAlt.map((p) => (
              <button key={`${p.city}|${p.country}`} type="button" onClick={() => chooseElsewhere(p)} data-testid="postal-home-alt-653"
                className="min-h-[36px] rounded-full px-3 text-[13px] font-bold" style={{ background: "#FFF4EA", color: "#210702", boxShadow: "0 8px 24px -16px rgba(124,34,4,.28)" }}>
                {flag653(p.country)} {cityCountry653(p.city, p.country, lang)}
              </button>
            ))}
          </div>
        </div>
      )}
      {retyped && status === "ok" && places.length <= 1 && (
        <p className={`mt-0.5 ${text} font-semibold`} style={{ color: "#A82E06" }}>{l652(lang, "pc_fix")}</p>
      )}
      {status === "ok" && places.length >= 1 && listOpen && (
        <div className="mt-1 rounded-xl bg-white p-2" style={{ boxShadow: "0 8px 24px -16px rgba(124,34,4,.28)" }} data-testid="postal-list-652">
          {places.length > 1 && <p className={`${text} font-bold text-ink`}>{l652(lang, "pc_many")}</p>}
          <div className="mt-1.5 flex flex-wrap gap-1.5" role="listbox">
            {places.map((p, i) => (
              <button key={`${p.city}|${p.country}`} type="button" role="option" aria-selected={i === chosen} onClick={() => choose(i)}
                className="min-h-[36px] rounded-full px-3 text-[13px] font-bold"
                style={i === chosen ? { background: "#C73210", color: "#fff" } : { background: "#FFF4EA", color: "#210702", boxShadow: "0 8px 24px -16px rgba(124,34,4,.28)" }}>
                {p.city}{p.country !== cc ? ` (${countryName(p.country, lang)})` : ""}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
