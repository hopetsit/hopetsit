"use client";

// 31/10/2026 — LEO (ordre de Daniel « grosse refonte, paiement plus simple », relayé par BOB).
// Mesure de BOB : 37 propriétaires sur 39 n'ont pas l'app ; ceux qui reviennent arrivent par le
// lien de l'e-mail ou du SMS, regardent, et repartent sans jamais atteindre /pay.
// → UNE SEULE PAGE (/application/<id>), mobile d'abord :
//   · la demande du propriétaire et ses candidats triés « le plus proche de chez toi » puis prix ;
//   · photo + prénom + « Identité vérifiée » + distance + note + PRIX TOTAL ;
//   · UN bouton « Choisir <prénom> et payer · prix » → le serveur accepte (POST /applications/:id/
//     respond) et renvoie l'intention Airwallex → l'encart carte Airwallex (Drop-in) se monte ICI,
//     sans tableau de bord ni autre page ; si l'encart ne vient pas (réseau, SDK), bouton de
//     repli vers /pay (même paiement, page sécurisée) ;
//   · « dates à prévoir » : l'éditeur de dates est sur la même page, pré-rempli ;
//   · garanties vraies au moment de payer (72 h, séquestre, messagerie).
// Repères : cand_vus, cand_encart, cand_choix_ok, cand_payer, cand_paye_ok (+ cand_payer_echec).
// Zéro gris : encres brunes de la charte (#210702, #6A3825), orange #CF3A0B.
// Tous les hooks sont en tête, AVANT tout retour conditionnel (piège du 20/09).
// 05/11/2026 (LEO, plan B1 de BOB — ordre de Daniel « je veux réussir mes transactions ») : mesure sur 14 j =
// 15 propriétaires ont ouvert leurs candidats, 0 ont payé ; on demandait 240 à 900 € sans jamais avoir pu parler
// au gardien. → sur CHAQUE carte, AVANT de payer, « Poser une question à <prénom> » : 3 questions prêtes + champ
// libre, envoi = conversation créée ou retrouvée (POST /conversations/start, même route que l'app, gratuite en
// phase de lancement) + message (POST /conversations/:id/messages → push + e-mail différé au prestataire, comme
// tout message) ; le propriétaire voit « Question envoyée · la réponse arrive par e-mail » + « Voir la
// conversation ». Aucune page à part, aucun mot de passe (session ouverte par le lien de l'e-mail).
// Repères : cand_question_ouvrir, cand_question_envoyer, cand_question_ok, cand_question_echec, cand_question_conv.
// 22/11/2026 — « Proposer mon prix » (mesure : 55 propriétaires voient leurs candidats en 30 j, 2 cliquent « Choisir et
// payer », 0 paie ; deux étaient d'accord avec le gardien sur un prix plus bas, que rien ne permettait d'enregistrer).
// Sous chaque candidat en attente dont le total est connu, un lien discret « Proposer mon prix » → un champ montant
// (total payé, frais compris, devise de la candidature) + « Envoyer ma proposition » (POST /applications/:id/price-offer).
// Le gardien accepte ou refuse par e-mail ; accepté, le serveur renvoie le nouveau `pricing` : le total et le bouton
// « Choisir <prénom> et payer » prennent le nouveau prix sans rien calculer ici. Le lien n'apparaît que si le serveur
// l'autorise (`priceOffer2211View.canOffer` ; PRICE_OFFER_2211=off le masque).
// Repères : cand_prix_ouvrir, cand_prix_envoyer, cand_prix_ok, cand_prix_echec.
// 12/12/2026 (663, G7 du contrôle de ZOE — décision de BOB d'après le cahier de Daniel : « La base reste le prix
// publié par le propriétaire… 6 € → 8 € ») : le champ demande le prix POUR LE PRESTATAIRE, comme « Ton prix » à la
// publication. Taper 8 → « Prix de la prestation 8,00 € · Frais de service 1,60 € · Total que tu paies 9,60 € » ; le
// site envoie le TOTAL (9,60) : le serveur ne change pas (lib/offerErr0512 : offerTotalFromBase663). Bornes du
// serveur (des totaux) affichées converties en prix de prestation. Serveur d'avant le 663 : saisie du total, comme avant.
// 22/11/2026 (lot A, même mesure : 13 ouvrent un profil, 6 posent une question, 0 paie) — site seul :
//   · « Lui parler avant de réserver » : nouveau libellé du bouton de question ; un message prêt de plus, en tête
//     (« Pouvons-nous nous parler 10 minutes avant que je réserve ? ») ; un toucher remplit le champ, modifiable
//     avant l'envoi. Repère : cand_parler_pret ;
//   · ordre « confiance d'abord » : photo, puis identité vérifiée, puis du plus proche au plus loin (lib/cand3110) ;
//   · promenade / visite à domicile : les candidats à plus de 10 km passent après les autres, sous l'intertitre
//     « Plus loin de chez toi ». Aucun candidat n'est masqué.
// 22/11/2026 (lot B) — « Réserver <prénom>, payer plus tard » : sous le bouton principal (inchangé), un bouton plus
// discret → texte de confirmation sur place (« <prénom> sera prévenu(e). Tu as 48 h pour payer… Rien n'est débité
// maintenant. ») + « Confirmer la réservation » → POST /applications/:id/respond { action:'accept', payLater:true }
// (aucune intention de paiement). La carte passe à « Réservé jusqu'au <date heure> · Payer maintenant » (même
// parcours de paiement qu'une candidature déjà acceptée, via `linkedBooking`) + « Lui écrire ». Le bouton n'apparaît
// que si le serveur l'autorise (`payLater2211View.canReserve` ; PAY_LATER_2211=off le masque).
// Repères : cand_reserver_plus_tard, cand_reserver_ok, cand_reserver_echec.
// 04/12/2026 (analyse des paiements du 04/12) :
//   · A1 — 403 EMAIL_NOT_VERIFIED au moment de payer (Réessayer, « Payer maintenant », candidat déjà choisi) : l'encart
//     « Confirme ton e-mail pour payer » (EmailVerifyBox0412) s'ouvre dans le panneau, puis le paiement reprend seul ;
//   · A3 — chaque refus du serveur a sa phrase (prix à confirmer, tarif à venir, déjà payé, réservation libérée…),
//     jamais le texte anglais brut ni « Network error » ; réservation libérée ou déjà payée → la liste est rechargée ;
//   · A4 — session d'un gardien / promeneur sur cette page : encart « reçois ton lien par e-mail » au lieu de /posts ;
//   · bouton grisé : la raison est écrite sous le bouton ; le panneau de paiement a un lien « Fermer » ;
//   · A6 — le pays (déduit de la devise) part aussi vers la page de repli /pay ;
//   · Purchase du pixel Meta : montant, devise et id de réservation transmis.

import { petsOf0612 } from "@/components/Pet0612";
import { pt0612 } from "@/lib/i18n/pet0612";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "@/components/SiteLink";
import { useT } from "@/lib/i18n/LanguageProvider";
import { AppIcon } from "@/components/AppIcon";
import { SignatureButton } from "@/components/SignatureButton";
import { PostDatesEditor620, DatesNotes667, PriceMoves667, datesNotes667 } from "@/components/PostDatesEditor620";
import { postDays667, totalBefore667, type PriceMove667 } from "@/lib/datesPreview667";
import { u667 } from "@/lib/i18n/us667";
import { ds667 } from "@/lib/i18n/design667";
import BackLink from "@/components/BackLink";
import { PayWait667 } from "@/components/PayWait667";
import { pay667 } from "@/lib/i18n/pay667";
import { payIntentOf667, payRefusal667, whileBusy667, type DatesResult667 } from "@/lib/payState667";
import { Rex667, Skeleton667 } from "@/components/Kit667";
import { Tenu677 } from "@/components/Tenu677";
import { service677 } from "@/lib/care677";
import { billedLabel667, d620, qtyLabel620, unitShort620 } from "@/lib/i18n/dates620";
import { exactTimes667, dateModeOf620 } from "@/lib/services620";
import { c3110 } from "@/lib/i18n/cand3110";
import { markCandidatesViewed } from "@/lib/candidatesView2610";
// 21/12 (LEO, contrat BOB « Qu'est-ce qui vous retient ? ») — carte en tête des candidats, montrée si le serveur le demande.
import { HesitationCard2112 } from "@/components/HesitationCard2112";
// 27/12 (LEO pour SAM, Daniel : « Oui, sur le site ») — le dernier message du candidat sur sa carte + « Répondre » sur place.
import { CandMessage2712 } from "@/components/CandMessage2712";
import { providerMessageOf2712, sendToProvider2712 } from "@/lib/candMsg2712";
import { MagicLinkBox0611 } from "@/components/MagicLinkBox0611";
import { trackSiteEvent } from "@/components/SiteAnalytics";
import {
  offerErrPlan0512, offerBounds661, offerLocalCheck661, type OfferErrAct0512,
  // 663 (G7) — « Propose ton prix » : on tape le prix POUR LE PRESTATAIRE (même base qu'à la publication).
  baseAtMost663, offerBaseOf663, offerBoundsBase663, offerInBase663, offerRate663, offerSplit663, offerTotalFromBase663, parseOffer663,
} from "@/lib/offerErr0512";
// 663 — limite de candidature donnée par le serveur (250 km par défaut) et refus « trop loin » expliqué.
import { applyMaxKm663, s663, tooFarOwner663 } from "@/lib/i18n/site663";
import { hourSlot663, w663, whenText663 } from "@/lib/slot663";
import { SlotRecap663 } from "@/components/WalkWhen663";
import { CandidatesMapBox0512 } from "@/components/CandidatesMapBox0512";
import { FavHeart0512, PresentationVideo0512, VideoBadge0512, VideoDot0512 } from "@/components/V655";
import { loadFavs0512, useFavs0512 } from "@/lib/favStore0512";
import { v655 } from "@/lib/i18n/v655";
import type { CandPin0512 } from "@/components/CandidatesMap0512";
import { k1011 } from "@/lib/i18n/conclure1011";
import { EmailVerifyBox0412 } from "@/components/EmailVerifyBox0412";
import { p0412 } from "@/lib/i18n/pay0412";
import { isBookingReleased0412, isEmailNotVerified0412, isNetworkError0412, payPageHref0412, payIntentErrorText0412 } from "@/lib/pay0412";
import { FAR_KM_2211, countryForCurrency3110, isFar2211, kmOf3110, pickPostId3110, point3110, sortCandidates3110, totalOf3110 } from "@/lib/cand3110";
import {
  ApiError,
  type ApplicationItem,
  type Booking,
  type RequestPost,
  apiErrorCode,
  applicationId,
  applicationProvider,
  confirmBookingPayment,
  createBookingPaymentIntent,
  getMyApplications,
  getMyPosts,
  getStoredUser,
  postId as postIdOf,
  proposeApplicationPrice,
  respondToApplication,
  startProviderConversation,
  markProviderViewed0512,
  videoOf0512,
} from "@/lib/api";
import { daySpan667, locale667, money667, pickCurrency667, quote667, units667 } from "@/lib/fmt667";
import { chooseFrom0101 } from "@/lib/chat0101";

const ROLE = {
  sitter: { dark: "#1B50CC", pale: "#DDE8FF" },
  walker: { dark: "#077A38", pale: "#CFF5DF" },
} as const;

// 04/12 — "verify" : le serveur exige un e-mail vérifié pour payer → encart du code à 6 chiffres dans le panneau.
// 667 — "wait" : un paiement précédent est encore à la banque → on relit son état, jamais un deuxième débit.
type PayStep = "idle" | "accepting" | "intent" | "card" | "paid" | "error" | "verify" | "wait";
type PayInfo = { intentId: string; secret: string; currency: string; amount: number; bookingId: string; name: string; appId: string };

// Le SDK Airwallex (elements.bundle) expose aussi createElement('dropIn') : encart carte dans la page.
type AwxElement = { mount: (id: string) => void; unmount?: () => void; destroy?: () => void; on?: (ev: string, cb: (e: unknown) => void) => void };
type AwxSdk = {
  init: (cfg: { env: "prod" | "demo" | "staging"; origin: string; locale?: string }) => void;
  createElement?: (type: "dropIn", opts: Record<string, unknown>) => AwxElement | null;
  destroyElement?: (type: "dropIn") => void;
};

// 667 — une seule écriture des montants (lib/fmt667) : « 144,00 € », « $144.00 » ; court sur la carte.
const money = (v: number, currency: string, lang: string) => money667(v, currency, lang, { cents: true });
const moneyCompact = (v: number, currency: string, lang: string) => money667(v, currency, lang, { kind: "rate" });

function linkedBooking(a: ApplicationItem): { id: string; paid: boolean } | null {
  const b = (a.booking || (a.bookingId && typeof a.bookingId === "object" ? (a.bookingId as Booking) : null)) as (Booking & { _id?: string }) | null;
  if (b) {
    const id = String(b.id || b._id || "");
    if (!id) return null;
    return { id, paid: String(b.paymentStatus || "").toLowerCase() === "paid" || b.status === "paid" };
  }
  if (typeof a.bookingId === "string" && a.bookingId) return { id: a.bookingId, paid: false };
  return null;
}

function ensureAirwallexScript(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  const w = window as unknown as { Airwallex?: AwxSdk };
  if (w.Airwallex) return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-awx="elements"]');
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("sdk")), { once: true });
      return;
    }
    const s = document.createElement("script");
    s.src = "https://checkout.airwallex.com/assets/elements.bundle.min.js";
    s.async = true;
    s.dataset.awx = "elements";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("sdk"));
    document.head.appendChild(s);
  });
}

export function OwnerCandidatesPay3110({ focusId }: { focusId?: string }) {
  const { t, lang } = useT();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [post, setPost] = useState<RequestPost | null>(null);
  const [items, setItems] = useState<ApplicationItem[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [writingId, setWritingId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  // 05/12 (LEO, audit P1 n°4) — action proposée sous l'erreur de « Proposer mon prix » (Lui parler, Recharger…).
  const [errAct, setErrAct] = useState<Record<string, OfferErrAct0512>>({});
  // 05/12 (655) — cœurs « Garder », filtre « Mes préférés », vidéo lancée depuis le badge de la ligne.
  const favs = useFavs0512();
  const [favOnly, setFavOnly] = useState(false);
  const [videoStart, setVideoStart] = useState<Record<string, number>>({});
  useEffect(() => { loadFavs0512(); }, []);
  const [brokenAvatars, setBrokenAvatars] = useState<Record<string, boolean>>({});
  const [editingDates, setEditingDates] = useState(false);
  const [pickId, setPickId] = useState<string | null>(null);
  const [step, setStep] = useState<PayStep>("idle");
  const [pay, setPay] = useState<PayInfo | null>(null);
  const [payError, setPayError] = useState("");
  const [fallbackReady, setFallbackReady] = useState(false);
  // 31/10 (ZOE) — l'encart carte est réellement affiché (iframe mesurée) : le petit « Préparation… » disparaît.
  const [cardReady, setCardReady] = useState(false);
  // 05/11 — « Poser une question » : carte dont la zone est ouverte, texte saisi, envoi en cours,
  // et conversation créée par carte (candidature → id de conversation) pour « Voir la conversation ».
  const [askId, setAskId] = useState<string | null>(null);
  const [askText, setAskText] = useState("");
  const [askBusy, setAskBusy] = useState(false);
  const [askSent, setAskSent] = useState<Record<string, string>>({});
  // 27/12 — « Répondre » sous le dernier message du candidat : conversation de la réponse, par carte (même envoi que la question).
  const [replySent, setReplySent] = useState<Record<string, string>>({});
  // 667 — après « Changer mes dates » : l'ancien et le nouveau prix de chaque candidat (nouveaux prix lus au serveur).
  const [waitKind, setWaitKind] = useState<"processing" | "unknown">("processing");
  const [datesNote, setDatesNote] = useState<string[]>([]);
  const [priceMoves, setPriceMoves] = useState<PriceMove667[]>([]);
  // 06/11 (LEO, mesure de FLO) — pas de session (adresse tapée, favori, jeton périmé) : au lieu de renvoyer
  // vers le mot de passe, on montre ICI l'encart « Pas de mot de passe ? Reçois ton lien par e-mail ».
  const [needLink, setNeedLink] = useState("");
  // 22/11 — « Proposer mon prix » : carte dont le champ est ouvert, montant saisi, envoi en cours.
  const [offerId, setOfferId] = useState<string | null>(null);
  const [offerText, setOfferText] = useState("");
  const [offerBusy, setOfferBusy] = useState(false);
  // 22/11 (lot B) — « Réserver, payer plus tard » : carte dont la confirmation est ouverte, envoi en cours.
  const [laterId, setLaterId] = useState<string | null>(null);
  const [laterBusy, setLaterBusy] = useState(false);
  const offerRef = useRef<HTMLInputElement | null>(null);
  const askRef = useRef<HTMLTextAreaElement | null>(null);
  const badges2411 = useRef<{ km: number | null; total: number | null }>({ km: null, total: null });
  const panelRef = useRef<HTMLDivElement | null>(null);
  const datesRef = useRef<HTMLDivElement | null>(null);
  const seenRef = useRef("");
  const elementRef = useRef<AwxElement | null>(null);
  const confirmedRef = useRef(false);
  // 05/12 (LEO, chantier BOB) — liste courte : lignes repliées ; choix manuel par ligne (sinon règle d'ouverture d'office).
  const [openRows, setOpenRows] = useState<Record<string, boolean>>({});
  // Repère « cand_carte_vue » : une seule fois par page.
  const mapSeenRef = useRef(false);
  const onMapShown = useCallback(() => {
    if (mapSeenRef.current) return;
    mapSeenRef.current = true;
    trackSiteEvent("cta_click", { label: "cand_carte_vue" });
  }, []);

  const viewPostId = post ? String(postIdOf(post) || "") : "";

  const load = useCallback(async () => {
    const u = getStoredUser();
    if (!u) {
      const here = typeof window !== "undefined" ? window.location.pathname + window.location.search : "/posts";
      setNeedLink(here);
      setLoading(false);
      return;
    }
    if (u.role !== "owner") {
      // 04/12 (A4) — session d'un gardien ou d'un promeneur (lien de l'e-mail périmé, autre compte dans ce navigateur) :
      // au lieu de renvoyer vers /posts, l'encart « reçois ton lien par e-mail » ; le lien reçu remplace la session.
      const here = typeof window !== "undefined" ? window.location.pathname + window.location.search : "/posts";
      setNeedLink(here);
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError("");
    try {
      const [apps, posts] = await Promise.all([getMyApplications(), getMyPosts().catch(() => [] as RequestPost[])]);
      const pid = pickPostId3110(apps, focusId) || (posts[0] ? String(postIdOf(posts[0]) || "") : "");
      const p = posts.find((x) => String(postIdOf(x) || "") === pid) || posts[0] || null;
      setPost(p);
      setItems(apps.filter((a) => String(a.postId || "") === pid));
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        const here = typeof window !== "undefined" ? window.location.pathname + window.location.search : "/posts";
        setNeedLink(here);
        return;
      }
      setLoadError(e instanceof Error && e.message ? e.message : c3110(lang, "error"));
    } finally {
      setLoading(false);
    }
  }, [focusId, lang, router]);

  useEffect(() => { void load(); }, [load]);

  // Mesure : ouverture (provenance ?from=email|sms lue dans l'adresse) + repère cand_vus une fois.
  useEffect(() => {
    if (!viewPostId) return;
    markCandidatesViewed({ postId: viewPostId });
    if (seenRef.current === viewPostId) return;
    seenRef.current = viewPostId;
    trackSiteEvent("cta_click", { label: "cand_vus" });
  }, [viewPostId]);

  // 27/12 — repère « cand_msg_vus » : une fois par page, quand au moins une carte montre le dernier message d'un candidat.
  const msgSeenRef = useRef(false);
  useEffect(() => {
    if (msgSeenRef.current || loading) return;
    const withMsg = items.filter((a) => (a.status === "pending" || a.status === "accepted") && providerMessageOf2712(a));
    if (!withMsg.length) return;
    msgSeenRef.current = true;
    trackSiteEvent("cta_click", { label: withMsg.some((a) => providerMessageOf2712(a)?.unread) ? "cand_msg_vus_non_lu" : "cand_msg_vus" });
  }, [items, loading]);

  // Encart carte : dès qu'une intention est là, on monte le Drop-in Airwallex dans la page ;
  // après 7 s sans encart, on propose la page de paiement sécurisée (même intention).
  useEffect(() => {
    if (step !== "card" || !pay) return;
    let cancelled = false;
    confirmedRef.current = false;
    // 31/10 (réserve de ZOE, feu vert BOB) — `el.on("ready")` n'arrive pas avec elements.bundle : le repli
    // s'affichait SOUS un formulaire de carte déjà prêt. L'encart est « prêt » dès que l'iframe du Drop-in a
    // une hauteur > 0 (mesurée toutes les 300 ms) ou que `onReady` arrive ; le repli n'apparaît QUE si
    // l'encart n'est vraiment pas là après 7 s (ou en cas d'erreur sans encart).
    let ready = false;
    const markReady = () => { ready = true; if (!cancelled) { setFallbackReady(false); setCardReady(true); } };
    const probe = window.setInterval(() => {
      const f = document.querySelector<HTMLIFrameElement>("#awx-dropin-3110 iframe");
      if (f && f.getBoundingClientRect().height > 40) { markReady(); window.clearInterval(probe); }
    }, 300);
    const timer = window.setTimeout(() => { if (!cancelled && !ready) setFallbackReady(true); }, 7000);
    const winReady = () => markReady();
    window.addEventListener("onReady", winReady);
    const onSuccess = async () => {
      if (confirmedRef.current) return;
      confirmedRef.current = true;
      try { await confirmBookingPayment(pay.bookingId, pay.intentId); } catch { /* le webhook serveur confirme aussi */ }
      if (cancelled) return;
      // 04/12 — Purchase du pixel Meta : montant, devise et id de réservation (même eventID que la Conversions API).
      trackSiteEvent("cta_click", { label: "cand_paye_ok", ...(pay.amount > 0 ? { value: pay.amount, currency: pay.currency } : {}), ...(pay.bookingId ? { eventId: pay.bookingId } : {}) });
      setStep("paid");
      setItems((prev) => prev.map((x) => (applicationId(x) === pay.appId ? { ...x, status: "accepted", booking: { ...(x.booking || { id: pay.bookingId }), id: pay.bookingId, paymentStatus: "paid" } as Booking } : x)));
    };
    const onError = (e: unknown) => {
      const msg = (e && typeof e === "object" && "detail" in e && (e as { detail?: { message?: string } }).detail?.message) || "";
      setPayError(msg ? `${c3110(lang, "pay_error")} (${msg})` : c3110(lang, "pay_error"));
      if (!ready) setFallbackReady(true);
      trackSiteEvent("cta_click", { label: "cand_payer_echec" });
    };
    const winSuccess = () => { void onSuccess(); };
    const winError = (e: Event) => onError(e);
    window.addEventListener("onSuccess", winSuccess);
    window.addEventListener("onError", winError);
    (async () => {
      try {
        await ensureAirwallexScript();
        if (cancelled) return;
        const sdk = (window as unknown as { Airwallex?: AwxSdk }).Airwallex;
        if (!sdk || typeof sdk.createElement !== "function") throw new Error("dropin");
        sdk.init({ env: "prod", origin: window.location.origin, locale: lang });
        try { sdk.destroyElement?.("dropIn"); } catch { /* rien à détruire */ }
        const el = sdk.createElement("dropIn", {
          intent_id: pay.intentId,
          client_secret: pay.secret,
          currency: pay.currency,
          country_code: countryForCurrency3110(pay.currency),
          autoCapture: true,
        });
        if (!el) throw new Error("dropin");
        elementRef.current = el;
        el.on?.("success", () => { void onSuccess(); });
        el.on?.("error", (e) => onError(e));
        el.on?.("ready", () => markReady());
        el.mount("awx-dropin-3110");
      } catch {
        if (!cancelled) setFallbackReady(true);
      }
    })();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.clearInterval(probe);
      window.removeEventListener("onReady", winReady);
      window.removeEventListener("onSuccess", winSuccess);
      window.removeEventListener("onError", winError);
      try { elementRef.current?.destroy?.(); } catch { /* déjà détruit */ }
      try { elementRef.current?.unmount?.(); } catch { /* déjà démonté */ }
      elementRef.current = null;
    };
  }, [step, pay, lang]);

  useEffect(() => {
    if ((step === "accepting" || step === "intent" || step === "card" || step === "paid" || step === "verify" || step === "wait") && panelRef.current) {
      panelRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [step]);

  // 31/10 soir (LEO, demande BOB — relance d'ADA « Pose tes dates ») : sur une demande « dates à prévoir », l'éditeur
  // (pré-rempli) s'ouvre d'office quand l'adresse porte `dates=1`, ou quand on arrive d'un e-mail (`from=email`, posé
  // par emailLinkBuilder sur tout lien /application/<id> d'un propriétaire) ; on fait défiler jusqu'à lui et on
  // place le curseur dans le 1er champ. Une seule fois par visite (« Annuler » le referme pour de bon).
  // 24/11 (BOB) — lien « Écrire à <prénom> avant de réserver » de l'e-mail (?ask=1) : la zone de question du candidat
  // visé s'ouvre toute seule, une seule fois par visite. Une propriétaire avait répondu à l'e-mail en croyant écrire à la gardienne.
  const autoAskRef = useRef<"pending" | "done">("pending");
  useEffect(() => {
    if (autoAskRef.current === "done" || loading || !focusId || !items.length) return;
    autoAskRef.current = "done";
    let q: URLSearchParams | null = null;
    try { q = new URLSearchParams(window.location.search); } catch { q = null; }
    // 01/01/2027 (BOB — défaut relevé par ZOE le 30/12 ; accord écrit de Daniel : « Oui, corrige ») — bouton « Choisir <prénom>
    // et payer » du chat (?choose=1&from=chat) : la page s'ouvrait EN HAUT et le vrai bouton « Choisir à … » de ce candidat
    // restait sous l'écran (1 134 px pour un écran de 812). On l'amène au milieu de l'écran, fiche dépliée. Rien n'est choisi
    // ni payé à la place de la personne : c'est toujours son appui qui ouvre la page de carte.
    // Même jour, 2e accord de Daniel (« Oui, corrige ») : même arrivée pour le bouton « Choisir <prénom> » de nos E-MAILS
    // (?from=email&choose=1 : candidats reçus, « gardien libre »), l'entrée des propriétaires qui n'ont que le site.
    // Exception : e-mail + demande « dates à prévoir » → l'éditeur de dates s'ouvre déjà tout seul (effet suivant, 31/10) ;
    // on ne se bat pas avec lui.
    const from0101 = chooseFrom0101(window.location.search);
    if (from0101 && !(from0101 === "email" && !!post && dateModeOf620(post) === "tbd")) {
      trackSiteEvent("cta_click", { label: from0101 === "email" ? "cand_choisir_email_0101" : "cand_choisir_chat_0101" });
      window.setTimeout(() => {
        try {
          const card = document.getElementById(`application-${focusId}`);
          const main = card?.querySelector<HTMLElement>(".cand-choisir-0101");
          if (main) main.scrollIntoView({ behavior: "smooth", block: "center" });
          else card?.scrollIntoView({ behavior: "smooth", block: "start" });
        } catch { /* sans défilement */ }
      }, 300);
      return;
    }
    // 05/12 (audit P1 n°3) — retour du profil (« Choisir {prénom} » / « Mes candidats ») : la fiche du candidat, dépliée, en vue.
    if (q && q.get("from") === "profil" && q.get("ask") !== "1") {
      window.setTimeout(() => { try { document.getElementById(`application-${focusId}`)?.scrollIntoView({ behavior: "smooth", block: "start" }); } catch { /* sans défilement */ } }, 300);
      return;
    }
    // 667 — « Proposer un autre prix » depuis l'écran d'après rencontre (?prix=1) : la zone de ce candidat, déjà ouverte.
    if (q && q.get("prix") === "1") {
      setOfferId(focusId);
      setOfferText("");
      trackSiteEvent("cta_click", { label: "cand_prix_auto_667" });
      window.setTimeout(() => { try { document.getElementById(`application-${focusId}`)?.scrollIntoView({ behavior: "smooth", block: "start" }); } catch { /* sans défilement */ } }, 300);
      return;
    }
    if (!q || q.get("ask") !== "1") return;
    const a = items.find((x) => applicationId(x) === focusId && x.status === "pending");
    if (!a) return;
    setAskId(focusId);
    setAskText("");
    trackSiteEvent("cta_click", { label: "cand_question_auto" });
    window.setTimeout(() => {
      try { document.getElementById(`application-${focusId}`)?.scrollIntoView({ behavior: "smooth", block: "center" }); askRef.current?.focus({ preventScroll: true }); } catch { /* sans focus */ }
    }, 300);
  }, [loading, focusId, items]);
  const autoDatesRef = useRef<"pending" | "done">("pending");
  useEffect(() => {
    if (autoDatesRef.current === "done" || !post || step === "paid") return;
    let q: URLSearchParams | null = null;
    try { q = new URLSearchParams(window.location.search); } catch { q = null; }
    // 667 — « ?dates=1 » ouvre aussi l'éditeur d'une demande déjà datée (« Changer mes dates »).
    if (dateModeOf620(post) !== "tbd" && (!q || q.get("dates") !== "1")) { autoDatesRef.current = "done"; return; }
    autoDatesRef.current = "done";
    if (!q || !(q.get("dates") === "1" || q.get("from") === "email")) return;
    setEditingDates(true);
    trackSiteEvent("cta_click", { label: "cand_dates_auto" });
    // Pas de nettoyage : si `post`/`step` changent dans les 120 ms, le défilement doit quand même avoir lieu.
    window.setTimeout(() => {
      const box = datesRef.current;
      if (!box) return;
      box.scrollIntoView({ behavior: "smooth", block: "start" });
      const field = box.querySelector<HTMLElement>("input[type=date]") || box.querySelector<HTMLElement>("input:not([type=hidden]),select,button");
      try { field?.focus({ preventScroll: true }); } catch { /* sans focus */ }
    }, 120);
  }, [post, step]);

  // ── à partir d'ici, plus aucun hook ──────────────────────────────────────────────────────────
  const tbd = post ? dateModeOf620(post) === "tbd" : false;
  const postPoint = post ? point3110(post.location) : null;
  // « dates à prévoir » sans aucune date : l'éditeur est PRÉ-REMPLI (demain → +2 jours pour une garde,
  // demain seul pour une balade / une visite) ; le propriétaire vérifie, change s'il veut, enregistre.
  const editorPost: RequestPost | null = post && tbd && !post.startDate ? (() => {
    const d0 = new Date(); d0.setDate(d0.getDate() + 1);
    const multi = (post.serviceTypes || []).some((s) => s === "house_sitting" || s === "day_care");
    const d1 = new Date(d0); if (multi) d1.setDate(d1.getDate() + 2);
    return { ...post, startDate: d0.toISOString().slice(0, 10), endDate: d1.toISOString().slice(0, 10) };
  })() : post;
  const visible = sortCandidates3110(items.filter((a) => a.status === "pending" || a.status === "accepted"), postPoint, focusId, post?.serviceTypes);
  // 22/11 — promenade / visite : 1er candidat « plus loin » (hors candidat du lien, traité à part) → intertitre avant lui.
  const firstFarId = (() => {
    const f = visible.find((a) => !(focusId && applicationId(a) === focusId) && isFar2211(a, postPoint, post?.serviceTypes));
    return f && visible.some((a) => !isFar2211(a, postPoint, post?.serviceTypes)) ? applicationId(f) : "";
  })();
  const pendingCount = visible.filter((a) => a.status === "pending").length;
  // 05/12 — ligne dépliée d'office : candidat de l'e-mail ou choisi, candidature acceptée / réservée / payée, zone ouverte
  // (question, prix, payer plus tard), message d'erreur, ou un seul candidat. Le choix manuel (openRows) l'emporte.
  const rowOpen = (a: ApplicationItem): boolean => {
    const id = applicationId(a);
    if (errors[id] || busyId === id) return true;
    if (openRows[id] !== undefined) return openRows[id];
    return visible.length === 1
      || (!!focusId && focusId === id) || pickId === id
      || a.status === "accepted" || !!linkedBooking(a)
      || askId === id || offerId === id || laterId === id
      || !!errors[id] || busyId === id || pay?.appId === id;
  };
  // 05/12 — carte : une pastille par candidat EN ATTENTE dont la position est connue (prix total, sinon distance).
  // 05/12 (655) — « Mes préférés (n) » / « Tous » : le filtre ne garde que les candidats dont le cœur est allumé.
  const favReady = favs.status === "ready";
  const isFavApp = (a: ApplicationItem) => { const w = applicationProvider(a).who; const p = String(w?.id || w?._id || ""); return !!p && !!favs.ids[p]; };
  const favCount = favReady ? visible.filter(isFavApp).length : 0;
  const shown = favReady && favOnly ? visible.filter(isFavApp) : visible;
  const mapPins: CandPin0512[] = postPoint ? shown.flatMap((a) => {
    if (a.status !== "pending") return [];
    const { role, who } = applicationProvider(a);
    const pt = point3110(who?.location);
    if (!pt) return [];
    const total = totalOf3110(a);
    const km = kmOf3110(a, postPoint);
    const cur = pickCurrency667(a.pricing?.currency, post?.budgetCurrency, post?.currency);
    const label = total != null ? moneyCompact(total, cur, lang) : km != null ? units667(c3110(lang, "map_km", { km }), lang) : "";
    if (!label) return [];
    const id = applicationId(a);
    const pidF = String(who?.id || who?._id || "");
    return [{ id, lat: pt.lat, lng: pt.lng, label, role, active: rowOpen(a), fav: favReady && !!favs.ids[pidF], ariaLabel: c3110(lang, "map_pin", { name: nameOf(a), label }) }];
  }) : [];
  function onPinPick(id: string) {
    setOpenRows((m) => ({ ...m, [id]: true }));
    seen0512(id);
    trackSiteEvent("cta_click", { label: "cand_carte_pastille" });
    window.setTimeout(() => {
      try { document.getElementById(`application-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }); } catch { /* sans défilement */ }
    }, 60);
  }
  function toggleRow(id: string, open: boolean) {
    setOpenRows((m) => ({ ...m, [id]: !open }));
    if (!open) {
      trackSiteEvent("cta_click", { label: "cand_ligne_ouvrir" });
      seen0512(id);
    }
  }
  // 05/12 (655) — « Vus récemment » : le serveur note la fiche dépliée (jamais bloquant).
  function seen0512(id: string) {
    const a = visible.find((x) => applicationId(x) === id);
    if (!a) return;
    const { role: r, who: w } = applicationProvider(a);
    const p = String(w?.id || w?._id || "");
    if (p && (r === "sitter" || r === "walker")) void markProviderViewed0512(r, p, id);
  }
  const startMs = post?.startDate ? new Date(post.startDate).getTime() : NaN;
  const freeCancel = !tbd && Number.isFinite(startMs) && startMs - Date.now() > 72 * 3600 * 1000;
  const unitOf = (a: ApplicationItem): string => {
    const u = String(a.pricing?.unit || "");
    if (u) return u;
    const svc = String(a.serviceType || post?.serviceTypes?.[0] || "");
    return svc === "home_visit" ? "visit" : svc === "dog_walking" ? "walk" : "day";
  };
  const svcLabel = service677(lang, post?.serviceTypes, { location: post?.serviceLocation, venue: post?.houseSittingVenue, chosen: post?.placeChosen667 }, true); // 677
  // 3011 (ZOE) : une promenade seule parle de « promeneur » et de « promenade », pas de « gardien ».
  const walkOnly = (post?.serviceTypes || []).length > 0 && (post?.serviceTypes || []).every((s) => s === "dog_walking");
  // 663 — demande d'un jour avec une heure : le créneau exact (« Demain, dimanche 13 décembre · 10 h 30–11 h 30 ·
  // 1 h »), le même que dans l'app ; sinon les dates comme avant.
  // Le créneau est long : il a sa propre ligne, jamais tronquée (le rappel « Pour Rex · … » coupe à une ligne).
  const slotLabel663 = hourSlot663(post, { now: new Date(), lang });
  const dateLabel = slotLabel663 ? "" : (tbd
    ? d620(lang, "card_tbd")
    : daySpan667(post?.startDate, post?.endDate, lang, { startDay: post?.startDay, endDay: post?.endDay }));
  // 01/01/2027 (BOB, idée de ZOE, accord écrit de Daniel : « Oui, ajoute-les ») — LES DATES SUR LA FICHE DU CANDIDAT.
  // Depuis qu'on arrive droit sur « Choisir à … » (bouton du chat, bouton des e-mails), le haut de page et ses dates ne sont
  // plus au premier écran : la fiche disait « 3 jours × 42,00 € », pas QUELS jours. Mêmes mots que le haut de page
  // (« 9 → 12 janv. », 9 langues ; l'année seulement si ce n'est pas l'année en cours) ; rien pour une demande « dates à prévoir ».
  const dayPill0101 = tbd ? "" : daySpan667(post?.startDate, post?.endDate, lang, { startDay: post?.startDay, endDay: post?.endDay });
  // 667 — « Changer mes dates » : une date est posée, aucun candidat choisi ni payé, aucun paiement en cours.
  // 667 (17/12, 2e lot) — aussi quand un gardien est DÉJÀ choisi mais pas payé : le serveur recalcule sa réservation
  // (chosenRepriced667). Jamais une fois payé, ni pendant un paiement (il répond alors PAYMENT_IN_PROGRESS).
  const anyPaid667 = visible.some((a) => !!linkedBooking(a)?.paid);
  const canChangeDates = !!post && !tbd && !!post.startDate && !anyPaid667 && step === "idle" && (pendingCount > 0 || visible.some((a) => a.status === "accepted"));

  function nameOf(a: ApplicationItem): string {
    const { who } = applicationProvider(a);
    const n = who?.name || t("c1610_provider");
    return n.split(" ")[0] || n;
  }

  function guarantees(name: string) {
    return (
      <ul className="mt-2 space-y-1" data-guarantees-3110="">
        {freeCancel && (
          <li className="flex items-start gap-1.5 text-[14px] font-bold leading-snug" style={{ color: "#077A38" }}>
            <AppIcon name="shield-check" size={14} color="#077A38" /><span>{c3110(lang, "g_cancel")}</span>
          </li>
        )}
        <li className="flex items-start gap-1.5 text-[14px] font-bold leading-snug" style={{ color: "#077A38" }}>
          <AppIcon name="lock" size={14} color="#077A38" /><span>{c3110(lang, walkOnly ? "g_escrow_walk" : "g_escrow", { name })}</span>
        </li>
        <li className="flex items-start gap-1.5 text-[14px] font-bold leading-snug" style={{ color: "#077A38" }}>
          <AppIcon name="chat" size={14} color="#077A38" /><span>{c3110(lang, "g_chat", { name })}</span>
        </li>
      </ul>
    );
  }

  /** 05/11 — les questions prêtes : expérience avec mon animal (garde / promenade), le rencontrer avant, les dates.
   *  22/11 — en tête, « se parler 10 minutes avant que je réserve » (c'est ce que les propriétaires demandent). */
  function questionsFor(a: ApplicationItem): string[] {
    const { role } = applicationProvider(a);
    const kind = String(post?.animalTypes?.[0] || post?.pets?.[0]?.category || "").toLowerCase();
    const animalKey = kind.startsWith("dog") || kind === "chien" ? "animal_dog" : kind.startsWith("cat") || kind === "chat" ? "animal_cat" : "animal_other";
    const animal = c3110(lang, animalKey);
    return [
      c3110(lang, "q_call"),
      c3110(lang, role === "walker" ? "q_exp_walk" : "q_exp", { animal }),
      c3110(lang, "q_meet"),
      c3110(lang, tbd ? "q_dates_tbd" : "q_dates"),
    ];
  }

  /** 05/11 — ouvre la zone de question sous la carte (une seule à la fois) et place le curseur. */
  function askOpen(a: ApplicationItem) {
    const id = applicationId(a);
    setOfferId(null);
    setLaterId(null);
    setAskId(id);
    setAskText("");
    setErrors((er) => ({ ...er, [id]: "" }));
    trackSiteEvent("cta_click", { label: "cand_question_ouvrir" });
    window.setTimeout(() => { try { askRef.current?.focus({ preventScroll: true }); } catch { /* sans focus */ } }, 60);
  }

  /** 27/12 — la conversation déjà connue pour ce candidat : celle d'un envoi de cette visite, sinon celle de son message. */
  function convOf2712(a: ApplicationItem): string {
    const id = applicationId(a);
    return askSent[id] || replySent[id] || providerMessageOf2712(a)?.conversationId || "";
  }

  /** 27/12 — « Répondre » sous le dernier message du candidat : le même envoi que la question, sans quitter la page. */
  async function replySend2712(a: ApplicationItem, text: string): Promise<string> {
    const id = applicationId(a);
    const { role, who } = applicationProvider(a);
    const providerId = String(who?.id || who?._id || "");
    try {
      const conv = await sendToProvider2712({ role, providerId, text, conversationId: convOf2712(a) });
      setReplySent((m) => ({ ...m, [id]: conv }));
      return conv;
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) router.replace(`/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`);
      throw e;
    }
  }

  /** 05/11 — envoie la question : conversation créée ou retrouvée (même route que l'app), puis le message
   *  (notification habituelle du prestataire : push + e-mail différé). La réponse arrive au propriétaire par e-mail. */
  async function askSend(a: ApplicationItem) {
    const id = applicationId(a);
    const text = askText.trim();
    if (!text || askBusy) return;
    const { role, who } = applicationProvider(a);
    const providerId = String(who?.id || who?._id || "");
    if (!providerId) return;
    setAskBusy(true);
    setErrors((er) => ({ ...er, [id]: "" }));
    trackSiteEvent("cta_click", { label: "cand_question_envoyer" });
    try {
      // 27/12 — un seul envoi pour la page (lib/candMsg2712) : la question d'ici et la réponse sous le message du candidat.
      const conv = await sendToProvider2712({ role, providerId, text, conversationId: convOf2712(a) });
      setAskSent((m) => ({ ...m, [id]: conv }));
      setAskId(null);
      setAskText("");
      trackSiteEvent("cta_click", { label: "cand_question_ok" });
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) { router.replace(`/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`); return; }
      trackSiteEvent("cta_click", { label: "cand_question_echec" });
      setErrors((er) => ({ ...er, [id]: c3110(lang, "ask_error") }));
    } finally {
      setAskBusy(false);
    }
  }

  /** 22/11 — ouvre le champ « Proposer mon prix » sous la carte (une seule zone ouverte à la fois). */
  function offerOpen(a: ApplicationItem) {
    const id = applicationId(a);
    setAskId(null);
    setLaterId(null);
    setOfferId(id);
    setOfferText("");
    setErrors((er) => ({ ...er, [id]: "" }));
    setErrAct((m) => ({ ...m, [id]: "none" }));
    trackSiteEvent("cta_click", { label: "cand_prix_ouvrir" });
    window.setTimeout(() => { try { offerRef.current?.focus({ preventScroll: true }); } catch { /* sans focus */ } }, 60);
  }

  /** 05/12 (LEO) — relit les candidatures de la demande SANS l'écran de chargement (la carte et son message restent). */
  async function refreshQuiet0512(keepId: string) {
    try {
      const all = await getMyApplications();
      const pid = String((post && postIdOf(post)) || viewPostId || "");
      const mine = pid ? all.filter((x) => String(x.postId || "") === pid) : [];
      if (mine.length) setItems(mine);
      if (!mine.some((x) => applicationId(x) === keepId)) setErrAct((m) => ({ ...m, [keepId]: "none" }));
    } catch { /* la carte garde son message ; « Recharger » reste possible */ }
  }
  /** 05/12 — échéance d'une proposition dans la langue du propriétaire. 663 (D12) — en français « 7 déc. à 14 h »,
   *  « 13 déc. à 17 h 54 » comme l'app (lib/clock663.ts) ; les autres langues gardent leur format. */
  function fmtWhen0512(iso: string): string {
    return whenText663(new Date(iso), lang, { locale: locale667(lang) });
  }

  /** 22/11 — envoie la proposition : le serveur vérifie les bornes, écrit au gardien (conversation + e-mail avec
   *  lien de réponse) et renvoie l'état à afficher. Le prix de la carte ne change qu'après l'accord du gardien. */
  async function offerSend(a: ApplicationItem) {
    const id = applicationId(a);
    if (offerBusy) return;
    const currency = pickCurrency667(a.pricing?.currency, post?.budgetCurrency, post?.currency);
    // 661 — bornes du serveur (des TOTAUX) : hausse ET baisse quand `canRaise` (sinon strictement sous le total).
    const bounds = offerBounds661(a.priceOffer2211View, totalOf3110(a));
    // 663 (G7) — on tape le prix POUR LE PRESTATAIRE : `typed` est ce prix, `amount` le TOTAL qui part au serveur
    // (prestation × (1 + taux), arrondi) ; les phrases parlent dans la base tapée (`shown` : bornes en prix de
    // prestation). Serveur d'avant le 663 : le montant tapé EST le total, comme avant.
    const inBase = offerInBase663(a.priceOffer2211View);
    const rate = offerRate663(a.priceOffer2211View, a.pricing);
    const typed = parseOffer663(offerText, currency);
    const amount = typed == null ? NaN : inBase ? offerTotalFromBase663(typed, rate, currency) ?? NaN : typed;
    const shown = inBase ? offerBoundsBase663(a.priceOffer2211View, totalOf3110(a), a.pricing, currency) : bounds;
    const min = shown.min;
    const max = shown.max;
    const lowMsg = min != null ? c3110(lang, "offer_err_low", { min: money(min, currency, lang) }) : c3110(lang, "offer_err");
    const highMsg = max != null ? c3110(lang, "offer_err_high", { max: money(max, currency, lang) }) : c3110(lang, "offer_err");
    const tooHighMsg = max != null ? c3110(lang, "offer_err_too_high", { max: money(max, currency, lang) }) : c3110(lang, "offer_err");
    const sameMsg = shown.current != null ? c3110(lang, "offer_err_same", { price: money(shown.current, currency, lang) }) : c3110(lang, "offer_err");
    // 05/12 (audit #32) — le bouton reste PLEIN même champ vide : un appui sans montant explique quoi écrire.
    if (!Number.isFinite(amount) || !(amount > 0)) {
      const ex = money(Math.max(1, Math.round(((min ?? 0) + (max ?? 0)) / 2) || 50), currency, lang);
      setErrors((er) => ({ ...er, [id]: c3110(lang, "offer_err_invalid", { example: ex }) }));
      setErrAct((m) => ({ ...m, [id]: "none" }));
      return;
    }
    const local = offerLocalCheck661(amount, bounds);
    if (local) {
      const m = local === "OFFER_TOO_LOW" ? lowMsg : local === "OFFER_SAME" ? sameMsg : local === "OFFER_TOO_HIGH" ? tooHighMsg : highMsg;
      setErrors((er) => ({ ...er, [id]: m }));
      return;
    }
    setOfferBusy(true);
    setErrors((er) => ({ ...er, [id]: "" }));
    setErrAct((m) => ({ ...m, [id]: "none" }));
    trackSiteEvent("cta_click", { label: "cand_prix_envoyer" });
    try {
      // Le serveur reçoit TOUJOURS le total (frais compris), au centime — à l'unité pour le won et le yen.
      const res = await proposeApplicationPrice(id, Math.round(amount * 100) / 100);
      // Réponse sans vue (cas défensif) : on garde ce que disait la vue d'avant (contrat 663, taux) pour que la
      // proposition reste dite dans la base tapée ; sa prestation est alors recalculée par la formule.
      const view = res.priceOffer2211View || { ...(a.priceOffer2211View || {}), status: "pending" as const, amount, currency, canOffer: false, offerBase: null, offerFee: null, expiresAt: null };
      setItems((prev) => prev.map((x) => (applicationId(x) === id ? { ...x, priceOffer2211View: view } : x)));
      setOfferId(null);
      setOfferText("");
      trackSiteEvent("cta_click", { label: "cand_prix_ok" });
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) { router.replace(`/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`); return; }
      const code = apiErrorCode(e);
      trackSiteEvent("cta_click", { label: "cand_prix_echec" });
      // 05/12 (BOB) — la cause de l'échec, pour ne plus chercher à l'aveugle (un échec fin novembre est resté sans explication).
      trackSiteEvent("cta_click", { label: `cand_prix_echec_${String(code || (e instanceof ApiError ? e.status : "reseau")).toLowerCase().slice(0, 40)}` });
      // 05/12 (LEO, audit P1 n°4) — un message par code (table E) ; « Réessaie » seulement pour le réseau / une panne.
      const det = e instanceof ApiError && e.details && typeof e.details === "object" ? (e.details as Record<string, unknown>) : null;
      const plan = offerErrPlan0512(code, e instanceof ApiError ? e.status : null, det);
      const view = a.priceOffer2211View || null;
      const untilIso = view?.status === "pending" && view.expiresAt ? view.expiresAt : "";
      const until = untilIso ? fmtWhen0512(untilIso) : "";
      const msg = plan.key === "offer_err_low" ? lowMsg
        : plan.key === "offer_err_high" ? highMsg
        // Plafond renvoyé par le serveur (un total) : dit dans la base tapée.
        : plan.key === "offer_err_too_high" ? (typeof det?.maxAmount === "number" ? c3110(lang, "offer_err_too_high", { max: money(inBase ? baseAtMost663(det.maxAmount, rate, currency) ?? det.maxAmount : det.maxAmount, currency, lang) }) : tooHighMsg)
        : plan.key === "offer_err_same" ? sameMsg
        : plan.key === "offer_err_wait" && !until ? c3110(lang, "offer_err_wait_nodate", { name: nameOf(a) })
        // 663 — paiement en cours de vérification, déjà payé, créneau terminé, demande réservée : mots de l'app.
        : plan.key.startsWith("prix663_") ? w663(lang, plan.key, { name: nameOf(a) })
        : c3110(lang, plan.key, {
          name: nameOf(a), date: until, n: Number(det?.max) > 0 ? Number(det?.max) : 2,
          price: bounds.current != null ? money(bounds.current, currency, lang) : "", example: money(Math.max(1, Math.round(((min ?? 0) + (max ?? 0)) / 2) || 50), currency, lang),
        });
      setErrors((er) => ({ ...er, [id]: msg }));
      setErrAct((m) => ({ ...m, [id]: plan.act }));
      if (plan.hideLink) setItems((prev) => prev.map((x) => (applicationId(x) === id ? { ...x, priceOffer2211View: { ...(x.priceOffer2211View || {}), canOffer: false } } : x)));
      if (plan.act !== "none") { setOfferId(null); setOfferText(""); }
      // Dates exigées par le serveur alors que la page croyait la demande datée : on relit la demande (l'éditeur des dates
      // s'affiche alors pré-rempli) et on l'ouvre.
      if (plan.act === "dates") { setEditingDates(true); if (!tbd) void load(); window.setTimeout(() => { try { datesRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); } catch { /* sans défilement */ } }, 400); }
      if (plan.act === "reload") void refreshQuiet0512(id);
    } finally {
      setOfferBusy(false);
    }
  }

  async function onDatesSaved(updated: RequestPost, preview: PriceMove667[] = [], result?: DatesResult667) {
    // 667 — dit clairement ce qui a changé pour le candidat déjà choisi et les prix négociés tombés avec les anciennes dates.
    setDatesNote(datesNotes667(lang, result, (id) => nameOf(items.find((a) => applicationId(a) === id) || ({} as ApplicationItem)), pickCurrency667(items.find((a) => applicationId(a) === result?.chosen?.applicationId)?.pricing?.currency, updated.budgetCurrency, updated.currency)));
    const before = new Map(items.map((a) => [applicationId(a), totalBefore667(a)]));
    setPost(updated);
    setEditingDates(false);
    if (!tbd) trackSiteEvent("cta_click", { label: "cand_dates_changees" });
    setPriceMoves(preview);
    if (result?.petsOnly) return;
    try {
      const all = await getMyApplications();
      const pid = String(postIdOf(updated) || viewPostId);
      const mine = all.filter((x) => String(x.postId || "") === pid);
      if (mine.length) {
        setItems(mine);
        // Les vrais prix du serveur remplacent l'aperçu.
        setPriceMoves(tbd ? [] : mine.filter((a) => a.status === "pending" && applicationId(a) !== result?.chosen?.applicationId).map((a) => ({ id: applicationId(a), before: before.get(applicationId(a)) ?? null, after: totalBefore667(a), currency: pickCurrency667(a.pricing?.currency, updated.budgetCurrency, updated.currency), exact: true })));
      }
    } catch { /* la page se rechargera avec les totaux */ }
  }

  /** Refus du serveur (acceptation ou préparation du paiement) → phrase dans la langue du propriétaire, jamais le texte
   *  anglais brut (null : session perdue, on part se reconnecter). 04/12 (A3) : un 409 non prévu n'est plus le seul cas. */
  function acceptErrorMsg(e: unknown, currency: string): string | null {
    const code = apiErrorCode(e);
    const d = e instanceof ApiError && e.details && typeof e.details === "object" ? (e.details as Record<string, unknown>) : {};
    // Message du serveur : utilisé seulement pour les refus qu'il traduit lui-même (prix à confirmer, tarif à venir).
    const serverMsg = e instanceof ApiError && e.message && !/^Request failed/i.test(e.message) ? e.message : "";
    if (code === "CURRENCY_MISMATCH") return t("c1610_currency").replace("{a}", String(d.providerCurrency || "?")).replace("{b}", String(d.ownerCurrency || currency));
    if (code === "DATES_REQUIRED") { setEditingDates(true); return d620(lang, "cand_choose_blocked"); }
    // 663 — limite du serveur (`limitKm`, 250 km par défaut depuis le 12/12) et distance réelle quand il la donne.
    if (code === "TOO_FAR") return units667(tooFarOwner663(lang, d, t("c1610_too_far").replace("{km}", String(applyMaxKm663(d.limitKm)))), lang);
    if (code === "PRICE_TO_CONFIRM") return serverMsg || p0412(lang, "err_price_confirm");
    if (code === "RATE_PENDING") return serverMsg || p0412(lang, "err_rate_pending");
    // 2912 — demande masquée ou supprimée, ou candidature archivée : la phrase du serveur (langue du compte) fait foi ;
    // sans elle, la phrase d'échec générique. Avant : « Cette candidature a déjà été traitée. », qui était faux.
    if (code === "REQUEST_OFFLINE") return serverMsg || c3110(lang, "error");
    if (code === "ALREADY_PAID") return p0412(lang, "err_already_paid");
    if (code === "ACTION_BUSY") return pay667(lang, "busy");
    if (payRefusal667(e) !== "other") return payIntentErrorText0412(lang, e, "list");
    if (code === "PAY_LATER_TOO_LATE") return c3110(lang, "later_err_late");
    if (code.startsWith("PAY_LATER_")) return c3110(lang, "later_err");
    if (isBookingReleased0412(e)) return p0412(lang, "err_released");
    if (e instanceof ApiError && e.status === 401) { router.replace(`/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`); return null; }
    if (e instanceof ApiError && e.status === 409) return t("c1610_already");
    if (isNetworkError0412(e)) return p0412(lang, "err_network");
    // 400, 403, 500… : le texte du serveur est en anglais → phrase locale.
    if (e instanceof ApiError) return c3110(lang, "error");
    // Erreur levée ici même (déjà dans la langue du propriétaire).
    return e instanceof Error && e.message ? e.message : c3110(lang, "error");
  }

  /** 22/11 (lot B) — ouvre la confirmation « payer plus tard » sous le bouton (une seule zone ouverte à la fois). */
  function laterOpen(a: ApplicationItem) {
    const id = applicationId(a);
    setAskId(null);
    setOfferId(null);
    setLaterId(id);
    setErrors((er) => ({ ...er, [id]: "" }));
    trackSiteEvent("cta_click", { label: "cand_reserver_plus_tard" });
  }

  /** 22/11 (lot B) — réserve sans carte : le serveur accepte la candidature, pose l'échéance et prévient le gardien.
   *  Aucune intention de paiement n'est créée ; « Payer maintenant » reprend ensuite le parcours de paiement habituel. */
  async function laterConfirm(a: ApplicationItem) {
    const id = applicationId(a);
    if (laterBusy || busyId !== null) return;
    const currency = pickCurrency667(a.pricing?.currency, post?.budgetCurrency, post?.currency);
    setLaterBusy(true);
    setErrors((er) => ({ ...er, [id]: "" }));
    try {
      const res = await whileBusy667(() => respondToApplication(id, "accept", { payLater: true }));
      const view = { enabled: true, canReserve: false, status: "waiting" as const, deadline: res.payLater2211?.deadline ?? null, at: res.payLater2211?.at ?? null, holdHours: res.payLater2211?.holdHours ?? null };
      setItems((prev) => prev.map((x) => {
        const xid = applicationId(x);
        if (xid === id) return { ...x, ...res.application, booking: res.booking || x.booking || null, payLater2211View: view };
        // Comme pour « Choisir et payer » : seul un ancien choix non payé est libéré par le serveur.
        if (x.status === "accepted" && !linkedBooking(x)?.paid) return { ...x, status: "rejected" };
        return x;
      }));
      setLaterId(null);
      trackSiteEvent("cta_click", { label: "cand_reserver_ok" });
    } catch (e) {
      const code = apiErrorCode(e);
      trackSiteEvent("cta_click", { label: "cand_reserver_echec" });
      let msg: string | null;
      if (code.startsWith("PAY_LATER_")) {
        // Refusé par le serveur (éteint, service trop proche, déjà libérée une fois) : il ne reste que « Choisir et payer ».
        msg = c3110(lang, code === "PAY_LATER_TOO_LATE" ? "later_err_late" : "later_err");
        setItems((prev) => prev.map((x) => (applicationId(x) === id ? { ...x, payLater2211View: { ...(x.payLater2211View || {}), canReserve: false } } : x)));
        setLaterId(null);
      } else {
        msg = acceptErrorMsg(e, currency);
        if (msg == null) return;
        if (!(e instanceof ApiError)) msg = c3110(lang, "later_err");
      }
      setErrors((er) => ({ ...er, [id]: msg || c3110(lang, "later_err") }));
    } finally {
      setLaterBusy(false);
    }
  }

  /** 667 — le paiement de cette réservation est fait : confirmé une fois auprès du serveur (sans rien débiter), puis affiché. */
  function markPaid667(bookingId: string, intentId: string, appId: string, o: { name: string; currency: string; amount: number }) {
    if (intentId) void confirmBookingPayment(bookingId, intentId).catch(() => { /* le serveur le confirme aussi de son côté */ });
    setPay({ intentId, secret: "", currency: o.currency, amount: o.amount, bookingId, name: o.name, appId });
    setPayError("");
    setErrors((er) => ({ ...er, [appId]: "" }));
    setStep("paid");
    setItems((prev) => prev.map((x) => (applicationId(x) === appId ? { ...x, status: "accepted", booking: { ...(x.booking || { id: bookingId }), id: bookingId, paymentStatus: "paid" } as Booking } : x)));
  }

  /** Choisir et payer : accepte (les autres candidats restent jusqu'au paiement, 1011), prend l'intention, monte l'encart carte. */
  async function chooseAndPay(a: ApplicationItem, resumeBookingId?: string) {
    const id = applicationId(a);
    const name = nameOf(a);
    if (tbd) {
      trackSiteEvent("cta_click", { label: "cand_dates" });
      setPickId(id);
      setEditingDates(true);
      datesRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    const total = totalOf3110(a);
    const currency = pickCurrency667(a.pricing?.currency, post?.budgetCurrency, post?.currency);
    trackSiteEvent("cta_click", { label: "cand_encart" });
    trackSiteEvent("cta_click", { label: "cand_choisir_payer" });
    setBusyId(id);
    setLaterId(null);
    setErrors((e) => ({ ...e, [id]: "" }));
    setPayError("");
    setFallbackReady(false);
    setCardReady(false);
    setPay({ intentId: "", secret: "", currency, amount: total ?? 0, bookingId: "", name, appId: id });
    setStep("accepting");
    // Hors du `try` : l'encart « confirme ton e-mail » en a besoin pour reprendre le paiement de CETTE réservation.
    let bookingId = "";
    try {
      let intentId = "";
      let secret = "";
      const already = resumeBookingId ? { id: resumeBookingId } : a.status === "accepted" ? linkedBooking(a) : null;
      if (already) {
        bookingId = already.id;
      } else {
        const res = await whileBusy667(() => respondToApplication(id, "accept"));
        trackSiteEvent("cta_click", { label: "cand_choix_ok" });
        const next = items.map((x) => {
          const xid = applicationId(x);
          if (xid === id) return { ...x, ...res.application, booking: res.booking || x.booking || null };
          // 1011 — le serveur GARDE les autres candidats jusqu'au paiement (siblings1011) : ils restent
          // visibles. Seul un ancien choix non payé est libéré quand on choisit quelqu'un d'autre.
          if (x.status === "accepted" && !linkedBooking(x)?.paid) return { ...x, status: "rejected" };
          return x;
        });
        setItems(next);
        const chosen = next.find((x) => applicationId(x) === id);
        bookingId = (chosen && linkedBooking(chosen)?.id) || String(res.booking?.id || "");
        if (res.payment?.clientSecret && res.payment?.paymentIntentId) {
          intentId = res.payment.paymentIntentId;
          secret = res.payment.clientSecret;
        }
      }
      if (!bookingId) throw new Error(c3110(lang, "error"));
      setStep("intent");
      trackSiteEvent("cta_click", { label: "cand_payer" });
      if (!intentId || !secret) {
        const intent = await createBookingPaymentIntent(bookingId);
        if (!intent.clientSecret || !intent.paymentIntentId) throw new Error(t("c1610_pay_fail"));
        intentId = intent.paymentIntentId;
        secret = intent.clientSecret;
      }
      setPay({ intentId, secret, currency, amount: total ?? 0, bookingId, name, appId: id });
      setStep("card");
    } catch (e) {
      const code = apiErrorCode(e);
      // 04/12 (A1) — e-mail non vérifié : pas un échec, une étape. L'encart du code s'ouvre dans le panneau,
      // puis `chooseAndPay(a, bookingId)` reprend le paiement de la même réservation.
      if (isEmailNotVerified0412(e)) {
        trackSiteEvent("cta_click", { label: "cand_erreur_email_not_verified" });
        setPay({ intentId: "", secret: "", currency, amount: total ?? 0, bookingId, name, appId: id });
        setStep("verify");
        return;
      }
      // 667 — carte déjà débitée : on confirme CE paiement ; banque en train de répondre : on attend et on relit.
      const refusal = payRefusal667(e);
      if (bookingId && refusal === "already") {
        trackSiteEvent("cta_click", { label: "cand_deja_debite_667" });
        markPaid667(bookingId, payIntentOf667(e), id, { name, currency, amount: total ?? 0 });
        return;
      }
      if (bookingId && (refusal === "processing" || refusal === "unknown")) {
        trackSiteEvent("cta_click", { label: "cand_paiement_attente_667" });
        setPay({ intentId: payIntentOf667(e), secret: "", currency, amount: total ?? 0, bookingId, name, appId: id });
        setWaitKind(refusal);
        setStep("wait");
        return;
      }
      const msg = acceptErrorMsg(e, currency);
      if (msg == null) return;
      trackSiteEvent("cta_click", { label: `cand_erreur_${String(code || (isBookingReleased0412(e) ? "liberee" : e instanceof ApiError ? e.status : "x")).toLowerCase()}` });
      setErrors((er) => ({ ...er, [id]: msg }));
      setPayError(msg);
      setStep("error");
      // 04/12 (A3) — réservation libérée entre-temps (délai « payer plus tard » passé) ou demande déjà payée :
      // ce qui est à l'écran est périmé → on recharge la liste, le message reste affiché.
      if (isBookingReleased0412(e) || code === "ALREADY_PAID") void load();
    } finally {
      setBusyId(null);
    }
  }

  /** Repli : même intention, page de paiement sécurisée (/pay → Airwallex plein écran). */
  function openSecurePage() {
    if (!pay?.intentId || !pay.secret) return;
    trackSiteEvent("cta_click", { label: "cand_page_carte" });
    // 04/12 (A6) — le pays suit la devise (USD → US…) : /pay mettait « FR » par défaut.
    router.push(payPageHref0412({ intentId: pay.intentId, secret: pay.secret, currency: pay.currency, bookingId: pay.bookingId, amount: pay.amount }));
  }

  async function write(a: ApplicationItem) {
    const id = applicationId(a);
    const { role, who } = applicationProvider(a);
    const providerId = String(who?.id || who?._id || "");
    if (!providerId) return;
    trackSiteEvent("cta_click", { label: "cand_ecrire" });
    setWritingId(id);
    try {
      const conv = await startProviderConversation(role, providerId);
      router.push(conv ? `/chat?c=${encodeURIComponent(conv)}` : "/chat");
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) { router.replace(`/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`); return; }
      setErrors((er) => ({ ...er, [id]: c3110(lang, "error") }));
      setWritingId(null);
    }
  }

  if (needLink) {
    return (
      <div className="mx-auto w-full max-w-md px-4 pb-20 pt-6 md:pt-10" data-cand3110-magic="" style={{ colorScheme: "light" }}>
        <h1 className="font-display text-[24px] font-extrabold leading-tight tracking-tight md:text-[30px]" style={{ color: "#210702" }}>
          {c3110(lang, walkOnly ? "title_walk" : "title")}
        </h1>
        <div className="mt-4">
          <MagicLinkBox0611 next={needLink} lang={lang} onHasPassword={() => router.push(`/login?redirect=${encodeURIComponent(needLink)}&pwd=1`)} />
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-2xl px-4 pb-28 pt-5 md:pt-8" data-cand3110-loading="">
        <BackLink href="/posts" label={c3110(lang, "back")} />
        <Skeleton667 label={c3110(lang, "loading")} className="mt-4" blocks={[150, 70, 150, 110, 110, 110]} />
      </div>
    );
  }

  const paying = step !== "idle" && pay;
  const petsView667 = petsOf0612(post as never), petsNum667 = petsView667.count;
  const petName667 = petsNum667 > 1 ? "" : petsView667.pets[0]?.name || "";

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-28 pt-5 md:pt-8" data-cand3110="" style={{ colorScheme: "light" }}>
      <BackLink href="/posts" label={c3110(lang, "back")} />
      {/* 667 — vue « compare » du pack : l'en-tête en dégradé, « Qui gardera Rex ? », les dates et la ville, Rex. */}
      <div className="k667-hero k667-hero--grad mt-4" data-cand3110-post="">
        <div className="k667-hero-txt">
          <p className="k667-eyebrow">{ds667(lang, "cands_kicker")}</p>
          <h1>{petName667 ? ds667(lang, walkOnly ? "cands_title_walk" : "cands_title", { pet: petName667 }) : c3110(lang, walkOnly ? "title_walk" : "title")}</h1>
          {post && <p className="k667-hero-sub"><Tenu677 text={[svcLabel, slotLabel663 || dateLabel, post.location?.city].filter(Boolean).join(" · ")} /></p>}
        </div>
        <Rex667 pose="heart" size={136} eager />
      </div>
      {loadError && (
        <p className="mt-3 rounded-xl px-3 py-2 text-[13px] font-bold" style={{ background: "#FFEBDE", color: "#A82E06" }} role="alert">{loadError}</p>
      )}

      {/* Paiement sur la même page : résumé, garanties, encart carte Airwallex, repli sécurisé. */}
      {paying && (
        <div ref={panelRef} className="mt-4 scroll-mt-20 rounded-[28px] bg-white p-4 md:p-6" style={{ boxShadow: "0 10px 30px -14px rgba(124,34,4,.35)" }} data-cand3110-panel={step}>
          {step === "paid" ? (
            <>
              <p className="flex items-center gap-2 text-[20px] font-extrabold" style={{ color: "#077A38" }}>
                <AppIcon name="check" size={22} color="#077A38" />{c3110(lang, "paid_title")}
              </p>
              <p className="mt-1 text-[14px] leading-snug" style={{ color: "#210702" }}>{c3110(lang, "paid_sub", { name: pay.name })}</p>
              <div className="mt-3">
                <SignatureButton tone="sitter" icon="chat" label={c3110(lang, "paid_chat", { name: pay.name })} loading={writingId !== null} onClick={() => { const a = items.find((x) => applicationId(x) === pay.appId); if (a) void write(a); }} />
              </div>
              <p className="mt-2 text-center text-[12px] font-semibold" style={{ color: "#6A3825" }}>
                <Link href="/bookings?vue=demandes" className="underline underline-offset-2">{t("bookings_title")}</Link>
              </p>
            </>
          ) : (
            <>
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-[18px] font-extrabold leading-tight" style={{ color: "#210702" }}>{c3110(lang, "panel_title", { name: pay.name })}</p>
                {pay.amount > 0 && <p className="text-[22px] font-extrabold leading-none" style={{ color: "#A82E06" }} data-cand3110-amount="">{money(pay.amount, pay.currency, lang)}</p>}
              </div>
              {step === "wait" ? (
                <div className="mt-3"><PayWait667 bare lang={lang} bookingId={pay.bookingId} start={waitKind} onPaid={(i) => markPaid667(pay.bookingId, i || pay.intentId, pay.appId, pay)} onRetry={() => { const a = items.find((x) => applicationId(x) === pay.appId); if (a) void chooseAndPay(a, pay.bookingId); }} /></div>
              ) : (<>
              <p className="mt-1 text-[15px] leading-snug" style={{ color: "#6A3825" }}>{c3110(lang, "panel_sub", { name: pay.name })}</p>
              {guarantees(pay.name)}</>)}
              <div className="mt-3 min-h-[56px]">
                {(step === "accepting" || step === "intent") && (
                  <div className="flex items-center gap-2 text-[13px] font-bold" style={{ color: "#A82E06" }}>
                    <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />{c3110(lang, "preparing")}
                  </div>
                )}
                {step === "card" && (
                  <>
                    {!fallbackReady && !cardReady && (
                      <div className="mb-2 flex items-center gap-2 text-[12px] font-bold" style={{ color: "#8B553F" }} data-cand3110-card-loading="">
                        <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />{c3110(lang, "preparing")}
                      </div>
                    )}
                    <div id="awx-dropin-3110" className="rounded-xl" data-cand3110-dropin="" />
                  </>
                )}
                {step === "verify" && (
                  <EmailVerifyBox0412
                    lang={lang}
                    onVerified={() => {
                      const a = items.find((x) => applicationId(x) === pay.appId);
                      const bid = pay.bookingId;
                      setStep("idle");
                      if (a) void chooseAndPay(a, bid || undefined);
                    }}
                  />
                )}
                {payError && step !== "verify" && (
                  <p className="mt-2 rounded-xl px-3 py-2 text-[12px] font-bold" style={{ background: "#FFEBDE", color: "#A82E06" }} role="alert">{payError}</p>
                )}
                {step === "card" && fallbackReady && (
                  <div className="mt-3" data-cand3110-fallback="">
                    <p className="mb-2 text-[12px] leading-snug" style={{ color: "#6A3825" }}>{c3110(lang, "fallback_hint")}</p>
                    <SignatureButton tone="owner" icon="wallet" label={c3110(lang, "fallback")} price={pay.amount > 0 ? money(pay.amount, pay.currency, lang) : undefined} earns onClick={openSecurePage} />
                  </div>
                )}
                {step === "error" && (payError === p0412(lang, "err_already_paid") ? (
                  // 04/12 — déjà payé : réessayer ne sert à rien, on envoie vers les réservations.
                  <div className="mt-2">
                    <SignatureButton tone="owner" kind="secondary" icon="calendar" label={p0412(lang, "open_bookings")} href="/bookings?vue=demandes" />
                  </div>
                ) : (
                  <div className="mt-2">
                    <SignatureButton tone="owner" kind="secondary" icon="check" label={p0412(lang, "retry")} onClick={() => { const a = items.find((x) => applicationId(x) === pay.appId); setStep("idle"); if (a && a.status !== "rejected") void chooseAndPay(a); }} />
                  </div>
                ))}
              </div>
              <p className="mt-2 flex items-center justify-center gap-1 text-[13px] font-semibold" style={{ color: "#8B553F" }}>
                <AppIcon name="lock" size={12} color="#8B553F" />{c3110(lang, "secure")}
              </p>
              {/* 04/12 — jamais de cul-de-sac : le panneau se ferme (les boutons des autres candidats redeviennent actifs). */}
              {(step === "card" || step === "error" || step === "verify") && (
                <p className="mt-1 text-center">
                  <button type="button" className="min-h-[40px] text-[12px] font-bold underline underline-offset-2" style={{ color: "#6A3825" }} data-cand3110-close=""
                    onClick={() => { trackSiteEvent("cta_click", { label: "cand_panneau_fermer" }); setStep("idle"); setPay(null); setPayError(""); }}>
                    {p0412(lang, "panel_close")}
                  </button>
                </p>
              )}
            </>
          )}
        </div>
      )}

      {/* « dates à prévoir » : l'éditeur, pré-rempli par le composant, sur la même page. */}
      {post && tbd && step !== "paid" && (
        <div ref={datesRef} className="mt-4 scroll-mt-20 rounded-2xl p-3" style={{ background: "#FFEBDE", boxShadow: "inset 0 0 0 1.5px #CF3A0B" }} data-cand3110-dates="">
          <p className="flex items-start gap-1.5 text-[15px] font-extrabold leading-snug" style={{ color: "#A82E06" }}>
            <AppIcon name="calendar" size={17} color="#A82E06" /><span>{c3110(lang, "dates_title")}</span>
          </p>
          <p className="mt-1 text-[12px] leading-snug" style={{ color: "#6A3825" }}>{c3110(lang, "dates_sub")}</p>
          {!editingDates ? (
            <div className="mt-2"><SignatureButton tone="owner" icon="calendar" label={c3110(lang, "dates_cta")} onClick={() => setEditingDates(true)} /></div>
          ) : (
            <PostDatesEditor620 post={editorPost || post} lang={lang} onSaved={(u) => void onDatesSaved(u)} onCancel={() => setEditingDates(false)} startLabel={t("posts_start_label")} endLabel={t("posts_end_label")} applications={visible} />
          )}
        </div>
      )}

      {/* 667 — dates DÉJÀ posées, demande non payée : les changer ici, ancien et nouveau prix sous les yeux. Un
          gardien déjà choisi mais pas payé suit les nouvelles dates (réservation recalculée par le serveur). */}
      {canChangeDates && post && (
        <div ref={datesRef} className="mt-4 scroll-mt-20" data-changer-dates-667={editingDates ? "ouvert" : "ferme"}>
          {!editingDates ? (
            <button type="button" className="k667-row" data-cta-changer-dates-667="" onClick={() => { setPriceMoves([]); setDatesNote([]); setEditingDates(true); trackSiteEvent("cta_click", { label: "cand_changer_dates" }); }}>
              <span className="k667-tile" aria-hidden="true"><AppIcon name="calendar" size={20} color="currentColor" /></span>
              <span className="min-w-0 flex-1 text-left"><b className="block text-[16px] leading-snug">{u667(lang, "dates_change")}</b><span className="block text-[14px] leading-snug text-ink-muted"><Tenu677 text={[slotLabel663 || daySpan667(post.startDate, post.endDate, lang, { startDay: postDays667(post).start, endDay: postDays667(post).end }), billedLabel667(lang, post), petsNum667 > 1 && pt0612(lang, "m_n_animals", { n: petsNum667 }).replace(/ /g, "\u00A0")].filter(Boolean).join(" · ")} /></span></span>
              <span className="k667-chevron" aria-hidden="true" />
            </button>
          ) : (
            <PostDatesEditor620 post={post} lang={lang} onSaved={(u, m, r) => void onDatesSaved(u, m, r)} onCancel={() => setEditingDates(false)} startLabel={t("posts_start_label")} endLabel={t("posts_end_label")} applications={visible} />
          )}
          {!editingDates && <DatesNotes667 notes={datesNote} />}
          {!editingDates && priceMoves.length > 0 && <PriceMoves667 moves={priceMoves} apps={items} lang={lang} title={u667(lang, "dates_saved")} />}
        </div>
      )}

      {visible.length === 0 && !loadError ? (
        <div className="mt-6 rounded-2xl bg-white p-5 text-center" style={{ boxShadow: "0 6px 16px -10px rgba(33,7,2,.35)" }} data-cand3110-empty="">
          <AppIcon name="people" size={28} color="#CF3A0B" />
          <p className="mt-2 text-[17px] font-extrabold" style={{ color: "#210702" }}>{c3110(lang, "none_title")}</p>
          <p className="mt-1 text-[15px] leading-snug" style={{ color: "#6A3825" }}>{c3110(lang, "none_sub")}</p>
        </div>
      ) : (
        <>
          {/* 21/12 (contrat BOB) — « Qu'est-ce qui vous retient ? » en tête de la liste : rien tant que le serveur ne dit pas { ask: true }. */}
          {!!viewPostId && !paying && visible.some((x) => x.status === "pending") && <HesitationCard2112 postId={viewPostId} lang={lang} className="!mt-5" />}
          <p className="mt-6 flex flex-wrap items-baseline gap-x-1.5 font-display text-[20px] font-bold" style={{ color: "#210702" }}>
            {visible.length === 1 ? c3110(lang, "count_one") : c3110(lang, "count_many", { n: visible.length })}
            {!tbd && <span className="ml-auto text-[13.5px] font-semibold" style={{ color: "#6A3825", fontFamily: "inherit" }}>{ds667(lang, "totals_note")}</span>}
          </p>
          {favReady && visible.length > 0 && (
            <div className="k667-chips mt-3" role="group" aria-label={v655(lang, "row_fav")} data-fav-filter-0512={favOnly ? "fav" : "all"}>
              {([false, true] as const).map((onlyFav) => {
                const sel = favOnly === onlyFav;
                return (
                  <button key={String(onlyFav)} type="button" aria-pressed={sel} onClick={() => { setFavOnly(onlyFav); trackSiteEvent("cta_click", { label: onlyFav ? "cand_filtre_preferes" : "cand_filtre_tous" }); }}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap">
                    {onlyFav && <AppIcon name={favCount > 0 ? "heart-fill" : "heart"} size={16} color="currentColor" />}
                    {onlyFav ? v655(lang, "filter_fav", { n: favCount }) : v655(lang, "filter_all", { n: visible.length })}
                  </button>
                );
              })}
            </div>
          )}
          {favReady && favOnly && shown.length === 0 && (
            <div className="mt-3 rounded-2xl bg-white p-4 text-center" data-fav-empty-0512="">
              <span className="mx-auto grid h-11 w-11 place-items-center rounded-full" style={{ background: "#FFEBDE" }}><AppIcon name="heart" size={20} color="#CF3A0B" /></span>
              <p className="mt-2 text-[14px] font-semibold leading-snug" style={{ color: "#210702" }}>{v655(lang, "filter_empty")}</p>
              <button type="button" onClick={() => setFavOnly(false)} className="mt-3 inline-flex min-h-[44px] items-center justify-center rounded-full px-5 text-[14px] font-extrabold text-white" style={{ background: "#E53715" }}>{v655(lang, "filter_all", { n: visible.length })}</button>
            </div>
          )}
          {postPoint && mapPins.length > 0 && (
            <CandidatesMapBox0512
              home={postPoint}
              homeLabel={c3110(lang, "map_home")}
              pins={mapPins}
              ariaLabel={c3110(lang, "map_aria")}
              note={c3110(lang, "map_note")}
              onPick={onPinPick}
              onShown={onMapShown}
            />
          )}
          <ul className="mt-3 grid grid-cols-1 gap-2.5" data-cand3110-list={visible.length}>
            {(() => {
              // 24/11 (BOB, ordre de Daniel « fais le tri à sa place ») — repères « Le plus proche » et « Le moins cher »
              // parmi les candidats EN ATTENTE, seulement s'il y en a au moins deux et que le premier est seul en tête.
              const pend = visible.filter((x) => x.status === "pending" && x.pricing?.stale !== true);
              const kms = pend.map((x) => kmOf3110(x, postPoint)).filter((v): v is number => typeof v === "number");
              const tots = pend.map((x) => totalOf3110(x)).filter((v): v is number => typeof v === "number" && v > 0);
              const minKm = kms.length >= 2 ? Math.min(...kms) : null;
              const minTot = tots.length >= 2 ? Math.min(...tots) : null;
              badges2411.current = {
                km: minKm != null && kms.filter((v) => v === minKm).length === 1 ? minKm : null,
                total: minTot != null && tots.filter((v) => v === minTot).length === 1 ? minTot : null,
              };
              return null;
            })()}
            {shown.map((a) => {
              const id = applicationId(a);
              const { role, who } = applicationProvider(a);
              const firstName = nameOf(a);
              const tone = ROLE[role];
              const reviews = who?.reviewCount ?? who?.reviewsCount ?? who?.totalReviews ?? 0;
              const rating = typeof who?.rating === "number" && who.rating > 0 ? who.rating : 0;
              const km = kmOf3110(a, postPoint);
              const total = totalOf3110(a);
              const currency = pickCurrency667(a.pricing?.currency, post?.budgetCurrency, post?.currency);
              const stale = a.pricing?.stale === true;
              const indicative = a.pricing?.indicative === true || (tbd && total == null);
              const ownerUnit = a.pricing?.ownerUnitRate != null && a.pricing.ownerUnitRate > 0 ? a.pricing.ownerUnitRate : null;
              const unitRate = stale ? null : (ownerUnit ?? a.pricing?.appliedRate ?? a.pricing?.basePrice ?? null);
              const rateLabel = indicative && unitRate != null && unitRate > 0 ? `${moneyCompact(unitRate, currency, lang)}/${unitShort620(lang, unitOf(a))}` : "";
              const priceLabel = total != null ? money(total, currency, lang) : "";
              // 24/11 (BOB, question d'un propriétaire : « 184,80 € correspond à quoi ? ») — le total expliqué :
              // « 11 jours × 16,80 € » (tarif frais compris). Rien sans dates, pour une seule unité, ou si le tarif est à venir.
              const qty = Number(a.pricing?.quantity);
              // 667 — le tarif réel du gardien (frais compris), et seulement si « jours × tarif » tombe juste sur le total.
              const detailLabel = !indicative && !stale && qty > 1 && ownerUnit != null && exactTimes667(qty, ownerUnit, total)
                ? `${qtyLabel620(lang, qty, unitOf(a))} × ${money(ownerUnit, currency, lang)}`
                : "";
              const accepted = a.status === "accepted";
              const bk = accepted ? linkedBooking(a) : null;
              const isFocus = !!focusId && focusId === id;
              const isPick = pickId === id;
              const pid = String(who?.id || who?._id || "");
              const vid = videoOf0512(who);
              const err = errors[id];
              const chosenHere = pay?.appId === id && step === "paid";
              const avatar = who?.avatar && !brokenAvatars[id] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={who.avatar} alt="" className="h-[74px] w-[74px] shrink-0 rounded-[22px] object-cover" onError={() => setBrokenAvatars((m) => ({ ...m, [id]: true }))} />
              ) : (
                <span className="grid h-[74px] w-[74px] shrink-0 place-items-center rounded-[22px] font-display text-[26px] font-bold" style={{ background: tone.pale, color: tone.dark }}>{firstName.slice(0, 1).toUpperCase()}</span>
              );
              const canPay = !stale && (tbd || total != null) && !(bk?.paid) && !chosenHere;
              // 22/11 — « Proposer mon prix » : seulement sur une candidature en attente au total connu, si le serveur l'autorise.
              const offer = a.priceOffer2211View || null;
              // 663 (G7) — base de la saisie : le prix POUR LE PRESTATAIRE (serveur 663), sinon le total comme avant.
              const offerBase = offerInBase663(offer);
              const offerRate = offerRate663(offer, a.pricing);
              const offerCur = (offer?.currency || currency).toUpperCase();
              // Proposition envoyée : « 8,00 € (9,60 € frais compris) » — la base tapée, puis le total (mots de l'app).
              const offerSent = offerBase ? offerBaseOf663(offer, a.pricing, offerCur) : null;
              const offerPrice = offer?.amount != null && offer.amount > 0
                ? (offerSent ? w663(lang, "prix663_price_both", { price: money(offerSent.base, offerCur, lang), total: money(offerSent.total, offerCur, lang) }) : money(offer.amount, offerCur, lang))
                : "";
              // 661 — bornes de « Proposer un autre prix » (hausse permise si le serveur le dit) ; 663 — dites dans la base
              // tapée : les bornes du serveur sont des totaux, converties ici en prix de prestation.
              const offerB = offerBase ? offerBoundsBase663(offer, total, a.pricing, currency) : offerBounds661(offer, total);
              const offerTyped = offerId === id ? parseOffer663(offerText, currency) : null;
              // Avant l'envoi : prix de la prestation, frais de service, total — exactement ce que le serveur enregistrera
              // pour le total envoyé (8 → 8,00 + 1,60 = 9,60).
              const offerRows = offerTyped == null ? null : offerSplit663(offerBase ? offerTotalFromBase663(offerTyped, offerRate, currency) : offerTyped, offerRate, currency);
              // 663 (lot PRIX — cahier de Daniel §4) — avec la vue 663 du serveur, « Proposer un autre prix » reste possible
              // APRÈS le choix du candidat tant que rien n'est payé (le serveur le dit : `canOffer`) ; serveur d'avant : en
              // attente seulement, comme avant.
              const v663 = offer?.v663 === true;
              const unpaidChosen = accepted && !(bk?.paid || chosenHere);
              const canOffer = offer?.canOffer === true && (a.status === "pending" || (v663 && accepted)) && !tbd && total != null && !stale && !(bk?.paid || chosenHere);
              const offerNote = !offer?.status || (accepted && !v663) || bk?.paid || chosenHere ? ""
                // 663 — mêmes mots que l'app : « Proposition envoyée · En attente de réponse ».
                : offer.status === "pending" ? w663(lang, "prix663_wait_title")
                : offer.status === "accepted" ? c3110(lang, "offer_accepted", { name: firstName, price: offerPrice })
                : offer.status === "declined" ? c3110(lang, "offer_declined", { name: firstName })
                : offer.status === "expired" ? c3110(lang, "offer_expired", { price: offerPrice })
                : offer.status === "cancelled" ? c3110(lang, "offer_cancelled") : "";
              const offerGood = offer?.status === "pending" || offer?.status === "accepted";
              // 05/12 (audit P2 n°9 / #11, #29) — proposition en attente : échéance écrite, et « Choisir » dit qu'il paie le prix
              // affiché et annule la proposition (le serveur l'annule : services/priceOffer2211.dropNegotiated).
              const offerWait = offer?.status === "pending" && (a.status === "pending" || (v663 && accepted)) && !(bk?.paid || chosenHere);
              // 663 — « Tu as proposé 8,00 €. C'est à Marc de répondre. »
              const offerWho = offerWait && offerPrice ? w663(lang, "prix663_wait_who", { price: offerPrice, name: firstName }) : "";
              const offerUntil = offerWait && offer?.expiresAt ? fmtWhen0512(offer.expiresAt) : "";
              // 22/11 (lot B) — « payer plus tard » : bouton si le serveur l'autorise ; état « réservé jusqu'au … » ensuite.
              const later = a.payLater2211View || null;
              const held = accepted && later?.status === "waiting" && !!later.deadline && !(bk?.paid || chosenHere);
              // 663 (D12) — « sam. 13 déc. à 17 h 54 » en français.
              const heldDate = held && later?.deadline ? whenText663(new Date(later.deadline), lang, { weekday: true, locale: locale667(lang) }) : "";
              const canLater = later?.canReserve === true && a.status === "pending" && !tbd && total != null && !stale && !(bk?.paid || chosenHere);
              // 663 — bouton principal : « Choisir à 12,00 € » (candidat en attente) puis « Payer 12,00 € » (candidat choisi,
              // pas encore payé). Aucun paiement ne part tout seul : c'est toujours cet appui qui ouvre la page de carte.
              const mainLabel = held ? c3110(lang, "later_pay")
                : accepted ? (priceLabel ? s663(lang, "pay_price", { price: priceLabel }) : c3110(lang, "pay"))
                : tbd ? c3110(lang, "dates_first")
                : offerWait ? c3110(lang, "choose_now")
                : priceLabel ? w663(lang, "prix663_choose_at", { price: priceLabel }) : c3110(lang, "choose_pay", { name: firstName });
              const mainPrice = (held || (offerWait && !accepted)) && priceLabel ? priceLabel : "";
              const payBusy = step === "card" || step === "accepting" || step === "intent";
              const open = rowOpen(a);
              // 04/12 — bouton grisé : la raison est écrite sous le bouton (hors « tarif à venir », déjà expliqué au toucher).
              const whyOff = bk?.paid || chosenHere || stale ? ""
                : !tbd && total == null ? p0412(lang, "why_no_price")
                : step === "card" ? p0412(lang, "why_busy") : "";
              return (
                <Fragment key={id}>
                {firstFarId === id && (
                  <li className="col-span-full mt-1 flex items-center gap-1.5 text-[13px] font-extrabold" style={{ color: "#6A3825" }} data-cand3110-far="">
                    <AppIcon name="pin" size={15} color="#6A3825" />{units667(c3110(lang, "far_title", { km: FAR_KM_2211 }), lang)}
                  </li>
                )}
                <li id={`application-${id}`} className="flex min-w-0 scroll-mt-20 flex-col rounded-[26px] bg-white p-3.5 md:p-4" data-candidate-3110={role} data-candidate-km={km ?? ""} data-candidate-total={total ?? ""} data-cand-open-0512={open ? "1" : "0"}
                    style={{ boxShadow: isFocus || isPick || open ? "0 0 0 2px #C73210, 0 10px 24px -16px rgba(124,34,4,.35)" : "0 8px 24px -16px rgba(124,34,4,.3)" }}>
                  {/* 05/12 (retouche BOB) — LIGNE REPLIÉE COMPACTE (~100 px) : photo (+ lecture posée dessus), prénom, UNE ligne
                      d'infos courtes, au plus UN badge ; à droite le total et le chevron ; cœur discret. Le reste est dans la fiche. */}
                  <div className="flex items-center gap-2.5" data-cand-head-0512="">
                    <span className="relative shrink-0">
                      {pid ? <a href={`/p/${role}/${pid}?cand=${encodeURIComponent(id)}`} aria-label={firstName} className="block rounded-[22px]" onClick={(e) => { e.stopPropagation(); trackSiteEvent("cta_click", { label: "cand_profil" }); }}>{avatar}</a> : avatar}
                      {vid && (role === "sitter" || role === "walker") && (
                        <VideoDot0512 role={role} name={firstName} attrs={{ "data-cand-play-0512": id }}
                          onPlay={() => { setOpenRows((m) => ({ ...m, [id]: true })); setVideoStart((m) => ({ ...m, [id]: Date.now() })); if (!open) seen0512(id); window.setTimeout(() => { try { document.querySelector(`#cand-body-${CSS.escape(id)} [data-video-0512]`)?.scrollIntoView({ behavior: "smooth", block: "center" }); } catch { /* rien */ } }, 80); }} />
                      )}
                    </span>
                    <button type="button" className="flex min-h-[44px] min-w-0 flex-1 items-center gap-1.5 rounded-xl text-left outline-none focus-visible:ring-2 focus-visible:ring-[#CF3A0B]" aria-expanded={open} aria-controls={`cand-body-${id}`} onClick={() => toggleRow(id, open)} data-cand-row-0512="">
                      <span className="block min-w-0 flex-1">
                        <span className="flex min-w-0 items-center gap-1.5 break-words font-display text-[17.5px] font-bold leading-tight" style={{ color: "#210702" }}>{firstName}{who?.identityVerified && <span className="inline-flex shrink-0" role="img" aria-label={t("trust_id_title")} title={t("trust_id_title")}><AppIcon name="shield-check" size={17} color="#08753B" /></span>}</span>
                        <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[14px] font-semibold leading-snug" style={{ color: "#6A3825" }} data-cand-info-0512="">
                          {km != null ? <span className="whitespace-nowrap">{units667(v655(lang, "row_km", { km }), lang)}</span> : (who?.city || who?.location?.city) ? <span className="whitespace-nowrap">{who?.city || who?.location?.city}</span> : null}
                          {km != null || who?.city || who?.location?.city ? <span aria-hidden="true">·</span> : null}
                          <span className="whitespace-nowrap">{rating > 0 ? `★ ${rating.toFixed(1)}` : v655(lang, "row_new")}</span>
                        </span>
                        {(() => {
                          const closest = a.status === "pending" && km != null && badges2411.current.km === km;
                          const cheapest = !closest && a.status === "pending" && total != null && badges2411.current.total === total;
                          if (closest) return <span className="mt-1 inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[13px] font-extrabold" style={{ background: "#E4FAED", color: "#077A38" }} data-badge-2411="closest"><AppIcon name="pin" size={11} color="#077A38" />{c3110(lang, "badge_closest")}</span>;
                          if (cheapest) return <span className="mt-1 inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[13px] font-extrabold" style={{ background: "#FFEFD1", color: "#6C3800" }} data-badge-2411="cheapest"><AppIcon name="coins" size={11} color="#6C3800" />{c3110(lang, "badge_cheapest")}</span>;
                          return null;
                        })()}
                      </span>
                      {priceLabel ? (
                        <span className="shrink-0 text-right">
                          <span className="block whitespace-nowrap text-[18px] font-extrabold leading-tight" style={{ color: "#210702" }} data-total-3110="">{priceLabel}</span>
                          <span className="flex items-center justify-end gap-0.5 text-[12px] font-bold uppercase tracking-wide" style={{ color: "#8B553F" }}>{c3110(lang, "total")}<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" className="shrink-0 transition-transform duration-200" style={{ transform: open ? "rotate(180deg)" : "none" }} data-cand-chev-0512=""><path d="M6 9l6 6 6-6" fill="none" stroke="#A82E06" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
                        </span>
                      ) : rateLabel ? (
                        <span className="shrink-0 text-right">
                          <span className="block whitespace-nowrap text-[15px] font-extrabold leading-tight" style={{ color: "#A82E06" }} data-rate-3110="">{rateLabel}</span>
                          <span className="flex items-center justify-end gap-0.5 text-[12px] font-bold uppercase tracking-wide" style={{ color: "#8B553F" }}>{c3110(lang, "rate")}<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" className="shrink-0 transition-transform duration-200" style={{ transform: open ? "rotate(180deg)" : "none" }} data-cand-chev-0512=""><path d="M6 9l6 6 6-6" fill="none" stroke="#A82E06" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
                        </span>
                      ) : (
                        <span className="flex max-w-[96px] shrink-0 items-center gap-0.5 text-right text-[12px] font-extrabold leading-tight" style={{ color: "#A82E06" }}>{c3110(lang, "stale")}<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" className="shrink-0 transition-transform duration-200" style={{ transform: open ? "rotate(180deg)" : "none" }} data-cand-chev-0512=""><path d="M6 9l6 6 6-6" fill="none" stroke="#A82E06" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
                      )}
                    </button>
                    {pid && (role === "sitter" || role === "walker") && <FavHeart0512 id={pid} role={role} name={firstName} where="ligne" size={44} quiet className="shrink-0" />}
                  </div>
                  {/* 27/12 — le dernier message du candidat, visible même ligne repliée, et « Répondre » juste dessous.
                      Pas de message → rien n'est monté : la carte ne change pas. */}
                  {(() => {
                    const pm = providerMessageOf2712(a);
                    return pm ? <CandMessage2712 message={pm} name={firstName} role={role} className="mt-3" onSend={(text) => replySend2712(a, text)} /> : null;
                  })()}
                  {open && (
                  <div id={`cand-body-${id}`} data-cand-body-0512="">
                  <div className="mt-3 flex flex-wrap items-center gap-1" data-cand-badges-0512="">
                    {dayPill0101 && (
                      <span className="inline-flex max-w-full items-center gap-1 rounded-full px-2 py-0.5 text-[13px] font-bold" style={{ background: "#FFF2E7", color: "#6A3825" }} data-dates-0101="">
                        <AppIcon name="calendar" size={11} color="#6A3825" /><Tenu677 text={dayPill0101} />
                      </span>
                    )}
                    {detailLabel && <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[13px] font-bold" style={{ background: "#FFF2E7", color: "#6A3825" }} data-detail-2411="">{detailLabel}</span>}
                    {vid && (role === "sitter" || role === "walker") && <VideoBadge0512 role={role} sec={vid.durationSec} />}
                    <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[13px] font-bold" style={{ background: tone.pale, color: tone.dark }}>
                      <AppIcon name={role === "walker" ? "walker" : "home"} size={11} color={tone.dark} />{t(role === "walker" ? "role_walker" : "role_sitter")}
                    </span>
                    {who?.identityVerified && (
                      <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[13px] font-bold" style={{ background: "#CFF5DF", color: "#077A38" }}>
                        <AppIcon name="shield-check" size={11} color="#077A38" />{t("trust_id_title")}
                      </span>
                    )}
                    {rating > 0 && reviews > 0 && <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[13px] font-bold" style={{ background: "#FFEFD1", color: "#6C3800" }}>★ {rating.toFixed(1)} · {reviews}</span>}
                    {rating <= 0 && <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[13px] font-bold" style={{ background: "#FFF2E7", color: "#6A3825" }}>{c3110(lang, "new_here")}</span>}
                    {who?.hasVehicle === true && (
                      post?.ownerNoCar === true ? (
                        <span data-vehicle-1011="pickup" className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[13px] font-extrabold text-white" style={{ background: "#E53715" }}>
                          <AppIcon name="route" size={12} color="#fff" />{k1011(lang, "vehicle_pickup")}
                        </span>
                      ) : (
                        <span data-vehicle-1011="badge" className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[13px] font-bold" style={{ background: "#FFECDF", color: "#A82E06" }}>
                          <AppIcon name="route" size={12} color="#A82E06" />{k1011(lang, "vehicle_badge")}
                        </span>
                      )
                    )}
                    {isFocus && a.status === "pending" && <span className="rounded-full px-2 py-0.5 text-[13px] font-bold text-white" style={{ background: "#E53715" }}>{t("c1610_new")}</span>}
                  </div>
                  {vid && pid && (role === "sitter" || role === "walker") && (
                    <PresentationVideo0512 video={vid} name={firstName} role={role} providerId={pid} where="cand" start={videoStart[id] || 0} className="mt-3" />
                  )}
                  {a.description && a.description.trim() && (
                    <p className="mt-2 line-clamp-3 whitespace-pre-wrap text-[15px] leading-snug" style={{ color: "#210702" }}>{quote667(a.description.trim(), lang)}</p>
                  )}
                  <div className="pt-3">
                    {/* 05/12 (Daniel : « consulter le profil, lui parler sur le chat, que ce soit facile ») — deux boutons de même
                        largeur en tête : « Voir le profil » (même onglet depuis le 05/12 : profil avec « Choisir » et « ← Mes candidats ») et « Lui parler » (zone de question, ou « Lui écrire » une
                        fois réservé). Ils remplacent le lien « Voir le profil » du bas et le bouton « Lui parler avant de réserver ». */}
                    {(() => {
                      const talk = !(bk?.paid || chosenHere) && (!held || !!pid);
                      if (!pid && !talk) return null;
                      return (
                        <div className={`mb-2 grid gap-2 ${pid && talk ? "grid-cols-2" : "grid-cols-1"}`} data-cand-top-0512="">
                          {pid && (
                            <a href={`/p/${role}/${pid}?cand=${encodeURIComponent(id)}`} data-cand-profile-0512="" aria-label={`${c3110(lang, "profile")} · ${firstName}`}
                              className="hps-btn relative inline-flex min-h-[46px] w-full min-w-0 cursor-pointer select-none items-center justify-center gap-2 overflow-hidden rounded-[24px] px-2.5 transition-transform active:scale-[0.97]"
                              style={{ background: tone.pale, color: tone.dark }}
                              onClick={() => trackSiteEvent("cta_click", { label: "cand_profil" })}>
                              <AppIcon name="profile" size={18} color={tone.dark} />
                              <span className="min-w-0 whitespace-nowrap text-center font-display text-[14px] font-bold leading-[1.15]">{c3110(lang, "profile_short")}</span>
                            </a>
                          )}
                          {talk && (
                            <div className="min-w-0" data-ask-3110="btn">
                              {held ? (
                                <SignatureButton tone={role} kind="secondary" icon="chat" label={c3110(lang, "later_write")} loading={writingId === id} disabled={writingId !== null} onClick={() => void write(a)} className="!gap-2 !px-2.5 whitespace-nowrap" ariaLabel={`${c3110(lang, "later_write")} · ${firstName}`} />
                              ) : (
                                <SignatureButton tone={role} kind="secondary" icon="chat" label={c3110(lang, "talk_btn")} disabled={askBusy} onClick={() => askOpen(a)} className="!gap-2 !px-2.5 whitespace-nowrap" ariaLabel={c3110(lang, "ask_btn", { name: firstName })} />
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })()}
                    {/* 05/11 — « Poser une question à <prénom> » AVANT de payer : bouton → zone sous la carte (3 questions prêtes +
                        champ libre) → « Question envoyée · la réponse arrive par e-mail » + « Voir la conversation ». */}
                    {!(bk?.paid || chosenHere) && (askId === id ? (
                      <div className="mb-2 rounded-xl p-3" style={{ background: tone.pale }} data-ask-3110="open">
                        <p className="text-[13px] font-extrabold leading-snug" style={{ color: tone.dark }}>{c3110(lang, "ask_title", { name: firstName })}</p>
                        <p className="mt-0.5 text-[13px] font-semibold leading-snug" style={{ color: "#6A3825" }}>{c3110(lang, "ask_hint", { name: firstName })}</p>
                        <div className="mt-2 flex flex-wrap gap-1.5" data-ask-3110-questions="">
                          {questionsFor(a).map((q) => (
                            <button key={q} type="button" className="min-h-[36px] max-w-full rounded-2xl bg-white px-3 py-1.5 text-left text-[14px] font-bold leading-snug" style={{ color: tone.dark, boxShadow: askText === q ? `0 0 0 2px ${tone.dark}` : `inset 0 0 0 1px ${tone.dark}` }} onClick={() => { setAskText(q); trackSiteEvent("cta_click", { label: "cand_parler_pret" }); try { askRef.current?.focus({ preventScroll: true }); } catch { /* sans focus */ } }}>
                              {q}
                            </button>
                          ))}
                        </div>
                        <textarea ref={askRef} value={askText} onChange={(e) => setAskText(e.target.value)} rows={2} maxLength={1000} placeholder={c3110(lang, "ask_placeholder")} aria-label={c3110(lang, "ask_title", { name: firstName })}
                          className="mt-2 w-full resize-none rounded-xl bg-white px-3 py-2 text-[14px] leading-snug outline-none placeholder:text-[#8B553F]" style={{ color: "#210702", boxShadow: `inset 0 0 0 1px ${tone.dark}` }} data-ask-3110-input="" />
                        <div className="mt-2 flex items-center gap-3">
                          <div className="min-w-0 flex-1">
                            <SignatureButton tone={role} icon="chat" label={askBusy ? c3110(lang, "ask_sending") : c3110(lang, "ask_send")} loading={askBusy} disabled={!askText.trim() || askBusy} onClick={() => void askSend(a)} />
                          </div>
                          <button type="button" className="min-h-[36px] shrink-0 text-[12px] font-bold underline-offset-2 hover:underline" style={{ color: "#6A3825" }} onClick={() => { setAskId(null); setAskText(""); }}>{c3110(lang, "ask_close")}</button>
                        </div>
                      </div>
                    ) : askSent[id] ? (
                      <div className="mb-2 rounded-xl px-3 py-2" style={{ background: "#CFF5DF" }} data-ask-3110="sent">
                        <p className="flex items-start gap-1.5 text-[14px] font-bold leading-snug" style={{ color: "#077A38" }}>
                          <AppIcon name="check" size={14} color="#077A38" /><span>{c3110(lang, "ask_sent")}</span>
                        </p>
                        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] font-bold" style={{ color: tone.dark }}>
                          <Link href={`/chat?c=${encodeURIComponent(askSent[id])}`} className="min-h-[32px] leading-[32px] underline underline-offset-2" onClick={() => trackSiteEvent("cta_click", { label: "cand_question_conv" })}>{c3110(lang, "ask_see")}</Link>
                        </p>
                      </div>
                    ) : null)}
                    {bk?.paid || chosenHere ? (
                      <p className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-[13px] font-bold" style={{ background: "#CFF5DF", color: "#077A38" }}>
                        <AppIcon name="check" size={15} color="#077A38" />{t("bookings_payment_received")}
                      </p>
                    ) : (
                      <>
                        {accepted && !held && <p className="mb-1.5 text-[13px] font-extrabold leading-snug" style={{ color: "#A82E06" }} data-prix663-chosen="">{unpaidChosen ? w663(lang, "prix663_chosen_title", { name: firstName }) : c3110(lang, "chosen")}</p>}
                        {held && (
                          <div className="mb-2 rounded-xl px-3 py-2" style={{ background: "#CFF5DF" }} data-later-2211="held">
                            <p className="flex items-start gap-1.5 text-[13px] font-extrabold leading-snug" style={{ color: "#077A38" }}>
                              <AppIcon name="check" size={15} color="#077A38" /><span>{c3110(lang, "later_held", { date: heldDate })}</span>
                            </p>
                            <p className="mt-0.5 text-[13px] font-semibold leading-snug" style={{ color: "#6A3825" }}>{c3110(lang, "later_held_sub", { name: firstName })}</p>
                          </div>
                        )}
                        {/* 05/12 (audit P2 n°9) — proposition en attente : AU-DESSUS de « Choisir », avec son échéance. */}
                        {offerNote && offerWait && (
                          <p className="mb-2 flex items-start gap-1.5 rounded-xl px-3 py-2 text-[14px] font-bold leading-snug" style={offerGood ? { background: "#CFF5DF", color: "#077A38" } : { background: "#FFEBDE", color: "#A82E06" }} data-offer-2211={offer?.status || ""}>
                            {offerGood && <AppIcon name="check" size={14} color="#077A38" />}<span data-prix663-wait="">{offerNote}{offerWho ? <span className="block font-semibold" data-prix663-who="">{offerWho}</span> : null}{offerUntil ? <span className="block font-semibold" data-offer-until-0512="">{c3110(lang, "offer_wait_until", { date: offerUntil })}</span> : null}</span>
                          </p>
                        )}
                        <SignatureButton
                          tone="owner"
                          icon="wallet"
                          label={mainLabel}
                          price={mainPrice || undefined}
                          loading={busyId === id}
                          disabled={!canPay || (busyId !== null && busyId !== id) || payBusy || laterBusy}
                          disabledReason={stale ? d620(lang, "cand_stale_hint") : whyOff || undefined}
                          earns={!tbd}
                          className="cand-choisir-0101"
                          onClick={() => void chooseAndPay(a)}
                          ariaLabel={`${offerWait && !accepted ? `${c3110(lang, "choose_pay", { name: firstName })} · ${c3110(lang, "choose_now")}` : accepted || held ? mainLabel : `${c3110(lang, "choose_pay", { name: firstName })}`}${priceLabel && !(accepted && !held) ? ` · ${priceLabel}` : ""}`}
                        />
                        {whyOff && (
                          <p className="mt-1.5 text-[14px] font-semibold leading-snug" style={{ color: "#6A3825" }} data-cand3110-why="">{whyOff}</p>
                        )}
                        {offerWait && !tbd && canPay && priceLabel && (
                          // 663 — candidat déjà choisi : payer maintenant = payer le prix affiché, pas le prix proposé.
                          <p className="mt-1.5 text-[14px] font-semibold leading-snug" style={{ color: "#A82E06" }} data-offer-choose-note-0512="">{accepted ? s663(lang, "pay_now_note", { price: priceLabel }) : c3110(lang, "offer_choose_note", { price: priceLabel })}</p>
                        )}
                        {/* 22/11 (lot B) — second bouton, plus discret : réserver sans carte, payer dans le délai annoncé. */}
                        {canLater && laterId !== id && (
                          <div className="mt-2" data-later-2211="btn">
                            <SignatureButton tone="owner" kind="secondary" icon="calendar" label={c3110(lang, "later_btn", { name: firstName })} disabled={busyId !== null || payBusy || laterBusy} onClick={() => laterOpen(a)} />
                          </div>
                        )}
                        {canLater && laterId === id && (
                          <div className="mt-2 rounded-xl p-3" style={{ background: "#FFEBDE" }} data-later-2211="confirm">
                            <p className="text-[13px] font-bold leading-snug" style={{ color: "#210702" }}>{c3110(lang, "later_text", { name: firstName, hours: later?.holdHours ?? 48 })}</p>
                            <div className="mt-2 flex items-center gap-3">
                              <div className="min-w-0 flex-1">
                                <SignatureButton tone="owner" icon="check" label={laterBusy ? c3110(lang, "later_busy") : c3110(lang, "later_confirm")} loading={laterBusy} disabled={laterBusy || busyId !== null || payBusy} onClick={() => void laterConfirm(a)} />
                              </div>
                              <button type="button" className="min-h-[36px] shrink-0 text-[12px] font-bold underline-offset-2 hover:underline" style={{ color: "#6A3825" }} disabled={laterBusy} onClick={() => setLaterId(null)}>{c3110(lang, "ask_close")}</button>
                            </div>
                          </div>
                        )}
                        {later?.status === "released" && a.status === "pending" && (
                          <p className="mt-2 rounded-xl px-3 py-2 text-[14px] font-bold leading-snug" style={{ background: "#FFEBDE", color: "#A82E06" }} data-later-2211="released">{c3110(lang, "later_released")}</p>
                        )}
                      </>
                    )}
                    {/* 22/11 — état de la proposition de prix (en attente / acceptée / refusée / sans réponse). */}
                    {offerNote && !offerWait && (
                      <p className="mt-2 flex items-start gap-1.5 rounded-xl px-3 py-2 text-[14px] font-bold leading-snug" style={offerGood ? { background: "#CFF5DF", color: "#077A38" } : { background: "#FFEBDE", color: "#A82E06" }} data-offer-2211={offer?.status || ""}>
                        {offerGood && <AppIcon name="check" size={14} color="#077A38" />}<span>{offerNote}{offerUntil ? <span className="block font-semibold" data-offer-until-0512="">{c3110(lang, "offer_wait_until", { date: offerUntil })}</span> : null}</span>
                      </p>
                    )}
                    {canOffer && offerId === id && (
                      <div className="mt-2 rounded-xl p-3" style={{ background: tone.pale }} data-offer-2211="open" data-offer-base-663={offerBase ? "prestation" : "total"}>
                        <p className="text-[13px] font-extrabold leading-snug" style={{ color: tone.dark }}>{c3110(lang, "offer_title", { name: firstName })}</p>
                        {/* 663 (G7) — « Le prix pour Paul, entre 2,40 € et 18,00 €. Les frais de service s'ajoutent : tu vois le
                            total avant d'envoyer. » (mots de l'app, bornes en prix de prestation). Serveur d'avant : le total. */}
                        <p className="mt-0.5 text-[13px] font-semibold leading-snug" style={{ color: "#6A3825" }} data-offer-hint-663="">
                          {offerBase
                            ? w663(lang, offerB.raise ? "prix663_base_hint" : "prix663_base_hint_lower", { name: firstName, min: money(offerB.min ?? 0, currency, lang), max: money(offerB.max ?? 0, currency, lang) })
                            : offerB.raise
                            ? c3110(lang, "offer_hint_raise", { name: firstName, min: money(offerB.min ?? 0, currency, lang), max: money(offerB.max ?? 0, currency, lang) })
                            : c3110(lang, "offer_hint", { name: firstName, min: money(offer?.minAmount ?? 0, currency, lang), max: money(offer?.currentTotal ?? total ?? 0, currency, lang) })}
                        </p>
                        <div className="mt-2 flex items-center gap-2 rounded-xl bg-white px-3" style={{ boxShadow: `inset 0 0 0 1px ${tone.dark}` }}>
                          {/* 663 — dès qu'on retape un montant, le refus du montant précédent (« trop bas »…) s'efface : il ne
                              doit pas rester sous un nouveau prix valable. Un message avec une action (recharger, lui parler) reste. */}
                          <input ref={offerRef} value={offerText} onChange={(e) => { setOfferText(e.target.value); if (err && (errAct[id] || "none") === "none") setErrors((er) => ({ ...er, [id]: "" })); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void offerSend(a); } }}
                            type="text" inputMode="decimal" autoComplete="off" maxLength={9}
                            placeholder={offerBase ? w663(lang, "prix663_base_label", { name: firstName }) : c3110(lang, "offer_label")} aria-label={offerBase ? w663(lang, "prix663_base_label", { name: firstName }) : c3110(lang, "offer_label")}
                            className="min-h-[44px] w-full min-w-0 flex-1 bg-transparent text-[16px] font-bold outline-none placeholder:font-semibold placeholder:text-[#8B553F]" style={{ color: "#210702" }} data-offer-2211-input="" />
                          <span className="shrink-0 text-[13px] font-extrabold" style={{ color: tone.dark }}>{currency}</span>
                        </div>
                        {/* 663 (cahier de Daniel §4) — avant l'envoi : prix de la prestation (ce que reçoit le prestataire), frais de
                            service, total payé. G7 : le montant saisi EST le prix de la prestation ; les frais s'ajoutent. Mêmes
                            mots que l'app. */}
                        {offerRows && (
                          <dl className="mt-2 space-y-1 rounded-xl bg-white px-3 py-2" style={{ boxShadow: "0 8px 24px -16px rgba(124,34,4,.28)" }} data-offer-661-preview="" data-prix663-rows="">
                            <div className="flex items-baseline justify-between gap-3">
                              <dt className="min-w-0 text-[12.5px] font-semibold leading-snug" style={{ color: "#210702" }}>{w663(lang, "prix663_row_base")}<span className="block text-[13px] font-semibold" style={{ color: "#6A3825" }}>{w663(lang, "prix663_row_base_hint", { name: firstName })}</span></dt>
                              <dd className="shrink-0 text-[13px] font-extrabold" style={{ color: "#210702" }} data-offer-661-net="">{money(offerRows.base, currency, lang)}</dd>
                            </div>
                            <div className="flex items-baseline justify-between gap-3">
                              <dt className="text-[12.5px] font-semibold leading-snug" style={{ color: "#210702" }}>{w663(lang, "prix663_row_fee")}</dt>
                              <dd className="shrink-0 text-[13px] font-extrabold" style={{ color: "#210702" }} data-prix663-fee="">{money(offerRows.fee, currency, lang)}</dd>
                            </div>
                            <div className="flex items-baseline justify-between gap-3 border-t pt-1" style={{ borderColor: "#FFD5BB" }}>
                              <dt className="text-[13px] font-extrabold leading-snug" style={{ color: "#A82E06" }}>{w663(lang, "prix663_row_total")}</dt>
                              <dd className="shrink-0 text-[14px] font-extrabold" style={{ color: "#A82E06" }} data-offer-661-total="">{money(offerRows.total, currency, lang)}</dd>
                            </div>
                          </dl>
                        )}
                        {/* 05/12 (audit #32) — bouton plein, sur toute la largeur (titre sur une ligne), « Fermer » dessous. */}
                        <div className="mt-2 flex flex-col items-stretch gap-1">
                          <div className="min-w-0">
                            <SignatureButton tone={role} icon="wallet" label={offerBusy ? c3110(lang, "offer_sending") : c3110(lang, "offer_send")} loading={offerBusy} disabled={offerBusy} onClick={() => void offerSend(a)} className="whitespace-nowrap" />
                          </div>
                          <button type="button" className="mx-auto min-h-[36px] shrink-0 text-[12px] font-bold underline-offset-2 hover:underline" style={{ color: "#6A3825" }} onClick={() => { setOfferId(null); setOfferText(""); setErrors((er) => ({ ...er, [id]: "" })); }}>{c3110(lang, "ask_close")}</button>
                        </div>
                      </div>
                    )}
                    {canOffer && offerId !== id && (
                      // 663 — le deuxième choix simple, sous « Choisir à … » / « Payer … » : « Proposer un autre prix ».
                      <div className="mt-2">
                        <button type="button" disabled={offerBusy || busyId !== null} onClick={() => offerOpen(a)} data-offer-2211="btn" data-prix663-offer={accepted ? "chosen" : "candidate"}
                          className="k667-btn k667-btn--soft k-owner !min-h-[46px] !text-[15px] disabled:opacity-60">
                          <AppIcon name="coins" size={16} color="#A82E06" />
                          <span>{w663(lang, "prix663_offer_btn")}</span>
                        </button>
                      </div>
                    )}
                    {err && (
                      <div className="mt-2 rounded-xl px-3 py-2" style={{ background: "#FFEBDE" }} data-offer-err-0512={errAct[id] || "none"}>
                        <p className="text-[14px] font-bold leading-snug" style={{ color: "#A82E06" }} role="alert">{err}</p>
                        {/* 05/12 (audit P1 n°4) — l'action qui a un sens pour ce refus, à côté du message. */}
                        {errAct[id] === "talk" && !(bk?.paid || chosenHere) && askId !== id && (
                          <button type="button" className="mt-1 min-h-[36px] text-[12px] font-extrabold underline underline-offset-2" style={{ color: tone.dark }}
                            onClick={() => { setErrors((er) => ({ ...er, [id]: "" })); setErrAct((m) => ({ ...m, [id]: "none" })); held ? void write(a) : askOpen(a); }} data-offer-err-action="talk">
                            {c3110(lang, "talk_btn")}
                          </button>
                        )}
                        {errAct[id] === "reload" && (
                          <button type="button" className="mt-1 min-h-[36px] text-[12px] font-extrabold underline underline-offset-2" style={{ color: "#A82E06" }}
                            onClick={() => { setErrors((er) => ({ ...er, [id]: "" })); setErrAct((m) => ({ ...m, [id]: "none" })); void load(); }} data-offer-err-action="reload">
                            {c3110(lang, "offer_err_reload")}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  </div>
                  )}
                </li>
                </Fragment>
              );
            })}
          </ul>
          {!tbd && pendingCount > 0 && step === "idle" && shown.length > 0 && (
            <div className="mt-4 rounded-2xl bg-white p-3" style={{ boxShadow: "0 6px 16px -10px rgba(33,7,2,.35)" }}>{guarantees(nameOf(shown[0]))}</div>
          )}
        </>
      )}
    </div>
  );
}

export default OwnerCandidatesPay3110;
