"use client";

// 06/12/2026 (LEO, ordre de Daniel : « l'animal est essentiel dans l'annonce », « tout doit être premium »).
// La fiche de l'animal, partout où une demande s'affiche :
//   • PetThumbs0612   — vignette photo (pile si plusieurs), repli = illustration de l'espèce aux couleurs du rôle ;
//   • petHead0612     — « Rex · Golden retriever · 3 ans » (ou « Rex et Mia ») ;
//   • PetSheet0612    — la fiche complète d'un animal (grande photo, galerie plein écran, pastilles utiles) ;
//   • PetNudge0612    — propriétaire : « Ajoute une photo de Rex : les gardiens répondent plus volontiers » ;
//   • PetReminder0612 — rappel discret « Pour Rex · 15 → 18 déc. ».
// Seulement ce qui est renseigné : rien d'inventé, jamais un rond gris, jamais un emoji.

import { Tenu677 } from "@/components/Tenu677";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import Link from "@/components/SiteLink";
import { useT } from "@/lib/i18n/LanguageProvider";
import { pt0612 } from "@/lib/i18n/pet0612";
import { colon667, petSize667 } from "@/lib/fmt667";
import { AppIcon, type AppIconName } from "@/components/AppIcon";

export { PET_TONE_0612, ageText0612, petHead0612, petHeadParts0612, petNames0612, petView0612, petsOf0612, speciesOf0612 } from "@/lib/pet0612";
export type { PetTone0612, PetView0612, Species0612 } from "@/lib/pet0612";
import { PET_TONE_0612, ageText0612, petHead0612, petHeadParts0612, petNames0612, type PetTone0612, type PetView0612, type Species0612 } from "@/lib/pet0612";

// ── Illustrations des espèces (dessin maison, aux couleurs du rôle) ─────────────────────────────────────────────
export function SpeciesArt({ species, tone, size }: { species: Species0612; tone: PetTone0612; size: number }) {
  const T = PET_TONE_0612[tone];
  const ink = "#210702";
  const cream = "#FFF3E9";
  const gid = `g0612-${tone}`;
  const art: Record<Species0612, JSX.Element> = {
    dog: (
      <g>
        <path d="M17 22c-6 1-9 10-6 17 2 4 6 3 7-1l2-10z" fill={T.dark} />
        <path d="M47 22c6 1 9 10 6 17-2 4-6 3-7-1l-2-10z" fill={T.dark} />
        <ellipse cx="32" cy="35" rx="15" ry="16" fill={cream} />
        <ellipse cx="32" cy="43" rx="8.5" ry="6.5" fill="#FFFFFF" />
        <circle cx="26" cy="32" r="2.2" fill={ink} /><circle cx="38" cy="32" r="2.2" fill={ink} />
        <circle cx="26.7" cy="31.3" r=".7" fill="#fff" /><circle cx="38.7" cy="31.3" r=".7" fill="#fff" />
        <ellipse cx="32" cy="39.5" rx="3.4" ry="2.5" fill={ink} />
        <path d="M32 42v2.2M28.6 44.2c1.6 1.8 5.2 1.8 6.8 0" stroke={ink} strokeWidth="1.6" strokeLinecap="round" fill="none" />
        <path d="M30.6 45.4c0 2.4 2.8 2.4 2.8 0z" fill="#FE80A3" />
      </g>
    ),
    cat: (
      <g>
        <path d="M18 30 17 13l11 9zM46 30l1-17-11 9z" fill={cream} />
        <path d="M19.5 25.5 19 17l5.5 4.5zM44.5 25.5l.5-8.5-5.5 4.5z" fill="#FFAFC5" />
        <ellipse cx="32" cy="36" rx="16" ry="14.5" fill={cream} />
        <path d="M25.5 33.5c0-2 2.6-2 2.6 0M35.9 33.5c0-2 2.6-2 2.6 0" stroke={ink} strokeWidth="2" strokeLinecap="round" fill="none" />
        <path d="M30.2 38.5h3.6l-1.8 2.2z" fill="#FD6B95" />
        <path d="M32 40.7v1.6M29 43.4c1.4 1.2 4.6 1.2 6 0" stroke={ink} strokeWidth="1.5" strokeLinecap="round" fill="none" />
        <path d="M14 37.5l9 1.2M14.5 42l8.6-1.4M50 37.5l-9 1.2M49.5 42l-8.6-1.4" stroke={T.dark} strokeWidth="1.3" strokeLinecap="round" />
      </g>
    ),
    bird: (
      <g>
        <ellipse cx="31" cy="37" rx="15" ry="14" fill={cream} />
        <path d="M22 37c4-6 12-7 15-1-4 6-11 7-15 1z" fill={T.mid} />
        <path d="M45 31l8 3-8 3z" fill="#FBA117" />
        <circle cx="38" cy="30.5" r="2.2" fill={ink} /><circle cx="38.7" cy="29.8" r=".7" fill="#fff" />
        <path d="M27 22c1-4 5-6 8-4-3 0-5 2-5 5" fill={T.dark} />
        <path d="M27 50.5v4M34 50.5v4" stroke="#FBA117" strokeWidth="2" strokeLinecap="round" />
      </g>
    ),
    nac: (
      <g>
        <ellipse cx="25.5" cy="17" rx="4.6" ry="12" fill={cream} transform="rotate(-10 25.5 17)" />
        <ellipse cx="38.5" cy="17" rx="4.6" ry="12" fill={cream} transform="rotate(10 38.5 17)" />
        <ellipse cx="25.5" cy="17.5" rx="2.2" ry="8.5" fill="#FFAFC5" transform="rotate(-10 25.5 17.5)" />
        <ellipse cx="38.5" cy="17.5" rx="2.2" ry="8.5" fill="#FFAFC5" transform="rotate(10 38.5 17.5)" />
        <ellipse cx="32" cy="38" rx="14" ry="13" fill={cream} />
        <circle cx="26.5" cy="35" r="2.1" fill={ink} /><circle cx="37.5" cy="35" r="2.1" fill={ink} />
        <circle cx="27.1" cy="34.4" r=".7" fill="#fff" /><circle cx="38.1" cy="34.4" r=".7" fill="#fff" />
        <path d="M30.4 40.2h3.2L32 42z" fill="#FD6B95" />
        <path d="M32 42v1.8M29.4 45c1.3 1 3.9 1 5.2 0" stroke={ink} strokeWidth="1.4" strokeLinecap="round" fill="none" />
      </g>
    ),
    reptile: (
      <g>
        <path d="M14 42c0-10 8-17 18-17s18 7 18 17z" fill={T.dark} />
        <path d="M24 30l8 5 8-5M24 42l8-7 8 7M32 25v10" stroke={T.mid} strokeWidth="1.8" fill="none" strokeLinejoin="round" />
        <ellipse cx="52" cy="38" rx="6" ry="5" fill={cream} />
        <circle cx="53.5" cy="36.5" r="1.4" fill={ink} />
        <path d="M17 42v6M26 42v6M38 42v6M47 42v6" stroke={cream} strokeWidth="4" strokeLinecap="round" />
        <path d="M12 41.5l-4 2" stroke={cream} strokeWidth="3" strokeLinecap="round" />
      </g>
    ),
    other: (
      <g fill={cream}>
        <path d="M32 33c-6 0-11 4.6-11 9.5 0 3 2.3 5.3 5.3 5.3 2 0 3.6-1 5.7-1s3.7 1 5.7 1c3 0 5.3-2.3 5.3-5.3 0-4.9-5-9.5-11-9.5z" />
        <ellipse cx="18.5" cy="29" rx="4.2" ry="5.3" /><ellipse cx="45.5" cy="29" rx="4.2" ry="5.3" />
        <ellipse cx="26" cy="20.5" rx="4.2" ry="5.6" /><ellipse cx="38" cy="20.5" rx="4.2" ry="5.6" />
      </g>
    ),
  };
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" data-pet-art-0612={species} style={{ display: "block" }}>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={T.g1} />
          <stop offset="1" stopColor={T.g2} />
        </linearGradient>
      </defs>
      <rect width="64" height="64" fill={`url(#${gid})`} />
      <circle cx="54" cy="10" r="12" fill="#FFFFFF" fillOpacity=".18" />
      {art[species]}
    </svg>
  );
}

/** Photo d'un animal (ou son illustration), carrée et arrondie. Une photo cassée bascule sur l'illustration. */
export function PetPhoto0612({ pet, species, tone, size, radius = 16, ring = true }: { pet?: PetView0612 | null; species?: Species0612; tone: PetTone0612; size: number; radius?: number; ring?: boolean }) {
  const [broken, setBroken] = useState(false);
  const src = !broken ? pet?.photos[0] || "" : "";
  return (
    <span className="relative block shrink-0 overflow-hidden" data-pet-thumb-0612={src ? "photo" : "art"}
      style={{ width: size, height: size, borderRadius: radius, boxShadow: ring ? "0 0 0 2px #fff, 0 6px 14px -8px rgba(33,7,2,.55)" : undefined, background: PET_TONE_0612[tone].light }}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="h-full w-full object-cover" loading="lazy" onError={() => setBroken(true)} />
      ) : (
        <SpeciesArt species={pet?.species || species || "other"} tone={tone} size={size} />
      )}
    </span>
  );
}

/** Vignette(s) à gauche d'une carte courte : une photo, ou une pile (2 à 3 visibles + « +n »). */
export function PetThumbs0612({ pets, species = [], count = 0, tone, size = 56 }: { pets: PetView0612[]; species?: Species0612[]; count?: number; tone: PetTone0612; size?: number }) {
  const items: { pet: PetView0612 | null; sp: Species0612 }[] = pets.length
    ? pets.map((p) => ({ pet: p, sp: p.species }))
    : (species.length ? species : ["other" as Species0612]).map((sp) => ({ pet: null, sp }));
  const total = Math.max(items.length, count || 0);
  const shown = items.slice(0, 3);
  const extra = total - shown.length;
  if (shown.length <= 1) {
    return (
      <span className="relative block shrink-0" data-pet-thumbs-0612="1" style={{ width: size, height: size }}>
        <PetPhoto0612 pet={shown[0]?.pet} species={shown[0]?.sp} tone={tone} size={size} radius={Math.round(size * 0.3)} />
        {extra > 0 && <MoreBadge n={extra} tone={tone} />}
      </span>
    );
  }
  // Pile : la première devant, les suivantes décalées derrière (comme des photos posées l'une sur l'autre).
  const back = Math.round(size * 0.78);
  const step = Math.round(size * 0.2);
  const w = size + step * (shown.length - 1);
  return (
    <span className="relative block shrink-0" data-pet-thumbs-0612={String(total)} style={{ width: w, height: size }}>
      {shown.slice(1).reverse().map((it, i) => {
        const idx = shown.length - 1 - i;
        return (
          <span key={idx} className="absolute" style={{ left: step * idx + (size - back), top: (size - back) / 2, transform: `rotate(${idx % 2 ? 6 : -6}deg)` }}>
            <PetPhoto0612 pet={it.pet} species={it.sp} tone={tone} size={back} radius={Math.round(back * 0.3)} />
          </span>
        );
      })}
      <span className="absolute left-0 top-0">
        <PetPhoto0612 pet={shown[0].pet} species={shown[0].sp} tone={tone} size={size} radius={Math.round(size * 0.3)} />
      </span>
      {extra > 0 && <MoreBadge n={extra} tone={tone} />}
    </span>
  );
}

function MoreBadge({ n, tone }: { n: number; tone: PetTone0612 }) {
  return (
    <span className="absolute -bottom-1.5 -right-1.5 grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-[11px] font-extrabold text-white" style={{ background: PET_TONE_0612[tone].dark, boxShadow: "0 0 0 2px #fff" }} data-pet-more-0612={n}>
      +{n}
    </span>
  );
}

/** Nom de l'espèce dans la langue du site (mots déjà traduits du site). */
export function useSpeciesLabel0612() {
  const { t } = useT();
  return (s: Species0612) => t(`posts_animal_${s}`);
}

// ── Fiche complète ────────────────────────────────────────────────────────────────────────────────────────────
type Chip = { key: string; label: string; icon: AppIconName; fg: string; bg: string };

const GOOD = { fg: "#077A38", bg: "#E4FAED" };
const WARN = { fg: "#793F00", bg: "#FFEFD1" };
const NO = { fg: "#A82E06", bg: "#FFEEE2" };
/** « non précisé » : ton chaud et discret, jamais un gris. */
const UNK = { fg: "#63311F", bg: "#FFEEE2" };

export function PetSheet0612({ pet, tone }: { pet: PetView0612; tone: PetTone0612 }) {
  const { lang } = useT();
  const speciesLabel = useSpeciesLabel0612();
  const T = PET_TONE_0612[tone];
  const [cur, setCur] = useState(0);
  const [zoom, setZoom] = useState<number | null>(null);
  const [more, setMore] = useState(false);
  const [broken, setBroken] = useState<Record<string, boolean>>({});
  const photos = pet.photos.filter((u) => !broken[u]);
  const main = photos[Math.min(cur, Math.max(0, photos.length - 1))] || "";
  const name = pet.name || speciesLabel(pet.species);
  const L = (k: string) => pt0612(lang, k);

  const facts: { key: string; text: string }[] = [];
  if (pet.age) facts.push({ key: "age", text: ageText0612(lang, pet.age) });
  if (pet.sex) facts.push({ key: "sex", text: L(pet.sex === "male" ? "pet_gender_male" : "pet_gender_female") });
  // 667 — livres et pouces pour un compte américain en anglais (affichage seulement, le serveur garde kg et cm).
  if (pet.weight) facts.push({ key: "weight", text: `${L("pet_weight")} ${petSize667(pet.weight, "weight", lang)}` });
  if (pet.height) facts.push({ key: "height", text: `${L("pet_height")} ${petSize667(pet.height, "height", lang)}` });

  const health: Chip[] = [];
  if (pet.vax === "up_to_date") health.push({ key: "vax", label: `${L("pet_vaccination_status")} · ${L("pet_vax_up_to_date")}`, icon: "shield-check", ...GOOD });
  else if (pet.vax === "partial") health.push({ key: "vax", label: `${L("pet_vaccination_status")} · ${L("pet_vax_partial")}`, icon: "shield-check", ...WARN });
  else if (pet.vax === "late") health.push({ key: "vax", label: `${L("pet_vaccination_status")} · ${L("pet_vax_late")}`, icon: "shield-check", ...WARN });
  // 06/12 (BOB) — trois états du serveur 655 : oui / non / « non précisé » (jamais « non » pour un inconnu).
  if (pet.sterilizedState === "yes") health.push({ key: "ster", label: L("pet_sterilized"), icon: "check", ...GOOD });
  else if (pet.sterilizedState === "no") health.push({ key: "ster-no", label: L("m_ster_no"), icon: "shield-check", ...NO });
  else if (pet.sterilizedState === "unknown") health.push({ key: "ster-unknown", label: L("m_ster_unknown"), icon: "question", ...UNK });
  if (pet.microchippedState === "yes") health.push({ key: "chip", label: L("pet_microchipped"), icon: "check", ...GOOD });
  else if (pet.microchippedState === "no") health.push({ key: "chip-no", label: L("m_chip_no"), icon: "shield-check", ...NO });
  else if (pet.microchippedState === "unknown") health.push({ key: "chip-unknown", label: L("m_chip_unknown"), icon: "question", ...UNK });

  const along: Chip[] = [];
  for (const [k, lab, icon] of [["dogs", "pet_compat_dogs", "paw"], ["cats", "pet_compat_cats", "pets"], ["children", "pet_compat_children", "family"], ["nac", "pet_compat_nac", "paw"]] as const) {
    const v = pet.compat[k];
    if (v === "compatible") along.push({ key: k, label: `${L(lab)} · ${L("pet_compat_yes")}`, icon, ...GOOD });
    else if (v === "supervised") along.push({ key: k, label: `${L(lab)} · ${L("pet_compat_supervised")}`, icon, ...WARN });
    else if (v === "no") along.push({ key: k, label: `${L(lab)} · ${L("pet_compat_no")}`, icon, ...NO });
  }

  const trait = (k: string) => { const v = pt0612(lang, `pet_trait_${k.toLowerCase()}`); return v.startsWith("pet_trait_") ? k : v; };
  const habit = (k: string) => { const v = pt0612(lang, `pet_habit_${k.toLowerCase()}`); return v.startsWith("pet_habit_") ? k : v; };
  const character = [...pet.traits.map(trait), ...pet.habitTags.map(habit)].filter((x, i, a) => x && a.indexOf(x) === i);
  const habits: string[] = [];
  const opt = (base: string, v: string) => { const s = pt0612(lang, `${base}_${v}`); return s.startsWith(base) ? v : s; };
  if (pet.energy) habits.push(`${L("pet_energy_level")} · ${opt("pet_energy", pet.energy)}`);
  if (pet.sleep) habits.push(`${L("pet_sleep")} · ${opt("pet_sleep", pet.sleep)}`);
  if (pet.housetrained) habits.push(`${L("pet_housetrained")} · ${opt("pet_housetrained", pet.housetrained)}`);
  if (pet.leash) habits.push(`${L("pet_leash")} · ${pet.leash === "off_leash" ? L("pet_leash_off") : pet.leash === "on_leash" ? L("pet_leash_on") : pet.leash === "reliable_recall" ? L("pet_leash_recall") : pet.leash}`);
  if (pet.fears) habits.push(`${L("pet_fears")} ${pet.fears}`);

  const care: { label: string; text: string }[] = [];
  if (pet.treatment) care.push({ label: L("pet_current_treatments"), text: pet.treatment });
  if (pet.allergies) care.push({ label: L("m_allergies"), text: pet.allergies });
  if (pet.food) care.push({ label: L("pet_food_restrictions"), text: pet.food });

  const bioLong = pet.bio.length > 220;

  return (
    <section className="overflow-hidden rounded-[24px] bg-white" style={{ boxShadow: `0 0 0 1px ${T.mid}, 0 18px 40px -26px rgba(33,7,2,.55)` }} data-pet-sheet-0612={pet.id} aria-label={L("m_sheet_title").replace("{name}", name)}>
      <div className="md:grid md:grid-cols-[minmax(0,44%)_1fr]">
        {/* Photo généreuse (ou illustration de l'espèce), galerie en dessous. */}
        <div className="relative">
          {main ? (
            <button type="button" onClick={() => setZoom(Math.min(cur, photos.length - 1))} className="group relative block aspect-[4/3] w-full overflow-hidden md:aspect-auto md:h-full md:min-h-[260px]" aria-label={pt0612(lang, "m_photo_open", { name })} data-pet-photo-open-0612="">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={main} alt="" className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" onError={() => setBroken((b) => ({ ...b, [main]: true }))} />
              <span className="absolute bottom-3 right-3 grid h-9 w-9 place-items-center rounded-full bg-cream/95 shadow" aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.dark} strokeWidth="2.4" strokeLinecap="round"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" /></svg>
              </span>
              {photos.length > 1 && <span className="absolute left-3 top-3 rounded-full bg-cream/95 px-2.5 py-1 text-[12px] font-extrabold shadow" style={{ color: T.dark }}>{cur + 1} / {photos.length}</span>}
            </button>
          ) : (
            <div className="grid aspect-[16/9] w-full place-items-center md:aspect-auto md:h-full md:min-h-[220px]" style={{ background: T.grad }} data-pet-art-big-0612="">
              <span className="block overflow-hidden rounded-[28px]" style={{ boxShadow: "0 12px 30px -14px rgba(33,7,2,.6), 0 0 0 3px #fff" }}><SpeciesArt species={pet.species} tone={tone} size={120} /></span>
            </div>
          )}
          {photos.length > 1 && (
            <div className="flex gap-2 overflow-x-auto px-3 pb-1 pt-2 md:absolute md:inset-x-0 md:bottom-0 md:bg-gradient-to-t md:from-[#210702]/60 md:pb-3" data-pet-gallery-0612={photos.length}>
              {photos.map((u, i) => (
                <button key={u} type="button" onClick={() => setCur(i)} aria-label={pt0612(lang, "m_photo_n", { i: i + 1, n: photos.length })} aria-pressed={i === cur}
                  className="h-14 w-14 shrink-0 overflow-hidden rounded-[12px] transition" style={{ boxShadow: i === cur ? `0 0 0 2.5px ${T.c}` : "0 0 0 1.5px #fff" }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={u} alt="" className="h-full w-full object-cover" loading="lazy" onError={() => setBroken((b) => ({ ...b, [u]: true }))} />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="p-4 md:p-5">
          <p className="text-[11px] font-extrabold uppercase tracking-[.12em]" style={{ color: T.dark }}>{pt0612(lang, "m_sheet_title", { name })}</p>
          <h3 className="mt-0.5 font-display text-[24px] font-extrabold leading-tight tracking-[-0.02em] text-[#210702] md:text-[26px]" style={{ overflowWrap: "anywhere" }}>{name}</h3>
          <p className="mt-0.5 text-[14px] font-bold" style={{ color: T.dark }}>{[speciesLabel(pet.species), pet.breed].filter(Boolean).join(" · ")}</p>
          {facts.length > 0 && (
            <ul className="mt-2.5 flex flex-wrap gap-1.5" data-pet-facts-0612="">
              {facts.map((f) => <li key={f.key} className="rounded-full px-3 py-1 text-[13px] font-bold text-[#210702]" style={{ background: T.light }}>{f.text}</li>)}
            </ul>
          )}

          {care.length > 0 && (
            <div className="mt-3 rounded-[16px] p-3" style={{ background: "#FFEFD1", boxShadow: "inset 0 0 0 1.5px #FFB83F" }} data-pet-care-0612="">
              <p className="flex items-center gap-1.5 text-[12px] font-extrabold uppercase tracking-wide" style={{ color: "#6C3800" }}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#6C3800" strokeWidth="2.4" strokeLinecap="round"><path d="M12 3 2.5 20h19zM12 10v4.5M12 17.2h.01" /></svg>
                {L("m_to_know")}
              </p>
              <ul className="mt-1.5 space-y-1">
                {care.map((c) => <li key={c.label} className="text-[14px] leading-snug text-[#210702]"><span className="font-extrabold">{c.label}{colon667(lang).trimEnd()}</span> {c.text}</li>)}
              </ul>
            </div>
          )}

          {(health.length > 0 || along.length > 0) && (
            <ul className="mt-3 flex flex-wrap gap-1.5" data-pet-chips-0612="">
              {[...health, ...along].map((c) => (
                <li key={c.key} data-pet-chip-0612={c.key} className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12.5px] font-bold" style={{ background: c.bg, color: c.fg }}>
                  <AppIcon name={c.icon} size={13} color={c.fg} />{c.label}
                </li>
              ))}
            </ul>
          )}

          {character.length > 0 && (
            <div className="mt-3">
              <p className="text-[12px] font-extrabold uppercase tracking-wide text-[#6A3825]">{L("m_character")}</p>
              <ul className="mt-1 flex flex-wrap gap-1.5" data-pet-traits-0612="">
                {character.map((c) => <li key={c} className="rounded-full bg-white px-2.5 py-1 text-[12.5px] font-bold" style={{ color: T.dark, boxShadow: `inset 0 0 0 1.5px ${T.mid}` }}>{c}</li>)}
              </ul>
            </div>
          )}

          {habits.length > 0 && (
            <div className="mt-3">
              <p className="text-[12px] font-extrabold uppercase tracking-wide text-[#6A3825]">{L("m_habits")}</p>
              <ul className="mt-1 space-y-0.5">{habits.map((h) => <li key={h} className="text-[13.5px] font-semibold text-[#210702]">{h}</li>)}</ul>
            </div>
          )}

          {pet.bio && (
            <div className="mt-3">
              <p className={`whitespace-pre-wrap text-[14px] leading-relaxed text-[#391408] ${bioLong && !more ? "line-clamp-4" : ""}`} style={{ overflowWrap: "anywhere" }} data-pet-bio-0612="">{pet.bio}</p>
              {bioLong && (
                <button type="button" onClick={() => setMore((m) => !m)} className="mt-1 text-[13px] font-extrabold underline underline-offset-2" style={{ color: T.dark }} aria-expanded={more}>
                  {more ? "−" : "+"} {L(more ? "m_close" : "m_read_more")}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
      {zoom !== null && photos.length > 0 && <PetLightbox0612 photos={photos} start={zoom} name={name} onClose={() => setZoom(null)} />}
    </section>
  );
}

/** Plein écran (portail sur <body>) : flèches, clavier, Échap ; on ne quitte pas la page. */
export function PetLightbox0612({ photos, start, name, onClose }: { photos: string[]; start: number; name: string; onClose: () => void }) {
  const { lang } = useT();
  const [i, setI] = useState(start);
  const [mounted, setMounted] = useState(false);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const n = photos.length;
  useEffect(() => { setMounted(true); }, []);
  useEffect(() => {
    if (!mounted) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    try { btnRef.current?.focus({ preventScroll: true }); } catch { /* sans focus */ }
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
      else if (e.key === "ArrowRight") setI((x) => (x + 1) % n);
      else if (e.key === "ArrowLeft") setI((x) => (x - 1 + n) % n);
    };
    window.addEventListener("keydown", k);
    return () => { window.removeEventListener("keydown", k); document.body.style.overflow = prev; };
  }, [mounted, n]);
  if (!mounted) return null;
  return createPortal(
    <div className="fixed inset-0 z-[5100] flex flex-col" style={{ background: "#210702" }} role="dialog" aria-modal="true" aria-label={pt0612(lang, "m_photo_open", { name })} data-pet-lightbox-0612="" onClick={() => closeRef.current()}>
      <div className="flex items-center justify-between px-4 pb-2 pt-[max(12px,env(safe-area-inset-top))] text-white">
        <p className="text-[15px] font-extrabold">{name}{n > 1 ? <span className="ml-2 text-[13px] font-bold text-[#FFDBC5]">{pt0612(lang, "m_photo_n", { i: i + 1, n })}</span> : null}</p>
        <button ref={btnRef} type="button" onClick={(e) => { e.stopPropagation(); closeRef.current(); }} aria-label={pt0612(lang, "m_close")} data-pet-lightbox-close-0612="" className="grid h-11 w-11 place-items-center rounded-full bg-white">
          <AppIcon name="close" size={18} color="#210702" />
        </button>
      </div>
      <div className="relative min-h-0 flex-1" onClick={(e) => e.stopPropagation()}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photos[i]} alt="" className="absolute inset-0 m-auto h-full w-full object-contain p-2" data-pet-lightbox-img-0612={i} />
        {n > 1 && (
          <>
            <button type="button" onClick={() => setI((x) => (x - 1 + n) % n)} aria-label={pt0612(lang, "m_photo_prev")} className="absolute left-3 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-white shadow-lg" data-pet-lightbox-prev-0612="">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#210702" strokeWidth="2.6" strokeLinecap="round"><path d="M15 5l-7 7 7 7" /></svg>
            </button>
            <button type="button" onClick={() => setI((x) => (x + 1) % n)} aria-label={pt0612(lang, "m_photo_next")} className="absolute right-3 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-white shadow-lg" data-pet-lightbox-next-0612="">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#210702" strokeWidth="2.6" strokeLinecap="round"><path d="M9 5l7 7-7 7" /></svg>
            </button>
          </>
        )}
      </div>
      <div className="h-[max(16px,env(safe-area-inset-bottom))]" />
    </div>,
    document.body,
  );
}

/** Propriétaire : invitation douce quand la photo ou les infos clés manquent. Rien si la fiche est complète. */
export function PetNudge0612({ pet }: { pet: PetView0612 }) {
  const { lang } = useT();
  const speciesLabel = useSpeciesLabel0612();
  const name = pet.name || speciesLabel(pet.species);
  const noPhoto = pet.photos.length === 0;
  const thin = (!pet.age && !pet.breed) || (pet.traits.length === 0 && pet.habitTags.length === 0 && !pet.bio);
  if (!noPhoto && !thin) return null;
  const T = PET_TONE_0612.owner;
  const href = `/pets?pet=${encodeURIComponent(pet.id)}${noPhoto ? "" : "&edit=1"}`;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-3 rounded-[18px] p-3" style={{ background: T.light, boxShadow: `inset 0 0 0 1.5px ${T.mid}` }} data-pet-nudge-0612={noPhoto ? "photo" : "info"}>
      <PetPhoto0612 pet={pet} tone="owner" size={44} radius={14} />
      <p className="min-w-[180px] flex-1 text-[13.5px] font-semibold leading-snug text-[#210702]">{pt0612(lang, noPhoto ? "m_nudge_photo" : "m_nudge_info", { name })}</p>
      <Link href={href} className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[13px] font-extrabold text-white" style={{ background: T.grad }} data-pet-nudge-link-0612="">
        <AppIcon name={noPhoto ? "camera" : "pets"} size={15} color="#fff" />{pt0612(lang, noPhoto ? "m_nudge_cta_photo" : "m_nudge_cta_info")}
      </Link>
    </div>
  );
}

/** Rappel discret : vignette(s) + « Pour Rex · 15 → 18 déc. ». */
export function PetReminder0612({ data, dates, tone = "owner", extra }: { data: { pets: PetView0612[]; species: Species0612[]; count: number }; dates?: string; tone?: PetTone0612; extra?: string }) {
  const { lang } = useT();
  const speciesLabel = useSpeciesLabel0612();
  if (!data.pets.length && !data.species.length) return null;
  const who = data.pets.length ? petNames0612(lang, speciesLabel, data.pets) : petHead0612(lang, speciesLabel, data);
  return (
    <p className="mt-2 inline-flex max-w-full items-center gap-2.5 rounded-full bg-white py-1 pl-1 pr-3.5" style={{ boxShadow: `inset 0 0 0 1.5px ${PET_TONE_0612[tone].mid}` }} data-pet-reminder-0612="">
      <PetThumbs0612 pets={data.pets} species={data.species} count={data.count} tone={tone} size={34} />
      <span className="min-w-0 break-words py-0.5 text-[14px] font-extrabold leading-snug" style={{ color: PET_TONE_0612[tone].dark }}>
        {pt0612(lang, "m_for_pet", { name: who })}
        {dates ? <span className="font-bold text-[#6A3825]"> · <Tenu677 text={dates} /></span> : null}
        {extra ? <span className="font-semibold text-[#6A3825]"> · {extra}</span> : null}
      </span>
    </p>
  );
}

/** Ligne courte « vignette + Rex · Corgi · 3 ans » (bulle de la PawMap, listes). Rien sans animal connu. */
/**
 * 06/12 (BOB, capture 102) — « Nala · Berger australien · 2 ans » sur plusieurs lignes sans JAMAIS commencer une
 * ligne par « · » : chaque morceau porte son point médian devant lui, et le point du morceau qui ouvre une ligne
 * tombe dans une marge rognée (overflow hidden). L'âge ne se coupe jamais. Les lecteurs d'écran lisent la ligne
 * entière (« Rex · Corgi · 3 ans ») une seule fois.
 */
export function PetHeadText0612({ data, className = "", style, attrs }: { data: { pets: PetView0612[]; species: Species0612[]; count: number }; className?: string; style?: CSSProperties; attrs?: Record<string, string> }) {
  const { lang } = useT();
  const speciesLabel = useSpeciesLabel0612();
  const parts = petHeadParts0612(lang, speciesLabel, data);
  if (!parts.length) return null;
  const ageLast = data.pets.length === 1 && !!data.pets[0].age;
  return (
    <span className={`block overflow-hidden ${className}`} style={style} {...attrs}>
      <span className="sr-only">{petHead0612(lang, speciesLabel, data)}</span>
      <span aria-hidden="true" className="flex flex-wrap" style={{ marginLeft: "-0.9em" }}>
        {parts.map((p, i) => (
          <span key={i} className={`inline-flex min-w-0 ${ageLast && i === parts.length - 1 ? "whitespace-nowrap" : ""}`} data-pet-head-part-0612={ageLast && i === parts.length - 1 ? "age" : String(i)}>
            <span className="flex-none text-center" style={{ width: "0.9em" }} data-pet-head-sep-0612="">·</span>
            <span className="min-w-0" style={{ overflowWrap: "anywhere" }}>{p}</span>
          </span>
        ))}
      </span>
    </span>
  );
}

export function PetHeadRow0612({ data, tone, size = 44, sub }: { data: { pets: PetView0612[]; species: Species0612[]; count: number }; tone: PetTone0612; size?: number; sub?: string }) {
  const { lang } = useT();
  const speciesLabel = useSpeciesLabel0612();
  if (!data.pets.length && !data.species.length) return null;
  return (
    <div className="flex items-center gap-2.5" data-pet-head-row-0612="">
      <PetThumbs0612 pets={data.pets} species={data.species} count={data.count} tone={tone} size={size} />
      <div className="min-w-0 flex-1">
        <PetHeadText0612 data={data} className="text-[14.5px] font-extrabold leading-snug text-[#210702]" />
        {sub ? <p className="text-[12px] font-bold leading-snug" style={{ color: PET_TONE_0612[tone].dark }}>{sub}</p> : null}
      </div>
    </div>
  );
}
