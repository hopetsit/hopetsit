import type { Metadata } from "next";
import Image from "next/image";
import Link from "@/components/SiteLink";
import ParisGuidesLinks from "@/components/ParisGuidesLinks";

// 2026-W50 (marketing hebdo, dimanche) — semaine paire = propriétaires. Angle hiver, jamais
// couvert côté Paris (l'équivalent existait déjà pour New York : nyc-winter-dog-walks).
// Aucun tarif inventé : les fourchettes reprennent celles déjà publiées sur
// /blog/tarif-promeneur-de-chien-paris.
const URL = "https://www.hopetsit.com/blog/promener-son-chien-en-hiver-a-paris";
const TITLE = "Promener son chien en hiver à Paris : nuit qui tombe tôt, froid et sel";
const DESCRIPTION =
  "Nuit qui tombe à 17 h, trottoirs salés, coussinets gelés : comment adapter la promenade de votre chien à l'hiver parisien, et comment trouver un promeneur quand vous rentrez tard.";
const HEADLINE = "Promener son chien en hiver à Paris : ce qui change et comment s'organiser";

// 14/12/2026 (GUS, contrôle du lundi) : image propre à l'article (avant : og-image générique).
const COVER = "https://www.hopetsit.com/blog/promener-son-chien-en-hiver-a-paris.jpg";
const COVER_ALT = "Golden retriever sous les flocons, couverture du guide pour promener son chien en hiver à Paris";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: URL },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: URL,
    type: "article",
    locale: "fr_FR",
    siteName: "HoPetSit",
    images: [{ url: COVER, width: 1200, height: 630, alt: COVER_ALT }],
  },
};

const FAQ = [
  {
    q: "À quelle heure promener son chien en hiver à Paris ?",
    a: "La nuit tombe vers 17 h en décembre et janvier. Si vous rentrez du travail après la tombée de la nuit, privilégiez une laisse et un harnais avec un détail réfléchissant, et évitez les quais et berges mal éclairés. Une sortie en plein jour, même courte, à la pause déjeuner, fait une vraie différence pour un chien qui attend depuis le matin.",
  },
  {
    q: "Le sel de déneigement est-il dangereux pour les coussinets ?",
    a: "Il les irrite et les assèche, surtout lors des épisodes de verglas où la Mairie en répand sur les trottoirs et les ponts. Essuyez les pattes de votre chien au retour avec un chiffon humide, et inspectez-les si vous le voyez lécher ses pattes plus que d'habitude.",
  },
  {
    q: "Faut-il un manteau pour mon chien l'hiver à Paris ?",
    a: "Pas pour toutes les races. Un chien à poil court, un chien âgé ou un petit gabarit (chihuahua, yorkshire, lévrier) profite d'un manteau dès que la température descend sous 5 °C. Un berger ou un husky n'en a généralement pas besoin.",
  },
  {
    q: "Mon chien a-t-il besoin de moins de sorties en hiver ?",
    a: "Non, mais des sorties plus courtes et plus fréquentes valent souvent mieux qu'une seule longue promenade dans le froid. Trois sorties de quinze minutes fatiguent autant un chien qu'une sortie de quarante-cinq minutes, sans l'exposer trop longtemps.",
  },
  {
    q: "Comment trouver un promeneur quand je rentre tard l'hiver ?",
    a: "Publiez une demande gratuite sur HoPetSit avec votre arrondissement et vos horaires : les promeneurs proches de chez vous répondent avec leur tarif, et vous voyez le trajet en direct sur la carte pendant la promenade grâce au suivi PawFollow.",
  },
];

export default function ArticleHiverParis() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: HEADLINE,
        description: DESCRIPTION,
        inLanguage: "fr-FR",
        mainEntityOfPage: URL,
        datePublished: "2026-12-13",
        image: { "@type": "ImageObject", url: COVER, width: 1200, height: 630 },
        author: { "@type": "Organization", name: "HoPetSit" },
        publisher: {
          "@type": "Organization",
          name: "HoPetSit",
          url: "https://www.hopetsit.com",
          logo: { "@type": "ImageObject", url: "https://www.hopetsit.com/logo.png" },
        },
      },
      {
        "@type": "FAQPage",
        mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
      },
    ],
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-16 md:py-24">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <header className="hps-head">
        <p>Guide pratique · Paris</p>
        <h1>
        Promener son chien en hiver à Paris&nbsp;: nuit qui tombe tôt, froid et sel
      </h1>
      </header>
      <Image
        src="/blog/promener-son-chien-en-hiver-a-paris.jpg"
        alt={COVER_ALT}
        width={1200}
        height={630}
        priority
        sizes="(max-width: 768px) 100vw, 768px"
        className="mt-6 h-auto w-full rounded-2xl"
      />
      <p className="mt-4 text-lg leading-relaxed text-ink-muted">
        Entre décembre et février, la nuit tombe à Paris avant la fin de la journée de travail, les
        trottoirs sont salés dès le moindre épisode de verglas et les parcs ferment plus tôt. Pour un
        chien habitué à ses deux ou trois sorties quotidiennes, rien ne change sur le principe — mais
        presque tout change dans le détail. Voici comment adapter la promenade de votre chien à
        l'hiver parisien, et que faire quand votre emploi du temps ne colle plus avec le sien.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">Ce que l'hiver change vraiment</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        La première difficulté n'est pas le froid lui-même : les chiens le supportent mieux qu'on ne
        le croit. C'est la nuit qui tombe vers 17 h, au moment où beaucoup de propriétaires sortent du
        travail. Une promenade dans l'obscurité, le long d'un quai ou d'une rue mal éclairée, demande
        plus d'attention qu'en plein jour : laisse courte aux abords des routes, harnais ou collier
        avec un détail réfléchissant, et un chien bien visible pour les cyclistes et les trottinettes.
      </p>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Le sel de déneigement répandu sur les trottoirs et les ponts lors des épisodes de verglas
        irrite les coussinets et peut être ingéré si le chien se lèche les pattes ensuite. Un simple
        passage de chiffon humide au retour évite l'essentiel du problème, sans qu'il soit nécessaire
        d'investir dans des bottines si votre chien ne les tolère pas.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">Les bons réflexes selon le gabarit</h2>
      <ul className="mt-4 space-y-2">
        {[
          "Petit gabarit, poil court ou chien âgé (chihuahua, yorkshire, lévrier, bouledogue) : un manteau dès que la température descend sous 5 °C, et des sorties plus courtes mais plus fréquentes.",
          "Chien à poil dense (berger, husky, golden) : généralement aucun équipement nécessaire, le froid le gêne moins que la chaleur de l'été.",
          "Après la promenade : pattes essuyées, surtout entre les coussinets où le sel et la boue s'accumulent.",
          "Bassins et pièces d'eau gelés dans les bois (Vincennes, Boulogne) : ne jamais laisser un chien s'y aventurer, la glace casse sans prévenir.",
          "Jours de grand froid : préférez les heures les plus chaudes de la journée, en milieu d'après-midi, plutôt que tôt le matin.",
        ].map((t) => (
          <li key={t} className="flex gap-2 leading-relaxed text-ink-muted">
            <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-owner" />
            <span>{t}</span>
          </li>
        ))}
      </ul>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">Quand votre emploi du temps ne suit plus</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        C'est souvent l'hiver que l'équilibre se dérègle : on rentre plus tard parce qu'il fait nuit
        et qu'on traîne moins dehors, on part plus souvent le week-end pour échapper au gris parisien,
        et le chien se retrouve seul plus longtemps qu'en été. La solution la plus simple reste la
        promenade de midi ou de fin d'après-midi par un promeneur de confiance, pour un chien qui
        passe la journée seul en appartement — nous en parlons en détail dans notre guide{" "}
        <Link href="/blog/chien-seul-toute-la-journee-paris" className="font-semibold text-owner underline">
          chien seul toute la journée à Paris
        </Link>
        .
      </p>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Comptez généralement 12 à 20 € pour une promenade selon sa durée (voir le détail dans notre
        guide{" "}
        <Link href="/blog/tarif-promeneur-de-chien-paris" className="font-semibold text-owner underline">
          tarif d'un promeneur à Paris
        </Link>
        ). Sur HoPetSit, chaque promeneur fixe son propre prix et vous voyez le trajet en direct sur la
        carte pendant la sortie grâce au suivi PawFollow — utile en hiver, quand on aime savoir que la
        promenade a bien eu lieu avant la nuit tombée.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">Où promener son chien cet hiver à Paris</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Les grands bois (Vincennes, Boulogne) restent ouverts toute l'année et sont souvent plus
        agréables l'hiver, loin de l'affluence estivale. Les quais de Seine et le canal Saint-Martin
        offrent de longues promenades plates, utiles quand les jours raccourcissent et qu'on cherche à
        gagner du temps. Retrouvez la liste des jardins et espaces canins par arrondissement dans
        notre guide{" "}
        <Link href="/blog/jardins-parisiens-ouverts-aux-chiens" className="font-semibold text-owner underline">
          jardins parisiens ouverts aux chiens
        </Link>
        , et les vétérinaires et espaces canins de votre quartier sur{" "}
        <Link href="/garde-animaux/paris#quartiers" className="font-semibold text-owner underline">
          notre page pet sitter à Paris
        </Link>
        .
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">Questions fréquentes</h2>
      <div className="mt-6 space-y-4">
        {FAQ.map((f) => (
          <div key={f.q} className="rounded-2xl border border-line bg-white p-5 shadow-card">
            <h3 className="font-bold text-ink">{f.q}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{f.a}</p>
          </div>
        ))}
      </div>

      <ParisGuidesLinks current="/blog/promener-son-chien-en-hiver-a-paris" />

      <div className="mt-14 rounded-3xl bg-owner-light p-8 text-center">
        <h2 className="font-display text-2xl font-extrabold text-ink">Un promeneur de confiance, même les soirs d'hiver</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
          Paiement sécurisé, profils vérifiés et suivi GPS en direct de chaque promenade, dans les 20
          arrondissements de Paris et en Île-de-France.
        </p>
        <Link href="/garde-animaux/paris" className="mt-5 inline-block rounded-full bg-owner px-7 py-3 text-sm font-bold text-white">
          Trouver un promeneur à Paris
        </Link>
      </div>
    </div>
  );
}
