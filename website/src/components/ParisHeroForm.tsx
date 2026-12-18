"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import Link from "@/components/SiteLink";
import { trackSiteEvent } from "@/components/SiteAnalytics";
import { EstimateLine620 } from "@/components/DateMode620";
import { ApiError, publishSiteLead } from "@/lib/api";
// 661 (prompt de Daniel du 09/12, §5) — « Prix de la prestation » : même calcul et mêmes mots que l'app.
import { fixedPriceFields661, money661 } from "@/lib/ownerPrice661";
import { x661 } from "@/lib/i18n/prix661";
import { OwnerPriceSummary661 } from "@/components/OwnerPrice661";
import { ef } from "@/lib/i18n/emailFirst1711";
import { PlaceMapConfirm3110, PlacePicker3110, type PlacePick } from "@/components/PlacePicker3110";
// 06/11/2026 (NEO, ordre de Daniel « dates obligatoires ») — plus de « laisse vide » : dates de début et de fin
// obligatoires (balade : la date), même refus côté serveur (400 DATES_REQUIRED). Mesure de FLO (14 j) : 19 demandes
// sur 45 avec candidats « à prévoir » → aucun prix total, jamais de bouton « Payer », 0 paiement.
import { dr } from "@/lib/i18n/datesRequired0611";
import { f2 } from "@/lib/i18n/formulaire2etapes1110";
import { d620 } from "@/lib/i18n/dates620";
import { c2610 } from "@/lib/i18n/cand2610";
import { k1011 } from "@/lib/i18n/conclure1011";
import { breedSuggestions639, cleanBreed639, BREED_MAX_639 } from "@/lib/breeds639";
// 10/11/2026 (LEO, ordre de Daniel « les pages ne sont pas à jour dans les autres langues ») — types seulement
// (effacés à la compilation : aucun octet de plus pour les pages qui n'utilisent pas `ui`).
import type { HeroUi1011 } from "@/lib/i18n/accueil1011";
import type { Lang as UiLang } from "@/lib/i18n/langs";
// 652 (LEO, ordre de Daniel du 02/12/2026 « corrige tout et build tout ») — ville sous le code postal, oublis tous
// marqués d'un coup (cadre rouge + message ludique + défilement jusqu'au 1er), « N prévenus » vrai à la fin.
import PostalCity652 from "@/components/PostalCity652";
import type { PostalPlace652 } from "@/lib/api";
import { l652, notified652, reminder652 } from "@/lib/i18n/lot652";
// 663 (LEO, 12/12/2026 — cahier de Daniel après l'essai sur deux téléphones) : le calendrier part du jour LOCAL (le
// jour UTC était faux autour de minuit) ; promenade : l'heure de départ se donne à côté du jour (elle part comme
// avant dans `timeFrom`, heure du lieu — la demande reste « jour seul » pour le serveur), un départ déjà passé
// aujourd'hui ne part pas, et le créneau est écrit au-dessus du bouton.
import { asapStart663, clockOf663, localDay663, parseDay663, slotNoBreak663, slotText663, w663 } from "@/lib/slot663";
// 663 (FINITIONS) — le serveur contrôle maintenant le départ d'une demande « jour seul » qui porte une heure : il
// recale un léger retard (le créneau RÉELLEMENT enregistré est relu et montré à la fin) ou refuse (400
// START_IN_PAST : la correction s'affiche sous l'heure, tout le reste de la saisie est gardé).
import { readSavedSlot663 } from "@/lib/savedSlot663";
import { s663 } from "@/lib/i18n/site663";
import { AppIcon, type AppIconName } from "@/components/AppIcon";

// 12/10/2026 (SAM) — le PREMIER ÉCRAN de la page où arrive la pub EST le formulaire (956 arrivées →
// 8 clics sur un bouton seul : 99 % ne cliquaient jamais).
// 31/10/2026 (LEO, feu vert BOB 14 h 20, ordre de Daniel « paiement plus simple ») — UNE SEULE ÉTAPE :
// service · dates (OBLIGATOIRES depuis le 06/11, NEO) · code postal · prénom · e-mail · animal → « Publier ma
// demande — gratuit » → POST /ad-leads/site (compte propriétaire créé sans mot de passe, demande
// publiée, gardiens prévenus, e-mail « ta demande est en ligne ») → écran « Ta demande est en ligne »
// sur place, rien d'autre à faire (pas d'app imposée). Avant : « Continuer » → /posts/create?etape=2
// (compte invité + « Publier ») — mesure de BOB du 31/10 : 0 paiement, tout se joue sur le site.
// Au « tu » (décision BOB 31/10), promesse de la pub v8 (SAM_vers_LEO_3110.md). Paris FR + New York EN.
// Mesure (repères conservés) : « hero_form_touche » (1er vrai tap), « hero_form_service » (1er service),
// « signup_web_hero » (bouton), + « hero_form_envoye » (demande publiée), « hero_form_refus_<code> ».
// Tous les hooks AVANT tout retour (règle de l'équipe).
// 10/11/2026 (LEO, plan « conclure » validé par Daniel le 09/11, CONTRAT_1011) — mesuré sur 7 j : 127 arrivées
// de pub, 4 touchent le formulaire, 1 publie ; 43 demandes sur 46 sans code postal. Donc :
//  · 4 services en 2 × 2, dont « Garde en journée » (id `journee` → day_care, prix au jour) ;
//  · code postal OBLIGATOIRE, même avec un lieu choisi sur la carte (refus serveur POSTAL_REQUIRED géré) ;
//  · « ＋ Préciser (horaires, budget, voiture) » replié : timeFrom / timeTo "HH:MM", budget, noCar — envoyés
//    seulement s'ils sont remplis, le bouton reste dans le premier écran à 375 px ;
//  · mesure du premier contact avec chaque étape : « lecture_form_direct | lecture_form_scroll » (formulaire à
//    l'écran sans / après défilement), « lecture_bouton_direct | lecture_bouton_scroll » (bouton d'envoi),
//    « lecture_defile » (page défilée) — préfixe « lecture_ » = signaux passifs, jamais comptés comme des clics
//    dans le tableau des pubs — puis « hero_form_dates », « hero_form_postal », « hero_form_email »,
//    « hero_form_preciser » (premier geste dans le champ). Une fois chacun par page.

type Lang = "fr" | "en";
// 652 — champs obligatoires que le bouton contrôle, leur étape (formulaire en 3 étapes) et leur repère de mesure
// (mêmes repères qu'avant : le tableau des pubs ne change pas).
type Miss652 = "service" | "dates" | "postal" | "email";
const STEP_OF_652: Record<Miss652, 1 | 2 | 3> = { service: 1, dates: 2, postal: 3, email: 3 };
const MISS_LABEL_652: Record<Miss652, string> = { service: "hero_form_sans_service", dates: "hero_form_sans_dates", postal: "hero_form_sans_lieu", email: "hero_form_sans_email" };
type ServiceId = "garde" | "journee" | "promenade" | "visites";
const SERVICES: { id: ServiceId; svc: string; icon: string; fr: string; en: string; sub?: { fr: string; en: string } }[] = [
  { id: "garde", svc: "house_sitting", icon: "home", fr: "Garde", en: "Pet sitting", sub: { fr: "jour et nuit", en: "day and night" } },
  { id: "journee", svc: "day_care", icon: "sun", fr: "Garde en journée", en: "Daytime care", sub: { fr: "je le récupère le soir", en: "evening pick-up" } },
  { id: "promenade", svc: "dog_walking", icon: "walker", fr: "Promenade", en: "Dog walking" },
  { id: "visites", svc: "home_visit", icon: "key", fr: "Visites chez moi", en: "Drop-in visits" },
];
// 1011 — repères de mesure envoyés une seule fois par page (le formulaire se remonte quand la ville change).
const SENT_1011 = new Set<string>();
function once1011(label: string) {
  let key = label;
  try { key = `${window.location.pathname}:${label}`; } catch { /* rendu serveur */ }
  if (SENT_1011.has(key)) return;
  SENT_1011.add(key);
  trackSiteEvent("cta_click", { label });
}
const HHMM_1011 = /^([01]\d|2[0-3]):[0-5]\d$/;
// 1011 (LEO) — accueil en 9 langues : devise affichée et centre de recherche des villes selon le pays de la langue.
// Utilisés SEULEMENT quand la page fournit `ui` (les pages fr/en d'origine gardent leur calcul).
const CUR_1011: Record<string, { code: string; sign: string }> = {
  US: { code: "USD", sign: "$" }, KR: { code: "KRW", sign: "₩" }, JP: { code: "JPY", sign: "¥" }, GB: { code: "GBP", sign: "£" }, CH: { code: "CHF", sign: "CHF" },
};
const BIAS_1011: Record<string, { lat: number; lng: number }> = {
  ES: { lat: 40.4168, lng: -3.7038 }, DE: { lat: 52.52, lng: 13.405 }, IT: { lat: 41.9028, lng: 12.4964 }, PT: { lat: 38.7223, lng: -9.1393 },
  PL: { lat: 52.2297, lng: 21.0122 }, KR: { lat: 37.5665, lng: 126.978 }, JP: { lat: 35.6762, lng: 139.6503 },
};
const ANIMALS: { id: "chien" | "chat" | "autre"; fr: string; en: string }[] = [
  { id: "chien", fr: "Chien", en: "Dog" }, { id: "chat", fr: "Chat", en: "Cat" }, { id: "autre", fr: "Autre", en: "Other" },
];
const TXT = {
  fr: {
    from: "Du", to: "Au",
    postal: "Code postal", first: "Prénom", email: "E-mail", animal: "Animal", city: "Ville",
    cta: "Publier ma demande", busy: "Publication…",
    need_service: "Choisis un service.", need_place: "Indique ton code postal : il sert à prévenir les gardiens près de chez toi.",
    more: "Préciser (horaires, budget, voiture)", time_from: "Heure de début", time_to: "Heure de fin",
    budget: "Mon budget", budget_ph: "Ex. 35", no_car: "Je n'ai pas de voiture", optional: "facultatif", need_email: "Indique un e-mail valide : c'est là que les candidats arrivent, avec leur prix.",
    err: "La publication n'a pas abouti. Réessaie dans un instant.", err_test: "Cette adresse est réservée aux tests.", err_many: "Trop d'envois. Réessaie dans quelques minutes.",
    done_title: "Ta demande est en ligne.",
    done_body: "Tu reçois les candidats avec leur prix par e-mail — tu choisis, tu paies, annulation gratuite jusqu'à 72 h avant.",
    done_notified: (n: number) => (n > 0 ? `${n} gardien${n > 1 ? "s" : ""} et promeneur${n > 1 ? "s" : ""} près de chez toi ${n > 1 ? "sont prévenus" : "est prévenu"}.` : "Les gardiens et promeneurs près de chez toi sont prévenus."),
    done_existing: "Ta demande était déjà en ligne : la voici.",
    done_link: "Voir ma demande", done_mail: "Un e-mail te permet de revenir ici sans mot de passe.",
    pending_title: "Encore un clic : vérifie ta boîte mail",
    pending_body: "Tu as déjà un compte HoPetSit avec cette adresse. Pour publier ta demande et prévenir les gardiens, clique sur le bouton de l'e-mail que tu viens de recevoir.",
    pending_body_new: "On vient de t'envoyer un e-mail. Clique sur « Confirmer et publier » : ton adresse est vérifiée, ta demande est publiée et les gardiens près de chez toi sont prévenus.",
    pending_note: "Rien n'est publié tant que tu n'as pas cliqué. Pas d'e-mail ? Regarde les indésirables, ou connecte-toi avec ton mot de passe.",
    done_by_email: "Cette adresse a déjà un compte HoPetSit. Pour ouvrir ta demande, clique sur le lien de l'e-mail « ta demande est en ligne » (il ouvre ton espace sans mot de passe), ou connecte-toi.",
    done_login: "Me connecter",
    target_note: "Ta demande sera envoyée d'abord à ce gardien, puis aux autres près de chez toi.",
    terms: "En publiant, tu acceptes les", terms_link: "conditions d'utilisation",
  },
  en: {
    from: "From", to: "To",
    postal: "ZIP code", first: "First name", email: "Email", animal: "Pet", city: "City",
    cta: "Post my request", busy: "Posting…",
    need_service: "Pick a service.", need_place: "Enter your ZIP code: we use it to alert sitters near you.",
    more: "Add details (hours, budget, car)", time_from: "Start time", time_to: "End time",
    budget: "My budget", budget_ph: "e.g. 35", no_car: "I don't have a car", optional: "optional", need_email: "Enter a valid email: that's where candidates arrive, with their price.",
    err: "Posting didn't go through. Try again in a moment.", err_test: "This address is reserved for tests.", err_many: "Too many attempts. Try again in a few minutes.",
    done_title: "Your request is live.",
    done_body: "You get the candidates with their price by email — you choose, you pay, free cancellation up to 72 h before.",
    done_notified: (n: number) => (n > 0 ? `${n} sitter${n > 1 ? "s" : ""} and walker${n > 1 ? "s" : ""} near you ${n > 1 ? "have" : "has"} been notified.` : "Sitters and walkers near you have been notified."),
    done_existing: "Your request was already live: here it is.",
    done_link: "See my request", done_mail: "An email lets you come back here without a password.",
    pending_title: "One more click: check your inbox",
    pending_body: "You already have a HoPetSit account with this address. To publish your request and notify sitters, click the button in the email you just received.",
    pending_body_new: "We just sent you an email. Click “Confirm and publish”: your address is verified, your request goes live and sitters near you are notified.",
    pending_note: "Nothing is published until you click. No email? Check your spam folder, or sign in with your password.",
    done_by_email: "This address already has a HoPetSit account. To open your request, click the link in the “your request is live” email (it opens your space without a password), or sign in.",
    done_login: "Sign in",
    target_note: "Your request goes to this sitter first, then to the others near you.",
    terms: "By posting, you accept the", terms_link: "terms of use",
  },
};

/** 0811 — ce que la page /demande reçoit quand la demande est enregistrée (avant le code). */
export type HeroLeadResult0811 = {
  id: string; email: string; pending: boolean; existing: boolean; postId: string | null; codeSent: boolean; sessionOpened: boolean; notified?: number;
  /** 1711 — envoi fait AVEC la preuve « e-mail d'abord » : la demande est déjà publiée, la session ouverte. */
  proven?: boolean; published?: boolean; link?: string; smsConsent?: boolean; accountCreated?: boolean;
  /** 652 — demande de promenade : l'écran de fin parle de « promeneurs » au lieu de « gardiens ». */
  walk?: boolean;
  /** 663 (FINITIONS) — heure de départ envoyée (« HH:MM ») ; créneau réellement enregistré, relu après la publication
   *  ('' si la demande n'est pas encore en ligne ou n'a pas pu être relue) ; vrai si le serveur a recalé le départ. */
  timeFrom663?: string;
  slot663?: string;
  shifted663?: boolean;
  /** 661 — le SERVEUR a posé le prix fixé (réponse `ownerPriceFixed`) : montant et devise envoyés. Absent = budget indicatif. */
  fixed661?: { amount: number; currency: string } | null;
  /** 661 — montant ENVOYÉ comme prix de la prestation (avant la réponse du serveur) : sert à l'écran de fin de /demande
   *  quand la publication se confirme plus tard par le code (`/ad-leads/code/check`). */
  sent661?: { amount: number; currency: string } | null;
};
/** 1711 (NEO) — refus de la page parente pendant la demande de preuve : annulation (retour au formulaire), faute de
 *  frappe du domaine à proposer, ou code d'erreur du serveur (TEST_ACCOUNT, TOO_MANY, EMAIL_INVALID…). */
export type ProofRefusal1711 = { cancelled?: boolean; suggestion?: string; code?: string };

export function ParisHeroForm({ city, lead, note, lang = "fr", country = "FR", campaign = "paris_owners", page = "/garde-animaux/paris", cityEditable = false, codeFlow = false, steps = false, onLead, requestProof, onProofFail, ui, uiLang, polish = false }: {
  city: string; lead: string; note: string; lang?: Lang; country?: string; campaign?: string; page?: string;
  /** 1011 (LEO) — accueil dans les 7 langues hors fr/en : libellés fournis par la page (`heroUi1011`). `lang`
   *  reste "fr" | "en" et part tel quel au serveur (qui n'écrit ses e-mails qu'en fr ou en) ; `uiLang` est la
   *  langue AFFICHÉE (dates, prix « dès … », noms de villes). Sans `ui` ni `uiLang` : rien ne change. */
  ui?: HeroUi1011;
  uiLang?: UiLang;
  /** 1011 (LEO, « embellir l'accueil ») — habillage : bordures chaudes pleines (zéro gris), bouton d'envoi en
   *  rectangle arrondi au dégradé horizontal. Mêmes champs, même envoi. Défaut : habillage d'origine. */
  polish?: boolean;
  /** 31/10 (accueil, décision BOB) — la ville se saisit (Paris / New York proposées par défaut). */
  cityEditable?: boolean;
  /** 0811 (NEO, ordre de Daniel) — page /demande : l'e-mail porte un code à taper sur la page ; la page parente
   *  reprend la main après l'envoi (`onLead`) et le formulaire n'affiche pas ses écrans « vérifie ta boîte mail ». */
  codeFlow?: boolean;
  /** 1111 (BOB, ordre de Daniel « modifie la page car il n'y a pas de publication ») — page de la pub : le
   *  formulaire se remplit en 3 PETITES étapes (1 le service, 2 les dates avec des raccourcis, 3 le code postal
   *  et l'e-mail) au lieu d'un mur de 8 champs. Mesuré sur 4 jours : 154 arrivées de pub, 11 touchent le
   *  formulaire, 3 arrivent aux dates, 0 envoie. Mêmes champs, mêmes règles, même envoi. Défaut : 1 seul écran. */
  steps?: boolean;
  onLead?: (r: HeroLeadResult0811) => void;
  /** 1711 (NEO, ordre de Daniel « e-mail d'abord ») — AVANT d'envoyer quoi que ce soit au serveur, la page parente
   *  fait taper le code reçu par e-mail et rend la preuve (chaîne) ; "" = le serveur ne connaît pas encore la route
   *  → envoi d'avant (`codeFlow`). Rejette avec un `ProofRefusal1711`. Le formulaire reste monté (champs gardés). */
  requestProof?: (email: string) => Promise<string>;
  /** 1711 — l'envoi AVEC preuve a été refusé (dates, code postal…) : la page parente réaffiche le formulaire. */
  onProofFail?: (code: string) => void;
}) {
  const L: UiLang = uiLang || lang;
  const t: (typeof TXT)["fr"] = ui ? { ...TXT[lang], ...ui.t } : TXT[lang];
  const [cityValue, setCityValue] = useState(city);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [quickOn, setQuickOn] = useState(""); // 1111 — raccourci de date allumé
  // 31/10 (Daniel) — position choisie sur la carte (ville de la liste + épingle déplaçable).
  const [place, setPlace] = useState<PlacePick | null>(null);
  const [target, setTarget] = useState<{ role: "sitter" | "walker"; id: string } | null>(null);
  // La langue (donc la ville proposée) peut arriver après le premier rendu : on suit la prop.
  useEffect(() => { setCityValue(city); }, [city]);
  // 31/10 — accueil : « Réserver <prénom> » (profil public, épingle) arrive avec ?for=<rôle>:<id>&city=&service= :
  // ville, service et prestataire ciblé pré-remplis (le serveur le prévient en premier).
  useEffect(() => {
    if (!cityEditable) return;
    try {
      const q = new URLSearchParams(window.location.search);
      const m = /^(sitter|walker):([a-f0-9]{24})$/i.exec(q.get("for") || "");
      if (m) setTarget({ role: m[1].toLowerCase() as "sitter" | "walker", id: m[2] });
      const c = (q.get("city") || "").trim().slice(0, 80);
      if (c) setCityValue(c);
      const sv = q.get("service") || "";
      if (sv === "garde" || sv === "journee" || sv === "promenade" || sv === "visites") setService(sv);
      else if (m && m[1].toLowerCase() === "walker") setService("promenade");
    } catch { /* adresse exotique */ }
  }, [cityEditable]);
  const [service, setService] = useState<"" | ServiceId>("");
  const [animal, setAnimal] = useState<"chien" | "chat" | "autre">("chien");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [postalCode, setPostalCode] = useState("");
  // 1011 — précisions facultatives, repliées par défaut.
  const [more, setMore] = useState(false);
  const [timeFrom, setTimeFrom] = useState("");
  const [timeTo, setTimeTo] = useState("");
  const [budget, setBudget] = useState("");
  const [noCar, setNoCar] = useState(false);
  // 639 (10/11/2026, CONTRATS §1 et §3) — dans le panneau REPLIÉ seulement (le premier écran ne bouge pas) :
  // race facultative (suggestions chien / chat) et « Je fournis la nourriture ». `food` reste `null` tant que
  // la personne n'a pas touché la case : le champ n'est alors pas envoyé (= non précisé).
  const [breed, setBreed] = useState("");
  const [food, setFood] = useState<boolean | null>(null);
  const formRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const postalRef = useRef<HTMLInputElement>(null);
  // 652 — oublis : `tried652` = la personne a appuyé sur le bouton ; les cadres rouges se calculent EN DIRECT
  // (un champ rempli perd son cadre tout seul). `focus652` = champ à amener à l'écran après le rendu (étape changée).
  const [tried652, setTried652] = useState(0); // 652 — dernière étape où le bouton a été appuyé (0 = jamais)
  const [focus652, setFocus652] = useState<{ k: Miss652; n: number } | null>(null);
  const [postalPick652, setPostalPick652] = useState<PostalPlace652 | null>(null);
  const autoCity652 = useRef("");
  const servicesRef = useRef<HTMLDivElement>(null);
  const startRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!focus652) return;
    const id = window.setTimeout(() => {
      const el: HTMLElement | null = focus652.k === "service" ? (servicesRef.current?.querySelector("button") ?? servicesRef.current)
        : focus652.k === "dates" ? startRef.current : focus652.k === "postal" ? postalRef.current : emailRef.current;
      if (!el) return;
      try { el.scrollIntoView({ behavior: "smooth", block: "center" }); } catch { /* vieux navigateur */ }
      try { el.focus({ preventScroll: true }); } catch { /* champ absent */ }
    }, 60);
    return () => window.clearTimeout(id);
  }, [focus652]);
  // 1011 — où partent ceux qui ne touchent jamais le formulaire : est-il à l'écran (sans ou après défilement),
  // le bouton d'envoi aussi, la page est-elle défilée ? Signaux passifs (« lecture_ »), une fois par page.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const how = () => (window.scrollY > 24 ? "scroll" : "direct");
    let io: IntersectionObserver | null = null;
    const waiting = new Set<Element>();
    if (typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver((entries) => {
        for (const en of entries) {
          if (!en.isIntersecting || document.visibilityState !== "visible") continue;
          once1011(`lecture_${en.target === btnRef.current ? "bouton" : "form"}_${how()}`);
          waiting.delete(en.target);
          io?.unobserve(en.target);
        }
      }, { threshold: 0.35 });
      for (const el of [formRef.current, btnRef.current]) if (el) { waiting.add(el); io.observe(el); }
    }
    // Page ouverte dans un onglet caché : on repose la question quand elle devient visible.
    const onVisible = () => {
      if (!io || document.visibilityState !== "visible") return;
      waiting.forEach((el) => { io?.unobserve(el); io?.observe(el); });
    };
    document.addEventListener("visibilitychange", onVisible);
    const onScroll = () => {
      if (window.scrollY < 160) return;
      once1011("lecture_defile");
      window.removeEventListener("scroll", onScroll);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { io?.disconnect(); window.removeEventListener("scroll", onScroll); document.removeEventListener("visibilitychange", onVisible); };
  }, []);
  const [firstName, setFirstName] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState(""); // champ piège : jamais affiché
  const [err, setErr] = useState("");
  const [suggest1711, setSuggest1711] = useState(""); // 1711 — « Tu voulais dire …@gmail.com ? »
  const [busy, setBusy] = useState(false);
  const [started, setStarted] = useState(false);
  const [touched, setTouched] = useState(false);
  const [done, setDone] = useState<{ notified?: number; existing: boolean; sessionOpened: boolean; pending?: boolean; fixed661?: { amount: number; currency: string } | null; slot663?: string; shifted663?: boolean } | null>(null);
  // 663 (FINITIONS) — refus du serveur « départ déjà passé » : la correction s'affiche sous l'heure ; `asap` = l'heure
  // « dès que possible » proposée par le serveur (son horloge fait foi), null si elle n'a pas été donnée.
  const [pastSrv663, setPastSrv663] = useState<{ asap: Date | null } | null>(null);
  // 31/10 16 h 40 (ZOE, mesuré à 375 px) : après « Publier ma demande » (bouton en bas du formulaire), la carte
  // « Ta demande est en ligne » remplaçait un bloc plus haut et finissait HORS ÉCRAN (haut à −280 px) : la personne
  // ne voyait que les badges des stores. On la ramène sous l'en-tête.
  const doneRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!done || !doneRef.current) return;
    try { doneRef.current.scrollIntoView({ block: "start", behavior: "smooth" }); } catch { /* vieux navigateur */ }
  }, [done]);

  // 27/10 (SAM) : seulement un VRAI tap (clic de confiance, page visible) — un focus() automatique
  // (robot, préchargement, remplissage auto) comptait une touche.
  function touch(e: MouseEvent) {
    if (touched || !e.nativeEvent.isTrusted || document.visibilityState !== "visible") return;
    setTouched(true);
    trackSiteEvent("cta_click", { label: "hero_form_touche" });
  }
  function pick(id: ServiceId) {
    setErr("");
    // 1111 — en 3 étapes : un tap sur un service le choisit (jamais « décoché ») et passe aux dates.
    setService((cur) => (steps ? id : cur === id ? "" : id));
    if (!started) { setStarted(true); trackSiteEvent("cta_click", { label: "hero_form_service" }); }
    if (steps) { setStep(2); once1011("hero_etape2_vue"); }
  }

  async function submit(emailOverride?: string) {
    const em = (typeof emailOverride === "string" ? emailOverride : email).trim(); // 1711 — adresse corrigée par la suggestion
    setErr("");
    // 652 — TOUS les oublis d'un coup (service, dates — OBLIGATOIRES depuis le 0611 —, code postal — OBLIGATOIRE
    // depuis le 1011 —, e-mail) : cadres rouges, défilement jusqu'au 1er, rappel au-dessus du bouton.
    const miss = missing652(em);
    if (miss.length) {
      for (const k of miss) trackSiteEvent("cta_click", { label: MISS_LABEL_652[k] });
      setTried652(3);
      if (steps) setStep(STEP_OF_652[miss[0]]);
      setFocus652({ k: miss[0], n: Date.now() });
      return;
    }
    if (!service) return; // (déjà couvert par missing652 ; garde le type du service pour l'envoi)
    if (!isWalk && endDate < startDate) { if (steps) setStep(2); setFocus652({ k: "dates", n: Date.now() }); return setErr(d620(L, "dates_order")); }
    // 663 — promenade aujourd'hui avec une heure déjà passée : rien n'est envoyé, la correction s'affiche sous l'heure.
    if (walkPast663()) { if (steps) setStep(2); setFocus652({ k: "dates", n: Date.now() }); trackSiteEvent("cta_click", { label: "hero_form_depart_passe_663" }); return; }
    trackSiteEvent("cta_click", { label: "signup_web_hero" });
    setSuggest1711("");
    setBusy(true);
    // 1711 — « e-mail d'abord » : la preuve (code tapé) est obtenue AVANT tout envoi ; rien n'est créé d'ici là.
    let emailProof = "";
    if (requestProof) {
      try {
        emailProof = await requestProof(em.toLowerCase());
      } catch (e) {
        const r = (e && typeof e === "object" ? e : {}) as ProofRefusal1711;
        setBusy(false);
        if (r.cancelled) return;
        if (r.suggestion) { setSuggest1711(r.suggestion); return; }
        return setErr(r.code === "TEST_ACCOUNT" ? t.err_test : r.code === "TOO_MANY" ? t.err_many : r.code === "EMAIL_INVALID" ? t.need_email : t.err);
      }
    }
    // 1011 — précisions : envoyées seulement si elles sont remplies (un serveur d'avant 1011 ignore ces champs).
    // 661 — un montant saisi = « Prix de la prestation » : il part avec `ownerPriceFixed: true` (rien sans montant).
    const price661 = fixedPriceFields661(budget, money1011.code);
    const extra1011 = {
      ...(HHMM_1011.test(timeFrom) ? { timeFrom } : {}),
      // 663 — une promenade a une heure de départ, pas d'heure de fin saisie à part.
      ...(!isWalk && HHMM_1011.test(timeTo) ? { timeTo } : {}),
      ...price661,
      ...(noCar ? { noCar: true } : {}),
      ...(food !== null ? { foodProvided: food } : {}),
      ...(cleanBreed639(breed) ? { breed: cleanBreed639(breed) } : {}),
    };
    try {
      const r = await publishSiteLead({
        // 652 — sans lieu choisi sur la carte, la ville et le pays sont ceux du code postal confirmé sous le champ.
        email: em, firstName: firstName.trim(), service, animal, postalCode: postalCode.trim(), city: (place ? place.city : postalPick652 ? postalPick652.city : cityValue.trim()) || city,
        country: (place && place.countryCode) || (!place && postalPick652 ? postalPick652.country : "") || country, lang,
        // 653 — le lieu retenu sous le code postal (pays choisi + ville + position) part tel quel ; le serveur le revérifie.
        ...(!place && postalPick652 && typeof postalPick652.lat === "number" && typeof postalPick652.lng === "number"
          ? { place653: { city: postalPick652.city, country: postalPick652.country, lat: postalPick652.lat, lng: postalPick652.lng, postalCode: postalCode.trim() } } : {}),
        ...(place ? { lat: place.lat, lng: place.lng } : {}),
        startDate, endDate: isWalk ? startDate : endDate, campaign, page, website,
        ...(target ? { targetProvider: target } : {}),
        ...(emailProof ? { emailProof } : codeFlow ? { codeFlow: true } : {}),
        ...extra1011,
      });
      trackSiteEvent("cta_click", { label: r.pending ? "hero_form_a_confirmer" : r.existing ? "hero_form_deja" : "hero_form_envoye" });
      // 661 — « ils postulent à ton prix » SEULEMENT si le serveur confirme le marqueur (interrupteur OWNER_PRICE_661).
      const fixed661 = r.ownerPriceFixed === true && price661.budget ? { amount: price661.budget, currency: money1011.code } : null;
      // 663 (FINITIONS) — promenade avec une heure, publiée à l'instant avec une session ouverte : on relit la demande
      // pour montrer le créneau RÉELLEMENT enregistré (le serveur a pu recaler un départ arrivé en retard).
      const sentTime663 = isWalk && HHMM_1011.test(timeFrom) ? timeFrom : "";
      const saved663 = sentTime663 && r.postId && r.sessionOpened && !r.pending ? await readSavedSlot663(r.postId, sentTime663, L) : { slot: "", shifted: false };
      if (saved663.shifted) trackSiteEvent("cta_click", { label: "hero_form_depart_recale_663" });
      if (onLead) {
        // 0811 — la page /demande affiche le champ « code reçu par e-mail » à la place des écrans ci-dessous.
        onLead({ id: r.id, email: em, pending: !!r.pending, existing: r.existing, postId: r.postId ?? null, codeSent: (r as { code?: boolean }).code === true, sessionOpened: r.sessionOpened, notified: r.notified, walk: isWalk, fixed661, sent661: price661.budget ? { amount: price661.budget, currency: money1011.code } : null,
          ...(sentTime663 ? { timeFrom663: sentTime663 } : {}), ...(saved663.slot ? { slot663: saved663.slot, shifted663: saved663.shifted } : {}),
          ...(emailProof && r.sessionOpened ? { proven: true, published: r.published === true, link: r.link, smsConsent: r.smsConsent === true, accountCreated: r.accountCreated === true } : {}) });
        return;
      }
      setDone({ notified: r.notified, existing: r.existing, sessionOpened: r.sessionOpened, pending: !!r.pending, fixed661, ...(saved663.slot ? { slot663: saved663.slot, shifted663: saved663.shifted } : {}) });
    } catch (e) {
      const code = e instanceof ApiError && e.details && typeof e.details === "object" ? String((e.details as { code?: string }).code || "") : "";
      if (emailProof && onProofFail) onProofFail(code); // 1711 — la page parente réaffiche le formulaire (la preuve reste valable 60 min)
      trackSiteEvent("cta_click", { label: `hero_form_refus_${(code || (e instanceof ApiError ? e.status : "x")).toString().toLowerCase()}` });
      if (code === "POSTAL_REQUIRED") { setFocus652({ k: "postal", n: Date.now() }); }
      // 663 (FINITIONS) — le serveur refuse un départ déjà passé (promenade « jour seul » + heure) : rien n'est publié,
      // la correction s'affiche sous l'heure (étape des dates), avec l'heure « dès que possible » qu'il propose.
      if (code === "START_IN_PAST") {
        const sug = new Date(String((e as ApiError & { details: { suggestedStart?: string } }).details.suggestedStart || ""));
        setPastSrv663({ asap: Number.isFinite(sug.getTime()) ? sug : null });
        if (steps) setStep(2);
        setFocus652({ k: "dates", n: Date.now() });
        return;
      }
      if (steps && (code === "DATES_REQUIRED" || code === "DATES_INVALID")) setStep(2); // (ZOE) le refus s'affiche là où sont les dates
      setErr(code === "TEST_ACCOUNT" ? t.err_test : code === "TOO_MANY" ? t.err_many : code === "EMAIL_INVALID" ? t.need_email : code === "POSTAL_REQUIRED" ? t.need_place
        : code === "DATES_REQUIRED" ? (isWalk ? dr(L, "walk_required") : f2(L, "dates_required")) : code === "DATES_INVALID" ? d620(L, "dates_order") : t.err);
    } finally {
      setBusy(false);
    }
  }

  const bias = country === "US" ? { lat: 40.7128, lng: -74.006 } : country === "FR" ? { lat: 48.8566, lng: 2.3522 } : (ui && BIAS_1011[country]) || null;
  // 1011 — bordures : `border-line-strong` (encre à 15 % = gris sur blanc) devient un rose chaud PLEIN quand `polish`.
  const line = polish ? "border-[#FFCFB1]" : "border-line-strong";
  const lineSoft = polish ? "border-[#FFD5BB]" : "border-line";
  const field = `mt-1 w-full rounded-xl border ${line} bg-white px-3 py-2.5 text-[15px] text-ink focus:border-owner focus:outline-none`;
  const money1011 = ui ? (CUR_1011[country] || { code: "EUR", sign: "€" }) : (country === "US" ? { code: "USD", sign: "$" } : { code: "EUR", sign: "€" });
  const svcId = SERVICES.find((s) => s.id === service)?.svc || "";
  const isWalk = service === "promenade";
  // 663 — plus de jour UTC ici : `todayLocal` (plus bas) est le jour LOCAL, utilisé pour le calendrier.
  // 652 — ce qui manque, dans l'ordre de l'écran. Recalculé à chaque rendu : un champ rempli perd son cadre rouge.
  function missing652(em: string = email.trim()): Miss652[] {
    const out: Miss652[] = [];
    if (!service) out.push("service");
    if (!startDate || (!isWalk && !endDate)) out.push("dates");
    if (postalCode.trim().length < 3) out.push("postal");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) out.push("email");
    return out;
  }
  // En 3 étapes : « Continuer » (étape 2) ne marque que les dates ; l'étape 3 n'est jamais rouge avant son bouton.
  const missNow652 = tried652 ? missing652().filter((k) => STEP_OF_652[k] <= tried652) : [];
  const bad652 = (k: Miss652) => missNow652.includes(k);
  const RED_652 = "!border-[#E22F2F] shadow-[0_0_0_1.5px_#E22F2F]";
  const missMsg652 = (k: Miss652) => bad652(k)
    ? <p className="mt-1 text-[12.5px] font-bold leading-snug" style={{ color: "#C82525" }} role="alert" data-testid={`miss-${k}-652`}>{l652(L, `miss_${k}`)}</p>
    : null;
  // Rappel au-dessus d'un bouton : seulement les oublis que ce bouton contrôle (étape 2 = les dates).
  const remind652 = (keys: Miss652[]) => {
    const ks = missNow652.filter((k) => keys.includes(k));
    return ks.length ? <p className="mt-3 text-center text-[13.5px] font-extrabold" style={{ color: "#C82525" }} data-testid="remind-652">{reminder652(L, ks)}</p> : null;
  };
  // ── 1111 — formulaire en 3 étapes (page de la pub) ──
  const show = (n: 1 | 2 | 3) => !steps || step === n;
  const S = lang === "fr"
    ? { of: "Étape {n} sur 3", back: "Retour", q1: "De quoi as-tu besoin ?", q2: "Pour quand ?", q3: "Où envoyer les réponses des gardiens ?", today: "Aujourd'hui", tomorrow: "Demain", weekend: "Ce week-end", next: "Continuer", free: "Gratuit · sans mot de passe · 1 minute" }
    : { of: "Step {n} of 3", back: "Back", q1: "What do you need?", q2: "When?", q3: "Where should sitters send their replies?", today: "Today", tomorrow: "Tomorrow", weekend: "This weekend", next: "Continue", free: "Free · no password · 1 minute" };
  // (ZOE) raccourcis : le jour LOCAL de la personne (le soir à New York, le jour UTC est déjà demain).
  const todayLocal = localDay663(new Date());
  // 663 — promenade : départ aujourd'hui à une heure déjà passée (à la minute près, heure du navigateur).
  function walkPast663(): boolean {
    if (!isWalk || startDate !== localDay663(new Date()) || !HHMM_1011.test(timeFrom)) return false;
    const n = new Date();
    return timeFrom <= `${String(n.getHours()).padStart(2, "0")}:${String(n.getMinutes()).padStart(2, "0")}`;
  }
  const walkPastNow663 = walkPast663() || (isWalk && !!pastSrv663);
  const asap663 = pastSrv663?.asap && pastSrv663.asap.getTime() > Date.now() ? pastSrv663.asap : asapStart663(new Date());
  // « Demain, dimanche 13 décembre · 10 h 30 » (+ le prix s'il est saisi), au-dessus du bouton.
  const walkDay663 = isWalk ? parseDay663(startDate) : null;
  const walkRecap663 = walkDay663 && HHMM_1011.test(timeFrom) && !walkPastNow663
    ? [slotNoBreak663(slotText663({ start: new Date(walkDay663.getFullYear(), walkDay663.getMonth(), walkDay663.getDate(), Number(timeFrom.slice(0, 2)), Number(timeFrom.slice(3, 5))), now: new Date(), lang: L })),
      fixedPriceFields661(budget, money1011.code).budget ? money661(fixedPriceFields661(budget, money1011.code).budget as number, money1011.code, L) : ""].filter(Boolean).join(" · ")
    : "";
  const dayPlus = (n: number) => { const d = new Date(`${todayLocal}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const weekend = (): [string, string] => { const wd = new Date(`${todayLocal}T12:00:00Z`).getUTCDay(); if (wd === 0) return [todayLocal, todayLocal]; const sat = dayPlus(6 - wd); return [sat, wd === 6 ? dayPlus(1) : dayPlus(7 - wd)]; };
  function quick(a: string, b: string, label: string) {
    setErr("");
    setQuickOn(label);
    once1011("hero_form_dates");
    trackSiteEvent("cta_click", { label: `hero_date_${label}` });
    setStartDate(a);
    setEndDate(isWalk ? a : b);
  }
  function nextFromDates() {
    setErr("");
    if (!startDate || (!isWalk && !endDate)) { trackSiteEvent("cta_click", { label: "hero_form_sans_dates" }); setTried652((v) => Math.max(v, 2)); setFocus652({ k: "dates", n: Date.now() }); return; }
    if (!isWalk && endDate < startDate) { setFocus652({ k: "dates", n: Date.now() }); return setErr(d620(L, "dates_order")); }
    if (walkPast663() || pastSrv663) { setFocus652({ k: "dates", n: Date.now() }); return; } // 663 — heure déjà passée (ou refusée par le serveur) : correction sous le champ
    setStep(3);
    once1011("hero_etape3_vue");
  }
  const chip = (on: boolean) => `min-h-[44px] rounded-full border px-4 text-[14px] font-bold ${on ? "border-owner bg-owner text-white" : `${lineSoft} bg-white text-ink`}`;

  if (done && done.pending) {
    // 31/10 (BOB, sécurité) — un compte existe déjà avec cet e-mail : la demande est gardée en brouillon et
    // ne sera publiée (gardiens prévenus) qu'au clic sur le lien reçu dans la boîte.
    return (
      <div ref={doneRef} className="mt-3 scroll-mt-24 rounded-3xl bg-white p-5 text-center md:mx-auto md:max-w-md" style={{ boxShadow: "0 0 0 2px #CF3A0B, 0 14px 30px -18px rgba(33,7,2,.5)" }} data-testid="hero-pending" data-hero-pending-3110="">
        <p className="text-[22px] font-extrabold leading-tight" style={{ color: "#A82E06" }}>{t.pending_title}</p>
        <p className="mt-2 text-[15px] font-semibold leading-snug text-ink">{done.existing ? t.pending_body : t.pending_body_new}</p>
        <p className="mt-3 text-[13px] leading-snug" style={{ color: "#6A3825" }}>{t.pending_note}</p>
      </div>
    );
  }
  if (done) {
    return (
      <div ref={doneRef} className="mt-3 scroll-mt-24 rounded-3xl bg-white p-5 text-center md:mx-auto md:max-w-md" style={{ boxShadow: "0 0 0 2px #077A38, 0 14px 30px -18px rgba(33,7,2,.5)" }} data-testid="hero-done" data-hero-done-3110="">
        <p className="text-[22px] font-extrabold leading-tight" style={{ color: "#077A38" }}>✓ {t.done_title}</p>
        <p className="mt-2 text-[15px] font-semibold leading-snug text-ink">{done.existing ? t.done_existing : (notified652(L, done.notified, isWalk) ?? t.done_notified(done.notified ?? 0))}</p>
        {/* 663 (FINITIONS) — le créneau réellement enregistré (relu après la publication) ; recalé par le serveur : on le dit. */}
        {done.slot663 && <p className="mx-auto mt-2 inline-block rounded-[14px] bg-owner-light px-3 py-2 text-[14px] font-extrabold leading-snug text-owner-dark" data-testid="hero-done-slot-663">{done.slot663}</p>}
        {done.slot663 && done.shifted663 && <p className="mt-1 text-[12.5px] font-semibold leading-snug" style={{ color: "#6A3825" }} data-testid="hero-done-shifted-663">{s663(L, "slot_shifted")}</p>}
        <p className="mt-2 text-[14px] leading-snug text-ink" data-testid={done.fixed661 ? "hero-done-fixed-661" : undefined}>{done.fixed661 ? x661(L, "done_fixed").replace("{price}", money661(done.fixed661.amount, done.fixed661.currency, L)) : t.done_body}</p>
        {done.sessionOpened ? (
          <>
            <Link href="/posts" className={`mt-4 inline-block ${polish ? "rounded-[18px]" : "rounded-full"} bg-owner px-6 py-3.5 text-[16px] font-extrabold text-white shadow-card`} onClick={() => trackSiteEvent("cta_click", { label: "hero_form_voir" })}>
              {t.done_link} →
            </Link>
            <p className="mt-3 text-xs text-ink-muted">{t.done_mail}</p>
          </>
        ) : (
          // 31/10 16 h 40 (ZOE) — compte déjà existant : pas de session ouverte ici (une adresse e-mail seule ne prouve
          // rien) ; la personne passe par le lien de l'e-mail ou par la connexion.
          <>
            <p className="mt-3 text-[13px] leading-snug text-ink" data-hero-done-email="">{t.done_by_email}</p>
            <Link href="/login?redirect=%2Fposts" className={`mt-4 inline-block ${polish ? "rounded-[18px]" : "rounded-full"} border-2 border-owner px-6 py-3 text-[15px] font-extrabold text-owner`} onClick={() => trackSiteEvent("cta_click", { label: "hero_form_login" })}>
              {t.done_login} →
            </Link>
          </>
        )}
      </div>
    );
  }

  // 31/10 (Daniel) — « juste derrière le formulaire, le fond d'écran soit lisse » : carte 100 % opaque (crème #FFF7EF,
  // plus aucune patte qui transparaît), marge lisse unie de 20 px (28 px dès md) qui masque le motif autour, halo doux
  // qui fond dans le dégradé, puis ombre portée. Le dégradé + pattes reste sur le reste du héros.
  // 31/10 soir (Daniel, via BOB) — « un cadre noir autour du formulaire » : 2 px #210702 posé en PREMIÈRE ombre (au bord
  // de la carte, par-dessus la marge crème) ; aucune incidence sur la mise en page, donc rien ne peut déborder. Les états
  // « vérifie ta boîte mail » / « en ligne » sont d'autres blocs avec leur propre cadre (orange / vert) : jamais deux cadres.
  return (
    <div id="publier" className="mt-7 scroll-mt-20 rounded-3xl bg-[#FFF5EB] p-4 shadow-[0_0_0_2px_#210702,0_0_0_20px_#FFF2E8,0_0_36px_32px_rgba(255,242,232,0.95),0_32px_56px_-24px_rgba(33,7,2,0.32)] md:mx-auto md:mt-10 md:max-w-md md:shadow-[0_0_0_2px_#210702,0_0_0_28px_#FFF2E8,0_0_44px_40px_rgba(255,242,232,0.95),0_32px_56px_-24px_rgba(33,7,2,0.32)]" data-hero-card-lisse-3110="" data-testid="hero-form" data-hero-form-3110={lang} data-hero-1011="" data-hero-ui-1011={L} ref={formRef} onClickCapture={touch}>
      {steps && (
        <div className="mb-2" data-testid="hero-steps-1111" data-step={step}>
          <div className="flex items-center justify-between text-[12px] font-bold text-ink">
            {step > 1
              ? <button type="button" onClick={() => { setErr(""); setStep((step - 1) as 1 | 2); }} className="min-h-[36px] pr-3 text-owner-dark underline decoration-1 underline-offset-2" data-testid="hero-step-back">← {S.back}</button>
              : <span />}
            <span>{S.of.replace("{n}", String(step))}</span>
          </div>
          <div className="mt-1 flex gap-1.5" aria-hidden>
            {[1, 2, 3].map((n) => <span key={n} className="h-1.5 flex-1 rounded-full" style={{ background: n <= step ? "#CF3A0B" : "#FFD5BB" }} />)}
          </div>
          <p className="mt-3 text-[19px] font-extrabold leading-tight text-ink">{step === 1 ? S.q1 : step === 2 ? S.q2 : S.q3}</p>
        </div>
      )}
      {show(1) && <p className={steps ? "text-[13.5px] font-semibold leading-snug text-ink" : "text-[15px] font-semibold leading-snug text-ink md:text-base"}>{lead}</p>}
      {target && <p className="mt-1.5 rounded-xl bg-white px-3 py-1.5 text-[12px] font-bold" style={{ color: "#1B50CC" }} data-hero-target={target.role}>{t.target_note}</p>}

      {/* 1011 — 4 services en 2 × 2 (icône à gauche : deux rangées basses, le bouton reste dans le premier écran). */}
      <div ref={servicesRef} className={show(1) ? `mt-3 grid ${steps ? "grid-cols-1 gap-2.5" : "grid-cols-2 gap-2"} ${bad652("service") ? "rounded-2xl p-1 shadow-[0_0_0_2px_#E22F2F]" : ""}` : "hidden"} role="group" aria-label={ui?.serviceAria || "Service"} data-testid="hero-services-1011">
        {SERVICES.map((s) => (
          <button key={s.id} type="button" onClick={() => pick(s.id)} aria-pressed={service === s.id} data-svc={s.id}
            className={`flex ${steps ? "min-h-[58px] gap-3 px-4 py-2" : "min-h-[44px] gap-1 px-1.5 py-1"} items-center rounded-2xl border text-left transition ${service === s.id ? "border-owner bg-owner text-white shadow-card" : `${lineSoft} bg-white text-ink`}`}>
            <AppIcon name={s.icon as AppIconName} size={steps ? 26 : 19} color={service === s.id ? "#fff" : "#C73210"} />
            <span className="min-w-0">
              <span className={`block font-bold leading-tight ${steps ? "text-[16px]" : "text-[12.5px]"}`}>{ui?.services?.[s.id]?.label || s[lang]}</span>
              {s.sub && <span className={`block font-semibold leading-tight ${steps ? "text-[12.5px]" : "text-[10.5px]"}`} style={{ color: service === s.id ? "#FFFFFF" : "#6A3825" }}>{ui?.services?.[s.id]?.sub || s.sub[lang]}</span>}
            </span>
          </button>
        ))}
      </div>
      {show(1) && missMsg652("service")}
      {steps && show(1) && <p className="mt-3 text-center text-[12.5px] font-bold text-ink" data-testid="hero-step1-free">{S.free}</p>}

      <div className={show(2) ? "" : "hidden"}>
      {steps && (
        <div className="mt-1 flex flex-wrap gap-2" role="group" aria-label={S.q2} data-testid="hero-quick-dates-1111">
          <button type="button" className={chip(quickOn === "aujourdhui" && startDate === todayLocal)} onClick={() => quick(todayLocal, todayLocal, "aujourdhui")}>{S.today}</button>
          <button type="button" className={chip(quickOn === "demain" && startDate === dayPlus(1))} onClick={() => quick(dayPlus(1), dayPlus(1), "demain")}>{S.tomorrow}</button>
          <button type="button" className={chip(quickOn === "weekend" && startDate === weekend()[0])} onClick={() => quick(weekend()[0], weekend()[1], "weekend")}>{S.weekend}</button>
        </div>
      )}
      {isWalk ? (
        <div className="mt-3 grid grid-cols-2 gap-2" data-testid="hero-dates-walk-0611">
          <label className="block text-xs font-semibold text-ink">{c2610(L, "date_label")} *
            <input ref={startRef} type="date" required min={todayLocal} value={startDate} onChange={(e) => { once1011("hero_form_dates"); setPastSrv663(null); setStartDate(e.target.value); setEndDate(e.target.value); }} className={`${field} ${bad652("dates") ? RED_652 : ""}`} data-testid="hero-start" />
          </label>
          {/* 663 — l'heure de départ, à côté du jour (même champ que « Préciser » : `timeFrom`, heure du lieu). */}
          <label className="block text-xs font-semibold text-ink">{w663(L, "form663_start")}
            <input type="time" step={300} value={timeFrom} onChange={(e) => { setErr(""); setPastSrv663(null); setTimeFrom(e.target.value); }} className={`${field} ${walkPastNow663 ? RED_652 : ""}`} data-testid="hero-walk-time-663" />
          </label>
          {walkPastNow663 && (
            <div className="col-span-2 rounded-xl bg-white p-2.5" style={{ boxShadow: "inset 0 0 0 1.5px #E22F2F" }} role="alert" data-testid="hero-walk-past-663">
              <p className="text-[13px] font-extrabold leading-snug" style={{ color: "#C82525" }}>{w663(L, "form663_past_title")}</p>
              <p className="text-[12px] font-semibold leading-snug" style={{ color: "#6A3825" }}>{w663(L, "form663_past_body")}</p>
              <button type="button" className="mt-1.5 min-h-[40px] rounded-full bg-owner px-4 text-[13px] font-extrabold text-white" data-testid="hero-walk-asap-663"
                onClick={() => { const a = asap663; const d = localDay663(a); setPastSrv663(null); setStartDate(d); setEndDate(d); setTimeFrom(`${String(a.getHours()).padStart(2, "0")}:${String(a.getMinutes()).padStart(2, "0")}`); setErr(""); }}>
                {w663(L, "form663_past_asap", { time: clockOf663(asap663, L) })}
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-2" data-testid="hero-dates-0611">
          <label className="block text-xs font-semibold text-ink">{t.from} *
            <input ref={startRef} type="date" required min={todayLocal} value={startDate} onChange={(e) => { once1011("hero_form_dates"); const v = e.target.value; setStartDate(v); if (v && (!endDate || endDate < v)) setEndDate(v); }} className={`${field} ${bad652("dates") && !startDate ? RED_652 : ""}`} data-testid="hero-start" />
          </label>
          <label className="block text-xs font-semibold text-ink">{t.to} *
            <input type="date" required min={startDate || todayLocal} value={endDate} onChange={(e) => { once1011("hero_form_dates"); setEndDate(e.target.value); }} className={`${field} ${bad652("dates") && !endDate ? RED_652 : ""}`} data-testid="hero-end" />
          </label>
        </div>
      )}
      {/* 0611 (NEO, texte dicté par Daniel) — pourquoi les dates sont obligatoires. */}
      {missMsg652("dates")}
      <p className="mt-1 text-[11px] font-semibold text-ink" data-testid="hero-dates-hint-0611">{dr(L, "hint")}</p>
      </div>

      {/* 661 — un prix de la prestation saisi remplace l'estimation « tarif de chaque candidat » (elle le contredirait). */}
      {svcId && (!steps || step >= 2) && !fixedPriceFields661(budget, money1011.code).ownerPriceFixed && (
        <div className="mt-3">
          <EstimateLine620 lang={L} service={svcId} dateMode={startDate && (isWalk || endDate) ? "exact" : "tbd"} startDate={startDate} endDate={isWalk ? startDate : endDate}
            visitsPerDay={1} venue={svcId === "house_sitting" ? "owners_home" : null} currency={money1011.code} location={{ city: place ? place.city : (cityEditable ? cityValue : city), ...(place ? { lat: place.lat, lng: place.lng } : {}), ...(postalCode.trim().length >= 3 ? { postalCode: postalCode.trim() } : {}) }} />
        </div>
      )}

      {/* Ville (liste + carte) et code postal sur une rangée, prénom et e-mail sur la suivante : le bouton reste
          dans le premier écran à 375 px même avec le champ Ville en plus. */}
      <div className={show(3) ? "" : "hidden"}>
      <div className="mt-3 grid grid-cols-[1.4fr_1fr] gap-2">
        <PlacePicker3110 lang={lang} value={cityValue} onChange={setCityValue} pick={place} setPick={(p) => { setPlace(p); trackSiteEvent("cta_click", { label: p ? "hero_form_carte" : "hero_form_carte_off" }); }} inputClass={field} bias={bias} txt={ui?.place} searchLang={L} />
        <label className="block text-xs font-semibold text-ink">{t.postal} *
          <input ref={postalRef} required aria-required="true" aria-invalid={bad652("postal") || undefined} value={postalCode} onChange={(e) => { once1011("hero_form_postal"); setErr(""); setPostalCode(e.target.value); }} inputMode="numeric" autoComplete="postal-code" maxLength={12} className={`${field} ${bad652("postal") ? RED_652 : ""}`} data-testid="hero-postal" />
        </label>
      </div>
      {missMsg652("postal")}
      {/* 652 — la ville du code postal, dès que le code est complet (route /geo/postal ; absente = rien ne change). */}
      <PostalCity652 code={postalCode} country={(place && place.countryCode) || country} lang={L} compact
        onPick={(p) => {
          setPostalPick652(p);
          // ZOE 02/12 — la ville remplie par un code n'est pas gardée quand ce code est remplacé par un code sans ville
          // retenue (inconnu, plusieurs villes, autre pays) : retour à la ville de la page, comme avant le 652.
          if (p && !place) { autoCity652.current = p.city; setCityValue(p.city); }
          else if (!p && autoCity652.current) { const was = autoCity652.current; autoCity652.current = ""; setCityValue((v) => (v === was ? city : v)); }
        }}
        onRetype={() => { try { postalRef.current?.focus(); postalRef.current?.select(); } catch { /* champ absent */ } }} />
      {/* 1011 — le refus « code postal » s'affiche sous le champ (avec la carte dépliée, le bas du formulaire sort de l'écran). */}
      {err && err === t.need_place && <p className="mt-1 text-xs font-semibold text-owner-dark" role="alert" data-testid="hero-postal-err">{err}</p>}
      <PlaceMapConfirm3110 lang={lang} pick={place} setPick={(p) => setPlace(p)} txt={ui?.place} />
      <div className="mt-2 grid grid-cols-[1fr_1.4fr] gap-2">
        <label className="block text-xs font-semibold text-ink">{t.first}
          <input value={firstName} onChange={(e) => setFirstName(e.target.value)} autoComplete="given-name" maxLength={60} className={field} data-testid="hero-first" />
        </label>
        <label className="block text-xs font-semibold text-ink">{t.email}
          <input ref={emailRef} type="email" aria-invalid={bad652("email") || undefined} value={email} onChange={(e) => { once1011("hero_form_email"); setSuggest1711(""); setEmail(e.target.value); }} autoComplete="email" inputMode="email" maxLength={120} className={`${field} ${bad652("email") ? RED_652 : ""}`} data-testid="hero-email"
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void submit(); } }} />
        </label>
      </div>
      {missMsg652("email")}
      <div className="mt-2 flex items-center gap-2" role="group" aria-label={t.animal}>
        <span className="text-xs font-semibold text-ink">{t.animal}</span>
        {ANIMALS.map((a) => (
          <button key={a.id} type="button" onClick={() => setAnimal(a.id)} aria-pressed={animal === a.id}
            className={`min-h-[36px] ${polish ? "rounded-[12px]" : "rounded-full"} border px-3 text-[12px] font-bold ${animal === a.id ? "border-owner bg-owner text-white" : `${lineSoft} bg-white text-ink`}`}>
            {ui?.animals?.[a.id] || a[lang]}
          </button>
        ))}
      </div>
      {/* 1011 — précisions facultatives, repliées : horaires, budget, sans voiture. */}
      <button type="button" onClick={() => { if (!more) once1011("hero_form_preciser"); setMore((v) => !v); }} aria-expanded={more} aria-controls="hero-more-1011" data-testid="hero-more-toggle"
        className="mt-2 flex min-h-[36px] w-full items-center gap-1.5 text-left text-[13px] font-bold text-owner-dark">
        <span aria-hidden className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white text-[14px] leading-none" style={{ boxShadow: "0 0 0 1.5px #CF3A0B" }}>{more ? "−" : "+"}</span>
        <span className="underline decoration-1 underline-offset-2">{x661(L, "more")}</span>
      </button>
      {more && (
        <div id="hero-more-1011" className="mt-1 rounded-2xl bg-white p-3" style={{ boxShadow: "0 0 0 1px #FFD5BB" }} data-testid="hero-more">
          <div className={isWalk ? "hidden" : "grid grid-cols-2 gap-2"}>
            <label className="block text-xs font-semibold text-ink">{t.time_from}
              <input type="time" step={900} value={timeFrom} onChange={(e) => setTimeFrom(e.target.value)} className={field} data-testid="hero-time-from" />
            </label>
            <label className="block text-xs font-semibold text-ink">{t.time_to}
              <input type="time" step={900} value={timeTo} onChange={(e) => setTimeTo(e.target.value)} className={field} data-testid="hero-time-to" />
            </label>
          </div>
          <div className="mt-2 grid grid-cols-2 items-end gap-2">
            {/* 661 — « Prix de la prestation » (ce que touche le prestataire), facultatif ; récapitulatif juste dessous. */}
            <label className="block text-xs font-semibold text-ink">{x661(L, "title")} <span style={{ color: "#6A3825" }}>({t.optional})</span>
              <span className="relative block">
                <input type="text" inputMode="decimal" maxLength={8} value={budget} onChange={(e) => setBudget(e.target.value.replace(/[^0-9.,]/g, ""))} placeholder={x661(L, "hint")} className={`${field} pr-9`} data-testid="hero-budget" />
                <span aria-hidden className="pointer-events-none absolute inset-y-0 right-3 mt-1 flex items-center text-sm font-extrabold" style={{ color: "#CF3A0B" }}>{money1011.sign}</span>
              </span>
            </label>
            {/* 639 (CONTRATS §3) — race FACULTATIVE, saisie libre, suggestions selon l'animal choisi. */}
            <label className="block text-xs font-semibold text-ink">{k1011(L, "f639_breed")}
              <input type="text" maxLength={BREED_MAX_639} value={breed} onChange={(e) => setBreed(e.target.value)} autoComplete="off"
                list={breedSuggestions639(animal, L).length ? "hero-breeds-639" : undefined} className={field} data-testid="hero-breed" />
              {breedSuggestions639(animal, L).length > 0 && (
                <datalist id="hero-breeds-639">
                  {breedSuggestions639(animal, L).map((b) => <option key={b} value={b} />)}
                </datalist>
              )}
            </label>
          </div>
          {/* 661 — ce que représente ce prix + « Prix de la prestation · Frais de service · Total à payer » dès la saisie. */}
          <p className="mt-1 text-[12px] leading-snug" style={{ color: "#6A3825" }} data-testid="hero-price-sub-661">{x661(L, "sub")}</p>
          <OwnerPriceSummary661 raw={budget} currency={money1011.code} lang={L} />
          {/* 639 (CONTRATS §2) — « Infos pratiques » : nourriture + voiture, côte à côte (une seule ligne repliée de plus). */}
          <div className="mt-2 grid grid-cols-2 gap-2" data-testid="hero-pratique-639">
            <label className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border ${line} bg-white px-2.5 py-1.5 text-[12.5px] font-bold leading-tight text-ink`}>
              <input type="checkbox" checked={food === true} onChange={(e) => setFood(e.target.checked)} className="h-4 w-4 shrink-0 accent-[#CF3A0B]" data-testid="hero-food" />
              {k1011(L, "f639_food")}
            </label>
            <label className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border ${line} bg-white px-2.5 py-1.5 text-[12.5px] font-bold leading-tight text-ink`}>
              <input type="checkbox" checked={noCar} onChange={(e) => setNoCar(e.target.checked)} className="h-4 w-4 shrink-0 accent-[#CF3A0B]" data-testid="hero-nocar" />
              {t.no_car}
            </label>
          </div>
        </div>
      )}
      </div>
      {/* Champ piège anti-robot : invisible, jamais rempli par une personne. */}
      <div aria-hidden className="absolute h-0 w-0 overflow-hidden opacity-0" style={{ position: "absolute", left: -9999 }}>
        <label>Website<input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} name="website" /></label>
      </div>

      {err && err !== t.need_place && <p className="mt-2 text-center text-sm font-semibold text-owner-dark" role="alert">{err}</p>}
      {/* 1711 — faute de frappe du domaine (gmail.con…) : rien n'a été envoyé, un appui corrige l'adresse. */}
      {suggest1711 && (
        <div className="mt-2 rounded-xl border border-owner bg-owner-light p-3 text-center" role="alert" data-testid="hero-suggestion-1711">
          <p className="break-words text-sm font-semibold text-owner-dark">{ef(L, "suggest_tu", { email: suggest1711 })}</p>
          <button type="button" onClick={() => { const fixed = suggest1711; setEmail(fixed); setSuggest1711(""); setErr(""); void submit(fixed); }}
            className="mt-2 min-h-[40px] rounded-full bg-owner px-5 py-2 text-sm font-extrabold text-white" data-testid="hero-suggestion-use-1711">
            {ef(L, "suggest_use")}
          </button>
        </div>
      )}

      {steps && step === 2 && remind652(["dates"])}
      {steps && step === 2 && (
        <button type="button" onClick={nextFromDates} data-testid="hero-step-next"
          className={`mt-3 block w-full ${polish ? "rounded-[18px]" : "rounded-full"} bg-owner px-6 py-4 text-center text-lg font-extrabold text-white shadow-card`}>
          {S.next}
        </button>
      )}
      <div className={show(3) ? "" : "hidden"}>
      {remind652(["service", "dates", "postal", "email"])}
      {walkRecap663 && <p className="mt-3 rounded-[14px] bg-owner-light px-3 py-2 text-center text-[13px] font-extrabold leading-snug text-owner-dark" data-testid="hero-walk-recap-663">{walkRecap663}</p>}
      <button id="hero-publier" ref={btnRef} type="button" onClick={() => void submit()} disabled={busy} data-testid="hero-continuer"
        className={`mt-3 block w-full ${polish ? "rounded-[18px]" : "rounded-full"} bg-owner px-6 py-4 text-center text-lg font-extrabold text-white shadow-card disabled:opacity-70`}
        style={polish ? { backgroundImage: "#C73210" } : undefined}>
        {busy ? t.busy : t.cta}
      </button>
      <p className="mt-2 text-center text-xs text-ink-muted">{note}</p>
      <p className="mt-1 text-center text-[11px] text-ink-muted">{t.terms} <Link href={lang === "fr" ? "/cgu" : "/terms"} className="underline">{t.terms_link}</Link>{ui?.termsAfter ?? "."}</p>
      </div>
    </div>
  );
}

export default ParisHeroForm;
