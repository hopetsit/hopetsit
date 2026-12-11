// 661 (Daniel, 11/12 — « le rdv et le paiement via l'accueil et Réservations
// vraiment faciles pour toute personne ») — bloc `meeting661` de
// `GET /bookings/:id` (serveur : backend/src/utils/meeting661.js).
//
// Contrat : { placeLabel: owner_home | provider_home | meeting_point, whose:
// owner | provider, address?, lat?, lng?, ownerPhone?, providerPhone?,
// ownerFirstName?, providerFirstName? }. Le serveur ne renvoie le bloc qu'aux
// deux parties d'une réservation PAYÉE et valable (sinon `null`) ; un champ
// absent veut dire « on ne sait pas » : l'app n'affiche alors ni la ligne ni
// le bouton, et n'invente jamais rien.
//
// ⚠️ Les numéros de téléphone ne sont JAMAIS écrits dans un journal.

class Meeting661 {
  /// 'owner_home' | 'provider_home' | 'meeting_point'.
  final String placeLabel;

  /// 'owner' | 'provider' : chez qui a lieu la remise.
  final String whose;
  final String address;
  final double? lat;
  final double? lng;
  final String ownerPhone;
  final String providerPhone;
  final String ownerFirstName;
  final String providerFirstName;

  const Meeting661({
    required this.placeLabel,
    this.whose = '',
    this.address = '',
    this.lat,
    this.lng,
    this.ownerPhone = '',
    this.providerPhone = '',
    this.ownerFirstName = '',
    this.providerFirstName = '',
  });

  static String _s(dynamic v) => v is String ? v.trim() : '';

  static double? _d(dynamic v) {
    final double? x = v is num ? v.toDouble() : double.tryParse('${v ?? ''}');
    if (x == null || x.isNaN || x.isInfinite) return null;
    return x;
  }

  /// null quand le serveur n'envoie rien d'utilisable (non payé, verrou,
  /// serveur d'avant 661, champ mal formé).
  static Meeting661? tryParse(dynamic v) {
    if (v is! Map) return null;
    final m = Map<String, dynamic>.from(v);
    final place = _s(m['placeLabel']);
    if (place != 'owner_home' && place != 'provider_home' && place != 'meeting_point') {
      return null;
    }
    double? lat = _d(m['lat']);
    double? lng = _d(m['lng']);
    if (lat == null || lng == null || lat.abs() > 90 || lng.abs() > 180 || (lat == 0 && lng == 0)) {
      lat = null;
      lng = null;
    }
    return Meeting661(
      placeLabel: place,
      whose: _s(m['whose']),
      address: _s(m['address']),
      lat: lat,
      lng: lng,
      ownerPhone: _s(m['ownerPhone']),
      providerPhone: _s(m['providerPhone']),
      ownerFirstName: _s(m['ownerFirstName']),
      providerFirstName: _s(m['providerFirstName']),
    );
  }

  bool get hasCoords => lat != null && lng != null;

  /// On sait où aller (adresse écrite ou position).
  bool get hasPlace => address.isNotEmpty || hasCoords;

  /// Téléphone de L'AUTRE personne ('' si inconnu).
  String otherPhone({required bool viewerIsOwner}) =>
      viewerIsOwner ? providerPhone : ownerPhone;

  /// Prénom de l'autre personne ('' si inconnu).
  String otherFirstName({required bool viewerIsOwner}) =>
      viewerIsOwner ? providerFirstName : ownerFirstName;

  /// La remise a lieu chez la personne qui lit (« Chez toi ») : pas
  /// d'itinéraire à proposer.
  bool atViewerHome({required bool viewerIsOwner}) =>
      (placeLabel == 'owner_home' && viewerIsOwner) ||
      (placeLabel == 'provider_home' && !viewerIsOwner);
}
