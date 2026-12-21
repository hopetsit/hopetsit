// 21/12/2026 (LEO, contrat BOB `CONTRAT_HESITATION_2112.md`, ordre de Daniel « site et app de suite ») —
// carte « Qu'est-ce qui vous retient ? » en tête des candidats du propriétaire. 9 langues, fichier autonome :
// `hz2112(lang, clé)`. Textes du contrat (vouvoiement, comme l'app), à l'identique de l'app.
// ⚠️ Réponse « prix » : sur le site, la proposition de prix n'existe PAS dans le chat (seulement « Proposer mon
// prix » sous la carte du candidat, page /application/<id>) → phrase de repli du contrat : « le prix se discute
// dans le chat avant de payer » (chat gratuit avant paiement : chatAccess, phase de lancement).
import type { Lang } from "./langs";

export type Hesitation2112Key = "title" | "price" | "trust" | "dates" | "searching" | "close" | "a_price" | "a_trust" | "a_dates" | "a_searching";

const T: Record<Lang, Record<Hesitation2112Key, string>> = {
  fr: {
    title: "Qu'est-ce qui te retient ?",
    price: "Le prix", trust: "La confiance", dates: "Les dates", searching: "Je regarde encore", close: "Fermer",
    a_price: "Écris au candidat : le prix se discute dans le chat avant de payer.",
    a_trust: "Ton paiement reste bloqué par HoPetSit jusqu'à la fin du service.",
    a_dates: "Écris au candidat pour ajuster les dates avant de réserver.",
    a_searching: "Merci ! Tes candidats restent ici.",
  },
  en: {
    title: "What's holding you back?",
    price: "The price", trust: "Trust", dates: "The dates", searching: "Still looking", close: "Close",
    a_price: "Message the candidate: you can discuss the price in the chat before you pay.",
    a_trust: "Your payment stays held by HoPetSit until the pet care is over.",
    a_dates: "Message the candidate to adjust the dates before you book.",
    a_searching: "Thanks! Your candidates stay right here.",
  },
  es: {
    title: "¿Qué le frena?",
    price: "El precio", trust: "La confianza", dates: "Las fechas", searching: "Sigo mirando", close: "Cerrar",
    a_price: "Escriba al candidato: el precio se habla en el chat antes de pagar.",
    a_trust: "Su pago queda retenido por HoPetSit hasta el final del cuidado.",
    a_dates: "Escriba al candidato para ajustar las fechas antes de reservar.",
    a_searching: "¡Gracias! Sus candidatos siguen aquí.",
  },
  de: {
    title: "Was hält Sie zurück?",
    price: "Der Preis", trust: "Das Vertrauen", dates: "Die Termine", searching: "Ich schaue noch", close: "Schließen",
    a_price: "Schreiben Sie dem Kandidaten: Über den Preis sprechen Sie im Chat, bevor Sie zahlen.",
    a_trust: "Ihre Zahlung bleibt bis zum Ende der Betreuung bei HoPetSit blockiert.",
    a_dates: "Schreiben Sie dem Kandidaten, um die Termine vor der Buchung anzupassen.",
    a_searching: "Danke! Ihre Kandidaten bleiben hier.",
  },
  it: {
    title: "Cosa la trattiene?",
    price: "Il prezzo", trust: "La fiducia", dates: "Le date", searching: "Sto ancora guardando", close: "Chiudi",
    a_price: "Scriva al candidato: il prezzo si discute in chat prima di pagare.",
    a_trust: "Il suo pagamento resta bloccato da HoPetSit fino alla fine del servizio.",
    a_dates: "Scriva al candidato per sistemare le date prima di prenotare.",
    a_searching: "Grazie! I suoi candidati restano qui.",
  },
  pt: {
    title: "O que o está a travar?",
    price: "O preço", trust: "A confiança", dates: "As datas", searching: "Ainda estou a ver", close: "Fechar",
    a_price: "Escreva ao candidato: o preço discute-se no chat antes de pagar.",
    a_trust: "O seu pagamento fica retido pela HoPetSit até ao fim do serviço.",
    a_dates: "Escreva ao candidato para ajustar as datas antes de reservar.",
    a_searching: "Obrigado! Os seus candidatos continuam aqui.",
  },
  ko: {
    title: "무엇이 망설여지시나요?",
    price: "가격", trust: "신뢰", dates: "날짜", searching: "아직 둘러보는 중", close: "닫기",
    a_price: "지원자에게 메시지를 보내세요. 결제 전에 채팅에서 가격을 상의할 수 있어요.",
    a_trust: "결제 금액은 돌봄이 끝날 때까지 HoPetSit이 보관해요.",
    a_dates: "예약 전에 지원자에게 메시지를 보내 날짜를 조정하세요.",
    a_searching: "감사합니다! 지원자들은 여기 그대로 있어요.",
  },
  ja: {
    title: "何が気になっていますか？",
    price: "料金", trust: "信頼", dates: "日程", searching: "まだ検討中", close: "閉じる",
    a_price: "候補者にメッセージを送りましょう。お支払い前にチャットで料金を相談できます。",
    a_trust: "お支払いはお世話が終わるまでHoPetSitがお預かりします。",
    a_dates: "予約の前に候補者にメッセージして、日程を調整しましょう。",
    a_searching: "ありがとうございます！候補者はここに残っています。",
  },
  pl: {
    title: "Co Cię powstrzymuje?",
    price: "Cena", trust: "Zaufanie", dates: "Terminy", searching: "Jeszcze się rozglądam", close: "Zamknij",
    a_price: "Napisz do kandydata: o cenie porozmawiacie na czacie przed płatnością.",
    a_trust: "Twoja płatność jest zablokowana przez HoPetSit do końca opieki.",
    a_dates: "Napisz do kandydata, aby dopasować terminy przed rezerwacją.",
    a_searching: "Dziękujemy! Twoi kandydaci zostają tutaj.",
  },
};

export function hz2112(lang: Lang | string, key: Hesitation2112Key): string {
  const l = (lang in T ? lang : "fr") as Lang;
  return T[l][key] || T.fr[key];
}
