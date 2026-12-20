// 655 (audit ZOE P2 n°14) — « Suivre en direct » (pilule violette de l'en-tête
// du chat propriétaire) n'apparaît plus AVANT une réservation : seulement
// avec une réservation payée en cours avec ce gardien / promeneur, ou quand
// un partage existe déjà (en direct, arrêté). Pure.
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/utils/ux651.dart' show serviceLabel651;

const bool kChatFollow655 = bool.fromEnvironment('CHAT_FOLLOW_655', defaultValue: true);

bool hasLivePaidBooking655(
  Iterable<BookingModel> bookings, {
  required String contactId,
  required String contactName,
}) {
  String norm(String s) => s.trim().toLowerCase().replaceAll(RegExp(r'\s+'), ' ');
  final want = norm(contactName);
  for (final b in bookings) {
    if ((b.paymentStatus ?? '').toLowerCase() != 'paid') continue;
    final st = b.status.toLowerCase();
    if (st == 'cancelled' || st == 'refunded' || st == 'completed') continue;
    final id = b.sitter.id;
    if (contactId.isNotEmpty && id.isNotEmpty) {
      if (id == contactId) return true;
      continue;
    }
    final n = norm(b.sitter.name);
    if (want.isNotEmpty && n.isNotEmpty && (n == want || n.contains(want) || want.contains(n))) return true;
  }
  return false;
}

/// P3 (ZOE 06/12) — côté GARDIEN / PROMENEUR : y a-t-il une réservation payée
/// en cours avec ce propriétaire ? (même règle que les noms : rien avant le
/// paiement). Pure.
bool hasLivePaidBookingAsProvider655(
  Iterable<BookingModel> bookings, {
  required String ownerId,
  required String ownerName,
}) {
  String norm(String s) => s.trim().toLowerCase().replaceAll(RegExp(r'\s+'), ' ');
  final want = norm(ownerName);
  for (final b in bookings) {
    if ((b.paymentStatus ?? '').toLowerCase() != 'paid') continue;
    final st = b.status.toLowerCase();
    if (st == 'cancelled' || st == 'refunded' || st == 'completed') continue;
    final id = b.owner.id;
    if (ownerId.isNotEmpty && id.isNotEmpty) {
      if (id == ownerId) return true;
      continue;
    }
    final n = norm(b.owner.name);
    if (want.isNotEmpty && n.isNotEmpty && (n == want || n.contains(want) || want.contains(n))) return true;
  }
  return false;
}

/// 671 (ZOE) — la réservation payée que suit le bouton « en direct » : « Mia · Promenade ». '' si aucune. Elle est écrite
/// au-dessus du bouton quand la carte du fil parle d'une AUTRE demande (Rex, pas encore payée).
String livePaidLabel671(Iterable<BookingModel> bookings, {required String contactId, required String contactName, bool asProvider = false}) {
  for (final BookingModel b in bookings) {
    final bool ok = asProvider
        ? hasLivePaidBookingAsProvider655(<BookingModel>[b], ownerId: contactId, ownerName: contactName)
        : hasLivePaidBooking655(<BookingModel>[b], contactId: contactId, contactName: contactName);
    if (ok) return <String>[b.petName.trim(), serviceLabel651(b.serviceType)].where((String x) => x.isNotEmpty).join(' · ');
  }
  return '';
}

/// P3 (ZOE 06/12) — « Partager ma position » dans le chat d'un gardien /
/// promeneur : seulement après une réservation payée avec cette personne,
/// ou avec un AMI (inchangé), ou quand un partage existe déjà (en direct,
/// arrêté : la pastille sert alors à le voir ou le relancer). Pure.
bool providerShareChipVisible655({
  required bool existingShare,
  required bool paid,
  required bool friend,
}) =>
    !kChatFollow655 || existingShare || paid || friend;

/// ZOE 655 (06/12) — « Suivre mon animal en direct » du menu « + » côté
/// PROPRIÉTAIRE : même règle que la pastille de l'en-tête (réservation payée
/// en cours, ou partage déjà existant). Pure.
bool ownerFollowMenuVisible655({required bool existingShare, required bool paid}) =>
    !kChatFollow655 || existingShare || paid;
