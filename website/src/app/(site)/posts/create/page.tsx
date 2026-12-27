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
import CityAutocomplete616, { reverseCity616, round2, searchCities616, type CityCoords } from "@/components/CityAutocomplete616";
import { c616 } from "@/lib/i18n/cityPicker616";
// 11/10 (SAM) — formulaire en 2 étapes : un écran pour la demande, un pour le compte.
import { f2 } from "@/lib/i18n/formulaire2etapes1110";
import { locationComplete, locationOptions, locationToSend, p587, type ServiceLocation } from "@/lib/i18n/publish587";
// 1617 (LEO, 16/10) — « N gardiens prévenus » / « aucun : partage » + refus de doublon.
import PublishedConfirmation1617, { type PublishedInfo } from "@/components/PublishedConfirmation1617";
import { AppRequired2712 } from "@/components/AppRequired2712";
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
import { dr } from "@/lib/i18n/datesRequired0611";
import { k1011 } from "@/lib/i18n/conclure1011";
import { AppIcon } from "@/components/AppIcon";
// 652 (LEO, ordre de Daniel du 02/12/2026 « corrige tout et build tout ») — ville sous le code postal + oublis tous
// marqués d'un coup (cadre rouge, message ludique, défilement jusqu'au 1er, rappel au-dessus du bouton).
import PostalCity652 from "@/components/PostalCity652";
import { l652 } from "@/lib/i18n/lot652";
// 663 (LEO, 12/12/2026 — cahier de Daniel après l'essai sur deux téléphones, règle « app et web alignés ») :
//  · promenade en trois blocs Jour / Heure de départ / Durée, heure OBLIGATOIRE, créneau et prix au-dessus du bouton ;
//  · un départ déjà passé ne part jamais (encadré « Dès que possible · 15 h 10 » / « Choisir une autre heure »),
//    et un refus du serveur (400 START_IN_PAST) s'affiche au même endroit, toute la saisie gardée ;
//  · règle des dates : demande AVEC heure = vrais instants + dayOnly false ; « jour seul » = minuit UTC + jours
//    locaux + dayOnly true ; le calendrier part du jour LOCAL (plus du jour UTC) ;
//  · lieu : position du navigateur si elle est déjà accordée, sinon code postal ou ville ; écrit en clair avant
//    de publier, avec « Changer » ;
//  · après une coupure, « déjà publiée » (409) = « Ta demande est déjà en ligne », jamais une deuxième demande.
import WalkWhen663, { PlaceLine663, SlotRecap663 } from "@/components/WalkWhen663";
import {
  dayKind663, dayOnlyDatesToSend663, hourSlot663, localDay663, slotText663, w663, walkDatesToSend663, walkStartAt663,
  walkStartPast663, WALK_DURATIONS_663, type WalkStartMode663,
} from "@/lib/slot663";
import { s663 } from "@/lib/i18n/site663";
import { money661, ownerPrice661 } from "@/lib/ownerPrice661";
import { Empty667, Hero667 } from "@/components/Kit667";
import { SpeciesArt } from "@/components/Pet0612";
import type { Species0612 } from "@/lib/pet0612";
import {
  API_BASE,
  ApiError,
  createPostWithMeta,
  createPostWithMediaMeta,
  getMyProfile,
  getPostById,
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
      className="flex min-h-[64px] w-full items-center gap-3 rounded-[20px] bg-tint-soft px-4 py-2.5 text-left"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-ink">{title}</span>
        <span className="block text-xs leading-snug text-[#6A3825]">{sub}</span>
      </span>
      <span aria-hidden className="relative inline-block h-7 w-12 shrink-0 rounded-full transition" style={{ background: on ? "#CF3A0B" : "#FFE1CF" }}>
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? "left-6" : "left-1"}`} />
      </span>
    </button>
  );
}

// 652 — champs obligatoires de l'étape 1 (l'animal reste facultatif ici, comme avant).
// 663 — promenade : le jour (« wday »), l'heure de départ (« wtime ») et la durée (« wdur ») se marquent chacun
// dans leur bloc ; « wpast » = l'heure choisie est déjà passée.
type Miss652 = "service" | "place" | "dates" | "wday" | "wtime" | "wpast" | "wdur" | "city" | "postal" | "body";
/** 663 — départ déjà passé au moment d'envoyer : rien ne part, la correction s'affiche. */
class PastStart663 extends Error {}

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
  const [budgetCur, setBudgetCur] = useState("EUR"); // 667 — remplacée dès le montage par la devise du compte (accountCurrency667), puis par le profil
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
  // 0611 (NEO) — balade : une date + une heure (heure locale du propriétaire).
  // 663 — l'heure n'est plus pré-remplie (« 10:00 ») : elle se CHOISIT (dès que possible, dans 30 min, une heure).
  const [walkTime, setWalkTime] = useState("");
  const [walkMode663, setWalkMode663] = useState<WalkStartMode663>("");
  const [walkDur663, setWalkDur663] = useState<number>(60);
  // Horloge de la page : « Dans 30 min · 15 h 25 » et « heure passée » suivent le temps qui passe (20 s).
  const [now663, setNow663] = useState<Date>(() => new Date());
  // Écart d'horloge avec le serveur (ms), connu après un refus START_IN_PAST (`serverNow`) : l'heure juste fait foi.
  const skew663 = useRef(0);
  const clock663 = () => new Date(Date.now() + skew663.current);
  const [pastErr663, setPastErr663] = useState(false);
  // D'où vient le lieu : position du navigateur, ville du profil (simple proposition), lieu choisi à la main.
  const [placeSrc663, setPlaceSrc663] = useState<"" | "gps" | "profile" | "manual">("");
  const [locating663, setLocating663] = useState(false);
  const placeTouched663 = useRef(false);
  const placeNow663 = useRef({ city: "", src: "" });
  // Le dernier envoi s'est perdu (réseau) : au renvoi, un 409 DUPLICATE_REQUEST veut dire « déjà en ligne ».
  const netUncertain663 = useRef(false);
  const [visitsPerDay, setVisitsPerDay] = useState(1);
  const [targetRates, setTargetRates] = useState<ProviderRates620 | null>(null);
  const preRef = useRef("");
  const [postalCode, setPostalCode] = useState(""); // 23/10 (BOB, ordre de Daniel) — la demande est placée au code postal, pas au centre de la ville
  const [notes, setNotes] = useState("");
  const [animalCount, setAnimalCount] = useState(1);
  const [animalTypes, setAnimalTypes] = useState<string[]>([]);
  const [photos, setPhotos] = useState<File[]>([]);

  // v404 — types d'animaux concernés par l'annonce (clés stables ; 667 : dessins maison, plus d'emoji).
  const ANIMAL_TYPES: { key: Species0612 }[] = [{ key: "dog" }, { key: "cat" }, { key: "nac" }, { key: "bird" }, { key: "reptile" }, { key: "other" }];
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
  const [appReq2712, setAppReq2712] = useState(false);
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
        : focus652.k === "dates" || focus652.k === "wday" || focus652.k === "wtime" || focus652.k === "wpast" || focus652.k === "wdur" ? datesRef652.current : focus652.k === "city" ? cityRef652.current
        : focus652.k === "postal" ? postalRef652.current : bodyRef652.current;
      if (!box) return;
      const el = box.matches("input,button,textarea") ? box : (box.querySelector<HTMLElement>("input:not([type=hidden]),button,textarea") ?? box);
      try { box.scrollIntoView({ behavior: "smooth", block: "center" }); } catch { /* vieux navigateur */ }
      try { el.focus({ preventScroll: true }); } catch { /* champ absent */ }
    }, 60);
    return () => window.clearTimeout(id);
  }, [focus652]);

  // 663 — horloge de la page (les hooks restent en tête : aucun après un retour).
  useEffect(() => {
    const id = window.setInterval(() => setNow663(new Date(Date.now() + skew663.current)), 20000);
    return () => window.clearInterval(id);
  }, []);
  placeNow663.current = { city: city.trim(), src: placeSrc663 };
  // 663 (Daniel, 12/12 : « j'étais à Pego il me met Murcia ») — la demande se place là où la personne SE TROUVE :
  // position du navigateur demandée à l'ouverture SEULEMENT si elle est déjà accordée (jamais de fenêtre
  // d'autorisation imposée à l'arrivée) ; elle remplace une ville vide ou la simple ville du profil, jamais un lieu
  // choisi à la main (liste, code postal, ?city= d'une page ville, brouillon). Refusée ou absente : code postal ou
  // ville, comme avant, et le bouton « Ma position » reste là.
  useEffect(() => {
    let alive = true;
    const nav = typeof navigator !== "undefined" ? navigator : null;
    if (!nav || !nav.geolocation || !nav.permissions || typeof nav.permissions.query !== "function") return;
    nav.permissions.query({ name: "geolocation" as PermissionName }).then((st) => {
      if (!alive || st.state !== "granted") return;
      setLocating663(true);
      nav.geolocation.getCurrentPosition(
        async (pos) => {
          let found: Awaited<ReturnType<typeof reverseCity616>> = null;
          try { found = await reverseCity616(pos.coords.latitude, pos.coords.longitude, lang); } catch { found = null; }
          if (!alive) return;
          setLocating663(false);
          const cur = placeNow663.current;
          if (!found || placeTouched663.current || (cur.city && cur.src !== "profile" && cur.src !== "gps")) return;
          autoCity652.current = "";
          setCity(found.city);
          setCityCoords({ lat: round2(pos.coords.latitude), lng: round2(pos.coords.longitude) });
          setCityLabel(found.label);
          setPlaceSrc663("gps");
          trackSiteEvent("cta_click", { label: "pub_lieu_gps_663" });
        },
        () => { if (alive) setLocating663(false); },
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
      );
    }).catch(() => { /* navigateur sans cette lecture : code postal ou ville */ });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
          // 663 — elle reste une simple proposition, écrite « ville de ton profil » : la position du navigateur ou
          // le code postal tapé la remplace.
          const pc = String((p as { city?: string })?.city || "").trim();
          if (pc && !pc.includes("@") && !placeNow663.current.city) { setCity(pc); setPlaceSrc663("profile"); }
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
      if (c) { setCity(c); setPlaceSrc663("manual"); } // 663 — ville de la page d'où l'on vient = lieu choisi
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
      // 663 — heure de départ du brouillon : une heure CHOISIE reste ; « dès que possible » / « dans 30 min » ne
      // valent que pour aujourd'hui et repartent de l'heure présente ; un brouillon d'avant le 663 (« 10:00 »
      // pré-rempli, jamais choisi) redemande l'heure.
      {
        const wm = d.walkMode663 === "asap" || d.walkMode663 === "in30" || d.walkMode663 === "at" ? d.walkMode663 : "";
        const day = typeof d.startDate === "string" ? d.startDate : "";
        if (wm === "at" && typeof d.walkTime === "string" && /^\d{2}:\d{2}$/.test(d.walkTime)) { setWalkTime(d.walkTime); setWalkMode663("at"); }
        else if ((wm === "asap" || wm === "in30") && dayKind663(day, new Date()) === "today") setWalkMode663(wm);
        const wd = Number(d.walkDur663);
        if ((WALK_DURATIONS_663 as readonly number[]).includes(wd)) setWalkDur663(wd);
      }
      if (d.visitsPerDay === 2) setVisitsPerDay(2);
      if (typeof d.postalCode === "string") setPostalCode(d.postalCode);
      if (typeof d.notes === "string") setNotes(d.notes);
      if (typeof d.animalCount === "number") setAnimalCount(d.animalCount);
      if (Array.isArray(d.animalTypes)) setAnimalTypes(d.animalTypes as string[]);
      if (typeof d.city === "string" && d.city) {
        setCity(d.city);
        setPlaceSrc663("manual"); // 663 — le lieu d'un brouillon est un lieu choisi (jamais « ta position actuelle »)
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
  // 663 — départ de la promenade (heure locale). « Dès que possible » / « Dans 30 min » sont recalculés sur
  // l'horloge passée : celle de l'écran pour l'affichage, l'heure exacte au moment d'envoyer.
  const walkStartFor = (at: Date) => walkStartAt663({ day: startDate, mode: walkMode663, time: walkTime, now: at });
  const walkStart663 = isWalk ? walkStartFor(now663) : null;
  const walkPastNow663 = isWalk && walkStartPast663(walkStart663, now663);
  /** 0611 (NEO) — dates OBLIGATOIRES ; 663 — balade : jour + heure de départ À VENIR + durée ; sinon début et fin,
   *  début ≤ fin. */
  function datesError(): string {
    if (isWalk) {
      const st = walkStartFor(clock663());
      if (!st) return w663(lang, "form663_time_required");
      if (walkStartPast663(st, clock663())) return w663(lang, "form663_past_title");
      return "";
    }
    if (!startDate || !endDate) return f2(lang, "dates_required");
    if (endDate < startDate) return d620(lang, "dates_order");
    return "";
  }
  // 663 — gestes du bloc « Quand ? » d'une promenade.
  function onWalkDay663(day: string) {
    setStartDate(day);
    setEndDate(day);
    setPastErr663(false);
    // Hors aujourd'hui, « Dès que possible » / « Dans 30 min » ne veulent plus rien dire : l'heure est à choisir.
    if ((walkMode663 === "asap" || walkMode663 === "in30") && dayKind663(day, clock663()) !== "today") setWalkMode663("");
  }
  function onWalkMode663(mode: WalkStartMode663) {
    setWalkMode663(mode);
    setPastErr663(false);
    if (mode === "asap" || mode === "in30") { const t = localDay663(clock663()); setStartDate(t); setEndDate(t); }
  }
  function onWalkTime663(hhmm: string) {
    setWalkTime(hhmm);
    setPastErr663(false);
  }
  function onWalkFixAsap663() {
    onWalkMode663("asap");
    trackSiteEvent("cta_click", { label: "pub_passe_asap_663" });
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
      if (!handlePublishRefusal663(e) && !(await handleDuplicate(e))) setErr(e instanceof ApiError ? e.message : t("posts_error"));
    } finally {
      setBusy(false);
    }
  }

  /** Brouillon (jamais le mot de passe) : survit à un rechargement. */
  function saveDraft(extra: Record<string, unknown> = {}) {
    try {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify({
        body, services, serviceLocation: svcLocation, meetingPoint, startDate, endDate, notes,
        dateMode, visitsPerDay, walkTime, walkMode663, walkDur663,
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
    // 663 — RÈGLE DES DATES (lib/slot663.ts, backend/src/utils/slotWindow663.js) :
    //  · promenade : départ et fin = vrais instants (heure locale → UTC), dayOnly false, jours locaux, durée ;
    //    « dès que possible » / « dans 30 min » recalculés MAINTENANT ; un départ déjà passé ne part pas ;
    //  · garde, garderie, visites : « jour seul » = minuit UTC + jours locaux + dayOnly true.
    const sendAt = clock663();
    const walkAt = isWalk ? walkStartFor(sendAt) : null;
    if (isWalk && (!walkAt || walkStartPast663(walkAt, sendAt))) throw new PastStart663();
    const dates663 = isWalk ? walkDatesToSend663(walkAt, walkDur663) : dayOnlyDatesToSend663(startDate, endDate);
    const input = {
      body: body.trim(),
      serviceTypes: services,
      houseSittingVenue: needsVenue ? venue : undefined,
      serviceLocation: service ? locationToSend(service, svcLocation) : undefined,
      meetingPoint: svcLocation === "meeting_point" ? meetingPoint.trim() : undefined,
      // 0611 (NEO) — toujours des dates. 663 — forme A (promenade, vrais instants) ou B (jour seul), voir plus haut.
      startDate: dates663?.startDate,
      endDate: dates663?.endDate,
      dayOnly: dates663?.dayOnly,
      startDay: dates663?.startDay,
      endDay: dates663?.endDay,
      walkDurationMinutes: dates663 && "walkDurationMinutes" in dates663 ? dates663.walkDurationMinutes : undefined,
      // 620 — mode de dates + visites par jour (rien envoyé sur un serveur d'avant le 620). Jamais « tbd » (0611).
      dateMode: catalog ? (isWalk ? "exact" : mode620) : undefined,
      visitsPerDay: catalog && service === "home_visit" ? visitsPerDay : undefined,
      notes: notes.trim() || undefined,
      animalCount: animalCount > 0 ? animalCount : undefined,
      animalTypes: animalTypes.length ? animalTypes : undefined,
      // Sans ville, aucun gardien n'est prévenu (cf. le commentaire plus haut).
      location: loc,
      // 23/10 (BOB, ordre de Daniel) — code postal : le serveur place la demande là, pas au centre de la ville.
      // 663 — lieu = position du navigateur : la demande reste là où la personne se trouve (pas de code à envoyer).
      postalCode: placeSrc663 === "gps" ? undefined : postalCode.trim() || undefined,
      // v587 — budget facultatif (rien envoyé sans montant). 661 — c'est le « Prix de la prestation » :
      // il part avec `ownerPriceFixed: true` (JSON et multipart) ; le serveur décide de poser le marqueur.
      budget: budgetAmount > 0 ? budgetAmount : undefined,
      budgetCurrency: budgetAmount > 0 ? budgetCur : undefined,
      ownerPriceFixed: fixedPriceFields661(budget, budgetCur).ownerPriceFixed,
      // 1011 — horaires et « sans voiture » (rien envoyé si vide ; valeur invalide jamais envoyée).
      // 663 — une promenade porte déjà son heure de départ et sa durée : pas d'horaires en double.
      timeFrom: !isWalk && HHMM_1011.test(timeFrom) ? timeFrom : undefined,
      timeTo: !isWalk && HHMM_1011.test(timeTo) ? timeTo : undefined,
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
    netUncertain663.current = false;
    // 2712 (ordre de Daniel « app obligatoire ») — demande ENREGISTRÉE mais hors ligne : « Dernière étape : ouvre l'app ».
    if (meta.appRequired) {
      trackSiteEvent("cta_click", { label: fromGuest ? "pub_attend_app_2712" : "pub_attend_app_membre_2712" });
      setAppReq2712(true);
      try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch { /* ignore */ }
      return;
    }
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
      // 663 — le créneau ENREGISTRÉ (réponse du serveur ; repli : ce qui vient d'être envoyé). Le serveur recale un
      // départ arrivé avec quelques minutes de retard : on le dit.
      ...(() => {
        if (!isWalk || !dates663) return {};
        const saved = meta.post?.startDate ? new Date(meta.post.startDate).getTime() : NaN;
        const sent = new Date(dates663.startDate).getTime();
        const src = Number.isFinite(saved) ? { ...meta.post, walkDurationMinutes: meta.post?.walkDurationMinutes ?? walkDur663, dayOnly: meta.post?.dayOnly ?? false } : { ...dates663 };
        return { slot663: hourSlot663(src, { now: clock663(), lang }), shifted663: Number.isFinite(saved) && Math.abs(saved - sent) > 60000 };
      })(),
    });
    try { window.scrollTo({ top: 0 }); } catch { /* ignore */ }
  }

  /** 663 — refus d'une publication qui ne sont PAS des pannes : départ déjà passé (formulaire ou serveur 400
   *  START_IN_PAST) → retour à l'étape 1, encadré de correction, toute la saisie gardée ; coupure réseau → la saisie
   *  est gardée et le prochain envoi vérifie d'abord si la demande est déjà en ligne. Vrai = traité. */
  function handlePublishRefusal663(e: unknown): boolean {
    const code = e instanceof ApiError && e.details && typeof e.details === "object" ? String((e.details as { code?: unknown }).code || "") : "";
    if (e instanceof PastStart663 || code === "START_IN_PAST") {
      if (code === "START_IN_PAST") {
        // L'heure du serveur fait foi : si l'horloge de l'appareil est décalée de plus d'une minute, on s'aligne.
        const sn = new Date(String((e as ApiError & { details: { serverNow?: string } }).details.serverNow || "")).getTime();
        if (Number.isFinite(sn) && Math.abs(sn - Date.now()) > 60000) { skew663.current = sn - Date.now(); setNow663(new Date(sn)); }
      }
      saveDraft();
      setInfo("");
      setErr("");
      setPastErr663(true);
      setTried652(true);
      setEtape(1);
      setFocus652({ k: "wpast", n: Date.now() });
      trackSiteEvent("cta_click", { label: code ? "pub_refus_depart_passe_663" : "pub_depart_passe_663" });
      return true;
    }
    if (e instanceof ApiError && e.status === 0) {
      netUncertain663.current = true;
      saveDraft();
      setInfo("");
      setErr(w663(lang, "form663_net_uncertain"));
      trackSiteEvent("cta_click", { label: "pub_coupure_663" });
      return true;
    }
    return false;
  }

  /** 1617 — refus 409 DUPLICATE_REQUEST : message du serveur + lien vers la demande existante. */
  async function handleDuplicate(e: unknown): Promise<boolean> {
    if (!(e instanceof ApiError) || e.status !== 409) return false;
    const d = e.details as { code?: string; existingPostId?: string } | null;
    if (!d || d.code !== "DUPLICATE_REQUEST") return false;
    // 663 — « vérifie l'état avant de relancer » (cahier de Daniel) : le premier envoi était bien arrivé si la page a
    // vu une coupure, ou si la demande existante vient d'être créée (le navigateur a refait l'envoi tout seul après
    // une réponse perdue : mesuré en local). La demande est en ligne, on le dit, et aucune deuxième n'est créée.
    let justCreated = netUncertain663.current;
    if (!justCreated && d.existingPostId) {
      try {
        const existing = await getPostById(String(d.existingPostId));
        const at = existing?.createdAt ? new Date(existing.createdAt).getTime() : NaN;
        justCreated = Number.isFinite(at) && Math.abs(clock663().getTime() - at) <= 3 * 60000;
      } catch { /* demande illisible : message du serveur ci-dessous */ }
    }
    if (justCreated) {
      netUncertain663.current = false;
      try { window.localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
      setErr("");
      setInfo("");
      trackSiteEvent("cta_click", { label: "pub_deja_en_ligne_663" });
      setPublished({
        postId: String(d.existingPostId || ""), notified: null, alertRadiusKm: 100,
        walk: services.length > 0 && services.every((x) => x === "dog_walking"), city: city.trim(), already663: true,
        ...(isWalk ? { slot663: (() => { const st = walkStartFor(clock663()); return st ? slotText663({ start: st, durationMinutes: walkDur663, now: clock663(), lang }) : ""; })() } : {}),
      });
      try { window.scrollTo({ top: 0 }); } catch { /* ignore */ }
      return true;
    }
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
      if (!handlePublishRefusal663(e) && !(await handleDuplicate(e))) setErr(gp(lang, "after_fail"));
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
    setPastErr663(false);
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
    if (isWalk) {
      // 663 — promenade : le jour, puis l'heure de départ (obligatoire, à venir), puis la durée.
      const at = clock663();
      const st = walkStartFor(at);
      const relative = walkMode663 === "asap" || walkMode663 === "in30";
      if (!startDate && !relative) out.push("wday");
      else if (!st) out.push("wtime");
      else if (walkStartPast663(st, at)) out.push("wpast");
      if (!(WALK_DURATIONS_663 as readonly number[]).includes(walkDur663)) out.push("wdur");
    } else if (!startDate || !endDate) out.push("dates");
    if (!city.trim()) out.push("city");
    // 663 — lieu = position du navigateur (déjà placée au bon endroit, à ~1 km) : le code postal n'est pas exigé.
    if (postalCode.trim().length < 3 && !(placeSrc663 === "gps" && cityCoords)) out.push("postal");
    if (!body.trim()) out.push("body");
    return out;
  }

  function onBack() {
    setErr("");
    setEtape(1);
    try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch { /* ignore */ }
  }

  // 2712 — demande enregistrée, en attente de l'app (après tous les hooks).
  if (appReq2712) {
    return <main className="min-h-[70vh] bg-[#FFF5EB] px-4 py-8"><AppRequired2712 lang={lang} /></main>;
  }
  // 1617 — demande publiée : écran de confirmation (après tous les hooks).
  if (published) {
    return <PublishedConfirmation1617 info={published} lang={lang} />;
  }

  // Les owners seuls publient des annonces (le backend renvoie 403 sinon).
  if (role && role !== "owner") {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <div className="rounded-[28px] bg-white"><Empty667 rex="heart" title={t("posts_owner_only")} /></div>
      </div>
    );
  }

  // 652 — cadres rouges et messages (calculés en direct ; rien tant que « Continuer » n'a pas été appuyé).
  const missNow652 = tried652 ? missing652() : [];
  const bad652 = (k: Miss652) => missNow652.includes(k);
  const RING_652 = "rounded-2xl shadow-[0_0_0_2px_#E22F2F] p-2 -m-2";
  const RED_652 = "!border-[#E22F2F] shadow-[0_0_0_1.5px_#E22F2F]";
  // 663 — mots des oublis d'une promenade (jour, heure de départ, heure passée, durée) à côté de ceux du 652.
  const missText663 = (k: Miss652) => k === "wday" ? s663(lang, "miss_day") : k === "wtime" ? s663(lang, "miss_time") : k === "wdur" ? s663(lang, "miss_duration")
    : k === "wpast" ? w663(lang, "form663_past_title") : l652(lang, `miss_${k}`);
  const missWord663 = (k: Miss652) => k === "wday" ? s663(lang, "w_day") : k === "wtime" ? w663(lang, "form663_what_time") : k === "wdur" ? s663(lang, "w_duration")
    : k === "wpast" ? w663(lang, "form663_what_past") : l652(lang, `w_${k}`);
  const reminder663 = (keys: Miss652[]) => {
    const what = keys.map(missWord663).join(lang === "ja" ? "、" : ", ");
    return keys.length === 1 ? l652(lang, "more_1", { what }) : l652(lang, "more_n", { n: keys.length, what });
  };
  const missMsg652 = (k: Miss652) => bad652(k)
    ? <p className="mt-1.5 text-[13px] font-bold leading-snug" style={{ color: "#C82525" }} role="alert" data-testid={`miss-${k}-652`}>{missText663(k)}</p>
    : null;
  // 663 — jour LOCAL d'aujourd'hui pour le calendrier (le jour UTC est faux autour de minuit).
  const todayLocal663 = localDay663(now663);
  // 663 — créneau exact et prix, juste au-dessus des boutons : « Demain, dimanche 13 décembre · 10 h 30–11 h 30 ·
  // 1 h · 12 € » (le prix = « Prix de la prestation » s'il est saisi, comme dans l'app).
  const price663 = ownerPrice661(budgetAmount, budgetCur);
  const recap663 = isWalk && walkStart663 && !walkPastNow663 && !pastErr663
    ? [slotText663({ start: walkStart663, durationMinutes: walkDur663, now: now663, lang }), price663 ? money661(price663.price, price663.currency, lang) : ""].filter(Boolean).join(" · ")
    : "";
  const goToPlace663 = () => { setErr(""); setEtape(1); setFocus652({ k: "city", n: Date.now() }); };

  return (
    <div className="k-owner mx-auto max-w-lg px-4 pb-16 pt-5 md:max-w-2xl md:pb-24 md:pt-12">
      {/* 667 — vue « Publier » du pack : en-tête teinté avec Rex, puis les étapes en barres. */}
      <Hero667 eyebrow={step !== "code" ? <span data-testid="etape-indicateur">{f2(lang, "step_of").replace("{n}", String(etape))}</span> : "HoPetSit"} title={f2(lang, "title")} sub={f2(lang, "sub")} rex={isWalk ? "leash" : "house"} />
      {step !== "code" && <div className="k667-steps" aria-hidden="true">{[1, 2].map((n) => <i key={n} data-on={etape >= n ? "" : undefined} />)}</div>}

      {step === "code" ? (
        <form
          onSubmit={onVerify}
          data-testid="guest-code"
          className="mt-5 space-y-4 rounded-[28px] bg-white p-5 md:p-7"
        >
          <h2 className="text-center font-display text-xl font-extrabold text-ink">{gp(lang, "code_title")}</h2>
          <p className="text-center text-sm leading-relaxed text-[#6A3825]">
            {gp(lang, "code_sub").replace("{email}", pendingEmail)}
          </p>
          <div>
            <label htmlFor="guest-code-input" className="block text-[15px] font-bold text-ink">{gp(lang, "code_label")}</label>
            <input
              id="guest-code-input"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, "").slice(0, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              maxLength={6}
              placeholder="123456"
              className="min-h-[50px] mt-1.5 w-full rounded-[18px] border border-line bg-bg-soft px-3.5 py-3 text-center font-display text-2xl font-extrabold tracking-[0.4em] text-ink"
            />
          </div>
          <button
            disabled={busy}
            className="k667-btn disabled:opacity-60"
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
          <p className="text-center text-xs text-[#6A3825]">{gp(lang, "code_spam")} {gp(lang, "code_kept")}</p>
          {info && <p className="text-center text-sm font-semibold text-owner-dark">{info}</p>}
          {err && <p className="text-center text-sm text-owner-dark">{err}</p>}
        {dupId !== null && (
          <p data-testid="dup-link" className="text-center text-sm">
            <Link href="/posts" className="k667-btn k667-btn--soft">
              {p1617(lang, "dup_link")}
            </Link>
          </p>
        )}
        </form>
      ) : (
      <form
        onSubmit={onSubmit}
        data-testid={`etape-${etape}`}
        className="mt-4 space-y-6 rounded-[28px] bg-white p-5 md:p-7"
      >
        {/* ——— ÉTAPE 1 : la demande, sur un écran (11/10 SAM). ——— */}
        {etape === 1 && (<>
        {/* 28/09 soir — demande adressée à un prestataire précis. */}
        {target && targetName && (
          <div data-testid="target-provider" className="flex items-start gap-3 rounded-[24px] bg-owner-light p-4">
            <span
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full font-display text-base font-extrabold text-white"
              style={{ background: target.role === "walker" ? "#08753B" : "#204FC4" }}
              aria-hidden
            >
              {targetName.charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-base font-extrabold text-owner-dark">{gp(lang, "for_title").replace("{name}", targetName)}</p>
              <p className="mt-0.5 text-xs leading-snug text-[#6A3825]">{gp(lang, "for_sub").replace("{name}", targetName)}</p>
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
          <h2 className="font-display text-[18px] font-bold text-ink">{t("posts_animals_label")}</h2>
          <div className="mt-2.5 grid grid-cols-3 gap-2 md:grid-cols-6">
            {ANIMAL_TYPES.map((a) => (
              <button
                key={a.key}
                type="button"
                onClick={() => toggleAnimalType(a.key)}
                aria-pressed={animalTypes.includes(a.key)}
                className="flex min-h-[92px] min-w-0 flex-col items-center justify-center gap-1.5 rounded-[20px] px-1 py-2.5 text-center text-[14px] font-bold leading-tight transition"
                style={animalTypes.includes(a.key) ? { background: "#C73210", color: "#fff" } : { background: "#FFF1E5", color: "#210702" }}
              >
                <span className="block overflow-hidden rounded-[14px]"><SpeciesArt species={a.key} tone="owner" size={42} /></span>{animalTypeLabel(a.key)}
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
              className="min-h-[50px] w-20 rounded-[18px] border border-line bg-bg-soft px-3 py-2.5 text-center text-[16px] text-ink"
            />
            <label htmlFor="animal-count-639" className="text-sm text-ink-muted">{t("posts_animals_count_hint")}</label>
          </div>
        </div>

        <div ref={serviceRef652} className={bad652("service") ? RING_652 : ""}>
          <h2 className="font-display text-[18px] font-bold text-ink">{t("posts_services_label")}</h2>
          <div className="mt-2.5 grid grid-cols-2 gap-2.5">
            {serviceDefs.map((sd) => (
              <button
                key={sd.key}
                type="button"
                data-service={sd.key}
                onClick={() => toggleService(sd.key)}
                aria-pressed={services.includes(sd.key)}
                className="relative flex min-h-[92px] min-w-0 flex-col items-start justify-between gap-3 rounded-[24px] p-4 text-left font-display text-[15px] font-bold leading-tight transition"
                style={services.includes(sd.key) ? { background: "#C73210", color: "#fff" } : { background: "#FFF1E5", color: "#210702" }}
              >
                <AppIcon name={sd.key === "dog_walking" ? "walker" : sd.key === "day_care" ? "sun" : sd.key === "home_visit" ? "key" : "home"} size={24} color={services.includes(sd.key) ? "#fff" : "#C73210"} />
                {services.includes(sd.key) && <span className="absolute right-4 top-4" aria-hidden="true"><AppIcon name="check" size={20} color="#fff" /></span>}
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
            accent="#CF3A0B"
            dark="#A82E06"
            pale="#FFEBDE"
          />
          {missMsg652("place")}
          </div>
        )}

        {/* 639 (contrat §2) — « Dates et horaires » : les dates, puis juste dessous les heures facultatives. */}
        <section data-testid="dates-horaires-639" className="space-y-4">
        <h2 className="font-display text-[18px] font-bold text-ink">{k1011(lang, "f639_dates_hours_title")}</h2>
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
                    className="flex min-h-[64px] items-center gap-3 rounded-[20px] px-3 py-2.5 text-left transition"
                    style={on ? { background: "#FFE5D6", boxShadow: "inset 0 0 0 2.5px #C73210" } : { background: "#FFF1E5" }}
                  >
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[12px]" style={{ background: on ? "#C73210" : "#FFD9C2" }}>
                      <AppIcon name={m === "exact" ? "calendar" : "clock"} size={17} color={on ? "#fff" : "#A82E06"} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-bold leading-tight" style={{ color: on ? "#A82E06" : "#210702" }}>{d620(lang, `mode_${m}`)}</span>
                      <span className="block text-xs leading-snug text-[#6A3825]">{d620(lang, `mode_${m}_sub`)}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div data-testid="dates-block-0611" ref={datesRef652} className={bad652("dates") ? RING_652 : ""}>
        {isWalk ? (
        // 663 — promenade : Jour / Heure de départ / Durée, trois blocs séparés (mêmes mots et mêmes règles que l'app).
        <div data-testid="dates-walk-0611">
          <p className="mb-2 text-[13px] font-semibold leading-snug text-[#6A3825]" data-testid="walk-help-663">{w663(lang, "form663_help_walk")}</p>
          <WalkWhen663
            lang={lang}
            now={now663}
            day={(walkMode663 === "asap" || walkMode663 === "in30") && walkStart663 ? localDay663(walkStart663) : startDate}
            mode={walkMode663}
            time={walkTime}
            duration={walkDur663}
            past={pastErr663 || (tried652 && walkPastNow663)}
            missingDay={bad652("wday") ? missText663("wday") : ""}
            missingTime={bad652("wtime") ? missText663("wtime") : ""}
            missingDuration={bad652("wdur") ? missText663("wdur") : ""}
            onDay={onWalkDay663}
            onMode={onWalkMode663}
            onTime={onWalkTime663}
            onDuration={setWalkDur663}
            onFixAsap={onWalkFixAsap663}
          />
        </div>
        ) : (
        <div className="grid grid-cols-2 gap-3" data-testid="dates-620">
          <div>
            <label className="block text-[15px] font-bold text-ink">{mode620 === "approx" ? d620(lang, "approx_from") : t("posts_start_label")} *</label>
            <input
              type="date"
              required
              min={todayLocal663}
              value={startDate}
              onChange={(e) => { const v = e.target.value; setStartDate(v); if (v && (!endDate || endDate < v)) setEndDate(v); }}
              className="min-h-[50px] mt-1.5 w-full rounded-[18px] border border-line bg-bg-soft px-3 py-2.5 text-[16px] text-ink"
            />
          </div>
          <div>
            <label className="block text-[15px] font-bold text-ink">{mode620 === "approx" ? d620(lang, "approx_to") : t("posts_end_label")} *</label>
            <input
              type="date"
              required
              min={startDate || todayLocal663}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="min-h-[50px] mt-1.5 w-full rounded-[18px] border border-line bg-bg-soft px-3 py-2.5 text-[16px] text-ink"
            />
          </div>
        </div>
        )}
        {/* 0611 (NEO, texte dicté par Daniel) — pourquoi les dates sont obligatoires, sous le champ. */}
        {missMsg652("dates")}
        <p data-testid="dates-hint-0611" className="mt-2 text-xs leading-snug text-[#6A3825]">{dr(lang, "hint")}</p>
        </div>

        {/* 639 (contrat §2) — heures de début et de fin, FACULTATIVES, juste sous les dates.
            Mêmes champs qu'avant (timeFrom / timeTo « HH:MM »), seulement déplacés. */}
        {/* 663 — une promenade a déjà son heure de départ et sa durée : ces horaires ne s'affichent pas pour elle. */}
        <div data-testid="horaires1011" className={isWalk ? "hidden" : ""}>
          <p className="block text-[15px] font-bold text-ink">{k1011(lang, "f639_hours_title")}</p>
          <div className="mt-1.5 grid grid-cols-2 gap-3">
            <label className="block min-w-0">
              <span className="block text-xs font-semibold text-[#6A3825]">{k1011(lang, "time_from")}</span>
              <input
                type="time"
                step={900}
                value={timeFrom}
                onChange={(e) => setTimeFrom(e.target.value)}
                data-testid="time-from-1011"
                className="mt-1 w-full min-w-0 rounded-[18px] border border-line bg-bg-soft px-3 py-2.5 text-[16px] font-semibold text-ink max-lg:min-h-[50px]"
              />
            </label>
            <label className="block min-w-0">
              <span className="block text-xs font-semibold text-[#6A3825]">{k1011(lang, "time_to")}</span>
              <input
                type="time"
                step={900}
                value={timeTo}
                onChange={(e) => setTimeTo(e.target.value)}
                data-testid="time-to-1011"
                className="mt-1 w-full min-w-0 rounded-[18px] border border-line bg-bg-soft px-3 py-2.5 text-[16px] font-semibold text-ink max-lg:min-h-[50px]"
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
            // 663 — ville tapée ou choisie dans la liste : lieu choisi, la position du navigateur ne la remplace plus.
            placeTouched663.current = true;
            setPlaceSrc663(c.trim() ? "manual" : "");
          }}
          onLocated={() => { placeTouched663.current = true; setPlaceSrc663("gps"); trackSiteEvent("cta_click", { label: "pub_lieu_gps_663" }); }}
        />
        {/* 663 — d'où vient le lieu, écrit en clair (position du navigateur ou simple ville du profil). */}
        {locating663 ? (
          <p data-testid="place-src-663" className="mt-1 text-xs font-semibold text-owner-dark">{w663(lang, "form663_locating")}</p>
        ) : city.trim() && (placeSrc663 === "gps" || placeSrc663 === "profile") ? (
          <p data-testid="place-src-663" data-place-source={placeSrc663} className="mt-1 text-xs font-semibold text-owner-dark">{w663(lang, placeSrc663 === "gps" ? "form663_place_gps" : "form663_place_profile")}</p>
        ) : null}
        {missMsg652("city")}
        </div>
        {/* 23/10 (BOB, ordre de Daniel) — code postal obligatoire : la demande est placée dans le quartier,
            pas au centre de la ville (16 demandes au même point le 23/10). */}
        <div>
          <label htmlFor="postal-2310" className="block text-[15px] font-bold text-ink">{t("signup_postal_code")}{placeSrc663 === "gps" && cityCoords ? "" : " *"}</label>
          <input
            id="postal-2310"
            ref={postalRef652}
            aria-invalid={bad652("postal") || undefined}
            type="text"
            inputMode="numeric"
            autoComplete="postal-code"
            required={!(placeSrc663 === "gps" && cityCoords)}
            minLength={3}
            maxLength={10}
            value={postalCode}
            onChange={(e) => {
              setPostalCode(e.target.value);
              // 663 — un code postal tapé = lieu choisi : c'est lui qui place la demande (plus la position du navigateur).
              if (e.target.value.trim().length >= 3) { placeTouched663.current = true; if (placeSrc663 === "gps") setPlaceSrc663("manual"); }
            }}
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
              // 663 — la ville du PROFIL n'est qu'une proposition : elle suit le code postal comme une ville « auto »
              // (cas réel : profil à Alhama de Murcia, code postal de Pego → la demande et son libellé sont à Pego).
              const auto = (!!autoCity652.current && city.trim() === autoCity652.current) || placeSrc663 === "profile";
              if (!p) {
                if (auto && placeSrc663 !== "profile") { autoCity652.current = ""; setCity(""); setCityCoords(null); setCityLabel(""); setPlaceSrc663(""); }
                return;
              }
              if (city.trim() && !auto) return;
              autoCity652.current = p.city;
              setPlaceSrc663("manual");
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
          <label htmlFor="body-1110" className="block text-[15px] font-bold text-ink">{f2(lang, "body_label")}</label>
          <input
            id="body-1110"
            ref={bodyRef652}
            aria-invalid={bad652("body") || undefined}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={500}
            placeholder={f2(lang, "body_ph")}
            className={`min-h-[50px] mt-1.5 w-full rounded-[18px] border border-line bg-bg-soft px-3.5 py-3 text-[16px] text-ink ${bad652("body") ? RED_652 : ""}`}
          />
          {missMsg652("body")}
        </div>

        {err && <p className="text-center text-sm text-owner-dark">{err}</p>}
        {dupId !== null && (
          <p data-testid="dup-link" className="text-center text-sm">
            <Link href="/posts" className="k667-btn k667-btn--soft">
              {p1617(lang, "dup_link")}
            </Link>
          </p>
        )}
        {missNow652.length > 0 && (
          <p data-testid="remind-652" className="text-center text-[14px] font-extrabold" style={{ color: "#C82525" }}>{reminder663(missNow652)}</p>
        )}
        <SlotRecap663 text={recap663} />
        <button
          type="button"
          onClick={onContinue}
          data-testid="continuer-1110"
          className="k667-btn"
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
          <div data-testid="guest-account" className="space-y-4 rounded-[24px] bg-owner-light p-5">
            <div>
              <p className="font-display text-base font-extrabold text-owner-dark">{gp(lang, "acc_title")}</p>
              <p className="mt-0.5 text-xs leading-snug text-[#6A3825]">{gp(lang, "acc_sub")}</p>
            </div>
            <div>
              <label htmlFor="acc-name" className="block text-[15px] font-bold text-ink">{gp(lang, "acc_name")}</label>
              <input id="acc-name" value={accName} onFocus={accountStarted} onChange={(e) => setAccName(e.target.value)}
                autoComplete="given-name" className="min-h-[50px] mt-1.5 w-full rounded-[18px] border border-line bg-white px-3.5 py-2.5 text-[16px] text-ink" />
            </div>
            <div>
              <label htmlFor="acc-email" className="block text-[15px] font-bold text-ink">{gp(lang, "acc_email")}</label>
              <input id="acc-email" type="email" value={accEmail} onFocus={accountStarted} onChange={(e) => setAccEmail(e.target.value)}
                autoComplete="email" inputMode="email" className="min-h-[50px] mt-1.5 w-full rounded-[18px] border border-line bg-white px-3.5 py-2.5 text-[16px] text-ink" />
            </div>
            <div>
              <label htmlFor="acc-pwd" className="block text-[15px] font-bold text-ink">{gp(lang, "acc_password")}</label>
              <div className="relative">
                <input id="acc-pwd" type={showPwd ? "text" : "password"} value={accPassword} onFocus={accountStarted}
                  onChange={(e) => setAccPassword(e.target.value)} autoComplete="new-password"
                  className="min-h-[50px] mt-1.5 w-full rounded-[18px] border border-line bg-white px-3.5 py-2.5 text-[16px] text-ink pr-11" />
                <button type="button" onClick={() => setShowPwd((v) => !v)} aria-label={showPwd ? "hide" : "show"}
                  className="absolute right-3 top-1/2 mt-[3px] -translate-y-1/2 text-owner-dark">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>{showPwd && <line x1="2" y1="2" x2="22" y2="22"/>}</svg>
                </button>
              </div>
              <p className="mt-1 text-xs leading-snug text-[#6A3825]">{gp(lang, "acc_pwd_hint")}</p>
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
          className="flex min-h-[64px] w-full items-center justify-between rounded-[24px] bg-tint-soft px-4 py-3 text-left"
        >
          <span>
            <span className="block text-sm font-semibold text-ink">{f2(lang, "details_toggle")}</span>
            <span className="block text-xs text-[#6A3825]">{f2(lang, "details_sub")}</span>
          </span>
          <span aria-hidden className="text-owner-dark">{details ? "−" : "+"}</span>
        </button>
        <div className={details ? "space-y-5" : "hidden"}>

        {/* v587 (option A de Daniel) — « Mon budget », facultatif. */}
        <div data-testid="budget587">
          {/* 661 — « Prix de la prestation » (ce que touche le prestataire) ; facultatif, récapitulatif dès la saisie. */}
          <label htmlFor="budget587" className="block text-[15px] font-bold text-ink">{x661(lang, "title")}</label>
          <p className="mt-0.5 text-xs leading-snug text-[#6A3825]">{x661(lang, "sub")} {x661(lang, "empty")}</p>
          <div className="relative mt-1.5">
            <input
              id="budget587"
              type="text"
              inputMode="decimal"
              maxLength={8}
              value={budget}
              onChange={(e) => setBudget(e.target.value.replace(/[^0-9.,]/g, ""))}
              placeholder={x661(lang, "hint")}
              className="min-h-[50px] w-full rounded-[18px] border border-line bg-bg-soft py-2.5 pl-3.5 pr-14 text-[16px] font-semibold text-ink"
            />
            <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-sm font-extrabold text-[#CF3A0B]">{({ EUR: "€", USD: "$", GBP: "£", CHF: "CHF", KRW: "₩", JPY: "¥" } as Record<string, string>)[budgetCur] || budgetCur}</span>
          </div>
          <OwnerPriceSummary661 raw={budget} currency={budgetCur} lang={lang} />
        </div>

        {/* 639 (contrat §2) — « Infos pratiques » : deux interrupteurs facultatifs.
            « Je n'ai pas de voiture » garde son champ (ownerNoCar) et son repère de test. */}
        <div data-testid="pratique-639">
          <p className="block text-[15px] font-bold text-ink">{k1011(lang, "f639_practical_title")}</p>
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
          <label className="block text-[15px] font-bold text-ink">{t("posts_notes_label")}</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            placeholder={t("posts_notes_ph")}
            className="mt-1.5 w-full rounded-[18px] border border-line bg-bg-soft px-3.5 py-2.5 text-[16px] text-ink"
          />
        </div>

        {/* v402 — Photos de l'annonce (ajouter / supprimer avant publication).
            28/09 : visibles aussi pour l'invité, qui ne quitte plus cette
            page pour créer son compte (les photos restent en mémoire). */}
        <div>
          <label className="block text-[15px] font-bold text-ink">{t("posts_photos_label")}</label>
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

        {/* 663 — le lieu retenu, écrit en clair, avec « Changer » ; puis le créneau exact et le prix. */}
        <PlaceLine663 lang={lang} city={city} postal={placeSrc663 === "gps" ? "" : postalCode} source={placeSrc663} locating={locating663} onChange={goToPlace663} />
        <SlotRecap663 text={recap663} />
        {/* 29/09 (NEO) — qui va lire la demande : chiffre vrai, rien si 0. */}
        <ProofNearButton2909 city={city} lang={lang} />
        <button
          disabled={busy}
          data-testid="publier-1110"
          className="k667-btn disabled:opacity-60"
        >
          {busy ? t("posts_publishing") : invite ? gp(lang, "acc_cta") : t("posts_submit")}
        </button>
        {invite && (
          <p className="text-center text-sm text-[#6A3825]">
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
            <Link href="/posts" className="k667-btn k667-btn--soft">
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
