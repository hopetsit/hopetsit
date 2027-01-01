// 667 (PAM, 17/12/2026) — BARRE DIRECT : quel état montrer, et ses feuilles.
//
// La barre du bas n'invente rien : elle LIT deux vérités qui existent déjà et
// choisit la plus importante à afficher.
//   · `LiveMapService`       — ma balade (PawFollow) et l'ami que je suis ;
//   · `LiveWalk0912Controller` — le direct d'une prestation réservée et payée
//     (gardien / promeneur : lancer, arrêter ; propriétaire : voir).
// Les actions restent celles de ces deux services. [pawDirectState667] est une
// fonction pure, testée état par état.
import '../../../utils/de_nom667.dart';
import 'package:flutter/material.dart';
import 'package:get/get.dart';

import '../../../utils/pawmap_theme.dart';
import '../pawmap_live_walk0912.dart'
    show LiveWalkItem0912, kLiveWalkWarnBefore0912, PawMapLiveWalk0912;
import 'pawmap_chrome667.dart';
import 'pawmap_line667.dart';
import 'pawmap_sheets.dart' show showPawMapSheet;

enum PawDirectKind667 {
  /// Rien en cours.
  off,

  /// Je suis un ami en direct (ou son signal est perdu).
  follow,
  followLost,

  /// MA balade partagée.
  mine,
  mineConnecting,
  mineNoGps,
  mineElsewhere,

  /// Gardien / promeneur : prestation payée.
  booked,
  bookedSeveral,
  bookedBusy,
  bookedLive,
  bookedNoGps,
  bookedAlert,
  bookedAuto,

  /// Propriétaire : le direct de son animal.
  ownerLive,
  ownerNoGps,
  ownerEnd,
  ownerAutoEnd,
}

class PawDirectState667 {
  const PawDirectState667(this.kind, this.view, {this.item});
  final PawDirectKind667 kind;
  final PawDirectView667 view;

  /// La prestation concernée, s'il y en a une.
  final LiveWalkItem0912? item;
}

/// Nom du rôle actif, 9 langues (« Gardien », jamais autre chose).
String pawRoleName667(String role) => switch (role.trim().toLowerCase()) {
      'sitter' => 'pm667_role_sitter'.tr,
      'walker' => 'pm667_role_walker'.tr,
      'owner' => 'pm667_role_owner'.tr,
      _ => 'pm667_role_guest'.tr,
    };

/// Minutes avant l'arrêt automatique décidé par le serveur ; null s'il est loin.
int? pawAlertMinutes667(LiveWalkItem0912 i, DateTime now) {
  final DateTime? exp = i.walk?.expiresAt;
  if (exp == null) return null;
  final Duration d = exp.difference(now);
  if (d > kLiveWalkWarnBefore0912) return null;
  return (d.inSeconds / 60).ceil().clamp(1, 30);
}

/// L'état à montrer. Ordre : l'ami que je regarde (la carte est sur lui) → ce
/// que JE diffuse (pouvoir l'arrêter d'abord) → le direct de mon animal → une
/// prestation prête à lancer → une fin à refermer → rien.
PawDirectState667 pawDirectState667({
  required String role,
  required DateTime now,
  String? followName,
  bool followLost = false,
  String followAgo = '',
  bool mine = false,
  bool connecting = false,
  bool noGps = false,
  bool elsewhere = false,
  String duration = '',
  int followers = 0,
  String followersLabel = '',
  List<LiveWalkItem0912> items = const <LiveWalkItem0912>[],
  Set<String> busy = const <String>{},
  Set<String> dismissed = const <String>{},
}) {
  final String r = role.trim().toLowerCase();
  final bool provider = r == 'sitter' || r == 'walker';

  if (followName != null) {
    return PawDirectState667(
      followLost ? PawDirectKind667.followLost : PawDirectKind667.follow,
      PawDirectView667(
        id: 'follow',
        title: followName,
        sub: followLost
            ? ['pm667_bar_lost'.tr, if (followAgo.isNotEmpty) followAgo].join(' · ')
            : 'pm667_bar_following'.tr,
        action: 'pm667_bar_on_me'.tr,
        color: PawChrome667.follow,
        live: !followLost,
      ),
    );
  }

  LiveWalkItem0912? firstWhere(bool Function(LiveWalkItem0912) t) {
    for (final i in items) {
      if (t(i)) return i;
    }
    return null;
  }

  String pet(LiveWalkItem0912 i) =>
      i.petLabel.isNotEmpty
          ? i.petLabel
          // 677 — « L'animal » chez le prestataire ; « Ton animal » reste au propriétaire.
          : (provider ? '{pet}'.nom667('{pet}', 'pet_any677'.tr) : 'pm667_bar_pet'.tr);

  if (provider) {
    final live = firstWhere((i) => i.isLive);
    if (live != null) {
      final int? left = pawAlertMinutes667(live, now);
      final String title = live.petLabel.isEmpty
          ? 'live0912_live'.tr
          : 'live0912_live_pet'.trParams({'pet': live.petLabel});
      if (live.walk!.signalStale) {
        return PawDirectState667(
            PawDirectKind667.bookedNoGps,
            PawDirectView667(
                id: 'booked_live',
                title: title,
                sub: 'live0912_no_position'.tr,
                action: 'pm605_live_stop'.tr,
                color: PawChrome667.stop,
                busy: busy.contains(live.bookingId)),
            item: live);
      }
      if (left != null) {
        return PawDirectState667(
            PawDirectKind667.bookedAlert,
            PawDirectView667(
                id: 'booked_alert',
                title: title,
                sub: 'pm667_bar_alert'.trParams({'min': '$left'}),
                action: 'pm667_bar_check'.tr,
                color: PawChrome667.stop,
                live: true),
            item: live);
      }
      return PawDirectState667(
          PawDirectKind667.bookedLive,
          PawDirectView667(
              id: 'booked_live',
              title: title,
              sub: 'pm667_bar_running'.tr,
              action: 'pm605_live_stop'.tr,
              color: PawChrome667.stop,
              busy: busy.contains(live.bookingId),
              live: true),
          item: live);
    }
  }

  if (mine || elsewhere) {
    final PawDirectKind667 k = elsewhere && !mine
        ? PawDirectKind667.mineElsewhere
        : connecting
            ? PawDirectKind667.mineConnecting
            : noGps
                ? PawDirectKind667.mineNoGps
                : PawDirectKind667.mine;
    final String sub = switch (k) {
      PawDirectKind667.mineElsewhere => 'pm605_live_elsewhere'.tr,
      PawDirectKind667.mineConnecting => 'pm667_gps'.tr,
      PawDirectKind667.mineNoGps => 'live0912_no_position'.tr,
      _ => [
          if (duration.isNotEmpty) duration,
          if (followers > 0 && followersLabel.isNotEmpty)
            followersLabel
          else
            'pm667_bar_running'.tr,
        ].join(' · '),
    };
    return PawDirectState667(
      k,
      PawDirectView667(
        id: 'mine',
        title: 'pm605_live_my_walk'.tr,
        sub: sub,
        // En direct sur un AUTRE téléphone : le bouton ouvre la feuille (où l'on
        // arrête partout) — il ne dit donc pas « Arrêter ».
        action: k == PawDirectKind667.mineElsewhere
            ? 'pm667_bar_check'.tr
            : 'pm605_live_stop'.tr,
        color: k == PawDirectKind667.mineElsewhere
            ? PawChrome667.start
            : PawChrome667.stop,
        live: k == PawDirectKind667.mine || k == PawDirectKind667.mineElsewhere,
      ),
    );
  }

  if (provider) {
    final starting = firstWhere((i) => busy.contains(i.bookingId));
    if (starting != null) {
      return PawDirectState667(
          PawDirectKind667.bookedBusy,
          PawDirectView667(
              id: 'booked_busy',
              title: 'pm667_starting'.tr,
              sub: pet(starting),
              action: 'pm667_bar_wait'.tr,
              busy: true),
          item: starting);
    }
    final ready = items
        .where((i) => i.eligible && !(i.lastEnded?.endedByInactivity ?? false))
        .toList();
    if (ready.length > 1) {
      return PawDirectState667(
          PawDirectKind667.bookedSeveral,
          PawDirectView667(
              id: 'booked',
              title: 'pm667_bar_pets'.trParams({'n': '${ready.length}'}),
              sub: 'pm667_paid'.tr,
              action: 'pm667_bar_start'.tr),
          item: ready.first);
    }
    if (ready.length == 1) {
      return PawDirectState667(
          PawDirectKind667.booked,
          PawDirectView667(
              id: 'booked',
              title: pet(ready.first),
              sub: 'pm667_paid'.tr,
              action: 'pm667_bar_start'.tr),
          item: ready.first);
    }
    final auto =
        firstWhere((i) => i.eligible && (i.lastEnded?.endedByInactivity ?? false));
    if (auto != null) {
      return PawDirectState667(
          PawDirectKind667.bookedAuto,
          PawDirectView667(
              id: 'booked_auto',
              title: pet(auto),
              sub: 'pm667_bar_auto'.tr,
              action: 'pm667_bar_again'.tr,
              color: PawChrome667.again),
          item: auto);
    }
  } else {
    final live = firstWhere((i) => i.isLive);
    if (live != null) {
      final bool lost = live.walk!.signalStale;
      return PawDirectState667(
          lost ? PawDirectKind667.ownerNoGps : PawDirectKind667.ownerLive,
          PawDirectView667(
              id: 'owner_live',
              title: live.petLabel.isEmpty
                  ? 'live0912_live'.tr
                  : 'live0912_live_pet'.trParams({'pet': live.petLabel}),
              sub: lost ? 'live0912_no_position'.tr : 'pm667_bar_running'.tr,
              action: 'pm667_bar_see'.tr,
              color: PawChrome667.watch,
              live: !lost),
          item: live);
    }
    final ended =
        firstWhere((i) => i.lastEnded != null && !dismissed.contains(i.bookingId));
    if (ended != null) {
      final bool auto = ended.lastEnded!.endedByInactivity;
      return PawDirectState667(
          auto ? PawDirectKind667.ownerAutoEnd : PawDirectKind667.ownerEnd,
          PawDirectView667(
              id: 'owner_end',
              title: 'pm667_bar_end'.tr,
              sub: auto ? 'pm667_bar_end_auto'.tr : pet(ended),
              action: 'live0912_close'.tr,
              color: PawChrome667.watch,
              centered: true),
          item: ended);
    }
  }

  return PawDirectState667(
    PawDirectKind667.off,
    PawDirectView667(
      id: 'off',
      title: pawRoleName667(role),
      sub: 'pawmap590_direct_off'.tr,
      action: 'pm667_bar_walk'.tr,
    ),
  );
}

// ─── feuilles ─────────────────────────────────────────────────────────────

/// « Direct · Gardien » : une carte par réservation, puis « Mes options ».
class PawDirectDetailSheet667 extends StatelessWidget {
  const PawDirectDetailSheet667({
    super.key,
    required this.role,
    required this.onOptions,
    this.child,
  });

  final String role;
  final VoidCallback onOptions;

  /// Tests et planches : cartes figées à la place du contrôleur.
  final Widget? child;

  @override
  Widget build(BuildContext context) => SingleChildScrollView(
        key: const ValueKey<String>('pawmap_direct_detail'),
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            PawSheetHead667(
                title: 'pm667_detail_title'.trParams({'role': pawRoleName667(role)})),
            const SizedBox(height: 8),
            child ?? PawMapLiveWalk0912(role: role),
            PawRow667(
              key: const ValueKey<String>('pawmap_direct_options'),
              icon: PawLine667.sliders,
              tone: PawTone667.blue,
              title: 'pm667_options'.tr,
              sub: 'pm667_options_sub'.tr,
              onTap: onOptions,
            ),
          ],
        ),
      );
}

/// « Arrêter le direct ? » — vrai = confirmé. Rien ne s'arrête sans ce choix.
Future<bool> showPawStopDirect667(BuildContext context, {required String name}) async {
  final bool? ok = await showPawMapSheet<bool>(context, PawStopDirectSheet667(name: name));
  return ok == true;
}

class PawStopDirectSheet667 extends StatelessWidget {
  const PawStopDirectSheet667({super.key, required this.name});
  final String name;

  @override
  Widget build(BuildContext context) {
    final bool dark = PawMapTheme.isDark(context);
    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 16),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          PawSheetHead667(
              title: 'pm667_stop_title'.tr, onClose: () => Navigator.of(context).pop(false)),
          const SizedBox(height: 8),
          PawCard667(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    PawFlag667('pm667_stop_flag'.tr, PawTone667.orange),
                    const SizedBox(height: 9),
                    Text(name, style: PawChrome667.title(dark, 17)),
                  ]),
                ),
                const SizedBox(width: 8),
                Image.asset(kRex667, width: 56, height: 56, excludeFromSemantics: true),
              ]),
              const SizedBox(height: 6),
              Text('pm667_stop_body'.tr,
                  style: PawChrome667.text(dark, 13,
                      color: PawChrome667.sub(dark), height: 1.45)),
              const SizedBox(height: 14),
              PawAct667(
                key: const ValueKey<String>('pawmap_stop_live_confirm'),
                label: 'pm667_stop_yes'.tr,
                icon: PawLine667.stopRound,
                color: PawChrome667.stop,
                onTap: () => Navigator.of(context).pop(true),
              ),
              const SizedBox(height: 9),
              PawAct667(
                key: const ValueKey<String>('pawmap_stop_live_keep'),
                label: 'pm667_stop_no'.tr,
                color: PawChrome667.start,
                onTap: () => Navigator.of(context).pop(false),
              ),
            ]),
          ),
        ],
      ),
    );
  }
}
