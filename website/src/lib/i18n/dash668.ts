// 18/12/2026 (DASH, refonte « 668 ») — textes EN PLUS de ceux de web668.ts pour le tableau de bord /dashboard.
// Les textes de départ (salutation, rôles, indicateurs « demandes / réservations / messages », « À suivre »…) sont dans
// web668.ts (lecture seule) ; les menus et blocs déjà traduits du site sont réemployés (dash3110, hub664, translations).
// 9 langues complètes (fr en es de it pt ko ja pl), tutoiement. Variables {count} {service} {pet} jamais traduites.
// Pluriels : clé.one / .few / .many / .other choisis par Intl.PluralRules (polonais : few / many), comme w668n.
// Vérifié par scripts/test-dash668.mjs (mêmes clés dans les 9 langues, mêmes variables, aucune chaîne vide).
import type { Lang } from "./langs";

type D = Readonly<Record<string, string>>;

const FR: D = {
  hello_anon: "Bonjour toi",
  menu: "Menu",
  role_active: "Profil actif",
  role_ready: "Déjà activé",
  role_new: "Nouveau profil, gratuit",
  switching: "Changement de rôle…",
  stats_aria: "En un coup d’œil",
  more_title: "Tout ton espace",
  live_title: "Tes avis arrivent en direct",
  item_title: "{service} de {pet}",
  item_title_v: "{service} d’{pet}",
  "count.apps.one": "{count} candidature en cours",
  "count.apps.other": "{count} candidatures en cours",
  "count.sits.one": "{count} garde à venir",
  "count.sits.other": "{count} gardes à venir",
  "count.walks.one": "{count} promenade à venir",
  "count.walks.other": "{count} promenades à venir",
  "count.actions.one": "{count} action à faire",
  "count.actions.other": "{count} actions à faire",
};

const EN: D = {
  hello_anon: "Hi there",
  menu: "Menu",
  role_active: "Active profile",
  role_ready: "Already set up",
  role_new: "New profile, free",
  switching: "Switching role…",
  stats_aria: "At a glance",
  more_title: "Everything in your space",
  live_title: "Your updates arrive live",
  item_title: "{service} for {pet}",
  item_title_v: "{service} for {pet}",
  "count.apps.one": "{count} active application",
  "count.apps.other": "{count} active applications",
  "count.sits.one": "{count} upcoming pet sit",
  "count.sits.other": "{count} upcoming pet sits",
  "count.walks.one": "{count} upcoming walk",
  "count.walks.other": "{count} upcoming walks",
  "count.actions.one": "{count} thing to do",
  "count.actions.other": "{count} things to do",
};

const ES: D = {
  hello_anon: "Hola",
  menu: "Menú",
  role_active: "Perfil activo",
  role_ready: "Ya activado",
  role_new: "Perfil nuevo, gratis",
  switching: "Cambiando de rol…",
  stats_aria: "De un vistazo",
  more_title: "Todo tu espacio",
  live_title: "Tus avisos llegan en directo",
  item_title: "{service} de {pet}",
  item_title_v: "{service} de {pet}",
  "count.apps.one": "{count} candidatura en curso",
  "count.apps.other": "{count} candidaturas en curso",
  "count.sits.one": "{count} cuidado próximo",
  "count.sits.other": "{count} cuidados próximos",
  "count.walks.one": "{count} paseo próximo",
  "count.walks.other": "{count} paseos próximos",
  "count.actions.one": "{count} acción pendiente",
  "count.actions.other": "{count} acciones pendientes",
};

const DE: D = {
  hello_anon: "Hallo",
  menu: "Menü",
  role_active: "Aktives Profil",
  role_ready: "Bereits aktiviert",
  role_new: "Neues Profil, kostenlos",
  switching: "Rolle wird gewechselt…",
  stats_aria: "Auf einen Blick",
  more_title: "Dein ganzer Bereich",
  live_title: "Deine Hinweise kommen live",
  item_title: "{service} für {pet}",
  item_title_v: "{service} für {pet}",
  "count.apps.one": "{count} laufende Bewerbung",
  "count.apps.other": "{count} laufende Bewerbungen",
  "count.sits.one": "{count} anstehende Betreuung",
  "count.sits.other": "{count} anstehende Betreuungen",
  "count.walks.one": "{count} anstehender Spaziergang",
  "count.walks.other": "{count} anstehende Spaziergänge",
  "count.actions.one": "{count} offene Aufgabe",
  "count.actions.other": "{count} offene Aufgaben",
};

const IT: D = {
  hello_anon: "Ciao",
  menu: "Menu",
  role_active: "Profilo attivo",
  role_ready: "Già attivato",
  role_new: "Nuovo profilo, gratis",
  switching: "Cambio di ruolo…",
  stats_aria: "In breve",
  more_title: "Tutto il tuo spazio",
  live_title: "I tuoi avvisi arrivano in diretta",
  item_title: "{service} per {pet}",
  item_title_v: "{service} per {pet}",
  "count.apps.one": "{count} candidatura in corso",
  "count.apps.other": "{count} candidature in corso",
  "count.sits.one": "{count} custodia in arrivo",
  "count.sits.other": "{count} custodie in arrivo",
  "count.walks.one": "{count} passeggiata in arrivo",
  "count.walks.other": "{count} passeggiate in arrivo",
  "count.actions.one": "{count} azione da fare",
  "count.actions.other": "{count} azioni da fare",
};

const PT: D = {
  hello_anon: "Olá",
  menu: "Menu",
  role_active: "Perfil ativo",
  role_ready: "Já ativado",
  role_new: "Novo perfil, grátis",
  switching: "A mudar de perfil…",
  stats_aria: "Num relance",
  more_title: "Todo o teu espaço",
  live_title: "Os teus avisos chegam em direto",
  item_title: "{service} de {pet}",
  item_title_v: "{service} de {pet}",
  "count.apps.one": "{count} candidatura em curso",
  "count.apps.other": "{count} candidaturas em curso",
  "count.sits.one": "{count} guarda futura",
  "count.sits.other": "{count} guardas futuras",
  "count.walks.one": "{count} passeio futuro",
  "count.walks.other": "{count} passeios futuros",
  "count.actions.one": "{count} ação pendente",
  "count.actions.other": "{count} ações pendentes",
};

const KO: D = {
  hello_anon: "안녕하세요",
  menu: "메뉴",
  role_active: "현재 프로필",
  role_ready: "이미 활성화됨",
  role_new: "새 프로필, 무료",
  switching: "역할을 바꾸는 중…",
  stats_aria: "한눈에 보기",
  more_title: "내 공간 전체",
  live_title: "알림이 실시간으로 도착해요",
  item_title: "{pet} {service}",
  item_title_v: "{pet} {service}",
  "count.apps.one": "진행 중인 지원 {count}건",
  "count.apps.other": "진행 중인 지원 {count}건",
  "count.sits.one": "예정된 돌봄 {count}건",
  "count.sits.other": "예정된 돌봄 {count}건",
  "count.walks.one": "예정된 산책 {count}건",
  "count.walks.other": "예정된 산책 {count}건",
  "count.actions.one": "할 일 {count}개",
  "count.actions.other": "할 일 {count}개",
};

const JA: D = {
  hello_anon: "こんにちは",
  menu: "メニュー",
  role_active: "使用中のプロフィール",
  role_ready: "有効化済み",
  role_new: "新しいプロフィール（無料）",
  switching: "役割を切り替え中…",
  stats_aria: "ひと目でわかる",
  more_title: "マイスペースのすべて",
  live_title: "お知らせがリアルタイムで届きます",
  item_title: "{pet}の{service}",
  item_title_v: "{pet}の{service}",
  "count.apps.one": "進行中の応募 {count}件",
  "count.apps.other": "進行中の応募 {count}件",
  "count.sits.one": "今後のお世話 {count}件",
  "count.sits.other": "今後のお世話 {count}件",
  "count.walks.one": "今後のお散歩 {count}件",
  "count.walks.other": "今後のお散歩 {count}件",
  "count.actions.one": "やること {count}件",
  "count.actions.other": "やること {count}件",
};

const PL: D = {
  hello_anon: "Cześć",
  menu: "Menu",
  role_active: "Aktywny profil",
  role_ready: "Już aktywowany",
  role_new: "Nowy profil, za darmo",
  switching: "Zmiana roli…",
  stats_aria: "W skrócie",
  more_title: "Cała twoja przestrzeń",
  live_title: "Powiadomienia docierają na żywo",
  item_title: "{service}: {pet}",
  item_title_v: "{service}: {pet}",
  "count.apps.one": "{count} aktywne zgłoszenie",
  "count.apps.few": "{count} aktywne zgłoszenia",
  "count.apps.many": "{count} aktywnych zgłoszeń",
  "count.apps.other": "{count} aktywnego zgłoszenia",
  "count.sits.one": "{count} nadchodząca opieka",
  "count.sits.few": "{count} nadchodzące opieki",
  "count.sits.many": "{count} nadchodzących opiek",
  "count.sits.other": "{count} nadchodzącej opieki",
  "count.walks.one": "{count} nadchodzący spacer",
  "count.walks.few": "{count} nadchodzące spacery",
  "count.walks.many": "{count} nadchodzących spacerów",
  "count.walks.other": "{count} nadchodzącego spaceru",
  "count.actions.one": "{count} zadanie do zrobienia",
  "count.actions.few": "{count} zadania do zrobienia",
  "count.actions.many": "{count} zadań do zrobienia",
  "count.actions.other": "{count} zadania do zrobienia",
};

export const DASH668: Record<Lang, D> = { fr: FR, en: EN, es: ES, de: DE, it: IT, pt: PT, ko: KO, ja: JA, pl: PL };

function fill(s: string, vars?: Record<string, string | number>): string {
  if (!vars) return s;
  return s.replace(/\{(\w+)\}/g, (m, k: string) => (vars[k] === undefined ? m : String(vars[k])));
}

/** Texte du tableau de bord 668. Clé absente → anglais puis français (le test exige les 9 langues complètes). */
export function d668(lang: Lang, key: string, vars?: Record<string, string | number>): string {
  const s = DASH668[lang]?.[key] ?? DASH668.en[key] ?? DASH668.fr[key] ?? key;
  return fill(s, vars);
}

/** Pluriel : `base` sans suffixe (ex. "count.apps"), catégorie donnée par Intl.PluralRules de la langue. */
export function d668n(lang: Lang, base: string, count: number, vars?: Record<string, string | number>): string {
  let cat = "other";
  try { cat = new Intl.PluralRules(lang).select(count); } catch { /* moteur sans Intl : « other » */ }
  const d = DASH668[lang] ?? DASH668.fr;
  const key = [`${base}.${cat}`, `${base}.other`, `${base}.one`].find((k) => d[k] !== undefined) ?? `${base}.other`;
  return d668(lang, key, { count, ...(vars || {}) });
}

/** « Garde à domicile de Rex » / « … d’Oscar » (élision française devant une voyelle ou un h muet). */
export function itemTitle668(lang: Lang, service: string, pet: string): string {
  if (!pet) return service;
  if (!service) return pet;
  const elide = lang === "fr" && /^[aeiouyhâàéèêëîïôöûüœ]/i.test(pet);
  return d668(lang, elide ? "item_title_v" : "item_title", { service, pet });
}
