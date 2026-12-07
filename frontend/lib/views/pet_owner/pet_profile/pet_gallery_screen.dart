import 'dart:io';

import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/models/pet_model.dart';
import 'package:hopetsit/repositories/pet_repository.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/pet_species_color.dart';
import 'package:hopetsit/views/pet_owner/pet_profile/pet_media656.dart';
import 'package:hopetsit/views/pet_owner/pet_profile/pet_video_ready657.dart';
import 'package:hopetsit/views/profile/widgets/profile_ui_kit.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/widgets/fit_text657.dart';
import 'package:hopetsit/widgets/paw_pattern_background.dart';
import 'package:hopetsit/widgets/photo_viewer_screen.dart';
import 'package:hopetsit/widgets/rounded_text_button.dart';
import 'package:hopetsit/services/app_log655.dart';
import 'package:hopetsit/services/perf657.dart';
import 'package:hopetsit/services/pet_video_upload657.dart';
import 'package:hopetsit/localization/v565/perf657_i18n.dart';
import 'package:url_launcher/url_launcher.dart';

/// v428 — écran Galerie dédié de la fiche animal. Grille de photos (+ vidéos),
/// ajout d'une photo / d'une vidéo, suppression d'un média, et « Définir comme
/// principale » (remplace l'avatar en téléversant une nouvelle image — le
/// backend n'expose pas de promotion d'une URL existante en avatar).
///
/// v573 — mise au design des builds 567-571 (logique inchangée) : cartes coins
/// 20 avec icône dans un rond teinté, fond à pattes, boutons du kit en barre
/// collante, dialogue de suppression moderne, visionneuse plein écran commune
/// (`PhotoViewerScreen` : zoom, compteur, glissement entre photos) et images
/// plus légères (choix 1280 px / q80, vignettes décodées à leur taille réelle).
class PetGalleryScreen extends StatefulWidget {
  final PetModel pet;
  final Color? accent;

  const PetGalleryScreen({super.key, required this.pet, this.accent});

  @override
  State<PetGalleryScreen> createState() => _PetGalleryScreenState();
}

class _PetGalleryScreenState extends State<PetGalleryScreen> {
  late PetModel _pet;
  final PetRepository _repo = Get.find<PetRepository>();
  bool _busy = false;

  Color get _accent => widget.accent ?? petSpeciesColor(widget.pet.category);

  bool _dark(BuildContext context) =>
      Theme.of(context).brightness == Brightness.dark;

  /// 657 (raccord 9) — vidéos lourdes « en préparation » (423 → 200).
  late final PetVideoWatch657 _videoWatch657;
  bool _opening657 = false;

  @override
  void initState() {
    super.initState();
    _pet = widget.pet;
    _videoWatch657 = PetVideoWatch657(
      urls: () => _videos.map((_MediaItem m) => m.url),
      isVisible: () =>
          mounted &&
          (ModalRoute.of(context)?.isCurrent ?? true) &&
          Perf657.inForeground,
      onChanged: () {
        if (mounted) setState(() {});
      },
    );
    // Arrivée sur l'écran : les vidéos de la voie directe sont vérifiées
    // (sans effet sous PERF657=off).
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _videoWatch657.arrive();
    });
  }

  @override
  void dispose() {
    _videoWatch657.dispose();
    super.dispose();
  }

  // ── media list helpers ────────────────────────────────────────────────────
  List<_MediaItem> get _photos {
    final List<_MediaItem> out = <_MediaItem>[];
    for (final dynamic p in _pet.photos) {
      if (p is Map && (p['url'] ?? '').toString().isNotEmpty) {
        out.add(_MediaItem(
          url: p['url'].toString(),
          publicId: (p['publicId'] ?? '').toString(),
        ));
      }
    }
    return out;
  }

  List<_MediaItem> get _videos {
    final List<_MediaItem> out = <_MediaItem>[];
    for (final dynamic v in _pet.videos) {
      if (v is Map && (v['url'] ?? '').toString().isNotEmpty) {
        out.add(_MediaItem(
          url: v['url'].toString(),
          publicId: (v['publicId'] ?? '').toString(),
        ));
      }
    }
    return out;
  }

  // ── actions ───────────────────────────────────────────────────────────────
  Future<void> _reload() async {
    try {
      final PetModel fresh = await _repo.getPetById(_pet.id);
      if (mounted) setState(() => _pet = fresh);
    } catch (e, st) {
      AppLog655.warn('LOAD_FAILED', screen: 'pet_gallery_screen', error: e, stack: st);
      // best-effort reload
    }
  }

  /// Sélecteur commun : 1280 px / q80 (v573 — avant 1600/q85, pour rien).
  Future<File?> _pickImage() => pickPetImage656(maxSide: 1280);

  Future<void> _addPhoto() async {
    if (_busy) return;
    // v440 — limite : 20 photos max.
    if (_photos.length >= 20) {
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'pet_gallery_limit_photos'.tr,
      );
      return;
    }
    try {
      final File? image = await _pickImage();
      if (image == null) return;
      setState(() => _busy = true);
      await _repo.uploadPetCreationMedia(
        petId: _pet.id,
        photos: <File>[image],
      );
      await _reload();
      CustomSnackbar.showSuccess(
        title: 'common_success'.tr,
        message: 'snackbar_text_image_uploaded_successfully'.tr,
      );
    } on ApiException catch (e) {
      CustomSnackbar.showError(title: 'profile_upload_failed'.tr, message: e.message);
    } catch (_) {
      CustomSnackbar.showError(
        title: 'profile_upload_failed'.tr,
        message: 'common_error_generic'.tr,
      );
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _addVideo() async {
    if (_busy) return;
    // v440 — limite : 5 vidéos max.
    if (_videos.length >= 5) {
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'pet_gallery_limit_videos'.tr,
      );
      return;
    }
    try {
      final File? video = await pickPetVideo656();
      if (video == null) return;
      // 657 — envoi direct au stockage (progression, annulation, limite
      // donnée par le serveur). Faux = le serveur ne connaît pas encore cette
      // voie : on continue par l'ancienne, ci-dessous, telle quelle.
      // `--dart-define=PERF657=off` : toujours l'ancienne voie.
      if (Perf657.on && await _addVideoDirect657(video)) return;
      if (!mounted) return;
      final String? tooBig = petVideoTooBigMessage656(video);
      if (tooBig != null) {
        CustomSnackbar.showError(
          title: 'profile_upload_failed'.tr,
          message: tooBig,
        );
        return;
      }
      setState(() => _busy = true);
      await _repo.uploadPetCreationMedia(
        petId: _pet.id,
        videos: <File>[video],
      );
      await _reload();
      CustomSnackbar.showSuccess(
        title: 'common_success'.tr,
        message: 'snackbar_text_image_uploaded_successfully'.tr,
      );
    } on ApiException catch (e) {
      CustomSnackbar.showError(title: 'profile_upload_failed'.tr, message: e.message);
    } catch (_) {
      CustomSnackbar.showError(
        title: 'profile_upload_failed'.tr,
        message: 'common_error_generic'.tr,
      );
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  /// « Définir comme principale » : téléverse une NOUVELLE image comme avatar
  /// (le backend ne promeut pas une URL de galerie existante).
  // ── 657 — envoi direct d'une vidéo ──────────────────────────────────────
  /// Progression de l'envoi en cours (0 → 1), null hors envoi direct.
  double? _videoProgress657;
  PetVideoCancel657? _videoCancel657;

  /// Vrai = traité ici (réussi, annulé ou erreur déjà dite) ; faux = le
  /// serveur ne connaît pas l'envoi direct, l'appelant prend l'ancienne voie.
  Future<bool> _addVideoDirect657(File video) async {
    final PetVideoCancel657 cancel = PetVideoCancel657();
    setState(() {
      _busy = true;
      _videoProgress657 = 0;
      _videoCancel657 = cancel;
    });
    try {
      final PetVideoUpload657 up =
          (debugPetVideoUploader657 ?? PetVideoUpload657.new)(_repo);
      int lastPct = -1;
      final Map<String, dynamic> res = await up.send(
        petId: _pet.id,
        file: video,
        cancel: cancel,
        onProgress: (double p) {
          final int pct = (p * 100).floor();
          if (!mounted || pct == lastPct) return;
          lastPct = pct;
          setState(() => _videoProgress657 = p);
        },
      );
      // Raccord 9 — vidéo lourde : sa version de lecture est encore en
      // fabrication (423 quelques minutes) → tuile « en préparation ».
      final Set<String> preparing = petVideoProcessingUrls657(res);
      for (final String u in preparing) {
        PetVideoReadyStore657.markPreparing(u);
      }
      await _reload();
      if (preparing.isNotEmpty) _videoWatch657.arrive(probeNow: false);
      CustomSnackbar.showSuccess(
        title: 'common_success'.tr,
        message: 'snackbar_text_image_uploaded_successfully'.tr,
      );
      return true;
    } on PetVideoLegacy657 {
      return false;
    } on PetVideoException657 catch (e) {
      if (e.kind == PetVideoFail657.cancelled) {
        CustomSnackbar.showInfo(
          title: 'cs_kind_video'.tr,
          message: perf657Text('petvid657_cancelled'),
        );
      } else {
        AppLog655.warn('UPLOAD_FAILED',
            screen: 'pet_gallery_screen', message: 'vidéo : ${e.kind.name}');
        CustomSnackbar.showError(
          title: 'profile_upload_failed'.tr,
          message: petVideoMessage657(e),
        );
      }
      return true;
    } on ApiException catch (e) {
      CustomSnackbar.showError(
          title: 'profile_upload_failed'.tr, message: e.message);
      return true;
    } catch (e, st) {
      AppLog655.error('UPLOAD_FAILED',
          screen: 'pet_gallery_screen', error: e, stack: st);
      CustomSnackbar.showError(
        title: 'profile_upload_failed'.tr,
        message: perf657Text('petvid657_failed'),
      );
      return true;
    } finally {
      if (mounted) {
        setState(() {
          _busy = false;
          _videoProgress657 = null;
          _videoCancel657 = null;
        });
      }
    }
  }

  Future<void> _setMainPhoto() async {
    if (_busy) return;
    try {
      final File? image = await _pickImage();
      if (image == null) return;
      setState(() => _busy = true);
      final String previousUrl = _pet.avatar.url;
      await _repo.uploadPetMedia(petId: _pet.id, imageFile: image);
      await _reload();
      // v573 — même URL Cloudinary ⇒ l'ancienne image resterait en cache.
      final String newUrl = _pet.avatar.url;
      if (newUrl.isNotEmpty && newUrl == previousUrl) {
        try {
          await CachedNetworkImage.evictFromCache(newUrl);
          PaintingBinding.instance.imageCache
              .evict(CachedNetworkImageProvider(newUrl));
          PaintingBinding.instance.imageCache.clearLiveImages();
        } catch (_) {/* cache indisponible */}
      }
      CustomSnackbar.showSuccess(
        title: 'common_success'.tr,
        message: 'snackbar_text_image_uploaded_successfully'.tr,
      );
    } on ApiException catch (e) {
      CustomSnackbar.showError(title: 'profile_upload_failed'.tr, message: e.message);
    } catch (_) {
      CustomSnackbar.showError(
        title: 'profile_upload_failed'.tr,
        message: 'common_error_generic'.tr,
      );
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  /// 657 (raccord 9) — tap sur une vidéo : jamais le lecteur sur une adresse
  /// qui répond 423 ; la tuile dit alors « Vidéo en préparation… » (aucun
  /// bandeau : ce n'est pas une erreur) et les réessais repartent.
  Future<void> _openVideo(String url) async {
    if (_opening657) return;
    _opening657 = true;
    try {
      if (!await _videoWatch657.canOpen(url)) return;
      if (!mounted) return;
      await _playVideo(url);
    } finally {
      _opening657 = false;
    }
  }

  Future<void> _playVideo(String url) async {
    final Uri? uri = Uri.tryParse(url);
    bool ok = false;
    if (uri != null) {
      try {
        ok = await launchUrl(uri, mode: LaunchMode.externalApplication);
      } catch (_) {
        ok = false;
      }
    }
    if (!ok) {
      CustomSnackbar.showWarning(
        title: 'cs_kind_video'.tr,
        message: 'cs_video_cannot_open'.tr,
      );
    }
  }

  /// 656 — même suppression pour la corbeille de la tuile et le bouton
  /// « Supprimer » de la visionneuse ; rend `true` si le média a disparu.
  /// (Avant : une photo sans identifiant ne se supprimait pas, sans un mot,
  /// et un « succès » s'affichait même quand la photo restait.)
  Future<bool> _deleteMedia(_MediaItem item, String mediaType,
      {BuildContext? dialogContext}) async {
    if (_busy) return false;
    final bool confirmed =
        await confirmPetMediaDelete656(dialogContext ?? context);
    if (!confirmed) return false;
    if (mounted) setState(() => _busy = true);
    try {
      final PetModel? fresh = await performPetMediaDelete656(
        pet: _pet,
        url: item.url,
        mediaType: mediaType,
        publicId: item.publicId,
      );
      if (fresh == null) {
        await _reload();
        return false;
      }
      if (mounted) setState(() => _pet = fresh);
      return true;
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  // ── build ─────────────────────────────────────────────────────────────────
  @override
  Widget build(BuildContext context) {
    final List<_MediaItem> photos = _photos;
    final List<_MediaItem> videos = _videos;
    final Color onAccent = AppColors.accentOn(context, _accent);

    return ProfileSubPageScaffold(
      title: 'pet_gallery_title'.tr,
      accent: _accent,
      scroll: false,
      padding: EdgeInsets.zero,
      // Barre d'actions collante (le kit ajoute déjà le dégagement bas).
      bottom: Row(
        children: <Widget>[
          Expanded(
            child: CustomButton(
              key: const ValueKey<String>('pet_add_photo'),
              height: 48.h,
              radius: 16.r,
              bgColor: _accent,
              onTap: _busy ? null : _addPhoto,
              child: _buttonLabel(context, Icons.add_photo_alternate_rounded,
                  'pet_add_photo'.tr, Colors.white),
            ),
          ),
          SizedBox(width: 10.w),
          Expanded(
            child: CustomButton(
              key: const ValueKey<String>('pet_add_video'),
              height: 48.h,
              radius: 16.r,
              bgColor: AppColors.card(context),
              borderColor: _accent,
              textColor: onAccent,
              onTap: _busy ? null : _addVideo,
              child: _buttonLabel(
                  context, Icons.videocam_rounded, 'pet_add_video'.tr, onAccent),
            ),
          ),
        ],
      ),
      body: PawPatternBackground(
        color: _accent,
        child: Stack(
          children: <Widget>[
            ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: EdgeInsets.fromLTRB(16.w, 10.h, 16.w, 16.h),
              children: <Widget>[
                // Photo principale (avatar).
                _card(
                  context,
                  icon: Icons.star_rounded,
                  title: 'pet_set_as_main'.tr,
                  children: <Widget>[
                    CustomButton(
                      key: const ValueKey<String>('pet_set_as_main'),
                      height: 46.h,
                      radius: 14.r,
                      bgColor: AppColors.card(context),
                      borderColor: _accent,
                      textColor: onAccent,
                      onTap: _busy ? null : _setMainPhoto,
                      child: _buttonLabel(context, Icons.photo_camera_rounded,
                          'pet_change_photo'.tr, onAccent),
                    ),
                  ],
                ),

                // Photos.
                if (photos.isEmpty)
                  ProfileEmptyState(
                    icon: Icons.photo_library_outlined,
                    title: 'pet_gallery_empty'.tr,
                    accent: _accent,
                  )
                else
                  _card(
                    context,
                    icon: Icons.photo_library_rounded,
                    title: 'pet_gallery_title'.tr,
                    children: <Widget>[
                      _grid(context, photos, mediaType: 'photo'),
                    ],
                  ),

                // Vidéos.
                if (videos.isNotEmpty)
                  _card(
                    context,
                    icon: Icons.videocam_rounded,
                    title: 'pet_videos_title'.tr,
                    children: <Widget>[
                      _grid(context, videos, mediaType: 'video', isVideo: true),
                    ],
                  ),
              ],
            ),
            if (_busy)
              Positioned.fill(
                child: ColoredBox(
                  color: Colors.black.withValues(alpha: 0.28),
                  child: Center(
                    child: Container(
                      padding: EdgeInsets.symmetric(
                          horizontal: 18.w, vertical: 14.h),
                      decoration: BoxDecoration(
                        color: AppColors.card(context),
                        borderRadius: BorderRadius.circular(18.r),
                      ),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: <Widget>[
                          Row(
                            mainAxisSize: MainAxisSize.min,
                            children: <Widget>[
                              SizedBox(
                                width: 20.w,
                                height: 20.w,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2.4,
                                  // 657 — envoi direct : cercle qui se
                                  // remplit ; tout parti = attente du rangement.
                                  value: (_videoProgress657 == null ||
                                          _videoProgress657! <= 0 ||
                                          _videoProgress657! >= 1)
                                      ? null
                                      : _videoProgress657,
                                  valueColor:
                                      AlwaysStoppedAnimation<Color>(_accent),
                                ),
                              ),
                              SizedBox(width: 12.w),
                              Flexible(
                                child: InterText(
                                  text: petVideoBusyText657(_videoProgress657) ??
                                      'pawspot_photo_uploading'.tr,
                                  fontSize: 13.sp,
                                  fontWeight: FontWeight.w600,
                                  color: AppColors.textPrimary(context),
                                  maxLines: 2,
                                ),
                              ),
                            ],
                          ),
                          if (_videoCancel657 != null &&
                              (_videoProgress657 ?? 0) < 1)
                            Padding(
                              padding: EdgeInsets.only(top: 8.h),
                              child: InkWell(
                                key: const ValueKey<String>(
                                    'pet_video_cancel657'),
                                borderRadius: BorderRadius.circular(12.r),
                                onTap: () => _videoCancel657?.cancel(),
                                child: Padding(
                                  // Zone tactile ≥ 44 px de haut.
                                  padding: EdgeInsets.symmetric(
                                      horizontal: 16.w, vertical: 13.h),
                                  child: InterText(
                                    text: perf657Text('petvid657_cancel'),
                                    fontSize: 13.sp,
                                    fontWeight: FontWeight.w700,
                                    color: _accent,
                                    maxLines: 2,
                                  ),
                                ),
                              ),
                            ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }

  Widget _buttonLabel(
          BuildContext context, IconData icon, String label, Color color) =>
      Padding(
        padding: EdgeInsets.symmetric(horizontal: 8.w),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            Icon(icon, size: 17.sp, color: color),
            SizedBox(width: 7.w),
            Flexible(
              child: FittedBox(
                fit: BoxFit.scaleDown,
                child: InterText(
                  text: label,
                  fontSize: 13.5.sp,
                  fontWeight: FontWeight.w700,
                  color: color,
                  maxLines: 1,
                ),
              ),
            ),
          ],
        ),
      );

  Widget _grid(BuildContext context, List<_MediaItem> items,
      {required String mediaType, bool isVideo = false}) {
    final MediaQueryData mq = MediaQuery.of(context);
    final int decode =
        (mq.size.width * 0.34 * mq.devicePixelRatio).round().clamp(120, 1200);
    // Liste des URL photo pour la visionneuse (glissement entre les photos).
    final List<String> urls =
        items.map((_MediaItem m) => m.url).toList(growable: false);

    return GridView.builder(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
        crossAxisCount: 3,
        mainAxisSpacing: 8.w,
        crossAxisSpacing: 8.w,
      ),
      itemCount: items.length,
      itemBuilder: (BuildContext context, int i) {
        final _MediaItem item = items[i];
        final bool preparing = isVideo && _videoWatch657.preparing(item.url);
        return Stack(
          fit: StackFit.expand,
          children: <Widget>[
            GestureDetector(
              key: isVideo
                  ? ValueKey<String>(preparing
                      ? 'pet_video_preparing_$i'
                      : 'pet_video_open_$i')
                  : null,
              onTap: isVideo
                  // 656 — la tuile vidéo ne faisait rien : lecture dans le
                  // lecteur du téléphone, comme les vidéos du chat.
                  // 657 — jamais sur une adresse en préparation (423).
                  ? () => _openVideo(item.url)
                  : () => openPhotoViewer(
                        urls,
                        initialIndex: i,
                        // 656 — supprimer aussi depuis la photo en grand.
                        onDelete: (BuildContext ctx, String url) {
                          final _MediaItem target = items.firstWhere(
                            (_MediaItem m) => m.url == url,
                            orElse: () => item,
                          );
                          return _deleteMedia(target, mediaType,
                              dialogContext: ctx);
                        },
                      ),
              child: ClipRRect(
                borderRadius: BorderRadius.circular(14.r),
                child: isVideo
                    ? (preparing
                        ? _preparingTile657(context)
                        : ColoredBox(
                            color: AppColors.backgroundDark,
                            child: Center(
                              child: Icon(Icons.play_circle_fill_rounded,
                                  color: Colors.white, size: 34.sp),
                            ),
                          ))
                    : CachedNetworkImage(
                        imageUrl: item.url,
                        fit: BoxFit.cover,
                        memCacheWidth: decode,
                        fadeInDuration: const Duration(milliseconds: 120),
                        placeholder: (_, __) => ColoredBox(
                          color: AppColors.mediaPlaceholder(
                              context, AppColors.lightGreyColor),
                        ),
                        errorWidget: (_, __, ___) => ColoredBox(
                          color: AppColors.mediaPlaceholder(
                              context, AppColors.lightGreyColor),
                          child: Icon(Icons.broken_image_rounded,
                              color: AppColors.textTertiary(context)),
                        ),
                      ),
              ),
            ),
            // Bouton supprimer.
            // 656 — zone tactile 44 dp (avant : ~25 dp, on ouvrait la photo
            // en grand en voulant la supprimer), corbeille sur fond rouge.
            Positioned(
              top: 0,
              right: 0,
              child: Semantics(
                button: true,
                label: 'post_action_delete'.tr,
                child: GestureDetector(
                  key: ValueKey<String>('pet_media_delete_${mediaType}_$i'),
                  behavior: HitTestBehavior.opaque,
                  onTap: _busy ? null : () => _deleteMedia(item, mediaType),
                  child: SizedBox(
                    width: 44,
                    height: 44,
                    child: Align(
                      alignment: Alignment.topRight,
                      child: Container(
                        margin: const EdgeInsets.only(top: 5, right: 5),
                        width: 30,
                        height: 30,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          color: AppColors.errorColor,
                          shape: BoxShape.circle,
                          border: Border.all(color: Colors.white, width: 1.5),
                        ),
                        child: const Icon(Icons.delete_outline_rounded,
                            color: Colors.white, size: 17),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ],
        );
      },
    );
  }

  /// 657 (raccord 9) — tuile d'une vidéo dont la version de lecture est en
  /// fabrication : sablier fixe (aucune animation en boucle) et texte
  /// « Vidéo en préparation… », jamais coupé (réduit, puis sur 2-3 lignes).
  Widget _preparingTile657(BuildContext context) {
    return Semantics(
      label: 'rac657v_preparing'.tr,
      hint: 'rac657v_preparing_hint'.tr,
      child: ColoredBox(
        color: AppColors.backgroundDark,
        child: Padding(
          padding: EdgeInsets.symmetric(horizontal: 6.w, vertical: 8.h),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: <Widget>[
              Icon(Icons.hourglass_top_rounded,
                  color: Colors.white.withValues(alpha: 0.85), size: 22.sp),
              SizedBox(height: 5.h),
              Flexible(
                child: ExcludeSemantics(
                  child: FitText657(
                    'rac657v_preparing'.tr,
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      color: Colors.white,
                      fontSize: 10.5.sp,
                      fontWeight: FontWeight.w600,
                      height: 1.2,
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  /// Carte de section : coins 20, bord fin, icône dans un rond teinté.
  Widget _card(BuildContext context,
      {required IconData icon,
      required String title,
      required List<Widget> children}) {
    return Container(
      margin: EdgeInsets.only(bottom: 12.h),
      padding: EdgeInsets.fromLTRB(14.w, 12.h, 14.w, 14.h),
      decoration: BoxDecoration(
        color: AppColors.card(context),
        borderRadius: BorderRadius.circular(20.r),
        border: Border.all(color: AppColors.divider(context), width: 1),
        boxShadow: AppColors.cardShadow(context),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Row(
            children: <Widget>[
              Container(
                width: 32.w,
                height: 32.w,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color:
                      _accent.withValues(alpha: _dark(context) ? 0.24 : 0.12),
                  shape: BoxShape.circle,
                ),
                child: Icon(icon,
                    size: 17.sp, color: AppColors.accentOn(context, _accent)),
              ),
              SizedBox(width: 10.w),
              Expanded(
                child: PoppinsText(
                  text: title,
                  fontSize: 14.sp,
                  fontWeight: FontWeight.w700,
                  color: AppColors.textPrimary(context),
                  maxLines: 2,
                ),
              ),
            ],
          ),
          SizedBox(height: 10.h),
          ...children,
        ],
      ),
    );
  }
}

class _MediaItem {
  final String url;
  final String publicId;
  const _MediaItem({required this.url, required this.publicId});
}

/// 657 — tests : fabrique de l'envoi direct (null = le vrai).
@visibleForTesting
PetVideoUpload657 Function(PetRepository repo)? debugPetVideoUploader657;

/// 657 — texte du voile pendant un envoi direct : « Envoi de la vidéo… 42 % »
/// puis « Presque fini… » ; null hors envoi direct. Pure (langue en option).
String? petVideoBusyText657(double? progress, {String? lang}) {
  if (progress == null) return null;
  if (progress >= 1) return perf657Text('petvid657_finishing', lang: lang);
  final int pct = (progress * 100).floor().clamp(0, 99);
  return perf657Text('petvid657_sending', lang: lang).replaceAll('{p}', '$pct');
}

/// 657 — message d'erreur d'un envoi direct, dans la langue de l'app. Pure.
String petVideoMessage657(PetVideoException657 e, {String? lang}) {
  switch (e.kind) {
    case PetVideoFail657.cancelled:
      return perf657Text('petvid657_cancelled', lang: lang);
    case PetVideoFail657.tooBig:
      final int? mb = e.maxMb;
      if (mb == null || mb <= 0) return perf657Text('petvid657_failed', lang: lang);
      return perf657Text('petvid657_too_big', lang: lang).replaceAll('{mb}', '$mb');
    case PetVideoFail657.tooLong:
      final int? n = e.maxSec;
      if (n == null || n <= 0) return perf657Text('petvid657_failed', lang: lang);
      return perf657Text('petvid657_too_long', lang: lang).replaceAll('{n}', '$n');
    case PetVideoFail657.stalled:
      return perf657Text('petvid657_stalled', lang: lang);
    case PetVideoFail657.format:
      return perf657Text('petvid657_format', lang: lang);
    case PetVideoFail657.limit:
      return 'pet_gallery_limit_videos'.tr; // texte existant (5 vidéos)
    case PetVideoFail657.failed:
      return perf657Text('petvid657_failed', lang: lang);
  }
}
