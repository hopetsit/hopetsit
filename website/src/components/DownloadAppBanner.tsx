"use client";

import Link from "@/components/SiteLink";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useT } from "@/lib/i18n/LanguageProvider";
import { AppIcon } from "@/components/AppIcon";
import { MEMBER_PATH_667 } from "@/components/MemberNav667";
import { useAuth } from "@/lib/useAuth";

/**
 * v23.1.452 — Daniel : pousser fort le téléchargement de l'app, en priorité #2
 * derrière la PawMap. Bannière de téléchargement présente sur TOUT le site
 * (rendue dans layout.tsx), non masquable (toujours visible).
 *
 *   - Desktop (md+) : barre fine pleine largeur, dans le flux du document (pas
 *     fixe) → elle ne recouvre jamais le contenu ni le Header sticky. Discrète
 *     pour ne pas concurrencer le CTA PawMap (priorité #1).
 *   - Mobile (< md) : petit bouton flottant en bas à droite.
 *     v556 — il chevauchait le titre du héro sur les petits écrans. Il
 *     n'apparaît plus qu'après avoir fait défiler le héro (≈ 420 px) : le
 *     visiteur a lu le titre, le rappel arrive ensuite, sans rien cacher.
 */
const DL_KEY = "hps_dl_bandeau_ferme_3110";
// Pages où l'on ne propose pas l'app : tout s'y fait sur le web.
const NO_APP_PATH = /^\/(posts|application|pay|signup|login|verify-email|p|ad-leads|download)(\/|$)/;

export function DownloadAppBanner() {
  const { t } = useT();
  const [shown, setShown] = useState(false);
  // 26/10 (LEO — retour de FLO) : sur la page des candidats et du paiement, le bouton flottant
  // recouvrait les cartes et « Choisir » ; on n'y propose pas l'app (on y paie sur le web).
  const pathname = usePathname() || "";
  const noFloat0 = /^\/(posts|application|pay)(\/|$)/.test(pathname);
  // 05/12 (BOB, capture 05) — profil ouvert depuis un candidat (?cand=) : le propriétaire est en train de choisir,
  // pas de rappel « Télécharger l'app ». Ailleurs : le bouton s'efface dès qu'il passerait sur un prix ou un bouton.
  const [candProfile, setCandProfile] = useState(false);
  const [covers, setCovers] = useState(false);
  const floatRef = useRef<HTMLAnchorElement | null>(null);
  useEffect(() => {
    try { setCandProfile(/^\/p\//.test(pathname) && new URLSearchParams(window.location.search).has("cand")); } catch { setCandProfile(false); }
  }, [pathname]);
  const { user: me667 } = useAuth();
  const noFloat = noFloat0 || candProfile || (!!me667 && MEMBER_PATH_667.test(pathname)); // 667 — connecté, dans son espace : le menu du bas prend la place

  // Bande bureau : décidée après le montage (mémoire du navigateur + présence du formulaire dans la page).
  const [showBar, setShowBar] = useState(false);
  useEffect(() => {
    let closed = false;
    try {
      const at = Number(window.localStorage.getItem(DL_KEY) || 0);
      closed = at > 0 && Date.now() - at < 30 * 24 * 3600 * 1000;
    } catch { /* stockage bloqué : on affiche */ }
    const noApp = NO_APP_PATH.test(pathname);
    // Le formulaire 1 étape (accueil fr/en, Paris, New York, villes, « Réserver <prénom> ») : le parcours se fait sur le site.
    const hasForm = () => !!document.querySelector("[data-hero-form-3110],[data-hero-done-3110],[data-hero-pending-3110]");
    setShowBar(!closed && !noApp && !hasForm());
    // Le formulaire peut arriver un peu après (chargement de la page) : on revérifie une fois.
    const id = window.setTimeout(() => { if (hasForm()) setShowBar(false); }, 600);
    return () => window.clearTimeout(id);
  }, [pathname]);
  function dismiss() {
    setShowBar(false);
    try { window.localStorage.setItem(DL_KEY, String(Date.now())); } catch { /* sans mémoire : fermé pour cette page */ }
  }

  useEffect(() => {
    let raf = 0;
    const check = () => {
      raf = 0;
      const past = window.scrollY > 420;
      setShown(past);
      // 667 (vitesse) — le test lit la position de tous les boutons de la page : seulement quand le bouton peut s'afficher.
      if (past && floatRef.current?.offsetWidth) setCovers(coversSomething0512(floatRef.current));
    };
    const onScroll = () => { if (!raf) raf = window.setTimeout(check, 60); };
    check();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    const id = window.setInterval(onScroll, 1200); // contenu chargé après coup (prix, boutons)
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); window.clearInterval(id); if (raf) window.clearTimeout(raf); };
  }, [pathname]);
  const visible = shown && !covers;

  return (
    <>
      {/* Bureau : 31/10 soir (LEO, passe 14 — Daniel : « plus joli, qu'on comprenne bien »). L'ancienne barre noire avec un
          bouton orange plein concurrençait « Publier ma demande ». Maintenant : fine bande crème (36 px), texte au « tu »,
          simple lien, fermable (mémorisé 30 jours dans ce navigateur), et absente des pages où tout se fait sans l'app
          (candidats, paiement, demandes, inscription/connexion, et toute page qui porte le formulaire 1 étape). */}
      {showBar && (
        <div className="hidden w-full border-b border-[#FFD9C2] bg-[#FFF2E8] md:block" data-dl-bandeau-3110="">
          <div className="relative mx-auto flex h-9 max-w-7xl items-center justify-center gap-3 px-12 text-[13px]">
            <span className="inline-flex items-center gap-2 whitespace-nowrap font-semibold text-ink">
              <AppIcon name="download" size={15} color="#A82E06" /> {t("dl_banner_title")}
            </span>
            <span aria-hidden="true" className="text-[#FFA068]">·</span>
            <Link href="/download" className="whitespace-nowrap font-bold text-owner-dark underline-offset-4 hover:underline">
              {t("nav_download")} →
            </Link>
            <button
              type="button"
              onClick={dismiss}
              aria-label={t("common_close") || "Close"}
              className="absolute right-3 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-[#6A3825] transition hover:bg-[#FFE4D2] hover:text-ink"
            >
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
            </button>
          </div>
        </div>
      )}

      {/* Mobile : bouton flottant en bas à droite, après le héro (jamais sur les candidats / le paiement). */}
      {!noFloat && <Link
        ref={floatRef}
        href="/download"
        aria-hidden={!visible}
        tabIndex={visible ? 0 : -1}
        data-dl-float-0512={visible ? "on" : "off"}
        className={
          "fixed bottom-4 right-4 z-30 inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-owner px-4 py-2.5 text-sm font-semibold text-white shadow-cta transition-all duration-300 md:hidden " +
          (visible ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-6 opacity-0")
        }
      >
        <AppIcon name="download" size={16} color="#fff" /> {t("dl_float")}
      </Link>}
    </>
  );
}

/** 05/12 — vrai si, sous la zone du bouton flottant, il y a un bouton, un lien, un champ ou un prix. */
const PRICE_RE_0512 = /(\d[\d\s.,]*\s?(€|\$|£|₩|¥|zł))|((€|\$|£|₩|¥)\s?\d)/;
export function coversSomething0512(el: HTMLElement | null): boolean {
  if (!el || typeof document === "undefined") return false;
  // Position au repos (fixed bottom-4 right-4), sans l'effet de glissement de l'animation d'apparition.
  const w = el.offsetWidth, h0 = el.offsetHeight;
  if (!w || !h0) return false;
  const pad = 8;
  const right = window.innerWidth - 16 + pad, bottom = window.innerHeight - 16 + pad;
  const r = { left: right - w - 2 * pad, right, top: bottom - h0 - 2 * pad, bottom };
  // 05/12 — test GÉOMÉTRIQUE (rectangles), pas elementsFromPoint : le test par point rate un lien placé entre deux points
  // de la grille et dépend du dernier affichage peint. Un bouton, un lien, un champ ou un prix sous le bouton → on le cache.
  const hits = (e: Element) => {
    if (e === el || el.contains(e) || e.contains(el)) return false;
    const b = e.getBoundingClientRect();
    if (b.width < 2 || b.height < 2) return false;
    if (!(b.left < r.right && b.right > r.left && b.top < r.bottom && b.bottom > r.top)) return false;
    const st = window.getComputedStyle(e);
    return st.visibility !== "hidden" && st.opacity !== "0";
  };
  for (const e of Array.from(document.querySelectorAll("a,button,input,select,textarea,[role=button],[data-price]"))) if (hits(e)) return true;
  for (const e of Array.from(document.querySelectorAll("span,p,strong,b,dd,td,li,div"))) {
    if (e.children.length > 0 || !PRICE_RE_0512.test(e.textContent || "")) continue;
    if (hits(e)) return true;
  }
  return false;
}

export default DownloadAppBanner;
