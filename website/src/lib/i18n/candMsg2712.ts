// 27/12/2026 (LEO pour SAM, ordre écrit de Daniel : « Oui, sur le site ») — le dernier message du candidat sur sa carte,
// et « Répondre » sur place. 9 langues, tutoiement, ton simple. Fichier autonome : `cm2712(lang, clé, { name })`.
// « Voir la conversation », « Fermer » et « Envoi… » reprennent les mots déjà sur la page (lib/i18n/cand3110).
import type { Lang } from "./langs";

export type CandMsg2712Key = "head" | "label" | "unread" | "more" | "less" | "reply" | "placeholder" | "send" | "sent" | "error";

const T: Record<Lang, Record<CandMsg2712Key, string>> = {
  fr: {
    head: "{name} t'a écrit", label: "Dernier message de {name}", unread: "Pas encore lu",
    more: "Lire la suite", less: "Réduire",
    reply: "Répondre à {name}", placeholder: "Ta réponse à {name}…", send: "Envoyer ma réponse",
    sent: "Réponse envoyée à {name}.", error: "Ta réponse n'est pas partie. Réessaie dans un instant.",
  },
  en: {
    head: "{name} wrote to you", label: "Latest message from {name}", unread: "Not read yet",
    more: "Read more", less: "Show less",
    reply: "Reply to {name}", placeholder: "Your reply to {name}…", send: "Send my reply",
    sent: "Reply sent to {name}.", error: "Your reply didn't go through. Try again in a moment.",
  },
  es: {
    head: "{name} te ha escrito", label: "Último mensaje de {name}", unread: "Aún sin leer",
    more: "Leer más", less: "Ver menos",
    reply: "Responder a {name}", placeholder: "Tu respuesta a {name}…", send: "Enviar mi respuesta",
    sent: "Respuesta enviada a {name}.", error: "Tu respuesta no se ha enviado. Inténtalo de nuevo en un momento.",
  },
  de: {
    head: "{name} hat dir geschrieben", label: "Letzte Nachricht von {name}", unread: "Noch nicht gelesen",
    more: "Weiterlesen", less: "Weniger anzeigen",
    reply: "{name} antworten", placeholder: "Deine Antwort an {name}…", send: "Antwort senden",
    sent: "Antwort an {name} gesendet.", error: "Deine Antwort wurde nicht gesendet. Versuch es gleich noch einmal.",
  },
  it: {
    head: "{name} ti ha scritto", label: "Ultimo messaggio di {name}", unread: "Non ancora letto",
    more: "Leggi tutto", less: "Riduci",
    reply: "Rispondi a {name}", placeholder: "La tua risposta a {name}…", send: "Invia la risposta",
    sent: "Risposta inviata a {name}.", error: "La tua risposta non è partita. Riprova tra un attimo.",
  },
  pt: {
    head: "{name} escreveu-te", label: "Última mensagem de {name}", unread: "Ainda por ler",
    more: "Ler mais", less: "Ver menos",
    reply: "Responder a {name}", placeholder: "A tua resposta a {name}…", send: "Enviar a minha resposta",
    sent: "Resposta enviada a {name}.", error: "A tua resposta não foi enviada. Tenta de novo daqui a pouco.",
  },
  pl: {
    head: "{name} pisze do Ciebie", label: "Ostatnia wiadomość: {name}", unread: "Jeszcze nieprzeczytana",
    more: "Czytaj dalej", less: "Zwiń",
    reply: "Odpowiedz", placeholder: "Twoja odpowiedź…", send: "Wyślij odpowiedź",
    sent: "Odpowiedź wysłana.", error: "Odpowiedź nie została wysłana. Spróbuj ponownie za chwilę.",
  },
  ko: {
    head: "{name}님이 메시지를 보냈어요", label: "{name}님의 최근 메시지", unread: "아직 읽지 않음",
    more: "더 보기", less: "접기",
    reply: "{name}님에게 답장하기", placeholder: "{name}님에게 보낼 답장…", send: "답장 보내기",
    sent: "{name}님에게 답장을 보냈어요.", error: "답장이 전송되지 않았어요. 잠시 후 다시 시도해 주세요.",
  },
  ja: {
    head: "{name}さんからのメッセージ", label: "{name}さんの最新メッセージ", unread: "未読",
    more: "続きを読む", less: "折りたたむ",
    reply: "{name}さんに返信する", placeholder: "{name}さんへの返信…", send: "返信を送る",
    sent: "{name}さんに返信を送りました。", error: "返信を送信できませんでした。少ししてからもう一度お試しください。",
  },
};

export function cm2712(lang: Lang | string, key: CandMsg2712Key, vars?: Record<string, string | number>): string {
  const d = T[lang as Lang] || T.fr;
  let s = d[key] ?? T.fr[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

/** Pour les contrôles : toutes les langues et toutes les clés. */
export const CAND_MSG_2712 = T;
