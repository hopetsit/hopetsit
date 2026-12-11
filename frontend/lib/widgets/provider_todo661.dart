// 661 (Daniel, 09/12 point 4 + défauts de ZOE du 10/12) — accueil du gardien
// et du promeneur : UNE carte « À faire » en tête quand une action attend
// (dossier de Réservations, ou proposition de prix du propriétaire), sinon
// le bandeau d'avant (`HomeQuickActionBar`, état neutre masqué) pour ce qui
// n'est pas un dossier (demande d'ami, invitation Famille, paiement reçu).
// Jamais les deux à la fois : le même dossier n'est jamais affiché deux fois.
//
// Sur l'accueil la carte s'affiche quel que soit le réglage d'ouverture
// (comme la carte principale de l'accueil propriétaire) : avant, l'accueil
// ne signalait pas le prix qui attendait une réponse.
import 'package:flutter/material.dart';
import 'package:get/get.dart';

import 'package:hopetsit/controllers/sitter_bookings_controller.dart';
import 'package:hopetsit/controllers/walker_bookings_controller.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/utils/map_ui_state.dart' show navWrapperMounted;
import 'package:hopetsit/utils/suivi661.dart';
import 'package:hopetsit/widgets/home_quick_action_bar.dart';
import 'package:hopetsit/widgets/todo_card661.dart';
import 'package:hopetsit/widgets/follow_card661.dart';

class ProviderHomeTodo661 extends StatelessWidget {
  const ProviderHomeTodo661({super.key, required this.role});

  /// 'sitter' | 'walker'.
  final String role;

  @override
  Widget build(BuildContext context) {
    return Obx(() {
      // Règle GetX : des observables RÉELS lus ici (jamais via un Builder).
      navWrapperMounted.value;
      final List<BookingModel> bookings = role == 'walker'
          ? (Get.isRegistered<WalkerBookingsController>()
                ? Get.find<WalkerBookingsController>().bookings.toList()
                : const <BookingModel>[])
          : (Get.isRegistered<SitterBookingsController>()
                ? Get.find<SitterBookingsController>().bookings.toList()
                : const <BookingModel>[]);
      final todo = pickTodo661(
        isOwner: false,
        bookings: bookings,
        providerApps: ProviderApps661.appsFor(role),
      );
      if (todo == null) {
        // 661 (Daniel 11/12) — après le paiement, « Voir le rendez-vous » est
        // à 1 appui depuis l'accueil, tant que le dossier suit son cours (et
        // « Suivre mon versement » quelques jours après la fin). Cette carte
        // remplace le bandeau « Paiement confirmé / débloqué » du même dossier.
        final follow = providerFollowBooking661(bookings);
        if (follow != null) {
          return FollowCard661(
            key: const ValueKey<String>('suivi661_home_follow'),
            booking: follow,
            role: role,
          );
        }
        return HomeQuickActionBar(
          key: const ValueKey<String>('suivi661_home_band'),
          hideNeutral: true,
          role: role,
        );
      }
      return TodoCard661(
        key: const ValueKey<String>('suivi661_home_todo'),
        todo: todo,
        role: role,
      );
    });
  }
}
