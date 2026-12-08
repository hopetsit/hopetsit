// 658 — « Message » d'un propriétaire à un AUTRE propriétaire non ami, depuis
// la PawMap. Aucune route serveur n'ouvre cette discussion (/conversations/start
// attend un gardien ou un promeneur → 400 ; journal 874c38a7, 07/12, un vrai
// propriétaire a essayé 4 fois). On le dit et on propose la demande d'ami.
// 9 langues, tutoiement, portugais du Portugal, aucun émoji. {name} est
// remplacé par `replaceAll` (pas `trParams`).
const Map<String, Map<String, String>> chat658I18n =
    <String, Map<String, String>>{
  'fr': <String, String>{
    'chat658_owner_friend_title': 'Écrire à {name}',
    'chat658_owner_friend_body':
        "Entre propriétaires, la discussion s'ouvre une fois amis. Envoie une demande d'ami : tu pourras écrire dès qu'elle sera acceptée.",
    'chat658_owner_friend_send': "Envoyer une demande d'ami",
    'chat658_owner_friend_sent': "Demande d'ami envoyée à {name}",
    'chat658_owner_friend_pending':
        "Ta demande d'ami est déjà envoyée. Tu pourras écrire à {name} dès qu'elle sera acceptée.",
  },
  'en': <String, String>{
    'chat658_owner_friend_title': 'Message {name}',
    'chat658_owner_friend_body':
        "Between pet owners, chat opens once you're friends. Send a friend request: you can write as soon as it's accepted.",
    'chat658_owner_friend_send': 'Send friend request',
    'chat658_owner_friend_sent': 'Friend request sent to {name}',
    'chat658_owner_friend_pending':
        "Your friend request is already sent. You can message {name} as soon as it's accepted.",
  },
  'es': <String, String>{
    'chat658_owner_friend_title': 'Escribir a {name}',
    'chat658_owner_friend_body':
        'Entre dueños, el chat se abre cuando sois amigos. Envía una solicitud de amistad: podrás escribir en cuanto la acepten.',
    'chat658_owner_friend_send': 'Enviar solicitud de amistad',
    'chat658_owner_friend_sent': 'Solicitud de amistad enviada a {name}',
    'chat658_owner_friend_pending':
        'Tu solicitud de amistad ya está enviada. Podrás escribir a {name} en cuanto la acepte.',
  },
  'de': <String, String>{
    'chat658_owner_friend_title': '{name} schreiben',
    'chat658_owner_friend_body':
        'Unter Tierhaltern öffnet sich der Chat, sobald ihr befreundet seid. Schick eine Freundschaftsanfrage: Du kannst schreiben, sobald sie angenommen ist.',
    'chat658_owner_friend_send': 'Freundschaftsanfrage senden',
    'chat658_owner_friend_sent': 'Freundschaftsanfrage an {name} gesendet',
    'chat658_owner_friend_pending':
        'Deine Freundschaftsanfrage ist schon gesendet. Du kannst {name} schreiben, sobald sie angenommen ist.',
  },
  'it': <String, String>{
    'chat658_owner_friend_title': 'Scrivi a {name}',
    'chat658_owner_friend_body':
        'Tra proprietari, la chat si apre quando siete amici. Invia una richiesta di amicizia: potrai scrivere appena verrà accettata.',
    'chat658_owner_friend_send': 'Invia richiesta di amicizia',
    'chat658_owner_friend_sent': 'Richiesta di amicizia inviata a {name}',
    'chat658_owner_friend_pending':
        'La tua richiesta di amicizia è già stata inviata. Potrai scrivere a {name} appena verrà accettata.',
  },
  'pt': <String, String>{
    'chat658_owner_friend_title': 'Escrever a {name}',
    'chat658_owner_friend_body':
        'Entre donos, a conversa abre-se quando forem amigos. Envia um pedido de amizade: podes escrever assim que for aceite.',
    'chat658_owner_friend_send': 'Enviar pedido de amizade',
    'chat658_owner_friend_sent': 'Pedido de amizade enviado a {name}',
    'chat658_owner_friend_pending':
        'O teu pedido de amizade já foi enviado. Podes escrever a {name} assim que for aceite.',
  },
  'ko': <String, String>{
    'chat658_owner_friend_title': '{name}님에게 메시지',
    'chat658_owner_friend_body':
        '반려인끼리는 친구가 되면 채팅이 열려요. 친구 요청을 보내세요. 수락되면 바로 메시지를 보낼 수 있어요.',
    'chat658_owner_friend_send': '친구 요청 보내기',
    'chat658_owner_friend_sent': '{name}님에게 친구 요청을 보냈어요',
    'chat658_owner_friend_pending':
        '이미 친구 요청을 보냈어요. 수락되면 {name}님에게 메시지를 보낼 수 있어요.',
  },
  'ja': <String, String>{
    'chat658_owner_friend_title': '{name}さんにメッセージ',
    'chat658_owner_friend_body':
        '飼い主同士は、友だちになるとチャットできます。友だちリクエストを送ってください。承認されるとすぐにメッセージを送れます。',
    'chat658_owner_friend_send': '友だちリクエストを送る',
    'chat658_owner_friend_sent': '{name}さんに友だちリクエストを送りました',
    'chat658_owner_friend_pending':
        '友だちリクエストは送信済みです。承認されると{name}さんにメッセージを送れます。',
  },
  'pl': <String, String>{
    'chat658_owner_friend_title': 'Napisz do: {name}',
    'chat658_owner_friend_body':
        'Między właścicielami czat otwiera się, gdy jesteście znajomymi. Wyślij zaproszenie do znajomych: napiszesz, gdy tylko zostanie przyjęte.',
    'chat658_owner_friend_send': 'Wyślij zaproszenie do znajomych',
    'chat658_owner_friend_sent': 'Wysłano zaproszenie do znajomych: {name}',
    'chat658_owner_friend_pending':
        'Zaproszenie do znajomych zostało już wysłane. Napiszesz do: {name}, gdy tylko zostanie przyjęte.',
  },
};
