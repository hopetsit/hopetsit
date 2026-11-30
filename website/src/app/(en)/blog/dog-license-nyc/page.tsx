import type { Metadata } from "next";
import Image from "next/image";
import Link from "@/components/SiteLink";

// 2026-W48 (weekly marketing routine, Sunday) — next unchecked topic from
// `marketing/sujets_4poles.md` § New York (pillar page /pet-sitting/new-york#districts).
// Dog licensing is a real civic requirement, but fees and exact forms change
// over time, so this article describes the general process and points
// readers to the official NYC Health Department page rather than quoting a
// specific fee or penalty amount.
const URL = "https://www.hopetsit.com/blog/dog-license-nyc";
const TITLE = "Getting a Dog License in New York City: What Owners Should Know";
const DESCRIPTION =
  "Which dogs need a license in NYC, what you'll need before you apply, how renewal works, and why it matters even for a dog that never leaves the apartment.";
const HEADLINE = "Getting a dog license in New York City: what owners should know";

// 30/11/2026 (GUS, contrôle du lundi) : image propre à l'article (avant : aucune image).
const COVER = "https://www.hopetsit.com/blog/dog-license-nyc.jpg";
const COVER_ALT = "A black dog on a leash outdoors, cover of the guide to getting a dog license in New York City";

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
    q: "Which dogs need to be licensed in New York City?",
    a: "As a rule, any dog over four months old living in NYC needs a license, whether it's an apartment dog that never leaves the building or one that's out on walks every day. The requirement doesn't depend on breed or size.",
  },
  {
    q: "What do I need before I apply?",
    a: "A current rabies vaccination is the main requirement, along with basic details about your dog (breed, age, sex, and whether they're spayed or neutered). Having your vet's paperwork on hand before you start makes the application faster.",
  },
  {
    q: "Does licensing cost the same for every dog?",
    a: "Fees typically differ depending on whether a dog is spayed or neutered, and they can change over time. Check the current fee schedule on the NYC Health Department's site before you apply so you're not caught off guard.",
  },
  {
    q: "What happens if my dog isn't licensed?",
    a: "This falls under NYC Health Code rules, and enforcement and penalties are decided by the city, not by us — we're not the right source for the legal specifics. The safest move is simply to license a dog once it's old enough, and to keep the registration current.",
  },
  {
    q: "Do I need to renew the license every year?",
    a: "Yes, dog licenses in NYC are renewed annually, usually tied to your dog's current rabies vaccination. Many owners renew online at the same time they update their vet records, so the two don't fall out of sync.",
  },
];

export default function ArticleDogLicenseNyc() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: HEADLINE,
        description: DESCRIPTION,
        inLanguage: "en-US",
        mainEntityOfPage: URL,
        datePublished: "2026-11-29",
        image: { "@type": "ImageObject", url: COVER, width: 1200, height: 630 },
        author: { "@type": "Organization", name: "HoPetSit" },
        publisher: { "@type": "Organization", name: "HoPetSit", url: "https://www.hopetsit.com" },
      },
      { "@type": "FAQPage", mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
    ],
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-16 md:py-24">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <p className="text-sm font-semibold text-owner">Practical guide · New York</p>
      <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-ink md:text-4xl">
        {HEADLINE}
      </h1>
      <Image
        src="/blog/dog-license-nyc.jpg"
        alt={COVER_ALT}
        width={1200}
        height={630}
        priority
        sizes="(max-width: 768px) 100vw, 768px"
        className="mt-6 h-auto w-full rounded-2xl"
      />
      <p className="mt-4 text-lg leading-relaxed text-ink-muted">
        Somewhere between move-in boxes and finding a vet, dog licensing is
        the kind of errand that's easy to forget about — right up until a
        building super or a vet visit asks for it. Here's what it actually
        involves, in plain terms, and where to go for the details that
        change from year to year.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">Who actually needs a license</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        New York City requires a license for any dog over four months old
        living in the five boroughs — it doesn't matter whether your dog is
        a Brooklyn apartment dweller who barely sees the street or a daily
        regular at the dog run. The rule applies the same way across breeds
        and sizes. It's easy to assume a small, quiet dog that stays home
        most of the day is somehow exempt, but the requirement is tied to
        where the dog lives, not how much it goes out.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">What you'll need before you apply</h2>
      <ul className="mt-4 space-y-2">
        {[
          "A current rabies vaccination certificate from your vet — this is the document most applications hinge on.",
          "Basic details about your dog: breed, age, sex, and whether they're spayed or neutered.",
          "Your own contact information, since the license is tied to the owner as much as the dog.",
          "A spay/neuter certificate if applicable, since it usually affects the fee.",
        ].map((t) => (
          <li key={t} className="flex gap-2 leading-relaxed text-ink-muted">
            <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-owner" />
            <span>{t}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Most of this paperwork is already sitting in your vet's records, so
        a quick call or portal message before you start the application
        usually resolves it in a few minutes.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">How the application works</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        The NYC Health Department handles dog licensing through its own
        e-Licensing portal, which covers new applications and renewals in
        one place. Fees and exact steps are set by the city and do shift
        from year to year, so rather than repeat numbers that might already
        be out of date by the time you read this, the honest answer is: go
        straight to the Health Department's current page before you apply,
        and treat anything else as a rough guide, not gospel.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">Renewing every year</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        A NYC dog license isn't a one-time thing — it's renewed annually,
        and renewal is usually tied to keeping the rabies vaccination
        current. A lot of owners find it easiest to renew right after an
        annual vet visit, while the paperwork is fresh, rather than waiting
        for a separate reminder to do it later.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">Why it's worth doing even for a homebody dog</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Beyond the civic side of it, a licensed and microchipped dog is
        simply easier to reunite with you if they ever slip out a door or
        get spooked on a walk — something to keep in mind alongside the{" "}
        <Link href="/blog/dog-runs-in-nyc" className="font-semibold text-owner underline">
          etiquette at NYC dog runs
        </Link>{" "}
        if your dog spends time off-leash. And if daily walks are the part
        of ownership that's hardest to keep up with on a work schedule, see
        how a verified walker fits into the routine on our{" "}
        <Link href="/pet-sitting/new-york#districts" className="font-semibold text-owner underline">
          New York pet sitting page
        </Link>
        . Curious what that job looks like from the other side? Start with{" "}
        <Link href="/blog/dog-walker-jobs-nyc" className="font-semibold text-owner underline">
          dog walker jobs in NYC
        </Link>
        .
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">Frequently asked questions</h2>
      <div className="mt-6 space-y-4">
        {FAQ.map((f) => (
          <div key={f.q} className="rounded-2xl border border-ink/5 bg-white p-5 shadow-card">
            <h3 className="font-bold text-ink">{f.q}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{f.a}</p>
          </div>
        ))}
      </div>

      <div className="mt-14 rounded-3xl bg-owner-light p-8 text-center">
        <h2 className="font-display text-2xl font-extrabold text-ink">Find a dog walker across the five boroughs</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">Verified profiles, secure in-app payment, logged walks.</p>
        <Link href="/pet-sitting/new-york" className="mt-5 inline-block rounded-full bg-owner px-7 py-3 text-sm font-bold text-white">
          Find a dog walker in New York
        </Link>
      </div>
    </div>
  );
}
