import type { Metadata } from "next";
import Image from "next/image";
import Link from "@/components/SiteLink";

// 30/11/2026 (GUS, contrôle du lundi). Semaine ISO 49 → l'article anglais du dimanche devait porter
// sur SEATTLE (rotation du 29/11, priorité USA de Daniel : Seattle puis Dallas). La routine du 29/11
// a publié un article New York (licence de chien) : l'article Seattle manquant est écrit ici.
// HoPetSit débute à Seattle : aucun chiffre d'activité, aucun avis, aucun tarif, aucune promesse de
// revenus. Les règles locales (licence, laisse) sont décrites en termes généraux avec renvoi aux
// sources officielles de la ville. Relié à /pet-sitting/seattle et /become-a-pet-sitter/seattle.
const URL = "https://www.hopetsit.com/blog/finding-a-pet-sitter-in-seattle";
const TITLE = "Pet Sitter in Seattle: Dog & Cat Sitting Guide for Owners";
const DESCRIPTION =
  "Looking for a pet sitter in Seattle? Compare overnight dog sitting, cat sitting visits and boarding, with the questions to ask and what to leave behind.";
const HEADLINE = "Finding a pet sitter in Seattle: a practical guide for dog and cat owners";
const COVER = "https://www.hopetsit.com/blog/finding-a-pet-sitter-in-seattle.jpg";
const COVER_ALT = "A happy black dog on a red leash in a Pacific Northwest forest, cover of the Seattle pet sitter guide";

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
    q: "Is it better to hire an in-home pet sitter or use boarding in Seattle?",
    a: "It depends on your pet. Cats, older dogs and anxious dogs usually do better at home, in their own routine. Very social dogs that love company can enjoy boarding or daycare. Many Seattle owners choose an in-home sitter for trips and a walker for long workdays.",
  },
  {
    q: "How many times a day should a cat sitter visit?",
    a: "Once a day can be enough for a healthy adult cat that likes its own company. Plan two visits for a kitten, an older cat, a cat on medication or one that only eats fresh food. Ask for a first visit on the day you leave, so nothing depends on your flight being on time.",
  },
  {
    q: "Will a sitter still walk my dog when it rains?",
    a: "Ask before you book, because rain is part of Seattle life for much of the year. A good sitter plans for it: a towel by the door, a raincoat if your dog wears one, paws dried before they get back on the couch, and a shorter walk plus indoor play on the worst days.",
  },
  {
    q: "Does my dog or cat need a license in Seattle?",
    a: "Seattle asks owners to license their dogs and cats. The rules, ages and fees are set by the city and can change, so check the Seattle Animal Shelter's pet license page for the current details. Leave the license tag on your pet's collar while you are away.",
  },
  {
    q: "Can my sitter take my dog to an off-leash area?",
    a: "Only if you say yes. In Seattle parks dogs are expected to stay on leash outside the official off-leash areas. Tell your sitter whether your dog has good recall and plays well with other dogs; if you are not sure, ask for on-leash walks only.",
  },
  {
    q: "How do I pay a sitter on HoPetSit?",
    a: "You book and pay in the HoPetSit app. You see the total before you confirm, and you can talk with the sitter in the app chat before and during the booking.",
  },
];

export default function ArticleFindingPetSitterSeattle() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: HEADLINE,
        description: DESCRIPTION,
        inLanguage: "en-US",
        datePublished: "2026-11-30",
        dateModified: "2026-12-15",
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
      <header className="hps-head">
        <p>Owner&apos;s guide · Seattle, WA</p>
        <h1>{HEADLINE.replace(/ ([:?!])/g, "\u00A0$1")}</h1>
      </header>
      <Image
        src="/blog/finding-a-pet-sitter-in-seattle.jpg"
        alt={COVER_ALT}
        width={1200}
        height={630}
        priority
        sizes="(max-width: 768px) 100vw, 768px"
        className="mt-6 h-auto w-full rounded-2xl"
      />
      <p className="mt-4 text-lg leading-relaxed text-ink-muted">
        Seattle is a city of dog people and cat people: dogs in the coffee line on Capitol Hill, on the
        loop around Green Lake, on the beach at Golden Gardens. It is also a city where people travel a
        lot, work long hours and deal with months of grey, wet weather. Whether you are leaving for the
        holidays or just need someone for the middle of the day, here is how to find a sitter you can
        trust, and how to set the stay up so your pet barely notices you are gone.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">In-home sitting, drop-in visits or boarding?</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Start with what your pet actually needs. An <strong>in-home sitter</strong> stays at your place or
        comes several times a day, so your dog or cat keeps its bed, its food and its routine. It is
        usually the calmest option for cats, senior dogs and dogs that get stressed in new places.{" "}
        <strong>Drop-in visits</strong> work well for independent cats: feeding, fresh water, a clean
        litter box and some company. <strong>Boarding</strong> means your dog sleeps somewhere else,
        with other dogs around; some love it, some come home exhausted. If you are unsure, read our
        comparison{" "}
        <Link href="/blog/dog-boarding-vs-pet-sitting" className="font-semibold text-owner underline">
          dog boarding vs pet sitting
        </Link>
        .
      </p>

      {/* 07/12/2026 (GUS) : « dog sitting / dog sitters seattle » arrivent sur cet article en 16e-22e
          place, 0 clic, et l'article ne parlait du chien qu'en passant. Partie dédiée, sans chiffre ni tarif. */}
      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">Dog sitting in Seattle: what a good dog sitter does</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        A dog sitter is not just someone who fills the bowl. For most dogs, the stay works when the day
        still looks like a normal day: the same walk times, the same food, the same rules about the couch.
        Before you book, decide which kind of dog sitting you need:
      </p>
      <ul className="mt-4 space-y-2 text-ink-muted">
        {[
          "Overnight dog sitting: the sitter sleeps at your place. Best for dogs that hate being alone at night, puppies and older dogs.",
          "Daytime visits: two or three visits a day with a walk, food and play. Fine for calm adult dogs that already stay alone during the workday.",
          "A midday walk only: you are in town but at work all day. This is dog walking more than dog sitting, and many Seattle owners combine both.",
        ].map((item) => (
          <li key={item} className="flex gap-3 leading-relaxed">
            <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-owner" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 leading-relaxed text-ink-muted">
        When you talk to a dog sitter, ask how long a walk really lasts and where they would go near your
        home, whether they have handled a dog of your dog&apos;s size and energy, how they deal with other
        dogs on the sidewalk, and what they would do if your dog stopped eating. A good dog sitter asks you
        questions too: about recall, about pulling on the leash, about the one thing your dog is afraid of.
        In an apartment building, show them the elevator, the trash room and the quickest way outside, and
        tell the front desk or a neighbor that someone will be coming in.
      </p>
      {/* 15/12/2026 (GUS) : « cat sitting » (14e place), « overnight pet sitter seattle » (16e) et « pet
          visits seattle » (10e) arrivent sur cet article, 0 clic : le chat n'avait qu'un paragraphe et la
          nuit une ligne. Une partie chacun, sans chiffre d'activité, sans tarif ni avis. */}
      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">Cat sitting in Seattle: visits at your home</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Cat sitting usually means visits rather than a stay: the cat sitter comes to your home once or
        twice a day, and your cat never has to leave its territory. A good visit covers more than the bowl:
      </p>
      <ul className="mt-4 space-y-2 text-ink-muted">
        {[
          "Food and fresh water, at the times your cat is used to.",
          "The litter box, scooped at every visit. It is also the first place where a health problem shows.",
          "A real look at your cat: is it eating, drinking, moving normally?",
          "Company: a play session for a lively cat, or just sitting quietly in the same room for a shy one.",
          "A short message or a photo after each visit, so you know it happened.",
        ].map((item) => (
          <li key={item} className="flex gap-3 leading-relaxed">
            <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-owner" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Tell the cat sitter where your cat hides when strangers come in, so they do not spend the visit
        worrying, and which windows and doors stay shut. If your cat takes medication, show how you give it
        at the meet-and-greet instead of explaining it by message.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">Overnight pet sitter or pet visits: which one do you need?</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        An overnight pet sitter sleeps at your place. Pet visits are short stops during the day. The right
        choice depends on how your pet handles an empty home, not on how long you are away:
      </p>
      <ul className="mt-4 space-y-2 text-ink-muted">
        {[
          "Choose an overnight pet sitter if your dog barks or paces when it is alone at night, if you have a puppy or an older pet, or if medication has to be given late and early.",
          "Choose pet visits if your cat or calm adult dog already spends the workday alone without trouble.",
          "Mix both on a longer trip: overnight stays for the dog, with the cat fed and checked during the same visits.",
        ].map((item) => (
          <li key={item} className="flex gap-3 leading-relaxed">
            <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-owner" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 leading-relaxed text-ink-muted">
        For an overnight stay, agree on the details in writing before you leave: what time the sitter
        arrives in the evening and goes in the morning, where they sleep, whether your pet is allowed on the
        bed, and how long your dog may be left alone during the day.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">Plan for the rain</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        From fall to spring, a lot of Seattle walks happen in drizzle. It sounds like a detail, but it is
        often what separates a relaxed stay from a muddy one. Leave a towel and a spot by the door for
        wet paws and coats. Show your sitter where the raincoat and the spare leash live. Say what your
        dog does when it pours: some refuse to go out, some need the full walk anyway. And agree on a
        plan B for storm days, such as a shorter walk plus a puzzle feeder or a game of fetch in the hallway.
      </p>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Darkness matters too. In winter it gets dark early, so a reflective collar or a small light on the
        leash makes evening walks safer for your dog and your sitter.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">Questions to ask at the meet-and-greet</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Always meet a new sitter before the first booking, ideally at your home with your pet there.
        Watch how they say hello to your dog or let your cat come to them. Then ask:
      </p>
      <ul className="mt-4 space-y-2 text-ink-muted">
        {[
          "Have you looked after a dog or cat like mine before (size, age, energy, medication)?",
          "How many visits or walks a day do you plan, and how long is each one?",
          "Will you send photos or messages during the stay?",
          "What do you do if my pet stops eating, gets sick or gets out?",
          "Where will you walk my dog, and will it always be on leash?",
          "Who keeps the keys, and how do you give them back?",
        ].map((item) => (
          <li key={item} className="flex gap-3 leading-relaxed">
            <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-owner" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Clear, specific answers are a good sign. A sitter who asks you questions back about your pet is
        usually a better sign still.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">Leash rules, off-leash areas and licensing</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Seattle has official off-leash areas in several parks, such as Magnuson Park, Golden Gardens,
        Genesee Park and Woodland Park. Outside those areas, dogs in city parks are expected to stay on
        leash. Tell your sitter clearly whether your dog may go to an off-leash area; a dog with
        unreliable recall should stay on leash with someone it does not know well yet.
      </p>
      <p className="mt-4 leading-relaxed text-ink-muted">
        The city also asks owners to license dogs and cats. The exact rules and fees are set by the city,
        so check the Seattle Animal Shelter&apos;s official pet license page rather than relying on a blog.
        Keep the tag on the collar while you are away: it is one more way to bring a lost pet home.
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">What to leave for your sitter</h2>
      <ul className="mt-4 space-y-2 text-ink-muted">
        {[
          "Food, treats and the exact portions, written down.",
          "Medication with the dose and the time, if any.",
          "Your vet's name and phone number, and the nearest emergency vet.",
          "Your phone number and a backup contact who lives nearby.",
          "House notes: Wi-Fi, heating, which doors stay closed, where the cat hides.",
          "Leash, harness, waste bags, towel and the rain gear.",
        ].map((item) => (
          <li key={item} className="flex gap-3 leading-relaxed">
            <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-owner" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 leading-relaxed text-ink-muted">
        Going away and leaving a cat at home? Our guide{" "}
        <Link href="/blog/what-is-cat-sitting" className="font-semibold text-owner underline">
          what cat sitting means and how it works
        </Link>{" "}
        covers visits, food and litter. For dogs, read{" "}
        <Link href="/blog/what-is-dog-sitting" className="font-semibold text-owner underline">
          how dog sitting works
        </Link>
        .
      </p>

      <h2 className="mt-12 font-display text-2xl font-extrabold text-ink">Finding a sitter on HoPetSit in Seattle</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">
        HoPetSit is just getting started in Seattle. The simplest way to find someone is to publish your
        request in the app: your dates, your pet and the kind of care you need. Sitters and dog walkers
        near you can then answer, you read their profiles, chat with them, meet them, and book and pay in
        the app once you have chosen. If nobody is available close to you yet, your request stays open and
        you lose nothing by posting it.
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

      <div className="mt-14 rounded-3xl bg-owner-light p-6 text-center md:p-8">
        <h2 className="font-display text-2xl font-extrabold text-ink">Need a sitter in Seattle?</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
          Publish your request in the app in a minute: dates, pet, type of care.
        </p>
        <Link href="/download" className="mt-5 inline-block rounded-full bg-owner px-7 py-3 text-sm font-bold text-white">
          Get the HoPetSit app
        </Link>
        <p className="mt-3 text-xs text-ink-soft">
          <Link href="/pet-sitting/seattle" className="underline">Pet sitting in Seattle</Link>
          {" · "}
          <Link href="/become-a-pet-sitter/seattle" className="underline">Become a pet sitter in Seattle</Link>
        </p>
      </div>
    </div>
  );
}
