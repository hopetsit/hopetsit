// 667 (LEO, 17/12/2026) — LES MESSAGES AUTOMATIQUES DU CHAT, DANS LA LANGUE DE CELUI QUI LIT.
// Cas réel (Craig ↔ Alex, Dallas) : le serveur écrit le texte UNE fois, en français ou dans la langue du propriétaire ;
// le site affichait ce texte brut. Le TYPE du message, lui, est enregistré (`metadata.kind`) : on affiche le texte du type
// dans la langue affichée, comme l'app (chat_models.dart › systemDisplayText). Rien n'est modifié en base.
//   · anciens messages sans `metadata` : reconnus à leur texte, parmi tous ceux que le serveur a écrits depuis avril ;
//   · aperçus de la liste (« Sent a photo », « 🎤 Message vocal »…) : même traitement, par `lastMessageKind` ou par le texte ;
//   · un type inconnu (nouveau serveur) reste lisible : on montre le texte du serveur.
// Pur, testé par scripts/test-chat667.mjs.
import { help669 } from "./i18n/help669";
import { u667 } from "./i18n/us667";
import { clockText663 } from "./clock663";
import { day667, daySpan667, date667 } from "./fmt667";

export type SysKind667 = "payment_confirmed" | "rendezvous_prompt";
const KEY: Record<SysKind667, "sys_paid" | "sys_meet"> = { payment_confirmed: "sys_paid", rendezvous_prompt: "sys_meet" };
const isKind = (k: string): k is SysKind667 => k === "payment_confirmed" || k === "rendezvous_prompt";

/** Texte comparable : sans émoji, sans espaces doubles, apostrophes et tirets unifiés, minuscules. */
const norm = (s: unknown) => String(s ?? "").replace(/[\u{1F000}-\u{1FAFF}☀-➿️]/gu, "").replace(/[’‘`]/g, "'").replace(/[—–]/g, "-").replace(/\s+/g, " ").trim().toLowerCase();

/** Tous les textes écrits par le serveur (bookingController et airwallexWebhookController), une ligne par texte. */
const WRITTEN: Record<SysKind667, string[]> = {
  payment_confirmed: [
    "Paiement confirmé. La réservation est active — vous pouvez désormais discuter ici.",
    "Paiement confirmé. La réservation est active — tu peux désormais discuter ici.",
    "Payment confirmed. Your booking is active — you can now chat here.",
    "Pago confirmado. La reserva está activa — ya pueden hablar aquí.",
    "Zahlung bestätigt. Die Buchung ist aktiv — ihr könnt jetzt hier chatten.",
    "Pagamento confermato. La prenotazione è attiva — potete ora chattare qui.",
    "Pagamento confirmado. A reserva está ativa — já podem conversar aqui.",
    // serveur 667 (services/paymentChatMessages667.js)
    "Paiement confirmé. La réservation est active, tu peux maintenant discuter ici.",
    "Payment confirmed. Your booking is active. You can now chat here.",
    "Pago confirmado. La reserva está activa y ya puedes hablar aquí.",
    "Zahlung bestätigt. Die Buchung ist aktiv, du kannst jetzt hier chatten.",
    "Pagamento confermato. La prenotazione è attiva, ora puoi scrivere qui.",
    "Pagamento confirmado. A reserva está ativa e já podes conversar aqui.",
    "결제가 완료됐어요. 예약이 확정되어 여기서 채팅할 수 있어요.",
    "お支払いが完了しました。予約が有効になり、ここでチャットできます。",
    "Płatność potwierdzona. Rezerwacja jest aktywna, możesz teraz pisać tutaj.",
  ],
  rendezvous_prompt: [
    "Bonjour ! Discutons ici pour convenir du lieu et de l'heure de rencontre.",
    "Hello! Let's chat here to agree on the meeting place and time.",
    "¡Hola! Hablemos aquí para acordar el lugar y la hora del encuentro.",
    "Hallo! Lass uns hier den Treffpunkt und die Uhrzeit besprechen.",
    "Ciao! Parliamo qui per concordare il luogo e l'ora dell'incontro.",
    "Olá! Vamos conversar aqui para combinar o local e a hora do encontro.",
    "안녕하세요! 여기서 만날 장소와 시간을 정해요.",
    "こんにちは！こちらで待ち合わせ場所と時間を決めましょう。",
    "Cześć! Porozmawiajmy tutaj, aby ustalić miejsce i godzinę spotkania.",
  ],
};
const BY_TEXT = new Map<string, SysKind667>();
for (const k of Object.keys(WRITTEN) as SysKind667[]) for (const s of WRITTEN[k]) BY_TEXT.set(norm(s), k);

type Msg = { body?: string | null; senderRole?: string | null; type?: string | null; metadata?: Record<string, unknown> | null };

/** Message écrit par HoPetSit (jamais par une personne) ? */
export function isSystem667(m: Msg): boolean {
  if (String(m.senderRole || "").toLowerCase() === "system") return true;
  return isKind(String(m.metadata?.kind || ""));
}
/** Type connu du message automatique, sinon ''. Une personne qui recopie le texte n'est jamais traduite. */
export function systemKind667(m: Msg): SysKind667 | "" {
  const k = String(m.metadata?.kind || "");
  if (isKind(k)) return k;
  return isSystem667(m) ? BY_TEXT.get(norm(m.body)) || "" : "";
}
/** Texte à afficher : le type dans la langue du lecteur, sinon le texte reçu. */
export function messageText667(m: Msg, lang: string): string {
  const k = systemKind667(m);
  if (k) return u667(lang, KEY[k]);
  if (m.metadata?.kind === "help_asked_669") return help669(lang, "help669_asked", String(m.metadata.name || ""));
  return String(m.body || "");
}

/** Réservation liée au message (24 caractères hexadécimaux), '' sinon. */
export function systemBooking667(m: Msg): string {
  const id = String(m.metadata?.bookingId || "");
  return systemKind667(m) && /^[a-f0-9]{24}$/i.test(id) ? id : "";
}

/** Créneau de la réservation, à l'heure du LIEU : « Sat, Dec 20 · 8:00 PM », « Dec 18 – Dec 20, 2026 ». '' si inconnu. */
export function systemSlot667(m: Msg, lang: string): string {
  const md = m.metadata || {};
  if (!systemKind667(m)) return "";
  const sd = String(md.serviceDay || "");
  const ed = String(md.endDay || "");
  const ok = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d);
  if (ok(sd) && ok(ed) && ed > sd) return daySpan667(sd, ed, lang, { startDay: sd, endDay: ed });
  const day = ok(sd) ? day667(sd, lang, { weekday: true, year: false }) : date667(md.startDate, lang, { weekday: true, year: false });
  if (!day) return "";
  // « 7:45 PM » ou « 19:45 » : l'heure écrite par le serveur est celle du lieu de la garde.
  const t = /^\s*(\d{1,2})[:hH](\d{2})?\s*([AaPp])?/.exec(String(md.timeSlot || ""));
  if (!t) return day;
  let h = Number(t[1]);
  const ap = (t[3] || "").toLowerCase();
  if (ap === "p" && h < 12) h += 12;
  if (ap === "a" && h === 12) h = 0;
  const time = clockText663(h, Number(t[2] || 0), lang);
  return time ? `${day} · ${time}` : day;
}

/** Aperçu dans la liste des conversations. `follow` = « Demande de suivi en direct » dans la langue. */
export function previewText667(c: { lastMessage?: string | null; lastMessageKind?: string | null }, lang: string, follow = ""): string {
  const raw = String(c.lastMessage || "");
  const photo = u667(lang, "k_photo"), video = u667(lang, "k_video"), file = u667(lang, "k_file");
  const voice = u667(lang, "k_voice"), address = u667(lang, "k_address");
  // Le texte d'abord : le serveur ne remet pas toujours `lastMessageKind` à jour (il peut dater du message d'avant).
  const n = norm(raw);
  const k = BY_TEXT.get(n);
  if (k) return u667(lang, KEY[k]);
  if (n === "sent a photo") return photo;
  if (n === "sent a video") return video;
  if (/^sent \d+ (photos|videos|attachments)$/.test(n) || n === "pièce jointe") return file;
  if (n === "message vocal") return voice;
  if (n === "adresse partagée") return address;
  if (n === "demande de suivi en direct") return follow || raw;
  const kind = String(c.lastMessageKind || "");
  // Rencontre gratuite : le serveur écrit l'aperçu dans la langue de l'AUTRE personne → un mot, dans la mienne.
  if (kind === "pre_meet_667") return u667(lang, "k_meet");
  if (isKind(kind)) return u667(lang, KEY[kind]);
  if (raw) return raw;
  return { image: photo, video, audio: voice, voice, phone_share: u667(lang, "k_phone"), address_share: address, attachment: file }[kind] || "";
}
