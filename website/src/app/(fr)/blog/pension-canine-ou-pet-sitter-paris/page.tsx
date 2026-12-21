import type { Metadata } from "next";
import Image from "next/image";
import Link from "@/components/SiteLink";
import ParisGuidesLinks from "@/components/ParisGuidesLinks";

// 2026-W52 (Bob, décision hebdo) — nouveau comparatif demandé explicitement
// par la consigne permanente de Daniel (« comparatifs pet sitter vs pension
// Paris/Dallas »), jamais traité jusqu'ici : les guides existants évoquent la
// pension en passant (faire-garder-son-chien-pendant-les-vacances,
// faire-garder-son-chat-a-paris) mais aucun n'en fait l'objet central avec un
// tableau de décision. Aucune page existante modifiée : nouvel article +
// entrée ajoutée à ParisGuidesLinks (maillage réciproque avec les guides déjà
// indexés), à blog/page.tsx (POSTS) et à sitemap.ts. Prix : repris tels quels
// des fourchettes déjà publiées (promenade 12–20 €, garde journée 20–30 €,
// garde avec nuit 25–45 €) — remplacées le 21/12 par GUS par la médiane réelle
// des profils publics (gus_medianes.py) ; aucun chiffre pour la pension, dont HoPetSit n'a
// aucune donnée vérifiée — honnêteté avant tout.
const COVER = "https://www.hopetsit.com/blog/pension-canine-ou-pet-sitter-paris.jpg";
const COVER_ALT = "Un chat tigré aux yeux clairs dans un salon, couverture du comparatif pension canine ou pet sitter à domicile à Paris";

export const metadata: Metadata = {
  title: "Pension canine ou pet sitter à domicile à Paris : comment choisir ?",
  description:
    "Chenil, pension canine ou pet sitter à domicile à Paris : ce qui change vraiment pour votre chien, un tableau comparatif honnête et comment décider selon son caractère.",
  alternates: {
    canonical: "https://www.hopetsit.com/blog/pension-canine-ou-pet-sitter-paris",
  },  openGraph: {
    title: "Pension canine ou pet sitter à domicile à Paris : comment choisir ?",
    description:
      "Chenil, pension canine ou pet sitter à domicile à Paris : ce qui change vraiment pour votre chien, un tableau comparatif honnête et comment décider selon son caractère.",
    url: "https://www.hopetsit.com/blog/pension-canine-ou-pet-sitter-paris",
    type: "article",
    locale: "fr_FR",
    siteName: "HoPetSit",
    images: [{ url: COVER, width: 1200, height: 630, alt: COVER_ALT }],
  },

};

const FAQ = [
  {
    q: "La pension est-elle toujours plus chère que le pet sitter à domicile ?",
    a: "Souvent, mais pas toujours : les pensions facturent généralement au forfait nuitée, avec des suppléments fréquents selon la taille du chien, les vaccins à jour ou les options (toilettage, promenades supplémentaires). Les pet sitters HoPetSit à Paris fixent librement leur tarif : la médiane est de 20 € la journée de garde (26 gardiens, relevé du 21 décembre 2026). Demandez toujours un devis détaillé à la pension avant de comparer.",
  },
  {
    q: "Mon chien est anxieux ou âgé : quelle option privilégier ?",
    a: "Un chien anxieux, âgé ou qui n'a jamais été en collectivité s'adapte en général mieux à un pet sitter à domicile : il garde ses repères, sa gamelle, son panier, et n'a pas à cohabiter avec des chiens inconnus. La pension convient mieux à un chien sociable qui apprécie déjà la compagnie d'autres chiens.",
  },
  {
    q: "Faut-il des vaccins à jour pour une pension canine ?",
    a: "Oui, presque toutes les pensions exigent un carnet de vaccination à jour (notamment contre la toux du chenil) et le refusent si les rappels ne sont pas faits à temps. Vérifiez ce point plusieurs semaines avant la garde : un rappel de vaccin ne protège pleinement qu'après quelques jours.",
  },
  {
    q: "Peut-on suivre son chien à distance pendant la garde ?",
    a: "Chez un pet sitter HoPetSit, oui : le chat intégré et le suivi GPS PawFollow montrent la promenade en direct sur la carte. Une pension classique donne rarement ce niveau de visibilité au jour le jour — renseignez-vous sur ses habitudes de nouvelles (photo quotidienne, appel possible) avant de réserver.",
  },
  {
    q: "Et si je dois annuler la garde au dernier moment ?",
    a: "Dans l'app HoPetSit, l'annulation reste possible sous 72 h avant le début de la garde, selon les conditions affichées sur la réservation. Les pensions appliquent souvent des conditions d'annulation plus strictes, surtout en haute saison (vacances scolaires, été) : vérifiez-les avant de payer un acompte.",
  },
];

export default function ArticlePensionOuPetSitterParis() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        image: { "@type": "ImageObject", url: COVER, width: 1200, height: 630 },
        headline: "Pension canine ou pet sitter à domicile à Paris : comment choisir ?",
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
        <p>Comparatif · Paris</p>
        <h1>
          Pension canine ou pet sitter à domicile à Paris&nbsp;: comment choisir&nbsp;?
        </h1>
      </header>
      <Image
        src="/blog/pension-canine-ou-pet-sitter-paris.jpg"
        alt={COVER_ALT}
        width={1200}
        height={630}
        priority
        sizes="(max-width: 768px) 100vw, 768px"
        className="mt-6 h-auto w-full rounded-2xl"
      />
      <p className="mt-4 text-lg leading-relaxed text-ink-muted">
        Avant un départ, la question revient toujours&nbsp;: chenil, pension canine ou
        pet sitter à domicile&nbsp;? Les deux solutions existent vraiment à Paris, pour des
        chiens très différents. Voici ce qui change concrètement pour votre animal, sans
        chiffre inventé sur ce que HoPetSit ne contrôle pas.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        Les deux options en un coup d&apos;œil
      </h2>
      <div className="mt-6 space-y-4">
        <div className="rounded-3xl bg-white p-6 shadow-card">
          <h3 className="font-bold text-ink">🏠 Le pet sitter à domicile</h3>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            Votre chien reste chez vous (ou chez le pet sitter, selon la formule), garde sa
            gamelle, son panier et ses repères. Pas de collectivité imposée, pas de vaccin
            minimum exigé par HoPetSit — même si un carnet à jour reste recommandé pour sa
            santé. Tarif fixé librement par chaque profil : médiane de 20 € la journée
            de garde à Paris (26 gardiens, 21 décembre 2026).
          </p>
        </div>
        <div className="rounded-3xl bg-white p-6 shadow-card">
          <h3 className="font-bold text-ink">🏢 La pension canine</h3>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            Locaux dédiés et personnel présent en continu, ce qui rassure pour un chien
            sociable habitué à la collectivité. En contrepartie&nbsp;: vaccins à jour
            exigés, moins de flexibilité de dernière minute en haute saison, et un
            environnement collectif qui peut stresser un chien anxieux. Demandez toujours
            un devis écrit — HoPetSit n&apos;a aucune donnée vérifiée sur les tarifs des
            pensions et ne peut pas les estimer à votre place.
          </p>
        </div>
      </div>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        Le tableau comparatif
      </h2>
      <div className="mt-5 overflow-x-auto rounded-3xl bg-white shadow-card">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-line text-ink">
              <th className="p-4 font-bold">Critère</th>
              <th className="p-4 font-bold">Pet sitter à domicile</th>
              <th className="p-4 font-bold">Pension canine</th>
            </tr>
          </thead>
          <tbody className="text-ink-muted">
            <tr className="border-b border-line">
              <td className="p-4 font-semibold text-ink">Où vit le chien</td>
              <td className="p-4">Chez vous ou chez le sitter, seul ou presque</td>
              <td className="p-4">En collectivité, dans les locaux de la pension</td>
            </tr>
            <tr className="border-b border-line">
              <td className="p-4 font-semibold text-ink">Dépaysement</td>
              <td className="p-4">Faible : repères conservés</td>
              <td className="p-4">Plus marqué : nouveau lieu, nouveaux chiens</td>
            </tr>
            <tr className="border-b border-line">
              <td className="p-4 font-semibold text-ink">Vaccins exigés</td>
              <td className="p-4">Non imposés par HoPetSit</td>
              <td className="p-4">Carnet à jour quasi toujours obligatoire</td>
            </tr>
            <tr className="border-b border-line">
              <td className="p-4 font-semibold text-ink">Suivi à distance</td>
              <td className="p-4">Chat + suivi GPS PawFollow en direct</td>
              <td className="p-4">Variable selon l&apos;établissement</td>
            </tr>
            <tr className="border-b border-line">
              <td className="p-4 font-semibold text-ink">Annulation</td>
              <td className="p-4">Possible sous 72 h avant la garde</td>
              <td className="p-4">Souvent plus stricte en haute saison</td>
            </tr>
            <tr>
              <td className="p-4 font-semibold text-ink">Idéal pour</td>
              <td className="p-4">Chien anxieux, âgé, ou jamais mis en collectivité</td>
              <td className="p-4">Chien sociable, déjà habitué à d&apos;autres chiens</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="mt-4 text-sm text-ink-muted">
        Les tarifs de pet sitting indiqués sont ceux pratiqués par les profils HoPetSit à
        Paris, pas une moyenne du marché. Pour la pension, demandez toujours un devis
        écrit incluant les suppléments avant de réserver.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        Ce que vérifie HoPetSit avant de confier votre chien
      </h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Le choix entre pension et pet sitter compte moins que la confiance que vous pouvez
        avoir dans la personne qui s&apos;occupe de votre chien. Sur HoPetSit, les profils
        sont vérifiés, le paiement reste bloqué dans l&apos;app jusqu&apos;à la fin du
        service, et les avis viennent uniquement de réservations réelles. Pendant la
        promenade, <strong>PawFollow</strong> vous montre le trajet en direct sur la
        carte&nbsp;; vous pouvez aussi échanger par chat à tout moment avec le pet sitter.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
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

      <p className="mt-8 leading-relaxed text-ink-muted">
        Pour creuser le sujet, voyez aussi{" "}
        <Link href="/blog/choisir-un-pet-sitter-de-confiance-a-paris" className="font-semibold text-owner underline">
          comment choisir un pet sitter de confiance à Paris
        </Link>{" "}
        et{" "}
        <Link href="/blog/combien-coute-un-pet-sitter" className="font-semibold text-owner underline">
          combien coûte un pet sitter en 2026
        </Link>
        . Les profils disponibles par arrondissement sont réunis sur{" "}
        <Link href="/garde-animaux/paris" className="font-semibold text-owner underline">
          garde d&apos;animaux à Paris
        </Link>
        .
      </p>

      <ParisGuidesLinks current="/blog/pension-canine-ou-pet-sitter-paris" />

      <div className="mt-14 rounded-3xl bg-owner-light p-8 text-center">
        <h2 className="font-display text-2xl font-extrabold text-ink">
          Des pet sitters vérifiés, partout à Paris
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
          Comparez les profils près de chez vous, lisez les vrais avis et réservez en
          quelques minutes, paiement sécurisé jusqu&apos;à la fin de la garde.
        </p>
        <Link
          href="/download"
          className="mt-5 inline-block rounded-full bg-owner px-7 py-3 text-sm font-bold text-white"
        >
          Télécharger l&apos;app HoPetSit
        </Link>
      </div>
    </div>
  );
}
