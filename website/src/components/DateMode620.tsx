"use client";

// 24/10/2026 (620, LEO — CONTRAT_620_dates_visites.md §B.1, ordre de Daniel) :
// « Quand ? » en 3 cartes (Dates précises / Période approximative / Dates à
// prévoir), « Visites par jour » (1 | 2) pour la visite à domicile, et la ligne
// d'ESTIMATION (« environ 108 € pour 5 visites », « tarif affiché par visite,
// total après tes dates »). Même calcul que l'app : POST /pricing/estimate
// quand on est connecté, route publique sinon. 667 : le nombre de jours d'une
// garde est TOUJOURS celui du serveur — jamais un chiffre inventé.
// Zéro gris : encres brunes de la charte, orange propriétaire #CF3A0B.
// Tous les hooks en tête, aucun retour conditionnel avant.

import { ownerPays0512 } from "@/lib/providerRates"; // 05/12 (audit #12) — « à partir de » frais compris, comme le total
import { useEffect, useMemo, useState } from "react";
import { AppIcon } from "@/components/AppIcon";
import type { Lang } from "@/lib/i18n/langs";
import { d620, qtyLabel620, unitLong620, unitShort620 } from "@/lib/i18n/dates620";
import { u667 } from "@/lib/i18n/us667";
import { estimatePostOpen620, estimatePricing620, estimatePublic2410, getStoredToken } from "@/lib/api";
import { PUBLIC_ESTIMATE_DEBOUNCE_MS, publicEstimateBody2410 } from "@/lib/publicEstimate2410";
import {
  estimateLocal620,
  exactTimes667,
  isStay667,
  quantityFor620,
  rateForService620,
  type DateMode620,
  type Estimate620,
  type ProviderRates620,
  type ServiceDef620,
} from "@/lib/services620";
import { money667, pickCurrency667 } from "@/lib/fmt667";

const ORANGE = "#CF3A0B";
const ORANGE_DARK = "#A82E06";
const ORANGE_PALE = "#FFEBDE";
const INK = "#210702";
const INK_SOFT = "#6A3825";

export const DATE_MODES_620: DateMode620[] = ["exact", "approx", "tbd"];

/** Les 3 cartes du mode de dates. */
export function DateModeCards620({ lang, value, onChange }: { lang: Lang; value: DateMode620; onChange: (m: DateMode620) => void }) {
  const icon = (m: DateMode620) => (m === "exact" ? "calendar" : m === "approx" ? "clock" : "question");
  return (
    <div data-testid="date-mode-620">
      <p className="block text-sm font-medium" style={{ color: INK }}>{d620(lang, "when_title")}</p>
      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3" role="radiogroup" aria-label={d620(lang, "when_title")}>
        {DATE_MODES_620.map((m) => {
          const on = value === m;
          return (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={on}
              data-mode={m}
              onClick={() => onChange(m)}
              className="flex min-h-[56px] items-center gap-3 rounded-2xl border px-3 py-2.5 text-left transition sm:flex-col sm:items-start sm:gap-1.5 sm:px-3.5 sm:py-3"
              style={on ? { borderColor: ORANGE, background: ORANGE_PALE } : { borderColor: "rgba(33,7,2,0.15)", background: "#fff" }}
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full" style={{ background: on ? ORANGE : ORANGE_PALE }}>
                <AppIcon name={icon(m)} size={16} color={on ? "#fff" : ORANGE_DARK} />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold leading-tight" style={{ color: on ? ORANGE_DARK : INK }}>{d620(lang, `mode_${m}`)}</span>
                <span className="block text-xs leading-snug" style={{ color: INK_SOFT }}>{d620(lang, `mode_${m}_sub`)}</span>
              </span>
            </button>
          );
        })}
      </div>
      {value === "tbd" && (
        <p data-testid="tbd-hint-620" className="mt-2 text-xs leading-snug" style={{ color: INK_SOFT }}>{d620(lang, "tbd_hint")}</p>
      )}
    </div>
  );
}

/** « Visites par jour » : 1 | 2 (visite à domicile seulement). */
export function VisitsPerDay620({ lang, value, options, onChange }: { lang: Lang; value: number; options?: number[]; onChange: (n: number) => void }) {
  const opts = (options && options.length ? options : [1, 2]).filter((n) => n === 1 || n === 2);
  return (
    <div data-testid="visits-620">
      <p className="block text-sm font-medium" style={{ color: INK }}>{d620(lang, "visits_title")}</p>
      <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label={d620(lang, "visits_title")}>
        {opts.map((n) => {
          const on = value === n;
          return (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={on}
              data-visits={n}
              onClick={() => onChange(n)}
              className="rounded-full border px-4 py-2 text-sm font-semibold transition max-lg:min-h-[44px]"
              style={on ? { borderColor: ORANGE, background: ORANGE_PALE, color: ORANGE_DARK } : { borderColor: "rgba(33,7,2,0.15)", background: "#fff", color: INK }}
            >
              {d620(lang, `visits_${n}`)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function money(v: number, currency: string, lang: string): string {
  return money667(v, currency, lang, { kind: "rate" }); // estimation : courte
}

export type EstimateLineProps = {
  lang: Lang;
  service: string;
  dateMode: DateMode620;
  startDate: string;
  endDate: string;
  visitsPerDay: number;
  venue?: "owners_home" | "sitters_home" | null;
  services?: ServiceDef620[] | null;
  /** Prestataire ciblé (« Demander à <prénom> ») : son tarif sert à l'estimation. */
  provider?: { role: "sitter" | "walker"; id: string } | null;
  providerRates?: ProviderRates620 | null;
  /** Devise d'affichage quand aucun tarif n'est connu. */
  currency?: string;
  /**
   * 620b — position de la demande (ville + lat/lng) : sans prestataire visé, le serveur cherche le « à partir de » autour.
   * 24/10 (LEO) — `postalCode` : pour un VISITEUR SANS COMPTE, la route publique place la demande au code postal
   * (sinon à la ville), 600 ms après la dernière saisie, un seul appel par changement.
   */
  location?: { city?: string; lat?: number; lng?: number; postalCode?: string } | null;
};

/**
 * 620b (24/10, serveur de ZOE) — « à partir de 12 €/visite · estimation ~86 € (d'après 3 gardiens
 * près de chez toi) ». Rien quand `basedOn` vaut 0. Promenade → « promeneurs ».
 */
function marketLines(lang: Lang, est: Estimate620, service: string, qtyFallback: number | null): { from: string; total: string; based: string } | null {
  if (!est.market || est.fromRate == null || !(est.basedOn && est.basedOn > 0)) return null;
  const cur = pickCurrency667(est.currency);
  const from = d620(lang, "est_from").replace("{price}", money(ownerPays0512(est.fromRate, false), cur, lang)).replace("{unit}", unitShort620(lang, est.unit));
  const total = est.ownerTotalFrom != null && (est.quantity ?? qtyFallback) != null
    ? d620(lang, "est_from_total").replace("{total}", money(est.ownerTotalFrom, cur, lang))
    : "";
  const walk = service === "dog_walking";
  const key = est.basedOn === 1 ? (walk ? "est_from_based_walk_1" : "est_from_based_1") : (walk ? "est_from_based_walk_n" : "est_from_based_n");
  return { from, total, based: d620(lang, key).replace("{n}", String(est.basedOn)) };
}

function MarketBlock({ lang, lines, hint, testId = "estimate-620", qty }: { lang: Lang; lines: { from: string; total: string; based: string }; hint: string; testId?: string; qty?: string }) {
  void lang;
  return (
    <div data-testid={testId} data-estimate-kind="market" className="flex items-start gap-2.5 rounded-2xl px-3.5 py-3" style={{ background: ORANGE_PALE }}>
      <AppIcon name="wallet" size={18} color={ORANGE_DARK} />
      <div className="min-w-0 text-sm leading-snug" style={{ color: INK }}>
        <p className="font-extrabold" style={{ color: ORANGE_DARK }} data-market-from="">
          {lines.from}{lines.total ? ` · ${lines.total}` : ""}
        </p>
        <p className="text-xs" style={{ color: INK_SOFT }}>
          {[qty, lines.based, hint].filter(Boolean).join(" · ")}
        </p>
      </div>
    </div>
  );
}

/**
 * 620b — ligne « à partir de » sur la carte d'une demande OUVERTE (page de mes demandes) :
 * POST /pricing/estimate avec `postId`. Rien sans prestataire autour (`basedOn` 0), rien sans compte.
 */
export function FromRateLine620({ lang, postId, service, currency, dateMode }: { lang: Lang; postId: string; service: string | null | undefined; currency?: string | null; dateMode: DateMode620 }) {
  const [est, setEst] = useState<Estimate620 | null>(null);
  useEffect(() => {
    let alive = true;
    setEst(null);
    if (!postId || !service) return () => { alive = false; };
    void estimatePostOpen620(postId, service, currency || null).then((e) => { if (alive) setEst(e); });
    return () => { alive = false; };
  }, [postId, service, currency]);
  if (!service || !est) return null;
  const lines = marketLines(lang, est, service, est.quantity);
  if (!lines) return null;
  const qty = est.quantity != null && dateMode !== "tbd" ? qtyLabel620(lang, est.quantity, est.unit) : "";
  const hint = dateMode === "tbd" ? d620(lang, "est_tbd").replace("{unit}", unitLong620(lang, est.unit)) : d620(lang, "est_fees");
  return <div className="mt-3"><MarketBlock lang={lang} lines={lines} hint={hint} testId="from-rate-620" qty={qty} /></div>;
}

/** Ligne d'estimation sous les dates. Rien tant que service + dates ne sont pas connus (sauf « à prévoir »). */
export function EstimateLine620(p: EstimateLineProps) {
  const { lang, service, dateMode, startDate, endDate, visitsPerDay, venue, services, provider, providerRates, location } = p;
  const q = useMemo(
    () => quantityFor620({ service, dateMode, startDate, endDate, visitsPerDay, venue, services }),
    [service, dateMode, startDate, endDate, visitsPerDay, venue, services],
  );
  const local = useMemo(() => {
    const r = providerRates ? rateForService620(providerRates, service) : null;
    return estimateLocal620(q, r?.rate ?? null, pickCurrency667(providerRates?.currency, p.currency));
  }, [q, providerRates, service, p.currency]);
  const [server, setServer] = useState<Estimate620 | null>(null);
  const [serverKey, setServerKey] = useState("");
  const stay = isStay667(service);
  const locKey = location ? `${location.city || ""}@${location.lat ?? ""},${location.lng ?? ""}#${location.postalCode || ""}` : "";
  // 1411 (SAM) — même service, mêmes dates, seul le lieu change (frappe du code postal à l'étape 3) : on garde
  // l'estimation déjà affichée pendant que la nouvelle arrive, au lieu de la retirer à chaque touche (le bloc
  // « à partir de … · N gardiens » disparaissait et les champs sautaient sous le doigt).
  const baseKey = `${service}|${dateMode}|${startDate}|${endDate}|${visitsPerDay}|${venue || ""}|${provider ? `${provider.role}:${provider.id}` : ""}`;
  const key = `${baseKey}|${locKey}`;
  useEffect(() => {
    if (!service) { setServer(null); setServerKey(""); return; }
    const ready = dateMode === "tbd" || q.quantity != null;
    if (!ready) { setServer(null); setServerKey(""); return; }
    let alive = true;
    // 24/10 (LEO, complément BOB 23 h 10) — VISITEUR SANS COMPTE (arrivée de la pub), demande ouverte :
    // POST /pricing/estimate/public avec ville + code postal + service + dates (dès qu'ils sont saisis),
    // debounce 600 ms, jamais plus d'un appel par changement ; rien si basedOn vaut 0 (marketLines).
    if (!getStoredToken()) {
      // Prestataire visé sans compte : son tarif est connu, seul le nombre de jours d'une garde est demandé (667).
      if (provider && !(stay && dateMode !== "tbd")) { setServer(null); setServerKey(""); return; }
      const body = publicEstimateBody2410({
        serviceType: service, city: location?.city, postalCode: location?.postalCode, lang, dateMode,
        startDate: dateMode === "tbd" ? null : startDate, endDate: dateMode === "tbd" ? null : endDate,
        visitsPerDay: service === "home_visit" ? visitsPerDay : null,
      });
      if (!body) { setServer(null); setServerKey(""); return; }
      const ctrl = new AbortController();
      const hp = window.setTimeout(() => {
        void estimatePublic2410(body, q.unit, ctrl.signal).then((e) => {
          if (!alive) return;
          setServer(provider && e ? { ...estimateLocal620({ quantity: e.quantity, unit: e.unit }, local.rate, local.currency), fromServer: true } : e);
          setServerKey(key);
        });
      }, PUBLIC_ESTIMATE_DEBOUNCE_MS);
      return () => { alive = false; window.clearTimeout(hp); ctrl.abort(); };
    }
    const h = window.setTimeout(() => {
      const r = providerRates ? rateForService620(providerRates, service) : null;
      void estimatePricing620(
        {
          serviceType: service, dateMode, startDate: dateMode === "tbd" ? null : startDate, endDate: dateMode === "tbd" ? null : endDate,
          visitsPerDay: service === "home_visit" ? visitsPerDay : null, houseSittingVenue: venue || null,
          providerRole: provider?.role, providerId: provider?.id, rate: r?.rate ?? null, unit: r?.unit ?? null, currency: providerRates?.currency || p.currency || null,
          // 620b — demande ouverte : la position sert au « à partir de » (prestataires du rayon d'alerte).
          location: provider ? null : location || null,
        },
        q,
      ).then((e) => { if (alive) { setServer(e); setServerKey(key); } });
    }, 300);
    return () => { alive = false; window.clearTimeout(h); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, providerRates, lang]);

  if (!service) return null;
  const est = server && (serverKey === key || (!provider && !!locKey && serverKey.startsWith(`${baseKey}|`))) ? server : local;
  // 667 — garde datée : le nombre de jours est celui du SERVEUR (l'ancienne règle tant que la nouvelle n'est pas allumée).
  // En attendant, on le dit ; serveur muet : rien, plutôt qu'un compte inventé.
  if (stay && dateMode !== "tbd" && (q.quantity == null || !est.fromServer || est.quantity == null)) {
    return q.quantity != null && serverKey !== key ? (
      <div data-testid="estimate-620" data-estimate-kind="wait" aria-busy="true" className="flex items-center gap-2.5 rounded-2xl px-3.5 py-3 text-sm" style={{ background: ORANGE_PALE, color: INK_SOFT }}>
        <AppIcon name="wallet" size={18} color={ORANGE_DARK} />{u667(lang, "dates_recalc")}
      </div>
    ) : null;
  }
  const unitLong = unitLong620(lang, est.unit || q.unit);
  const cur = pickCurrency667(est.currency);

  // 620b — demande ouverte (aucun prestataire visé) : « à partir de … (d'après N gardiens près de chez toi) ».
  const market = !provider ? marketLines(lang, est, service, q.quantity) : null;
  if (market) {
    const qty = dateMode !== "tbd" && (est.quantity ?? q.quantity) != null ? qtyLabel620(lang, (est.quantity ?? q.quantity) as number, est.unit || q.unit) : "";
    const hint = dateMode === "tbd" ? d620(lang, "est_tbd").replace("{unit}", unitLong) : d620(lang, "est_fees");
    return <MarketBlock lang={lang} lines={market} hint={hint} qty={qty} />;
  }

  if (dateMode === "tbd") {
    return (
      <div data-testid="estimate-620" data-estimate-kind="tbd" className="flex items-start gap-2.5 rounded-2xl px-3.5 py-3" style={{ background: ORANGE_PALE }}>
        <AppIcon name="wallet" size={18} color={ORANGE_DARK} />
        <div className="min-w-0 text-sm leading-snug" style={{ color: INK }}>
          {est.rate != null && (
            <p className="font-extrabold" style={{ color: ORANGE_DARK }} data-estimate-rate={est.rate}>
              {d620(lang, "est_rate").replace("{price}", money(est.rate, cur, lang)).replace("{unit}", unitLong)}
            </p>
          )}
          <p>{d620(lang, "est_tbd").replace("{unit}", unitLong)}</p>
        </div>
      </div>
    );
  }
  if (q.quantity == null) return null;
  const qty = qtyLabel620(lang, est.quantity ?? q.quantity, est.unit || q.unit);
  if (est.ownerTotal != null) {
    return (
      <div data-testid="estimate-620" data-estimate-kind="total" data-estimate-total={est.ownerTotal} data-estimate-source={est.fromServer ? "server" : "local"} className="flex items-start gap-2.5 rounded-2xl px-3.5 py-3" style={{ background: ORANGE_PALE }}>
        <AppIcon name="wallet" size={18} color={ORANGE_DARK} />
        <div className="min-w-0 text-sm leading-snug" style={{ color: INK }}>
          <p className="font-extrabold" style={{ color: ORANGE_DARK }}>
            {d620(lang, "est_about").replace("{total}", money(est.ownerTotal, cur, lang)).replace("{qty}", qty)}
          </p>
          <p className="text-xs" style={{ color: INK_SOFT }}>
            {/* 667 — le tarif à côté du total seulement si la multiplication tombe juste (sinon : semaine, mois). */}
            {exactTimes667(est.quantity, est.rate, est.unitTotal) && est.rate != null ? `${d620(lang, "est_rate").replace("{price}", money(est.rate, cur, lang)).replace("{unit}", unitLong)} · ` : ""}{d620(lang, "est_fees")}
          </p>
        </div>
      </div>
    );
  }
  return (
    <div data-testid="estimate-620" data-estimate-kind="qty" className="flex items-start gap-2.5 rounded-2xl px-3.5 py-3" style={{ background: ORANGE_PALE }}>
      <AppIcon name="calendar" size={18} color={ORANGE_DARK} />
      <p className="min-w-0 text-sm leading-snug" style={{ color: INK }}>{d620(lang, "est_qty_only").replace("{qty}", qty)}</p>
    </div>
  );
}
