import type { Metadata } from "next";
import Image from "next/image";
import Link from "@/components/SiteLink";

// 2026-W49 — SEO recruiting post for Seattle (weekly marketing routine, odd
// ISO week = recruiting angle; city picked from the 8-city US rotation set
// on 29/11/2026 — Seattle, index 1, week 49 mod 8 = 1). A separate owner-angle
// article ("finding-a-pet-sitter-in-seattle") already exists; this one is
// the recruiting angle, aimed at people who want to walk dogs or pet sit for
// pay, not at owners looking for a sitter. HoPetSit is brand new in Seattle:
// no earnings figures, no sitter counts and no review counts are invented —
// recruit-cities.ts carries no dayRate/walkRate for this city, and the only
// real median rates on file are for Paris and New York.
// 19/12/2026 (GUS) — « qualifications / requirements / license » : 27e place, la page n’y répondait pas. Ajout de
// ce qu’il faut + règles officielles (ville, comté, État). Ne jamais réécrire « no license is required ».
// Image propre ajoutée le 07/12/2026 (GUS, contrôle du lundi).
const COVER = "https://www.hopetsit.com/blog/become-a-pet-sitter-in-seattle.jpg";
const COVER_ALT = "A black Labrador on a red leash in an autumn forest, cover of the guide to becoming a pet sitter in Seattle";
export const metadata: Metadata = {
  title: "How to become a dog walker or pet sitter in Seattle",
  description:
    "What you need to become a dog walker or pet sitter in Seattle: age, experience, city and county rules, leash law, and how to get your first clients.",
  alternates: {
    canonical: "https://www.hopetsit.com/blog/become-a-pet-sitter-in-seattle",
  },
  openGraph: {
    title: "How to become a dog walker or pet sitter in Seattle",
    description: "What you need to become a dog walker or pet sitter in Seattle: age, experience, city and county rules, leash law, and how to get your first clients.",
    url: "https://www.hopetsit.com/blog/become-a-pet-sitter-in-seattle",
    type: "article",
    locale: "en_US",
    siteName: "HoPetSit",
    images: [{ url: COVER, width: 1200, height: 630, alt: COVER_ALT }],
  },
};

const FAQ = [
  {
    q: "Do I need a license or certification to walk dogs or pet sit in Seattle?",
    a: "HoPetSit does not ask for a license or a certificate. Local rules are separate: the City of Seattle generally asks self-employed people doing business there to hold a business license tax certificate, with exemptions for small amounts, while King County lists dog walkers and care in the client's home as exempt from its pet business permit. Check the official city and county pages for your own case.",
  },
  {
    q: "How old do you have to be to walk dogs or pet sit?",
    a: "On HoPetSit, you need to be 18 or older. The same age applies to dog walking, cat visits and overnight sitting.",
  },
  {
    q: "Can I become a pet sitter with no experience?",
    a: "Yes. Start with a cat visit or a short walk with a calm dog, say honestly which animals you have already cared for, and offer a meet-and-greet before the first booking.",
  },
  {
    q: "How much can I earn as a pet sitter in Seattle?",
    a: "We don't have real rate data for Seattle yet, so we won't invent a number — it would depend entirely on how many owners book you and how often. Set a rate you're comfortable with for your area and adjust it once you see what owners are actually asking for.",
  },
  {
    q: "Isn't it hard to start in a city where HoPetSit has no sitters yet?",
    a: "It's the opposite of a disadvantage: the first sitters in a new city are the ones owners find first, and the ones who collect the first reviews. Being early here means less competition for the requests that do come in.",
  },
  {
    q: "What about walking dogs in the rain?",
    a: "Plan for it rather than avoid it. Seattle owners need walkers who show up in the drizzle just as reliably as on a sunny day — a towel for wet paws and a realistic plan for storm days are part of being dependable here.",
  },
  {
    q: "How do I get my first client?",
    a: "Fill out a complete profile with a real photo and clear availability, and say which neighborhood you actually know. Your first booking matters most, because it's the one that gives you your first review.",
  },
];

export default function ArticleBecomeAPetSitterSeattle() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: "How to become a dog walker or pet sitter in Seattle",
        inLanguage: "en-US",
        image: { "@type": "ImageObject", url: COVER, width: 1200, height: 630 },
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
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <header className="hps-head">
        <p>City guide · Seattle, WA</p>
        <h1>
        How to become a dog walker or pet sitter in Seattle
      </h1>
      </header>
      <Image
        src="/blog/become-a-pet-sitter-in-seattle.jpg"
        alt={COVER_ALT}
        width={1200}
        height={630}
        priority
        sizes="(max-width: 768px) 100vw, 768px"
        className="mt-6 h-auto w-full rounded-2xl"
      />
      <p className="mt-4 text-lg leading-relaxed text-ink-muted">
        Capitol Hill, Ballard, Green Lake: Seattle is one of the most
        dog-owning cities in the country, and a lot of those owners work long
        hours or travel. HoPetSit is brand new here, which means something
        specific if you're thinking about walking dogs or pet sitting for
        pay: there's real demand and almost no sitters signed up yet to meet
        it.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        What being early actually means
      </h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        We're not going to pretend HoPetSit already has a big community of
        sitters in Seattle, because it doesn't — not yet. What that means for
        you is less competition, not less opportunity: the owners who post a
        request now will be choosing from a short list, and the sitters who
        join first are the ones who get noticed and the ones who collect the
        first reviews. Every established HoPetSit market started exactly
        this way.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        What you need to become a dog walker or pet sitter in Seattle
      </h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        You do not need a degree or a professional certificate to start on HoPetSit.
        Here is what actually counts:
      </p>
      <ul className="mt-4 space-y-3 text-ink-muted">
        <li className="leading-relaxed"><strong className="text-ink">Be 18 or older.</strong> That is the minimum age to offer walks or sitting on HoPetSit.</li>
        <li className="leading-relaxed"><strong className="text-ink">Know animals, even without a job title.</strong> Growing up with dogs, caring for a friend&apos;s cat or volunteering at a shelter is real experience. Say exactly what you have done, and with which animals.</li>
        <li className="leading-relaxed"><strong className="text-ink">Be on time and reachable.</strong> An owner at work wants to know the walk happened. Keep your phone on and send a short message and a photo each time.</li>
        <li className="leading-relaxed"><strong className="text-ink">Have the basics.</strong> Waste bags, water, a spare leash, a towel and a rain jacket cover most Seattle walks.</li>
        <li className="leading-relaxed"><strong className="text-ink">Consider a pet first-aid class and liability insurance.</strong> Neither is asked for on HoPetSit, but both reassure owners, and insurance matters if you walk dogs every week.</li>
      </ul>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        Licenses, permits and leash rules to check
      </h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        HoPetSit does not ask for a license. The city, the county and the state have their
        own rules, and they depend on what you do:
      </p>
      <ul className="mt-4 space-y-3 text-ink-muted">
        <li className="leading-relaxed"><strong className="text-ink">City of Seattle.</strong> The city generally asks anyone doing business there, self-employed people included, to hold a business license tax certificate. Exemptions exist for small amounts, so check your own case on the city&apos;s website before you start.</li>
        <li className="leading-relaxed"><strong className="text-ink">King County.</strong> Public Health lists dog walkers, care in the client&apos;s home and boarding of three or fewer dogs or cats as exempt from its pet business permit. Above three animals at your place, ask them first.</li>
        <li className="leading-relaxed"><strong className="text-ink">Washington State.</strong> The Department of Revenue asks you to register in several cases, including a gross income of $12,000 a year or more.</li>
        <li className="leading-relaxed"><strong className="text-ink">On the street and in parks.</strong> Dogs stay on a leash outside the designated off-leash areas, and you pick up after them every time.</li>
      </ul>
      <p className="mt-4 text-sm leading-relaxed text-ink-muted">
        Updated on December 19, 2026. Rules change: the official pages are{" "}
        <a href="https://www.seattle.gov/licenses" className="font-semibold text-owner underline">Seattle business licenses</a>,{" "}
        <a href="https://kingcounty.gov/en/dept/dph/health-safety/environmental-health/pet-business/permits" className="font-semibold text-owner underline">King County pet business permits</a>{" "}
        and the{" "}
        <a href="https://dor.wa.gov/open-business/apply-business-license" className="font-semibold text-owner underline">Washington Department of Revenue</a>.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        What owners in Seattle are actually looking for
      </h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Midday dog walks for people stuck at the office, drop-in visits for
        independent cats, and pet sitting while owners travel for work or for
        a trip — those are the three requests that come up again and again
        in a city like this. A good walker who shows up on time, every time,
        tends to keep the same client for months rather than booking a new
        one each week.
      </p>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Rain is part of the deal for much of the year. Owners want to know
        their dog will still get walked in a drizzle, not just on dry days —
        say so clearly in your profile, and it will set you apart from
        someone who only mentions sunny-day walks.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        What you can realistically earn
      </h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        We don't yet have real rate data from HoPetSit sitters in Seattle, so
        we won't put a number here that we can't back up. What we can tell
        you: you set your own rate for each walk or stay, you see what owners
        are willing to pay as the first requests come in, and nothing is
        guaranteed in advance. What builds over time isn't the price you
        charge, it's the number of owners who book you again.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        How to land your first client
      </h2>
      <ul className="mt-4 space-y-2 text-ink-muted">
        {[
          "Use a real, clear photo of yourself — an empty profile never gets a request, whatever the price.",
          "Name the neighborhood you actually know (Capitol Hill, Ballard, Green Lake, or wherever you live).",
          "Say if you're comfortable with puppies, senior dogs, or cats — owners read this before anything else.",
          "Be upfront about rainy-day walks: it's one of the first questions a Seattle owner will have.",
          "Start with a cat visit or a small dog if you're new to this — your first review matters more than your first paycheck.",
        ].map((item) => (
          <li key={item} className="flex gap-3 leading-relaxed">
            <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-owner" />
            <span>{item}</span>
          </li>
        ))}
      </ul>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        Getting paid safely
      </h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Booking and payment happen inside the HoPetSit app, so there's a
        clear record of what was agreed and what was paid — no cash handed
        over with nothing to show for it later.
      </p>
      <p className="mt-4 leading-relaxed text-ink-muted">
        New to pet sitting in general, not just in Seattle? Our{" "}
        <Link
          href="/blog/how-to-become-a-dog-walker"
          className="font-semibold text-owner underline"
        >
          general starter guide
        </Link>{" "}
        covers the basics that apply anywhere, and the{" "}
        <Link href="/become-a-pet-sitter/seattle" className="font-semibold text-owner underline">Seattle pet sitting and dog walking page</Link>{" "}
        is where you sign up.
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

      <div className="mt-14 rounded-3xl bg-owner-light p-6 text-center md:p-8">
        <h2 className="font-display text-2xl font-extrabold text-ink">
          Be among the first sitters in Seattle
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
          Free to join, you set your own rates and availability. Secure
          in-app payments and a verified profile.
        </p>
        <Link
          href="/become-a-pet-sitter/seattle"
          className="mt-5 inline-block rounded-full bg-owner px-7 py-3 text-sm font-bold text-white"
        >
          Become a pet sitter in Seattle
        </Link>
        <p className="mt-3 text-xs text-ink-soft">
          <Link href="/pet-sitting/seattle" className="underline">
            Looking for a sitter instead?
          </Link>
          {" · "}
          <Link href="/blog/finding-a-pet-sitter-in-seattle" className="underline">
            Our guide for Seattle owners
          </Link>
        </p>
      </div>
    </div>
  );
}
