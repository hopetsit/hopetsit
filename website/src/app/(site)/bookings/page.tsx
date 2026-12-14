"use client";

// v23.1 part 146 — page « Réservations ».
// 664 (LEO, 13/12/2026 — cahier de Daniel, §4) — TROIS VUES, les mêmes que l'app :
//   • Rendez-vous (par défaut) : en cours, puis confirmées et payées, de la plus proche à la plus lointaine ;
//   • Demandes : demandes, candidatures, offres et réservations acceptées mais pas payées, ce que je dois faire en tête ;
//   • Historique : terminées, annulées, refusées, expirées.
// « Action requise » n'apparaît que si le profil actif doit agir ; la pastille du menu compte ces actions (lib/hub664).
// Un dossier s'ouvre DANS la page (?id=…) : la liste reste en place, la position de lecture est gardée. Les mises à jour
// en direct se font sans écran de chargement. Paiement : mêmes routes et mêmes gardes qu'avant (04/12).
import Link from "@/components/SiteLink";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useT } from "@/lib/i18n/LanguageProvider";
import { g1011 } from "@/lib/i18n/langues1011";
import BackLink from "@/components/BackLink";
import { AppIcon } from "@/components/AppIcon";
import { HubCard664, HubFiche664, ROLE_TONE_664, action664, facts664 } from "@/components/Hub664";
import { SignatureButton } from "@/components/SignatureButton";
import {
  ApiError,
  createBookingPaymentIntent,
  getMyApplications,
  getMyBookings,
  getMyPosts,
  getStoredUser,
  respondToBooking,
  type ApplicationItem,
  type AuthUser,
  type Booking,
  type RequestPost,
} from "@/lib/api";
import { useSocketEvent } from "@/lib/useSocket";
import { useAuth } from "@/lib/useAuth";
import { buildHub664, findItem664, type HubView664 } from "@/lib/hub664";
import { saveActionCount664 } from "@/lib/hubCount664";
import { h664 } from "@/lib/i18n/hub664";
// 04/12/2026 (analyse des paiements) — A1 : encart « Confirme ton e-mail pour payer » ; A3 : refus du serveur en
// phrase locale + bouton ; A6 : pays déduit de la devise transmis à /pay.
import { EmailVerifyBox0412 } from "@/components/EmailVerifyBox0412";
import { trackSiteEvent } from "@/components/SiteAnalytics";
import { p0412 } from "@/lib/i18n/pay0412";
import { isBookingReleased0412, isEmailNotVerified0412, payIntentErrorText0412, payPageHref0412 } from "@/lib/pay0412";

const VIEW_PARAM: Record<HubView664, string> = { rdv: "", asks: "demandes", history: "historique" };
const viewFrom = (v: string | null): HubView664 => (v === "demandes" ? "asks" : v === "historique" ? "history" : "rdv");
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export default function BookingsPage() {
  return (
    <Suspense fallback={<div className="mx-auto min-h-[70vh] max-w-3xl px-4 py-12" aria-busy="true" />}>
      <BookingsInner />
    </Suspense>
  );
}

function BookingsInner() {
  const { t, lang } = useT();
  const router = useRouter();
  const params = useSearchParams();
  const { user: authUser } = useAuth();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [apps, setApps] = useState<ApplicationItem[]>([]);
  const [posts, setPosts] = useState<RequestPost[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [respondingId, setRespondingId] = useState<string | null>(null);
  const [payingId, setPayingId] = useState<string | null>(null);
  // 04/12 — réservation dont le paiement attend le code e-mail ; réservation qui ne peut plus être payée.
  const [verifyBooking, setVerifyBooking] = useState<Booking | null>(null);
  const [payGone, setPayGone] = useState(false);
  // 04/12 — chargement en panne : un bouton « Réessayer », pas « Aucune réservation » (faux).
  const [loadFailed, setLoadFailed] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const seq = useRef(0);
  const listScroll = useRef<number | null>(null);

  const view = viewFrom(params.get("vue"));
  const openId = params.get("id") || "";

  /** Relit tout. Silencieux : la liste affichée reste en place. Une réponse d'un ancien profil est ignorée. */
  const refresh = useCallback(async () => {
    const u = getStoredUser();
    if (!u) return;
    const n = ++seq.current;
    try {
      const [b, a, p] = await Promise.all([
        getMyBookings(),
        getMyApplications().catch(() => null),
        u.role === "owner" ? getMyPosts().catch(() => null) : Promise.resolve([] as RequestPost[]),
      ]);
      if (n !== seq.current || getStoredUser()?.id !== u.id) return;
      setBookings(b);
      if (a) setApps(a); // en panne : on garde ce qui était affiché
      if (p) setPosts(p);
      setNow(new Date());
      setLoadFailed(false);
      setLoaded(true);
    } catch (e) {
      if (n !== seq.current) return;
      if (e instanceof ApiError && e.status === 401) { router.replace("/login?redirect=/bookings"); return; }
      setLoadFailed(true);
      setLoaded(true);
    }
  }, [router]);

  // Connexion, puis à chaque changement de profil : on repart d'une liste vide (jamais les dossiers de l'autre profil).
  const authKey = authUser ? `${authUser.role}:${authUser.id}` : "";
  useEffect(() => {
    const u = getStoredUser();
    if (!u) { router.replace("/login?redirect=/bookings"); return; }
    setUser(u);
    setBookings([]); setApps([]); setPosts([]); setLoaded(false); setError(null);
    void refresh();
  }, [router, refresh, authKey]);

  // « Aujourd'hui / Demain », ouverture du code : recalculés chaque minute et au retour sur l'onglet.
  useEffect(() => {
    const iv = window.setInterval(() => setNow(new Date()), 60_000);
    const onVis = () => { if (document.visibilityState === "visible") void refresh(); };
    document.addEventListener("visibilitychange", onVis);
    return () => { window.clearInterval(iv); document.removeEventListener("visibilitychange", onVis); };
  }, [refresh]);

  useSocketEvent("booking:accepted", () => { void refresh(); });
  useSocketEvent("booking:paid", () => { void refresh(); });
  useSocketEvent("booking:service-updated", () => { void refresh(); });
  useSocketEvent("application:new", () => { void refresh(); });
  useSocketEvent("notification.new", () => { void refresh(); });

  const role = user?.role || "owner";
  const isOwner = role === "owner";
  const T = ROLE_TONE_664[role];
  const hub = useMemo(() => buildHub664({ role, bookings, apps, posts, now }), [role, bookings, apps, posts, now]);
  const actions = hub.actions.length;
  useEffect(() => { if (loaded && user && !loadFailed) saveActionCount664(user, actions); }, [loaded, loadFailed, user, actions]);

  const fiche = openId ? findItem664(hub, openId) : null;
  const show = fiche ? fiche.view : view;

  const go = useCallback((o: { view?: HubView664; id?: string }, replace = false) => {
    const q = new URLSearchParams();
    const v = VIEW_PARAM[o.view || "rdv"];
    if (v) q.set("vue", v);
    if (o.id) q.set("id", o.id);
    const url = `/bookings${q.toString() ? `?${q.toString()}` : ""}`;
    if (replace) window.history.replaceState(null, "", url); else window.history.pushState(null, "", url);
  }, []);
  const openItem = (key: string) => {
    listScroll.current = window.scrollY;
    trackSiteEvent("cta_click", { label: "resa_fiche_664" });
    go({ view: show, id: key });
  };
  const closeItem = () => { go({ view: show }); };
  // Ouverture : en haut de la fiche. Fermeture (bouton ou retour du navigateur) : là où on lisait la liste.
  const ficheKey = fiche?.key || "";
  const wasOpen = useRef("");
  useIsoLayoutEffect(() => {
    if (ficheKey && ficheKey !== wasOpen.current) window.scrollTo({ top: 0 });
    if (!ficheKey && wasOpen.current && listScroll.current != null) window.scrollTo({ top: listScroll.current });
    wasOpen.current = ficheKey;
  }, [ficheKey]);

  async function handleRespond(id: string, action: "accept" | "reject") {
    if (action === "reject" && !confirm(t("bookings_reject_confirm"))) return;
    setRespondingId(id);
    setError(null);
    try {
      const updated = await respondToBooking(id, action);
      setBookings((list) => list.map((b) => (b.id === id ? { ...b, ...updated } : b)));
      void refresh();
    } catch (e) {
      // 04/12 — plus de fenêtre du navigateur en anglais : phrase locale dans la page.
      setError(p0412(lang, e instanceof ApiError && e.status === 0 ? "err_network" : "bookings_respond_fail"));
      try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch { /* sans défilement */ }
    } finally {
      setRespondingId(null);
    }
  }

  // Paiement d'une réservation depuis le site (parité app) : PaymentIntent Airwallex puis pont HPP /pay, qui revient
  // sur /pay/done?purpose=booking pour confirmer côté backend.
  async function handlePay(booking: Booking) {
    setPayingId(booking.id);
    setError(null);
    setPayGone(false);
    trackSiteEvent("cta_click", { label: "resa_payer" });
    try {
      const intent = await createBookingPaymentIntent(booking.id);
      if (!intent.clientSecret || !intent.paymentIntentId) throw new Error(g1011(lang, "pay_unavailable"));
      const currency = (intent.currency || booking.pricing?.currency || booking.currency || "EUR").toUpperCase();
      // 16/10 (LEO) — le montant s'affiche sur /pay pendant la redirection.
      // ⚠️ `intent.amount` est en CENTIMES (mesuré 16/10) → prix de la réservation, en euros.
      const amt = booking.pricing?.totalPrice ?? booking.totalAmount ?? booking.basePrice ?? 0;
      // 04/12 (A6) — le pays suit la devise (USD → US…), /pay ne met plus « FR » d'office.
      router.push(payPageHref0412({ intentId: intent.paymentIntentId, secret: intent.clientSecret, currency, bookingId: booking.id, amount: amt }));
    } catch (e) {
      setPayingId(null);
      if (e instanceof ApiError && e.status === 401) { router.replace("/login?redirect=/bookings"); return; }
      // 04/12 (A1) — e-mail non vérifié : l'encart du code, puis le paiement reprend seul.
      if (isEmailNotVerified0412(e)) {
        setVerifyBooking(booking);
        try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch { /* sans défilement */ }
        return;
      }
      trackSiteEvent("cta_click", { label: "resa_payer_echec" });
      if (isBookingReleased0412(e)) { setPayGone(true); void refresh(); }
      // 04/12 (A3) — phrase locale, jamais le texte anglais du serveur ni « Network error ».
      setError(e instanceof ApiError ? payIntentErrorText0412(lang, e, "page") : e instanceof Error && e.message ? e.message : p0412(lang, "err_generic"));
      try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch { /* sans défilement */ }
    }
  }

  // « Action requise » : le dossier concerné, ou la vue qui les contient s'il y en a plusieurs.
  const openAction = () => {
    trackSiteEvent("cta_click", { label: "resa_action_requise_664" });
    if (actions === 1) {
      const only = hub.actions[0];
      const a = action664(only, role, lang, "");
      if (a.kind === "href" && a.href) { router.push(a.href); return; }
      openItem(only.key);
      return;
    }
    if (hub.actions.some((i) => i.view === "asks")) go({ view: "asks" });
    else document.querySelector("[data-hub-list-664]")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const asksActions = hub.asks.filter((i) => i.needsAction).length;
  const rdvActions = hub.rdv.filter((i) => i.needsAction).length;
  const tabs: { v: HubView664; label: string; badge: number }[] = [
    { v: "rdv", label: h664(lang, "tab_rdv"), badge: rdvActions },
    { v: "asks", label: h664(lang, "tab_asks"), badge: asksActions },
    { v: "history", label: h664(lang, "tab_history"), badge: 0 },
  ];
  const list = hub[view];
  const groups = (view === "rdv"
    ? [{ key: "ongoing", title: h664(lang, "bh0812_pinned"), items: list.filter((i) => i.ongoing) }, { key: "upcoming", title: h664(lang, "resa664_sec_upcoming"), items: list.filter((i) => !i.ongoing) }]
    : view === "asks"
      ? [{ key: "you", title: h664(lang, "resa664_sec_you"), items: list.filter((i) => i.needsAction) }, { key: "other", title: h664(lang, "resa664_sec_other"), items: list.filter((i) => !i.needsAction) }]
      : [{ key: "history", title: "", items: list }]).filter((g) => g.items.length > 0);
  const one = actions === 1 ? hub.actions[0] : null;
  const oneFacts = one ? facts664(one, role, lang) : null;

  return (
    <div className="mx-auto max-w-3xl px-4 pb-28 pt-8 md:pb-20 md:pt-12" data-hub-664={show}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-x-1.5 gap-y-2">
        <BackLink href="/dashboard" label={t("nav_dashboard")} />
        <Link href="/invoices" className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-2.5 text-[13px] font-bold sm:gap-2 sm:px-4 sm:text-[14px]" style={{ background: T.light, color: T.dark }} data-hub-money-664="">
          <AppIcon name="wallet" size={16} color={T.dark} />{h664(lang, "money")}
        </Link>
      </div>

      {error && (
        <div className="mb-4 rounded-[18px] px-4 py-3 text-[15px] font-semibold" style={{ background: "#FFE2D0", color: "#902705" }} role="alert">
          {error}
          {payGone && (
            <Link href="/posts" className="mt-2 flex min-h-[44px] items-center justify-center rounded-full bg-[#E53715] px-5 py-2 text-sm font-extrabold text-white">
              {p0412(lang, "open_requests")}
            </Link>
          )}
        </div>
      )}
      {verifyBooking && (
        <div className="mb-4 max-w-md">
          <EmailVerifyBox0412
            lang={lang}
            onVerified={() => { const b = verifyBooking; setVerifyBooking(null); void handlePay(b); }}
            onClose={() => setVerifyBooking(null)}
          />
        </div>
      )}

      {fiche && (
        <HubFiche664 item={fiche} role={role} now={now} paying={payingId === fiche.booking?.id} responding={respondingId === fiche.booking?.id}
          onBack={closeItem} onPay={handlePay} onRespond={handleRespond} onChanged={() => { void refresh(); }} />
      )}

      {/* La liste reste montée derrière la fiche : pas de rechargement ni de saut au retour. */}
      <div hidden={!!fiche}>
        <h1 className="font-display text-[28px] font-extrabold leading-tight text-[#210702] md:text-4xl">{h664(lang, "title")}</h1>

        <div role="tablist" aria-label={h664(lang, "title")} className="mt-4 grid grid-cols-3 gap-1 rounded-[18px] p-1" style={{ background: T.light }}>
          {tabs.map((x) => {
            const on = view === x.v;
            return (
              <button key={x.v} type="button" role="tab" aria-selected={on} onClick={() => { if (!on) go({ view: x.v }, true); }}
                className="relative flex min-h-[48px] min-w-0 items-center justify-center gap-1.5 rounded-[14px] px-1 text-center text-[14px] font-extrabold leading-tight"
                style={on ? { background: T.main, color: "#fff" } : { color: T.dark }} data-hub-tab-664={x.v}>
                <span className="min-w-0">{x.label}</span>
                {x.badge > 0 && <span className="absolute -top-1.5 right-0.5 grid h-5 min-w-5 place-items-center rounded-full px-1 text-[12px] font-extrabold sm:static" style={on ? { background: "#fff", color: T.dark, boxShadow: `0 0 0 1.5px ${T.main}` } : { background: T.main, color: "#fff" }} data-hub-badge-664={x.badge}>{x.badge}</span>}
              </button>
            );
          })}
        </div>

        {/* « Action requise » : seulement si CE profil doit agir. */}
        {view === "rdv" && actions > 0 && (
          <button type="button" onClick={openAction} className="mt-4 flex w-full items-center gap-3 rounded-[20px] p-3.5 text-left" style={{ background: "#FFEAC2", boxShadow: "inset 0 0 0 1.5px #FFBC48" }} data-hub-action-664={actions}>
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full" style={{ background: "#6C3800" }}><AppIcon name="bell" size={20} color="#fff" /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-[16px] font-extrabold leading-snug text-[#210702]">{h664(lang, actions === 1 ? "act_one" : "act_many", { n: actions })}</span>
              <span className="block text-[14px] font-semibold leading-snug" style={{ color: "#653400" }}>
                {one && oneFacts ? [action664(one, role, lang, oneFacts.pet).label, oneFacts.pet, oneFacts.withName].filter(Boolean).join(" · ") : h664(lang, "act_see")}
              </span>
            </span>
            <AppIcon name="arrow-right" size={20} color="#6C3800" className="shrink-0" />
          </button>
        )}

        {loadFailed && (
          <div className="mt-4 rounded-[18px] p-4" style={{ background: "#FFE2D0" }} role="alert">
            <p className="text-[15px] font-semibold" style={{ color: "#902705" }}>{p0412(lang, "bookings_load_fail")}</p>
            <div className="mt-3 max-w-xs"><SignatureButton tone={role} kind="secondary" label={p0412(lang, "retry")} onClick={() => refresh()} /></div>
          </div>
        )}

        {!loaded ? (
          <ul className="mt-4 space-y-3" aria-busy="true" aria-label={t("common_loading")}>
            {[0, 1].map((k) => <li key={k} className="h-[196px] animate-pulse rounded-[22px]" style={{ background: T.light }} />)}
          </ul>
        ) : list.length > 0 ? (
          <div data-hub-list-664={view}>
            {/* Deux groupes seulement quand les deux existent (mots de l'app) : en cours / à venir, à toi d'agir / l'autre. */}
            {groups.map((g) => (
              <section key={g.key} className="mt-4">
                {groups.length > 1 && <h2 className="mb-2 px-1 text-[15px] font-extrabold" style={{ color: T.dark }} data-hub-group-664={g.key}>{g.title}</h2>}
                <ul className="space-y-3">
                  {g.items.map((i) => <HubCard664 key={i.key} item={i} role={role} now={now} paying={payingId === i.booking?.id} onOpen={openItem} onPay={handlePay} />)}
                </ul>
              </section>
            ))}
          </div>
        ) : loadFailed ? null : (
          <div className="mt-4 rounded-[22px] bg-white px-5 py-9 text-center" style={{ boxShadow: `inset 0 0 0 1.5px ${T.line}` }} data-hub-empty-664={view}>
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-full" style={{ background: T.light }}><AppIcon name={view === "history" ? "clock" : view === "asks" ? "megaphone" : "calendar"} size={26} color={T.main} /></span>
            <p className="mt-3 font-display text-[19px] font-extrabold text-[#210702]">{h664(lang, view === "rdv" ? "rdv_empty_t" : view === "asks" ? "asks_empty_t" : "history_empty_t")}</p>
            <p className="mx-auto mt-1 max-w-sm text-[15px] font-semibold leading-snug" style={{ color: "#5F2D1B" }}>
              {h664(lang, view === "rdv" ? "rdv_empty_s" : view === "asks" ? (isOwner ? "asks_empty_o" : "asks_empty_p") : "history_empty_s")}
            </p>
            {view !== "history" && (
              <div className="mx-auto mt-4 max-w-xs">
                {view === "rdv" && hub.asks.length > 0
                  ? <SignatureButton tone={role} kind="secondary" icon="megaphone" label={h664(lang, "see_asks")} onClick={() => go({ view: "asks" }, true)} />
                  : <SignatureButton tone={role} icon={isOwner ? "megaphone" : "search"} label={h664(lang, isOwner ? "publish" : "nearby")} href={isOwner ? "/posts/create" : "/posts"} />}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
