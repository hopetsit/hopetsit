// 671 (ZOE) — prestataire sans tarif : la fiche finissait sur « Tarif à venir », sans rien à faire. La demande lui est adressée
// (même formulaire que sur la PawMap) et il propose son prix.
import 'package:flutter/widgets.dart';
import 'package:get/get.dart';
import 'package:hopetsit/data/network/secure_token_store.dart';
import 'package:hopetsit/utils/dates620.dart';
import 'package:hopetsit/views/pet_owner/reservation_request/publish_reservation_request_screen.dart';
import 'package:hopetsit/views/service_provider/widgets/book_as_owner.dart';
import 'package:hopetsit/views/guest/signup_wall_sheet.dart';

Future<void> askProvider671(BuildContext context, {required TargetProvider620 target}) async {
  if ((SecureTokenStore.currentToken() ?? '').isEmpty) {
    await SignupWallSheet.show(trigger: 'booking', name: target.name, recommendedRole: 'pet_owner');
    return;
  }
  final String service = target.role == 'walker' ? 'dog_walking' : (target.offers('pet_sitting') ? 'pet_sitting' : 'home_visit');
  await runAsOwner(context,
      providerName: target.name,
      forMessage: false,
      then: () => Get.to(() => PublishReservationRequestScreen(targetProvider: target, initialServiceType: service)));
}
