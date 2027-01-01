"use client";

// 22/09/2026 — LE LIEN QU'UN PRESTATAIRE PEUT ENVOYER À SON VOISIN.
//
// Constat du jour : 65 prestataires réels pour 15 propriétaires, et aucune
// demande publiée depuis toujours. Les prestataires arrivent seuls et
// gratuitement ; les propriétaires, jamais. Or chaque gardien connaît des
// propriétaires — et l'e-mail « ton premier client est déjà dans ton
// téléphone » leur dit déjà de partager leur profil… en pointant vers
// /profile, une page PRIVÉE : le voisin tombait sur un mur de connexion.
//
// Cette page est ce lien : publique, lisible sans compte, et elle mène à la
// réservation. C'est le chemin le plus court vers une première transaction,
// parce que la confiance existe déjà hors de l'application.
//
// Volontairement `noindex` (cf. middleware) : c'est un lien que la personne
// partage elle-même, pas un annuaire public de prestataires.

import Link from "@/components/SiteLink";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n/LanguageProvider";
import { useAuth } from "@/lib/useAuth";
import { API_BASE, markProviderViewed0512, videoOf0512, viewerSeesFees0512, applicationId, applicationProvider, getMyApplications, getMyPosts, getOwnerCard676, getStoredUser, postId as postIdOf, startConversationWithOwner, startProviderConversation } from "@/lib/api";
import { c3110 } from "@/lib/i18n/cand3110";
import { haversineKm3110, kmOf3110, point3110, totalOf3110, type LatLng } from "@/lib/cand3110";
import { OwnerRequestsCard } from "@/components/OwnerRequestsCard";
import { AppIcon } from "@/components/AppIcon";
import { ensureOwnerProfile, isMyProfile, needsOwnerSwitch } from "@/lib/bookAsOwner";
import { trackSiteEvent } from "@/components/SiteAnalytics";
import { askHref, askLabel, askNote, dm } from "@/lib/i18n/demander2809";
import { x667 } from "@/lib/extraPets667";
import { ownerPays0512, providerCurrency, providerFrom, providerRateLines, formatMoney, type ProviderRateSource } from "@/lib/providerRates";
import { RankPill611 } from "@/components/Rank611";
import { PinChips1910 } from "@/components/Pins1910";
import { parsePins1910 } from "@/lib/pins1910";
import { parseRank611 } from "@/lib/ranks611";
import { FicheSkeleton2910 } from "@/components/Skeleton2910";
import { FavHeart0512, PresentationVideo0512 } from "@/components/V655";
import { date667, money667, pickCurrency667, units667 } from "@/lib/fmt667";
import { Empty667, rexOf667 } from "@/components/Kit667";
import { pay667 } from "@/lib/i18n/pay667";

// 25/09/2026 (PawMap 584, point 8) — fiche refaite : bouton principal PLEIN
// « Réserver · dès 20 €/j » (dégradé du rôle, texte blanc, devise du
// prestataire) en premier, « Message » en second plus petit, puis la carte
// « Tarifs » complète (lignes vides masquées). Connecté : Réserver ouvre
// directement le parcours de réservation (/book/<rôle>/<id>) ; sans compte,
// l'inscription propriétaire puis retour à la réservation.

type Fiche = ProviderRateSource & {
  id?: string;
  name?: string;
  firstName?: string;
  city?: string;
  coverageCity?: string;
  bio?: string;
  avatar?: { url?: string } | string | null;
  rating?: number;
  averageRating?: number;
  reviewsCount?: number;
  isTopSitter?: boolean;
  isTopWalker?: boolean;
  identityVerified?: boolean;
  isBoosted?: boolean;
  /** 611 — rang (Découvreur → Légende) envoyé par le serveur ; absent = rien affiché. */
  rank?: unknown;
  /** 19/10 (618) — pins ; absent = rien affiché. */
  pins?: unknown;
  /** 05/12 (audit #20) — avis renvoyés par /sitters/:id et /walkers/:id (les plus récents d'abord). */
  reviews?: { id?: string; reviewer?: { name?: string } | null; rating?: number; comment?: string; createdAt?: string; verifiedBooking?: boolean }[] | null;
  /** Position de profil, floutée ~1 km par le serveur (GeoJSON [lng, lat]). */
  location?: { coordinates?: number[]; lat?: number; lng?: number } | null;
};

/** 05/12/2026 (LEO, audit premium P1 n°3) — profil ouvert depuis « Mes candidats » (`?cand=<candidature>`) :
 *  la candidature du propriétaire connecté, avec le MÊME total frais compris que sa carte. */
type CandCtx0512 = { appId: string; total: number | null; currency: string; accepted: boolean; km: number | null };

function money0512(v: number, currency: string, lang: string): string {
  // Même format que la carte du candidat (OwnerCandidatesPay3110 : money) : « 144,00 € ».
  return money667(v, currency, lang, { cents: true });
}
function profilePoint0512(loc: Fiche["location"]): LatLng | null {
  const c = loc?.coordinates;
  if (Array.isArray(c) && c.length >= 2 && Number.isFinite(Number(c[0])) && Number.isFinite(Number(c[1])) && !(Number(c[0]) === 0 && Number(c[1]) === 0)) return { lat: Number(c[1]), lng: Number(c[0]) };
  return point3110(loc as { lat?: number; lng?: number } | null);
}

const ROLE = {
  sitter: { c: "#215DEB", dark: "#1B50CC", g1: "#215DEB", g2: "#1B50CC", light: "#EDF3FF", ink: "#133DA1", icon: "home" as const },
  walker: { c: "#078A3C", dark: "#077A38", g1: "#077A38", g2: "#055329", light: "#E4FAED", ink: "#054522", icon: "walker" as const },
};

// 25/09 (586, point 9) — /p/owner/:id : fiche propriétaire (demandes en cours
// vues par un gardien / promeneur). Aiguillage AVANT tout hook des fiches.
export default function SharePage() {
  const params = useParams<{ type: string; id: string }>();
  return params.type === "owner" ? <OwnerSharePage id={params.id} /> : <ProviderSharePage />;
}

function OwnerSharePage({ id }: { id: string }) {
  const { t } = useT();
  const { user, ready } = useAuth();
  const router = useRouter();
  const [count, setCount] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const provider = !!user && (user.role === "sitter" || user.role === "walker");
  // 676 (accord écrit de Daniel) — son nom (« Camille D. », la forme publique du serveur), sa photo, « Identité vérifiée ». Lue
  // seulement connecté (la route l'exige) ; rien d'autre n'est affiché : ni e-mail, ni téléphone, ni adresse.
  const [card, setCard] = useState<Awaited<ReturnType<typeof getOwnerCard676>>>(null);
  const [noPhoto, setNoPhoto] = useState(false);
  const viewer = user ? `${user.role}:${user.id}` : "";
  useEffect(() => {
    setCard(null); setNoPhoto(false);
    if (!viewer) return;
    let alive = true;
    void getOwnerCard676(id).then((c) => { if (alive) setCard(c); });
    return () => { alive = false; };
  }, [id, viewer]);
  async function onMessage() {
    if (!user || !provider) { router.push(`/login?redirect=${encodeURIComponent(`/p/owner/${id}`)}`); return; }
    setBusy(true);
    try {
      const cid = await startConversationWithOwner(user.role as "sitter" | "walker", id);
      router.push(cid ? `/chat?c=${cid}` : "/chat");
    } catch { router.push("/chat"); } finally { setBusy(false); }
  }
  return (
    <div className="mx-auto max-w-lg px-4 py-8 md:py-14">
      <section className="rounded-[28px] bg-white p-6 text-center">
        <span className={`mx-auto grid place-items-center overflow-hidden rounded-full ${card?.avatar && !noPhoto ? "h-28 w-28" : "h-20 w-20"}`} style={{ background: "linear-gradient(160deg,#F5551A,#E53715)", boxShadow: "0 0 0 3px #fff, 0 0 0 6px #CF3A0B" }}>
          {card?.avatar && !noPhoto
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={card.avatar} alt="" className="h-full w-full object-cover" onError={() => setNoPhoto(true)} data-proprio-photo-676="" />
            : <AppIcon name="paw" size={34} color="#fff" />}
        </span>
        <h1 className="mt-4 break-words font-display text-[1.5rem] font-bold leading-tight tracking-[-0.02em] text-[#210702]" data-proprio-nom-676="">{card?.name || t("m586_owner_title")}</h1>
        {card?.name && <p className="mt-0.5 text-[15px] font-bold text-[#A82E06]">{t("m586_owner_title")}</p>}
        {card?.verified && <p className="mt-2.5"><span className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full bg-[#DDF7E7] px-3 text-[14px] font-bold text-[#054522]" data-proprio-verifie-676=""><AppIcon name="shield-check" size={15} color="#08753B" />{t("trust_id_title")}</span></p>}
        <div className="mt-5 text-left">
          {ready && provider && <OwnerRequestsCard ownerId={id} onLoaded={setCount} />}
        </div>
        {ready && !provider && <p className="mt-2 text-sm text-[#6A3825]">{t("m586_req_login")}</p>}
        {ready && provider && count === 0 && <p className="mt-1 text-sm text-[#6A3825]">{t("m586_req_none")}</p>}
        {ready && (count === 0 || !provider) && (
          <button type="button" onClick={onMessage} disabled={busy} className="mx-auto mt-4 flex min-h-[44px] items-center justify-center gap-2 rounded-[16px] border-[1.5px] border-[#CF3A0B] bg-white px-5 text-sm font-bold text-[#A82E06] transition active:scale-[0.97]">
            <AppIcon name="chat" size={17} color="#CF3A0B" />{t("prov_message")}
          </button>
        )}
      </section>
    </div>
  );
}

function ProviderSharePage() {
  const params = useParams<{ type: string; id: string }>();
  const type: "sitter" | "walker" = params.type === "walker" ? "walker" : "sitter";
  const id = params.id;
  const { t, lang } = useT();
  const { user, ready } = useAuth();
  const router = useRouter();

  const [fiche, setFiche] = useState<Fiche | null>(null);
  const [etat, setEtat] = useState<"chargement" | "ok" | "absent">("chargement");
  const [msgBusy, setMsgBusy] = useState(false);
  // 25/09 (586, point 8) — Réserver TOUJOURS en premier, quel que soit le rôle
  // du visiteur ; un gardien / promeneur réserve avec son profil propriétaire.
  // Seul cas sans Réserver : ma propre fiche.
  const [asOwnerNote, setAsOwnerNote] = useState(false);
  const [mine, setMine] = useState(false);
  const [bookBusy, setBookBusy] = useState(false);
  const [switchErr, setSwitchErr] = useState(false);
  // 05/12 (n°12) — même règle que la carte et la recherche : un gardien / promeneur connecté voit les tarifs bruts.
  const [fees, setFees] = useState(true);
  useEffect(() => {
    setAsOwnerNote(needsOwnerSwitch());
    setMine(isMyProfile(id));
    setFees(viewerSeesFees0512());
  }, [user, id]);

  // 05/12 (audit P1 n°3 + #20) — venu de « Mes candidats » : la candidature (total frais compris, distance de la demande).
  // Sinon, pour un propriétaire connecté : la position de sa dernière demande, pour « à ~X km de chez toi ».
  const [cand, setCand] = useState<CandCtx0512 | null>(null);
  const [ownerPoint, setOwnerPoint] = useState<LatLng | null>(null);
  useEffect(() => {
    let alive = true;
    let candId = "";
    try { candId = String(new URLSearchParams(window.location.search).get("cand") || "").replace(/[^a-fA-F0-9]/g, "").slice(0, 24); } catch { candId = ""; }
    const u = getStoredUser();
    if (!u || u.role !== "owner") { setCand(null); setOwnerPoint(null); return; }
    (async () => {
      const [apps, posts] = await Promise.all([
        candId ? getMyApplications().catch(() => []) : Promise.resolve([]),
        getMyPosts().catch(() => []),
      ]);
      if (!alive) return;
      const a = candId ? apps.find((x) => applicationId(x) === candId) : undefined;
      const who = a ? applicationProvider(a) : null;
      const sameProvider = !!who?.who && String(who.who.id || (who.who as { _id?: string })._id || "") === id && who.role === type;
      if (a && sameProvider && (a.status === "pending" || a.status === "accepted")) {
        const post = posts.find((p) => String(postIdOf(p) || "") === String(a.postId || "")) || null;
        const pp = post ? point3110(post.location) : null;
        const currency = pickCurrency667(a.pricing?.currency, post?.budgetCurrency, post?.currency);
        setCand({ appId: candId, total: totalOf3110(a), currency, accepted: a.status === "accepted", km: kmOf3110(a, pp) });
        setOwnerPoint(pp);
        trackSiteEvent("cta_click", { label: "prof_cand_vu" });
      } else {
        setCand(null);
        const withPoint = posts.map((p) => point3110(p.location)).find((p) => !!p) || null;
        setOwnerPoint(withPoint);
      }
    })();
    return () => { alive = false; };
  }, [user, id, type]);

  useEffect(() => {
    let vivant = true;
    fetch(`${API_BASE}/${type}s/${id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!vivant) return;
        const f = (d && (d.sitter || d.walker)) as Fiche | undefined;
        if (f && (f.name || f.firstName)) {
          setFiche(f);
          setEtat("ok");
        } else setEtat("absent");
      })
      .catch(() => vivant && setEtat("absent"));
    return () => { vivant = false; };
  }, [type, id]);
  // 05/12 (655) — « Vus récemment » : un propriétaire connecté OUVRE ce profil (jamais le sien ; jamais bloquant).
  useEffect(() => {
    if (etat !== "ok") return;
    const u = getStoredUser();
    if (!u || u.role !== "owner" || isMyProfile(id)) return;
    void markProviderViewed0512(type, id, cand?.appId);
  }, [etat, type, id, cand?.appId]);

  const r = ROLE[type];
  const prenom = (fiche?.firstName || fiche?.name || "").split(" ")[0];
  const photo = typeof fiche?.avatar === "string" ? fiche?.avatar : fiche?.avatar?.url;
  const note = Number(fiche?.averageRating ?? fiche?.rating ?? 0);
  const avis = Number(fiche?.reviewsCount ?? 0);
  const devise = fiche ? providerCurrency(fiche) : "EUR";
  const lignes = fiche ? providerRateLines(type, fiche) : [];
  const des = fiche ? providerFrom(type, fiche) : null;
  const ville = fiche?.city || fiche?.coverageCity || "";
  const rang = parseRank611(fiche?.rank);
  const connecte = ready && !!user;
  // 05/12 (audit #12) — tout visiteur qui n'est pas le prestataire voit le prix QU'IL PAIE (frais compris).
  const top = fiche?.isTopSitter === true || fiche?.isTopWalker === true;
  const paid = (v: number) => (mine || !fees ? v : ownerPays0512(v, top));
  const fichePoint = fiche ? profilePoint0512(fiche.location) : null;
  const distKm = cand?.km != null ? cand.km : ownerPoint && fichePoint ? Math.max(1, Math.round(haversineKm3110(ownerPoint, fichePoint))) : null;
  const derniersAvis = (fiche?.reviews || []).filter((x) => x && (String(x.comment || "").trim() || Number(x.rating) > 0)).slice(0, 3);
  const avisDate = (iso?: string) => {
    return iso ? date667(iso, lang) : "";
  };

  const cible = `/book/${type}/${id}`;
  const lienReserver = connecte
    ? cible
    : `/signup?role=owner${ville ? `&city=${encodeURIComponent(ville)}` : ""}&next=${encodeURIComponent(cible)}`;
  const libelleReserver = des
    ? t("prov_book_from").replace("{price}", `${formatMoney(paid(des.value), devise, lang)}/${t(des.unitKey)}`)
    : t("prov_book");

  async function onBook(e: React.MouseEvent) {
    if (!connecte || !asOwnerNote) return; // lien normal
    e.preventDefault();
    if (bookBusy) return;
    setBookBusy(true);
    setSwitchErr(false);
    if (await ensureOwnerProfile()) router.push(cible);
    else { setSwitchErr(true); setBookBusy(false); }
  }
  async function onMessage() {
    if (!connecte) {
      router.push(`/signup?role=owner&next=${encodeURIComponent(`/p/${type}/${id}`)}`);
      return;
    }
    setMsgBusy(true);
    if (asOwnerNote && !(await ensureOwnerProfile())) { setSwitchErr(true); setMsgBusy(false); return; }
    try {
      const cid = await startProviderConversation(type, id);
      router.push(cid ? `/chat?c=${cid}` : "/chat");
    } catch {
      // Un gardien / promeneur ne peut pas ouvrir ce chat : la réservation
      // reste le chemin (le chat s'ouvre avec elle).
      router.push(cible);
    } finally {
      setMsgBusy(false);
    }
  }

  if (etat === "chargement") {
    // 29/10 (LEO) — squelette à la forme de la fiche : le pied de page ne saute plus à l'arrivée des
    // données (mesuré : CLS 0,23–0,30 avec l'ancien spinner de 50 vh → 0 avec le squelette).
    return <FicheSkeleton2910 tone={r.light} ring={r.c} />;
  }
  if (etat === "absent" || !fiche) {
    return (
      <div className="mx-auto max-w-md px-4 py-12">
        <div className="rounded-[28px] bg-white"><Empty667 rex={rexOf667(type)} title={t("provider_not_found")}><Link href="/" className="k667-btn">HoPetSit</Link></Empty667></div>
      </div>
    );
  }

  return (
    <div className={`k-${type} mx-auto max-w-lg px-4 pb-16 pt-5 md:max-w-xl md:pt-12`}>
      {/* ── EN-TÊTE ── 667, vue « ficheL » du pack : photo carrée à gauche, prénom, identité, note et distance, cœur à droite ;
          puis LES DEUX BOUTONS. */}
      <section className="relative rounded-[28px] bg-white p-4 md:p-6">
        <div className="flex items-start gap-4">
          <div className="relative h-[96px] w-[96px] shrink-0 md:h-[112px] md:w-[112px]">
            {photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photo} alt="" className="h-full w-full rounded-[28px] object-cover" />
            ) : (
              <span className="grid h-full w-full place-items-center rounded-[28px] font-display text-[38px] font-bold" style={{ background: "var(--k-tint)", color: "var(--k-deep)" }}>
                {prenom.charAt(0).toUpperCase() || <AppIcon name={r.icon} size={38} color="currentColor" />}
              </span>
            )}
            <span className="absolute -bottom-1.5 -right-1.5 grid h-9 w-9 place-items-center rounded-full" style={{ background: "var(--k-action)", boxShadow: "0 0 0 3px #FFFAF1" }}>
              <AppIcon name={r.icon} size={17} color="#fff" />
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="break-words font-display text-[26px] font-bold leading-tight text-[#210702] md:text-[30px]">{prenom}</h1>
            <p className="mt-0.5 text-[15px] font-bold" style={{ color: r.dark }}>
              {t(type === "walker" ? "role_walker" : "role_sitter")}{ville ? <span className="font-semibold text-[#6A3825]"> · {ville}</span> : null}
            </p>
            {(avis > 0 || (distKm != null && !mine)) && (
              <p className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[14.5px] font-bold text-[#210702]">
                {avis > 0 && <span className="inline-flex items-center gap-1 whitespace-nowrap"><AppIcon name="star" size={15} color="#D07A00" />{note.toFixed(1)} ({avis})</span>}
                {distKm != null && !mine && <span className="inline-flex items-center gap-1 text-[#6A3825]" data-prof-km-0512=""><AppIcon name="pin" size={15} color={r.c} />{units667(c3110(lang, "prof_km", { km: distKm }), lang)}</span>}
              </p>
            )}
          </div>
        </div>

        <div className="mt-3.5 flex flex-wrap items-center gap-2 text-[14px] font-bold">
          {fiche.identityVerified && (
            <span className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full bg-[#DDF7E7] px-3 text-[#054522]"><AppIcon name="shield-check" size={15} color="#08753B" />{t("trust_id_title")}</span>
          )}
          {(fiche.isTopSitter || fiche.isTopWalker) && (
            <span className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full bg-[#FFEBB5] px-3 text-[#6C3800]"><AppIcon name="star" size={14} color="#B26500" />{t("provider_top")}</span>
          )}
          {rang && <RankPill611 rank={rang} />}
          <PinChips1910 pins={parsePins1910(fiche.pins)} />
          {connecte && !mine && <FavHeart0512 id={id} role={type} name={prenom} where="profil" label size={40} />}
        </div>

        {/* 05/12 (655) — présentation vidéo en tête du profil (miniature, lecture au toucher seulement). */}
        {videoOf0512(fiche) && <PresentationVideo0512 video={videoOf0512(fiche)!} name={prenom} role={type} providerId={id} where="profil" className="mt-5" />}

        {/* 28/09 (LEO) — SANS COMPTE : « Demander à <prénom> » en premier. Il
            ouvre la demande de NEO, ville du prestataire pré-remplie, compte
            propriétaire créé sur le même écran (plus d'inscription séparée). */}
        {ready && !connecte && (<>
        <Link
          href={askHref(ville, type, id, lang)}
          onClick={() => trackSiteEvent("cta_click", { label: "demander_profil" })}
          className="k667-btn mt-5 !min-h-[54px]"
        >
          <AppIcon name="megaphone" size={21} color="#fff" />
          <span className="text-balance leading-tight">
            {askLabel(lang, prenom)}
            {des && <span className="block text-[12px] font-semibold opacity-90">{t("map_member_price_from")} {formatMoney(paid(des.value), devise, lang)}/{t(des.unitKey)}</span>}
          </span>
        </Link>
        <p className="mt-2 text-center text-[14px] leading-snug text-[#6A3825]">{askNote(lang, ville, prenom)}</p>
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <Link
            href={lienReserver}
            onClick={() => trackSiteEvent("cta_click", { label: "reserver_profil" })}
            className="k667-btn k667-btn--soft !min-h-[48px] !text-[15px]"
          >
            <AppIcon name="calendar" size={16} color={r.c} />{dm(lang, "book")}
          </Link>
          <button
            type="button"
            onClick={() => { trackSiteEvent("cta_click", { label: "message_profil" }); void onMessage(); }}
            className="k667-btn k667-btn--soft !min-h-[48px] !text-[15px]"
          >
            <AppIcon name="chat" size={16} color={r.c} />{t("prov_message")}
          </button>
        </div>
        </>)}
        {/* 05/12 (audit P1 n°3) — venu de « Mes candidats » : on ne propose plus une AUTRE réservation au prix hors frais,
            mais de choisir CE candidat au total de sa carte, de lui parler, ou de revenir à la liste (même onglet). */}
        {connecte && !mine && cand && (
          <div className="mt-6" data-prof-cand-0512="">
            <Link
              href={`/application/${cand.appId}?from=profil`}
              onClick={() => trackSiteEvent("cta_click", { label: "prof_cand_choisir" })}
              className="k667-btn k-owner !min-h-[54px]"
              data-prof-cand-choose=""
            >
              <AppIcon name="wallet" size={21} color="#fff" />
              <span className="text-balance leading-tight">
                {cand.accepted ? c3110(lang, "pay") : c3110(lang, "prof_choose", { name: prenom })}
                {cand.total != null ? <span className="whitespace-nowrap"> · {money0512(cand.total, cand.currency, lang)}</span> : null}
              </span>
            </Link>
            <p className="mt-2 text-center text-[14px] leading-snug text-[#6A3825]">{c3110(lang, "prof_note", { name: prenom })}</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Link
                href={`/application/${cand.appId}?ask=1&from=profil`}
                onClick={() => trackSiteEvent("cta_click", { label: "prof_cand_parler" })}
                className="k667-btn k667-btn--soft !min-h-[48px] !text-[15px]"
                data-prof-cand-talk=""
              >
                <AppIcon name="chat" size={16} color={r.c} /><span className="whitespace-nowrap">{c3110(lang, "talk_btn")}</span>
              </Link>
              <Link
                href={`/application/${cand.appId}?from=profil`}
                onClick={() => trackSiteEvent("cta_click", { label: "prof_cand_retour" })}
                className="k667-btn k667-btn--soft k-owner !min-h-[48px] !text-[15px]"
                data-prof-cand-back=""
              >
                <AppIcon name="arrow-right" size={16} color="#CF3A0B" style={{ transform: "rotate(180deg)" }} /><span className="whitespace-nowrap">{c3110(lang, "prof_back")}</span>
              </Link>
            </div>
          </div>
        )}
        {connecte && !mine && !cand && (<>
        <Link
          href={lienReserver}
          onClick={onBook}
          aria-busy={bookBusy}
          className="k667-btn mt-5 !min-h-[54px]"
        >
          <AppIcon name="calendar" size={21} color="#fff" />
          <span className="text-balance leading-tight">{bookBusy ? t("m586_switching_owner") : libelleReserver}</span>
        </Link>
        {asOwnerNote && (
          <p className="mt-2 inline-flex items-center justify-center gap-1.5 text-[12px] font-bold text-[#A82E06]">
            <AppIcon name="paw" size={13} color="#CF3A0B" />{t("m586_book_as_owner")}
          </p>
        )}
        {switchErr && <p className="mt-1 text-[12px] font-bold text-[#C22323]" role="alert">{t("m586_switch_owner_error")}</p>}
        <button
          type="button"
          onClick={onMessage}
          disabled={msgBusy}
          className="k667-btn k667-btn--soft !min-h-[48px] !text-[15px] mt-3 disabled:opacity-70"
        >
          {msgBusy ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-t-transparent" style={{ borderColor: r.c, borderTopColor: "transparent" }} /> : <AppIcon name="chat" size={17} color={r.c} />}
          {t("prov_message")}
        </button>
        </>)}
        <p className="mt-3 text-center text-[14px] leading-relaxed text-[#6A3825]">{t("provider_reassure")}</p>
      </section>

      {/* ── TARIFS ── juste sous l'en-tête, lignes vides jamais affichées. */}
      {lignes.length > 0 && (
        <section className="mt-3 rounded-[28px] bg-white p-5">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
            <AppIcon name="coins" size={19} color={r.c} />{t("prov_rates_title")}
          </h2>
          {!mine && fees && <p className="mt-0.5 text-[14px] font-semibold text-ink-muted" data-prof-fees-0512="">{c3110(lang, "prof_fees")}</p>}
          <ul className="mt-3 divide-y" style={{ borderColor: `${r.c}22` }}>
            {lignes.map((l) => (
              <li key={l.key} className="flex items-center justify-between gap-3 py-2.5" style={{ borderColor: `${r.c}22` }}>
                <span className="min-w-0 text-[15.5px] font-semibold text-[#210702]">{t(l.labelKey)}{l.key === "extra" && <span className="block text-[13.5px] font-medium leading-snug text-[#6A3825]" data-extra-une-fois-667="">{x667(lang, "xpet_once")}</span>}</span>
                <span className="text-[17px] font-extrabold tabular-nums" style={{ color: "var(--k-action)" }}>{formatMoney(paid(l.value), devise, lang)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {fiche.bio && (
        <section className="mt-3 rounded-[28px] p-5" style={{ background: "var(--k-tint)" }}>
          <p className="whitespace-pre-line text-left text-[15.5px] leading-relaxed text-[#381308]">{fiche.bio}</p>
        </section>
      )}

      {/* 05/12 (audit #20) — les 2-3 derniers avis lisibles : prénom, date, note, texte. */}
      {derniersAvis.length > 0 && (
        <section className="mt-3 rounded-[28px] bg-white p-5" data-prof-reviews-0512="">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#210702]">
            <AppIcon name="star" size={18} color="#D07A00" />{c3110(lang, "prof_reviews")}
          </h2>
          <ul className="mt-2 divide-y divide-line">
            {derniersAvis.map((rv, i) => {
              const who = String(rv.reviewer?.name || "").trim().split(/\s+/)[0] || "HoPetSit";
              const note = Math.max(0, Math.min(5, Math.round(Number(rv.rating) || 0)));
              return (
                <li key={rv.id || i} className="py-3 text-left">
                  <p className="flex flex-wrap items-center gap-x-2 text-[15px] font-bold text-[#210702]">
                    <span>{who}</span>
                    {note > 0 && <span className="inline-flex items-center gap-0.5 text-[#6C3800]" aria-label={`${note}/5`}><AppIcon name="star" size={12} color="#D07A00" />{note}/5</span>}
                    {avisDate(rv.createdAt) && <span className="font-semibold text-[#6A3825]">· {avisDate(rv.createdAt)}</span>}
                  </p>
                  {/* 667 — seulement quand le serveur le dit (`verifiedBooking: true`), jamais déduit ici. */}
                  {rv.verifiedBooking === true && <p className="mt-1 flex items-start gap-1.5 text-[14px] font-bold text-[#08753B]" data-avis-verifie-667=""><AppIcon name="shield-check" size={16} color="#08753B" className="mt-0.5" />{pay667(lang, "verified_review")}</p>}
                  {String(rv.comment || "").trim() && <p className="mt-1 whitespace-pre-line text-[15px] leading-relaxed text-[#381308]">{String(rv.comment).trim().slice(0, 400)}</p>}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <p className="mt-6 text-center text-xs text-[#6A3825]">
        <Link href="/" className="font-semibold text-owner-dark">HoPetSit</Link>
      </p>
    </div>
  );
}
