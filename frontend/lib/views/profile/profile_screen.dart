import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/profile_controller.dart';
import 'package:hopetsit/views/profile/widgets/profile_home667.dart';
import 'package:hopetsit/widgets/active_benefits_row.dart';

/// Profil du PROPRIÉTAIRE. 667 — page commune aux 3 rôles
/// (`profile_home667.dart`) ; ce fichier ne branche que le contrôleur.
///
/// v23.1 part 124 — le panneau d'administration n'est accessible que par le
/// navigateur, jamais depuis l'app.
class ProfileScreen extends StatelessWidget {
  const ProfileScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final ProfileController controller = Get.put(ProfileController());
    // v23.1.175 — l'état des avantages est relu à l'ouverture.
    WidgetsBinding.instance.addPostFrameCallback((_) => ActiveBenefitsRow.refreshBoostState());
    return ProfileHome667(
      kit: ProfileKit667(
        role: 'owner',
        host: controller,
        userName: controller.userName,
        profileImageUrl: controller.profileImageUrl,
        isLoading: controller.isLoading,
        isUploadingImage: controller.isUploadingImage,
        onCamera: controller.pickAndUploadProfilePicture,
        onEdit: (String? f) => controller.navigateToEditProfile(focusField: f),
        onPets: controller.navigateToEditPetProfile,
        onPhoto: controller.pickAndUploadProfilePicture,
        onLogout: controller.showLogoutDialog,
      ),
    );
  }
}
