// 667 (PAM, 14/12/2026) — « Comprendre la PawMap » refaite : phrases courtes,
// une idée par ligne, 9 langues complètes (test/aide667_test.dart).
//
// Variables remplies par l'écran avec le VRAI libellé affiché sur la carte, pour
// qu'un bouton renommé ne rende jamais l'aide fausse :
//   {me} étiquette de mon rond · {report} bouton « Signaler » · {friends} pastille
//   « Amis » · {hidden} réglage « Masqué » · {all} « Tout afficher » · {custom}
//   « Personnaliser mes boutons » · {path} chemin du réglage dans le profil.
const Map<String, Map<String, String>> help667I18n =
    <String, Map<String, String>>{
  'fr': <String, String>{
    'h667_title':
        "La PawMap en un clin d'œil",
    'h667_sub':
        "Qui est là, qui est en balade, où aller : tout est sur la carte.",
    'h667_tip':
        "Appuie longtemps sur un bouton de la carte : il te dit à quoi il sert.",
    'h667_st1':
        "Touche une épingle : sa fiche s'ouvre.",
    'h667_st2':
        "Pars en Balade : tes amis te suivent en direct.",
    'h667_st3':
        "Un danger ? Signale-le : le quartier est prévenu.",
    'h667_s_see':
        "Les gens",
    'h667_s_live':
        "Le direct",
    'h667_s_act':
        "Les boutons",
    'h667_s_reports':
        "Les signalements",
    'h667_s_places':
        "Les lieux",
    'h667_s_plush':
        "Les peluches",
    'h667_s_ranks':
        "PawPoints et rangs",
    'h667_s_pro':
        "Ramène tes clients",
    'h667_s_subs':
        "Gratuit ou abonnement",
    'h667_see_lead':
        "Un rond, c'est une personne. Sa couleur dit son profil.",
    'h667_me_t':
        "Toi",
    'h667_me_b':
        "Ton rond porte « {me} », à la couleur de ton profil.",
    'h667_friend_t':
        "Un ami",
    'h667_friend_b':
        "Sa photo, un anneau rose et un petit cœur. Point vert : il est en ligne.",
    'h667_duo_t':
        "Plusieurs profils",
    'h667_duo_b':
        "Un rond, plusieurs couleurs. Touche-le : ses prix s'ouvrent.",
    'h667_group_t':
        "Un groupe",
    'h667_group_b':
        "Le nombre dit combien ils sont. Touche : la carte zoome.",
    'h667_avail_b':
        "Un point vert, en bas à gauche du rond.",
    'h667_crown_t':
        "La couronne",
    'h667_crown_b':
        "Membre Paw Premium.",
    'h667_boost_t':
        "Halo bleu et fusée",
    'h667_boost_b':
        "Profil mis en avant avec PawBoost.",
    'h667_follow_t':
        "Halo framboise",
    'h667_follow_b':
        "La personne a PawFollow, ou tu la suis en direct.",
    'h667_verif_b':
        "La coche bleue est sur sa fiche : HoPetSit a contrôlé sa pièce d'identité.",
    'h667_req_t':
        "Une demande",
    'h667_req_b':
        "Un propriétaire cherche quelqu'un près d'ici. Touche la bulle pour la lire.",
    'h667_freq_b':
        "Un badge rose à côté de son rond : touche-le pour répondre.",
    'h667_priv_b':
        "Les autres te voient à environ 1 km de chez toi. Jamais ton adresse.",
    'h667_wave_t':
        "Le chiot t'appelle",
    'h667_wave_b':
        "Un ami part en balade ? Des ondes blanches s'animent autour du chiot, dans le menu. Quand c'est toi qui es en direct, elles sont vertes. Les deux ? Tu vois les deux couleurs.",
    'h667_wave_me':
        "Tu es en direct : ondes vertes",
    'h667_wave_friend':
        "Un ami est en direct : ondes blanches",
    'h667_wave_tap':
        "Touche le chiot : tu vois qui est en direct et tu choisis. Sinon, la carte reste sur toi.",
    'h667_wave_set':
        "Ce signal se règle dans {path}.",
    'h667_walk_b':
        "Un appui : tes amis te suivent en direct, le chrono tourne. Touche encore pour voir qui te suit, ou pour arrêter.",
    'h667_quick_b':
        "Le même, en plus gros, en bas de la carte.",
    'h667_pill_t':
        "La pilule, en haut à gauche",
    'h667_pill_b':
        "Verte : tu es en direct. Elle dit depuis quand, et combien te suivent.",
    'h667_flive_t':
        "Un ami en direct",
    'h667_flive_b':
        "Il bouge en temps réel. Suis-le : son halo devient framboise.",
    'h667_lost_t':
        "Signal perdu",
    'h667_lost_b':
        "Son rond pâlit et reste au dernier endroit connu.",
    'h667_act_left':
        "À gauche",
    'h667_act_right':
        "À droite",
    'h667_act_top':
        "En haut",
    'h667_act_opt':
        "Dans les options",
    'h667_act_mine':
        "À ta façon",
    'h667_locate_b':
        "Recentre la carte sur toi.",
    'h667_zoom_b':
        "Plus près, plus loin. Deux doigts marchent aussi.",
    'h667_everyone_b':
        "Montre ou cache les membres. Tes amis en direct restent visibles.",
    'h667_walk_short':
        "Te met en direct pour tes amis.",
    'h667_requests_b':
        "Le nombre de propriétaires qui cherchent près de toi. Touche pour la liste.",
    'h667_help_b':
        "Il ouvre cette page.",
    'h667_search_b':
        "Tape un nom : la carte y va.",
    'h667_refresh_b':
        "Recharge tout ce qu'il y a autour.",
    'h667_options_b':
        "Choisis ce que tu veux voir : amis, gardiens, lieux, signalements…",
    'h667_friends_b':
        "Tes amis, et les demandes reçues.",
    'h667_subs_b':
        "Ce que tu as déjà, et ce que tu peux ajouter.",
    'h667_custom_b':
        "Garde tes boutons préférés, dans ton ordre.",
    'h667_bars_t':
        "Les languettes",
    'h667_bars_b':
        "Range une barre au bord de l'écran. Touche encore : elle revient.",
    'h667_fade_t':
        "Une carte bien dégagée",
    'h667_rep_lead':
        "Touche « {report} », place le point, envoie. Tes voisins le voient pendant 48 h.",
    'h667_rep_red':
        "Danger",
    'h667_rep_orange':
        "Attention",
    'h667_rep_blue':
        "Info",
    'h667_rep_all':
        "Tout le monde voit tous les signalements, abonné ou non.",
    'h667_rep_fresh':
        "Une lueur autour du rond : signalé il y a moins de 2 h.",
    'h667_rep_free_t':
        "Un danger ? C'est gratuit",
    'h667_rep_free_b':
        "Poison, piège, chien agressif, animal trouvé… Signale sans limite.",
    'h667_rep_lost_t':
        "Animal perdu",
    'h667_rep_lost_b':
        "Gratuit, une alerte à la fois. Plusieurs avec un abonnement.",
    'h667_rep_small_t':
        "Petits soucis",
    'h667_rep_small_b':
        "Crotte, travaux, point d'eau cassé : 1 par semaine. Sans limite avec un abonnement.",
    'h667_rep_sam_t':
        "Bon Samaritain",
    'h667_rep_sam_b':
        "3 voisins confirment ton danger ? 24 h de Premium offertes.",
    'h667_places_lead':
        "Une goutte, c'est un lieu. Sa couleur dit lequel.",
    'h667_spot_b':
        "Un coin sympa partagé par un membre : goutte noire et or. De près, son nom s'affiche.",
    'h667_gold_t':
        "PawSpot doré",
    'h667_gold_b':
        "Validé par la communauté.",
    'h667_pgroup_t':
        "Un nombre ?",
    'h667_pgroup_b':
        "Plusieurs lieux au même endroit. Touche : la carte zoome.",
    'h667_plush_b':
        "Pendant ta Balade, des peluches se cachent dans les parcs. À moins de 30 m, hop, elle est à toi. Regarde où tu marches !",
    'h667_p20':
        "chaque peluche, 2 par jour",
    'h667_p200':
        "la dorée, très rare, avec 24 h de PawBoost",
    'h667_p500':
        "les 5 peluches réunies",
    'h667_p7':
        "une peluche par jour, 7 jours de suite",
    'h667_month_b':
        "Chaque mois, les 5 peluches changent de tenue. Attrape-les toutes : +500 PawPoints et le badge du mois.",
    'h667_ranks_b':
        "Plus tu bouges, plus tu montes. Dépenser tes points ne te fait jamais redescendre.",
    'h667_earn_b':
        "Balade finie +15, peluche +20, PawSpot +10. Échange-les contre du PawBoost ou des jours d'abonnement.",
    'h667_pins_b':
        "Or, argent, bronze : le trio de tête du classement. Le dernier est unique : le tout 1er Ambassadeur.",
    'h667_x2_b':
        "Tous tes points comptent double.",
    'h667_money':
        "C'est pour le plaisir : les points ne valent pas d'argent.",
    'h667_pro_b':
        "Gardien ou promeneur ? Envoie ta page à tes voisins : hopetsit.com/s/camille. Ils voient tes tarifs et te réservent.",
    'h667_pioneer_b':
        "Personne d'autre à moins de 25 km ? Le badge est à toi.",
    'h667_free_b':
        "La carte, le direct entre amis, les dangers, tes 3 premiers PawSpots et la route vers tes amis.",
    'h667_pf_b':
        "Itinéraires vers tous les lieux, historique de tes balades, forfait Famille jusqu'à 5.",
    'h667_ps_b':
        "PawSpots sans limite, itinéraires, plusieurs alertes animal perdu.",
    'h667_pp_b':
        "PawFollow et PawSpot réunis, chat illimité, couronne et points doublés.",
    'h667_q1':
        "Je ne vois pas mon ami",
    'h667_a1':
        "Allume « {friends} » dans les options. Vérifie qu'il a accepté ta demande, et qu'il n'est pas en « {hidden} ».",
    'h667_q2':
        "Il n'y a personne sur la carte",
    'h667_a2':
        "Un filtre est peut-être allumé : touche « {all} », en haut de la carte.",
    'h667_q3':
        "Un bouton a disparu",
    'h667_a3':
        "Sa barre est peut-être rangée : touche la languette, au bord de l'écran. Sinon, ouvre « {custom} ».",
  },
  'en': <String, String>{
    'h667_title':
        "The PawMap at a glance",
    'h667_sub':
        "Who's around, who's out walking, where to go: it's all on the map.",
    'h667_tip':
        "Press and hold any map button: it tells you what it does.",
    'h667_st1':
        "Tap a pin: the profile opens.",
    'h667_st2':
        "Start a Walk: your friends follow you live.",
    'h667_st3':
        "Spot a danger? Report it: the neighborhood is warned.",
    'h667_s_see':
        "People",
    'h667_s_live':
        "Going live",
    'h667_s_act':
        "The buttons",
    'h667_s_reports':
        "Reports",
    'h667_s_places':
        "Places",
    'h667_s_plush':
        "Plushies",
    'h667_s_ranks':
        "PawPoints and ranks",
    'h667_s_pro':
        "Bring your clients",
    'h667_s_subs':
        "Free or subscription",
    'h667_see_lead':
        "A circle is a person. Its color tells you their profile.",
    'h667_me_t':
        "You",
    'h667_me_b':
        "Your circle says “{me}”, in your profile color.",
    'h667_friend_t':
        "A friend",
    'h667_friend_b':
        "Their photo, a pink ring and a little heart. Green dot: they're online.",
    'h667_duo_t':
        "Several profiles",
    'h667_duo_b':
        "One circle, several colors. Tap it: the prices open.",
    'h667_group_t':
        "A group",
    'h667_group_b':
        "The number says how many there are. Tap: the map zooms in.",
    'h667_avail_b':
        "A green dot, bottom left of the circle.",
    'h667_crown_t':
        "The crown",
    'h667_crown_b':
        "Paw Premium member.",
    'h667_boost_t':
        "Blue glow and rocket",
    'h667_boost_b':
        "Profile boosted with PawBoost.",
    'h667_follow_t':
        "Raspberry glow",
    'h667_follow_b':
        "This person has PawFollow, or you're following them live.",
    'h667_verif_b':
        "The blue tick is on their profile: HoPetSit checked their ID.",
    'h667_req_t':
        "A request",
    'h667_req_b':
        "An owner is looking for someone nearby. Tap the bubble to read it.",
    'h667_freq_b':
        "A pink badge next to their circle: tap it to reply.",
    'h667_priv_b':
        "Others see you about 1 km from home. Never your address.",
    'h667_wave_t':
        "The puppy is calling",
    'h667_wave_b':
        "Is a friend out walking? White waves pulse around the puppy in the menu. When you're the one who's live, they're green. Both? You see both colors.",
    'h667_wave_me':
        "You're live: green waves",
    'h667_wave_friend':
        "A friend is live: white waves",
    'h667_wave_tap':
        "Tap the puppy: see who's live and pick. Otherwise, the map stays on you.",
    'h667_wave_set':
        "You can change this signal in {path}.",
    'h667_walk_b':
        "One tap: your friends follow you live and the timer runs. Tap again to see who's following, or to stop.",
    'h667_quick_b':
        "The same one, only bigger, at the bottom of the map.",
    'h667_pill_t':
        "The pill, top left",
    'h667_pill_b':
        "Green: you're live. It shows for how long, and how many are following.",
    'h667_flive_t':
        "A friend who's live",
    'h667_flive_b':
        "They move in real time. Follow them: their glow turns raspberry.",
    'h667_lost_t':
        "Signal lost",
    'h667_lost_b':
        "Their circle fades and stays at the last known spot.",
    'h667_act_left':
        "On the left",
    'h667_act_right':
        "On the right",
    'h667_act_top':
        "At the top",
    'h667_act_opt':
        "In the options",
    'h667_act_mine':
        "Your way",
    'h667_locate_b':
        "Centers the map on you.",
    'h667_zoom_b':
        "Closer or further. Two fingers work too.",
    'h667_everyone_b':
        "Shows or hides members. Friends who are live stay visible.",
    'h667_walk_short':
        "Puts you live for your friends.",
    'h667_requests_b':
        "How many owners are looking near you. Tap for the list.",
    'h667_help_b':
        "It opens this page.",
    'h667_search_b':
        "Type a name: the map goes there.",
    'h667_refresh_b':
        "Reloads everything around you.",
    'h667_options_b':
        "Choose what you see: friends, sitters, places, reports…",
    'h667_friends_b':
        "Your friends, and the requests you've received.",
    'h667_subs_b':
        "What you already have, and what you can add.",
    'h667_custom_b':
        "Keep your favorite buttons, in your order.",
    'h667_bars_t':
        "The side tabs",
    'h667_bars_b':
        "Tuck a bar away at the edge of the screen. Tap again: it's back.",
    'h667_fade_t':
        "A nice clear map",
    'h667_rep_lead':
        "Tap “{report}”, place the point, send. Your neighbors see it for 48 hours.",
    'h667_rep_red':
        "Danger",
    'h667_rep_orange':
        "Careful",
    'h667_rep_blue':
        "Info",
    'h667_rep_all':
        "Everyone sees every report, subscriber or not.",
    'h667_rep_fresh':
        "A glow around the circle: reported less than 2 hours ago.",
    'h667_rep_free_t':
        "A danger? It's free",
    'h667_rep_free_b':
        "Poison, trap, aggressive dog, found pet… Report with no limit.",
    'h667_rep_lost_t':
        "Lost pet",
    'h667_rep_lost_b':
        "Free, one alert at a time. Several with a subscription.",
    'h667_rep_small_t':
        "Little nuisances",
    'h667_rep_small_b':
        "Poop, roadworks, broken water point: 1 a week. No limit with a subscription.",
    'h667_rep_sam_t':
        "Good Samaritan",
    'h667_rep_sam_b':
        "3 neighbors confirm your danger? 24 hours of Premium on us.",
    'h667_places_lead':
        "A drop is a place. Its color tells you which kind.",
    'h667_spot_b':
        "A nice spot shared by a member: black and gold drop. Up close, its name appears.",
    'h667_gold_t':
        "Golden PawSpot",
    'h667_gold_b':
        "Approved by the community.",
    'h667_pgroup_t':
        "A number?",
    'h667_pgroup_b':
        "Several places in the same spot. Tap: the map zooms in.",
    'h667_plush_b':
        "During your Walk, plushies hide in the parks. Get within 30 m (100 ft) and it's yours. Watch your step!",
    'h667_p20':
        "each plushie, 2 a day",
    'h667_p200':
        "the golden one, very rare, with 24 hours of PawBoost",
    'h667_p500':
        "all 5 plushies together",
    'h667_p7':
        "one plushie a day, 7 days in a row",
    'h667_month_b':
        "Every month the 5 plushies get a new outfit. Catch them all: +500 PawPoints and the badge of the month.",
    'h667_ranks_b':
        "The more you move, the higher you climb. Spending points never takes you back down.",
    'h667_earn_b':
        "Walk finished +15, plushie +20, PawSpot +10. Swap them for PawBoost or subscription days.",
    'h667_pins_b':
        "Gold, silver, bronze: the top three of the leaderboard. The last one is unique: the very 1st Ambassador.",
    'h667_x2_b':
        "All your points count double.",
    'h667_money':
        "It's just for fun: points have no cash value.",
    'h667_pro_b':
        "Sitter or walker? Send your page to your neighbors: hopetsit.com/s/camille. They see your rates and book you.",
    'h667_pioneer_b':
        "Nobody else within 25 km? The badge is yours.",
    'h667_free_b':
        "The map, going live with friends, dangers, your first 3 PawSpots and the route to your friends.",
    'h667_pf_b':
        "Routes to every place, your walk history, a Family plan for up to 5.",
    'h667_ps_b':
        "Unlimited PawSpots, routes, several lost-pet alerts.",
    'h667_pp_b':
        "PawFollow and PawSpot together, unlimited chat, the crown and double points.",
    'h667_q1':
        "I can't see my friend",
    'h667_a1':
        "Turn on “{friends}” in the options. Check they accepted your request and aren't set to “{hidden}”.",
    'h667_q2':
        "There's nobody on the map",
    'h667_a2':
        "A filter may be on: tap “{all}” at the top of the map.",
    'h667_q3':
        "A button has disappeared",
    'h667_a3':
        "Its bar may be tucked away: tap the tab at the edge of the screen. If not, open “{custom}”.",
  },
  'es': <String, String>{
    'h667_title':
        "La PawMap en un guiño",
    'h667_sub':
        "Quién está cerca, quién está de paseo, adónde ir: todo está en el mapa.",
    'h667_tip':
        "Mantén pulsado un botón del mapa: te dice para qué sirve.",
    'h667_st1':
        "Toca un pin: se abre su ficha.",
    'h667_st2':
        "Sal de Paseo: tus amigos te siguen en directo.",
    'h667_st3':
        "¿Un peligro? Avisa: todo el barrio se entera.",
    'h667_s_see':
        "La gente",
    'h667_s_live':
        "El directo",
    'h667_s_act':
        "Los botones",
    'h667_s_reports':
        "Los avisos",
    'h667_s_places':
        "Los lugares",
    'h667_s_plush':
        "Los peluches",
    'h667_s_ranks':
        "PawPoints y rangos",
    'h667_s_pro':
        "Trae a tus clientes",
    'h667_s_subs':
        "Gratis o con suscripción",
    'h667_see_lead':
        "Un círculo es una persona. Su color indica su perfil.",
    'h667_me_t':
        "Tú",
    'h667_me_b':
        "Tu círculo pone «{me}», del color de tu perfil.",
    'h667_friend_t':
        "Un amigo",
    'h667_friend_b':
        "Su foto, un anillo rosa y un corazoncito. Punto verde: está en línea.",
    'h667_duo_t':
        "Varios perfiles",
    'h667_duo_b':
        "Un círculo, varios colores. Tócalo: se abren sus precios.",
    'h667_group_t':
        "Un grupo",
    'h667_group_b':
        "El número dice cuántos son. Toca: el mapa se acerca.",
    'h667_avail_b':
        "Un punto verde, abajo a la izquierda del círculo.",
    'h667_crown_t':
        "La corona",
    'h667_crown_b':
        "Miembro Paw Premium.",
    'h667_boost_t':
        "Halo azul y cohete",
    'h667_boost_b':
        "Perfil destacado con PawBoost.",
    'h667_follow_t':
        "Halo frambuesa",
    'h667_follow_b':
        "Esa persona tiene PawFollow, o la sigues en directo.",
    'h667_verif_b':
        "La marca azul está en su ficha: HoPetSit comprobó su documento de identidad.",
    'h667_req_t':
        "Una solicitud",
    'h667_req_b':
        "Un propietario busca a alguien cerca de aquí. Toca la burbuja para leerla.",
    'h667_freq_b':
        "Una insignia rosa junto a su círculo: tócala para responder.",
    'h667_priv_b':
        "Los demás te ven a 1 km más o menos de tu casa. Nunca tu dirección.",
    'h667_wave_t':
        "El cachorro te llama",
    'h667_wave_b':
        "¿Un amigo sale de paseo? Unas ondas blancas se mueven alrededor del cachorro, en el menú. Cuando tú estás en directo, son verdes. ¿Los dos? Ves los dos colores.",
    'h667_wave_me':
        "Estás en directo: ondas verdes",
    'h667_wave_friend':
        "Un amigo está en directo: ondas blancas",
    'h667_wave_tap':
        "Toca el cachorro: ves quién está en directo y eliges. Si no, el mapa se queda en ti.",
    'h667_wave_set':
        "Esta señal se ajusta en {path}.",
    'h667_walk_b':
        "Un toque: tus amigos te siguen en directo y corre el cronómetro. Toca otra vez para ver quién te sigue o para parar.",
    'h667_quick_b':
        "El mismo, más grande, en la parte de abajo del mapa.",
    'h667_pill_t':
        "La píldora, arriba a la izquierda",
    'h667_pill_b':
        "Verde: estás en directo. Dice desde cuándo y cuántos te siguen.",
    'h667_flive_t':
        "Un amigo en directo",
    'h667_flive_b':
        "Se mueve en tiempo real. Síguelo: su halo se vuelve frambuesa.",
    'h667_lost_t':
        "Señal perdida",
    'h667_lost_b':
        "Su círculo palidece y se queda en el último lugar conocido.",
    'h667_act_left':
        "A la izquierda",
    'h667_act_right':
        "A la derecha",
    'h667_act_top':
        "Arriba",
    'h667_act_opt':
        "En las opciones",
    'h667_act_mine':
        "A tu manera",
    'h667_locate_b':
        "Centra el mapa en ti.",
    'h667_zoom_b':
        "Más cerca, más lejos. Con dos dedos también.",
    'h667_everyone_b':
        "Muestra u oculta a los miembros. Tus amigos en directo siguen visibles.",
    'h667_walk_short':
        "Te pone en directo para tus amigos.",
    'h667_requests_b':
        "Cuántos propietarios buscan cerca de ti. Toca para ver la lista.",
    'h667_help_b':
        "Abre esta página.",
    'h667_search_b':
        "Escribe un nombre: el mapa va hasta allí.",
    'h667_refresh_b':
        "Recarga todo lo que hay alrededor.",
    'h667_options_b':
        "Elige lo que quieres ver: amigos, cuidadores, lugares, avisos…",
    'h667_friends_b':
        "Tus amigos y las solicitudes recibidas.",
    'h667_subs_b':
        "Lo que ya tienes y lo que puedes añadir.",
    'h667_custom_b':
        "Quédate con tus botones favoritos, en tu orden.",
    'h667_bars_t':
        "Las pestañas",
    'h667_bars_b':
        "Guarda una barra en el borde de la pantalla. Toca otra vez: vuelve.",
    'h667_fade_t':
        "Un mapa bien despejado",
    'h667_rep_lead':
        "Toca «{report}», coloca el punto y envía. Tus vecinos lo ven durante 48 h.",
    'h667_rep_red':
        "Peligro",
    'h667_rep_orange':
        "Atención",
    'h667_rep_blue':
        "Info",
    'h667_rep_all':
        "Todos ven todos los avisos, con o sin suscripción.",
    'h667_rep_fresh':
        "Un brillo alrededor del círculo: avisado hace menos de 2 h.",
    'h667_rep_free_t':
        "¿Un peligro? Es gratis",
    'h667_rep_free_b':
        "Veneno, trampa, perro agresivo, animal encontrado… Avisa sin límite.",
    'h667_rep_lost_t':
        "Animal perdido",
    'h667_rep_lost_b':
        "Gratis, una alerta a la vez. Varias con una suscripción.",
    'h667_rep_small_t':
        "Pequeñas molestias",
    'h667_rep_small_b':
        "Cacas, obras, fuente rota: 1 por semana. Sin límite con una suscripción.",
    'h667_rep_sam_t':
        "Buen samaritano",
    'h667_rep_sam_b':
        "¿3 vecinos confirman tu peligro? 24 h de Premium de regalo.",
    'h667_places_lead':
        "Una gota es un lugar. Su color dice cuál.",
    'h667_spot_b':
        "Un rincón chulo compartido por un miembro: gota negra y dorada. De cerca, aparece su nombre.",
    'h667_gold_t':
        "PawSpot dorado",
    'h667_gold_b':
        "Validado por la comunidad.",
    'h667_pgroup_t':
        "¿Un número?",
    'h667_pgroup_b':
        "Varios lugares en el mismo sitio. Toca: el mapa se acerca.",
    'h667_plush_b':
        "Durante tu Paseo, hay peluches escondidos en los parques. A menos de 30 m, ¡es tuyo! Mira por dónde pisas.",
    'h667_p20':
        "cada peluche, 2 al día",
    'h667_p200':
        "el dorado, muy raro, con 24 h de PawBoost",
    'h667_p500':
        "los 5 peluches juntos",
    'h667_p7':
        "un peluche al día, 7 días seguidos",
    'h667_month_b':
        "Cada mes, los 5 peluches cambian de ropa. Atrápalos todos: +500 PawPoints y la insignia del mes.",
    'h667_ranks_b':
        "Cuanto más te mueves, más subes. Gastar tus puntos nunca te hace bajar.",
    'h667_earn_b':
        "Paseo terminado +15, peluche +20, PawSpot +10. Cámbialos por PawBoost o días de suscripción.",
    'h667_pins_b':
        "Oro, plata, bronce: los tres primeros de la clasificación. El último es único: el primerísimo Embajador.",
    'h667_x2_b':
        "Todos tus puntos valen el doble.",
    'h667_money':
        "Es por diversión: los puntos no valen dinero.",
    'h667_pro_b':
        "¿Cuidador o paseador? Envía tu página a tus vecinos: hopetsit.com/s/camille. Ven tus tarifas y te reservan.",
    'h667_pioneer_b':
        "¿Nadie más a menos de 25 km? La insignia es tuya.",
    'h667_free_b':
        "El mapa, el directo entre amigos, los peligros, tus 3 primeros PawSpots y la ruta hasta tus amigos.",
    'h667_pf_b':
        "Rutas a todos los lugares, historial de tus paseos, plan Familia hasta 5.",
    'h667_ps_b':
        "PawSpots sin límite, rutas, varias alertas de animal perdido.",
    'h667_pp_b':
        "PawFollow y PawSpot juntos, chat ilimitado, corona y puntos dobles.",
    'h667_q1':
        "No veo a mi amigo",
    'h667_a1':
        "Activa «{friends}» en las opciones. Comprueba que aceptó tu solicitud y que no está en «{hidden}».",
    'h667_q2':
        "No hay nadie en el mapa",
    'h667_a2':
        "Puede que haya un filtro activo: toca «{all}», arriba en el mapa.",
    'h667_q3':
        "Ha desaparecido un botón",
    'h667_a3':
        "Puede que su barra esté guardada: toca la pestaña del borde de la pantalla. Si no, abre «{custom}».",
  },
  'de': <String, String>{
    'h667_title':
        "Die PawMap auf einen Blick",
    'h667_sub':
        "Wer ist da, wer geht gerade Gassi, wohin geht's: alles auf der Karte.",
    'h667_tip':
        "Halte einen Button auf der Karte gedrückt: Er sagt dir, was er kann.",
    'h667_st1':
        "Tippe auf einen Pin: Das Profil öffnet sich.",
    'h667_st2':
        "Geh Gassi: Deine Freunde folgen dir live.",
    'h667_st3':
        "Eine Gefahr? Melde sie: Die Nachbarschaft ist gewarnt.",
    'h667_s_see':
        "Die Leute",
    'h667_s_live':
        "Live",
    'h667_s_act':
        "Die Buttons",
    'h667_s_reports':
        "Die Meldungen",
    'h667_s_places':
        "Die Orte",
    'h667_s_plush':
        "Die Plüschtiere",
    'h667_s_ranks':
        "PawPoints und Ränge",
    'h667_s_pro':
        "Bring deine Kunden mit",
    'h667_s_subs':
        "Gratis oder Abo",
    'h667_see_lead':
        "Ein Kreis ist eine Person. Die Farbe zeigt ihr Profil.",
    'h667_me_t':
        "Du",
    'h667_me_b':
        "Auf deinem Kreis steht „{me}“, in der Farbe deines Profils.",
    'h667_friend_t':
        "Ein Freund",
    'h667_friend_b':
        "Sein Foto, ein rosa Ring und ein kleines Herz. Grüner Punkt: Er ist online.",
    'h667_duo_t':
        "Mehrere Profile",
    'h667_duo_b':
        "Ein Kreis, mehrere Farben. Tippe darauf: Die Preise öffnen sich.",
    'h667_group_t':
        "Eine Gruppe",
    'h667_group_b':
        "Die Zahl sagt, wie viele es sind. Tippen: Die Karte zoomt.",
    'h667_avail_b':
        "Ein grüner Punkt, unten links am Kreis.",
    'h667_crown_t':
        "Die Krone",
    'h667_crown_b':
        "Paw-Premium-Mitglied.",
    'h667_boost_t':
        "Blaues Leuchten und Rakete",
    'h667_boost_b':
        "Mit PawBoost hervorgehobenes Profil.",
    'h667_follow_t':
        "Himbeerrotes Leuchten",
    'h667_follow_b':
        "Die Person hat PawFollow, oder du folgst ihr live.",
    'h667_verif_b':
        "Der blaue Haken steht im Profil: HoPetSit hat den Ausweis geprüft.",
    'h667_req_t':
        "Eine Anfrage",
    'h667_req_b':
        "Ein Tierhalter sucht jemanden in der Nähe. Tippe auf die Blase, um sie zu lesen.",
    'h667_freq_b':
        "Ein rosa Abzeichen neben dem Kreis: Tippe darauf, um zu antworten.",
    'h667_priv_b':
        "Andere sehen dich etwa 1 km von zu Hause entfernt. Nie deine Adresse.",
    'h667_wave_t':
        "Der Welpe ruft dich",
    'h667_wave_b':
        "Ein Freund geht Gassi? Weiße Wellen bewegen sich um den Welpen im Menü. Bist du selbst live, sind sie grün. Beide? Dann siehst du beide Farben.",
    'h667_wave_me':
        "Du bist live: grüne Wellen",
    'h667_wave_friend':
        "Ein Freund ist live: weiße Wellen",
    'h667_wave_tap':
        "Tippe auf den Welpen: Du siehst, wer live ist, und wählst. Sonst bleibt die Karte bei dir.",
    'h667_wave_set':
        "Dieses Signal stellst du hier ein: {path}.",
    'h667_walk_b':
        "Einmal tippen: Deine Freunde folgen dir live und die Uhr läuft. Tippe noch mal, um zu sehen, wer dir folgt, oder um zu stoppen.",
    'h667_quick_b':
        "Derselbe, nur größer, unten auf der Karte.",
    'h667_pill_t':
        "Die Pille oben links",
    'h667_pill_b':
        "Grün: Du bist live. Sie zeigt, seit wann und wie viele dir folgen.",
    'h667_flive_t':
        "Ein Freund ist live",
    'h667_flive_b':
        "Er bewegt sich in Echtzeit. Folge ihm: Sein Leuchten wird himbeerrot.",
    'h667_lost_t':
        "Signal verloren",
    'h667_lost_b':
        "Sein Kreis verblasst und bleibt am letzten bekannten Ort.",
    'h667_act_left':
        "Links",
    'h667_act_right':
        "Rechts",
    'h667_act_top':
        "Oben",
    'h667_act_opt':
        "In den Optionen",
    'h667_act_mine':
        "Ganz nach dir",
    'h667_locate_b':
        "Zentriert die Karte auf dich.",
    'h667_zoom_b':
        "Näher ran, weiter weg. Zwei Finger gehen auch.",
    'h667_everyone_b':
        "Zeigt oder versteckt Mitglieder. Freunde, die live sind, bleiben sichtbar.",
    'h667_walk_short':
        "Schaltet dich für deine Freunde live.",
    'h667_requests_b':
        "So viele Tierhalter suchen in deiner Nähe. Tippe für die Liste.",
    'h667_help_b':
        "Er öffnet diese Seite.",
    'h667_search_b':
        "Gib einen Namen ein: Die Karte springt hin.",
    'h667_refresh_b':
        "Lädt alles rundherum neu.",
    'h667_options_b':
        "Wähle, was du sehen willst: Freunde, Tiersitter, Orte, Meldungen …",
    'h667_friends_b':
        "Deine Freunde und die erhaltenen Anfragen.",
    'h667_subs_b':
        "Was du schon hast und was du dazunehmen kannst.",
    'h667_custom_b':
        "Behalte deine Lieblingsbuttons, in deiner Reihenfolge.",
    'h667_bars_t':
        "Die Laschen",
    'h667_bars_b':
        "Räumt eine Leiste an den Bildschirmrand. Noch mal tippen: Sie ist zurück.",
    'h667_fade_t':
        "Freie Sicht auf die Karte",
    'h667_rep_lead':
        "Tippe auf „{report}“, setz den Punkt, senden. Deine Nachbarn sehen es 48 h lang.",
    'h667_rep_red':
        "Gefahr",
    'h667_rep_orange':
        "Achtung",
    'h667_rep_blue':
        "Info",
    'h667_rep_all':
        "Alle sehen alle Meldungen, mit oder ohne Abo.",
    'h667_rep_fresh':
        "Ein Leuchten um den Kreis: vor weniger als 2 h gemeldet.",
    'h667_rep_free_t':
        "Eine Gefahr? Kostenlos",
    'h667_rep_free_b':
        "Gift, Falle, aggressiver Hund, gefundenes Tier … Melde ohne Limit.",
    'h667_rep_lost_t':
        "Tier vermisst",
    'h667_rep_lost_b':
        "Kostenlos, ein Alarm auf einmal. Mehrere mit einem Abo.",
    'h667_rep_small_t':
        "Kleine Ärgernisse",
    'h667_rep_small_b':
        "Häufchen, Baustelle, defekte Wasserstelle: 1 pro Woche. Ohne Limit mit einem Abo.",
    'h667_rep_sam_t':
        "Guter Samariter",
    'h667_rep_sam_b':
        "3 Nachbarn bestätigen deine Gefahr? 24 h Premium geschenkt.",
    'h667_places_lead':
        "Ein Tropfen ist ein Ort. Die Farbe zeigt, welcher.",
    'h667_spot_b':
        "Ein schöner Ort, geteilt von einem Mitglied: schwarz-goldener Tropfen. Aus der Nähe erscheint sein Name.",
    'h667_gold_t':
        "Goldener PawSpot",
    'h667_gold_b':
        "Von der Community bestätigt.",
    'h667_pgroup_t':
        "Eine Zahl?",
    'h667_pgroup_b':
        "Mehrere Orte an derselben Stelle. Tippen: Die Karte zoomt.",
    'h667_plush_b':
        "Beim Gassigehen verstecken sich Plüschtiere in den Parks. Näher als 30 m, und schwupps, gehört es dir. Pass auf, wo du hintrittst!",
    'h667_p20':
        "jedes Plüschtier, 2 pro Tag",
    'h667_p200':
        "das goldene, sehr selten, mit 24 h PawBoost",
    'h667_p500':
        "alle 5 Plüschtiere zusammen",
    'h667_p7':
        "ein Plüschtier pro Tag, 7 Tage in Folge",
    'h667_month_b':
        "Jeden Monat tragen die 5 Plüschtiere ein neues Outfit. Fang alle: +500 PawPoints und das Abzeichen des Monats.",
    'h667_ranks_b':
        "Je mehr du dich bewegst, desto höher steigst du. Punkte ausgeben lässt dich nie absteigen.",
    'h667_earn_b':
        "Spaziergang beendet +15, Plüschtier +20, PawSpot +10. Tausche sie gegen PawBoost oder Abo-Tage.",
    'h667_pins_b':
        "Gold, Silber, Bronze: die ersten drei der Rangliste. Der letzte ist einzigartig: der allererste Botschafter.",
    'h667_x2_b':
        "Alle deine Punkte zählen doppelt.",
    'h667_money':
        "Nur zum Spaß: Punkte sind kein Geld wert.",
    'h667_pro_b':
        "Tiersitter oder Gassigeher? Schick deine Seite an deine Nachbarn: hopetsit.com/s/camille. Sie sehen deine Preise und buchen dich.",
    'h667_pioneer_b':
        "Niemand sonst im Umkreis von 25 km? Das Abzeichen gehört dir.",
    'h667_free_b':
        "Die Karte, live mit Freunden, Gefahren, deine ersten 3 PawSpots und der Weg zu deinen Freunden.",
    'h667_pf_b':
        "Routen zu allen Orten, Verlauf deiner Spaziergänge, Familientarif für bis zu 5.",
    'h667_ps_b':
        "PawSpots ohne Limit, Routen, mehrere Vermisst-Alarme.",
    'h667_pp_b':
        "PawFollow und PawSpot zusammen, unbegrenzter Chat, Krone und doppelte Punkte.",
    'h667_q1':
        "Ich sehe meinen Freund nicht",
    'h667_a1':
        "Schalte „{friends}“ in den Optionen ein. Prüfe, ob er deine Anfrage angenommen hat und nicht auf „{hidden}“ steht.",
    'h667_q2':
        "Niemand auf der Karte",
    'h667_a2':
        "Vielleicht ist ein Filter an: Tippe oben auf der Karte auf „{all}“.",
    'h667_q3':
        "Ein Button ist weg",
    'h667_a3':
        "Vielleicht ist seine Leiste eingeräumt: Tippe auf die Lasche am Bildschirmrand. Sonst öffne „{custom}“.",
  },
  'it': <String, String>{
    'h667_title':
        "La PawMap in un batter d'occhio",
    'h667_sub':
        "Chi c'è, chi è a passeggio, dove andare: è tutto sulla mappa.",
    'h667_tip':
        "Tieni premuto un pulsante della mappa: ti dice a cosa serve.",
    'h667_st1':
        "Tocca un pin: si apre la scheda.",
    'h667_st2':
        "Parti per una Passeggiata: i tuoi amici ti seguono in diretta.",
    'h667_st3':
        "Un pericolo? Segnalalo: il quartiere è avvisato.",
    'h667_s_see':
        "Le persone",
    'h667_s_live':
        "La diretta",
    'h667_s_act':
        "I pulsanti",
    'h667_s_reports':
        "Le segnalazioni",
    'h667_s_places':
        "I luoghi",
    'h667_s_plush':
        "I peluche",
    'h667_s_ranks':
        "PawPoints e gradi",
    'h667_s_pro':
        "Porta i tuoi clienti",
    'h667_s_subs':
        "Gratis o abbonamento",
    'h667_see_lead':
        "Un cerchio è una persona. Il colore dice il suo profilo.",
    'h667_me_t':
        "Tu",
    'h667_me_b':
        "Sul tuo cerchio c'è «{me}», nel colore del tuo profilo.",
    'h667_friend_t':
        "Un amico",
    'h667_friend_b':
        "La sua foto, un anello rosa e un cuoricino. Punto verde: è online.",
    'h667_duo_t':
        "Più profili",
    'h667_duo_b':
        "Un cerchio, più colori. Toccalo: si aprono i prezzi.",
    'h667_group_t':
        "Un gruppo",
    'h667_group_b':
        "Il numero dice quanti sono. Tocca: la mappa si avvicina.",
    'h667_avail_b':
        "Un punto verde, in basso a sinistra del cerchio.",
    'h667_crown_t':
        "La corona",
    'h667_crown_b':
        "Membro Paw Premium.",
    'h667_boost_t':
        "Alone blu e razzo",
    'h667_boost_b':
        "Profilo messo in risalto con PawBoost.",
    'h667_follow_t':
        "Alone lampone",
    'h667_follow_b':
        "Questa persona ha PawFollow, oppure la segui in diretta.",
    'h667_verif_b':
        "La spunta blu è sulla sua scheda: HoPetSit ha controllato il documento d'identità.",
    'h667_req_t':
        "Una richiesta",
    'h667_req_b':
        "Un proprietario cerca qualcuno qui vicino. Tocca la bolla per leggerla.",
    'h667_freq_b':
        "Un badge rosa accanto al cerchio: toccalo per rispondere.",
    'h667_priv_b':
        "Gli altri ti vedono a circa 1 km da casa. Mai il tuo indirizzo.",
    'h667_wave_t':
        "Il cucciolo ti chiama",
    'h667_wave_b':
        "Un amico esce a passeggio? Delle onde bianche si muovono intorno al cucciolo, nel menu. Quando sei tu in diretta, sono verdi. Tutti e due? Vedi i due colori.",
    'h667_wave_me':
        "Sei in diretta: onde verdi",
    'h667_wave_friend':
        "Un amico è in diretta: onde bianche",
    'h667_wave_tap':
        "Tocca il cucciolo: vedi chi è in diretta e scegli. Altrimenti la mappa resta su di te.",
    'h667_wave_set':
        "Questo segnale si regola in {path}.",
    'h667_walk_b':
        "Un tocco: i tuoi amici ti seguono in diretta e il cronometro parte. Tocca di nuovo per vedere chi ti segue, o per fermare.",
    'h667_quick_b':
        "Lo stesso, più grande, in fondo alla mappa.",
    'h667_pill_t':
        "La pillola, in alto a sinistra",
    'h667_pill_b':
        "Verde: sei in diretta. Dice da quanto, e quanti ti seguono.",
    'h667_flive_t':
        "Un amico in diretta",
    'h667_flive_b':
        "Si muove in tempo reale. Seguilo: il suo alone diventa lampone.",
    'h667_lost_t':
        "Segnale perso",
    'h667_lost_b':
        "Il suo cerchio sbiadisce e resta nell'ultimo punto conosciuto.",
    'h667_act_left':
        "A sinistra",
    'h667_act_right':
        "A destra",
    'h667_act_top':
        "In alto",
    'h667_act_opt':
        "Nelle opzioni",
    'h667_act_mine':
        "A modo tuo",
    'h667_locate_b':
        "Centra la mappa su di te.",
    'h667_zoom_b':
        "Più vicino, più lontano. Vanno bene anche due dita.",
    'h667_everyone_b':
        "Mostra o nasconde i membri. Gli amici in diretta restano visibili.",
    'h667_walk_short':
        "Ti mette in diretta per i tuoi amici.",
    'h667_requests_b':
        "Quanti proprietari cercano vicino a te. Tocca per la lista.",
    'h667_help_b':
        "Apre questa pagina.",
    'h667_search_b':
        "Scrivi un nome: la mappa ci va.",
    'h667_refresh_b':
        "Ricarica tutto quello che c'è intorno.",
    'h667_options_b':
        "Scegli cosa vedere: amici, pet sitter, luoghi, segnalazioni…",
    'h667_friends_b':
        "I tuoi amici e le richieste ricevute.",
    'h667_subs_b':
        "Quello che hai già e quello che puoi aggiungere.",
    'h667_custom_b':
        "Tieni i tuoi pulsanti preferiti, nel tuo ordine.",
    'h667_bars_t':
        "Le linguette",
    'h667_bars_b':
        "Metti via una barra sul bordo dello schermo. Tocca ancora: ritorna.",
    'h667_fade_t':
        "Una mappa bella libera",
    'h667_rep_lead':
        "Tocca «{report}», posiziona il punto, invia. I vicini lo vedono per 48 h.",
    'h667_rep_red':
        "Pericolo",
    'h667_rep_orange':
        "Attenzione",
    'h667_rep_blue':
        "Info",
    'h667_rep_all':
        "Tutti vedono tutte le segnalazioni, con o senza abbonamento.",
    'h667_rep_fresh':
        "Un bagliore intorno al cerchio: segnalato meno di 2 h fa.",
    'h667_rep_free_t':
        "Un pericolo? È gratis",
    'h667_rep_free_b':
        "Veleno, trappola, cane aggressivo, animale trovato… Segnala senza limiti.",
    'h667_rep_lost_t':
        "Animale smarrito",
    'h667_rep_lost_b':
        "Gratis, un avviso alla volta. Più avvisi con un abbonamento.",
    'h667_rep_small_t':
        "Piccoli fastidi",
    'h667_rep_small_b':
        "Cacca, lavori, fontanella rotta: 1 a settimana. Senza limiti con un abbonamento.",
    'h667_rep_sam_t':
        "Buon samaritano",
    'h667_rep_sam_b':
        "3 vicini confermano il tuo pericolo? 24 h di Premium in regalo.",
    'h667_places_lead':
        "Una goccia è un luogo. Il colore dice quale.",
    'h667_spot_b':
        "Un bel posto condiviso da un membro: goccia nera e oro. Da vicino compare il nome.",
    'h667_gold_t':
        "PawSpot dorato",
    'h667_gold_b':
        "Approvato dalla community.",
    'h667_pgroup_t':
        "Un numero?",
    'h667_pgroup_b':
        "Più luoghi nello stesso punto. Tocca: la mappa si avvicina.",
    'h667_plush_b':
        "Durante la Passeggiata, dei peluche si nascondono nei parchi. A meno di 30 m, op, è tuo. Guarda dove metti i piedi!",
    'h667_p20':
        "ogni peluche, 2 al giorno",
    'h667_p200':
        "quello dorato, rarissimo, con 24 h di PawBoost",
    'h667_p500':
        "tutti e 5 i peluche",
    'h667_p7':
        "un peluche al giorno, per 7 giorni di fila",
    'h667_month_b':
        "Ogni mese i 5 peluche cambiano vestito. Prendili tutti: +500 PawPoints e il badge del mese.",
    'h667_ranks_b':
        "Più ti muovi, più sali. Spendere i punti non ti fa mai scendere.",
    'h667_earn_b':
        "Passeggiata finita +15, peluche +20, PawSpot +10. Scambiali con PawBoost o giorni di abbonamento.",
    'h667_pins_b':
        "Oro, argento, bronzo: i primi tre della classifica. L'ultimo è unico: il primissimo Ambasciatore.",
    'h667_x2_b':
        "Tutti i tuoi punti valgono doppio.",
    'h667_money':
        "È solo per divertimento: i punti non valgono denaro.",
    'h667_pro_b':
        "Pet sitter o dog walker? Manda la tua pagina ai vicini: hopetsit.com/s/camille. Vedono le tue tariffe e ti prenotano.",
    'h667_pioneer_b':
        "Nessun altro entro 25 km? Il badge è tuo.",
    'h667_free_b':
        "La mappa, la diretta tra amici, i pericoli, i tuoi primi 3 PawSpot e il percorso verso i tuoi amici.",
    'h667_pf_b':
        "Percorsi verso tutti i luoghi, cronologia delle passeggiate, piano Famiglia fino a 5.",
    'h667_ps_b':
        "PawSpot senza limiti, percorsi, più avvisi di animale smarrito.",
    'h667_pp_b':
        "PawFollow e PawSpot insieme, chat illimitata, corona e punti doppi.",
    'h667_q1':
        "Non vedo il mio amico",
    'h667_a1':
        "Accendi «{friends}» nelle opzioni. Controlla che abbia accettato la tua richiesta e che non sia su «{hidden}».",
    'h667_q2':
        "Non c'è nessuno sulla mappa",
    'h667_a2':
        "Forse c'è un filtro attivo: tocca «{all}», in alto sulla mappa.",
    'h667_q3':
        "Un pulsante è sparito",
    'h667_a3':
        "Forse la sua barra è messa via: tocca la linguetta sul bordo dello schermo. Altrimenti apri «{custom}».",
  },
  'pt': <String, String>{
    'h667_title':
        "A PawMap num piscar de olhos",
    'h667_sub':
        "Quem está por perto, quem anda a passear, onde ir: está tudo no mapa.",
    'h667_tip':
        "Mantém premido um botão do mapa: ele diz-te para que serve.",
    'h667_st1':
        "Toca num pin: a ficha abre-se.",
    'h667_st2':
        "Sai em Passeio: os teus amigos seguem-te em direto.",
    'h667_st3':
        "Um perigo? Avisa: o bairro fica a saber.",
    'h667_s_see':
        "As pessoas",
    'h667_s_live':
        "O direto",
    'h667_s_act':
        "Os botões",
    'h667_s_reports':
        "Os alertas",
    'h667_s_places':
        "Os locais",
    'h667_s_plush':
        "Os peluches",
    'h667_s_ranks':
        "PawPoints e patentes",
    'h667_s_pro':
        "Traz os teus clientes",
    'h667_s_subs':
        "Grátis ou subscrição",
    'h667_see_lead':
        "Um círculo é uma pessoa. A cor diz o seu perfil.",
    'h667_me_t':
        "Tu",
    'h667_me_b':
        "O teu círculo diz «{me}», na cor do teu perfil.",
    'h667_friend_t':
        "Um amigo",
    'h667_friend_b':
        "A foto dele, um anel rosa e um coraçãozinho. Ponto verde: está online.",
    'h667_duo_t':
        "Vários perfis",
    'h667_duo_b':
        "Um círculo, várias cores. Toca nele: os preços abrem-se.",
    'h667_group_t':
        "Um grupo",
    'h667_group_b':
        "O número diz quantos são. Toca: o mapa aproxima-se.",
    'h667_avail_b':
        "Um ponto verde, em baixo à esquerda do círculo.",
    'h667_crown_t':
        "A coroa",
    'h667_crown_b':
        "Membro Paw Premium.",
    'h667_boost_t':
        "Halo azul e foguetão",
    'h667_boost_b':
        "Perfil em destaque com PawBoost.",
    'h667_follow_t':
        "Halo framboesa",
    'h667_follow_b':
        "Esta pessoa tem PawFollow, ou estás a segui-la em direto.",
    'h667_verif_b':
        "O visto azul está na ficha: a HoPetSit verificou o documento de identidade.",
    'h667_req_t':
        "Um pedido",
    'h667_req_b':
        "Um dono procura alguém aqui perto. Toca no balão para o ler.",
    'h667_freq_b':
        "Um selo rosa ao lado do círculo: toca nele para responder.",
    'h667_priv_b':
        "Os outros veem-te a cerca de 1 km de casa. Nunca a tua morada.",
    'h667_wave_t':
        "O cachorrinho chama-te",
    'h667_wave_b':
        "Um amigo foi passear? Há ondas brancas a mexer à volta do cachorrinho, no menu. Quando és tu em direto, são verdes. Os dois? Vês as duas cores.",
    'h667_wave_me':
        "Estás em direto: ondas verdes",
    'h667_wave_friend':
        "Um amigo está em direto: ondas brancas",
    'h667_wave_tap':
        "Toca no cachorrinho: vês quem está em direto e escolhes. Senão, o mapa fica em ti.",
    'h667_wave_set':
        "Este sinal regula-se em {path}.",
    'h667_walk_b':
        "Um toque: os teus amigos seguem-te em direto e o cronómetro conta. Toca outra vez para ver quem te segue, ou para parar.",
    'h667_quick_b':
        "O mesmo, maior, no fundo do mapa.",
    'h667_pill_t':
        "A pílula, em cima à esquerda",
    'h667_pill_b':
        "Verde: estás em direto. Diz há quanto tempo, e quantos te seguem.",
    'h667_flive_t':
        "Um amigo em direto",
    'h667_flive_b':
        "Mexe-se em tempo real. Segue-o: o halo fica framboesa.",
    'h667_lost_t':
        "Sinal perdido",
    'h667_lost_b':
        "O círculo fica pálido e parado no último local conhecido.",
    'h667_act_left':
        "À esquerda",
    'h667_act_right':
        "À direita",
    'h667_act_top':
        "Em cima",
    'h667_act_opt':
        "Nas opções",
    'h667_act_mine':
        "À tua maneira",
    'h667_locate_b':
        "Centra o mapa em ti.",
    'h667_zoom_b':
        "Mais perto, mais longe. Dois dedos também funcionam.",
    'h667_everyone_b':
        "Mostra ou esconde os membros. Os amigos em direto continuam visíveis.",
    'h667_walk_short':
        "Põe-te em direto para os teus amigos.",
    'h667_requests_b':
        "Quantos donos procuram perto de ti. Toca para veres a lista.",
    'h667_help_b':
        "Abre esta página.",
    'h667_search_b':
        "Escreve um nome: o mapa vai até lá.",
    'h667_refresh_b':
        "Recarrega tudo o que há à volta.",
    'h667_options_b':
        "Escolhe o que queres ver: amigos, pet sitters, locais, alertas…",
    'h667_friends_b':
        "Os teus amigos e os pedidos recebidos.",
    'h667_subs_b':
        "O que já tens e o que podes juntar.",
    'h667_custom_b':
        "Fica com os teus botões preferidos, pela tua ordem.",
    'h667_bars_t':
        "As abas",
    'h667_bars_b':
        "Arruma uma barra na borda do ecrã. Toca outra vez: ela volta.",
    'h667_fade_t':
        "Um mapa bem limpo",
    'h667_rep_lead':
        "Toca em «{report}», coloca o ponto e envia. Os teus vizinhos veem-no durante 48 h.",
    'h667_rep_red':
        "Perigo",
    'h667_rep_orange':
        "Atenção",
    'h667_rep_blue':
        "Info",
    'h667_rep_all':
        "Todos veem todos os alertas, com ou sem subscrição.",
    'h667_rep_fresh':
        "Um brilho à volta do círculo: avisado há menos de 2 h.",
    'h667_rep_free_t':
        "Um perigo? É grátis",
    'h667_rep_free_b':
        "Veneno, armadilha, cão agressivo, animal encontrado… Avisa sem limite.",
    'h667_rep_lost_t':
        "Animal perdido",
    'h667_rep_lost_b':
        "Grátis, um alerta de cada vez. Vários com uma subscrição.",
    'h667_rep_small_t':
        "Pequenos incómodos",
    'h667_rep_small_b':
        "Cocó, obras, ponto de água avariado: 1 por semana. Sem limite com uma subscrição.",
    'h667_rep_sam_t':
        "Bom samaritano",
    'h667_rep_sam_b':
        "3 vizinhos confirmam o teu perigo? 24 h de Premium oferecidas.",
    'h667_places_lead':
        "Uma gota é um local. A cor diz qual.",
    'h667_spot_b':
        "Um cantinho giro partilhado por um membro: gota preta e dourada. De perto, aparece o nome.",
    'h667_gold_t':
        "PawSpot dourado",
    'h667_gold_b':
        "Validado pela comunidade.",
    'h667_pgroup_t':
        "Um número?",
    'h667_pgroup_b':
        "Vários locais no mesmo sítio. Toca: o mapa aproxima-se.",
    'h667_plush_b':
        "Durante o teu Passeio, há peluches escondidos nos parques. A menos de 30 m, pronto, é teu. Vê onde pões os pés!",
    'h667_p20':
        "cada peluche, 2 por dia",
    'h667_p200':
        "o dourado, muito raro, com 24 h de PawBoost",
    'h667_p500':
        "os 5 peluches reunidos",
    'h667_p7':
        "um peluche por dia, 7 dias seguidos",
    'h667_month_b':
        "Todos os meses, os 5 peluches mudam de roupa. Apanha-os todos: +500 PawPoints e o selo do mês.",
    'h667_ranks_b':
        "Quanto mais te mexes, mais sobes. Gastar pontos nunca te faz descer.",
    'h667_earn_b':
        "Passeio terminado +15, peluche +20, PawSpot +10. Troca-os por PawBoost ou dias de subscrição.",
    'h667_pins_b':
        "Ouro, prata, bronze: os três primeiros da classificação. O último é único: o primeiríssimo Embaixador.",
    'h667_x2_b':
        "Todos os teus pontos valem a dobrar.",
    'h667_money':
        "É só por diversão: os pontos não valem dinheiro.",
    'h667_pro_b':
        "Pet sitter ou passeador? Envia a tua página aos vizinhos: hopetsit.com/s/camille. Eles veem os teus preços e reservam.",
    'h667_pioneer_b':
        "Mais ninguém a menos de 25 km? O selo é teu.",
    'h667_free_b':
        "O mapa, o direto entre amigos, os perigos, os teus 3 primeiros PawSpots e o caminho até aos teus amigos.",
    'h667_pf_b':
        "Percursos para todos os locais, histórico dos teus passeios, plano Família até 5.",
    'h667_ps_b':
        "PawSpots sem limite, percursos, vários alertas de animal perdido.",
    'h667_pp_b':
        "PawFollow e PawSpot juntos, chat ilimitado, coroa e pontos a dobrar.",
    'h667_q1':
        "Não vejo o meu amigo",
    'h667_a1':
        "Liga «{friends}» nas opções. Confirma que ele aceitou o teu pedido e que não está em «{hidden}».",
    'h667_q2':
        "Não há ninguém no mapa",
    'h667_a2':
        "Talvez haja um filtro ligado: toca em «{all}», no topo do mapa.",
    'h667_q3':
        "Um botão desapareceu",
    'h667_a3':
        "Talvez a barra esteja arrumada: toca na aba, na borda do ecrã. Se não, abre «{custom}».",
  },
  'ko': <String, String>{
    'h667_title':
        "한눈에 보는 PawMap",
    'h667_sub':
        "누가 있는지, 누가 산책 중인지, 어디로 갈지: 모두 지도에 있어요.",
    'h667_tip':
        "지도의 버튼을 길게 누르면 무슨 버튼인지 알려줘요.",
    'h667_st1':
        "핀을 누르면 프로필이 열려요.",
    'h667_st2':
        "산책을 시작하면 친구들이 실시간으로 따라와요.",
    'h667_st3':
        "위험한 게 있나요? 제보하면 동네에 알려져요.",
    'h667_s_see':
        "사람들",
    'h667_s_live':
        "라이브",
    'h667_s_act':
        "버튼",
    'h667_s_reports':
        "제보",
    'h667_s_places':
        "장소",
    'h667_s_plush':
        "인형",
    'h667_s_ranks':
        "PawPoints와 등급",
    'h667_s_pro':
        "고객을 데려오세요",
    'h667_s_subs':
        "무료 또는 구독",
    'h667_see_lead':
        "동그라미는 사람이에요. 색으로 프로필을 알 수 있어요.",
    'h667_me_t':
        "나",
    'h667_me_b':
        "내 동그라미에는 '{me}'라고 쓰여 있고, 내 프로필 색이에요.",
    'h667_friend_t':
        "친구",
    'h667_friend_b':
        "사진에 분홍 테두리와 작은 하트가 있어요. 초록 점: 접속 중.",
    'h667_duo_t':
        "여러 프로필",
    'h667_duo_b':
        "동그라미 하나에 여러 색. 누르면 요금이 열려요.",
    'h667_group_t':
        "그룹",
    'h667_group_b':
        "숫자는 몇 명인지 알려줘요. 누르면 지도가 확대돼요.",
    'h667_avail_b':
        "동그라미 왼쪽 아래의 초록 점이에요.",
    'h667_crown_t':
        "왕관",
    'h667_crown_b':
        "Paw Premium 회원이에요.",
    'h667_boost_t':
        "파란 빛과 로켓",
    'h667_boost_b':
        "PawBoost로 눈에 띄게 한 프로필이에요.",
    'h667_follow_t':
        "라즈베리색 빛",
    'h667_follow_b':
        "PawFollow 회원이거나, 내가 실시간으로 따라가는 사람이에요.",
    'h667_verif_b':
        "파란 체크는 프로필에 있어요: HoPetSit이 신분증을 확인했어요.",
    'h667_req_t':
        "요청",
    'h667_req_b':
        "근처에서 반려인이 도와줄 사람을 찾고 있어요. 말풍선을 눌러 읽어보세요.",
    'h667_freq_b':
        "동그라미 옆의 분홍 배지: 눌러서 답하세요.",
    'h667_priv_b':
        "다른 사람에게는 집에서 약 1 km 떨어진 곳에 보여요. 주소는 절대 보이지 않아요.",
    'h667_wave_t':
        "강아지가 불러요",
    'h667_wave_b':
        "친구가 산책 중인가요? 메뉴의 강아지 주변에 하얀 물결이 움직여요. 내가 라이브 중이면 초록색이에요. 둘 다라면 두 색이 모두 보여요.",
    'h667_wave_me':
        "내가 라이브 중: 초록색 물결",
    'h667_wave_friend':
        "친구가 라이브 중: 하얀 물결",
    'h667_wave_tap':
        "강아지를 누르면 라이브 중인 친구가 보이고, 직접 고를 수 있어요. 고르지 않으면 지도는 내 위치에 있어요.",
    'h667_wave_set':
        "이 신호는 여기서 바꿀 수 있어요: {path}.",
    'h667_walk_b':
        "한 번 누르면 친구들이 실시간으로 따라오고 시간이 흘러요. 다시 누르면 누가 따라오는지 보거나 멈출 수 있어요.",
    'h667_quick_b':
        "지도 아래쪽에 있는 같은 버튼, 더 크게.",
    'h667_pill_t':
        "왼쪽 위의 알약 버튼",
    'h667_pill_b':
        "초록색: 라이브 중. 얼마나 됐는지, 몇 명이 따라오는지 보여요.",
    'h667_flive_t':
        "라이브 중인 친구",
    'h667_flive_b':
        "실시간으로 움직여요. 따라가면 빛이 라즈베리색으로 바뀌어요.",
    'h667_lost_t':
        "신호 끊김",
    'h667_lost_b':
        "동그라미가 흐려지고 마지막으로 확인된 곳에 남아요.",
    'h667_act_left':
        "왼쪽",
    'h667_act_right':
        "오른쪽",
    'h667_act_top':
        "위쪽",
    'h667_act_opt':
        "옵션 안에서",
    'h667_act_mine':
        "내 마음대로",
    'h667_locate_b':
        "지도를 내 위치로 맞춰요.",
    'h667_zoom_b':
        "가까이, 멀리. 두 손가락으로도 돼요.",
    'h667_everyone_b':
        "회원을 보이거나 숨겨요. 라이브 중인 친구는 계속 보여요.",
    'h667_walk_short':
        "친구들에게 나를 라이브로 보여줘요.",
    'h667_requests_b':
        "내 근처에서 찾고 있는 반려인 수예요. 누르면 목록이 열려요.",
    'h667_help_b':
        "이 페이지를 열어요.",
    'h667_search_b':
        "이름을 입력하면 지도가 그곳으로 가요.",
    'h667_refresh_b':
        "주변의 모든 것을 새로 불러와요.",
    'h667_options_b':
        "보고 싶은 것을 고르세요: 친구, 펫시터, 장소, 제보…",
    'h667_friends_b':
        "내 친구들과 받은 요청이에요.",
    'h667_subs_b':
        "지금 이용 중인 구독과 추가할 수 있는 구독이에요.",
    'h667_custom_b':
        "좋아하는 버튼만, 원하는 순서로.",
    'h667_bars_t':
        "옆 손잡이",
    'h667_bars_b':
        "막대를 화면 가장자리로 넣어요. 다시 누르면 돌아와요.",
    'h667_fade_t':
        "시원하게 보이는 지도",
    'h667_rep_lead':
        "'{report}'를 누르고, 위치를 찍고, 보내세요. 이웃에게 48시간 동안 보여요.",
    'h667_rep_red':
        "위험",
    'h667_rep_orange':
        "주의",
    'h667_rep_blue':
        "정보",
    'h667_rep_all':
        "구독 여부와 상관없이 모두가 모든 제보를 봐요.",
    'h667_rep_fresh':
        "동그라미 주변의 빛: 2시간 이내에 제보됐어요.",
    'h667_rep_free_t':
        "위험 제보는 무료",
    'h667_rep_free_b':
        "독극물, 덫, 공격적인 개, 발견한 동물… 제한 없이 제보하세요.",
    'h667_rep_lost_t':
        "잃어버린 동물",
    'h667_rep_lost_b':
        "무료, 한 번에 알림 하나. 구독하면 여러 개.",
    'h667_rep_small_t':
        "작은 불편",
    'h667_rep_small_b':
        "배설물, 공사, 고장 난 급수대: 일주일에 1번. 구독하면 무제한.",
    'h667_rep_sam_t':
        "착한 이웃",
    'h667_rep_sam_b':
        "이웃 3명이 내 위험 제보를 확인하면 Premium 24시간을 드려요.",
    'h667_places_lead':
        "물방울은 장소예요. 색으로 종류를 알 수 있어요.",
    'h667_spot_b':
        "회원이 공유한 좋은 장소예요: 검정과 금색 물방울. 가까이 보면 이름이 나와요.",
    'h667_gold_t':
        "골드 PawSpot",
    'h667_gold_b':
        "커뮤니티가 인정했어요.",
    'h667_pgroup_t':
        "숫자가 보이나요?",
    'h667_pgroup_b':
        "같은 곳에 여러 장소가 있어요. 누르면 지도가 확대돼요.",
    'h667_plush_b':
        "산책하는 동안 공원에 인형이 숨어 있어요. 30 m 안으로 다가가면 내 것! 발밑을 조심하세요.",
    'h667_p20':
        "인형 하나마다, 하루 2개까지",
    'h667_p200':
        "아주 드문 황금 인형, PawBoost 24시간 포함",
    'h667_p500':
        "인형 5개를 모두 모으면",
    'h667_p7':
        "7일 연속 하루에 인형 하나",
    'h667_month_b':
        "매달 인형 5개가 새 옷을 입어요. 모두 잡으면 +500 PawPoints와 이달의 배지를 받아요.",
    'h667_ranks_b':
        "많이 움직일수록 올라가요. 포인트를 써도 등급은 내려가지 않아요.",
    'h667_earn_b':
        "산책 완료 +15, 인형 +20, PawSpot +10. PawBoost나 구독 일수로 바꾸세요.",
    'h667_pins_b':
        "금, 은, 동: 순위표 상위 3명. 마지막 하나는 단 하나뿐: 최초의 앰배서더.",
    'h667_x2_b':
        "모든 포인트가 두 배예요.",
    'h667_money':
        "재미로 하는 거예요: 포인트는 돈으로 바꿀 수 없어요.",
    'h667_pro_b':
        "펫시터나 산책 도우미인가요? 이웃에게 내 페이지를 보내세요: hopetsit.com/s/camille. 요금을 보고 예약할 수 있어요.",
    'h667_pioneer_b':
        "25 km 안에 다른 사람이 없나요? 배지는 내 것!",
    'h667_free_b':
        "지도, 친구와의 라이브, 위험 제보, 첫 PawSpot 3개, 친구에게 가는 길.",
    'h667_pf_b':
        "모든 장소로 가는 길찾기, 산책 기록, 최대 5명 가족 요금제.",
    'h667_ps_b':
        "PawSpot 무제한, 길찾기, 잃어버린 동물 알림 여러 개.",
    'h667_pp_b':
        "PawFollow와 PawSpot을 한 번에, 무제한 채팅, 왕관과 두 배 포인트.",
    'h667_q1':
        "친구가 안 보여요",
    'h667_a1':
        "옵션에서 '{friends}'를 켜세요. 친구가 요청을 수락했는지, '{hidden}' 상태가 아닌지 확인하세요.",
    'h667_q2':
        "지도에 아무도 없어요",
    'h667_a2':
        "필터가 켜져 있을 수 있어요: 지도 위쪽의 '{all}'를 누르세요.",
    'h667_q3':
        "버튼이 사라졌어요",
    'h667_a3':
        "막대가 들어가 있을 수 있어요: 화면 가장자리의 손잡이를 누르세요. 아니면 '{custom}'을 여세요.",
  },
  'ja': <String, String>{
    'h667_title':
        "ひと目でわかるPawMap",
    'h667_sub':
        "だれがいる？だれがお散歩中？どこへ行く？ぜんぶ地図にあります。",
    'h667_tip':
        "地図のボタンを長押しすると、使い方を教えてくれます。",
    'h667_st1':
        "ピンをタップすると、プロフィールが開きます。",
    'h667_st2':
        "散歩を始めると、友だちがライブで見守れます。",
    'h667_st3':
        "危険を見つけたら報告。ご近所に伝わります。",
    'h667_s_see':
        "人",
    'h667_s_live':
        "ライブ",
    'h667_s_act':
        "ボタン",
    'h667_s_reports':
        "報告",
    'h667_s_places':
        "場所",
    'h667_s_plush':
        "ぬいぐるみ",
    'h667_s_ranks':
        "PawPointsとランク",
    'h667_s_pro':
        "お客さんを連れてこよう",
    'h667_s_subs':
        "無料とサブスク",
    'h667_see_lead':
        "丸は人です。色でプロフィールがわかります。",
    'h667_me_t':
        "あなた",
    'h667_me_b':
        "あなたの丸には「{me}」と書かれ、プロフィールの色です。",
    'h667_friend_t':
        "友だち",
    'h667_friend_b':
        "写真にピンクの輪と小さなハート。緑の点はオンラインのしるし。",
    'h667_duo_t':
        "複数のプロフィール",
    'h667_duo_b':
        "1つの丸にいくつもの色。タップすると料金が開きます。",
    'h667_group_t':
        "グループ",
    'h667_group_b':
        "数字は人数です。タップすると地図が拡大します。",
    'h667_avail_b':
        "丸の左下にある緑の点です。",
    'h667_crown_t':
        "王冠",
    'h667_crown_b':
        "Paw Premium会員です。",
    'h667_boost_t':
        "青い光とロケット",
    'h667_boost_b':
        "PawBoostで目立つプロフィールです。",
    'h667_follow_t':
        "ラズベリー色の光",
    'h667_follow_b':
        "PawFollowの会員か、あなたがライブで追っている人です。",
    'h667_verif_b':
        "青いチェックはプロフィールにあります。HoPetSitが身分証を確認しました。",
    'h667_req_t':
        "依頼",
    'h667_req_b':
        "飼い主さんが近くで人を探しています。吹き出しをタップして読みましょう。",
    'h667_freq_b':
        "丸の横のピンクのバッジをタップして返事しましょう。",
    'h667_priv_b':
        "ほかの人には自宅から約1 km離れた場所に見えます。住所は決して出ません。",
    'h667_wave_t':
        "子犬が呼んでいます",
    'h667_wave_b':
        "友だちがお散歩中？メニューの子犬のまわりで白い波が動きます。あなたがライブ中なら緑です。両方なら、二つの色が見えます。",
    'h667_wave_me':
        "あなたがライブ中：緑の波",
    'h667_wave_friend':
        "友だちがライブ中：白い波",
    'h667_wave_tap':
        "子犬をタップすると、ライブ中の友だちが見えて選べます。選ばなければ、地図は自分の場所のままです。",
    'h667_wave_set':
        "この合図はここで変えられます：{path}。",
    'h667_walk_b':
        "1回タップで友だちがライブで見守り、タイマーが動きます。もう一度タップすると、だれが見ているかを確認したり、止めたりできます。",
    'h667_quick_b':
        "同じボタンの大きい版。地図の下にあります。",
    'h667_pill_t':
        "左上のピル型ボタン",
    'h667_pill_b':
        "緑ならライブ中。経過時間と、見守っている人数がわかります。",
    'h667_flive_t':
        "ライブ中の友だち",
    'h667_flive_b':
        "リアルタイムで動きます。追うと光がラズベリー色になります。",
    'h667_lost_t':
        "信号が途切れたとき",
    'h667_lost_b':
        "丸が薄くなり、最後にわかった場所に残ります。",
    'h667_act_left':
        "左側",
    'h667_act_right':
        "右側",
    'h667_act_top':
        "上側",
    'h667_act_opt':
        "オプションの中",
    'h667_act_mine':
        "自分好みに",
    'h667_locate_b':
        "地図を自分の位置に戻します。",
    'h667_zoom_b':
        "近づく、遠ざかる。2本の指でもできます。",
    'h667_everyone_b':
        "メンバーを表示・非表示にします。ライブ中の友だちは見えたままです。",
    'h667_walk_short':
        "友だちにライブで見えるようになります。",
    'h667_requests_b':
        "近くで探している飼い主さんの数です。タップで一覧が開きます。",
    'h667_help_b':
        "このページを開きます。",
    'h667_search_b':
        "名前を入れると、地図がそこへ移動します。",
    'h667_refresh_b':
        "まわりの情報をすべて読み込み直します。",
    'h667_options_b':
        "見たいものを選べます：友だち、シッター、場所、報告…",
    'h667_friends_b':
        "友だちと、届いた申請です。",
    'h667_subs_b':
        "いまのサブスクと、追加できるものです。",
    'h667_custom_b':
        "お気に入りのボタンを、好きな順番で。",
    'h667_bars_t':
        "サイドのタブ",
    'h667_bars_b':
        "バーを画面の端にしまいます。もう一度タップすると戻ります。",
    'h667_fade_t':
        "すっきり見やすい地図",
    'h667_rep_lead':
        "「{report}」をタップし、場所を決めて送信。ご近所に48時間表示されます。",
    'h667_rep_red':
        "危険",
    'h667_rep_orange':
        "注意",
    'h667_rep_blue':
        "お知らせ",
    'h667_rep_all':
        "サブスクの有無に関係なく、全員がすべての報告を見られます。",
    'h667_rep_fresh':
        "丸のまわりの光は、2時間以内の報告のしるしです。",
    'h667_rep_free_t':
        "危険の報告は無料",
    'h667_rep_free_b':
        "毒、わな、攻撃的な犬、保護した動物… 何度でも報告できます。",
    'h667_rep_lost_t':
        "迷子のペット",
    'h667_rep_lost_b':
        "無料で一度に1件。サブスクなら複数出せます。",
    'h667_rep_small_t':
        "ちょっとした困りごと",
    'h667_rep_small_b':
        "フン、工事、壊れた水飲み場：週に1件。サブスクなら無制限。",
    'h667_rep_sam_t':
        "親切なご近所さん",
    'h667_rep_sam_b':
        "危険の報告を3人が確認すると、Premiumを24時間プレゼント。",
    'h667_places_lead':
        "しずくは場所です。色で種類がわかります。",
    'h667_spot_b':
        "メンバーが教えてくれた素敵な場所。黒と金のしずくです。近づくと名前が出ます。",
    'h667_gold_t':
        "ゴールドPawSpot",
    'h667_gold_b':
        "コミュニティのお墨つきです。",
    'h667_pgroup_t':
        "数字があるとき",
    'h667_pgroup_b':
        "同じ所に場所がいくつもあります。タップすると地図が拡大します。",
    'h667_plush_b':
        "散歩中、公園にぬいぐるみが隠れています。30 m以内に近づけば、あなたのもの。足元に気をつけて！",
    'h667_p20':
        "ぬいぐるみ1つにつき、1日2つまで",
    'h667_p200':
        "とても珍しい金色、PawBoost 24時間つき",
    'h667_p500':
        "5つのぬいぐるみをそろえると",
    'h667_p7':
        "1日1つを7日間続けると",
    'h667_month_b':
        "毎月、5つのぬいぐるみが着替えます。ぜんぶつかまえると+500 PawPointsと今月のバッジがもらえます。",
    'h667_ranks_b':
        "動くほどランクが上がります。ポイントを使っても下がりません。",
    'h667_earn_b':
        "散歩完了 +15、ぬいぐるみ +20、PawSpot +10。PawBoostやサブスクの日数と交換できます。",
    'h667_pins_b':
        "金・銀・銅はランキングの上位3人。最後の1つは世界に1つ、最初のアンバサダーです。",
    'h667_x2_b':
        "ポイントがすべて2倍になります。",
    'h667_money':
        "お楽しみのためのものです。ポイントはお金になりません。",
    'h667_pro_b':
        "シッターや散歩代行の方は、自分のページをご近所に送りましょう：hopetsit.com/s/camille。料金を見て予約してもらえます。",
    'h667_pioneer_b':
        "25 km以内にほかにだれもいない？バッジはあなたのものです。",
    'h667_free_b':
        "地図、友だちとのライブ、危険の報告、最初の3つのPawSpot、友だちまでのルート。",
    'h667_pf_b':
        "すべての場所へのルート、散歩の履歴、5人までの家族プラン。",
    'h667_ps_b':
        "PawSpot無制限、ルート、迷子のお知らせを複数。",
    'h667_pp_b':
        "PawFollowとPawSpotをまとめて。チャット無制限、王冠、ポイント2倍。",
    'h667_q1':
        "友だちが見えません",
    'h667_a1':
        "オプションで「{friends}」をオンにしましょう。申請が承認されているか、「{hidden}」になっていないかも確認してください。",
    'h667_q2':
        "地図にだれもいません",
    'h667_a2':
        "フィルターがオンかもしれません。地図の上の「{all}」をタップしてください。",
    'h667_q3':
        "ボタンが消えました",
    'h667_a3':
        "バーがしまわれているかもしれません。画面の端のタブをタップしてください。なければ「{custom}」を開きましょう。",
  },
  'pl': <String, String>{
    'h667_title':
        "PawMap w mgnieniu oka",
    'h667_sub':
        "Kto jest obok, kto jest na spacerze, dokąd pójść: wszystko jest na mapie.",
    'h667_tip':
        "Przytrzymaj przycisk na mapie: powie ci, do czego służy.",
    'h667_st1':
        "Dotknij pinezki: otworzy się profil.",
    'h667_st2':
        "Wyrusz na Spacer: znajomi śledzą cię na żywo.",
    'h667_st3':
        "Zagrożenie? Zgłoś je: okolica zostanie ostrzeżona.",
    'h667_s_see':
        "Ludzie",
    'h667_s_live':
        "Na żywo",
    'h667_s_act':
        "Przyciski",
    'h667_s_reports':
        "Zgłoszenia",
    'h667_s_places':
        "Miejsca",
    'h667_s_plush':
        "Pluszaki",
    'h667_s_ranks':
        "PawPoints i rangi",
    'h667_s_pro':
        "Przyprowadź klientów",
    'h667_s_subs':
        "Za darmo czy abonament",
    'h667_see_lead':
        "Kółko to osoba. Kolor mówi, jaki ma profil.",
    'h667_me_t':
        "Ty",
    'h667_me_b':
        "Na twoim kółku jest „{me}”, w kolorze twojego profilu.",
    'h667_friend_t':
        "Znajomy",
    'h667_friend_b':
        "Jego zdjęcie, różowa obwódka i małe serce. Zielona kropka: jest online.",
    'h667_duo_t':
        "Kilka profili",
    'h667_duo_b':
        "Jedno kółko, kilka kolorów. Dotknij: pokażą się ceny.",
    'h667_group_t':
        "Grupa",
    'h667_group_b':
        "Liczba mówi, ile jest osób. Dotknij: mapa się przybliży.",
    'h667_avail_b':
        "Zielona kropka po lewej na dole kółka.",
    'h667_crown_t':
        "Korona",
    'h667_crown_b':
        "Członek Paw Premium.",
    'h667_boost_t':
        "Niebieska poświata i rakieta",
    'h667_boost_b':
        "Profil wyróżniony dzięki PawBoost.",
    'h667_follow_t':
        "Malinowa poświata",
    'h667_follow_b':
        "Ta osoba ma PawFollow albo śledzisz ją na żywo.",
    'h667_verif_b':
        "Niebieski znaczek jest na profilu: HoPetSit sprawdził dokument tożsamości.",
    'h667_req_t':
        "Prośba o opiekę",
    'h667_req_b':
        "Właściciel szuka kogoś w pobliżu. Dotknij dymka, żeby przeczytać.",
    'h667_freq_b':
        "Różowa plakietka obok kółka: dotknij, żeby odpowiedzieć.",
    'h667_priv_b':
        "Inni widzą cię około 1 km od domu. Nigdy twojego adresu.",
    'h667_wave_t':
        "Szczeniak cię woła",
    'h667_wave_b':
        "Znajomy wyszedł na spacer? Wokół szczeniaka w menu poruszają się białe fale. Gdy to ty jesteś na żywo, są zielone. Oboje? Widzisz dwa kolory.",
    'h667_wave_me':
        "Jesteś na żywo: zielone fale",
    'h667_wave_friend':
        "Znajomy jest na żywo: białe fale",
    'h667_wave_tap':
        "Dotknij szczeniaka: widzisz, kto jest na żywo, i wybierasz. W przeciwnym razie mapa zostaje na tobie.",
    'h667_wave_set':
        "Ten sygnał ustawisz tutaj: {path}.",
    'h667_walk_b':
        "Jedno dotknięcie: znajomi śledzą cię na żywo, a stoper działa. Dotknij jeszcze raz, żeby zobaczyć, kto cię śledzi, albo zatrzymać.",
    'h667_quick_b':
        "Ten sam, tylko większy, na dole mapy.",
    'h667_pill_t':
        "Pigułka w lewym górnym rogu",
    'h667_pill_b':
        "Zielona: jesteś na żywo. Pokazuje, od kiedy i ile osób cię śledzi.",
    'h667_flive_t':
        "Znajomy na żywo",
    'h667_flive_b':
        "Porusza się w czasie rzeczywistym. Śledź go: jego poświata zrobi się malinowa.",
    'h667_lost_t':
        "Utracony sygnał",
    'h667_lost_b':
        "Jego kółko blednie i zostaje w ostatnim znanym miejscu.",
    'h667_act_left':
        "Po lewej",
    'h667_act_right':
        "Po prawej",
    'h667_act_top':
        "Na górze",
    'h667_act_opt':
        "W opcjach",
    'h667_act_mine':
        "Po twojemu",
    'h667_locate_b':
        "Wyśrodkowuje mapę na tobie.",
    'h667_zoom_b':
        "Bliżej, dalej. Dwa palce też działają.",
    'h667_everyone_b':
        "Pokazuje lub ukrywa członków. Znajomi na żywo zostają widoczni.",
    'h667_walk_short':
        "Włącza cię na żywo dla znajomych.",
    'h667_requests_b':
        "Ilu właścicieli szuka w pobliżu. Dotknij, żeby zobaczyć listę.",
    'h667_help_b':
        "Otwiera tę stronę.",
    'h667_search_b':
        "Wpisz nazwę: mapa tam poleci.",
    'h667_refresh_b':
        "Wczytuje na nowo wszystko dookoła.",
    'h667_options_b':
        "Wybierz, co chcesz widzieć: znajomych, opiekunów, miejsca, zgłoszenia…",
    'h667_friends_b':
        "Twoi znajomi i otrzymane zaproszenia.",
    'h667_subs_b':
        "Co już masz i co możesz dodać.",
    'h667_custom_b':
        "Zostaw ulubione przyciski, w swojej kolejności.",
    'h667_bars_t':
        "Boczne zakładki",
    'h667_bars_b':
        "Chowa pasek przy krawędzi ekranu. Dotknij jeszcze raz: wróci.",
    'h667_fade_t':
        "Mapa bez zasłaniania",
    'h667_rep_lead':
        "Dotknij „{report}”, ustaw punkt, wyślij. Sąsiedzi widzą to przez 48 h.",
    'h667_rep_red':
        "Zagrożenie",
    'h667_rep_orange':
        "Uwaga",
    'h667_rep_blue':
        "Info",
    'h667_rep_all':
        "Każdy widzi wszystkie zgłoszenia, z abonamentem lub bez.",
    'h667_rep_fresh':
        "Poświata wokół kółka: zgłoszono mniej niż 2 h temu.",
    'h667_rep_free_t':
        "Zagrożenie? Za darmo",
    'h667_rep_free_b':
        "Trucizna, pułapka, agresywny pies, znalezione zwierzę… Zgłaszaj bez limitu.",
    'h667_rep_lost_t':
        "Zaginione zwierzę",
    'h667_rep_lost_b':
        "Za darmo, jeden alert naraz. Więcej z abonamentem.",
    'h667_rep_small_t':
        "Drobne kłopoty",
    'h667_rep_small_b':
        "Kupa, roboty, zepsute poidło: 1 na tydzień. Bez limitu z abonamentem.",
    'h667_rep_sam_t':
        "Dobry Samarytanin",
    'h667_rep_sam_b':
        "3 sąsiadów potwierdzi twoje zagrożenie? 24 h Premium w prezencie.",
    'h667_places_lead':
        "Kropla to miejsce. Kolor mówi, jakie.",
    'h667_spot_b':
        "Fajne miejsce od członka społeczności: czarno-złota kropla. Z bliska widać nazwę.",
    'h667_gold_t':
        "Złoty PawSpot",
    'h667_gold_b':
        "Potwierdzony przez społeczność.",
    'h667_pgroup_t':
        "Widzisz liczbę?",
    'h667_pgroup_b':
        "Kilka miejsc w jednym punkcie. Dotknij: mapa się przybliży.",
    'h667_plush_b':
        "Podczas Spaceru w parkach chowają się pluszaki. Podejdź bliżej niż 30 m i jest twój. Patrz pod nogi!",
    'h667_p20':
        "każdy pluszak, 2 dziennie",
    'h667_p200':
        "złoty, bardzo rzadki, z 24 h PawBoost",
    'h667_p500':
        "wszystkie 5 pluszaków",
    'h667_p7':
        "jeden pluszak dziennie przez 7 dni z rzędu",
    'h667_month_b':
        "Co miesiąc 5 pluszaków zmienia strój. Złap wszystkie: +500 PawPoints i odznaka miesiąca.",
    'h667_ranks_b':
        "Im więcej się ruszasz, tym wyżej jesteś. Wydawanie punktów nigdy cię nie cofa.",
    'h667_earn_b':
        "Spacer ukończony +15, pluszak +20, PawSpot +10. Wymień je na PawBoost albo dni abonamentu.",
    'h667_pins_b':
        "Złoto, srebro, brąz: pierwsza trójka rankingu. Ostatni jest jedyny: pierwszy w historii Ambasador.",
    'h667_x2_b':
        "Wszystkie twoje punkty liczą się podwójnie.",
    'h667_money':
        "To tylko zabawa: punkty nie są warte pieniędzy.",
    'h667_pro_b':
        "Opiekujesz się zwierzętami lub wyprowadzasz psy? Wyślij sąsiadom swoją stronę: hopetsit.com/s/camille. Zobaczą ceny i zarezerwują.",
    'h667_pioneer_b':
        "Nikogo innego w promieniu 25 km? Odznaka jest twoja.",
    'h667_free_b':
        "Mapa, na żywo ze znajomymi, zagrożenia, pierwsze 3 PawSpoty i trasa do znajomych.",
    'h667_pf_b':
        "Trasy do wszystkich miejsc, historia spacerów, plan Rodzina do 5 osób.",
    'h667_ps_b':
        "PawSpoty bez limitu, trasy, kilka alertów o zaginionych.",
    'h667_pp_b':
        "PawFollow i PawSpot razem, czat bez limitu, korona i podwójne punkty.",
    'h667_q1':
        "Nie widzę znajomego",
    'h667_a1':
        "Włącz „{friends}” w opcjach. Sprawdź, czy przyjął zaproszenie i czy nie ma ustawienia „{hidden}”.",
    'h667_q2':
        "Na mapie nikogo nie ma",
    'h667_a2':
        "Może działa filtr: dotknij „{all}” na górze mapy.",
    'h667_q3':
        "Zniknął przycisk",
    'h667_a3':
        "Może pasek jest schowany: dotknij zakładki przy krawędzi ekranu. Jeśli nie, otwórz „{custom}”.",
  },
};
