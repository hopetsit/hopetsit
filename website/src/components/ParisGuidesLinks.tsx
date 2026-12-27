import Link from "@/components/SiteLink";

// 06/10/2026 (GUS) — maillage des guides Paris côté PROPRIÉTAIRES.
// Search Console (inspection du 06/10) : 4 des 7 guides Paris n'étaient pas
// indexés (« détectée, non indexée » : chat, promenade ; « Google ne reconnaît
// pas cette URL » : chien seul, tarif promeneur) alors que les guides indexés
// (choisir un sitter, week-end, vacances, combien coûte) ne pointaient presque
// pas vers eux. Ce bloc relie les 7 guides entre eux depuis chaque article.
// Ne pas y ajouter de nouvelle page : uniquement des articles déjà en ligne.
const GUIDES = [
  // 2026-W52 (marketing hebdo, dimanche) — vétérinaire de garde pendant les fêtes à Paris.
  { href: "/blog/veterinaire-de-garde-paris-fetes", t: "Vétérinaire de garde à Paris pendant les fêtes : qui appeler" },
  // 2026-W52 (Bob) — pension canine ou pet sitter à domicile, comparatif Paris.
  { href: "/blog/pension-canine-ou-pet-sitter-paris", t: "Pension canine ou pet sitter à domicile à Paris : comment choisir ?" },
  // 2026-W50 (marketing hebdo) — promener son chien en hiver à Paris.
  { href: "/blog/promener-son-chien-en-hiver-a-paris", t: "Promener son chien en hiver à Paris : nuit qui tombe tôt, froid et sel" },
  // 2026-W48 (marketing hebdo) — chien et transports à Paris.
  { href: "/blog/chien-transports-paris", t: "Chien et transports à Paris : métro, bus, taxi, ce qu'il faut savoir" },
  // 2026-W47 (marketing hebdo) — partir au ski avec ou sans son chien.
  { href: "/blog/partir-au-ski-avec-ou-sans-son-chien", t: "Partir au ski avec ou sans son chien : organiser la garde depuis Paris" },
  // 2026-W46 (marketing hebdo) — jardins parisiens ouverts aux chiens.
  { href: "/blog/jardins-parisiens-ouverts-aux-chiens", t: "Les jardins parisiens ouverts aux chiens : règles et bonnes pratiques" },
  // 2026-W45 (marketing hebdo) — chat d'appartement à Paris (visite ou garde ailleurs).
  { href: "/blog/chat-dappartement-paris", t: "Chat d'appartement à Paris : visite ou garde ailleurs ?" },
  // 2026-W44 (marketing hebdo) — premier chiot à Paris (propreté, premières sorties).
  { href: "/blog/premier-chiot-a-paris", t: "Premier chiot à Paris : propreté et premières sorties" },
  // 31/10 (GUS) — garde pendant les fêtes de fin d'année.
  { href: "/blog/faire-garder-son-animal-pendant-les-fetes-a-paris", t: "Faire garder son animal pendant les fêtes à Paris" },
  // 28/10 (GUS) — guide « dog sitter à Paris » (demande Search Console FR).
  { href: "/blog/dog-sitter-paris", t: "Dogsitter à Paris : prix et comment trouver un dog sitter" },
  // 16/10 (SAM) — saisonnier Toussaint 2026 (17/10 → 2/11), relié aux guides existants.
  { href: "/blog/garde-animaux-toussaint-paris", t: "Garde de chien et de chat pendant les vacances de la Toussaint à Paris" },
  { href: "/blog/faire-garder-son-chat-a-paris", t: "Garde de chat à Paris : cat sitter à domicile et prix" },
  { href: "/blog/promener-son-chien-a-paris", t: "Promener son chien à Paris : parcs, bois et bons plans" },
  { href: "/blog/chien-seul-toute-la-journee-paris", t: "Chien seul toute la journée à Paris : la promenade de midi" },
  { href: "/blog/tarif-promeneur-de-chien-paris", t: "Tarif d'un promeneur de chien à Paris : 30 min, 1 h, 2 h" },
  { href: "/blog/choisir-un-pet-sitter-de-confiance-a-paris", t: "Comment choisir un pet sitter de confiance à Paris" },
  { href: "/blog/faire-garder-son-chien-le-week-end-a-paris", t: "Faire garder son chien le week-end à Paris" },
  { href: "/blog/faire-garder-son-chien-pendant-les-vacances", t: "Faire garder son chien pendant les vacances" },
  { href: "/blog/combien-coute-un-pet-sitter", t: "Combien coûte un pet sitter ? Tarifs garde chien et chat" },
  { href: "/blog/voyager-avec-son-animal-ou-le-faire-garder", t: "Voyager avec son animal ou le faire garder à Paris ?" },
];

export default function ParisGuidesLinks({ current }: { current: string }) {
  const items = GUIDES.filter((g) => g.href !== current);
  return (
    <section className="mt-14">
      <h2 className="font-display text-2xl font-extrabold text-ink">
        À lire aussi : nos guides pour les propriétaires à Paris
      </h2>
      <ul className="mt-5 grid gap-3 md:grid-cols-2">
        {items.map((g) => (
          <li key={g.href}>
            <Link
              href={g.href}
              className="flex min-h-[44px] items-center rounded-3xl bg-white px-4 py-3 text-sm font-semibold leading-snug text-ink shadow-card transition hover:text-owner-dark"
            >
              {g.t}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
