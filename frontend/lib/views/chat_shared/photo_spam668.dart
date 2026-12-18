// 668 (lot B, 18/12/2026) — « Évite d'envoyer les mêmes photos à tout le
// monde » : rappel montré AVANT l'envoi à un gardien ou promeneur qui envoie
// 3 photos ou plus à un 3e propriétaire n'ayant pas répondu.
//
// Jamais pour un propriétaire, du texte, une vidéo, ni entre deux personnes
// liées par une réservation payée ; une fois par jour au plus. Compteur gardé
// sur l'appareil, par compte (e-mail : le même pour les profils d'une
// personne), sur 30 jours glissants.
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/controllers/sitter_bookings_controller.dart';
import 'package:hopetsit/controllers/walker_bookings_controller.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/utils/logger.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/widgets/app_dialog_kit.dart';

class PhotoSpam668 {
  PhotoSpam668._();

  /// Nombre de photos, et nombre de propriétaires, à partir desquels on prévient.
  static const int kPhotos = 3;
  static const int kOwners = 3;
  static const Duration kWindow = Duration(days: 30);

  /// Horloge (remplacée en test).
  static DateTime Function() now = DateTime.now;

  static String _key() {
    final dynamic p = GetStorage().read<dynamic>(StorageKeys.userProfile);
    final String mail = p is Map ? (p['email'] ?? '').toString().trim().toLowerCase() : '';
    final String id = p is Map ? (p['id'] ?? '').toString() : '';
    return 'photos668_${mail.isNotEmpty ? mail : id}';
  }

  static String _today() {
    final DateTime d = now();
    return '${d.year}-${d.month}-${d.day}';
  }

  static Map<String, dynamic> _read() {
    final dynamic v = GetStorage().read<dynamic>(_key());
    return v is Map ? Map<String, dynamic>.from(v) : <String, dynamic>{};
  }

  /// Propriétaire → photos envoyées sans réponse (30 derniers jours).
  static Map<String, int> sent() {
    final dynamic raw = _read()['sent'];
    final int oldest = now().subtract(kWindow).millisecondsSinceEpoch;
    return <String, int>{
      if (raw is Map)
        for (final MapEntry<dynamic, dynamic> e in raw.entries)
          if (e.value is Map && ((e.value['t'] as num?) ?? 0) >= oldest)
            e.key.toString(): ((e.value['n'] as num?) ?? 0).toInt(),
    };
  }

  static Future<void> _saveSent(void Function(Map<String, dynamic> sent) change) async {
    final Map<String, dynamic> all = _read();
    final dynamic raw = all['sent'];
    final Set<String> live = sent().keys.toSet();
    final Map<String, dynamic> kept = <String, dynamic>{
      if (raw is Map)
        for (final MapEntry<dynamic, dynamic> e in raw.entries)
          if (live.contains(e.key.toString())) e.key.toString(): e.value,
    };
    change(kept);
    await GetStorage().write(_key(), <String, dynamic>{...all, 'sent': kept});
  }

  /// Une photo est partie vers [owner].
  static Future<void> recordSent(String owner) => _saveSent((Map<String, dynamic> m) {
        m[owner] = <String, dynamic>{
          'n': (sent()[owner] ?? 0) + 1,
          't': now().millisecondsSinceEpoch,
        };
      });

  /// [owner] a répondu : il ne compte plus.
  static Future<void> forget(String owner) async {
    if (sent().containsKey(owner)) await _saveSent((Map<String, dynamic> m) => m.remove(owner));
  }

  /// La règle. Pure.
  static bool shouldWarn({
    required Map<String, int> sent,
    required String owner,
    required int photos,
    required bool Function(String owner) settled,
    required bool shownToday,
  }) {
    if (shownToday || photos <= 0 || settled(owner)) return false;
    if ((sent[owner] ?? 0) + photos < kPhotos) return false;
    final int others = sent.entries
        .where((MapEntry<String, int> e) => e.key != owner && e.value >= kPhotos && !settled(e.key))
        .length;
    return others >= kOwners - 1;
  }

  /// Une réservation payée (en cours ou finie) lie ce propriétaire et moi.
  static bool paidWith(String owner) {
    final List<BookingModel> mine = <BookingModel>[
      if (Get.isRegistered<SitterBookingsController>()) ...Get.find<SitterBookingsController>().bookings,
      if (Get.isRegistered<WalkerBookingsController>()) ...Get.find<WalkerBookingsController>().bookings,
    ];
    return mine.any((BookingModel b) => b.owner.id == owner && (b.paymentStatus ?? '').toLowerCase() == 'paid');
  }

  /// Vrai = on peut envoyer. Une panne de ce contrôle ne bloque jamais l'envoi.
  static Future<bool> maySend({
    required String owner,
    required int photos,
    required bool Function(String owner) settled,
  }) async {
    try {
      final bool warn = shouldWarn(
        sent: sent(),
        owner: owner,
        photos: photos,
        settled: settled,
        shownToday: _read()['shown'] == _today(),
      );
      if (!warn) return true;
      final BuildContext? ctx = Get.overlayContext ?? Get.context;
      if (ctx == null || !ctx.mounted) return true;
      await GetStorage().write(_key(), <String, dynamic>{..._read(), 'shown': _today()});
      if (!ctx.mounted) return true;
      final bool? go = await showAppConfirmDialog(
        ctx,
        title: 'chat668_spam_t'.tr,
        message: 'chat668_spam_b'.tr,
        confirmLabel: 'chat668_spam_send'.tr,
        cancelLabel: 'chat668_spam_cancel'.tr,
        icon: Icons.pets_rounded,
      );
      return go == true;
    } catch (e) {
      AppLogger.logError('rappel photos 668 échoué', error: e);
      return true;
    }
  }
}
