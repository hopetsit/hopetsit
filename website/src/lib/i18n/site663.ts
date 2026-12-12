// 663 (LEO, 12/12/2026 — cahier de Daniel après l'essai sur deux téléphones) — mots PROPRES AU SITE du build 663.
// Tout ce qui existe dans l'app vient de app663.ts (recopié de l'app, mot pour mot : `w663(lang, clé)` dans
// lib/slot663.ts). Ici, seulement ce que l'app ne dit pas de la même façon : la ligne du lieu, les oublis du
// formulaire du site, le refus « trop loin » côté propriétaire. 9 langues, tutoiement en français.
// {km}, {max}, {place} et {price} sont des variables : ne jamais les traduire.
import type { Lang } from "./langs";

type D = Record<string, string>;

export const SITE_663: Record<Lang, D> = {
  fr: {
    pay_price: "Payer {price}",
    pay_now_note: "Si tu paies maintenant, tu paies le prix affiché ({price}), pas celui que tu as proposé.",
    change: "Changer",
    miss_day: "Choisis le jour de la promenade 📅",
    miss_time: "Choisis l'heure de départ 🕒",
    miss_duration: "Choisis la durée de la promenade ⏱️",
    w_day: "le jour",
    w_duration: "la durée",
    place_title: "Lieu de ta demande",
    place_use_gps: "Utiliser ma position",
    place_none: "Indique ton code postal ou ta ville juste en dessous.",
    place_denied: "Position non partagée : indique ton code postal ou ta ville.",
    too_far_owner: "Ce candidat est à {km} km de ta demande. La limite est de {max} km.",
    slot_shifted: "Départ recalé à l'heure la plus proche possible.",
  },
  en: {
    pay_price: "Pay {price}",
    pay_now_note: "If you pay now, you pay the price shown ({price}), not the one you offered.",
    change: "Change",
    miss_day: "Pick the day of the walk 📅",
    miss_time: "Pick the start time 🕒",
    miss_duration: "Pick the walk length ⏱️",
    w_day: "the day",
    w_duration: "the length",
    place_title: "Where your request is",
    place_use_gps: "Use my location",
    place_none: "Enter your ZIP code or city just below.",
    place_denied: "Location not shared: enter your ZIP code or city.",
    too_far_owner: "This candidate is {km} km from your request. The limit is {max} km.",
    slot_shifted: "Start moved to the earliest possible time.",
  },
  es: {
    pay_price: "Pagar {price}",
    pay_now_note: "Si pagas ahora, pagas el precio mostrado ({price}), no el que has propuesto.",
    change: "Cambiar",
    miss_day: "Elige el día del paseo 📅",
    miss_time: "Elige la hora de salida 🕒",
    miss_duration: "Elige la duración del paseo ⏱️",
    w_day: "el día",
    w_duration: "la duración",
    place_title: "Lugar de tu solicitud",
    place_use_gps: "Usar mi ubicación",
    place_none: "Indica tu código postal o tu ciudad justo debajo.",
    place_denied: "Ubicación no compartida: indica tu código postal o tu ciudad.",
    too_far_owner: "Este candidato está a {km} km de tu solicitud. El límite es de {max} km.",
    slot_shifted: "Salida ajustada a la hora más próxima posible.",
  },
  de: {
    pay_price: "{price} bezahlen",
    pay_now_note: "Wenn du jetzt bezahlst, zahlst du den angezeigten Preis ({price}), nicht den von dir vorgeschlagenen.",
    change: "Ändern",
    miss_day: "Wähle den Tag des Spaziergangs 📅",
    miss_time: "Wähle die Startzeit 🕒",
    miss_duration: "Wähle die Dauer des Spaziergangs ⏱️",
    w_day: "der Tag",
    w_duration: "die Dauer",
    place_title: "Ort deiner Anfrage",
    place_use_gps: "Meinen Standort verwenden",
    place_none: "Gib direkt darunter deine Postleitzahl oder deinen Ort an.",
    place_denied: "Standort nicht freigegeben: Gib deine Postleitzahl oder deinen Ort an.",
    too_far_owner: "Dieser Bewerber ist {km} km von deiner Anfrage entfernt. Die Grenze liegt bei {max} km.",
    slot_shifted: "Start auf die frühestmögliche Uhrzeit verschoben.",
  },
  it: {
    pay_price: "Paga {price}",
    pay_now_note: "Se paghi adesso, paghi il prezzo indicato ({price}), non quello che hai proposto.",
    change: "Cambia",
    miss_day: "Scegli il giorno della passeggiata 📅",
    miss_time: "Scegli l'orario di partenza 🕒",
    miss_duration: "Scegli la durata della passeggiata ⏱️",
    w_day: "il giorno",
    w_duration: "la durata",
    place_title: "Luogo della tua richiesta",
    place_use_gps: "Usa la mia posizione",
    place_none: "Indica il tuo CAP o la tua città qui sotto.",
    place_denied: "Posizione non condivisa: indica il tuo CAP o la tua città.",
    too_far_owner: "Questo candidato è a {km} km dalla tua richiesta. Il limite è di {max} km.",
    slot_shifted: "Partenza spostata al primo orario possibile.",
  },
  pt: {
    pay_price: "Pagar {price}",
    pay_now_note: "Se pagares agora, pagas o preço indicado ({price}), não o que propuseste.",
    change: "Alterar",
    miss_day: "Escolhe o dia do passeio 📅",
    miss_time: "Escolhe a hora de partida 🕒",
    miss_duration: "Escolhe a duração do passeio ⏱️",
    w_day: "o dia",
    w_duration: "a duração",
    place_title: "Local do teu pedido",
    place_use_gps: "Usar a minha localização",
    place_none: "Indica o teu código postal ou a tua cidade logo abaixo.",
    place_denied: "Localização não partilhada: indica o teu código postal ou a tua cidade.",
    too_far_owner: "Este candidato está a {km} km do teu pedido. O limite é de {max} km.",
    slot_shifted: "Partida ajustada para a hora mais próxima possível.",
  },
  ko: {
    pay_price: "{price} 결제하기",
    pay_now_note: "지금 결제하면 제안한 금액이 아니라 표시된 금액({price})으로 결제돼요.",
    change: "변경",
    miss_day: "산책 날짜를 선택해 주세요 📅",
    miss_time: "출발 시간을 선택해 주세요 🕒",
    miss_duration: "산책 시간을 선택해 주세요 ⏱️",
    w_day: "날짜",
    w_duration: "산책 시간",
    place_title: "요청 장소",
    place_use_gps: "내 위치 사용",
    place_none: "바로 아래에 우편번호나 도시를 입력해 주세요.",
    place_denied: "위치가 공유되지 않았어요. 우편번호나 도시를 입력해 주세요.",
    too_far_owner: "이 지원자는 요청 장소에서 {km} km 떨어져 있어요. 한도는 {max} km예요.",
    slot_shifted: "출발 시간이 가능한 가장 빠른 시간으로 조정되었어요.",
  },
  ja: {
    pay_price: "{price}を支払う",
    pay_now_note: "今支払うと、提案した金額ではなく表示中の金額（{price}）での支払いになります。",
    change: "変更",
    miss_day: "散歩の日を選んでください 📅",
    miss_time: "出発時刻を選んでください 🕒",
    miss_duration: "散歩の長さを選んでください ⏱️",
    w_day: "日付",
    w_duration: "散歩の長さ",
    place_title: "リクエストの場所",
    place_use_gps: "現在地を使う",
    place_none: "すぐ下に郵便番号または市区町村を入力してください。",
    place_denied: "位置情報が共有されていません。郵便番号または市区町村を入力してください。",
    too_far_owner: "この応募者は募集場所から{km} km離れています。上限は{max} kmです。",
    slot_shifted: "出発時刻を最も早い時刻に調整しました。",
  },
  pl: {
    pay_price: "Zapłać {price}",
    pay_now_note: "Jeśli zapłacisz teraz, zapłacisz widoczną cenę ({price}), a nie tę, którą zaproponowałeś.",
    change: "Zmień",
    miss_day: "Wybierz dzień spaceru 📅",
    miss_time: "Wybierz godzinę wyjścia 🕒",
    miss_duration: "Wybierz długość spaceru ⏱️",
    w_day: "dzień",
    w_duration: "długość",
    place_title: "Miejsce Twojego ogłoszenia",
    place_use_gps: "Użyj mojej lokalizacji",
    place_none: "Podaj kod pocztowy lub miasto tuż poniżej.",
    place_denied: "Lokalizacja nie została udostępniona: podaj kod pocztowy lub miasto.",
    too_far_owner: "Ten kandydat jest {km} km od Twojego ogłoszenia. Limit to {max} km.",
    slot_shifted: "Wyjście przesunięte na najbliższą możliwą godzinę.",
  },
};

/** Mot propre au site (repli : français). */
export function s663(lang: Lang | string, key: string, vars?: Record<string, string | number>): string {
  const l = (lang in SITE_663 ? lang : "fr") as Lang;
  let s = SITE_663[l][key] ?? SITE_663.fr[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

/** Limite de candidature par défaut (km) : la même que le serveur (applicationDistance1610.DEFAULT_MAX_KM, 250 km
 *  depuis le 12/12/2026) et que l'app (kApplyMaxKm617). Sert seulement de repli quand le serveur ne dit rien. */
export const APPLY_MAX_KM_663 = 250;

/** Limite donnée par le serveur (`applyMaxKm` d'une liste, `limitKm` d'un refus) → km utilisables ; illisible → 250. */
export function applyMaxKm663(v: unknown): number {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN;
  if (!Number.isFinite(n) || n < 0) return APPLY_MAX_KM_663;
  if (n === 0) return 500; // refus coupé côté serveur : le plafond des curseurs de l'app
  return Math.min(500, Math.max(10, n));
}

/** Distance lisible : entier au-delà de 10 km, une décimale en dessous. '' si inconnue. */
function kmText663(v: unknown): string {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN;
  if (!Number.isFinite(n) || n <= 0) return "";
  return n >= 10 ? String(Math.round(n)) : String(Math.round(n * 10) / 10).replace(".", ",");
}

/** Refus « trop loin » côté PROPRIÉTAIRE (il choisit un candidat) : « Ce candidat est à 312 km de ta demande. La
 *  limite est de 250 km. » quand le serveur donne la distance (`km`) ; sinon la phrase d'avant (`fallback`). */
export function tooFarOwner663(lang: string, details: Record<string, unknown>, fallback: string): string {
  const km = kmText663(details.km);
  return km ? s663(lang, "too_far_owner", { km, max: applyMaxKm663(details.limitKm) }) : fallback;
}

/** Refus « trop loin » côté PRESTATAIRE (il postule) : mêmes mots que l'app (pm663_too_far_*), avec la distance et la
 *  limite que le serveur vient de donner. `w` = lecteur des textes de l'app (lib/slot663.w663). */
export function tooFarProvider663(lang: string, details: Record<string, unknown>, w: (lang: string, key: string, vars?: Record<string, string | number>) => string): string {
  const km = kmText663(details.km);
  const hasLimit = details.limitKm !== undefined && details.limitKm !== null && String(details.limitKm).trim() !== "";
  const max = applyMaxKm663(details.limitKm);
  if (km) return w(lang, "pm663_too_far_body", { km, max });
  return hasLimit ? w(lang, "pm663_too_far_body_nokm", { max }) : w(lang, "pm663_too_far_plain");
}
