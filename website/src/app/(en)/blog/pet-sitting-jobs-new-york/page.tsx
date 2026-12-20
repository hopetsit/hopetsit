import type { Metadata } from "next";
import Image from "next/image";
import Link from "@/components/SiteLink";

// 05/10/2026 (GUS, ordre de Daniel : recruter des prestataires à New York, gratuitement).
// 20/12/2026 (GUS) — 28 j : 885 affichages, 9e place, 2 clics. Requêtes : « how much do pet sitters / dog
// sitters make (a day) », « dog sitting per day », « average pay for dog sitting ». Titre, H1 et 1re phrase
// répondent maintenant à ça. Fourchettes $20-35 / $40-70 (sans source, décision du 31/10) REMPLACÉES par les
// médianes des profils publics new-yorkais (gus_medianes.py, 1er tarif de chacun, ≥ 5 profils). Phrase
// « In October 2026, an owner in Queens has an open request » retirée (dépassée). Aucune promesse de revenus.
// Argent : gardien = 100 % de son tarif, propriétaire = tarif + 20 % (15 % badge Top), portefeuille à la
// confirmation ou 48 h après la fin prévue (pricing.js).

const URL = "https://www.hopetsit.com/blog/pet-sitting-jobs-new-york";
const TITLE = "How Much Do Pet Sitters Make in NYC? Per Day, Visit & Walk";
const DESCRIPTION =
  "Real pet sitter pay in New York: median $40 a day, $25 a visit, $20 a walk on HoPetSit profiles. What changes the price, what you keep, and how to get started.";
const HEADLINE = "How much do pet sitters make in New York? Pay per day, visit and walk";
const COVER = "https://www.hopetsit.com/blog/pet-sitting-jobs-new-york.jpg";
const COVER_ALT = "A dog and a tabby cat resting side by side at home, cover of the guide to pet sitter pay in New York";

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
    q: "How much do dog sitters make a day in New York?",
    a: "The median day rate on public HoPetSit profiles in New York is $40, from $18 to $180 (13 sitters, December 20, 2026). That is per day booked: what you make in a month depends on how many days owners book you for.",
  },
  {
    q: "How much do pet sitters charge per visit?",
    a: "The median is $25 for a drop-in visit (7 New York sitters), usually to feed a cat, clean the litter box or let a dog out. Walks have a median of $20 (10 walkers).",
  },
  {
    q: "How much should I charge for overnight dog sitting?",
    a: "There is no standard rate. Start from your own day rate, then add the evening and the night you give up, and quote one total for the whole stay. Some New York sitters also publish a weekly price: the median is $400 (7 sitters).",
  },
  {
    q: "What does HoPetSit take from my earnings?",
    a: "Nothing from your rate: you keep 100% of it, and joining is free. The owner pays your rate plus a 20% HoPetSit fee (15% with the Top badge). Example: an $18 rate means the owner pays $21.60 and you receive $18. The money is released to your wallet when the owner confirms the service, or 48 hours after its scheduled end, and you then withdraw it to your bank account.",
  },
  {
    q: "Do I have to pay taxes on pet sitting income?",
    a: "Pet sitting income is generally taxable. Keep a record of what you earn and check the IRS and New York State rules, or ask a tax professional about your situation.",
  },
  {
    q: "Is pet sitting in New York a full-time job?",
    a: "For most people it starts as a side activity around school, remote work or retirement. Whether it grows depends on how many regular clients you build in your neighborhood.",
  },
];

const RATES = [
  { s: "Dog walk", r: "$20", n: "$8 to $25 (10 walkers)" },
  { s: "Drop-in visit", r: "$25", n: "$15 to $100 (7 sitters)" },
  { s: "Day of sitting", r: "$40", n: "$18 to $180 (13 sitters)" },
  { s: "Week of sitting", r: "$400", n: "$70 to $1,200 (7 sitters)" },
];

export default function ArticlePetSittingJobsNewYork() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: HEADLINE,
        description: DESCRIPTION,
        inLanguage: "en-US",
        datePublished: "2026-10-05",
        dateModified: "2026-12-20",
        mainEntityOfPage: URL,
        image: { "@type": "ImageObject", url: COVER, width: 1200, height: 630 },
        author: { "@type": "Organization", name: "HoPetSit" },
        publisher: { "@type": "Organization", name: "HoPetSit", url: "https://www.hopetsit.com", logo: { "@type": "ImageObject", url: "https://www.hopetsit.com/logo.png" } },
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
        <p>New York · Pay guide · December 2026</p>
        <h1>{HEADLINE.replace(/ ([:?!])/g, "\u00A0$1")}</h1>
      </header>
      <Image
        src="/blog/pet-sitting-jobs-new-york.jpg"
        alt={COVER_ALT}
        width={1200}
        height={630}
        priority
        sizes="(max-width: 768px) 100vw, 768px"
        className="mt-6 h-auto w-full rounded-2xl"
      />
      <p className="mt-4 text-lg leading-relaxed text-ink-muted">
        On HoPetSit, New York pet sitters ask for a median of <strong className="text-ink">$40 a day</strong>,{" "}
        <strong className="text-ink">$25 a drop-in visit</strong> and <strong className="text-ink">$20 a dog walk</strong>,
        and they keep all of it. Those are real prices from public profiles, not a promise: what you make depends
        on how many owners book you. Here is what moves the price, what you keep, and how to get regular clients.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">Pet sitter pay in New York: per day, per visit, per walk</h2>
      <div className="mt-5 overflow-hidden rounded-3xl bg-white shadow-card">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-line text-ink">
              <th className="p-3 font-bold md:p-4">Service</th>
              <th className="p-3 font-bold md:p-4">Median rate</th>
              <th className="p-3 font-bold md:p-4">From – to</th>
            </tr>
          </thead>
          <tbody className="text-ink-muted">
            {RATES.map((r, i) => (
              <tr key={r.s} className={i < RATES.length - 1 ? "border-b border-line" : ""}>
                <td className="p-3 font-semibold text-ink md:p-4">{r.s}</td>
                <td className="p-3 font-bold text-sitter-dark md:p-4">{r.r}</td>
                <td className="p-3 md:p-4">{r.n}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-4 leading-relaxed text-ink-muted">
        First rate of each public HoPetSit profile in New York on December 20, 2026, before the owner&apos;s fee.
        It is a small sample, and the gaps are wide: experience, neighborhood and the length of the service all
        count. More about the work on our{" "}
        <Link href="/become-a-pet-sitter/new-york" className="font-semibold text-sitter-dark underline">
          New York sitter page
        </Link>
        . You write your own prices in your profile; nobody sets them for you.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">What changes the price</h2>
      <ul className="mt-4 space-y-3 text-ink-muted">
        <li className="leading-relaxed"><strong className="text-ink">Time.</strong> A 60-minute walk or a long visit is worth more than a quick 30-minute loop.</li>
        <li className="leading-relaxed"><strong className="text-ink">Number of pets.</strong> Two dogs, or a dog plus cats, means more work; many sitters add a rate per extra pet.</li>
        <li className="leading-relaxed"><strong className="text-ink">Special care.</strong> Puppies, senior dogs, medication or a dog that pulls hard justify a higher price.</li>
        <li className="leading-relaxed"><strong className="text-ink">Dates.</strong> Holiday weekends, Thanksgiving and the end of December are when owners travel most and sitters are hardest to find.</li>
        <li className="leading-relaxed"><strong className="text-ink">Overnights.</strong> Staying at the owner&apos;s home means giving up your evening and night — price it as a full day, not as a visit.</li>
      </ul>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">How to set your first day and overnight rate</h2>
      <ol className="mt-4 list-decimal space-y-3 pl-5 leading-relaxed text-ink-muted">
        <li><strong className="text-ink">Start from your time.</strong> A day of sitting is not one long walk: count the visits, the walks and the trip between your place and the owner&apos;s.</li>
        <li><strong className="text-ink">Look at the sitters near you.</strong> Owners compare a few profiles in the same neighborhood. Without reviews yet, stay close to the median and raise your price as they come in.</li>
        <li><strong className="text-ink">Quote a single total.</strong> For a weekend or a week, give one figure for the whole stay. The owner always sees the full amount before booking.</li>
        <li><strong className="text-ink">Meet first.</strong> Offer a free meet-and-greet in the app. You see the pet, the building and the routine before you agree to anything.</li>
      </ol>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">What you keep</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        All of your rate. If you ask for $25 for a visit, the owner pays $30, which is your $25 plus the 20% HoPetSit
        fee, and you receive $25. The money is released to your wallet when the owner confirms the service, or 48 hours
        after its scheduled end.
      </p>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Signing up costs nothing, and the fee rule is the same for everyone (20%, or 15% with the Top badge), as set out in our{" "}
        <Link href="/terms" className="font-semibold text-sitter-dark underline">terms</Link>. Remember to put
        some money aside: pet sitting income is generally taxable, so keep records and check the IRS and New
        York State rules for your situation. If you do it regularly, liability insurance for pet care is worth
        looking into.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">How New York sitters build regular income</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        The sitters who do well are rarely the cheapest. They are the ones owners book again. A regular client
        who needs a walk every weekday, or a sitter every time they fly home for the holidays, is worth far more
        than ten one-off requests. Three habits make that happen:
      </p>
      <ul className="mt-4 space-y-3 text-ink-muted">
        <li className="leading-relaxed"><strong className="text-ink">Stay local.</strong> Cover the blocks you can reach on foot. Dogs only ride the subway in a carrier, and owners prefer someone close by who can step in at short notice.</li>
        <li className="leading-relaxed"><strong className="text-ink">Send updates.</strong> A photo and two lines after each visit is what owners remember. On HoPetSit the walk is also shown live on the map.</li>
        <li className="leading-relaxed"><strong className="text-ink">Collect reviews early.</strong> Short walks and cat visits are an easy way to get your first reviews before taking on week-long stays.</li>
      </ul>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">Your place or theirs: a New York rule to check</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Walking a dog or caring for a pet in its owner&apos;s home is not the same thing as boarding animals at your
        place. New York City&apos;s Health Code restricts paid boarding in a private home without a permit; when the
        question came up in 2017, the Health Department said this did not cover a sitter hired to come to the owner&apos;s
        home. Rules change, so call 311 or check the city&apos;s website before you host a pet, and read your
        lease too. Visits and sitting at the owner&apos;s home are the simplest way to start.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">Where to start</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        HoPetSit is new in New York, so most neighborhoods still have few sitters, and the first profiles are the ones
        owners see. If you mostly want to walk dogs, start with our guide{" "}
        <Link href="/blog/dog-walker-jobs-nyc" className="font-semibold text-sitter-dark underline">
          Dog walker jobs in NYC: how to become a dog walker in New York
        </Link>
        . To see things from the owner&apos;s side, read{" "}
        <Link href="/pet-sitting/new-york" className="font-semibold text-sitter-dark underline">
          pet sitting in New York for owners
        </Link>
        . On the West Coast? See{" "}
        <Link href="/blog/become-a-pet-sitter-in-seattle" className="font-semibold text-sitter-dark underline">
          how to become a dog walker or pet sitter in Seattle
        </Link>
        . In Texas? See{" "}
        <Link href="/become-a-pet-sitter/dallas" className="font-semibold text-sitter-dark underline">
          pet sitting and dog walking jobs in Dallas
        </Link>
        .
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

      <div className="mt-14 rounded-3xl bg-sitter-light p-6 text-center md:p-8">
        <h2 className="font-display text-2xl font-extrabold text-ink">Pet sit in New York</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
          Free to join. Your rates, your hours, owners in your own neighborhood.
        </p>
        <Link href="/signup?role=sitter&city=New%20York" className="mt-5 inline-block rounded-full bg-sitter px-7 py-3 text-sm font-bold text-white">
          Join as a pet sitter
        </Link>
        <p className="mt-3 text-xs text-ink-soft">
          <Link href="/become-a-pet-sitter/new-york" className="underline">Everything about sitting and walking in New York</Link>
        </p>
      </div>
    </div>
  );
}
