"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n/LanguageProvider";
import { AppIcon, type AppIconName } from "@/components/AppIcon";
import { PawDisc664 } from "@/components/PawDisc664";
import { cleanNotifText664, notifRoute664 } from "@/lib/notifRoute664";
import { useSocketEvent } from "@/lib/useSocket";
import {
  AppNotification,
  clearAllNotifications,
  deleteNotification,
  getMyNotifications,
  getStoredUser,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/api";

/**
 * v409 — Daniel : « sous le titre de mon compte web, rajouter le bandeau de
 * notifications comme sur l'app (demandes reçues, acceptations, paiements) ».
 * Réutilise l'API mobile GET /notifications/my — donc 100% synchronisé avec
 * l'app (même flux Notification côté backend). Se rafraîchit en temps réel via
 * les events socket déjà émis (booking:paid / accepted, application:new,
 * notification.new).
 */
// 664 (13/12) — où mène un avis : lib/notifRoute664 (la MÊME règle que la bannière en direct : le dossier, la
// conversation, la page concernée). La patte HoPetSit en tête de chaque ligne, comme dans la bannière.

// 24/09/2026 — LOT B : icônes maison (AppIcon) à la place des emojis (norme
// NORME_DESIGN.md : zéro emoji dans l'interface), un sens par icône.
function iconForType(type: string): AppIconName {
  const t = (type || "").toLowerCase();
  if (t.includes("paid") || t.includes("payment") || t.includes("payout")) return "wallet";
  if (t.includes("accept")) return "check";
  if (t.includes("refus") || t.includes("declin") || t.includes("reject")) return "lock";
  if (t.includes("tracking") || t.includes("follow")) return "pin";
  if (t.includes("message") || t.includes("chat")) return "chat";
  if (t.includes("pricing") || t.includes("service_changed") || t.includes("dates_required")) return "wallet";
  if (t.includes("application") || t.includes("request") || t.includes("friend")) return "friends";
  if (t.includes("review") || t.includes("rating")) return "star";
  return "bell";
}

export default function NotificationBanner() {
  const { t, lang } = useT();
  const router = useRouter();
  const role = getStoredUser()?.role || "owner";
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loaded, setLoaded] = useState(false);
  // v411 — Daniel : "le bandeau en liste déroulée gêne". On le replie en une
  // BARRE COMPACTE (🔔 + compteur) ; le clic ouvre un panneau défilant. Fermé
  // par défaut → plus de longue liste sous le titre.
  const [open, setOpen] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const list = await getMyNotifications(20);
      setItems(list);
    } catch {
      /* silencieux : le bandeau n'est pas critique */
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Temps réel : on rafraîchit quand un event pertinent arrive (le backend a
  // déjà créé la Notification correspondante via sendNotification).
  useSocketEvent("notification.new", () => refresh());
  useSocketEvent("booking:paid", () => refresh());
  useSocketEvent("booking:accepted", () => refresh());
  useSocketEvent("application:new", () => refresh());

  // v566 — Daniel : « quand je mets une notification en lu sur un appareil, les
  // autres doivent se synchroniser ». Le serveur émet, après chaque changement fait
  // sur l'iPhone, l'Android ou un autre onglet :
  //   notification.read    { ids: [...] | all: true, unreadCount }
  //   notification.removed { ids: [...] | all: true, unreadCount }
  // On reflète l'état sans recharger ; l'état serveur reste la référence (refresh au
  // retour sur l'onglet, ci-dessous).
  useSocketEvent("notification.read", (payload: unknown) => {
    const p = (payload || {}) as { ids?: unknown; all?: boolean };
    const ids = new Set(Array.isArray(p.ids) ? p.ids.map(String) : []);
    const now = new Date().toISOString();
    setItems((prev) =>
      prev.map((x) => (!x.readAt && (p.all === true || ids.has(x.id)) ? { ...x, readAt: now } : x)),
    );
  });
  useSocketEvent("notification.removed", (payload: unknown) => {
    const p = (payload || {}) as { ids?: unknown; all?: boolean };
    const ids = new Set(Array.isArray(p.ids) ? p.ids.map(String) : []);
    setItems((prev) => (p.all === true ? [] : prev.filter((x) => !ids.has(x.id))));
  });
  // Onglet resté en arrière-plan (socket coupé par le navigateur) → on reprend
  // l'état serveur dès qu'il redevient visible.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [refresh]);

  const unread = items.filter((n) => !n.readAt);

  async function onItemClick(n: AppNotification) {
    // Marque lu (optimiste) puis route vers le bon onglet/action.
    if (!n.readAt) {
      setItems((prev) =>
        prev.map((x) =>
          x.id === n.id ? { ...x, readAt: new Date().toISOString() } : x,
        ),
      );
      markNotificationRead(n.id).catch(() => {});
    }
    const route = notifRoute664(n, getStoredUser()?.role || "");
    if (route) router.push(route);
  }

  async function onMarkAll() {
    setItems((prev) => prev.map((x) => ({ ...x, readAt: x.readAt ?? new Date().toISOString() })));
    try {
      await markAllNotificationsRead();
    } catch {
      /* best-effort */
    }
  }

  // v409 — effacer une notif (× sur l'item).
  async function onDelete(id: string) {
    setItems((prev) => prev.filter((x) => x.id !== id));
    try {
      await deleteNotification(id);
    } catch {
      /* best-effort */
    }
  }

  // v409 — tout effacer. v411 : on resynchronise avec le serveur après coup
  // pour éviter qu'un refetch concurrent (socket) ne les fasse réapparaître.
  async function onClearAll() {
    setItems([]);
    try {
      await clearAllNotifications();
      await refresh();
    } catch {
      /* best-effort */
    }
  }

  // N'affiche rien tant que pas chargé OU si zéro notif.
  if (!loaded || items.length === 0) return null;

  return (
    <section className="mt-6 overflow-hidden rounded-2xl border border-line bg-white shadow-card">
      {/* Barre compacte (repliée par défaut) — clic pour ouvrir le panneau. */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between px-4 py-3 text-left transition hover:bg-bg-soft"
      >
        <span className="flex items-center gap-2 font-display text-base font-extrabold text-ink">
          <AppIcon name="bell" size={18} color="#C92A12" />
          {t("notif_banner_title")}
          {unread.length > 0 && (
            <span className="rounded-full bg-owner px-2 py-0.5 text-xs font-bold text-white">
              {unread.length}
            </span>
          )}
        </span>
        <span className="flex items-center gap-2 text-ink-muted">
          <span className="text-xs">{items.length}</span>
          <svg
            className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`}
            viewBox="0 0 20 20"
            fill="currentColor"
            aria-hidden="true"
          >
            <path
              fillRule="evenodd"
              d="M5.23 7.21a.75.75 0 011.06.02L10 11.17l3.71-3.94a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
              clipRule="evenodd"
            />
          </svg>
        </span>
      </button>

      {/* Panneau défilant, uniquement quand ouvert. */}
      {open && (
        <div className="border-t border-line px-4 pb-4 pt-3">
          <div className="mb-2 flex justify-end gap-3">
            {unread.length > 0 && (
              <button
                type="button"
                onClick={onMarkAll}
                className="text-xs font-semibold text-owner hover:underline"
              >
                {t("notif_mark_all_read")}
              </button>
            )}
            <button
              type="button"
              onClick={onClearAll}
              className="text-xs font-semibold text-ink-muted hover:underline"
            >
              {t("notif_clear_all")}
            </button>
          </div>
          <ul className="flex max-h-[22rem] flex-col gap-2 overflow-y-auto pr-1">
            {items.map((n) => (
              <li key={n.id} className="relative">
                <button
                  type="button"
                  onClick={() => onItemClick(n)}
                  className={`flex w-full items-start gap-3 rounded-xl border py-2.5 pl-3 pr-9 text-left transition hover:bg-bg-soft ${
                    n.readAt
                      ? "border-transparent bg-bg-soft/40"
                      : "border-owner/20 bg-owner-light/30"
                  }`}
                >
                  <span className="mt-0.5 shrink-0 pb-1 pr-1"><PawDisc664 role={role} size={36} icon={iconForType(n.type)} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate font-semibold text-ink">{cleanNotifText664(n.title) || n.title}</span>
                      {!n.readAt && (
                        <span className="h-2 w-2 shrink-0 rounded-full bg-owner" aria-hidden />
                      )}
                    </span>
                    {n.body && (
                      <span className="mt-0.5 block text-sm text-ink-muted line-clamp-2">
                        {cleanNotifText664(n.body) || n.body}
                      </span>
                    )}
                    <span className="mt-0.5 block text-xs text-ink-soft">
                      {new Date(n.createdAt).toLocaleString(lang, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  aria-label={t("notif_clear_all")}
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(n.id);
                  }}
                  className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full text-ink-muted transition hover:bg-tint-strong hover:text-ink"
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
