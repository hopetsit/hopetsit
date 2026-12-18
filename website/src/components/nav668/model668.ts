// 18/12/2026 (NAV, refonte 668) — CONTENU de l'en-tête commun, sans rendu : quels liens, où, pour qui.
// Fonction pure (aucun React) : l'en-tête la rend, et scripts/test-nav668.mjs la rejoue pour prouver que tous les liens
// de l'ancien en-tête (AVANT) restent accessibles (APRÈS), pour un visiteur et pour les 3 rôles, dans les 9 langues.
//
// Rangement (maquettes 01 / 02 / 03 du paquet de Daniel) :
//   Découvrir ▾ : Comment ça marche + les accès existants aux services (publier une demande / voir les demandes proches,
//                 toutes les villes, le guide PawPoints) + Télécharger l'app (le SEUL accès de l'en-tête).
//   Tarifs · PawMap (/pawmap visiteur, /map connecté) · Boutique
//   Communauté ▾ (connecté seulement) : Mes amis, PawFamily, Mes PawPoints — pages web réelles. PawSpots et parrainage
//                 n'ont pas de page web à eux (/paw-spot renvoie vers la boutique, le parrainage n'existe que dans
//                 l'app) : aucun lien vide, donc absents.
//   Aide ▾ : Questions fréquentes, Contact.
//   Droite visiteur : langue · Connexion · Proposer mes services ▾ (Gardien / Promeneur → inscription existante
//                 /signup?role=…, qui refuse déjà un e-mail déjà inscrit : pas de compte en double).
//                 Sous 1280 px (BOB 18/12) : Connexion (icône) · « Publier » (publishBar) · ☰, et « Proposer » au tiroir.
//   Droite connecté : langue · cloche (compteur du serveur) · compte ▾ (tableau de bord, réservations, profil,
//                 changer de rôle, se déconnecter).
// L'ancien « Plus » (PawPoints, Contact, Boutique) n'a plus rien à ranger : chacun a sa place nommée ci-dessus.
import type { AppIconName } from "@/components/AppIcon";
import type { AuthRole } from "@/lib/api";
import type { Lang } from "@/lib/i18n/langs";
import { n668 } from "@/lib/i18n/nav668";
import { AD_PAGES_1011 } from "./stayOnForm668";

export type Item668 = {
  /** Identifiant stable (tests, data-nav668). */
  key: string;
  href: string;
  label: string;
  icon: AppIconName;
  /** Couleur de l'icône (couleurs du rôle / de la marque, jamais de gris). */
  color: string;
  /** Lien vers le formulaire de la page de pub (/demande, /request) : défilement au lieu d'un changement de page. */
  stayOnForm?: boolean;
  /** Autres chemins où ce lien est « la page courante ». */
  also?: string[];
};

export type Model668 = {
  discover: Item668[];
  pricing: Item668;
  pawmap: Item668;
  store: Item668;
  /** Vide pour un visiteur. */
  community: Item668[];
  help: Item668[];
  /** Visiteur : choix Gardien / Promeneur. */
  offer: (Item668 & { text: string; tone: "sitter" | "walker" })[];
  /** Visiteur. */
  login: Item668;
  /** Visiteur, barre sous 1280 px : bouton plein « Publier » (texte court du site, m586_publish), même destination que
   *  Découvrir › Publier ma demande. null pour un compte (barre connectée inchangée). */
  publishBar: Item668 | null;
  /** Connecté : menu du compte (hors changement de rôle et déconnexion, qui sont des boutons). */
  account: Item668[];
  /** Connecté : rôles vers lesquels basculer (les deux autres). */
  otherRoles: AuthRole[];
};

/** Couleurs de l'app 667 (contrat 668). */
export const C668 = {
  owner: "#e53715", ownerAction: "#c33110",
  sitter: "#255be0", sitterAction: "#194ac1",
  walker: "#058547", walkerAction: "#056938",
  pink: "#ef2b69", ink: "#2b1712", brown: "#704136", cream: "#fff7f0",
  peach: "#ffeadc", sky: "#e7efff", mint: "#e1f8eb",
} as const;

export const ROLE_COLOR_668: Record<AuthRole, string> = { owner: C668.owner, sitter: C668.sitter, walker: C668.walker };
export const ROLE_ICON_668: Record<AuthRole, AppIconName> = { owner: "paw", sitter: "home", walker: "walker" };

/** Pages qui portent déjà le formulaire de demande (#publier) : « Publier » y ramène au formulaire au lieu de quitter la
 *  page. /demande et /request = pages de la pub (ZOE 1011) ; / = l'accueil 668 et son formulaire (BOB, 18/12). */
export const FORM_PAGES_668 = ["/", ...AD_PAGES_1011];

/** Chemin propriétaire à un clic (décision BOB du 31/10) : la page d'arrivée avec le formulaire, Paris / New York. */
export const PUBLISH_668: Partial<Record<Lang, string>> = { fr: "/garde-animaux/paris", en: "/pet-sitting/new-york" };

export type Tx668 = (key: string) => string;

export function navModel668(o: { lang: Lang; role: AuthRole | null; pathname: string; t: Tx668 }): Model668 {
  const { lang, role, t } = o;
  const n = (k: string) => n668(lang, k);
  const path = (o.pathname || "").replace(/\/$/, "") || "/";
  const onFormPage = FORM_PAGES_668.includes(path); // la page a déjà le formulaire : « Publier » y ramène

  // Accès au service principal du rôle : publier (visiteur, propriétaire) ou voir les demandes proches (prestataire).
  const service: Item668 =
    role === "sitter" || role === "walker"
      ? { key: "nearby", href: "/posts", label: n(role === "sitter" ? "dash.jobs" : "dash.walks"), icon: "search", color: ROLE_COLOR_668[role] }
      : {
          key: "publish",
          href: role === "owner" ? "/posts/create" : onFormPage ? "#publier" : PUBLISH_668[lang] || "/posts/create",
          label: n("form.publish"),
          icon: "megaphone",
          color: C668.owner,
          stayOnForm: role !== "owner" && onFormPage,
        };

  const discover: Item668[] = [
    { key: "how", href: "/how-it-works", label: n("nav.how"), icon: "route", color: C668.owner },
    service,
    { key: "cities", href: "/villes", label: n("x.cities"), icon: "globe", color: C668.sitter },
    { key: "pawpoints-guide", href: "/pawpoints-guide", label: n("x.pawpointsGuide"), icon: "coins", color: C668.walker },
    { key: "download", href: "/download", label: n("nav.download"), icon: "download", color: C668.owner },
  ];

  const community: Item668[] = role
    ? [
        { key: "friends", href: "/friends", label: n("nav.friends"), icon: "friends", color: C668.pink },
        { key: "family", href: "/family", label: t("family_title"), icon: "family", color: C668.sitter },
        { key: "pawpoints", href: "/pawpoints", label: n("x.myPawpoints"), icon: "coins", color: C668.walker },
      ]
    : [];

  return {
    discover,
    pricing: { key: "pricing", href: "/pricing", label: n("nav.pricing"), icon: "wallet", color: C668.owner },
    // 25/09 (PawMap 584) — connecté : MA PawMap (/map) ; sans compte : la carte publique (/pawmap).
    pawmap: { key: "pawmap", href: role ? "/map" : "/pawmap", label: t("nav_pawmap") || "PawMap", icon: "pin", color: C668.owner, also: ["/pawmap", "/map"] },
    store: { key: "store", href: "/boutique", label: n("nav.store"), icon: "shop", color: C668.pink },
    community,
    help: [
      { key: "faq", href: "/faq", label: n("nav.faq"), icon: "question", color: C668.sitter },
      { key: "contact", href: "/contact", label: n("nav.contact"), icon: "chat", color: C668.owner },
    ],
    offer: role
      ? []
      : [
          { key: "offer-sitter", href: "/signup?role=sitter", label: n("home.sitter"), text: n("home.sitterText"), icon: "home", color: C668.sitter, tone: "sitter" },
          { key: "offer-walker", href: "/signup?role=walker", label: n("home.walker"), text: n("home.walkerText"), icon: "walker", color: C668.walker, tone: "walker" },
        ],
    login: { key: "login", href: "/login", label: n("nav.login"), icon: "profile", color: C668.ink },
    publishBar: role ? null : { ...service, key: "publish-bar", label: t("m586_publish") || n("form.publish") },
    account: role
      ? [
          { key: "dashboard", href: "/dashboard", label: n("dash.title"), icon: "home", color: ROLE_COLOR_668[role] },
          { key: "bookings", href: "/bookings", label: t("bookings_title"), icon: "calendar", color: ROLE_COLOR_668[role], also: ["/invoices"] },
          { key: "profile", href: "/profile", label: n("dash.profile"), icon: "shield-check", color: ROLE_COLOR_668[role] },
        ]
      : [],
    otherRoles: role ? (["owner", "sitter", "walker"] as AuthRole[]).filter((r) => r !== role) : [],
  };
}

/** Le lien est-il la page courante ? */
export function isCurrent668(item: Pick<Item668, "href" | "also">, pathname: string): boolean {
  const p = pathname || "";
  const base = item.href.split(/[?#]/)[0];
  if (!base || base === "/" || item.href.startsWith("#")) return false;
  return p === base || p.startsWith(base + "/") || !!item.also?.some((a) => p === a || p.startsWith(a + "/"));
}

/** Tous les liens d'un modèle (pour le test AVANT / APRÈS). */
export function allHrefs668(m: Model668): string[] {
  return [
    ...m.discover, m.pricing, m.pawmap, m.store, ...m.community, ...m.help, ...m.offer,
    ...(m.account.length ? m.account : [m.login]),
  ].map((i) => i.href);
}
