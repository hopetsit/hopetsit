// 655 (audit P3-28) — « Ajoute une photo » sur la carte de SA demande :
// ouvre la galerie de l'animal, où le propriétaire ajoute ses photos.
import 'package:get/get.dart';
import 'package:hopetsit/repositories/pet_repository.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/logger.dart';
import 'package:hopetsit/views/pet_owner/pet_profile/pet_gallery_screen.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';

Future<void> openOwnPetGallery655(String petId) async {
  if (petId.trim().isEmpty || !Get.isRegistered<PetRepository>()) return;
  try {
    final pet = await Get.find<PetRepository>().getPetById(petId);
    await Get.to(() => PetGalleryScreen(pet: pet, accent: AppColors.ownerAccent));
  } catch (e) {
    AppLogger.logError('openOwnPetGallery655', error: e);
    CustomSnackbar.showError(title: 'common_error'.tr, message: 'common_error_message'.tr);
  }
}
