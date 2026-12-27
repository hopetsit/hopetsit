// 27/12/2026 (LEO pour SAM, ordre écrit de Daniel : « Oui, sur le site ») — le DERNIER MESSAGE du candidat sur sa carte.
// Mesure du 27/12 (152 conversations, du 22/11 au 27/12) : 47 propriétaires ont reçu un message d'un gardien, 11 ont
// répondu ; les autres regardent leurs candidats sans jamais ouvrir « Messages », et le message n'était pas sur cette page.
// Le serveur (GET /applications/my, services/candMsg2712.js) ajoute sur chaque candidature du propriétaire :
//   providerMessage: { text, at, unread, conversationId [, more] }
// Fichier autonome (lib/api.ts n'est pas modifié) : la lecture du champ, la date « il y a 2 jours », et l'ENVOI — un seul
// pour toute la page des candidats (« Lui parler » et « Répondre » passent tous les deux par sendToProvider2712).
import { sendMessage, startProviderConversation } from "@/lib/api";
import { locale667 } from "@/lib/fmt667";

export type ProviderMessage2712 = {
  /** Le texte tel que le chat le montre (coordonnées et liens déjà masqués par le serveur). */
  text: string;
  /** Date du message (ISO). */
  at: string;
  /** Le propriétaire n'a ni ouvert le fil depuis, ni répondu après. */
  unread: boolean;
  /** Le fil où répondre. */
  conversationId: string;
  /** Le serveur a coupé un très long message : la suite se lit dans la conversation. */
  more?: boolean;
};

/** Le champ `providerMessage` d'une candidature, s'il est là et complet ; sinon null (la carte ne change pas). */
export function providerMessageOf2712(application: unknown): ProviderMessage2712 | null {
  const m = (application as { providerMessage?: Partial<ProviderMessage2712> | null } | null)?.providerMessage;
  if (!m || typeof m !== "object") return null;
  const text = typeof m.text === "string" ? m.text.trim() : "";
  const conversationId = typeof m.conversationId === "string" ? m.conversationId : "";
  if (!text || !conversationId) return null;
  return { text, at: typeof m.at === "string" ? m.at : "", unread: m.unread === true, conversationId, ...(m.more === true ? { more: true } : {}) };
}

/** Moins d'une minute : « à l'instant » (le navigateur écrirait « maintenant », qui ne va pas après « t'a écrit »). */
const JUST_NOW_2712: Record<string, string> = {
  fr: "à l'instant", en: "just now", es: "ahora mismo", de: "gerade eben", it: "proprio ora", pt: "agora mesmo", pl: "przed chwilą", ko: "방금", ja: "たった今",
};

/** « il y a 2 jours », « hier », « à l'instant » : écrit par le navigateur, dans la langue du site. '' si la date manque. */
export function ago2712(iso: string, lang: string, now: number = Date.now()): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "";
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 45) return JUST_NOW_2712[String(lang || "").toLowerCase().slice(0, 2)] || JUST_NOW_2712.fr;
  const pick = (): [number, Intl.RelativeTimeFormatUnit] => {
    if (s < 3600) return [Math.max(1, Math.round(s / 60)), "minute"];
    if (s < 86400) return [Math.round(s / 3600), "hour"];
    const d = Math.round(s / 86400);
    if (d < 7) return [d, "day"];
    if (d < 30) return [Math.round(d / 7), "week"];
    if (d < 365) return [Math.max(1, Math.round(d / 30)), "month"];
    return [Math.max(1, Math.round(d / 365)), "year"];
  };
  const [n, unit] = pick();
  try {
    return new Intl.RelativeTimeFormat(locale667(lang), { numeric: "auto" }).format(-n, unit);
  } catch {
    return "";
  }
}

/**
 * L'envoi d'un message à un candidat depuis la page des candidats — le SEUL : conversation connue, sinon créée ou
 * retrouvée (POST /conversations/start, même route que l'app), puis le message (POST /conversations/:id/messages :
 * notification habituelle du prestataire). Rend l'identifiant de la conversation.
 */
export async function sendToProvider2712(o: { role: "sitter" | "walker"; providerId: string; text: string; conversationId?: string | null }): Promise<string> {
  const text = o.text.trim();
  if (!text) throw new Error("text");
  const conv = o.conversationId || (await startProviderConversation(o.role, o.providerId));
  if (!conv) throw new Error("conversation");
  await sendMessage(conv, text);
  return conv;
}
