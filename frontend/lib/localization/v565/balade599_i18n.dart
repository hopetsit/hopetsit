// v599 (29/09/2026) — LA BALADE : fond « carte en préparation » sous la carte
// (Oppo A40 : 5 s de zone vide avant les tuiles), section « La Balade » de
// « Comprendre la PawMap » (ce que voit la personne en balade, ce que voient
// les autres, le point vert du menu). 9 langues, mêmes clés.
// Mêmes textes que ~/hopetsit-social/pawmap_599/balade_textes_9langues.json
// (repris par LEO pour la page « Comprendre la PawMap » du site).
const Map<String, Map<String, String>> balade599I18n =
    <String, Map<String, String>>{
  'fr': <String, String>{
    'pawmap599_map_preparing': 'Carte en préparation…',
    'help599_sec_balade': 'La Balade',
    'help599_ex_balade':
        'Kathy promène Rex : sur sa carte, son rond « Moi » avance et laisse une courte traîne framboise ; à droite, un badge vert au-dessus du bouton Balade indique « 12 min » et le nombre de personnes qui la suivent. Chez ses amis, Kathy est un rond avec sa photo, un halo framboise discret et « en direct · maintenant ».',
    'help599_t_me': 'Toi, en balade',
    'help599_b_me':
        'Touche le bouton Balade (barre de droite). Ton rond « Moi » bouge avec toi, une courte traîne framboise te suit et un badge vert, juste au-dessus du bouton, montre la durée et le nombre de personnes qui te suivent. Touche à nouveau Balade pour finir : tout s\'efface aussitôt, sur tous tes téléphones.',
    'help599_t_others': 'Ce que voient les autres',
    'help599_b_others':
        'Tes amis, ta famille, et le propriétaire pendant une réservation en cours : ton rond porte ta photo, un halo framboise discret, la bulle « en direct · maintenant » et une courte traîne derrière toi. Sans signal pendant 2 min, le rond s\'éteint et affiche « Vu il y a X » ; après 10 min, il disparaît.',
    'help599_t_dot': 'Le chiot du menu',
    // 666 — lecteur d'écran, ondes « en direct » du menu.
    'nav666_pawmap_live': 'PawMap, un ami est en direct',
    'help599_b_dot':
        'Sans ouvrir la carte : des ondes apparaissent autour du chiot du menu dès qu\'un ami est en direct, ou pendant ta propre balade. Elles ne bougent plus si ton direct est lancé mais que ta position ne part plus (GPS ou réseau coupé). Touche le chiot : la carte s\'ouvre. Les ondes disparaissent quand plus personne n\'est en direct.',
    'help599_img_caption':
        'À gauche : ce que voit la personne en balade. À droite : ce que voient les autres.',
  },
  'en': <String, String>{
    'pawmap599_map_preparing': 'Map loading…',
    'help599_sec_balade': 'The Walk',
    'help599_ex_balade':
        'Kathy is walking Rex: on her map, her “Me” circle moves and leaves a short raspberry trail; on the right, a green badge above the Walk button shows “12 min” and how many people follow her. For her friends, Kathy is a circle with her photo, a soft raspberry glow and “live · right now”.',
    'help599_t_me': 'You, on a walk',
    'help599_b_me':
        'Tap the Walk button (right bar). Your “Me” circle moves with you, a short raspberry trail follows you and a green badge, just above the button, shows how long you\'ve been out and how many people follow you. Tap Walk again to finish: everything clears at once, on all your phones.',
    'help599_t_others': 'What others see',
    'help599_b_others':
        'Your friends, your family, and the owner during a booking in progress: your circle shows your photo, a soft raspberry glow, the bubble “live · right now” and a short trail behind you. After 2 min without signal, the circle dims and shows “Seen X ago”; after 10 min, it disappears.',
    'help599_t_dot': 'The puppy in the menu',
    // 666 — lecteur d'écran, ondes « en direct » du menu.
    'nav666_pawmap_live': 'PawMap, a friend is live',
    'help599_b_dot':
        'Without opening the map: waves appear around the puppy in the menu as soon as a friend is live, or during your own walk. They stop moving if your live is on but your position is no longer being sent (GPS or network lost). Tap the puppy: the map opens. The waves disappear when nobody is live any more.',
    'help599_img_caption':
        'Left: what the person on a walk sees. Right: what others see.',
  },
  'es': <String, String>{
    'pawmap599_map_preparing': 'Preparando el mapa…',
    'help599_sec_balade': 'El Paseo',
    'help599_ex_balade':
        'Kathy pasea a Rex: en su mapa, su círculo «Yo» avanza y deja una estela morada corta; a la derecha, una insignia verde encima del botón Paseo indica «12 min» y cuántas personas la siguen. Para sus amigos, Kathy es un círculo con su foto, un halo morado discreto y «en directo · ahora mismo».',
    'help599_t_me': 'Tú, de paseo',
    'help599_b_me':
        'Toca el botón Paseo (barra derecha). Tu círculo «Yo» se mueve contigo, una estela morada corta te sigue y una insignia verde, justo encima del botón, muestra la duración y cuántas personas te siguen. Vuelve a tocar Paseo para terminar: todo se borra al instante, en todos tus teléfonos.',
    'help599_t_others': 'Lo que ven los demás',
    'help599_b_others':
        'Tus amigos, tu familia y el propietario durante una reserva en curso: tu círculo lleva tu foto, un halo morado discreto, la burbuja «en directo · ahora mismo» y una estela corta detrás de ti. Tras 2 min sin señal, el círculo se apaga y muestra «Visto hace X»; a los 10 min desaparece.',
    'help599_t_dot': 'El cachorro del menú',
    // 666 — lecteur d'écran, ondes « en direct » du menu.
    'nav666_pawmap_live': 'PawMap, un amigo está en directo',
    'help599_b_dot':
        'Sin abrir el mapa: aparecen ondas alrededor del cachorro del menú en cuanto un amigo está en directo, o durante tu propio paseo. Dejan de moverse si tu directo está activado pero tu posición ya no se envía (GPS o red cortados). Toca el cachorro: el mapa se abre. Las ondas desaparecen cuando ya nadie está en directo.',
    'help599_img_caption':
        'Izquierda: lo que ve la persona de paseo. Derecha: lo que ven los demás.',
  },
  'de': <String, String>{
    'pawmap599_map_preparing': 'Karte wird vorbereitet…',
    'help599_sec_balade': 'Der Spaziergang',
    'help599_ex_balade':
        'Kathy geht mit Rex spazieren: Auf ihrer Karte bewegt sich ihr „Ich“-Kreis und hinterlässt eine kurze himbeerrote Spur; rechts zeigt ein grünes Abzeichen über der Gassi-Taste „12 Min.“ und wie viele ihr folgen. Für ihre Freunde ist Kathy ein Kreis mit ihrem Foto, einem dezenten himbeerroten Schimmer und „live · gerade eben“.',
    'help599_t_me': 'Du, unterwegs',
    'help599_b_me':
        'Tippe auf die Gassi-Taste (rechte Leiste). Dein „Ich“-Kreis bewegt sich mit dir, eine kurze himbeerrote Spur folgt dir und ein grünes Abzeichen direkt über der Taste zeigt die Dauer und wie viele dir folgen. Tippe erneut auf Gassi, um zu beenden: Alles verschwindet sofort, auf allen deinen Telefonen.',
    'help599_t_others': 'Was die anderen sehen',
    'help599_b_others':
        'Deine Freunde, deine Familie und der Besitzer während einer laufenden Buchung: Dein Kreis trägt dein Foto, einen dezenten himbeerroten Schimmer, die Blase „live · gerade jetzt“ und eine kurze Spur hinter dir. Nach 2 Min ohne Signal wird der Kreis dunkler und zeigt „Zuletzt vor X“; nach 10 Min verschwindet er.',
    'help599_t_dot': 'Der Welpe im Menü',
    // 666 — lecteur d'écran, ondes « en direct » du menu.
    'nav666_pawmap_live': 'PawMap, ein Freund ist live',
    'help599_b_dot':
        'Ohne die Karte zu öffnen: Wellen erscheinen um den Welpen im Menü, sobald ein Freund live ist oder während deines eigenen Spaziergangs. Sie bewegen sich nicht mehr, wenn dein Live läuft, deine Position aber nicht mehr gesendet wird (GPS oder Netz weg). Tippe auf den Welpen: Die Karte öffnet sich. Die Wellen verschwinden, wenn niemand mehr live ist.',
    'help599_img_caption':
        'Links: was die Person unterwegs sieht. Rechts: was die anderen sehen.',
  },
  'it': <String, String>{
    'pawmap599_map_preparing': 'Mappa in preparazione…',
    'help599_sec_balade': 'La Passeggiata',
    'help599_ex_balade':
        'Kathy porta a spasso Rex: sulla sua mappa, il suo cerchio «Io» avanza e lascia una breve scia lampone; a destra, un badge verde sopra il pulsante Passeggio mostra «12 min» e quante persone la seguono. Per i suoi amici, Kathy è un cerchio con la sua foto, un alone lampone discreto e «in diretta · adesso».',
    'help599_t_me': 'Tu, in passeggiata',
    'help599_b_me':
        'Tocca il pulsante Passeggio (barra destra). Il tuo cerchio «Io» si muove con te, una breve scia lampone ti segue e un badge verde, proprio sopra il pulsante, mostra la durata e quante persone ti seguono. Tocca di nuovo Passeggio per finire: tutto sparisce subito, su tutti i tuoi telefoni.',
    'help599_t_others': 'Cosa vedono gli altri',
    'help599_b_others':
        'I tuoi amici, la tua famiglia e il proprietario durante una prenotazione in corso: il tuo cerchio porta la tua foto, un alone lampone discreto, la bolla «in diretta · adesso» e una breve scia dietro di te. Dopo 2 min senza segnale, il cerchio si spegne e mostra «Visto X fa»; dopo 10 min scompare.',
    'help599_t_dot': 'Il cucciolo del menu',
    // 666 — lecteur d'écran, ondes « en direct » du menu.
    'nav666_pawmap_live': 'PawMap, un amico è in diretta',
    'help599_b_dot':
        'Senza aprire la mappa: delle onde appaiono intorno al cucciolo del menu appena un amico è in diretta, o durante la tua passeggiata. Smettono di muoversi se la tua diretta è attiva ma la tua posizione non viene più inviata (GPS o rete assenti). Tocca il cucciolo: la mappa si apre. Le onde spariscono quando nessuno è più in diretta.',
    'help599_img_caption':
        'A sinistra: cosa vede chi è in passeggiata. A destra: cosa vedono gli altri.',
  },
  'pt': <String, String>{
    'pawmap599_map_preparing': 'Mapa em preparação…',
    'help599_sec_balade': 'O Passeio',
    'help599_ex_balade':
        'A Kathy passeia o Rex: no mapa dela, o círculo «Eu» avança e deixa um rasto framboesa curto; à direita, um emblema verde por cima do botão Passeio mostra «12 min» e quantas pessoas a seguem. Para os amigos, a Kathy é um círculo com a foto dela, um halo framboesa discreto e «em direto · agora mesmo».',
    'help599_t_me': 'Tu, a passear',
    'help599_b_me':
        'Toca no botão Passeio (barra da direita). O teu círculo «Eu» move-se contigo, um rasto framboesa curto segue-te e um emblema verde, logo por cima do botão, mostra a duração e quantas pessoas te seguem. Toca de novo em Passeio para terminar: tudo se apaga de imediato, em todos os teus telemóveis.',
    'help599_t_others': 'O que os outros veem',
    'help599_b_others':
        'Os teus amigos, a tua família e o dono durante uma reserva em curso: o teu círculo mostra a tua foto, um halo framboesa discreto, o balão «em direto · agora mesmo» e um rasto curto atrás de ti. Após 2 min sem sinal, o círculo apaga-se e mostra «Visto há X»; após 10 min, desaparece.',
    'help599_t_dot': 'O cachorrinho do menu',
    // 666 — lecteur d'écran, ondes « en direct » du menu.
    'nav666_pawmap_live': 'PawMap, um amigo está em direto',
    'help599_b_dot':
        'Sem abrir o mapa: aparecem ondas à volta do cachorrinho do menu assim que um amigo está em direto, ou durante o teu próprio passeio. Deixam de se mexer se o teu direto estiver ligado mas a tua posição já não for enviada (GPS ou rede em falta). Toca no cachorrinho: o mapa abre-se. As ondas desaparecem quando já ninguém está em direto.',
    'help599_img_caption':
        'À esquerda: o que vê quem está a passear. À direita: o que os outros veem.',
  },
  'pl': <String, String>{
    'pawmap599_map_preparing': 'Przygotowuję mapę…',
    'help599_sec_balade': 'Spacer',
    'help599_ex_balade':
        'Kathy wyprowadza Rexa: na jej mapie kółko „Ja” przesuwa się i zostawia krótki malinowy ślad; po prawej zielona plakietka nad przyciskiem Spacer pokazuje „12 min” i liczbę osób, które ją śledzą. U znajomych Kathy to kółko z jej zdjęciem, delikatną malinową poświatą i napisem „na żywo · teraz”.',
    'help599_t_me': 'Ty, na spacerze',
    'help599_b_me':
        'Dotknij przycisku Spacer (prawy pasek). Twoje kółko „Ja” porusza się razem z tobą, krótki malinowy ślad podąża za tobą, a zielona plakietka tuż nad przyciskiem pokazuje czas i liczbę osób, które cię śledzą. Dotknij Spacer ponownie, aby zakończyć: wszystko znika od razu, na wszystkich twoich telefonach.',
    'help599_t_others': 'Co widzą inni',
    'help599_b_others':
        'Twoi znajomi, rodzina i właściciel podczas trwającej rezerwacji: twoje kółko ma twoje zdjęcie, delikatną malinową poświatę, dymek „na żywo · teraz” i krótki ślad za tobą. Po 2 min bez sygnału kółko gaśnie i pokazuje „Widziano X temu”; po 10 min znika.',
    'help599_t_dot': 'Szczeniak w menu',
    // 666 — lecteur d'écran, ondes « en direct » du menu.
    'nav666_pawmap_live': 'PawMap, znajomy jest na żywo',
    'help599_b_dot':
        'Bez otwierania mapy: wokół szczeniaka w menu pojawiają się fale, gdy tylko znajomy jest na żywo albo podczas twojego własnego spaceru. Przestają się poruszać, gdy twoja transmisja jest włączona, ale pozycja nie jest już wysyłana (brak GPS lub sieci). Dotknij szczeniaka: mapa się otworzy. Fale znikają, gdy nikt nie jest już na żywo.',
    'help599_img_caption':
        'Po lewej: co widzi osoba na spacerze. Po prawej: co widzą inni.',
  },
  'ja': <String, String>{
    'pawmap599_map_preparing': '地図を準備中…',
    'help599_sec_balade': 'お散歩',
    'help599_ex_balade':
        'キャシーがレックスを散歩中：彼女の地図では「自分」の丸が動いて短いラズベリー色の軌跡を残し、右側の散歩ボタンのすぐ上に緑のバッジが出て「12分」とフォロー中の人数を表示します。友だちには、キャシーは写真入りの丸とほのかなラズベリー色の光、「ライブ・今」と表示されます。',
    'help599_t_me': 'あなたがお散歩中',
    'help599_b_me':
        '右バーの散歩ボタンをタップします。「自分」の丸があなたと一緒に動き、短いラズベリー色の軌跡があなたの後ろに続き、ボタンのすぐ上の緑のバッジが経過時間とフォロー中の人数を表示します。もう一度散歩ボタンをタップすると終了：すべてのスマホからすぐに消えます。',
    'help599_t_others': '他の人に見えるもの',
    'help599_b_others':
        '友だち、家族、そして予約中の飼い主には：あなたの丸に写真、ほのかなラズベリー色の光、「ライブ・たった今」の吹き出し、後ろに短い軌跡が表示されます。2分間信号がないと丸は暗くなり「X前に確認」と表示、10分後に消えます。',
    'help599_t_dot': 'メニューの子犬',
    // 666 — lecteur d'écran, ondes « en direct » du menu.
    'nav666_pawmap_live': 'PawMap、友だちがライブ中です',
    'help599_b_dot':
        '地図を開かなくても：友だちがライブを始めたとき、または自分がお散歩しているとき、メニューの子犬のまわりに波が出ます。自分のライブがオンなのに位置が送られていないとき（GPSや通信の切断）は、波が止まります。子犬をタップすると地図が開きます。誰もライブをしていなくなると、波は消えます。',
    'help599_img_caption': '左：お散歩中の人に見える画面。右：他の人に見える画面。',
  },
  'ko': <String, String>{
    'pawmap599_map_preparing': '지도를 준비하는 중…',
    'help599_sec_balade': '산책',
    'help599_ex_balade':
        '캐시가 렉스를 산책시켜요: 캐시의 지도에서는 「나」 원이 움직이며 짧은 라즈베리색 자취를 남기고, 오른쪽 산책 버튼 바로 위의 초록 배지에 「12분」과 팔로우하는 사람 수가 표시돼요. 친구들에게 캐시는 사진이 든 원, 은은한 라즈베리색 빛, 「실시간 · 지금」으로 보여요.',
    'help599_t_me': '산책 중인 나',
    'help599_b_me':
        '오른쪽 바의 산책 버튼을 누르세요. 「나」 원이 나와 함께 움직이고, 짧은 라즈베리색 자취가 뒤따르며, 버튼 바로 위의 초록 배지가 산책 시간과 나를 팔로우하는 사람 수를 보여 줘요. 산책 버튼을 다시 누르면 끝: 모든 휴대폰에서 바로 사라져요.',
    'help599_t_others': '다른 사람에게 보이는 것',
    'help599_b_others':
        '친구, 가족, 그리고 진행 중인 예약의 반려인에게는: 내 원에 사진, 은은한 라즈베리색 빛, 「라이브 · 지금」 말풍선, 그리고 뒤에 짧은 자취가 보여요. 2분간 신호가 없으면 원이 어두워지며 「X 전에 확인」이 표시되고, 10분 후 사라져요.',
    'help599_t_dot': '메뉴의 강아지',
    // 666 — lecteur d'écran, ondes « en direct » du menu.
    'nav666_pawmap_live': 'PawMap, 친구가 라이브 중이에요',
    'help599_b_dot':
        '지도를 열지 않아도: 친구가 실시간 공유를 시작하거나 내가 산책 중이면 메뉴의 강아지 주위에 물결이 나타나요. 내 실시간 공유가 켜져 있는데 위치가 더 이상 전송되지 않으면(GPS나 네트워크 끊김) 물결이 멈춰요. 강아지를 누르면 지도가 열려요. 아무도 실시간 공유를 하지 않으면 물결이 사라져요.',
    'help599_img_caption': '왼쪽: 산책 중인 사람이 보는 화면. 오른쪽: 다른 사람이 보는 화면.',
  },
};
