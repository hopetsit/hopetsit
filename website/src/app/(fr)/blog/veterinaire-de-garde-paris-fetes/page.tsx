import type { Metadata } from "next";
import Image from "next/image";
import Link from "@/components/SiteLink";
import ParisGuidesLinks from "@/components/ParisGuidesLinks";

// 2026-W52 (marketing hebdo, dimanche) — semaine paire = propriétaires. Angle saisonnier distinct
// des articles déjà en ligne (fêtes en général = faire-garder-son-animal-pendant-les-fetes-a-paris ;
// Toussaint = garde-animaux-toussaint-paris) : l'urgence vétérinaire entre Noël et le jour de l'An,
// quand beaucoup de cabinets parisiens ferment ou réduisent leurs horaires. Aucun tarif, aucun
// chiffre d'activité, aucune affirmation juridique précise.
const URL = "https://www.hopetsit.com/blog/veterinaire-de-garde-paris-fetes";
const TITLE = "Vétérinaire de garde à Paris pendant les fêtes : qui appeler en urgence";
const DESCRIPTION =
  "Urgence vétérinaire à Paris pendant les fêtes : le 3115, gratuit et joignable 24 h/24, oriente vers un vétérinaire de garde. Signes d'alerte et consignes à laisser à votre pet sitter.";
const HEADLINE = "Vétérinaire de garde à Paris pendant les fêtes de fin d'année : qui appeler en urgence";

// Image propre ajoutée le 28/12/2026 (GUS, contrôle du lundi).
const COVER = "https://www.hopetsit.com/blog/veterinaire-de-garde-paris-fetes.jpg";
const COVER_ALT = "Un chien noir et feu dehors, illustration du guide vétérinaire de garde à Paris pendant les fêtes";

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
    q: "Comment savoir si mon vétérinaire habituel est ouvert pendant les fêtes ?",
    a: "Le plus sûr est d'appeler le cabinet ou de consulter son site quelques jours avant les vacances : beaucoup de vétérinaires parisiens affichent leurs horaires réduits de fin d'année sur leur répondeur ou sur leur page. Ne partez jamais du principe qu'un cabinet ouvert toute l'année le reste aussi le 25 décembre ou le 1er janvier.",
  },
  {
    q: "Existe-t-il un numéro unique pour une urgence vétérinaire à Paris ?",
    a: "Oui, le 3115 : l'appel est gratuit, 24 h/24 et 7 j/7, et oriente vers un vétérinaire de garde, à Paris comme ailleurs en France. C'est un service privé, proposé par un réseau de cliniques d'urgence, et non un service public comme le 15. Votre vétérinaire peut aussi renvoyer vers une autre clinique quand il est fermé : notez les deux numéros à l'avance.",
  },
  {
    q: "Une clinique d'urgence vétérinaire coûte-t-elle plus cher qu'un vétérinaire classique ?",
    a: "Les tarifs d'une consultation d'urgence, surtout la nuit ou un jour férié, sont généralement plus élevés qu'une consultation classique. Le prix exact dépend de chaque clinique et de l'acte réalisé : demandez toujours un ordre de grandeur par téléphone avant de vous déplacer, sauf si la vie de l'animal est clairement en jeu.",
  },
  {
    q: "Mon pet sitter peut-il emmener mon animal chez le vétérinaire si je suis injoignable ?",
    a: "Prévoyez-le avant de partir : laissez une autorisation écrite, le nom et le numéro de votre vétérinaire habituel et d'une clinique d'urgence, votre numéro de carte d'identification animale (puce), et un moyen de paiement ou un montant que le gardien peut avancer. Dans le chat de l'app HoPetSit, vous restez joignable à tout moment pour donner votre accord.",
  },
  {
    q: "Quels signes chez mon chien ou mon chat doivent m'alerter pendant les fêtes ?",
    a: "Vomissements répétés, refus de manger plus d'une journée, ventre gonflé et dur, difficulté à respirer, boiterie soudaine qui ne passe pas, ou ingestion connue de chocolat, de raisin, d'un os cuit ou d'une décoration : dans ces cas, mieux vaut appeler une clinique d'urgence plutôt qu'attendre la réouverture du cabinet habituel.",
  },
];

export default function ArticleVeterinaireGardeParis() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: HEADLINE,
        description: DESCRIPTION,
        inLanguage: "fr-FR",
        mainEntityOfPage: URL,
        datePublished: "2026-12-27",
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
        <h1>{HEADLINE.replace("fêtes de fin d'année à Paris", "fêtes à Paris")}</h1>
      </header>
      <Image
        src="/blog/veterinaire-de-garde-paris-fetes.jpg"
        alt={COVER_ALT}
        width={1200}
        height={630}
        priority
        sizes="(max-width: 768px) 100vw, 768px"
        className="mt-6 h-auto w-full rounded-2xl"
      />
      <p className="mt-4 text-lg leading-relaxed text-ink-muted">
        Entre Noël et le jour de l'An, une bonne partie des cabinets vétérinaires parisiens ferment
        quelques jours ou passent à des horaires réduits. C'est aussi la période où les repas de
        fête, les décorations et les pétards du 31 multiplient les petits accidents. Voici comment
        vous organiser avant de partir, pour ne pas chercher un vétérinaire ouvert en pleine nuit le
        jour où vous en avez le plus besoin.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">Préparez-vous avant, pas pendant</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        La meilleure urgence vétérinaire est celle qu'on anticipe. Quelques jours avant les fêtes,
        appelez votre vétérinaire habituel ou consultez son site pour connaître ses horaires exacts
        du 24 décembre au 2 janvier. La plupart des cabinets indiquent sur leur répondeur le numéro
        d'une clinique de garde ou d'une structure d'urgence ouverte 24 h/24 pendant leur fermeture.
        Notez ce numéro dans votre téléphone et laissez-le écrit à la maison, visible, pas seulement
        dans vos contacts.
      </p>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Si votre animal suit un traitement, un régime particulier ou a des antécédents de santé,
        résumez-les sur une fiche simple. En cas d'urgence, chaque minute passée à chercher une
        information compte, que ce soit vous ou la personne qui garde votre animal qui doit
        l'expliquer au téléphone.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">Où trouver un vétérinaire de garde</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Le plus simple est d'appeler le <strong>3115</strong> : ce numéro gratuit, joignable
        24 h/24 et 7 j/7, oriente vers un vétérinaire de garde. Il est géré par un réseau privé de
        cliniques d'urgence, ce n'est pas un service public. Les écoles vétérinaires et certaines grandes cliniques parisiennes assurent un
        accueil d'urgence en continu, y compris les jours fériés — renseignez-vous sur celle la plus
        proche de chez vous avant les fêtes, pas le soir du 24 décembre. Beaucoup de pharmacies
        vétérinaires et de cliniques de quartier affichent aussi, sur leur porte ou leur site, le nom
        de la structure vers laquelle elles renvoient pendant leurs fermetures.
      </p>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Dans l'application HoPetSit, la carte communautaire{" "}
        <Link href="/pawmap" className="font-semibold text-owner underline">
          PawMap
        </Link>{" "}
        référence les lieux pet-friendly du quartier avec leurs horaires, dont des vétérinaires et
        animaleries — un repère utile pour savoir qui est ouvert près de chez vous, en complément
        d'un appel pour confirmer.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">Les signes qui doivent alerter pendant les fêtes</h2>
      <ul className="mt-4 space-y-2">
        {[
          "Vomissements répétés ou diarrhée qui dure plus d'une journée, surtout après un repas de fête.",
          "Ingestion connue ou probable de chocolat, de raisins, d'un os de volaille cuit, d'alcool ou d'une décoration (guirlande, boule, fil électrique).",
          "Ventre gonflé, dur, ou chien qui essaie de vomir sans y arriver : ne jamais attendre dans ce cas précis.",
          "Boiterie soudaine, respiration difficile, ou grande fatigue inhabituelle.",
          "Panique forte pendant les feux d'artifice du 31 décembre (halètement, tremblements, fuite) si elle ne se calme pas après le retour au calme.",
        ].map((t) => (
          <li key={t} className="flex gap-2 leading-relaxed text-ink-muted">
            <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-owner" />
            <span>{t}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Dans le doute, un appel téléphonique à une clinique de garde pour décrire la situation coûte
        moins cher qu'un déplacement inutile — et peut aussi vous dire d'y aller tout de suite. Pour
        les pétards et le stress du Nouvel An, notre guide{" "}
        <Link href="/blog/faire-garder-son-animal-pendant-les-fetes-a-paris" className="font-semibold text-owner underline">
          faire garder son chien ou son chat pendant les fêtes à Paris
        </Link>{" "}
        détaille comment limiter la peur du bruit avant qu'elle ne tourne à l'urgence.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">Si vous confiez votre animal pendant les fêtes</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Vous partez et un gardien ou une pet-sitter s'occupe de votre chien ou de votre chat ? Prévoyez
        le cas d'une urgence avant même qu'elle n'arrive. Laissez par écrit : le nom et le numéro de
        votre vétérinaire habituel, celui d'une clinique d'urgence ouverte pendant les fêtes, le numéro
        d'identification de votre animal (puce électronique, obligatoire pour un chien en France), et
        une autorisation claire pour qu'on l'emmène consulter si vous êtes injoignable. Précisez aussi
        comment les frais seraient avancés le cas échéant.
      </p>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Sur HoPetSit, vous restez en contact avec le gardien par le chat de l'application pendant toute
        la durée de la garde, pour donner votre accord rapidement si besoin. Pour organiser une garde
        de A à Z — formules, check-list, prix fixé par chaque gardien — retrouvez notre guide{" "}
        <Link href="/blog/faire-garder-son-animal-pendant-les-fetes-a-paris" className="font-semibold text-owner underline">
          garde pendant les fêtes à Paris
        </Link>
        .
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">Trouver un gardien ou un promeneur près de chez vous</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Si vous cherchez encore une solution de garde pour les derniers jours de l'année, publiez
        votre demande gratuitement sur HoPetSit : les gardiens et promeneurs de votre arrondissement
        peuvent vous répondre avec leur prix, et le paiement se fait de façon sécurisée dans
        l'application. Chaque arrondissement a sa page avec les vétérinaires, les espaces canins et les
        jardins du quartier — retrouvez la vôtre sur{" "}
        <Link href="/garde-animaux/paris#quartiers" className="font-semibold text-owner underline">
          notre page pet sitter à Paris
        </Link>
        .
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">Questions fréquentes</h2>
      <div className="mt-6 space-y-4">
        {FAQ.map((f) => (
          <div key={f.q} className="rounded-3xl bg-white p-5 shadow-card">
            <h3 className="font-bold text-ink">{f.q}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{f.a}</p>
          </div>
        ))}
      </div>

      <ParisGuidesLinks current="/blog/veterinaire-de-garde-paris-fetes" />

      <div className="mt-14 rounded-3xl bg-owner-light p-8 text-center">
        <h2 className="font-display text-2xl font-extrabold text-ink">Partez tranquille pendant les fêtes</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
          Garde, visites ou promenade, dans les 20 arrondissements de Paris et en Île-de-France.
        </p>
        <Link href="/garde-animaux/paris" className="mt-5 inline-block rounded-full bg-owner px-7 py-3 text-sm font-bold text-white">
          Trouver un gardien à Paris
        </Link>
      </div>
    </div>
  );
}
