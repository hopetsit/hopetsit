import type { Metadata } from "next";
import Image from "next/image";
import Link from "@/components/SiteLink";

// 2026-W51 — SEO recruiting post for Los Angeles (weekly marketing routine,
// odd ISO week = recruiting angle; rotation week 51 mod 8 = 3 = Los
// Angeles). "become-a-pet-sitter-in-los-angeles" (2026-W41) already covers
// LA rates and getting first clients, so this piece takes the
// step-by-step / area / rules angle instead, parallel to dog-walker-jobs-nyc,
// to avoid duplicating content. No new earnings numbers are introduced:
// rates link back to the existing LA page. Fee structure (20% owner fee,
// 15% with Top badge, wallet release on confirmation or 48h after) repeats
// the policy already stated in dog-walker-jobs-nyc.
const URL = "https://www.hopetsit.com/blog/dog-walker-jobs-los-angeles";
const TITLE = "Dog Walker Jobs in Los Angeles: How to Get Started";
const DESCRIPTION =
  "How to become a dog walker or pet sitter in Los Angeles, step by step: what you need to start, rules to check, which part of the city to focus on, and how to find your first clients.";
const HEADLINE = "Dog walker jobs in Los Angeles: how to get started";

const COVER = "https://www.hopetsit.com/blog/dog-walker-jobs-los-angeles.jpg";
const COVER_ALT = "Close-up of a golden retriever, cover of the guide to dog walker jobs in Los Angeles";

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
    images: [{ url: COVER, width: 1200, height: 630, alt: COVER_ALT }],
  },
};

const FAQ = [
  {
    q: "What do you need to become a dog walker in LA?",
    a: "No diploma. You need to be an adult (18 or older on HoPetSit), comfortable around dogs of different sizes, on time, and reachable by phone during the walk. A car or bike helps if you plan to cover more than one neighborhood, since Los Angeles is spread out.",
  },
  {
    q: "Can I start with no experience?",
    a: "Yes, if you're honest about it. Mention what you actually know — your own dog, a friend's dog you've looked after — start with calm adult dogs one at a time, and offer a short meet-and-greet before the first walk. Your first review does the rest.",
  },
  {
    q: "Do I need a license or insurance to walk dogs in LA?",
    a: "HoPetSit does not ask for a certification to join. City, county and state rules for self-employed work are separate from the app and can change, so check the current Los Angeles and California requirements yourself, or ask an accountant, rather than relying on a general guide like this one.",
  },
  {
    q: "Which part of LA should I focus on?",
    a: "Start in the neighborhood you actually live in or near. Owners almost always prefer a walker who already knows their block over someone driving across town, and a smaller, well-known area beats a citywide profile.",
  },
  {
    q: "How much can I earn?",
    a: "That depends on your rates and how many regular clients you keep. Typical LA ranges and how to price your profile are covered in our city guide for Los Angeles, linked below.",
  },
];

const STEPS = [
  { t: "Create your free profile", p: "A real photo, a few honest lines about your experience with dogs, the neighborhoods you can reach, and your price per walk or visit." },
  { t: "Verify your identity", p: "A few minutes in the app, and it adds the verified badge owners look for before handing over their keys." },
  { t: "Answer requests near you", p: "Owners close to you message you in the chat. Meet them and their dog once before the first walk, then accept only what fits your week." },
  { t: "Walk, share, get paid", p: "The walk is shown live on the map to the owner. Payment is made in the app at booking and released to your wallet after the service." },
];

export default function ArticleDogWalkerJobsLosAngeles() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        image: { "@type": "ImageObject", url: COVER, width: 1200, height: 630 },
        headline: HEADLINE,
        description: DESCRIPTION,
        inLanguage: "en-US",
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
        <p>Los Angeles · Career guide · 2026</p>
        <h1>{HEADLINE}</h1>
      </header>
      <Image
        src="/blog/dog-walker-jobs-los-angeles.jpg"
        alt={COVER_ALT}
        width={1200}
        height={630}
        priority
        sizes="(max-width: 768px) 100vw, 768px"
        className="mt-6 h-auto w-full rounded-2xl"
      />
      <p className="mt-4 text-lg leading-relaxed text-ink-muted">
        Los Angeles is a driving city, and that's exactly why dog walking and
        pet sitting work here: an owner stuck in traffic across town can't
        make it home for a midday walk, and a dog can't wait until 7 p.m. If
        you live in LA, like dogs and have a few free hours during the day,
        here's how to actually start, what to check before you do, and how
        to find your first regular clients.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        What the job really is
      </h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        A typical LA booking is a 20 to 30 minute walk in the middle of a
        workday, or a drop-in visit for a cat while the owner is traveling.
        Some owners want the same walker at the same time every weekday;
        others need a few visits while they're away for a long weekend. Many
        walkers also take day sitting or overnight stays, which fills the
        gaps in a weekly schedule.
      </p>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Reliability is what keeps a client, not the rate on your profile. An
        owner who finds the same person at the same time most days will stay
        with that person for months — showing up late twice is usually
        enough to lose them.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        What you need to get started
      </h2>
      <ul className="mt-4 space-y-3 text-ink-muted">
        <li className="leading-relaxed"><strong className="text-ink">Be an adult.</strong> You need to be 18 or older to offer walks or sitting on HoPetSit.</li>
        <li className="leading-relaxed"><strong className="text-ink">Be comfortable with dogs.</strong> Your own dog counts as experience. Say honestly which sizes and temperaments you're at ease with, and which you're not.</li>
        <li className="leading-relaxed"><strong className="text-ink">Know how you'll get around.</strong> LA is spread out — a car or bike widens the area you can realistically cover without being late.</li>
        <li className="leading-relaxed"><strong className="text-ink">Carry the basics.</strong> Waste bags, water, a spare leash, a charged phone, and shoes you can walk in through the afternoon heat.</li>
        <li className="leading-relaxed"><strong className="text-ink">Be reachable.</strong> A short update after each walk or visit, and an immediate call if anything looks wrong.</li>
      </ul>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        License, insurance and local rules: what to check
      </h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        HoPetSit does not ask for a dog walking certification: you create a
        profile, verify your identity and set your own price. That covers
        getting started on the app, not your own legal and tax situation. If
        dog walking or pet sitting becomes a regular activity for you, look
        up the current Los Angeles city and county rules, and California
        state rules, for self-employed work and for reporting what you earn —
        or ask an accountant. Rules change, and this guide isn't legal or
        tax advice.
      </p>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Dogs are generally expected to be leashed in public spaces outside of
        designated off-leash dog parks, and policies can differ between
        parks and cities within the county. If you're not sure about a
        specific park, check with the park itself before letting a client's
        dog off leash. Liability insurance made for pet care and a pet
        first-aid course are both optional, but worth mentioning on your
        profile if you have them.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        Where the work is, area by area
      </h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        <strong className="text-ink">The Eastside</strong> — Silver Lake, Los
        Feliz, Echo Park — is dense and walkable, with owners who commute
        downtown or to the Westside and can't get home at lunch.{" "}
        <strong className="text-ink">The Westside</strong> — Santa Monica,
        Venice, Mar Vista — has beach walks and a steady stream of
        professionals who travel for work.{" "}
        <strong className="text-ink">The Valley</strong> covers a much larger
        area with more houses and yards, where overnight sitting is often
        easier to arrange than a quick midday walk.{" "}
        <strong className="text-ink">The South Bay</strong> and{" "}
        <strong className="text-ink">Downtown</strong> each have their own
        pockets of apartment dogs that need a reliable weekday walker.
      </p>
      <p className="mt-4 leading-relaxed text-ink-muted">
        The rule that matters most: start in the area you actually live in.
        Owners pick the walker who is ten minutes away over someone driving
        across the city.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        How to start on HoPetSit
      </h2>
      <ol className="mt-6 space-y-4">
        {STEPS.map((s, i) => (
          <li key={s.t} className="flex gap-4 rounded-3xl bg-white p-5 shadow-card">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-sitter-light text-base font-extrabold text-sitter-dark">{i + 1}</div>
            <div>
              <h3 className="text-base font-bold text-ink">{s.t}</h3>
              <p className="mt-1 text-sm leading-relaxed text-ink-muted">{s.p}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Joining is free and you keep 100% of your rate. When an owner books
        in the app, they pay your rate plus a 20% HoPetSit fee (15% once you
        have the Top badge). The money is released to your wallet when the
        owner confirms the walk or visit, or 48 hours after its scheduled
        end, and you then withdraw it to your bank account, as set out in
        our{" "}
        <Link href="/terms" className="font-semibold text-sitter-dark underline">
          terms
        </Link>
        .
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        Getting your first clients
      </h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Name the streets or parks you actually know, and say when you're free
        during the week — most requests are for the middle of the workday.
        Offer a short meet-and-greet before the first walk: fifteen minutes
        at the owner's place settles the route, the dog's habits and how
        you'll get in, and avoids nearly every misunderstanding later.
      </p>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Your first completed booking matters most — it's what gets you your
        first review, and owners read reviews before anything else. For
        realistic LA rates and more on landing those first regular clients,
        see our{" "}
        <Link href="/become-a-pet-sitter/los-angeles" className="font-semibold text-sitter-dark underline">
          Los Angeles pet sitter page
        </Link>
        , or read the general{" "}
        <Link href="/blog/how-to-become-a-dog-walker" className="font-semibold text-sitter-dark underline">
          starter guide to dog walking
        </Link>
        .
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        Frequently asked questions
      </h2>
      <div className="mt-6 space-y-4">
        {FAQ.map((f) => (
          <div key={f.q} className="rounded-3xl bg-white p-5 shadow-card">
            <h3 className="font-bold text-ink">{f.q}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{f.a}</p>
          </div>
        ))}
      </div>

      <div className="mt-14 rounded-3xl bg-sitter-light p-6 text-center md:p-8">
        <h2 className="font-display text-2xl font-extrabold text-ink">Walk dogs in Los Angeles</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
          Free to join. You set your rates, your hours and your neighborhood.
        </p>
        <Link href="/signup?role=walker&city=Los%20Angeles" className="mt-5 inline-block rounded-full bg-sitter px-7 py-3 text-sm font-bold text-white">
          Join as a dog walker
        </Link>
        <p className="mt-3 text-xs text-ink-soft">
          <Link href="/become-a-pet-sitter/los-angeles" className="underline">Everything about sitting and walking in Los Angeles</Link>
        </p>
      </div>
    </div>
  );
}
