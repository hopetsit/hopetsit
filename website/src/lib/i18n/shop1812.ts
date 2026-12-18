// 18/12/2026 (LEO, Daniel : « dans l'onglet Plus : Boutique ; s'ils veulent prolonger il faut se connecter ») —
// textes de la boutique sans compte et de « Mes accès en cours », en 9 langues.
import type { Lang } from "./langs";

type S = {
  access_title: string; gift: string; trial: string; paid: string; extend: string;
  guest_title: string; guest_body: string; login: string; signup: string; see_plans: string;
};
const T: Record<Lang, S> = {
  fr: { access_title: "Mes accès en cours", gift: "offert", trial: "essai", paid: "acheté", extend: "Prolonger", guest_title: "La boutique HoPetSit", guest_body: "Connecte-toi pour acheter ou prolonger un abonnement.", login: "Se connecter", signup: "Créer un compte", see_plans: "Voir les abonnements" },
  en: { access_title: "My active access", gift: "gift", trial: "trial", paid: "purchased", extend: "Extend", guest_title: "The HoPetSit shop", guest_body: "Log in to buy or extend a subscription.", login: "Log in", signup: "Create an account", see_plans: "See subscriptions" },
  es: { access_title: "Mis accesos activos", gift: "regalo", trial: "prueba", paid: "comprado", extend: "Prolongar", guest_title: "La tienda HoPetSit", guest_body: "Inicia sesión para comprar o prolongar una suscripción.", login: "Iniciar sesión", signup: "Crear una cuenta", see_plans: "Ver las suscripciones" },
  de: { access_title: "Meine aktiven Zugänge", gift: "geschenkt", trial: "Test", paid: "gekauft", extend: "Verlängern", guest_title: "Der HoPetSit-Shop", guest_body: "Melde dich an, um ein Abo zu kaufen oder zu verlängern.", login: "Anmelden", signup: "Konto erstellen", see_plans: "Abos ansehen" },
  it: { access_title: "I miei accessi attivi", gift: "in regalo", trial: "prova", paid: "acquistato", extend: "Prolunga", guest_title: "Il negozio HoPetSit", guest_body: "Accedi per acquistare o prolungare un abbonamento.", login: "Accedi", signup: "Crea un account", see_plans: "Vedi gli abbonamenti" },
  pt: { access_title: "Os meus acessos ativos", gift: "oferta", trial: "teste", paid: "comprado", extend: "Prolongar", guest_title: "A loja HoPetSit", guest_body: "Inicia sessão para comprar ou prolongar uma subscrição.", login: "Iniciar sessão", signup: "Criar uma conta", see_plans: "Ver as subscrições" },
  ko: { access_title: "이용 중인 혜택", gift: "선물", trial: "체험", paid: "구매", extend: "연장하기", guest_title: "HoPetSit 상점", guest_body: "구독을 구매하거나 연장하려면 로그인하세요.", login: "로그인", signup: "계정 만들기", see_plans: "구독 보기" },
  ja: { access_title: "利用中のプラン", gift: "プレゼント", trial: "お試し", paid: "購入済み", extend: "延長する", guest_title: "HoPetSit ショップ", guest_body: "サブスクリプションの購入や延長にはログインしてください。", login: "ログイン", signup: "アカウントを作成", see_plans: "サブスクリプションを見る" },
  pl: { access_title: "Moje aktywne dostępy", gift: "w prezencie", trial: "okres próbny", paid: "kupiony", extend: "Przedłuż", guest_title: "Sklep HoPetSit", guest_body: "Zaloguj się, aby kupić lub przedłużyć subskrypcję.", login: "Zaloguj się", signup: "Załóż konto", see_plans: "Zobacz subskrypcje" },
};
export function sh1812(lang: string | null | undefined, key: keyof S): string {
  const l = String(lang || "").toLowerCase().slice(0, 2) as Lang;
  return (T[l] || T.fr)[key];
}

/** Chemin de retour accepté : interne uniquement (« /… »), jamais « //hôte » ni « /\hôte » (redirection ouverte). */
export function safeBack1812(raw: string | null | undefined): string {
  const s = String(raw || "").trim();
  return s.startsWith("/") && !s.startsWith("//") && !s.startsWith("/\\") ? s : "";
}
