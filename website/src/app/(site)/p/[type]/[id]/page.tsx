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
import { API_BASE, markProviderViewed0512, videoOf0512, viewerSeesFees0512, applicationId, applicationProvider, getMyApplications, getMyPosts, getStoredUser, postId as postIdOf, startConversationWithOwner, startProviderConversation } from "@/lib/api";
import { c3110 } from "@/lib/i18n/cand3110";
import { haversineKm3110, kmOf3110, point3110, totalOf3110, type LatLng } from "@/lib/cand3110";
import { OwnerRequestsCard } from "@/components/OwnerRequestsCard";
import { AppIcon } from "@/components/AppIcon";
import { ensureOwnerProfile, isMyProfile, needsOwnerSwitch } from "@/lib/bookAsOwner";
import { trackSiteEvent } from "@/components/SiteAnalytics";
import { askHref, askLabel, askNote, dm } from "@/lib/i18n/demander2809";
import { ownerPays0512, providerCurrency, providerFrom, providerRateLines, formatMoney, type ProviderRateSource } from "@/lib/providerRates";
import { RankPill611 } from "@/components/Rank611";
import { PinChips1910 } from "@/components/Pins1910";
import { parsePins1910 } from "@/lib/pins1910";
import { parseRank611 } from "@/lib/ranks611";
import { FicheSkeleton2910 } from "@/components/Skeleton2910";
import { FavHeart0512, PresentationVideo0512 } from "@/components/V655";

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
  reviews?: { id?: string; reviewer?: { name?: string } | null; rating?: number; comment?: string; createdAt?: string }[] | null;
  /** Position de profil, floutée ~1 km par le serveur (GeoJSON [lng, lat]). */
  location?: { coordinates?: number[]; lat?: number; lng?: number } | null;
};

/** 05/12/2026 (LEO, audit premium P1 n°3) — profil ouvert depuis « Mes candidats » (`?cand=<candidature>`) :
 *  la candidature du propriétaire connecté, avec le MÊME total frais compris que sa carte. */
type CandCtx0512 = { appId: string; total: number | null; currency: string; accepted: boolean; km: number | null };

function money0512(v: number, currency: string, lang: string): string {
  // Même format que la carte du candidat (OwnerCandidatesPay3110 : money) : « 144,00 € ».
  try { return new Intl.NumberFormat(lang, { style: "currency", currency, maximumFractionDigits: 2 }).format(v); } catch { return `${v.toFixed(2)} ${currency}`; }
}
function profilePoint0512(loc: Fiche["location"]): LatLng | null {
  const c = loc?.coordinates;
  if (Array.isArray(c) && c.length >= 2 && Number.isFinite(Number(c[0])) && Number.isFinite(Number(c[1])) && !(Number(c[0]) === 0 && Number(c[1]) === 0)) return { lat: Number(c[1]), lng: Number(c[0]) };
  return point3110(loc as { lat?: number; lng?: number } | null);
}

const ROLE = {
  sitter: { c: "#2563EB", dark: "#1E4FB0", g1: "#2563EB", g2: "#1E4FB0", light: "#EAF1FE", ink: "#173E8C", icon: "home" as const },
  walker: { c: "#16A34A", dark: "#15803D", g1: "#15803D", g2: "#166534", light: "#E8F8EE", ink: "#0F5C2B", icon: "walker" as const },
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
      <section className="rounded-[28px] bg-white p-6 text-center shadow-[0_18px_50px_-22px_rgba(35,23,21,0.35)] ring-1 ring-[#F3E6E1]">
        <span className="mx-auto grid h-20 w-20 place-items-center rounded-full" style={{ background: "linear-gradient(160deg,#C92A12,#9E1F0B)", boxShadow: "0 0 0 3px #fff, 0 0 0 6px #C92A12" }}>
          <AppIcon name="paw" size={34} color="#fff" />
        </span>
        <h1 className="mt-4 font-display text-[1.5rem] font-bold leading-tight tracking-[-0.02em] text-[#231715]">{t("m586_owner_title")}</h1>
        <div className="mt-5 text-left">
          {ready && provider && <OwnerRequestsCard ownerId={id} onLoaded={setCount} />}
        </div>
        {ready && !provider && <p className="mt-2 text-sm text-[#6E4F48]">{t("m586_req_login")}</p>}
        {ready && provider && count === 0 && <p className="mt-1 text-sm text-[#6E4F48]">{t("m586_req_none")}</p>}
        {ready && (count === 0 || !provider) && (
          <button type="button" onClick={onMessage} disabled={busy} className="mx-auto mt-4 flex min-h-[44px] items-center justify-center gap-2 rounded-[16px] border-[1.5px] border-[#C92A12] bg-white px-5 text-sm font-bold text-[#9E1F0B] transition active:scale-[0.97]">
            <AppIcon name="chat" size={17} color="#C92A12" />{t("prov_message")}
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
        const currency = String(a.pricing?.currency || post?.budgetCurrency || post?.currency || "EUR").toUpperCase();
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
  const dtLoc = lang === "en" ? "en-US" : lang;
  const avisDate = (iso?: string) => {
    const d = iso ? new Date(iso) : null;
    if (!d || !Number.isFinite(d.getTime())) return "";
    try { return d.toLocaleDateString(dtLoc, { day: "numeric", month: "short", year: "numeric" }); } catch { return ""; }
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
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <p className="text-sm text-[#6E4F48]">{t("provider_not_found")}</p>
        <Link href="/" className="mt-6 inline-block rounded-full bg-owner px-6 py-3 text-sm font-semibold text-white">
          HoPetSit
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-8 md:py-14">
      {/* ── EN-TÊTE ── photo, prénom, ville, badges, puis LES DEUX BOUTONS. */}
      <section className="relative rounded-[28px] bg-white p-6 text-center shadow-[0_18px_50px_-22px_rgba(35,23,21,0.35)] ring-1 ring-[#F3E6E1]">
        <div className="relative mx-auto h-24 w-24">
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt="" className="h-24 w-24 rounded-full object-cover" style={{ boxShadow: `0 0 0 3px #fff, 0 0 0 6px ${r.c}` }} />
          ) : (
            <span className="grid h-24 w-24 place-items-center rounded-full text-3xl font-bold text-white" style={{ background: `linear-gradient(160deg, ${r.g1}, ${r.g2})`, boxShadow: `0 0 0 3px #fff, 0 0 0 6px ${r.c}` }}>
              {prenom.charAt(0).toUpperCase() || <AppIcon name={r.icon} size={36} color="#fff" />}
            </span>
          )}
          <span className="absolute -bottom-1 -right-1 grid h-9 w-9 place-items-center rounded-full border-[2.5px] border-white" style={{ background: r.c }}>
            <AppIcon name={r.icon} size={17} color="#fff" />
          </span>
        </div>

        {connecte && !mine && <FavHeart0512 id={id} role={type} name={prenom} where="profil" label size={40} className="mt-3" />}
        <h1 className="mt-4 font-display text-[1.75rem] font-bold leading-tight tracking-[-0.02em] text-[#231715]">{prenom}</h1>
        <p className="mt-1 text-sm font-semibold" style={{ color: r.dark }}>
          {t(type === "walker" ? "role_walker" : "role_sitter")}{ville ? <span className="font-medium text-[#6E4F48]"> · {ville}</span> : null}
        </p>
        {distKm != null && !mine && (
          <p className="mt-1 inline-flex items-center gap-1 text-[13px] font-bold text-[#6E4F48]" data-prof-km-0512=""><AppIcon name="pin" size={14} color={r.c} />{c3110(lang, "prof_km", { km: distKm })}</p>
        )}

        <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs font-semibold">
          {rang && <RankPill611 rank={rang} />}
          <PinChips1910 pins={parsePins1910(fiche.pins)} />
          {(fiche.isTopSitter || fiche.isTopWalker) && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF6DB] px-3 py-1 text-[#7A5200]"><AppIcon name="star" size={13} color="#C58A00" />{t("provider_top")}</span>
          )}
          {avis > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF6DB] px-3 py-1 text-[#231715]"><AppIcon name="star" size={13} color="#E0A100" />{note.toFixed(1)} · {avis}</span>
          )}
          {fiche.identityVerified && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F8EE] px-3 py-1 text-[#0F5C2B]"><AppIcon name="shield-check" size={13} color="#16A34A" />{t("trust_id_title")}</span>
          )}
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
          className="relative mt-6 flex min-h-[56px] w-full items-center justify-center gap-3 overflow-hidden rounded-[18px] px-5 text-[15px] font-bold text-white shadow-[0_12px_28px_-10px_rgba(23,20,31,0.45)] transition active:scale-[0.97]"
          style={{ background: `linear-gradient(90deg, ${r.g1}, ${r.g2})`, color: "#fff" }}
        >
          <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-white/15" />
          <span className="relative grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white"><AppIcon name="megaphone" size={18} color={r.c} /></span>
          <span className="relative text-balance leading-tight">
            {askLabel(lang, prenom)}
            {des && <span className="block text-[12px] font-semibold opacity-90">{t("map_member_price_from")} {formatMoney(paid(des.value), devise, lang)}/{t(des.unitKey)}</span>}
          </span>
        </Link>
        <p className="mt-2 text-[12px] leading-snug text-[#6E4F48]">{askNote(lang, ville, prenom)}</p>
        <div className="mt-3 flex items-center justify-center gap-2">
          <Link
            href={lienReserver}
            onClick={() => trackSiteEvent("cta_click", { label: "reserver_profil" })}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-[16px] border-[1.5px] bg-white px-4 text-sm font-bold transition active:scale-[0.97]"
            style={{ borderColor: r.c, color: r.dark }}
          >
            <AppIcon name="calendar" size={16} color={r.c} />{dm(lang, "book")}
          </Link>
          <button
            type="button"
            onClick={() => { trackSiteEvent("cta_click", { label: "message_profil" }); void onMessage(); }}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-[16px] border-[1.5px] bg-white px-4 text-sm font-bold transition active:scale-[0.97]"
            style={{ borderColor: r.c, color: r.dark }}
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
              className="relative flex min-h-[56px] w-full items-center justify-center gap-3 overflow-hidden rounded-[18px] px-5 text-[15px] font-bold text-white shadow-[0_12px_28px_-10px_rgba(23,20,31,0.45)] transition active:scale-[0.97]"
              style={{ background: "linear-gradient(90deg, #C92A12, #9E1F0B)", color: "#fff" }}
              data-prof-cand-choose=""
            >
              <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-white/15" />
              <span className="relative grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white"><AppIcon name="wallet" size={18} color="#C92A12" /></span>
              <span className="relative text-balance leading-tight">
                {cand.accepted ? c3110(lang, "pay") : c3110(lang, "prof_choose", { name: prenom })}
                {cand.total != null ? <span className="whitespace-nowrap"> · {money0512(cand.total, cand.currency, lang)}</span> : null}
              </span>
            </Link>
            <p className="mt-2 text-[12px] leading-snug text-[#6E4F48]">{c3110(lang, "prof_note", { name: prenom })}</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Link
                href={`/application/${cand.appId}?ask=1&from=profil`}
                onClick={() => trackSiteEvent("cta_click", { label: "prof_cand_parler" })}
                className="flex min-h-[48px] min-w-0 items-center justify-center gap-2 rounded-[16px] border-[1.5px] bg-white px-2.5 text-sm font-bold transition active:scale-[0.97]"
                style={{ borderColor: r.c, color: r.dark }}
                data-prof-cand-talk=""
              >
                <AppIcon name="chat" size={16} color={r.c} /><span className="whitespace-nowrap">{c3110(lang, "talk_btn")}</span>
              </Link>
              <Link
                href={`/application/${cand.appId}?from=profil`}
                onClick={() => trackSiteEvent("cta_click", { label: "prof_cand_retour" })}
                className="flex min-h-[48px] min-w-0 items-center justify-center gap-2 rounded-[16px] border-[1.5px] border-[#C92A12] bg-white px-2.5 text-sm font-bold text-[#9E1F0B] transition active:scale-[0.97]"
                data-prof-cand-back=""
              >
                <AppIcon name="arrow-right" size={16} color="#C92A12" style={{ transform: "rotate(180deg)" }} /><span className="whitespace-nowrap">{c3110(lang, "prof_back")}</span>
              </Link>
            </div>
          </div>
        )}
        {connecte && !mine && !cand && (<>
        <Link
          href={lienReserver}
          onClick={onBook}
          aria-busy={bookBusy}
          className="relative mt-6 flex min-h-[56px] w-full items-center justify-center gap-3 overflow-hidden rounded-[18px] px-5 text-[15px] font-bold text-white shadow-[0_12px_28px_-10px_rgba(23,20,31,0.45)] transition active:scale-[0.97]"
          style={{ background: `linear-gradient(90deg, ${r.g1}, ${r.g2})`, color: "#fff" }}
        >
          <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-white/15" />
          <span className="relative grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white"><AppIcon name="calendar" size={18} color={r.c} /></span>
          <span className="relative text-balance leading-tight">{bookBusy ? t("m586_switching_owner") : libelleReserver}</span>
        </Link>
        {asOwnerNote && (
          <p className="mt-2 inline-flex items-center justify-center gap-1.5 text-[12px] font-bold text-[#9E1F0B]">
            <AppIcon name="paw" size={13} color="#C92A12" />{t("m586_book_as_owner")}
          </p>
        )}
        {switchErr && <p className="mt-1 text-[12px] font-bold text-[#B42318]" role="alert">{t("m586_switch_owner_error")}</p>}
        <button
          type="button"
          onClick={onMessage}
          disabled={msgBusy}
          className="mx-auto mt-3 flex min-h-[44px] items-center justify-center gap-2 rounded-[16px] border-[1.5px] bg-white px-5 text-sm font-bold transition active:scale-[0.97] disabled:opacity-70"
          style={{ borderColor: r.c, color: r.dark }}
        >
          {msgBusy ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-t-transparent" style={{ borderColor: r.c, borderTopColor: "transparent" }} /> : <AppIcon name="chat" size={17} color={r.c} />}
          {t("prov_message")}
        </button>
        </>)}
        <p className="mt-3 text-xs leading-relaxed text-[#6E4F48]">{t("provider_reassure")}</p>
      </section>

      {/* ── TARIFS ── juste sous l'en-tête, lignes vides jamais affichées. */}
      {lignes.length > 0 && (
        <section className="mt-4 rounded-[24px] p-5" style={{ background: r.light }}>
          <h2 className="flex items-center gap-2 font-display text-lg font-bold" style={{ color: r.ink }}>
            <AppIcon name="coins" size={19} color={r.c} />{t("prov_rates_title")}
          </h2>
          {!mine && fees && <p className="mt-0.5 text-[12px] font-semibold" style={{ color: r.ink }} data-prof-fees-0512="">{c3110(lang, "prof_fees")}</p>}
          <ul className="mt-3 divide-y" style={{ borderColor: `${r.c}22` }}>
            {lignes.map((l) => (
              <li key={l.key} className="flex items-center justify-between gap-3 py-2.5" style={{ borderColor: `${r.c}22` }}>
                <span className="text-sm font-medium text-[#231715]">{t(l.labelKey)}</span>
                <span className="font-display text-base font-bold tabular-nums" style={{ color: r.ink }}>{formatMoney(paid(l.value), devise, lang)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {fiche.bio && (
        <section className="mt-4 rounded-[24px] bg-[#FDF8F7] p-5 ring-1 ring-[#F3E6E1]">
          <p className="whitespace-pre-line text-left text-sm leading-relaxed text-[#3A2A26]">{fiche.bio}</p>
        </section>
      )}

      {/* 05/12 (audit #20) — les 2-3 derniers avis lisibles : prénom, date, note, texte. */}
      {derniersAvis.length > 0 && (
        <section className="mt-4 rounded-[24px] bg-white p-5 ring-1 ring-[#F3E6E1]" data-prof-reviews-0512="">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#231715]">
            <AppIcon name="star" size={18} color="#E0A100" />{c3110(lang, "prof_reviews")}
          </h2>
          <ul className="mt-2 divide-y divide-[#F3E6E1]">
            {derniersAvis.map((rv, i) => {
              const who = String(rv.reviewer?.name || "").trim().split(/\s+/)[0] || "HoPetSit";
              const note = Math.max(0, Math.min(5, Math.round(Number(rv.rating) || 0)));
              return (
                <li key={rv.id || i} className="py-3 text-left">
                  <p className="flex flex-wrap items-center gap-x-2 text-[13px] font-bold text-[#231715]">
                    <span>{who}</span>
                    {note > 0 && <span className="inline-flex items-center gap-0.5 text-[#7A5200]" aria-label={`${note}/5`}><AppIcon name="star" size={12} color="#E0A100" />{note}/5</span>}
                    {avisDate(rv.createdAt) && <span className="font-semibold text-[#6E4F48]">· {avisDate(rv.createdAt)}</span>}
                  </p>
                  {String(rv.comment || "").trim() && <p className="mt-1 whitespace-pre-line text-[13px] leading-relaxed text-[#3A2A26]">{String(rv.comment).trim().slice(0, 400)}</p>}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <p className="mt-6 text-center text-xs text-[#6E4F48]">
        <Link href="/" className="font-semibold text-owner-dark">HoPetSit</Link>
      </p>
    </div>
  );
}
