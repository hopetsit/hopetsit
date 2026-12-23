"use client";

// 23/12/2026 (BOB) — les vidéos « comment ça marche » du GARDIEN et du PROMENEUR, sur les pages de recrutement
// /devenir-petsitter et /become-a-pet-sitter. Décision de Daniel du 23/12 : « 3 vidéos côte à côte, ce serait trop ? » →
// une seule vidéo (propriétaire) sur l'accueil, celles du gardien et du promeneur « sur leurs pages » (« ok t'as raison »),
// puis « je valide toutes les vidéos qui arrivent » et « tout parfait avec la zik » (musique douce sous la voix).
// Vrais écrans de l'app 675 (banc de démonstration de PAM), 6 étapes : profil et tarifs, demandes près de chez soi,
// candidature, discussion, réservation payée (gardien) ou balade en direct (promeneur), paiement après le service.
// Français et anglais seulement : les captures des deux rôles n'existent que dans ces deux langues.
// Fabrication : ~/hopetsit-social/video_comment_ca_marche (ecrire_scenes_roles.py, voix.py, rendre_role.py, mixer.py, web.py).
// Poids : comme sur l'accueil, rien n'est chargé avant l'appui (lecteur partagé : components/home668/HowVideo2312.tsx).
// Mesure : cta_click « lecture_video_gardien_fr », « lecture_video_promeneur_fr », « …_en » (préfixe lecture_ : pas un clic d'action).
import { HOW_VIDEOS_2312, Player2312, type Video2312 } from "@/components/home668/HowVideo2312";

type Fiche = Video2312 & { sous: string };

export const ROLE_VIDEOS_2312: Record<"fr" | "en", { sitter: Fiche; walker: Fiche }> = {
  fr: {
    sitter: {
      cle: "gardien_fr",
      lang: "fr",
      mp4: "/videos/hopetsit-how-it-works-sitter-fr.mp4",
      poster: "/videos/hopetsit-how-it-works-sitter-fr.jpg",
      vtt: "/videos/hopetsit-how-it-works-sitter-fr.vtt",
      label: "Lire la vidéo : devenir gardien sur HoPetSit (72 secondes)",
      captions: "Français",
      sous: "Gardien : du profil au paiement, en 6 étapes.",
    },
    walker: {
      cle: "promeneur_fr",
      lang: "fr",
      mp4: "/videos/hopetsit-how-it-works-walker-fr.mp4",
      poster: "/videos/hopetsit-how-it-works-walker-fr.jpg",
      vtt: "/videos/hopetsit-how-it-works-walker-fr.vtt",
      label: "Lire la vidéo : devenir promeneur sur HoPetSit (76 secondes)",
      captions: "Français",
      sous: "Promeneur : du profil au paiement, en 6 étapes.",
    },
  },
  en: {
    sitter: {
      cle: "gardien_en",
      lang: "en",
      mp4: "/videos/hopetsit-how-it-works-sitter-en.mp4",
      poster: "/videos/hopetsit-how-it-works-sitter-en.jpg",
      vtt: "/videos/hopetsit-how-it-works-sitter-en.vtt",
      label: "Play the video: become a pet sitter on HoPetSit (63 seconds)",
      captions: "English",
      sous: "Pet sitter: from profile to payout, in 6 steps.",
    },
    walker: {
      cle: "promeneur_en",
      lang: "en",
      mp4: "/videos/hopetsit-how-it-works-walker-en.mp4",
      poster: "/videos/hopetsit-how-it-works-walker-en.jpg",
      vtt: "/videos/hopetsit-how-it-works-walker-en.vtt",
      label: "Play the video: become a dog walker on HoPetSit (66 seconds)",
      captions: "English",
      sous: "Dog walker: from profile to payout, in 6 steps.",
    },
  },
};

/** Les deux vidéos : côte à côte à partir de 640 px, l'une sous l'autre sur téléphone. */
export function RoleVideos2312({ lang }: { lang: "fr" | "en" }) {
  const p = ROLE_VIDEOS_2312[lang];
  return (
    <div className="mt-6 grid gap-x-5 gap-y-6 sm:grid-cols-2" data-role-videos-2312={lang}>
      {(["sitter", "walker"] as const).map((r) => (
        <figure key={r} className="m-0 min-w-0">
          <Player2312 v={p[r]} ton={r} className="" petit />
          <figcaption className={`mt-2.5 text-sm font-semibold ${r === "sitter" ? "text-sitter-dark" : "text-walker-dark"}`}>{p[r].sous}</figcaption>
        </figure>
      ))}
    </div>
  );
}

// Légende de la vidéo du propriétaire quand les trois vidéos sont côte à côte (page « Comment ça marche »).
const OWNER_SOUS_2312: Record<"fr" | "en", string> = {
  fr: "Propriétaire : de la demande au paiement.",
  en: "Pet owner: from request to payment.",
};

/** Page « Comment ça marche » (/how-it-works) — l'idée de Daniel du 23/12, « 3 vidéos côte à côte pour chacun des rôles »,
 *  à sa place : propriétaire, gardien, promeneur, côte à côte à partir de 768 px, l'une sous l'autre sur téléphone.
 *  Français et anglais : les trois. Autres langues : la vidéo du propriétaire seule (celle de la langue, l'anglaise à
 *  défaut), comme sur l'accueil. Les lecteurs sont recréés quand le visiteur change de langue (`key`). */
export function AllVideos2312({ lang }: { lang: string }) {
  const owner = HOW_VIDEOS_2312[lang] || HOW_VIDEOS_2312.en;
  if (!owner) return null;
  if (lang !== "fr" && lang !== "en") return <Player2312 key={owner.lang} v={owner} className="mx-auto max-w-3xl" />;
  const p = ROLE_VIDEOS_2312[lang];
  const items = [
    { ton: "owner" as const, v: owner, sous: OWNER_SOUS_2312[lang], encre: "text-owner-dark" },
    { ton: "sitter" as const, v: p.sitter, sous: p.sitter.sous, encre: "text-sitter-dark" },
    { ton: "walker" as const, v: p.walker, sous: p.walker.sous, encre: "text-walker-dark" },
  ];
  return (
    <div className="grid gap-x-5 gap-y-7 md:grid-cols-3" data-all-videos-2312={lang}>
      {items.map((i) => (
        <figure key={`${i.ton}-${lang}`} className="m-0 min-w-0">
          <Player2312 v={i.v} ton={i.ton} className="" petit />
          <figcaption className={`mt-2.5 text-sm font-semibold ${i.encre}`}>{i.sous}</figcaption>
        </figure>
      ))}
    </div>
  );
}

export default RoleVideos2312;
