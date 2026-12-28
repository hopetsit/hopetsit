import type { Metadata } from "next";
import Link from "@/components/SiteLink";

// 2026-W53 (Bob, décision hebdo) — levier "FAQ/guide saisonnier par ville US" de la consigne
// permanente, jamais fait pour Dallas (marché prioritaire au même titre que Paris). KPI de la
// semaine absent (kpi-2026-W53.md non déposé ce lundi 08h UTC) : décision fondée sur le calendrier
// réel (Nouvel An dans 4 jours) et sur un vrai manque constaté dans le code, pas sur un chiffre.
// Aucune page quasi identique : les tarifs Dallas déjà publiés par GUS le 20/12 (medians $96/jour,
// $48/visite, $24/promenade, frais compris) sont repris tels quels, aucun chiffre inventé pour
// cet article. Pas d'affirmation juridique sur les feux d'artifice (seulement un constat général).
const URL = "https://www.hopetsit.com/blog/dog-fireworks-anxiety-new-years-eve-dallas";
const TITLE = "Dog Anxiety on New Year's Eve in Dallas: Fireworks, Noise and What Helps";
const DESCRIPTION =
  "Fireworks spook most dogs on New Year's Eve in Dallas-Fort Worth. What actually calms them, whether to leave your dog home alone, lost-pet prevention, and when a pet sitter helps.";
const HEADLINE = "Dog anxiety on New Year's Eve in Dallas: fireworks, noise, and what actually helps";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: URL },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: URL,
    type: "article",
    locale: "en_US",
    siteName: "HoPetSit",
    images: [{ url: "https://www.hopetsit.com/og-image.png", width: 1200, height: 630, alt: "HoPetSit" }],
  },
};

const FAQ = [
  {
    q: "Why are dogs so afraid of fireworks on New Year's Eve?",
    a: "Dogs hear far better than people and fireworks combine a sudden loud bang with a flash of light, neither of which they can predict or explain. Many neighborhoods across Dallas-Fort Worth have informal fireworks on New Year's Eve, often well past the hour a dog is used to being settled for the night.",
  },
  {
    q: "Should I leave my dog home alone during fireworks?",
    a: "A dog that is calm alone on an ordinary night can still panic during fireworks: some try to bolt, squeeze through a fence gap, or damage a door or blinds. If your dog shows any fear of loud noise, it's safer to be there, have someone sit with them, or book an overnight pet sitter for the evening.",
  },
  {
    q: "What actually calms a dog during fireworks?",
    a: "Start the evening walk before dark so the main outing is done before the noise starts. Close windows and blinds, put on a TV or fan for steady background noise, and let your dog settle in the room where it already feels safest. A snug-fitting wrap or shirt helps some dogs; forcing comfort on a dog that wants to hide usually doesn't.",
  },
  {
    q: "How do I stop my dog running off if it panics?",
    a: "Check your dog's collar fits snugly and the ID tag and microchip details are current before December 31 — more dogs go missing on and just after New Year's Eve than almost any other night of the year. Keep your dog on leash for the last outdoor break of the evening, even in your own yard, and double-check gates and fences are closed.",
  },
  {
    q: "Is pet sitting available in Dallas on New Year's Eve?",
    a: "Sitters set their own availability and the evening of December 31 is one of the first slots to fill, so post your request as early as you can. On HoPetSit, the median price in Dallas is $96 a day, $48 for a drop-in visit and $24 for a walk, fees included (public profiles, December 20, 2026) — an overnight stay is set by each sitter individually.",
  },
  {
    q: "Do cats get scared of fireworks too?",
    a: "Yes, often more quietly than dogs: a cat may just hide for hours rather than show obvious distress. Close windows, leave a litter box and water somewhere easy to reach, and don't try to coax a hiding cat out — let it come out on its own once the noise stops.",
  },
];

export default function ArticleDallasFireworksAnxiety() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: HEADLINE,
        description: DESCRIPTION,
        inLanguage: "en-US",
        mainEntityOfPage: URL,
        datePublished: "2026-12-28",
        image: { "@type": "ImageObject", url: "https://www.hopetsit.com/og-image.png", width: 1200, height: 630 },
        author: { "@type": "Organization", name: "HoPetSit" },
        publisher: { "@type": "Organization", name: "HoPetSit", url: "https://www.hopetsit.com", logo: { "@type": "ImageObject", url: "https://www.hopetsit.com/logo.png" } },
      },
      { "@type": "FAQPage", mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
    ],
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-16 md:py-24">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <header className="hps-head">
        <p>Owner's guide · Dallas-Fort Worth</p>
        <h1>
        Dog anxiety on New Year's Eve in Dallas: fireworks, noise and what actually helps
      </h1>
      </header>
      <p className="mt-4 text-lg leading-relaxed text-ink-muted">
        Across Dallas-Fort Worth, New Year's Eve brings fireworks to a lot of
        neighborhoods, often starting well before midnight and continuing
        after it. For a dog or cat, it's an evening of loud, unpredictable
        noise with no warning — here's what actually helps, and when it's
        worth arranging a sitter instead of leaving your pet alone.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        Before the evening starts
      </h2>
      <ul className="mt-4 space-y-2">
        {[
          "Walk earlier than usual. A tired dog that has already had its main outing before dark is easier to settle once the noise starts.",
          "Check the collar fits snugly and that the ID tag and microchip details are current — more dogs go missing on and around New Year's Eve than almost any other night.",
          "Close windows and blinds, and set up wherever your dog already feels safest: a crate, a corner, under a bed.",
          "Leave a TV, radio or fan running for steady background sound before the fireworks start, not after.",
          "Walk the last outdoor break of the evening on leash, even in your own fenced yard — a scared dog can clear a fence it would never try to clear on a normal day.",
        ].map((t) => (
          <li key={t} className="flex gap-2 leading-relaxed text-ink-muted">
            <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-owner" />
            <span>{t}</span>
          </li>
        ))}
      </ul>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        Home alone, or someone there?
      </h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        A dog that's fine alone on an ordinary evening can still panic once
        the noise starts: pacing, drooling, trying to squeeze through a gap,
        or damaging a door, blinds or a crate. If your dog has ever reacted
        badly to thunder or loud noise before, plan on someone being there —
        yourself, a neighbor, or a sitter who stays overnight. Cats tend to
        hide quietly rather than panic outright; a hiding cat is usually
        better left alone than coaxed out.
      </p>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Not sure which format fits your situation? Our guides on{" "}
        <Link href="/blog/what-is-dog-sitting" className="font-semibold text-owner underline">dog sitting</Link>{" "}
        and{" "}
        <Link href="/blog/what-is-cat-sitting" className="font-semibold text-owner underline">cat sitting</Link>{" "}
        explain each one.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        If you're going out for New Year's Eve
      </h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Evening availability for December 31 is one of the first slots to
        fill, so post your request as early as you can rather than the
        afternoon of. On HoPetSit, the median price in Dallas is $96 a day,
        $48 for a drop-in visit and $24 for a walk, fees included (public
        profiles, December 20, 2026) — a full evening and overnight stay is
        priced by each sitter individually, so ask for one total. Full
        details on what each format covers and how prices are set are in our{" "}
        <Link href="/blog/how-much-does-a-pet-sitter-cost-in-dallas" className="font-semibold text-owner underline">
          Dallas pet sitting rates guide
        </Link>
        .
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        Find a sitter near you in DFW
      </h2>
      <ol className="mt-4 space-y-3">
        {[
          "Post your request for free: your pet, the date and time, and whether you need someone there overnight.",
          "Nearby sitters and walkers reply with their own price.",
          "Chat in the app and set up a short meet-and-greet before the 31st — your dog meets the person who'll be there before the noise starts.",
          "Pay in the app. Payment is held securely and only released to the sitter once your pet is back with you.",
        ].map((t, i) => (
          <li key={t} className="flex gap-3 leading-relaxed text-ink-muted">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-owner text-sm font-bold text-white">{i + 1}</span>
            <span>{t}</span>
          </li>
        ))}
      </ol>
      <p className="mt-6 leading-relaxed text-ink-muted">
        Uptown, Lakewood, Plano, Frisco or Fort Worth: browse sitters on our{" "}
        <Link href="/pet-sitting/dallas" className="font-semibold text-owner underline">Dallas pet sitting page</Link>.
        Free to join as a sitter yourself?{" "}
        <Link href="/become-a-pet-sitter/dallas" className="font-semibold text-owner underline">Become a pet sitter in Dallas</Link>.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">Frequently asked questions</h2>
      <div className="mt-6 space-y-4">
        {FAQ.map((f) => (
          <div key={f.q} className="rounded-3xl bg-white p-5 shadow-card">
            <h3 className="font-bold text-ink">{f.q}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{f.a}</p>
          </div>
        ))}
      </div>

      <div className="mt-14 rounded-3xl bg-owner-light p-8 text-center">
        <h2 className="font-display text-2xl font-extrabold text-ink">Book a sitter for New Year's Eve in Dallas</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">Verified profiles, secure in-app payment, and live GPS tracking on every walk.</p>
        <div className="mt-5 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
          <Link
            href="/posts/create?city=Dallas&utm_source=blog&utm_medium=article&utm_campaign=dallas_nye"
            className="inline-flex min-h-[48px] items-center justify-center rounded-full bg-owner px-7 py-3 text-sm font-bold text-white"
          >
            Post your free request
          </Link>
          <Link
            href="/pet-sitting/dallas"
            className="inline-flex min-h-[48px] items-center justify-center rounded-full border-2 border-owner bg-white px-7 py-3 text-sm font-bold text-owner"
          >
            See sitters in Dallas
          </Link>
        </div>
      </div>
    </div>
  );
}
