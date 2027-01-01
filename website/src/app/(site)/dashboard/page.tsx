"use client";

// 18/12/2026 (DASH, refonte « 668 » — paquet de Daniel « HoPetSit-Web-Claude-Code », maquette 02) — LE TABLEAU DE BORD,
// UNE structure paramétrée par le rôle actif (propriétaire orange, gardien bleu, promeneur vert) :
//   · barre latérale sur ordinateur, tiroir sur téléphone (components/dash668/Sidebar668) : sélecteur de rôle, menu selon
//     les droits du rôle, « Plus », télécharger l'app, déconnexion ;
//   · bandeau du rôle (Hello668) : « Bonjour <prénom> » (sinon salutation générique), badge du rôle, « En direct »
//     seulement si la connexion temps réel est établie (useSocket), UNE action principale, Rex ;
//   · trois indicateurs cliquables, vrais nombres (Stats668) ; « À suivre » (FollowUp668) : actions en attente, puis le
//     prochain rendez-vous (réservation ou rencontre gratuite), états chargement / erreur + Réessayer / vide ;
//   · tout le reste de l'ancien tableau de bord, gardé (Extras668, UnreadCard663, NotificationBanner…).
// Données : routes existantes seulement (/bookings/my, /applications/my, /posts/my, /posts/requests, /conversations/list,
// /home663/unread, /users/me/roles, /users/me/profile, /subscriptions/status, /pawpoints/me). Classement : buildHub664
// (le même que la page Réservations). Rien n'est payé, accepté ni annulé ici : les cartes ouvrent les parcours.
// Changer de rôle : le corps de page est remonté (clé = compte + rôle) → droits, compteurs, listes et actions relus, aucune
// donnée d'un rôle ne reste affichée sous un autre.
// ⚠️ PIÈGE DU 20/09 : tous les hooks restent EN TÊTE de chaque composant, avant le premier `return` conditionnel.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n/LanguageProvider";
import type { Lang } from "@/lib/i18n/langs";
import {
  ApiError, clearAuth, getConversations, getHomeUnread663, getTeamChat676, getMyApplications, getMyBookings, getMyPosts, getMyProfile,
  getMyRoles, getRequestPostsFeed672, getStoredUser, switchRole,
  type ApplicationItem, type AuthRole, type AuthUser, type Booking, type RequestPost, type UserProfile,
} from "@/lib/api";
import { AUTH_EVENT } from "@/lib/useAuth";
import { useSocket, useSocketEvent } from "@/lib/useSocket";
import { disconnectSocket } from "@/lib/socket";
import { buildHub664 } from "@/lib/hub664";
import { saveActionCount664 } from "@/lib/hubCount664";
import { parseUnreadWriters663, unreadFor663, type UnreadWriter663 } from "@/lib/homeUnread663";
import { parsePins1910, type Pins1910 } from "@/lib/pins1910";
import { parseRank611, type Rank611 } from "@/lib/ranks611";
import { dz } from "@/lib/i18n/dash3110";
import { w668 } from "@/lib/i18n/web668";
import { d668 } from "@/lib/i18n/dash668";
import { PageTitle } from "@/components/PageTitle";
import NotificationBanner from "@/components/NotificationBanner";
import { UnreadCard663 } from "@/components/UnreadCard663";
import { AppIcon } from "@/components/AppIcon";
import { trackSiteEvent } from "@/components/SiteAnalytics";
import { Drawer668, SideNav668 } from "@/components/dash668/Sidebar668";
import { Hello668 } from "@/components/dash668/Hello668";
import { Stats668 } from "@/components/dash668/Stats668";
import { FollowUp668, type FollowState668 } from "@/components/dash668/FollowUp668";
import { Nearby668, Space668 } from "@/components/dash668/Extras668";
import { followUp668, ROLE668, stats668 } from "@/components/dash668/model668";
import { ReviewCard672 } from "@/components/dash668/ReviewCard672";

const LOGIN = "/login?redirect=%2Fdashboard";
const roleOf = (u: AuthUser | null): AuthRole => (u?.role === "owner" ? "owner" : u?.role === "walker" ? "walker" : "sitter");

export default function DashboardPage() {
  const { t, lang } = useT();
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [switching, setSwitching] = useState<AuthRole | null>(null);
  const [switchMsg, setSwitchMsg] = useState("");
  const [justSwitched, setJustSwitched] = useState(false);
  const busy = useRef(false);
  const leaving = useRef(false);
  const { connected } = useSocket();

  // Session : lue au montage, puis à chaque changement (connexion, déconnexion, changement de rôle depuis l'en-tête ou un
  // autre onglet, retour arrière servi par le cache du navigateur).
  useEffect(() => {
    const read = () => {
      if (leaving.current) return;
      const u = getStoredUser();
      if (!u) { leaving.current = true; router.replace(LOGIN); return; }
      setUser((prev) => (prev && prev.id === u.id && prev.role === u.role && prev.name === u.name && prev.email === u.email ? prev : u));
    };
    read();
    window.addEventListener(AUTH_EVENT, read);
    window.addEventListener("storage", read);
    window.addEventListener("pageshow", read);
    return () => {
      window.removeEventListener(AUTH_EVENT, read);
      window.removeEventListener("storage", read);
      window.removeEventListener("pageshow", read);
    };
  }, [router]);

  // Les couleurs du reste du site (en-tête, pied, fond) suivent le rôle actif.
  useEffect(() => { if (user?.role) document.documentElement.dataset.role = user.role; }, [user?.role]);

  const expired = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    clearAuth();
    router.replace(LOGIN);
  }, [router]);

  const logout = useCallback(() => {
    leaving.current = true;
    disconnectSocket();
    clearAuth();
    router.replace("/");
  }, [router]);

  // Changement de rôle : mécanisme existant (POST /users/switch-role, non destructif, abonnements gardés), même confirmation.
  const onSwitch = useCallback(async (target: AuthRole) => {
    const u = getStoredUser();
    if (!u || target === u.role || busy.current) return;
    if (!window.confirm(t("dash_switch_confirm"))) return;
    busy.current = true;
    setSwitching(target);
    setSwitchMsg("");
    try {
      const data = await switchRole(target);
      trackSiteEvent("cta_click", { label: `dash668_role_${target}` });
      setUser(data.user);
      setJustSwitched(true);
      setSwitchMsg(t("dash_switch_done"));
      window.setTimeout(() => router.refresh(), 400);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) { expired(); return; }
      setSwitchMsg(e instanceof ApiError && e.message ? e.message : t("dash_switch_error"));
    } finally {
      busy.current = false;
      setSwitching(null);
    }
  }, [t, router, expired]);

  if (!user) {
    return (
      <div className="mx-auto w-full max-w-[1280px] px-4 py-6 md:px-6" role="status" aria-busy="true" aria-label={w668(lang, "common.loading")} data-dash668-boot="">
        <div className="lg:ml-[320px]">
          <div className="h-[200px] rounded-[28px] bg-[#ffeadc] motion-safe:animate-pulse md:h-[260px]" />
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="h-[84px] rounded-[22px] bg-[#ffeadc] motion-safe:animate-pulse" />)}</div>
        </div>
      </div>
    );
  }

  return (
    <DashBody
      key={`${user.id}:${user.role}`}
      user={user}
      lang={lang}
      t={t}
      live={connected}
      switching={switching}
      switchMsg={switchMsg}
      focusHello={justSwitched}
      onSwitch={onSwitch}
      onLogout={logout}
      onExpired={expired}
    />
  );
}

function DashBody({ user, lang, t, live, switching, switchMsg, focusHello, onSwitch, onLogout, onExpired }: {
  user: AuthUser; lang: Lang; t: (k: string) => string; live: boolean; switching: AuthRole | null; switchMsg: string; focusHello: boolean;
  onSwitch: (r: AuthRole) => void; onLogout: () => void; onExpired: () => void;
}) {
  const role = roleOf(user);
  const owner = role === "owner";
  const [tick, setTick] = useState(0);
  const [state, setState] = useState<FollowState668>("loading");
  const loadedOnce = useRef(false);
  const [now, setNow] = useState<Date>(() => new Date());
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [apps, setApps] = useState<ApplicationItem[]>([]);
  const [posts, setPosts] = useState<RequestPost[]>([]);
  const [unread, setUnread] = useState<number | null>(null);
  const [writers, setWriters] = useState<UnreadWriter663[]>([]);
  const [nearbyCount, setNearbyCount] = useState<number | null>(null);
  const [nearbyList, setNearbyList] = useState<RequestPost[]>([]);
  const [feedKm, setFeedKm] = useState<number | null>(null); // 672 — distance choisie dans le profil
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [myRoles, setMyRoles] = useState<AuthRole[]>([]);
  const [premiumLeft, setPremiumLeft] = useState<number | null>(null);
  const [rank, setRank] = useState<Rank611 | null>(null);
  const [pins, setPins] = useState<Pins1910 | null>(null);
  const [drawer, setDrawer] = useState(false);

  // Données principales (réservations, candidatures, demandes) : une panne = état d'erreur avec « Réessayer » ; une
  // relecture en direct (avis reçu) ne fait jamais clignoter la page.
  useEffect(() => {
    let alive = true;
    const silent = loadedOnce.current;
    if (!silent) setState("loading");
    Promise.all([
      getMyBookings(),
      getMyApplications(),
      owner ? getMyPosts() : Promise.resolve([] as RequestPost[]),
    ]).then(([b, a, p]) => {
      if (!alive) return;
      setBookings(b);
      setApps(a);
      setPosts(p);
      setNow(new Date());
      loadedOnce.current = true;
      setState("ready");
    }).catch((e) => {
      if (!alive) return;
      if (e instanceof ApiError && e.status === 401) { onExpired(); return; }
      if (!silent) setState("error");
    });
    return () => { alive = false; };
  }, [tick, owner, onExpired]);

  // Messages non lus (le vrai nombre) et « N personnes t'ont écrit » : relus au retour sur l'onglet et au retour arrière.
  useEffect(() => {
    let alive = true;
    const read = () => {
      // 676 — la conversation « HoPetSit » compte aussi (éteinte : 0, rien ne change).
      Promise.all([getConversations(), getTeamChat676({ resume: true })])
        .then(([convs, team]) => { if (alive) setUnread(convs.reduce((n, c) => n + (Number(c.unreadCount) || 0), team?.unread || 0)); })
        .catch(() => { if (alive) setUnread(null); });
      void getHomeUnread663().then((r) => { if (alive) setWriters(parseUnreadWriters663(r)); });
    };
    const onVisible = () => { if (document.visibilityState === "visible") read(); };
    read();
    window.addEventListener("focus", read);
    window.addEventListener("pageshow", read);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      window.removeEventListener("focus", read);
      window.removeEventListener("pageshow", read);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [tick]);

  // Gardien / promeneur : demandes près de chez moi et profil à compléter.
  useEffect(() => {
    if (owner) return;
    let alive = true;
    getRequestPostsFeed672()
      .then(({ posts: list, feedRadiusKm }) => { if (!alive) return; const open = list.filter((x) => (x.status || "open") !== "closed"); setNearbyCount(open.length); setNearbyList(open.slice(0, 3)); setFeedKm(feedRadiusKm); })
      .catch(() => { if (alive) setNearbyCount(null); });
    getMyProfile().then((pr) => { if (alive) setProfile(pr); }).catch(() => { /* rien à proposer */ });
    return () => { alive = false; };
  }, [owner, tick]);

  // Profils déjà activés (un compte = trois profils), abonnement, rang PawPoints.
  useEffect(() => {
    let alive = true;
    getMyRoles().then((r) => { if (alive) setMyRoles(r); });
    (async () => {
      try {
        const { getSubscriptionStatus } = await import("@/lib/api");
        const st = await getSubscriptionStatus();
        const staff = st.currentPeriodEnd ? new Date(st.currentPeriodEnd).getFullYear() >= 2090 : false;
        if (!alive) return;
        if (st.premiumExpiry && new Date(st.premiumExpiry) > new Date()) setPremiumLeft(Math.ceil((new Date(st.premiumExpiry).getTime() - Date.now()) / 86400000));
        else if (staff) setPremiumLeft(-1);
      } catch { /* pas d'abonnement lisible → rien */ }
    })();
    (async () => {
      try {
        const { getMyPawPoints } = await import("@/lib/api");
        const me = await getMyPawPoints();
        if (alive) { setRank(parseRank611(me?.rank)); setPins(parsePins1910(me?.pins)); }
      } catch { /* pas de rang */ }
    })();
    return () => { alive = false; };
  }, []);

  // Un avis en direct (paiement, candidature, message…) : relecture silencieuse.
  useSocketEvent("notification.new", () => setTick((n) => n + 1));

  const hub = useMemo(() => (state === "ready" ? buildHub664({ role, bookings, apps, posts, now }) : null), [state, role, bookings, apps, posts, now]);
  const stats = useMemo(() => stats668({ role, hub, posts, unread, now }), [role, hub, posts, unread, now]);
  const items = useMemo(() => (hub ? followUp668(hub) : []), [hub]);
  const actions = hub ? hub.actions.length : 0;

  // Même pastille « Réservations » partout (menu du bas, en-tête) : le compte d'actions du rôle actif.
  useEffect(() => { if (hub) saveActionCount664(user, hub.actions.length); }, [hub, user]);

  // Après un changement de rôle, le focus revient sur le titre du nouveau tableau de bord.
  useEffect(() => { if (focusHello) document.getElementById("dash668-hello")?.focus(); }, [focusHello]);

  const openDrawer = useCallback(() => setDrawer(true), []);
  const closeDrawer = useCallback(() => setDrawer(false), []);
  const retry = useCallback(() => { loadedOnce.current = false; setTick((n) => n + 1); }, []);

  const R = ROLE668[role];
  const firstName = String(user.name || "").trim().split(/\s+/)[0] || "";
  const profileTodo = !owner && !!profile && (!profile.avatar?.url || String(profile.bio || "").trim().length < 20);
  const side = {
    role, lang, t, myRoles, switching, switchMsg, onSwitch, unread, actions, email: user.email || "", onLogout,
  };

  return (
    <div className={`k-${role} mx-auto w-full max-w-[1280px] px-4 pb-28 pt-4 md:px-6 md:pt-6 lg:pb-14`} data-dash668={role}>
      <PageTitle titleKey="page_title_dashboard" />

      {/* Téléphone et tablette : le menu s'ouvre dans un tiroir. */}
      <div className="mb-3 flex items-center gap-2 lg:hidden">
        <button type="button" onClick={openDrawer} aria-haspopup="dialog" aria-expanded={drawer}
          className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-white px-4 text-[15.5px] font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
          style={{ color: R.deep, boxShadow: `inset 0 0 0 1.5px ${R.line}`, outlineColor: R.action }} data-dash668-menu="">
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" fill="none" stroke={R.action} strokeWidth="2.4" strokeLinecap="round" /></svg>
          {d668(lang, "menu")}
          {(actions > 0 || (unread ?? 0) > 0) && <span className="h-2.5 w-2.5 rounded-full" style={{ background: "#c21a55" }} aria-hidden="true" />}
        </button>
        <button type="button" onClick={openDrawer} className="ml-auto inline-flex min-h-[44px] max-w-[58%] items-center gap-2 rounded-full px-3.5 py-1 text-[14px] font-bold focus-visible:outline focus-visible:outline-2"
          style={{ background: R.tint, color: R.deep, outlineColor: R.action }} data-dash668-role-chip={role}>
          <AppIcon name={R.icon} size={16} color={R.action} /><span className="min-w-0 break-words text-left leading-tight">{w668(lang, "role.switch")}</span>
        </button>
      </div>

      <div className="lg:grid lg:grid-cols-[288px_minmax(0,1fr)] lg:gap-8">
        <aside className="hidden lg:block lg:self-start lg:sticky lg:top-[88px]" aria-label={w668(lang, "dash.title")}>
          <div className="max-h-[calc(100dvh-108px)] overflow-y-auto rounded-[28px] bg-white p-4" style={{ boxShadow: "0 12px 32px -20px rgba(124,47,12,.35)" }}>
            <SideNav668 {...side} />
          </div>
        </aside>

        <div className="min-w-0">
          <Hello668 role={role} lang={lang} firstName={firstName} live={live} />
          {/* 663 — « Paul t'a écrit » / « 2 gardiens t'ont écrit » (carte validée par Daniel). Rien à lire → rien. */}
          <div className="[&>*]:mt-4"><UnreadCard663 lang={lang} role={role} writers={unreadFor663(writers, role)}
            roleWord={(r) => { const s = dz(lang, `role_${r}`); return s.charAt(0).toUpperCase() + s.slice(1); }} /></div>
          {/* 672 — « Avis reçu » (même carte que l'accueil de l'app) : disparaît une fois vu. */}
          <ReviewCard672 role={role} lang={lang} />
          <Stats668 role={role} lang={lang} stats={stats} loading={state === "loading"} />
          <FollowUp668 role={role} lang={lang} state={state} items={items} posts={posts} now={now} onRetry={retry} profileTodo={profileTodo} />
          <NotificationBanner />
          {!owner && <Nearby668 role={role} lang={lang} count={nearbyCount} list={nearbyList} feedKm={feedKm} />}
          <Space668 role={role} lang={lang} t={t} premiumLeft={premiumLeft} rank={rank} pins={pins} />
        </div>
      </div>

      <Drawer668 open={drawer} onClose={closeDrawer} role={role} lang={lang}>
        <SideNav668 {...side} onNavigate={closeDrawer} />
      </Drawer668>
    </div>
  );
}
