// 668 (PAM, 18/12/2026 — accord de Daniel : « oui gardien et walker ») — après
// « Demande publiée », les gardiens ou promeneurs les plus proches de la
// DEMANDE. Ici : la recherche, le tri et le prix. Aucun montant calculé.
import 'package:flutter/foundation.dart';
import 'package:get/get.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/models/block_model.dart';
import 'package:hopetsit/models/sitter_model.dart';
import 'package:hopetsit/models/walker_model.dart';
import 'package:hopetsit/repositories/owner_repository.dart';
import 'package:hopetsit/repositories/post_repository.dart';
import 'package:hopetsit/repositories/walker_repository.dart';
import 'package:hopetsit/services/app_log655.dart';
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/services/self_profiles_service.dart';
import 'package:hopetsit/utils/dates620.dart' show PricingEstimate620, fetchEstimate620;
import 'package:hopetsit/utils/direct_estimate668.dart';

/// Coupe-circuits de compilation.
///   · `--dart-define=NEAR_668=false` : le bloc n'existe pas ;
///   · `--dart-define=NEAR_668_CONNECTED=false` : un compte déjà connecté
///     revient directement à l'accueil après sa publication (667).
class Near668 {
  static const bool _on = bool.fromEnvironment('NEAR_668', defaultValue: true);
  static const bool _connected = bool.fromEnvironment('NEAR_668_CONNECTED', defaultValue: true);

  /// Tests.
  @visibleForTesting
  static bool? onForTests;
  static bool get on => onForTests ?? _on;
  static bool get connected => on && _connected;

  static const int first = 3;
  static const int more = 5;

  /// Rayon de recherche. La distance est écrite sur chaque carte.
  static const int radiusMeters = 50000;
}

/// Mesure : même voie que les autres parcours, sans aucun identifiant.
const String kFunnelPathNear668 = '/app/demande-publiee';
void trackNear668(String what, {required bool walker}) =>
    track654('app_proches_${what}_${walker ? 'promeneur' : 'gardien'}', path: kFunnelPathNear668);

/// La demande publiée : où, et quoi.
@immutable
class NearRequest668 {
  const NearRequest668({required this.wish, this.postId = '', this.lat, this.lng, this.found});
  final DirectWish668 wish;
  final String postId;
  final double? lat;
  final double? lng;

  /// Déjà cherchés par l'appelant (compte connecté) ; null = à chercher.
  final List<NearProvider668>? found;

  NearRequest668 withFound(List<NearProvider668> l) =>
      NearRequest668(wish: wish, postId: postId, lat: lat, lng: lng, found: l);
}

/// Un gardien ou un promeneur, tel que la carte le montre.
@immutable
class NearProvider668 {
  const NearProvider668({
    required this.id,
    required this.role,
    required this.name,
    required this.currency,
    this.photo = '',
    this.city = '',
    this.distanceKm,
    this.rating = 0,
    this.reviews = 0,
    this.hasRate = false,
    this.hasVisitRate = false,
    this.daily,
    this.weekly,
    this.monthly,
    this.half,
    this.hour,
  });

  final String id;

  /// `sitter` | `walker`.
  final String role;
  final String name;
  final String photo;
  final String city;
  final String currency;
  final double? distanceKm;
  final double rating;
  final int reviews;
  final bool hasRate;
  final bool hasVisitRate;
  final double? daily;
  final double? weekly;
  final double? monthly;
  final double? half;
  final double? hour;

  bool get walker => role == 'walker';

  /// Prénom seul.
  String get firstName {
    final String t = name.trim();
    return t.isEmpty ? '' : t.split(RegExp(r'\s+')).first;
  }

  static double? _pos(double v) => v > 0 ? v : null;

  factory NearProvider668.sitter(SitterModel s) => NearProvider668(
        id: s.id,
        role: 'sitter',
        name: s.name,
        photo: s.avatar.url,
        city: (s.city ?? '').trim(),
        currency: s.currency,
        distanceKm: s.distanceKm,
        rating: s.averageRating > 0 ? s.averageRating : s.rating,
        reviews: s.reviewsCount,
        hasRate: s.hourlyRate > 0 || s.dailyRate > 0 || s.weeklyRate > 0 || s.monthlyRate > 0,
        hasVisitRate: s.visitRate > 0,
        daily: _pos(s.dailyRate),
        weekly: _pos(s.weeklyRate),
        monthly: _pos(s.monthlyRate),
      );

  factory NearProvider668.walker(WalkerModel w) {
    double? half, hour;
    bool any = false;
    for (final r in w.walkRates) {
      if (!r.enabled || r.basePrice <= 0) continue;
      any = true;
      if (r.durationMinutes == 30) half = r.basePrice;
      if (r.durationMinutes == 60) hour = r.basePrice;
    }
    return NearProvider668(
      id: w.id,
      role: 'walker',
      name: w.name,
      photo: w.avatar.url,
      city: (w.city ?? '').trim(),
      currency: w.currency,
      distanceKm: w.distanceKm,
      rating: w.averageRating > 0 ? w.averageRating : w.rating,
      reviews: w.reviewsCount,
      hasRate: any,
      half: half,
      hour: hour,
    );
  }
}

/// Sans mes propres profils ni les personnes bloquées, sans doublon, du plus
/// proche au plus loin (le serveur met les profils mis en avant en premier ;
/// ici seule la distance compte). Distance inconnue : à la fin. Pure.
List<NearProvider668> sortNear668(Iterable<NearProvider668> all, {Set<String> blocked = const <String>{}, bool Function(String id)? isMe}) {
  final Set<String> seen = <String>{};
  final List<NearProvider668> out = <NearProvider668>[
    for (final p in all)
      if (p.id.isNotEmpty && p.firstName.isNotEmpty && !blocked.contains(p.id) && !(isMe?.call(p.id) ?? false) && seen.add(p.id)) p,
  ];
  final Map<String, int> rank = <String, int>{for (var i = 0; i < out.length; i++) out[i].id: i};
  out.sort((a, b) {
    final int d = (a.distanceKm ?? double.infinity).compareTo(b.distanceKm ?? double.infinity);
    return d != 0 ? d : rank[a.id]!.compareTo(rank[b.id]!);
  });
  return out;
}

/// Les prestataires proches de la demande ; liste vide pour toute panne (le
/// bloc n'apparaît pas, l'écran reste utilisable).
Future<List<NearProvider668>> loadNear668(NearRequest668 r) async {
  try {
    double? lat = r.lat, lng = r.lng;
    if (lat == null || lng == null) {
      if (r.postId.isEmpty) return const <NearProvider668>[];
      final loc = (await Get.find<PostRepository>().getPostById(r.postId).timeout(const Duration(seconds: 8)))?.location;
      lat = loc?.lat;
      lng = loc?.lng;
    }
    if (lat == null || lng == null || (lat == 0 && lng == 0)) return const <NearProvider668>[];
    final Future<Set<String>> blocked = _blocked668();
    final List<NearProvider668> all = r.wish.walk
        ? (await Get.find<WalkerRepository>()
                .getNearbyWalkers(lat: lat, lng: lng, radiusInMeters: Near668.radiusMeters)
                .timeout(const Duration(seconds: 12)))
            .map(NearProvider668.walker)
            .toList()
        : (await Get.find<OwnerRepository>()
                .getNearbySitters(lat: lat, lng: lng, radiusInMeters: Near668.radiusMeters)
                .timeout(const Duration(seconds: 12)))
            .map(NearProvider668.sitter)
            .toList();
    return sortNear668(all, blocked: await blocked, isMe: SelfProfiles.isMe);
  } catch (e, st) {
    AppLog655.warn('LOAD_FAILED', screen: 'near668', error: e, stack: st);
    return const <NearProvider668>[];
  }
}

Future<Set<String>> _blocked668() async {
  try {
    final List<BlockModel> l =
        await Get.find<OwnerRepository>().getBlockedUsers().timeout(const Duration(seconds: 6));
    return <String>{for (final b in l) if (b.blocked.id.isNotEmpty) b.blocked.id};
  } catch (_) {
    return const <String>{}; // le serveur refuse de toute façon la réservation
  }
}

enum PriceKind668 {
  loading,

  /// Total à payer, frais compris : celui du récapitulatif.
  total,

  /// Une visite, frais compris.
  visit,

  /// Aucun tarif : « Tarif à venir ».
  noRate,

  /// Garderie sans heures, demande sans dates.
  hours,
  dates,

  /// Le serveur n'a pas répondu.
  unknown,
}

@immutable
class NearPrice668 {
  const NearPrice668(this.kind, {this.amount, this.currency = ''});
  final PriceKind668 kind;
  final double? amount;
  final String currency;
}

/// La question à poser au moteur de prix pour [p] ; ou directement la réponse
/// quand il n'y a rien à demander. Pure.
({Map<String, dynamic>? body, PriceKind668? kind}) nearPriceAsk668(NearProvider668 p, DirectWish668 w) {
  if (w.visit) {
    if (!p.hasVisitRate) return (body: null, kind: PriceKind668.noRate);
    // UNE visite (la réservation directe ne propose pas encore les visites) :
    // un seul jour, sans heure.
    final DateTime d = w.startDate ?? DateTime.now();
    final DateTime day = DateTime(d.year, d.month, d.day);
    return (
      body: directEstimateBody668(service: w.service, providerId: p.id, providerRole: p.role, startDate: day, endDate: day),
      kind: null,
    );
  }
  if (!p.hasRate) return (body: null, kind: PriceKind668.noRate);
  final Map<String, dynamic>? body = directEstimateBody668(
    service: w.service,
    providerId: p.id,
    providerRole: p.role,
    startDate: w.startDate,
    endDate: w.endDate,
    startTime: w.startTime,
    endTime: w.endTime,
    walkMinutes: w.walkMinutes ?? 0,
    petCount: w.petIds.length,
  );
  if (body != null) return (body: body, kind: null);
  return (body: null, kind: w.startDate != null && isDayCare668(w.service) ? PriceKind668.hours : PriceKind668.dates);
}

Future<NearPrice668> fetchNearPrice668(NearProvider668 p, DirectWish668 w) async {
  final ask = nearPriceAsk668(p, w);
  if (ask.body == null) return NearPrice668(ask.kind!);
  if (!Get.isRegistered<ApiClient>()) return const NearPrice668(PriceKind668.unknown);
  final PricingEstimate620? e = await fetchEstimate620(Get.find<ApiClient>(), ask.body!);
  // `direct` : le serveur a bien répondu comme pour une réservation directe.
  if (e == null || !e.direct) return const NearPrice668(PriceKind668.unknown);
  if (!e.hasTotal) return const NearPrice668(PriceKind668.noRate);
  return NearPrice668(
    w.visit ? PriceKind668.visit : PriceKind668.total,
    amount: e.ownerTotal,
    currency: e.currency.isEmpty ? p.currency : e.currency.toUpperCase(),
  );
}
