import type { Metadata } from "next";
import Image from "next/image";
import Link from "@/components/SiteLink";

// 2026-W51 — SEO : article de recrutement ciblé sur le 19e arrondissement
// (Buttes-Chaumont, La Villette, le bassin), généré par la routine marketing
// hebdomadaire (semaine ISO 51, impaire = recrutement). Choisi parmi les
// arrondissements encore sans article dédié (2e, 11e, 15e, 17e et 18e sont
// déjà couverts) ; le 19e est déjà cité comme zone de forte demande dans
// « devenir-pet-sitter-combien-ca-rapporte », qui pointe vers la page ville
// /devenir-petsitter/paris-19 — ce nouvel article lui donne enfin son propre
// contenu, avec un lien entrant depuis un article déjà indexé.
const COVER = "https://www.hopetsit.com/blog/devenir-pet-sitter-paris-19e.jpg";
const COVER_ALT = "Un chat roux en gros plan, couverture du guide pour devenir pet sitter dans le 19e arrondissement de Paris";

export const metadata: Metadata = {
  title: "Devenir pet sitter dans le 19e arrondissement de Paris : le guide",
  description:
    "Buttes-Chaumont, La Villette, le bassin : un arrondissement aux parcs immenses où la promenade est demandée toute la semaine. Comment y trouver ses premiers clients.",
  alternates: {
    canonical: "https://www.hopetsit.com/blog/devenir-pet-sitter-paris-19e",
  },  openGraph: {
    title: "Devenir pet sitter dans le 19e arrondissement de Paris : le guide",
    description:
      "Buttes-Chaumont, La Villette, le bassin : un arrondissement aux parcs immenses où la promenade est demandée toute la semaine. Comment y trouver ses premiers clients.",
    url: "https://www.hopetsit.com/blog/devenir-pet-sitter-paris-19e",
    type: "article",
    locale: "fr_FR",
    siteName: "HoPetSit",
    images: [{ url: COVER, width: 1200, height: 630, alt: COVER_ALT }],
  },

};

const FAQ = [
  {
    q: "Pourquoi le 19e arrondissement en particulier ?",
    a: "Les Buttes-Chaumont, le bassin de la Villette et le parc de la Villette offrent des kilomètres d'espace rare à Paris. Beaucoup de propriétaires y promènent déjà leur chien seuls, mais travaillent en semaine et cherchent quelqu'un de fiable pour les sorties du midi ou de fin de journée — une demande qui revient toute l'année.",
  },
  {
    q: "Faut-il habiter le 19e pour y trouver des clients ?",
    a: "Non, mais connaître le secteur aide beaucoup : les Buttes-Chaumont, les quais du canal de l'Ourcq ou le parc de la Villette sont des repères que les propriétaires citent spontanément. Mentionnez-les dans votre profil si vous les connaissez déjà.",
  },
  {
    q: "Combien peut-on gagner en pet sitting dans le quartier ?",
    a: "Sur les profils publics HoPetSit à Paris, le tarif médian est de 20 € la journée de garde (26 gardiens) et de 10 € la promenade (22 promeneurs), relevé du 21 décembre 2026. Chacun fixe librement son prix. Rien n'est garanti à l'avance : ce qui compte, c'est le nombre de propriétaires qui vous réservent, puis vous réservent de nouveau.",
  },
  {
    q: "Les grands parcs changent-ils le travail de promeneur ?",
    a: "Oui, dans le bon sens : plus d'espace pour laisser courir un chien en laisse longue, moins de rues à traverser, et des trajets souvent plus longs mais plus agréables. Prévoyez simplement un peu plus de temps pour rejoindre le parc depuis l'appartement du propriétaire.",
  },
  {
    q: "Quel statut choisir pour être payé légalement ?",
    a: "La plupart des pet sitters occasionnels choisissent le statut d'auto-entrepreneur, simple à créer en ligne. Pour les questions précises de cotisations ou de plafonds, renseignez-vous directement auprès de l'URSSAF ou d'un expert-comptable plutôt que de vous fier à une estimation approximative.",
  },
];

export default function ArticleParis19e() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        image: { "@type": "ImageObject", url: COVER, width: 1200, height: 630 },
        headline: "Devenir pet sitter dans le 19e arrondissement de Paris : le guide",
        inLanguage: "fr",
        author: { "@type": "Organization", name: "HoPetSit" },
        publisher: {
          "@type": "Organization",
          name: "HoPetSit",
          url: "https://www.hopetsit.com",
        },
      },
      {
        "@type": "FAQPage",
        mainEntity: FAQ.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
    ],
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-16 md:py-24">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <header className="hps-head">
        <p>Guide par quartier · 2026</p>
        <h1>
        Devenir pet sitter dans le 19e arrondissement de Paris
      </h1>
      </header>
      <Image
        src="/blog/devenir-pet-sitter-paris-19e.jpg"
        alt={COVER_ALT}
        width={1200}
        height={630}
        priority
        sizes="(max-width: 768px) 100vw, 768px"
        className="mt-6 h-auto w-full rounded-2xl"
      />
      <p className="mt-4 text-lg leading-relaxed text-ink-muted">
        Les Buttes-Chaumont, le bassin de la Villette, le parc de la Villette :
        le 19e arrondissement a l'un des plus grands espaces verts de Paris,
        et des milliers de chiens qui en profitent chaque jour. Le problème
        n'est pas l'envie de promener, c'est le temps : beaucoup de
        propriétaires travaillent en semaine et ne peuvent pas rentrer à midi.
        C'est une demande précise, régulière, et encore peu couverte par des
        pet sitters installés dans le quartier.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        Pourquoi ce quartier en particulier
      </h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Autour des Buttes-Chaumont, les allées en pente et les grandes
        pelouses attirent des propriétaires qui aiment laisser leur chien se
        dépenser vraiment, pas seulement faire le tour du pâté de maisons.
        Vers le bassin de la Villette et le canal de l'Ourcq, de jeunes actifs
        en appartement cherchent surtout une sortie fiable en milieu de
        journée. Et près du parc de la Villette, les grandes résidences
        récentes ont amené une population plus jeune, souvent en
        télétravail partiel, qui privilégie la régularité à la garde
        ponctuelle.
      </p>
      <p className="mt-4 leading-relaxed text-ink-muted">
        C'est aussi un arrondissement où l'espace change la nature du
        travail : moins de rues à traverser, plus de chemins où un chien peut
        marcher sans se faire bousculer. Pour un promeneur, c'est souvent une
        promenade plus agréable qu'ailleurs à Paris — à condition de prévoir
        le temps de trajet depuis l'immeuble du propriétaire jusqu'au parc.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        Ce que vous pouvez facturer
      </h2>
      <div className="mt-5 overflow-x-auto rounded-3xl bg-white shadow-card">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-line text-ink">
              <th className="p-4 font-bold">Prestation</th>
              <th className="p-4 font-bold">Tarif médian à Paris</th>
              <th className="p-4 font-bold">Temps passé</th>
            </tr>
          </thead>
          <tbody className="text-ink-muted">
            <tr className="border-b border-line">
              <td className="p-4 font-semibold text-ink">Promenade au parc</td>
              <td className="p-4">10 € (22 promeneurs)</td>
              <td className="p-4">30 min à 1 h</td>
            </tr>
            <tr>
              <td className="p-4 font-semibold text-ink">Garde à la journée</td>
              <td className="p-4">20 € (26 gardiens)</td>
              <td className="p-4">Journée, sans nuit</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="mt-4 text-sm text-ink-muted">
        Premier tarif de chaque profil public HoPetSit à Paris, relevé le 21
        décembre 2026. Pour une garde avec nuit, chacun fixe son prix : pas
        assez de profils pour une médiane. Rien n'est garanti à l'avance : ce
        qui compte, c'est la régularité des clients.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        Comment trouver ses premiers clients dans le quartier
      </h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Soyez précis sur les lieux que vous connaissez (les Buttes-Chaumont,
        les quais de l'Ourcq, le parc de la Villette) et sur vos
        disponibilités réelles en semaine, surtout en milieu de journée. Un
        propriétaire qui travaille cherche avant tout quelqu'un de fiable à
        heure fixe, pas forcément une expérience sur tous les gabarits de
        chien : dites clairement ce que vous savez faire.
      </p>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Votre première mission compte double : elle vous donne votre premier
        avis, qui rassure ensuite les propriétaires suivants. N'hésitez pas à
        commencer par des visites pour chats ou de petits chiens si vous
        débutez, avant d'accepter des gardes plus longues.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        Quel statut pour être payé légalement
      </h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        La plupart des pet sitters occasionnels choisissent le statut
        d'auto-entrepreneur, qui se crée gratuitement en ligne et se cumule
        facilement avec un emploi salarié ou des études. Pour les questions
        précises de cotisations ou de plafonds, renseignez-vous directement
        auprès de l'URSSAF ou d'un expert-comptable : les règles évoluent et
        méritent une réponse à jour plutôt qu'une estimation approximative.
      </p>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Passer par un cadre où le paiement est sécurisé et tracé, comme{" "}
        <Link
          href="/blog/devenir-pet-sitter-combien-ca-rapporte"
          className="font-semibold text-owner underline"
        >
          notre guide sur les revenus du pet sitting
        </Link>{" "}
        le détaille, évite aussi les malentendus avec des paiements de la main
        à la main.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        Questions fréquentes
      </h2>
      <div className="mt-6 space-y-4">
        {FAQ.map((f) => (
          <div
            key={f.q}
            className="rounded-3xl bg-white p-5 shadow-card"
          >
            <h3 className="font-bold text-ink">{f.q}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{f.a}</p>
          </div>
        ))}
      </div>

      <div className="mt-14 rounded-3xl bg-owner-light p-8 text-center">
        <h2 className="font-display text-2xl font-extrabold text-ink">
          Devenez pet sitter dans le 19e
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
          Inscription gratuite, vous fixez vos tarifs et vos disponibilités.
          Paiement sécurisé, profil vérifié et suivi GPS de chaque promenade.
        </p>
        <Link
          href="/devenir-petsitter/paris-19"
          className="mt-5 inline-block rounded-full bg-owner px-7 py-3 text-sm font-bold text-white"
        >
          Devenir pet sitter dans le 19e
        </Link>
        <p className="mt-3 text-xs text-ink-soft">
          Vous voulez connaître les tarifs ailleurs à Paris ?{" "}
          <Link href="/blog/tarif-promeneur-de-chien-paris" className="underline">
            Promeneur de chien à Paris : les tarifs
          </Link>
          {" · "}
          <Link href="/blog/devenir-pet-sitter-paris-18e" className="underline">
            Le guide du 18e arrondissement
          </Link>
        </p>
      </div>
    </div>
  );
}
