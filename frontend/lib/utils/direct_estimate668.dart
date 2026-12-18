// 668 (PAM, 18/12/2026) — UNE SEULE question au moteur de prix pour une
// réservation DIRECTE : l'écran « Envoyer une demande » et les cartes
// « Réserver » affichées après « Demande publiée » envoient le même corps à
// `POST /pricing/estimate` (`direct: true`). Le serveur répond le montant que
// `POST /bookings` enregistrera. Aucun montant n'est calculé ici.
import 'dart:math' as math;

import 'package:flutter/material.dart' show TimeOfDay;
import 'package:flutter/foundation.dart';
import 'package:hopetsit/utils/dates620.dart' show DateMode620, estimateBody620;
import 'package:hopetsit/utils/walk_duration.dart';

bool isDayCare668(String? s) {
  final v = (s ?? '').toLowerCase();
  return v == 'day_care' || v == 'garderie';
}

DateTime _at(DateTime d, TimeOfDay t) => DateTime(d.year, d.month, d.day, t.hour, t.minute);

/// Fin d'une promenade : départ + durée, sans dépasser 23 h 59 (règle déjà
/// appliquée par la réservation directe).
TimeOfDay walkEnd668(TimeOfDay start, int minutes) {
  final int m = (start.hour * 60 + start.minute + minutes).clamp(0, 23 * 60 + 59);
  return TimeOfDay(hour: m ~/ 60, minute: m % 60);
}

/// Corps de l'aperçu de prix ; null = il manque un choix pour avoir un prix.
Map<String, dynamic>? directEstimateBody668({
  required String service,
  required String providerId,
  required String providerRole,
  DateTime? startDate,
  DateTime? endDate,
  TimeOfDay? startTime,
  TimeOfDay? endTime,
  int walkMinutes = 0,
  int petCount = 1,
  String? venue,
}) {
  if (service.isEmpty) return null;
  final DateTime? day = startDate;
  final bool walk = service == 'dog_walking';
  final bool hours = startTime != null && endTime != null;
  final DateTime? last = endDate ?? (isDayCare668(service) ? day : null);
  // Promenade : le prix dépend de la durée, pas du jour. Garderie : sans les
  // deux heures, le serveur compterait une seule heure → pas de prix encore.
  final bool ready = walk
      ? walkMinutes > 0
      : (day != null && last != null && (hours || !isDayCare668(service)));
  if (!ready) return null;
  return <String, dynamic>{
    // 667 — réservation DIRECTE : même calcul que la réservation enregistrée
    // (tarif au mois compris). `petCount` : supplément « animal en plus »,
    // une fois par animal au-delà du premier pour toute la réservation.
    'direct': true,
    'petCount': math.max(1, petCount),
    if (walk) 'durationMinutes': walkMinutes,
    ...estimateBody620(
      serviceType: service,
      dateMode: DateMode620.exact,
      startDate: day == null ? DateTime.now() : (hours ? _at(day, startTime) : day),
      endDate: last == null ? (day ?? DateTime.now()) : (hours ? _at(last, endTime) : last),
      walkDurationMinutes: walk ? walkMinutes : null,
      dayOnly: !hours,
      houseSittingVenue: venue,
      providerId: providerId,
      providerRole: providerRole == 'walker' ? 'walker' : 'sitter',
    ),
  };
}

/// Ce que la personne vient de demander, dans la forme du formulaire de
/// réservation directe. Les cartes et le formulaire lisent CE même objet.
@immutable
class DirectWish668 {
  const DirectWish668._({
    required this.service,
    this.startDate,
    this.endDate,
    this.startTime,
    this.endTime,
    this.walkMinutes,
    this.petIds = const <String>[],
    this.notes = '',
  });

  /// `pet_sitting` | `day_care` | `dog_walking` | `home_visit`.
  final String service;
  final DateTime? startDate;
  final DateTime? endDate;
  final TimeOfDay? startTime;
  final TimeOfDay? endTime;
  final int? walkMinutes;
  final List<String> petIds;
  final String notes;

  bool get walk => service == 'dog_walking';
  bool get visit => service == 'home_visit';
  String get providerRole => walk ? 'walker' : 'sitter';

  /// Garde demandée « dans la journée » : réservable sans heure, au même prix
  /// que celui affiché (sinon une heure ajoutée d'office pourrait ajouter un
  /// jour).
  bool get dayOnlyStay => service == 'pet_sitting' && startTime == null && endTime == null;

  factory DirectWish668({
    required String service,
    DateTime? startDate,
    DateTime? endDate,
    TimeOfDay? startTime,
    TimeOfDay? endTime,
    int? walkMinutes,
    List<String> petIds = const <String>[],
    String notes = '',
  }) {
    final String raw = service.trim().toLowerCase();
    final String s = switch (raw) {
      'dog_walking' || 'promenade' => 'dog_walking',
      'home_visit' || 'visites' => 'home_visit',
      'day_care' || 'garderie' || 'journee' => 'day_care',
      _ => 'pet_sitting',
    };
    final bool walk = s == 'dog_walking';
    DateTime? day(DateTime? d) => d == null ? null : DateTime(d.year, d.month, d.day);
    final DateTime? a = day(startDate);
    // Promenade et garderie : un seul jour, comme le formulaire direct.
    final DateTime? b = (walk || s == 'day_care') ? a : (day(endDate) ?? a);
    final int? min = walk && isValidWalkDuration(walkMinutes) ? walkMinutes : null;
    return DirectWish668._(
      service: s,
      startDate: a,
      endDate: b,
      startTime: startTime,
      endTime: walk ? (startTime == null || min == null ? null : walkEnd668(startTime, min)) : endTime,
      walkMinutes: min,
      petIds: List<String>.unmodifiable(petIds),
      notes: notes.trim(),
    );
  }
}
