import type { Metadata } from "next";
import Image from "next/image";
import Link from "@/components/SiteLink";
import ParisGuidesLinks from "@/components/ParisGuidesLinks";

// v535 — SEO Paris : garde de chat (audience énorme, souvent oubliée des
// contenus « chien »).
// 13/11/2026 (GUS) — Search Console 28 j France : 277 affichages, 0 clic, 19e place
// (« cat sitter », « garde chat paris »). La description promettait une check-list
// absente de la page : ajoutée (+ visite type, + lien guide chat d'appartement),
// image propre 1200×630 au lieu de l'og-image générique. Aucun chiffre nouveau.
// 23/11/2026 (GUS) — Search Console 28 j France : 654 affichages, 0 clic ; « cat sitter »
// 115 affichages en 11e place. La page parlait de cat sitter sans jamais dire ce que
// c'est : définition ajoutée en tête (+ 2 questions de FAQ). Aucun chiffre nouveau.
// 25/12/2026 (GUS) — Search Console 28 j France : 1 263 affichages, 2 clics, 23e place. La description
// annonçait « visites 8-15 € » sans source, sous nos vrais prix : remplacé par les médianes des gardiens
// parisiens qui acceptent les chats, relevées le 25/12/2026, frais compris (× 1,2). Tableau de prix,
// rencontre gratuite, réservation directe et versement 48 h après la fin.
const URL = "https://www.hopetsit.com/blog/faire-garder-son-chat-a-paris";
const COVER = "https://www.hopetsit.com/blog/faire-garder-son-chat-a-paris.jpg";
const COVER_ALT = "Chat gris dans un salon parisien, couverture du guide « Garde de chat à Paris »";
const TITLE = "Garde de chat à Paris : cat sitter à domicile et prix";
const DESC =
  "Garde de chat à domicile à Paris : visite à 16,80 € (tarif médian, frais compris) pour les repas et la litière. Rencontre gratuite avant de réserver.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESC,
  alternates: { canonical: URL },
  openGraph: {
    title: TITLE,
    description: DESC,
    url: URL,
    type: "article",
    locale: "fr_FR",
    siteName: "HoPetSit",
    images: [{ url: COVER, width: 1200, height: 630, alt: COVER_ALT }],
  },
};

const CHECKLIST = [
  "Croquettes et pâtée pour toute la durée, plus deux ou trois jours de marge.",
  "Litière en réserve et sacs pour la jeter, avec l'endroit où se trouve la poubelle de l'immeuble.",
  "Les habitudes écrites noir sur blanc : heures des repas, quantités, cachettes préférées, ce qui l'effraie.",
  "Le carnet de santé, les médicaments éventuels et la façon de les donner.",
  "Le nom et le téléphone de votre vétérinaire, plus une clinique ouverte le dimanche près de chez vous.",
  "Les clés, le code de la porte, l'étage, et un voisin ou un gardien d'immeuble prévenu.",
  "Fenêtres et balcon : dites ce qui doit rester fermé. À Paris, les chutes depuis un balcon sont un vrai risque pour les chats.",
];

// Médianes des profils publics à Paris qui acceptent les chats, 25/12/2026 (tarif × 1,2 = prix payé).
const PRIX = [
  { t: "Visite à domicile (30 min ou 1 h)", n: "14 gardiens", p: "16,80 €" },
  { t: "Journée de garde", n: "22 gardiens", p: "24 €" },
  { t: "Semaine de garde", n: "20 gardiens", p: "120 €" },
];

const FAQ = [
  {
    q: "Qu'est-ce qu'un cat sitter ?",
    a: "Un cat sitter est une personne qui s'occupe de votre chat pendant votre absence, le plus souvent chez vous : repas, eau fraîche, litière, jeu et un message avec photo après chaque passage. On dit aussi garde de chat à domicile ou visite à domicile pour chat.",
  },
  {
    q: "Quelle différence entre un cat sitter et une pension pour chat ?",
    a: "Avec un cat sitter, le chat reste dans son appartement et garde ses repères : c'est la personne qui se déplace. En pension, c'est le chat qui change de lieu et côtoie d'autres animaux. La pension se justifie surtout pour un chat qui demande une surveillance médicale continue : parlez-en à votre vétérinaire.",
  },
  {
    q: "Combien coûte une visite pour chat à Paris ?",
    a: "Sur les profils publics HoPetSit à Paris qui acceptent les chats, le tarif médian est de 16,80 € la visite (14 gardiens) et de 24 € la journée de garde (22 gardiens), frais compris, au 25 décembre 2026. Chaque cat sitter fixe son tarif et vous voyez le prix total avant de confirmer.",
  },
  {
    q: "Vaut-il mieux déplacer le chat ou le laisser chez lui ?",
    a: "Dans l'immense majorité des cas : le laisser chez lui. Le chat est attaché à son territoire ; des visites quotidiennes le stressent beaucoup moins qu'un déménagement temporaire en pension.",
  },
  {
    q: "Un chat peut-il rester seul un week-end ?",
    a: "24 à 36 heures maximum avec eau et croquettes en libre-service — et encore, pour un chat adulte en bonne santé. Au-delà, il faut une visite quotidienne : litière, eau fraîche et surveillance.",
  },
  {
    q: "Comment faire confiance à un inconnu chez moi ?",
    a: "Choisissez un profil avec identité vérifiée et avis de vraies réservations, échangez par chat avant, et faites une rencontre gratuite avant de réserver. HoPetSit garde votre paiement en attente : la part du cat sitter est libérée 48 heures après la fin de la garde.",
  },
];

export default function ArticleGarderChatParis() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: TITLE,
        description: DESC,
        url: URL,
        mainEntityOfPage: URL,
        image: { "@type": "ImageObject", url: COVER, width: 1200, height: 630 },
        dateModified: "2026-12-25",
        inLanguage: "fr",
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
        <p>Guide chat · Paris</p>
        <h1>
        Garde de chat à Paris&nbsp;: faire garder son chat sans stress
      </h1>
      </header>
      <Image
        src="/blog/faire-garder-son-chat-a-paris.jpg"
        alt={COVER_ALT}
        width={1200}
        height={630}
        priority
        sizes="(max-width: 768px) 100vw, 768px"
        className="mt-6 h-auto w-full rounded-2xl"
      />
      <p className="mt-4 text-lg leading-relaxed text-ink-muted">
        Les chats détestent deux choses : les valises et les changements. Bonne
        nouvelle : à Paris, la meilleure solution de garde est aussi la plus
        simple — quelqu'un vient chez vous. Voici comment ça marche et combien
        ça coûte.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">Cat sitter : qu&apos;est-ce que c&apos;est ?</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Un <strong>cat sitter</strong> est une personne qui s&apos;occupe de votre
        chat pendant que vous êtes absent. Le mot vient de l&apos;anglais, comme
        baby-sitter : en français, on parle aussi de garde de chat à domicile.
        Dans la plupart des cas, le cat sitter se déplace chez vous une ou deux
        fois par jour ; votre chat, lui, ne bouge pas de son appartement.
      </p>
      <ul className="mt-4 space-y-2">
        {[
          "Ce qu'il fait : repas, eau fraîche, litière, jeu, et un message avec photo après chaque passage.",
          "Ce qu'il surveille : l'appétit, la litière et le comportement, pour vous prévenir si quelque chose change.",
          "Ce qu'il n'est pas : une pension. Le chat garde son territoire, ses odeurs et ses cachettes.",
        ].map((t) => (
          <li key={t} className="flex gap-2 leading-relaxed text-ink-muted">
            <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-owner" />
            <span>{t}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Un cat sitter peut être un voisin, un étudiant ou un passionné qui garde
        des chats toute l&apos;année. Ce qui compte, c&apos;est de pouvoir
        vérifier qui il est avant de lui confier vos clés : identité contrôlée,
        avis laissés après de vraies gardes, et une rencontre chez vous avant le
        départ. Notre guide pour{" "}
        <Link href="/blog/choisir-un-pet-sitter-de-confiance-a-paris" className="font-semibold text-owner underline">
          choisir un pet sitter de confiance à Paris
        </Link>{" "}
        détaille les points à contrôler.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">Les deux vraies options</h2>
      <div className="mt-6 space-y-4">
        <div className="rounded-3xl bg-white p-6 shadow-card">
          <h3 className="font-bold text-ink">🔑 Les visites à domicile (recommandé)</h3>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            Un cat sitter passe une à deux fois par jour : repas, eau fraîche,
            litière, jeu et câlins si votre chat est d'humeur. Il reste dans son
            royaume, vous recevez photos et nouvelles à chaque passage.
          </p>
        </div>
        <div className="rounded-3xl bg-white p-6 shadow-card">
          <h3 className="font-bold text-ink">🏠 La garde chez un cat sitter</h3>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            Pour les absences très longues ou les chats très sociables : votre
            chat est accueilli chez un passionné, sans autres animaux si besoin.
            Prévoyez ses affaires (arbre, panier, litière habituelle) pour
            adoucir la transition.
          </p>
        </div>
      </div>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        Combien coûte la garde d&apos;un chat à Paris ?
      </h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Voici les tarifs médians des gardiens parisiens qui acceptent les chats : la moitié
        demande ce prix ou moins, l&apos;autre moitié ce prix ou plus. Pour des visites, comptez le
        nombre de passages : deux par jour pendant trois jours font six visites.
      </p>
      <div className="mt-5 rounded-3xl bg-white shadow-card">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-line text-ink">
              <th className="p-4 font-bold">Formule</th>
              <th className="p-4 font-bold">Prix médian, frais compris</th>
            </tr>
          </thead>
          <tbody className="text-ink-muted">
            {PRIX.map((l) => (
              <tr key={l.t} className="border-b border-line last:border-0">
                <td className="p-4">
                  <span className="font-semibold text-ink">{l.t}</span>
                  <span className="block">{l.n}</span>
                </td>
                <td className="p-4 font-bold text-ink">{l.p}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-4 text-sm leading-relaxed text-ink-muted">
        Relevé du 25 décembre 2026 sur les profils publics HoPetSit à Paris. Ce n&apos;est pas une
        moyenne du marché, et le prix exact est celui du profil que vous choisissez.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">Comment se passe une visite de cat sitter</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Une visite ne se résume pas à remplir la gamelle. Le cat sitter vérifie
        d&apos;abord que votre chat va bien : il mange, il boit, il se montre, la
        litière a servi normalement. Ensuite viennent l&apos;eau fraîche, le repas,
        le nettoyage de la litière, puis un moment de jeu ou de câlins si votre
        chat le veut bien — un chat timide peut rester caché les premiers jours,
        c&apos;est normal. Avant de partir, il vous envoie une photo et un mot. Si
        quelque chose cloche (il ne mange plus, il vomit, il se cache sans sortir),
        il vous prévient tout de suite et appelle votre vétérinaire si besoin.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">La check-list avant de partir</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Préparez ces points avec votre cat sitter, idéalement lors d&apos;une
        rencontre gratuite avant de réserver. Sur notre site, vous pouvez la proposer
        chez vous : votre adresse n&apos;est montrée qu&apos;une fois la rencontre
        acceptée par vous deux.
      </p>
      <ul className="mt-4 space-y-2">
        {CHECKLIST.map((item) => (
          <li key={item} className="flex gap-3 leading-relaxed text-ink-muted">
            <span aria-hidden="true" className="font-bold text-owner">✓</span>
            <span>{item}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Votre chat ne sort jamais de l&apos;appartement et vous hésitez encore entre
        visites et garde ailleurs ? Le guide{" "}
        <Link href="/blog/chat-dappartement-paris" className="font-semibold text-owner underline">
          chat d&apos;appartement à Paris
        </Link>{" "}
        détaille comment décider, et comment organiser l&apos;accès (digicode, clés,
        voisin).
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">Où trouver un cat sitter par quartier</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Certains arrondissements comptent déjà beaucoup de chats en appartement. Dans le{" "}
        <Link href="/garde-animaux/paris-4" className="font-semibold text-owner underline">
          4e arrondissement
        </Link>
        , entre le Marais et l'île Saint-Louis, les visites à domicile pour chats sont très
        fréquentes. Même constat dans le{" "}
        <Link href="/garde-animaux/paris-9" className="font-semibold text-owner underline">
          9e
        </Link>
        , du côté de Pigalle et des Grands Boulevards, où jeunes couples et petits chiens se
        partagent le quartier avec de nombreux chats. Pour les autres quartiers, la page{" "}
        <Link href="/garde-animaux/paris" className="font-semibold text-owner underline">
          pet sitter à Paris
        </Link>{" "}
        réunit les 20 arrondissements et les communes voisines.
      </p>

      <p className="mt-6 leading-relaxed text-ink-muted">
        Vous connaissez déjà vos dates ?{" "}
        <Link href="/garde-animaux/paris#publier" className="font-semibold text-owner underline">
          Publiez votre demande gratuitement
        </Link>{" "}
        : les cat sitters proches vous répondent avec leur prix total.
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

      <ParisGuidesLinks current="/blog/faire-garder-son-chat-a-paris" />

      <div className="mt-14 rounded-3xl bg-owner-light p-8 text-center">
        <h2 className="font-display text-2xl font-extrabold text-ink">
          Des cat sitters vérifiés dans votre quartier
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
          Comparez les profils parisiens, lisez les vrais avis et réservez des
          visites en quelques minutes — gratuitement sur HoPetSit.
        </p>
        <Link href="/download" className="mt-5 inline-block rounded-full bg-owner px-7 py-3 text-sm font-bold text-white">
          Télécharger l'app HoPetSit
        </Link>
      </div>
    </div>
  );
}
