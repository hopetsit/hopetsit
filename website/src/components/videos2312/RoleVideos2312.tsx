"use client";

// 23/12/2026 (BOB) — les vidéos « comment ça marche » du GARDIEN et du PROMENEUR.
// Décisions de Daniel du 23/12 : « 3 vidéos côte à côte, ce serait trop ? » → une seule vidéo (propriétaire) sur l'accueil,
// celles du gardien et du promeneur « sur leurs pages » (« ok t'as raison ») ; « je valide toutes les vidéos qui arrivent » ;
// « tout parfait avec la zik » (musique douce sous la voix) ; puis « fais toutes les vidéos et toutes les langues ».
// Vrais écrans de l'app 675 (banc de démonstration de PAM), 6 étapes : profil et tarifs, demandes près de chez soi,
// candidature, discussion, réservation payée (gardien) ou balade en direct (promeneur), paiement après le service.
// Où : pages de recrutement qui existent (/devenir-petsitter, /become-a-pet-sitter, /ser-cuidador-de-mascotas,
// /tiersitter-werden, /diventare-pet-sitter) et page « Comment ça marche » (/how-it-works) dans toutes les langues.
// Fabrication : ~/hopetsit-social/video_comment_ca_marche (ecrire_scenes_roles.py, ecrire_scenes_langues.py, voix.py,
// rendre_role.py, mixer.py, web.py ; ce bloc de données est écrit par web_ts.py, ne pas le retoucher à la main).
// Poids : comme sur l'accueil, rien n'est chargé avant l'appui (lecteur partagé : components/home668/HowVideo2312.tsx).
// Mesure : cta_click « lecture_video_gardien_<langue> », « lecture_video_promeneur_<langue> » (préfixe lecture_ : pas un clic d'action).
import { HOW_VIDEOS_2312, Player2312, type Video2312 } from "@/components/home668/HowVideo2312";

type Fiche = Video2312 & { sous: string };

export const ROLE_VIDEOS_2312: Partial<Record<string, { sitter: Fiche; walker: Fiche }>> = {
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
  es: {
    sitter: {
      cle: "gardien_es",
      lang: "es",
      mp4: "/videos/hopetsit-how-it-works-sitter-es.mp4",
      poster: "/videos/hopetsit-how-it-works-sitter-es.jpg",
      vtt: "/videos/hopetsit-how-it-works-sitter-es.vtt",
      label: "Reproducir el vídeo: hazte cuidador en HoPetSit (66 segundos)",
      captions: "Español",
      sous: "Cuidador: del perfil al cobro, en 6 pasos.",
    },
    walker: {
      cle: "promeneur_es",
      lang: "es",
      mp4: "/videos/hopetsit-how-it-works-walker-es.mp4",
      poster: "/videos/hopetsit-how-it-works-walker-es.jpg",
      vtt: "/videos/hopetsit-how-it-works-walker-es.vtt",
      label: "Reproducir el vídeo: hazte paseador en HoPetSit (68 segundos)",
      captions: "Español",
      sous: "Paseador: del perfil al cobro, en 6 pasos.",
    },
  },
  de: {
    sitter: {
      cle: "gardien_de",
      lang: "de",
      mp4: "/videos/hopetsit-how-it-works-sitter-de.mp4",
      poster: "/videos/hopetsit-how-it-works-sitter-de.jpg",
      vtt: "/videos/hopetsit-how-it-works-sitter-de.vtt",
      label: "Video abspielen: Tiersitter werden mit HoPetSit (72 Sekunden)",
      captions: "Deutsch",
      sous: "Tiersitter: vom Profil bis zur Auszahlung.",
    },
    walker: {
      cle: "promeneur_de",
      lang: "de",
      mp4: "/videos/hopetsit-how-it-works-walker-de.mp4",
      poster: "/videos/hopetsit-how-it-works-walker-de.jpg",
      vtt: "/videos/hopetsit-how-it-works-walker-de.vtt",
      label: "Video abspielen: Gassigeher werden mit HoPetSit (77 Sekunden)",
      captions: "Deutsch",
      sous: "Gassigeher: vom Profil bis zur Auszahlung.",
    },
  },
  it: {
    sitter: {
      cle: "gardien_it",
      lang: "it",
      mp4: "/videos/hopetsit-how-it-works-sitter-it.mp4",
      poster: "/videos/hopetsit-how-it-works-sitter-it.jpg",
      vtt: "/videos/hopetsit-how-it-works-sitter-it.vtt",
      label: "Riproduci il video: diventa pet sitter su HoPetSit (65 secondi)",
      captions: "Italiano",
      sous: "Pet sitter: dal profilo al pagamento.",
    },
    walker: {
      cle: "promeneur_it",
      lang: "it",
      mp4: "/videos/hopetsit-how-it-works-walker-it.mp4",
      poster: "/videos/hopetsit-how-it-works-walker-it.jpg",
      vtt: "/videos/hopetsit-how-it-works-walker-it.vtt",
      label: "Riproduci il video: diventa dog walker su HoPetSit (70 secondi)",
      captions: "Italiano",
      sous: "Dog walker: dal profilo al pagamento.",
    },
  },
  pt: {
    sitter: {
      cle: "gardien_pt",
      lang: "pt",
      mp4: "/videos/hopetsit-how-it-works-sitter-pt.mp4",
      poster: "/videos/hopetsit-how-it-works-sitter-pt.jpg",
      vtt: "/videos/hopetsit-how-it-works-sitter-pt.vtt",
      label: "Reproduzir o vídeo: torna-te pet sitter no HoPetSit (74 segundos)",
      captions: "Português",
      sous: "Pet sitter: do perfil ao pagamento.",
    },
    walker: {
      cle: "promeneur_pt",
      lang: "pt",
      mp4: "/videos/hopetsit-how-it-works-walker-pt.mp4",
      poster: "/videos/hopetsit-how-it-works-walker-pt.jpg",
      vtt: "/videos/hopetsit-how-it-works-walker-pt.vtt",
      label: "Reproduzir o vídeo: torna-te passeador no HoPetSit (77 segundos)",
      captions: "Português",
      sous: "Passeador: do perfil ao pagamento.",
    },
  },
  pl: {
    sitter: {
      cle: "gardien_pl",
      lang: "pl",
      mp4: "/videos/hopetsit-how-it-works-sitter-pl.mp4",
      poster: "/videos/hopetsit-how-it-works-sitter-pl.jpg",
      vtt: "/videos/hopetsit-how-it-works-sitter-pl.vtt",
      label: "Odtwórz wideo: zostań opiekunem w HoPetSit (71 sekund)",
      captions: "Polski",
      sous: "Opiekun: od profilu do wypłaty.",
    },
    walker: {
      cle: "promeneur_pl",
      lang: "pl",
      mp4: "/videos/hopetsit-how-it-works-walker-pl.mp4",
      poster: "/videos/hopetsit-how-it-works-walker-pl.jpg",
      vtt: "/videos/hopetsit-how-it-works-walker-pl.vtt",
      label: "Odtwórz wideo: zostań wyprowadzaczem psów w HoPetSit (75 sekund)",
      captions: "Polski",
      sous: "Wyprowadzacz: od profilu do wypłaty.",
    },
  },
  ko: {
    sitter: {
      cle: "gardien_ko",
      lang: "ko",
      mp4: "/videos/hopetsit-how-it-works-sitter-ko.mp4",
      poster: "/videos/hopetsit-how-it-works-sitter-ko.jpg",
      vtt: "/videos/hopetsit-how-it-works-sitter-ko.vtt",
      label: "영상 재생: HoPetSit 펫시터 되기 (72초)",
      captions: "한국어",
      sous: "펫시터: 프로필부터 정산까지.",
    },
    walker: {
      cle: "promeneur_ko",
      lang: "ko",
      mp4: "/videos/hopetsit-how-it-works-walker-ko.mp4",
      poster: "/videos/hopetsit-how-it-works-walker-ko.jpg",
      vtt: "/videos/hopetsit-how-it-works-walker-ko.vtt",
      label: "영상 재생: HoPetSit 산책 도우미 되기 (78초)",
      captions: "한국어",
      sous: "산책 도우미: 프로필부터 정산까지.",
    },
  },
  ja: {
    sitter: {
      cle: "gardien_ja",
      lang: "ja",
      mp4: "/videos/hopetsit-how-it-works-sitter-ja.mp4",
      poster: "/videos/hopetsit-how-it-works-sitter-ja.jpg",
      vtt: "/videos/hopetsit-how-it-works-sitter-ja.vtt",
      label: "動画を再生：HoPetSit でペットシッターになる（79秒）",
      captions: "日本語",
      sous: "シッター：登録から報酬まで",
    },
    walker: {
      cle: "promeneur_ja",
      lang: "ja",
      mp4: "/videos/hopetsit-how-it-works-walker-ja.mp4",
      poster: "/videos/hopetsit-how-it-works-walker-ja.jpg",
      vtt: "/videos/hopetsit-how-it-works-walker-ja.vtt",
      label: "動画を再生：HoPetSit でドッグウォーカーになる（84秒）",
      captions: "日本語",
      sous: "ウォーカー：登録から報酬まで",
    },
  },
};

// Légende de la vidéo du propriétaire quand les trois vidéos sont côte à côte (page « Comment ça marche »).
const OWNER_SOUS_2312: Record<string, string> = {
  fr: "Propriétaire : de la demande au paiement.",
  en: "Pet owner: from request to payment.",
  es: "Propietario: de la solicitud al pago.",
  de: "Tierhalter: von der Anfrage bis zur Zahlung.",
  it: "Proprietario: dalla richiesta al pagamento.",
  pt: "Dono: do pedido ao pagamento.",
  pl: "Właściciel: od zgłoszenia do płatności.",
  ko: "반려인: 요청부터 결제까지.",
  ja: "飼い主：依頼からお支払いまで",
};

/** Les deux vidéos d'une langue : côte à côte à partir de 640 px, l'une sous l'autre sur téléphone. Rien si la langue n'en a pas. */
export function RoleVideos2312({ lang }: { lang: string }) {
  const p = ROLE_VIDEOS_2312[lang];
  if (!p) return null;
  return (
    <div className="mt-6 grid gap-x-5 gap-y-6 sm:grid-cols-2" data-role-videos-2312={lang}>
      {(["sitter", "walker"] as const).map((r) => (
        <figure key={r} className="m-0 min-w-0">
          <Player2312 v={p[r]} ton={r} className="" petit />
          <figcaption className={`mt-2.5 text-balance text-sm font-semibold ${r === "sitter" ? "text-sitter-dark" : "text-walker-dark"}`}>{p[r].sous}</figcaption>
        </figure>
      ))}
    </div>
  );
}

/** Page « Comment ça marche » (/how-it-works) — l'idée de Daniel du 23/12, « 3 vidéos côte à côte pour chacun des rôles »,
 *  à sa place : propriétaire, gardien, promeneur, côte à côte à partir de 768 px, l'une sous l'autre sur téléphone.
 *  Si une langue n'a pas (encore) les vidéos des deux rôles : la vidéo du propriétaire seule (celle de la langue, l'anglaise
 *  à défaut), comme sur l'accueil. Les lecteurs sont recréés quand le visiteur change de langue (`key`). */
export function AllVideos2312({ lang }: { lang: string }) {
  const owner = HOW_VIDEOS_2312[lang] || HOW_VIDEOS_2312.en;
  if (!owner) return null;
  const p = ROLE_VIDEOS_2312[lang];
  if (!p) return <Player2312 key={owner.lang} v={owner} className="mx-auto max-w-3xl" />;
  const items = [
    { ton: "owner" as const, v: owner, sous: OWNER_SOUS_2312[lang] || OWNER_SOUS_2312.en, encre: "text-owner-dark" },
    { ton: "sitter" as const, v: p.sitter, sous: p.sitter.sous, encre: "text-sitter-dark" },
    { ton: "walker" as const, v: p.walker, sous: p.walker.sous, encre: "text-walker-dark" },
  ];
  return (
    <div className="grid gap-x-5 gap-y-7 md:grid-cols-3" data-all-videos-2312={lang}>
      {items.map((i) => (
        <figure key={`${i.ton}-${lang}`} className="m-0 min-w-0">
          <Player2312 v={i.v} ton={i.ton} className="" petit />
          <figcaption className={`mt-2.5 text-balance text-sm font-semibold ${i.encre}`}>{i.sous}</figcaption>
        </figure>
      ))}
    </div>
  );
}

export default RoleVideos2312;
