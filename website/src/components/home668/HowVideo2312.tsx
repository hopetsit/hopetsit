"use client";

// 23/12/2026 (BOB, Daniel : « je valide les vidéos », « une seule vidéo propriétaire sur l'accueil ») — la vidéo
// « comment ça marche » (environ 1 minute, vrais écrans de l'app 675), dans la section du même nom.
// Une vidéo par LANGUE, écrans et voix dans la langue : français, anglais, espagnol, allemand, italien, portugais
// (Daniel, 23/12 : « t'as publié la vidéo dans toutes les langues ? », « Oui, télécharge » pour les voix naturelles
// d'Apple, « je valide toutes les vidéos qui arrivent »), puis polonais, coréen, japonais (« fais toutes les vidéos et
// toutes les langues »). Une langue sans vidéo verrait l'anglaise. Fabrication : ~/hopetsit-social/video_comment_ca_marche (voix.py, rendre.py, web.py).
// Poids : rien n'est chargé avant l'appui (preload="none") ; seule l'image d'aperçu l'est, et seulement quand le bloc
// approche de l'écran (loading="lazy"). Le bouton « lecture » est dessiné DANS l'image ; le vrai bouton la recouvre.
// L'appui lance la lecture dans le même geste (exigé par iPhone pour une vidéo avec du son).
// Mesure : cta_click « lecture_video_<langue> » (le préfixe lecture_ ne compte pas comme un clic d'action dans l'admin).
// Règle de l'équipe : tous les hooks en tête, aucun retour conditionnel avant.
import { useRef, useState } from "react";
import { trackSiteEvent } from "@/components/SiteAnalytics";

// `cle` : nom de la vidéo pour la mesure et les contrôles quand il y en a plusieurs par langue (vidéos du gardien et du
// promeneur, components/videos2312/RoleVideos2312.tsx) ; absent = la langue.
export type Video2312 = { lang: string; mp4: string; poster: string; vtt: string; label: string; captions: string; cle?: string };
type Video = Video2312;

// Cadre et fond du lecteur à la couleur du rôle que montre la vidéo (mêmes teintes que les en-têtes : identite1412.css).
const TONS_2312 = {
  owner: { fond: "bg-[#C73210]", cadre: "shadow-[0_0_0_1.5px_#FFD5BB,0_24px_44px_-28px_rgba(124,47,12,0.6)]" },
  sitter: { fond: "bg-[#215DEB]", cadre: "shadow-[0_0_0_1.5px_#C5D8FF,0_24px_44px_-28px_rgba(12,47,124,0.6)]" },
  walker: { fond: "bg-[#078A3C]", cadre: "shadow-[0_0_0_1.5px_#BCEBCF,0_24px_44px_-28px_rgba(5,80,40,0.6)]" },
} as const;

export const HOW_VIDEOS_2312: Partial<Record<string, Video>> = {
  fr: {
    lang: "fr",
    mp4: "/videos/hopetsit-how-it-works-fr.mp4",
    poster: "/videos/hopetsit-how-it-works-fr.jpg",
    vtt: "/videos/hopetsit-how-it-works-fr.vtt",
    label: "Lire la vidéo : comment marche HoPetSit (61 secondes)",
    captions: "Français",
  },
  en: {
    lang: "en",
    mp4: "/videos/hopetsit-how-it-works-en.mp4",
    poster: "/videos/hopetsit-how-it-works-en.jpg",
    vtt: "/videos/hopetsit-how-it-works-en.vtt",
    label: "Play the video: how HoPetSit works (56 seconds)",
    captions: "English",
  },
  es: {
    lang: "es",
    mp4: "/videos/hopetsit-how-it-works-es.mp4",
    poster: "/videos/hopetsit-how-it-works-es.jpg",
    vtt: "/videos/hopetsit-how-it-works-es.vtt",
    label: "Reproducir el vídeo: cómo funciona HoPetSit (57 segundos)",
    captions: "Español",
  },
  de: {
    lang: "de",
    mp4: "/videos/hopetsit-how-it-works-de.mp4",
    poster: "/videos/hopetsit-how-it-works-de.jpg",
    vtt: "/videos/hopetsit-how-it-works-de.vtt",
    label: "Video abspielen: So funktioniert HoPetSit (66 Sekunden)",
    captions: "Deutsch",
  },
  it: {
    lang: "it",
    mp4: "/videos/hopetsit-how-it-works-it.mp4",
    poster: "/videos/hopetsit-how-it-works-it.jpg",
    vtt: "/videos/hopetsit-how-it-works-it.vtt",
    label: "Riproduci il video: come funziona HoPetSit (58 secondi)",
    captions: "Italiano",
  },
  pt: {
    lang: "pt",
    mp4: "/videos/hopetsit-how-it-works-pt.mp4",
    poster: "/videos/hopetsit-how-it-works-pt.jpg",
    vtt: "/videos/hopetsit-how-it-works-pt.vtt",
    label: "Reproduzir o vídeo: como funciona a HoPetSit (65 segundos)",
    captions: "Português",
  },
  pl: {
    lang: "pl",
    mp4: "/videos/hopetsit-how-it-works-pl.mp4",
    poster: "/videos/hopetsit-how-it-works-pl.jpg",
    vtt: "/videos/hopetsit-how-it-works-pl.vtt",
    label: "Odtwórz wideo: jak działa HoPetSit (65 sekund)",
    captions: "Polski",
  },
  ko: {
    lang: "ko",
    mp4: "/videos/hopetsit-how-it-works-ko.mp4",
    poster: "/videos/hopetsit-how-it-works-ko.jpg",
    vtt: "/videos/hopetsit-how-it-works-ko.vtt",
    label: "영상 재생: HoPetSit 이용 방법 (65초)",
    captions: "한국어",
  },
  ja: {
    lang: "ja",
    mp4: "/videos/hopetsit-how-it-works-ja.mp4",
    poster: "/videos/hopetsit-how-it-works-ja.jpg",
    vtt: "/videos/hopetsit-how-it-works-ja.vtt",
    label: "動画を再生：HoPetSit の使い方（70秒）",
    captions: "日本語",
  },
};

/** Le bloc de l'accueil : choisit la vidéo de la langue (anglais à défaut). Le lecteur est RECRÉÉ quand la langue change
 *  (`key`) : sans cela, un visiteur qui change de langue garderait l'ancienne vidéo déjà chargée. */
export function HowVideo2312({ lang }: { lang: string }) {
  const v = HOW_VIDEOS_2312[lang] || HOW_VIDEOS_2312.en;
  if (!v) return null;
  return <Player2312 key={v.lang} v={v} />;
}

/** Le lecteur : image d'aperçu puis vidéo au premier appui. Sans réglage, c'est celui de l'accueil (propriétaire, orange).
 *  `ton` : couleur du rôle ; `className` : place dans la page ; `petit` : garde les coins de 20 px (deux lecteurs côte à côte). */
export function Player2312({ v, ton = "owner", className = "mx-auto mt-7 max-w-3xl md:mt-10", petit = false }: { v: Video; ton?: keyof typeof TONS_2312; className?: string; petit?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [on, setOn] = useState(false);
  const cle = v.cle || v.lang;
  const c = TONS_2312[ton];

  const start = () => {
    trackSiteEvent("cta_click", { label: `lecture_video_${cle}` });
    setOn(true);
    const el = ref.current;
    if (el) void el.play().catch(() => { /* lecture refusée : les commandes du lecteur sont affichées, un appui suffit */ });
  };

  return (
    <div className={className} data-home-video-2312={cle}>
      <div data-theme-keep="" className={`relative aspect-video overflow-hidden rounded-[20px] ${c.fond} ${c.cadre} ${petit ? "" : "md:rounded-[28px]"}`}>
        <video ref={ref} preload="none" playsInline controls={on} tabIndex={on ? 0 : -1} aria-hidden={on ? undefined : true}
          className={`absolute inset-0 h-full w-full ${c.fond} ${on ? "" : "invisible"}`}>
          <source src={v.mp4} type="video/mp4" />
          <track kind="captions" src={v.vtt} srcLang={v.lang} label={v.captions} />
        </video>
        {!on && (
          <button type="button" onClick={start} aria-label={v.label} data-home-video-play=""
            className="group absolute inset-0 block h-full w-full cursor-pointer focus-visible:outline focus-visible:outline-[4px] focus-visible:-outline-offset-4 focus-visible:outline-[#2B1712]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={v.poster} alt="" width={1280} height={720} loading="lazy" decoding="async"
              className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100" />
          </button>
        )}
      </div>
    </div>
  );
}

export default HowVideo2312;
