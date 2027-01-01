// 676 (LEO, 01/01/2027) — la conversation « HoPetSit » (contrat_equipe.md) : les règles, pures et testées (scripts/test-conv676.mjs).
type Msg = { id: string; from: "team" | "user"; text: string; createdAt: string };
type Team = { canWrite: boolean; hasMessages: boolean; unread: number; lastFrom: string; lastText: string; lastAt: string; messages: Msg[] };

/** Ce que montre la liste des messages : la ligne épinglée, l'entrée discrète, ou RIEN (éteint, ou rien à lire ni à écrire). */
export const teamEntry676 = (t: Pick<Team, "hasMessages" | "canWrite"> | null): "row" | "start" | "none" => (!t ? "none" : t.hasMessages ? "row" : t.canWrite ? "start" : "none");

const at = (m: Msg) => Date.parse(m.createdAt) || 0;
/** Messages réunis, sans doublon, du plus ancien au plus récent. */
export function joinTeam676(a: Msg[], b: Msg[]): Msg[] {
  const seen = new Map<string, Msg>();
  for (const m of [...a, ...b]) if (m?.id) seen.set(m.id, m);
  return [...seen.values()].sort((x, y) => at(x) - at(y));
}
/** Un message de plus (direct, ou le mien qui vient de partir). */
export function addTeam676<T extends Team>(t: T, m: Msg, o: { unread?: number; canWrite?: boolean } = {}): T {
  const messages = joinTeam676(t.messages, [m]);
  const newer = !t.lastAt || at(m) >= Date.parse(t.lastAt);
  return {
    ...t, messages, hasMessages: true, unread: typeof o.unread === "number" ? Math.max(0, o.unread) : t.unread, canWrite: typeof o.canWrite === "boolean" ? o.canWrite : t.canWrite,
    ...(newer ? { lastFrom: m.from, lastText: m.text.replace(/\s+/g, " ").slice(0, 200), lastAt: m.createdAt } : {}),
  };
}
/** Refus du serveur → la phrase à écrire ; '' = le fil se ferme ou le champ disparaît, rien à dire. */
export const teamErrKey676 = (code: string): string => (code === "TEAM_CHAT_LIMIT" ? "team676_limit" : code === "TEAM_CHAT_TOO_LONG" ? "team676_too_long" : code === "TEAM_CHAT_OFF" || code === "TEAM_CHAT_CANNOT_WRITE" || code === "TEAM_CHAT_EMPTY" ? "" : "team676_error");
/** Clé d'envoi : 8 à 80 lettres, chiffres, « - » ou « _ ». */
export function teamKey676(): string {
  try { return crypto.randomUUID(); } catch { return `w${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`; }
}
