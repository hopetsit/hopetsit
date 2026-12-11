"use client";

import Link from "@/components/SiteLink";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n/LanguageProvider";
import { gp } from "@/lib/i18n/guestPublish2809";
import { parseAskFor, type AskRole } from "@/lib/i18n/demander2809";
import { trackSiteEvent } from "@/components/SiteAnalytics";
import ServiceLocationPicker587 from "@/components/ServiceLocationPicker587";
// 29/09 (NEO) — « N gardiens et promeneurs à <ville> seront prévenus » sous le bouton.
import ProofNearButton2909 from "@/components/ProofNearButton2909";
// 616 (LEO, 08/10) — ville choisie dans une liste « GPS » + bouton « Ma position ».
import CityAutocomplete616, { searchCities616, type CityCoords } from "@/components/CityAutocomplete616";
import { c616 } from "@/lib/i18n/cityPicker616";
// 11/10 (SAM) — formulaire en 2 étapes : un écran pour la demande, un pour le compte.
import { f2 } from "@/lib/i18n/formulaire2etapes1110";
import { locationComplete, locationOptions, locationToSend, p587, type ServiceLocation } from "@/lib/i18n/publish587";
// 1617 (LEO, 16/10) — « N gardiens prévenus » / « aucun : partage » + refus de doublon.
import PublishedConfirmation1617, { type PublishedInfo } from "@/components/PublishedConfirmation1617";
// 661 (prompt de Daniel du 09/12, §5) — « Prix de la prestation » : même calcul et mêmes mots que l'app.
import { fixedPriceFields661 } from "@/lib/ownerPrice661";
import { x661 } from "@/lib/i18n/prix661";
import { OwnerPriceSummary661 } from "@/components/OwnerPrice661";
import { p1617 } from "@/lib/i18n/publier1617";
// 620 (LEO, 24/10, ordre de Daniel) — 4 services depuis le catalogue serveur, « Quand ? »
// en 3 cartes (précises / approximative / à prévoir), visites par jour, estimation.
import { EstimateLine620, VisitsPerDay620 } from "@/components/DateMode620";
import { d620, serviceLabel620 } from "@/lib/i18n/dates620";
import { LEGACY_SERVICES_620, readProviderRates620, type DateMode620, type ProviderRates620, type ServiceDef620 } from "@/lib/services620";
// 06/11/2026 (NEO, ordre de Daniel « dates obligatoires ») — plus d'option « dates à prévoir » pour une
// NOUVELLE demande : mesure de FLO (14 j), 19 demandes sur 45 avec candidats étaient « à prévoir » → aucun
// prix total, jamais de bouton « Payer » (409 DATES_REQUIRED), 0 paiement. Dates de début et de fin
// obligatoires ; pour une balade : date + heure. Les demandes existantes ne changent pas.
import { dr, walkEndIso0611, walkStartIso0611 } from "@/lib/i18n/datesRequired0611";
import { c2610 } from "@/lib/i18n/cand2610";
import { k1011 } from "@/lib/i18n/conclure1011";
import { AppIcon } from "@/components/AppIcon";
// 652 (LEO, ordre de Daniel du 02/12/2026 « corrige tout et build tout ») — ville sous le code postal + oublis tous
// marqués d'un coup (cadre rouge, message ludique, défilement jusqu'au 1er, rappel au-dessus du bouton).
import PostalCity652 from "@/components/PostalCity652";
import { l652, reminder652 } from "@/lib/i18n/lot652";
import {
  API_BASE,
  ApiError,
  createPostWithMeta,
  createPostWithMediaMeta,
  getMyProfile,
  getServiceCatalog620,
  getStoredUser,
  login,
  resendVerificationCode,
  signup,
  verifyEmail,
} from "@/lib/api";

// v402 — Owner publie une annonce depuis le SITE (parité app). Endpoint
// existant POST /posts (owner only). Aucun impact app.
/** Brouillon gardé le temps de l'inscription (ce navigateur seulement). */
const DRAFT_KEY = "hopetsit_post_draft_v1";
const HHMM_1011 = /^([01]\d|2[0-3]):[0-5]\d$/;

/** 639 — interrupteur des « Infos pratiques » (même dessin que ceux de la PawMap). Sans hook. */
function Switch639({ testId, on, onToggle, title, sub }: { testId: string; on: boolean; onToggle: () => void; title: string; sub: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      data-testid={testId}
      onClick={onToggle}
      className="flex w-full items-center gap-3 rounded-xl border border-line-strong bg-bg-soft px-3 py-2.5 text-left max-lg:min-h-[44px]"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-ink">{title}</span>
        <span className="block text-xs leading-snug text-[#6E4F48]">{sub}</span>
      </span>
      <span aria-hidden className="relative inline-block h-7 w-12 shrink-0 rounded-full transition" style={{ background: on ? "#C92A12" : "#F0E3DF" }}>
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? "left-6" : "left-1"}`} />
      </span>
    </button>
  );
}

// 652 — champs obligatoires de l'étape 1 (l'animal reste facultatif ici, comme avant).
type Miss652 = "service" | "place" | "dates" | "city" | "postal" | "body";

export default function CreatePostPage() {
  const { t, lang } = useT();
  const router = useRouter();

  const [role, setRole] = useState<string | null>(null);
  // 22/09/2026 — LE FORMULAIRE D'ABORD, LE COMPTE À LA FIN.
  // Mesure du 22/09 : 33 inscriptions en 7 jours, 12 e-mails vérifiés (36 %).
  // On demandait à un inconnu de créer un compte PUIS d'aller chercher un code
  // dans sa boîte mail avant même de pouvoir décrire son besoin — et aucune
  // demande n'a jamais été publiée. Désormais on écrit la demande, puis on
  // crée le compte : le brouillon est gardé et repris après la vérification.
  const [invite, setInvite] = useState(false);
  // La ville est OBLIGATOIRE : c'est elle qui déclenche l'alerte « nouvelle
  // demande près de chez toi » chez les gardiens. Sans elle, une demande
  // publiée depuis le site ne prévenait PERSONNE.
  const [city, setCity] = useState("");
  // 616 — coordonnées de la ville CHOISIE (liste ou « Ma position »), envoyées
  // dans location.lat/lng : le serveur s'en sert pour l'alerte à 100 km
  // (sinon il géocode le nom tapé, au risque de se tromper de ville).
  const [cityCoords, setCityCoords] = useState<CityCoords | null>(null);
  const [cityLabel, setCityLabel] = useState("");
  const autoCity652 = useRef(""); // ZOE 02/12 — ville remplie par le code postal (pas à la main)
  const [body, setBody] = useState("");
  const [services, setServices] = useState<string[]>([]);
  // v587 (point 8 de Daniel) — lieu du service pour CHAQUE service (avant :
  // seulement pour la garde à domicile ; rien pour la garderie ni la promenade).
  const [svcLocation, setSvcLocation] = useState("");
  const [meetingPoint, setMeetingPoint] = useState("");
  // v587 (option A de Daniel) — « Mon budget », facultatif, devise du compte.
  const [budget, setBudget] = useState("");
  const [budgetCur, setBudgetCur] = useState("EUR");
  // 1011 (contrat « conclure ») — horaires « HH:MM » et « je n'ai pas de voiture », facultatifs.
  const [timeFrom, setTimeFrom] = useState("");
  const [timeTo, setTimeTo] = useState("");
  const [ownerNoCar, setOwnerNoCar] = useState(false);
  // 639 (contrat §1) — « Je fournis la nourriture » : null = pas touché (rien envoyé).
  const [foodProvided, setFoodProvided] = useState<boolean | null>(null);
  const budgetAmount = (() => {
    const n = Number(budget.replace(/\s/g, "").replace(",", "."));
    return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0;
  })();
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  // 620 — catalogue des services (null = serveur d'avant le 620 : 3 services,
  // dates obligatoires, aucune estimation = comportement d'avant), mode de
  // dates, visites par jour (visite à domicile), tarifs du prestataire ciblé.
  const [catalog, setCatalog] = useState<ServiceDef620[] | null>(null);
  const [dateMode, setDateMode] = useState<DateMode620>("exact");
  // 0611 (NEO) — balade : une date + une heure (heure locale du propriétaire), fin = début + 60 min.
  const [walkTime, setWalkTime] = useState("10:00");
  const [visitsPerDay, setVisitsPerDay] = useState(1);
  const [targetRates, setTargetRates] = useState<ProviderRates620 | null>(null);
  const preRef = useRef("");
  const [postalCode, setPostalCode] = useState(""); // 23/10 (BOB, ordre de Daniel) — la demande est placée au code postal, pas au centre de la ville
  const [notes, setNotes] = useState("");
  const [animalCount, setAnimalCount] = useState(1);
  const [animalTypes, setAnimalTypes] = useState<string[]>([]);
  const [photos, setPhotos] = useState<File[]>([]);

  // v404 — types d'animaux concernés par l'annonce (clés stables + emoji).
  const ANIMAL_TYPES: { key: string; emoji: string }[] = [
    { key: "dog", emoji: "🐶" },
    { key: "cat", emoji: "🐱" },
    { key: "nac", emoji: "🐹" },
    { key: "bird", emoji: "🐦" },
    { key: "reptile", emoji: "🦎" },
    { key: "other", emoji: "🐾" },
  ];
  function toggleAnimalType(k: string) {
    setAnimalTypes((prev) => (prev.includes(k) ? prev.filter((x) => x !== k) : [...prev, k]));
  }
  const animalTypeLabel = (k: string) =>
    ({ dog: t("posts_animal_dog"), cat: t("posts_animal_cat"), nac: t("posts_animal_nac"), bird: t("posts_animal_bird"), reptile: t("posts_animal_reptile"), other: t("posts_animal_other") } as Record<string, string>)[k] || k;
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  // 28/09 soir (NEO, mission BOB validée par Daniel) — « Demander à Sasha ».
  // Le bouton de la carte publique et des fiches /p/… arrive ici avec
  // ?for=<rôle>:<id>. La demande est ADRESSÉE à ce prestataire : le serveur
  // le prévient en premier (notification distincte), puis la ville comme
  // avant. Le prénom vient de la fiche publique (« Prénom I. »). Gardé dans le
  // brouillon, comme le reste. Fiche introuvable → ciblage abandonné, la
  // demande part normalement à la ville.
  const [target, setTarget] = useState<{ role: AskRole; id: string } | null>(null);
  const [targetName, setTargetName] = useState("");

  // 28/09/2026 (NEO, mission BOB validée par Daniel) — UNE SEULE ÉTAPE.
  // Mesure du 28/09 (7 jours) : 8 visiteurs sur ce formulaire, 9 sur /signup,
  // 0 demande publiée. L'invité devait remplir la demande, partir sur /signup,
  // puis /verify-email, puis revenir ici et republier : 4 écrans. Désormais le
  // compte (prénom, e-mail, mot de passe, CGU — le minimum exigé par
  // POST /auth/signup) se remplit ICI, le code e-mail se tape ICI, et la
  // demande part toute seule dès que le compte est actif.
  const [accName, setAccName] = useState("");
  const [accEmail, setAccEmail] = useState("");
  const [accPassword, setAccPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [referralCode, setReferralCode] = useState("");
  const [step, setStep] = useState<"form" | "code">("form");
  const [pendingEmail, setPendingEmail] = useState("");
  const [code, setCode] = useState("");
  const [info, setInfo] = useState("");
  const accStarted = useRef(false);

  // 11/10/2026 (SAM, mission BOB) — DEUX ÉTAPES, UN ÉCRAN CHACUNE.
  // Mesure du 10/10 (3 jours de pub Paris) : 225 arrivées → 3 formulaires
  // ouverts → 0 demande ; sur 7 jours, 10 formulaires ouverts et PERSONNE n'a
  // touché le champ « Prénom » (pub_compte = 0). À 375 px le formulaire faisait
  // 3 338 px (4,1 écrans), 11 champs, le compte à 1 551 px, « Publier » à
  // ≈ 3 200 px. Étape 1 = ville, service, dates, une phrase, « Continuer ».
  // Étape 2 = compte (invité) + « Publier ma demande » ; budget, notes,
  // animaux et photos sont repliés (facultatifs). Repère `pub_etape2` pour
  // mesurer étape 1 → étape 2.
  const [etape, setEtape] = useState<1 | 2>(1);
  const [details, setDetails] = useState(false);
  // 1617 — écran de confirmation (N prévenus réels) et demande existante (409).
  const [published, setPublished] = useState<PublishedInfo | null>(null);
  const [dupId, setDupId] = useState<string | null>(null);
  const etape2Started = useRef(false);
  // 652 — oublis de l'étape 1, dans l'ordre de l'écran. `tried652` = « Continuer » (ou « Publier ») a été appuyé ;
  // les cadres se recalculent en direct (un champ rempli perd son cadre). Hooks en tête : rien après un retour.
  const [tried652, setTried652] = useState(false);
  const [focus652, setFocus652] = useState<{ k: Miss652; n: number } | null>(null);
  const serviceRef652 = useRef<HTMLDivElement>(null);
  const placeRef652 = useRef<HTMLDivElement>(null);
  const datesRef652 = useRef<HTMLDivElement>(null);
  const cityRef652 = useRef<HTMLDivElement>(null);
  const postalRef652 = useRef<HTMLInputElement>(null);
  const bodyRef652 = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!focus652) return;
    const id = window.setTimeout(() => {
      const box: HTMLElement | null = focus652.k === "service" ? serviceRef652.current : focus652.k === "place" ? placeRef652.current
        : focus652.k === "dates" ? datesRef652.current : focus652.k === "city" ? cityRef652.current
        : focus652.k === "postal" ? postalRef652.current : bodyRef652.current;
      if (!box) return;
      const el = box.matches("input,button,textarea") ? box : (box.querySelector<HTMLElement>("input:not([type=hidden]),button,textarea") ?? box);
      try { box.scrollIntoView({ behavior: "smooth", block: "center" }); } catch { /* vieux navigateur */ }
      try { el.focus({ preventScroll: true }); } catch { /* champ absent */ }
    }, 60);
    return () => window.clearTimeout(id);
  }, [focus652]);

  function addPhotos(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setPhotos((prev) => [...prev, ...files].slice(0, 10)); // max 10
    e.target.value = ""; // permet de re-sélectionner le même fichier
  }

  function removePhoto(idx: number) {
    setPhotos((prev) => prev.filter((_, i) => i !== idx));
  }

  // 620 — catalogue des services (GET /app-config/services). `pre=visites`
  // (e-mail de la pub) devient une vraie visite à domicile dès que le serveur
  // la connaît.
  useEffect(() => {
    let alive = true;
    getServiceCatalog620().then((c) => {
      if (!alive) return;
      setCatalog(c);
      if (c && preRef.current === "visites" && c.some((x) => x.key === "home_visit")) {
        setServices((cur) => (cur.length === 0 || cur[0] === "house_sitting" ? ["home_visit"] : cur));
        setSvcLocation("at_owner");
      }
    });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    const u = getStoredUser();
    setInvite(!u);
    if (u) setRole(u.role);
    // v587 — devise du compte pour le budget (repli EUR ; le serveur applique
    // de toute façon celle du propriétaire si rien n'est envoyé).
    if (u) {
      getMyProfile()
        .then((p) => {
          const c = String((p as { currency?: string })?.currency || "").toUpperCase(); if (c) setBudgetCur(c);
          // 29/09 (NEO) — ville du profil pré-remplie pour un membre (mesure du
          // 29/09 sur l'app : le champ ville arrive vide alors que le profil en a
          // une). Jamais par-dessus une ville déjà posée (?city=, brouillon, saisie).
          const pc = String((p as { city?: string })?.city || "").trim();
          if (pc && !pc.includes("@")) setCity((cur) => cur || pc);
        })
        .catch(() => { /* hors ligne : EUR */ });
    }

    // Mesure de l'entonnoir invité (libellé court, aucune donnée perso).
    if (!u) trackSiteEvent("cta_click", { label: "pub_ouvert" });

    // Ville pré-remplie par la page ville d'où l'on vient (?city=Paris).
    // 12/10 (SAM) — ?etape=2 : arrivée depuis le formulaire court de la page
    // Paris (ParisHeroForm), la demande est déjà dans le brouillon.
    let etapeQ = "";
    try {
      const q = new URLSearchParams(window.location.search);
      const c = (q.get("city") || "").trim();
      if (c) setCity(c);
      etapeQ = (q.get("etape") || "").trim();
      // Code parrain (même règle que /signup : format exact uniquement).
      const ref = (q.get("ref") || "").trim();
      if (/^[A-HJ-NP-Z2-9]{8}$/.test(ref)) setReferralCode(ref);
      // Prestataire ciblé (« Demander à <prénom> »).
      const forQ = parseAskFor(q.get("for"));
      if (forQ) setTarget(forQ);
      // 21/10 (SAM) — arrivée depuis l'e-mail de la pub à formulaire Meta :
      // le contact a déjà choisi service, animal et date dans la pub. Mesure
      // du 20-21/10 : 3 contacts → 3 formulaires ouverts → 1 étape 2 → 0
      // demande ; il devait tout retaper. On pré-remplit ces choix (jamais de
      // donnée personnelle dans l'URL) ; le brouillon, s'il existe, a priorité.
      const pre = (q.get("pre") || "").trim();
      preRef.current = pre;
      const svc = ({ garde: "house_sitting", visites: "house_sitting", promenade: "dog_walking" } as Record<string, string>)[pre];
      if (svc) {
        setServices([svc]);
        if (pre === "visites") setSvcLocation("at_owner");
        const an = ({ chien: "dog", chat: "cat", autre: "other" } as Record<string, string>)[(q.get("animal") || "").trim()];
        if (an) setAnimalTypes([an]);
        // Langue de la phrase = celle de l'e-mail (?pl=), la langue de la page
        // pouvant encore changer après le montage.
        const fr = (q.get("pl") || lang) === "fr";
        const qui = an === "dog" ? (fr ? "mon chien" : "my dog") : an === "cat" ? (fr ? "mon chat" : "my cat") : (fr ? "mon animal" : "my pet");
        const quoi = pre === "promenade" ? (fr ? "des promenades pour" : "dog walks for") : pre === "visites" ? (fr ? "des visites à domicile pour" : "drop-in visits for") : (fr ? "une garde pour" : "a pet sitter for");
        const quand = ({ bientot: fr ? " dans les 15 jours" : " within 2 weeks", fetes: fr ? " pendant les fêtes de fin d'année" : " over the holidays" } as Record<string, string>)[(q.get("quand") || "").trim()] || "";
        setBody(`${fr ? "Je cherche" : "I'm looking for"} ${quoi} ${qui}${quand}.`);
        trackSiteEvent("cta_click", { label: "pub_prerempli" });
      }
    } catch { /* URL exotique */ }

    // Brouillon laissé avant l'inscription : on le remet tel quel.
    try {
      const brut = window.localStorage.getItem(DRAFT_KEY);
      if (!brut) return;
      const d = JSON.parse(brut) as Record<string, unknown>;
      if (typeof d.body === "string") setBody(d.body);
      if (Array.isArray(d.services)) setServices(d.services as string[]);
      if (typeof d.serviceLocation === "string") setSvcLocation(d.serviceLocation);
      else if (d.venue === "owners_home") setSvcLocation("at_owner");
      else if (d.venue === "sitters_home") setSvcLocation("at_sitter");
      if (typeof d.meetingPoint === "string") setMeetingPoint(d.meetingPoint);
      if (typeof d.budget === "string") setBudget(d.budget);
      if (typeof d.timeFrom === "string" && HHMM_1011.test(d.timeFrom)) setTimeFrom(d.timeFrom);
      if (typeof d.timeTo === "string" && HHMM_1011.test(d.timeTo)) setTimeTo(d.timeTo);
      if (d.ownerNoCar === true) setOwnerNoCar(true);
      if (typeof d.foodProvided === "boolean") setFoodProvided(d.foodProvided);
      if (typeof d.startDate === "string") setStartDate(d.startDate);
      if (typeof d.endDate === "string") setEndDate(d.endDate);
      // 0611 (NEO) — un brouillon « à prévoir » repart en « dates précises » : l'option n'existe plus.
      if (d.dateMode === "exact" || d.dateMode === "approx") setDateMode(d.dateMode);
      if (typeof d.walkTime === "string" && /^\d{2}:\d{2}$/.test(d.walkTime)) setWalkTime(d.walkTime);
      if (d.visitsPerDay === 2) setVisitsPerDay(2);
      if (typeof d.postalCode === "string") setPostalCode(d.postalCode);
      if (typeof d.notes === "string") setNotes(d.notes);
      if (typeof d.animalCount === "number") setAnimalCount(d.animalCount);
      if (Array.isArray(d.animalTypes)) setAnimalTypes(d.animalTypes as string[]);
      if (typeof d.city === "string" && d.city) {
        setCity(d.city);
        const la = Number(d.cityLat), ln = Number(d.cityLng);
        if (Number.isFinite(la) && Number.isFinite(ln) && !(la === 0 && ln === 0)) {
          setCityCoords({ lat: la, lng: ln });
          if (typeof d.cityLabel === "string") setCityLabel(d.cityLabel);
        }
      }
      // Ciblage gardé avec le brouillon (l'URL, si elle en porte un, a priorité).
      {
        const tp = d.targetProvider as { role?: string; id?: string } | undefined;
        const fromDraft = tp && parseAskFor(`${tp.role}:${tp.id}`);
        if (fromDraft) setTarget((cur) => cur || fromDraft);
      }
      // Page rechargée pendant la saisie du code : on revient sur le code.
      if (!u && typeof d.pendingEmail === "string" && d.pendingEmail) {
        setPendingEmail(d.pendingEmail);
        setAccEmail(d.pendingEmail);
        setStep("code");
      }
      if (typeof d.accName === "string") setAccName(d.accName);
      // 12/10 (SAM) — demande déjà écrite sur la page Paris : on ouvre
      // directement l'étape 2 (compte + « Publier »). « Modifier ma demande »
      // ramène à l'étape 1 pré-remplie. Brouillon incomplet → étape 1.
      if (etapeQ === "2" && !u && typeof d.body === "string" && d.body.trim()
          && Array.isArray(d.services) && typeof d.services[0] === "string"
          && locationComplete(d.services[0], String(d.serviceLocation || ""), String(d.meetingPoint || ""))) {
        setEtape(2);
        if (!etape2Started.current) {
          etape2Started.current = true;
          trackSiteEvent("cta_click", { label: "pub_etape2" });
        }
      }
    } catch { /* brouillon illisible → on repart d'une page vierge */ }
  }, [router]);

  // Prénom du prestataire ciblé, lu sur sa fiche publique (jamais stocké).
  useEffect(() => {
    if (!target) { setTargetName(""); setTargetRates(null); return; }
    let vivant = true;
    fetch(`${API_BASE}/${target.role}s/${target.id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!vivant) return;
        const f = (d && (d.sitter || d.walker)) as { firstName?: string; name?: string } | undefined;
        const first = ((f && (f.firstName || f.name)) || "").trim().split(/\s+/)[0];
        if (first) setTargetName(first);
        else setTarget(null);
        // 620 — ses tarifs servent à l'estimation ; son métier pré-remplit le
        // service si rien n'est encore choisi (« Réserver » depuis la PawMap).
        setTargetRates(f ? readProviderRates620(f) : null);
        if (first) setServices((cur) => (cur.length ? cur : [target.role === "walker" ? "dog_walking" : "house_sitting"]));
      })
      .catch(() => { /* hors ligne : on garde le ciblage, le prénom viendra ou pas */ });
    return () => { vivant = false; };
  }, [target]);

  const svcLabel = (s: string) =>
    s === "house_sitting"
      ? t("posts_svc_house_sitting")
      : s === "day_care"
        ? t("posts_svc_day_care")
        : s === "home_visit"
          ? d620(lang, "svc_home_visit")
          : t("posts_svc_dog_walking");
  // 620 — les services à proposer : le catalogue du serveur (4), sinon les 3 d'avant.
  const serviceDefs: ServiceDef620[] = catalog ?? LEGACY_SERVICES_620;
  const mode620: DateMode620 = catalog ? dateMode : "exact";

  function toggleService(s: string) {
    // v404 — Daniel : UN SEUL service par annonce (avant on pouvait cocher les
    // 3). Évite aussi les annonces mixant dog_walking + autres qui brouillent
    // le filtrage walker/sitter. Re-cliquer le service actif le désélectionne.
    const next = services.includes(s) ? [] : [s];
    setServices(next);
    // v587 — un lieu qui ne va plus avec le nouveau service est vidé.
    setSvcLocation((cur) => (locationOptions(next[0], cur).includes(cur as ServiceLocation) ? cur : ""));
  }

  const service = services[0] || "";
  const isWalk = service === "dog_walking";
  /** 0611 (NEO) — dates OBLIGATOIRES : balade = date + heure ; sinon début et fin, début ≤ fin. */
  function datesError(): string {
    if (isWalk) return startDate && /^\d{2}:\d{2}$/.test(walkTime) ? "" : dr(lang, "walk_required");
    if (!startDate || !endDate) return f2(lang, "dates_required");
    if (endDate < startDate) return d620(lang, "dates_order");
    return "";
  }
  const needsVenue = services.includes("house_sitting");
  // Le serveur exige encore houseSittingVenue pour la garde à domicile : il se
  // déduit du lieu choisi (chez moi = owners_home, chez le gardien = sitters_home).
  const venue: "owners_home" | "sitters_home" = svcLocation === "at_sitter" ? "sitters_home" : "owners_home";

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    // 11/10 — touche Entrée à l'étape 1 = « Continuer », jamais une publication.
    if (etape === 1) { onContinue(); return; }
    // 652 — un oubli de l'étape 1 (brouillon repris, retour arrière…) : retour à l'étape 1, TOUS les oublis marqués.
    // Mêmes règles qu'avant : phrase, service + lieu, dates (0611), ville, code postal (23/10).
    if (missing652().length || datesError()) { setEtape(1); onContinue(); return; }
    // 616 — ville tapée sans être choisie : on prend la 1re suggestion ; aucune
    // ville trouvée → on demande gentiment de choisir dans la liste. Géocodeur
    // injoignable → on laisse partir (le serveur géocode lui-même le nom).
    let loc: { city: string; lat?: number; lng?: number } = cityCoords
      ? { city: city.trim(), lat: cityCoords.lat, lng: cityCoords.lng }
      : { city: city.trim() };
    if (!cityCoords) {
      setBusy(true); // pas de double envoi pendant la résolution
      try {
        const r = await searchCities616(city.trim(), lang);
        if (!r.length) {
          setErr(c616(lang, "choose_from_list"));
          setBusy(false);
          return;
        }
        loc = { city: r[0].city, lat: r[0].lat, lng: r[0].lng };
        setCity(r[0].city);
        setCityCoords({ lat: r[0].lat, lng: r[0].lng });
        setCityLabel(r[0].label);
      } catch { /* hors ligne : nom seul */ }
    }

    setBusy(true);
    setErr("");
    setInfo("");

    // Invité : on crée le compte propriétaire ici même. Aucune demande n'est
    // envoyée tant que le compte n'est pas actif (le serveur la refuserait).
    if (invite) {
      const name = accName.trim();
      const em = accEmail.trim().toLowerCase();
      const fail = (m: string) => { setErr(m); setBusy(false); };
      if (!name) return fail(gp(lang, "acc_name_required"));
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) return fail(gp(lang, "acc_email_invalid"));
      // Mêmes règles que /signup et que l'app (les modèles exigent 8 caractères).
      if (accPassword.length < 8 || !/[A-Z]/.test(accPassword) || !/[a-z]/.test(accPassword) || !/[0-9]/.test(accPassword)) {
        return fail(t("auth_error_password_rules"));
      }
      if (!acceptTerms) return fail(t("signup_terms_required"));
      saveDraft({ accName: name, ...locDraft(loc) });
      try {
        const res = await signup({
          name, email: em, password: accPassword, role: "owner", city: loc.city, lang,
          ...(postalCode.trim() ? { postalCode: postalCode.trim() } : {}),
          ...(referralCode ? { referralCode } : {}),
        });
        if (!res.needsVerification && res.token) {
          await publishAfterAccount(loc);
          return;
        }
        // Le serveur a envoyé le code : on le demande SUR PLACE.
        saveDraft({ accName: name, pendingEmail: em, ...locDraft(loc) });
        setPendingEmail(em);
        setCode("");
        setStep("code");
        trackSiteEvent("cta_click", { label: "pub_code_envoye" });
      } catch (e) {
        if (e instanceof ApiError && e.status === 409) {
          // Compte propriétaire déjà vérifié : on tente la connexion avec le
          // mot de passe saisi, et la demande part dans la foulée.
          try {
            await login(em, accPassword);
            trackSiteEvent("cta_click", { label: "pub_connexion" });
            await publishAfterAccount(loc);
            return;
          } catch {
            setErr(gp(lang, "taken"));
          }
        } else {
          setErr(e instanceof ApiError && e.message ? e.message : t("auth_error_generic"));
        }
      } finally {
        setBusy(false);
      }
      return;
    }

    try {
      await publishNow(false, loc);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        // Session expirée pendant la saisie : on garde le travail de la
        // personne plutôt que de le jeter avec elle vers /login.
        saveDraft(locDraft(loc));
        router.replace(`/login?next=${encodeURIComponent("/posts/create")}`);
        return;
      }
      if (!handleDuplicate(e)) setErr(e instanceof ApiError ? e.message : t("posts_error"));
    } finally {
      setBusy(false);
    }
  }

  /** Brouillon (jamais le mot de passe) : survit à un rechargement. */
  function saveDraft(extra: Record<string, unknown> = {}) {
    try {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify({
        body, services, serviceLocation: svcLocation, meetingPoint, startDate, endDate, notes,
        dateMode, visitsPerDay, walkTime,
        animalCount, animalTypes, city, postalCode, budget, timeFrom, timeTo, ownerNoCar, targetProvider: target,
        ...(foodProvided !== null ? { foodProvided } : {}),
        ...(cityCoords ? { cityLat: cityCoords.lat, cityLng: cityCoords.lng, cityLabel } : {}),
        ...extra,
      }));
    } catch { /* navigation privée : on continue sans mémoriser */ }
  }

  /** Ville résolue à mémoriser dans le brouillon (survit au code e-mail). */
  function locDraft(l: { city: string; lat?: number; lng?: number }): Record<string, unknown> {
    return typeof l.lat === "number" && typeof l.lng === "number"
      ? { city: l.city, cityLat: l.lat, cityLng: l.lng }
      : { city: l.city };
  }

  async function publishNow(fromGuest: boolean, locIn?: { city: string; lat?: number; lng?: number }) {
    // 616 — ville + coordonnées (location.lat/lng, lues par l'alerte 100 km).
    const loc = locIn || (cityCoords
      ? { city: city.trim(), lat: cityCoords.lat, lng: cityCoords.lng }
      : { city: city.trim() });
    const input = {
      body: body.trim(),
      serviceTypes: services,
      houseSittingVenue: needsVenue ? venue : undefined,
      serviceLocation: service ? locationToSend(service, svcLocation) : undefined,
      meetingPoint: svcLocation === "meeting_point" ? meetingPoint.trim() : undefined,
      // 0611 (NEO) — toujours des dates ; balade : date + heure locale → ISO, fin = début + 60 min.
      startDate: isWalk ? walkStartIso0611(startDate, walkTime) || undefined : startDate ? new Date(startDate).toISOString() : undefined,
      endDate: isWalk ? walkEndIso0611(walkStartIso0611(startDate, walkTime)) || undefined : endDate ? new Date(endDate).toISOString() : undefined,
      // 620 — mode de dates + visites par jour (rien envoyé sur un serveur d'avant le 620). Jamais « tbd » (0611).
      dateMode: catalog ? (isWalk ? "exact" : mode620) : undefined,
      visitsPerDay: catalog && service === "home_visit" ? visitsPerDay : undefined,
      notes: notes.trim() || undefined,
      animalCount: animalCount > 0 ? animalCount : undefined,
      animalTypes: animalTypes.length ? animalTypes : undefined,
      // Sans ville, aucun gardien n'est prévenu (cf. le commentaire plus haut).
      location: loc,
      // 23/10 (BOB, ordre de Daniel) — code postal : le serveur place la demande là, pas au centre de la ville.
      postalCode: postalCode.trim() || undefined,
      // v587 — budget facultatif (rien envoyé sans montant). 661 — c'est le « Prix de la prestation » :
      // il part avec `ownerPriceFixed: true` (JSON et multipart) ; le serveur décide de poser le marqueur.
      budget: budgetAmount > 0 ? budgetAmount : undefined,
      budgetCurrency: budgetAmount > 0 ? budgetCur : undefined,
      ownerPriceFixed: fixedPriceFields661(budget, budgetCur).ownerPriceFixed,
      // 1011 — horaires et « sans voiture » (rien envoyé si vide ; valeur invalide jamais envoyée).
      timeFrom: HHMM_1011.test(timeFrom) ? timeFrom : undefined,
      timeTo: HHMM_1011.test(timeTo) ? timeTo : undefined,
      ownerNoCar: ownerNoCar ? true : undefined,
      // 639 (contrat §1) — nourriture : true/false seulement si l'interrupteur a été touché.
      foodProvided: foodProvided === null ? undefined : foodProvided,
      // 28/09 — « Demander à <prénom> » : ce prestataire est prévenu en premier.
      targetProvider: target || undefined,
    };
    // Avec photos → /posts/with-media (postType=request) ; sinon → /posts.
    // 1617 — la réponse porte `notified` (réel) et `alertRadiusKm` : on les montre.
    setDupId(null);
    const meta = photos.length > 0
      ? await createPostWithMediaMeta(input, photos)
      : await createPostWithMeta(input);
    try { window.localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
    trackSiteEvent("cta_click", { label: fromGuest ? "pub_publiee" : "pub_publiee_membre" });
    if (target) trackSiteEvent("cta_click", { label: "pub_pour_prestataire" });
    const walk = services.length > 0 && services.every((s) => s === "dog_walking");
    if (meta.notified === 0) trackSiteEvent("cta_click", { label: "pub_zero_prevenu_1617" });
    setPublished({
      postId: String(meta.post?.id || meta.post?._id || ""),
      notified: meta.notified,
      alertRadiusKm: meta.alertRadiusKm ?? 100,
      walk,
      city: loc.city,
      // 661 — « ils postulent à ton prix » SEULEMENT si la réponse du serveur porte le marqueur.
      fixed661: meta.post?.ownerPriceFixed === true && Number(meta.post?.budget) > 0
        ? { amount: Number(meta.post.budget), currency: String(meta.post.budgetCurrency || budgetCur) } : null,
    });
    try { window.scrollTo({ top: 0 }); } catch { /* ignore */ }
  }

  /** 1617 — refus 409 DUPLICATE_REQUEST : message du serveur + lien vers la demande existante. */
  function handleDuplicate(e: unknown): boolean {
    if (!(e instanceof ApiError) || e.status !== 409) return false;
    const d = e.details as { code?: string; existingPostId?: string } | null;
    if (!d || d.code !== "DUPLICATE_REQUEST") return false;
    setDupId(String(d.existingPostId || ""));
    setErr(e.message);
    trackSiteEvent("cta_click", { label: "pub_doublon_1617" });
    return true;
  }

  /** Compte actif (code validé ou connexion) : la demande part toute seule. */
  async function publishAfterAccount(locIn?: { city: string; lat?: number; lng?: number }) {
    setInvite(false);
    setRole("owner");
    setStep("form");
    setInfo(gp(lang, "publishing"));
    saveDraft(locIn ? locDraft(locIn) : {});
    try {
      await publishNow(true, locIn);
    } catch (e) {
      setInfo("");
      if (!handleDuplicate(e)) setErr(gp(lang, "after_fail"));
    }
  }

  async function onVerify(e: React.FormEvent) {
    e.preventDefault();
    const c = code.replace(/\s/g, "");
    if (!/^\d{6}$/.test(c)) {
      setErr(gp(lang, "code_invalid"));
      return;
    }
    setBusy(true);
    setErr("");
    setInfo("");
    try {
      await verifyEmail(pendingEmail, c, "owner");
    } catch {
      setErr(gp(lang, "code_invalid"));
      setBusy(false);
      return;
    }
    trackSiteEvent("cta_click", { label: "pub_code_ok" });
    try {
      await publishAfterAccount();
    } finally {
      setBusy(false);
    }
  }

  async function onResend() {
    setErr("");
    setInfo("");
    try {
      await resendVerificationCode(pendingEmail);
      setInfo(gp(lang, "code_resent"));
      trackSiteEvent("cta_click", { label: "pub_code_renvoye" });
    } catch (e) {
      setErr(e instanceof ApiError && e.message ? e.message : t("auth_error_generic"));
    }
  }

  function onChangeEmail() {
    setStep("form");
    setPendingEmail("");
    setCode("");
    setErr("");
    setInfo("");
    saveDraft({ accName });
  }

  function accountStarted() {
    if (accStarted.current) return;
    accStarted.current = true;
    trackSiteEvent("cta_click", { label: "pub_compte" });
  }

  /** Étape 1 → 2 : la demande est complète (une phrase, un service, une ville). */
  function onContinue() {
    setErr("");
    // 652 — TOUS les oublis d'un coup (avant : un seul message à la fois, sous le bouton, sans défilement).
    // 23/10 (BOB) + 0611 (NEO) — dates OBLIGATOIRES ; balade = date + heure. Code postal obligatoire (23/10).
    const miss = missing652();
    if (miss.length) {
      setTried652(true);
      setFocus652({ k: miss[0], n: Date.now() });
      trackSiteEvent("cta_click", { label: `pub_oubli_${miss.join("_")}_652` });
      return;
    }
    { const de = datesError(); if (de) { setFocus652({ k: "dates", n: Date.now() }); return setErr(de); } } // fin avant début
    saveDraft();
    setEtape(2);
    if (!etape2Started.current) {
      etape2Started.current = true;
      trackSiteEvent("cta_click", { label: "pub_etape2" });
    }
    try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch { /* ignore */ }
  }

  /** 652 — ce qui manque à l'étape 1, dans l'ordre de l'écran (dates : seulement « absentes » ; l'ordre début ≤ fin
   *  reste un message à part). */
  function missing652(): Miss652[] {
    const out: Miss652[] = [];
    if (!service) out.push("service");
    else if (!locationComplete(service, svcLocation, meetingPoint)) out.push("place");
    if (isWalk ? !(startDate && /^\d{2}:\d{2}$/.test(walkTime)) : !startDate || !endDate) out.push("dates");
    if (!city.trim()) out.push("city");
    if (postalCode.trim().length < 3) out.push("postal");
    if (!body.trim()) out.push("body");
    return out;
  }

  function onBack() {
    setErr("");
    setEtape(1);
    try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch { /* ignore */ }
  }

  // 1617 — demande publiée : écran de confirmation (après tous les hooks).
  if (published) {
    return <PublishedConfirmation1617 info={published} lang={lang} />;
  }

  // Les owners seuls publient des annonces (le backend renvoie 403 sinon).
  if (role && role !== "owner") {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <p className="text-sm text-ink-muted">{t("posts_owner_only")}</p>
      </div>
    );
  }

  // 652 — cadres rouges et messages (calculés en direct ; rien tant que « Continuer » n'a pas été appuyé).
  const missNow652 = tried652 ? missing652() : [];
  const bad652 = (k: Miss652) => missNow652.includes(k);
  const RING_652 = "rounded-2xl shadow-[0_0_0_2px_#DC2626] p-2 -m-2";
  const RED_652 = "!border-[#DC2626] shadow-[0_0_0_1.5px_#DC2626]";
  const missMsg652 = (k: Miss652) => bad652(k)
    ? <p className="mt-1.5 text-[13px] font-bold leading-snug" style={{ color: "#B91C1C" }} role="alert" data-testid={`miss-${k}-652`}>{l652(lang, `miss_${k}`)}</p>
    : null;

  return (
    <div className="mx-auto max-w-lg px-4 py-8 md:py-24">
      {/* 11/10 (SAM) — même promesse que le bouton de la page Paris. */}
      <h1 className="text-center font-display text-[26px] font-extrabold leading-tight tracking-tight md:text-4xl">
        {f2(lang, "title")}
      </h1>
      <p className="mt-2 text-center text-sm leading-snug text-[#6E4F48]">{f2(lang, "sub")}</p>
      {step !== "code" && (
        <p data-testid="etape-indicateur" className="mt-4 text-center text-xs font-extrabold uppercase tracking-wide text-owner-dark">
          {f2(lang, "step_of").replace("{n}", String(etape))}
        </p>
      )}

      {step === "code" ? (
        <form
          onSubmit={onVerify}
          data-testid="guest-code"
          className="mt-10 space-y-4 rounded-3xl border border-owner/20 bg-white p-7 shadow-card"
        >
          <h2 className="text-center font-display text-xl font-extrabold text-ink">{gp(lang, "code_title")}</h2>
          <p className="text-center text-sm leading-relaxed text-[#6E4F48]">
            {gp(lang, "code_sub").replace("{email}", pendingEmail)}
          </p>
          <div>
            <label htmlFor="guest-code-input" className="block text-sm font-medium text-ink">{gp(lang, "code_label")}</label>
            <input
              id="guest-code-input"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, "").slice(0, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              maxLength={6}
              placeholder="123456"
              className="mt-1.5 w-full rounded-xl border border-line-strong bg-bg-soft px-3.5 py-3 text-center font-display text-2xl font-extrabold tracking-[0.4em] text-ink focus:border-owner focus:outline-none"
            />
          </div>
          <button
            disabled={busy}
            className="w-full rounded-full bg-owner py-3 text-sm font-semibold text-white shadow-cta hover:bg-owner-dark disabled:opacity-60"
          >
            {busy ? gp(lang, "publishing") : gp(lang, "code_submit")}
          </button>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm">
            <button type="button" onClick={onResend} className="font-semibold text-owner-dark underline max-lg:min-h-[44px]">
              {gp(lang, "code_resend")}
            </button>
            <button type="button" onClick={onChangeEmail} className="font-semibold text-owner-dark underline max-lg:min-h-[44px]">
              {gp(lang, "code_change")}
            </button>
          </div>
          <p className="text-center text-xs text-[#6E4F48]">{gp(lang, "code_spam")} {gp(lang, "code_kept")}</p>
          {info && <p className="text-center text-sm font-semibold text-owner-dark">{info}</p>}
          {err && <p className="text-center text-sm text-owner-dark">{err}</p>}
        {dupId !== null && (
          <p data-testid="dup-link" className="text-center text-sm">
            <Link href="/posts" className="inline-flex min-h-[44px] items-center justify-center rounded-full border-2 border-owner bg-white px-5 font-bold text-owner-dark transition hover:bg-owner-light">
              {p1617(lang, "dup_link")}
            </Link>
          </p>
        )}
        </form>
      ) : (
      <form
        onSubmit={onSubmit}
        data-testid={`etape-${etape}`}
        className="mt-5 space-y-5 rounded-3xl border border-line bg-white p-5 shadow-card md:mt-10 md:p-7"
      >
        {/* ——— ÉTAPE 1 : la demande, sur un écran (11/10 SAM). ——— */}
        {etape === 1 && (<>
        {/* 28/09 soir — demande adressée à un prestataire précis. */}
        {target && targetName && (
          <div data-testid="target-provider" className="flex items-start gap-3 rounded-2xl border border-owner/25 bg-owner-light p-4">
            <span
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full font-display text-base font-extrabold text-white"
              style={{ background: target.role === "walker" ? "linear-gradient(90deg,#15803D,#166534)" : "linear-gradient(90deg,#2563EB,#1E4FB0)" }}
              aria-hidden
            >
              {targetName.charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-base font-extrabold text-owner-dark">{gp(lang, "for_title").replace("{name}", targetName)}</p>
              <p className="mt-0.5 text-xs leading-snug text-[#6E4F48]">{gp(lang, "for_sub").replace("{name}", targetName)}</p>
              <button
                type="button"
                onClick={() => { setTarget(null); setTargetName(""); }}
                className="mt-1.5 text-xs font-semibold text-owner-dark underline max-lg:min-h-[44px]"
              >
                {gp(lang, "for_remove")}
              </button>
            </div>
          </div>
        )}

        {/* v404 — Animaux concernés : types + nombre. 639 (contrat §2) : en tête du formulaire, toujours facultatif. */}
        <div data-testid="animaux-639">
          <p className="block text-sm font-medium text-ink">{t("posts_animals_label")}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {ANIMAL_TYPES.map((a) => (
              <button
                key={a.key}
                type="button"
                onClick={() => toggleAnimalType(a.key)}
                className={`rounded-full border px-3.5 py-2 text-sm font-semibold transition max-lg:min-h-[44px] ${
                  animalTypes.includes(a.key)
                    ? "border-owner bg-owner-light text-owner-dark"
                    : "border-line-strong bg-white text-ink hover:border-line-bold"
                }`}
              >
                {a.emoji} {animalTypeLabel(a.key)}
              </button>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-3">
            <input
              id="animal-count-639"
              type="number"
              min={1}
              max={50}
              value={animalCount}
              onChange={(e) => setAnimalCount(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
              className="w-20 rounded-xl border border-line-strong bg-bg-soft px-3 py-2.5 text-center text-sm text-ink focus:border-owner focus:outline-none"
            />
            <label htmlFor="animal-count-639" className="text-sm text-ink-muted">{t("posts_animals_count_hint")}</label>
          </div>
        </div>

        <div ref={serviceRef652} className={bad652("service") ? RING_652 : ""}>
          <label className="block text-sm font-medium text-ink">{t("posts_services_label")}</label>
          <div className="mt-2 flex flex-wrap gap-2">
            {serviceDefs.map((sd) => (
              <button
                key={sd.key}
                type="button"
                data-service={sd.key}
                onClick={() => toggleService(sd.key)}
                className={`rounded-full border px-4 py-2 text-sm font-semibold transition max-lg:min-h-[44px] ${
                  services.includes(sd.key)
                    ? "border-owner bg-owner-light text-owner-dark"
                    : "border-line-strong bg-white text-ink hover:border-line-bold"
                }`}
              >
                {catalog ? serviceLabel620(lang, sd.key, sd.labels) : svcLabel(sd.key)}
              </button>
            ))}
          </div>
          {missMsg652("service")}
        </div>

        {service && (
          <div ref={placeRef652} className={bad652("place") ? RING_652 : ""}>
          <ServiceLocationPicker587
            lang={lang}
            service={service}
            value={svcLocation}
            meetingPoint={meetingPoint}
            onChange={(v) => setSvcLocation(v)}
            onMeetingPoint={setMeetingPoint}
            accent="#C92A12"
            dark="#9E1F0B"
            pale="#FBE9E5"
          />
          {missMsg652("place")}
          </div>
        )}

        {/* 639 (contrat §2) — « Dates et horaires » : les dates, puis juste dessous les heures facultatives. */}
        <section data-testid="dates-horaires-639" className="space-y-4">
        <h2 className="font-display text-base font-extrabold text-ink">{k1011(lang, "f639_dates_hours_title")}</h2>
        {/* 620 — « Quand ? » ; 0611 (NEO, ordre de Daniel) : 2 cartes seulement (précises / approximative),
            « dates à prévoir » n'existe plus pour une nouvelle demande. Balade : date + heure, pas de carte. */}
        {catalog && !isWalk && (
          <div data-testid="date-mode-0611">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2" role="radiogroup" aria-label={d620(lang, "when_title")}>
              {(["exact", "approx"] as const).map((m) => {
                const on = mode620 === m;
                return (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    data-mode={m}
                    onClick={() => setDateMode(m)}
                    className="flex min-h-[56px] items-center gap-3 rounded-2xl border px-3 py-2.5 text-left transition"
                    style={on ? { borderColor: "#C92A12", background: "#FBE9E5" } : { borderColor: "rgba(35,23,21,0.15)", background: "#fff" }}
                  >
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full" style={{ background: on ? "#C92A12" : "#FBE9E5" }}>
                      <AppIcon name={m === "exact" ? "calendar" : "clock"} size={16} color={on ? "#fff" : "#9E1F0B"} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-bold leading-tight" style={{ color: on ? "#9E1F0B" : "#231715" }}>{d620(lang, `mode_${m}`)}</span>
                      <span className="block text-xs leading-snug text-[#6E4F48]">{d620(lang, `mode_${m}_sub`)}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div data-testid="dates-block-0611" ref={datesRef652} className={bad652("dates") ? RING_652 : ""}>
        {isWalk ? (
        <div className="grid grid-cols-2 gap-3" data-testid="dates-walk-0611">
          <div>
            <label htmlFor="walk-date-0611" className="block text-sm font-medium text-ink">{c2610(lang, "date_label")} *</label>
            <input
              id="walk-date-0611"
              type="date"
              required
              min={new Date().toISOString().slice(0, 10)}
              value={startDate}
              onChange={(e) => { setStartDate(e.target.value); setEndDate(e.target.value); }}
              className="mt-1.5 w-full rounded-xl border border-line-strong bg-bg-soft px-3 py-2.5 text-sm text-ink focus:border-owner focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="walk-time-0611" className="block text-sm font-medium text-ink">{c2610(lang, "time_label")} *</label>
            <input
              id="walk-time-0611"
              type="time"
              required
              step={900}
              value={walkTime}
              onChange={(e) => setWalkTime(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-line-strong bg-bg-soft px-3 py-2.5 text-sm text-ink focus:border-owner focus:outline-none"
            />
          </div>
        </div>
        ) : (
        <div className="grid grid-cols-2 gap-3" data-testid="dates-620">
          <div>
            <label className="block text-sm font-medium text-ink">{mode620 === "approx" ? d620(lang, "approx_from") : t("posts_start_label")} *</label>
            <input
              type="date"
              required
              min={new Date().toISOString().slice(0, 10)}
              value={startDate}
              onChange={(e) => { const v = e.target.value; setStartDate(v); if (v && (!endDate || endDate < v)) setEndDate(v); }}
              className="mt-1.5 w-full rounded-xl border border-line-strong bg-bg-soft px-3 py-2.5 text-sm text-ink focus:border-owner focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-ink">{mode620 === "approx" ? d620(lang, "approx_to") : t("posts_end_label")} *</label>
            <input
              type="date"
              required
              min={startDate || new Date().toISOString().slice(0, 10)}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-line-strong bg-bg-soft px-3 py-2.5 text-sm text-ink focus:border-owner focus:outline-none"
            />
          </div>
        </div>
        )}
        {/* 0611 (NEO, texte dicté par Daniel) — pourquoi les dates sont obligatoires, sous le champ. */}
        {missMsg652("dates")}
        <p data-testid="dates-hint-0611" className="mt-2 text-xs leading-snug text-[#6E4F48]">{dr(lang, "hint")}</p>
        </div>

        {/* 639 (contrat §2) — heures de début et de fin, FACULTATIVES, juste sous les dates.
            Mêmes champs qu'avant (timeFrom / timeTo « HH:MM »), seulement déplacés. */}
        <div data-testid="horaires1011">
          <p className="block text-sm font-medium text-ink">{k1011(lang, "f639_hours_title")}</p>
          <div className="mt-1.5 grid grid-cols-2 gap-3">
            <label className="block min-w-0">
              <span className="block text-xs font-semibold text-[#6E4F48]">{k1011(lang, "time_from")}</span>
              <input
                type="time"
                step={900}
                value={timeFrom}
                onChange={(e) => setTimeFrom(e.target.value)}
                data-testid="time-from-1011"
                className="mt-1 w-full min-w-0 rounded-xl border border-line-strong bg-bg-soft px-3 py-2.5 text-sm font-semibold text-ink focus:border-owner focus:outline-none max-lg:min-h-[44px]"
              />
            </label>
            <label className="block min-w-0">
              <span className="block text-xs font-semibold text-[#6E4F48]">{k1011(lang, "time_to")}</span>
              <input
                type="time"
                step={900}
                value={timeTo}
                onChange={(e) => setTimeTo(e.target.value)}
                data-testid="time-to-1011"
                className="mt-1 w-full min-w-0 rounded-xl border border-line-strong bg-bg-soft px-3 py-2.5 text-sm font-semibold text-ink focus:border-owner focus:outline-none max-lg:min-h-[44px]"
              />
            </label>
          </div>
        </div>

        {/* 620 — visites par jour (visite à domicile). */}
        {catalog && service === "home_visit" && (
          <VisitsPerDay620 lang={lang} value={visitsPerDay} options={serviceDefs.find((x) => x.key === "home_visit")?.visitsPerDay} onChange={setVisitsPerDay} />
        )}
        </section>

        {/* 616 — ville choisie dans la liste (suggestions) ou « Ma position ». */}
        <div ref={cityRef652} className={bad652("city") ? RING_652 : ""}>
        <CityAutocomplete616
          lang={lang}
          label={t("posts_city_label")}
          placeholder={t("posts_city_ph")}
          value={city}
          coords={cityCoords}
          pickedLabel={cityLabel}
          onChange={(c, co, lb) => {
            setCity(c);
            setCityCoords(co);
            setCityLabel(co ? lb || "" : "");
          }}
        />
        {missMsg652("city")}
        </div>
        {/* 23/10 (BOB, ordre de Daniel) — code postal obligatoire : la demande est placée dans le quartier,
            pas au centre de la ville (16 demandes au même point le 23/10). */}
        <div>
          <label htmlFor="postal-2310" className="block text-sm font-medium text-ink">{t("signup_postal_code")} *</label>
          <input
            id="postal-2310"
            ref={postalRef652}
            aria-invalid={bad652("postal") || undefined}
            type="text"
            inputMode="numeric"
            autoComplete="postal-code"
            required
            minLength={3}
            maxLength={10}
            value={postalCode}
            onChange={(e) => setPostalCode(e.target.value)}
            className={`mt-1.5 w-full rounded-xl border border-line-strong bg-bg-soft px-3 py-2.5 text-sm text-ink focus:border-owner focus:outline-none ${bad652("postal") ? RED_652 : ""}`}
          />
          {missMsg652("postal")}
          {/* 652 — la ville du code postal (route /geo/postal ; absente = rien ne change). Ville encore vide : elle se
              remplit avec celle du code (et sa position, qui place la demande au bon endroit). */}
          <PostalCity652 code={postalCode} lang={lang}
            onPick={(p) => {
              // ZOE 02/12 — une ville remplie par un ANCIEN code (jamais retouchée) suit le code : remplacée par la ville
              // du nouveau code, effacée (avec sa position) si le nouveau code n'en donne pas. Une ville choisie à la
              // main ne bouge jamais.
              const auto = !!autoCity652.current && city.trim() === autoCity652.current;
              if (!p) {
                if (auto) { autoCity652.current = ""; setCity(""); setCityCoords(null); setCityLabel(""); }
                return;
              }
              if (city.trim() && !auto) return;
              autoCity652.current = p.city;
              setCity(p.city);
              if (typeof p.lat === "number" && typeof p.lng === "number") { setCityCoords({ lat: p.lat, lng: p.lng }); setCityLabel(p.city); }
              else { setCityCoords(null); setCityLabel(""); }
            }}
            onRetype={() => { try { postalRef652.current?.focus(); postalRef652.current?.select(); } catch { /* champ absent */ } }} />
        </div>


        {catalog && service && (
          <EstimateLine620
            lang={lang}
            service={service}
            dateMode={isWalk ? "exact" : mode620}
            startDate={startDate}
            endDate={isWalk ? startDate : endDate}
            visitsPerDay={visitsPerDay}
            venue={needsVenue ? venue : null}
            services={catalog}
            provider={target}
            providerRates={targetRates}
            currency={budgetCur}
            // 24/10 (LEO) — code postal transmis : un visiteur sans compte obtient le « à partir de » public au code postal.
            location={cityCoords ? { city: city.trim(), lat: cityCoords.lat, lng: cityCoords.lng, postalCode: postalCode.trim() } : city.trim() || postalCode.trim().length >= 3 ? { city: city.trim(), postalCode: postalCode.trim() } : null}
          />
        )}

        {/* 11/10 (SAM) — une phrase, pas un pavé : le texte libre obligatoire en
            4 lignes était le 1er champ et bloquait l'écran. */}
        <div>
          <label htmlFor="body-1110" className="block text-sm font-medium text-ink">{f2(lang, "body_label")}</label>
          <input
            id="body-1110"
            ref={bodyRef652}
            aria-invalid={bad652("body") || undefined}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={500}
            placeholder={f2(lang, "body_ph")}
            className={`mt-1.5 w-full rounded-xl border border-line-strong bg-bg-soft px-3.5 py-3 text-sm text-ink focus:border-owner focus:outline-none ${bad652("body") ? RED_652 : ""}`}
          />
          {missMsg652("body")}
        </div>

        {err && <p className="text-center text-sm text-owner-dark">{err}</p>}
        {dupId !== null && (
          <p data-testid="dup-link" className="text-center text-sm">
            <Link href="/posts" className="inline-flex min-h-[44px] items-center justify-center rounded-full border-2 border-owner bg-white px-5 font-bold text-owner-dark transition hover:bg-owner-light">
              {p1617(lang, "dup_link")}
            </Link>
          </p>
        )}
        {missNow652.length > 0 && (
          <p data-testid="remind-652" className="text-center text-[14px] font-extrabold" style={{ color: "#B91C1C" }}>{reminder652(lang, missNow652)}</p>
        )}
        <button
          type="button"
          onClick={onContinue}
          data-testid="continuer-1110"
          className="w-full rounded-full bg-owner py-3.5 text-base font-extrabold text-white shadow-cta hover:bg-owner-dark"
        >
          {f2(lang, "next")}
        </button>
        </>)}

        {/* ——— ÉTAPE 2 : le compte (invité) + « Publier » (11/10 SAM). ——— */}
        {etape === 2 && (<>
        <button type="button" onClick={onBack} className="text-sm font-semibold text-owner-dark underline max-lg:min-h-[44px]">
          ← {f2(lang, "back")}
        </button>

        {/* 28/09 (NEO) — le compte, sur le même écran que la demande. */}
        {invite && (
          <div data-testid="guest-account" className="space-y-4 rounded-2xl border border-owner/25 bg-owner-light p-5">
            <div>
              <p className="font-display text-base font-extrabold text-owner-dark">{gp(lang, "acc_title")}</p>
              <p className="mt-0.5 text-xs leading-snug text-[#6E4F48]">{gp(lang, "acc_sub")}</p>
            </div>
            <div>
              <label htmlFor="acc-name" className="block text-sm font-medium text-ink">{gp(lang, "acc_name")}</label>
              <input id="acc-name" value={accName} onFocus={accountStarted} onChange={(e) => setAccName(e.target.value)}
                autoComplete="given-name" className="mt-1.5 w-full rounded-xl border border-line-strong bg-white px-3.5 py-2.5 text-sm text-ink focus:border-owner focus:outline-none" />
            </div>
            <div>
              <label htmlFor="acc-email" className="block text-sm font-medium text-ink">{gp(lang, "acc_email")}</label>
              <input id="acc-email" type="email" value={accEmail} onFocus={accountStarted} onChange={(e) => setAccEmail(e.target.value)}
                autoComplete="email" inputMode="email" className="mt-1.5 w-full rounded-xl border border-line-strong bg-white px-3.5 py-2.5 text-sm text-ink focus:border-owner focus:outline-none" />
            </div>
            <div>
              <label htmlFor="acc-pwd" className="block text-sm font-medium text-ink">{gp(lang, "acc_password")}</label>
              <div className="relative">
                <input id="acc-pwd" type={showPwd ? "text" : "password"} value={accPassword} onFocus={accountStarted}
                  onChange={(e) => setAccPassword(e.target.value)} autoComplete="new-password"
                  className="mt-1.5 w-full rounded-xl border border-line-strong bg-white px-3.5 py-2.5 text-sm text-ink focus:border-owner focus:outline-none pr-11" />
                <button type="button" onClick={() => setShowPwd((v) => !v)} aria-label={showPwd ? "hide" : "show"}
                  className="absolute right-3 top-1/2 mt-[3px] -translate-y-1/2 text-owner-dark">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>{showPwd && <line x1="2" y1="2" x2="22" y2="22"/>}</svg>
                </button>
              </div>
              <p className="mt-1 text-xs leading-snug text-[#6E4F48]">{gp(lang, "acc_pwd_hint")}</p>
            </div>
            <label className="flex items-start gap-2.5 text-sm text-ink">
              <input type="checkbox" checked={acceptTerms} onChange={(e) => setAcceptTerms(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-owner" />
              <span>
                {t("signup_terms_accept")}{" "}
                <Link href="/terms" className="font-semibold text-owner-dark underline">{t("terms_title")}</Link>
                {" · "}
                <Link href="/privacy" className="font-semibold text-owner-dark underline">{t("privacy_title")}</Link>
              </span>
            </label>
          </div>
        )}

        {/* 11/10 (SAM) — détails facultatifs repliés. 639 : budget, infos pratiques, notes, photos. */}
        <button
          type="button"
          onClick={() => setDetails((v) => !v)}
          aria-expanded={details}
          data-testid="details-1110"
          className="flex w-full items-center justify-between rounded-2xl border border-line bg-bg-soft px-4 py-3 text-left max-lg:min-h-[44px]"
        >
          <span>
            <span className="block text-sm font-semibold text-ink">{f2(lang, "details_toggle")}</span>
            <span className="block text-xs text-[#6E4F48]">{f2(lang, "details_sub")}</span>
          </span>
          <span aria-hidden className="text-owner-dark">{details ? "−" : "+"}</span>
        </button>
        <div className={details ? "space-y-5" : "hidden"}>

        {/* v587 (option A de Daniel) — « Mon budget », facultatif. */}
        <div data-testid="budget587">
          {/* 661 — « Prix de la prestation » (ce que touche le prestataire) ; facultatif, récapitulatif dès la saisie. */}
          <label htmlFor="budget587" className="block text-sm font-medium text-ink">{x661(lang, "title")}</label>
          <p className="mt-0.5 text-xs leading-snug text-[#6E4F48]">{x661(lang, "sub")} {x661(lang, "empty")}</p>
          <div className="relative mt-1.5">
            <input
              id="budget587"
              type="text"
              inputMode="decimal"
              maxLength={8}
              value={budget}
              onChange={(e) => setBudget(e.target.value.replace(/[^0-9.,]/g, ""))}
              placeholder={x661(lang, "hint")}
              className="w-full rounded-xl border border-line-strong bg-bg-soft py-2.5 pl-3.5 pr-14 text-sm font-semibold text-ink focus:border-owner focus:outline-none"
            />
            <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-sm font-extrabold text-[#C92A12]">{({ EUR: "€", USD: "$", GBP: "£", CHF: "CHF", KRW: "₩", JPY: "¥" } as Record<string, string>)[budgetCur] || budgetCur}</span>
          </div>
          <OwnerPriceSummary661 raw={budget} currency={budgetCur} lang={lang} />
        </div>

        {/* 639 (contrat §2) — « Infos pratiques » : deux interrupteurs facultatifs.
            « Je n'ai pas de voiture » garde son champ (ownerNoCar) et son repère de test. */}
        <div data-testid="pratique-639">
          <p className="block text-sm font-medium text-ink">{k1011(lang, "f639_practical_title")}</p>
          <div className="mt-2 space-y-2">
            <Switch639
              testId="food-639"
              on={foodProvided === true}
              onToggle={() => setFoodProvided(foodProvided !== true)}
              title={k1011(lang, "f639_food")}
              sub={k1011(lang, "f639_food_sub")}
            />
            <Switch639
              testId="nocar-1011"
              on={ownerNoCar}
              onToggle={() => setOwnerNoCar((v) => !v)}
              title={k1011(lang, "nocar")}
              sub={k1011(lang, "nocar_sub")}
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-ink">{t("posts_notes_label")}</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            placeholder={t("posts_notes_ph")}
            className="mt-1.5 w-full rounded-xl border border-line-strong bg-bg-soft px-3.5 py-2.5 text-sm text-ink focus:border-owner focus:outline-none"
          />
        </div>

        {/* v402 — Photos de l'annonce (ajouter / supprimer avant publication).
            28/09 : visibles aussi pour l'invité, qui ne quitte plus cette
            page pour créer son compte (les photos restent en mémoire). */}
        <div>
          <label className="block text-sm font-medium text-ink">{t("posts_photos_label")}</label>
          <div className="mt-2 flex flex-wrap gap-3">
            {photos.map((f, i) => (
              <div key={i} className="relative h-20 w-20 overflow-hidden rounded-xl border border-line">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={URL.createObjectURL(f)} alt="" className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={() => removePhoto(i)}
                  aria-label="remove"
                  className="absolute right-0.5 top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-veil/60 text-xs text-white"
                >
                  ✕
                </button>
              </div>
            ))}
            {photos.length < 10 && (
              <label className="flex h-20 w-20 cursor-pointer items-center justify-center rounded-xl border-2 border-dashed border-line-strong text-2xl text-ink-muted transition hover:border-owner hover:text-owner">
                +
                <input type="file" accept="image/*" multiple onChange={addPhotos} className="hidden" />
              </label>
            )}
          </div>
          <p className="mt-1 text-xs text-ink-muted">{t("posts_photos_hint")}</p>
        </div>
        </div>{/* fin des détails repliés */}

        {/* 29/09 (NEO) — qui va lire la demande : chiffre vrai, rien si 0. */}
        <ProofNearButton2909 city={city} lang={lang} />
        <button
          disabled={busy}
          data-testid="publier-1110"
          className="w-full rounded-full bg-owner py-3.5 text-base font-extrabold text-white shadow-cta hover:bg-owner-dark disabled:opacity-60"
        >
          {busy ? t("posts_publishing") : invite ? gp(lang, "acc_cta") : t("posts_submit")}
        </button>
        {invite && (
          <p className="text-center text-sm text-[#6E4F48]">
            {t("signup_have")}{" "}
            <Link
              href={`/login?next=${encodeURIComponent("/posts/create")}`}
              onClick={() => saveDraft({ accName })}
              className="font-semibold text-owner-dark underline"
            >
              {t("signup_login_link")}
            </Link>
          </p>
        )}
        {info && <p className="text-center text-sm font-semibold text-owner-dark">{info}</p>}
        {err && <p className="text-center text-sm text-owner-dark">{err}</p>}
        {dupId !== null && (
          <p data-testid="dup-link" className="text-center text-sm">
            <Link href="/posts" className="inline-flex min-h-[44px] items-center justify-center rounded-full border-2 border-owner bg-white px-5 font-bold text-owner-dark transition hover:bg-owner-light">
              {p1617(lang, "dup_link")}
            </Link>
          </p>
        )}
        <p className="text-center text-xs text-ink-muted">{t("posts_no_contact_info")}</p>
        </>)}
      </form>
      )}
    </div>
  );
}
