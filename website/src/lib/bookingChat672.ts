// 672 (LEO, 21/12/2026) — « Discuter » sous « Voir la réservation » après un paiement : la conversation de CETTE
// réservation (même recherche que la fiche Hub664 : la conversation existante avec l'autre personne, sinon on l'ouvre),
// repli /chat. Jamais d'exception : au pire la liste des messages.
import { getConversations, getMyBookings, startConversationWithOwner, startProviderConversation, type AuthRole } from "@/lib/api";

export async function bookingChatHref672(bookingId: string, role: AuthRole): Promise<string> {
  try {
    const list = await getMyBookings();
    const b = list.find((x) => String(x.id) === String(bookingId));
    if (!b) return "/chat";
    const isOwner = role === "owner";
    const walk = String(b.serviceType || "").toLowerCase().includes("walk");
    const otherId = String(b.otherParty?.id || (isOwner ? b.sitterId || b.walkerId : (b as { ownerId?: string }).ownerId) || "");
    if (!otherId) return "/chat";
    const convs = await getConversations().catch(() => []);
    const hit = convs.find((c) => [c.otherParty?.id, c.ownerId, c.sitterId, c.walkerId].includes(otherId));
    const id = hit?.id || (isOwner
      ? await startProviderConversation(walk ? "walker" : "sitter", otherId).catch(() => "")
      : await startConversationWithOwner(role as "sitter" | "walker", otherId).catch(() => ""));
    return id ? `/chat?c=${encodeURIComponent(id)}` : "/chat";
  } catch {
    return "/chat";
  }
}
