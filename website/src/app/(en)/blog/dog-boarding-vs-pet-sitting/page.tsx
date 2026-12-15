import type { Metadata } from "next";
import Link from "@/components/SiteLink";

// v535 — SEO US : comparatif boarding vs sitting (requête décisionnelle).
export const metadata: Metadata = {
  title: "Dog boarding vs pet sitting: which is best for your dog? (2026)",
  description:
    "Kennel, boarding facility or in-home pet sitter? Compare prices ($25-$85/night), stress levels and safety to pick the right care for your dog while you travel.",
  alternates: { canonical: "https://www.hopetsit.com/blog/dog-boarding-vs-pet-sitting" },
};

const FAQ = [
  {
    q: "Is pet sitting cheaper than boarding?",
    a: "Usually yes. In-home pet sitting typically runs $25-$45 per night in the US, while boarding facilities charge $40-$85 per night — and add fees for walks, meds or 'premium suites'.",
  },
  {
    q: "Which option is less stressful for the dog?",
    a: "For most dogs, staying in a familiar home (theirs or the sitter's) beats a kennel environment: no barking hall, no cage time, a routine close to normal. Anxious, senior and puppy dogs benefit the most.",
  },
  {
    q: "When is boarding the better choice?",
    a: "Highly social dogs who love group play can thrive in good daycare-style boarding. It's also a fallback during peak holidays when sitters are fully booked — book either option well in advance.",
  },
  {
    q: "How do I check a pet sitter is legit?",
    a: "Look for identity verification, reviews tied to real bookings, and a secure payment flow. On HoPetSit, payment is only released after the service, and every walk can be tracked live on GPS.",
  },
];

const ROWS = [
  ["Price per night", "$25 – $45", "$40 – $85"],
  ["Environment", "A real home — theirs or the sitter's", "Facility with kennels/runs"],
  ["Routine", "Kept (walks, meals, couch time)", "Facility schedule"],
  ["Stress level", "Low for most dogs", "Varies; hard for anxious dogs"],
  ["Updates", "Photos, chat, live GPS on walks", "Depends on facility"],
  ["Best for", "Most dogs, seniors, puppies", "Very social, high-energy dogs"],
];

export default function ArticleBoardingVsSitting() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: "Dog boarding vs pet sitting: which is best for your dog?",
        inLanguage: "en",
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
        <p>Comparison guide · 2026</p>
        <h1>
        Dog boarding vs pet sitting: which should you choose?
      </h1>
      </header>
      <p className="mt-4 text-lg leading-relaxed text-ink-muted">
        Trip coming up? You have two real options: a boarding facility, or a
        pet sitter who cares for your dog in a real home. Here's the honest
        comparison — prices, stress and safety — so you can decide in five
        minutes.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">Side by side</h2>
      <div className="mt-5 overflow-x-auto rounded-2xl border border-line bg-white shadow-card">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-line text-ink">
              <th className="p-4 font-bold"></th>
              <th className="p-4 font-bold">🏠 Pet sitting</th>
              <th className="p-4 font-bold">🏢 Boarding</th>
            </tr>
          </thead>
          <tbody className="text-ink-muted">
            {ROWS.map((r) => (
              <tr key={r[0]} className="border-b border-line last:border-0">
                <td className="p-4 font-semibold text-ink">{r[0]}</td>
                <td className="p-4">{r[1]}</td>
                <td className="p-4">{r[2]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* 31/10/2026 (GUS) — « cat sitting » 1 730 affichages US en 7 j, 20e place, 0 clic : lien contextuel vers le guide cat sitting */}
      <p className="mt-4 leading-relaxed text-ink-muted">
        For a cat, boarding is rarely the right call: staying home with daily visits keeps the routine intact. See <Link href="/blog/what-is-cat-sitting" className="font-semibold text-owner underline">cat sitting: what a cat sitter does</Link>.
      </p>
      {/* 15/12/2026 (GUS) : lien vers le guide Seattle (priorité USA de Daniel, 29/11). */}
      <p className="mt-4 leading-relaxed text-ink-muted">
        If you choose care at home, the next question is an overnight sitter or pet visits: see <Link href="/blog/finding-a-pet-sitter-in-seattle" className="font-semibold text-owner underline">how to choose a pet sitter in Seattle</Link>.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">FAQ</h2>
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
          Find a trusted pet sitter near you
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
          Verified profiles, real reviews, secure payment and live GPS tracking
          — free on HoPetSit, across the US.
        </p>
        <Link href="/download" className="mt-5 inline-block rounded-full bg-owner px-7 py-3 text-sm font-bold text-white">
          Download the HoPetSit app
        </Link>
        {/* 01/10/2026 (SAM, demandé par BOB) : maillage vers les pages villes US. */}
        <p className="mt-4 text-sm text-ink-muted">
          Find a sitter near you:{" "}
          {/* 03/12/2026 (GUS) — priorité USA Seattle (Daniel 29/11) : /pet-sitting/seattle n'était relié que par l'accueil et l'article Seattle (Google la place 34e-45e). */}
          <Link href="/pet-sitting/seattle" className="font-semibold text-owner-dark underline">Seattle</Link>
          {" · "}
          <Link href="/pet-sitting/new-york" className="font-semibold text-owner-dark underline">New York</Link>
          {" · "}
          <Link href="/pet-sitting/san-francisco" className="font-semibold text-owner-dark underline">San Francisco</Link>
          {" · "}
          <Link href="/pet-sitting/dallas" className="font-semibold text-owner-dark underline">Dallas</Link>
        </p>
      </div>
    </div>
  );
}
