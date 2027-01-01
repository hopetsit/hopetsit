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
  // 29/12/2026 (GUS) — Colombes et Massy, Search Console 28 j : « garde chat colombes » 73 affichages (14e place),
  // « pet sitter colombes » 70 (12e), « garde de chien colombes » 61 (13e), « promeneur de chien colombes » 46 (20e) ;
  // mêmes recherches à Massy (87, 85, 70, 45 affichages, 13e à 19e place) ; 0 clic sur ces mots. Choisies parce que
  // de vrais gardiens sont inscrits autour. Lieux vérifiés, aucune règle « chiens » affirmée faute de source.
  colombes: () => [
    {
      q: "Où trouver un promeneur de chien à Colombes ?",
      a: `Publie une demande de promenade avec tes jours et ton heure : les promeneurs de Colombes et des communes voisines (Asnières, Bois-Colombes, La Garenne-Colombes, Courbevoie, Nanterre) peuvent te répondre avec leur prix. Une sortie le midi suffit souvent quand tu travailles toute la journée, et tu suis la balade en direct sur la carte.${prixParis()}`,
    },
    {
      q: "Qui peut garder mon chat à Colombes pendant mes vacances ?",
      a: "Un cat sitter qui passe chez toi une ou deux fois par jour : repas, eau fraîche, litière, jeu, puis des nouvelles après chaque visite. Ton chat reste dans son appartement ou sa maison. Indique ton quartier (centre, Petit-Colombes, Les Vallées, Fossés-Jean, Les Grèves) : un gardien qui habite à côté passe plus facilement deux fois dans la journée.",
    },
    {
      q: "Garde de chien à Colombes : chez moi ou en pension ?",
      a: "En pension, ton chien change de lieu et vit avec d'autres animaux. Avec un pet sitter, il reste chez toi, avec son panier et ses horaires. Dis dans ta demande s'il tire en laisse, s'il s'entend avec les autres chiens et où il aime marcher, par exemple vers les berges de Seine et le parc Pierre-Lagravère (lis les panneaux à l'entrée pour savoir où les chiens sont acceptés).",
    },
    {
      q: "Un pet sitter de Paris peut-il venir à Colombes ?",
      a: "Oui, s'il l'accepte : le train relie Colombes à Paris-Saint-Lazare. Donne le nom de ta gare la plus proche dans ta demande, pour que chacun sache tout de suite s'il peut venir. Tu peux ensuite proposer une rencontre gratuite avant de réserver.",
    },
  ],
  massy: () => [
    {
      q: "Comment trouver un pet sitter à Massy ?",
      a: "Décris ton animal et tes dates : les gardiens de Massy et des environs (Antony, Palaiseau, Verrières-le-Buisson, Igny, Chilly-Mazarin) peuvent te répondre avec leur prix. Tu lis leur profil, tu discutes par messages, et tu peux proposer une rencontre gratuite avant de réserver.",
    },
    {
      q: "Je pars en TGV ou en avion depuis Massy : qui garde mon chat ?",
      a: "Un gardien de chat qui vient chez toi pendant ton absence, une ou deux fois par jour. Prévois la remise des clés la veille plutôt que le matin du départ, et note l'heure de ton retour : si ton train ou ton vol a du retard, le gardien saura s'il doit passer une fois de plus.",
    },
    {
      q: "Garde de chien à Massy pendant une longue journée de travail ?",
      a: "Si tu pars tôt en RER et rentres tard, demande une visite avec promenade en milieu de journée, ou deux passages courts pour un chiot. Précise ton quartier (Atlantis, Vilmorin, Villaine, centre-ville) et l'endroit où ton chien a l'habitude de sortir. Pour un week-end, demande plutôt un gardien qui dort chez toi.",
    },
    {
      q: "Combien coûte un promeneur de chien à Massy ?",
      a: `Chaque promeneur fixe son prix, et tu vois le total avant de réserver.${prixParis()}`,
    },
  ],
  // 31/12/2026 (GUS) — Levallois-Perret et Courbevoie : zones de la pub propriétaires depuis le 30/12. Les 2 pages sont
  // indexées mais relues par Google début novembre, 0 affichage en France sur 28 j, et ne disaient rien de local.
  // Lieux, gares et communes voisines relevés sur Wikipédia ; aucune règle « chiens » affirmée faute de source.
  "levallois-perret": () => [
    {
      q: "Comment trouver un pet sitter à Levallois-Perret ?",
      a: "Publie ta demande avec tes dates et ton quartier (Front de Seine, Eiffel, Collange, côté Clichy ou côté Neuilly) : les gardiens de Levallois, de Neuilly, de Clichy et du 17e peuvent te répondre avec leur prix. Tu lis leur profil, tu discutes par messages, et tu peux proposer une rencontre gratuite avant de réserver.",
    },
    {
      q: "Mon chien reste seul la journée à Levallois : promenade ou garde ?",
      a: "Pour une journée de bureau, une promenade ou une visite à midi suffit souvent à un chien adulte ; pour un chiot, demande deux passages courts. Si tu pars plusieurs jours, demande plutôt un gardien qui dort chez toi. Précise si l'immeuble a un ascenseur, un digicode ou un concierge : c'est utile dès le premier passage.",
    },
    {
      q: "Qui peut garder mon chat à Levallois pendant mes vacances ?",
      a: "Un cat sitter qui passe chez toi une ou deux fois par jour : repas, eau fraîche, litière, jeu, puis des nouvelles après chaque visite. Ton chat garde son appartement et ses habitudes. Dis dans ta demande s'il se cache avec les inconnus, s'il prend un traitement et si le balcon doit rester fermé.",
    },
    {
      q: "Quel prix pour une garde de chien ou de chat à Levallois ?",
      a: `Chaque gardien fixe son prix, et tu vois le total avant de réserver. Un gardien de Paris peut aussi venir, s'il l'accepte : la ligne 3 du métro dessert Louise Michel, Anatole France et Pont de Levallois-Bécon.${prixParis()}`,
    },
  ],
  courbevoie: () => [
    {
      q: "Où trouver un pet sitter à Courbevoie, de Bécon à La Défense ?",
      a: "Décris ton animal, tes dates et ton quartier (Bécon, Cœur de Ville, Gambetta, Faubourg de l'Arche) : les gardiens de Courbevoie et des communes voisines (Asnières, Bois-Colombes, La Garenne-Colombes, Puteaux, Levallois) peuvent te répondre avec leur prix. Tu compares les profils et tu choisis.",
    },
    {
      q: "Je travaille tard à La Défense : qui sort mon chien ?",
      a: "Un promeneur du quartier peut passer le midi ou en fin d'après-midi, un jour précis ou toutes les semaines. Indique l'heure à laquelle ton chien sort d'habitude et comment entrer dans la résidence. Tu suis la balade en direct sur la carte, du départ au retour.",
    },
    {
      q: "Garde de chat à Courbevoie : combien de visites par jour ?",
      a: "Une visite par jour convient à beaucoup de chats adultes pour une courte absence ; deux sont plus prudentes pour un chaton, un chat âgé ou un chat qui mange de la pâtée. S'il prend un traitement, note l'heure et la dose, et montre le geste au gardien pendant la rencontre, gratuite, avant la réservation.",
    },
    {
      q: "Quel est le prix d'une garde de chien à Courbevoie ?",
      a: `Il n'y a pas de tarif imposé par ville : le gardien annonce le sien et le total s'affiche avant le paiement. Donne ta gare ou ton arrêt le plus proche (Courbevoie, Bécon-les-Bruyères, Esplanade de La Défense, Faubourg de l'Arche), pour que chacun sache s'il peut venir facilement.${prixParis()}`,
    },
  ],
  // 01/01/2027 (GUS) — Versailles et Boulogne-Billancourt, choisies par les affichages Google en France sur 28 j
  // (et non plus par la zone de pub) : Versailles 631 affichages, 1 clic, 19e place (« pet sitter versailles » 53,
  // « garde chat versailles » 48, « home sitting / home sitter versailles » 74, « dog sitter versailles » 34) ;
  // Boulogne 148, 1 clic (« garde chat boulogne » 43, « pet sitter boulogne » 38, « promeneur de chien boulogne » 23).
  // Quartiers, gares, stations et communes voisines : noms officiels ; aucune règle « chiens » affirmée faute de source.
  versailles: () => [
    {
      q: "Comment trouver un pet sitter ou un dog sitter à Versailles ?",
      a: "Publie ta demande avec tes dates et ton quartier (Notre-Dame, Saint-Louis, Montreuil, Chantiers, Porchefontaine, Clagny-Glatigny) : les gardiens de Versailles et des communes voisines (Le Chesnay-Rocquencourt, Viroflay, Saint-Cyr-l'École, Buc, Vélizy-Villacoublay) peuvent te répondre avec leur prix. Tu lis leur profil, tu discutes par messages, et tu peux proposer une rencontre gratuite avant de réserver.",
    },
    {
      q: "Home sitting à Versailles : un gardien peut-il rester chez moi ?",
      a: "Oui, si tu le demandes : écris dans ta demande que tu cherches un gardien qui dort chez toi pendant ton absence. Ton chien ou ton chat garde sa maison, son jardin et ses horaires. Note ce que tu attends en plus de l'animal (relever le courrier, ouvrir les volets) pour que chacun réponde en connaissant la mission, et profite de la rencontre gratuite pour montrer les lieux.",
    },
    {
      q: "Qui peut garder mon chat à Versailles pendant les vacances ?",
      a: "Un cat sitter qui passe chez toi une ou deux fois par jour : repas, eau fraîche, litière, jeu, puis des nouvelles après chaque visite. Dis dans ta demande si ton chat sort au jardin ou reste à l'intérieur, s'il prend un traitement, et comment remettre les clés : c'est ce qui fait gagner du temps le premier jour.",
    },
    {
      q: "Garde de chien à domicile à Versailles : quel prix ?",
      a: `Chaque gardien fixe son prix, et tu vois le total avant de réserver. Un gardien d'une autre commune peut aussi venir, s'il l'accepte : donne ta gare la plus proche (Versailles-Chantiers, Versailles-Rive-Droite, Versailles-Château-Rive-Gauche ou Montreuil).${prixParis()}`,
    },
  ],
  "boulogne-billancourt": () => [
    {
      q: "Où trouver un pet sitter à Boulogne-Billancourt ?",
      a: "Décris ton animal, tes dates et ton quartier (Parchamp, Silly-Gallieni, Centre-ville, Les Princes-Marmottan, Point du Jour, Rives de Seine) : les gardiens de Boulogne, du 16e, d'Issy-les-Moulineaux, de Saint-Cloud ou de Sèvres peuvent te répondre avec leur prix. Tu compares les profils, tu échanges par messages, et tu peux proposer une rencontre gratuite avant de réserver.",
    },
    {
      q: "Garde de chat à Boulogne : comment ça se passe ?",
      a: "Le cat sitter vient chez toi une ou deux fois par jour, ton chat ne bouge pas : repas, eau fraîche, litière, jeu, puis des nouvelles après chaque visite. Précise le digicode, l'étage et la remise des clés, et dis si le balcon ou les fenêtres doivent rester fermés.",
    },
    {
      q: "Je cherche un promeneur de chien à Boulogne : comment faire ?",
      a: "Publie une demande de promenade avec tes jours et ton heure : un promeneur du quartier peut passer le midi ou en fin de journée, une fois ou toutes les semaines. Dis où ton chien a l'habitude de marcher, par exemple vers le bois de Boulogne ou les bords de Seine (lis les panneaux à l'entrée pour savoir où les chiens sont acceptés et s'ils doivent rester en laisse). Tu suis la balade en direct sur la carte.",
    },
    {
      q: "Quel est le prix d'une garde de chien à Boulogne-Billancourt ?",
      a: `Il n'y a pas de tarif imposé par ville : le gardien annonce le sien et le total s'affiche avant le paiement. Un gardien de Paris peut aussi venir, s'il l'accepte : les lignes 9 et 10 du métro desservent Boulogne (Marcel Sembat, Billancourt, Pont de Sèvres, Boulogne Jean Jaurès, Boulogne Pont de Saint-Cloud).${prixParis()}`,
    },
  ],
};

/** Questions de propriétaires propres à la zone, à placer en tête de la FAQ existante. */
export const ownerFaq2712 = (slug: string): Faq[] => FAQ[slug]?.() ?? [];
