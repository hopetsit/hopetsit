"use client";

// 18/12/2026 (NAV, refonte 668) — la cloche de l'en-tête (connecté seulement, chargée à part : un visiteur ne télécharge
// ni ce fichier ni le temps réel).
// Compteur = le VRAI nombre du serveur : GET /notifications/my/unread-count → `unreadCount` (profil actif, la même liste
// que celle affichée dans le panneau). Pas de nombre valide → pas de pastille (jamais un chiffre deviné).
// Temps réel : notification.new (on relit), notification.read / notification.removed (le serveur envoie unreadCount),
// et relecture au retour sur l'onglet. Panneau : les 20 dernières (GET /notifications/my), un clic = lu + la page
// concernée (notifRoute664, la même règle que la bannière en direct et le tableau de bord).
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AppIcon, type AppIconName } from "@/components/AppIcon";
import {
  API_BASE, getMyNotifications, getStoredToken, markAllNotificationsRead, markNotificationRead,
  type AppNotification, type AuthUser,
} from "@/lib/api";
import { useSocketEvent } from "@/lib/useSocket";
import { cleanNotifText664, notifRoute664 } from "@/lib/notifRoute664";
import { whenText663 } from "@/lib/clock663";
import { useT } from "@/lib/i18n/LanguageProvider";
import { n668, n668n } from "@/lib/i18n/nav668";
import { Dropdown668 } from "./Disclosure668";
import { Count668, POP_668 } from "./Parts668";
import { ROLE_COLOR_668 } from "./model668";

/** Nombre de non-lues du profil actif, lu sur le serveur ; null si le serveur ne donne pas de nombre. */
async function readUnread668(): Promise<number | null> {
  const token = getStoredToken();
  if (!token) return null;
  try {
    const r = await fetch(`${API_BASE}/notifications/my/unread-count`, {
      headers: { Accept: "application/json", Authorization: `Bearer ${token}`, "X-App-Version": "web" },
    });
    if (!r.ok) return null;
    const j = (await r.json()) as { unreadCount?: unknown };
    const n = typeof j?.unreadCount === "number" ? j.unreadCount : NaN;
    return Number.isFinite(n) && n >= 0 ? Math.floor(n) : null;
  } catch {
    return null;
  }
}

function iconFor(type: string): AppIconName {
  const t = (type || "").toLowerCase();
  if (t.includes("paid") || t.includes("payment") || t.includes("payout") || t.includes("wallet")) return "wallet";
  if (t.includes("message") || t.includes("chat")) return "chat";
  if (t.includes("friend")) return "friends";
  if (t.includes("review") || t.includes("rating")) return "star";
  if (t.includes("booking") || t.includes("handover")) return "calendar";
  if (t.includes("application") || t.includes("request")) return "megaphone";
  return "bell";
}

export default function Bell668({ user }: { user: AuthUser }) {
  const { lang } = useT();
  const router = useRouter();
  const [count, setCount] = useState<number | null>(null);
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "error" | "ready">("idle");
  const readAt = useRef(0);
  const authKey = `${user.role}:${user.id}`;

  const refreshCount = useCallback(async () => {
    readAt.current = Date.now();
    setCount(await readUnread668());
  }, []);

  const loadList = useCallback(async () => {
    setState("loading");
    try {
      setItems(await getMyNotifications(20));
      setState("ready");
    } catch {
      setState("error");
    }
  }, []);

  // Profil changé (autre compte, autre rôle) : on repart de zéro.
  useEffect(() => {
    setCount(null);
    setItems(null);
    setState("idle");
    void refreshCount();
    const onVis = () => { if (document.visibilityState === "visible" && Date.now() - readAt.current > 20_000) void refreshCount(); };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("focus", onVis);
    return () => { document.removeEventListener("visibilitychange", onVis); window.removeEventListener("focus", onVis); };
  }, [authKey, refreshCount]);

  useSocketEvent<unknown>("notification.new", () => { void refreshCount(); if (state === "ready") void loadList(); }, authKey);
  const fromServer = (p: unknown) => {
    const n = (p as { unreadCount?: unknown } | null)?.unreadCount;
    if (typeof n === "number" && Number.isFinite(n) && n >= 0) setCount(Math.floor(n));
    else void refreshCount();
  };
  useSocketEvent<unknown>("notification.read", fromServer, authKey);
  useSocketEvent<unknown>("notification.removed", fromServer, authKey);

  async function onPick(n: AppNotification, close: () => void) {
    if (!n.readAt) {
      setItems((prev) => (prev || []).map((x) => (x.id === n.id ? { ...x, readAt: new Date().toISOString() } : x)));
      setCount((c) => (c === null ? c : Math.max(0, c - 1)));
      void markNotificationRead(n.id).catch(() => {}).finally(() => { void refreshCount(); });
    }
    close();
    const route = notifRoute664(n, user.role);
    if (route) router.push(route);
  }

  async function onMarkAll() {
    setItems((prev) => (prev || []).map((x) => ({ ...x, readAt: x.readAt ?? new Date().toISOString() })));
    setCount((c) => (c === null ? c : 0));
    try { await markAllNotificationsRead(); } catch { /* le compteur du serveur fera foi */ }
    void refreshCount();
  }

  const unreadLabel = count && count > 0 ? n668n(lang, "x.unread", count) : "";
  const anyUnread = (items || []).some((x) => !x.readAt);
  const accent = ROLE_COLOR_668[user.role];

  return (
    <Dropdown668
      id="nav668-bell"
      testId="bell"
      wrapClass="relative max-md:static"
      align="right"
      ariaLabel={unreadLabel ? `${n668(lang, "nav.notifications")} — ${unreadLabel}` : n668(lang, "nav.notifications")}
      triggerClass={(open) =>
        `relative grid h-11 w-11 place-items-center rounded-full transition motion-reduce:transition-none ${open ? "bg-[#ffeadc]" : "hover:bg-[#fff1e6]"}`
      }
      trigger={() => (
        <>
          <AppIcon name="bell" size={24} color="#2b1712" />
          {count !== null && count > 0 && (
            <span className="absolute -right-0.5 -top-0.5" data-nav668-count={count}>
              <Count668 n={count} className="ring-2 ring-white" />
            </span>
          )}
        </>
      )}
      panelClass={`${POP_668} w-[340px] max-md:left-2 max-md:right-2 max-md:w-auto`}
    >
      {(close, open) => (
        <BellPanel open={open} state={state} items={items} load={loadList} lang={lang} accent={accent} anyUnread={anyUnread}
          onPick={(n) => void onPick(n, close)} onMarkAll={() => void onMarkAll()} />
      )}
    </Dropdown668>
  );
}

function BellPanel({ open, state, items, load, lang, accent, anyUnread, onPick, onMarkAll }: {
  open: boolean; state: "idle" | "loading" | "error" | "ready"; items: AppNotification[] | null; load: () => Promise<void>;
  lang: Parameters<typeof n668>[0]; accent: string; anyUnread: boolean; onPick: (n: AppNotification) => void; onMarkAll: () => void;
}) {
  const { t } = useT();
  // La liste n'est demandée qu'à la première ouverture (puis relue à chaque ouverture).
  useEffect(() => { if (open) void load(); }, [open, load]);
  return (
    <div className="flex flex-col" data-nav668="bell-panel">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 px-2 pb-1.5 pt-1">
        <p className="font-display text-[16px] font-bold text-[#2b1712]">{n668(lang, "nav.notifications")}</p>
        {anyUnread && (
          <button type="button" onClick={onMarkAll} className="min-h-[36px] rounded-full px-2.5 text-[13px] font-extrabold text-[#a82e06] hover:bg-[#fff1e6]">
            {t("notif_mark_all_read")}
          </button>
        )}
      </div>
      {(state === "loading" || state === "idle") && !items && (
        <p role="status" className="px-3 py-6 text-center text-[14px] font-semibold text-[#704136]">{n668(lang, "common.loading")}</p>
      )}
      {state === "error" && !items && (
        <div role="alert" className="flex flex-col items-center gap-2 px-3 py-5 text-center">
          <p className="text-[14px] font-bold text-[#a82e06]">{n668(lang, "error.load")}</p>
          <button type="button" onClick={() => void load()} className="min-h-[44px] rounded-full bg-[#c33110] px-5 text-[14px] font-extrabold text-white">{n668(lang, "common.retry")}</button>
        </div>
      )}
      {items && items.length === 0 && (
        <p className="px-3 py-6 text-center text-[14px] font-semibold text-[#704136]">{n668(lang, "x.bellEmpty")}</p>
      )}
      {items && items.length > 0 && (
        <ul className="flex max-h-[min(60vh,420px)] flex-col gap-1 overflow-y-auto overscroll-contain pr-0.5">
          {items.map((n) => {
            const title = cleanNotifText664(n.title) || n.title;
            const body = cleanNotifText664(n.body) || n.body;
            return (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => onPick(n)}
                  data-nav668-notif={n.readAt ? "read" : "unread"}
                  className={`flex w-full items-start gap-3 rounded-[16px] px-2.5 py-2 text-left transition-colors hover:bg-[#fff1e6] focus-visible:bg-[#fff1e6] motion-reduce:transition-none ${n.readAt ? "" : "bg-[#fff7f0]"}`}
                >
                  <span className="mt-0.5 grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full bg-[#ffeadc]" aria-hidden="true">
                    <AppIcon name={iconFor(n.type)} size={18} color={accent} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block text-[14.5px] leading-snug text-[#2b1712] ${n.readAt ? "font-semibold" : "font-extrabold"}`}>{title}</span>
                    {body && <span className="mt-0.5 line-clamp-2 block text-[13px] font-semibold leading-snug text-[#704136]">{body}</span>}
                    <span className="mt-0.5 block text-[12px] font-bold text-[#704136]">{whenText663(new Date(n.createdAt), lang)}</span>
                  </span>
                  {!n.readAt && <span className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-[#d01e5a]" aria-hidden="true" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
