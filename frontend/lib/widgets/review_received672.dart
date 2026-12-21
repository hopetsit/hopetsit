// 672 (PAM, 21/12/2026 — Daniel après son essai réel : « peut-être ajouter un message "avis reçu" dans
// l'accueil ? »).
//
// La carte « Avis reçu » de l'accueil, pour les 3 profils (gardien, promeneur, et propriétaire quand un
// prestataire l'a noté) : prénom de l'auteur, étoiles, début du commentaire, « Voir l'avis ».
//
// D'où viennent les données — AUCUNE route nouvelle :
//   · la notification `NEW_REVIEW` (cloche, `NotificationsController.notifications`, chargée par
//     `GET /notifications/my` ou reçue en direct par la prise `notification.new`) : note, commentaire,
//     `reviewId`, profil destinataire ;
//   · le prénom de l'auteur : `GET /reviews?revieweeId&revieweeRole` (route publique existante, celle de
//     « Mes avis »), l'avis retrouvé par son id.
//
// Elle disparaît une fois VUE : « Voir l'avis » ou la croix passent la notification en LUE (serveur, donc
// aussi sur les autres appareils et dans la cloche) ; une notification lue ailleurs (cloche ouverte, autre
// téléphone) la fait disparaître aussi. Mémoire locale en plus, pour qu'elle parte tout de suite même hors
// réseau. Une notification de plus de 30 jours ne s'affiche plus.
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';

import 'package:hopetsit/controllers/notifications_controller.dart';
import 'package:hopetsit/models/app_notification_model.dart';
import 'package:hopetsit/repositories/owner_repository.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/views/reviews/my_reviews_screen.dart';
import 'package:hopetsit/views/shared/widgets/home667_kit.dart' show DotPill667, Face667, RoundButton667;
import 'package:hopetsit/widgets/todo_card661.dart' show Button661;
import 'package:hopetsit/widgets/ui661.dart';

/// Ce que la carte montre. Pure.
@immutable
class ReviewAlert672 {
  const ReviewAlert672({
    required this.notificationId,
    required this.reviewId,
    required this.rating,
    required this.comment,
    required this.revieweeId,
  });
  final String notificationId;
  final String reviewId;
  final int rating;
  final String comment;
  final String revieweeId;
}

/// Durée pendant laquelle un avis non lu reste annoncé sur l'accueil.
const Duration kReview672MaxAge = Duration(days: 30);

/// La notification d'avis à annoncer sur l'accueil de [role] : la plus récente NON LUE, de ce profil, de
/// moins de 30 jours, pas déjà fermée sur cet appareil ([dismissed]). null sinon. Pure.
ReviewAlert672? pickReview672(
  Iterable<AppNotificationModel> list, {
  required String role,
  Set<String> dismissed = const <String>{},
  DateTime? now,
}) {
  final DateTime t = (now ?? DateTime.now()).toUtc();
  final String r = role.toLowerCase().trim();
  AppNotificationModel? best;
  for (final AppNotificationModel n in list) {
    if (n.type.toLowerCase().trim() != 'new_review') continue;
    if (!n.isUnread || dismissed.contains(n.id)) continue;
    final String to = n.recipientRole.toLowerCase().trim();
    if (to.isNotEmpty && to != r) continue;
    if (t.difference(n.createdAt.toUtc()) > kReview672MaxAge) continue;
    if (best == null || n.createdAt.isAfter(best.createdAt)) best = n;
  }
  if (best == null) return null;
  final dynamic raw = best.data['rating'];
  final int rating = raw is num ? raw.round() : int.tryParse('$raw') ?? 0;
  return ReviewAlert672(
    notificationId: best.id,
    reviewId: '${best.data['reviewId'] ?? ''}'.trim(),
    rating: rating.clamp(0, 5),
    comment: '${best.data['comment'] ?? ''}'.trim(),
    revieweeId: best.recipientId.trim(),
  );
}

/// Prénom (premier mot) de l'auteur de l'avis [reviewId] dans [reviews] (réponse de `GET /reviews`). ''
/// si absent. Pure.
String reviewAuthorFirstName672(List<dynamic> reviews, String reviewId) {
  if (reviewId.isEmpty) return '';
  for (final dynamic r in reviews) {
    if (r is! Map) continue;
    final String id = '${r['id'] ?? r['_id'] ?? ''}';
    if (id != reviewId) continue;
    final dynamic who = r['reviewer'];
    final String name = '${r['reviewerName'] ?? (who is Map ? who['name'] ?? '' : '')}'.trim();
    return name.isEmpty ? '' : name.split(RegExp(r'\s+')).first;
  }
  return '';
}

/// Début du commentaire : une ligne propre, coupée au mot, « … » au bout. Pure.
String reviewExcerpt672(String comment, {int max = 90}) {
  final String c = comment.replaceAll(RegExp(r'\s+'), ' ').trim();
  if (c.length <= max) return c;
  final int cut = c.lastIndexOf(' ', max);
  return '${c.substring(0, cut > max * 0.6 ? cut : max).trimRight()}…';
}

/// La carte, prête à poser sur un accueil. Se lit elle-même (aucune donnée à lui passer).
class ReviewReceived672 extends StatefulWidget {
  const ReviewReceived672({super.key, required this.role, this.padding = EdgeInsets.zero});

  /// 'owner' | 'sitter' | 'walker'.
  final String role;
  final EdgeInsetsGeometry padding;

  /// Tests : lecture des avis (`GET /reviews`) et ouverture de « Mes avis ».
  @visibleForTesting
  static Future<List<dynamic>> Function(String revieweeId, String role)? reviewsForTest;
  @visibleForTesting
  static void Function(List<dynamic> reviews)? openForTest;

  /// Mémoire « fermée sur cet appareil » (ids de notification).
  static const String dismissedKey = 'rev672_dismissed';

  @override
  State<ReviewReceived672> createState() => _ReviewReceived672State();
}

class _ReviewReceived672State extends State<ReviewReceived672> {
  static DateTime? _lastLoad;

  /// reviewId → avis lus (liste complète de `GET /reviews`), partagés entre les accueils.
  static final Map<String, List<dynamic>> _reviews = <String, List<dynamic>>{};
  static final Set<String> _asked = <String>{};

  Set<String> _dismissed = <String>{};

  @override
  void initState() {
    super.initState();
    _dismissed = _readDismissed();
    // La cloche n'est chargée qu'à son ouverture : l'accueil la lit une fois (au plus toutes les 60 s).
    if (!Get.isRegistered<NotificationsController>()) return;
    final NotificationsController c = Get.find<NotificationsController>();
    final DateTime now = DateTime.now();
    if (c.notifications.isEmpty &&
        !c.isLoading.value &&
        c.hasSession656 &&
        (_lastLoad == null || now.difference(_lastLoad!) > const Duration(seconds: 60))) {
      _lastLoad = now;
      WidgetsBinding.instance.addPostFrameCallback((_) => unawaited(c.loadInitial()));
    }
  }

  Set<String> _readDismissed() {
    try {
      final dynamic v = GetStorage().read<dynamic>(ReviewReceived672.dismissedKey);
      if (v is List) return v.map((dynamic e) => '$e').toSet();
    } catch (_) {/* stockage absent (tests) */}
    return <String>{};
  }

  void _writeDismissed() {
    try {
      final List<String> l = _dismissed.toList();
      GetStorage().write(ReviewReceived672.dismissedKey, l.length > 60 ? l.sublist(l.length - 60) : l);
    } catch (_) {/* stockage absent (tests) */}
  }

  String _myId() {
    try {
      return '${GetStorage().read<Map<String, dynamic>>(StorageKeys.userProfile)?['id'] ?? ''}';
    } catch (_) {
      return '';
    }
  }

  Future<List<dynamic>> _load(String revieweeId) async {
    final f = ReviewReceived672.reviewsForTest;
    if (f != null) return f(revieweeId, widget.role);
    if (!Get.isRegistered<OwnerRepository>()) return const <dynamic>[];
    return Get.find<OwnerRepository>().getProviderReviews(revieweeId: revieweeId, revieweeRole: widget.role);
  }

  void _fetch(ReviewAlert672 a) {
    final String id = a.revieweeId.isNotEmpty ? a.revieweeId : _myId();
    final String key = '${widget.role}:$id';
    if (id.isEmpty || _asked.contains(key)) return;
    _asked.add(key);
    _load(id).then((List<dynamic> list) {
      _reviews[key] = list;
      if (mounted) setState(() {});
    }).catchError((Object _) {
      _asked.remove(key);
    });
  }

  List<dynamic> _listFor(ReviewAlert672 a) {
    final String id = a.revieweeId.isNotEmpty ? a.revieweeId : _myId();
    return _reviews['${widget.role}:$id'] ?? const <dynamic>[];
  }

  void _seen(ReviewAlert672 a) {
    setState(() => _dismissed.add(a.notificationId));
    _writeDismissed();
    if (!Get.isRegistered<NotificationsController>()) return;
    final NotificationsController c = Get.find<NotificationsController>();
    unawaited(c.markManyAsRead(<String>[a.notificationId]));
  }

  Future<void> _open(ReviewAlert672 a) async {
    _seen(a);
    List<dynamic> list = _listFor(a);
    if (list.isEmpty) {
      final String id = a.revieweeId.isNotEmpty ? a.revieweeId : _myId();
      if (id.isNotEmpty) list = await _load(id);
    }
    final f = ReviewReceived672.openForTest;
    if (f != null) return f(list);
    double avg = 0;
    if (list.isNotEmpty) {
      avg = list.fold<double>(0, (double s, dynamic r) {
            final dynamic v = r is Map ? r['rating'] : null;
            return s + (v is num ? v.toDouble() : 0);
          }) /
          list.length;
    }
    Get.to(() => MyReviewsScreen(
          reviews: list,
          rating: avg,
          reviewsCount: list.length,
          accent: AppColors.roleAccent(widget.role),
        ));
  }

  @override
  Widget build(BuildContext context) {
    if (!Get.isRegistered<NotificationsController>()) return const SizedBox.shrink();
    final NotificationsController c = Get.find<NotificationsController>();
    return Obx(() {
      // Règle GetX : la liste est lue ICI, dans la fermeture de l'Obx.
      final List<AppNotificationModel> list = c.notifications.toList();
      final ReviewAlert672? a = pickReview672(list, role: widget.role, dismissed: _dismissed);
      if (a == null) return const SizedBox.shrink();
      _fetch(a);
      final String name = reviewAuthorFirstName672(_listFor(a), a.reviewId);
      return Padding(
        padding: widget.padding,
        child: ReviewCard672(
          alert: a,
          authorName: name,
          accent: AppColors.roleAccent(widget.role),
          onOpen: () => _open(a),
          onClose: () => _seen(a),
        ),
      );
    });
  }
}

/// Le dessin de la carte (sans état, testable seul).
class ReviewCard672 extends StatelessWidget {
  const ReviewCard672({
    super.key,
    required this.alert,
    required this.authorName,
    required this.accent,
    required this.onOpen,
    required this.onClose,
  });
  final ReviewAlert672 alert;
  final String authorName;
  final Color accent;
  final VoidCallback onOpen;
  final VoidCallback onClose;

  @override
  Widget build(BuildContext context) {
    final String title = authorName.isNotEmpty
        ? 'rev672_from'.tr.replaceAll('{name}', authorName)
        : 'rev672_from_anon'.tr;
    final String excerpt = reviewExcerpt672(alert.comment);
    final Color pale = D667.of(accent).tint;
    return Card661u(
      key: const ValueKey<String>('rev672_card'),
      accent: accent,
      onTap: onOpen,
      padding: const EdgeInsets.fromLTRB(D667.pad, 14, 10, D667.pad),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Row(
            children: <Widget>[
              DotPill667(label: 'rev672_title'.tr, accent: accent, icon: Icons.star_rounded, dot: false),
              const Spacer(),
              RoundButton667(
                key: const ValueKey<String>('rev672_close'),
                icon: Icons.close_rounded,
                accent: accent,
                size: 36,
                label: MaterialLocalizations.of(context).closeButtonTooltip,
                onTap: onClose,
              ),
            ],
          ),
          const SizedBox(height: 10),
          Padding(
            padding: const EdgeInsets.only(right: 8),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                Face667(
                  name: authorName,
                  accent: accent,
                  size: 48,
                  icon: authorName.isEmpty ? Icons.star_rounded : null,
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: <Widget>[
                      Text(title, key: const ValueKey<String>('rev672_title'), style: T661.title(context, 17)),
                      const SizedBox(height: 4),
                      Row(
                        key: const ValueKey<String>('rev672_stars'),
                        mainAxisSize: MainAxisSize.min,
                        children: <Widget>[
                          for (int i = 0; i < 5; i++)
                            Icon(
                              Icons.star_rounded,
                              size: 20,
                              color: i < alert.rating ? D667.gold : pale,
                            ),
                        ],
                      ),
                      if (excerpt.isNotEmpty) ...<Widget>[
                        const SizedBox(height: 6),
                        Text(
                          excerpt,
                          key: const ValueKey<String>('rev672_excerpt'),
                          maxLines: 3,
                          overflow: TextOverflow.ellipsis,
                          style: T661.body(context, color: D667.soft(context)).copyWith(fontSize: 14.5, height: 1.4, fontStyle: FontStyle.italic),
                        ),
                      ],
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          Padding(
            padding: const EdgeInsets.only(right: 8),
            child: Button661(
              key: const ValueKey<String>('rev672_see'),
              label: 'rev672_see'.tr,
              color: accent,
              soft: true,
              icon: Icons.reviews_rounded,
              onTap: onOpen,
            ),
          ),
        ],
      ),
    );
  }
}
