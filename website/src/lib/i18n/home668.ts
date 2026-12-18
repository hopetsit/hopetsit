// 18/12/2026 (HOME, refonte « Web 668 », contrat ~/hopetsit-social/CONTRAT_668_web.md) — textes EN PLUS de web668.ts
// pour le haut de l'accueil (bandeau, fiche de demande en 2 temps, garanties). 9 langues complètes, tutoiement.
// web668.ts reste en lecture seule : `texts668(lang)` assemble ses clés (home.*, form.*, trust.*, error.*) et celles-ci.
// Fichier léger, importé par des composants "use client" (jamais translations.ts ni serverDicts.ts).
import type { Lang } from "./langs";
import { w668 } from "./web668";
import type { Texts668 } from "@/components/home668/types668";

type D = Readonly<Record<string, string>>;

const H668: Record<Lang, D> = {
  fr: {
    step2_title: "Dernière étape avant de publier",
    step_of: "Étape {n} sur 2",
    recap: "Ta demande",
    trust_label: "Ce qui te protège",
    draft_kept: "Ta demande en cours a été gardée.",
    draft_clear: "Tout effacer",
  },
  en: {
    step2_title: "Last step before posting",
    step_of: "Step {n} of 2",
    recap: "Your request",
    trust_label: "How you're protected",
    draft_kept: "We kept your request in progress.",
    draft_clear: "Clear all",
  },
  es: {
    step2_title: "Último paso antes de publicar",
    step_of: "Paso {n} de 2",
    recap: "Tu solicitud",
    trust_label: "Lo que te protege",
    draft_kept: "Hemos guardado tu solicitud en curso.",
    draft_clear: "Borrar todo",
  },
  de: {
    step2_title: "Letzter Schritt vor dem Veröffentlichen",
    step_of: "Schritt {n} von 2",
    recap: "Deine Anfrage",
    trust_label: "So bist du geschützt",
    draft_kept: "Deine angefangene Anfrage wurde gespeichert.",
    draft_clear: "Alles löschen",
  },
  it: {
    step2_title: "Ultimo passaggio prima di pubblicare",
    step_of: "Passaggio {n} di 2",
    recap: "La tua richiesta",
    trust_label: "Cosa ti protegge",
    draft_kept: "Abbiamo conservato la tua richiesta in corso.",
    draft_clear: "Cancella tutto",
  },
  pt: {
    step2_title: "Último passo antes de publicar",
    step_of: "Passo {n} de 2",
    recap: "O teu pedido",
    trust_label: "O que te protege",
    draft_kept: "Guardámos o teu pedido em curso.",
    draft_clear: "Apagar tudo",
  },
  ko: {
    step2_title: "게시 전 마지막 단계",
    step_of: "{n}/2단계",
    recap: "내 요청",
    trust_label: "안심 포인트",
    draft_kept: "작성 중이던 요청을 보관해 두었어요.",
    draft_clear: "모두 지우기",
  },
  ja: {
    step2_title: "掲載前の最後のステップ",
    step_of: "ステップ {n}/2",
    recap: "あなたのリクエスト",
    trust_label: "安心のポイント",
    draft_kept: "入力中のリクエストを保存しました。",
    draft_clear: "すべて消去",
  },
  pl: {
    step2_title: "Ostatni krok przed publikacją",
    step_of: "Krok {n} z 2",
    recap: "Twoje zapytanie",
    trust_label: "Co cię chroni",
    draft_kept: "Zachowaliśmy Twoje rozpoczęte zapytanie.",
    draft_clear: "Wyczyść wszystko",
  },
};

export const HOME668_LANGS = Object.keys(H668) as Lang[];
export const HOME668_TEXTS = H668;

/** Texte en plus de l'accueil 668 (repli : anglais puis français ; le test exige les 9 langues complètes). */
export function h668(lang: Lang | string, key: string, vars?: Record<string, string | number>): string {
  const d = (H668 as Record<string, D>)[lang] || H668.en;
  let s = d[key] ?? H668.en[key] ?? H668.fr[key] ?? key;
  if (vars) for (const k of Object.keys(vars)) s = s.split(`{${k}}`).join(String(vars[k]));
  return s;
}

/** Tous les libellés de la fiche de demande 668, dans la langue affichée (passés à ParisHeroForm par `v668`). */
export function texts668(lang: Lang): Texts668 {
  const w = (k: string) => w668(lang, k);
  return {
    services: { garde: w("form.night"), journee: w("form.day"), promenade: w("form.walk"), visites: w("form.visit") },
    service: w("form.service"),
    where: w("form.where"),
    city: w("form.city"),
    country: w("form.country"),
    when: w("form.when"),
    dates: w("form.dates"),
    pet: w("form.pet"),
    animals: { chien: w("form.dog"), chat: w("form.cat"), autre: w("form.other") },
    next: w("form.next"),
    back: w("form.back"),
    publish: w("form.publish"),
    posting: w("form.posting"),
    required: w("error.required"),
    datesError: w("error.dates"),
    free: w("home.free"),
    step2Title: h668(lang, "step2_title"),
    stepOf: h668(lang, "step_of"),
    recap: h668(lang, "recap"),
    draftKept: h668(lang, "draft_kept"),
    draftClear: h668(lang, "draft_clear"),
  };
}
