// 676 (lot G, point 10) — une seule conversation entre deux personnes : le petit séparateur quand la réservation change
// (« Garde de Rex · tu es le gardien ») et le passage au bon profil. `{pet}` = prénoms des animaux, `{you}` = « tu es … ».
const Map<String, Map<String, String>> chat676I18n = <String, Map<String, String>>{
  'fr': <String, String>{
    'c676_care': "Garde de {pet}", 'c676_walk': "Promenade de {pet}", 'c676_care0': "Garde", 'c676_walk0': "Promenade", 'c676_friends': "Entre vous",
    'c676_you_owner': "tu es le propriétaire", 'c676_you_sitter': "tu es le gardien", 'c676_you_walker': "tu es le promeneur",
    'c676_go_owner': "Passer en propriétaire", 'c676_go_sitter': "Passer en gardien", 'c676_go_walker': "Passer en promeneur",
    'c676_go_title': "On change de profil ?", 'c676_go_body': "Dans cette réservation, {you}. On passe sur ce profil et tu reviens ici.",
  },
  'en': <String, String>{
    'c676_care': "Sitting for {pet}", 'c676_walk': "Walk for {pet}", 'c676_care0': "Pet sitting", 'c676_walk0': "Walk", 'c676_friends': "Between you two",
    'c676_you_owner': "you’re the owner", 'c676_you_sitter': "you’re the sitter", 'c676_you_walker': "you’re the walker",
    'c676_go_owner': "Switch to owner", 'c676_go_sitter': "Switch to sitter", 'c676_go_walker': "Switch to walker",
    'c676_go_title': "Switch profile?", 'c676_go_body': "In this booking, {you}. We’ll switch to that profile and bring you back here.",
  },
  'es': <String, String>{
    'c676_care': "Cuidado de {pet}", 'c676_walk': "Paseo de {pet}", 'c676_care0': "Cuidado", 'c676_walk0': "Paseo", 'c676_friends': "Entre vosotros",
    'c676_you_owner': "eres el propietario", 'c676_you_sitter': "eres el cuidador", 'c676_you_walker': "eres el paseador",
    'c676_go_owner': "Pasar a propietario", 'c676_go_sitter': "Pasar a cuidador", 'c676_go_walker': "Pasar a paseador",
    'c676_go_title': "¿Cambiamos de perfil?", 'c676_go_body': "En esta reserva, {you}. Pasamos a ese perfil y vuelves aquí.",
  },
  'de': <String, String>{
    'c676_care': "Betreuung für {pet}", 'c676_walk': "Spaziergang mit {pet}", 'c676_care0': "Betreuung", 'c676_walk0': "Spaziergang", 'c676_friends': "Zwischen euch",
    'c676_you_owner': "du bist der Tierhalter", 'c676_you_sitter': "du bist der Tiersitter", 'c676_you_walker': "du bist der Gassigeher",
    'c676_go_owner': "Als Tierhalter weiter", 'c676_go_sitter': "Als Tiersitter weiter", 'c676_go_walker': "Als Gassigeher weiter",
    'c676_go_title': "Profil wechseln?", 'c676_go_body': "In dieser Buchung: {you}. Wir wechseln zu diesem Profil und du kommst hierher zurück.",
  },
  'it': <String, String>{
    'c676_care': "Custodia di {pet}", 'c676_walk': "Passeggiata di {pet}", 'c676_care0': "Custodia", 'c676_walk0': "Passeggiata", 'c676_friends': "Tra voi due",
    'c676_you_owner': "sei il proprietario", 'c676_you_sitter': "sei il pet sitter", 'c676_you_walker': "sei il dog walker",
    'c676_go_owner': "Passa a proprietario", 'c676_go_sitter': "Passa a pet sitter", 'c676_go_walker': "Passa a dog walker",
    'c676_go_title': "Cambiamo profilo?", 'c676_go_body': "In questa prenotazione {you}. Passiamo a quel profilo e torni qui.",
  },
  'pt': <String, String>{
    'c676_care': "Estadia de {pet}", 'c676_walk': "Passeio de {pet}", 'c676_care0': "Estadia", 'c676_walk0': "Passeio", 'c676_friends': "Entre vocês",
    'c676_you_owner': "és o proprietário", 'c676_you_sitter': "és o pet sitter", 'c676_you_walker': "és o passeador",
    'c676_go_owner': "Passar a proprietário", 'c676_go_sitter': "Passar a pet sitter", 'c676_go_walker': "Passar a passeador",
    'c676_go_title': "Mudar de perfil?", 'c676_go_body': "Nesta reserva, {you}. Passamos a esse perfil e voltas aqui.",
  },
  'ko': <String, String>{
    'c676_care': "{pet} 돌봄", 'c676_walk': "{pet} 산책", 'c676_care0': "돌봄", 'c676_walk0': "산책", 'c676_friends': "둘만의 대화",
    'c676_you_owner': "내가 반려인이에요", 'c676_you_sitter': "내가 펫시터예요", 'c676_you_walker': "내가 산책 도우미예요",
    'c676_go_owner': "반려인으로 전환", 'c676_go_sitter': "펫시터로 전환", 'c676_go_walker': "산책 도우미로 전환",
    'c676_go_title': "프로필을 바꿀까요?", 'c676_go_body': "이 예약에서는 {you}. 그 프로필로 바꾸고 바로 여기로 돌아와요.",
  },
  'ja': <String, String>{
    'c676_care': "{pet}のお預かり", 'c676_walk': "{pet}のお散歩", 'c676_care0': "お預かり", 'c676_walk0': "お散歩", 'c676_friends': "ふたりの会話",
    'c676_you_owner': "あなたが飼い主", 'c676_you_sitter': "あなたがシッター", 'c676_you_walker': "あなたがドッグウォーカー",
    'c676_go_owner': "飼い主に切り替える", 'c676_go_sitter': "シッターに切り替える", 'c676_go_walker': "ドッグウォーカーに切り替える",
    'c676_go_title': "プロフィールを切り替えますか？", 'c676_go_body': "この予約では、{you}です。そのプロフィールに切り替えて、ここに戻ります。",
  },
  'pl': <String, String>{
    'c676_care': "Opieka: {pet}", 'c676_walk': "Spacer: {pet}", 'c676_care0': "Opieka", 'c676_walk0': "Spacer", 'c676_friends': "Między wami",
    'c676_you_owner': "jesteś właścicielem", 'c676_you_sitter': "jesteś opiekunem", 'c676_you_walker': "wyprowadzasz psa",
    'c676_go_owner': "Przejdź na profil właściciela", 'c676_go_sitter': "Przejdź na profil opiekuna", 'c676_go_walker': "Przejdź na profil wyprowadzacza psów",
    'c676_go_title': "Zmienić profil?", 'c676_go_body': "W tej rezerwacji {you}. Przełączymy na ten profil i wrócisz tutaj.",
  },
};
