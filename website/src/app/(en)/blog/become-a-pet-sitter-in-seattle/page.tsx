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
// Image propre ajoutée le 07/12/2026 (GUS, contrôle du lundi).
const COVER = "https://www.hopetsit.com/blog/become-a-pet-sitter-in-seattle.jpg";
const COVER_ALT = "A black Labrador on a red leash in an autumn forest, cover of the guide to becoming a pet sitter in Seattle";
export const metadata: Metadata = {
  title: "How to become a pet sitter or dog walker in Seattle",
  description:
    "HoPetSit is brand new in Seattle: how dog walking and pet sitting work here, what owners actually need, and how to land your first clients as one of the first sitters in the city.",
  alternates: {
    canonical: "https://www.hopetsit.com/blog/become-a-pet-sitter-in-seattle",
  },
  openGraph: {
    title: "How to become a pet sitter or dog walker in Seattle",
    description: "HoPetSit is brand new in Seattle: how dog walking and pet sitting work here, what owners actually need, and how to land your first clients as one of the first sitters in the city.",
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
    a: "No license is required to walk dogs or pet sit occasionally. If you plan to turn it into a real business, check the City of Seattle's current rules on business licensing and insurance rather than relying on a blog post — requirements can change.",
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
        headline: "How to become a pet sitter or dog walker in Seattle",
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
      <p className="text-sm font-semibold text-owner">City guide · Seattle, WA</p>
      <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-ink md:text-4xl">
        How to become a pet sitter or dog walker in Seattle
      </h1>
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
        over with nothing to show for it later. No license is required to
        walk dogs or pet sit occasionally; if you want to turn it into a real
        business, check the City of Seattle's current rules on licensing and
        insurance rather than relying on a blog post, since requirements can
        change.
      </p>
      <p className="mt-4 leading-relaxed text-ink-muted">
        New to pet sitting in general, not just in Seattle? Our{" "}
        <Link
          href="/blog/how-to-become-a-dog-walker"
          className="font-semibold text-owner underline"
        >
          general starter guide
        </Link>{" "}
        covers the basics that apply anywhere.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">
        Frequently asked questions
      </h2>
      <div className="mt-6 space-y-4">
        {FAQ.map((f) => (
          <div
            key={f.q}
            className="rounded-2xl border border-ink/5 bg-white p-5 shadow-card"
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
