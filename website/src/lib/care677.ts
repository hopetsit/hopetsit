// 677 (LEO, 01/01/2027 — ordre écrit de Daniel : partout « Garde », avec le LIEU à côté). LE nom d'un service et LE lieu,
// selon QUI LIT. Contrat : build_677/contrat_mots.md (B1 à B4, DÉCISIONS DE BOB). Jumeau de l'app. Pur, sans React :
// testé par scripts/test-mots677.mjs.
//   · « qui lit » = le rôle DANS CE DOSSIER (`isOwner`), jamais le profil connecté ;
//   · le lieu ne s'écrit que s'il est SÛR : « chez le propriétaire » est aussi la valeur PAR DÉFAUT des formulaires rapides,
//     il n'est sûr que si le propriétaire l'a choisi (`placeChosen667 === true`). Un champ absent se lit « pas choisi » ;
//   · le propriétaire lit « chez moi / chez le gardien », le prestataire « chez toi / chez le propriétaire ».
import { d620 } from "./i18n/dates620";
import { solid677 } from "./fmt667";
import type { Lang } from "./i18n/langs";
import { m677 } from "./i18n/mots677";

/** Le lieu tel que le serveur l'envoie. Réservation : déjà trié par le serveur (bookingPlace2412), donc `chosen: true`. */
export type Place677 = { location?: string | null; venue?: string | null; chosen?: boolean | null };

const CARE = new Set(["house_sitting", "pet_sitting", "overnight_stay", "long_stay", "long_term_care"]);
const SITTER = new Set(["at_sitter", "sitters_home"]);
const OWNER = new Set(["at_owner", "owners_home"]);
const low = (v: unknown) => String(v ?? "").trim().toLowerCase();
const isGarde = (type: string) => CARE.has(type) || type === "day_care";

/** La maison, dite à celui qui lit ('' = pas sûr : on n'écrit rien). C'est la SEULE fonction du site qui choisit la maison. */
export function home677(lang: Lang | string, p: Place677 | null | undefined, isOwner: boolean): string {
  const at = low(p?.location) || low(p?.venue);
  if (SITTER.has(at)) return m677(lang, isOwner ? "svc677_at_sitter" : "svc677_at_yours");
  if (OWNER.has(at) && p?.chosen === true) return m677(lang, isOwner ? "svc677_at_mine" : "svc677_at_owner");
  return "";
}

// Le lieu à côté d'un service est d'un seul tenant (`solid677`) ; composants/Tenu677 le laisse se couper à une espace s'il ne tient pas.

/** Le lieu à écrire à côté de CES services : seulement une garde (une visite ou une promenade le dit déjà par son nom). */
export function where677(lang: Lang | string, types: readonly (string | null | undefined)[] | null | undefined, p: Place677 | null | undefined, isOwner: boolean): string {
  const list = (types || []).map(low).filter(Boolean);
  return list.length && list.every(isGarde) ? solid677(home677(lang, p, isOwner)) : "";
}

/** Le nom court : « Garde », « Garde en journée », « Promenade »… ('' = service inconnu, jamais une clé brute). */
export function names677(lang: Lang, types: readonly (string | null | undefined)[] | null | undefined): string {
  return (types || []).map(low).filter(Boolean)
    .map((s) => (CARE.has(s) ? m677(lang, "svc677_care") : d620(lang, `svc_${s}`))).filter((s) => !s.startsWith("svc_")).join(" · ");
}

/** « Garde · chez le gardien », « Garde en journée · chez toi », ou « Garde » seul quand le lieu n'est pas sûr. */
export const service677 = (lang: Lang, types: readonly (string | null | undefined)[] | null | undefined, p: Place677 | null | undefined, isOwner: boolean): string =>
  [names677(lang, types), where677(lang, types, p, isOwner)].filter(Boolean).join(" · ");

/** La tuile du choix est une DURÉE (« Garde multi-jours » à côté de « Garde en journée ») : texte du serveur, sinon le nôtre. */
export function tile677(lang: Lang, key: string, labels?: Record<string, string>): string {
  const srv = labels && (labels[lang] || labels[`${lang}-${lang.toUpperCase()}`]);
  if (srv && srv.trim()) return srv.trim();
  return CARE.has(key) ? m677(lang, "publish_request_service_pet_sitting") : d620(lang, `svc_${key}`);
}

export const upper677 = (s: string): string => (s ? s[0].toUpperCase() + s.slice(1) : s);
