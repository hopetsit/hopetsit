import 'dart:io';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:hopetsit/utils/server_error_message.dart';
import 'package:get/get.dart';
import 'package:image_picker/image_picker.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/repositories/pet_repository.dart';
import 'package:hopetsit/controllers/my_pets_controller.dart';
import 'package:hopetsit/controllers/enriched_pet_form_state.dart';
import 'package:hopetsit/models/pet_model.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/services/app_log655.dart';
import 'package:hopetsit/utils/units657.dart';

class EditPetController extends GetxController {
  final String petId;
  final PetModel? petData;
  final PetRepository _petRepository;

  EditPetController({
    this.petId = '',
    this.petData,
    PetRepository? petRepository,
  }) : _petRepository = petRepository ?? Get.find<PetRepository>();

  /// v428 — true quand aucun petId fourni : l'écran sert de formulaire de
  /// CRÉATION (POST) au lieu d'édition (PUT). Écran unifié create+edit.
  bool get isCreate => petId.trim().isEmpty;

  // Form key and controllers
  final formKey = GlobalKey<FormState>();
  final petNameController = TextEditingController();
  final breedController = TextEditingController();
  final dateOfBirthController = TextEditingController();
  String _storedWeight667 = '';
  String _storedHeight667 = '';
  final weightController = TextEditingController();
  final heightController = TextEditingController();
  final passportNumberController = TextEditingController();
  final chipNumberController = TextEditingController();
  final medicationAllergiesController = TextEditingController();
  final bioController = TextEditingController();
  final colourController = TextEditingController();

  // Sprint 5 UI step 2 — enriched pet profile.
  // v559 — texte traduit (était en dur en français dans les 9 langues).
  static String get emergencyLegalText => 'pet_emergency_consent_text'.tr;
  final ageController = TextEditingController();
  final behaviorController = TextEditingController();
  final regularVetNameController = TextEditingController();
  final regularVetPhoneController = TextEditingController();
  final regularVetAddressController = TextEditingController();
  final emergencyVetNameController = TextEditingController();
  final emergencyVetPhoneController = TextEditingController();
  final emergencyVetAddressController = TextEditingController();
  final RxBool emergencyAuthAccepted = false.obs;
  final RxList<Map<String, String>> vaccinationsList =
      <Map<String, String>>[].obs;

  // v406 refonte — champs enrichis (À propos / Santé / Habitudes).
  final EnrichedPetFormState enriched = EnrichedPetFormState();

  void addVaccination() {
    vaccinationsList.add({'name': '', 'date': ''});
  }

  void removeVaccination(int index) {
    if (index >= 0 && index < vaccinationsList.length) {
      vaccinationsList.removeAt(index);
    }
  }

  void setVaccinationField(int index, String field, String value) {
    if (index < 0 || index >= vaccinationsList.length) return;
    final updated = Map<String, String>.from(vaccinationsList[index]);
    updated[field] = value;
    vaccinationsList[index] = updated;
  }

  // Observable state
  final Rx<File?> petProfileImage = Rx<File?>(null);
  final Rx<String?> selectedCategory = Rx<String?>('Dog');
  final Rx<String?> selectedVaccination = Rx<String?>('Up to Date');
  final RxBool isLoading = false.obs;
  final RxBool isFetching = false.obs;
  // v565 — point 39 : message d'erreur de chargement (état « Réessayer »).
  final RxString loadError = ''.obs;
  final RxBool isUploadingImage = false.obs;
  final RxString currentAvatarUrl = ''.obs;

  final ImagePicker _picker = ImagePicker();

  @override
  void onInit() {
    super.onInit();
    if (petData != null) {
      _populateFormFromPetData(petData!);
      // v445 — Daniel : « tous les onglets du profil animal doivent être
      // MODIFIABLES après enregistrement ». GARANTIE : même quand un pet est
      // passé en argument (affichage instantané), on RECHARGE en silence la
      // fiche COMPLÈTE et fraîche via getPetById → le formulaire montre TOUJOURS
      // 100 % des champs réellement enregistrés (À propos/Santé/Habitudes/
      // Documents), jamais une fiche partielle/périmée → tout reste modifiable.
      if (!isCreate) _refreshFullPetSilently();
    } else if (!isCreate) {
      // Édition d'un animal dont les données ne sont pas passées en argument.
      loadPetData();
    }
    // En création (isCreate && petData == null) : on garde le formulaire vide
    // avec les valeurs par défaut (Dog / Up to Date).
  }

  @override
  void onClose() {
    petNameController.dispose();
    breedController.dispose();
    dateOfBirthController.dispose();
    weightController.dispose();
    heightController.dispose();
    passportNumberController.dispose();
    chipNumberController.dispose();
    medicationAllergiesController.dispose();
    bioController.dispose();
    colourController.dispose();
    enriched.dispose();
    super.onClose();
  }

  /// v527 — retour Jose (R3-7) : la base stocke la date de naissance en ISO
  /// (YYYY-MM-DD) mais l'utilisateur doit voir JJ/MM/AAAA. Conversion pour
  /// l'AFFICHAGE uniquement ; toute autre valeur reste telle quelle.
  String _dobForDisplay(String raw) {
    final t = raw.trim();
    final m = RegExp(r'^(\d{4})-(\d{2})-(\d{2})').firstMatch(t);
    if (m == null) return t;
    return '${m.group(3)}/${m.group(2)}/${m.group(1)}';
  }

  /// v527 — retour Jose (R3-7) : reconversion JJ/MM/AAAA → YYYY-MM-DD (format
  /// canonique déjà stocké en base) avant l'envoi du payload ; toute autre
  /// valeur part telle quelle (rétrocompat).
  String _dobForPayload(String raw) {
    final t = raw.trim();
    final m = RegExp(r'^(\d{2})/(\d{2})/(\d{4})$').firstMatch(t);
    if (m == null) return t;
    return '${m.group(3)}-${m.group(2)}-${m.group(1)}';
  }

  void _populateFormFromPetData(PetModel pet) {
    petNameController.text = pet.petName;
    breedController.text = pet.breed;
    // v527 — retour Jose (R3-7) : affichage local JJ/MM/AAAA.
    dateOfBirthController.text = _dobForDisplay(pet.dob);
    // 667 — livres et pouces à l'écran pour un compte américain ; le serveur
    // garde des kg et des cm (voir `Units657.petStore` à l'envoi).
    _storedWeight667 = pet.weight;
    _storedHeight667 = pet.height;
    weightController.text = Units657.petField(pet.weight, isWeight: true);
    heightController.text = Units657.petField(pet.height, isWeight: false);
    passportNumberController.text = pet.passportNumber;
    chipNumberController.text = pet.chipNumber;
    medicationAllergiesController.text = pet.medicationAllergies;
    bioController.text = pet.bio;
    colourController.text = pet.colour;

    selectedCategory.value =
        _mapCategoryToDropdown(pet.category) ?? pet.category;
    selectedVaccination.value =
        _mapVaccinationToDropdown(pet.vaccination) ?? pet.vaccination;

    currentAvatarUrl.value = pet.avatar.url;

    // Sprint 5 UI step 2 — enriched fields.
    // v471 — Daniel : « l'âge n'apparaît nulle part ». Le champ Âge n'était PAS
    // affiché dans le formulaire → jamais saisi → jamais enregistré (l'âge ne
    // pouvait venir QUE de la date de naissance, souvent vide). On charge un
    // nombre PROPRE (« 5y »/« 5 ans » → « 5 ») pour le champ Âge désormais visible.
    ageController.text = pet.age.replaceAll(RegExp(r'[^0-9]'), '');
    behaviorController.text = pet.behavior;
    regularVetNameController.text = pet.regularVet.name;
    regularVetPhoneController.text = pet.regularVet.phone;
    regularVetAddressController.text = pet.regularVet.address;
    emergencyVetNameController.text = pet.emergencyVet.name;
    emergencyVetPhoneController.text = pet.emergencyVet.phone;
    emergencyVetAddressController.text = pet.emergencyVet.address;
    emergencyAuthAccepted.value = pet.emergencyInterventionAuthorization;

    // v406 — champs enrichis.
    enriched.populateFrom(pet);
  }

  Future<void> loadPetData() async {
    isFetching.value = true;
    loadError.value = '';

    try {
      final pet = await _petRepository.getPetById(petId);
      _populateFormFromPetData(pet);
    } catch (e) {
      loadError.value =
          'snackbar_text_failed_to_load_pet_data_please_try_again'.tr;
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'snackbar_text_failed_to_load_pet_data_please_try_again'.tr,
      );
    } finally {
      isFetching.value = false;
    }
  }

  /// v445 — recharge la fiche COMPLÈTE sans spinner (les champs sont déjà
  /// affichés instantanément via [petData]) → met à jour TOUS les champs
  /// enrichis avec les vraies valeurs serveur, pour garantir que tout est
  /// visible et modifiable. Best-effort : garde l'affichage actuel si échec.
  Future<void> _refreshFullPetSilently() async {
    try {
      final pet = await _petRepository.getPetById(petId);
      _populateFormFromPetData(pet);
    } catch (e, st) {
      AppLog655.warn('LOAD_FAILED', screen: 'edit_pet_controller', error: e, stack: st);
      // On garde les données passées en argument si l'API échoue.
    }
  }

  Future<void> pickPetProfileImage() async {
    try {
      // v573 — Daniel : « ça charge doucement et mal quand on change de
      // photo ». Image allégée AVANT l'envoi (1280 px / q80) : l'avatar
      // s'affiche à 120 dp, au-delà c'est du réseau perdu. `uploadPetMedia`
      // envoie le fichier tel quel (multipart) — pas de 2e compression.
      final XFile? image = await _picker.pickImage(
        source: ImageSource.gallery,
        imageQuality: 80,
        maxWidth: 1280,
        maxHeight: 1280,
      );

      if (image != null) {
        final imageFile = File(image.path);

        if (await imageFile.exists()) {
          petProfileImage.value = imageFile;
        } else {
          CustomSnackbar.showError(
            title: 'snackbar_text_image_error'.tr,
            message:
                'snackbar_text_selected_image_file_is_not_accessible_please_try_again'
                    .tr,
          );
        }
      }
    } catch (error) {
      CustomSnackbar.showError(
        title: 'snackbar_text_image_error'.tr,
        message: 'profile_image_pick_failed'.tr,
      );
    }
  }

  /// Deletes the pet's avatar on the server, then reloads the profile.
  Future<void> deletePetAvatar() async {
    isUploadingImage.value = true;
    try {
      await _petRepository.deletePetMedia(
        petId: petId,
        mediaType: 'avatar',
      );
      petProfileImage.value = null;
      await loadPetData();
      CustomSnackbar.showSuccess(
        title: 'common_success'.tr,
        message: 'pet_photo_deleted'.tr,
      );
    } on ApiException catch (error) {
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: error.message,
      );
    } catch (_) {
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'pet_photo_delete_failed'.tr,
      );
    } finally {
      isUploadingImage.value = false;
    }
  }

  /// Removes a gallery photo for this pet.
  Future<void> deletePetGalleryPhoto(String publicId) async {
    if (publicId.isEmpty) return;
    isUploadingImage.value = true;
    try {
      await _petRepository.deletePetMedia(
        petId: petId,
        mediaType: 'photo',
        publicId: publicId,
      );
      await loadPetData();
      CustomSnackbar.showSuccess(
        title: 'common_success'.tr,
        message: 'pet_photo_deleted'.tr,
      );
    } on ApiException catch (error) {
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: error.message,
      );
    } catch (_) {
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'pet_photo_delete_failed'.tr,
      );
    } finally {
      isUploadingImage.value = false;
    }
  }

  Future<void> uploadPetImage(File imageFile) async {
    isUploadingImage.value = true;

    try {
      await _petRepository.uploadPetMedia(petId: petId, imageFile: imageFile);

      CustomSnackbar.showSuccess(
        title: 'common_success'.tr,
        message: 'snackbar_text_image_uploaded_successfully'.tr,
      );

      await loadPetData();
    } on ApiException catch (error) {
      CustomSnackbar.showError(
        title: 'profile_upload_failed'.tr,
        message: error.message,
      );
    } catch (error) {
      CustomSnackbar.showError(
        title: 'profile_upload_failed'.tr,
        message: 'common_error_generic'.tr,
      );
    } finally {
      isUploadingImage.value = false;
    }
  }

  void setCategory(String? value) {
    selectedCategory.value = value;
  }

  void setVaccination(String? value) {
    selectedVaccination.value = value;
  }

  Future<bool> validateAndUpdateProfile() async {
    if (!formKey.currentState!.validate()) {
      CustomSnackbar.showError(
        title: 'pet_validation_error'.tr,
        message: 'error_invalid_details_message'.tr,
      );
      return false;
    }

    // v23.1.168 — Daniel : "Altura .100 cm" — la string contenait un
    // point décimal en tête (typo / IME). On normalise pour stocker
    // une valeur propre dans Mongo.
    var heightText = heightController.text.trim().replaceAll(',', '.');
    if (heightText.startsWith('.')) heightText = '0$heightText';
    final heightCleaned = heightText.replaceAll(RegExp(r'[^\d.]'), '');
    // v425 — Daniel : "Mes animaux pas modifier". La hauteur était OBLIGATOIRE
    // à l'édition alors que la création (wizard) ne la collecte pas → modifier
    // un animal sans hauteur était IMPOSSIBLE (« hauteur requise »). Désormais
    // optionnelle : on valide seulement qu'elle soit > 0 SI renseignée.
    if (heightCleaned.isNotEmpty) {
      final h = double.tryParse(heightCleaned);
      if (h != null && h <= 0) {
        CustomSnackbar.showError(
          title: 'pet_validation_error'.tr,
          message: 'snackbar_text_height_must_be_greater_than_0'.tr,
        );
        return false;
      }
    }

    isLoading.value = true;

    try {
      final petData = <String, dynamic>{
        'petName': petNameController.text.trim(),
        'breed': breedController.text.trim(),
        // v527 — retour Jose (R3-7) : renvoi au format canonique YYYY-MM-DD.
        'dob': _dobForPayload(dateOfBirthController.text),
        'weight': Units657.petStore(weightController.text,
            stored: _storedWeight667, isWeight: true),
        'height': Units657.petStore(heightCleaned,
            stored: _storedHeight667, isWeight: false),
        'passportNumber': passportNumberController.text.trim(),
        'chipNumber': chipNumberController.text.trim(),
        'medicationAllergies': medicationAllergiesController.text.trim(),
        'category': selectedCategory.value?.toLowerCase(),
        // v448 — n'envoie PAS de `vaccination` (legacy) vide : le backend la
        // rejetait (« Vaccination details cannot be empty ») et bloquait toute
        // édition. Le statut vaccinal réel passe par enriched.vaccinationStatus.
        if ((selectedVaccination.value ?? '').trim().isNotEmpty)
          'vaccination': selectedVaccination.value!.toLowerCase(),
        'bio': bioController.text.trim(),
        'colour': colourController.text.trim(),
        // Sprint 5 UI step 2 — enriched fields.
        if (ageController.text.trim().isNotEmpty)
          'age': int.tryParse(ageController.text.trim()) ?? 0,
        'behavior': behaviorController.text.trim(),
        'vaccinations': vaccinationsList
            .where((v) => (v['name'] ?? '').trim().isNotEmpty)
            .map((v) => {
                  'name': v['name']!.trim(),
                  if ((v['date'] ?? '').isNotEmpty) 'date': v['date'],
                })
            .toList(),
        'regularVet': {
          'name': regularVetNameController.text.trim(),
          'phone': regularVetPhoneController.text.trim(),
          'address': regularVetAddressController.text.trim(),
        },
        'emergencyVet': {
          'name': emergencyVetNameController.text.trim(),
          'phone': emergencyVetPhoneController.text.trim(),
          'address': emergencyVetAddressController.text.trim(),
        },
        'emergencyInterventionAuthorization': emergencyAuthAccepted.value,
        'emergencyAuthorizationText':
            emergencyAuthAccepted.value ? emergencyLegalText : '',
        // v406 — champs enrichis (À propos / Santé / Habitudes).
        ...enriched.toPayload(),
      };

      if (isCreate) {
        // ── CRÉATION (POST) ──────────────────────────────────────────────
        final createResponse =
            await _petRepository.createPetProfile(petData: petData);

        // Extraction du petId nouvellement créé (fallbacks tolérants selon la
        // forme de la réponse backend).
        final newPetId = createResponse['pet']?['_id']?.toString() ??
            createResponse['pet']?['id']?.toString() ??
            createResponse['_id']?.toString() ??
            createResponse['id']?.toString() ??
            createResponse['data']?['pet']?['_id']?.toString() ??
            createResponse['data']?['pet']?['id']?.toString() ??
            createResponse['data']?['_id']?.toString() ??
            createResponse['data']?['id']?.toString();

        // Upload de l'avatar choisi à la création (best-effort, ne bloque pas).
        if (petProfileImage.value != null &&
            newPetId != null &&
            newPetId.isNotEmpty) {
          try {
            await _petRepository.uploadPetCreationMedia(
              petId: newPetId,
              avatar: petProfileImage.value,
            );
          } catch (_) {
            CustomSnackbar.showWarning(
              title: 'common_error'.tr,
              message:
                  'snackbar_text_pet_profile_created_but_media_upload_failed_you_can_add_medi'
                      .tr,
            );
          }
        }

        CustomSnackbar.showSuccess(
          title: 'common_success'.tr,
          message: 'snackbar_text_pet_profile_created_successfully'.tr,
        );
        return true;
      }

      // ── ÉDITION (PUT) ──────────────────────────────────────────────────
      await _petRepository.updatePet(petId: petId, petData: petData);

      if (petProfileImage.value != null) {
        // v573 — progression VISIBLE pendant l'envoi de la photo (l'avatar de
        // l'écran lit `isUploadingImage`) : avant, l'écran semblait figé entre
        // l'enregistrement et le retour à la fiche.
        isUploadingImage.value = true;
        final String previousAvatar = currentAvatarUrl.value;
        try {
          await _petRepository.uploadPetMediaWithQuery(
            petId: petId,
            imageFile: petProfileImage.value!,
          );
          // Cloudinary peut renvoyer EXACTEMENT la même URL : sans éviction,
          // la fiche animal réafficherait l'ANCIENNE photo depuis le cache.
          if (previousAvatar.isNotEmpty) {
            try {
              await CachedNetworkImage.evictFromCache(previousAvatar);
              PaintingBinding.instance.imageCache
                  .evict(CachedNetworkImageProvider(previousAvatar));
              PaintingBinding.instance.imageCache.clearLiveImages();
            } catch (_) {/* cache indisponible : on continue */}
          }
          await loadPetData();
          // La photo locale a été acceptée : on repasse sur l'URL serveur.
          petProfileImage.value = null;
        } catch (error) {
          if (error is ApiException) {
            CustomSnackbar.showWarning(
              title: 'common_error'.tr,
              message: 'Profile updated but image upload failed: @error'
                  .trParams({'error': error.message}),
            );
          } else {
            CustomSnackbar.showWarning(
              title: 'common_error'.tr,
              message:
                  'snackbar_text_profile_updated_but_image_upload_failed_please_try_again'
                      .tr,
            );
          }
        } finally {
          isUploadingImage.value = false;
        }
      }

      CustomSnackbar.showSuccess(
        title: 'common_success'.tr,
        message: 'snackbar_text_pet_profile_updated_successfully'.tr,
      );

      return true;
    } on ApiException catch (error) {
      // 656 — jamais le texte anglais du serveur : on nomme le champ refusé
      // quand le serveur le donne, sinon un message clair selon le statut.
      CustomSnackbar.showError(
        // 656 (PAM) — à la création, le titre ne parle pas de « mise à jour ».
        title: (isCreate ? 'pet656_create_failed' : 'pet_update_failed').tr,
        message: petSaveErrorMessage656(error),
      );
      return false;
    } catch (error) {
      CustomSnackbar.showError(
        // 656 (PAM) — à la création, le titre ne parle pas de « mise à jour ».
        title: (isCreate ? 'pet656_create_failed' : 'pet_update_failed').tr,
        message: errorKeyFor(error, fallbackKey: 'common_error_generic').tr,
      );
      return false;
    } finally {
      isLoading.value = false;
    }
  }

  /// 656 — message affiché quand le serveur refuse la fiche. Statique et sans
  /// état : testé tel quel.
  static String petSaveErrorMessage656(Object error) {
    final labels = petErrorFieldLabelKeys(error)
        .map((k) => k.tr.replaceAll(RegExp(r'[\s:*]+$'), ''))
        .where((l) => l.isNotEmpty)
        .toList();
    if (labels.length == 1) {
      return 'pet656_err_field'.tr.replaceAll('{field}', labels.first);
    }
    if (labels.length > 1) {
      return 'pet656_err_fields'.tr.replaceAll('{fields}', labels.join(', '));
    }
    return errorKeyFor(error, fallbackKey: 'fixes576_err_invalid').tr;
  }

  String? _mapCategoryToDropdown(String? apiValue) {
    if (apiValue == null) return null;
    final categories = ['Dog', 'Cat', 'Bird', 'Rabbit', 'Other'];
    if (categories.contains(apiValue)) return apiValue;
    for (final category in categories) {
      if (category.toLowerCase() == apiValue.toLowerCase()) {
        return category;
      }
    }
    return null;
  }

  String? _mapVaccinationToDropdown(String? apiValue) {
    if (apiValue == null) return null;
    final vaccinations = [
      'Up to Date',
      'Not Vaccinated',
      'Partially Vaccinated',
    ];
    if (vaccinations.contains(apiValue)) return apiValue;
    final lowerValue = apiValue.toLowerCase();
    if (lowerValue.contains('up to date') ||
        lowerValue.contains('updated') ||
        lowerValue.contains('current')) {
      return 'Up to Date';
    } else if (lowerValue.contains('not') ||
        lowerValue.contains('none') ||
        lowerValue.contains('unvaccinated')) {
      return 'Not Vaccinated';
    } else if (lowerValue.contains('partial') || lowerValue.contains('some')) {
      return 'Partially Vaccinated';
    }
    return null;
  }

  Future<void> handleUpdateProfileWithNavigation() async {
    final success = await validateAndUpdateProfile();

    if (success) {
      // v428 — écran unifié create+edit : on rafraîchit « Mes animaux » PUIS on
      // revient une seule fois avec result:true (les appelants — Mes animaux,
      // fiche animal — déclenchent un refresh sur ce résultat). Le précédent
      // double Get.back() faisait sauter un écran en trop en mode création.
      if (Get.isRegistered<MyPetsController>()) {
        try {
          await Get.find<MyPetsController>().refreshPets();
        } catch (_) {
          // Silently fail if controller not found.
        }
      }

      await Future.delayed(const Duration(milliseconds: 400));
      Get.back(result: true);
    }
  }
}
