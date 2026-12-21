// 661 (Daniel 11/12 — « le rdv et le paiement via l'accueil et Réservations
// vraiment faciles pour toute personne ») — carte « suivi » de l'ACCUEIL,
// commune au propriétaire et au gardien / promeneur.
//
// Quand rien n'attend la personne, l'accueil montre le dossier qui suit son
// cours, avec UN bouton :
//   · payé, avant le jour J → « Réservation confirmée » · « Voir le
//     rendez-vous » + « Code disponible jeudi dès 7 h » ;
//   · pendant le service → propriétaire « Suivre Rex en direct » ;
//   · terminé (pendant 5 jours au lieu de disparaître) → propriétaire
//     « Laisser un avis » + lien « Voir le reçu » ; prestataire « Suivre mon
//     versement ».
// Mêmes textes et mêmes boutons que la carte de Réservations
// (`hubStatusText0812`, `hubPrimaryAction0812`).
import 'package:flutter/material.dart';
import 'package:get/get.dart';

import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/views/booking/widgets/booking_actions0812.dart'
    show hubPetLine0812;
import 'package:hopetsit/views/booking/widgets/booking_hub0812.dart';
import 'package:hopetsit/views/booking/widgets/booking_hub_view0812.dart';
import 'package:hopetsit/views/booking/widgets/rdv661.dart';
import 'package:hopetsit/views/payment/money_open0812.dart';
import 'package:hopetsit/widgets/code_soon672.dart';
import 'package:hopetsit/widgets/status0912.dart';
import 'package:hopetsit/widgets/todo_card661.dart';
import 'package:hopetsit/utils/ux651.dart' show MyApplication651;
import 'package:hopetsit/widgets/ui661.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/shared/widgets/home667_kit.dart';

/// Dernière réservation terminée depuis moins de 5 jours, ou null. Pure.
BookingModel? recentDoneBooking661(
  Iterable<BookingModel> bookings, {
  required bool isOwner,
  DateTime? now,
}) {
  final t = now ?? DateTime.now();
  BookingModel? best;
  DateTime? bestAt;
  final seen = <String>{};
  for (final b in bookings) {
    if (b.id.isNotEmpty && !seen.add(b.id)) continue;
    if (!rdvRecentlyDone661(b, isOwner: isOwner, now: t)) continue;
    final at = rdvDoneAt661(b);
    if (best == null || (at != null && (bestAt == null || at.isAfter(bestAt)))) {
      best = b;
      bestAt = at;
    }
  }
  return best;
}

/// Gardien / promeneur, rien à faire : le dossier à suivre sur l'accueil.
/// « En cours » épinglé, puis le prochain « À venir », puis un retour signalé
/// ou un problème (après paiement).
/// 662 (Daniel 11/12 : « quand une action est finie elle reste affichée ») —
/// une réservation TERMINÉE (ou annulée, refusée, expirée) ne revient plus sur
/// l'accueil : sa fin (« Suivre mon versement ») vit dans Réservations,
/// onglet Terminées. Les demandes pas encore payées restent dans « Mes
/// candidatures ». Pure.
BookingModel? providerFollowBooking661(
  Iterable<BookingModel> bookings, {
  DateTime? now,
}) {
  final g = groupHub0812(bookings, isOwner: false, now: now);
  if (g.pinned.isNotEmpty) return g.pinned.first;
  final up = g.sections[Hub0812Section.upcoming] ?? const <BookingModel>[];
  if (up.isNotEmpty) return up.first;
  for (final b in g.sections[Hub0812Section.waiting] ?? const <BookingModel>[]) {
    final s = classifyHub0812(b, isOwner: false, now: now).situation;
    if (s == Hub0812Situation.returnToConfirm || s == Hub0812Situation.disputed) {
      return b;
    }
  }
  return null;
}

/// 667 (BOB, inventaire §0.6) — la carte de suivi de l'accueil prestataire
/// montre-t-elle déjà CE rendez-vous ? (aucune carte « À faire » au-dessus, et
/// le suivi porte sur la même réservation). Le tableau de bord retire alors sa
/// ligne « Prochain rendez-vous » : une seule carte pour la même chose.
bool providerFollowShows667(
  Iterable<BookingModel> bookings,
  String bookingId, {
  Iterable<MyApplication651> providerApps = const <MyApplication651>[],
  DateTime? now,
}) {
  if (bookingId.isEmpty) return false;
  if (pickTodo661(isOwner: false, bookings: bookings, providerApps: providerApps, now: now) != null) {
    return false;
  }
  return providerFollowBooking661(bookings, now: now)?.id == bookingId;
}

/// La carte. Toutes les données arrivent déjà lues : aucun observable ici.
class FollowCard661 extends StatelessWidget {
  const FollowCard661({
    super.key,
    required this.booking,
    required this.role,
    this.now,
  });

  final BookingModel booking;

  /// 'owner' | 'sitter' | 'walker'.
  final String role;
  final DateTime? now;

  @override
  Widget build(BuildContext context) {
    final b = booking;
    final bool isOwner = hubIsOwner0812(role);
    final s = classifyHub0812(b, isOwner: isOwner, now: now);
    final labels = hubStatusLabels0912(s.situation, isOwner: isOwner);
    void open() => openTodoDetail661(b, role: role);
    final action = hubPrimaryAction0812(
      context,
      b,
      s,
      role: role,
      accent: AppColors.roleAccent(role),
      openDetail: (_) => open(),
    );
    final sub = <String>[
      hubPetLine0812(b),
      hubWhenLabel0812(b),
    ].where((x) => x.trim().isNotEmpty).join(' · ');
    final code = s.situation == Hub0812Situation.confirmed
        ? rdvCodeOpensText661(b, now: now)
        : '';
    final bool done = s.situation == Hub0812Situation.done;
    final Color accent = AppColors.roleAccent(role);
    final String title = hubStatusText0812(b, s, isOwner: isOwner);
    final String pill = labels.first.label;
    // 662 (ZOE 11/12) — « En cours » / « Terminée » écrits deux fois
    // (pastille + titre identiques) : la pastille disparaît quand le titre
    // dit déjà la même chose.
    final bool showPill = !samePrefix662(title, pill);
    // 667 — pastille : vert = payé (tous les profils), rouge = problème, sinon
    // la couleur du profil. Le bouton est plein quand il fait avancer le
    // service (suivre, rendre l'animal) et chez le gardien / promeneur, où
    // cette carte est LA carte principale ; sinon pilule pâle.
    final StatusKind0912 kind667 = labels.first.kind;
    final Color pillAccent = switch (kind667) {
      StatusKind0912.paid || StatusKind0912.done => AppColors.walkerAccent,
      StatusKind0912.error => AppColors.errorColor,
      _ => accent,
    };
    final bool soft = isOwner && s.situation != Hub0812Situation.inProgress;
    return Card662(
      // Même clé qu'avant côté propriétaire (tests 661 de l'accueil).
      key: ValueKey<String>(isOwner ? 'home661_card_follow' : 'rdv661_home_follow'),
      onTap: open,
      accent: accent,
      padding: const EdgeInsets.all(D667.pad),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          // 672 (Daniel, 21/12 : « plus joli et au-dessus ») — le moment du code, en tête de la carte.
          if (code.isNotEmpty)
            CodeSoon672(
              key: const ValueKey<String>('home672_code_soon'),
              text: code,
              accent: accent,
              compact: true,
              margin: const EdgeInsets.only(bottom: 14),
            ),
          Row(
            children: <Widget>[
              Expanded(
                child: Align(
                  alignment: AlignmentDirectional.centerStart,
                  child: showPill
                      ? DotPill667(label: pill, accent: pillAccent)
                      : const SizedBox.shrink(),
                ),
              ),
              const SizedBox(width: 10),
              FaceStack667(faces: bookingFaces667(b, isOwner: isOwner, context: context)),
            ],
          ),
          const SizedBox(height: 10),
          Text(
            title,
            key: const ValueKey<String>('card661_title'),
            style: T661.title(context, isOwner ? 18 : 21),
          ),
          if (sub.isNotEmpty) ...<Widget>[
            const SizedBox(height: 6),
            Text(
              sub,
              key: const ValueKey<String>('card661_subtitle'),
              // 662 (PAM) — en sombre, le ton G662 ressortait beige-gris :
              // encre nettement teintée du profil (contraste ≥ 4,5:1).
              style: T661.body(context, color: U661.softFor(context, accent))
                  .copyWith(fontSize: 14.5, fontWeight: FontWeight.w400),
            ),
          ],
          const SizedBox(height: 16),
          Button661(
            key: const ValueKey<String>('home661_follow_cta'),
            label: action.label,
            soft: soft,
            trailing: soft ? null : Icons.arrow_forward_rounded,
            color: AppColors.roleAccent(role),
            onTap: () => action.run(),
          ),
          if (done && isOwner)
            Center(
              child: Link662(
                key: const ValueKey<String>('rdv661_home_receipt'),
                label: 'rdv661_see_receipt'.tr,
                icon: Icons.receipt_long_rounded,
                color: G662.deep(context, accent: accent),
                onTap: () => openPaymentsAndReceipts(),
              ),
            ),
        ],
      ),
    );
  }
}

/// 662 — vrai si [title] commence par le même mot que [pill] (« En cours »,
/// « Terminée · … ») : la pastille ferait doublon. Pure.
bool samePrefix662(String title, String pill) {
  String n(String x) => x.toLowerCase().replaceAll(RegExp(r'[^\p{L}\p{N} ]', unicode: true), ' ')
      .replaceAll(RegExp(r'\s+'), ' ').trim();
  final t = n(title), p = n(pill);
  if (p.isEmpty) return true;
  return t == p || t.startsWith('$p ');
}
