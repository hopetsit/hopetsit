"use client";

// v23.1 part 146 — Page chat : liste conversations + détail.
// MVP : 2 panneaux côte à côte sur desktop (liste à gauche, conversation
// active à droite), stack vertical sur mobile (clic ouvre la conversation).
// Temps réel via socket.io : nouveaux messages arrivent live.

import { setOpenConversation664, setOpenThreads676, TEAM_OPEN_676 } from "@/lib/openConversation664";
// 676 — une seule conversation par personne, et la conversation « HoPetSit ». Interrupteurs éteints : rien ne change.
import "@/styles/chatTete676.css";
import "@/styles/chatTete677.css";
import RoleGo676 from "@/components/RoleGo676";
import { PersonLink676 } from "@/components/PersonLink676";
import { CodeCard676 } from "@/components/SendCode676";
import { keepCode676 } from "@/lib/sendCode676";
import { TeamRow676, TeamStart676, TeamThread676, useTeamChat676 } from "@/components/TeamChat676";
import { c676 } from "@/lib/i18n/chat676";
import { dropThread676, isMine676, lineText676, mergePair676, messageThread676, needsLine676, offlineChoice676, roleOf676, rowBump676, rowDrop676, rowHas676, rowRead676, same676, shown676, threadOf676, writeId676, type Context676, type Pair676 } from "@/lib/pair676";
import { teamEntry676 } from "@/lib/teamChat676";
import { trackSiteEvent } from "@/components/SiteAnalytics";
import { c3110 } from "@/lib/i18n/cand3110";
import Link from "@/components/SiteLink";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n/LanguageProvider";
import BackLink from "@/components/BackLink";
import {
  preMeetStatus667,
  getMeetConversation667,
  ApiError,
  applicationId,
  applicationProvider,
  ApplicationItem,
  AuthRole,
  ChatDeliveredEvent,
  ChatFeatures,
  ChatMessage,
  ChatReadEvent,
  chatReceiptStatus,
  ChatReceiptStatus,
  ChatReplyTo,
  Conversation,
  deleteConversation,
  FriendItem,
  getChatFeatures,
  getConversations,
  getChatContext676,
  getConversationView676,
  getMyApplications,
  getMyFriends,
  getStoredUser,
  readPerson676,
  requestFollowByConversation,
  respondPawfollowRequest,
  sendMessage,
  sendMessageWithAttachments,
  startFriendConversation,
} from "@/lib/api";
import { useSocket, useSocketEvent } from "@/lib/useSocket";
import { getSocket, onSocketConnected } from "@/lib/socket";
import { usePresence } from "@/lib/usePresence";
import { c2610 } from "@/lib/i18n/cand2610";
import { g1011 } from "@/lib/i18n/langues1011";
// 667 — messages automatiques dans la langue de celui qui lit, heures et montants de sa langue.
import ChatHelp669 from "@/components/ChatHelp669";
import { help669 } from "@/lib/i18n/help669";
import { isSystem667, messageText667, previewText667, systemBooking667, systemSlot667 } from "@/lib/chatSystem667";
import { clockOf663 } from "@/lib/clock663";
import { errText667 } from "@/lib/err667";
import { money667, pickCurrency667 } from "@/lib/fmt667";
import { u667 } from "@/lib/i18n/us667";
import { ds667 } from "@/lib/i18n/design667";
import { date667, hourMinute667 } from "@/lib/fmt667";
import { w663 } from "@/lib/slot663";
import { acceptShift0101, mustStayDown0101, type FilSize0101 } from "@/lib/chat0101";
import { Tenu677 } from "@/components/Tenu677";
import { AppIcon } from "@/components/AppIcon";
import { Empty667, Rex667, rexOf667 } from "@/components/Kit667";
import { MeetThreadCard667, MeetThreadTop667 } from "@/components/MeetGate667";

// v565 (point 10) — identité de l'autre personne d'une conversation (chat
// ami : `otherParty`, chat réservation : l'autre rôle que le mien).
function otherUserId(c: Conversation, myRole?: string): string | undefined {
  if (c.otherParty?.id) return c.otherParty.id;
  if (myRole === "owner") return c.sitterId || c.walkerId;
  return c.ownerId;
}

// v565 (point 36/18) — résumé lisible d'un message cité (réponse).
function replyPreview(r: ChatReplyTo, t: (k: string) => string): string {
  if (r.kind === "image") return t("chat_reply_photo");
  if (r.kind === "video") return t("chat_reply_video");
  if (r.kind === "audio") return t("chat_reply_voice");
  if (r.kind === "phone_share") return t("chat_reply_phone");
  if (r.kind === "address_share") return t("chat_reply_address");
  return r.body || "…";
}

// Instantané `replyTo` construit localement depuis le message qu'on cite
// (le serveur stocke le sien ; celui-ci sert à l'aperçu dans le composeur).
function toReplySnapshot(m: ChatMessage): ChatReplyTo {
  const a = Array.isArray(m.attachments) ? m.attachments[0] : undefined;
  const rt = String(a?.resourceType || a?.type || "").toLowerCase();
  const kind: ChatReplyTo["kind"] =
    m.type === "voice" || rt === "audio"
      ? "audio"
      : m.type === "phone_share" || m.type === "address_share"
        ? m.type
        : rt === "video"
          ? "video"
          : a?.url
            ? "image"
            : "text";
  return {
    messageId: m.id,
    body: (m.body || "").slice(0, 120),
    senderRole: m.senderRole,
    senderId: m.senderId,
    kind,
  };
}

function isAudioAttachment(a: { resourceType?: string; type?: string; url: string }): boolean {
  const rt = String(a.resourceType || a.type || "").toLowerCase();
  return rt === "audio" || /\.(m4a|aac|mp3|ogg|wav|webm)(\?|$)/i.test(a.url || "");
}

// v566 — coches façon WhatsApp (667 : sur la bulle teintée, à la couleur du rôle ; bleu quand c'est lu).
function ReceiptTicks({ status, label }: { status: ChatReceiptStatus; label: string }) {
  return (
    <span title={label} aria-label={label} role="img" className={`shrink-0 text-[12px] font-bold leading-none tracking-[-0.15em] ${status === "read" ? "text-[#204FC4]" : ""}`}>
      {status === "sent" ? "✓" : "✓✓"}
    </span>
  );
}

function TrashIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-[18px] w-[18px]" aria-hidden="true">
      <polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    </svg>
  );
}

/** Photo d'une personne, sinon son initiale, avec le point « en ligne ». */
function Face667({ name, src, online, size = 52 }: { name: string; src?: string | null; online?: boolean; size?: number }) {
  const [broken, setBroken] = useState(false);
  return (
    <span className="relative shrink-0" style={{ width: size, height: size }} aria-hidden="true">
      <span className="grid h-full w-full place-items-center overflow-hidden rounded-full font-display text-[18px] font-bold" style={{ background: "var(--k-tint)", color: "var(--k-deep)" }}>
        {src && !broken
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={src} alt="" className="h-full w-full object-cover" onError={() => setBroken(true)} />
          : (name.trim()[0] || "?").toUpperCase()}
      </span>
      {online && <span className="absolute bottom-0 right-0 h-[14px] w-[14px] rounded-full bg-[#09B950]" style={{ boxShadow: "0 0 0 2.5px #FFFAF1" }} />}
    </span>
  );
}
const sameDay667 = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
/** « 4:00 PM » aujourd'hui, « Dec 15 » avant. */
function listTime667(iso: string | undefined, lang: string): string {
  const d = iso ? new Date(iso) : null;
  if (!d || !hourMinute667(d)) return "";
  return sameDay667(d, new Date()) ? clockOf663(d, lang) : date667(d, lang, { year: false });
}

// 0101 (retouche de ZOE) — fil collé en bas pendant l'ouverture : si la carte de la rencontre est le DERNIER message et que
// son bouton « Accepter la rencontre » dépasse en haut (petit téléphone), on remonte juste assez pour le montrer en entier.
function showAccept0101(box: HTMLElement) {
  const last = box.lastElementChild?.previousElementSibling; // juste avant le repère de fin du fil
  const acc = last?.querySelector<HTMLElement>("[data-meet-accepter-667]");
  if (!acc) return;
  const up = acceptShift0101(box.getBoundingClientRect().top, acc.getBoundingClientRect().top, box.clientHeight);
  if (up > 0) box.scrollTop -= up;
}

/** 676 — bloc à la couleur de MON rôle dans une réservation (mes bulles comprises). */
const roleBlock676 = (role: string) => `k-${roleOf676(role)} k676-${roleOf676(role)}`;

export default function ChatPage() {
  const { t, lang } = useT();
  // 667 — « Tous · Non lus · Amis » (planche « Messages » validée).
  const [filter, setFilter] = useState<"all" | "unread" | "friends">("all");
  // 667 — notification « Alors, cette rencontre ? » : /chat?c=…&rencontre=suite ouvre l'écran d'après rencontre.
  const [openAfter667, setOpenAfter667] = useState(false);
  useEffect(() => { try { setOpenAfter667(new URLSearchParams(window.location.search).get("rencontre") === "suite"); } catch { /* sans paramètre */ } }, []);
  const router = useRouter();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  // 1011 (ZOE) — conversation déjà placée en bas une première fois (sans animation).
  const firstScrollDone1011 = useRef<string | null>(null);
  // 0101 (BOB) — conversation en cours d'OUVERTURE, encore « collée en bas » (vide dès le premier geste de la personne), et
  // hauteurs du fil au dernier placement en bas. Voir l'effet « reste en bas » plus bas.
  const pinned0101 = useRef("");
  const placed0101 = useRef<FilSize0101 | null>(null);
  // v565 (point 36/18) — réponse à un message + drapeaux admin du chat.
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [features, setFeatures] = useState<ChatFeatures>({ media: true, voice: true, reply: true });
  const draftInputRef = useRef<HTMLInputElement>(null);
  // v565 (point 10) — présence réelle (`isOnline` de /conversations/list + socket).
  const { resolveOnline } = usePresence();
  // v23.1 part 248b — Modal "Nouvelle conversation" : Daniel veut
  // choisir un ami pour ouvrir un chat direct avec lui (au lieu d'etre
  // redirige sur /friends/live). On lazy-load les amis a l'ouverture
  // du modal pour eviter une requete inutile sur les visites /chat
  // qui ne touchent pas au bouton.
  const [showNewConvModal, setShowNewConvModal] = useState(false);
  const [friends, setFriends] = useState<FriendItem[]>([]);
  const [loadingFriends, setLoadingFriends] = useState(false);
  const [startingChatWith, setStartingChatWith] = useState<string | null>(null);
  // v569 — suppression d'une conversation : confirmation dans une boîte propre
  // (plus de window.confirm), suppression optimiste, et retrait en direct sur
  // mes autres appareils via `conversation:deleted`.
  const [deleteTarget, setDeleteTarget] = useState<Conversation | null>(null);
  const [deleting, setDeleting] = useState(false);
  // 2910 (BOB, ordre de Daniel « lancer la machine ») — propriétaire qui discute avec un CANDIDAT :
  // bandeau « Choisir <prénom> et payer » au-dessus de la conversation (même parcours que l'e-mail).
  const [myApps, setMyApps] = useState<ApplicationItem[]>([]);

  // v23.1 part 146 — assure que le socket est créé même si l'user arrive
  // directement sur /chat sans passer par /dashboard.
  useSocket();

  const user = getStoredUser();

  // 676 — la paire à l'écran (tous les fils entre moi et cette personne ; null = vue par personne absente) et sa demande.
  const [pair, setPairState] = useState<Pair676 | null>(null);
  const pairRef = useRef<Pair676 | null>(null);
  const setPair = (next: Pair676 | null) => { pairRef.current = next; setPairState(next); };
  const [ctx676, setCtx676] = useState<Context676 | null>(null);
  const [ctxReady676, setCtxReady676] = useState(false);
  // La conversation demandée en dernier : une réponse en retard n'écrit jamais dans la conversation d'une autre personne.
  const activeRef = useRef<string | null>(null);
  const inActive = (id: string | null | undefined) => same676(pair, id, activeId);
  // Mes identifiants sont les mêmes dans toutes les paires.
  const anyPair = pair?.myIds.length ? pair : conversations.find((c) => c.pair676)?.pair676 || null;
  const isMine = (m: { senderId?: string; mine?: boolean }) => isMine676(anyPair, m, user?.id);
  // 676 — la conversation « HoPetSit ».
  const [teamOpen, setTeamOpen] = useState(false);
  const teamChat = useTeamChat676(!!user, teamOpen);
  const teamShown = teamEntry676(teamChat.team);
  const teamUnread = teamShown === "row" && (teamChat.team?.unread || 0) > 0 ? 1 : 0;

  useEffect(() => {
    if (user?.role !== "owner") return;
    getMyApplications().then(setMyApps).catch(() => { /* pas de bandeau */ });
  }, [user?.role]);

  useEffect(() => {
    if (!user) {
      router.replace(`/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`);
      return;
    }
    refresh();
    // v565 — drapeaux admin (médias / vocal / réponse) chargés à l'ouverture.
    getChatFeatures().then(setFeatures).catch(() => {});
  }, [router]);

  // v569 — `silent` : rechargement de fond (une conversation masquée qui
  // revient parce que l'autre m'écrit) — surtout pas l'écran « Chargement… »
  // à la place de la page à chaque message.
  async function refresh(silent = false): Promise<Conversation[] | null> {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const list = await getConversations();
      // Tri par date du dernier message DESC.
      list.sort((a, b) => {
        const da = new Date(a.lastMessageAt || 0).getTime();
        const db = new Date(b.lastMessageAt || 0).getTime();
        return db - da;
      });
      setConversations(list);
      return list;
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        router.replace(`/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`);
        return null;
      }
      setError(errText667(e, lang));
      return null;
    } finally {
      if (!silent) setLoading(false);
    }
  }

  // v402 — deep-link depuis une annonce : /chat?c=<conversationId> ouvre
  // directement la conversation dès que la liste est chargée (le bouton
  // "Contacter" d'une annonce y redirige). window.location évite d'avoir à
  // envelopper la page dans un <Suspense> (useSearchParams).
  const openedDeepLink = useRef(false);
  useEffect(() => {
    if (openedDeepLink.current || loading || conversations.length === 0) return;
    try {
      const cid = new URLSearchParams(window.location.search).get("c");
      // 676 — par personne : un fil effacé de la liste s'ouvre quand même (le serveur vérifie que j'en fais partie).
      if (cid && (conversations.some((c) => rowHas676(c, cid)) || (conversations.some((c) => c.pair676) && /^[a-f0-9]{24}$/i.test(cid)))) {
        openedDeepLink.current = true;
        openConversation(cid);
      }
    } catch { /* ignore */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, conversations]);

  // 676 — la conversation « HoPetSit » : ligne épinglée, lien /chat?equipe=1, bannière. Éteinte : la cloche (tableau de bord).
  function openTeam676() {
    activeRef.current = null;
    setActiveId(null);
    setMessages([]);
    setPair(null);
    setTeamOpen(true);
  }
  const teamLink = useRef(false);
  useEffect(() => {
    if (teamLink.current || loading || !teamChat.ready) return;
    try { if (new URLSearchParams(window.location.search).get("equipe") !== "1") return; } catch { return; }
    teamLink.current = true;
    if (teamShown === "none") router.replace("/dashboard"); else openTeam676();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, teamChat.ready, teamShown]);
  // 676 — bannière en direct touchée alors qu'on est déjà sur Messages : la page reste, c'est elle qui ouvre.
  const onLink676 = useRef<(to: string) => void>(() => {});
  onLink676.current = (to) => {
    const q = new URLSearchParams(to.split("?")[1] || "");
    const c = q.get("c");
    if (q.get("equipe") === "1") { if (teamShown !== "none") openTeam676(); } else if (c) { void openConversation(c); void refresh(true); }
  };
  useEffect(() => {
    const on = (e: Event) => onLink676.current(String((e as CustomEvent<string>).detail || ""));
    window.addEventListener("hps:chat-lien-676", on);
    return () => window.removeEventListener("hps:chat-lien-676", on);
  }, []);

  // 676 — messages relus (même conversation seulement) ; la paire suit ce que dit le serveur.
  function applyView676(id: string, v: { messages: ChatMessage[]; pair: Pair676 | null }): boolean {
    if (activeRef.current !== id) return false;
    setMessages(v.messages);
    setPair(v.pair ? mergePair676(pairRef.current, v.pair) : null);
    return true;
  }
  const reloadMessages = async (id: string) => { applyView676(id, await getConversationView676(id)); };
  async function loadContext676(id: string) {
    const r = await getChatContext676(id);
    if (activeRef.current !== id) return;
    setCtx676(r.context);
    if (r.pair) setPair(mergePair676(pairRef.current, r.pair));
    setCtxReady676(true);
  }

  async function openConversation(id: string) {
    activeRef.current = id;
    setTeamOpen(false);
    setCtx676(null);
    setCtxReady676(false);
    setPair(conversations.find((c) => rowHas676(c, id))?.pair676 || null);
    void loadContext676(id);
    pinned0101.current = id; // 0101 — le fil reste en bas tant que rien n'est touché
    placed0101.current = null;
    setActiveId(id);
    setLoadingMessages(true);
    setMessages([]);
    setReplyTo(null);
    try {
      const v = await getConversationView676(id);
      if (!applyView676(id, v)) return;
      if (v.pair) setConversations((prev) => prev.map((c) => (rowHas676(c, id) ? rowRead676(c) : c))); // ouvrir = tout lire
      // Rejoindre la room socket pour recevoir les nouveaux messages.
      // 676 — par personne : toutes les salles d'un coup, voir l'effet « rejoindre » plus bas.
      const sock = getSocket();
      if (sock && user && !v.pair) {
        sock.emit("conversation:join", {
          conversationId: id,
          role: user.role,
          userId: user.id,
        });
        sock.emit("conversation:read", {
          conversationId: id,
          role: user.role,
          userId: user.id,
        });
      }
    } catch (e) {
      if (activeRef.current === id) setError(errText667(e, lang));
    } finally {
      if (activeRef.current === id) setLoadingMessages(false);
    }
  }

  // 664 — la conversation à l'écran ne déclenche ni bannière ni son (components/LiveBanner664).
  useEffect(() => { setOpenConversation664(activeId || (teamOpen ? TEAM_OPEN_676 : "")); return () => setOpenConversation664(""); }, [activeId, teamOpen]);
  // 676 — ni pour un autre fil de la même personne.
  const pairKey = pair ? pair.threads.map((x) => x.id).sort().join(",") : "";
  useEffect(() => {
    setOpenThreads676((pairRef.current?.threads || []).flatMap((x) => [x.id, ...x.aliases]));
  }, [activeId, pairKey]);
  // 676 — rejoindre (et quitter) toutes les salles de l'échange, aussi après une reconnexion.
  const joinedPerson = useRef(new Set<string>());
  useEffect(() => {
    if (!activeId || !pairKey || !user) return;
    const payload = { conversationId: activeId, par: "personne", role: user.role, userId: user.id };
    joinedPerson.current.add(activeId);
    const off = onSocketConnected(() => { getSocket()?.emit("conversation:join", payload); });
    return () => { off(); getSocket()?.emit("conversation:leave", { conversationId: payload.conversationId, par: "personne" }); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, pairKey]);

  // Cleanup : quitter la room quand on change de conversation.
  useEffect(() => {
    return () => {
      const sock = getSocket();
      if (sock && activeId && !joinedPerson.current.has(activeId)) {
        sock.emit("conversation:leave", { conversationId: activeId });
      }
    };
  }, [activeId]);

  // Auto-scroll vers le bas quand de nouveaux messages arrivent.
  useEffect(() => {
    // 1011 (ZOE point 2) — scrollIntoView faisait défiler TOUTE la page jusqu'au pied de page et
    // cachait le champ de saisie. Seul le fil défile ; le cadre (borné à l'écran) reste visible.
    const end = messagesEndRef.current;
    const box = end?.parentElement;
    if (!end || !box) return;
    // Premier affichage : on se place en bas sans animation ; ensuite, défilement doux.
    const key = String(activeId || "");
    const mode: ScrollBehavior = firstScrollDone1011.current === key ? "smooth" : "auto";
    if (messages.length > 0) firstScrollDone1011.current = key;
    box.scrollTo({ top: box.scrollHeight, behavior: mode });
    placed0101.current = { content: box.scrollHeight, view: box.clientHeight };
    if (mode === "auto" && pinned0101.current === key) showAccept0101(box);
    end.closest("[data-chat-panel]")?.scrollIntoView({ behavior: mode, block: "nearest" });
  }, [messages]);

  // 01/01/2027 (BOB — défaut relevé par ZOE le 30/12 ; accord écrit de Daniel : « Oui, corrige ») — LE FIL RESTE EN BAS
  // PENDANT L'OUVERTURE. Avant : le fil se plaçait en bas à l'arrivée des messages, PUIS la carte de la rencontre prenait sa
  // hauteur (≈ 300 px) et les bandeaux du haut (« Choisir … et payer », rappel de la rencontre) réduisaient le fil :
  // « Accepter la rencontre » restait caché sous le champ de saisie (4 ouvertures sur 4, à 375 comme à 768 px).
  // Maintenant : tant que la personne n'a rien touché, chaque changement de hauteur ramène le fil en bas. À son premier
  // geste dans la conversation (doigt, molette, clic, clavier), plus rien ne bouge tout seul : tout redevient comme avant.
  useEffect(() => {
    const end = messagesEndRef.current;
    const box = end?.parentElement;
    const key = String(activeId || "");
    if (!end || !box || !key || pinned0101.current !== key || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      if (pinned0101.current !== key) return;
      const now: FilSize0101 = { content: box.scrollHeight, view: box.clientHeight };
      if (!mustStayDown0101(placed0101.current, now)) return;
      placed0101.current = now;
      box.scrollTop = box.scrollHeight;
      showAccept0101(box);
    });
    ro.observe(box);
    for (const el of Array.from(box.children)) ro.observe(el);
    const panel: Element = box.closest("[data-chat-panel]") || box;
    const gestures = ["pointerdown", "wheel", "touchstart", "keydown"];
    const release = () => { if (pinned0101.current === key) pinned0101.current = ""; ro.disconnect(); };
    for (const g of gestures) panel.addEventListener(g, release, { passive: true });
    return () => { ro.disconnect(); for (const g of gestures) panel.removeEventListener(g, release); };
  }, [activeId, messages, loadingMessages]);

  // v23.1 part 146 — listener socket pour les nouveaux messages temps réel.
  // v23.1.276 — Daniel : "conversations pas synchronisées + message supprimé".
  // Le backend émet { conversationId, triggeredBy, message, sentMessage } : le
  // vrai message (id, body…) est NICHÉ sous `message` (chat booking) ou
  // `sentMessage` (chat ami/famille). Avant on lisait payload.body / payload.id
  // au top-level → undefined → désync + bulles vides. On DÉBALLE l'enveloppe.
  useSocketEvent<Record<string, unknown>>(
    "message:new",
    (payload) => {
      const inner = (payload.message ??
        payload.sentMessage ??
        payload) as ChatMessage & { conversationId?: string };
      const conversationId =
        (payload.conversationId as string) || inner?.conversationId || "";
      const msg: ChatMessage & { conversationId: string } = {
        ...inner,
        conversationId,
      };
      // Si le message arrive pour la conversation actuellement ouverte, on
      // l'append à la liste. Sinon on bump l'unreadCount dans la liste des
      // conversations (et on refresh pour mettre à jour le lastMessage).
      // v566 — accusés façon WhatsApp. Message REÇU dans la conversation
      // ouverte et onglet visible → lu (`conversation:read` pose readAt côté
      // serveur) ; sinon simple accusé de réception (`message:delivered`).
      // Le serveur ne répond qu'à l'EXPÉDITEUR → aucune boucle.
      const fromOther =
        !!msg.id && !!msg.senderId && !isMine(msg) &&
        String(msg.senderRole) !== "system";
      if (fromOther) {
        const sock = getSocket();
        const visible =
          typeof document === "undefined" || document.visibilityState === "visible";
        if (pair && activeId && inActive(msg.conversationId) && visible) {
          void readPerson676(activeId);
        } else if (sock && msg.conversationId === activeId && visible && user) {
          sock.emit("conversation:read", {
            conversationId: msg.conversationId,
            role: user.role,
            userId: user.id,
          });
        } else if (sock && !msg.deliveredAt && !ackedRef.current.has(msg.id)) {
          ackedRef.current.add(msg.id);
          sock.emit("message:delivered", {
            conversationId: msg.conversationId,
            messageId: msg.id,
          });
        }
      }
      if (inActive(msg.conversationId)) {
        // 676 — un message automatique (paiement, rencontre, réservation) peut changer la demande montrée.
        if (activeId && (pair || ctx676) && (isSystem667(msg) || msg.metadata?.kind)) void loadContext676(activeId);
        setMessages((prev) => {
          if (prev.some((m) => m.id === msg.id)) return prev; // dédup
          return [...prev, msg];
        });
        setConversations((prev) =>
          prev.map((c) =>
            rowHas676(c, msg.conversationId)
              ? {
                  ...c,
                  ...(c.pair676 ? { lastThread676: msg.conversationId } : {}),
                  lastMessage: (isSystem667(msg) ? messageText667(msg, lang) : msg.body) || c.lastMessage,
                  lastMessageKind: "",
                  lastMessageAt: msg.createdAt,
                  lastMessageMine: !fromOther,
                  lastMessageStatus: "sent" as ChatReceiptStatus,
                }
              : c,
          ),
        );
      } else {
        // v569 — conversation ABSENTE de ma liste : soit elle est nouvelle,
        // soit je l'avais supprimée (masquée) et l'autre vient de m'écrire —
        // le serveur vide alors `clearedFor` et la conversation M'EST rendue,
        // avec son historique. Avant, la liste l'ignorait jusqu'au prochain
        // rechargement de la page (l'app, elle, rechargeait déjà). On
        // rafraîchit donc la liste : même comportement sur les 3 surfaces.
        if (!conversations.some((c) => rowHas676(c, msg.conversationId))) {
          void refresh(true).then((list) => {
            // 676 — premier message dans l'autre sens, avec la personne à l'écran : son fil rejoint la conversation ouverte.
            const id = activeRef.current;
            if (id && list?.some((c) => c.pair676 && rowHas676(c, id) && rowHas676(c, msg.conversationId))) { void reloadMessages(id).catch(() => {}); void loadContext676(id); }
          });
          return;
        }
        // Bump unread sur la conv concernée, et hoist en haut.
        setConversations((prev) => {
          const idx = prev.findIndex((c) => rowHas676(c, msg.conversationId));
          if (idx < 0) return prev;
          const next = [...prev];
          const row = fromOther ? rowBump676(next[idx], msg.conversationId) : next[idx];
          const target = {
            ...row,
            ...(row.pair676 ? { lastThread676: msg.conversationId } : {}),
            lastMessage: isSystem667(msg) ? messageText667(msg, lang) : msg.body,
            lastMessageKind: "",
            lastMessageAt: msg.createdAt,
            unreadCount: row.unreadCount || 0,
            lastMessageMine: !fromOther,
            lastMessageStatus: "sent" as ChatReceiptStatus,
          };
          next.splice(idx, 1);
          return [target, ...next];
        });
      }
    },
  );

  // v566 — `message:read` / `message:delivered` : les coches se mettent à
  // jour sans recharger. « Lu » est un pointeur : tous MES messages envoyés
  // avant `readAt` sont lus.
  const ackedRef = useRef<Set<string>>(new Set());
  const relist676 = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sameThread676 = (p: Pair676, a: string | undefined, b: string | undefined) => { const x = threadOf676(p, a); return !!x && x.id === threadOf676(p, b)?.id; };
  function bumpListStatus(conversationId: string, status: ChatReceiptStatus) {
    setConversations((prev) =>
      prev.map((c) => {
        if (!rowHas676(c, conversationId) || !c.lastMessageMine) return c;
        if (c.pair676 && !sameThread676(c.pair676, c.lastThread676, conversationId)) return c; // « lu » dans un autre fil que celui du dernier message
        if (c.lastMessageStatus === "read") return c;
        if (status === "delivered" && c.lastMessageStatus === "delivered") return c;
        return { ...c, lastMessageStatus: status };
      }),
    );
  }
  // 676 — un message écrit au nom de mon AUTRE profil : `message:read` part vers ce profil, pas vers celui qui est connecté. La
  // salle du fil, elle, dit que l'autre personne a lu.
  useSocketEvent<{ conversationId?: string; triggeredBy?: { userId?: string } }>("conversation:read", (d) => {
    const cid = String(d?.conversationId || ""), by = String(d?.triggeredBy?.userId || "");
    if (!pair || !by || !inActive(cid) || isMine({ senderId: by })) return;
    const readAt = new Date().toISOString();
    setMessages((prev) => prev.map((m) => (isMine(m) && !m.readAt && sameThread676(pair, m.conversationId, cid) ? { ...m, deliveredAt: m.deliveredAt || readAt, readAt } : m)));
    bumpListStatus(cid, "read");
  });
  useSocketEvent<ChatReadEvent>("message:read", (data) => {
    if (!data?.conversationId) return;
    const readAt = data.readAt || new Date().toISOString();
    const ids = new Set(data.messageIds || []);
    const limit = new Date(readAt).getTime();
    if (inActive(data.conversationId)) {
      setMessages((prev) =>
        prev.map((m) => {
          if (!isMine(m) || m.readAt) return m;
          if (pair && !sameThread676(pair, m.conversationId, data.conversationId)) return m;
          const hit = ids.has(m.id) || new Date(m.createdAt).getTime() <= limit;
          return hit ? { ...m, deliveredAt: m.deliveredAt || readAt, readAt } : m;
        }),
      );
    }
    bumpListStatus(data.conversationId, "read");
  });
  useSocketEvent<ChatDeliveredEvent>("message:delivered", (data) => {
    if (!data?.conversationId) return;
    const deliveredAt = data.deliveredAt || new Date().toISOString();
    const ids = new Set([...(data.messageIds || []), data.messageId].filter(Boolean));
    if (inActive(data.conversationId)) {
      setMessages((prev) =>
        prev.map((m) =>
          ids.has(m.id) && isMine(m) && !m.deliveredAt
            ? { ...m, deliveredAt }
            : m,
        ),
      );
    }
    bumpListStatus(data.conversationId, "delivered");
  });

  // v599 (ZOE) — présence réelle : « en ligne » = onglet visible. Un onglet
  // laissé ouvert en arrière-plan ne fait plus croire que la personne est là.
  useEffect(() => {
    const send = () => {
      getSocket()?.emit("presence:state", {
        foreground: document.visibilityState === "visible",
      });
    };
    send();
    document.addEventListener("visibilitychange", send);
    return () => document.removeEventListener("visibilitychange", send);
  }, []);

  // v566 — l'onglet redevient visible avec une conversation ouverte → lu.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== "visible" || !activeId || !user) return;
      if (pairRef.current) { void readPerson676(activeId); return; }
      getSocket()?.emit("conversation:read", {
        conversationId: activeId,
        role: user.role,
        userId: user.id,
      });
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId]);

  useSocketEvent<{ conversationId: string; messageId: string }>(
    "message:deleted",
    (data) => {
      if (inActive(data.conversationId)) {
        setMessages((prev) => prev.filter((m) => m.id !== data.messageId));
      }
    },
  );

  // 667 — rencontre gratuite du fil (éteinte côté serveur = `null` : rien ne s'affiche). Relue à chaque geste et quand l'autre
  // personne répond (`premeet667:update`) : la carte change sur place.
  // 676 — une rencontre appartient à UN fil : celle de la demande montrée, et celles des autres fils dont la carte est à l'écran.
  const [meetRaws, setMeetRaws] = useState<Record<string, unknown>>({});
  const writeId = activeId ? writeId676(pair, activeId) : "";
  const meetKey = !activeId ? "" : !pair ? activeId : !ctxReady676 ? "" : [...new Set([writeId, ...messages.filter((m) => m.metadata?.kind === "pre_meet_667").map((m) => messageThread676(pair, m, activeId))])].join(",");
  const meetRaw = meetRaws[writeId] ?? null;
  const [meetTick, setMeetTick] = useState(0);
  const meetFor = useRef("");
  useEffect(() => {
    const cid = activeId || "";
    if (meetFor.current !== cid) { meetFor.current = cid; setMeetRaws({}); }
    if (!cid || !meetKey) return;
    let alive = true;
    void (async () => {
      if (!(await preMeetStatus667())) { if (alive) setMeetRaws({}); return; }
      await Promise.all(meetKey.split(",").map(async (k) => {
        try { const raw = await getMeetConversation667(k); if (alive) setMeetRaws((p) => ({ ...p, [k]: raw })); } catch (e) { if (alive && e instanceof ApiError && e.status !== 0) setMeetRaws((p) => ({ ...p, [k]: null })); }
      }));
    })();
    return () => { alive = false; };
  }, [activeId, meetKey, meetTick]);
  useSocketEvent<{ conversationId?: string; messageId?: string; metadata?: Record<string, unknown>; body?: string }>("premeet667:update", (d) => {
    if (!d || !inActive(String(d.conversationId || ""))) return;
    if (d.messageId && d.metadata) setMessages((prev) => prev.map((m) => (m.id === d.messageId ? { ...m, metadata: d.metadata as typeof m.metadata, body: d.body || m.body } : m)));
    setMeetTick((n) => n + 1);
  });
  const meetChanged = () => { setMeetTick((n) => n + 1); if (activeId) void reloadMessages(activeId).catch(() => { /* la carte est déjà à jour */ }); };

  // 604 (ZOE) — une carte de suivi en direct change de statut côté serveur
  // (acceptée → « ended » quand la balade, la durée ou le partage s'arrête) :
  // le serveur émet `message:updated { conversationId, message }`. On relit
  // les messages de la conversation ouverte (même forme que le chargement
  // initial) pour que la carte passe à « Suivi terminé » sans recharger.
  useSocketEvent<{ conversationId?: string }>("message:updated", (data) => {
    const cid = String((data && data.conversationId) || "");
    if (!cid || !activeId || !inActive(cid)) return;
    void reloadMessages(activeId).catch(() => {});
  });

  // v569 — Daniel : « que tout soit bien synchronisé Android / iOS / web ».
  // Le serveur émet `conversation:deleted { conversationId }` vers MES trois
  // rooms de rôle quand je supprime une conversation (sur n'importe lequel de
  // mes appareils) : l'onglet ouvert ici retire la ligne SANS recharger, et
  // ferme le panneau de droite si c'était la conversation affichée. Rien n'est
  // émis à l'autre personne : elle garde sa copie.
  // v599 (ZOE) — « lu » synchronisé : la conversation a été lue sur un AUTRE
  // appareil de la même personne (iPhone, Android, autre onglet) → son compteur
  // tombe à 0 ici aussi, sans recharger. Le serveur est la seule source de vérité.
  useSocketEvent<{ conversationId?: string }>("conversation:read:self", (data) => {
    const cid = String((data && data.conversationId) || "");
    if (!cid) return;
    setConversations((prev) =>
      prev.map((c) => (rowHas676(c, cid) ? rowRead676(c, cid) : c)),
    );
  });

  useSocketEvent<{ conversationId?: string }>("conversation:deleted", (data) => {
    const id = data?.conversationId;
    if (!id) return;
    setConversations((prev) => prev.flatMap((c) => { const r = rowHas676(c, id) ? rowDrop676(c, id) : c; return r ? [r] : []; }));
    setDeleteTarget((prev) => (prev && rowHas676(prev, id) && !rowDrop676(prev, id) ? null : prev));
    // 676 — un seul fil effacé (app plus ancienne) : le reste de l'échange demeure, et la ligne est relue (son aperçu a changé).
    if (conversations.some((c) => c.pair676 && c.pair676.threads.length > 1 && rowHas676(c, id))) {
      if (relist676.current) clearTimeout(relist676.current);
      relist676.current = setTimeout(() => { void refresh(true); }, 700);
    }
    const open = pairRef.current, rest = open && threadOf676(open, id) ? dropThread676(open, id) : null;
    if (open && rest) {
      const gone = threadOf676(open, id)!;
      setPair(rest);
      setMessages((prev) => prev.filter((m) => m.conversationId !== gone.id && !gone.aliases.includes(String(m.conversationId))));
      if (activeId && threadOf676(open, activeId)?.id === gone.id) void openConversation(rest.threads[0].id); // l'identifiant ouvert n'existe plus chez moi
    } else if (inActive(id)) {
      activeRef.current = null;
      setActiveId(null);
      setMessages([]);
      setPair(null);
    }
  });

  // v566 — « Lu · heure » : sous le DERNIER de mes messages lus.
  let lastReadId = "";
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (isMine(m) && m.readAt) {
      lastReadId = m.id;
      break;
    }
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!activeId || !draft.trim() || !user) return;
    const body = draft.trim();
    const quoted = replyTo;
    // 676 — répondre part dans le fil DU MESSAGE cité ; écrire, dans celui de la demande montrée.
    const opened = activeId;
    const target = quoted ? messageThread676(pair, quoted, activeId) : writeId676(pair, activeId);
    setDraft("");
    setReplyTo(null);
    setSending(true);
    try {
      const sent = await sendMessage(
        target,
        body,
        quoted && features.reply ? { messageId: quoted.id } : null,
      );
      const saved = pair ? { ...sent, conversationId: sent.conversationId || target } : sent;
      if (pair || ctx676) void loadContext676(opened);
      // L'event socket message:new va arriver mais on append tout de suite
      // pour la latence perçue. Le dédup ID-based dans le listener évite
      // d'avoir le message en double.
      if (activeRef.current === opened) setMessages((prev) => {
        if (prev.some((m) => m.id === saved.id)) return prev;
        return [...prev, saved];
      });
      // v566 — le dernier message est le mien : ✓ devant l'aperçu.
      setConversations((prev) =>
        prev.map((c) =>
          rowHas676(c, opened)
            ? {
                ...c,
                ...(c.pair676 ? { lastThread676: target } : {}),
                lastMessage: body,
                lastMessageKind: "",
                lastMessageAt: saved.createdAt,
                lastMessageMine: true,
                lastMessageStatus: chatReceiptStatus(saved),
              }
            : c,
        ),
      );
    } catch (e) {
      const disabled =
        e instanceof ApiError &&
        e.status === 403 &&
        (e.details as { code?: string } | null)?.code === "FEATURE_DISABLED";
      alert(disabled ? t("chat_feature_disabled") : errText667(e, lang, "err_send"));
      setDraft(body); // restore le draft si erreur
      if (quoted) setReplyTo(quoted);
      if (disabled) setFeatures((f) => ({ ...f, reply: false }));
    } finally {
      setSending(false);
    }
  }

  // v565 — « Répondre » sur une bulle → aperçu au-dessus du composeur.
  function startReply(m: ChatMessage) {
    if (!features.reply) return;
    setReplyTo(m);
    draftInputRef.current?.focus();
  }

  // v413 — Daniel : suivi animal dans le chat web. Demande de suivi en direct
  // (POST /conversations/:id/follow-request) → crée une carte pawfollow_request
  // que l'autre peut accepter/refuser. On recharge les messages après.
  const [followBusy, setFollowBusy] = useState(false);
  async function handleRequestFollow() {
    if (!activeId || followBusy) return;
    setFollowBusy(true);
    try {
      await requestFollowByConversation(writeId676(pair, activeId));
      await reloadMessages(activeId);
    } catch (e) {
      alert(errText667(e, lang));
    } finally {
      setFollowBusy(false);
    }
  }

  // v413 — envoi de photo(s) dans le chat web (max 5).
  const photoInputRef = useRef<HTMLInputElement>(null);
  async function handlePhotoSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!activeId || files.length === 0 || !user) return;
    setSending(true);
    try {
      const opened = activeId, target = writeId676(pair, activeId);
      const sent = await sendMessageWithAttachments(target, files, draft.trim());
      const saved = pair ? { ...sent, conversationId: sent.conversationId || target } : sent;
      setDraft("");
      if (activeRef.current === opened) setMessages((prev) =>
        prev.some((m) => m.id === saved.id) ? prev : [...prev, saved],
      );
    } catch (err) {
      const disabled =
        err instanceof ApiError &&
        err.status === 403 &&
        (err.details as { code?: string } | null)?.code === "FEATURE_DISABLED";
      alert(disabled ? t("chat_feature_disabled") : errText667(err, lang, "err_send"));
      if (disabled) setFeatures((f) => ({ ...f, media: false }));
    } finally {
      setSending(false);
    }
  }

  async function handleRespondFollow(messageId: string, action: "accept" | "refuse") {
    if (followBusy) return;
    setFollowBusy(true);
    try {
      await respondPawfollowRequest(messageId, action);
      if (activeId) {
        await reloadMessages(activeId);
      }
    } catch (e) {
      alert(errText667(e, lang));
    } finally {
      setFollowBusy(false);
    }
  }

  // v23.1 part 248b — Daniel : "le bouton ... il faut quil ouvre un chat
  // avec un amis qui choisis". Ouvre la modale + charge la friend list.
  async function handleOpenNewConvModal() {
    setShowNewConvModal(true);
    if (friends.length === 0) {
      setLoadingFriends(true);
      try {
        const list = await getMyFriends();
        // Filtre : seuls les amis acceptes non supprimes, et qu'on n'a
        // pas DEJA en conversation (sinon doublon, l'user devrait juste
        // cliquer sur la conv existante).
        const accepted = list.filter(
          (f) => f.status === "accepted" && !f.other?.deleted && f.other?.id,
        );
        setFriends(accepted);
      } catch (e) {
        alert(errText667(e, lang));
      } finally {
        setLoadingFriends(false);
      }
    }
  }

  async function handlePickFriend(friend: FriendItem) {
    if (!friend.other?.id || startingChatWith) return;
    setStartingChatWith(friend.other.id);
    try {
      const role = (friend.other.model || "Owner").toLowerCase() as AuthRole;
      const { conversationId } = await startFriendConversation({
        targetUserId: friend.other.id,
        targetUserRole: role,
      });
      if (!conversationId) {
        alert(errText667(null, lang));
        return;
      }
      // Refresh la liste pour que la nouvelle conv apparaisse en haut.
      const updated = await getConversations();
      updated.sort((a, b) => {
        const da = new Date(a.lastMessageAt || 0).getTime();
        const db = new Date(b.lastMessageAt || 0).getTime();
        return db - da;
      });
      setConversations(updated);
      setShowNewConvModal(false);
      // Ouvre la nouvelle conv directement (idempotent serveur-side :
      // si la conv existait deja, on retombe simplement sur la meme).
      openConversation(conversationId);
    } catch (e) {
      alert(errText667(e, lang));
    } finally {
      setStartingChatWith(null);
    }
  }

  // v23.1 part 248 — Daniel : "dans messag il manque le bouton pour effacer
  // la conversation et nouvelle conversation".
  // v569 — plus de `window.confirm` : boîte de confirmation dans le style du
  // site (même texte honnête que l'app), puis suppression OPTIMISTE.
  async function confirmDeleteConversation() {
    const target = deleteTarget;
    if (!target || deleting) return;
    const id = target.id;
    // La ligne part tout de suite ; on garde sa place pour pouvoir la remettre.
    const index = conversations.findIndex((c) => rowHas676(c, id));
    const wasActive = rowHas676(target, activeId);
    setDeleting(true);
    setConversations((prev) => prev.filter((c) => !rowHas676(c, id)));
    if (wasActive) {
      activeRef.current = null;
      setActiveId(null);
      setMessages([]);
      setPair(null);
    }
    try {
      await deleteConversation(id);
      setDeleteTarget(null);
    } catch (e) {
      // Échec réseau : la conversation REVIENT à sa place, avec un message.
      setConversations((prev) => {
        if (prev.some((c) => rowHas676(c, id))) return prev;
        const next = [...prev];
        next.splice(index < 0 ? next.length : index, 0, target);
        return next;
      });
      setError(errText667(e, lang));
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  // 667 — l'autre personne du fil, pour la carte de la rencontre ; « Choisir et payer » déjà affiché au-dessus = pas de 2e bouton.
  const activeConv667 = conversations.find((x) => rowHas676(x, activeId)) || null;
  // 676 — la réservation montrée : ses rôles à elle, jamais ceux du profil connecté.
  const shown = shown676(pair);
  const meetPeer = {
    name: activeConv667?.participantName || activeConv667?.otherParty?.name || "", avatar: activeConv667?.participantAvatar || activeConv667?.otherParty?.avatar || "",
    id: shown?.otherId || (activeConv667 && otherUserId(activeConv667, user?.role)) || "", role: shown?.otherRole || activeConv667?.otherParty?.role || (activeConv667?.walkerId ? "walker" : activeConv667?.sitterId ? "sitter" : ""),
  };
  // Le candidat de cette conversation (propriétaire). 676 — dans tous les fils où je suis propriétaire, la demande montrée d'abord.
  const whoId = (x: ApplicationItem) => { const w = applicationProvider(x).who; return String(w?.id || w?._id || ""); };
  const ownerPeers = pair ? pair.threads.filter((x) => x.viewerSide === "owner").map((x) => x.otherId) : [meetPeer.id];
  const waiting = user?.role === "owner" ? myApps.filter((x) => x.status === "pending" && !!whoId(x) && ownerPeers.includes(whoId(x))) : [];
  const chosenApp = (pair && waiting.find((x) => applicationId(x) === ctx676?.applicationId)) || waiting[0] || null;
  // 676 — demande masquée ou close : le choix serait refusé, aucun bouton ne le propose ; on dit pourquoi.
  const chosenOffline = !!chosenApp && offlineChoice676(ctx676, applicationId(chosenApp));
  const chooseAbove667 = !!chosenApp && !chosenOffline;
  // Demande masquée : le serveur ne rend plus la candidature dans ma liste ; par personne, on le dit quand même (comme l'app).
  const sayOffline676 = chosenOffline || (!!pair && !chosenApp && !!ctx676?.offline && !ctx676.bookingId);
  const meetPeerOf = (m: ChatMessage) => { const th = threadOf676(pair, m.conversationId); return th ? { ...meetPeer, id: th.otherId, role: th.otherRole } : meetPeer; };
  const unreadTotal = conversations.reduce((n, c) => n + ((c.unreadCount ?? 0) > 0 ? 1 : 0), teamUnread);
  const friendsTotal = conversations.filter((c) => c.friendChat).length;
  const listed = conversations.filter((c) => (filter === "unread" ? (c.unreadCount ?? 0) > 0 : filter === "friends" ? !!c.friendChat : true));

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8 md:py-14" aria-busy="true" aria-label={t("common_loading")}>
        <h1 className="font-display text-[30px] font-bold md:text-4xl">{t("chat_page_title")}</h1>
        <div className="mt-6 space-y-2.5 md:max-w-[340px]">{[0, 1, 2].map((k) => <div key={k} className="h-[78px] animate-pulse rounded-[24px] bg-tint" />)}</div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 pb-28 pt-5 md:pb-16 md:pt-12" data-chat-667="">
      {/* 667 — sur téléphone, une conversation ouverte prend tout l'écran : l'en-tête de page s'efface. */}
      <div className={activeId || teamOpen ? "hidden md:block" : ""}>
        <BackLink href="/dashboard" label={t("nav_dashboard")} />
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <h1 className="flex items-center gap-3 font-display text-[30px] font-bold leading-tight md:text-4xl">
            {t("chat_page_title")}
            {unreadTotal > 0 && <span className="k667-count text-[14px] !leading-none">{unreadTotal}</span>}
          </h1>
          <button type="button" onClick={handleOpenNewConvModal} className="k667-btn !min-h-[46px] !w-auto !px-5 !text-[15px]">
            <AppIcon name="chat" size={19} color="#fff" />
            <span>{t("chat_new_conversation_btn")}</span>
          </button>
        </div>
        <div className="k667-chips mt-4" role="group" aria-label={t("chat_page_title")}>
          {([["all", ds667(lang, "all")], ["unread", `${ds667(lang, "unread")}${unreadTotal ? ` · ${unreadTotal}` : ""}`], ["friends", `${ds667(lang, "friends")}${friendsTotal ? ` · ${friendsTotal}` : ""}`]] as const).map(([k, label]) => (
            <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)}>{label}</button>
          ))}
        </div>
      </div>

      {error && <div className="k667-alert mt-4" role="alert">{error}</div>}

      <div className="mt-4 grid grid-cols-1 gap-4 md:mt-6 md:grid-cols-[330px_minmax(0,1fr)] md:gap-5">
        {/* Liste conversations */}
        <div className={`${activeId || teamOpen ? "hidden md:block" : "block"} space-y-2.5 md:max-h-[680px] md:overflow-y-auto md:pb-4 md:pr-1`}>
          {teamChat.team && teamShown === "row" && (filter === "all" || (filter === "unread" && teamUnread > 0)) && <TeamRow676 team={teamChat.team} lang={lang} active={teamOpen} onOpen={openTeam676} />}
          {listed.length === 0 ? (filter === "unread" && teamUnread > 0 ? null : (
            <div className="rounded-[28px] bg-white">
              <Empty667 rex={rexOf667(user?.role)} title={conversations.length === 0 ? t("chat_empty_state") : ds667(lang, "none_filter")} />
            </div>
          )) : (
            listed.map((c) => {
              const online = resolveOnline(otherUserId(c, user?.role), c.isOnline);
              const name = c.participantName || c.otherParty?.name || "HoPetSit";
              const on = rowHas676(c, activeId);
              return (
              <div key={c.id} className="group relative rounded-[24px] bg-white" style={on ? { background: "var(--k-tint)" } : undefined} data-conv-667={c.id}>
                <button type="button" onClick={() => openConversation(c.id)} aria-current={on ? "true" : undefined} className="flex min-h-[78px] w-full items-center gap-3 rounded-[24px] px-3.5 py-3 text-left">
                  <Face667 name={name} src={c.participantAvatar || c.otherParty?.avatar} online={online} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate font-display text-[16px] font-bold text-ink">{name}</span>
                      <span className="shrink-0 text-[12.5px] font-semibold text-ink-muted">{listTime667(c.lastMessageAt, lang)}</span>
                    </span>
                    <span className="mt-0.5 flex items-center gap-1.5 text-[14.5px] text-ink-muted">
                      {/* v566 — coches quand le dernier message est le mien. */}
                      {c.lastMessageMine && c.lastMessageStatus && <ReceiptTicks status={c.lastMessageStatus} label={t(`chat_receipt_${c.lastMessageStatus}`)} />}
                      <span className={`min-w-0 flex-1 truncate ${(c.unreadCount ?? 0) > 0 ? "font-bold text-ink" : ""}`} data-apercu-667="">{previewText667(c, lang, t("chat_follow_card_title"))}</span>
                      {(c.unreadCount ?? 0) > 0 && <span className="k667-count">{c.unreadCount}</span>}
                    </span>
                    <span className="sr-only">{online ? t("chat_online") : t("chat_offline")}</span>
                  </span>
                </button>
                {/* 676 (accord écrit de Daniel) — toucher la PHOTO ouvre la fiche ; le reste de la ligne ouvre la conversation. */}
                <PersonLink676 role={c.otherParty?.role || (user?.role !== "owner" ? "owner" : c.walkerId ? "walker" : "sitter")} id={otherUserId(c, user?.role)} name={name} lang={lang} plain={false} className="absolute left-3.5 top-1/2 h-[52px] w-[52px] -translate-y-1/2 rounded-full" />
                {/* v248 — bouton effacer (corbeille) : au survol sur ordinateur, toujours là au clavier. Sur téléphone, il est
                    dans l'en-tête de la conversation : l'appui sur la ligne n'ouvre plus la suppression par erreur. */}
                <button type="button" onClick={(e) => { e.stopPropagation(); setDeleteTarget(c); }} aria-label={t("chat_delete_btn")} title={t("chat_delete_btn")}
                  className="absolute bottom-2 right-2 hidden h-9 w-9 place-items-center rounded-full bg-tint text-ink-muted opacity-0 transition hover:bg-red-100 hover:text-red-700 focus-visible:opacity-100 group-hover:opacity-100 md:grid">
                  <TrashIcon />
                </button>
              </div>
              );
            })
          )}
          {teamShown === "start" && filter === "all" && <TeamStart676 lang={lang} onOpen={openTeam676} />}
        </div>

        {/* Détail conversation */}
        <div
          className={`${
            activeId || teamOpen ? "block" : "hidden md:flex md:items-center md:justify-center"
          } ${shown ? roleBlock676(shown.viewerRole) : ""} flex h-[calc(100dvh-5.75rem)] min-h-[440px] w-full min-w-0 flex-col overflow-hidden rounded-[28px] bg-white md:h-[680px]`}
          data-chat-panel=""
        >
          {!activeId && teamOpen && teamChat.team ? (
            <TeamThread676 chat={teamChat} lang={lang} backLabel={t("chat_back")} sendLabel={t("chat_send")} onBack={() => setTeamOpen(false)} onClosed={() => setTeamOpen(false)} />
          ) : !activeId ? (
            <div className="p-10 text-center font-display text-[18px] font-bold text-ink">
              <Rex667 pose={rexOf667(user?.role)} size={150} className="mx-auto mb-4" />
              {t("chat_select_conv")}
            </div>
          ) : (
            <>
              {(() => {
                const c = activeConv667;
                const online = c ? resolveOnline(otherUserId(c, user?.role), c.isOnline) : false;
                const name = c?.participantName || c?.otherParty?.name || "";
                return (
                  <div className="flex min-w-0 items-center gap-2.5 px-2.5 py-2.5 md:px-4" data-chat-tete-676="">
                    <button type="button" onClick={() => { activeRef.current = null; setActiveId(null); }} aria-label={t("chat_back")} title={t("chat_back")} className="grid h-11 w-9 shrink-0 place-items-center rounded-full md:hidden">
                      <span className="k667-chevron !m-0 !rotate-[225deg]" aria-hidden="true" />
                    </button>
                    {/* 676 — la photo et le nom ouvrent sa fiche ; « retour » ramène dans cette conversation. */}
                    <PersonLink676 role={meetPeer.role || (user?.role !== "owner" ? "owner" : "")} id={meetPeer.id} name={name} lang={lang} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-[20px]"
                      onClick={() => { try { window.history.replaceState(window.history.state, "", `/chat?c=${encodeURIComponent(activeId)}`); } catch { /* retour à la liste */ } }}>
                    <Face667 name={name || "?"} src={c?.participantAvatar || c?.otherParty?.avatar} online={online} size={44} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-display text-[16.5px] font-bold leading-tight text-ink" data-nom-677="">{name}</span>
                      {/* v565 (point 10) — état en ligne réel. */}
                      <span className={`block truncate text-[13px] font-semibold ${online ? "text-emerald-700" : "text-ink-muted"}`}>{online ? t("chat_online") : t("chat_offline")}</span>
                    </span>
                    </PersonLink676>
                    {/* 677 — les boutons ensemble : au téléphone ils passent dessous quand le nom a besoin de la place (chatTete677.css). Ordinateur : rien ne change. */}
                    <div className="contents" data-chat-actions-677="">
                    {/* v413 — Demander à suivre l'animal en direct (PawFollow). 604 — sous 400 px : icône seule. */}
                    <button type="button" onClick={handleRequestFollow} disabled={followBusy} aria-label={t("chat_request_follow")} title={t("chat_request_follow")}
                      className="k-follow inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] font-bold disabled:opacity-60" style={{ background: "var(--k-tint)", color: "var(--k-deep)" }}>
                      <AppIcon name="pin" size={18} color="currentColor" />
                      <span className="hidden max-w-[150px] truncate lg:inline">{t("chat_request_follow")}</span>
                    </button>
                    {activeId && <ChatHelp669 conversationId={writeId} lang={lang} />}
                    {c && (
                      <button type="button" onClick={() => setDeleteTarget(c)} aria-label={t("chat_delete_btn")} title={t("chat_delete_btn")} className="grid h-11 w-10 shrink-0 place-items-center rounded-full text-ink-muted hover:text-red-700">
                        <TrashIcon />
                      </button>
                    )}
                    </div>
                  </div>
                );
              })()}
              {(() => {
                const a = chosenApp, c = activeConv667;
                if (sayOffline676) return <p className="mx-4 mb-3 rounded-[18px] px-4 py-3 text-[14px] font-semibold leading-snug" style={{ background: "var(--k-tint)", color: "var(--k-deep)" }} data-hors-ligne-676="">{c676(lang, "hide676_offline")}</p>;
                if (!a) return null;
                const w = applicationProvider(a).who;
                const first = (w?.name || c?.participantName || "").split(" ")[0] || "";
                const total = a.pricing?.totalPrice ?? 0;
                const payable = total > 0 && a.pricing?.indicative !== true && a.pricing?.stale !== true;
                let price = "";
                if (payable) {
                  price = money667(total, pickCurrency667(a.pricing?.currency), lang);
                }
                return (
                  <div className="px-4 pb-3" data-chat-choose-2910="">
                    <p className="text-[14px] font-bold" style={{ color: "#A82E06" }}>{c2610(lang, "chat_title", { name: first })}</p>
                    <Link
                      href={`/application/${applicationId(a)}?choose=1&from=chat`}
                      className="k667-btn k-owner mt-2"
                    >
                      {payable ? `${c2610(lang, "fast_cta", { name: first })} · ${price}` : c2610(lang, "chat_see")}
                    </Link>
                    {payable && (
                      <p className="mt-1.5 text-center text-[13px] font-semibold" style={{ color: "#05652B" }}>
                        {c2610(lang, "g_escrow")}
                      </p>
                    )}
                  </div>
                );
              })()}
              {meetRaw != null && activeId && (
                <MeetThreadTop667 key={pair ? writeId : undefined} raw={meetRaw} metas={messages.map((m) => m.metadata)} lang={lang} conversationId={writeId} peer={meetPeer} reload={meetChanged} chooseAbove={chooseAbove667}
                  onDraft={(x) => setDraft(x)} openAfter={openAfter667} />
              )}
              <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto bg-tint-soft p-3 md:p-5" data-chat-fil-667="">
                {/* 669 (Daniel) — pas de coordonnées avant la réservation payée ; disparaît une fois le paiement confirmé dans le fil. */}
                {!loadingMessages && (shown && shown.safeNotice != null ? shown.safeNotice : !messages.some((m) => m.metadata?.kind === "payment_confirmed")) && (
                  <p className="mx-auto max-w-[560px] rounded-[18px] px-4 py-3 text-center text-[13.5px] font-semibold leading-snug" style={{ background: "var(--k-tint)", color: "var(--k-deep)" }} data-safe-669="">{help669(lang, "safe669")}</p>
                )}
                {loadingMessages ? (
                  <div className="text-center text-sm text-ink-muted">{t("common_loading")}</div>
                ) : messages.length === 0 ? (
                  <div className="text-center text-sm text-ink-muted" data-chat-vide-2511="">
                    {t("chat_no_messages")}
                    {/* 25/11 (BOB) — conversation vide côté propriétaire : jamais de page blanche. Trois phrases toutes
                        prêtes (les mêmes que sur la page des candidats) ; un appui remplit le champ, il reste à envoyer. */}
                    {user?.role === "owner" && (() => {
                      const c = activeConv667;
                      if (!c || (c as { friendChat?: boolean }).friendChat) return null;
                      return (
                        <div className="mx-auto mt-3 flex max-w-md flex-col items-stretch gap-2">
                          {[c3110(lang, "q_meet"), c3110(lang, "q_call"), c3110(lang, "q_dates")].map((q) => (
                            <button key={q} type="button" className="min-h-[48px] rounded-[20px] bg-white px-4 py-2 text-left text-[15px] font-bold leading-snug text-owner-dark" onClick={() => { setDraft(q); trackSiteEvent("cta_click", { label: "chat_vide_phrase" }); }}>
                              {q}
                            </button>
                          ))}
                        </div>
                      );
                    })()}
                  </div>
                ) : (
                  messages.map((m, idx) => {
                    const day = new Date(m.createdAt);
                    const thread = threadOf676(pair, m.conversationId); // 676 — le fil de ce message (null sans vue par personne)
                    const prev = idx > 0 ? new Date(messages[idx - 1].createdAt) : null;
                    const head = !prev || !sameDay667(prev, day) ? (
                      <p className="py-1 text-center text-[12.5px] font-bold text-ink-muted" data-chat-jour-667="">{sameDay667(day, new Date()) ? w663(lang, "form663_s_today") : date667(day, lang, { weekday: true, year: day.getFullYear() !== new Date().getFullYear() })}</p>
                    ) : null;
                    const row = (() => {
                    const mine = isMine(m) && !isSystem667(m);
                    // 667 — message AUTOMATIQUE de HoPetSit : au centre, dans la langue du lecteur, avec le créneau de la
                    // réservation (heure du lieu) et le lien vers elle. Le serveur le signe du nom du propriétaire : sur le
                    // site, il s'affichait donc comme s'il l'avait écrit lui-même.
                    if (isSystem667(m)) {
                      const slot = systemSlot667(m, lang);
                      // Deux messages automatiques à la suite pour la même réservation : le créneau et le lien une seule fois.
                      const before = idx > 0 ? messages[idx - 1] : null;
                      const twin = !!before && isSystem667(before) && systemBooking667(before) !== "" && systemBooking667(before) === systemBooking667(m);
                      const bid = twin ? "" : systemBooking667(m);
                      return (
                        <div key={m.id} className="flex justify-center py-1" data-chat-systeme-667={String(m.metadata?.kind || "")}>
                          <div className="k667-sys" aria-label={u667(lang, "sys_label")}>
                            <p className={m.metadata?.kind === "admin_message_1912" ? "whitespace-pre-line break-words text-left text-[15px] leading-relaxed" : "text-[14px] font-semibold leading-snug"}>{messageText667(m, lang)}</p>
                            {slot && !twin && <p className="mt-1 text-[14px] font-bold"><Tenu677 text={slot} /></p>}
                            {bid && (thread && roleOf676(thread.viewerRole) !== user?.role
                              ? <RoleGo676 role={roleOf676(thread.viewerRole)} href={`/bookings?id=${bid}`} className="k667-link mt-1.5 text-[13px]">{u667(lang, "sys_see_booking")}</RoleGo676>
                              : <Link href={`/bookings?id=${bid}`} className="k667-link mt-1.5 text-[13px]">{u667(lang, "sys_see_booking")}</Link>)}
                          </div>
                        </div>
                      );
                    }
                    // 667 — LA carte de la rencontre gratuite. Interrupteur éteint : le texte lisible du serveur, sans bouton.
                    if (String(m.metadata?.kind || "") === "pre_meet_667") {
                      return (
                        <div key={m.id} className="mx-auto w-full max-w-[520px] py-1" data-chat-rencontre-667="">
                          {meetRaws[messageThread676(pair, m, activeId)] != null
                            ? <MeetThreadCard667 raw={meetRaws[messageThread676(pair, m, activeId)]} meta={m.metadata} body={m.body || ""} lang={lang} conversationId={messageThread676(pair, m, activeId)} peer={meetPeerOf(m)} onChanged={meetChanged} onDraft={(x) => setDraft(x)} chooseAbove={chooseAbove667} />
                            : <div className="flex justify-center"><div className="k667-sys"><p className="text-[14px] font-semibold leading-snug">{m.body}</p></div></div>}
                        </div>
                      );
                    }
                    // 676 — « Envoyer mon code » : la carte du code de remise (avant : « Code de remise envoyé », sans le code).
                    if (m.type === "handover_code") {
                      return <CodeCard676 key={m.id} message={m} mine={mine} lang={lang} validate={(bid, code, label) => {
                        const r = roleOf676(thread ? thread.viewerRole : user?.role || "");
                        const keep = () => keepCode676(bid, code);
                        return r !== user?.role
                          ? <span onClickCapture={keep}><RoleGo676 role={r} href={`/bookings?id=${bid}`} className="k667-btn">{label}</RoleGo676></span>
                          : <Link href={`/bookings?id=${bid}`} onClick={keep} className="k667-btn">{label}</Link>;
                      }} />;
                    }
                    // v413 — carte « Demande de suivi en direct » (pawfollow).
                    if (m.type === "pawfollow_request") {
                      const status = (m.metadata?.status as string) || "pending";
                      const bookingId = m.metadata?.bookingId as string | undefined;
                      const canRespond = status === "pending" && !mine;
                      const statusLabel =
                        status === "accepted"
                          ? t("chat_follow_accepted")
                          : status === "refused"
                            ? t("chat_follow_refused")
                            : status === "ended"
                              ? t("chat_follow_ended")
                              : status === "expired"
                                ? t("chat_follow_expired")
                                : t("chat_follow_pending");
                      return (
                        <div key={m.id} className="flex justify-center">
                          <div className="k-follow w-full max-w-[88%] rounded-[24px] p-4" style={{ background: "var(--k-tint)" }}>
                            <div className="flex items-center gap-2 font-display text-[16px] font-bold text-ink">
                              <AppIcon name="pin" size={19} color="var(--k-deep)" />
                              {t("chat_follow_card_title")}
                            </div>
                            {status === "ended" ? (
                              // 604 (ZOE) — suivi terminé (endReason : live_stopped |
                              // duration_ended | follow_stopped | share_stopped) :
                              // pastille neutre chaude du kit, jamais de gris.
                              <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-ink-line bg-bg-panel px-2.5 py-0.5 text-xs font-semibold text-ink-muted">
                                <span className="inline-block h-1.5 w-1.5 rounded-full bg-ink-soft" />
                                {statusLabel}
                              </div>
                            ) : (
                              <div className="mt-1 text-xs text-ink-muted">{statusLabel}</div>
                            )}
                            {canRespond && (
                              <div className="mt-2 flex gap-2">
                                <button
                                  type="button"
                                  disabled={followBusy}
                                  onClick={() => handleRespondFollow(m.id, "accept")}
                                  className="k667-btn k-walker !min-h-[44px] !text-[14px]"
                                >
                                  {t("chat_follow_accept")}
                                </button>
                                <button
                                  type="button"
                                  disabled={followBusy}
                                  onClick={() => handleRespondFollow(m.id, "refuse")}
                                  className="k667-btn k667-btn--plain !min-h-[44px] !text-[14px]"
                                >
                                  {t("chat_follow_refuse")}
                                </button>
                              </div>
                            )}
                            {status === "accepted" && (
                              <a
                                href={
                                  bookingId
                                    ? `/walk/${bookingId}`
                                    : "/friends/live"
                                }
                                className="k667-btn mt-3 !min-h-[44px] !text-[14px]"
                              >
                                <AppIcon name="map" size={18} color="#fff" />{t("chat_follow_view_map")}
                              </a>
                            )}
                          </div>
                        </div>
                      );
                    }
                    // v565 (point 36/18) — pièces jointes : vocal (audio) lu
                    // dans un <audio controls>, le reste en image cliquable.
                    const atts = Array.isArray(m.attachments) ? m.attachments.filter((a) => a?.url) : [];
                    const audios = atts.filter(isAudioAttachment);
                    const images = atts.filter((a) => !isAudioAttachment(a));
                    const isVoice = m.type === "voice" || audios.length > 0;
                    const quote = m.replyTo && m.replyTo.messageId ? m.replyTo : null;
                    const quoteMine = quote ? isMine({ senderId: quote.senderId }) : false;
                    return (
                      <div
                        key={m.id}
                        className={`group/msg flex items-end gap-1 ${mine ? "flex-row-reverse" : "flex-row"}`}
                      >
                        <div
                          className={`max-w-[80%] px-4 py-2.5 text-[15.5px] leading-snug text-ink ${mine ? "rounded-[20px] rounded-br-[6px]" : "rounded-[20px] rounded-bl-[6px] bg-white"}`}
                          style={mine ? { background: "var(--k-tile)" } : undefined}
                        >
                          {/* v565 — citation du message auquel on répond. */}
                          {quote && (
                            <div
                              className={`mb-1.5 rounded-lg border-l-4 px-2.5 py-1.5 text-xs ${
                                mine ? "border-[var(--k-action)] bg-white text-ink-muted" : "border-[var(--k-action)] bg-tint-soft text-ink-muted"
                              }`}
                            >
                              <div className="font-semibold">
                                {quoteMine
                                  ? t("chat_reply_you")
                                  : meetPeer.name}
                              </div>
                              <div className="line-clamp-2 break-words">{replyPreview(quote, t)}</div>
                            </div>
                          )}
                          {isVoice && (
                            <div className="flex flex-col gap-1">
                              <span className="text-[13px] font-semibold text-ink-muted">
                                {t("chat_voice_message")}
                                {typeof audios[0]?.duration === "number" && audios[0].duration > 0
                                  ? ` · ${Math.floor(audios[0].duration / 60)}:${String(Math.round(audios[0].duration % 60)).padStart(2, "0")}`
                                  : ""}
                              </span>
                              {audios.map((a, i) => (
                                <audio key={i} controls preload="metadata" src={a.url} className="h-9 w-[220px] max-w-full" />
                              ))}
                            </div>
                          )}
                          {m.body && <div className="whitespace-pre-wrap break-words">{m.body}</div>}
                          {/* v413 — photos jointes. */}
                          {images.length > 0 && (
                              <div className="mt-1 flex flex-col gap-1">
                                {images.map((a, i) => (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <a
                                      key={i}
                                      href={a.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                    >
                                      <img
                                        src={a.url}
                                        alt=""
                                        className="max-h-48 w-full rounded-lg object-cover"
                                      />
                                    </a>
                                  ))}
                              </div>
                            )}
                          <div
                            className={`mt-1 flex items-center gap-1.5 text-[12px] font-semibold ${mine ? "justify-end" : "text-ink-muted"}`}
                            style={mine ? { color: "var(--k-deep)" } : undefined}
                          >
                            <span>
                              {clockOf663(new Date(m.createdAt), lang)}
                            </span>
                            {/* v566 — ✓ envoyé / ✓✓ remis / ✓✓ bleu lu. */}
                            {mine && (
                              <ReceiptTicks
                                status={chatReceiptStatus(m)}
                                label={t(`chat_receipt_${chatReceiptStatus(m)}`)}
                              />
                            )}
                          </div>
                          {/* v566 — « Lu · heure » sous le DERNIER message lu. */}
                          {mine && m.id === lastReadId && m.readAt && (
                            <div className="mt-0.5 text-right text-[12px] font-semibold" style={{ color: "var(--k-deep)" }}>
                              {t("chat_read_at").replace(
                                "{time}",
                                clockOf663(new Date(m.readAt), lang),
                              )}
                            </div>
                          )}
                        </div>
                        {/* v565 — « Répondre » (masqué si l'admin a coupé la fonction). */}
                        {features.reply && (
                          <button
                            type="button"
                            onClick={() => startReply(m)}
                            aria-label={t("chat_reply")}
                            title={t("chat_reply")}
                            className="mb-1 grid h-9 w-9 shrink-0 place-items-center rounded-full text-[15px] font-semibold text-ink-muted transition hover:bg-tint hover:text-ink md:opacity-0 md:focus-visible:opacity-100 md:group-hover/msg:opacity-100"
                          >
                            ↩
                          </button>
                        )}
                      </div>
                    );
                    })();
                    if (!pair || !thread) return <Fragment key={m.id}>{head}{row}</Fragment>;
                    // 676 — la réservation change ici : « Garde de Rex · tu es le gardien », à la couleur de MON rôle dans ce fil.
                    return (
                      <Fragment key={m.id}>
                        {head}
                        {needsLine676(pair, idx > 0 ? messages[idx - 1] : null, m) && (
                          <div className={roleBlock676(thread.viewerRole)} data-fil-676={thread.viewerRole}>
                            <p className="mx-auto w-fit max-w-full rounded-full px-3.5 py-1.5 text-center text-[13px] font-bold leading-snug" style={{ background: "var(--k-tint)", color: "var(--k-deep)" }}>{lineText676(thread, lang, (k) => c676(lang, k), ctx676)}</p>
                          </div>
                        )}
                        <div className={roleBlock676(thread.viewerRole)}>{row}</div>
                      </Fragment>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>
              {/* v565 — aperçu « Réponse à … » au-dessus du composeur. */}
              {replyTo && (
                <div className="flex items-center gap-3 bg-tint-soft px-4 py-2">
                  <div className="min-w-0 flex-1 border-l-4 border-owner pl-3">
                    <div className="text-xs font-semibold text-owner-dark">
                      {t("chat_replying_to")}{" "}
                      {isMine(replyTo) ? t("chat_reply_you") : meetPeer.name}
                    </div>
                    <div className="truncate text-xs text-ink-muted">
                      {replyPreview(toReplySnapshot(replyTo), t)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReplyTo(null)}
                    aria-label={t("chat_reply_cancel")}
                    title={t("chat_reply_cancel")}
                    className="shrink-0 rounded-full px-2 py-1 text-sm text-ink-muted hover:bg-white hover:text-ink"
                  >
                    ✕
                  </button>
                </div>
              )}
              <form
                onSubmit={handleSend}
                className="flex items-center gap-2 p-2.5 md:p-3.5"
              >
                {/* v413 — envoi de photo dans le chat web ; v565 : masqué si
                    l'admin a coupé les médias (drapeau `media`). */}
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={handlePhotoSelected}
                />
                {features.media && (
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    disabled={sending}
                    aria-label={t("chat_photo")}
                    title={t("chat_photo")}
                    className="grid h-12 w-12 shrink-0 place-items-center rounded-full disabled:opacity-60" style={{ background: "var(--k-tint)", color: "var(--k-action)" }}
                  >
                    <AppIcon name="camera" size={21} color="currentColor" />
                  </button>
                )}
                <input
                  ref={draftInputRef}
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape" && replyTo) setReplyTo(null);
                  }}
                  placeholder={t("chat_placeholder")}
                  className="min-h-[48px] min-w-0 flex-1 rounded-[24px] border border-line bg-tint-soft px-4 text-[16px]"
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim()}
                  className="k667-btn !min-h-[48px] !w-auto shrink-0 !px-5 !text-[15px]"
                >
                  {t("chat_send")}
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      {/* v569 — Confirmation de suppression, style du site (plus de
          window.confirm). Le texte dit la VÉRITÉ du serveur : la conversation
          est masquée pour MOI sur tous MES appareils, l'autre garde sa copie,
          et elle revient avec son historique si cette personne m'écrit. */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-veil/50 p-4"
          onClick={() => {
            if (!deleting) setDeleteTarget(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t("chatdel569_sheet_title")}
            className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 grid h-16 w-16 place-items-center overflow-hidden rounded-full bg-bg-soft">
              {deleteTarget.otherParty?.avatar || deleteTarget.participantAvatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={deleteTarget.otherParty?.avatar || deleteTarget.participantAvatar}
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="text-lg font-bold text-ink-muted">
                  {(deleteTarget.participantName || deleteTarget.otherParty?.name || "?")
                    .split(/\s+/)
                    .map((w) => w[0] || "")
                    .slice(0, 2)
                    .join("")
                    .toUpperCase()}
                </span>
              )}
            </div>
            {(deleteTarget.participantName || deleteTarget.otherParty?.name) && (
              <p className="text-sm font-semibold text-ink-muted">
                {deleteTarget.participantName || deleteTarget.otherParty?.name}
              </p>
            )}
            <h2 className="mt-1 font-display text-lg font-extrabold text-ink">
              {t("chatdel569_sheet_title")}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              {(() => {
                const name =
                  deleteTarget.participantName || deleteTarget.otherParty?.name || "";
                return name
                  ? t("chatdel569_sheet_body").replace(/\{name\}/g, name)
                  : t("chatdel569_sheet_body_generic");
              })()}
            </p>
            <button
              type="button"
              disabled={deleting}
              onClick={confirmDeleteConversation}
              className="mt-5 w-full rounded-full bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
            >
              {deleting ? t("common_loading") : t("chatdel569_confirm")}
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
              className="mt-2 w-full rounded-full px-4 py-2 text-sm font-semibold text-ink-muted transition hover:text-ink disabled:opacity-60"
            >
              {t("common_cancel")}
            </button>
          </div>
        </div>
      )}

      {/* v23.1 part 248b — Modal sélection ami pour nouvelle conv */}
      {showNewConvModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-veil/50 p-4"
          onClick={() => setShowNewConvModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-lg font-extrabold">
                {t("chat_new_conv_modal_title")}
              </h2>
              <button
                type="button"
                onClick={() => setShowNewConvModal(false)}
                aria-label={t("chat_new_conv_modal_close")}
                className="rounded-full p-1 text-ink-muted hover:bg-bg-soft hover:text-ink"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-5 w-5"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            <div className="max-h-[60vh] space-y-2 overflow-y-auto">
              {loadingFriends ? (
                <div className="py-8 text-center text-sm text-ink-muted">
                  {t("common_loading")}
                </div>
              ) : friends.length === 0 ? (
                <div className="rounded-xl bg-bg-soft px-4 py-8 text-center text-sm text-ink-muted">
                  {t("chat_new_conv_modal_empty")}
                </div>
              ) : (
                friends.map((f) => {
                  const other = f.other;
                  if (!other?.id) return null;
                  const role = (other.model || "").toLowerCase();
                  const isPicking = startingChatWith === other.id;
                  const roleColor =
                    role === "walker"
                      ? "#078A3C"
                      : role === "sitter"
                        ? "#215DEB"
                        : "#CF3A0B";
                  return (
                    <button
                      key={f.id}
                      type="button"
                      disabled={!!startingChatWith}
                      onClick={() => handlePickFriend(f)}
                      className="flex w-full items-center gap-3 rounded-xl border border-line bg-white px-3 py-2.5 text-left transition hover:border-walker hover:bg-[#E6FAED] disabled:opacity-50"
                    >
                      <div
                        className="grid h-10 w-10 flex-shrink-0 place-items-center overflow-hidden rounded-full"
                        style={{ backgroundColor: roleColor }}
                      >
                        {other.avatar ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={other.avatar}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <span className="text-sm font-bold text-white">
                            {(other.name || "?")
                              .split(/\s+/)
                              .map((w) => w[0] || "")
                              .slice(0, 2)
                              .join("")
                              .toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-ink">
                          {other.name || "Friend"}
                        </p>
                        <p className="text-xs capitalize text-ink-muted">
                          {t(`role_${role || "owner"}`)}
                        </p>
                      </div>
                      {isPicking && (
                        <span className="text-xs text-ink-muted">…</span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
