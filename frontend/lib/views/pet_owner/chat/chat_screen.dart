import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/controllers/chat_controller.dart';
import 'package:hopetsit/controllers/profile_controller.dart';
import 'package:hopetsit/repositories/chat_repository.dart';
import 'package:hopetsit/views/friends/friends_screen.dart';
import 'package:hopetsit/views/pet_owner/chat/individual_chat_screen.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/chat_shared/chat_list667.dart';
import 'package:hopetsit/views/shared/widgets/home667_kit.dart' show HomeBackdrop667;
import 'package:hopetsit/views/chat_shared/chat_list_body.dart';
import 'package:hopetsit/views/chat_shared/chat_theme.dart';
import 'package:hopetsit/views/chat_shared/new_conversation_button.dart';
import 'package:hopetsit/utils/bottom_inset.dart';

class ChatScreen extends StatelessWidget {
  const ChatScreen({super.key});

  /// 667 — recherche ouverte : partagée entre l'en-tête et la liste.
  static final RxBool _searching667 = false.obs;

  @override
  Widget build(BuildContext context) {
    // Initialize or reuse the controllers
    final chatRepository = Get.find<ChatRepository>();
    final storage = Get.find<GetStorage>();
    final ChatController chatController = Get.isRegistered<ChatController>()
        ? Get.find<ChatController>()
        : Get.put(ChatController(chatRepository, storage: storage));
    final profileController = Get.put(ProfileController());

    // Always refresh conversations when entering this screen
    // 657 — jamais deux lectures pour une simple reconstruction (voir le
    // contrôleur) ; l'arrivée sur l'onglet relit toujours.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      chatController.reloadConversationsOnScreen657();
    });

    return GetBuilder<ChatController>(
      builder: (controller) {
        return Obx(
          () => Scaffold(
            // 667 (PAM, 15/12 — Daniel : « fais dans le même design la page
            // Chat ») — l'en-tête passe dans le corps : bloc en dégradé du
            // rôle comme les accueils v2 (portrait, nom, pastille du rôle,
            // flèche quand l'écran est empilé depuis la PawMap — v553).
            // v23.1 part 244c — Daniel : "dans chat rajote en bas a droite
            // un bouton nouvelle conversation". FAB extended qui ouvre la
            // FriendsScreen sur l'onglet Mes amis (index 0) : l'user pick
            // un ami et tap le 💬 a cote du nom pour demarrer une conv.
            // v465 — Daniel : le bouton « Nouvelle conversation » était caché
            // derrière le menu du bas flottant. On le remonte (marge basse)
            // pour qu'il flotte AU-DESSUS du menu, toujours cliquable.
            // v566 — liste vide : le grand bouton centré « Démarrer une
            // conversation » remplace le bouton flottant (pas de doublon).
            floatingActionButton: controller.conversations.isEmpty
                ? null
                : Padding(
              // v468 — au-dessus de la barre de menu PLEINE LARGEUR (~80) +
              // l'inset Samsung, sinon le bouton passe derrière.
              padding: EdgeInsets.only(
                  // v488 — Daniel : « nouvelle conversation toujours trop bas »
                  // → remonté nettement au-dessus du menu flottant.
                  // 666 — le nouveau menu est compté dans appBottomInset : 24 points
                  // au-dessus suffisent (il flottait au milieu de la liste).
                  bottom: 24.h + appBottomInset(context)),
              // v565 — bouton modernisé (pilule à la couleur du rôle).
              // v566 — rond 56 qui s'étend en pilule à l'arrêt / en haut de
              // liste et se replie pendant le défilement.
              child: NewConversationButton(
                theme: ChatRoleTheme.forRole(controller.myRole),
                expanded: controller.newChatExpanded,
                onTap: () => Get.to(() => const FriendsScreen()),
              ),
            ),
            backgroundColor: D667.page(context),
            // v565 — points 16 + 36 : liste modernisée partagée (avatar +
            // point vert, aperçu, heure, non-lus, glisser pour supprimer,
            // états vide / chargement / erreur) — views/chat_shared/.
            // 667 — fond crème + motif très pâle des accueils v2.
            body: HomeBackdrop667(
              accent: ChatRoleTheme.forRole(controller.myRole).accent,
              child: Column(
                children: [
                  // 667 — maquettes « Messages » : en-tête clair (profil actif,
                  // demandes d'amis, recherche).
                  ChatListHeader667(
                    key: const ValueKey<String>('chat667_header'),
                    role: ChatRoleTheme.forRole(controller.myRole).role,
                    showBack: Navigator.of(context).canPop(),
                    name: profileController.userName.value.isNotEmpty
                        ? profileController.userName.value
                        : 'home_default_user_name'.tr,
                    avatarUrl: profileController.profileImageUrl.value,
                    searching: _searching667,
                  ),
                  Expanded(
                    child: SafeArea(
                      top: false,
                      child: ChatListBody(
                        session: controller,
                        theme: ChatRoleTheme.forRole(controller.myRole),
                        searching: _searching667,
                        onNewConversation: () => Get.to(() => const FriendsScreen()),
                        onOpen: (conversation) {
                          Get.to(
                            () => IndividualChatScreen(
                              conversationId: conversation.id,
                              contactName: conversation.contactName,
                              contactImage: conversation.contactImage,
                            ),
                          );
                        },
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}
