"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "@/components/SiteLink";
import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n/LanguageProvider";
import BackLink from "@/components/BackLink";
import { usePresence } from "@/lib/usePresence";
import {
  FamilyMember,
  FriendItem,
  FriendRequests,
  UserSearchResult,
  acceptFriendRequest,
  declineFriendRequest,
  getFriendRequests,
  getMyFamily,
  getMyFriends,
  getStoredUser,
  searchUsers,
  sendFriendRequest,
} from "@/lib/api";
import { AppIcon } from "@/components/AppIcon";
import { Hero667 } from "@/components/Kit667";

/**
 * v509 — Daniel : « sur le site web à côté de mon profil (dans mon espace)
 * rajoute les demandes et acceptation et liste des amis famille sans rebuild
 * l'app et que tout soit synchronisé ». Mêmes routes que l'app
 * (/friends, /friends/requests, /friends/search…) → synchro automatique :
 * une demande acceptée ici apparaît instantanément dans l'app (et
 * inversement), le backend envoie déjà cloche + push.
 */

function roleKey(model?: string): string {
  const m = String(model || "").toLowerCase();
  if (m === "sitter") return "friends_role_sitter";
  if (m === "walker") return "friends_role_walker";
  return "friends_role_owner";
}

// v565 (point 10) — `online` : point vert / gris en bas à droite (absent si
// la présence n'est pas connue, ex. résultats de recherche).
function Avatar({ url, name, online }: { url?: string; name?: string; online?: boolean | null }) {
  const dot =
    online === undefined || online === null ? null : (
      <span
        aria-hidden="true"
        className={`absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-white ${
          online ? "bg-emerald-500" : "bg-[#FFBF99]"
        }`}
      />
    );
  return (
    <span className="relative shrink-0">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt={name || ""}
          className="h-11 w-11 rounded-full object-cover"
        />
      ) : (
        <span className="grid h-11 w-11 place-items-center rounded-full font-display text-[17px] font-bold" style={{ background: "var(--k-tint)", color: "var(--k-deep)" }}>
          {(name || "?").trim().charAt(0).toUpperCase()}
        </span>
      )}
      {dot}
    </span>
  );
}

export default function FriendsPage() {
  const { t } = useT();
  const router = useRouter();
  // v565 (point 10) — présence réelle (`isOnline` de GET /friends + socket).
  const { resolveOnline } = usePresence();

  const [loading, setLoading] = useState(true);
  const [friends, setFriends] = useState<FriendItem[]>([]);
  const [requests, setRequests] = useState<FriendRequests>({ incoming: [], outgoing: [] });
  const [family, setFamily] = useState<FamilyMember[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  // Recherche
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<UserSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [sentIds, setSentIds] = useState<Set<string>>(new Set());

  async function refresh() {
    try {
      const [fr, req, fam] = await Promise.all([
        getMyFriends(),
        getFriendRequests(),
        getMyFamily().catch(() => ({ members: [] as FamilyMember[] })),
      ]);
      setFriends(fr.filter((f) => f.status === "accepted"));
      setRequests(req);
      setFamily(Array.isArray(fam.members) ? fam.members : []);
    } catch {
      /* silencieux */
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!getStoredUser()) {
      router.replace("/login");
      return;
    }
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Recherche avec petit debounce (min. 2 caractères, comme le backend).
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        setResults(await searchUsers(q));
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [query]);

  // Ids déjà liés (ami ou demande en cours) → pas de bouton « Ajouter ».
  const linkedIds = useMemo(() => {
    const s = new Set<string>();
    for (const f of friends) s.add(f.other?.id);
    for (const r of requests.incoming) s.add(r.other?.id);
    for (const r of requests.outgoing) s.add(r.other?.id);
    const me = getStoredUser();
    if (me?.id) s.add(me.id);
    return s;
  }, [friends, requests]);

  async function onAccept(id: string) {
    if (busyId) return;
    setBusyId(id);
    setMsg(null);
    try {
      await acceptFriendRequest(id);
      await refresh();
    } catch {
      setMsg(t("friends_error"));
    } finally {
      setBusyId(null);
    }
  }

  async function onDecline(id: string) {
    if (busyId) return;
    setBusyId(id);
    setMsg(null);
    try {
      await declineFriendRequest(id);
      await refresh();
    } catch {
      setMsg(t("friends_error"));
    } finally {
      setBusyId(null);
    }
  }

  async function onAdd(u: UserSearchResult) {
    if (busyId) return;
    setBusyId(u.id);
    setMsg(null);
    try {
      await sendFriendRequest(u.id, u.role);
      setSentIds((prev) => new Set(prev).add(u.id));
      await refresh();
    } catch {
      setMsg(t("friends_error"));
    } finally {
      setBusyId(null);
    }
  }

  const sectionCls = "mt-4 rounded-[28px] bg-white p-5";
  const rowCls =
    "flex min-h-[64px] items-center justify-between gap-3 rounded-[20px] bg-tint-soft px-4 py-2.5";
  const emptyCls = "rounded-[20px] bg-tint-soft px-4 py-5 text-center text-sm text-ink-muted";

  return (
    <div className="mx-auto max-w-2xl px-4 pb-28 pt-5 md:pb-20 md:pt-12">
      <BackLink href="/dashboard" label={t("nav_dashboard")} />
      <Hero667 className="mt-4" eyebrow="HoPetSit" title={t("friends_title")} sub={t("friends_subtitle")} rex="gps" />
      {msg && (
        <p className="mt-3 k667-alert">
          {msg}
        </p>
      )}

      {loading ? (
        <div className="py-16 text-center text-sm text-ink-muted">{t("common_loading")}</div>
      ) : (
        <>
          {/* ── Demandes reçues ─────────────────────────────────────────── */}
          <div className={sectionCls}>
            <div className="mb-3 flex items-center justify-between">
              <span className="font-display text-lg font-extrabold text-ink">
                {t("friends_req_in_title")}
              </span>
              {requests.incoming.length > 0 && (
                <span className="rounded-full bg-owner-light px-3 py-1 text-sm font-bold text-owner">
                  {requests.incoming.length}
                </span>
              )}
            </div>
            {requests.incoming.length === 0 ? (
              <div className={emptyCls}>{t("friends_req_empty")}</div>
            ) : (
              <ul className="flex flex-col gap-2">
                {requests.incoming.map((r) => (
                  <li key={r.id} className={rowCls}>
                    <Avatar url={r.other?.avatar} name={r.other?.name} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-ink">
                        {r.other?.name || r.other?.city || "—"}
                        {r.other?.isPremium && <AppIcon name="crown" size={15} color="#B06300" className="ml-1 inline-block align-[-2px]" title="Paw Premium" />}
                      </div>
                      <div className="text-xs text-ink-muted">
                        {t(roleKey(r.other?.model))}
                        {r.other?.city ? ` · ${r.other.city}` : ""}
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <button
                        type="button"
                        onClick={() => onAccept(r.id)}
                        disabled={busyId !== null}
                        className="rounded-full bg-owner px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                      >
                        {t("friends_accept")}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDecline(r.id)}
                        disabled={busyId !== null}
                        className="rounded-full border border-line-strong px-4 py-1.5 text-xs font-semibold text-ink-muted hover:bg-tint disabled:opacity-60"
                      >
                        {t("friends_decline")}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* ── Demandes envoyées ───────────────────────────────────────── */}
          {requests.outgoing.length > 0 && (
            <div className={sectionCls}>
              <div className="mb-3 font-display text-lg font-extrabold text-ink">
                {t("friends_req_out_title")}
              </div>
              <ul className="flex flex-col gap-2">
                {requests.outgoing.map((r) => (
                  <li key={r.id} className={rowCls}>
                    <Avatar url={r.other?.avatar} name={r.other?.name} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-ink">
                        {r.other?.name || r.other?.city || "—"}
                      </div>
                      <div className="text-xs text-ink-muted">
                        {t(roleKey(r.other?.model))} · {t("friends_pending_out")}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDecline(r.id)}
                      disabled={busyId !== null}
                      className="shrink-0 rounded-full border border-line-strong px-4 py-1.5 text-xs font-semibold text-ink-muted hover:bg-tint disabled:opacity-60"
                    >
                      {t("friends_cancel_req")}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* ── Liste d'amis ────────────────────────────────────────────── */}
          <div className={sectionCls}>
            <div className="mb-3 flex items-center justify-between">
              <span className="font-display text-lg font-extrabold text-ink">
                {t("friends_list_title")}
              </span>
              <span className="rounded-full bg-owner-light px-3 py-1 text-sm font-bold text-owner">
                {friends.length}
              </span>
            </div>
            {friends.length === 0 ? (
              <div className={emptyCls}>{t("friends_empty")}</div>
            ) : (
              <ul className="flex flex-col gap-2">
                {friends.map((f) => {
                  const online = resolveOnline(f.other?.id, f.isOnline ?? f.other?.isOnline);
                  return (
                  <li key={f.id} className={rowCls}>
                    <Avatar url={f.other?.avatar} name={f.other?.name} online={online} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-ink">
                        {f.other?.name || f.other?.city || "—"}
                        {f.other?.isPremium && <AppIcon name="crown" size={15} color="#B06300" className="ml-1 inline-block align-[-2px]" title="Paw Premium" />}
                      </div>
                      <div className="text-xs text-ink-muted">
                        {t(roleKey(f.other?.model))}
                        {f.other?.city ? ` · ${f.other.city}` : ""}
                        <span className={online ? " text-emerald-600" : ""}>
                          {" · "}
                          {online ? t("friends_online") : t("friends_offline")}
                        </span>
                      </div>
                    </div>
                    {f.theirSharePosition && (
                      <Link
                        href="/friends/live"
                        className="shrink-0 rounded-full bg-[#FC4076]/10 px-4 py-1.5 text-xs font-semibold text-[#B91D50] hover:bg-[#FC4076]/20"
                      >
                        <AppIcon name="pin" size={18} color="currentColor" />{t("friends_live_link")}
                      </Link>
                    )}
                  </li>
                  );
                })}
              </ul>
            )}
            {friends.some((f) => f.theirSharePosition) && (
              <p className="mt-3 text-xs text-ink-soft">{t("friends_live_hint")}</p>
            )}
          </div>

          {/* ── Famille (PawFamily) ─────────────────────────────────────── */}
          <div className={sectionCls}>
            <div className="mb-3 flex items-center justify-between">
              <span className="font-display text-lg font-extrabold text-ink">
                {t("family_title")}
              </span>
              <Link
                href="/family"
                className="rounded-full border border-line-strong px-4 py-1.5 text-xs font-semibold text-ink hover:bg-tint"
              >
                {t("friends_family_manage")}
              </Link>
            </div>
            {family.length === 0 ? (
              <div className={emptyCls}>{t("family_empty")}</div>
            ) : (
              <ul className="flex flex-col gap-2">
                {family.map((m) => (
                  <li key={m.id} className={rowCls}>
                    <span className="k667-tile k-follow" aria-hidden="true"><AppIcon name="heart" size={21} color="currentColor" /></span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-ink">
                        {m.name || "—"}
                      </div>
                      <div className="text-xs text-ink-muted">
                        {m.status === "pending" ? t("family_pending") : t("family_active")}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* ── Recherche / ajout ───────────────────────────────────────── */}
          <div className={sectionCls}>
            <div className="mb-3 font-display text-lg font-extrabold text-ink">
              {t("friends_search_title")}
            </div>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("friends_search_placeholder")}
              className="w-full rounded-full border border-line-strong px-4 py-2 text-sm focus:border-owner focus:outline-none focus:ring-2 focus:ring-owner/20"
            />
            {searching && (
              <div className="mt-3 text-center text-sm text-ink-muted">{t("common_loading")}</div>
            )}
            {!searching && query.trim().length >= 2 && results.length === 0 && (
              <div className={`${emptyCls} mt-3`}>{t("friends_search_empty")}</div>
            )}
            {results.length > 0 && (
              <ul className="mt-3 flex flex-col gap-2">
                {results.map((u) => {
                  const linked = linkedIds.has(u.id);
                  const sent = sentIds.has(u.id);
                  return (
                    <li key={`${u.id}-${u.role}`} className={rowCls}>
                      <Avatar url={u.avatar} name={u.name} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold text-ink">
                          {u.name || "—"}
                        </div>
                        <div className="text-xs text-ink-muted">{t(roleKey(u.role))}</div>
                      </div>
                      {sent ? (
                        <span className="shrink-0 text-xs font-semibold text-emerald-600">
                          {t("friends_request_sent")}
                        </span>
                      ) : linked ? (
                        <span className="shrink-0 text-xs font-semibold text-ink-muted">
                          {t("friends_already")}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onAdd(u)}
                          disabled={busyId !== null}
                          className="shrink-0 rounded-full bg-owner px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                        >
                          {t("friends_add")}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="mt-3 text-xs text-ink-soft">{t("friends_search_hint")}</p>
          </div>
        </>
      )}
    </div>
  );
}
