// 664 (LEO, 13/12/2026 — cahier de Daniel, §2) — SONS DES NOTIFICATIONS DU SITE. Le choix vit sur le compte (la MÊME route
// que l'app : GET/PATCH /users/me/notification-prefs, partagé par les 3 profils de la personne) ; ici on le lit, on le
// garde pour ce navigateur et on joue le fichier. Fichiers = ceux de l'app (public/sounds, AAC/.m4a, 0,6 à 1,4 s).
//
// Règles du navigateur : un son ne part qu'après un geste de la personne dans la page. Le premier toucher (ou la
// première touche) débloque donc l'audio une fois pour toutes, sans rien faire entendre. Avant ce geste : aucun son,
// la bannière s'affiche quand même. Site fermé : aucun son ici (le site n'envoie pas de push).
import { getNotifPrefs664, getStoredUser, saveNotifEmail664, saveNotifSound664, type NotifPrefs664, type NotifSound664 } from "./api";
import type { NotifCategory664 } from "./notifRoute664";

export const SOUNDS_664: NotifSound664[] = ["default", "frog", "bark", "meow", "tweet", "vibrate", "silent"];
/** Fichier joué. « default » = le bip de l'app ; vibreur et silencieux n'en ont pas. */
export const SOUND_FILE_664: Record<NotifSound664, string | null> = {
  default: "/sounds/chime.m4a", frog: "/sounds/frog.m4a", bark: "/sounds/bark.m4a", meow: "/sounds/meow.m4a", tweet: "/sounds/tweet.m4a",
  vibrate: null, silent: null,
};
/** Défaut du serveur pour un compte qui n'a rien choisi (defaultNotificationPrefs). */
const DEFAULTS: NotifPrefs664 = { sound: "default", categories: {} };
const KEY = "hps_notif_prefs_664";
export const PREFS_EVENT_664 = "hopetsit:notif-prefs-664";

// ───────────── réglages ─────────────
type Cached = { who: string; prefs: NotifPrefs664 };
// La personne, pas le profil : le réglage est commun aux 3 profils (même e-mail).
const who = () => String(getStoredUser()?.email || getStoredUser()?.id || "").toLowerCase();
const clean = (p: Partial<NotifPrefs664> | null | undefined): NotifPrefs664 => ({
  sound: SOUNDS_664.includes(p?.sound as NotifSound664) ? (p!.sound as NotifSound664) : DEFAULTS.sound,
  categories: p?.categories && typeof p.categories === "object" ? p.categories : {},
  email: p?.email !== false,
});
function store(prefs: NotifPrefs664) {
  try { window.localStorage.setItem(KEY, JSON.stringify({ who: who(), prefs } satisfies Cached)); } catch { /* stockage refusé */ }
  try { window.dispatchEvent(new Event(PREFS_EVENT_664)); } catch { /* ancien navigateur */ }
}
/** Dernier réglage connu de cette personne sur ce navigateur ; null si on ne l'a jamais lu. */
export function cachedPrefs664(): NotifPrefs664 | null {
  try {
    const c = JSON.parse(window.localStorage.getItem(KEY) || "null") as Cached | null;
    return c && c.who && c.who === who() ? clean(c.prefs) : null;
  } catch { return null; }
}
/** Relit le réglage du compte (il a pu changer dans l'app). Lève l'erreur : l'appelant décide quoi montrer. */
export async function loadPrefs664(): Promise<NotifPrefs664> {
  const me = who();
  const p = clean(await getNotifPrefs664());
  if (me === who()) store(p); // le compte a changé pendant la lecture : on n'écrit pas chez l'autre
  return p;
}
export async function chooseSound664(sound: NotifSound664): Promise<NotifPrefs664> {
  const p = clean(await saveNotifSound664(sound));
  store(p);
  return p;
}
/** E-mail oui / non. Un serveur qui ne renvoie pas ce qu'on lui a demandé n'a rien enregistré : on lève l'erreur. */
export async function chooseEmail664(email: boolean): Promise<NotifPrefs664> {
  const raw = await saveNotifEmail664(email);
  if (typeof raw?.email !== "boolean" || raw.email !== email) throw new Error("email_not_saved");
  const p = clean(raw);
  store(p);
  return p;
}
/** La personne a coupé cette catégorie dans ses réglages : ni bannière ni son (la liste garde l'avis). */
export function categoryOn664(cat: NotifCategory664): boolean { return cachedPrefs664()?.categories?.[cat] !== false; }

// ───────────── lecture ─────────────
type Ctx = AudioContext;
let ctx: Ctx | null = null;
const buffers = new Map<string, Promise<AudioBuffer>>();
let current: AudioBufferSourceNode | null = null;

function audio(): Ctx | null {
  if (typeof window === "undefined") return null;
  if (ctx && ctx.state !== "closed") return ctx;
  const C = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!C) return null;
  try { ctx = new C(); } catch { ctx = null; }
  return ctx;
}
function buffer(c: Ctx, url: string): Promise<AudioBuffer> {
  const hit = buffers.get(url);
  if (hit) return hit;
  const p = fetch(url).then((r) => { if (!r.ok) throw new Error(`son ${r.status}`); return r.arrayBuffer(); })
    // Forme à rappels : Safari < 14.1 ne renvoie pas de promesse.
    .then((raw) => new Promise<AudioBuffer>((ok, ko) => { void c.decodeAudioData(raw, ok, ko); }));
  buffers.set(url, p);
  p.catch(() => buffers.delete(url)); // un échec de réseau se réessaie au prochain son
  return p;
}
const running = (c: Ctx) => c.state === "running";

/** À poser une fois : le premier geste dans la page débloque l'audio (et le reprend après une mise en veille). */
export function armSoundUnlock664(): () => void {
  const go = () => {
    const c = audio();
    if (!c) return;
    if (!running(c)) void c.resume().catch(() => { /* réessayé au geste suivant */ });
    const f = SOUND_FILE_664[(cachedPrefs664() || DEFAULTS).sound];
    if (f) void buffer(c, f).catch(() => { /* réessayé au moment de jouer */ });
  };
  const evs = ["pointerdown", "keydown", "touchend"] as const;
  evs.forEach((e) => window.addEventListener(e, go, { passive: true }));
  return () => evs.forEach((e) => window.removeEventListener(e, go));
}

export type PlayResult664 = "played" | "vibrated" | "silent" | "blocked" | "failed";
/** Joue UN son (celui d'avant s'arrête). `gesture` : appelé depuis un clic (« Écouter »), donc autorisé à débloquer. */
export async function playSound664(sound: NotifSound664, o: { gesture?: boolean } = {}): Promise<PlayResult664> {
  if (sound === "silent") return "silent";
  if (sound === "vibrate") {
    try { return typeof navigator.vibrate === "function" && navigator.vibrate([220, 120, 260]) ? "vibrated" : "silent"; } catch { return "silent"; }
  }
  const url = SOUND_FILE_664[sound];
  const c = audio();
  if (!url || !c) return "failed";
  try {
    if (!running(c)) {
      // Sans geste, `resume()` reste en attente pour toujours : on n'attend pas plus de 250 ms (son perdu, jamais en retard).
      const ready = c.resume().then(() => running(c), () => false);
      const okNow = await Promise.race([ready, new Promise<boolean>((r) => setTimeout(() => r(running(c)), o.gesture ? 1500 : 250))]);
      if (!okNow) return "blocked";
    }
    const b = await buffer(c, url);
    if (!running(c)) return "blocked";
    try { current?.stop(); } catch { /* déjà fini */ }
    const src = c.createBufferSource();
    src.buffer = b;
    src.connect(c.destination);
    current = src;
    src.start();
    return "played";
  } catch { return "failed"; }
}

// ───────────── une seule fois par événement ─────────────
const SEEN = "hps_notif_seen_664";
/** Vrai pour le PREMIER onglet qui réclame cet événement : deux onglets ouverts = une bannière et un son, pas deux. */
export async function claimEvent664(key: string): Promise<boolean> {
  const take = () => {
    try {
      const list = JSON.parse(window.localStorage.getItem(SEEN) || "[]") as string[];
      if (Array.isArray(list) && list.includes(key)) return false;
      window.localStorage.setItem(SEEN, JSON.stringify([...(Array.isArray(list) ? list : []), key].slice(-80)));
      return true;
    } catch { return true; } // sans stockage, l'onglet se débrouille seul
  };
  const locks = (navigator as Navigator & { locks?: LockManager }).locks;
  try { if (locks?.request) return await locks.request(SEEN, async () => take()); } catch { /* verrou refusé */ }
  return take();
}
