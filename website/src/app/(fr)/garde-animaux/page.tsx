import type { Metadata } from "next";
import Link from "@/components/SiteLink";
import { TrackedLink } from "@/components/TrackedLink";
import { RECRUIT_CITIES, RECRUIT_PATH_PREFIX, OWNER_PATH_PREFIX, PARIS_CITY, cityMedian, type RecruitCity } from "@/lib/recruit-cities";

// 14/12/2026 (Bob, semaine 51) — même trou que celui comblé côté anglais la
// semaine dernière (/pet-sitting, semaine 50), mais côté français cette
// fois : /garde-animaux/<ville> est un réseau de pages déjà en ligne et
// déjà indexées (42/42 pages clés Paris + USA, kpi-2026-W50.md), mais
// /garde-animaux (sans ville) n'avait AUCUNE page — seul `[city]` existe
// (dynamicParams=false) et une route « vide » tombe dans le catch-all. Le
// hub jumeau côté recrutement, /devenir-petsitter, existe depuis la
// semaine 44 et reçoit déjà « devenir pet sitter » ; côté propriétaire, la
// requête équivalente n'avait pas de page nationale pour l'accueillir.
// Aucune ville ni langue créée : seulement le hub manquant, construit à
// partir des villes déjà en ligne, Paris en premier (marché n° 1 de
// Daniel, à égalité avec Dallas/USA).
export const metadata: Metadata = {
  title: "Garde d'animaux : trouvez un pet sitter près de chez vous | HoPetSit",
  description:
    "Trouvez un pet sitter ou un promeneur de chien près de chez vous : garde à domicile, visites pour chat, promenades. Publiez votre demande gratuitement, comparez les profils et payez en sécurité seulement à la réservation.",
  alternates: { canonical: "https://www.hopetsit.com/garde-animaux" },
};

const SERVICES = [
  { icon: "🏠", t: "Garde à domicile", p: "Votre animal reste chez lui, dans ses habitudes. Le pet sitter dort sur place ou passe plusieurs fois par jour." },
  { icon: "🐾", t: "Visites pour chat", p: "Gamelle, litière, câlins et une photo à chaque visite — idéal pour les chats qui détestent déménager." },
  { icon: "🚶", t: "Promenade de chien", p: "Une balade à l'heure qui vous arrange, suivie en direct sur la carte de la porte à la porte." },
];

const WHY = [
  { icon: "✓", t: "Profils transparents", p: "Photo, tarifs et avis sur chaque profil. Le badge « identité vérifiée » repère les gardiens dont l'identité a été contrôlée." },
  { icon: "🔒", t: "Paiement sécurisé", p: "L'argent est bloqué dans l'app à la réservation et versé au gardien une fois le service terminé." },
  { icon: "📍", t: "Suivi en direct", p: "PawFollow affiche la promenade en temps réel sur la carte, du départ au retour." },
  { icon: "⏱️", t: "Annulation gratuite", p: "Annulez jusqu'à 72 h avant la réservation, sans frais." },
];

const parisMedian = cityMedian({ lang: "fr", slug: "paris" });

const FAQ = [
  {
    q: "Comment trouver un pet sitter de confiance près de chez moi ?",
    a: "Publiez votre demande gratuitement : les gardiens proches de chez vous répondent avec leur propre tarif. Lisez les avis liés à de vraies réservations, repérez le badge « identité vérifiée », discutez avant de réserver et proposez une courte rencontre si c'est la première fois avec ce gardien.",
  },
  {
    q: "Combien coûte une garde d'animaux ?",
    a: parisMedian
      ? `Chaque gardien fixe son propre tarif, affiché sur son profil avant la réservation — il n'y a pas de prix national unique. Le seul chiffre réel dont on dispose aujourd'hui : le tarif médian de départ des gardiens HoPetSit à Paris est de ${parisMedian.day} par jour et ${parisMedian.walk} par promenade (${parisMedian.dayN} et ${parisMedian.walkN} profils, au ${parisMedian.asOf}) — un échantillon trop petit pour parler de moyenne, mais un chiffre réel, pas une estimation.`
      : "Chaque gardien fixe son propre tarif, affiché sur son profil avant la réservation — il n'existe pas de prix national unique pour la garde d'animaux.",
  },
  {
    q: "Le paiement est-il vraiment sécurisé ?",
    a: "Oui. La somme est bloquée dans l'app à la réservation et versée au gardien seulement après le service rendu. En cas de souci, le support intervient avant tout versement.",
  },
  {
    q: "Puis-je suivre la promenade de mon chien ?",
    a: "Oui, avec PawFollow : le trajet s'affiche en direct sur la carte du début à la fin, avec la distance et la durée — vous savez que la promenade a réellement eu lieu.",
  },
  {
    q: "Publier une demande coûte-t-il quelque chose ?",
    a: "Non. Publier une demande et discuter avec les gardiens est gratuit. Vous ne payez que la réservation que vous faites réellement, et vous pouvez annuler gratuitement jusqu'à 72 h avant.",
  },
  {
    q: "HoPetSit est-il disponible dans ma ville ?",
    a: "HoPetSit est disponible partout en France. Les villes ci-dessous ont une page dédiée, mais vous pouvez publier une demande où que vous soyez.",
  },
];

// Même filtrage que /devenir-petsitter (France métropolitaine hors
// Île-de-France, déjà reliée via Paris ci-dessus) pour que les deux hubs
// jumeaux listent exactement les mêmes villes.
const FRANCE_ONLY = new Set(["Île-de-France", "Belgique", "Suisse", "Luxembourg", "Monaco"]);
const CITIES = RECRUIT_CITIES.filter((c) => c.lang === "fr" && !FRANCE_ONLY.has(c.region));
const FRANCOPHONIE = RECRUIT_CITIES.filter(
  (c) => c.lang === "fr" && ["Belgique", "Suisse", "Luxembourg", "Monaco"].includes(c.region),
);

function Chips({ cities }: { cities: RecruitCity[] }) {
  return (
    <ul className="mt-4 flex flex-wrap gap-2">
      {cities.map((c) => (
        <li key={c.slug}>
          <TrackedLink
            href={`${OWNER_PATH_PREFIX.fr}/${c.slug}`}
            label="maillage"
            className="inline-block rounded-full bg-bg-soft px-3.5 py-2 text-sm font-medium text-ink transition hover:bg-owner-light hover:text-owner-dark max-lg:py-3"
          >
            {c.name}
          </TrackedLink>
        </li>
      ))}
    </ul>
  );
}

export default function GardeAnimauxPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        name: "Garde d'animaux près de chez vous",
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
          <li aria-current="page" className="text-ink">Garde d&apos;animaux</li>
        </ol>
      </nav>
      <header className="hps-head hps-head--ville">
        <p>France entière</p>
        <h1>
        Garde d&apos;animaux près de chez vous — trouvez un pet sitter de confiance
      </h1>
      </header>
      <p className="mt-4 text-lg leading-relaxed text-ink-muted">
        Week-ends, vacances ou longues journées de travail : HoPetSit vous met en relation
        avec des pet sitters et promeneurs de chien près de chez vous. Publiez votre demande
        gratuitement, comparez les profils et les tarifs, discutez avec les gardiens, et payez
        en sécurité seulement une fois la réservation faite.
      </p>

      <div className="mt-8 flex flex-wrap gap-3">
        {["🔒 Paiement sécurisé", "⏱️ Annulation gratuite 72 h", "✓ Profils vérifiés", "📍 Suivi en direct"].map((b) => (
          <span key={b} className="rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold text-ink shadow-card">
            {b}
          </span>
        ))}
      </div>

      <h2 className="mt-14 font-display text-2xl font-extrabold text-ink">
        Des services près de chez vous
      </h2>
      <ul className="mt-6 space-y-4">
        {SERVICES.map((s) => (
          <li key={s.t} className="flex gap-5 rounded-2xl border border-line bg-white p-6 shadow-card">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-owner-light text-lg font-extrabold text-owner-dark">
              {s.icon}
            </div>
            <div>
              <h3 className="text-base font-bold text-ink">{s.t}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{s.p}</p>
            </div>
          </li>
        ))}
      </ul>

      <h2 className="mt-14 font-display text-2xl font-extrabold text-ink">Pourquoi HoPetSit</h2>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2">
        {WHY.map((w) => (
          <li key={w.t} className="rounded-2xl bg-bg-soft p-5">
            <span className="text-lg">{w.icon}</span>
            <p className="mt-1.5 text-sm font-bold text-ink">{w.t}</p>
            <p className="mt-1 text-sm leading-relaxed text-ink-muted">{w.p}</p>
          </li>
        ))}
      </ul>

      <h2 className="mt-14 font-display text-2xl font-extrabold text-ink">Choisissez votre ville</h2>
      <p className="mt-2 text-sm leading-relaxed text-ink-muted">
        Chaque ville a sa page, avec les gardiens à proximité et ce que demandent les
        propriétaires du coin.
      </p>
      <ul className="mt-4 flex flex-wrap gap-2">
        <li>
          <TrackedLink
            href={`${OWNER_PATH_PREFIX.fr}/${PARIS_CITY.slug}`}
            label="maillage"
            className="inline-block rounded-full bg-owner px-4 py-2.5 text-sm font-bold text-white transition hover:bg-owner-dark max-lg:py-3"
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
          <div key={f.q} className="rounded-2xl border border-line bg-white p-5 shadow-card">
            <h3 className="font-bold text-ink">{f.q}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{f.a}</p>
          </div>
        ))}
      </div>

      <div className="mt-14 rounded-3xl bg-owner-light p-8 text-center">
        <h2 className="font-display text-2xl font-extrabold text-ink">
          Publiez votre demande en une minute
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
          Aucun compte nécessaire pour commencer. Les gardiens près de chez vous répondent
          avec leur tarif, vous choisissez en qui vous avez confiance, et vous ne payez
          qu'une fois la réservation faite.
        </p>
        <Link
          href="/download"
          className="mt-5 inline-block rounded-full bg-owner px-7 py-3 text-sm font-bold text-white"
        >
          Télécharger l&apos;app HoPetSit
        </Link>
      </div>

      <section className="mt-12 border-t border-[#FFD6BD] pt-6">
        <p className="text-center text-sm md:text-left">
          <TrackedLink href={RECRUIT_PATH_PREFIX.fr} label="maillage" className="font-semibold text-sitter-dark underline-offset-4 hover:underline">
            Vous aimez les animaux ? Devenez plutôt pet sitter →
          </TrackedLink>
        </p>
        <p className="mt-3 text-center text-sm md:text-left">
          <TrackedLink href="/villes" label="maillage" className="font-semibold text-owner-dark underline-offset-4 hover:underline">
            Toutes les villes →
          </TrackedLink>
        </p>
      </section>
    </div>
  );
}
