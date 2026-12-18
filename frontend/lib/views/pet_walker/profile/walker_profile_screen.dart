import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/profile_controller.dart';
import 'package:hopetsit/views/profile/widgets/profile_home667.dart';
import 'package:hopetsit/views/shared/provider_quick_actions.dart';
import 'package:hopetsit/widgets/active_benefits_row.dart';
import 'package:hopetsit/widgets/bring_clients607.dart';
import 'package:hopetsit/widgets/kyc_status_banner.dart';
import 'package:hopetsit/widgets/my_video655_block.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/views/pet_walker/profile/edit_walker_profile_screen.dart';

/// Profil du PROMENEUR. 667 — page commune aux 3 rôles (`profile_home667.dart`) ;
/// ce fichier ne branche que le contrôleur et les pièces du promeneur.
class WalkerProfileScreen extends StatelessWidget {
  const WalkerProfileScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final ProfileController controller =
        Get.isRegistered<ProfileController>() ? Get.find<ProfileController>() : Get.put(ProfileController());
    WidgetsBinding.instance.addPostFrameCallback((_) => ActiveBenefitsRow.refreshBoostState());
    return ProfileHome667(
      kit: ProfileKit667(
        role: 'walker',
        host: controller,
        userName: controller.userName,
        profileImageUrl: controller.profileImageUrl,
        isLoading: controller.isLoading,
        isUploadingImage: controller.isUploadingImage,
        onCamera: controller.pickAndUploadProfilePicture,
        onPhoto: controller.pickAndUploadProfilePicture,
        onEdit: (String? f) async => await Get.to(() => EditWalkerProfileScreen(focusField: f)),
        onLogout: controller.showLogoutDialog,
        // v23.1 part 115 — identité à vérifier.
        banner: const KycStatusBanner(),
        // 607 — « Ramène tes clients » : lien, message prêt, affiche QR.
        accountExtra: const <Widget>[MyLinkProfileTile607(role: 'walker')],
        workExtra: const <Widget>[
          // 667 (Daniel, 15/12) — « Ma présentation vidéo » ; absente (sans
          // trou) quand la fonction est coupée.
          MyVideo655Block(
            key: ValueKey<String>('video655_profile_walker'),
            role: 'walker',
            bottomGap: 14,
          ),
          ProviderQuickActions(role: 'walker', accent: AppColors.greenColor),
          SizedBox(height: 14),
        ],
      ),
    );
  }
}
