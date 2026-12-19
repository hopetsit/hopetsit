import type { Metadata } from "next";
import Link from "@/components/SiteLink";

// 2026-W41 — SEO recruiting post for the Los Angeles market (weekly
// marketing routine, odd ISO week = recruiting angle). The US rotation
// pointed to New York (index 1) this week, but New York had already been
// covered on 2026-10-05 (dog-walker-jobs-nyc + pet-sitting-jobs-new-york) —
// publishing a third New York piece the same week would duplicate content,
// so the next uncovered city in the rotation (Los Angeles) was used instead.
export const metadata: Metadata = {
  title: "How to become a pet sitter or dog walker in Los Angeles",
  description:
    "Silver Lake, Santa Monica, the Eastside: realistic LA dog walking and pet sitting rates, how to land your first regular clients, and which status to set up.",
  alternates: {
    canonical: "https://www.hopetsit.com/blog/become-a-pet-sitter-in-los-angeles",
  },
};

const FAQ = [
  {
    q: "Do I need a license to walk dogs or pet sit in Los Angeles?",
    a: "HoPetSit does not ask for a license or a certificate. City, county and state rules are separate and depend on what you do: many cities ask self-employed people to register. Check the official Los Angeles pages before you start.",
  },
  {
    q: "How much can a pet sitter actually earn in LA?",
    a: "That depends on your rates, how many regular clients you keep and whether you take overnight stays. You set your own prices in the app and see them before each booking. Most sitters start with a few walks a week around their own neighborhood, such as Silver Lake, Santa Monica or the Eastside, and grow from there.",
  },
  {
    q: "Which LA neighborhoods have the most demand?",
    a: "Walkable, dog-dense neighborhoods like Silver Lake, Los Feliz, and Santa Monica tend to have the steadiest demand for midday walks, since owners there commute across the city and can't get home at lunch.",
  },
  {
    q: "How do I get my first clients?",
    a: "Be specific about the streets or neighborhoods you cover — owners almost always prefer someone who already knows their block over a generic citywide profile. Your first booking matters most: it gives you your first review.",
  },
  {
    q: "Should I worry about taxes or business status?",
    a: "It depends on how much you earn and how regularly. Rules vary by state and change over time, so check your local and California state requirements or talk to a tax professional rather than relying on a rule of thumb.",
  },
];

export default function ArticleLosAngeles() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: "How to become a pet sitter or dog walker in Los Angeles",
        inLanguage: "en-US",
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
        <p>City guide · 2026</p>
        <h1>
        How to become a pet sitter or dog walker in Los Angeles
      </h1>
      </header>
      <p className="mt-4 text-lg leading-relaxed text-ink-muted">
        Silver Lake, Santa Monica, the Eastside: LA is a city of dog owners who
        drive long distances for work and can't always make it home for a
        midday walk. That gap is exactly where pet sitting and dog walking pay
        off — here's what it realistically looks like.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        What you can charge
      </h2>
      <div className="mt-5 overflow-x-auto rounded-3xl bg-white shadow-card">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-line text-ink">
              <th className="p-4 font-bold">Service</th>
              <th className="p-4 font-bold">Typical rate</th>
              <th className="p-4 font-bold">Time spent</th>
            </tr>
          </thead>
          <tbody className="text-ink-muted">
            <tr className="border-b border-line">
              <td className="p-4 font-semibold text-ink">Dog walk</td>
              <td className="p-4">$20 – $30</td>
              <td className="p-4">20 – 30 min</td>
            </tr>
            <tr className="border-b border-line">
              <td className="p-4 font-semibold text-ink">Drop-in visit (cat)</td>
              <td className="p-4">$18 – $28</td>
              <td className="p-4">15 – 20 min</td>
            </tr>
            <tr>
              <td className="p-4 font-semibold text-ink">Full-day sitting</td>
              <td className="p-4">$40 – $65</td>
              <td className="p-4">Daytime, no overnight</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="mt-4 text-sm text-ink-muted">
        Rates run higher on the Westside and in walkable, dense neighborhoods,
        lower further out in the Valley. Multi-day bookings over holidays are
        usually negotiated at a slight discount.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        What makes the difference
      </h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        What actually moves the needle isn't the rate on your profile, it's
        consistency. An owner who commutes across town needs the same walker
        at the same time most days — two or three loyal clients beat a dozen
        one-off requests.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        Getting your first clients
      </h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Be specific about the neighborhoods you cover — Silver Lake, Los
        Feliz, Echo Park, Santa Monica, Venice. Owners booking a walker on
        short notice pick someone who clearly knows their block over a vague
        "LA" profile. A real photo and an honest note about your experience
        with animals, even if it's just your own dog, goes further than a
        long list of credentials.
      </p>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Your first booking matters more than any other: it's what gets you
        your first review. If you're just starting out, cat visits and short
        walks are an easy, low-risk way to build that track record before
        taking on longer sitting jobs.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        Mistakes that cost you clients
      </h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Pricing yourself far below the going rate doesn't attract more
        bookings — it makes owners suspicious, and locks you into clients who
        negotiate everything. Skipping a short meet-and-greet before the first
        walk is another common mistake: fifteen minutes at the owner's place
        prevents almost every misunderstanding about routine or temperament.
        And taking cash with no record leaves you with no recourse if a
        dispute ever comes up — keep payments and messages in one place you
        can look back on.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        Frequently asked questions
      </h2>
      <div className="mt-6 space-y-4">
        {FAQ.map((f) => (
          <div
            key={f.q}
            className="rounded-3xl bg-white p-5 shadow-card"
          >
            <h3 className="font-bold text-ink">{f.q}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{f.a}</p>
          </div>
        ))}
      </div>

      <div className="mt-14 rounded-3xl bg-owner-light p-8 text-center">
        <h2 className="font-display text-2xl font-extrabold text-ink">
          Start walking dogs in Los Angeles
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
          Free to join, you set your own rates and availability. Secure
          in-app payments, a verified profile, and live GPS tracking on every
          walk.
        </p>
        <Link
          href="/become-a-pet-sitter/los-angeles"
          className="mt-5 inline-block rounded-full bg-owner px-7 py-3 text-sm font-bold text-white"
        >
          Become a pet sitter in Los Angeles
        </Link>
        <p className="mt-3 text-xs text-ink-soft">
          New to pet sitting overall?{" "}
          <Link href="/blog/how-to-become-a-dog-walker" className="underline">
            Read the general starter guide
          </Link>
          {" · "}
          <Link href="/blog/become-a-pet-sitter-in-seattle" className="underline">
            Dog walking and pet sitting in Seattle
          </Link>
        </p>
      </div>
    </div>
  );
}
