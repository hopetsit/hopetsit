// 664 (LEO, 13/12/2026) — conversation ouverte à l'écran (page /chat). La bannière et le son ne signalent pas un message
// que la personne est en train de lire (même règle que le push du serveur : conversation ouverte = pas d'alerte).
let openId = "";
export function setOpenConversation664(id: string | null | undefined): void {
  openId = String(id || "");
  // 667 — le menu du bas s'efface pendant une conversation (components/MemberNav667).
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("hps:conversation-667", { detail: openId }));
}
export function isConversationOpen664(id: string | null | undefined): boolean {
  return !!id && String(id) === openId && typeof document !== "undefined" && document.visibilityState === "visible";
}
