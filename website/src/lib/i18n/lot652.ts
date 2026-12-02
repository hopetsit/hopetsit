// 652 (LEO, ordre de Daniel du 02/12/2026 « corrige tout et build tout — app et web ») — mêmes changements que
// l'app (PROCHAIN_LOT_APP.md, points 1 et 2), côté SITE :
//   · la VILLE s'affiche sous le code postal (« 📍 Ville, Pays » + « Pas ça ? »), code inconnu signalé tout de suite ;
//   · les OUBLIS : tous marqués d'un coup, cadre rouge + message simple et ludique, rappel au-dessus du bouton ;
//   · l'écran « demande publiée » dit la vérité selon `notified` (0 / 1-9 / 10+), jamais un chiffre inventé.
// Fichier autonome (comme les autres lots) : `l652(lang, clé, vars)`. 9 langues, tutoiement en français.
// {n}, {what} et {city} sont des variables : ne jamais les traduire.
import type { Lang } from "./langs";

type D = Record<string, string>;

export const LOT652: Record<Lang, D> = {
  fr: {
    pc_looking: "On cherche ta ville…",
    pc_not_this: "Pas ça ?",
    pc_unknown: "On ne trouve pas ce code postal : vérifie-le 🙂",
    pc_many: "Ce code couvre plusieurs villes : choisis la tienne",
    pc_fix: "Corrige ton code postal juste au-dessus.",
    miss_service: "Choisis un service 🐾",
    miss_dates: "Choisis tes dates 📅",
    miss_postal: "Indique ton code postal 📍",
    miss_email: "Indique ton e-mail ✉️",
    miss_city: "Choisis ta ville 🏙️",
    miss_body: "Dis-nous en une phrase ce qu'il te faut ✏️",
    miss_place: "Choisis où ça se passe 🏠",
    w_service: "le service", w_dates: "les dates", w_postal: "le code postal", w_email: "ton e-mail",
    w_city: "la ville", w_body: "ta phrase", w_place: "le lieu",
    more_1: "Encore 1 chose : {what}",
    more_n: "Encore {n} choses : {what}",
    n0_sitter: "Pas encore de gardien près de chez toi. Ta demande reste en ligne et on te prévient dès qu'un gardien postule.",
    n0_walker: "Pas encore de promeneur près de chez toi. Ta demande reste en ligne et on te prévient dès qu'un promeneur postule.",
    nfew1_sitter: "1 gardien prévenu près de chez toi. Les réponses peuvent prendre un peu de temps.",
    nfew1_walker: "1 promeneur prévenu près de chez toi. Les réponses peuvent prendre un peu de temps.",
    nfew_sitter: "{n} gardiens prévenus près de chez toi. Les réponses peuvent prendre un peu de temps.",
    nfew_walker: "{n} promeneurs prévenus près de chez toi. Les réponses peuvent prendre un peu de temps.",
    nmany_sitter: "{n} gardiens prévenus. Les premières réponses arrivent souvent en quelques heures.",
    nmany_walker: "{n} promeneurs prévenus. Les premières réponses arrivent souvent en quelques heures.",
  },
  en: {
    pc_looking: "Looking up your city…",
    pc_not_this: "Not right?",
    pc_unknown: "We can't find this ZIP code: please check it 🙂",
    pc_many: "This code covers several towns: pick yours",
    pc_fix: "Fix your ZIP code just above.",
    miss_service: "Pick a service 🐾",
    miss_dates: "Pick your dates 📅",
    miss_postal: "Enter your ZIP code 📍",
    miss_email: "Enter your email ✉️",
    miss_city: "Pick your city 🏙️",
    miss_body: "Tell us in one sentence what you need ✏️",
    miss_place: "Pick where it happens 🏠",
    w_service: "the service", w_dates: "the dates", w_postal: "the ZIP code", w_email: "your email",
    w_city: "the city", w_body: "your sentence", w_place: "the place",
    more_1: "1 more thing: {what}",
    more_n: "{n} more things: {what}",
    n0_sitter: "No sitter near you yet. Your request stays live and we'll let you know as soon as a sitter applies.",
    n0_walker: "No dog walker near you yet. Your request stays live and we'll let you know as soon as a walker applies.",
    nfew1_sitter: "1 sitter near you notified. Replies may take a little while.",
    nfew1_walker: "1 dog walker near you notified. Replies may take a little while.",
    nfew_sitter: "{n} sitters near you notified. Replies may take a little while.",
    nfew_walker: "{n} dog walkers near you notified. Replies may take a little while.",
    nmany_sitter: "{n} sitters notified. The first replies often arrive within a few hours.",
    nmany_walker: "{n} dog walkers notified. The first replies often arrive within a few hours.",
  },
  es: {
    pc_looking: "Buscando tu ciudad…",
    pc_not_this: "¿No es esa?",
    pc_unknown: "No encontramos este código postal: compruébalo 🙂",
    pc_many: "Este código cubre varias localidades: elige la tuya",
    pc_fix: "Corrige tu código postal justo arriba.",
    miss_service: "Elige un servicio 🐾",
    miss_dates: "Elige tus fechas 📅",
    miss_postal: "Indica tu código postal 📍",
    miss_email: "Indica tu e-mail ✉️",
    miss_city: "Elige tu ciudad 🏙️",
    miss_body: "Cuéntanos en una frase lo que necesitas ✏️",
    miss_place: "Elige dónde será 🏠",
    w_service: "el servicio", w_dates: "las fechas", w_postal: "el código postal", w_email: "tu e-mail",
    w_city: "la ciudad", w_body: "tu frase", w_place: "el lugar",
    more_1: "Falta 1 cosa: {what}",
    more_n: "Faltan {n} cosas: {what}",
    n0_sitter: "Aún no hay cuidadores cerca de ti. Tu solicitud sigue publicada y te avisamos en cuanto un cuidador se postule.",
    n0_walker: "Aún no hay paseadores cerca de ti. Tu solicitud sigue publicada y te avisamos en cuanto un paseador se postule.",
    nfew1_sitter: "1 cuidador avisado cerca de ti. Las respuestas pueden tardar un poco.",
    nfew1_walker: "1 paseador avisado cerca de ti. Las respuestas pueden tardar un poco.",
    nfew_sitter: "{n} cuidadores avisados cerca de ti. Las respuestas pueden tardar un poco.",
    nfew_walker: "{n} paseadores avisados cerca de ti. Las respuestas pueden tardar un poco.",
    nmany_sitter: "{n} cuidadores avisados. Las primeras respuestas suelen llegar en pocas horas.",
    nmany_walker: "{n} paseadores avisados. Las primeras respuestas suelen llegar en pocas horas.",
  },
  de: {
    pc_looking: "Wir suchen deinen Ort…",
    pc_not_this: "Stimmt nicht?",
    pc_unknown: "Diese Postleitzahl finden wir nicht: prüf sie bitte 🙂",
    pc_many: "Diese Postleitzahl gilt für mehrere Orte: wähl deinen",
    pc_fix: "Korrigiere deine Postleitzahl direkt darüber.",
    miss_service: "Wähl einen Service 🐾",
    miss_dates: "Wähl deine Daten 📅",
    miss_postal: "Gib deine Postleitzahl an 📍",
    miss_email: "Gib deine E-Mail an ✉️",
    miss_city: "Wähl deine Stadt 🏙️",
    miss_body: "Sag uns in einem Satz, was du brauchst ✏️",
    miss_place: "Wähl, wo es stattfindet 🏠",
    w_service: "der Service", w_dates: "die Daten", w_postal: "die Postleitzahl", w_email: "deine E-Mail",
    w_city: "die Stadt", w_body: "dein Satz", w_place: "der Ort",
    more_1: "Noch 1 Sache: {what}",
    more_n: "Noch {n} Sachen: {what}",
    n0_sitter: "Noch kein Tiersitter in deiner Nähe. Deine Anfrage bleibt online und wir sagen dir Bescheid, sobald sich ein Tiersitter bewirbt.",
    n0_walker: "Noch kein Gassigeher in deiner Nähe. Deine Anfrage bleibt online und wir sagen dir Bescheid, sobald sich ein Gassigeher bewirbt.",
    nfew1_sitter: "1 Tiersitter in deiner Nähe benachrichtigt. Antworten können etwas dauern.",
    nfew1_walker: "1 Gassigeher in deiner Nähe benachrichtigt. Antworten können etwas dauern.",
    nfew_sitter: "{n} Tiersitter in deiner Nähe benachrichtigt. Antworten können etwas dauern.",
    nfew_walker: "{n} Gassigeher in deiner Nähe benachrichtigt. Antworten können etwas dauern.",
    nmany_sitter: "{n} Tiersitter benachrichtigt. Die ersten Antworten kommen oft innerhalb weniger Stunden.",
    nmany_walker: "{n} Gassigeher benachrichtigt. Die ersten Antworten kommen oft innerhalb weniger Stunden.",
  },
  it: {
    pc_looking: "Cerchiamo la tua città…",
    pc_not_this: "Non è questa?",
    pc_unknown: "Non troviamo questo CAP: controllalo 🙂",
    pc_many: "Questo CAP copre più località: scegli la tua",
    pc_fix: "Correggi il tuo CAP qui sopra.",
    miss_service: "Scegli un servizio 🐾",
    miss_dates: "Scegli le tue date 📅",
    miss_postal: "Indica il tuo CAP 📍",
    miss_email: "Indica la tua e-mail ✉️",
    miss_city: "Scegli la tua città 🏙️",
    miss_body: "Dicci in una frase di cosa hai bisogno ✏️",
    miss_place: "Scegli dove si svolge 🏠",
    w_service: "il servizio", w_dates: "le date", w_postal: "il CAP", w_email: "la tua e-mail",
    w_city: "la città", w_body: "la tua frase", w_place: "il luogo",
    more_1: "Manca 1 cosa: {what}",
    more_n: "Mancano {n} cose: {what}",
    n0_sitter: "Ancora nessun pet sitter vicino a te. La tua richiesta resta online e ti avvisiamo appena un pet sitter si candida.",
    n0_walker: "Ancora nessun dog walker vicino a te. La tua richiesta resta online e ti avvisiamo appena un dog walker si candida.",
    nfew1_sitter: "1 pet sitter avvisato vicino a te. Le risposte possono richiedere un po' di tempo.",
    nfew1_walker: "1 dog walker avvisato vicino a te. Le risposte possono richiedere un po' di tempo.",
    nfew_sitter: "{n} pet sitter avvisati vicino a te. Le risposte possono richiedere un po' di tempo.",
    nfew_walker: "{n} dog walker avvisati vicino a te. Le risposte possono richiedere un po' di tempo.",
    nmany_sitter: "{n} pet sitter avvisati. Le prime risposte arrivano spesso in poche ore.",
    nmany_walker: "{n} dog walker avvisati. Le prime risposte arrivano spesso in poche ore.",
  },
  pt: {
    pc_looking: "Estamos a procurar a tua cidade…",
    pc_not_this: "Não é esta?",
    pc_unknown: "Não encontramos este código postal: verifica-o 🙂",
    pc_many: "Este código abrange várias localidades: escolhe a tua",
    pc_fix: "Corrige o teu código postal logo acima.",
    miss_service: "Escolhe um serviço 🐾",
    miss_dates: "Escolhe as tuas datas 📅",
    miss_postal: "Indica o teu código postal 📍",
    miss_email: "Indica o teu e-mail ✉️",
    miss_city: "Escolhe a tua cidade 🏙️",
    miss_body: "Diz-nos numa frase do que precisas ✏️",
    miss_place: "Escolhe onde vai ser 🏠",
    w_service: "o serviço", w_dates: "as datas", w_postal: "o código postal", w_email: "o teu e-mail",
    w_city: "a cidade", w_body: "a tua frase", w_place: "o local",
    more_1: "Falta 1 coisa: {what}",
    more_n: "Faltam {n} coisas: {what}",
    n0_sitter: "Ainda não há cuidadores perto de ti. O teu pedido continua publicado e avisamos-te assim que um cuidador se candidatar.",
    n0_walker: "Ainda não há passeadores perto de ti. O teu pedido continua publicado e avisamos-te assim que um passeador se candidatar.",
    nfew1_sitter: "1 cuidador avisado perto de ti. As respostas podem demorar um pouco.",
    nfew1_walker: "1 passeador avisado perto de ti. As respostas podem demorar um pouco.",
    nfew_sitter: "{n} cuidadores avisados perto de ti. As respostas podem demorar um pouco.",
    nfew_walker: "{n} passeadores avisados perto de ti. As respostas podem demorar um pouco.",
    nmany_sitter: "{n} cuidadores avisados. As primeiras respostas chegam muitas vezes em poucas horas.",
    nmany_walker: "{n} passeadores avisados. As primeiras respostas chegam muitas vezes em poucas horas.",
  },
  ko: {
    pc_looking: "도시를 찾는 중…",
    pc_not_this: "여기가 아닌가요?",
    pc_unknown: "이 우편번호를 찾을 수 없어요. 다시 확인해 주세요 🙂",
    pc_many: "이 우편번호는 여러 지역에 해당해요. 내 지역을 골라 주세요",
    pc_fix: "바로 위에서 우편번호를 고쳐 주세요.",
    miss_service: "서비스를 골라 주세요 🐾",
    miss_dates: "날짜를 골라 주세요 📅",
    miss_postal: "우편번호를 입력해 주세요 📍",
    miss_email: "이메일을 입력해 주세요 ✉️",
    miss_city: "도시를 골라 주세요 🏙️",
    miss_body: "필요한 것을 한 문장으로 알려 주세요 ✏️",
    miss_place: "장소를 골라 주세요 🏠",
    w_service: "서비스", w_dates: "날짜", w_postal: "우편번호", w_email: "이메일",
    w_city: "도시", w_body: "한 문장", w_place: "장소",
    more_1: "1개 남았어요: {what}",
    more_n: "{n}개 남았어요: {what}",
    n0_sitter: "아직 근처에 돌보미가 없어요. 요청은 계속 올라가 있고, 돌보미가 지원하면 바로 알려 드릴게요.",
    n0_walker: "아직 근처에 산책 도우미가 없어요. 요청은 계속 올라가 있고, 산책 도우미가 지원하면 바로 알려 드릴게요.",
    nfew1_sitter: "근처 돌보미 1명에게 알렸어요. 답변까지 시간이 조금 걸릴 수 있어요.",
    nfew1_walker: "근처 산책 도우미 1명에게 알렸어요. 답변까지 시간이 조금 걸릴 수 있어요.",
    nfew_sitter: "근처 돌보미 {n}명에게 알렸어요. 답변까지 시간이 조금 걸릴 수 있어요.",
    nfew_walker: "근처 산책 도우미 {n}명에게 알렸어요. 답변까지 시간이 조금 걸릴 수 있어요.",
    nmany_sitter: "돌보미 {n}명에게 알렸어요. 첫 답변은 보통 몇 시간 안에 와요.",
    nmany_walker: "산책 도우미 {n}명에게 알렸어요. 첫 답변은 보통 몇 시간 안에 와요.",
  },
  ja: {
    pc_looking: "市区町村を検索中…",
    pc_not_this: "違いますか？",
    pc_unknown: "この郵便番号が見つかりません。もう一度ご確認ください 🙂",
    pc_many: "この郵便番号には複数の地域があります。お住まいの地域を選んでください",
    pc_fix: "すぐ上の郵便番号を修正してください。",
    miss_service: "サービスを選んでください 🐾",
    miss_dates: "日にちを選んでください 📅",
    miss_postal: "郵便番号を入力してください 📍",
    miss_email: "メールアドレスを入力してください ✉️",
    miss_city: "市区町村を選んでください 🏙️",
    miss_body: "必要なことをひとことで教えてください ✏️",
    miss_place: "場所を選んでください 🏠",
    w_service: "サービス", w_dates: "日にち", w_postal: "郵便番号", w_email: "メールアドレス",
    w_city: "市区町村", w_body: "ひとこと", w_place: "場所",
    more_1: "あと1つ：{what}",
    more_n: "あと{n}つ：{what}",
    n0_sitter: "近くにはまだシッターがいません。依頼は公開されたままで、シッターから応募があればすぐにお知らせします。",
    n0_walker: "近くにはまだ散歩代行がいません。依頼は公開されたままで、散歩代行から応募があればすぐにお知らせします。",
    nfew1_sitter: "近くのシッター1人に通知しました。返事には少し時間がかかることがあります。",
    nfew1_walker: "近くの散歩代行1人に通知しました。返事には少し時間がかかることがあります。",
    nfew_sitter: "近くのシッター{n}人に通知しました。返事には少し時間がかかることがあります。",
    nfew_walker: "近くの散歩代行{n}人に通知しました。返事には少し時間がかかることがあります。",
    nmany_sitter: "シッター{n}人に通知しました。最初の返事は数時間以内に届くことが多いです。",
    nmany_walker: "散歩代行{n}人に通知しました。最初の返事は数時間以内に届くことが多いです。",
  },
  pl: {
    pc_looking: "Szukamy twojej miejscowości…",
    pc_not_this: "To nie to?",
    pc_unknown: "Nie znajdujemy tego kodu pocztowego: sprawdź go 🙂",
    pc_many: "Ten kod obejmuje kilka miejscowości: wybierz swoją",
    pc_fix: "Popraw kod pocztowy tuż powyżej.",
    miss_service: "Wybierz usługę 🐾",
    miss_dates: "Wybierz daty 📅",
    miss_postal: "Podaj kod pocztowy 📍",
    miss_email: "Podaj e-mail ✉️",
    miss_city: "Wybierz miasto 🏙️",
    miss_body: "Napisz w jednym zdaniu, czego potrzebujesz ✏️",
    miss_place: "Wybierz, gdzie to będzie 🏠",
    w_service: "usługa", w_dates: "daty", w_postal: "kod pocztowy", w_email: "e-mail",
    w_city: "miasto", w_body: "zdanie", w_place: "miejsce",
    more_1: "Jeszcze 1 rzecz: {what}",
    more_n: "Jeszcze {n} rzeczy: {what}",
    n0_sitter: "W pobliżu nie ma jeszcze opiekuna. Twoja prośba zostaje online, a my damy ci znać, gdy tylko zgłosi się opiekun.",
    n0_walker: "W pobliżu nie ma jeszcze wyprowadzacza psów. Twoja prośba zostaje online, a my damy ci znać, gdy tylko zgłosi się wyprowadzacz.",
    nfew1_sitter: "Powiadomiono 1 opiekuna w pobliżu. Odpowiedzi mogą chwilę potrwać.",
    nfew1_walker: "Powiadomiono 1 wyprowadzacza psów w pobliżu. Odpowiedzi mogą chwilę potrwać.",
    nfew_sitter: "Powiadomieni opiekunowie w pobliżu: {n}. Odpowiedzi mogą chwilę potrwać.",
    nfew_walker: "Powiadomieni wyprowadzacze psów w pobliżu: {n}. Odpowiedzi mogą chwilę potrwać.",
    nmany_sitter: "Powiadomieni opiekunowie: {n}. Pierwsze odpowiedzi często przychodzą w ciągu kilku godzin.",
    nmany_walker: "Powiadomieni wyprowadzacze psów: {n}. Pierwsze odpowiedzi często przychodzą w ciągu kilku godzin.",
  },
};

export function l652(lang: string, key: string, vars?: Record<string, string | number>): string {
  const L = (LOT652 as Record<string, D>)[lang] || LOT652.fr;
  let s = L[key] ?? LOT652.fr[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

/** Seuil des « beaucoup » (≥ 10 prévenus), le même que l'app (PROCHAIN_LOT_APP.md, point 1). */
export const NOTIFIED_MANY_652 = 10;

/** Phrase « N prévenus » selon la réponse RÉELLE du serveur. `null` si `notified` est absent : l'appelant garde son
 *  texte d'avant (jamais de chiffre inventé). */
export function notified652(lang: string, notified: number | null | undefined, walk = false): string | null {
  if (typeof notified !== "number" || !Number.isFinite(notified) || notified < 0) return null;
  const who = walk ? "walker" : "sitter";
  const n = Math.floor(notified);
  if (n === 0) return l652(lang, `n0_${who}`);
  if (n === 1) return l652(lang, `nfew1_${who}`);
  if (n < NOTIFIED_MANY_652) return l652(lang, `nfew_${who}`, { n });
  return l652(lang, `nmany_${who}`, { n });
}

/** « Encore 1 chose : les dates » / « Encore 2 choses : les dates, ton e-mail ». `keys` = w_service, w_dates… sans le préfixe. */
export function reminder652(lang: string, keys: string[]): string {
  if (!keys.length) return "";
  const sep = lang === "ja" ? "、" : ", ";
  const what = keys.map((k) => l652(lang, `w_${k}`)).join(sep);
  return keys.length === 1 ? l652(lang, "more_1", { what }) : l652(lang, "more_n", { n: keys.length, what });
}

/** Le code est-il « complet » pour ce pays ? (mêmes formes que le serveur, HOME_POSTAL_649). Pays inconnu : ≥ 4 caractères. */
const POSTAL_SHAPE_652: Record<string, RegExp> = {
  FR: /^\d{5}$/, ES: /^\d{5}$/, US: /^\d{5}(\d{4})?$/, DE: /^\d{5}$/, IT: /^\d{5}$/, KR: /^\d{5}$/, PL: /^\d{5}$/,
  BE: /^\d{4}$/, CH: /^\d{4}$/, AT: /^\d{4}$/, LU: /^\d{4}$/, DK: /^\d{4}$/, PT: /^\d{4}(\d{3})?$/, NL: /^\d{4}[A-Z]{2}$/,
  JP: /^\d{7}$/, CA: /^[A-Z]\d[A-Z]\d[A-Z]\d$/, GB: /^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2}$/, MC: /^\d{5}$/,
};
export function cleanPostal652(code: string): string {
  return String(code || "").toUpperCase().replace(/[\s-]/g, "");
}
export function postalComplete652(code: string, country: string): boolean {
  const c = cleanPostal652(code);
  const re = POSTAL_SHAPE_652[String(country || "").toUpperCase()];
  return re ? re.test(c) : c.length >= 4 && c.length <= 10;
}
/** Pays à interroger : celui de la page / de la ville choisie s'il est connu, sinon le pays de la langue affichée
 *  (anglais : USA, Royaume-Uni, Canada — formes qui ne se recouvrent pas). JAMAIS de repli vers un autre pays sur un
 *  code en cours de frappe (« 0670 » d'un Français n'est pas un code belge) : pas de pays sûr = pas de recherche. */
const LANG_COUNTRY_652: Record<string, string[]> = { fr: ["FR"], en: ["US", "GB", "CA"], es: ["ES"], de: ["DE"], it: ["IT"], pt: ["PT"], ko: ["KR"], ja: ["JP"], pl: ["PL"] };
export function countryFor652(code: string, preferred: string | null | undefined, lang: string): string | null {
  const c = cleanPostal652(code);
  const p = String(preferred || "").toUpperCase();
  const tries = /^[A-Z]{2}$/.test(p) ? [p] : (LANG_COUNTRY_652[lang] || ["FR"]);
  for (const k of tries) { const re = POSTAL_SHAPE_652[k]; if (re && re.test(c)) return k; }
  // Pays sans forme connue (ex. IE) : on laisse le serveur juger dès 4 caractères.
  if (tries.length === 1 && !POSTAL_SHAPE_652[tries[0]] && c.length >= 4) return tries[0];
  return null;
}
