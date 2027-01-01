// 676 (point 14, PAM) — « Ta demande est en ligne », à l'arrivée dans l'app.
//
// Une demande commencée sur le SITE n'est mise en ligne qu'à la première
// requête de l'app (serveur, `appOnly2712`), et rien ne le disait. Le serveur
// date cette mise en ligne (`appActivated2712At`, dans `GET /posts/my`) :
// ce champ n'existe QUE pour une demande du site. Une demande faite dans l'app
// n'affiche donc jamais cette carte (elle a déjà son écran « Demande publiée »).
//
//   · UNE fois par demande (mémoire du téléphone) ;
//   · jamais par-dessus une réservation à payer ou une remise à faire
//     (l'accueil décide) ;
//   · jamais pour une demande fermée, réservée, masquée ou mise en ligne il y a
//     plus de 24 h ;
//   · aucune relecture quand toutes mes demandes ont déjà été regardées.
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';

import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/guest/published649_screen.dart' show notifiedLine649;
import 'package:hopetsit/views/shared/widgets/home667_kit.dart';
import 'package:hopetsit/widgets/cand_banner655.dart';
import 'package:hopetsit/widgets/rex667.dart';
import 'package:hopetsit/widgets/todo_card661.dart' show Button661;
import 'package:hopetsit/widgets/ui661.dart';

/// La demande du site qui vient de passer en ligne.
@immutable
class SiteLive676 {
  const SiteLive676({required this.postId, required this.activatedAt, this.notified, this.walking = false});
  final String postId;
  final DateTime activatedAt;

  /// Personnes prévenues ; null = le serveur ne l'a pas (encore) dit.
  final int? notified;
  final bool walking;
}

/// Ce qu'une lecture de `GET /posts/my` apprend. [waiting] : une demande du site
/// attend encore sa mise en ligne (relire dans un instant). [checked] : demandes
/// pour lesquelles il n'y a rien à annoncer.
class SiteLiveRead676 {
  const SiteLiveRead676({this.live, this.waiting = false, this.checked = const <String>{}});
  final SiteLive676? live;
  final bool waiting;
  final Set<String> checked;
}

const Duration kSiteLiveMaxAge676 = Duration(hours: 24);

/// Lit la réponse de `GET /posts/my`. Pure.
SiteLiveRead676 readSiteLive676(dynamic res, {required Set<String> seen, required DateTime now}) {
  final List<dynamic> posts = res is Map && res['posts'] is List ? res['posts'] as List<dynamic> : const <dynamic>[];
  SiteLive676? best;
  bool waiting = false;
  final Set<String> checked = <String>{};
  for (final dynamic p in posts) {
    if (p is! Map) continue;
    final Map<String, dynamic> j = Map<String, dynamic>.from(p);
    final OwnerReach655? r = OwnerReach655.fromPost(j);
    if (r == null || seen.contains(r.postId)) continue;
    if (j['appPending2712'] == true) {
      waiting = true;
      continue;
    }
    final DateTime? at = DateTime.tryParse('${j['appActivated2712At'] ?? ''}');
    final dynamic by = j['reservedBy'];
    final bool reserved = by is Map && '${by['bookingId'] ?? ''}'.isNotEmpty;
    final bool ok = at != null && r.open && !reserved && j['hidden'] != true && now.difference(at) < kSiteLiveMaxAge676;
    if (!ok) {
      checked.add(r.postId);
      continue;
    }
    if (best == null || at.isAfter(best.activatedAt)) {
      best = SiteLive676(postId: r.postId, activatedAt: at, notified: r.notified, walking: r.walking);
    }
  }
  return SiteLiveRead676(live: best, waiting: waiting, checked: checked);
}

/// Lecture et mémoire. L'accueil lit [live] dans son Obx.
class SiteLiveStore676 {
  SiteLiveStore676._();

  static final Rxn<SiteLive676> live = Rxn<SiteLive676>();
  static const String seenKey = 'site_live676_seen';

  /// Relectures, tant que la demande attend ou que les prévenus ne sont pas comptés.
  static const List<Duration> retries = <Duration>[Duration(seconds: 3), Duration(seconds: 7)];

  static Timer? _timer;
  static bool _busy = false;

  /// Change quand l'accueil se ferme : une lecture partie avant ne compte plus.
  static int _life = 0;

  static Set<String> seen() {
    try {
      final dynamic v = GetStorage().read<dynamic>(seenKey);
      if (v is List) return v.map((dynamic e) => '$e').toSet();
    } catch (_) {/* stockage absent */}
    return <String>{};
  }

  static void _remember(Iterable<String> ids) {
    if (ids.isEmpty) return;
    try {
      final List<String> l = <String>{...seen(), ...ids}.toList();
      GetStorage().write(seenKey, l.length > 60 ? l.sublist(l.length - 60) : l);
    } catch (_) {/* stockage absent */}
  }

  /// À appeler APRÈS `loadOwnerReach655` : ne relit le serveur que s'il y a une
  /// demande ouverte jamais regardée.
  static Future<void> check({int attempt = 0}) async {
    if (_busy || live.value != null) return;
    final Set<String> known = seen();
    if (!ownerReach655.values.any((OwnerReach655 r) => r.open && !known.contains(r.postId))) return;
    _busy = true;
    final int life = _life;
    try {
      final SiteLiveRead676 r = readSiteLive676(await fetchMyPosts655(), seen: known, now: DateTime.now());
      if (life != _life) return;
      _remember(r.checked);
      final SiteLive676? l = r.live;
      // Mise en ligne à l'instant et personne de compté : le serveur prévient
      // encore les gardiens ; on relit avant d'écrire « pas encore de gardien ».
      final bool counting = l != null && (l.notified ?? 0) <= 0;
      if ((r.waiting || counting) && attempt < retries.length) {
        _timer?.cancel();
        _timer = Timer(retries[attempt], () => unawaited(check(attempt: attempt + 1)));
        return;
      }
      live.value = l;
    } catch (e) {
      debugPrint('[676] demande du site : $e');
    } finally {
      _busy = false;
    }
  }

  /// La carte est à l'écran : plus jamais aux ouvertures suivantes.
  static void shown(SiteLive676 l) => _remember(<String>[l.postId]);

  static void close() => live.value = null;

  /// L'accueil se ferme.
  static void stop() {
    _life++;
    _timer?.cancel();
    _timer = null;
    live.value = null;
  }
}

/// La carte : mêmes mots que l'écran « Demande publiée ».
class SiteLiveCard676 extends StatefulWidget {
  const SiteLiveCard676({super.key, required this.live, required this.onOpen, required this.onClose});
  final SiteLive676 live;
  final VoidCallback onOpen;
  final VoidCallback onClose;

  @override
  State<SiteLiveCard676> createState() => _SiteLiveCard676State();
}

class _SiteLiveCard676State extends State<SiteLiveCard676> {
  @override
  void initState() {
    super.initState();
    SiteLiveStore676.shown(widget.live);
  }

  @override
  Widget build(BuildContext context) {
    return Card661u(
      key: const ValueKey<String>('site_live676'),
      accent: AppColors.ownerAccent,
      main: true,
      onTap: widget.onOpen,
      padding: const EdgeInsets.fromLTRB(D667.pad, 12, 10, D667.pad),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Row(
            children: <Widget>[
              Expanded(
                child: Align(
                  alignment: AlignmentDirectional.centerStart,
                  child: DotPill667(label: 'home662_request_live'.tr, accent: AppColors.walkerAccent),
                ),
              ),
              RoundButton667(
                key: const ValueKey<String>('site_live676_close'),
                icon: Icons.close_rounded,
                accent: AppColors.ownerAccent,
                size: 44,
                label: 'acc676_close'.tr,
                onTap: widget.onClose,
              ),
            ],
          ),
          const SizedBox(height: 6),
          Row(
            children: <Widget>[
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: <Widget>[
                    Text('home661_open_title'.tr,
                        key: const ValueKey<String>('site_live676_title'), style: T661.title(context, 20)),
                    const SizedBox(height: 6),
                    Text(
                      notifiedLine649(widget.live.notified, widget.live.walking ? 'dog_walking' : 'pet_sitting'),
                      key: const ValueKey<String>('site_live676_line'),
                      style: T661.secondary(context).copyWith(fontSize: 15),
                    ),
                  ],
                ),
              ),
              // Grands caractères : le dessin laisse toute la place au texte.
              if (MediaQuery.textScalerOf(context).scale(10) <= 12) ...const <Widget>[
                SizedBox(width: 10),
                Rex667(RexPose667.happy),
              ],
              const SizedBox(width: 8),
            ],
          ),
          const SizedBox(height: 14),
          Padding(
            padding: const EdgeInsets.only(right: 8),
            child: Button661(
              key: const ValueKey<String>('site_live676_open'),
              label: 'need649_done_see'.tr,
              color: AppColors.ownerAccent,
              trailing: Icons.arrow_forward_rounded,
              onTap: widget.onOpen,
            ),
          ),
        ],
      ),
    );
  }
}
