// 665 (14/12, essai de Daniel) — « Ma position » et « Carte » ne remplissaient
// que la VILLE : l'adresse restait vide, avec « Entre ton adresse » en rouge.
// Ici : l'adresse écrite comme dans le pays (« 12 rue de Lévis », « Carrer de
// Sant Josep, 12 »), à partir du géocodeur du téléphone ou d'OpenStreetMap.
// Fonctions PURES, testées.

/// « V9MG+XX » (code Plus de Google) : jamais une rue.
bool isPlusCode665(String s) =>
    RegExp(r'^[23456789CFGHJMPQRVWX]{4,8}\+[23456789CFGHJMPQRVWX]{2,3}\b', caseSensitive: false).hasMatch(s.trim());

/// Pays où le numéro s'écrit AVANT la rue.
const Set<String> _numberFirst665 = {'FR', 'MC', 'US', 'CA', 'GB', 'IE', 'AU', 'NZ', 'LU'};

/// Pays qui séparent la rue et le numéro par une virgule.
const Set<String> _comma665 = {'ES', 'IT', 'PT'};

String joinStreet665({required String road, required String number, String iso = ''}) {
  final r = road.trim();
  final n = number.trim();
  if (r.isEmpty || isPlusCode665(r)) return '';
  if (n.isEmpty || isPlusCode665(n) || n == r || RegExp('(^|\\W)${RegExp.escape(n)}(\\W|\$)').hasMatch(r)) return r;
  final c = iso.trim().toUpperCase();
  if (_numberFirst665.contains(c)) return '$n $r';
  if (_comma665.contains(c)) return '$r, $n';
  return '$r $n';
}

/// Rue (et numéro) d'une fiche du géocodeur du téléphone, ou '' si elle n'en a
/// pas (pleine campagne, code Plus, simple nom de ville).
String streetOfPlacemark665({
  String? thoroughfare,
  String? subThoroughfare,
  String? street,
  String? city,
  String? iso,
}) {
  final built = joinStreet665(road: thoroughfare ?? '', number: subThoroughfare ?? '', iso: iso ?? '');
  if (built.isNotEmpty) return built;
  final s = (street ?? '').trim();
  if (s.isEmpty || isPlusCode665(s)) return '';
  if (s.toLowerCase() == (city ?? '').trim().toLowerCase()) return '';
  // « 日本、〒150-0002 東京都… » : on enlève le pays et le code postal.
  return s.replaceFirst(RegExp(r'^日本、?\s*'), '').replaceFirst(RegExp(r'^〒\s*\d{3}-?\d{4}\s*'), '').trim();
}

/// Ligne d'adresse complète pour un champ unique : rue + code postal. Vide si
/// la rue est inconnue (on ne remplit jamais avec une adresse incomplète).
String addressLine665(Map<String, dynamic>? a, {bool withPostal = true}) {
  final street = (a?['street'] ?? '').toString().trim();
  if (street.isEmpty || isPlusCode665(street)) return '';
  final postal = (a?['postalCode'] ?? '').toString().trim();
  if (!withPostal || postal.isEmpty || street.contains(postal)) return street;
  return '$street, $postal';
}
