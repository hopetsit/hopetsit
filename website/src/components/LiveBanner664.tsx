"use client";

// 664 (LEO, 13/12/2026 — cahier de Daniel, §1 et §2) — BANNIÈRE HoPetSit DU SITE : quand un avis arrive en temps réel
// (socket `notification.new`, émis par le serveur avec le push), une petite carte descend en haut de la page : la patte,
// un titre court, UNE ligne utile ; un appui ouvre le dossier ou la conversation. Avec le son choisi dans les
// préférences, joué une seule fois.
//   • Sur toutes les pages, pour une personne connectée (monté une fois dans RootShell).
//   • Une seule par événement : jamais deux fois le même avis (reconnexion), jamais dans deux onglets, et deux avis sur
//     le même dossier à quelques secondes d'écart (« Paiement confirmé » + « chat débloqué ») = une bannière, un son.
//   • Rien si je suis en train de lire cette conversation, ni si la catégorie est coupée dans mes réglages.
// Le site n'a ni service worker ni push : navigateur fermé, rien n'arrive ici (constaté le 13/12, lib/notifSound664).
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { PawDisc664 } from "@/components/PawDisc664";
import { AppIcon } from "@/components/AppIcon";
import { trackSiteEvent } from "@/components/SiteAnalytics";
import { getStoredUser, markNotificationRead } from "@/lib/api";
import { useT } from "@/lib/i18n/LanguageProvider";
import { h664 } from "@/lib/i18n/hub664";
import { cleanNotifText664, notifCategory664, notifRoute664, notifSubject664 } from "@/lib/notifRoute664";
import { armSoundUnlock664, cachedPrefs664, categoryOn664, claimEvent664, loadPrefs664, playSound664 } from "@/lib/notifSound664";
import { isConversationOpen664, TEAM_OPEN_676 } from "@/lib/openConversation664";
import { getSocket, onSocketConnected } from "@/lib/socket";
import { useAuth } from "@/lib/useAuth";
import { useSocketEvent } from "@/lib/useSocket";

type Live = { id: string; type: string; title: string; body: string; data: Record<string, unknown>; subject: string; at: number };
const SHOW_MS = 7000;
/** Deux avis sur le même dossier dans ce délai : la bannière se met à jour, sans second son. */
const SAME_MS = 6000;
/** Avis qui ne font qu'accompagner un autre (« Paiement reçu — chat débloqué ») : ils ne remplacent jamais le premier. */
const SECONDARY = ["booking_paid_chat_unlocked", "chat_auto_welcome"];

export default function LiveBanner664() {
  const { lang } = useT();
  const router = useRouter();
  const { user } = useAuth();
  const authKey = user ? `${user.role}:${user.id}` : "";
  const [live, setLive] = useState<Live | null>(null);
  const [paused, setPaused] = useState(false);
  const last = useRef<Live | null>(null);
  const role = user?.role || "owner";

  // Réglages du compte + déblocage du son au premier geste. Relus au retour sur l'onglet (ils ont pu changer dans l'app).
  useEffect(() => {
    setLive(null);
    last.current = null;
    if (!authKey) return;
    const disarm = armSoundUnlock664();
    let readAt = 0;
    const read = () => { if (Date.now() - readAt < 30_000) return; readAt = Date.now(); void loadPrefs664().catch(() => { /* dernier réglage connu */ }); };
    // Présence honnête : un onglet en arrière-plan ne fait pas croire que la personne est là (sinon le serveur retient
    // ses e-mails de message). Même règle que la page /chat.
    const presence = () => getSocket()?.emit("presence:state", { foreground: document.visibilityState === "visible" });
    const onVis = () => { presence(); if (document.visibilityState === "visible") read(); };
    read();
    const off = onSocketConnected(presence);
    const online = () => { getSocket(); };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("online", online);
    return () => { disarm(); off(); document.removeEventListener("visibilitychange", onVis); window.removeEventListener("online", online); };
  }, [authKey]);

  const onNew = useCallback(async (raw: unknown) => {
    const p = (raw || {}) as { id?: string; _id?: string; type?: string; title?: string; body?: string; data?: Record<string, unknown>; createdAt?: string };
    const me = getStoredUser();
    if (!me) return;
    const type = String(p.type || "");
    const data = p.data && typeof p.data === "object" ? p.data : {};
    const title = cleanNotifText664(p.title);
    if (!title) return;
    if (!categoryOn664(notifCategory664(type))) return;
    if (type.toLowerCase() === "new_message" && isConversationOpen664(String(data.conversationId || ""))) return;
    if (type.toLowerCase() === "admin_private_2712" && String(data.teamChat || "") === "1" && isConversationOpen664(TEAM_OPEN_676)) return; // 676 — je lis déjà ce fil
    const id = String(p.id || p._id || "");
    const next: Live = { id, type, title, body: cleanNotifText664(p.body), data, subject: notifSubject664({ type, data }), at: Date.now() };
    const prev = last.current;
    const near = !!prev && !!next.subject && prev.subject === next.subject && next.at - prev.at < SAME_MS;
    if (near && SECONDARY.includes(type.toLowerCase())) return;
    if (!near) last.current = next; // réservé tout de suite : deux avis quasi simultanés ne sonnent pas deux fois
    // Deux onglets : celui qu'on regarde a la priorité, l'autre attend un instant.
    if (document.visibilityState !== "visible") await new Promise((r) => setTimeout(r, 500));
    // ZOE 664 — message de chat : le serveur réutilise le même avis (même id, même date) tant que la conversation n'est
    // pas lue ; c'est l'id du MESSAGE qui distingue le 2e du 1er (sinon : ni bannière ni son à partir du 2e message).
    const mine = await claimEvent664(`${id || `${type}|${next.subject}`}|${p.createdAt || ""}|${data.messageId || ""}`);
    if (!mine) return;
    last.current = { ...next, at: near && prev ? prev.at : next.at };
    setLive(next);
    trackSiteEvent("cta_click", { label: "banniere_vue_664" });
    if (!near) void playSound664((cachedPrefs664() || { sound: "default" as const }).sound);
  }, []);
  useSocketEvent<unknown>("notification.new", (p) => { void onNew(p); }, authKey);

  // 7 s à l'écran, sans compter le temps où l'onglet est caché ni celui où la souris est dessus.
  useEffect(() => {
    if (!live || paused) return;
    let left = SHOW_MS;
    const iv = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      left -= 250;
      if (left <= 0) setLive(null);
    }, 250);
    return () => window.clearInterval(iv);
  }, [live, paused]);

  if (!user || !live) return null;
  const open = () => {
    const to = notifRoute664(live, role);
    if (live.id) void markNotificationRead(live.id).catch(() => { /* la liste le relira */ });
    trackSiteEvent("cta_click", { label: "banniere_ouverte_664" });
    setLive(null);
    router.push(to || "/dashboard");
    // 676 — déjà sur Messages : la page ne se recharge pas, elle ouvre le lien elle-même (avant : l'appui ne faisait rien).
    if (to?.startsWith("/chat?")) window.dispatchEvent(new CustomEvent("hps:chat-lien-676", { detail: to }));
  };
  const line = role === "walker" ? "#A9ECC6" : role === "sitter" ? "#CCDCFF" : "#FFD7BE";
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[62px] z-[1700] flex justify-center px-3 min-[1240px]:top-[74px] lg:justify-end lg:px-6" role="status" aria-live="polite">
      <div key={`${live.id}|${live.at}`} className="hps-banner-664 pointer-events-auto flex w-full max-w-[420px] items-center rounded-[20px] bg-white" data-live-banner-664={live.type}
        style={{ boxShadow: `0 0 0 1.5px ${line}, 0 18px 40px -16px rgba(64,16,3,.5)` }}
        onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
        <button type="button" onClick={open} className="flex min-h-[64px] min-w-0 flex-1 items-center gap-3 py-2.5 pl-3 pr-1 text-left">
          <PawDisc664 role={role} size={42} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15.5px] font-extrabold leading-snug text-[#210702]">{live.title}</span>
            {live.body && <span className="block truncate text-[14px] font-semibold leading-snug text-[#5F2D1B]">{live.body}</span>}
          </span>
        </button>
        <button type="button" onClick={() => setLive(null)} aria-label={h664(lang, "n_close")} className="grid h-12 w-11 shrink-0 place-items-center rounded-[20px]">
          <AppIcon name="close" size={16} color="#5F2D1B" />
        </button>
      </div>
    </div>
  );
}
