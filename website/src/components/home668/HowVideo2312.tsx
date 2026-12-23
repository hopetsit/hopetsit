"use client";

// 23/12/2026 (BOB, Daniel : « je valide les vidéos », « une seule vidéo propriétaire sur l'accueil ») — la vidéo
// « comment ça marche » (56 s, vrais écrans de l'app 675, voix de synthèse), dans la section du même nom.
// Une vidéo par LANGUE : le bloc ne s'affiche que si la vidéo existe dans la langue du visiteur (anglais pour
// l'instant ; les autres langues gardent la page telle quelle). Fabrication : ~/hopetsit-social/video_comment_ca_marche.
// Poids : rien n'est chargé avant l'appui (preload="none") ; seule l'image d'aperçu l'est, et seulement quand le bloc
// approche de l'écran (loading="lazy"). Le bouton « lecture » est dessiné DANS l'image ; le vrai bouton la recouvre.
// L'appui lance la lecture dans le même geste (exigé par iPhone pour une vidéo avec du son).
// Mesure : cta_click « lecture_video_<langue> » (le préfixe lecture_ ne compte pas comme un clic d'action dans l'admin).
// Règle de l'équipe : tous les hooks en tête, aucun retour conditionnel avant.
import { useRef, useState } from "react";
import { trackSiteEvent } from "@/components/SiteAnalytics";

type Video = { mp4: string; poster: string; vtt: string; label: string; captions: string };

export const HOW_VIDEOS_2312: Partial<Record<string, Video>> = {
  en: {
    mp4: "/videos/hopetsit-how-it-works-en.mp4",
    poster: "/videos/hopetsit-how-it-works-en.jpg",
    vtt: "/videos/hopetsit-how-it-works-en.vtt",
    label: "Play the video: how HoPetSit works (56 seconds)",
    captions: "English",
  },
};

export function HowVideo2312({ lang }: { lang: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [on, setOn] = useState(false);
  const v = HOW_VIDEOS_2312[lang];
  if (!v) return null;

  const start = () => {
    trackSiteEvent("cta_click", { label: `lecture_video_${lang}` });
    setOn(true);
    const el = ref.current;
    if (el) void el.play().catch(() => { /* lecture refusée : les commandes du lecteur sont affichées, un appui suffit */ });
  };

  return (
    <div className="mx-auto mt-7 max-w-3xl md:mt-10" data-home-video-2312={lang}>
      <div data-theme-keep="" className="relative aspect-video overflow-hidden rounded-[20px] bg-[#C73210] shadow-[0_0_0_1.5px_#FFD5BB,0_24px_44px_-28px_rgba(124,47,12,0.6)] md:rounded-[28px]">
        <video ref={ref} preload="none" playsInline controls={on} tabIndex={on ? 0 : -1} aria-hidden={on ? undefined : true}
          className={`absolute inset-0 h-full w-full bg-[#C73210] ${on ? "" : "invisible"}`}>
          <source src={v.mp4} type="video/mp4" />
          <track kind="captions" src={v.vtt} srcLang={lang} label={v.captions} />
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
