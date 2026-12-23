import type { Metadata } from "next";
import Link from "@/components/SiteLink";
import { TrackedLink } from "@/components/TrackedLink";
import { RoleVideos2312 } from "@/components/videos2312/RoleVideos2312";
import { RECRUIT_CITIES, RECRUIT_PATH_PREFIX, PARIS_CITY, type RecruitCity } from "@/lib/recruit-cities";

// 26/10 (Bob, semaine 44) — « devenir pet sitter » (sans ville) est la requête
// la PLUS vue de la Search Console cette semaine (46 impressions/28 j, devant
// « devenir pet sitter paris » à 44 et « devenir dog sitter paris » à 31) —
// et /devenir-petsitter (sans ville) n'existait pas : la route 404ait, Google
// n'ayant que /devenir-petsitter/paris ou l'accueil à proposer pour cette
// requête nationale. Avec l'indexation Paris + USA désormais complète
// (42/42, cf. kpi-2026-W44.md), ceci n'est pas une « nouvelle ville » ni une
// nouvelle langue (interdites tant que l'indexation ne progresse pas) : c'est
// le hub national manquant pour un réseau de pages déjà existant et déjà
// indexé — qui relie vers Paris et les 17 grandes villes françaises déjà en
// ligne, dans l'esprit du maillage (règle SEO du 20/09 : « relier l'existant
// plutôt qu'élargir »).
// 18/12/2026 (GUS) — page toujours inconnue de Google (inspection du 18/12), alors que « devenir pet
// sitter » (193 affichages, 25e place), « devenir dog sitter » (142), « devenir pet sitter à domicile »
// (92), « faire du pet sitting » (84) tombent sur la page Paris. Titre sur ces mots, ce qu'il faut pour
// commencer, garde à domicile. Fourchettes de prix et promesses non mesurées retirées.
export const metadata: Metadata = {
  title: "Devenir pet sitter ou dog sitter : comment commencer",
  description:
    "Comment devenir pet sitter ou dog sitter, même sans expérience : ce qu’il faut, à domicile ou chez vous, statut, premiers clients. Vos tarifs, inscription gratuite.",
  alternates: { canonical: "https://www.hopetsit.com/devenir-petsitter" },
};

const STEPS = [
  {
    n: "1",
    t: "Créez votre profil gratuit",
    p: "Photo, présentation, services proposés (garde à domicile, visites, promenades) et VOS tarifs — c'est vous qui décidez.",
  },
  {
    n: "2",
    t: "Faites vérifier votre identité",
    p: "5 minutes dans l'app. Le badge ✓ montre aux propriétaires à qui ils ont affaire avant de confier leurs clés.",
  },
  {
    n: "3",
    t: "Recevez des demandes et discutez",
    p: "Les propriétaires près de chez vous vous contactent par chat. Vous acceptez uniquement ce qui vous convient.",
  },
  {
    n: "4",
    t: "Soyez payé en toute sécurité",
    p: "Le propriétaire paie dans l'app à la réservation. L'argent arrive dans votre portefeuille quand il confirme le service, ou 48 heures après la fin, puis vous le virez sur votre compte bancaire.",
  },
];

const FAQ = [
  {
    q: "Comment devenir pet sitter sans expérience ?",
    a: "Partez de ce que vous connaissez vraiment : votre propre animal, le chien de la famille, le chat d'une amie. Dites-le honnêtement sur votre profil, commencez par des animaux adultes et calmes, et proposez une rencontre avant la première garde.",
  },
  {
    q: "Quelle est la différence entre pet sitter, dog sitter et promeneur ?",
    a: "Le pet sitter garde tous les animaux, le dog sitter s'occupe surtout des chiens, et le promeneur sort le chien pour une durée convenue. Sur HoPetSit, vous choisissez les services que vous proposez et vous pouvez en changer.",
  },
  {
    q: "Combien peut-on gagner comme pet sitter en France ?",
    a: "Vous fixez vous-même vos tarifs et vous gardez 100 % de votre prix : les frais de service sont payés par le propriétaire. Ce que vous gagnez dépend des gardes et des promenades que vous acceptez.",
  },
  {
    q: "Faut-il un diplôme ou un statut particulier ?",
    a: "Aucun diplôme n'est requis pour commencer sur HoPetSit — il faut aimer les animaux, être fiable et avoir 18 ans ou plus. Pour une activité régulière, renseignez-vous sur le statut adapté (micro-entrepreneur et, pour la garde de chiens/chats à titre habituel, l'ACACED).",
  },
  {
    q: "L'inscription coûte-t-elle quelque chose ?",
    a: "Non, l'inscription et le profil sont gratuits. La vérification d'identité (badge ✓, fortement recommandée) est à part : son prix éventuel s'affiche dans votre monnaie avant de commencer.",
  },
  {
    q: "Comment le suivi GPS protège-t-il aussi le sitter ?",
    a: "Pendant une promenade, le suivi PawFollow prouve que le service a bien été rendu, du départ au retour. Transparence pour le propriétaire, tranquillité pour vous.",
  },
  {
    q: "HoPetSit est-il disponible dans ma ville ?",
    a: "HoPetSit est disponible partout en France. Les villes ci-dessous ont une page dédiée, mais vous pouvez créer votre profil où que vous soyez.",
  },
];

// France métropolitaine hors Île-de-France (déjà reliée via Paris ci-dessus).
const FRANCE_ONLY = new Set(["Île-de-France", "Belgique", "Suisse", "Luxembourg", "Monaco"]);
const CITIES = RECRUIT_CITIES.filter((c) => c.lang === "fr" && !FRANCE_ONLY.has(c.region));
// Villes francophones hors France : pages déjà en ligne, reliées à part pour
// garder le texte « partout en France » exact.
const FRANCOPHONIE = RECRUIT_CITIES.filter(
  (c) => c.lang === "fr" && ["Belgique", "Suisse", "Luxembourg", "Monaco"].includes(c.region),
);

function Chips({ cities }: { cities: RecruitCity[] }) {
  return (
    <ul className="mt-4 flex flex-wrap gap-2">
      {cities.map((c) => (
        <li key={c.slug}>
          <TrackedLink
            href={`${RECRUIT_PATH_PREFIX.fr}/${c.slug}`}
            label="maillage"
            className="inline-block rounded-full bg-bg-soft px-3.5 py-2 text-sm font-medium text-ink transition hover:bg-sitter-light hover:text-sitter-dark max-lg:py-3"
          >
            {c.name}
          </TrackedLink>
        </li>
      ))}
    </ul>
  );
}

export default function DevenirPetsitterPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        name: "Devenir pet sitter",
        inLanguage: "fr",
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
      <nav aria-label="Fil d'Ariane" className="text-xs font-medium text-ink-soft">
        <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
          <li>
            <TrackedLink href="/" label="maillage" className="underline-offset-4 hover:text-owner-dark hover:underline">Accueil</TrackedLink>
          </li>
          <li aria-hidden="true">›</li>
          <li aria-current="page" className="text-ink">Devenir pet sitter</li>
        </ol>
      </nav>
      <header className="hps-head hps-head--ville hps-head--sitter">
        <p>France entière</p>
        <h1>
        Devenir pet sitter ou dog sitter : comment commencer
      </h1>
      </header>
      <p className="mt-4 text-lg leading-relaxed text-ink-muted">
        Étudiant, en télétravail, retraité ou simplement passionné ? Des millions
        de Français ont un chien ou un chat… et personne pour le garder pendant
        les vacances ou les journées de travail. HoPetSit vous met en relation
        avec eux, partout en France — vous fixez vos tarifs, vous choisissez vos
        services, vous êtes payé en sécurité.
      </p>

      <div className="mt-8 flex flex-wrap gap-3">
        {["💶 Vos tarifs, vos règles", "📅 Vous choisissez vos horaires", "✓ Badge vérifié", "🔒 Payé par l’app"].map((b) => (
          <span key={b} className="rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold text-ink shadow-card">
            {b}
          </span>
        ))}
      </div>

      <h2 className="mt-14 font-display text-2xl font-extrabold text-ink">Ce qu’il faut pour devenir pet sitter</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">Aucun diplôme n’est demandé pour s’inscrire. Les propriétaires cherchent surtout quelqu’un de fiable :</p>
      <ul className="mt-4 space-y-3 text-ink-muted">
        {[
          { t: "Avoir 18 ans ou plus.", p: "C'est l'âge minimum pour proposer ses services sur HoPetSit." },
          { t: "Être à l'aise avec les animaux.", p: "Vos propres animaux comptent. Dites quelles tailles et quels caractères vous acceptez, et lesquels vous préférez éviter." },
          { t: "Avoir de vraies disponibilités.", p: "Quelques heures libres en semaine suffisent pour des promenades et des visites ; les soirs et les week-ends conviennent aux gardes avec nuit." },
          { t: "Rester près de chez vous.", p: "Commencez par votre quartier : moins de trajet, et vous connaissez déjà les rues et les parcs." },
          { t: "Donner des nouvelles.", p: "Un message ou une photo après chaque visite, et un appel tout de suite si quelque chose vous inquiète." },
        ].map((i) => (
          <li key={i.t} className="flex gap-3 leading-relaxed">
            <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sitter" />
            <span><strong className="text-ink">{i.t}</strong> {i.p}</span>
          </li>
        ))}
      </ul>

      <h2 className="mt-14 font-display text-2xl font-extrabold text-ink">Pet sitter à domicile ou chez vous ?</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Faire du pet sitting à domicile, c&apos;est aller chez le propriétaire : une visite pour nourrir
        un chat, une journée avec un chien, ou une nuit sur place. L&apos;animal garde ses habitudes, et
        vous n&apos;avez pas besoin d&apos;un grand logement. Garder l&apos;animal chez vous demande plus de
        préparation : un espace sûr, l&apos;accord des personnes qui vivent avec vous et, si vous avez déjà
        un animal, une rencontre entre les deux avant la garde. Beaucoup de débutants commencent par les
        visites et les promenades, puis proposent des gardes plus longues.
      </p>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Vous habitez la capitale ? Voyez{" "}
        <Link href="/devenir-petsitter/paris" className="font-semibold text-sitter-dark underline">comment devenir pet sitter à Paris</Link>.
        {" "}Pour fixer vos prix, lisez{" "}
        <Link href="/blog/devenir-pet-sitter-combien-ca-rapporte" className="font-semibold text-sitter-dark underline">notre guide sur ce que rapporte le pet sitting</Link>.
      </p>

      <h2 className="mt-14 font-display text-2xl font-extrabold text-ink">
        Comment ça marche sur HoPetSit
      </h2>
      {/* 23/12/2026 (BOB, accords de Daniel) : les deux vidéos « comment ça marche », gardien et promeneur. */}
      <RoleVideos2312 lang="fr" />
      <ol className="mt-8 space-y-4">
        {STEPS.map((s) => (
          <li key={s.n} className="flex gap-5 rounded-3xl bg-white p-6 shadow-card">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-sitter-light text-lg font-extrabold text-sitter-dark">
              {s.n}
            </div>
            <div>
              <h3 className="text-base font-bold text-ink">{s.t}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{s.p}</p>
            </div>
          </li>
        ))}
      </ol>

      <h2 className="mt-14 font-display text-2xl font-extrabold text-ink">Choisissez votre ville</h2>
      <p className="mt-2 text-sm leading-relaxed text-ink-muted">
        Chaque ville a sa page : ce qu’il faut savoir pour garder des animaux près de chez vous.
      </p>
      <ul className="mt-4 flex flex-wrap gap-2">
        <li>
          <TrackedLink
            href={`${RECRUIT_PATH_PREFIX.fr}/${PARIS_CITY.slug}`}
            label="maillage"
            className="inline-block rounded-full bg-sitter px-4 py-2.5 text-sm font-bold text-white transition hover:bg-sitter-dark max-lg:py-3"
          >
            Paris & Île-de-France
          </TrackedLink>
        </li>
      </ul>
      <Chips cities={CITIES} />

      {FRANCOPHONIE.length > 0 && (
        <>
          <h3 className="mt-8 text-sm font-bold text-ink-muted">Francophonie</h3>
          <Chips cities={FRANCOPHONIE} />
        </>
      )}

      <h2 className="mt-14 font-display text-2xl font-extrabold text-ink">
        Questions fréquentes
      </h2>
      <div className="mt-6 space-y-4">
        {FAQ.map((f) => (
          <div key={f.q} className="rounded-3xl bg-white p-5 shadow-card">
            <h3 className="font-bold text-ink">{f.q}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{f.a}</p>
          </div>
        ))}
      </div>

      <div className="mt-14 rounded-3xl bg-sitter-light p-8 text-center">
        <h2 className="font-display text-2xl font-extrabold text-ink">
          Prêt à commencer dans votre quartier ?
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
          HoPetSit se lance en France. Créez votre profil maintenant : vous serez
          parmi les premiers pet sitters que les propriétaires voient.
        </p>
        <Link
          href="/download"
          className="mt-5 inline-block rounded-full bg-sitter px-7 py-3 text-sm font-bold text-white"
        >
          Créer mon profil gratuit
        </Link>
      </div>

      <section className="mt-12 border-t border-[#FFD6BD] pt-6">
        <p className="text-center text-sm md:text-left">
          <TrackedLink href="/garde-animaux/paris" label="maillage" className="font-semibold text-owner-dark underline-offset-4 hover:underline">
            Vous êtes propriétaire ? Trouver un pet sitter à Paris →
          </TrackedLink>
        </p>
        <p className="mt-3 text-center text-sm md:text-left">
          <TrackedLink href="/villes" label="maillage" className="font-semibold text-sitter-dark underline-offset-4 hover:underline">
            Toutes les villes →
          </TrackedLink>
        </p>
      </section>
    </div>
  );
}
