// 650f (PAM, 30/11/2026) — accord : quantité facturée dans sa vraie unité
// (visites, balades, nuits) au lieu de « Total jours ». 9 langues.
const Map<String, Map<String, String>> fix650fI18n =
    <String, Map<String, String>>{
  'en': <String, String>{
    'agr650_total_visits': 'Number of visits',
    'agr650_total_walks': 'Number of walks',
    'agr650_total_nights': 'Number of nights',
  },
  'fr': <String, String>{
    'agr650_total_visits': 'Nombre de visites',
    'agr650_total_walks': 'Nombre de balades',
    'agr650_total_nights': 'Nombre de nuits',
  },
  'es': <String, String>{
    'agr650_total_visits': 'Número de visitas',
    'agr650_total_walks': 'Número de paseos',
    'agr650_total_nights': 'Número de noches',
  },
  'de': <String, String>{
    'agr650_total_visits': 'Anzahl Besuche',
    'agr650_total_walks': 'Anzahl Spaziergänge',
    'agr650_total_nights': 'Anzahl Nächte',
  },
  'it': <String, String>{
    'agr650_total_visits': 'Numero di visite',
    'agr650_total_walks': 'Numero di passeggiate',
    'agr650_total_nights': 'Numero di notti',
  },
  'pt': <String, String>{
    'agr650_total_visits': 'Número de visitas',
    'agr650_total_walks': 'Número de passeios',
    'agr650_total_nights': 'Número de noites',
  },
  'ko': <String, String>{
    'agr650_total_visits': '방문 횟수',
    'agr650_total_walks': '산책 횟수',
    'agr650_total_nights': '숙박 일수',
  },
  'ja': <String, String>{
    'agr650_total_visits': '訪問回数',
    'agr650_total_walks': '散歩の回数',
    'agr650_total_nights': '宿泊数',
  },
  'pl': <String, String>{
    'agr650_total_visits': 'Liczba wizyt',
    'agr650_total_walks': 'Liczba spacerów',
    'agr650_total_nights': 'Liczba nocy',
  },
};
