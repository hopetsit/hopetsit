import type { Metadata } from "next";
import Image from "next/image";
import Link from "@/components/SiteLink";

// 2026-W52 (marketing hebdo, dimanche) — rotation USA (29/11/2026, priorité Seattle/Dallas de
// Daniel) : semaine 52 mod 8 = 4 = San Francisco. Semaine paire = propriétaires. "Become a pet
// sitter in San Francisco" (recrutement) existe déjà ; aucun article propriétaire sur cette ville.
// Aucun chiffre d'activité, aucun avis, aucun tarif inventé (aucune médiane San Francisco dans
// HPS_MEDIANS de recruit-cities.ts) : conseils généraux uniquement.
const URL = "https://www.hopetsit.com/blog/finding-a-pet-sitter-in-san-francisco";
const TITLE = "Finding a Pet Sitter in San Francisco: A Guide for Owners";
const DESCRIPTION =
  "Looking for a dog sitter or cat sitter in San Francisco? Compare in-home sitting, drop-in visits and boarding, the questions to ask at a meet-and-greet, and how secure in-app payment and GPS tracking work.";
const HEADLINE = "Finding a pet sitter in San Francisco: a practical guide for dog and cat owners";

// Image propre ajoutée le 28/12/2026 (GUS, contrôle du lundi).
const COVER = "https://www.hopetsit.com/blog/finding-a-pet-sitter-in-san-francisco.jpg";
const COVER_ALT = "A black and white puppy on a blanket, cover of the guide to finding a pet sitter in San Francisco";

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
    q: "Should I book an in-home sitter or use boarding in San Francisco?",
    a: "It depends on your pet more than on your schedule. Cats, senior dogs and anxious dogs usually settle better at home, in their own routine. Confident, social dogs that enjoy other dogs can do well in boarding or daycare. Many SF owners mix an in-home sitter for trips with a midday walker for long workdays.",
  },
  {
    q: "How many visits a day does my cat need?",
    a: "A healthy adult cat can be fine with one visit a day: food, fresh water, a clean litter box and a few minutes of attention. Plan two visits for a kitten, an older cat, one on medication, or one that eats fresh food that cannot sit out all day.",
  },
  {
    q: "Can my dog go off-leash in Golden Gate Park?",
    a: "San Francisco has specific off-leash hours and designated areas in some parks, including parts of Golden Gate Park, and the rules can change. Check the current city rules yourself rather than assuming, and tell your sitter clearly whether your dog is allowed off-leash at all — a dog with unreliable recall is safer on leash with someone it doesn't know well yet.",
  },
  {
    q: "What should I check before letting someone walk my dog on SF's hills?",
    a: "Ask how they handle steep streets and stairs with your dog's energy level, whether they've walked a dog of your dog's size before, and what they do around cable cars, buses and tight sidewalks. A short trial walk before you book tells you more than any message exchange.",
  },
  {
    q: "How do I pay a sitter safely on HoPetSit?",
    a: "You book and pay inside the HoPetSit app. You see the full price before you confirm, and the booking stays visible in the chat so you can reach the sitter at any time.",
  },
];

export default function ArticleFindingPetSitterSanFrancisco() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: HEADLINE,
        description: DESCRIPTION,
        inLanguage: "en-US",
        mainEntityOfPage: URL,
        datePublished: "2026-12-27",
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
        mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
      },
    ],
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-16 md:py-24">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <header className="hps-head">
        <p>Owner&apos;s guide · San Francisco, CA</p>
        <h1>{HEADLINE}</h1>
      </header>
      <Image
        src="/blog/finding-a-pet-sitter-in-san-francisco.jpg"
        alt={COVER_ALT}
        width={1200}
        height={630}
        priority
        sizes="(max-width: 768px) 100vw, 768px"
        className="mt-6 h-auto w-full rounded-2xl"
      />
      <p className="mt-4 text-lg leading-relaxed text-ink-muted">
        From the dog run in Dolores Park to the fog rolling over the Mission in the evening, San
        Francisco is full of dogs and cats whose owners travel often, work long hours, or simply want
        someone reliable for the middle of the day. Whether you are leaving town or just need regular
        help, here is how to find a sitter you can trust, and how to set the visit up so your pet
        barely notices you are gone.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">In-home sitting, drop-in visits or boarding?</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Start from what your pet actually needs, not from what sounds easiest. An{" "}
        <strong>in-home sitter</strong> stays at your place or comes several times a day, so your dog
        or cat keeps its own bed, food and routine — usually the calmest choice for cats, older dogs
        and dogs that get stressed in unfamiliar places. <strong>Drop-in visits</strong> suit
        independent cats well: feeding, fresh water, a clean litter box and a little company.{" "}
        <strong>Boarding</strong> means your dog sleeps somewhere else, around other dogs; some pets
        love it, others come home worn out. If you are unsure which fits your dog, our comparison{" "}
        <Link href="/blog/dog-boarding-vs-pet-sitting" className="font-semibold text-owner underline">
          dog boarding vs pet sitting
        </Link>{" "}
        walks through the trade-offs.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">Dog sitting and dog walking around the city</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        San Francisco's neighborhoods are dense and walkable, which is good news for daily walks but
        means a few things to check before booking: how a sitter handles the hills near your home,
        whether they are comfortable on crowded sidewalks and around Muni stops, and how they manage a
        dog that pulls on a steep street. Decide first which kind of care you actually need:
      </p>
      <ul className="mt-4 space-y-2 text-ink-muted">
        {[
          "Overnight dog sitting: the sitter sleeps at your place. Best for dogs that struggle being alone at night, puppies and senior dogs.",
          "Daytime visits: two or three visits with a walk, food and play — fine for calm adult dogs already used to a workday alone.",
          "A midday walk only: you're in the city but out all day. This is walking rather than sitting, and plenty of SF owners book both.",
        ].map((item) => (
          <li key={item} className="flex gap-3 leading-relaxed">
            <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-owner" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 leading-relaxed text-ink-muted">
        When you talk to a sitter, ask where they would actually walk your dog near your address, how
        they handle leash reactivity or fear of buses and skateboards, and what their plan is if your
        dog refuses to move on a steep block. In an apartment building, show them the entry code, the
        elevator and the fastest way outside, and let a neighbor or the front desk know someone will be
        coming by.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">Cat sitting: visits at home</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Most San Francisco cats are happiest staying exactly where they are. Cat sitting usually means
        visits rather than a stay, so your cat never has to leave its territory. A good visit covers
        more than the food bowl:
      </p>
      <ul className="mt-4 space-y-2 text-ink-muted">
        {[
          "Food and fresh water, at the times your cat is used to.",
          "The litter box, scooped every visit — often the first place a health issue shows up.",
          "A real check that your cat is eating, drinking and moving normally.",
          "Company: play for a lively cat, or just sitting quietly nearby for a shy one.",
          "A short update or photo after each visit, so you know it happened.",
        ].map((item) => (
          <li key={item} className="flex gap-3 leading-relaxed">
            <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-owner" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Tell the sitter where your cat hides when a stranger comes in, which windows and doors stay
        shut, and show how you give any medication at the meet-and-greet rather than explaining it by
        message. For more detail on how visits work, see{" "}
        <Link href="/blog/what-is-cat-sitting" className="font-semibold text-owner underline">
          what cat sitting means and how it works
        </Link>
        .
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">Plan for the fog and the hills</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        San Francisco's weather can change block by block: sun in the Mission, fog on Twin Peaks, wind
        down by the water. A towel by the door for damp paws and a layer your dog can wear on cold,
        foggy evenings make a real difference. Mention any street your dog refuses to walk on because
        of the slope, and agree on a backup route for foggy or crowded days.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">Questions to ask at the meet-and-greet</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Always meet a new sitter before the first booking, ideally at your home with your pet there.
        Watch how they greet your dog or let your cat approach on its own terms. Then ask:
      </p>
      <ul className="mt-4 space-y-2 text-ink-muted">
        {[
          "Have you cared for a dog or cat like mine before (size, age, energy, medication)?",
          "How many visits or walks a day do you plan, and roughly how long is each one?",
          "Will you send photos or a message during the visit or stay?",
          "What's your plan if my pet stops eating, gets sick, or gets out?",
          "Where will you walk my dog, and will it ever be off-leash?",
          "Who keeps the keys or door code, and how are they returned?",
        ].map((item) => (
          <li key={item} className="flex gap-3 leading-relaxed">
            <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-owner" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Clear, specific answers are a good sign. A sitter who asks questions back about your pet's
        habits is usually an even better one.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">What to leave for your sitter</h2>
      <ul className="mt-4 space-y-2 text-ink-muted">
        {[
          "Food, treats and exact portions, written down.",
          "Medication with the dose and time, if any.",
          "Your vet's name and phone number, plus the nearest emergency vet.",
          "Your phone number and a backup contact who lives nearby.",
          "House notes: Wi-Fi, heating, which doors stay closed, where the cat hides.",
          "Leash, harness, waste bags, a towel and a layer for foggy evenings.",
        ].map((item) => (
          <li key={item} className="flex gap-3 leading-relaxed">
            <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-owner" />
            <span>{item}</span>
          </li>
        ))}
      </ul>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">Finding a sitter on HoPetSit in San Francisco</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        The simplest way to find someone is to publish your request in the HoPetSit app: your dates,
        your pet and the kind of care you need. Nearby sitters and dog walkers can answer, you read
        their profiles and chat with them, arrange a meet-and-greet, then book and pay securely in the
        app. Payment is only released to the sitter once the booking is done, and the{" "}
        <Link href="/pawmap" className="font-semibold text-owner underline">
          PawMap
        </Link>{" "}
        community map helps you spot pet-friendly places nearby while you're at it. If nobody is
        available right next to you yet, your request stays open — posting it costs nothing.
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

      <div className="mt-14 rounded-3xl bg-owner-light p-6 text-center md:p-8">
        <h2 className="font-display text-2xl font-extrabold text-ink">Need a sitter in San Francisco?</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
          Publish your request in the app in a minute: dates, pet, type of care.
        </p>
        <Link href="/download" className="mt-5 inline-block rounded-full bg-owner px-7 py-3 text-sm font-bold text-white">
          Get the HoPetSit app
        </Link>
        <p className="mt-3 text-xs text-ink-soft">
          <Link href="/pet-sitting/san-francisco" className="underline">Pet sitting in San Francisco</Link>
          {" · "}
          <Link href="/become-a-pet-sitter/san-francisco" className="underline">Become a pet sitter in San Francisco</Link>
        </p>
      </div>
    </div>
  );
}
