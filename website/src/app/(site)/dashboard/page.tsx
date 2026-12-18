"use client";

import { PetHeadText0612, PetNudge0612, PetThumbs0612, petHead0612, petsOf0612, useSpeciesLabel0612 } from "@/components/Pet0612";
import { MyProfiles0512 } from "@/components/MyProfiles0512";
import { MyVideoBlock0512 } from "@/components/MyVideoBlock0512";
import Link from "@/components/SiteLink";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useT } from "@/lib/i18n/LanguageProvider";
import {
  ApiError, AuthUser, AuthRole, Booking, type ApplicationItem, type RequestPost, type UserProfile,
  applicationId, applicationProvider, clearAuth, getConversations, getMyApplications, getMyBookings,
  getMyPosts, getMyProfile, getMyRoles, getRequestPosts, getStoredUser, postId as postIdOf, redeemPromo, switchRole,
} from "@/lib/api";
import { useSocket, useSocketEvent } from "@/lib/useSocket";
// 664 (13/12) — mêmes dossiers, mêmes états et même compte d'actions que la page Réservations.
import { buildHub664 } from "@/lib/hub664";
import { bookingWhen664 } from "@/lib/hubText664";
import { saveActionCount664 } from "@/lib/hubCount664";
import { h664 } from "@/lib/i18n/hub664";
import { action664, facts664 } from "@/components/Hub664";
import { disconnectSocket } from "@/lib/socket";
import NotificationBanner from "@/components/NotificationBanner";
import { PawMapLogo } from "@/components/PawMapLogo";
import { AppIcon, type AppIconName } from "@/components/AppIcon";
import { pt0612 } from "@/lib/i18n/pet0612";
import { PageTitle } from "@/components/PageTitle";
import { ROLE_COLOR } from "@/lib/pawmapLegend";
import { FeedbackBox } from "@/components/FeedbackBox";
import { SignatureButton } from "@/components/SignatureButton";
import { RankProgress611 } from "@/components/Rank611";
import { PinChips1910 } from "@/components/Pins1910";
import { RatesGrid620 } from "@/components/RatesGrid620";
import { VehicleToggle1011 } from "@/components/VehicleToggle1011";
import { parsePins1910, type Pins1910 } from "@/lib/pins1910";
import { parseRank611, type Rank611 } from "@/lib/ranks611";
import { d620 } from "@/lib/i18n/dates620";
// 663 — créneau exact d'une demande d'un jour avec une heure (mêmes mots que l'app) ; mots du lot PRIX.
import { hourSlot663, slotNoBreak663, w663, whenText663 } from "@/lib/slot663";
// 663 (lot ACCUEIL) — carte « N gardiens t'ont écrit » en haut du tableau de bord (même carte que l'app).
import { UnreadCard663 } from "@/components/UnreadCard663";
import { parseUnreadWriters663, unreadFor663, type UnreadWriter663 } from "@/lib/homeUnread663";
import { getHomeUnread663 } from "@/lib/api";
import { dz } from "@/lib/i18n/dash3110";
import { l0512 } from "@/lib/i18n/leo0512";
import { parseReach0512, type Reach0512 } from "@/lib/reach0512";
import { pendingOffer0512 } from "@/lib/providerOffer0512";
import { trackSiteEvent } from "@/components/SiteAnalytics";
const trackSiteEvent0512 = (label: string) => trackSiteEvent("cta_click", { label });
import { ApiError as ApiError0512, answerPriceOffer0512, apiErrorCode as apiErrorCode0512 } from "@/lib/api";
import { point3110, sortCandidates3110, totalOf3110 } from "@/lib/cand3110";
import { money667, pickCurrency667, srvDay667 } from "@/lib/fmt667";
import { Rex667, Skeleton667 } from "@/components/Kit667";
import { MyMeetsGate667 } from "@/components/MeetGate667";

// v493 — barre latérale + zone principale. 24/09 — centre de réservation (À faire aujourd'hui).
// 31/10/2026 — LEO-B (Daniel : « améliore tout le tableau de bord quand je me connecte ») :
//   • plus AUCUN « continue dans l'app » : 37 propriétaires sur 39 n'ont pas l'app et tout le
//     parcours (publier, candidats, choisir, payer) marche ici. L'app = une petite ligne.
//   • premier écran = ce qui fait payer, selon le rôle actif :
//       propriétaire → « Mes demandes » : statut vrai de chaque demande (N réponses, dates à poser,
//       à payer, réservé avec X), le candidat le plus proche (même tri que /application) et UN
//       bouton vers /application/<id> (la page en une étape) ; aucune demande → « Publier ma demande » ;
//       gardien / promeneur → « Mes candidatures » (en attente / choisi / pas retenue) + demandes
//       près de moi + profil à compléter.
//   • « À faire aujourd'hui » calculé sur ses vraies données ; « Rien d'urgent » seulement si vrai.
//   • menu regroupé (6 entrées + « Plus »), libellés sur une ligne, plus de cartes qui répètent
//     le menu ; PawPremium en carte légère ; code promo et « Une idée ? » repliés, en bas.
//   • sur téléphone, le contenu passe AVANT le menu (le menu de 14 lignes remplissait l'écran).
// Données : routes existantes seulement (/posts/my, /applications/my, /bookings/my,
// /conversations/list, /posts/requests, /users/me/profile, /users/me/roles). Aucun prix calculé ici :
// le total affiché est celui du serveur (totalOf3110, comme /application). Rien de payé ici.
// ⚠️ Tous les hooks restent AVANT le `if (loading) return` (piège du 20/09).

type Tint = { bg: string; light: string; dark: string; line: string; hoverBg: string; hoverText: string; currentBg: string; currentText: string };
const TINTS: Record<AuthRole, Tint> = {
  owner: { bg: "bg-owner", light: "#FFEBDE", dark: "#A82E06", line: "#FFD7BE", hoverBg: "hover:bg-owner-light", hoverText: "hover:text-owner-dark", currentBg: "bg-owner-light", currentText: "text-owner-dark" },
  sitter: { bg: "bg-sitter", light: "#E6EEFF", dark: "#1A4FC9", line: "#CCDCFF", hoverBg: "hover:bg-sitter-light", hoverText: "hover:text-sitter-dark", currentBg: "bg-sitter-light", currentText: "text-sitter-dark" },
  walker: { bg: "bg-walker", light: "#D9F8E6", dark: "#066230", line: "#A9ECC6", hoverBg: "hover:bg-walker-light", hoverText: "hover:text-walker-dark", currentBg: "bg-walker-light", currentText: "text-walker-dark" },
};
const INK = "#210702";
const INK2 = "#6A3825";

const money = (v: number, currency: string, lang: string) => money667(v, pickCurrency667(currency), lang);

/** Réservation liée à une candidature acceptée : id + payée ou non (même lecture que /application). */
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

type ReqState = "topay" | "cands" | "dates" | "none" | "booked";
type ReqCard = {
  pid: string;
  state: ReqState;
  svc: string;
  pet: string;
  /** 06/12 — l'animal de la demande (vignette + « Rex · Corgi · 3 ans »). */
  petData: ReturnType<typeof petsOf0612>;
  dates: string;
  count: number;
  best: ApplicationItem | null;
  others: ApplicationItem[];
  chosenName: string;
  price: string;
  href: string;
  /** 3011 (ZOE) : demande de promenade seule → « Choisis ton promeneur ». */
  walk?: boolean;
  /** 05/12 (audit P1 n°5) — personnes prévenues / candidats (serveur, reach0512) ; null = on n'écrit rien. */
  reach?: Reach0512 | null;
};
const STATE_ORDER: Record<ReqState, number> = { topay: 0, cands: 1, dates: 2, none: 3, booked: 4 };

export default function DashboardPage() {
  const { t, lang } = useT();
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [switchingRole, setSwitchingRole] = useState<AuthRole | null>(null);
  const [switchMsg, setSwitchMsg] = useState<string | null>(null);
  const [promoCode, setPromoCode] = useState("");
  const [promoBusy, setPromoBusy] = useState(false);
  const [promoMsg, setPromoMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const { connected: socketConnected } = useSocket();
  // 664 — relecture silencieuse quand un avis arrive en direct (les cartes bougent, la page ne clignote pas).
  const [tick664, setTick664] = useState(0);
  const [premiumLeft, setPremiumLeft] = useState<number | null>(null);
  useEffect(() => {
    (async () => {
      try {
        const { getSubscriptionStatus } = await import("@/lib/api");
        const st = await getSubscriptionStatus();
        const staff = st.currentPeriodEnd ? new Date(st.currentPeriodEnd).getFullYear() >= 2090 : false;
        if (st.premiumExpiry && new Date(st.premiumExpiry) > new Date()) {
          const d = Math.ceil((new Date(st.premiumExpiry).getTime() - Date.now()) / 86400000);
          setPremiumLeft(d);
        } else if (staff) {
          setPremiumLeft(-1);
        }
      } catch { /* pas connecté / pas premium → rien */ }
    })();
  }, []);
  const [myRank, setMyRank] = useState<Rank611 | null>(null);
  const [myPins, setMyPins] = useState<Pins1910 | null>(null);
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        if (!getStoredUser()) return;
        const { getMyPawPoints } = await import("@/lib/api");
        const me = await getMyPawPoints();
        if (alive) { setMyRank(parseRank611(me?.rank)); setMyPins(parsePins1910(me?.pins)); }
      } catch { /* pas de rang */ }
    })();
    return () => { alive = false; };
  }, []);
  // v574 — profils déjà activés (règle du 31/10 : une personne = 3 profils au même e-mail).
  const [myRoles, setMyRoles] = useState<AuthRole[]>([]);
  useEffect(() => {
    let alive = true;
    if (!user) return;
    getMyRoles().then((r) => { if (alive) setMyRoles(r); });
    return () => { alive = false; };
  }, [user?.role]);

  const [unreadMsg, setUnreadMsg] = useState(0);
  useEffect(() => {
    (async () => {
      try {
        const convs = await getConversations();
        setUnreadMsg(convs.reduce((n, c) => n + (Number(c.unreadCount) || 0), 0));
      } catch { /* 0 */ }
    })();
  }, []);

  // 663 (lot ACCUEIL) — les personnes qui m'ont écrit et que je n'ai pas lues (GET /home663/unread ; messages
  // automatiques exclus par le serveur). Relu au retour sur l'onglet et au retour arrière : la carte disparaît dès
  // que tout est lu. Serveur pas encore en ligne (404), coupe-circuit, panne : liste vide, la page reste intacte.
  const [unread663, setUnread663] = useState<UnreadWriter663[]>([]);
  // 667 (vitesse) — l'accueil s'affiche d'un coup, à sa place : avant, chaque réponse du serveur repoussait les blocs vers le
  // bas (décalage mesuré 1,26). 2,5 s au plus : un serveur lent ne cache jamais la page.
  const [unreadReady667, setUnreadReady667] = useState(false);
  const [late667, setLate667] = useState(false);
  useEffect(() => { const id = window.setTimeout(() => setLate667(true), 2500); return () => window.clearTimeout(id); }, []);
  useEffect(() => {
    if (!user) return;
    let alive = true;
    const read = () => { void getHomeUnread663().then((r) => { if (alive) setUnread663(parseUnreadWriters663(r)); }).catch(() => { /* carte absente */ }).finally(() => { if (alive) setUnreadReady667(true); }); };
    const onVisible = () => { if (document.visibilityState === "visible") read(); };
    read();
    window.addEventListener("focus", read);
    window.addEventListener("pageshow", read);
    document.addEventListener("visibilitychange", onVisible);
    return () => { alive = false; window.removeEventListener("focus", read); window.removeEventListener("pageshow", read); document.removeEventListener("visibilitychange", onVisible); };
  }, [user?.id, user?.role]);

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [bookingsLoaded, setBookingsLoaded] = useState(false);
  useEffect(() => {
    let alive = true;
    if (!user) return;
    getMyBookings()
      .then((list) => { if (alive) setBookings(list); })
      .catch(() => {})
      .finally(() => { if (alive) setBookingsLoaded(true); });
    return () => { alive = false; };
  }, [user?.role, user?.id, tick664]);

  // Mes candidatures (le serveur filtre par rôle : candidats reçus pour un propriétaire,
  // propositions envoyées pour un gardien / promeneur) + mes demandes (propriétaire).
  const [apps, setApps] = useState<ApplicationItem[]>([]);
  const [posts, setPosts] = useState<RequestPost[]>([]);
  // 05/12 (audit #18) — réponse du prestataire à une proposition de prix, par candidature.
  const [offerAns, setOfferAns] = useState<Record<string, "busy" | "ok" | "no" | "gone" | "err" | "paying" | "paid">>({}); // 663 : + paiement en cours / déjà payé
  const [mainLoaded, setMainLoaded] = useState(false);
  const [nearbyCount, setNearbyCount] = useState<number | null>(null);
  const [nearbyList, setNearbyList] = useState<RequestPost[]>([]);
  const speciesLabel0612 = useSpeciesLabel0612();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  useEffect(() => {
    let alive = true;
    if (!user) return;
    if (tick664 === 0) setMainLoaded(false);
    const owner = user.role === "owner";
    Promise.all([
      getMyApplications().catch(() => [] as ApplicationItem[]),
      owner ? getMyPosts().catch(() => [] as RequestPost[]) : Promise.resolve([] as RequestPost[]),
    ]).then(([a, p]) => {
      if (!alive) return;
      setApps(a);
      setPosts(p);
    }).finally(() => { if (alive) setMainLoaded(true); });
    if (!owner) {
      getRequestPosts()
        .then((list) => { if (alive) { const open = list.filter((x) => (x.status || "open") !== "closed"); setNearbyCount(open.length); setNearbyList(open.slice(0, 3)); } })
        .catch(() => { if (alive) setNearbyCount(null); });
      getMyProfile().then((pr) => { if (alive) setProfile(pr); }).catch(() => {});
    }
    return () => { alive = false; };
  }, [user?.role, user?.id, tick664]);

  // 664 (13/12) — les quatre petits messages noirs de cette page (« Réservations ✓ (a1b2c3…) ») doublaient la bannière
  // HoPetSit, désormais sur toutes les pages : UN événement = UNE bannière (components/LiveBanner664).
  useSocketEvent("notification.new", () => setTick664((n) => n + 1));

  useEffect(() => {
    const u = getStoredUser();
    if (!u) {
      router.replace("/login");
      return;
    }
    setUser(u);
    setLoading(false);
  }, [router]);

  const role: AuthRole = user?.role === "owner" ? "owner" : user?.role === "walker" ? "walker" : "sitter";
  const tint = TINTS[role];
  const accent = ROLE_COLOR[role];
  const isOwner = role === "owner";
  const isProvider = !isOwner;

  const fmtDay = (d?: string | null) => {
    // 667 — jour écrit par le serveur : « Dec 18 » aussi à Dallas (minuit UTC tombait la veille).
    return srvDay667(d, lang, { year: false });
  };

  // Réservations : à payer, demandes à accepter, en cours, prochaine. 664 — lues par le MÊME classement que la page
  // Réservations (jours au lieu de la prestation, dossier expiré, payé ou pas) : la même information aux deux endroits.
  const hub664 = useMemo(() => buildHub664({ role, bookings, apps, posts, now: new Date() }), [role, bookings, apps, posts]);
  const actions664 = bookingsLoaded && mainLoaded ? hub664.actions.length : 0;
  useEffect(() => { if (user && bookingsLoaded && mainLoaded) saveActionCount664(user, hub664.actions.length); }, [user, bookingsLoaded, mainLoaded, hub664]);
  const today = useMemo(() => {
    const of = (sit: string) => hub664.asks.filter((i) => i.situation === sit && i.booking).map((i) => i.booking as Booking);
    return {
      toPay: [...of("toPay"), ...of("paymentFailed")],
      pendingReq: of("requestPending"),
      live: hub664.rdv.find((i) => i.ongoing)?.booking,
      next: hub664.rdv.find((i) => !i.ongoing)?.booking,
      // Le geste attendu sur un rendez-vous (code, remise, retour) ou sur une offre de prix reçue.
      acts: hub664.actions.filter((i) => i.view === "rdv" || i.situation === "offerToAnswer"),
    };
  }, [hub664]);

  // Propriétaire : une carte par demande ouverte, avec son statut vrai.
  const reqCards: ReqCard[] = useMemo(() => {
    if (!isOwner) return [];
    const paidBookingIds = new Set(bookings.filter((b) => b.paymentStatus === "paid" || b.status === "paid" || b.status === "completed").map((b) => b.id));
    const svcOf = (types?: string[], fallback?: string) => {
      const list = (types && types.length ? types : fallback ? [fallback] : []).map((s) => d620(lang, `svc_${s === "pet_sitting" ? "house_sitting" : s}`)).filter((x) => !x.startsWith("svc_"));
      return list.join(" · ");
    };
    const out: ReqCard[] = [];
    for (const p of posts) {
      if ((p.postType && p.postType !== "request") || p.status === "closed") continue;
      const pid = String(postIdOf(p) || "");
      if (!pid) continue;
      const mine = apps.filter((a) => String(a.postId || "") === pid);
      const pet = (p.pets || []).map((x) => x.petName).filter(Boolean).join(", ");
      const tbd = (p.dateMode || "") === "tbd" || !p.startDate;
      // 663 — demande d'un jour avec une heure : le créneau exact, comme dans l'app.
      const dates = slotNoBreak663(hourSlot663(p, { now: new Date(), lang })) || (tbd ? dz(lang, "dates_tbd") : [fmtDay(p.startDate), fmtDay(p.endDate)].filter(Boolean).filter((x, i, arr) => arr.indexOf(x) === i).join(" → "));
      const base = { pid, reach: parseReach0512(p), svc: svcOf(p.serviceTypes), pet, petData: petsOf0612(p), dates, walk: (p.serviceTypes || []).length > 0 && (p.serviceTypes || []).every((s) => s === "dog_walking") };
      const accepted = mine.find((a) => a.status === "accepted");
      if (accepted) {
        const lb = linkedBooking(accepted);
        const { who } = applicationProvider(accepted);
        const name = (who?.name || "").split(" ")[0] || "";
        const paid = !!lb && (lb.paid || paidBookingIds.has(lb.id));
        const total = accepted.pricing?.totalPrice;
        const cur = pickCurrency667(accepted.pricing?.currency);
        out.push({
          ...base, state: paid ? "booked" : "topay", count: mine.length, best: accepted, others: [], chosenName: name,
          price: total && total > 0 ? money(total, cur, lang) : "",
          dates: paid ? fmtDay(accepted.startDate || p.startDate) : base.dates,
          href: paid ? `/bookings?id=${encodeURIComponent(lb?.id || "")}` : `/application/${applicationId(accepted)}`,
        });
        continue;
      }
      const pending = mine.filter((a) => a.status === "pending");
      if (pending.length) {
        const sorted = sortCandidates3110(pending, point3110(p.location || null));
        const best = sorted[0];
        const priced = pending.some((a) => totalOf3110(a) != null);
        const bt = totalOf3110(best);
        out.push({
          ...base, state: tbd || !priced ? "dates" : "cands", count: pending.length, best, others: sorted.slice(1, 4), chosenName: "",
          price: bt != null ? money(bt, pickCurrency667(best.pricing?.currency), lang) : "",
          href: `/application/${applicationId(best)}`,
        });
        continue;
      }
      out.push({ ...base, state: "none", count: 0, best: null, others: [], chosenName: "", price: "", href: "/posts" });
    }
    return out.sort((a, b) => STATE_ORDER[a.state] - STATE_ORDER[b.state]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOwner, posts, apps, bookings, lang]);

  if (loading) {
    return <div className="mx-auto max-w-6xl px-4 py-6 md:py-10"><Skeleton667 label={t("common_loading")} blocks={[170, 62, 260, 150]} className="lg:ml-[288px]" /></div>;
  }

  function logout() {
    disconnectSocket();
    clearAuth();
    router.replace("/");
  }

  async function handleApplyPromo() {
    const code = promoCode.trim();
    if (!code || promoBusy) return;
    setPromoBusy(true);
    setPromoMsg(null);
    try {
      const res = await redeemPromo(code);
      const type = res.reward?.rewardType;
      setPromoMsg({ ok: true, text: type === "free_subscription" ? t("promo_ok_sub") : t("promo_ok_discount") });
      setPromoCode("");
    } catch (e) {
      setPromoMsg({ ok: false, text: e instanceof Error ? e.message : t("promo_invalid") });
    } finally {
      setPromoBusy(false);
    }
  }

  const roleIcon = (r: AuthRole): AppIconName => (r === "owner" ? "paw" : r === "sitter" ? "home" : "walker");
  const roleWord = (r: AuthRole) => dz(lang, `role_${r}`);

  async function handleSwitchRole(target: AuthRole) {
    if (!user || target === user.role || switchingRole) return;
    if (!window.confirm(t("dash_switch_confirm"))) return;
    setSwitchingRole(target);
    setSwitchMsg(null);
    try {
      const data = await switchRole(target);
      setUser(data.user);
      setSwitchMsg(t("dash_switch_done"));
      setTimeout(() => router.refresh(), 400);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) { clearAuth(); router.replace("/login"); return; }
      setSwitchMsg(e instanceof ApiError ? e.message : t("dash_switch_error"));
    } finally {
      setSwitchingRole(null);
    }
  }

  const firstName = user?.name?.split(" ")[0] || t("dash_you");
  const fmtDate = (b: Booking) => bookingWhen664(b, { now: new Date(), lang });
  const otherRoles = (["owner", "sitter", "walker"] as AuthRole[]).filter((r) => r !== role);
  // Le profil « frère » le plus utile à proposer : propriétaire pour un prestataire, sinon un rôle déjà activé.
  const suggestRole: AuthRole | null = isProvider ? "owner" : (otherRoles.find((r) => myRoles.includes(r)) || null);

  // Sous-titre de l'accueil : la phrase vraie du moment.
  const pendingTotal = reqCards.reduce((n, c) => n + (c.state === "cands" || c.state === "dates" ? c.count : 0), 0);
  let heroSub = dz(lang, "sub_provider");
  if (isOwner) {
    if (!mainLoaded) heroSub = "";
    else if (reqCards.length === 0) heroSub = dz(lang, "sub_owner_empty");
    else if (reqCards.some((c) => c.state === "topay")) heroSub = dz(lang, "sub_owner_topay", { name: reqCards.find((c) => c.state === "topay")?.chosenName || "" });
    else if (pendingTotal > 0) heroSub = dz(lang, pendingTotal === 1 ? "sub_owner_cands_one" : "sub_owner_cands_many", { n: pendingTotal });
    else if (reqCards.every((c) => c.state === "booked")) heroSub = dz(lang, "sub_owner_booked");
    else heroSub = dz(lang, "sub_owner_wait");
  }

  // « À faire aujourd'hui » : une action par tuile, tirée des vraies données.
  const todo: { icon: AppIconName; count: number | null; label: string; sub?: string; href: string; cta: string; color: string; light: string }[] = [];
  const OW = { color: ROLE_COLOR.owner, light: "#FFEBDE" };
  for (const i of today.acts) {
    const f = facts664(i, role, lang);
    const a = action664(i, role, lang, f.pet);
    todo.push({ icon: a.icon, count: null, label: a.label, sub: [f.pet, f.withName].filter(Boolean).join(" · "), href: `/bookings?id=${encodeURIComponent(i.key)}`, cta: dz(lang, "go"), color: tint.dark, light: tint.light });
  }
  if (isOwner) {
    for (const c of reqCards.filter((x) => x.state === "topay")) {
      todo.push({ icon: "wallet", count: null, label: dz(lang, "todo_pay"), sub: `${c.chosenName} · ${c.svc}`, href: c.href, cta: dz(lang, "pay"), ...OW });
    }
    // Réservation acceptée à payer qui ne vient pas d'une demande (réservation directe).
    const fromCards = reqCards.filter((x) => x.state === "topay").length;
    if (today.toPay.length > fromCards) {
      const b = today.toPay[0];
      todo.push({ icon: "wallet", count: today.toPay.length - fromCards, label: dz(lang, "todo_pay"), sub: `${b.otherParty?.name || ""} ${fmtDate(b)}`.trim(), href: `/pay?bookingId=${encodeURIComponent(b.id)}`, cta: dz(lang, "pay"), ...OW });
    }
    for (const c of reqCards.filter((x) => x.state === "cands")) {
      todo.push({ icon: "people", count: c.count, label: dz(lang, c.walk ? "todo_choose_walk" : "todo_choose"), sub: `${c.svc}${c.pet ? ` · ${c.pet}` : ""}`, href: c.href, cta: dz(lang, "see"), ...OW });
    }
    for (const c of reqCards.filter((x) => x.state === "dates")) {
      todo.push({ icon: "calendar", count: c.count, label: dz(lang, "todo_dates"), sub: dz(lang, "todo_dates_sub"), href: c.href, cta: dz(lang, "go"), ...OW });
    }
  }
  if (isProvider && today.pendingReq.length > 0) {
    todo.push({ icon: "megaphone", count: today.pendingReq.length, label: dz(lang, "todo_answer"), sub: `${today.pendingReq[0].otherParty?.name || ""} ${fmtDate(today.pendingReq[0])}`.trim(), href: today.pendingReq.length === 1 ? `/bookings?id=${encodeURIComponent(today.pendingReq[0].id)}` : "/bookings?vue=demandes", cta: dz(lang, "see"), color: tint.dark, light: tint.light });
  }
  if (today.live && !today.acts.some((i) => i.booking === today.live)) {
    const b = today.live;
    todo.push({ icon: "map", count: null, label: dz(lang, "todo_live"), sub: `${b.otherParty?.name || ""}`.trim(), href: `/bookings?id=${encodeURIComponent(b.id)}`, cta: dz(lang, "see"), color: "#FC4076", light: "#FFECF1" });
  }
  if (unreadMsg > 0) {
    todo.push({ icon: "chat", count: unreadMsg, label: dz(lang, "todo_unread"), href: "/chat", cta: dz(lang, "see"), color: ROLE_COLOR.sitter, light: "#E6EEFF" });
  }
  const profileIncomplete = isProvider && !!profile && (!profile.avatar?.url || (profile.bio || "").trim().length < 20);
  if (profileIncomplete) {
    todo.push({ icon: "profile", count: null, label: dz(lang, "todo_profile"), sub: dz(lang, "todo_profile_sub"), href: "/profile", cta: dz(lang, "go"), color: tint.dark, light: tint.light });
  }
  if (isProvider && nearbyCount && nearbyCount > 0 && !apps.some((a) => a.status === "pending")) {
    todo.push({ icon: "megaphone", count: null, label: dz(lang, "todo_nearby", { n: nearbyCount }), sub: dz(lang, "todo_nearby_sub"), href: "/posts", cta: dz(lang, "see"), color: tint.dark, light: tint.light });
  }
  if (today.next && !today.acts.some((i) => i.booking === today.next)) {
    const b = today.next;
    todo.push({ icon: "calendar", count: null, label: dz(lang, "todo_next"), sub: `${fmtDate(b)} · ${b.otherParty?.name || ""}`.trim(), href: `/bookings?id=${encodeURIComponent(b.id)}`, cta: dz(lang, "see"), color: ROLE_COLOR.walker, light: "#D9F8E6" });
  }
  const todoReady = bookingsLoaded && mainLoaded;
  const settled667 = late667 || (todoReady && unreadReady667);

  // Menu : 7 entrées principales (Boutique ajoutée le 18/12) + « Plus » (aucune carte ne les répète plus).
  const mainNav: { href: string; icon: AppIconName; label: string; badge?: number }[] = isOwner
    ? [
        { href: "/posts", icon: "megaphone", label: dz(lang, "nav_requests") },
        { href: "/bookings", icon: "calendar", label: h664(lang, "title"), badge: actions664 },
        { href: "/chat", icon: "chat", label: dz(lang, "nav_messages"), badge: unreadMsg },
        { href: "/pets", icon: "pets", label: dz(lang, "nav_pets") },
        { href: "/profile", icon: "shield-check", label: dz(lang, "nav_profile") },
        { href: "/map", icon: "map", label: dz(lang, "nav_map") },
        // 18/12 (Daniel) — la boutique devient un onglet visible, pour les 3 profils (sortie de « Plus »).
        { href: "/boutique", icon: "shop", label: t("dash_card_shop_title") },
      ]
    : [
        { href: "/posts", icon: "megaphone", label: dz(lang, "nav_nearby") },
        { href: "/bookings", icon: "calendar", label: h664(lang, "title"), badge: actions664 },
        { href: "/chat", icon: "chat", label: dz(lang, "nav_messages"), badge: unreadMsg },
        { href: "/sitter-setup", icon: "settings", label: dz(lang, "nav_rates") },
        { href: "/profile", icon: "shield-check", label: dz(lang, "nav_profile") },
        { href: "/map", icon: "map", label: dz(lang, "nav_map") },
        // 18/12 (Daniel) — la boutique devient un onglet visible, pour les 3 profils (sortie de « Plus »).
        { href: "/boutique", icon: "shop", label: t("dash_card_shop_title") },
      ];
  const moreNav: { href: string; icon: AppIconName; label: string }[] = [
    { href: "/pawpoints", icon: "coins", label: t("dash_card_pawpoints_title") },
    { href: "/family", icon: "family", label: t("family_title") },
    { href: "/friends", icon: "friends", label: dz(lang, "nav_friends") },
    { href: "/invoices", icon: "wallet", label: h664(lang, "money") },
    { href: "#promo", icon: "ticket", label: dz(lang, "nav_promo") },
  ];

  const statusLine = (c: ReqCard): { text: string; color: string; icon: AppIconName } => {
    switch (c.state) {
      case "booked": return { text: c.dates ? dz(lang, "st_booked", { name: c.chosenName, svc: c.svc.toLowerCase(), date: c.dates }) : dz(lang, "st_booked_nodate", { name: c.chosenName }), color: "#066230", icon: "check" };
      case "topay": return { text: dz(lang, "st_topay", { name: c.chosenName }), color: "#A82E06", icon: "wallet" };
      case "cands": return { text: dz(lang, c.count === 1 ? "st_cands_one" : "st_cands_many", { n: c.count }), color: "#A82E06", icon: "people" };
      case "dates": return { text: `${dz(lang, c.count === 1 ? "st_cands_one" : "st_cands_many", { n: c.count })} · ${dz(lang, "st_dates")}`, color: "#A82E06", icon: "calendar" };
      default: return { text: dz(lang, "st_none"), color: INK2, icon: "clock" };
    }
  };
  const ctaOf = (c: ReqCard) => {
    switch (c.state) {
      case "booked": return dz(lang, "cta_booking");
      case "topay": return c.price ? dz(lang, "cta_pay", { price: c.price }) : dz(lang, "cta_pay_noprice");
      case "cands": return dz(lang, "cta_cands");
      case "dates": return dz(lang, "cta_dates");
      default: return dz(lang, "cta_post");
    }
  };

  const Avatar = ({ a, size }: { a: ApplicationItem; size: number }) => {
    const { role: r, who } = applicationProvider(a);
    const name = who?.name || "?";
    const ini = name.split(/\s+/).map((w) => w[0] || "").slice(0, 2).join("").toUpperCase();
    const ring = ROLE_COLOR[r];
    return who?.avatar ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={who.avatar} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size, boxShadow: `0 0 0 2px #fff, 0 0 0 3.5px ${ring}` }} />
    ) : (
      <span className="grid shrink-0 place-items-center rounded-full text-xs font-bold text-white" style={{ width: size, height: size, background: ring, boxShadow: "0 0 0 2px #fff" }}>{ini}</span>
    );
  };

  const appPill = (s: string) => {
    if (s === "accepted") return { text: dz(lang, "app_accepted"), bg: "#D9F8E6", fg: "#066230" };
    if (s === "rejected") return { text: dz(lang, "app_rejected"), bg: "#FFE7D7", fg: "#6D3B27" };
    if (s === "cancelled") return { text: dz(lang, "app_cancelled"), bg: "#FFE7D7", fg: "#6D3B27" };
    return { text: dz(lang, "app_pending"), bg: "#FFF1D7", fg: "#793F00" };
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 md:py-10">
      <PageTitle titleKey="page_title_dashboard" />
      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[256px_minmax(0,1fr)] lg:gap-8">
        {/* ── MENU ── sur téléphone et tablette il passe APRÈS le contenu (order-2) ; à côté dès 1024 px. */}
        <aside className="order-2 lg:order-none lg:sticky lg:top-6 lg:self-start" aria-label={t("page_title_dashboard")}>
          <div className="rounded-[26px] bg-white p-4 shadow-card">
            <div className="flex items-center gap-3 px-1">
              <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${tint.bg} text-white`}>
                <AppIcon name={roleIcon(role)} size={20} color="#fff" />
              </div>
              <div className="min-w-0">
                <div className="truncate font-display text-[15px] font-bold text-[#210702]">{firstName}</div>
                <div className="text-xs font-semibold" style={{ color: tint.dark }}>{user?.role ? t(`dash_role_${user.role}`) : ""}</div>
              </div>
            </div>

            <nav className="mt-3 grid grid-cols-1 gap-0.5 sm:grid-cols-2 lg:grid-cols-1">
              {mainNav.map((n) => <SideLink key={n.href} href={n.href} icon={n.icon} label={n.label} badge={n.badge} tint={tint} />)}
            </nav>

            <details className="group/more mt-1">
              <summary className="flex min-h-[40px] cursor-pointer list-none items-center gap-3 rounded-xl px-3 text-sm font-medium text-[#210702] transition hover:bg-white [&::-webkit-details-marker]:hidden">
                <span className="grid h-7 w-7 place-items-center"><AppIcon name="layers" size={18} color={INK} /></span>
                <span className="flex-1 whitespace-nowrap">{dz(lang, "nav_more")}</span>
                <span className="text-[#945F49] transition group-open/more:rotate-90">›</span>
              </summary>
              <div className="mt-0.5 grid grid-cols-1 gap-0.5 pl-2 sm:grid-cols-2 lg:grid-cols-1">
                {moreNav.map((n) => <SideLink key={n.href} href={n.href} icon={n.icon} label={n.label} tint={tint} small />)}
              </div>
            </details>

            <div className="mt-3 border-t border-line pt-3">
              <p className="px-1 text-[13px] font-bold text-[#6A3825]">{t("dash_switch_role_title")}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {otherRoles.map((r) => (
                  <button key={r} type="button" onClick={() => handleSwitchRole(r)} disabled={switchingRole !== null} className="inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-full bg-[#FFF1E5] px-3 text-xs font-semibold text-[#210702] transition hover:bg-[#FFE1CF] disabled:opacity-60">
                    <AppIcon name={roleIcon(r)} size={14} color={ROLE_COLOR[r]} />
                    {switchingRole === r ? "…" : `${myRoles.includes(r) ? "✓ " : "+ "}${t(`dash_role_${r}`)}`}
                  </button>
                ))}
              </div>
              {switchMsg && <p className="mt-2 text-xs text-[#6A3825]">{switchMsg}</p>}
            </div>

            <div className="mt-3 border-t border-line pt-3">
              <div className="truncate px-1 text-xs text-[#6A3825]">{user?.email}</div>
              <button onClick={logout} className="mt-2 inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-full bg-[#FFF1E5] px-4 text-sm font-semibold text-[#210702] transition hover:bg-[#FFE1CF]">
                <AppIcon name="logout" size={16} />{t("dash_logout")}
              </button>
            </div>
          </div>
        </aside>

        {/* ── CONTENU ── */}
        <div className="order-1 min-w-0 lg:order-none">
          {!settled667 && <Skeleton667 label={t("common_loading")} blocks={[170, 62, 260, 150]} />}
          <div className={settled667 ? "" : "hidden"} data-accueil-pret-667={settled667 ? "1" : "0"}>
          {/* 663 (lot ACCUEIL, carte validée par Daniel) — tout en haut : « Paul t'a écrit » / « 2 gardiens t'ont écrit »
              (propriétaire) ou « 2 propriétaires t'ont écrit » (gardien, promeneur). Rien à lire → rien d'affiché. */}
          <UnreadCard663 lang={lang} role={role} writers={unreadFor663(unread663, role)}
            roleWord={(r) => { const s = dz(lang, `role_${r}`); return s.charAt(0).toUpperCase() + s.slice(1); }} />
          {/* Accueil : bonjour + la phrase vraie du moment. L'app n'est qu'une petite ligne. */}
          {/* 14/12 — identité officielle : bandeau au dégradé du profil (orange / bleu / vert), le chiot à droite. */}
          <section className="hps-hello" data-dash="hello" data-hello-1412={role}>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <h1 className="font-display text-[26px] font-extrabold leading-tight tracking-[-0.02em] text-white md:text-[2.6rem]">
                {dz(lang, "hello", { name: firstName })}
              </h1>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-white px-3 py-1 text-xs font-bold" style={{ color: tint.dark }}>
                <AppIcon name={roleIcon(role)} size={14} color={tint.dark} />{user?.role ? t(`dash_role_${user.role}`) : ""}
              </span>
              {socketConnected && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-bold text-[#066230]">
                  <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-[#078A3C]" aria-hidden="true" />{dz(lang, "live")}
                </span>
              )}
            </div>
            {heroSub && <p className="mt-2 max-w-2xl text-[16px] font-medium leading-snug text-white md:text-[17px]">{heroSub}</p>}
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
              {suggestRole && (
                <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
                  {myRoles.includes(suggestRole) && <span className="text-[14px] font-semibold text-white">{dz(lang, "switch_to", { role: roleWord(suggestRole) })}</span>}
                  <button type="button" onClick={() => handleSwitchRole(suggestRole)} disabled={switchingRole !== null} className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[13px] font-bold transition disabled:opacity-60" style={{ background: "#fff", color: TINTS[suggestRole].dark }} data-dash="switch">
                    <AppIcon name={roleIcon(suggestRole)} size={14} color={TINTS[suggestRole].dark} />
                    {myRoles.includes(suggestRole) ? dz(lang, "switch_cta", { role: roleWord(suggestRole) }) : dz(lang, "switch_add", { role: roleWord(suggestRole) })}
                  </button>
                </span>
              )}
              <Link href="/download" className="inline-flex items-center gap-1.5 whitespace-nowrap text-[14px] font-bold text-white underline-offset-4 hover:underline">
                <AppIcon name="phone" size={14} color="#fff" />{dz(lang, "also_app")}
              </Link>
            </div>
          </section>

          <NotificationBanner />
          {/* 667 — rencontre gratuite à venir, à confirmer ou à suivre (rien si le serveur l'a éteinte). */}
          <MyMeetsGate667 lang={lang} className="mt-4" />

          {/* ── PROPRIÉTAIRE : MES DEMANDES ── */}
          {isOwner && (
            <section className="mt-4" data-dash="requests">
              {!mainLoaded ? (
                <div className="rounded-[24px] bg-[#FFEFE3] p-5 text-sm text-[#6A3825]" aria-busy="true">{dz(lang, "loading")}</div>
              ) : reqCards.length === 0 ? (
                <div className="relative overflow-hidden rounded-[28px] p-6 text-white md:p-8" style={{ background: "#C73210" }} data-dash="empty">
                  <Rex667 pose="happy" size={132} className="pointer-events-none absolute bottom-3 right-3 hidden sm:block" />
                  <h2 className="relative font-display text-2xl font-bold tracking-[-0.02em] md:text-3xl">{dz(lang, "empty_title")}</h2>
                  <p className="relative mt-2 max-w-xl text-[15px] leading-relaxed text-[#FFF5EB]">{dz(lang, "empty_sub")}</p>
                  <Link href="/posts/create" className="relative mt-5 inline-flex min-h-[52px] items-center justify-center gap-2 whitespace-nowrap rounded-full bg-white px-7 text-base font-extrabold text-[#A82E06] shadow-[0_6px_18px_rgba(125,34,4,0.25)] transition hover:-translate-y-0.5">
                    <AppIcon name="megaphone" size={18} color="#CF3A0B" />{dz(lang, "empty_cta")}
                  </Link>
                  <p className="relative mt-3 text-xs font-semibold text-[#FFE6D6]">{dz(lang, "empty_note")}</p>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <div>
                      <h2 className="font-display text-xl font-bold tracking-[-0.02em] text-[#210702] md:text-2xl">{dz(lang, "my_requests")}</h2>
                      <p className="text-[13px] text-[#6A3825]">{dz(lang, "my_requests_sub")}</p>
                    </div>
                    <Link href="/posts/create" className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-full bg-[#FFEBDE] px-3 text-[13px] font-bold text-[#A82E06] transition hover:bg-[#FFDEC9]">
                      <span aria-hidden="true">+</span>{dz(lang, "new_request")}
                    </Link>
                  </div>
                  <ul className="mt-3 space-y-3">
                    {reqCards.map((c) => {
                      const st = statusLine(c);
                      const primary = c.state !== "none" && c.state !== "booked";
                      const best = c.best;
                      const bw = best ? applicationProvider(best).who : null;
                      return (
                        <li key={c.pid} className="rounded-[28px] bg-white p-4 md:p-5" data-dash-state={c.state}>
                          <div className="flex items-start gap-3" data-dash-req-pet-0612="">
                            {(c.petData.pets.length > 0 || c.petData.species.length > 0) && <PetThumbs0612 pets={c.petData.pets} species={c.petData.species} count={c.petData.count} tone="owner" size={52} />}
                            <div className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                              <div className="min-w-0">
                                {(c.petData.pets.length > 0 || c.petData.species.length > 0) && <PetHeadText0612 data={c.petData} className="text-[16px] font-extrabold leading-snug text-[#210702]" />}
                                <p className={c.petData.pets.length || c.petData.species.length ? "text-[14px] font-bold text-[#A82E06]" : "text-[15px] font-bold text-[#210702]"}>{c.svc}</p>
                              </div>
                              {c.state !== "booked" && <p className="inline-flex min-w-0 items-start gap-1 text-xs font-semibold leading-snug text-[#6A3825]" data-dash-req-dates-663=""><AppIcon name="calendar" size={13} color={INK2} className="mt-px shrink-0" /><span className="min-w-0">{c.dates}</span></p>}
                            </div>
                          </div>
                          {c.petData.pets.slice(0, 2).map((pp) => <PetNudge0612 key={pp.id} pet={pp} />)}
                          {!((c.state === "none" || (c.state === "cands" && (c.reach?.candidates ?? 0) > 0)) && c.reach) && (
                          <p className="mt-1.5 flex items-start gap-1.5 text-sm font-bold" style={{ color: st.color }}>
                            <AppIcon name={st.icon} size={16} color={st.color} className="mt-0.5 shrink-0" />{st.text}
                          </p>
                          )}
                          {/* 05/12 (audit P1 n°5) — « 12 personnes prévenues · 2 candidats → Voir mes candidats » (chiffres du serveur). */}
                          {c.reach && (c.state === "none" || c.state === "cands" || c.state === "dates") && (
                            <p className="mt-1.5 flex items-start gap-1.5 text-[13px] font-bold leading-snug text-[#210702]" data-dash-reach={`${c.reach.notified}/${c.reach.candidates}`}>
                              <AppIcon name="people" size={15} color="#CF3A0B" className="mt-[1px] shrink-0" />
                              <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                              {c.reach.notified === 0 && c.reach.candidates === 0 ? (
                                <span className="font-semibold text-[#6A3825]">{l0512(lang, "reach_none")}</span>
                              ) : c.reach.notified === 0 ? (
                                // 05/12 (ZOE) — jamais « 0 personnes prévenues · 1 candidat » : seulement les candidats.
                                <span>{c.reach.candidates === 1 ? l0512(lang, "reach_cands_one") : l0512(lang, "reach_cands_many", { n: c.reach.candidates })}</span>
                              ) : (
                                <span>{l0512(lang, "reach_line", {
                                  notified: c.reach.notified === 1 ? l0512(lang, "reach_notified_one") : l0512(lang, "reach_notified_many", { n: c.reach.notified }),
                                  cands: c.reach.candidates === 0 ? l0512(lang, "reach_cands_zero") : c.reach.candidates === 1 ? l0512(lang, "reach_cands_one") : l0512(lang, "reach_cands_many", { n: c.reach.candidates }),
                                })}</span>
                              )}
                              {c.reach.candidates > 0 && c.state === "none" && (
                                <Link href="/posts" className="whitespace-nowrap text-[#A82E06] underline underline-offset-2">{l0512(lang, "reach_cta")} →</Link>
                              )}
                              </span>
                            </p>
                          )}
                          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
                            {best && c.state !== "none" && (
                              <div className="flex min-w-0 flex-1 items-center gap-3">
                                <Avatar a={best} size={44} />
                                <div className="min-w-0">
                                  <p className="flex items-center gap-1.5 truncate text-sm font-bold text-[#210702]">
                                    {(bw?.name || "").split(" ")[0]}
                                    {(c.state === "cands" || c.state === "dates") && c.count > 1 && <span className="whitespace-nowrap rounded-full bg-[#FFEBDE] px-2 py-0.5 text-[12px] font-bold text-[#A82E06]">{dz(lang, "best")}</span>}
                                  </p>
                                  <p className="flex flex-wrap items-center gap-x-2 text-xs text-[#6A3825]">
                                    {bw?.rating ? <span className="text-[#793F00]">★ {Number(bw.rating).toFixed(1)}</span> : null}
                                    {bw?.identityVerified ? <span className="inline-flex items-center gap-0.5 text-[#066230]"><AppIcon name="shield-check" size={12} color="#066230" />{dz(lang, "verified")}</span> : null}
                                    {c.price ? <span className="font-bold text-[#210702]">{dz(lang, "total", { price: c.price })}</span> : null}
                                  </p>
                                </div>
                                {c.others.length > 0 && (
                                  <div className="ml-1 hidden -space-x-2 sm:flex" aria-hidden="true">
                                    {c.others.map((o) => <Avatar key={applicationId(o)} a={o} size={28} />)}
                                  </div>
                                )}
                              </div>
                            )}
                            {!best && <div className="flex-1" />}
                            <Link
                              href={c.href}
                              className={`inline-flex min-h-[50px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-[24px] px-5 font-display text-[16px] font-bold transition hover:-translate-y-0.5 sm:w-auto ${primary ? "text-white" : ""}`}
                              style={primary ? { background: "#C73210" } : { background: c.state === "booked" ? "#D9F8E6" : "#FFEBDE", color: c.state === "booked" ? "#066230" : "#A82E06" }}
                              data-dash-cta={c.state}
                            >
                              {ctaOf(c)}<AppIcon name="arrow-right" size={16} color={primary ? "#fff" : c.state === "booked" ? "#066230" : "#A82E06"} />
                            </Link>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
            </section>
          )}

          {/* 05/12 (655) — « Tes profils » : préférés + vus récemment (absent tant que les deux listes sont vides). */}
          {isOwner && <div className="mt-4"><MyProfiles0512 /></div>}

          {/* ── GARDIEN / PROMENEUR : CANDIDATURES + DEMANDES PRÈS DE MOI ── */}
          {isProvider && (
            <section className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]" data-dash="provider">
              <div className="rounded-[28px] bg-white p-4 md:p-5">
                <h2 className="font-display text-xl font-bold tracking-[-0.02em] text-[#210702]">{dz(lang, "my_apps")}</h2>
                <p className="text-[13px] text-[#6A3825]">{dz(lang, "my_apps_sub")}</p>
                {!mainLoaded ? (
                  <p className="mt-3 text-sm text-[#6A3825]" aria-busy="true">{t("common_loading")}</p>
                ) : apps.length === 0 ? (
                  <p className="mt-3 rounded-2xl bg-[#FFEFE3] p-4 text-sm text-[#210702]">{dz(lang, "my_apps_empty")}</p>
                ) : (
                  <ul className="mt-3 divide-y divide-line">
                    {apps.slice(0, 6).map((a) => {
                      const pill = appPill(a.status);
                      const owner = (a as ApplicationItem & { owner?: { name?: string } }).owner;
                      const svc = a.serviceType ? d620(lang, `svc_${a.serviceType === "pet_sitting" ? "house_sitting" : a.serviceType}`) : ""; // 05/12 (audit #25) — un seul nom par service
                      const when = fmtDay(a.startDate || a.serviceDate);
                      return (
                        <li key={applicationId(a)}>
                          <Link href={`/bookings?id=${encodeURIComponent(applicationId(a))}`} className="flex items-center gap-3 py-2.5">
                            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-xs font-bold text-white" style={{ background: ROLE_COLOR.owner }}>{(owner?.name || "?").slice(0, 1).toUpperCase()}</span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-sm font-bold leading-snug text-[#210702]">{dz(lang, "app_for", { name: (owner?.name || "").split(" ")[0] || "—", svc: svc.startsWith("svc_") ? "" : svc })}</span>
                              <span className="block text-xs leading-snug text-[#6A3825]">{[a.petName, when].filter(Boolean).join(" · ")}</span>
                            </span>
                            <span className="shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[13px] font-bold" style={{ background: pill.bg, color: pill.fg }}>{pill.text}</span>
                          </Link>
                          {a.status === "pending" && a.otherChosen655 === true && (
                            <p className="mb-2 flex items-start gap-1.5 rounded-xl px-3 py-2 text-[12px] font-bold leading-snug" style={{ background: "#FFEFD1", color: "#793F00" }} data-dash-other-chosen-655="">
                              <AppIcon name="clock" size={13} color="#793F00" /><span>{pt0612(lang, "m_other_chosen")}</span>
                            </p>
                          )}
                          {(() => {
                            // 05/12 (audit #18) — proposition de prix du propriétaire : Accepter / Garder mon prix, ici.
                            const id = applicationId(a);
                            const ans = offerAns[id];
                            const po = pendingOffer0512(a);
                            if (ans === "ok" || ans === "no" || ans === "gone" || ans === "paid") {
                              return <p className="mb-2 rounded-xl px-3 py-2 text-[12px] font-bold" style={ans === "ok" ? { background: "#D9F8E6", color: "#066230" } : { background: "var(--z-tint-soft, #FFEFE3)", color: "#6A3825" }} data-dash-offer-done={ans}>
                                {ans === "ok" ? l0512(lang, "offer_done_ok") : ans === "no" ? l0512(lang, "offer_done_no", { name: (owner?.name || "").split(" ")[0] || "—" }) : ans === "paid" ? w663(lang, "prix663_prov_err_paid") : l0512(lang, "offer_err_gone")}
                              </p>;
                            }
                            if (!po) return null;
                            // 663 (D12) — « 13 déc. à 17 h 54 » en français, comme l'app ; autres langues : format d'avant.
                            const until = po.expiresAt ? whenText663(new Date(po.expiresAt), lang, { locale: lang === "en" ? "en-US" : lang }) : "";
                            const answer = async (v: "accept" | "decline") => {
                              setOfferAns((m) => ({ ...m, [id]: "busy" }));
                              try {
                                await answerPriceOffer0512(id, v);
                                setOfferAns((m) => ({ ...m, [id]: v === "accept" ? "ok" : "no" }));
                                trackSiteEvent0512(`dash_offre_${v === "accept" ? "acceptee" : "refusee"}`);
                              } catch (e) {
                                const code = apiErrorCode0512(e);
                                const gone = code === "OFFER_EXPIRED" || code === "OFFER_ANSWERED" || code === "OFFER_GONE" || code === "NO_OFFER" || (e instanceof ApiError0512 && (e.status === 404 || e.status === 410));
                                // 663 — le propriétaire est en train de payer (on réessaie plus tard) / la réservation est déjà payée.
                                setOfferAns((m) => ({ ...m, [id]: code === "OFFER_PAYMENT_IN_PROGRESS" ? "paying" : code === "OFFER_ALREADY_PAID" ? "paid" : gone ? "gone" : "err" }));
                                trackSiteEvent0512(`dash_offre_echec_${String(code || (e instanceof ApiError0512 ? e.status : "reseau")).toLowerCase().slice(0, 30)}`);
                              }
                            };
                            return (
                              <div className="mb-2 rounded-2xl p-3" style={{ background: tint.light }} data-dash-offer="">
                                <p className="text-[13px] font-extrabold" style={{ color: tint.dark }}>{l0512(lang, "offer_title")}</p>
                                {/* 663 (G7) — d'abord ce que LE PRESTATAIRE reçoit (« Camille te propose 8,00 € »), puis son prix actuel
                                    (« Au lieu de 6,00 €. ») : mots de l'app. Le total payé par le propriétaire (frais compris) n'est plus
                                    la première chose lue. */}
                                <p className="mt-0.5 text-[14px] font-extrabold leading-snug text-[#210702]" data-dash-offer-net-663="">{w663(lang, "ux655_offer_title_net", { name: (owner?.name || "").split(" ")[0] || "—", amount: money(po.net, po.currency, lang) })}</p>
                                {po.currentNet != null && Math.abs(po.currentNet - po.net) >= 0.005 && <p className="mt-0.5 text-[13px] font-semibold leading-snug text-[#210702]" data-dash-offer-instead-663="">{w663(lang, "ux655_offer_instead", { current: money(po.currentNet, po.currency, lang) })}</p>}
                                {/* 663 — proposition reçue APRÈS le choix : « Ta candidature est déjà retenue. Camille te propose un autre prix avant de payer. » (sous le prix, comme l'app) */}
                                {a.status === "accepted" && <p className="mt-0.5 text-[12px] font-semibold leading-snug text-[#6A3825]" data-prix663-prov-chosen="">{w663(lang, "prix663_prov_chosen", { name: (owner?.name || "").split(" ")[0] || "—" })}</p>}
                                {until && <p className="mt-0.5 text-[12px] font-semibold text-[#6A3825]">{l0512(lang, "offer_until", { date: until })}</p>}
                                <div className="mt-2 flex flex-wrap gap-2">
                                  <SignatureButton tone={role === "walker" ? "walker" : "sitter"} icon="check" label={l0512(lang, "offer_accept")} loading={ans === "busy"} disabled={ans === "busy"} onClick={() => void answer("accept")} className="min-w-0 flex-[1_1_auto] whitespace-nowrap" />
                                  <SignatureButton tone={role === "walker" ? "walker" : "sitter"} kind="secondary" label={l0512(lang, "offer_keep")} disabled={ans === "busy"} onClick={() => void answer("decline")} className="min-w-0 flex-[1_1_auto] whitespace-nowrap !px-3" />
                                </div>
                                {ans === "err" && <p className="mt-1.5 text-[12px] font-bold text-[#A82E06]" role="alert">{l0512(lang, "offer_err")}</p>}
                                {ans === "paying" && <p className="mt-1.5 text-[12px] font-bold text-[#A82E06]" role="alert" data-prix663-prov-paying="">{w663(lang, "prix663_prov_err_paying")}</p>}
                              </div>
                            );
                          })()}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
              <div className="flex flex-col rounded-[28px] p-4 md:p-5" style={{ background: tint.light }}>
                <h2 className="font-display text-xl font-bold tracking-[-0.02em]" style={{ color: tint.dark }}>{dz(lang, "nearby_title")}</h2>
                <p className="mt-1 text-sm text-[#210702]">{nearbyCount ? dz(lang, nearbyCount === 1 ? "nearby_sub_1" : "nearby_sub_n", { n: nearbyCount }) : dz(lang, "nearby_sub_0")}</p>
                {/* 06/12 — les 3 premières demandes, l'animal d'abord (photo + « Rex · Corgi · 3 ans ») ; toucher = la demande ouverte. */}
                {nearbyList.length > 0 && (
                  <ul className="mt-3 space-y-2" data-dash-nearby-0612="">
                    {nearbyList.map((p) => {
                      const id = String(postIdOf(p) || "");
                      const d = petsOf0612(p);
                      const line = petHead0612(lang, speciesLabel0612, d);
                      const svc = (p.serviceTypes || []).map((x) => d620(lang, `svc_${x === "pet_sitting" ? "house_sitting" : x}`)).filter((x) => !x.startsWith("svc_")).join(" · ");
                      const tbd = (p.dateMode || "") === "tbd" || !p.startDate;
                      const dates = slotNoBreak663(hourSlot663(p, { now: new Date(), lang })) || (tbd ? dz(lang, "dates_tbd") : [fmtDay(p.startDate), fmtDay(p.endDate)].filter(Boolean).filter((x, i, arr) => arr.indexOf(x) === i).join(" → "));
                      return (
                        <li key={id}>
                          <Link href={`/posts?open=${encodeURIComponent(id)}`} className="flex items-center gap-3 rounded-[18px] bg-white p-2.5 transition hover:-translate-y-px" style={{ boxShadow: "0 6px 16px -12px rgba(33,7,2,.5)" }} data-dash-nearby-row-0612={id}>
                            <PetThumbs0612 pets={d.pets} species={d.species} count={d.count} tone={role === "walker" ? "walker" : "sitter"} size={46} />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[15px] font-extrabold text-[#210702]">{line || svc}</span>
                              {/* 663 — le créneau exact est long : il passe à la ligne au lieu d'être coupé par « … ». */}
                              <span className="block text-[12.5px] font-bold leading-snug" style={{ color: tint.dark }} data-dash-nearby-dates-663="">{[line ? svc : "", dates].filter(Boolean).join(" · ")}</span>
                            </span>
                            <AppIcon name="arrow-right" size={16} color={tint.dark} />
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
                <div className="mt-auto pt-4">
                  <Link href="/posts" className="k667-btn">
                    {dz(lang, "nearby_cta")}<AppIcon name="arrow-right" size={16} color="#fff" />
                  </Link>
                </div>
              </div>
            </section>
          )}

          {/* 05/12 (655) — « Ma présentation vidéo » (disparaît si la fonction est coupée côté serveur). */}
          {isProvider && <div className="mt-4"><MyVideoBlock0512 role={role as "sitter" | "walker"} /></div>}

          {/* ── À FAIRE AUJOURD'HUI ── (masqué pour un propriétaire sans demande : la grande carte EST l'action) */}
          {!(isOwner && mainLoaded && reqCards.length === 0 && todo.length === 0) && (
          <section className="mt-5" data-dash="todo">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-xl font-bold tracking-[-0.02em] text-[#210702]">{dz(lang, "todo_title")}</h2>
              <span className="ml-auto hidden text-xs font-semibold text-[#6A3825] sm:inline">{new Date().toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "long" })}</span>
            </div>
            {todo.length === 0 ? (
              <p className="mt-3 rounded-2xl bg-white p-4 text-sm text-[#210702]">{todoReady ? dz(lang, "todo_none") : t("common_loading")}</p>
            ) : (
              <ul className="mt-3 grid grid-cols-1 gap-2 lg:grid-cols-2">
                {todo.map((it, i) => (
                  <li key={`${it.label}-${i}`} className="min-w-0">
                    <Link href={it.href} className="flex min-h-[68px] items-center gap-3 rounded-[24px] bg-white p-3.5 transition hover:-translate-y-0.5">
                      <span className="relative grid h-11 w-11 shrink-0 place-items-center rounded-[16px]" style={{ background: it.light }}>
                        <AppIcon name={it.icon} size={20} color={it.color} />
                        {it.count != null && it.count > 0 && (
                          <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full px-1 text-[11px] font-bold text-white" style={{ background: it.color }}>{it.count > 99 ? "99+" : it.count}</span>
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-bold leading-tight text-[#210702]">{it.label}</span>
                        {it.sub && <span className="mt-0.5 block text-xs leading-snug text-[#6A3825]">{it.sub}</span>}
                      </span>
                      <span className="shrink-0 whitespace-nowrap rounded-[18px] px-3.5 py-2 font-display text-[14px] font-bold" style={{ background: "var(--k-tint)", color: "var(--k-deep)" }}>{it.cta}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          )}

          {isProvider && <div id="tarifs" className="scroll-mt-24"><RatesGrid620 role={role as "sitter" | "walker"} lang={lang} /></div>}
          {/* 1011 — « J'ai un véhicule » (badge « Véhiculé » côté propriétaire). */}
          {isProvider && <VehicleToggle1011 role={role as "sitter" | "walker"} lang={lang} className="mt-3" />}

          {/* PawMap : la raison de venir sur grand écran (une seule carte, pas de doublon du menu). */}
          <Link href="/map" className={`group mt-4 flex items-center gap-4 rounded-[24px] bg-[#FFEFE3] p-4 text-[#210702] transition md:p-5 ${tint.hoverBg}`}>
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white"><PawMapLogo size={34} title={null} /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-base font-semibold">{dz(lang, "map_title")}</span>
              <span className="block text-sm text-[#6A3825]">{dz(lang, "map_sub")}</span>
            </span>
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white transition group-hover:translate-x-1"><AppIcon name="arrow-right" size={18} color={tint.dark} /></span>
          </Link>

          {premiumLeft != null && (
            <Link href="/boutique" className="group mt-3 flex items-center gap-3 rounded-[20px] bg-[#FFF5E2] p-3.5 transition hover:bg-[#FFEBC6]" style={{ boxShadow: "inset 0 0 0 1.5px #FFD17F" }} data-dash="premium">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/pawpremium_logo.svg" alt="" width={34} height={34} />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold text-[#623300]">PawPremium</span>
                <span className="block text-xs leading-snug text-[#793F00]">{dz(lang, "premium_sub", { left: premiumLeft < 0 ? dz(lang, "unlimited") : dz(lang, "days", { n: premiumLeft }) })}</span>
              </span>
              <span className="whitespace-nowrap text-xs font-bold text-[#793F00]">{dz(lang, "premium_cta")} ›</span>
            </Link>
          )}

          {myRank && (
            <Link href="/pawpoints" className="mt-6 block transition hover:-translate-y-px" data-dash-rank="">
              <RankProgress611 rank={myRank} showHow={false} />
              {myPins && <PinChips1910 pins={myPins} className="mt-2" />}
            </Link>
          )}

          {/* Code promo et « Une idée ? » : repliés, en bas. */}
          <div className="mt-6 grid gap-3 lg:grid-cols-2">
            <details id="promo" className="scroll-mt-24 rounded-[20px] bg-[#FFEFE3] p-4 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold text-[#210702]">
                <AppIcon name="ticket" size={16} color={accent} />{dz(lang, "promo_q")}<span className="ml-auto text-[#945F49]">›</span>
              </summary>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <input type="text" value={promoCode} onChange={(e) => setPromoCode(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") handleApplyPromo(); }} placeholder={dz(lang, "promo_ph")} aria-label={dz(lang, "promo_ph")} className="min-w-0 flex-1 rounded-full border border-line bg-white px-4 py-2.5 text-sm tracking-wide text-[#210702] outline-none placeholder:text-[#945F49] focus:border-[#CF3A0B]" />
                <div className="shrink-0 sm:w-40">
                  <SignatureButton label={t("promo_apply")} icon="ticket" tone={role} onClick={handleApplyPromo} disabled={!promoCode.trim()} loading={promoBusy} />
                </div>
              </div>
              {promoMsg && <p className={`mt-3 text-sm ${promoMsg.ok ? "text-[#066230]" : "text-[#C22323]"}`}>{promoMsg.text}</p>}
            </details>
            <details className="rounded-[20px] bg-[#FFEFE3] p-4 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold text-[#210702]">
                <AppIcon name="megaphone" size={16} color={accent} />{dz(lang, "feedback_q")}<span className="ml-auto text-[#945F49]">›</span>
              </summary>
              <div className="-mx-1 [&>section]:mt-2 [&>section]:bg-white">
                <FeedbackBox tone={role} />
              </div>
            </details>
          </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SideLink({ href, icon, label, badge, tint, small }: { href: string; icon: AppIconName; label: string; badge?: number; tint: Tint; small?: boolean }) {
  const pathname = usePathname();
  const current = pathname === href || (href !== "/dashboard" && !href.startsWith("#") && pathname?.startsWith(href + "/"));
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className={`group flex ${small ? "min-h-[36px]" : "min-h-[40px]"} items-center gap-3 rounded-xl px-3 py-1 text-sm font-medium transition ${current ? `${tint.currentBg} ${tint.currentText}` : `text-[#210702] ${tint.hoverBg} ${tint.hoverText}`}`}
    >
      <span className="relative grid h-7 w-7 shrink-0 place-items-center">
        <AppIcon name={icon} size={small ? 17 : 19} color={current ? tint.dark : "currentColor"} />
        {badge && badge > 0 ? (
          <span className="absolute -right-2 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#E53715] px-1 text-[10px] font-bold text-white">{badge > 99 ? "99+" : badge}</span>
        ) : null}
      </span>
      <span className="min-w-0 flex-1 leading-tight">{label}</span>
    </Link>
  );
}
