// 663 (LEO, 12/12/2026 — lot ACCUEIL de PAM repris sur le site, carte validée par Daniel le 12/12) — « N gardiens
// t'ont écrit » : les PERSONNES qui m'ont écrit et que je n'ai pas lues (GET /home663/unread, route de PAM :
// backend/src/routes/homeUnread663.js — les messages automatiques ne comptent pas, une personne = une ligne).
// Reprise fidèle de l'app (frontend/lib/utils/home_priority663.dart : parseUnreadWriters663, unreadFor663,
// unreadCardText663) ; mêmes mots (lib/i18n/app663.ts, recopié de l'app). Fonctions PURES, testées :
// scripts/test-unread663.mjs.

export type UnreadWriter663 = {
  conversationId: string;
  otherId: string;
  /** Le profil de la personne qui m'a écrit. */
  otherRole: "sitter" | "walker" | "owner";
  /** owner = un gardien ou un promeneur m'a écrit ; provider = un propriétaire m'a écrit. */
  mySide: "owner" | "provider";
  name: string;
  avatar: string;
  unread: number;
  lastAt: string | null;
};

/** Réponse du serveur → personnes non lues. Entrée illisible ignorée ; coupe-circuit (`on: false`), réponse vide ou
 *  inattendue → liste vide (la carte reste absente). */
export function parseUnreadWriters663(res: unknown): UnreadWriter663[] {
  const r = res && typeof res === "object" ? (res as { on?: unknown; items?: unknown }) : null;
  if (!r || r.on === false || !Array.isArray(r.items)) return [];
  const out: UnreadWriter663[] = [];
  for (const e of r.items) {
    if (!e || typeof e !== "object") continue;
    const j = e as Record<string, unknown>;
    const conv = String(j.conversationId ?? "").trim();
    const role = String(j.otherRole ?? "").trim().toLowerCase();
    const side = String(j.mySide ?? "").trim().toLowerCase();
    if (!conv) continue;
    if (role !== "sitter" && role !== "walker" && role !== "owner") continue;
    if (side !== "owner" && side !== "provider") continue;
    const n = Math.floor(Number(j.unread));
    const avatar = String(j.avatar ?? "").trim();
    const at = String(j.lastAt ?? "").trim();
    out.push({
      conversationId: conv,
      otherId: String(j.otherId ?? "").trim(),
      otherRole: role,
      mySide: side,
      name: String(j.name ?? "").trim(),
      avatar: /^https?:\/\//i.test(avatar) ? avatar : "",
      unread: Number.isFinite(n) && n >= 1 ? n : 1,
      lastAt: at && Number.isFinite(new Date(at).getTime()) ? at : null,
    });
  }
  return out;
}

/** Les personnes à compter pour le profil affiché : propriétaire → les gardiens et promeneurs qui m'ont écrit ;
 *  gardien / promeneur → les propriétaires qui m'ont écrit. */
export function unreadFor663(all: UnreadWriter663[], role: string): UnreadWriter663[] {
  const owner = role !== "sitter" && role !== "walker";
  return all.filter((w) => (owner ? w.mySide === "owner" : w.mySide === "provider"));
}

/** Prénom seul (« Paul D. » → « Paul »). */
export function firstName663(name: string): string {
  const t = String(name || "").trim();
  return t ? t.split(/\s+/)[0] : "";
}

/**
 * Texte de la carte : titre, sous-titre, bouton.
 *   · 1 personne : « Paul t'a écrit » (prénom), sinon « Un gardien t'a écrit » ; dessous « Gardien · 2 messages non lus » ;
 *   · plusieurs : « 2 gardiens… », « 2 promeneurs… », « 3 gardiens et promeneurs… », « 2 propriétaires… » ;
 *     dessous les prénoms (3 au plus, puis « … »).
 * `tr` lit un mot de l'app (clé `acc663_*`), `roleWord` donne « Gardien » / « Promeneur » / « Propriétaire ».
 */
export function unreadCardText663(
  list: UnreadWriter663[],
  o: { tr: (key: string, vars?: Record<string, string | number>) => string; roleWord: (role: UnreadWriter663["otherRole"]) => string },
): { title: string; sub: string; cta: string } {
  if (!list.length) return { title: "", sub: "", cta: "" };
  const unreadText = (n: number) => (n <= 1 ? o.tr("acc663_unread_one") : o.tr("acc663_unread_n", { n }));
  if (list.length === 1) {
    const w = list[0];
    const first = firstName663(w.name);
    const title = first
      ? o.tr("acc663_msg_one", { name: first })
      : o.tr(w.otherRole === "walker" ? "acc663_msg_one_walker" : w.otherRole === "owner" ? "acc663_msg_one_owner" : "acc663_msg_one_sitter");
    return { title, sub: `${o.roleWord(w.otherRole)} · ${unreadText(w.unread)}`, cta: o.tr("acc663_msg_cta_one") };
  }
  const n = list.length;
  const sitters = list.some((w) => w.otherRole === "sitter");
  const walkers = list.some((w) => w.otherRole === "walker");
  const owners = list.some((w) => w.otherRole === "owner");
  const key = owners && !sitters && !walkers ? "acc663_msg_n_owners" : sitters && walkers ? "acc663_msg_n_mixed" : walkers ? "acc663_msg_n_walkers" : "acc663_msg_n_sitters";
  const names = list.map((w) => firstName663(w.name)).filter(Boolean);
  const sub = !names.length ? "" : names.length > 3 ? `${names.slice(0, 3).join(", ")}…` : names.join(", ");
  return { title: o.tr(key, { n }), sub, cta: o.tr("acc663_msg_cta_n") };
}

/** Où mène la carte : la conversation s'il n'y a qu'une personne, sinon la liste des messages. */
export function unreadHref663(list: UnreadWriter663[]): string {
  return list.length === 1 && list[0].conversationId ? `/chat?c=${encodeURIComponent(list[0].conversationId)}` : "/chat";
}
