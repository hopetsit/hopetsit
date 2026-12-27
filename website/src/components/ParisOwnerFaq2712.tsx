import { cityMedian } from "@/lib/recruit-cities";
import { ownerPays0512 } from "@/lib/providerRates";

// 27/12/2026 (GUS) — zones de la pub propriétaires de Paris (16e, 17e et Neuilly). Search Console 28 j :
// /garde-animaux/paris-16 = 128 affichages, 1 clic, 52e place (« pet sitter paris 16 » 27e,
// « dog sitter paris 16 » 26e, « garderie chien paris 16 » 37e) ; paris-17 = 42 affichages, 0 clic ;
// Neuilly = 52, 0 clic (« garde de chat neuilly » 22e). Les FAQ de ces pages ne parlaient que de
// vétérinaires et de boutiques : aucune réponse à « qui garde mon chien / mon chat ici, et à quel prix ».
// On répond DANS la rubrique « Questions fréquentes » qui existe déjà : aucun bloc ni page en plus.
// Faits durables seulement ; le seul chiffre est la médiane réelle de Paris (HPS_MEDIANS), frais compris.
type Faq = { q: string; a: string };

const euros = (raw?: string): string => {
  const v = parseFloat((raw ?? "").replace(/[^0-9.,]/g, "").replace(",", "."));
  if (!Number.isFinite(v) || v <= 0) return "";
  const x = ownerPays0512(v, false);
  return `${Number.isInteger(x) ? x : x.toFixed(2).replace(".", ",")} €`;
};

/** « À Paris, le prix médian est de … » : vide si la médiane n'est pas connue. */
function prixParis(): string {
  const m = cityMedian({ lang: "fr", slug: "paris" });
  const day = euros(m?.day);
  const walk = euros(m?.walk);
  if (!m || !day || !walk) return "";
  return ` À l'échelle de tout Paris, le prix médian affiché est de ${day} par jour de garde et de ${walk} la promenade, frais compris (profils publics HoPetSit au ${m.asOf}).`;
}

const FAQ: Record<string, () => Faq[]> = {
  "paris-16": () => [
    {
      q: "Comment trouver un pet sitter ou un dog sitter à Paris 16e ?",
      a: "Publie ta demande avec tes dates : les gardiens d'Auteuil, de Passy, de La Muette, de Chaillot ou de la Porte Dauphine, et ceux des quartiers voisins, peuvent te répondre avec leur prix. Tu lis leur profil, tu discutes par chat, et tu peux proposer une rencontre gratuite avant de réserver.",
    },
    {
      q: "Garderie, pension ou garde à domicile pour un chien du 16e ?",
      a: "La garderie et la pension accueillent ton chien ailleurs, avec d'autres animaux. Avec un pet sitter, il reste dans ton appartement et garde ses sorties habituelles, par exemple vers le bois de Boulogne pour qui habite côté Auteuil ou Porte Dauphine (en laisse, sauf là où les panneaux disent autre chose). Pour une longue journée de travail, une visite avec promenade à midi suffit souvent.",
    },
    {
      q: "Qui peut garder mon chat dans le 16e pendant les vacances ?",
      a: "Un cat sitter qui passe chez toi une ou deux fois par jour : repas, eau fraîche, litière, jeu, et des nouvelles après chaque visite. Pense à préciser le digicode, l'étage et la façon de remettre les clés : dans un immeuble avec gardien ou interphone, c'est ce qui fait perdre du temps le premier jour.",
    },
    {
      q: "Combien coûte un pet sitter à Paris 16e ?",
      a: `Chaque gardien fixe son prix, et tu vois le total avant de réserver.${prixParis()}`,
    },
  ],
  "paris-17": () => [
    {
      q: "Où trouver un pet sitter à Paris 17e, des Ternes aux Épinettes ?",
      a: "Sur HoPetSit, tu décris ton animal et tes dates, et ce sont les gardiens proches qui viennent vers toi avec leur prix : Ternes, Plaine-Monceau, Batignolles, Épinettes, mais aussi Levallois, Clichy ou le 18e juste à côté. Tu compares, tu échanges par messages, puis tu choisis.",
    },
    {
      q: "Mon chien reste seul la journée dans le 17e : quelle solution ?",
      a: "Une promenade ou une visite en milieu de journée coupe l'attente en deux, avec un promeneur qui habite le quartier. Pour un chiot, demande plutôt deux passages courts. Tu peux suivre la balade en direct sur la carte, du départ au retour.",
    },
    {
      q: "Garde de chat aux Batignolles ou aux Ternes : comment ça se passe ?",
      a: "Le gardien vient chez toi, ton chat ne bouge pas. Avant de partir, laisse la nourriture et la litière en évidence, note le nom de ton vétérinaire et montre les cachettes préférées de ton chat pendant la rencontre : elle est gratuite et se fait avant la réservation.",
    },
    {
      q: "Quel est le prix d'une garde dans le 17e ?",
      a: `Il n'y a pas de tarif imposé par arrondissement : le gardien annonce le sien et le total s'affiche avant le paiement.${prixParis()}`,
    },
  ],
  "neuilly-sur-seine": () => [
    {
      q: "Garde de chat à Neuilly-sur-Seine : visites ou nuits sur place ?",
      a: "Pour quelques jours, une ou deux visites par jour suffisent à la plupart des chats adultes. Pour une absence plus longue, un chaton ou un chat sous traitement, demande un gardien qui peut dormir chez toi. Précise-le dans ta demande : les réponses et les prix ne seront pas les mêmes.",
    },
    {
      q: "Un petsitter de Paris peut-il venir à Neuilly ?",
      a: "Oui, s'il l'accepte : le 16e et le 17e touchent Neuilly, et la ligne 1 dessert Les Sablons et Pont de Neuilly. Indique ton quartier (Sablons, Saint-James, Bagatelle, île de la Jatte) pour que chacun sache s'il peut passer facilement.",
    },
  ],
};

/** Questions de propriétaires propres à la zone, à placer en tête de la FAQ existante. */
export const ownerFaq2712 = (slug: string): Faq[] => FAQ[slug]?.() ?? [];
