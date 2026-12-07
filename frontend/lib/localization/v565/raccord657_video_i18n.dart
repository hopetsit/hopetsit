// raccords 1 et 9 — vidéos de la galerie (limite selon la voie, « en préparation »).
// Paquet écrit À LA MAIN (pas par build657.py) : il survit à une régénération
// de lot657_i18n.dart. Règle : il ne redéfinit AUCUNE clé de lot657I18n
// (contrôlé par test/raccord657_i18n_test.dart). 9 langues, tutoiement,
// portugais du Portugal, aucun émoji, noms de produit jamais traduits.
const Map<String, Map<String, String>> raccord657VideoI18n =
    <String, Map<String, String>>{
  'fr': <String, String>{
    'rac657v_preparing': "Vidéo en préparation…",
    'rac657v_preparing_hint': "Tu pourras la regarder dans quelques minutes.",
  },
  'en': <String, String>{
    'rac657v_preparing': "Preparing video…",
    'rac657v_preparing_hint': "You can watch it in a few minutes.",
  },
  'es': <String, String>{
    'rac657v_preparing': "Preparando el vídeo…",
    'rac657v_preparing_hint': "Podrás verlo en unos minutos.",
  },
  'de': <String, String>{
    'rac657v_preparing': "Video wird vorbereitet…",
    'rac657v_preparing_hint': "In ein paar Minuten kannst du es ansehen.",
  },
  'it': <String, String>{
    'rac657v_preparing': "Video in preparazione…",
    'rac657v_preparing_hint': "Potrai guardarlo tra qualche minuto.",
  },
  'pt': <String, String>{
    'rac657v_preparing': "Vídeo em preparação…",
    'rac657v_preparing_hint': "Vais poder vê-lo daqui a alguns minutos.",
  },
  'ko': <String, String>{
    'rac657v_preparing': "동영상 준비 중…",
    'rac657v_preparing_hint': "몇 분 뒤에 볼 수 있어요.",
  },
  'ja': <String, String>{
    'rac657v_preparing': "動画を準備中…",
    'rac657v_preparing_hint': "数分後に見られます。",
  },
  'pl': <String, String>{
    'rac657v_preparing': "Film w przygotowaniu…",
    'rac657v_preparing_hint': "Obejrzysz go za kilka minut.",
  },
};
