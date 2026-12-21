// 672 (LEO, 21/12/2026 — ordre de Daniel « et le web ») : les nouveautés de l'app 672 sur le site, 9 langues.
//   · `code_*`   : bloc « Code de remise » posé EN HAUT de la fiche et des cartes (mots de pam672_i18n.dart) ;
//   · `rev_*`    : carte « Avis reçu » du tableau de bord (mots de pam672_i18n.dart) ;
//   · `pay_*`    : après un paiement, « Voir la réservation » d'abord, « Discuter » et « Mes factures » ensuite ;
//   · `radius_*` : « Demandes à 20 km autour de toi · Changer » et le réglage de la distance dans le profil.
// `{name}` = prénom, `{km}` = distance, `{n}` = nombre.
import type { Lang } from "./langs";

type D = Record<string, string>;

const W672: Record<Lang, D> = {
  fr: {
    code_eyebrow: "Code de remise",
    rev_title: "Avis reçu", rev_from: "{name} t’a laissé un avis", rev_from_anon: "Tu as reçu un nouvel avis", rev_see: "Voir l’avis",
    rev_close: "J’ai vu", rev_stars: "{n} étoiles sur 5", rev_more: "+ {n} autres avis",
    pay_chat: "Discuter",
    radius_line: "Demandes à {km} km autour de toi", radius_change: "Changer",
    radius_title: "Distance des demandes", radius_sub: "Tu vois les demandes et reçois les alertes jusqu’à cette distance de chez toi.",
    radius_saved: "Enregistré", radius_err: "Enregistrement impossible. Réessaie.",
  },
  en: {
    code_eyebrow: "Handover code",
    rev_title: "New review", rev_from: "{name} left you a review", rev_from_anon: "You received a new review", rev_see: "See the review",
    rev_close: "Got it", rev_stars: "{n} stars out of 5", rev_more: "+ {n} more reviews",
    pay_chat: "Chat",
    radius_line: "Requests within {km} km of you", radius_change: "Change",
    radius_title: "Request distance", radius_sub: "You see requests and get alerts up to this distance from home.",
    radius_saved: "Saved", radius_err: "Couldn’t save. Try again.",
  },
  es: {
    code_eyebrow: "Código de entrega",
    rev_title: "Reseña recibida", rev_from: "{name} te dejó una reseña", rev_from_anon: "Has recibido una nueva reseña", rev_see: "Ver la reseña",
    rev_close: "Entendido", rev_stars: "{n} estrellas de 5", rev_more: "+ {n} reseñas más",
    pay_chat: "Chatear",
    radius_line: "Solicitudes a {km} km de ti", radius_change: "Cambiar",
    radius_title: "Distancia de las solicitudes", radius_sub: "Ves las solicitudes y recibes alertas hasta esta distancia de tu casa.",
    radius_saved: "Guardado", radius_err: "No se pudo guardar. Inténtalo de nuevo.",
  },
  de: {
    code_eyebrow: "Übergabecode",
    rev_title: "Neue Bewertung", rev_from: "{name} hat dir eine Bewertung hinterlassen", rev_from_anon: "Du hast eine neue Bewertung erhalten", rev_see: "Bewertung ansehen",
    rev_close: "Gesehen", rev_stars: "{n} von 5 Sternen", rev_more: "+ {n} weitere Bewertungen",
    pay_chat: "Chatten",
    radius_line: "Anfragen im Umkreis von {km} km", radius_change: "Ändern",
    radius_title: "Entfernung der Anfragen", radius_sub: "Du siehst Anfragen und bekommst Hinweise bis zu dieser Entfernung von zu Hause.",
    radius_saved: "Gespeichert", radius_err: "Speichern nicht möglich. Versuch es noch einmal.",
  },
  it: {
    code_eyebrow: "Codice di consegna",
    rev_title: "Recensione ricevuta", rev_from: "{name} ti ha lasciato una recensione", rev_from_anon: "Hai ricevuto una nuova recensione", rev_see: "Vedi la recensione",
    rev_close: "Ho visto", rev_stars: "{n} stelle su 5", rev_more: "+ altre {n} recensioni",
    pay_chat: "Chatta",
    radius_line: "Richieste entro {km} km da te", radius_change: "Cambia",
    radius_title: "Distanza delle richieste", radius_sub: "Vedi le richieste e ricevi gli avvisi fino a questa distanza da casa.",
    radius_saved: "Salvato", radius_err: "Salvataggio non riuscito. Riprova.",
  },
  pt: {
    code_eyebrow: "Código de entrega",
    rev_title: "Avaliação recebida", rev_from: "{name} deixou-te uma avaliação", rev_from_anon: "Recebeste uma nova avaliação", rev_see: "Ver a avaliação",
    rev_close: "Já vi", rev_stars: "{n} estrelas em 5", rev_more: "+ {n} outras avaliações",
    pay_chat: "Conversar",
    radius_line: "Pedidos a {km} km de ti", radius_change: "Alterar",
    radius_title: "Distância dos pedidos", radius_sub: "Vês os pedidos e recebes alertas até esta distância de casa.",
    radius_saved: "Guardado", radius_err: "Não foi possível guardar. Tenta outra vez.",
  },
  ko: {
    code_eyebrow: "인계 코드",
    rev_title: "새 후기", rev_from: "{name}님이 후기를 남겼어요", rev_from_anon: "새 후기를 받았어요", rev_see: "후기 보기",
    rev_close: "확인했어요", rev_stars: "5점 만점에 {n}점", rev_more: "+ 후기 {n}개 더",
    pay_chat: "대화하기",
    radius_line: "내 주변 {km}km 요청", radius_change: "변경",
    radius_title: "요청 거리", radius_sub: "집에서 이 거리 안의 요청을 보고 알림을 받아요.",
    radius_saved: "저장했어요", radius_err: "저장하지 못했어요. 다시 시도해 주세요.",
  },
  ja: {
    code_eyebrow: "お預けコード",
    rev_title: "レビューが届きました", rev_from: "{name}さんがレビューを書いてくれました", rev_from_anon: "新しいレビューが届きました", rev_see: "レビューを見る",
    rev_close: "確認しました", rev_stars: "5つ星中{n}つ星", rev_more: "+ ほか{n}件のレビュー",
    pay_chat: "チャットする",
    radius_line: "近く{km}kmの依頼", radius_change: "変更",
    radius_title: "依頼の距離", radius_sub: "自宅からこの距離までの依頼を表示し、お知らせを受け取ります。",
    radius_saved: "保存しました", radius_err: "保存できませんでした。もう一度お試しください。",
  },
  pl: {
    code_eyebrow: "Kod przekazania",
    rev_title: "Nowa opinia", rev_from: "Nowa opinia od: {name}", rev_from_anon: "Masz nową opinię", rev_see: "Zobacz opinię",
    rev_close: "Widzę", rev_stars: "{n} na 5 gwiazdek", rev_more: "+ {n} innych opinii",
    pay_chat: "Czat",
    radius_line: "Zlecenia do {km} km od ciebie", radius_change: "Zmień",
    radius_title: "Odległość zleceń", radius_sub: "Widzisz zlecenia i dostajesz powiadomienia do tej odległości od domu.",
    radius_saved: "Zapisano", radius_err: "Nie udało się zapisać. Spróbuj ponownie.",
  },
};

export function w672(lang: Lang | string, key: string, vars?: Record<string, string | number>): string {
  const L = (W672 as Record<string, D>)[lang] || W672.fr;
  let s = L[key] ?? W672.fr[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

export const W672_TABLE = W672;
