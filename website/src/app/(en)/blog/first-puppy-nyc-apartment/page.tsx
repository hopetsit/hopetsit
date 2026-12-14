import type { Metadata } from "next";
import Image from "next/image";
import Link from "@/components/SiteLink";

// 2026-W50 (weekly marketing routine, Sunday) — even ISO week = owner angle, New York
// (rotation week mod 8 = 2). New topic, not yet covered for NYC (mirrors the existing FR
// article "premier-chiot-a-paris"). No earnings figures: this is an owner guide, not a
// recruiting article.
const URL = "https://www.hopetsit.com/blog/first-puppy-nyc-apartment";
const TITLE = "First Puppy in a New York City Apartment: House Training & First Walks";
const DESCRIPTION =
  "Elevators, buzzers and no backyard: how to house-train a puppy in a New York City apartment, when it's safe to start walks, and what to do once the daily breaks get hard to fit in.";
const HEADLINE = "First puppy in a New York City apartment: house training and first walks";

// 14/12/2026 (GUS, contrôle du lundi) : image propre à l'article (avant : og-image générique).
const COVER = "https://www.hopetsit.com/blog/first-puppy-nyc-apartment.jpg";
const COVER_ALT = "Golden puppy sitting on an apartment floor, cover of the first puppy guide for New York City";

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
    q: "When can my puppy start going outside in NYC?",
    a: "Most vets say a puppy can go on sidewalks and meet other dogs once its vaccination series is complete, usually around 16 weeks. Before that, carrying your puppy outside in your arms for short trips is generally fine and helps with early socialization without the exposure of the ground.",
  },
  {
    q: "How often does a puppy need a bathroom break?",
    a: "A good rule of thumb is one break per month of age, in hours — a 2-month-old puppy needs to go out roughly every 2 hours during the day. In an elevator building, add a few minutes for the ride down, which is exactly why timing matters so much in the first weeks.",
  },
  {
    q: "Does my puppy need a license yet?",
    a: "New York City requires dogs over four months old to be licensed with the Health Department. It's worth applying as soon as your puppy is eligible — see our guide on getting a dog license in NYC for the full process.",
  },
  {
    q: "Should I use puppy pads in an apartment?",
    a: "They can help overnight or while vaccinations are still in progress, but most trainers recommend moving to outdoor breaks as early as possible — a puppy that only knows pads can be harder to fully house-train later.",
  },
  {
    q: "What should I look for in a dog walker for a young puppy?",
    a: "Someone comfortable with a puppy that isn't fully leash-trained yet, available at consistent times for the frequent breaks a puppy needs, and ideally met in person before you rely on them — a quick meet-and-greet tells you more than any profile.",
  },
];

export default function ArticleFirstPuppyNyc() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: HEADLINE,
        description: DESCRIPTION,
        inLanguage: "en-US",
        mainEntityOfPage: URL,
        datePublished: "2026-12-13",
        image: { "@type": "ImageObject", url: COVER, width: 1200, height: 630 },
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
        <p>Practical guide · New York</p>
        <h1>
        First puppy in a New York City apartment: house training and first walks
      </h1>
      </header>
      <Image
        src="/blog/first-puppy-nyc-apartment.jpg"
        alt={COVER_ALT}
        width={1200}
        height={630}
        priority
        sizes="(max-width: 768px) 100vw, 768px"
        className="mt-6 h-auto w-full rounded-2xl"
      />
      <p className="mt-4 text-lg leading-relaxed text-ink-muted">
        A lot of New Yorkers bring a puppy home right around the holidays, when there's finally a
        stretch of days off to settle them in. A puppy in a walk-up or a doorman building is a
        different project from one in a house with a yard: there's an elevator or a flight of stairs
        between your puppy and the sidewalk, a buzzer to deal with, and neighbors sharing the hallway.
        Here's how to make the first few weeks easier.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">House training without a backyard</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        The biggest difference from a house is the distance between your puppy and the ground outside.
        A good rule of thumb: roughly one hour of bladder control per month of age, so a 2-month-old
        puppy needs a break about every two hours during the day — and that's before you add the time
        it takes to get down from a fourth-floor walk-up or wait for the elevator. Build that extra
        time into your schedule rather than finding out the hard way in the lobby.
      </p>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Puppy pads near the door can bridge the gap overnight or on the coldest days, but most trainers
        suggest moving to outdoor breaks as soon as your schedule allows — a puppy that only knows pads
        can take longer to fully house-train later. Keep a consistent spot outside if your building has
        one nearby; puppies learn faster when the smell and the location stay the same.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">When it's safe to start real walks</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Most vets recommend waiting until your puppy's vaccination series is complete, usually around
        16 weeks, before letting them walk on sidewalks or meet unfamiliar dogs. That doesn't mean
        staying inside until then — carrying your puppy outside for a few minutes lets them hear
        traffic, see other people and dogs from a safe distance, and get used to the city's noise
        without the exposure of the ground. Once your vet gives the go-ahead, start with short, calm
        blocks near home rather than a crowded park.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">Socializing in a city of dogs</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        New York has one of the highest dog populations of any US city, which is good news once your
        puppy is ready: there's no shortage of calm, well-socialized dogs to meet. Fully vaccinated
        puppies can start visiting a dog run in short sessions, but watch for overwhelm — a few
        minutes with one or two gentle dogs teaches more than twenty minutes in a crowded run. Building
        superintendents and doormen often know which neighbors have easygoing dogs, and they're worth
        asking.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">When you can't be there for every break</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        A puppy's frequent bathroom breaks rarely fit around a full workday, especially once the
        holidays end and the office calls you back in January. A midday dog walker who already knows
        your puppy — met in person beforehand, not just picked from a profile — can cover the breaks
        you can't make, on a schedule that actually matches a puppy's bladder rather than your
        calendar. It's also worth reading our guide on{" "}
        <Link href="/blog/what-is-dog-sitting" className="font-semibold text-owner underline">
          dog sitting
        </Link>{" "}
        if you're deciding between a walker, a sitter and overnight boarding for the first time.
      </p>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Once your puppy is four months old, New York City requires a dog license from the Health
        Department — our guide on{" "}
        <Link href="/blog/dog-license-nyc" className="font-semibold text-owner underline">
          getting a dog license in NYC
        </Link>{" "}
        walks through what you'll need and how renewal works.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">Finding a walker your puppy already knows</h2>
      <ol className="mt-4 space-y-3">
        {[
          "Post your request for free: your puppy, the breaks you need covered, and your neighborhood.",
          "Nearby walkers and sitters reply with their own rate and availability.",
          "Compare profiles and reviews, chat in the app, and set up a meet-and-greet before your puppy is ever left alone with them.",
          "Pay in the app. Payment is secure and only released after the walk; PawFollow GPS tracking shows the route live while it happens.",
        ].map((t, i) => (
          <li key={t} className="flex gap-3 leading-relaxed text-ink-muted">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-owner text-sm font-bold text-white">{i + 1}</span>
            <span>{t}</span>
          </li>
        ))}
      </ol>
      <p className="mt-6 leading-relaxed text-ink-muted">
        Manhattan, Brooklyn, Queens, the Bronx or Staten Island: see the parks and vets of your borough
        on our{" "}
        <Link href="/pet-sitting/new-york#districts" className="font-semibold text-owner underline">
          New York pet sitting page
        </Link>
        .
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">Frequently asked questions</h2>
      <div className="mt-6 space-y-4">
        {FAQ.map((f) => (
          <div key={f.q} className="rounded-2xl border border-line bg-white p-5 shadow-card">
            <h3 className="font-bold text-ink">{f.q}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{f.a}</p>
          </div>
        ))}
      </div>

      <div className="mt-14 rounded-3xl bg-owner-light p-8 text-center">
        <h2 className="font-display text-2xl font-extrabold text-ink">A walker your puppy can count on</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
          Verified profiles, secure in-app payment and live GPS tracking on every walk, across the five
          boroughs.
        </p>
        <Link href="/pet-sitting/new-york" className="mt-5 inline-block rounded-full bg-owner px-7 py-3 text-sm font-bold text-white">
          Find a dog walker in New York
        </Link>
      </div>
    </div>
  );
}
