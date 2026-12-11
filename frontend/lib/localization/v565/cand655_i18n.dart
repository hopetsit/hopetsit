// 655 (PAM, 05/12/2026) — feuille « Tes candidats » : petite carte en haut
// (positions approximatives) et liste courte (ligne repliée, dépliée en place).
const Map<String, Map<String, String>> cand655I18n = <String, Map<String, String>>{
  'fr': <String, String>{
    'pawmap655_you_get': "Tu reçois {price}",
    'pawmap655_requests_near': "Demandes près de moi ({n})",
    'pawmap655_requests_one': "1 demande autour",
    'post655_request_of': "Demande de {name}",
    'post655_about_name': "À propos de {name}",
    'post655_add_photo': "Ajoute une photo",
    'ux655_see_request': "Voir la demande",
    'ux655_write_to': "Écrire à {name}",
    'ux655_request_gone': "Cette demande n'est plus en ligne.",
    'ux655_offer_title_net': "{name} te propose {amount}",
    'ux655_offer_instead': "Au lieu de {current}.",
    'bk655_to_pay': "À payer",
    'bk655_awaiting_pay': "Paiement attendu",
    'fees655_included': "Prix que tu paies, frais de service compris",
    'cand655_profile': "Voir le profil",
    'cand655_talk': "Lui parler",
    'cand655_map_label': "Carte de tes candidats",
    'cand655_map_hint': "Positions approximatives : jamais l'adresse exacte d'un candidat",
    'cand655_open': "Voir le détail de {name}",
    'cand655_close': "Replier",
    'cand655_oe_invalid': "Écris un montant, par exemple {example}.",
    'cand655_oe_pending': "Ta proposition attend déjà la réponse de {name}, jusqu'au {date}.",
    'cand655_oe_pending_nodate': "Ta proposition attend déjà la réponse de {name}.",
    'cand655_oe_max': "Tu as déjà fait 2 propositions à {name}. Tu peux retenir sa candidature à {price} ou lui écrire.",
    'cand655_oe_max_noprice': "Tu as déjà fait 2 propositions à {name}. Tu peux retenir sa candidature au prix actuel ou lui écrire.",
    'cand655_oe_negotiated': "{name} a déjà accepté ton prix : {price}.",
    'cand655_oe_negotiated_noprice': "{name} a déjà accepté ton prix.",
    'cand655_oe_dates': "Ajoute d'abord les dates de ta demande : le prix en dépend.",
    'cand655_oe_noprice': "Le prix de {name} n'est pas encore fixé. Écris-lui pour le connaître.",
    'cand655_oe_outdated': "Le prix de {name} vient de changer. Regarde le nouveau total.",
    'cand655_oe_closed': "Ta demande n'est plus ouverte (date passée ou demande fermée) : la proposition n'est plus possible.",
    'cand655_oe_notpending': "{name} n'est plus disponible pour cette demande.",
    'cand655_oe_blocked': "Tu ne peux plus échanger avec {name}.",
    'cand655_oe_disabled': "La proposition de prix n'est pas disponible pour le moment.",
    'cand655_oe_gone': "Cette candidature n'existe plus. Recharge la page.",
    'cand655_oe_network': "La proposition n'est pas partie. Réessaie dans un instant.",
    'cand655_offer_until': "Réponse de {name} au plus tard le {date}",
    'cand655_choose_title': "Choisir {name} ?",
    'cand655_choose_dates': "Pour {dates}.",
    'cand655_choose_pay': "Tu paies à l'écran suivant ({price}).",
    'cand655_choose_pay_noprice': "Tu paies à l'écran suivant.",
    'cand655_choose_nodebit': "Tant que tu n'as pas payé, rien n'est débité.",
    'cand655_choose_current': "Choisir",
    'cand655_bn_one': "{name} a répondu",
    'cand655_bn_sitters': "{n} gardiens ont répondu",
    'cand655_bn_walkers': "{n} promeneurs ont répondu",
    'cand655_bn_mixed': "{n} réponses",
    'cand655_bn_cta': "Voir mes {n} candidats",
    'cand655_bn_cta_one': "Voir sa candidature",
    'cand655_bn_from': "dès {price}",
    'cand655_bn_nearest': "le plus proche à {km} km",
    'cand655_bn_at': "à {km} km",
    'cand655_reach_sitters': "{n} gardiens prévenus",
    'cand655_reach_sitter1': "1 gardien prévenu",
    'cand655_reach_walkers': "{n} promeneurs prévenus",
    'cand655_reach_walker1': "1 promeneur prévenu",
    'cand655_hero_cands': "{n} candidats",
    'cand655_hero_cand1': "1 candidat",
    'cand655_hero_cand0': "pas encore de candidat",
    'cand655_pf_choose': "Choisir {name}",
    'cand655_pf_back': "Mes candidats",
    'cand655_pay_sitter': "Gardien {name}",
    'cand655_pay_walker': "Promeneur {name}",
    'cand655_pay_free72': "annulation gratuite 72 h",
    'cand655_pay_nothing': "Rien n'a été débité. Ta réservation avec {name} t'attend : tu peux payer depuis l'accueil.",
    'cand655_pay_nothing_noname': "Rien n'a été débité. Tu peux payer depuis l'accueil.",
    'cand655_pay_nothing_title': "Paiement non terminé",
    'cand655_pay_failed': "Le paiement n'est pas passé : rien n'a été débité. Réessaie, ou essaie une autre carte.",
    'post655_next': "C'est parti ! {name} compare les profils : on te prévient dès que ta candidature est retenue.",
    'post655_withdraw': "Retirer ma candidature",
    'post655_km': "à {km} km",
    'post655_dist': "à {d}", // 655 lot 8 — même chiffre que la PawMap (« 500 m », « 3.8 km »)
    'cand655_hero_multi': "{c} sur tes {k} demandes",
    'home655_requests_one': "1 demande",
    'home655_requests_n': "{n} demandes",
    'post655_see': "Voir",
    'post655_applied': "Candidature envoyée",
    'post655_chosen_line': "{name} a retenu ta candidature · paiement attendu",
    'post655_chosen_title': "{name} a retenu ta candidature !",
    'post655_chosen_sub': "Paiement attendu : on te prévient dès qu'il est fait.",
    'lot9_ask_name': "Demander à {name}", // lot 9
    'lot9_publish_all_sitters': "Publier pour tous les gardiens", // lot 9
    'lot9_publish_all_walkers': "Publier pour tous les promeneurs", // lot 9
    'lot9_filter_pets': "Animaux", // lot 9
    'lot9_filter_walks': "Balades", // lot 9
    'lot9_filter_dates': "Dates", // lot 9
    'mp655_after_booking': "Lieu de rendez-vous communiqué après la réservation", // BOB 06/12 — meetingPointHidden655
    'cand661_no_pitch': "{name} n'a pas encore écrit de présentation. Écris-lui pour faire connaissance.", // 661
    'cand661_total_all_in': "total, frais compris", // 661
    'cand661_write': "Écrire", // 661
    'cand661_more': "Plus de détails", // 661
    'event661_new_request': "Nouvelle demande", // 661
    'event661_application': "Candidature", // 661
    'event661_price_offer': "Proposition de prix", // 661
    'event661_payment': "Paiement", // 661
    'event661_meeting': "Rendez-vous et code", // 661
    'event661_pet_return': "Retour de l'animal", // 661
    'event661_message': "Message", // 661
    'event661_done': "Terminé", // 661
    'event661_state_action': "À faire", // 661
    'event661_state_confirmed': "Confirmé", // 661
    'cand661_offer_err_same': "C'est déjà le prix actuel ({price}) : propose un autre montant.", // 661
    'cand661_offer_err_same_noprice': "C'est déjà le prix actuel : propose un autre montant.", // 661
    'cand661_offer_err_too_high': "Ce prix est trop élevé : propose au plus {max}.", // 661
    'cand661_offer_range': "Entre {min} et {max}, frais compris. Tu peux proposer plus ou moins. {name} accepte ou refuse, et on te le dit tout de suite.", // 661
    'cand661_offer_you_pay': "Total que tu paieras : {price}", // 661
    'cand661_offer_net': "{name} touchera : {price} (frais de service déduits)", // 661
  },
  'en': <String, String>{
    'pawmap655_you_get': "You get {price}",
    'pawmap655_requests_near': "Requests near me ({n})",
    'pawmap655_requests_one': "1 request nearby",
    'post655_request_of': "Request from {name}",
    'post655_about_name': "About {name}",
    'post655_add_photo': "Add a photo",
    'ux655_see_request': "See the request",
    'ux655_write_to': "Message {name}",
    'ux655_request_gone': "This request is no longer online.",
    'ux655_offer_title_net': "{name} offers you {amount}",
    'ux655_offer_instead': "Instead of {current}.",
    'bk655_to_pay': "To pay",
    'bk655_awaiting_pay': "Awaiting payment",
    'fees655_included': "Price you pay, service fee included",
    'cand655_profile': "See profile",
    'cand655_talk': "Talk to them",
    'cand655_map_label': "Map of your candidates",
    'cand655_map_hint': "Approximate locations: never a candidate's exact address",
    'cand655_open': "See {name}'s details",
    'cand655_close': "Collapse",
    'cand655_oe_invalid': "Enter an amount, for example {example}.",
    'cand655_oe_pending': "Your offer is already waiting for {name}'s answer, until {date}.",
    'cand655_oe_pending_nodate': "Your offer is already waiting for {name}'s answer.",
    'cand655_oe_max': "You've already made 2 offers to {name}. You can accept their application at {price} or write to them.",
    'cand655_oe_max_noprice': "You've already made 2 offers to {name}. You can accept their application at the current price or write to them.",
    'cand655_oe_negotiated': "{name} already accepted your price: {price}.",
    'cand655_oe_negotiated_noprice': "{name} already accepted your price.",
    'cand655_oe_dates': "First add the dates of your request: the price depends on them.",
    'cand655_oe_noprice': "{name}'s price isn't set yet. Write to them to find out.",
    'cand655_oe_outdated': "{name}'s price just changed. Check the new total.",
    'cand655_oe_closed': "Your request is no longer open (date passed or request closed): an offer is no longer possible.",
    'cand655_oe_notpending': "{name} is no longer available for this request.",
    'cand655_oe_blocked': "You can no longer talk with {name}.",
    'cand655_oe_disabled': "Price offers aren't available right now.",
    'cand655_oe_gone': "This application no longer exists. Reload the page.",
    'cand655_oe_network': "Your offer wasn't sent. Try again in a moment.",
    'cand655_offer_until': "{name} answers by {date} at the latest",
    'cand655_choose_title': "Choose {name}?",
    'cand655_choose_dates': "For {dates}.",
    'cand655_choose_pay': "You pay on the next screen ({price}).",
    'cand655_choose_pay_noprice': "You pay on the next screen.",
    'cand655_choose_nodebit': "Nothing is charged until you pay.",
    'cand655_choose_current': "Choose",
    'cand655_bn_one': "{name} replied",
    'cand655_bn_sitters': "{n} sitters replied",
    'cand655_bn_walkers': "{n} walkers replied",
    'cand655_bn_mixed': "{n} replies",
    'cand655_bn_cta': "See my {n} candidates",
    'cand655_bn_cta_one': "See their application",
    'cand655_bn_from': "from {price}",
    'cand655_bn_nearest': "nearest {km} km away",
    'cand655_bn_at': "{km} km away",
    'cand655_reach_sitters': "{n} sitters notified",
    'cand655_reach_sitter1': "1 sitter notified",
    'cand655_reach_walkers': "{n} walkers notified",
    'cand655_reach_walker1': "1 walker notified",
    'cand655_hero_cands': "{n} candidates",
    'cand655_hero_cand1': "1 candidate",
    'cand655_hero_cand0': "no candidate yet",
    'cand655_pf_choose': "Choose {name}",
    'cand655_pf_back': "My candidates",
    'cand655_pay_sitter': "Sitter {name}",
    'cand655_pay_walker': "Walker {name}",
    'cand655_pay_free72': "free cancellation 72 h",
    'cand655_pay_nothing': "Nothing was charged. Your booking with {name} is waiting: you can pay from the home screen.",
    'cand655_pay_nothing_noname': "Nothing was charged. You can pay from the home screen.",
    'cand655_pay_nothing_title': "Payment not finished",
    'cand655_pay_failed': "The payment didn't go through: nothing was charged. Try again, or use another card.",
    'post655_next': "You're in! {name} is comparing profiles: we'll let you know as soon as your application is accepted.",
    'post655_withdraw': "Withdraw my application",
    'post655_km': "{km} km away",
    'post655_dist': "{d} away", // 655 lot 8 — même chiffre que la PawMap (« 500 m », « 3.8 km »)
    'cand655_hero_multi': "{c} across your {k} requests",
    'home655_requests_one': "1 request",
    'home655_requests_n': "{n} requests",
    'post655_see': "See",
    'post655_applied': "Application sent",
    'post655_chosen_line': "{name} accepted your application · payment pending",
    'post655_chosen_title': "{name} accepted your application!",
    'post655_chosen_sub': "Payment pending: we'll let you know as soon as it's done.",
    'lot9_ask_name': "Ask {name}", // lot 9
    'lot9_publish_all_sitters': "Post to all sitters", // lot 9
    'lot9_publish_all_walkers': "Post to all walkers", // lot 9
    'lot9_filter_pets': "Pets", // lot 9
    'lot9_filter_walks': "Walks", // lot 9
    'lot9_filter_dates': "Dates", // lot 9
    'mp655_after_booking': "Meeting point shared after booking", // BOB 06/12 — meetingPointHidden655
    'cand661_no_pitch': "{name} hasn't written an introduction yet. Send a message to get to know them.", // 661
    'cand661_total_all_in': "total, fees included", // 661
    'cand661_write': "Message", // 661
    'cand661_more': "More details", // 661
    'event661_new_request': "New request", // 661
    'event661_application': "Application", // 661
    'event661_price_offer': "Price offer", // 661
    'event661_payment': "Payment", // 661
    'event661_meeting': "Meeting & code", // 661
    'event661_pet_return': "Pet return", // 661
    'event661_message': "Message", // 661
    'event661_done': "Completed", // 661
    'event661_state_action': "To do", // 661
    'event661_state_confirmed': "Confirmed", // 661
    'cand661_offer_err_same': "That's already the current price ({price}): suggest a different amount.", // 661
    'cand661_offer_err_same_noprice': "That's already the current price: suggest a different amount.", // 661
    'cand661_offer_err_too_high': "That price is too high: suggest {max} at most.", // 661
    'cand661_offer_range': "Between {min} and {max}, fees included. You can offer more or less. {name} accepts or declines: you'll be notified.", // 661
    'cand661_offer_you_pay': "Total you'll pay: {price}", // 661
    'cand661_offer_net': "{name} will receive: {price} (after the service fee)", // 661
  },
  'es': <String, String>{
    'pawmap655_you_get': "Recibes {price}",
    'pawmap655_requests_near': "Solicitudes cerca de mí ({n})",
    'pawmap655_requests_one': "1 solicitud cerca",
    'post655_request_of': "Solicitud de {name}",
    'post655_about_name': "Sobre {name}",
    'post655_add_photo': "Añade una foto",
    'ux655_see_request': "Ver la solicitud",
    'ux655_write_to': "Escribir a {name}",
    'ux655_request_gone': "Esta solicitud ya no está publicada.",
    'ux655_offer_title_net': "{name} te propone {amount}",
    'ux655_offer_instead': "En lugar de {current}.",
    'bk655_to_pay': "Por pagar",
    'bk655_awaiting_pay': "Pago pendiente",
    'fees655_included': "Precio que pagas, gastos de servicio incluidos",
    'cand655_profile': "Ver perfil",
    'cand655_talk': "Hablarle",
    'cand655_map_label': "Mapa de tus candidatos",
    'cand655_map_hint': "Ubicaciones aproximadas: nunca la dirección exacta de un candidato",
    'cand655_open': "Ver el detalle de {name}",
    'cand655_close': "Plegar",
    'cand655_oe_invalid': "Escribe un importe, por ejemplo {example}.",
    'cand655_oe_pending': "Tu propuesta ya espera la respuesta de {name}, hasta el {date}.",
    'cand655_oe_pending_nodate': "Tu propuesta ya espera la respuesta de {name}.",
    'cand655_oe_max': "Ya hiciste 2 propuestas a {name}. Puedes aceptar su candidatura a {price} o escribirle.",
    'cand655_oe_max_noprice': "Ya hiciste 2 propuestas a {name}. Puedes aceptar su candidatura al precio actual o escribirle.",
    'cand655_oe_negotiated': "{name} ya aceptó tu precio: {price}.",
    'cand655_oe_negotiated_noprice': "{name} ya aceptó tu precio.",
    'cand655_oe_dates': "Añade primero las fechas de tu solicitud: el precio depende de ellas.",
    'cand655_oe_noprice': "El precio de {name} aún no está fijado. Escríbele para conocerlo.",
    'cand655_oe_outdated': "El precio de {name} acaba de cambiar. Mira el nuevo total.",
    'cand655_oe_closed': "Tu solicitud ya no está abierta (fecha pasada o solicitud cerrada): ya no se puede proponer.",
    'cand655_oe_notpending': "{name} ya no está disponible para esta solicitud.",
    'cand655_oe_blocked': "Ya no puedes hablar con {name}.",
    'cand655_oe_disabled': "La propuesta de precio no está disponible por ahora.",
    'cand655_oe_gone': "Esta candidatura ya no existe. Recarga la página.",
    'cand655_oe_network': "La propuesta no se envió. Inténtalo de nuevo en un momento.",
    'cand655_offer_until': "Respuesta de {name} a más tardar el {date}",
    'cand655_choose_title': "¿Elegir a {name}?",
    'cand655_choose_dates': "Para {dates}.",
    'cand655_choose_pay': "Pagas en la pantalla siguiente ({price}).",
    'cand655_choose_pay_noprice': "Pagas en la pantalla siguiente.",
    'cand655_choose_nodebit': "Mientras no pagues, no se cobra nada.",
    'cand655_choose_current': "Elegir",
    'cand655_bn_one': "{name} ha respondido",
    'cand655_bn_sitters': "{n} cuidadores han respondido",
    'cand655_bn_walkers': "{n} paseadores han respondido",
    'cand655_bn_mixed': "{n} respuestas",
    'cand655_bn_cta': "Ver mis {n} candidatos",
    'cand655_bn_cta_one': "Ver su candidatura",
    'cand655_bn_from': "desde {price}",
    'cand655_bn_nearest': "el más cercano a {km} km",
    'cand655_bn_at': "a {km} km",
    'cand655_reach_sitters': "{n} cuidadores avisados",
    'cand655_reach_sitter1': "1 cuidador avisado",
    'cand655_reach_walkers': "{n} paseadores avisados",
    'cand655_reach_walker1': "1 paseador avisado",
    'cand655_hero_cands': "{n} candidatos",
    'cand655_hero_cand1': "1 candidato",
    'cand655_hero_cand0': "aún sin candidatos",
    'cand655_pf_choose': "Elegir a {name}",
    'cand655_pf_back': "Mis candidatos",
    'cand655_pay_sitter': "Cuidador {name}",
    'cand655_pay_walker': "Paseador {name}",
    'cand655_pay_free72': "cancelación gratuita 72 h",
    'cand655_pay_nothing': "No se ha cobrado nada. Tu reserva con {name} te espera: puedes pagar desde el inicio.",
    'cand655_pay_nothing_noname': "No se ha cobrado nada. Puedes pagar desde el inicio.",
    'cand655_pay_nothing_title': "Pago no terminado",
    'cand655_pay_failed': "El pago no se ha realizado: no se ha cobrado nada. Vuelve a intentarlo o usa otra tarjeta.",
    'post655_next': "¡En marcha! {name} compara los perfiles: te avisaremos en cuanto acepten tu candidatura.",
    'post655_withdraw': "Retirar mi candidatura",
    'post655_km': "a {km} km",
    'post655_dist': "a {d}", // 655 lot 8 — même chiffre que la PawMap (« 500 m », « 3.8 km »)
    'cand655_hero_multi': "{c} en tus {k} solicitudes",
    'home655_requests_one': "1 solicitud",
    'home655_requests_n': "{n} solicitudes",
    'post655_see': "Ver",
    'post655_applied': "Candidatura enviada",
    'post655_chosen_line': "{name} ha aceptado tu candidatura · pago pendiente",
    'post655_chosen_title': "¡{name} ha aceptado tu candidatura!",
    'post655_chosen_sub': "Pago pendiente: te avisamos en cuanto se haga.",
    'lot9_ask_name': "Pedir a {name}", // lot 9
    'lot9_publish_all_sitters': "Publicar para todos los cuidadores", // lot 9
    'lot9_publish_all_walkers': "Publicar para todos los paseadores", // lot 9
    'lot9_filter_pets': "Animales", // lot 9
    'lot9_filter_walks': "Paseos", // lot 9
    'lot9_filter_dates': "Fechas", // lot 9
    'mp655_after_booking': "Punto de encuentro comunicado tras la reserva", // BOB 06/12 — meetingPointHidden655
    'cand661_no_pitch': "{name} aún no ha escrito su presentación. Escríbele para conoceros.", // 661
    'cand661_total_all_in': "total, gastos incluidos", // 661
    'cand661_write': "Escribir", // 661
    'cand661_more': "Más detalles", // 661
    'event661_new_request': "Nueva solicitud", // 661
    'event661_application': "Candidatura", // 661
    'event661_price_offer': "Propuesta de precio", // 661
    'event661_payment': "Pago", // 661
    'event661_meeting': "Cita y código", // 661
    'event661_pet_return': "Regreso del animal", // 661
    'event661_message': "Mensaje", // 661
    'event661_done': "Terminado", // 661
    'event661_state_action': "Pendiente", // 661
    'event661_state_confirmed': "Confirmado", // 661
    'cand661_offer_err_same': "Ya es el precio actual ({price}): propón otro importe.", // 661
    'cand661_offer_err_same_noprice': "Ya es el precio actual: propón otro importe.", // 661
    'cand661_offer_err_too_high': "Ese precio es demasiado alto: propón como máximo {max}.", // 661
    'cand661_offer_range': "Entre {min} y {max}, gastos incluidos. Puedes proponer más o menos. {name} acepta o rechaza: te avisamos.", // 661
    'cand661_offer_you_pay': "Total que pagarás: {price}", // 661
    'cand661_offer_net': "{name} recibirá: {price} (sin los gastos de servicio)", // 661
  },
  'de': <String, String>{
    'pawmap655_you_get': "Du erhältst {price}",
    'pawmap655_requests_near': "Anfragen in meiner Nähe ({n})",
    'pawmap655_requests_one': "1 Anfrage in der Nähe",
    'post655_request_of': "Anfrage von {name}",
    'post655_about_name': "Über {name}",
    'post655_add_photo': "Foto hinzufügen",
    'ux655_see_request': "Anfrage ansehen",
    'ux655_write_to': "{name} schreiben",
    'ux655_request_gone': "Diese Anfrage ist nicht mehr online.",
    'ux655_offer_title_net': "{name} bietet dir {amount}",
    'ux655_offer_instead': "Statt {current}.",
    'bk655_to_pay': "Zu bezahlen",
    'bk655_awaiting_pay': "Zahlung ausstehend",
    'fees655_included': "Preis, den du zahlst, inkl. Servicegebühr",
    'cand655_profile': "Profil ansehen",
    'cand655_talk': "Schreiben",
    'cand655_map_label': "Karte deiner Bewerber",
    'cand655_map_hint': "Ungefähre Standorte: nie die genaue Adresse eines Bewerbers",
    'cand655_open': "Details von {name} ansehen",
    'cand655_close': "Einklappen",
    'cand655_oe_invalid': "Gib einen Betrag ein, zum Beispiel {example}.",
    'cand655_oe_pending': "Dein Vorschlag wartet schon auf die Antwort von {name}, bis {date}.",
    'cand655_oe_pending_nodate': "Dein Vorschlag wartet schon auf die Antwort von {name}.",
    'cand655_oe_max': "Du hast {name} schon 2 Vorschläge gemacht. Du kannst die Bewerbung von {name} für {price} annehmen oder {name} schreiben.",
    'cand655_oe_max_noprice': "Du hast {name} schon 2 Vorschläge gemacht. Du kannst die Bewerbung von {name} zum aktuellen Preis annehmen oder {name} schreiben.",
    'cand655_oe_negotiated': "{name} hat deinen Preis schon angenommen: {price}.",
    'cand655_oe_negotiated_noprice': "{name} hat deinen Preis schon angenommen.",
    'cand655_oe_dates': "Füge zuerst die Daten deiner Anfrage hinzu: Der Preis hängt davon ab.",
    'cand655_oe_noprice': "Der Preis von {name} steht noch nicht fest. Schreib, um ihn zu erfahren.",
    'cand655_oe_outdated': "Der Preis von {name} hat sich gerade geändert. Sieh dir den neuen Gesamtbetrag an.",
    'cand655_oe_closed': "Deine Anfrage ist nicht mehr offen (Datum vorbei oder Anfrage geschlossen): Kein Vorschlag mehr möglich.",
    'cand655_oe_notpending': "{name} ist für diese Anfrage nicht mehr verfügbar.",
    'cand655_oe_blocked': "Du kannst nicht mehr mit {name} schreiben.",
    'cand655_oe_disabled': "Preisvorschläge sind gerade nicht verfügbar.",
    'cand655_oe_gone': "Diese Bewerbung gibt es nicht mehr. Lade die Seite neu.",
    'cand655_oe_network': "Der Vorschlag wurde nicht gesendet. Versuch es gleich noch einmal.",
    'cand655_offer_until': "Antwort von {name} spätestens am {date}",
    'cand655_choose_title': "{name} wählen?",
    'cand655_choose_dates': "Für {dates}.",
    'cand655_choose_pay': "Du zahlst auf dem nächsten Bildschirm ({price}).",
    'cand655_choose_pay_noprice': "Du zahlst auf dem nächsten Bildschirm.",
    'cand655_choose_nodebit': "Solange du nicht bezahlt hast, wird nichts abgebucht.",
    'cand655_choose_current': "Auswählen",
    'cand655_bn_one': "{name} hat geantwortet",
    'cand655_bn_sitters': "{n} Betreuer haben geantwortet",
    'cand655_bn_walkers': "{n} Gassigeher haben geantwortet",
    'cand655_bn_mixed': "{n} Antworten",
    'cand655_bn_cta': "{n} Bewerber ansehen",
    'cand655_bn_cta_one': "Bewerbung ansehen",
    'cand655_bn_from': "ab {price}",
    'cand655_bn_nearest': "nächster in {km} km",
    'cand655_bn_at': "in {km} km",
    'cand655_reach_sitters': "{n} Betreuer benachrichtigt",
    'cand655_reach_sitter1': "1 Betreuer benachrichtigt",
    'cand655_reach_walkers': "{n} Gassigeher benachrichtigt",
    'cand655_reach_walker1': "1 Gassigeher benachrichtigt",
    'cand655_hero_cands': "{n} Bewerber",
    'cand655_hero_cand1': "1 Bewerber",
    'cand655_hero_cand0': "noch kein Bewerber",
    'cand655_pf_choose': "{name} wählen",
    'cand655_pf_back': "Meine Bewerber",
    'cand655_pay_sitter': "Betreuer {name}",
    'cand655_pay_walker': "Gassigeher {name}",
    'cand655_pay_free72': "kostenlos stornierbar bis 72 h",
    'cand655_pay_nothing': "Es wurde nichts abgebucht. Deine Buchung mit {name} wartet: Du kannst auf der Startseite bezahlen.",
    'cand655_pay_nothing_noname': "Es wurde nichts abgebucht. Du kannst auf der Startseite bezahlen.",
    'cand655_pay_nothing_title': "Zahlung nicht abgeschlossen",
    'cand655_pay_failed': "Die Zahlung ist nicht durchgegangen: Es wurde nichts abgebucht. Versuch es noch einmal oder nimm eine andere Karte.",
    'post655_next': "Los geht's! {name} vergleicht die Profile: Wir sagen dir Bescheid, sobald deine Bewerbung angenommen wird.",
    'post655_withdraw': "Bewerbung zurückziehen",
    'post655_km': "{km} km entfernt",
    'post655_dist': "{d} entfernt", // 655 lot 8 — même chiffre que la PawMap (« 500 m », « 3.8 km »)
    'cand655_hero_multi': "{c} für deine {k} Anfragen",
    'home655_requests_one': "1 Anfrage",
    'home655_requests_n': "{n} Anfragen",
    'post655_see': "Ansehen",
    'post655_applied': "Bewerbung gesendet",
    'post655_chosen_line': "{name} hat deine Bewerbung angenommen · Zahlung ausstehend",
    'post655_chosen_title': "{name} hat deine Bewerbung angenommen!",
    'post655_chosen_sub': "Zahlung ausstehend: Wir sagen dir Bescheid, sobald sie da ist.",
    'lot9_ask_name': "{name} anfragen", // lot 9
    'lot9_publish_all_sitters': "An alle Betreuer senden", // lot 9
    'lot9_publish_all_walkers': "An alle Gassigeher senden", // lot 9
    'lot9_filter_pets': "Tiere", // lot 9
    'lot9_filter_walks': "Gassi", // lot 9
    'lot9_filter_dates': "Termine", // lot 9
    'mp655_after_booking': "Treffpunkt wird nach der Buchung mitgeteilt", // BOB 06/12 — meetingPointHidden655
    'cand661_no_pitch': "{name} hat noch keine Vorstellung geschrieben. Schreib eine Nachricht, um sich kennenzulernen.", // 661
    'cand661_total_all_in': "gesamt, inkl. Gebühren", // 661
    'cand661_write': "Schreiben", // 661
    'cand661_more': "Mehr Details", // 661
    'event661_new_request': "Neue Anfrage", // 661
    'event661_application': "Bewerbung", // 661
    'event661_price_offer': "Preisvorschlag", // 661
    'event661_payment': "Zahlung", // 661
    'event661_meeting': "Treffen & Code", // 661
    'event661_pet_return': "Rückgabe des Tieres", // 661
    'event661_message': "Nachricht", // 661
    'event661_done': "Abgeschlossen", // 661
    'event661_state_action': "Zu erledigen", // 661
    'event661_state_confirmed': "Bestätigt", // 661
    'cand661_offer_err_same': "Das ist bereits der aktuelle Preis ({price}): schlage einen anderen Betrag vor.", // 661
    'cand661_offer_err_same_noprice': "Das ist bereits der aktuelle Preis: schlage einen anderen Betrag vor.", // 661
    'cand661_offer_err_too_high': "Dieser Preis ist zu hoch: schlage höchstens {max} vor.", // 661
    'cand661_offer_range': "Zwischen {min} und {max}, inklusive Gebühren. Du kannst mehr oder weniger anbieten. {name} nimmt an oder lehnt ab: du wirst benachrichtigt.", // 661
    'cand661_offer_you_pay': "Gesamtbetrag, den du zahlst: {price}", // 661
    'cand661_offer_net': "{name} erhält: {price} (nach Abzug der Servicegebühr)", // 661
  },
  'it': <String, String>{
    'pawmap655_you_get': "Ricevi {price}",
    'pawmap655_requests_near': "Richieste vicino a me ({n})",
    'pawmap655_requests_one': "1 richiesta vicino",
    'post655_request_of': "Richiesta di {name}",
    'post655_about_name': "Su {name}",
    'post655_add_photo': "Aggiungi una foto",
    'ux655_see_request': "Vedi la richiesta",
    'ux655_write_to': "Scrivi a {name}",
    'ux655_request_gone': "Questa richiesta non è più online.",
    'ux655_offer_title_net': "{name} ti propone {amount}",
    'ux655_offer_instead': "Invece di {current}.",
    'bk655_to_pay': "Da pagare",
    'bk655_awaiting_pay': "Pagamento in attesa",
    'fees655_included': "Prezzo che paghi, costi di servizio inclusi",
    'cand655_profile': "Vedi profilo",
    'cand655_talk': "Scrivi",
    'cand655_map_label': "Mappa dei tuoi candidati",
    'cand655_map_hint': "Posizioni approssimative: mai l'indirizzo esatto di un candidato",
    'cand655_open': "Vedi i dettagli di {name}",
    'cand655_close': "Chiudi",
    'cand655_oe_invalid': "Scrivi un importo, per esempio {example}.",
    'cand655_oe_pending': "La tua proposta aspetta già la risposta di {name}, fino al {date}.",
    'cand655_oe_pending_nodate': "La tua proposta aspetta già la risposta di {name}.",
    'cand655_oe_max': "Hai già fatto 2 proposte a {name}. Puoi accettare la sua candidatura a {price} o scrivere a {name}.",
    'cand655_oe_max_noprice': "Hai già fatto 2 proposte a {name}. Puoi accettare la sua candidatura al prezzo attuale o scrivere a {name}.",
    'cand655_oe_negotiated': "{name} ha già accettato il tuo prezzo: {price}.",
    'cand655_oe_negotiated_noprice': "{name} ha già accettato il tuo prezzo.",
    'cand655_oe_dates': "Aggiungi prima le date della tua richiesta: il prezzo dipende da esse.",
    'cand655_oe_noprice': "Il prezzo di {name} non è ancora fissato. Scrivigli per saperlo.",
    'cand655_oe_outdated': "Il prezzo di {name} è appena cambiato. Guarda il nuovo totale.",
    'cand655_oe_closed': "La tua richiesta non è più aperta (data passata o richiesta chiusa): la proposta non è più possibile.",
    'cand655_oe_notpending': "{name} non è più disponibile per questa richiesta.",
    'cand655_oe_blocked': "Non puoi più scrivere a {name}.",
    'cand655_oe_disabled': "La proposta di prezzo non è disponibile al momento.",
    'cand655_oe_gone': "Questa candidatura non esiste più. Ricarica la pagina.",
    'cand655_oe_network': "La proposta non è partita. Riprova tra un attimo.",
    'cand655_offer_until': "Risposta di {name} entro il {date}",
    'cand655_choose_title': "Scegliere {name}?",
    'cand655_choose_dates': "Per {dates}.",
    'cand655_choose_pay': "Paghi nella schermata successiva ({price}).",
    'cand655_choose_pay_noprice': "Paghi nella schermata successiva.",
    'cand655_choose_nodebit': "Finché non paghi, non viene addebitato nulla.",
    'cand655_choose_current': "Scegli",
    'cand655_bn_one': "{name} ha risposto",
    'cand655_bn_sitters': "{n} pet sitter hanno risposto",
    'cand655_bn_walkers': "{n} dog walker hanno risposto",
    'cand655_bn_mixed': "{n} risposte",
    'cand655_bn_cta': "Vedi i miei {n} candidati",
    'cand655_bn_cta_one': "Vedi la candidatura",
    'cand655_bn_from': "da {price}",
    'cand655_bn_nearest': "il più vicino a {km} km",
    'cand655_bn_at': "a {km} km",
    'cand655_reach_sitters': "{n} pet sitter avvisati",
    'cand655_reach_sitter1': "1 pet sitter avvisato",
    'cand655_reach_walkers': "{n} dog walker avvisati",
    'cand655_reach_walker1': "1 dog walker avvisato",
    'cand655_hero_cands': "{n} candidati",
    'cand655_hero_cand1': "1 candidato",
    'cand655_hero_cand0': "ancora nessun candidato",
    'cand655_pf_choose': "Scegli {name}",
    'cand655_pf_back': "I miei candidati",
    'cand655_pay_sitter': "Pet sitter {name}",
    'cand655_pay_walker': "Dog walker {name}",
    'cand655_pay_free72': "cancellazione gratuita 72 h",
    'cand655_pay_nothing': "Non è stato addebitato nulla. La tua prenotazione con {name} ti aspetta: puoi pagare dalla home.",
    'cand655_pay_nothing_noname': "Non è stato addebitato nulla. Puoi pagare dalla home.",
    'cand655_pay_nothing_title': "Pagamento non completato",
    'cand655_pay_failed': "Il pagamento non è andato a buon fine: non è stato addebitato nulla. Riprova o usa un'altra carta.",
    'post655_next': "Ci siamo! {name} confronta i profili: ti avviseremo appena la tua candidatura sarà accettata.",
    'post655_withdraw': "Ritira la mia candidatura",
    'post655_km': "a {km} km",
    'post655_dist': "a {d}", // 655 lot 8 — même chiffre que la PawMap (« 500 m », « 3.8 km »)
    'cand655_hero_multi': "{c} sulle tue {k} richieste",
    'home655_requests_one': "1 richiesta",
    'home655_requests_n': "{n} richieste",
    'post655_see': "Vedi",
    'post655_applied': "Candidatura inviata",
    'post655_chosen_line': "{name} ha accettato la tua candidatura · pagamento in attesa",
    'post655_chosen_title': "{name} ha accettato la tua candidatura!",
    'post655_chosen_sub': "Pagamento in attesa: ti avvisiamo appena è fatto.",
    'lot9_ask_name': "Chiedi a {name}", // lot 9
    'lot9_publish_all_sitters': "Pubblica per tutti i pet sitter", // lot 9
    'lot9_publish_all_walkers': "Pubblica per tutti i dog walker", // lot 9
    'lot9_filter_pets': "Animali", // lot 9
    'lot9_filter_walks': "Uscite", // lot 9
    'lot9_filter_dates': "Date", // lot 9
    'mp655_after_booking': "Punto d'incontro comunicato dopo la prenotazione", // BOB 06/12 — meetingPointHidden655
    'cand661_no_pitch': "{name} non ha ancora scritto una presentazione. Scrivigli per conoscervi.", // 661
    'cand661_total_all_in': "totale, costi inclusi", // 661
    'cand661_write': "Scrivi", // 661
    'cand661_more': "Più dettagli", // 661
    'event661_new_request': "Nuova richiesta", // 661
    'event661_application': "Candidatura", // 661
    'event661_price_offer': "Proposta di prezzo", // 661
    'event661_payment': "Pagamento", // 661
    'event661_meeting': "Appuntamento e codice", // 661
    'event661_pet_return': "Ritorno dell'animale", // 661
    'event661_message': "Messaggio", // 661
    'event661_done': "Concluso", // 661
    'event661_state_action': "Da fare", // 661
    'event661_state_confirmed': "Confermato", // 661
    'cand661_offer_err_same': "È già il prezzo attuale ({price}): proponi un altro importo.", // 661
    'cand661_offer_err_same_noprice': "È già il prezzo attuale: proponi un altro importo.", // 661
    'cand661_offer_err_too_high': "Questo prezzo è troppo alto: proponi al massimo {max}.", // 661
    'cand661_offer_range': "Tra {min} e {max}, costi inclusi. Puoi proporre di più o di meno. {name} accetta o rifiuta: ti avvisiamo.", // 661
    'cand661_offer_you_pay': "Totale che pagherai: {price}", // 661
    'cand661_offer_net': "{name} riceverà: {price} (al netto dei costi di servizio)", // 661
  },
  'pt': <String, String>{
    'pawmap655_you_get': "Recebes {price}",
    'pawmap655_requests_near': "Pedidos perto de mim ({n})",
    'pawmap655_requests_one': "1 pedido perto",
    'post655_request_of': "Pedido de {name}",
    'post655_about_name': "Sobre {name}",
    'post655_add_photo': "Adiciona uma foto",
    'ux655_see_request': "Ver o pedido",
    'ux655_write_to': "Escrever a {name}",
    'ux655_request_gone': "Este pedido já não está online.",
    'ux655_offer_title_net': "{name} propõe-te {amount}",
    'ux655_offer_instead': "Em vez de {current}.",
    'bk655_to_pay': "A pagar",
    'bk655_awaiting_pay': "Pagamento pendente",
    'fees655_included': "Preço que pagas, taxa de serviço incluída",
    'cand655_profile': "Ver perfil",
    'cand655_talk': "Falar",
    'cand655_map_label': "Mapa dos teus candidatos",
    'cand655_map_hint': "Localizações aproximadas: nunca a morada exata de um candidato",
    'cand655_open': "Ver os detalhes de {name}",
    'cand655_close': "Recolher",
    'cand655_oe_invalid': "Escreve um valor, por exemplo {example}.",
    'cand655_oe_pending': "A tua proposta já espera a resposta de {name}, até {date}.",
    'cand655_oe_pending_nodate': "A tua proposta já espera a resposta de {name}.",
    'cand655_oe_max': "Já fizeste 2 propostas a {name}. Podes aceitar a candidatura de {name} por {price} ou escrever-lhe.",
    'cand655_oe_max_noprice': "Já fizeste 2 propostas a {name}. Podes aceitar a candidatura de {name} ao preço atual ou escrever-lhe.",
    'cand655_oe_negotiated': "{name} já aceitou o teu preço: {price}.",
    'cand655_oe_negotiated_noprice': "{name} já aceitou o teu preço.",
    'cand655_oe_dates': "Adiciona primeiro as datas do teu pedido: o preço depende delas.",
    'cand655_oe_noprice': "O preço de {name} ainda não está definido. Escreve-lhe para saber.",
    'cand655_oe_outdated': "O preço de {name} acabou de mudar. Vê o novo total.",
    'cand655_oe_closed': "O teu pedido já não está aberto (data passada ou pedido fechado): a proposta já não é possível.",
    'cand655_oe_notpending': "{name} já não está disponível para este pedido.",
    'cand655_oe_blocked': "Já não podes falar com {name}.",
    'cand655_oe_disabled': "A proposta de preço não está disponível de momento.",
    'cand655_oe_gone': "Esta candidatura já não existe. Recarrega a página.",
    'cand655_oe_network': "A proposta não foi enviada. Tenta de novo daqui a pouco.",
    'cand655_offer_until': "Resposta de {name} até {date}",
    'cand655_choose_title': "Escolher {name}?",
    'cand655_choose_dates': "Para {dates}.",
    'cand655_choose_pay': "Pagas no ecrã seguinte ({price}).",
    'cand655_choose_pay_noprice': "Pagas no ecrã seguinte.",
    'cand655_choose_nodebit': "Enquanto não pagares, nada é cobrado.",
    'cand655_choose_current': "Escolher",
    'cand655_bn_one': "{name} respondeu",
    'cand655_bn_sitters': "{n} cuidadores responderam",
    'cand655_bn_walkers': "{n} passeadores responderam",
    'cand655_bn_mixed': "{n} respostas",
    'cand655_bn_cta': "Ver os {n} candidatos",
    'cand655_bn_cta_one': "Ver a candidatura",
    'cand655_bn_from': "desde {price}",
    'cand655_bn_nearest': "o mais próximo a {km} km",
    'cand655_bn_at': "a {km} km",
    'cand655_reach_sitters': "{n} cuidadores avisados",
    'cand655_reach_sitter1': "1 cuidador avisado",
    'cand655_reach_walkers': "{n} passeadores avisados",
    'cand655_reach_walker1': "1 passeador avisado",
    'cand655_hero_cands': "{n} candidatos",
    'cand655_hero_cand1': "1 candidato",
    'cand655_hero_cand0': "ainda sem candidatos",
    'cand655_pf_choose': "Escolher {name}",
    'cand655_pf_back': "Os meus candidatos",
    'cand655_pay_sitter': "Cuidador {name}",
    'cand655_pay_walker': "Passeador {name}",
    'cand655_pay_free72': "cancelamento gratuito 72 h",
    'cand655_pay_nothing': "Nada foi cobrado. A tua reserva com {name} espera por ti: podes pagar a partir do início.",
    'cand655_pay_nothing_noname': "Nada foi cobrado. Podes pagar a partir do início.",
    'cand655_pay_nothing_title': "Pagamento não concluído",
    'cand655_pay_failed': "O pagamento não foi concluído: nada foi cobrado. Tenta de novo ou usa outro cartão.",
    'post655_next': "Já está! {name} está a comparar os perfis: avisamos-te assim que a tua candidatura for aceite.",
    'post655_withdraw': "Retirar a minha candidatura",
    'post655_km': "a {km} km",
    'post655_dist': "a {d}", // 655 lot 8 — même chiffre que la PawMap (« 500 m », « 3.8 km »)
    'cand655_hero_multi': "{c} nos teus {k} pedidos",
    'home655_requests_one': "1 pedido",
    'home655_requests_n': "{n} pedidos",
    'post655_see': "Ver",
    'post655_applied': "Candidatura enviada",
    'post655_chosen_line': "{name} aceitou a tua candidatura · pagamento pendente",
    'post655_chosen_title': "{name} aceitou a tua candidatura!",
    'post655_chosen_sub': "Pagamento pendente: avisamos-te assim que for feito.",
    'lot9_ask_name': "Pedir a {name}", // lot 9
    'lot9_publish_all_sitters': "Publicar para todos os pet sitters", // lot 9
    'lot9_publish_all_walkers': "Publicar para todos os passeadores", // lot 9
    'lot9_filter_pets': "Animais", // lot 9
    'lot9_filter_walks': "Passeios", // lot 9
    'lot9_filter_dates': "Datas", // lot 9
    'mp655_after_booking': "Ponto de encontro comunicado após a reserva", // BOB 06/12 — meetingPointHidden655
    'cand661_no_pitch': "{name} ainda não escreveu uma apresentação. Escreve-lhe para se conhecerem.", // 661
    'cand661_total_all_in': "total, taxas incluídas", // 661
    'cand661_write': "Escrever", // 661
    'cand661_more': "Mais detalhes", // 661
    'event661_new_request': "Novo pedido", // 661
    'event661_application': "Candidatura", // 661
    'event661_price_offer': "Proposta de preço", // 661
    'event661_payment': "Pagamento", // 661
    'event661_meeting': "Encontro e código", // 661
    'event661_pet_return': "Regresso do animal", // 661
    'event661_message': "Mensagem", // 661
    'event661_done': "Concluído", // 661
    'event661_state_action': "A fazer", // 661
    'event661_state_confirmed': "Confirmado", // 661
    'cand661_offer_err_same': "Já é o preço atual ({price}): propõe outro valor.", // 661
    'cand661_offer_err_same_noprice': "Já é o preço atual: propõe outro valor.", // 661
    'cand661_offer_err_too_high': "Esse preço é demasiado alto: propõe no máximo {max}.", // 661
    'cand661_offer_range': "Entre {min} e {max}, taxas incluídas. Podes propor mais ou menos. {name} aceita ou recusa e recebes um aviso.", // 661
    'cand661_offer_you_pay': "Total que vais pagar: {price}", // 661
    'cand661_offer_net': "{name} vai receber: {price} (sem a taxa de serviço)", // 661
  },
  'pl': <String, String>{
    'pawmap655_you_get': "Otrzymasz {price}",
    'pawmap655_requests_near': "Zlecenia w pobliżu ({n})",
    'pawmap655_requests_one': "1 zlecenie w pobliżu",
    'post655_request_of': "Zlecenie: {name}",
    'post655_about_name': "O właścicielu: {name}",
    'post655_add_photo': "Dodaj zdjęcie",
    'ux655_see_request': "Zobacz zlecenie",
    'ux655_write_to': "Napisz: {name}",
    'ux655_request_gone': "To zlecenie nie jest już dostępne.",
    'ux655_offer_title_net': "Propozycja ({name}): {amount}",
    'ux655_offer_instead': "Zamiast {current}.",
    'bk655_to_pay': "Do zapłaty",
    'bk655_awaiting_pay': "Oczekuje na płatność",
    'fees655_included': "Cena, którą płacisz, z opłatą serwisową",
    'cand655_profile': "Zobacz profil",
    'cand655_talk': "Napisz",
    'cand655_map_label': "Mapa Twoich kandydatów",
    'cand655_map_hint': "Przybliżone położenie: nigdy dokładny adres kandydata",
    'cand655_open': "Zobacz szczegóły: {name}",
    'cand655_close': "Zwiń",
    'cand655_oe_invalid': "Wpisz kwotę, na przykład {example}.",
    'cand655_oe_pending': "Twoja propozycja czeka na odpowiedź ({name}) do {date}.",
    'cand655_oe_pending_nodate': "Twoja propozycja czeka na odpowiedź ({name}).",
    'cand655_oe_max': "Masz już 2 propozycje wysłane do: {name}. Możesz przyjąć zgłoszenie za {price} lub napisać wiadomość.",
    'cand655_oe_max_noprice': "Masz już 2 propozycje wysłane do: {name}. Możesz przyjąć zgłoszenie po obecnej cenie lub napisać wiadomość.",
    'cand655_oe_negotiated': "Oferta przyjęta ({name}): {price}.",
    'cand655_oe_negotiated_noprice': "Oferta przyjęta ({name}).",
    'cand655_oe_dates': "Najpierw dodaj daty zlecenia: od nich zależy cena.",
    'cand655_oe_noprice': "Cena nie jest jeszcze ustalona ({name}). Napisz, aby ją poznać.",
    'cand655_oe_outdated': "Cena właśnie się zmieniła ({name}). Sprawdź nową sumę.",
    'cand655_oe_closed': "Twoje zlecenie nie jest już otwarte (minęła data lub zostało zamknięte): propozycja nie jest już możliwa.",
    'cand655_oe_notpending': "Zgłoszenie nieaktualne ({name}): ta osoba nie jest już dostępna dla tego zlecenia.",
    'cand655_oe_blocked': "Rozmowa niedostępna ({name}).",
    'cand655_oe_disabled': "Propozycja ceny jest teraz niedostępna.",
    'cand655_oe_gone': "To zgłoszenie już nie istnieje. Odśwież stronę.",
    'cand655_oe_network': "Propozycja nie została wysłana. Spróbuj ponownie za chwilę.",
    'cand655_offer_until': "Odpowiedź ({name}) najpóźniej {date}",
    'cand655_choose_title': "Wybrać: {name}?",
    'cand655_choose_dates': "Na {dates}.",
    'cand655_choose_pay': "Płacisz na następnym ekranie ({price}).",
    'cand655_choose_pay_noprice': "Płacisz na następnym ekranie.",
    'cand655_choose_nodebit': "Dopóki nie zapłacisz, nic nie zostanie pobrane.",
    'cand655_choose_current': "Wybierz",
    'cand655_bn_one': "{name} odpowiada",
    'cand655_bn_sitters': "Odpowiedzi opiekunów: {n}",
    'cand655_bn_walkers': "Odpowiedzi wyprowadzaczy: {n}",
    'cand655_bn_mixed': "Odpowiedzi: {n}",
    'cand655_bn_cta': "Zobacz kandydatów ({n})",
    'cand655_bn_cta_one': "Zobacz zgłoszenie",
    'cand655_bn_from': "od {price}",
    'cand655_bn_nearest': "najbliżej {km} km",
    'cand655_bn_at': "{km} km stąd",
    'cand655_reach_sitters': "Powiadomieni opiekunowie: {n}",
    'cand655_reach_sitter1': "1 opiekun powiadomiony",
    'cand655_reach_walkers': "Powiadomieni wyprowadzacze: {n}",
    'cand655_reach_walker1': "1 wyprowadzacz powiadomiony",
    'cand655_hero_cands': "Kandydaci: {n}",
    'cand655_hero_cand1': "1 kandydat",
    'cand655_hero_cand0': "jeszcze brak kandydatów",
    'cand655_pf_choose': "Wybierz: {name}",
    'cand655_pf_back': "Moi kandydaci",
    'cand655_pay_sitter': "Opiekun: {name}",
    'cand655_pay_walker': "Wyprowadzacz: {name}",
    'cand655_pay_free72': "bezpłatne anulowanie 72 h",
    'cand655_pay_nothing': "Nic nie zostało pobrane. Rezerwacja ({name}) czeka: możesz zapłacić na ekranie głównym.",
    'cand655_pay_nothing_noname': "Nic nie zostało pobrane. Możesz zapłacić na ekranie głównym.",
    'cand655_pay_nothing_title': "Płatność nie została zakończona",
    'cand655_pay_failed': "Płatność nie przeszła: nic nie zostało pobrane. Spróbuj ponownie lub użyj innej karty.",
    'post655_next': "Gotowe! {name} porównuje profile: damy Ci znać, gdy Twoje zgłoszenie zostanie wybrane.",
    'post655_withdraw': "Wycofaj zgłoszenie",
    'post655_km': "{km} km stąd",
    'post655_dist': "{d} stąd", // 655 lot 8 — même chiffre que la PawMap (« 500 m », « 3.8 km »)
    'cand655_hero_multi': "{c} · Twoje zlecenia: {k}",
    'home655_requests_one': "Zlecenia: 1",
    'home655_requests_n': "Zlecenia: {n}",
    'post655_see': "Zobacz",
    'post655_applied': "Zgłoszenie wysłane",
    'post655_chosen_line': "Zgłoszenie wybrane ({name}) · czeka na płatność",
    'post655_chosen_title': "Zgłoszenie wybrane ({name})!",
    'post655_chosen_sub': "Czeka na płatność: damy znać, gdy tylko wpłynie.",
    'lot9_ask_name': "Zapytaj: {name}", // lot 9
    'lot9_publish_all_sitters': "Opublikuj dla wszystkich opiekunów", // lot 9
    'lot9_publish_all_walkers': "Opublikuj dla wszystkich wyprowadzaczy", // lot 9
    'lot9_filter_pets': "Zwierzęta", // lot 9
    'lot9_filter_walks': "Spacery", // lot 9
    'lot9_filter_dates': "Daty", // lot 9
    'mp655_after_booking': "Miejsce spotkania podamy po rezerwacji", // BOB 06/12 — meetingPointHidden655
    'cand661_no_pitch': "{name} nie ma jeszcze prezentacji. Napisz, aby się poznać.", // 661
    'cand661_total_all_in': "łącznie z opłatami", // 661
    'cand661_write': "Napisz", // 661
    'cand661_more': "Więcej szczegółów", // 661
    'event661_new_request': "Nowe zlecenie", // 661
    'event661_application': "Zgłoszenie", // 661
    'event661_price_offer': "Propozycja ceny", // 661
    'event661_payment': "Płatność", // 661
    'event661_meeting': "Spotkanie i kod", // 661
    'event661_pet_return': "Powrót zwierzęcia", // 661
    'event661_message': "Wiadomość", // 661
    'event661_done': "Zakończone", // 661
    'event661_state_action': "Do zrobienia", // 661
    'event661_state_confirmed': "Potwierdzone", // 661
    'cand661_offer_err_same': "To już jest obecna cena ({price}): zaproponuj inną kwotę.", // 661
    'cand661_offer_err_same_noprice': "To już jest obecna cena: zaproponuj inną kwotę.", // 661
    'cand661_offer_err_too_high': "Ta cena jest za wysoka: zaproponuj najwyżej {max}.", // 661
    'cand661_offer_range': "Od {min} do {max}, z opłatami. Możesz zaproponować więcej lub mniej. {name} akceptuje lub odrzuca: dostaniesz powiadomienie.", // 661
    'cand661_offer_you_pay': "Łącznie zapłacisz: {price}", // 661
    'cand661_offer_net': "{name} otrzyma: {price} (po odjęciu opłaty serwisowej)", // 661
  },
  'ko': <String, String>{
    'pawmap655_you_get': "받는 금액 {price}",
    'pawmap655_requests_near': "내 주변 요청 ({n})",
    'pawmap655_requests_one': "주변 요청 1개",
    'post655_request_of': "{name}님의 요청",
    'post655_about_name': "{name}님 소개",
    'post655_add_photo': "사진 추가",
    'ux655_see_request': "요청 보기",
    'ux655_write_to': "{name}님에게 메시지",
    'ux655_request_gone': "이 요청은 더 이상 게시되어 있지 않아요.",
    'ux655_offer_title_net': "{name}님이 {amount}을(를) 제안했어요",
    'ux655_offer_instead': "기존 {current} 대신.",
    'bk655_to_pay': "결제 필요",
    'bk655_awaiting_pay': "결제 대기 중",
    'fees655_included': "결제 금액 (서비스 수수료 포함)",
    'cand655_profile': "프로필 보기",
    'cand655_talk': "대화하기",
    'cand655_map_label': "지원자 지도",
    'cand655_map_hint': "대략적인 위치예요: 지원자의 정확한 주소는 표시되지 않아요",
    'cand655_open': "{name} 님 자세히 보기",
    'cand655_close': "접기",
    'cand655_oe_invalid': "금액을 입력하세요. 예: {example}",
    'cand655_oe_pending': "제안이 이미 {name}님의 답변을 기다리고 있어요 ({date}까지).",
    'cand655_oe_pending_nodate': "제안이 이미 {name}님의 답변을 기다리고 있어요.",
    'cand655_oe_max': "{name}님에게 이미 2번 제안했어요. {price}에 선택하거나 메시지를 보낼 수 있어요.",
    'cand655_oe_max_noprice': "{name}님에게 이미 2번 제안했어요. 현재 가격으로 선택하거나 메시지를 보낼 수 있어요.",
    'cand655_oe_negotiated': "{name}님이 이미 내 가격을 수락했어요: {price}.",
    'cand655_oe_negotiated_noprice': "{name}님이 이미 내 가격을 수락했어요.",
    'cand655_oe_dates': "먼저 요청 날짜를 추가하세요. 가격은 날짜에 따라 달라요.",
    'cand655_oe_noprice': "{name}님의 가격이 아직 정해지지 않았어요. 메시지로 물어보세요.",
    'cand655_oe_outdated': "{name}님의 가격이 방금 바뀌었어요. 새 합계를 확인하세요.",
    'cand655_oe_closed': "요청이 더 이상 열려 있지 않아요(날짜 경과 또는 마감). 제안할 수 없어요.",
    'cand655_oe_notpending': "{name}님은 이 요청에 더 이상 참여할 수 없어요.",
    'cand655_oe_blocked': "{name}님과 더 이상 대화할 수 없어요.",
    'cand655_oe_disabled': "지금은 가격 제안을 사용할 수 없어요.",
    'cand655_oe_gone': "이 지원은 더 이상 존재하지 않아요. 페이지를 새로고침하세요.",
    'cand655_oe_network': "제안이 전송되지 않았어요. 잠시 후 다시 시도하세요.",
    'cand655_offer_until': "{name}님 답변 기한: {date}",
    'cand655_choose_title': "{name}님을 선택할까요?",
    'cand655_choose_dates': "기간: {dates}.",
    'cand655_choose_pay': "다음 화면에서 결제해요 ({price}).",
    'cand655_choose_pay_noprice': "다음 화면에서 결제해요.",
    'cand655_choose_nodebit': "결제하기 전에는 아무것도 청구되지 않아요.",
    'cand655_choose_current': "선택",
    'cand655_bn_one': "{name}님이 답변했어요",
    'cand655_bn_sitters': "시터 {n}명이 답변했어요",
    'cand655_bn_walkers': "산책 도우미 {n}명이 답변했어요",
    'cand655_bn_mixed': "답변 {n}개",
    'cand655_bn_cta': "내 지원자 {n}명 보기",
    'cand655_bn_cta_one': "지원서 보기",
    'cand655_bn_from': "{price}부터",
    'cand655_bn_nearest': "가장 가까운 곳 {km}km",
    'cand655_bn_at': "{km}km 거리",
    'cand655_reach_sitters': "시터 {n}명에게 알림",
    'cand655_reach_sitter1': "시터 1명에게 알림",
    'cand655_reach_walkers': "산책 도우미 {n}명에게 알림",
    'cand655_reach_walker1': "산책 도우미 1명에게 알림",
    'cand655_hero_cands': "지원자 {n}명",
    'cand655_hero_cand1': "지원자 1명",
    'cand655_hero_cand0': "아직 지원자 없음",
    'cand655_pf_choose': "{name}님 선택",
    'cand655_pf_back': "내 지원자",
    'cand655_pay_sitter': "시터 {name}",
    'cand655_pay_walker': "산책 도우미 {name}",
    'cand655_pay_free72': "72시간 전 무료 취소",
    'cand655_pay_nothing': "결제되지 않았어요. {name}님과의 예약이 기다리고 있어요: 홈에서 결제할 수 있어요.",
    'cand655_pay_nothing_noname': "결제되지 않았어요. 홈에서 결제할 수 있어요.",
    'cand655_pay_nothing_title': "결제 미완료",
    'cand655_pay_failed': "결제가 완료되지 않았어요. 청구된 금액은 없어요. 다시 시도하거나 다른 카드를 사용해 주세요.",
    'post655_next': "지원 완료! {name}님이 프로필을 비교하고 있어요. 선택되면 바로 알려드릴게요.",
    'post655_withdraw': "지원 취소하기",
    'post655_km': "{km}km 거리",
    'post655_dist': "{d} 거리", // 655 lot 8 — même chiffre que la PawMap (« 500 m », « 3.8 km »)
    'cand655_hero_multi': "{c} · 내 요청 {k}건",
    'home655_requests_one': "요청 1건",
    'home655_requests_n': "요청 {n}건",
    'post655_see': "보기",
    'post655_applied': "지원 완료",
    'post655_chosen_line': "{name}님이 선택했어요 · 결제 대기",
    'post655_chosen_title': "{name}님이 당신을 선택했어요!",
    'post655_chosen_sub': "결제 대기 중: 결제되면 바로 알려 드려요.",
    'lot9_ask_name': "{name}님에게 요청", // lot 9
    'lot9_publish_all_sitters': "모든 펫시터에게 게시", // lot 9
    'lot9_publish_all_walkers': "모든 산책 도우미에게 게시", // lot 9
    'lot9_filter_pets': "반려동물", // lot 9
    'lot9_filter_walks': "산책", // lot 9
    'lot9_filter_dates': "날짜", // lot 9
    'mp655_after_booking': "만남 장소는 예약 후 안내됩니다", // BOB 06/12 — meetingPointHidden655
    'cand661_no_pitch': "{name}님은 아직 자기소개를 쓰지 않았어요. 메시지를 보내 알아가 보세요.", // 661
    'cand661_total_all_in': "총액, 수수료 포함", // 661
    'cand661_write': "메시지", // 661
    'cand661_more': "자세히 보기", // 661
    'event661_new_request': "새 요청", // 661
    'event661_application': "지원", // 661
    'event661_price_offer': "가격 제안", // 661
    'event661_payment': "결제", // 661
    'event661_meeting': "만남 및 코드", // 661
    'event661_pet_return': "반려동물 귀가", // 661
    'event661_message': "메시지", // 661
    'event661_done': "완료", // 661
    'event661_state_action': "할 일", // 661
    'event661_state_confirmed': "확인됨", // 661
    'cand661_offer_err_same': "이미 현재 가격({price})이에요. 다른 금액을 제안해 주세요.", // 661
    'cand661_offer_err_same_noprice': "이미 현재 가격이에요. 다른 금액을 제안해 주세요.", // 661
    'cand661_offer_err_too_high': "가격이 너무 높아요. 최대 {max}까지 제안할 수 있어요.", // 661
    'cand661_offer_range': "수수료 포함 {min}~{max}. 더 높게도, 더 낮게도 제안할 수 있어요. {name}님이 수락하거나 거절하면 알려 드려요.", // 661
    'cand661_offer_you_pay': "결제할 총액: {price}", // 661
    'cand661_offer_net': "{name} 님이 받는 금액: {price} (서비스 수수료 제외)", // 661
  },
  'ja': <String, String>{
    'pawmap655_you_get': "受取額 {price}",
    'pawmap655_requests_near': "近くの依頼（{n}）",
    'pawmap655_requests_one': "近くの依頼 1件",
    'post655_request_of': "{name}さんの依頼",
    'post655_about_name': "{name}さんについて",
    'post655_add_photo': "写真を追加",
    'ux655_see_request': "依頼を見る",
    'ux655_write_to': "{name}さんにメッセージ",
    'ux655_request_gone': "この依頼は公開されていません。",
    'ux655_offer_title_net': "{name}さんから {amount} の提案",
    'ux655_offer_instead': "{current} の代わりに。",
    'bk655_to_pay': "支払い待ち",
    'bk655_awaiting_pay': "入金待ち",
    'fees655_included': "お支払い額（サービス料込み）",
    'cand655_profile': "プロフィール",
    'cand655_talk': "話す",
    'cand655_map_label': "応募者のマップ",
    'cand655_map_hint': "おおよその位置です：応募者の正確な住所は表示されません",
    'cand655_open': "{name}さんの詳細を見る",
    'cand655_close': "閉じる",
    'cand655_oe_invalid': "金額を入力してください（例：{example}）。",
    'cand655_oe_pending': "提案はすでに{name}さんの返事待ちです（{date}まで）。",
    'cand655_oe_pending_nodate': "提案はすでに{name}さんの返事待ちです。",
    'cand655_oe_max': "{name}さんにはすでに2回提案しました。{price}で選ぶか、メッセージを送れます。",
    'cand655_oe_max_noprice': "{name}さんにはすでに2回提案しました。現在の価格で選ぶか、メッセージを送れます。",
    'cand655_oe_negotiated': "{name}さんはすでにあなたの価格を承諾しました：{price}。",
    'cand655_oe_negotiated_noprice': "{name}さんはすでにあなたの価格を承諾しました。",
    'cand655_oe_dates': "まず依頼の日程を追加してください。価格は日程で決まります。",
    'cand655_oe_noprice': "{name}さんの価格はまだ決まっていません。メッセージで聞いてみましょう。",
    'cand655_oe_outdated': "{name}さんの価格が変わりました。新しい合計を確認してください。",
    'cand655_oe_closed': "依頼はもう受付中ではありません（日付経過または終了）。提案できません。",
    'cand655_oe_notpending': "{name}さんはこの依頼に対応できなくなりました。",
    'cand655_oe_blocked': "{name}さんとはもうやり取りできません。",
    'cand655_oe_disabled': "価格の提案は現在ご利用いただけません。",
    'cand655_oe_gone': "この応募はもう存在しません。ページを再読み込みしてください。",
    'cand655_oe_network': "提案は送信されませんでした。少ししてからもう一度お試しください。",
    'cand655_offer_until': "{name}さんの返事期限：{date}",
    'cand655_choose_title': "{name}さんを選びますか？",
    'cand655_choose_dates': "期間：{dates}。",
    'cand655_choose_pay': "次の画面でお支払いください（{price}）。",
    'cand655_choose_pay_noprice': "次の画面でお支払いください。",
    'cand655_choose_nodebit': "お支払いが済むまで、何も請求されません。",
    'cand655_choose_current': "選ぶ",
    'cand655_bn_one': "{name}さんが応募しました",
    'cand655_bn_sitters': "シッター{n}人が応募しました",
    'cand655_bn_walkers': "散歩代行{n}人が応募しました",
    'cand655_bn_mixed': "{n}件の応募",
    'cand655_bn_cta': "応募者{n}人を見る",
    'cand655_bn_cta_one': "応募を見る",
    'cand655_bn_from': "{price}から",
    'cand655_bn_nearest': "最寄りは{km}km",
    'cand655_bn_at': "{km}km",
    'cand655_reach_sitters': "シッター{n}人に通知済み",
    'cand655_reach_sitter1': "シッター1人に通知済み",
    'cand655_reach_walkers': "散歩代行{n}人に通知済み",
    'cand655_reach_walker1': "散歩代行1人に通知済み",
    'cand655_hero_cands': "応募者{n}人",
    'cand655_hero_cand1': "応募者1人",
    'cand655_hero_cand0': "まだ応募者はいません",
    'cand655_pf_choose': "{name}さんを選ぶ",
    'cand655_pf_back': "応募者一覧",
    'cand655_pay_sitter': "シッター {name}",
    'cand655_pay_walker': "散歩代行 {name}",
    'cand655_pay_free72': "72時間前まで無料キャンセル",
    'cand655_pay_nothing': "請求はされていません。{name}さんとの予約はそのままです。ホームからお支払いできます。",
    'cand655_pay_nothing_noname': "請求はされていません。ホームからお支払いできます。",
    'cand655_pay_nothing_title': "支払いは完了していません",
    'cand655_pay_failed': "支払いは完了しませんでした。請求はされていません。もう一度試すか、別のカードをお使いください。",
    'post655_next': "応募しました！{name}さんがプロフィールを比べています。選ばれたらすぐにお知らせします。",
    'post655_withdraw': "応募を取り下げる",
    'post655_km': "{km}km先",
    'post655_dist': "{d}先", // 655 lot 8 — même chiffre que la PawMap (« 500 m », « 3.8 km »)
    'cand655_hero_multi': "{c}（{k}件の依頼）",
    'home655_requests_one': "依頼1件",
    'home655_requests_n': "依頼{n}件",
    'post655_see': "見る",
    'post655_applied': "応募済み",
    'post655_chosen_line': "{name}さんがあなたを選びました・支払い待ち",
    'post655_chosen_title': "{name}さんがあなたを選びました！",
    'post655_chosen_sub': "支払い待ち：支払われたらすぐにお知らせします。",
    'lot9_ask_name': "{name}さんに依頼", // lot 9
    'lot9_publish_all_sitters': "すべてのシッターに公開", // lot 9
    'lot9_publish_all_walkers': "すべての散歩代行者に公開", // lot 9
    'lot9_filter_pets': "ペット", // lot 9
    'lot9_filter_walks': "散歩", // lot 9
    'lot9_filter_dates': "日付", // lot 9
    'mp655_after_booking': "待ち合わせ場所は予約後にお知らせします", // BOB 06/12 — meetingPointHidden655
    'cand661_no_pitch': "{name}さんはまだ自己紹介を書いていません。メッセージを送って知り合いましょう。", // 661
    'cand661_total_all_in': "合計・手数料込み", // 661
    'cand661_write': "メッセージ", // 661
    'cand661_more': "詳細を見る", // 661
    'event661_new_request': "新しい依頼", // 661
    'event661_application': "応募", // 661
    'event661_price_offer': "価格の提案", // 661
    'event661_payment': "お支払い", // 661
    'event661_meeting': "待ち合わせとコード", // 661
    'event661_pet_return': "ペットのお迎え", // 661
    'event661_message': "メッセージ", // 661
    'event661_done': "完了", // 661
    'event661_state_action': "要対応", // 661
    'event661_state_confirmed': "確定", // 661
    'cand661_offer_err_same': "すでに現在の価格（{price}）です。別の金額を提案してください。", // 661
    'cand661_offer_err_same_noprice': "すでに現在の価格です。別の金額を提案してください。", // 661
    'cand661_offer_err_too_high': "価格が高すぎます。{max}以下で提案してください。", // 661
    'cand661_offer_range': "手数料込みで{min}〜{max}。高くも低くも提案できます。{name}さんが承諾または辞退するとお知らせします。", // 661
    'cand661_offer_you_pay': "お支払い合計：{price}", // 661
    'cand661_offer_net': "{name}さんの受取額：{price}（サービス料を差し引いた額）", // 661
  },
};
