import type { MetadataRoute } from "next";
import { RECRUIT_CITIES, recruitPaths, ownerPaths } from "../lib/recruit-cities";
import { fetchProviderSitemap } from "../lib/publicProvider607";

// 02/10 (607) — relu toutes les heures (pages /s des prestataires).
export const revalidate = 3600;

// v23.1.267 — SEO : sitemap des pages publiques (était absent). metadataBase
// est défini dans layout.tsx (https://hopetsit.com).
// v517 — hôte canonique = www (Vercel redirige hopetsit.com → www en 308).
// La propriété Search Console est https://www.hopetsit.com → les URLs du
// sitemap doivent être sur le MÊME hôte, sinon elles comptent « hors
// propriété » et l'indexation rame.
const BASE = "https://www.hopetsit.com";

const PUBLIC_PATHS = [
  "",
  "/how-it-works",
  "/pricing",
  "/pawmap",
  // 02/10 (607) — page publique PawPoints (priorité 0,5).
  "/pawpoints-guide",
  "/faq",
  "/contact",
  "/download",
  "/terms",
  "/privacy",
  "/refund",
  "/imprint",
  "/cgu",
  "/remboursement",
  // v531 — SEO : blog + pages villes (contenu statique indexable).
  "/blog",
  // 2026-W53 (Bob, décision hebdo) — angoisse des feux d'artifice, Dallas, Nouvel An.
  "/blog/dog-fireworks-anxiety-new-years-eve-dallas",
  // 2026-W52 (marketing hebdo, dimanche) — vétérinaire de garde fêtes Paris (propriétaires) + San
  // Francisco (propriétaires, rotation USA, semaine 52 mod 8 = 4).
  "/blog/veterinaire-de-garde-paris-fetes",
  "/blog/finding-a-pet-sitter-in-san-francisco",
  // 2026-W52 (Bob, décision hebdo) — comparatif pension canine vs pet sitter à domicile, Paris.
  "/blog/pension-canine-ou-pet-sitter-paris",
  // 2026-W51 (marketing hebdo) — recrutement Paris 19e + Los Angeles (rotation USA, semaine 51 mod 8 = 3).
  "/blog/devenir-pet-sitter-paris-19e",
  "/blog/dog-walker-jobs-los-angeles",
  // 2026-W50 (marketing hebdo) — Paris hiver (propriétaires) + New York (premier chiot, propriétaires).
  "/blog/promener-son-chien-en-hiver-a-paris",
  "/blog/first-puppy-nyc-apartment",
  // 2026-W49 (marketing hebdo) — recrutement Paris 17e + Seattle (rotation USA du 29/11/2026).
  "/blog/devenir-pet-sitter-paris-17e",
  "/blog/become-a-pet-sitter-in-seattle",
  // 30/11/2026 (GUS) — Seattle (semaine 49, priorité USA).
  "/blog/finding-a-pet-sitter-in-seattle",
  // 2026-W48 (marketing hebdo) — rotation des 4 pôles : Paris (transports) + New York (licence de chien).
  "/blog/chien-transports-paris",
  "/blog/dog-license-nyc",
  // 2026-W47 (marketing hebdo) — rotation des 4 pôles : Paris (ski) + New York (été).
  "/blog/partir-au-ski-avec-ou-sans-son-chien",
  "/blog/summer-in-nyc-with-a-dog",
  // 2026-W46 (marketing hebdo) — rotation des 4 pôles : Paris (jardins) + New York (hiver).
  "/blog/jardins-parisiens-ouverts-aux-chiens",
  "/blog/nyc-winter-dog-walks",
  // 08/11 (GUS, ordre de Daniel) — 5e pôle : Pays-Bas (en anglais).
  "/blog/cat-sitting-amsterdam-holidays",
  // 2026-W45 (marketing hebdo) — rotation des 4 pôles : Paris + New York (propriétaires, chats d'appartement).
  "/blog/chat-dappartement-paris",
  "/blog/cat-sitting-nyc-apartment",
  // 2026-W44 (marketing hebdo) — rotation des 4 pôles : Paris + New York (propriétaires).
  "/blog/premier-chiot-a-paris",
  "/blog/dog-runs-in-nyc",
  // 31/10 (GUS) — consigne Daniel : 4 pôles (Paris, New York, Séoul, Tokyo), un article par ville.
  "/blog/faire-garder-son-animal-pendant-les-fetes-a-paris",
  "/blog/pet-sitting-new-york-holidays",
  "/blog/seoul-pet-sitter-guide",
  "/blog/tokyo-pet-sitter-guide",
  // 04/11 (GUS) — articles ko + ja de la semaine.
  "/blog/seoul-cat-sitter-guide",
  "/blog/tokyo-new-year-pet-care",
  // 16/12 (GUS) — articles ko + ja de la semaine.
  "/blog/seoul-lunar-new-year-pet-care",
  "/blog/tokyo-holiday-night-vet-guide",
  // 30/12 (GUS) — articles ko + ja de la semaine.
  "/blog/seoul-dog-boarding-first-night",
  "/blog/tokyo-pet-sitter-cost",
  // 23/12 (GUS) — articles ko + ja de la semaine.
  "/blog/seoul-pet-sitter-first-meeting",
  "/blog/tokyo-pet-sitter-first-meeting",
  // 09/12 (GUS) — articles ko + ja de la semaine.
  "/blog/seoul-winter-dog-walk",
  "/blog/tokyo-dog-private-sitter",
  // 02/12 (GUS) — articles ko + ja de la semaine.
  "/blog/seoul-dog-daycare-guide",
  "/blog/tokyo-moving-day-pet-care",
  // 25/11 (GUS) — articles ko + ja de la semaine.
  "/blog/seoul-dog-hotel-checklist",
  "/blog/tokyo-long-trip-pet-care",
  // 18/11 (GUS) — articles ko + ja de la semaine.
  "/blog/seoul-dog-boarding-cost",
  "/blog/tokyo-cat-home-visit-sitter",
  // 11/11 (GUS) — articles ko + ja de la semaine.
  "/blog/seoul-dog-boarding-guide",
  "/blog/tokyo-dog-walking-guide",
  // 31/10 (GUS, décision BOB : Paris 27/40 arrondissements indexés) — 5 boroughs de New York.
  "/pet-sitting-new-york/manhattan",
  "/pet-sitting-new-york/brooklyn",
  "/pet-sitting-new-york/queens",
  "/pet-sitting-new-york/the-bronx",
  "/pet-sitting-new-york/staten-island",
  // 2026-W43 — marketing hebdo : recrutement Paris 2e + Miami (recrutement).
  "/blog/devenir-pet-sitter-paris-2e",
  "/blog/become-a-pet-sitter-in-miami",
  // 2026-W42 — marketing hebdo : Paris (voyager ou faire garder) + Houston (propriétaires).
  "/blog/voyager-avec-son-animal-ou-le-faire-garder",
  "/blog/finding-a-pet-sitter-in-houston",
  // 16/10 (SAM) — saisonnier Toussaint 2026 Paris (propriétaires).
  "/blog/garde-animaux-toussaint-paris",
  // 28/10 (GUS) — guide propriétaire « dog sitter Paris » (demande FR 114 affichages / 0 clic).
  "/blog/dog-sitter-paris",
  // 14/10 (GUS) — guide propriétaire « dog sitting » (demande USA 931 affichages / 0 clic).
  "/blog/what-is-dog-sitting",
  // 21/10 (GUS) — guide propriétaire « cat sitting » (demande USA 717 affichages / 0 clic).
  "/blog/what-is-cat-sitting",
  // 2026-W41 — recrutement Paris 18e + Los Angeles (routine marketing hebdo).
  "/blog/devenir-pet-sitter-paris-18e",
  "/blog/become-a-pet-sitter-in-los-angeles",
  // 05/10 (GUS) — recrutement New York.
  "/blog/dog-walker-jobs-nyc",
  "/blog/pet-sitting-jobs-new-york",
  // 06/10 (GUS) — recrutement Düsseldorf / Köln / Essen.
  "/blog/haustiersitter-jobs-duesseldorf",
  // 2026-W40 — choisir un pet sitter à Paris (propriétaires) + coût d'un pet
  // sitter à Dallas (sujets_us.md #1, liens vers les pages Dallas inconnues
  // de Google).
  "/blog/choisir-un-pet-sitter-de-confiance-a-paris",
  "/blog/how-much-does-a-pet-sitter-cost-in-dallas",
  // 2026-W39 — recrutement Paris 15e + San Francisco.
  "/blog/devenir-pet-sitter-paris-15e",
  "/blog/become-a-pet-sitter-in-san-francisco",
  // 2026-W38 — garde de week-end à Paris (propriétaires) + Austin (owners).
  "/blog/faire-garder-son-chien-le-week-end-a-paris",
  "/blog/finding-a-pet-sitter-in-austin",
  "/blog/chien-seul-toute-la-journee-paris",
  "/blog/combien-coute-un-pet-sitter",
  "/blog/faire-garder-son-chien-pendant-les-vacances",
  "/blog/how-much-does-a-dog-walker-cost",
  // 2026-W37 — recrutement Paris 11e + Chicago.
  "/blog/devenir-pet-sitter-paris-11e",
  "/blog/become-a-pet-sitter-in-chicago",
  // v535 — 6 articles SEO Paris + USA.
  "/blog/promener-son-chien-a-paris",
  "/blog/tarif-promeneur-de-chien-paris",
  "/blog/faire-garder-son-chat-a-paris",
  "/blog/how-to-become-a-dog-walker",
  "/blog/dog-boarding-vs-pet-sitting",
  "/blog/leaving-cat-alone-vacation",
  // 29/09 (SAM) : /petsitter/paris et /petsitter/dallas restent en ligne mais
  // pointent (canonical) vers /garde-animaux/paris et /pet-sitting/dallas —
  // même contenu, une seule adresse pour Google, donc hors du plan du site.
  "/devenir-petsitter/paris",
  // 26/10 (Bob, semaine 44) — hub national : « devenir pet sitter » (sans
  // ville) est la requête la plus vue de la semaine (46 impressions/28 j) et
  // n'avait aucune page dédiée (404). Relie Paris + les 17 grandes villes
  // françaises déjà en ligne.
  "/devenir-petsitter",
  // 02/11 (Bob, semaine 45) — même hub, côté anglais : « become a pet sitter »
  // (sans ville) 404ait alors que 113 pages EN/USA sont déjà indexées.
  "/become-a-pet-sitter",
  // 09/11 (Bob, semaine 46) — même hub, côté allemand et espagnol (priorité
  // n° 2 de Daniel, 20/09 : Allemagne/Autriche/Suisse et Espagne, villes déjà
  // en ligne, seulement à relier et faire indexer).
  "/tiersitter-werden",
  "/ser-cuidador-de-mascotas",
  // 16/11/2026 (Bob, semaine 47) — même hub, côté italien (priorité n° 3 de
  // Daniel, 20/09 : Italie, 12 villes déjà en ligne, seulement à relier).
  "/diventare-pet-sitter",
  "/custodia-animali",
  // v575 — page d'atterrissage de la pub Meta « Paris · Propriétaires » et hub
  // vers les 20 arrondissements (src/app/garde-animaux/paris/page.tsx).
  // Elle n'est pas produite par ownerPaths() : son slug n'est pas dans
  // recruit-cities (qui ne contient que paris-1…paris-20).
  "/garde-animaux/paris",
  // 07/12/2026 (Bob, semaine 50) — même hub national que /become-a-pet-sitter
  // (semaine 45) mais côté propriétaire : « pet sitting » (sans ville) est la
  // requête la plus vue du rapport (1 806 affichages/28 j) et n'avait aucune
  // page dédiée. Relie New York, Seattle, Dallas et les 60+ pages EN déjà en ligne.
  "/pet-sitting",
  // 14/12/2026 (Bob, semaine 51) — même hub national que /pet-sitting
  // (semaine 50) mais côté français : /garde-animaux/<ville> est un réseau
  // de pages déjà en ligne (42/42 pages clés Paris + USA indexées,
  // kpi-2026-W50.md), mais /garde-animaux (sans ville) n'avait aucune page
  // dédiée — seul `[city]` existe (dynamicParams=false). Relie Paris et les
  // grandes villes françaises déjà en ligne.
  "/garde-animaux",
  "/petsitter/madrid",
  "/villes",
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // 26/09/2026 (SAM) — plus de « date du jour » sur les 654 URL à chaque mise
  // en ligne : Google finit par ignorer un lastmod qui change sans que la page
  // change. On ne date que les pages dont on connaît la vraie dernière
  // modification (pages propriétaires Paris : cartes de gardiens le 26/09).
  const PAGES_DATEES: Array<[RegExp, Date]> = [
    // 31/12/2026 (GUS) — vraies dates de dernière modification du texte (journal git) ; la première ligne qui correspond gagne.
    [/^\/garde-animaux\/(versailles|boulogne-billancourt)$/, new Date("2027-01-01T12:00:00Z")],
    [/^\/blog\/(dog-sitter-paris|tarif-promeneur-de-chien-paris)$/, new Date("2027-01-01T12:00:00Z")],
    [/^\/garde-animaux\/(levallois-perret|courbevoie)$/, new Date("2026-12-31T12:00:00Z")],
    [/^\/garde-animaux\/(colombes|massy)$/, new Date("2026-12-29T12:00:00Z")],
    [/^\/garde-animaux\/(paris-16|paris-17|neuilly-sur-seine)$/, new Date("2026-12-27T12:00:00Z")],
    [/^\/pet-sitting\/san-francisco$/, new Date("2026-12-26T12:00:00Z")],
    [/^\/pet-sitting\/dallas$/, new Date("2026-12-10T12:00:00Z")],
    [/^\/pet-sitting\/seattle$/, new Date("2026-12-08T12:00:00Z")],
    [/^\/garde-animaux\//, new Date("2026-09-26T12:00:00Z")],
  ];
  const dateDe = (path: string) => PAGES_DATEES.find(([rx]) => rx.test(path))?.[1];
  // v547 — pages « devenir pet sitter à <ville> » (FR/EN/PL/KO) générées
  // depuis lib/recruit-cities.ts : une ligne de données = une URL indexable.
  // v560 — + pages « trouver un pet sitter à <ville> » (côté propriétaire).
  const all = [...PUBLIC_PATHS, ...recruitPaths(), ...ownerPaths()];
  // v562 — focus Paris + USA (Daniel, 13/09) : priorité haute aux pages FR et
  // aux villes américaines, basse aux autres langues (qui restent indexables).
  const US = new Set(RECRUIT_CITIES.filter((c) => c.lang === "en" && /USA/.test(c.region)).map((c) => c.slug));
  const prio = (path: string): number => {
    if (path === "") return 1;
    if (path === "/pawpoints-guide") return 0.5;
    if (path.startsWith("/blog") || path === "/villes" || path === "/download" || path === "/pawmap") return 0.8;
    // 26/10 (Bob, semaine 44) — hub national : priorité légèrement au-dessus
    // des pages ville, juste sous l'accueil.
    if (
      path === "/devenir-petsitter" ||
      path === "/become-a-pet-sitter" ||
      path === "/tiersitter-werden" ||
      path === "/ser-cuidador-de-mascotas" ||
      path === "/diventare-pet-sitter" ||
      path === "/custodia-animali" ||
      // 07/12/2026 (Bob, semaine 50) — même traitement, hub propriétaire EN.
      path === "/pet-sitting" ||
      // 14/12/2026 (Bob, semaine 51) — même traitement, hub propriétaire FR.
      path === "/garde-animaux"
    ) return 0.9;
    if (path.startsWith("/devenir-petsitter/") || path.startsWith("/garde-animaux/")) return 0.8;
    const m = path.match(/^\/(become-a-pet-sitter|pet-sitting)\/([^/]+)$/);
    if (m) return US.has(m[2]) ? 0.8 : 0.4;
    return path.split("/").length > 2 ? 0.3 : 0.6;
  };
  const pages: MetadataRoute.Sitemap = all.map((path) => ({
    url: `${BASE}${path}`,
    ...(dateDe(path) ? { lastModified: dateDe(path) } : {}),
    changeFrequency: path === "" || path.startsWith("/blog") ? "weekly" : "monthly",
    priority: prio(path),
  }));
  // 02/10 (607, BOB) — pages personnelles /s/<slug> : SEULEMENT les
  // prestataires de France et des États-Unis (règle SEO du 20/09 : budget
  // d'exploration). Les autres /s restent indexables et liées depuis la carte,
  // hors sitemap. Le pays vient du serveur (champ `country`, ISO) : sans lui,
  // aucune page /s n'est ajoutée (jamais de devinette).
  const providers = await fetchProviderSitemap();
  for (const p of providers) {
    const c = String(p.country || "").toUpperCase();
    if (c !== "FR" && c !== "US") continue;
    const d = p.updatedAt ? new Date(p.updatedAt) : null;
    pages.push({ url: `${BASE}/s/${p.slug}`, ...(d && !Number.isNaN(d.getTime()) ? { lastModified: d } : {}), changeFrequency: "weekly", priority: 0.6 });
  }
  return pages;
}
