// 677 (ZOE, lot R) — un seul nom par rôle, premier temps (build_677/contrat_mots.md, C2 et D7).
// Seulement les textes où un même rôle portait un second nom, dans 6 langues : fr, ko, de, es, pt, ja.
// en, it, pl : rien à changer, donc vides (les garde-fous lisent `paquet['fr']!`).
// Ce paquet doit passer APRÈS les paquets qui portent ces clés dans `v565Packs`.
const Map<String, Map<String, String>> roles677I18n = <String, Map<String, String>>{
  // « Garde d'animaux » est le nom du service, pas du rôle (connexion, « Mes profils », PawMap).
  'fr': <String, String>{
    'role_pet_sitter': "Gardien",
    'auth_role_pet_sitter': "Gardien",
  },
  'en': <String, String>{},
  'it': <String, String>{},
  'pl': <String, String>{},
  // 펫시터 · 산책 도우미 · 반려인. « 서비스 제공자 » quand le texte vaut pour les deux métiers.
  'ko': <String, String>{
    'owner_service_provider_section': "서비스 제공자",
    'notif_body_provider_sent_request': "서비스 제공자가 요청을 보냈어요.",
    'bob617_sent_walkers': "{km} km 이내의 산책 도우미 {n}명에게 알렸습니다. 보통 당일에 답합니다.",
    'svc587_opt_pickup_sub': "산책 도우미가 강아지를 데리러 와요",
    'svc587_show_at_owner': "반려인 집",
    'svc587_show_both': "반려인 집 또는 펫시터 집",
  },
  // Tiersitter · Gassigeher · Tierhalter. Les deux métiers quand le texte vaut pour les deux.
  'de': <String, String>{
    'zoe613_published_no_count': "Deine Anfrage ist veröffentlicht: Tiersitter und Gassigeher in deiner Nähe sehen sie.",
    'contact_gate_body_owner': "Dein Tiersitter oder Gassigeher braucht sie für den Termin. Sie werden erst geteilt, wenn die Buchung bestätigt ist.",
    'v565_ho_owner_confirm_pickup_desc': "Dein Tiersitter oder Gassigeher gibt an, dein Tier abgeholt zu haben. Bestätige mit einem Tipp.",
    'v565_ho_pickup_confirmed_msg': "Dein Tiersitter oder Gassigeher wurde benachrichtigt. Bei der Rückkehr fragen wir dich noch einmal.",
    'dem661_price_sub': "Das erhält dein Tiersitter oder Gassigeher für die ganze Anfrage.",
    'dem661_contact_todo_body': "Dein Tiersitter oder Gassigeher braucht sie für den Termin.",
    'bob617_sent_walkers': "{n} Gassigeher im Umkreis von {km} km wurden benachrichtigt. Sie antworten meist noch am selben Tag.",
    'top_walker_achieved': "Du bist ein Top-Gassigeher!",
    'top_walker_badge': "Werde Top-Gassigeher",
    'top_walker_need_more': "Noch @walks Spaziergänge und @rating zum Top-Gassigeher (15% Provision).",
    'lists569_owner_section': "Tierhalter",
    'svc587_show_at_owner': "Beim Tierhalter",
    'svc587_show_both': "Beim Tierhalter oder Tiersitter",
    'svc587_show_pickup': "Abholung beim Tierhalter",
    'near668_title': "Die nächsten Tiersitter",
  },
  // cuidador · paseador · dueño
  'es': <String, String>{
    'top_sitter_badge': "Top Cuidador",
    'top_sitter_achieved': "¡Eres Top Cuidador!",
    'top_walker_achieved': "¡Eres Top Paseador!",
    'top_walker_badge': "Conviértete en Top Paseador",
    'top_walker_need_more': "Faltan @walks paseos y @rating para ser Top Paseador (15% de comisión).",
    'role_owner': "Dueño",
    'fixes576_role_owner': "Dueño",
    'lists569_owner_section': "Dueño",
    'pawmap_legend_owner': "Dueño",
    'profile_unknown_owner': "Dueño",
  },
  // pet sitter · passeador · dono
  'pt': <String, String>{
    'pawfollow_request_provider_wants_to_share': "O passeador / pet sitter quer partilhar a sua posição contigo",
    'top_walker_achieved': "És um Top Passeador!",
    'top_walker_badge': "Torna-te Top Passeador",
    'top_walker_need_more': "Faltam @walks passeios e @rating para seres Top Passeador (15% de comissão).",
    'role_owner': "Dono",
    'fixes576_role_owner': "Dono",
    'lists569_owner_section': "Dono",
    'profile_unknown_owner': "Dono",
    'invoice_pdf_owner_role': "Dono",
  },
  // シッター · ドッグウォーカー · 飼い主
  'ja': <String, String>{
    'ui567_role_walker': "ドッグウォーカー",
    'pawmap_legend_walker': "ドッグウォーカー",
    'ps0912_role_walker': "ドッグウォーカー",
    'pm667_role_walker': "ドッグウォーカー",
    'auth_choose_account_type_msg': "アカウントの種類を選んでください（飼い主・シッター・ドッグウォーカー）。",
    'shop_pf_free_body': "友達と現在地をライブ共有（1セッション30分、アプリ起動中）し、サービス中のドッグウォーカーやシッターを追跡できます。",
    'pawmap586_see_walkers': "ドッグウォーカー",
    'pawmap586_publish_help': "お世話や散歩の依頼を投稿しましょう。近くのシッターやドッグウォーカーに通知されます。",
    'svc587_opt_pickup_sub': "ドッグウォーカーが犬を迎えに来ます",
    'meet667_invite_body': "これからお願いするシッターさんやドッグウォーカーさんに、無料で気軽に会えます。",
    'why667_pay_s': "シッターさんやドッグウォーカーさんへの入金は、ペットが戻ったあとです。",
    'why667_photo_s': "シッターさんやドッグウォーカーさんが開始時に写真を追加できます。",
    'why667_walk_s': "ドッグウォーカーさんが位置を共有すると、PawMapでライブ表示されます。",
    'near668_title_walk': "いちばん近いドッグウォーカー",
  },
};
