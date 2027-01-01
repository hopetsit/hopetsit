"use client";

import Link from "@/components/SiteLink";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { RadiusLine672 } from "@/components/RadiusLine672";
import { useT } from "@/lib/i18n/LanguageProvider";
import { PostState676 } from "@/components/PostState676";
import BackLink from "@/components/BackLink";
import { locationDisplay } from "@/lib/i18n/publish587";
import { Tenu677 } from "@/components/Tenu677";
import { where677 } from "@/lib/care677";
import { formatPrice } from "@/lib/pawmapLegend";
import { localizedTimeSlot } from "@/lib/timeSlot";
// 16/10/2026 (LEO) — les candidats de chaque demande, « Choisir » puis « Payer » sur le site.
import { PostCandidates1610 } from "@/components/PostCandidates1610";
import { OwnerRequestsCard } from "@/components/OwnerRequestsCard";
// 620 (LEO, 24/10) — « Dates à prévoir » / « Période approximative » / visites par jour
// sur la carte, et l'éditeur de dates pour le propriétaire sans candidat.
import { PostDatesEditor620 } from "@/components/PostDatesEditor620";
import { FromRateLine620 } from "@/components/DateMode620";
import { billedLabel667, d620 } from "@/lib/i18n/dates620";
import { k1011 } from "@/lib/i18n/conclure1011";
import { dateModeOf620 } from "@/lib/services620";
import {
  ApiError,
  type ApplicationItem,
  RequestPost,
  getMyApplications,
  contactOwnerAboutPost,
  deletePost,
  estimateMyGain0512,
  getMyPosts,
  getMyProfile,
  getRequestPostsFeed672,
  getStoredUser,
  postId,
} from "@/lib/api";
import { AppIcon, type AppIconName } from "@/components/AppIcon";
import { AppRequired2712 } from "@/components/AppRequired2712";
import { l0512 } from "@/lib/i18n/leo0512";
import { trackSiteEvent } from "@/components/SiteAnalytics";
import { dateSpan0512, sortByKm0512, viewerPoint0512 } from "@/lib/postsFeed0512";
// 663 — demande d'un jour avec une heure : le créneau exact, comme dans l'app (jour, départ–fin, durée).
import { clockOf663, hmText663, hourSlot663, slotNoBreak663 } from "@/lib/slot663";
import { haversineKm3110, point3110 } from "@/lib/cand3110";
import { PetHeadText0612, PetNudge0612, PetReminder0612, PetSheet0612, PetThumbs0612, petHead0612, petsOf0612, useSpeciesLabel0612, type PetTone0612 } from "@/components/Pet0612";
import { pt0612 } from "@/lib/i18n/pet0612";
import { daySpan667, locale667, money667, plain677, units667 } from "@/lib/fmt667";
import { Row667, Skeleton667 } from "@/components/Kit667";
import { u667 } from "@/lib/i18n/us667";

// v402 — Annonces sur le SITE (parité app), 100% additif :
//   • Owner   : ses annonces + bouton "Publier une annonce".
//   • Sitter/Walker : feed des demandes (filtré par rôle côté backend).
// 05/12/2026 (LEO, audit premium P1 n°2) — prestataire : plus de fil « social » (J'aime, commentaire public).
//   Une carte COURTE par demande (service · animal, dates, « à 2 km », « Tu reçois 600 € »), triée du plus
//   proche au plus loin ; la demande complète (et « Postuler ») s'ouvre au toucher.
// v404 — libellé des types d'animaux (annonce). 05/12 : plus d'emoji, icônes maison (NORME_DESIGN).
function animalLabel(t: (k: string) => string, k: string): string {
  const map: Record<string, string> = {
    dog: t("posts_animal_dog"),
    cat: t("posts_animal_cat"),
    nac: t("posts_animal_nac"),
    bird: t("posts_animal_bird"),
    reptile: t("posts_animal_reptile"),
    other: t("posts_animal_other"),
  };
  return map[k] || k;
}

export default function PostsPage() {
  const { t, lang } = useT();
  const router = useRouter();

  const [role, setRole] = useState<string | null>(null);
  const [posts, setPosts] = useState<RequestPost[]>([]);
  // 16/10 — candidatures reçues (propriétaire) + candidature ciblée par le lien e-mail (?application=…).
  const [apps, setApps] = useState<ApplicationItem[]>([]);
  const [focusId, setFocusId] = useState<string>("");
  // 2710 (SAM) — ?choose=1 : arrivée par le bouton « Choisir <prénom> » de l'e-mail des candidats.
  const [chooseNow, setChooseNow] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // 05/12 (P1 n°2) — prestataire : distance de chaque demande (km) et gain (« Tu reçois »), demande ouverte.
  const [kmById, setKmById] = useState<Record<string, number | null>>({});
  const [gainById, setGainById] = useState<Record<string, { amount: number; currency: string } | null>>({});
  const [openId, setOpenId] = useState<string>("");
  // 676 — réponse à « Tu cherches toujours ? » : la phrase reste visible même quand la demande quitte la liste.
  const [said676, setSaid676] = useState<{ text: string; good: boolean } | null>(null);
  // 672 — distance choisie dans le profil (`feedRadiusKm` du serveur) : « Demandes à 20 km autour de toi · Changer ».
  const [feedKm, setFeedKm] = useState<number | null>(null);

  useEffect(() => {
    const u = getStoredUser();
    if (!u) {
      // 1011 (ZOE) — le lien « candidats » d'un e-mail doit revenir ici après la connexion.
      let back = "/posts";
      try { back = "/posts" + (window.location.search || ""); } catch { /* ignore */ }
      router.replace(`/login?redirect=${encodeURIComponent(back)}`);
      return;
    }
    setRole(u.role);
    try {
      setFocusId(new URLSearchParams(window.location.search).get("application") || "");
      setChooseNow(new URLSearchParams(window.location.search).get("choose") === "1");
    } catch { /* ignore */ }
    (async () => {
      setLoading(true);
      setError(null);
      try {
        let list: RequestPost[];
        if (u.role === "owner") list = await getMyPosts();
        else { const feed = await getRequestPostsFeed672(); list = feed.posts; setFeedKm(feed.feedRadiusKm); }
        if (u.role === "owner") {
          const mine = await getMyApplications().catch(() => [] as ApplicationItem[]);
          setApps(mine);
          // Les demandes qui ont des candidats en attente passent en tête.
          const pendingByPost = new Map<string, number>();
          for (const a of mine) if (a.status === "pending" && a.postId) pendingByPost.set(a.postId, (pendingByPost.get(a.postId) || 0) + 1);
          list.sort((a, b) => (pendingByPost.get(postId(b)) || 0) - (pendingByPost.get(postId(a)) || 0));
          // 26/10 — arrivée par l'e-mail (?application=…) : la demande de cette candidature en premier.
          const fid = new URLSearchParams(window.location.search).get("application") || "";
          const fpost = fid ? mine.find((a) => String(a.id || a._id || "") === fid)?.postId : null;
          if (fpost) list.sort((a, b) => Number(postId(b) === fpost) - Number(postId(a) === fpost));
        }
        if (u.role !== "owner") {
          // 06/12 (BOB, 655e) — mes candidatures : « le propriétaire regarde un autre profil » sur la carte courte.
          getMyApplications().then(setApps).catch(() => { /* rien à afficher */ });
          // Distances : ma position de profil → la position de chaque demande (même calcul que le serveur).
          // 05/12 (ZOE) — plus d'appel à GET /posts/requests/nearby : sans lat/lng le VRAI serveur répond 400 (le faux
          // serveur du banc répondait 200), et il compte 0 km pour une demande sans position.
          const me = await getMyProfile().catch(() => null);
          const vp = viewerPoint0512(me);
          const km: Record<string, number | null> = {};
          for (const p of list) {
            const id = String(postId(p) || "");
            const pp = point3110(p.location || null);
            // 06/12 (BOB) — serveur 655 : distanceKm655, la même des deux côtés ; repli = calcul local.
            const srv = Number(p.distanceKm655);
            km[id] = p.distanceKm655 != null && Number.isFinite(srv) && srv >= 0 ? srv : vp && pp ? haversineKm3110(vp, pp) : null;
          }
          setKmById(km);
          list = sortByKm0512(list, (p) => km[String(postId(p) || "")] ?? null);
          // Gain : même moteur que l'app (POST /pricing/estimate { postId }), 3 demandes à la fois.
          const ids = list.slice(0, 40).map((p) => ({ id: String(postId(p) || ""), svc: (p.serviceTypes || [])[0] || null }));
          void (async () => {
            for (let i = 0; i < ids.length; i += 3) {
              const part = await Promise.all(ids.slice(i, i + 3).map(async (x) => [x.id, await estimateMyGain0512(x.id, x.svc)] as const));
              setGainById((m) => { const n = { ...m }; for (const [id, g] of part) n[id] = g; return n; });
            }
          })();
        }
        setPosts(list);
        // 06/12 — arrivée depuis « Demandes près de moi » du tableau de bord (?open=<id>) : la demande ouverte, en tête.
        if (u.role !== "owner") {
          const oid = new URLSearchParams(window.location.search).get("open") || "";
          if (oid && list.some((p) => String(postId(p) || "") === oid)) {
            setPosts([...list].sort((a, b) => Number(String(postId(b) || "") === oid) - Number(String(postId(a) || "") === oid)));
            setOpenId(oid);
          }
        }
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) {
          router.replace("/login");
          return;
        }
        setError(e instanceof Error ? e.message : "Error");
      } finally {
        setLoading(false);
      }
    })();
  }, [router]);

  const isOwner = role === "owner";

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 md:py-16">
      <div className="mb-6">
        <BackLink href="/dashboard" label={t("nav_dashboard")} />
      </div>
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-extrabold tracking-tight md:text-3xl">
          {isOwner ? t("posts_my_title") : l0512(lang, "feed_title")}
        </h1>
        {isOwner && (
          <Link
            href="/posts/create"
            className="rounded-full bg-owner px-4 py-2 text-sm font-semibold text-white shadow-cta hover:bg-owner-dark"
          >
            + {t("posts_create_cta")}
          </Link>
        )}
      </div>

      {!isOwner && role && !loading && !error && <RadiusLine672 km={feedKm} role={role === "walker" ? "walker" : "sitter"} lang={lang} className="mt-4" />}
      {loading && <Skeleton667 label={t("common_loading")} className="mt-5" blocks={[150, 110, 110, 110]} />}
      {error && <p className="mt-10 text-center text-sm text-owner-dark">{error}</p>}

      {!loading && !error && posts.length === 0 && (
        <p className="mt-16 text-center text-sm text-ink-muted">
          {isOwner ? t("posts_none_owner") : t("posts_none_provider")}
        </p>
      )}

      {!isOwner && role && !loading && posts.length > 0 && (
        <p className="mt-1 text-sm text-[#6A3825]">{l0512(lang, "feed_sub")}</p>
      )}

      {!isOwner && role && (
        <ul className="mt-6 space-y-3" data-posts-feed-0512="">
          {posts.map((p) => {
            const id = String(postId(p) || "");
            return (
              <ProviderRow0512
                key={id}
                post={p}
                role={role === "walker" ? "walker" : "sitter"}
                km={kmById[id] ?? null}
                gain={gainById[id]}
                otherChosen={apps.some((a) => String(a.postId || "") === id && a.status === "pending" && a.otherChosen655 === true)}
                open={openId === id}
                onToggle={() => {
                  setOpenId((cur) => (cur === id ? "" : id));
                  if (openId !== id) trackSiteEvent("cta_click", { label: "annonce_ouvrir" });
                }}
              />
            );
          })}
        </ul>
      )}

      {/* 2712 (ordre de Daniel « app obligatoire ») — une demande créée sur le site attend l'ouverture de l'app. */}
      {isOwner && posts.some((p) => p.appPending2712 === true) && (
        <div className="mt-6" data-testid="posts-app-pending-2712"><AppRequired2712 lang={lang} compact where="liste" /></div>
      )}

      {isOwner && said676 && <p className={`mt-6 ${said676.good ? "k667-ok" : "k667-alert"}`} role={said676.good ? "status" : "alert"} data-dit-676="">{said676.text}</p>}

      {isOwner && <div className="mt-8 space-y-4">
        {posts.map((p) => (
          <PostCard
            key={postId(p)}
            post={p}
            isOwner={isOwner}
            applications={isOwner ? apps.filter((a) => a.postId === postId(p)) : []}
            focusId={focusId}
            chooseNow={chooseNow}
            onDeleted={() => setPosts((prev) => prev.filter((x) => postId(x) !== postId(p)))}
            onStill={(r) => {
              setSaid676({ text: r.text, good: r.good });
              setPosts((prev) => (r.gone ? prev.filter((x) => postId(x) !== postId(p)) : !r.online ? prev : prev.map((x) => (postId(x) === postId(p) ? { ...x, silentAsked2712At: null, silentMasked2712At: null } : x))));
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        ))}
      </div>}
    </div>
  );
}

function PostCard({
  post,
  isOwner,
  applications,
  focusId,
  chooseNow,
  onDeleted,
  onStill,
  providerTone,
}: {
  providerTone?: PetTone0612;
  post: RequestPost;
  isOwner: boolean;
  applications: ApplicationItem[];
  focusId: string;
  chooseNow?: boolean;
  onDeleted: () => void;
  onStill?: Parameters<typeof PostState676>[0]["onAnswer"];
}) {
  const { t, lang } = useT();
  const router = useRouter();
  // v450 — Daniel : dates/heures de la publication suivent la LANGUE choisie
  // (avant : locale du navigateur → ex. site en FR mais date « 6/17/2026 »
  // façon US, perçu comme une erreur de traduction).
  // 05/12 (audit #26) — les 9 langues (pl, ko, ja tombaient sur le format français).
  const dtLocale =
    locale667(lang); // 667 : anglais = américain (« Dec 18 », plus « 18 Dec »)

  const id = postId(post);
  const ownerObj =
    post.owner ||
    (typeof post.ownerId === "object"
      ? (post.ownerId as { id?: string; _id?: string; name?: string; bio?: string })
      : undefined);
  const ownerId = String(ownerObj?.id || (ownerObj as { _id?: string })?._id || (typeof post.ownerId === "string" ? post.ownerId : "") || "");
  const ownerName = ownerObj?.name || "";
  const ownerBio = (ownerObj as { bio?: string })?.bio || "";
  const ownerAvatar = (ownerObj as { avatar?: string })?.avatar || "";

  const svcLabel = (s: string) =>
    // 3011 (ZOE) — « pet_sitting » = la garde publiée depuis l'app : la clé brute s'affichait chez les gardiens.
    s === "house_sitting" || s === "pet_sitting"
      ? t("posts_svc_house_sitting")
      : s === "day_care"
        ? t("posts_svc_day_care")
        : s === "dog_walking"
          ? t("posts_svc_dog_walking")
          : s === "home_visit"
            ? d620(lang, "svc_home_visit")
            : s;

  const [contacting, setContacting] = useState(false);
  const [contactMsg, setContactMsg] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const [deleting, setDeleting] = useState(false);
  // 620 — dates posées depuis la carte (propriétaire, demande « à prévoir »).
  const [datesNow, setDatesNow] = useState<Pick<RequestPost, "dateMode" | "startDate" | "endDate" | "startDay" | "endDay" | "dayOnly" | "animalCount" | "billing667"> | null>(null);
  const [showDates, setShowDates] = useState(false);
  const post620 = datesNow ? { ...post, ...datesNow } : post;
  const mode620 = dateModeOf620(post620);
  // 620b — demande « ouverte » = pas encore de candidat choisi, et pas clôturée.
  const openForFromRate = !applications.some((a) => a.status === "accepted") && !["closed", "completed", "cancelled", "canceled", "expired", "filled", "booked"].includes(String(post.status || "").toLowerCase());

  async function onContact() {
    if (!ownerId) return;
    setContacting(true);
    setContactMsg(null);
    setLocked(false);
    try {
      // 24/11 (BOB) — premier message UTILE : prénom, ville, service et dates de la demande. Mesure du 24/11 sur
      // 30 jours : 112 fils ouverts par un prestataire, 11 réponses de propriétaires, 89 messages jamais ouverts ; le
      // message tout fait (« Je suis disponible pour ton animal ») ne disait ni qui écrit ni d'où. Repli sur l'ancien
      // texte si le prénom ou la ville manquent.
      const me = getStoredUser() as { name?: string; firstName?: string; city?: string; location?: { city?: string } } | null;
      const myName = String(me?.firstName || me?.name || "").trim().split(/\s+/)[0] || "";
      const myCity = String(me?.city || me?.location?.city || "").trim();
      const svc = (Array.isArray(post.serviceTypes) ? post.serviceTypes : []).map((x) => svcLabel(String(x))).filter(Boolean).join(" · ");
      const what = [svc, daySpan667(post620.startDate, post620.endDate, lang, { startDay: post620.startDay, endDay: post620.endDay })].filter(Boolean).join(", ");
      const intro = myName && myCity && what
        ? t("posts_contact_intro").replace("{name}", myName).replace("{city}", myCity).replace("{what}", plain677(what)).replace(/\.\./g, ".") // « 12 janv. » finit déjà par un point
        : t("posts_contact_default");
      const { conversationId } = await contactOwnerAboutPost(ownerId, intro);
      if (conversationId) {
        router.push(`/chat?c=${conversationId}`);
      } else {
        router.push("/chat");
      }
    } catch (e) {
      if (e instanceof ApiError && (e.status === 402 || e.status === 403)) {
        setLocked(true);
      } else if (e instanceof ApiError && e.status === 401) {
        router.replace("/login");
        return;
      } else {
        setContactMsg(e instanceof Error ? e.message : t("posts_error"));
      }
    } finally {
      setContacting(false);
    }
  }

  async function onDelete() {
    if (!window.confirm(t("posts_delete_confirm"))) return;
    setDeleting(true);
    try {
      await deletePost(id);
      onDeleted();
    } catch { setDeleting(false); }
  }

  // 05/12 (audit #26) — un seul format de date sur l'écran : « 15 déc. → 18 janv. » (plus de « 15/12/2026 »).
  const dateRangeRaw = dateSpan0512(post620.startDate, post620.endDate, dtLocale, undefined, post620.dayOnly);
  // 620 — « Dates à prévoir » quand il n'y en a pas ; « Période approximative · 2/11 → 6/11 ».
  // 663 — demande d'un jour avec une heure (instant réel) : « Demain, dimanche 13 décembre · 10 h 30–11 h 30 · 1 h »
  // à la place de la date ET de la ligne « heure » (même texte que l'app, la PawMap et la notification).
  const slot663 = slotNoBreak663(hourSlot663(post620, { now: new Date(), lang }));
  const dateRange = slot663 || (mode620 === "tbd" ? d620(lang, "card_tbd") : mode620 === "approx" && dateRangeRaw ? `${d620(lang, "card_approx")} · ${dateRangeRaw}` : dateRangeRaw);
  const visitsLabel = post620.visitsPerDay && (post620.serviceTypes || []).includes("home_visit") ? d620(lang, "card_visits").replace("{n}", String(post620.visitsPerDay)) : "";

  // v450 — Daniel : « il manque l'heure ». Le backend ne renvoie pas de champ
  // `timeSlot` (le Post n'a pas de champ heure dédié) : l'horaire est porté par
  // la PARTIE HEURE de startDate/endDate (comme l'app via
  // PostDateLabel.timeLabel). On la dérive donc ici. On masque 00:00 (= aucune
  // heure réellement saisie). `post.timeSlot` reste prioritaire s'il existe.
  const fmtTime = (d?: string) => {
    if (!d) return "";
    const dt = new Date(d);
    if (Number.isNaN(dt.getTime())) return "";
    // 667 — minuit UTC = « jour seul » : jamais une heure (à Dallas, la carte affichait « 6:00 PM »).
    if ((dt.getHours() === 0 && dt.getMinutes() === 0) || (dt.getUTCHours() === 0 && dt.getUTCMinutes() === 0 && post.dayOnly !== false)) return "";
    // 663 (D12) — français : « 17 h 54 » comme l'app ; les autres langues gardent leur format.
    return clockOf663(dt, lang);
  };
  const startTime = fmtTime(post.startDate);
  const endTime = fmtTime(post.endDate);
  // 639 (CONTRATS §1 et §2) — mêmes cellules que la carte de demande de l'app : horaires 1011 saisis par le
  // propriétaire ("HH:MM"), « Sans voiture », nourriture. Champ absent (ancienne demande, ancien serveur) = rien.
  const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
  const tFrom = typeof post.timeFrom === "string" && HHMM.test(post.timeFrom) ? post.timeFrom : "";
  const tTo = typeof post.timeTo === "string" && HHMM.test(post.timeTo) ? post.timeTo : "";
  // 663 (D12) — « 9 h → 18 h 30 » en français (les autres langues gardent « 09:00 → 18:30 »).
  const hours1011 = tFrom && tTo ? `${hmText663(tFrom, lang)} → ${hmText663(tTo, lang)}` : hmText663(tFrom || tTo, lang);
  const timeLabel = slot663 ? "" :
    hours1011 ||
    localizedTimeSlot(post.timeSlot, lang) ||
    (startTime && endTime && startTime !== endTime
      ? `${startTime} → ${endTime}`
      : startTime || endTime);
  const foodLabel =
    post.foodProvided === true
      ? k1011(lang, "f639_food_short_yes")
      : post.foodProvided === false
        ? k1011(lang, "f639_food_short_no")
        : "";

  // Lieu de garde : combine serviceLocation (at_owner/at_sitter/both) et le
  // legacy houseSittingVenue (owners_home/sitters_home).
  // v587 (point 8) — + promenade : prise en charge / point de rendez-vous
  // (avec l'adresse). Libellés neutres, communs à l'app.
  const locationLabel = locationDisplay(lang, post, isOwner);
  const budgetLabel = formatPrice(post.budget ?? null, post.budgetCurrency || post.currency);

  const pets = post.pets || [];
  const serviceLabels = (post.serviceTypes || []).map(svcLabel).join(" · ");
  // Résumé animaux pour la grille : nombre + espèces. Affiché quand les fiches ne disent pas tout (aucune, ou moins que
  // le nombre annoncé : 667, deux chihuahuas et une seule fiche).
  const petData = petsOf0612(post620);
  const animalTypesLabel = (post.animalTypes || []).map((k) => animalLabel(t, k)).join(" · ");
  const animalsSummary = petData.count > petData.pets.length ? [petData.count, animalTypesLabel].filter(Boolean).join(" · ") : "";

  // 06/12 (Daniel : « l'animal est essentiel dans l'annonce ») — une vraie fiche par animal, en tête de la demande.
  const tone0612: PetTone0612 = isOwner ? "owner" : (post.serviceTypes || []).includes("dog_walking") && !(post.serviceTypes || []).some((x) => x !== "dog_walking") ? "walker" : "sitter";

  return (
    <div className="rounded-3xl bg-white p-5 shadow-card" data-post-card-0612={id}>
      {/* 06/12 — prestataire : « Fiche de Rex » EN HAUT de la demande ouverte, une par animal. */}
      {!isOwner && petData.pets.length > 0 && (
        <div className="mb-4 space-y-3" data-pet-sheets-0612="provider">
          {petData.pets.map((p) => <PetSheet0612 key={p.id} pet={p} tone={providerTone ?? tone0612} />)}
        </div>
      )}
      {isOwner && onStill && <PostState676 post={post} id={id} lang={lang} onAnswer={onStill} />}
      {/* En-tête : propriétaire + badge boost + supprimer (owner). */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          {!isOwner && (ownerAvatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={ownerAvatar} alt="" className="h-9 w-9 rounded-full object-cover" />
          ) : ownerName ? (
            <span className="grid h-9 w-9 place-items-center rounded-full bg-owner-light text-sm font-bold text-owner-dark">
              {ownerName.slice(0, 1).toUpperCase()}
            </span>
          ) : null)}
          <div className="min-w-0">
            {!isOwner && ownerName && (
              <p className="truncate text-sm font-bold text-ink">{ownerName}</p>
            )}
            {post.isOwnerBoosted && (
              <span className="mt-0.5 inline-block rounded-full bg-owner-light px-2 py-0.5 text-xs font-bold text-owner-dark">
                <AppIcon name="rocket" size={13} color="currentColor" className="mr-1 inline-block align-[-2px]" />{t("posts_boosted")}
              </span>
            )}
          </div>
        </div>
        {isOwner && (
          <button
            type="button"
            onClick={onDelete}
            disabled={deleting}
            className="shrink-0 rounded-full border border-line-strong px-3 py-1 text-xs font-semibold text-ink-muted hover:border-red-300 hover:text-red-600 disabled:opacity-60"
          >
            {t("posts_delete")}
          </button>
        )}
      </div>

      {/* 16/10 → 26/10 (LEO, décision de Daniel, proposition B de SAM) — propriétaire : les CANDIDATS
          en tête de la demande (« Écrire à … » d'abord, « Choisir » ensuite, payer après). */}
      {isOwner && (petData.pets.length > 0 || petData.species.length > 0) && (
        <PetReminder0612 data={petData} dates={slot663 ? undefined : dateRange || undefined} />
      )}
      {isOwner && applications.length > 0 && (
        <PostCandidates1610 post={post620} applications={applications} focusId={focusId} chooseNow={chooseNow} />
      )}

      {post.body && <p className="mt-2 whitespace-pre-wrap text-sm text-ink">{post.body}</p>}

      {/* v402 — photos de l'annonce */}
      {Array.isArray(post.images) && post.images.length > 0 && (
        <div className="mt-3 flex gap-2 overflow-x-auto">
          {post.images.map((im, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={i} src={im.url} alt="" className="h-28 w-28 shrink-0 rounded-xl object-cover" />
          ))}
        </div>
      )}

      {/* 06/12 — « Où et quand » d'abord (dates, lieu — rendez-vous masqué tant que rien n'est payé —, horaire), puis
          le reste de la demande. L'animal a sa propre fiche, plus de cellule « Animaux ». */}
      <div className="mt-3 rounded-[20px] bg-tint-soft p-3" data-post-where-0612="">
        <p className="mb-2 font-display text-[15px] font-bold text-ink">{pt0612(lang, "m_where_when")}</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {dateRange && <ResCell icon="calendar" label={t("posts_field_dates")} value={[dateRange, billedLabel667(lang, post620)].filter(Boolean).join(" · ")} wide={!!slot663} />}
          {visitsLabel && <ResCell icon="clock" label={d620(lang, "visits_title")} value={visitsLabel} />}
          {locationLabel && <ResCell icon="pin" label={t("posts_field_location")} value={locationLabel} wide={locationLabel.length > 22} hidden={post.meetingPointHidden655 === true && !String(post.meetingPoint || "").trim()} />}
          {timeLabel && <ResCell icon="clock" label={t("posts_field_time")} value={timeLabel} />}
          {post.ownerNoCar === true && (
            <ResCell icon="route" label={k1011(lang, "c_transport")} value={k1011(lang, "c_no_car_short")} />
          )}
        </div>
      </div>
      {(serviceLabels || foodLabel || budgetLabel || post.notes || animalsSummary) && (
        <div className="mt-2 rounded-[20px] bg-tint-soft p-3">
          <p className="mb-2 font-display text-[15px] font-bold text-ink">{t("posts_reservation_title")}</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {animalsSummary && <ResCell icon="pets" label={t("posts_field_animals")} value={animalsSummary} />}
            {serviceLabels && <ResCell icon="paw" label={t("posts_field_service")} value={serviceLabels} />}
            {foodLabel && <ResCell icon="paw" label={k1011(lang, "f639_food_label")} value={foodLabel} />}
            {/* v587 — budget saisi par le propriétaire (absent sans budget, jamais « 0 € »). */}
            {/* 661 — prix FIXÉ par le propriétaire (demande publiée dans l'app) : « Prix de la prestation », comme l'app, pas « Budget prévu ». */}
            {budgetLabel && <ResCell icon="coins" label={t(post.ownerPriceFixed ? "b661_price_fixed" : "b587_field")} value={budgetLabel} />}
            {post.notes && <ResCell icon="chat" label={t("posts_field_details")} value={post.notes} />}
          </div>
        </div>
      )}

      {/* 620b — propriétaire, demande encore ouverte : « à partir de 12 €/visite · estimation ~86 € (d'après N gardiens
          près de chez toi) », calculé par le serveur (même source que l'app). Rien sans prestataire autour. */}
      {/* 661 — au prix fixé, l'estimation d'après les tarifs des gardiens contredirait le prix choisi : pas affichée. */}
      {isOwner && openForFromRate && !post.ownerPriceFixed && (
        <FromRateLine620 lang={lang} postId={id} service={(post.serviceTypes || [])[0] || null} currency={post.budgetCurrency || post.currency || null} dateMode={mode620} />
      )}

      {/* 620 — propriétaire, sans candidat : poser les dates ici ; 667 — ou les changer quand elles sont déjà posées. */}
      {isOwner && applications.length === 0 && openForFromRate && (mode620 === "tbd" || !!post620.startDate) && (
        showDates ? (
          <PostDatesEditor620 post={post620} lang={lang} onSaved={(u) => { setDatesNow({ dateMode: u.dateMode, startDate: u.startDate, endDate: u.endDate, startDay: u.startDay, endDay: u.endDay, dayOnly: u.dayOnly, animalCount: u.animalCount, billing667: u.billing667 }); setShowDates(false); }} onCancel={() => setShowDates(false)} startLabel={t("posts_start_label")} endLabel={t("posts_end_label")} />
        ) : (
          <Row667 icon="calendar" title={mode620 === "tbd" ? d620(lang, "cand_set_dates") : u667(lang, "dates_change")} sub={mode620 === "tbd" ? undefined : <Tenu677 text={[dateRange, billedLabel667(lang, post620)].filter(Boolean).join(" · ")} />} onClick={() => setShowDates(true)} className="mt-3 !bg-tint-soft" data={{ "data-testid": "set-dates-620" }} />
        )
      )}

      {/* 06/12 — propriétaire : sa fiche, telle que les gardiens la voient, + invitation douce si la photo ou les infos
          clés manquent (→ la fiche de l'animal à compléter). */}
      {isOwner && petData.pets.length > 0 && (
        <div className="mt-4 space-y-3" data-pet-sheets-0612="owner">
          {petData.pets.map((p) => (
            <div key={p.id}>
              <PetSheet0612 pet={p} tone="owner" />
              <PetNudge0612 pet={p} />
            </div>
          ))}
        </div>
      )}

      {/* À propos de moi (propriétaire) — visible pour le prestataire. */}
      {!isOwner && ownerBio && ownerBio.trim() && (
        <div className="mt-3 rounded-2xl border border-line bg-bg-soft p-3">
          <p className="mb-1 text-sm font-bold text-ink">{t("posts_owner_about_title")}</p>
          <p className="text-sm text-ink-muted">{ownerBio}</p>
        </div>
      )}

      {/* Actions provider : Postuler + Contacter (05/12 : plus de J'aime ni de commentaire public). */}
      {!isOwner && (
        <div className="mt-4 space-y-3 border-t border-line pt-4">
          {/* 3011 (ZOE, cas Nisus) — le fil n'offrait que « Contacter » (un message, pas une candidature) : le
              gardien n'apparaissait jamais dans les candidats du propriétaire ni dans « Mes candidatures ». Même
              bouton « Postuler » que la PawMap et le profil public (POST /applications, contrat de l'app). */}
          {ownerId && id && <OwnerRequestsCard ownerId={ownerId} postId={id} />}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onContact}
              disabled={contacting || !ownerId}
              className="k667-btn k667-btn--soft !w-auto disabled:opacity-60"
            >
              <AppIcon name="chat" size={18} color="currentColor" />
              {contacting ? t("common_loading") : t("posts_contact")}
            </button>
          </div>

          {locked && (
            <p className="text-sm text-owner-dark">
              {t("posts_contact_locked")}{" "}
              <Link href="/boutique" className="font-semibold underline">
                {t("posts_go_premium")}
              </Link>
            </p>
          )}
          {contactMsg && <p className="text-sm text-owner-dark">{contactMsg}</p>}


        </div>
      )}
    </div>
  );
}

/** 05/12 (P1 n°2) — carte courte d'une demande pour un gardien / promeneur ; la demande complète au toucher. */
function ProviderRow0512({ post, role, km, gain, open, onToggle, otherChosen }: {
  post: RequestPost;
  otherChosen?: boolean;
  role: "sitter" | "walker";
  km: number | null;
  gain: { amount: number; currency: string } | null | undefined;
  open: boolean;
  onToggle: () => void;
}) {
  const { t, lang } = useT();
  const id = String(postId(post) || "");
  const color = role === "walker" ? "#078A3C" : "#215DEB";
  const dark = role === "walker" ? "#066230" : "#1B50CC";
  const light = role === "walker" ? "#E4FAED" : "#EDF3FF";
  const dtLocale = locale667(lang);
  const svcKey = (post.serviceTypes || [])[0] || "";
  const svc = svcKey === "house_sitting" || svcKey === "pet_sitting" ? t("posts_svc_house_sitting")
    : svcKey === "day_care" ? t("posts_svc_day_care")
      : svcKey === "dog_walking" ? t("posts_svc_dog_walking")
        : svcKey === "home_visit" ? d620(lang, "svc_home_visit") : "";
  // 06/12 (Daniel : « l'animal est essentiel dans l'annonce ») — la photo de l'animal à gauche, « Rex · Golden retriever ·
  // 3 ans » en première ligne, puis le service et les dates.
  // 677 — « Garde · chez toi » sur la carte courte ; ouverte, la ligne « Lieu » de la demande le dit déjà.
  const where = open ? "" : where677(lang, [svcKey], { location: post.serviceLocation, venue: post.houseSittingVenue, chosen: post.placeChosen667 }, false);
  const petData = petsOf0612(post);
  const speciesLabel = useSpeciesLabel0612();
  const petLine = petHead0612(lang, speciesLabel, petData);
  const mode = dateModeOf620(post);
  // 663 (D12) — heures et durée d'un seul tenant (« 17 h 54–18 h 54 », « 1 h » ne se coupent jamais en deux lignes).
  const dates = slotNoBreak663(hourSlot663(post, { now: new Date(), lang })) || (mode === "tbd" ? d620(lang, "card_tbd") : dateSpan0512(post.startDate, post.endDate, dtLocale, undefined, post.dayOnly));
  const fmtMoney = (v: number, c: string) => money667(v, c, lang);
  return (
    <li className="overflow-hidden rounded-[22px] bg-white" style={{ boxShadow: open ? `0 0 0 2px ${color}, 0 8px 22px -14px rgba(33,7,2,.45)` : "0 6px 18px -12px rgba(33,7,2,.4)" }} data-post-row-0512={id} data-post-km={km ?? ""}>
      <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={`post-body-${id}`} className="block w-full min-h-[64px] p-3.5 text-left md:p-4">
        <span className="flex items-start gap-3">
          <PetThumbs0612 pets={petData.pets} species={petData.species} count={petData.count} tone={role} size={60} />
          <span className="min-w-0 flex-1 pt-0.5">
            {petLine ? (
              <PetHeadText0612 data={petData} className="text-[16px] font-extrabold leading-snug text-[#210702]" attrs={{ "data-post-pet-line-0612": "" }} />
            ) : null}
            <span className={`block leading-snug ${petLine ? "mt-0.5 text-[14px] font-bold" : "text-[15px] font-bold text-[#210702]"}`} style={petLine ? { color: dark } : undefined}><Tenu677 text={[svc || t("posts_reservation_title"), where].filter(Boolean).join(" · ")} /></span>
            <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[13px] font-semibold text-[#6A3825]">
              {/* 663 — le créneau (« Demain, dimanche 13 décembre · 10 h 30–11 h 30 · 1 h ») est long : il passe à la ligne
                  entre deux morceaux, jamais au milieu d'une heure, et n'est jamais coupé par le bord de la carte. */}
              {dates && (
                <span className="inline-flex min-w-0 items-start gap-1">
                  <AppIcon name="calendar" size={13} color="#6A3825" className="mt-[3px] shrink-0" />
                  <span className="min-w-0" data-post-dates-663="">
                    {dates.split(" · ").map((part, i) => <span key={i}>{i > 0 ? " · " : ""}<span className={i === 0 && dates.includes(" · ") ? "" : part.includes("→") ? "" : "whitespace-nowrap"}><Tenu677 text={part} /></span></span>)}
                  </span>
                </span>
              )}
              <span className="inline-flex items-center gap-1 whitespace-nowrap" data-post-km-label=""><AppIcon name="pin" size={13} color="#6A3825" />{km != null ? units667(l0512(lang, "km", { km: km < 1 ? "<1" : Math.round(km) }), lang) : l0512(lang, "km_unknown")}</span>
            </span>
          </span>
          <svg className="mt-1 shrink-0" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={dark} strokeWidth="2.4" strokeLinecap="round" aria-hidden="true" style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform .2s" }}><path d="M6 9l6 6 6-6" /></svg>
        </span>
        {(gain || (gain === null && mode === "tbd")) && (
          <span className="mt-2.5 flex items-center" style={{ paddingLeft: 72 }}>
            {gain ? (
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[14px] font-extrabold" style={{ background: light, color: dark }} data-post-gain=""><AppIcon name="wallet" size={15} color={dark} />{l0512(lang, "you_get", { price: fmtMoney(gain.amount, gain.currency) })}</span>
            ) : (
              <span className="text-[12px] font-semibold text-[#6A3825]">{l0512(lang, "no_gain")}</span>
            )}
          </span>
        )}
        {otherChosen && (
          <span className="mt-2 flex items-start gap-1.5 rounded-2xl px-3 py-2 text-[12.5px] font-bold leading-snug" style={{ marginLeft: 72, background: "#FFEFD1", color: "#793F00" }} data-post-other-chosen-655="">
            <AppIcon name="clock" size={14} color="#793F00" /><span>{pt0612(lang, "m_other_chosen")}</span>
          </span>
        )}
      </button>
      {open && (
        <div id={`post-body-${id}`} className="border-t px-1 pb-1" style={{ borderColor: light }}>
          <PostCard post={post} isOwner={false} applications={[]} focusId="" onDeleted={() => {}} providerTone={role} />
        </div>
      )}
    </li>
  );
}

// Cellule de la grille « Demande de réservation » (icône + libellé + valeur).
function ResCell({ icon, label, value, hidden, wide }: { icon: AppIconName; label: string; value: string; hidden?: boolean; wide?: boolean }) {
  return (
    <div className={`rounded-[16px] bg-white px-3 py-2.5 ${wide ? "col-span-2" : ""}`} data-meeting-hidden-0612={hidden ? "" : undefined}>
      <p className="flex items-center gap-1.5 text-[13px] font-semibold text-[#6A3825]">
        <AppIcon name={icon} size={13} color="#CF3A0B" /> {label}
      </p>
      <p className="mt-0.5 break-words text-sm font-semibold text-ink"><Tenu677 text={value} /></p>
    </div>
  );
}
