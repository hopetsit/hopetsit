"use client";

// 1617 (LEO, 16/10/2026, §D.1 + §D.2) — ÉCRAN DE CONFIRMATION après la publication
// d'une demande depuis le site (/posts/create, avec ou sans compte au départ).
//   N > 0 : « N gardiens à moins de {km} km ont été prévenus · en général ils
//           répondent dans la journée » (N et km = réponse RÉELLE du serveur :
//           `notified` et `alertRadiusKm`, jamais un chiffre inventé).
//   N = 0 : « Aucun gardien près de chez toi pour l’instant : partage ton
//           annonce » + bouton Partager (Web Share API, repli : copier le lien).
//   N inconnu (serveur n'a pas répondu dans les 4 s) : titre seul + « Voir mes demandes ».
// « gardiens » → « promeneurs » si la demande est une balade.
// Tous les hooks en tête (règle de l'équipe : un hook après un retour conditionnel
// plante la page en production sans que tsc le voie). Zéro gris : encres de la
// charte (#210702 / #6A3825), orange #CF3A0B, vert promeneur #078A3C.

import { useState } from "react";
import Link from "@/components/SiteLink";
import { AppIcon } from "@/components/AppIcon";
import { trackSiteEvent } from "@/components/SiteAnalytics";
import type { Lang } from "@/lib/i18n/langs";
import { p1617 } from "@/lib/i18n/publier1617";
// 652 (LEO, ordre de Daniel du 02/12/2026) — même phrase que l'app selon `notified` RÉEL : 0 → « Pas encore de
// gardien près de chez toi… on te prévient », 1-9 → « … peut prendre un peu de temps », 10+ → « … en quelques heures ».
import { notified652 } from "@/lib/i18n/lot652";
// 620 (§B.5) — le site ramène dans l'app : « Ouvrir dans l'app » + « Télécharger l'app ».
import { AppBridge620 } from "@/components/AppBridge620";
// 661 — « Ils postulent à ton prix : 20 € » (mêmes mots que l'app : dem661_step1_fixed).
import { x661 } from "@/lib/i18n/prix661";
import { money661 } from "@/lib/ownerPrice661";
// 663 — créneau exact de la demande publiée (mêmes mots que l'app) et « déjà en ligne » après une coupure.
import { w663 } from "@/lib/slot663";
import { s663 } from "@/lib/i18n/site663";

export type PublishedInfo = {
  postId: string;
  notified: number | null;
  alertRadiusKm: number;
  walk: boolean;
  city: string;
  /** 661 — prix fixé CONFIRMÉ par la réponse du serveur (absent / null = budget indicatif ou pas de montant). */
  fixed661?: { amount: number; currency: string } | null;
  /** 663 — créneau ENREGISTRÉ par le serveur (« Demain, dimanche 13 décembre · 10 h 30–11 h 30 · 1 h »), '' sinon. */
  slot663?: string;
  /** 663 — le serveur a recalé le départ (envoi quelques minutes après l'heure choisie) : on le dit. */
  shifted663?: boolean;
  /** 663 — envoi refait après une coupure : la demande était DÉJÀ en ligne (aucune deuxième demande créée). */
  already663?: boolean;
};

/** Lien public à partager. Le site n'a pas de page publique par demande
 *  (/post/<id> = « Ouvre dans l'app ») : Paris → la page Paris (celle de la
 *  pub), sinon la PawMap publique centrée sur la ville, qui montre désormais
 *  les demandes en bulles (§B.5). */
export function shareUrlFor(info: PublishedInfo): string {
  const base = "https://www.hopetsit.com";
  const folded = info.city.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  if (/^paris\b/.test(folded)) return `${base}/garde-animaux/paris`;
  if (info.city.trim()) return `${base}/pawmap?city=${encodeURIComponent(info.city.trim())}`;
  return `${base}/pawmap`;
}

export default function PublishedConfirmation1617({ info, lang }: { info: PublishedInfo; lang: Lang }) {
  const [copied, setCopied] = useState(false);
  const n = info.notified;
  const none = n === 0;
  const accent = info.walk ? "#078A3C" : "#CF3A0B";
  const url = shareUrlFor(info);

  async function share() {
    trackSiteEvent("cta_click", { label: "pub_partager_1617" });
    const text = `${p1617(lang, "share_text")} ${url}`;
    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({ title: "HoPetSit", text: p1617(lang, "share_text"), url });
        return;
      }
    } catch { /* annulé par la personne : on propose la copie */ }
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Dernier repli : sélection manuelle via prompt natif.
      try { window.prompt(p1617(lang, "share"), url); } catch { /* rien */ }
    }
  }

  return (
    <div data-testid="published-1617" data-already-663={info.already663 ? "1" : undefined} className="mx-auto max-w-lg px-4 py-10 md:py-24">
      <div className="rounded-3xl border border-[#FFD6BD] bg-white p-7 text-center shadow-card">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-full" style={{ background: accent }} aria-hidden="true">
          <AppIcon name={none ? "people" : "check"} size={30} color="#fff" />
        </span>
        <h1 className="mt-5 font-display text-2xl font-extrabold leading-tight tracking-tight text-[#210702] md:text-3xl">
          {info.already663 ? w663(lang, "form663_already_online") : p1617(lang, "done_title")}
        </h1>
        {info.slot663 && (
          <p data-testid="published-slot-663" className="mx-auto mt-3 inline-block rounded-[14px] bg-owner-light px-3 py-2 text-[14.5px] font-extrabold leading-snug text-owner-dark">
            {info.slot663}
          </p>
        )}
        {info.slot663 && info.shifted663 && (
          <p data-testid="published-shifted-663" className="mt-1.5 text-[13px] font-semibold leading-snug text-[#6A3825]">{s663(lang, "slot_shifted")}</p>
        )}
        {n !== null && (
          <p data-testid="notified-sentence" className="mt-3 text-[15px] font-semibold leading-relaxed" style={{ color: none ? "#CF3A0B" : "#210702" }}>
            {notified652(lang, n, info.walk)}
          </p>
        )}
        {info.fixed661 && (
          <p data-testid="fixed-sentence-661" className="mt-2 text-[15px] font-semibold leading-relaxed text-[#210702]">
            {x661(lang, "conf_fixed").replace("{price}", money661(info.fixed661.amount, info.fixed661.currency, lang))}
          </p>
        )}
        {none && <p className="mt-2 text-sm leading-relaxed text-[#6A3825]">{p1617(lang, "none_hint")}</p>}

        <div className="mt-6 flex flex-col gap-3">
          {none && (
            <button
              type="button"
              onClick={share}
              data-testid="share-btn"
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-owner px-6 text-base font-bold text-white shadow-cta transition hover:bg-owner-dark"
            >
              <AppIcon name="megaphone" size={18} color="#fff" />
              {copied ? p1617(lang, "copied") : p1617(lang, "share")}
            </button>
          )}
          <Link
            href="/posts"
            className={`flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full px-6 text-base font-bold transition ${none ? "border-2 border-owner bg-white text-owner-dark hover:bg-owner-light" : "bg-owner text-white shadow-cta hover:bg-owner-dark"}`}
          >
            {p1617(lang, "see_requests")}
            <AppIcon name="arrow-right" size={16} color={none ? "#B03107" : "#fff"} />
          </Link>
        </div>
      </div>
      <div className="mt-4">
        <AppBridge620 lang={lang} loggedIn />
      </div>
    </div>
  );
}
