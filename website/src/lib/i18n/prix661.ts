// 661 (prompt de Daniel du 09/12/2026, §5) — « Prix de la prestation » dans les formulaires de publication du site
// (accueil / pages villes / /demande / /request = ParisHeroForm, et /posts/create) + confirmations.
// Mêmes mots que l'app (frontend/lib/localization/v565/price661_i18n.dart, dem661_step1_fixed, fees : « Frais de service »).
import type { Lang } from "./langs";

type K661 =
  | "title" | "sub" | "empty" | "row_price" | "row_fee" | "row_total" | "note" | "more" | "hint"
  | "done_fixed" | "conf_fixed";

const P661: Record<Lang, Record<K661, string>> = {
  fr: {
    title: "Prix de la prestation",
    sub: "C'est ce que touchera ton gardien ou ton promeneur pour toute la demande. Les frais de service s'ajoutent.",
    empty: "Facultatif : laisse vide si tu préfères recevoir leurs propositions de prix.",
    row_price: "Prix de la prestation", row_fee: "Frais de service", row_total: "Total à payer",
    note: "Tu ne paies qu'après avoir choisi quelqu'un.",
    more: "Préciser (horaires, prix, voiture)",
    hint: "Ex. 20",
    done_fixed: "Ils postulent à ton prix ({price}). Tu reçois leurs réponses par e-mail — tu choisis, tu paies, annulation gratuite jusqu'à 72 h avant.",
    conf_fixed: "Ils postulent à ton prix : {price} (prix de la prestation).",
  },
  en: {
    title: "Price of the service",
    sub: "This is what your sitter or walker will receive for the whole request. The service fee is added.",
    empty: "Optional: leave it empty if you'd rather receive their price offers.",
    row_price: "Price of the service", row_fee: "Service fee", row_total: "Total to pay",
    note: "You only pay after you have chosen someone.",
    more: "Add details (hours, price, car)",
    hint: "e.g. 20",
    done_fixed: "They apply at your price ({price}). You get their replies by email — you choose, you pay, free cancellation up to 72 hours before.",
    conf_fixed: "They apply at your price: {price} (price of the service).",
  },
  es: {
    title: "Precio del servicio",
    sub: "Es lo que recibirá tu cuidador o paseador por toda la solicitud. Se añaden los gastos de servicio.",
    empty: "Opcional: déjalo vacío si prefieres recibir sus propuestas de precio.",
    row_price: "Precio del servicio", row_fee: "Gastos de servicio", row_total: "Total a pagar",
    note: "Solo pagas después de elegir a alguien.",
    more: "Precisar (horario, precio, coche)",
    hint: "Ej. 20",
    done_fixed: "Se postulan a tu precio ({price}). Recibes sus respuestas por correo: tú eliges, tú pagas, cancelación gratuita hasta 72 h antes.",
    conf_fixed: "Se postulan a tu precio: {price} (precio del servicio).",
  },
  de: {
    title: "Preis der Leistung",
    sub: "Das erhält dein Sitter oder Gassigeher für die gesamte Anfrage. Die Servicegebühr kommt hinzu.",
    empty: "Optional: lass es leer, wenn du lieber ihre Preisvorschläge bekommst.",
    row_price: "Preis der Leistung", row_fee: "Servicegebühr", row_total: "Zu zahlen",
    note: "Du zahlst erst, nachdem du jemanden ausgewählt hast.",
    more: "Details angeben (Zeiten, Preis, Auto)",
    hint: "z. B. 20",
    done_fixed: "Sie bewerben sich zu deinem Preis ({price}). Ihre Antworten kommen per E-Mail – du wählst, du zahlst, kostenlose Stornierung bis 72 h vorher.",
    conf_fixed: "Sie bewerben sich zu deinem Preis: {price} (Preis der Leistung).",
  },
  it: {
    title: "Prezzo del servizio",
    sub: "È quanto riceverà il tuo pet sitter o dog walker per tutta la richiesta. Si aggiungono i costi di servizio.",
    empty: "Facoltativo: lascia vuoto se preferisci ricevere le loro proposte di prezzo.",
    row_price: "Prezzo del servizio", row_fee: "Costi di servizio", row_total: "Totale da pagare",
    note: "Paghi solo dopo aver scelto qualcuno.",
    more: "Aggiungi dettagli (orari, prezzo, auto)",
    hint: "Es. 20",
    done_fixed: "Si candidano al tuo prezzo ({price}). Ricevi le risposte via e-mail: scegli tu, paghi tu, cancellazione gratuita fino a 72 h prima.",
    conf_fixed: "Si candidano al tuo prezzo: {price} (prezzo del servizio).",
  },
  pt: {
    title: "Preço do serviço",
    sub: "É o que o teu pet sitter ou passeador vai receber por todo o pedido. A taxa de serviço é acrescentada.",
    empty: "Opcional: deixa vazio se preferires receber as propostas de preço deles.",
    row_price: "Preço do serviço", row_fee: "Taxa de serviço", row_total: "Total a pagar",
    note: "Só pagas depois de escolheres alguém.",
    more: "Detalhar (horários, preço, carro)",
    hint: "Ex.: 20",
    done_fixed: "Candidatam-se ao teu preço ({price}). Recebes as respostas por e-mail — escolhes, pagas, cancelamento gratuito até 72 h antes.",
    conf_fixed: "Candidatam-se ao teu preço: {price} (preço do serviço).",
  },
  ko: {
    title: "서비스 가격",
    sub: "요청 전체에 대해 펫시터 또는 산책 도우미가 받는 금액입니다. 서비스 수수료가 더해집니다.",
    empty: "선택 사항: 가격 제안을 받고 싶다면 비워 두세요.",
    row_price: "서비스 가격", row_fee: "서비스 수수료", row_total: "결제할 총액",
    note: "누군가를 선택한 후에만 결제합니다.",
    more: "자세히 (시간, 가격, 차량)",
    hint: "예: 20000",
    done_fixed: "내가 정한 가격({price})으로 지원해요. 답변은 이메일로 받아요. 직접 선택하고 결제하며, 72시간 전까지 무료 취소할 수 있어요.",
    conf_fixed: "내가 정한 가격으로 지원해요: {price} (서비스 가격).",
  },
  ja: {
    title: "サービスの料金",
    sub: "依頼全体に対してシッターまたは散歩代行者が受け取る金額です。サービス手数料が加算されます。",
    empty: "任意：料金の提案を受け取りたい場合は空欄のままにしてください。",
    row_price: "サービスの料金", row_fee: "サービス手数料", row_total: "お支払い合計",
    note: "誰かを選んだ後にのみお支払いいただきます。",
    more: "詳細を入力（時間・料金・車）",
    hint: "例：2000",
    done_fixed: "あなたの料金（{price}）で応募が届きます。返信はメールでお届けします。選ぶのも支払うのもあなたです。72時間前まで無料でキャンセルできます。",
    conf_fixed: "あなたの料金で応募が届きます：{price}（サービスの料金）。",
  },
  pl: {
    title: "Cena usługi",
    sub: "Tyle otrzyma Twój opiekun lub wyprowadzacz psów za całe zlecenie. Doliczana jest opłata serwisowa.",
    empty: "Opcjonalnie: zostaw puste, jeśli wolisz dostać ich propozycje cen.",
    row_price: "Cena usługi", row_fee: "Opłata serwisowa", row_total: "Do zapłaty",
    note: "Płacisz dopiero po wybraniu kogoś.",
    more: "Doprecyzuj (godziny, cena, samochód)",
    hint: "Np. 80",
    done_fixed: "Zgłaszają się po Twojej cenie ({price}). Odpowiedzi dostajesz e-mailem — wybierasz, płacisz, bezpłatne anulowanie do 72 h przed.",
    conf_fixed: "Zgłaszają się po Twojej cenie: {price} (cena usługi).",
  },
};

export function x661(lang: Lang | string, k: K661): string {
  const d = (P661 as Record<string, Record<K661, string>>)[lang] || P661.en;
  return d[k] || P661.en[k];
}
export const PRIX661_LANGS = Object.keys(P661);
