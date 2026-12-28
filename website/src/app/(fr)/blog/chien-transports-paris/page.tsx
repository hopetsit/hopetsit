import type { Metadata } from "next";
import Image from "next/image";
import Link from "@/components/SiteLink";
import ParisGuidesLinks from "@/components/ParisGuidesLinks";

// 2026-W48 (marketing hebdo, dimanche) — sujet suivant non coché de
// `marketing/sujets_4poles.md` § Paris (page pilier /garde-animaux/paris#quartiers).
// Semaine paire = propriétaires. Aucune affirmation juridique précise : les
// règles RATP/SNCF et taxi changent, l'article renvoie vers les sites
// officiels plutôt que de citer un article de loi ou un montant d'amende.
// 28/12/2026 (GUS) : règle du bus et du tramway corrigée (grands chiens refusés, page « voyager avec un
// animal » de ratp.fr) ; muselière et laisse confirmées par paris.fr. Titre sur « chien metro paris » (Search
// Console 28 j : 580 affichages, 9,6e place, 0 clic).
const URL = "https://www.hopetsit.com/blog/chien-transports-paris";
const TITLE = "Chien dans le métro à Paris : règles métro, RER, bus et taxi";
const DESCRIPTION =
  "Petit chien : gratuit partout, dans un sac fermé. Grand chien : métro et RER seulement, en laisse et muselé, pas dans le bus ni le tramway. Les règles à Paris, taxis compris.";

// 30/11/2026 (GUS, contrôle du lundi) : image propre à l'article (avant : aucune image).
const COVER = "https://www.hopetsit.com/blog/chien-transports-paris.jpg";
const COVER_ALT = "Un chiot en laisse dans une rue de Paris, illustration du guide chien et transports à Paris";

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
    q: "Un chien voyage-t-il gratuitement dans le métro parisien ?",
    a: "Oui pour un petit chien transporté dans un sac ou un panier fermé (45 cm au maximum). Un grand chien est accepté dans le métro et le RER s'il est tenu en laisse et muselé. Sur les trains Transilien de la SNCF, il lui faut un ticket à tarif réduit. Les tarifs peuvent changer : vérifiez sur ratp.fr ou transilien.com avant de partir.",
  },
  {
    q: "Un grand chien peut-il prendre le bus ou le tramway à Paris ?",
    a: "Non. Dans les bus et les tramways de la RATP, seuls les petits chiens transportés dans un sac ou un panier fermé sont admis, en plus des chiens guides et d'assistance. Avec un grand chien, il faut prendre le métro ou le RER, en laisse et avec une muselière.",
  },
  {
    q: "Les chiens guides d'assistance sont-ils toujours acceptés ?",
    a: "Oui, un chien guide ou d'assistance accompagnant une personne en situation de handicap est admis partout : métro, bus, RER, taxis et commerces. Ce n'est pas le cas des autres chiens, qui restent soumis aux règles habituelles de l'opérateur ou du chauffeur.",
  },
  {
    q: "Un chauffeur de taxi peut-il refuser mon chien ?",
    a: "Un chauffeur peut refuser un animal qui n'est pas un chien d'assistance, sauf s'il voyage dans un sac fermé comme un petit bagage. Le plus simple reste de prévenir au moment de la réservation ou avant de monter, pour éviter toute mauvaise surprise sur le trottoir.",
  },
  {
    q: "Et pour un chat, les règles sont-elles les mêmes ?",
    a: "Un chat voyage presque toujours dans une caisse de transport fermée, ce qui simplifie les choses : il est alors traité comme un bagage dans la plupart des transports parisiens. Un trajet long ou bruyant reste cependant stressant pour la plupart des chats, qui s'en sortent souvent mieux en restant chez eux.",
  },
  {
    q: "Que faire si mon chien n'aime pas du tout les transports ?",
    a: "Rien n'oblige à le faire voyager. Un promeneur ou un pet sitter vérifié peut passer chez vous ou dans votre quartier, sans trajet ni changement d'environnement pour votre chien.",
  },
];

export default function ArticleChienTransportsParis() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: TITLE,
        description: DESCRIPTION,
        inLanguage: "fr",
        mainEntityOfPage: URL,
        datePublished: "2026-11-29",
        image: { "@type": "ImageObject", url: COVER, width: 1200, height: 630 },
        author: { "@type": "Organization", name: "HoPetSit" },
        publisher: { "@type": "Organization", name: "HoPetSit", url: "https://www.hopetsit.com" },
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
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <header className="hps-head">
        <p>Guide local · Paris</p>
        <h1>
        {TITLE}
      </h1>
      </header>
      <Image
        src="/blog/chien-transports-paris.jpg"
        alt={COVER_ALT}
        width={1200}
        height={630}
        priority
        sizes="(max-width: 768px) 100vw, 768px"
        className="mt-6 h-auto w-full rounded-2xl"
      />
      <p className="mt-4 text-lg leading-relaxed text-ink-muted">
        Un rendez-vous chez le vétérinaire, une visite chez des amis, un
        week-end qui commence par un départ en train : à un moment ou un
        autre, la plupart des propriétaires parisiens prennent les transports
        en commun ou un taxi avec leur animal. Les règles ne sont pas les
        mêmes partout, et elles dépendent surtout de la taille du chien.
        Voici ce qu&apos;il faut savoir avant de partir.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        Métro et RER : la taille du chien fait toute la différence
      </h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Dans le métro et le RER parisiens, un petit chien transporté dans un
        sac ou un panier fermé (45 cm au maximum) voyage gratuitement. Un
        grand chien est accepté lui aussi, à deux conditions : être tenu en
        laisse et porter une muselière. Sur les trains Transilien de la SNCF,
        il lui faut en plus un ticket à tarif réduit. Les chiens de 1re et de
        2e catégorie ne sont pas admis sur le réseau RATP. Ces règles peuvent
        évoluer : vérifiez-les sur le site de la RATP avant un trajet
        important, et évitez les heures de pointe, où un grand chien au sol
        est difficile à gérer dans la foule.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        Bus et tramway : petits chiens en sac seulement
      </h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        C&apos;est la grande différence avec le métro : dans les bus et les
        tramways, un petit chien dans un sac fermé est accepté, mais un grand
        chien ne l&apos;est pas, même muselé et en laisse. Seuls les chiens
        guides et d&apos;assistance font exception. Même en sac, un bus qui freine et redémarre souvent
        est plus déstabilisant pour un chien que le roulement régulier d&apos;une
        rame de métro. Si votre chien n&apos;a encore jamais pris les
        transports, un court trajet un jour calme vaut mieux qu&apos;un
        premier essai un vendredi soir bondé.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        Taxis et VTC : tout dépend du chauffeur
      </h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Contrairement au métro ou au bus, un taxi ou un VTC n&apos;a pas
        d&apos;obligation générale d&apos;accepter un animal qui n&apos;est
        pas un chien guide ou d&apos;assistance — un chien transporté dans un
        sac fermé reste en revanche traité comme un bagage et posera
        rarement problème. Le plus simple est de prévenir au moment de la
        réservation, ou de demander avant de monter plutôt qu&apos;une fois
        la portière ouverte. Beaucoup de chauffeurs acceptent sans difficulté
        un chien calme et propre, mais mieux vaut éviter la mauvaise surprise
        sur le trottoir, surtout avec des bagages ou un animal déjà stressé.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        Et si vous préférez éviter les transports avec votre chien ?
      </h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Certains chiens n&apos;aiment tout simplement pas le métro : bruit,
        foule, sol qui vibre. Rien n&apos;oblige à les y forcer. Pour une
        simple sortie quotidienne, un{" "}
        <Link href="/blog/promener-son-chien-a-paris" className="font-semibold text-owner underline">
          promeneur de votre quartier
        </Link>{" "}
        évite tout trajet : il vient chercher votre chien à pied et le
        ramène de la même façon. Pour un rendez-vous ou un départ qui
        nécessite malgré tout un trajet, un{" "}
        <Link href="/blog/choisir-un-pet-sitter-de-confiance-a-paris" className="font-semibold text-owner underline">
          pet sitter vérifié proche de chez vous
        </Link>{" "}
        limite la distance à parcourir, et donc le nombre de correspondances
        à gérer avec un animal.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        En résumé avant de partir
      </h2>
      <ul className="mt-4 space-y-2">
        {[
          "Petit chien dans un sac ou un panier fermé : gratuit dans le métro, le RER, le bus et le tramway.",
          "Grand chien : métro et RER seulement, en laisse et muselé ; pas de bus ni de tramway.",
          "Chien guide ou d'assistance : toujours accepté, dans tous les transports.",
          "Taxi ou VTC : prévenir le chauffeur avant de monter, surtout si le chien ne voyage pas en sac.",
          "Les règles exactes changent d'une période à l'autre : vérifiez-les sur ratp.fr, sncf-connect.com ou directement auprès du chauffeur le jour J.",
        ].map((t) => (
          <li key={t} className="flex gap-2 leading-relaxed text-ink-muted">
            <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-owner" />
            <span>{t}</span>
          </li>
        ))}
      </ul>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">Questions fréquentes</h2>
      <div className="mt-6 space-y-4">
        {FAQ.map((f) => (
          <div key={f.q} className="rounded-3xl bg-white p-5 shadow-card">
            <h3 className="font-bold text-ink">{f.q}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{f.a}</p>
          </div>
        ))}
      </div>

      <ParisGuidesLinks current="/blog/chien-transports-paris" />

      <div className="mt-14 rounded-3xl bg-owner-light p-8 text-center">
        <h2 className="font-display text-2xl font-extrabold text-ink">
          Évitez le trajet : un promeneur ou un pet sitter près de chez vous
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
          Comparez les profils de votre arrondissement, lisez les vrais avis
          et réservez en quelques minutes — gratuitement sur HoPetSit.
        </p>
        <Link href="/garde-animaux/paris#quartiers" className="mt-5 inline-block rounded-full bg-owner px-7 py-3 text-sm font-bold text-white">
          Trouver un pet sitter à Paris
        </Link>
      </div>
    </div>
  );
}
