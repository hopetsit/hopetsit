// 667 — « RÉSERVER À NOUVEAU AVEC {PRÉNOM} » (conversation et Historique).
//
// Ouvre la réservation directe EXISTANTE, préremplie : animal(aux),
// prestataire, service, durée, lieu de garde et consignes de la dernière fois.
// Les dates sont à choisir, et le prix est recalculé (tarifs ACTUELS du
// prestataire, frais du serveur). Rien n'est envoyé ni débité sans appui.
import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/bookings_controller.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/repositories/owner_repository.dart';
import 'package:hopetsit/repositories/walker_repository.dart';
import 'package:hopetsit/services/track667.dart';
import 'package:hopetsit/views/booking/widgets/rdv661.dart' show hubIsWalk664;
import 'package:hopetsit/views/meet667/book_now667.dart' show openProviderProfile667;
import 'package:hopetsit/views/service_provider/send_request_screen.dart';

/// Ce qu'on reprend de la dernière prestation.
@immutable
class Rebook667 {
  const Rebook667({
    required this.providerId,
    required this.providerRole,
    required this.providerName,
    this.serviceType = '',
    this.petIds = const <String>[],
    this.description = '',
    this.duration,
    this.venue,
  });
  final String providerId;

  /// 'sitter' | 'walker'
  final String providerRole;
  final String providerName;
  final String serviceType;
  final List<String> petIds;
  final String description;
  final int? duration;
  final String? venue;

  /// Lu sur une réservation du propriétaire. Pure. Null sans prestataire.
  static Rebook667? of(BookingModel b) {
    final String id = b.sitter.id.trim();
    if (id.isEmpty) return null;
    final bool walker = (b.providerRole ?? '').toLowerCase() == 'walker' || hubIsWalk664(b);
    return Rebook667(
      providerId: id,
      providerRole: walker ? 'walker' : 'sitter',
      providerName: b.sitter.name.trim(),
      serviceType: (b.serviceType ?? '').trim(),
      petIds: <String>[
        for (final p in b.pets)
          if (p.id.trim().isNotEmpty) p.id.trim(),
      ],
      description: b.description.trim(),
      duration: b.duration,
      venue: b.houseSittingVenue,
    );
  }
}

/// La dernière prestation TERMINÉE avec cette personne (la plus récente).
BookingModel? lastDoneWith667(Iterable<BookingModel> all, String peerId) {
  final String id = peerId.trim();
  if (id.isEmpty) return null;
  BookingModel? best;
  for (final BookingModel b in all) {
    if (b.sitter.id != id || b.status.toLowerCase() != 'completed') continue;
    if (best == null || b.updatedAt.compareTo(best.updatedAt) > 0) best = b;
  }
  return best;
}

BookingModel? ownerBooking667(String? id) {
  if (id == null || !Get.isRegistered<BookingsController>()) return null;
  return Get.find<BookingsController>().bookings.firstWhereOrNull((BookingModel b) => b.id == id);
}

/// Test : remplace l'ouverture du formulaire.
@visibleForTesting
Future<void> Function(SendRequestScreen screen)? rebookOpenOverride667;

/// Tarifs relus AVANT d'ouvrir : le formulaire montre le prix d'aujourd'hui.
Future<void> openRebook667(Rebook667 r) async {
  track667(kEvRebook667);
  double? daily, weekly, monthly, half, hour;
  String currency = '';
  try {
    if (r.providerRole == 'walker') {
      final w = await Get.find<WalkerRepository>().getWalkerProfile(r.providerId);
      currency = w.currency;
      for (final x in w.walkRates) {
        if (!x.enabled || x.basePrice <= 0) continue;
        if (x.durationMinutes == 30) half = x.basePrice;
        if (x.durationMinutes == 60) hour = x.basePrice;
      }
    } else {
      final s = await Get.find<OwnerRepository>().getSitterDetail(r.providerId);
      currency = s.currency;
      daily = s.dailyRate > 0 ? s.dailyRate : null;
      weekly = s.weeklyRate > 0 ? s.weeklyRate : null;
      monthly = s.monthlyRate > 0 ? s.monthlyRate : null;
    }
  } catch (_) {
    // Profil illisible (réseau, compte fermé) : sa fiche le dira clairement.
    await openProviderProfile667(r.providerId, r.providerRole);
    return;
  }
  final SendRequestScreen screen = SendRequestScreen(
    serviceProviderName: r.providerName,
    serviceProviderId: r.providerId,
    serviceProviderRole: r.providerRole,
    sitterDailyRate: daily,
    sitterWeeklyRate: weekly,
    sitterMonthlyRate: monthly,
    walkerHalfHourRate: half,
    walkerHourlyRate: hour,
    currencyCode: currency.isEmpty ? null : currency,
    initialServiceType: r.serviceType.isEmpty ? (r.providerRole == 'walker' ? 'dog_walking' : 'pet_sitting') : r.serviceType,
    preselectFirstPet: r.petIds.isEmpty,
    initialPetIds667: r.petIds,
    initialDescription667: r.description,
    initialDuration667: r.duration,
    initialVenue667: r.venue,
  );
  if (rebookOpenOverride667 != null) {
    await rebookOpenOverride667!(screen);
    return;
  }
  await Get.to(() => screen);
}
