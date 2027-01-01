// 676 (LEO, 01/01/2027 — Daniel : « une seule conversation entre deux personnes, qui s'adapte selon les rôles ») — la PAIRE,
// côté site. Mêmes règles que l'app (frontend/lib/views/chat_shared/chat_pair676.dart). Contrat : build_676/contrat_conversations.md.
//   · on LIT tous les fils ensemble ; on ÉCRIT dans un vrai fil (`writeId`, dit par le serveur) ;
//   · on AGIT avec l'identifiant DU MESSAGE, jamais avec celui de la ligne ;
//   · le rôle montré est MON rôle dans ce fil, jamais le rôle connecté.
// Interrupteur du serveur éteint, ou serveur plus ancien : pas de paire (`null`), un identifiant ne vaut que lui-même, et le
// site fait EXACTEMENT comme avant. Pur, sans React : testé par scripts/test-conv676.mjs.

export type Side676 = "owner" | "provider" | "participant" | "";
export type Role676 = "owner" | "sitter" | "walker";
export type Thread676 = {
  id: string; kind: string; viewerSide: Side676; viewerRole: string; otherRole: string; otherId: string; unread: number;
  /** Anciens identifiants du fil (fils déjà fusionnés). */
  aliases: string[];
  subject: { serviceType: string; petNames: string[]; bookingId: string } | null;
  /** « Pas de numéro avant le paiement », pour CE fil. null = cette réponse ne le dit pas. */
  safeNotice: boolean | null;
};
export type Pair676 = { threads: Thread676[]; myIds: string[]; /** Le fil le plus récent. */ mainId: string; /** '' = pas encore dit. */ writeId: string };
/** Carte du haut : ce que le site en lit. `done` = réservation terminée, `offline` = le choix serait refusé. */
export type Context676 = { applicationId: string; bookingId: string; state: string; done: boolean; offline: boolean };

const str = (v: unknown) => (v == null ? "" : String(v).trim());
const obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
const list = (v: unknown) => (Array.isArray(v) ? v.map(str).filter(Boolean) : []);

/** Le serveur a-t-il accordé la vue par personne ? */
export const isPerson676 = (raw: unknown): boolean => obj(raw)?.par === "personne";

export function parseThread676(raw: unknown): Thread676 | null {
  const r = obj(raw), id = str(r?.conversationId);
  if (!r || !id) return null;
  const s = obj(r.subject);
  return {
    id, kind: str(r.kind) || "booking", viewerSide: str(r.viewerSide).toLowerCase() as Side676, viewerRole: str(r.viewerRole).toLowerCase(),
    otherRole: str(r.otherRole).toLowerCase(), otherId: str(r.otherId), unread: Math.max(0, Number(r.unreadCount) || 0), aliases: list(r.aliases),
    subject: s ? { serviceType: str(s.serviceType), petNames: list(s.petNames), bookingId: str(s.bookingId) } : null, safeNotice: typeof r.safeNotice669 === "boolean" ? r.safeNotice669 : null,
  };
}
/** Une ligne de la liste, la réponse des messages ou celle du contexte → la paire. null = pas de fils. */
export function parsePair676(raw: unknown, myIds: string[] = []): Pair676 | null {
  const r = obj(raw);
  if (!r || !Array.isArray(r.threads)) return null;
  const threads = r.threads.map(parseThread676).filter((t): t is Thread676 => !!t);
  if (!threads.length) return null;
  const p: Pair676 = { threads, myIds: Array.isArray(r.myIds) ? list(r.myIds) : myIds, mainId: "", writeId: "" };
  p.mainId = threadOf676(p, str(r.mainThreadId))?.id || threads[0].id;
  p.writeId = threadOf676(p, str(r.writeThreadId))?.id || "";
  return p;
}
export function threadOf676(p: Pair676 | null | undefined, anyId: string | null | undefined): Thread676 | null {
  const id = str(anyId);
  return (id && p?.threads.find((t) => t.id === id || t.aliases.includes(id))) || null;
}
/** Le même échange ? Sans paire : deux identifiants égaux, comme avant. */
export const same676 = (p: Pair676 | null | undefined, a: string | null | undefined, b: string | null | undefined): boolean =>
  !!a && !!b && (a === b || (!!threadOf676(p, a) && !!threadOf676(p, b)));
/** Le fil où écrire ; sans paire, la conversation elle-même. */
export const writeId676 = (p: Pair676 | null | undefined, id: string): string => (p ? p.writeId || p.mainId : id);
/** Le fil d'un message (répondre, agir) ; sans paire, la conversation elle-même. */
export const messageThread676 = (p: Pair676 | null | undefined, m: { conversationId?: string } | null | undefined, id: string): string =>
  p ? threadOf676(p, m?.conversationId)?.id || writeId676(p, id) : id;
/** Le fil dont parle l'écran : celui de la demande montrée. */
export const shown676 = (p: Pair676 | null | undefined): Thread676 | null => (p ? threadOf676(p, p.writeId || p.mainId) : null);
/** Ce message est-il de moi ? Sans paire : mon identifiant connecté, comme avant. */
export const isMine676 = (p: Pair676 | null | undefined, m: { senderId?: string; mine?: unknown }, me: string | undefined): boolean =>
  (!!m.senderId && m.senderId === me) || (!!p && (m.mine === true || (!!m.senderId && p.myIds.includes(m.senderId))));

/** Garde ce que l'un savait et que l'autre ne redit pas (sujets, fil d'écriture, anciens identifiants). `next` fait foi pour le reste. */
export function mergePair676(old: Pair676 | null | undefined, next: Pair676 | null): Pair676 | null {
  if (!next) return null;
  if (!old || !next.threads.some((t) => threadOf676(old, t.id))) return next;
  const threads = next.threads.map((t) => {
    const o = threadOf676(old, t.id);
    return o ? { ...t, aliases: [...new Set([...t.aliases, ...o.aliases])], subject: t.subject || o.subject, safeNotice: t.safeNotice ?? o.safeNotice } : t;
  });
  const p: Pair676 = { threads, myIds: next.myIds.length ? next.myIds : old.myIds, mainId: next.mainId, writeId: "" };
  p.writeId = next.writeId || threadOf676(p, old.writeId)?.id || "";
  return p;
}

// ── la liste ──
export type Row676 = { id: string; unreadCount?: number; pair676?: Pair676; /** Fil du dernier message connu (coches). */ lastThread676?: string };
export const rowHas676 = (c: Row676, id: string | null | undefined): boolean => !!id && (c.id === id || !!threadOf676(c.pair676, id));
/** Lu : tout l'échange (`id` absent), ou un seul de ses fils. Sans paire : la ligne. */
export function rowRead676<T extends Row676>(c: T, id?: string): T {
  if (!c.pair676) return { ...c, unreadCount: 0 };
  const threads = c.pair676.threads.map((t) => (!id || t.id === id || t.aliases.includes(id) ? { ...t, unread: 0 } : t));
  return { ...c, pair676: { ...c.pair676, threads }, unreadCount: threads.reduce((n, t) => n + t.unread, 0) };
}
/** Un message non lu de plus, dans SON fil. */
export function rowBump676<T extends Row676>(c: T, id: string): T {
  const n = (c.unreadCount || 0) + 1;
  if (!c.pair676) return { ...c, unreadCount: n };
  const hit = threadOf676(c.pair676, id)?.id;
  return { ...c, unreadCount: n, pair676: { ...c.pair676, threads: c.pair676.threads.map((t) => (t.id === hit ? { ...t, unread: t.unread + 1 } : t)) } };
}
/** Un fil effacé (autre appareil, app plus ancienne) : il sort de la paire. null = il ne reste rien, la ligne part. */
export function rowDrop676<T extends Row676>(c: T, id: string): T | null {
  const gone = threadOf676(c.pair676, id);
  if (!c.pair676 || !gone) return c.id === id ? null : c;
  const rest = dropThread676(c.pair676, id);
  return rest ? { ...c, id: threadOf676(rest, c.id)?.id || rest.threads[0].id, pair676: rest, unreadCount: rest.threads.reduce((n, t) => n + t.unread, 0) } : null;
}
export function dropThread676(p: Pair676, id: string): Pair676 | null {
  const gone = threadOf676(p, id);
  if (!gone) return p;
  const threads = p.threads.filter((t) => t !== gone);
  if (!threads.length) return null;
  const q: Pair676 = { ...p, threads, mainId: p.mainId === gone.id ? threads[0].id : p.mainId, writeId: p.writeId === gone.id ? "" : p.writeId };
  return q;
}

/** La conversation qui mène à cette personne : son fil exact dans une paire, sinon la ligne (comme avant). '' = aucune. */
export function conversationWith676(rows: (Row676 & { otherParty?: { id?: string }; ownerId?: string; sitterId?: string; walkerId?: string })[], otherId: string): string {
  if (!otherId) return "";
  for (const c of rows) { const t = c.pair676?.threads.find((x) => x.otherId === otherId); if (t) return t.id; }
  return rows.find((c) => [c.otherParty?.id, c.ownerId, c.sitterId, c.walkerId].includes(otherId))?.id || "";
}

// ── le contexte ──
export function parseContext676(raw: unknown): Context676 | null {
  const c = obj(obj(raw)?.context);
  if (!c) return null;
  // « Aucune action » au propriétaire qui devait choisir = demande masquée (29/12) ; quand c'est au gardien de répondre, c'est normal.
  const hidden = c.state === "application_waiting_owner" && c.viewerSide === "owner" && "nextAction" in c && !str(c.nextAction);
  return { applicationId: str(c.applicationId), bookingId: str(c.bookingId), state: str(c.state), done: c.serviceDone676 === true, offline: c.requestOffline676 === true || hidden };
}
/** Le choix de CETTE candidature serait refusé (demande masquée ou close) : aucun bouton qui choisit ou réserve. */
export const offlineChoice676 = (c: Context676 | null, applicationId: string): boolean => !!c?.offline && !!applicationId && c.applicationId === applicationId;

// ── le séparateur ──
/** La réservation change entre ces deux messages (ou c'est le premier) : on le dit. Un seul fil : jamais. */
export function needsLine676(p: Pair676 | null | undefined, before: { conversationId?: string } | null, m: { conversationId?: string }): boolean {
  if (!p || p.threads.length < 2) return false;
  const t = threadOf676(p, m.conversationId);
  return !!t && (!before || threadOf676(p, before.conversationId)?.id !== t.id);
}
const elide = (text: string, token: string, v: string, lang: string) => // « Garde d'Inès » (même règle que l'app, utils/de_nom667.dart)
  (lang.startsWith("fr") && /^[aeiouhàâäæéèêëîïôöœùûü]/i.test(v) ? text.replace(new RegExp(`\\b([Dd])e ${token.replace(/[{}]/g, "\\$&")}`, "g"), (_, d) => `${d}'${token}`) : text).split(token).join(v);
/** « Garde de Rex · tu es le gardien », et « · Prestation terminée » quand la réservation montrée est finie. */
export function lineText676(t: Thread676, lang: string, tr: (k: string) => string, ctx: Context676 | null = null): string {
  if (t.kind === "friend" || t.viewerSide === "participant") return tr("c676_friends");
  const svc = t.subject?.serviceType || "";
  const walk = svc ? /walk/i.test(svc) : t.viewerRole === "walker" || t.otherRole === "walker";
  const pets = t.subject?.petNames || [];
  const pet = pets.length < 2 ? pets[0] || "" : tr("c0812_and").replace("{a}", pets.slice(0, -1).join(", ")).replace("{b}", pets[pets.length - 1]);
  const what = pet ? elide(tr(walk ? "c676_walk" : "c676_care"), "{pet}", pet, lang) : tr(walk ? "c676_walk0" : "c676_care0");
  const done = !!ctx?.done && !!ctx.bookingId && ctx.bookingId === t.subject?.bookingId;
  return [what, tr(`c676_you_${roleOf676(t.viewerRole)}`), done ? tr("c676_done") : ""].filter(Boolean).join(" · ");
}
export const roleOf676 = (r: string): Role676 => (r === "sitter" || r === "walker" ? r : "owner");
