// 18/12/2026 (DASH, refonte « 668 », maquette 02 de Daniel) — LOGIQUE PURE du tableau de bord : couleurs des rôles,
// liens du menu (barre latérale et tiroir), les trois indicateurs, la liste « À suivre » et la destination de chaque
// carte. Aucune donnée inventée : tout est lu dans ce que le serveur renvoie (classement buildHub664, le même que la
// page Réservations). Aucune opération sensible ici : une carte OUVRE un parcours existant, elle ne paie, n'accepte
// ni n'annule rien. Testé par scripts/test-dash668.mjs.
import type { AppIconName } from "@/components/AppIcon";
import type { ApplicationItem, AuthRole, RequestPost } from "@/lib/api";
import { placeDay664, placeOffset664, type Hub664, type HubItem664 } from "@/lib/hub664";

/** Couleurs des rôles = celles de l'app 667 (theme.css du paquet) ; jamais de gris. `grad` : texte blanc lisible partout
 * (contraste ≥ 4,5:1 sur chaque teinte) ; `glow` : halo clair derrière Rex seulement (ordinateur, aucune lettre dessus). */
export const ROLE668: Record<AuthRole, {
  main: string; action: string; deep: string; tint: string; line: string; grad: string; glow: string; rex: string; icon: AppIconName;
}> = {
  owner: { main: "#e53715", action: "#c33110", deep: "#a82e06", tint: "#ffeadc", line: "#ffd7be", grad: "linear-gradient(110deg,#a82a0b 0%,#c33110 48%,#d8350f 100%)", glow: "#fd6d1c", rex: "/rex668/rex-heart.webp", icon: "paw" },
  sitter: { main: "#255be0", action: "#194ac1", deep: "#163f9f", tint: "#e7efff", line: "#cddcff", grad: "linear-gradient(110deg,#143a9a 0%,#194ac1 48%,#255be0 100%)", glow: "#4d86ff", rex: "/rex668/rex-house.webp", icon: "home" },
  walker: { main: "#058547", action: "#056938", deep: "#04552d", tint: "#e1f8eb", line: "#b9ebcf", grad: "linear-gradient(110deg,#03502a 0%,#056938 48%,#058547 100%)", glow: "#14a44e", rex: "/rex668/rex-leash.webp", icon: "walker" },
};

export const ROLES668: AuthRole[] = ["owner", "sitter", "walker"];

export type NavId668 =
  | "dashboard" | "requests" | "applications" | "nearby" | "bookings" | "messages" | "pets" | "earnings" | "rates"
  | "profile" | "map" | "shop" | "pawpoints" | "family" | "friends" | "invoices" | "notifications" | "promo" | "feedback" | "download";
export type NavLink668 = { id: NavId668; href: string; icon: AppIconName };

/**
 * Menu du tableau de bord selon les droits du rôle. Toutes les adresses de l'ancien menu y sont (rien perdu) :
 * propriétaire /posts /bookings /chat /pets /profile /map /boutique ; prestataire /posts /bookings /chat /sitter-setup
 * /profile /map /boutique ; « Plus » /pawpoints /family /friends /invoices #promo ; et /download.
 */
export function navLinks668(role: AuthRole): { main: NavLink668[]; more: NavLink668[]; download: NavLink668 } {
  const owner = role === "owner";
  const main: NavLink668[] = owner
    ? [
        { id: "dashboard", href: "/dashboard", icon: "home" },
        { id: "requests", href: "/posts", icon: "megaphone" },
        { id: "bookings", href: "/bookings", icon: "calendar" },
        { id: "messages", href: "/chat", icon: "chat" },
        { id: "pets", href: "/pets", icon: "pets" },
        { id: "profile", href: "/profile", icon: "shield-check" },
        { id: "map", href: "/map", icon: "map" },
        { id: "shop", href: "/boutique", icon: "shop" },
      ]
    : [
        { id: "dashboard", href: "/dashboard", icon: "home" },
        { id: "applications", href: "/bookings?vue=demandes", icon: "megaphone" },
        { id: "nearby", href: "/posts", icon: "search" },
        { id: "bookings", href: "/bookings", icon: "calendar" },
        { id: "messages", href: "/chat", icon: "chat" },
        { id: "earnings", href: "/wallet", icon: "wallet" },
        { id: "rates", href: "/sitter-setup", icon: "settings" },
        { id: "profile", href: "/profile", icon: "shield-check" },
        { id: "map", href: "/map", icon: "map" },
        { id: "shop", href: "/boutique", icon: "shop" },
      ];
  const more: NavLink668[] = [
    { id: "pawpoints", href: "/pawpoints", icon: "coins" },
    { id: "family", href: "/family", icon: "family" },
    { id: "friends", href: "/friends", icon: "friends" },
    { id: "invoices", href: "/invoices", icon: "invoice" },
    { id: "notifications", href: "/notifications", icon: "bell" },
    { id: "promo", href: "#promo", icon: "ticket" },
    { id: "feedback", href: "#feedback", icon: "megaphone" },
  ];
  return { main, more, download: { id: "download", href: "/download", icon: "download" } };
}

const low = (s: unknown) => String(s ?? "").trim().toLowerCase();
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const dayOf = (s: unknown) => { const d = String(s ?? "").trim().slice(0, 10); return DAY.test(d) ? d : ""; };

/** Demandes en cours d'un propriétaire : ses demandes ouvertes (ni fermées, ni passées). Même lecture que /posts. */
export function activeRequests668(posts: RequestPost[], now: Date): number {
  const today = placeDay664(now, placeOffset664(null, now));
  return posts.filter((p) => {
    if ((p.postType && p.postType !== "request") || low(p.status) === "closed") return false;
    const x = p as RequestPost & { startDay?: string; endDay?: string };
    const last = dayOf(x.endDay) || dayOf(x.startDay) || dayOf(p.endDate) || dayOf(p.startDate);
    return !last || last >= today;
  }).length;
}

export type StatKey668 = "requests" | "applications" | "upcoming" | "messages";
export type Stat668 = { key: StatKey668; count: number | null; href: string; icon: AppIconName };

/**
 * Les trois indicateurs. Propriétaire : demandes en cours (/posts), réservations à venir (/bookings, vue Rendez-vous),
 * messages non lus (/chat). Gardien / promeneur : candidatures (/bookings?vue=demandes), gardes ou promenades à venir
 * (/bookings), messages non lus. `null` = la lecture a échoué : on n'écrit pas de nombre (jamais un « 0 » inventé).
 */
export function stats668(o: { role: AuthRole; hub: Hub664 | null; posts: RequestPost[]; unread: number | null; now: Date }): Stat668[] {
  const { role, hub } = o;
  const upcoming = hub ? hub.rdv.length : null;
  const msg: Stat668 = { key: "messages", count: o.unread, href: "/chat", icon: "chat" };
  if (role === "owner") {
    return [
      { key: "requests", count: hub ? activeRequests668(o.posts, o.now) : null, href: "/posts", icon: "megaphone" },
      { key: "upcoming", count: upcoming, href: "/bookings", icon: "calendar" },
      msg,
    ];
  }
  return [
    { key: "applications", count: hub ? hub.asks.filter((i) => i.kind === "app" || !!i.app).length : null, href: "/bookings?vue=demandes", icon: "megaphone" },
    { key: "upcoming", count: upcoming, href: "/bookings", icon: "calendar" },
    msg,
  ];
}

/**
 * « À suivre » : d'abord tout ce qui attend un geste du rôle actif (même liste que la pastille de Réservations), puis le
 * prochain rendez-vous (réservation en cours ou à venir), puis les demandes et candidatures encore ouvertes.
 */
export function followUp668(hub: Hub664): HubItem664[] {
  const out: HubItem664[] = [];
  const seen = new Set<string>();
  const add = (i: HubItem664) => { if (!seen.has(i.key)) { seen.add(i.key); out.push(i); } };
  hub.actions.forEach(add);
  const next = hub.rdv.find((i) => !seen.has(i.key));
  if (next) add(next);
  hub.asks.filter((i) => !i.needsAction).forEach(add);
  return out;
}

const appId = (a: ApplicationItem | undefined | null) => String(a?.id || a?._id || "");

export type Link668 = { kind: "candidates" | "action" | "details"; href: string; primary: boolean; count?: number };

/**
 * Où mène la carte. Jamais d'opération lancée d'ici : payer, répondre à une offre, montrer ou saisir le code de remise,
 * confirmer… s'ouvrent dans la fiche du dossier (/bookings?id=…), là où sont les vrais boutons. Les candidats d'une
 * demande s'ouvrent dans la page de comparaison existante (/application/<id>, triée du plus proche au plus loin).
 * `best` = identifiant du candidat le plus proche (tri sortCandidates3110, fait par l'appelant).
 */
export function link668(i: HubItem664, best?: string): Link668 {
  const fiche = `/bookings?id=${encodeURIComponent(i.key)}`;
  if (i.situation === "chooseCandidate" && i.apps.length) {
    const id = best || appId(i.apps[0]);
    return { kind: "candidates", href: `/application/${encodeURIComponent(id)}`, primary: true, count: i.apps.length };
  }
  if (i.needsAction) {
    // Choisi mais pas encore payé, venant d'une demande : la page des candidats porte le paiement (même lien qu'avant).
    if (i.kind === "post" && i.situation === "toPay" && i.apps[0]) return { kind: "action", href: `/application/${encodeURIComponent(appId(i.apps[0]))}`, primary: true };
    return { kind: "action", href: fiche, primary: true };
  }
  if (i.kind === "post") return { kind: "details", href: i.apps.length ? `/application/${encodeURIComponent(appId(i.apps[0]))}` : "/posts", primary: false };
  return { kind: "details", href: fiche, primary: false };
}

/** Ville d'un dossier, seulement quand elle est sûre et due : la demande du propriétaire lui-même (jamais une adresse). */
export function city668(i: HubItem664, role: AuthRole, posts: RequestPost[]): string {
  if (role !== "owner") return "";
  const own = i.post || (i.app?.postId ? posts.find((p) => String(p.id || p._id || "") === String(i.app?.postId)) : null)
    || (i.apps[0]?.postId ? posts.find((p) => String(p.id || p._id || "") === String(i.apps[0]?.postId)) : null);
  return String(own?.location?.city || "").trim();
}
