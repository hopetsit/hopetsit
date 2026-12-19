import type { Metadata } from "next";
import Link from "@/components/SiteLink";

// v535 — SEO US : recrutement de l'offre (dog walkers) via requête à fort
// volume "how to become a dog walker".
// 18/12/2026 (GUS) : promesse de revenus (« $600-$1,000 per month ») et paiement « garanti » retirés
// (règle de Daniel : jamais de promesse de revenus) ; relié à la page nationale /become-a-pet-sitter.
export const metadata: Metadata = {
  title: "How to Become a Dog Walker in the US: Beginner's Guide",
  description:
    "How to become a dog walker in the US: no degree needed, you set your rates and your hours. The steps to start, license questions and how to find your first clients.",
  alternates: { canonical: "https://www.hopetsit.com/blog/how-to-become-a-dog-walker" },
};

const STEPS = [
  {
    n: "1",
    t: "Create your free profile",
    p: "A friendly photo, a few lines about your experience with dogs, the services you offer (walks, drop-in visits, sitting) and YOUR rates. No CV, no interview.",
  },
  {
    n: "2",
    t: "Get your verified badge",
    p: "Identity verification takes 5 minutes in the app and adds a ✓ badge to your profile. Owners see it before they hand over their keys.",
  },
  {
    n: "3",
    t: "Accept only what suits you",
    p: "Owners nearby contact you through the built-in chat. You pick the dogs, the times and the neighborhoods. Students walk between classes; remote workers at lunch.",
  },
  {
    n: "4",
    t: "Get paid through the app",
    p: "The owner pays in the app when they book. The money is released to your wallet when they confirm the walk, or 48 hours after it ends, and you withdraw it to your bank account. No chasing cash.",
  },
];

const FAQ = [
  {
    q: "How much do dog walkers earn in the US?",
    a: "It depends on your city, your rate and how many walks you are booked for. On HoPetSit you set your own price and keep 100% of it: the service fee is paid by the owner. Look at what walkers charge around you, then adjust after your first bookings.",
  },
  {
    q: "Do I need a license or certification?",
    a: "HoPetSit does not ask for one. City, county and state rules are separate and vary: many cities ask self-employed people to register, and some limit how many dogs you can walk at once. Check your city's official pages, and consider liability insurance if you walk dogs every week.",
  },
  {
    q: "How do I get my first clients?",
    a: "Be early on a growing platform: complete profile, verified badge, honest description and fair launch pricing. Your first 3 reviews are the hardest — after that, momentum builds.",
  },
  {
    q: "What makes owners trust a new walker?",
    a: "Transparency. On HoPetSit, owners literally watch the walk live on GPS and receive the pet with a photo + code confirmation. New walkers start with the same trust tools as veterans.",
  },
];

export default function ArticleBecomeDogWalker() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: "How to become a dog walker in the US",
        inLanguage: "en",
        mainEntityOfPage: "https://www.hopetsit.com/blog/how-to-become-a-dog-walker",
        dateModified: "2026-12-18",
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
      <header className="hps-head hps-head--sitter">
        <p>Career guide · 2026</p>
        <h1>
        How to become a dog walker in the US
      </h1>
      </header>
      <p className="mt-4 text-lg leading-relaxed text-ink-muted">
        Love dogs? Have a few free hours? Dog walking is one of the rare side
        gigs that's good for your health, your mood and your bank account. Here's
        how to start in the US — no degree, no boss, no upfront cost.
      </p>

      <div className="mt-8 flex flex-wrap gap-3">
        {["💵 You set your rates", "📅 Your hours", "✓ Verified badge", "🔒 Paid through the app"].map((b) => (
          <span key={b} className="rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold text-ink shadow-card">
            {b}
          </span>
        ))}
      </div>

      <h2 className="mt-14 font-display text-2xl font-extrabold text-ink">How it works</h2>
      <ol className="mt-6 space-y-4">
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

      <h2 className="mt-14 font-display text-2xl font-extrabold text-ink">FAQ</h2>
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
          Walk dogs in your neighborhood
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
          HoPetSit is just getting started in the US. Create your free profile
          and you will be among the first walkers owners see.
        </p>
        <Link href="/download" className="mt-5 inline-block rounded-full bg-sitter px-7 py-3 text-sm font-bold text-white">
          Download HoPetSit — it's free
        </Link>
        <p className="mt-3 text-xs text-ink-soft">
          In New York?{" "}
          <Link href="/blog/dog-walker-jobs-nyc" className="underline">Dog walker jobs in NYC: how to start</Link>
          {" · "}
          <Link href="/become-a-pet-sitter" className="underline">How to become a pet sitter</Link>
          {" · "}
          <Link href="/become-a-pet-sitter/seattle" className="underline">Seattle</Link>
          {" · "}
          <Link href="/become-a-pet-sitter/dallas" className="underline">Dallas</Link>
        </p>
      </div>
    </div>
  );
}
