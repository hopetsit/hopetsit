// 667 (PAM, 15/12/2026 — maquettes « accueils v2 » validées par Daniel) :
//   · titres de section nouveaux des maquettes : « Ta demande », « Tableau de bord » ;
//   · lieu d'une promenade : « Départ de chez Camille » (seulement quand le propriétaire a
//     vraiment choisi la prise en charge chez lui, comme les autres phrases de lieu) ;
//   · récapitulatif de paiement : le bouton du téléphone (« Payer avec » + la marque officielle,
//     JAMAIS le montant : règle d'Apple et de Google) et « Payer 48,00 € par carte bancaire » ;
//   · fenêtre « Réservation confirmée » : « Rex avec Paul ».
// 9 langues ; variables {name} {pet} {amount} {brand} jamais accentuées ni traduites. Tutoiement.
const Map<String, Map<String, String>> accueil667I18n = <String, Map<String, String>>{
  'fr': <String, String>{
    'home667_your_request': "Ta demande",
    'home667_dashboard': "Tableau de bord",
    'place667_walk_pickup': "Départ de chez {name}",
    'pay667_wallet_with': "Payer avec {brand}",
    'pay667_card': "Payer {amount} par carte bancaire",
    'pay667_with': "{pet} avec {name}",
  },
  'en': <String, String>{
    'home667_your_request': "Your request",
    'home667_dashboard': "Dashboard",
    'place667_walk_pickup': "Starts from {name}'s home",
    'pay667_wallet_with': "Pay with {brand}",
    'pay667_card': "Pay {amount} by card",
    'pay667_with': "{pet} with {name}",
  },
  'es': <String, String>{
    'home667_your_request': "Tu solicitud",
    'home667_dashboard': "Panel",
    'place667_walk_pickup': "Salida desde casa de {name}",
    'pay667_wallet_with': "Pagar con {brand}",
    'pay667_card': "Pagar {amount} con tarjeta",
    'pay667_with': "{pet} con {name}",
  },
  'de': <String, String>{
    'home667_your_request': "Deine Anfrage",
    'home667_dashboard': "Übersicht",
    'place667_walk_pickup': "Start bei {name} zu Hause",
    'pay667_wallet_with': "Mit {brand} bezahlen",
    'pay667_card': "{amount} mit Karte bezahlen",
    'pay667_with': "{pet} mit {name}",
  },
  'it': <String, String>{
    'home667_your_request': "La tua richiesta",
    'home667_dashboard': "Bacheca",
    'place667_walk_pickup': "Partenza da casa di {name}",
    'pay667_wallet_with': "Paga con {brand}",
    'pay667_card': "Paga {amount} con carta",
    'pay667_with': "{pet} con {name}",
  },
  'pt': <String, String>{
    'home667_your_request': "O teu pedido",
    'home667_dashboard': "Painel",
    'place667_walk_pickup': "Partida da casa de {name}",
    'pay667_wallet_with': "Pagar com {brand}",
    'pay667_card': "Pagar {amount} com cartão",
    'pay667_with': "{pet} com {name}",
  },
  'ko': <String, String>{
    'home667_your_request': "내 요청",
    'home667_dashboard': "대시보드",
    'place667_walk_pickup': "{name}님 집에서 출발",
    'pay667_wallet_with': "{brand}로 결제",
    'pay667_card': "카드로 {amount} 결제",
    'pay667_with': "{name}님과 {pet}",
  },
  'ja': <String, String>{
    'home667_your_request': "あなたの依頼",
    'home667_dashboard': "ダッシュボード",
    'place667_walk_pickup': "{name}さんの家から出発",
    'pay667_wallet_with': "{brand}で支払う",
    'pay667_card': "カードで{amount}を支払う",
    'pay667_with': "{pet}と{name}さん",
  },
  'pl': <String, String>{
    'home667_your_request': "Twoje zgłoszenie",
    'home667_dashboard': "Pulpit",
    'place667_walk_pickup': "Start z domu: {name}",
    'pay667_wallet_with': "Zapłać przez {brand}",
    'pay667_card': "Zapłać {amount} kartą",
    'pay667_with': "{pet} z: {name}",
  },
};
