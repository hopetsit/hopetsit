import type { Metadata } from "next";
import Image from "next/image";
import Link from "@/components/SiteLink";

// 2026-W49 — SEO : article de recrutement ciblé sur le 17e arrondissement
// (Batignolles, Ternes, parc Martin-Luther-King), généré par la routine
// marketing hebdomadaire (semaine ISO 49, impaire = recrutement). Choisi
// parmi les arrondissements encore sans article dédié (11e, 15e, 18e et 2e
// sont déjà couverts) ; le 17e est déjà cité comme zone de forte demande
// dans « devenir-pet-sitter-combien-ca-rapporte », qui pointe vers la page
// ville /devenir-petsitter/paris-17 — ce nouvel article lui donne enfin son
// propre contenu, avec un lien entrant depuis un article déjà indexé.
// Image propre ajoutée le 07/12/2026 (GUS, contrôle du lundi).
const COVER = "https://www.hopetsit.com/blog/devenir-pet-sitter-paris-17e.jpg";
const COVER_ALT = "Chat roux en gros plan, couverture du guide pour devenir pet sitter dans le 17e arrondissement de Paris";
export const metadata: Metadata = {
  title: "Devenir pet sitter dans le 17e arrondissement de Paris : le guide",
  description:
    "Batignolles, Ternes, parc Martin-Luther-King : un arrondissement plein de nouveaux chiots à sociabiliser. Comment y trouver ses premiers clients en pet sitting.",
  alternates: {
    canonical: "https://www.hopetsit.com/blog/devenir-pet-sitter-paris-17e",
  },
  openGraph: {
    title: "Devenir pet sitter dans le 17e arrondissement de Paris : le guide",
    description: "Batignolles, Ternes, parc Martin-Luther-King : un arrondissement plein de nouveaux chiots à sociabiliser. Comment y trouver ses premiers clients en pet sitting.",
    url: "https://www.hopetsit.com/blog/devenir-pet-sitter-paris-17e",
    type: "article",
    locale: "fr_FR",
    siteName: "HoPetSit",
    images: [{ url: COVER, width: 1200, height: 630, alt: COVER_ALT }],
  },
};

const FAQ = [
  {
    q: "Pourquoi le 17e arrondissement en particulier ?",
    a: "Batignolles et les Ternes ont accueilli beaucoup de nouveaux habitants ces dernières années, souvent de jeunes familles qui viennent d'adopter leur premier chien. Un chiot qui découvre la ville a besoin de sorties fréquentes et de quelqu'un de confiance quand ses propriétaires travaillent — une demande qui revient toute l'année, pas seulement pendant les vacances.",
  },
  {
    q: "Faut-il habiter le 17e pour y trouver des clients ?",
    a: "Non, mais connaître le secteur aide beaucoup : le square des Batignolles, le parc Martin-Luther-King ou les abords de la place des Ternes sont des repères que les propriétaires citent spontanément. Mentionnez-les dans votre profil si vous les connaissez.",
  },
  {
    q: "Combien peut-on gagner en pet sitting dans le quartier ?",
    a: "Les tarifs pratiqués à Paris tournent autour de 12 à 20 € la promenade et 20 à 30 € la garde à la journée, parfois 25 à 45 € avec une nuit. Rien n'est garanti à l'avance : ce qui compte, c'est le nombre de propriétaires qui vous réservent, puis vous réservent de nouveau.",
  },
  {
    q: "Un chiot, ce n'est pas plus de travail qu'un chien adulte ?",
    a: "Les sorties sont plus courtes mais plus fréquentes, et la patience compte plus que la force physique. Si vous débutez, c'est souvent une bonne porte d'entrée : les propriétaires de chiots cherchent avant tout quelqu'un de régulier et de rassurant, pas un profil expérimenté sur tous les gabarits de chien.",
  },
  {
    q: "Quel statut choisir pour être payé légalement ?",
    a: "La plupart des pet sitters occasionnels choisissent le statut d'auto-entrepreneur, simple à créer en ligne. Pour les questions précises de cotisations ou de plafonds, renseignez-vous directement auprès de l'URSSAF ou d'un expert-comptable plutôt que de vous fier à une estimation approximative.",
  },
];

export default function ArticleParis17e() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: "Devenir pet sitter dans le 17e arrondissement de Paris : le guide",
        inLanguage: "fr",
        image: { "@type": "ImageObject", url: COVER, width: 1200, height: 630 },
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
      <p className="text-sm font-semibold text-owner">Guide par quartier · 2026</p>
      <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-ink md:text-4xl">
        Devenir pet sitter dans le 17e arrondissement de Paris
      </h1>
      <Image
        src="/blog/devenir-pet-sitter-paris-17e.jpg"
        alt={COVER_ALT}
        width={1200}
        height={630}
        priority
        sizes="(max-width: 768px) 100vw, 768px"
        className="mt-6 h-auto w-full rounded-2xl"
      />
      <p className="mt-4 text-lg leading-relaxed text-ink-muted">
        Batignolles, les Ternes, le parc Martin-Luther-King : le 17e a vu
        s'installer beaucoup de nouveaux habitants ces dernières années, et
        avec eux, beaucoup de chiots. Un chiot qui vient d'arriver dans un
        appartement parisien a besoin de sorties courtes mais fréquentes, et
        ses propriétaires travaillent en journée. C'est une demande précise,
        mais régulière, et encore peu couverte par des pet sitters installés
        dans le quartier.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        Pourquoi ce quartier en particulier
      </h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Autour des Batignolles, le square et ses jardins attirent des
        familles qui ont souvent adopté leur premier animal récemment. Vers
        les Ternes, les immeubles haussmanniens abritent une clientèle plus
        aisée, habituée à faire garder un chien pendant un déplacement
        professionnel. Et le long du parc Martin-Luther-King, les nouveaux
        programmes immobiliers ont amené une population jeune, souvent en
        télétravail partiel, qui cherche surtout de la régularité plutôt
        qu'une garde ponctuelle.
      </p>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Un chiot qui découvre la ville demande de la patience : apprendre à
        marcher en laisse au milieu du bruit, croiser d'autres chiens sans
        paniquer, accepter l'ascenseur. Beaucoup de propriétaires préfèrent
        confier ces premières sorties à quelqu'un de calme et disponible
        plutôt qu'à un profil expérimenté sur des chiens de grande taille.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        Ce que vous pouvez facturer
      </h2>
      <div className="mt-5 overflow-x-auto rounded-2xl border border-ink/5 bg-white shadow-card">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-ink/10 text-ink">
              <th className="p-4 font-bold">Prestation</th>
              <th className="p-4 font-bold">Tarif courant</th>
              <th className="p-4 font-bold">Temps passé</th>
            </tr>
          </thead>
          <tbody className="text-ink-muted">
            <tr className="border-b border-ink/5">
              <td className="p-4 font-semibold text-ink">Promenade courte (chiot)</td>
              <td className="p-4">12 – 18 €</td>
              <td className="p-4">20 à 30 min</td>
            </tr>
            <tr className="border-b border-ink/5">
              <td className="p-4 font-semibold text-ink">Promenade classique</td>
              <td className="p-4">12 – 20 €</td>
              <td className="p-4">30 min à 1 h</td>
            </tr>
            <tr>
              <td className="p-4 font-semibold text-ink">Garde à la journée</td>
              <td className="p-4">20 – 30 €</td>
              <td className="p-4">Journée, sans nuit</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="mt-4 text-sm text-ink-muted">
        Un chiot sort plus souvent mais moins longtemps qu'un chien adulte :
        de bons créneaux réguliers comptent souvent plus qu'une seule longue
        promenade par jour.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        Comment trouver ses premiers clients dans le quartier
      </h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Soyez précis sur les rues et les parcs que vous connaissez
        (Batignolles, les Ternes, Martin-Luther-King) et sur vos disponibilités
        réelles en semaine. Un propriétaire de chiot cherche avant tout
        quelqu'un de fiable et de patient, pas forcément une expérience sur
        tous les gabarits de chien : dites clairement si vous êtes à l'aise
        avec un jeune chien qui apprend encore les bases.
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
            className="rounded-2xl border border-ink/5 bg-white p-5 shadow-card"
          >
            <h3 className="font-bold text-ink">{f.q}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{f.a}</p>
          </div>
        ))}
      </div>

      <div className="mt-14 rounded-3xl bg-owner-light p-8 text-center">
        <h2 className="font-display text-2xl font-extrabold text-ink">
          Devenez pet sitter dans le 17e
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
          Inscription gratuite, vous fixez vos tarifs et vos disponibilités.
          Paiement sécurisé, profil vérifié et suivi GPS de chaque promenade.
        </p>
        <Link
          href="/devenir-petsitter/paris-17"
          className="mt-5 inline-block rounded-full bg-owner px-7 py-3 text-sm font-bold text-white"
        >
          Devenir pet sitter dans le 17e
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
