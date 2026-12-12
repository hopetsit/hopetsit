// 663 (PAM, lot PAWMAP — essai de Daniel du 12/12/2026 sur deux téléphones, à Pego) :
// « sur la PawMap j'avais aucun signal d'annonce ; près de chez moi j'étais à Pego il me met Murcia ;
//   agrandir le rayon à 250 km ».
//   · refus « trop loin » d'une candidature : écrit par l'app, dans sa langue, avec la distance et la limite
//     que le serveur vient de donner (plus de « Erreur » suivi d'une phrase à « 100 km ») ;
//   · liste « Demandes près de moi » vide : dit jusqu'où on a cherché ;
//   · position de profil qui a suivi le téléphone : la personne le lit (« Te voilà à … »).
// 9 langues ; variables {km} {max} {city} (jamais accentuées, jamais traduites).
const Map<String, Map<String, String>> pawmap663I18n = <String, Map<String, String>>{
  'fr': <String, String>{
    'pm663_too_far_title': "Trop loin pour postuler",
    'pm663_too_far_body': "Cette demande est à {km} km de toi. Tu peux postuler jusqu'à {max} km.",
    'pm663_too_far_body_nokm': "Cette demande est trop loin de toi. Tu peux postuler jusqu'à {max} km.",
    'pm663_too_far_plain': "Cette demande est trop loin de toi pour postuler.",
    'pm663_requests_none': "Aucune demande à moins de {max} km de toi pour l'instant.",
    'pm663_place_title': "Ta position est à jour",
    'pm663_place_updated': "Te voilà à {city}. Les demandes et les profils partent de là.",
  },
  'en': <String, String>{
    'pm663_too_far_title': "Too far to apply",
    'pm663_too_far_body': "This request is {km} km from you. You can apply up to {max} km away.",
    'pm663_too_far_body_nokm': "This request is too far from you. You can apply up to {max} km away.",
    'pm663_too_far_plain': "This request is too far from you to apply.",
    'pm663_requests_none': "No request within {max} km of you right now.",
    'pm663_place_title': "Your location is up to date",
    'pm663_place_updated': "You're now in {city}. Requests and profiles start from there.",
  },
  'es': <String, String>{
    'pm663_too_far_title': "Demasiado lejos para postularte",
    'pm663_too_far_body': "Esta solicitud está a {km} km de ti. Puedes postularte hasta {max} km.",
    'pm663_too_far_body_nokm': "Esta solicitud está demasiado lejos de ti. Puedes postularte hasta {max} km.",
    'pm663_too_far_plain': "Esta solicitud está demasiado lejos de ti para postularte.",
    'pm663_requests_none': "Ninguna solicitud a menos de {max} km de ti por ahora.",
    'pm663_place_title': "Tu ubicación está al día",
    'pm663_place_updated': "Ahora estás en {city}. Las solicitudes y los perfiles parten de ahí.",
  },
  'de': <String, String>{
    'pm663_too_far_title': "Zu weit weg zum Bewerben",
    'pm663_too_far_body': "Diese Anfrage ist {km} km von dir entfernt. Du kannst dich bis {max} km bewerben.",
    'pm663_too_far_body_nokm': "Diese Anfrage ist zu weit von dir entfernt. Du kannst dich bis {max} km bewerben.",
    'pm663_too_far_plain': "Diese Anfrage ist zu weit von dir entfernt, um dich zu bewerben.",
    'pm663_requests_none': "Im Moment keine Anfrage im Umkreis von {max} km.",
    'pm663_place_title': "Dein Standort ist aktuell",
    'pm663_place_updated': "Du bist jetzt in {city}. Anfragen und Profile gehen von dort aus.",
  },
  'it': <String, String>{
    'pm663_too_far_title': "Troppo lontano per candidarti",
    'pm663_too_far_body': "Questa richiesta è a {km} km da te. Puoi candidarti fino a {max} km.",
    'pm663_too_far_body_nokm': "Questa richiesta è troppo lontana da te. Puoi candidarti fino a {max} km.",
    'pm663_too_far_plain': "Questa richiesta è troppo lontana da te per candidarti.",
    'pm663_requests_none': "Nessuna richiesta entro {max} km da te per ora.",
    'pm663_place_title': "La tua posizione è aggiornata",
    'pm663_place_updated': "Ora sei a {city}. Richieste e profili partono da lì.",
  },
  'pt': <String, String>{
    'pm663_too_far_title': "Longe demais para te candidatares",
    'pm663_too_far_body': "Este pedido está a {km} km de ti. Podes candidatar-te até {max} km.",
    'pm663_too_far_body_nokm': "Este pedido está longe demais de ti. Podes candidatar-te até {max} km.",
    'pm663_too_far_plain': "Este pedido está longe demais de ti para te candidatares.",
    'pm663_requests_none': "Nenhum pedido a menos de {max} km de ti por agora.",
    'pm663_place_title': "A tua localização está atualizada",
    'pm663_place_updated': "Agora estás em {city}. Os pedidos e os perfis partem daí.",
  },
  'ko': <String, String>{
    'pm663_too_far_title': "지원하기에는 너무 멀어요",
    'pm663_too_far_body': "이 요청은 회원님과 {km} km 떨어져 있어요. {max} km 이내까지 지원할 수 있어요.",
    'pm663_too_far_body_nokm': "이 요청은 회원님과 너무 멀어요. {max} km 이내까지 지원할 수 있어요.",
    'pm663_too_far_plain': "이 요청은 지원하기에 너무 멀리 있어요.",
    'pm663_requests_none': "지금은 {max} km 이내에 요청이 없어요.",
    'pm663_place_title': "위치가 업데이트되었어요",
    'pm663_place_updated': "지금 {city}에 있어요. 요청과 프로필이 이곳을 기준으로 표시돼요.",
  },
  'ja': <String, String>{
    'pm663_too_far_title': "応募するには遠すぎます",
    'pm663_too_far_body': "この依頼はあなたから {km} km 離れています。応募できるのは {max} km 以内です。",
    'pm663_too_far_body_nokm': "この依頼はあなたから遠すぎます。応募できるのは {max} km 以内です。",
    'pm663_too_far_plain': "この依頼は遠すぎて応募できません。",
    'pm663_requests_none': "今は {max} km 以内に依頼がありません。",
    'pm663_place_title': "位置情報を更新しました",
    'pm663_place_updated': "現在地は {city} です。依頼とプロフィールはここを基準に表示されます。",
  },
  'pl': <String, String>{
    'pm663_too_far_title': "Za daleko, żeby się zgłosić",
    'pm663_too_far_body': "To zgłoszenie jest {km} km od Ciebie. Możesz zgłaszać się do {max} km.",
    'pm663_too_far_body_nokm': "To zgłoszenie jest za daleko od Ciebie. Możesz zgłaszać się do {max} km.",
    'pm663_too_far_plain': "To zgłoszenie jest za daleko od Ciebie, żeby się zgłosić.",
    'pm663_requests_none': "Na razie brak zgłoszeń w promieniu {max} km od Ciebie.",
    'pm663_place_title': "Twoja lokalizacja jest aktualna",
    'pm663_place_updated': "Jesteś teraz w {city}. Zgłoszenia i profile są liczone stąd.",
  },
};
