// 664 (LEO, 13/12/2026) — conversation ouverte à l'écran (page /chat). La bannière et le son ne signalent pas un message
// que la personne est en train de lire (même règle que le push du serveur : conversation ouverte = pas d'alerte).
let openId = "";
// 676 — vue par personne : tous les fils de l'échange à l'écran. Vide sinon : seul `openId` compte, comme avant.
let openAlso: string[] = [];
/** 676 — la conversation « HoPetSit » (pas un identifiant de conversation). */
export const TEAM_OPEN_676 = "equipe-676";
export function setOpenThreads676(ids: string[]): void { openAlso = ids; }
export function setOpenConversation664(id: string | null | undefined): void {
  openId = String(id || "");
  openAlso = [];
  // 667 — le menu du bas s'efface pendant une conversation (components/MemberNav667).
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("hps:conversation-667", { detail: openId }));
}
export function isConversationOpen664(id: string | null | undefined): boolean {
  return !!id && (String(id) === openId || openAlso.includes(String(id))) && typeof document !== "undefined" && document.visibilityState === "visible";
}
