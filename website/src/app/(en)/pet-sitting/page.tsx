import type { Metadata } from "next";
import Link from "@/components/SiteLink";
import { TrackedLink } from "@/components/TrackedLink";
import { RECRUIT_CITIES, OWNER_PATH_PREFIX, cityMedian, type RecruitCity } from "@/lib/recruit-cities";

// 07/12/2026 (Bob, week 50) — mirrors the owner-side gap already fixed on the
// recruitment side (/become-a-pet-sitter, week 45, and the French hubs before
// it): /pet-sitting/<city> is a real, already-indexed network of 60+ pages,
// but /pet-sitting (no city) had no page at all — it fell through to the
// generic catch-all. The Search Console numbers in this week's KPI show
// exactly why that matters: the single query "pet sitting" carries 1,806
// impressions over 28 days, by far the largest number in the whole report,
// while no page on the site answers that bare query — it is split across
// dozens of city pages that each compete for it on their own. No new city,
// no new language: only the missing hub, built from the owner cities already
// online, New York / Seattle / Dallas first (the three markets with active
// Meta campaigns or Daniel's explicit priority, 29/11/2026).
export const metadata: Metadata = {
  title: "Pet Sitting Near You: Find a Trusted Pet Sitter | HoPetSit",
  description:
    "Find a pet sitter or dog walker near you: in-home sitting, cat drop-in visits and dog walks. Post your request free, compare profiles and pay securely only when you book. Available in New York, Seattle, Dallas and more.",
  alternates: { canonical: "https://www.hopetsit.com/pet-sitting" },
};

const SERVICES = [
  { icon: "🏠", t: "In-home sitting", p: "Your pet stays home, in its own routine. The sitter sleeps over or stops by several times a day." },
  { icon: "🐾", t: "Cat drop-in visits", p: "Food, litter, cuddles and a photo at every visit — ideal for cats who hate moving." },
  { icon: "🚶", t: "Dog walking", p: "A walk at the time that suits you, tracked live on the map from door to door." },
];

const WHY = [
  { icon: "✓", t: "Transparent profiles", p: "Photo, rates and reviews on every profile. The \"ID verified\" badge marks sitters whose identity has been checked." },
  { icon: "🔒", t: "Secure payment", p: "Money is held in the app at booking and released to the sitter only once the service is done." },
  { icon: "📍", t: "Live tracking", p: "PawFollow shows the walk in real time, from pickup to drop-off." },
  { icon: "⏱️", t: "Free cancellation", p: "Cancel up to 72 hours before the booking at no cost." },
];

const nyMedian = cityMedian({ lang: "en", slug: "new-york" });

const FAQ = [
  {
    q: "How do I find a trustworthy pet sitter near me?",
    a: "Post your request for free and sitters near you reply with their own price. Read reviews tied to real bookings, look for the \"ID verified\" badge, chat before you book, and set up a short meet-and-greet if it's your first time with that sitter.",
  },
  {
    q: "How much does pet sitting cost?",
    a: nyMedian
      ? `Every sitter sets their own rate, shown on their profile before you book — there is no national price. The only real figure we have today: the median first rate among HoPetSit sitters in New York is ${nyMedian.day} a day and ${nyMedian.walk} a walk (${nyMedian.dayN} and ${nyMedian.walkN} profiles, as of ${nyMedian.asOf}) — too small a sample to call it an average, but it's a real one, not a guess.`
      : "Every sitter sets their own rate, shown on their profile before you book — there is no single national price for pet sitting.",
  },
  {
    q: "Is the payment really secure?",
    a: "Yes. The amount is held in the app at booking and released to the sitter only after the service is done. If anything goes wrong, support steps in before any payout.",
  },
  {
    q: "Can I follow my dog's walk?",
    a: "Yes, with PawFollow: the route shows live on the map from start to finish, with distance and duration — so you know the walk really happened.",
  },
  {
    q: "Does it cost anything to post a request?",
    a: "No. Posting a request and chatting with sitters is free. You only pay for the booking you actually make, and you can cancel free up to 72 hours before.",
  },
  {
    q: "Is HoPetSit available in my city?",
    a: "HoPetSit is available across the United States, the United Kingdom and Europe. The cities below have a dedicated page, but you can post a request wherever you are.",
  },
];

const EN_CITIES = RECRUIT_CITIES.filter((c) => c.lang === "en");
const FEATURED_SLUGS = ["seattle", "dallas", "new-york"];
const FEATURED = FEATURED_SLUGS.map((s) => EN_CITIES.find((c) => c.slug === s)).filter((c): c is RecruitCity => !!c);
const USA = EN_CITIES.filter((c) => c.region.endsWith("USA") && !FEATURED_SLUGS.includes(c.slug));
const UK = EN_CITIES.filter((c) => c.region === "United Kingdom");
const EUROPE = EN_CITIES.filter((c) => !c.region.endsWith("USA") && c.region !== "United Kingdom");

function Chips({ cities }: { cities: RecruitCity[] }) {
  return (
    <ul className="mt-4 flex flex-wrap gap-2">
      {cities.map((c) => (
        <li key={`${c.lang}-${c.slug}`}>
          <TrackedLink
            href={`${OWNER_PATH_PREFIX.en}/${c.slug}`}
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

export default function PetSittingPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        name: "Pet sitting near you",
        inLanguage: "en",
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
      <nav aria-label="Breadcrumb" className="text-xs font-medium text-ink-soft">
        <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
          <li>
            <TrackedLink href="/" label="maillage" className="underline-offset-4 hover:text-owner-dark hover:underline">Home</TrackedLink>
          </li>
          <li aria-hidden="true">›</li>
          <li aria-current="page" className="text-ink">Pet sitting</li>
        </ol>
      </nav>
      <p className="mt-3 text-sm font-semibold text-owner-dark">United States · United Kingdom · Europe</p>
      <h1 className="mt-1.5 font-display text-[1.6rem] font-extrabold leading-[1.15] tracking-tight text-ink md:mt-2 md:text-4xl">
        Pet sitting near you — find a sitter you can trust
      </h1>
      <p className="mt-4 text-lg leading-relaxed text-ink-muted">
        Weekends, vacations, long workdays: HoPetSit connects you with pet sitters and dog
        walkers near you. Post your request for free, compare profiles and prices, chat with
        sitters, and pay securely only once you book.
      </p>

      <div className="mt-8 flex flex-wrap gap-3">
        {["🔒 Secure payment", "⏱️ 72 h free cancellation", "✓ Verified profiles", "📍 Live walk tracking"].map((b) => (
          <span key={b} className="rounded-full border border-ink/10 bg-white px-4 py-2 text-sm font-semibold text-ink shadow-card">
            {b}
          </span>
        ))}
      </div>

      <h2 className="mt-14 font-display text-2xl font-extrabold text-ink">
        Services near you
      </h2>
      <ul className="mt-6 space-y-4">
        {SERVICES.map((s) => (
          <li key={s.t} className="flex gap-5 rounded-2xl border border-ink/5 bg-white p-6 shadow-card">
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

      <h2 className="mt-14 font-display text-2xl font-extrabold text-ink">Why HoPetSit</h2>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2">
        {WHY.map((w) => (
          <li key={w.t} className="rounded-2xl bg-bg-soft p-5">
            <span className="text-lg">{w.icon}</span>
            <p className="mt-1.5 text-sm font-bold text-ink">{w.t}</p>
            <p className="mt-1 text-sm leading-relaxed text-ink-muted">{w.p}</p>
          </li>
        ))}
      </ul>

      <h2 className="mt-14 font-display text-2xl font-extrabold text-ink">Choose your city</h2>
      <p className="mt-2 text-sm leading-relaxed text-ink-muted">
        Every city has its own page with local sitters and what owners nearby are asking for.
      </p>
      <ul className="mt-4 flex flex-wrap gap-2">
        {FEATURED.map((c) => (
          <li key={c.slug}>
            <TrackedLink
              href={`${OWNER_PATH_PREFIX.en}/${c.slug}`}
              label="maillage"
              className="inline-block rounded-full bg-owner px-4 py-2.5 text-sm font-bold text-white transition hover:bg-owner-dark max-lg:py-3"
            >
              {c.name}
            </TrackedLink>
          </li>
        ))}
      </ul>

      <h3 className="mt-8 text-sm font-bold text-ink-muted">United States</h3>
      <Chips cities={USA} />

      {UK.length > 0 && (
        <>
          <h3 className="mt-8 text-sm font-bold text-ink-muted">United Kingdom</h3>
          <Chips cities={UK} />
        </>
      )}

      {EUROPE.length > 0 && (
        <>
          <h3 className="mt-8 text-sm font-bold text-ink-muted">Europe</h3>
          <Chips cities={EUROPE} />
        </>
      )}

      <h2 className="mt-14 font-display text-2xl font-extrabold text-ink">
        Frequently asked questions
      </h2>
      <div className="mt-6 space-y-4">
        {FAQ.map((f) => (
          <div key={f.q} className="rounded-2xl border border-ink/5 bg-white p-5 shadow-card">
            <h3 className="font-bold text-ink">{f.q}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{f.a}</p>
          </div>
        ))}
      </div>

      <div className="mt-14 rounded-3xl bg-owner-light p-8 text-center">
        <h2 className="font-display text-2xl font-extrabold text-ink">
          Post your request in one minute
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
          No account needed to get started. Sitters near you reply with their price, you pick
          who you trust, and you only pay once you book.
        </p>
        <Link
          href="/download"
          className="mt-5 inline-block rounded-full bg-owner px-7 py-3 text-sm font-bold text-white"
        >
          Get the HoPetSit app
        </Link>
      </div>

      <section className="mt-12 border-t border-owner/15 pt-6">
        <p className="text-center text-sm md:text-left">
          <TrackedLink href="/become-a-pet-sitter" label="maillage" className="font-semibold text-sitter-dark underline-offset-4 hover:underline">
            Love animals? Become a pet sitter instead →
          </TrackedLink>
        </p>
        <p className="mt-3 text-center text-sm md:text-left">
          <TrackedLink href="/villes" label="maillage" className="font-semibold text-owner-dark underline-offset-4 hover:underline">
            All cities →
          </TrackedLink>
        </p>
      </section>
    </div>
  );
}
