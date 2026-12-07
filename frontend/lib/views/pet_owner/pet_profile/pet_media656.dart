// 656 (ZOE, 06/12/2026) — photos de l'animal : choix d'une image et
// suppression d'un média, communs à la galerie et à la fiche.
//
// Signalé par Daniel : une capture d'écran ajoutée par erreur à la galerie
// s'ouvrait en plein écran dans la visionneuse, sans aucun moyen de la
// supprimer de là — il fallait trouver la petite corbeille de l'écran
// « Galerie photos ». La suppression est maintenant la MÊME fonction partout
// (corbeille de la tuile, bouton « Supprimer » de la visionneuse), et elle
// VÉRIFIE que la photo a vraiment disparu avant d'annoncer un succès.
import 'dart:io';

import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/models/pet_model.dart';
import 'package:hopetsit/repositories/pet_repository.dart';
import 'package:hopetsit/services/app_log655.dart';
import 'package:hopetsit/services/perf657.dart';
import 'package:hopetsit/localization/v565/perf657_i18n.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/widgets/rounded_text_button.dart';
import 'package:image_picker/image_picker.dart';

/// Pilote du banc (mode debug) : prochaine image « choisie » sans le
/// sélecteur du système. Jamais utilisé par une version publiée.
File? debugNextImage656;

/// Choisit une image dans la photothèque, réduite à [maxSide] px / q80.
/// Rend `null` si l'utilisateur annule.
Future<File?> pickPetImage656({double maxSide = 1280}) async {
  final File? forced = debugNextImage656;
  if (forced != null) {
    debugNextImage656 = null;
    return forced;
  }
  final XFile? image = await ImagePicker().pickImage(
    source: ImageSource.gallery,
    imageQuality: 80,
    maxWidth: maxSide,
    maxHeight: maxSide,
  );
  return image == null ? null : File(image.path);
}

/// Limites d'une vidéo de galerie : 30 s demandées au sélecteur, 10 Mo
/// acceptés par le serveur (`petRoutes.js`). C'est l'ANCIENNE voie (le
/// fichier passe par notre serveur) : elle reste le repli de la 657.
const int kPetVideoMaxSec656 = 30;
const int kPetVideoMaxMb656 = 10;

/// 657 (raccord 1) — voie DIRECTE au stockage (CONTRAT_657 §2) : 60 s et
/// 60 Mo. Le sélecteur demande 60 s ; la limite réellement appliquée est
/// celle de la voie prise : directe → `limits` de `/sign` (60 Mo, 60 s) ;
/// repli → [kPetVideoMaxMb656] (10 Mo), refusé avant l'envoi.
/// `--dart-define=PERF657=off` : sélecteur et textes de la 656 (30 s).
const int kPetVideoMaxSec657 = 60;
const int kPetVideoMaxMb657 = 60;

/// Durée demandée au sélecteur : 60 s (657), 30 s sous PERF657=off.
int petVideoPickerMaxSec657() =>
    Perf657.on ? kPetVideoMaxSec657 : kPetVideoMaxSec656;

/// Message « vidéo trop lourde » si [file] dépasse la limite de l'ANCIENNE
/// voie (10 Mo), sinon `null`. Dit avant l'envoi : le serveur répondait en
/// anglais « This photo is too large » après avoir reçu tout le fichier.
///
/// 657 (raccord 1) : le sélecteur laisse passer 60 s, la phrase ne cite donc
/// plus « environ 30 secondes » — seulement la vraie limite de cette voie,
/// 10 Mo. Sous PERF657=off : texte de la 656, inchangé.
String? petVideoTooBigMessage656(File file, {String? lang}) {
  int bytes = 0;
  try {
    bytes = file.lengthSync();
  } catch (_) {
    return null;
  }
  if (bytes <= kPetVideoMaxMb656 * 1024 * 1024) return null;
  if (Perf657.on) {
    return perf657Text('petvid657_too_big', lang: lang)
        .replaceAll('{mb}', '$kPetVideoMaxMb656');
  }
  return 'petvid656_too_big'
      .tr
      .replaceAll('{mb}', '$kPetVideoMaxMb656')
      .replaceAll('{n}', '$kPetVideoMaxSec656');
}

/// Choisit une vidéo dans la photothèque (60 s au plus en 657, 30 s sous
/// PERF657=off) ; `null` si annulé. Android ne borne la durée qu'à la
/// caméra : l'envoi direct contrôle aussi la durée avant d'envoyer.
Future<File?> pickPetVideo656() async {
  final File? forced = debugNextImage656;
  if (forced != null) {
    debugNextImage656 = null;
    return forced;
  }
  final XFile? video = await ImagePicker().pickVideo(
    source: ImageSource.gallery,
    maxDuration: Duration(seconds: petVideoPickerMaxSec657()),
  );
  return video == null ? null : File(video.path);
}

/// Identifiant Cloudinary de la photo (ou vidéo) [url] de [pet] ; vide si
/// l'entrée n'en a pas (anciennes photos).
String petMediaPublicId656(
  PetModel pet,
  String url, {
  String mediaType = 'photo',
}) {
  final List<dynamic> list = mediaType == 'video' ? pet.videos : pet.photos;
  for (final dynamic m in list) {
    if (m is Map && (m['url'] ?? '').toString() == url) {
      return (m['publicId'] ?? '').toString();
    }
  }
  return '';
}

bool _stillThere656(PetModel pet, String url, String mediaType) {
  final List<dynamic> list = mediaType == 'video' ? pet.videos : pet.photos;
  return list.any(
    (dynamic m) => m is Map && (m['url'] ?? '').toString() == url,
  );
}

/// Dialogue « Supprimer cette photo ? » (patron `custom_confirmation_dialog`).
Future<bool> confirmPetMediaDelete656(BuildContext context) async {
  final bool dark = Theme.of(context).brightness == Brightness.dark;
  final bool? ok = await showDialog<bool>(
    context: context,
    barrierColor: Colors.black.withValues(alpha: dark ? 0.62 : 0.38),
    builder: (BuildContext ctx) => Dialog(
      backgroundColor: AppColors.card(ctx),
      insetPadding: EdgeInsets.symmetric(horizontal: 28.w, vertical: 24.h),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(22.r)),
      child: Padding(
        padding: EdgeInsets.fromLTRB(20.w, 24.h, 20.w, 18.h),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            Container(
              width: 56.w,
              height: 56.w,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: AppColors.errorColor.withValues(
                  alpha: dark ? 0.22 : 0.12,
                ),
                shape: BoxShape.circle,
              ),
              child: Icon(
                Icons.delete_outline_rounded,
                size: 28.sp,
                color: AppColors.accentOn(ctx, AppColors.errorColor),
              ),
            ),
            SizedBox(height: 14.h),
            PoppinsText(
              text: 'pet_photo_delete_title'.tr,
              fontSize: 17.sp,
              fontWeight: FontWeight.w800,
              color: AppColors.textPrimary(ctx),
              textAlign: TextAlign.center,
              maxLines: 2,
            ),
            SizedBox(height: 8.h),
            InterText(
              text: 'pet_photo_delete_confirm'.tr,
              fontSize: 13.5.sp,
              height: 1.45,
              color: AppColors.textSecondary(ctx),
              textAlign: TextAlign.center,
              maxLines: 4,
            ),
            SizedBox(height: 20.h),
            CustomButton(
              key: const ValueKey<String>('pet_media_delete_confirm'),
              height: 48.h,
              radius: 14.r,
              title: 'post_action_delete'.tr,
              fontSize: 15.sp,
              bgColor: AppColors.errorColor,
              textColor: Colors.white,
              onTap: () => Navigator.of(ctx).pop(true),
            ),
            SizedBox(height: 10.h),
            CustomButton(
              key: const ValueKey<String>('pet_media_delete_cancel'),
              height: 48.h,
              radius: 14.r,
              title: 'common_cancel'.tr,
              fontSize: 15.sp,
              fontWeight: FontWeight.w600,
              bgColor: dark ? const Color(0xFF342420) : const Color(0xFFF6F1EF),
              textColor: AppColors.textPrimary(ctx),
              onTap: () => Navigator.of(ctx).pop(false),
            ),
          ],
        ),
      ),
    ),
  );
  return ok == true;
}

/// Supprime le média [url] de [pet] puis relit la fiche.
///
/// Rend la fiche fraîche si le média a VRAIMENT disparu, sinon `null` (et un
/// bandeau d'erreur) : le serveur a déjà répondu « supprimé » alors que la
/// photo restait (panne du service d'images, photo sans identifiant).
Future<PetModel?> performPetMediaDelete656({
  required PetModel pet,
  required String url,
  String mediaType = 'photo',
  String? publicId,
}) async {
  final PetRepository repo = Get.find<PetRepository>();
  final String id =
      publicId ?? petMediaPublicId656(pet, url, mediaType: mediaType);
  try {
    await repo.deletePetMedia(
      petId: pet.id,
      mediaType: mediaType,
      publicId: id,
      url: url,
    );
    final PetModel fresh = await repo.getPetById(pet.id);
    if (_stillThere656(fresh, url, mediaType)) {
      AppLog655.warn('PET_MEDIA_DELETE_KEPT', screen: 'pet_media656');
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'pet_photo_delete_failed'.tr,
      );
      return null;
    }
    // La vignette supprimée ne doit pas réapparaître depuis le cache.
    try {
      await CachedNetworkImage.evictFromCache(url);
    } catch (_) {
      /* cache indisponible */
    }
    CustomSnackbar.showSuccess(
      title: 'common_success'.tr,
      message: 'pet_photo_deleted'.tr,
    );
    return fresh;
  } on ApiException catch (e) {
    CustomSnackbar.showError(title: 'common_error'.tr, message: e.message);
  } catch (e, st) {
    AppLog655.warn(
      'PET_MEDIA_DELETE_FAILED',
      screen: 'pet_media656',
      error: e,
      stack: st,
    );
    CustomSnackbar.showError(
      title: 'common_error'.tr,
      message: 'pet_photo_delete_failed'.tr,
    );
  }
  return null;
}
