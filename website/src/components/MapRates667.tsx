"use client";

// 18/12/2026 (PawMap du site au niveau de l'app 667) — TARIFS COMPLETS dans la fiche d'un gardien ou d'un promeneur
// de la carte, comme la fiche courte de l'app (_loadProviderRates, paw_map_screen.dart) : heure, jour, semaine, mois,
// visite et animal en plus pour un gardien ; 30 min, 1 h, 2 h (+ animal en plus) pour un promeneur. Lignes vides
// masquées, jamais « 0 ». Données : la MÊME lecture publique que la page profil du site (GET /sitters|walkers/:id),
// prix frais compris pour qui paie (même règle que /p/[type]/[id]). Rien n'est écrit, rien n'est payant en plus.
import { useEffect, useState } from "react";
import { API_BASE, viewerSeesFees0512 } from "@/lib/api";
import { formatMoney, ownerPays0512, providerCurrency, providerRateLines, type ProviderRateSource } from "@/lib/providerRates";
import { useT } from "@/lib/i18n/LanguageProvider";
import { x667 } from "@/lib/extraPets667";

type Fiche = ProviderRateSource & { isTopSitter?: boolean; isTopWalker?: boolean };
const cache = new Map<string, Fiche | null>();

export function MapRates667({ role, id, mine, color, tint }: { role: "sitter" | "walker"; id: string; mine: boolean; color: string; tint: string }) {
  const { t, lang } = useT();
  const key = `${role}:${id}`;
  const [fiche, setFiche] = useState<Fiche | null | undefined>(cache.get(key));
  useEffect(() => {
    if (!/^[a-f0-9]{24}$/i.test(id)) { setFiche(null); return; }
    if (cache.has(key)) { setFiche(cache.get(key)); return; }
    let alive = true;
    fetch(`${API_BASE}/${role}s/${id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const f = ((d && (d.sitter || d.walker)) as Fiche | undefined) ?? null;
        cache.set(key, f);
        if (alive) setFiche(f);
      })
      .catch(() => { if (alive) setFiche(null); });
    return () => { alive = false; };
  }, [key, role, id]);
  if (!fiche) return null;
  const lines = providerRateLines(role, fiche);
  if (!lines.length) return null;
  const cur = providerCurrency(fiche);
  const fees = !mine && viewerSeesFees0512();
  const top = fiche.isTopSitter === true || fiche.isTopWalker === true;
  const paid = (v: number) => (fees ? ownerPays0512(v, top) : v);
  return (
    <section data-map-rates-667={role} className="mt-2.5 rounded-[18px] px-3 py-2.5" style={{ background: tint }}>
      <h3 className="font-display text-[13px] font-bold text-[#2B1712]">{t("prov_rates_title")}</h3>
      <ul className="mt-1">
        {lines.map((l) => (
          <li key={l.key} className="flex items-baseline justify-between gap-3 py-[3px]">
            <span className="min-w-0 text-[12.5px] font-semibold leading-snug text-[#2B1712]">
              {t(l.labelKey)}
              {l.key === "extra" && <span className="block text-[11px] font-medium leading-snug text-[#795549]">{x667(lang, "xpet_once")}</span>}
            </span>
            <span className="whitespace-nowrap text-[13.5px] font-extrabold tabular-nums" style={{ color }}>{formatMoney(paid(l.value), cur, lang)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
