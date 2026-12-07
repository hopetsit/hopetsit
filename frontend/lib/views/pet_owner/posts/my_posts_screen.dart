import 'package:hopetsit/views/profile/edit_pet_screen.dart';
import 'package:hopetsit/views/pet_owner/pet_profile/open_pet_gallery655.dart';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:flutter/services.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/controllers/posts_controller.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/repositories/post_repository.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/logger.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/utils/from_rate620.dart';
import 'package:hopetsit/utils/post_date_label.dart';
import 'package:hopetsit/views/pet_sitter/widgets/pet_post_card.dart';
// v441 — « Modifier » ouvre désormais le formulaire de publication complet en
// mode édition (pré-rempli) au lieu de l'ancien EditPostScreen minimal.
import 'package:hopetsit/views/pet_owner/reservation_request/publish_reservation_request_screen.dart';
// v23.1 — B3+B5 : multi-candidatures banner above each owner's post card.
import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/post_candidates_banner.dart';
import 'package:hopetsit/widgets/action_banner_kit.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/active_benefits_row.dart';
import 'package:hopetsit/widgets/custom_confirmation_dialog.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/widgets/post_comment_sheet.dart';
import 'package:http/http.dart' as http;
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';
import 'package:hopetsit/widgets/paw_pattern_background.dart';

enum MyPostsSortOrder { newestFirst, oldestFirst }

class MyPostsScreen extends StatefulWidget {
  const MyPostsScreen({super.key});

  @override
  State<MyPostsScreen> createState() => _MyPostsScreenState();
}

class _MyPostsScreenState extends State<MyPostsScreen> {
  MyPostsSortOrder _sortOrder = MyPostsSortOrder.newestFirst;

  Future<void> _confirmAndDeletePost(
    BuildContext context,
    String postId,
    PostsController postsController,
  ) async {
    CustomConfirmationDialog.show(
      context: context,
      message: 'my_posts_delete_message'.tr,
      yesText: 'post_action_delete'.tr,
      cancelText: 'common_cancel'.tr,
      onYes: () async {
        try {
          final postRepository = Get.find<PostRepository>();
          await postRepository.deletePost(postId);
          await postsController.refreshPosts();
          CustomSnackbar.showSuccess(
            title: 'common_success'.tr,
            message: 'my_posts_delete_success'.tr,
          );
        } on ApiException catch (error) {
          CustomSnackbar.showError(
            title: 'common_error'.tr,
            message: error.message,
          );
        } catch (error) {
          AppLogger.logError('MyPostsScreen: delete failed', error: error);
          CustomSnackbar.showError(
            title: 'common_error'.tr,
            message: 'my_posts_delete_failed'.tr,
          );
        }
      },
    );
  }

  /// v441 — ouvre le formulaire de publication COMPLET en mode édition,
  /// pré-rempli avec l'annonce. Au retour (save réussi), la liste se
  /// rafraîchit. L'édition n'est proposée que tant que la réservation n'est
  /// pas payée (cf `_canEditPost`) ; le backend refuse de toute façon l'update
  /// d'une annonce payée (409 POST_PAID_LOCKED).
  Future<void> _openEditPost(
    PostModel post,
    PostsController postsController,
  ) async {
    await Get.to(() => PublishReservationRequestScreen(editPost: post));
    await postsController.refreshPosts();
  }

  /// v441 — « Modifier » visible uniquement tant que la réservation n'est PAS
  /// payée. isPaidLocked vient de l'annotation backend (listPosts /
  /// getMediaPosts) : true dès que le booking lié est payé / terminé.
  bool _canEditPost(PostModel post) => !post.isPaidLocked;

  String _serviceTypesDisplay(List<String> types) {
    if (types.isEmpty) return '';
    // v21 — translate each raw service key (e.g. 'day_care' → 'Garderie' in
    // FR, 'Day Care' in EN) instead of just replacing underscores. Keys live
    // under 'service_*' in the i18n dictionaries. Fallback : capitalised
    // raw key when no translation exists (defensive — no key should be
    // missing, but better than showing 'day_care').
    return types.map((t) {
      final key = 'service_${t.toLowerCase()}';
      final translated = key.tr;
      if (translated != key) return translated; // i18n hit
      // Fallback : "day_care" → "Day Care"
      return t
          .split('_')
          .map((w) => w.isEmpty ? w : w[0].toUpperCase() + w.substring(1))
          .join(' ');
    }).join(', ');
  }

  // v443 — Daniel : la cellule « Dates » n'affiche plus que la DATE ; l'heure
  // part dans une horloge sous « Service » (cf serviceTime / PostDateLabel).
  String? _postDateRangeLabel(PostModel post) => PostDateLabel.dateOnly(post);

  List<PostModel> _filterAndSortMyPosts(
    List<PostModel> media,
    List<PostModel> withoutMedia,
    String userId,
  ) {
    final seen = <String>{};
    final merged = <PostModel>[];

    for (final p in withoutMedia) {
      if (p.owner.id == userId && seen.add(p.id)) {
        merged.add(p);
      }
    }
    for (final p in media) {
      if (p.owner.id == userId && seen.add(p.id)) {
        merged.add(p);
      }
    }

    merged.sort((a, b) {
      final cmp = a.createdAt.compareTo(b.createdAt);
      return _sortOrder == MyPostsSortOrder.newestFirst ? -cmp : cmp;
    });

    return merged;
  }

  bool _postHasDisplayableMedia(PostModel post) {
    return post.images.any((img) => img.url.isNotEmpty) ||
        post.videos.isNotEmpty ||
        post.postType.toLowerCase() == 'media';
  }

  /// v569 — en-tête clair : nombre d'annonces publiées + tri en DEUX pilules
  /// sélectionnables (le menu déroulant cachait l'option courante derrière un
  /// tap). Même état `_sortOrder`, même tri, aucune requête en plus.
  Widget _buildHeader(BuildContext context, int count) {
    final label = count == 1
        ? 'lists569_posts_count_one'.tr
        : 'lists569_posts_count'.tr.replaceAll('{n}', '$count');
    return Container(
      width: double.infinity,
      padding: EdgeInsets.fromLTRB(16.w, 10.h, 16.w, 12.h),
      decoration: BoxDecoration(
        color: AppColors.scaffold(context),
        border: Border(
          bottom: BorderSide(
            color: AppColors.divider(context).withValues(alpha: 0.5),
          ),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(
                Icons.campaign_rounded,
                size: 18.sp,
                color: AppColors.primaryColor,
              ),
              SizedBox(width: 8.w),
              Expanded(
                child: OneLine657(child: InterText(
                  text: label,
                  fontSize: 13.sp,
                  fontWeight: FontWeight.w700,
                  color: AppColors.textPrimary(context),
                  maxLines: 1,
                )),
              ),
            ],
          ),
          SizedBox(height: 10.h),
          Row(
            children: [
              Icon(
                Icons.swap_vert_rounded,
                size: 16.sp,
                color: AppColors.textSecondary(context),
              ),
              SizedBox(width: 6.w),
              Flexible(
                child: _sortPill(
                  context,
                  MyPostsSortOrder.newestFirst,
                  'my_posts_sort_newest'.tr,
                ),
              ),
              SizedBox(width: 8.w),
              Flexible(
                child: _sortPill(
                  context,
                  MyPostsSortOrder.oldestFirst,
                  'my_posts_sort_oldest'.tr,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _sortPill(
    BuildContext context,
    MyPostsSortOrder value,
    String label,
  ) {
    final selected = _sortOrder == value;
    return Material(
      color: selected
          ? AppColors.primaryColor.withValues(alpha: 0.12)
          : Colors.transparent,
      borderRadius: BorderRadius.circular(20.r),
      child: InkWell(
        onTap: () => setState(() => _sortOrder = value),
        borderRadius: BorderRadius.circular(20.r),
        child: Container(
          constraints: BoxConstraints(minHeight: 34.h),
          alignment: Alignment.center,
          padding: EdgeInsets.symmetric(horizontal: 12.w),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(20.r),
            border: Border.all(
              color: selected
                  ? AppColors.primaryColor.withValues(alpha: 0.45)
                  : AppColors.divider(context),
            ),
          ),
          child: OneLine657(child: InterText(
            text: label,
            fontSize: 12.sp,
            fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
            color: selected
                ? AppColors.primaryColor
                : AppColors.textSecondary(context),
            maxLines: 1,
          )),
        ),
      ),
    );
  }

  /// État vide / erreur, toujours tirable vers le bas pour réessayer.
  Widget _buildMessageState(
    BuildContext context, {
    required IconData icon,
    required Color accent,
    required String title,
    required String message,
    required Future<void> Function() onRefresh,
    bool showRetryButton = false,
  }) {
    return RefreshIndicator(
      color: AppColors.primaryColor,
      onRefresh: onRefresh,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: EdgeInsets.fromLTRB(32.w, 60.h, 32.w, 32.h),
        children: [
          Center(
            child: Container(
              width: 88.w,
              height: 88.w,
              decoration: BoxDecoration(
                color: accent.withValues(alpha: 0.10),
                shape: BoxShape.circle,
              ),
              child: Icon(icon, size: 42.sp, color: accent),
            ),
          ),
          SizedBox(height: 18.h),
          PoppinsText(
            text: title,
            fontSize: 16.sp,
            fontWeight: FontWeight.w700,
            color: AppColors.textPrimary(context),
            textAlign: TextAlign.center,
          ),
          SizedBox(height: 6.h),
          InterText(
            text: message,
            fontSize: 13.sp,
            color: AppColors.textSecondary(context),
            textAlign: TextAlign.center,
          ),
          if (showRetryButton) ...[
            SizedBox(height: 20.h),
            Center(
              child: ActionPillButton(
                label: 'common_retry'.tr,
                icon: Icons.refresh_rounded,
                tone: AppColors.primaryColor,
                onPressed: onRefresh,
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildPostCard(
    BuildContext context,
    PostModel post,
    PostsController postsController,
  ) {
    // 621 — « à partir de 12 €/visite · estimation ~86 € » sur une demande
    // ouverte (serveur 620b, une requête par demande, cache 5 min).
    return FromRate620Builder(
      key: ValueKey<String>('from_rate_card_${post.id}'),
      future: FromRateCache620.forPost(post),
      owner: true, // 655 (audit 12) — ce que le propriétaire paiera, frais compris
      builder: (ctx, label) => _buildPostCardWith(ctx, post, postsController, label),
    );
  }

  Widget _buildPostCardWith(
    BuildContext context,
    PostModel post,
    PostsController postsController,
    String fromRate621,
  ) {
    final hasMedia = _postHasDisplayableMedia(post);
    final imageUrls = post.images
        .map((img) => img.url)
        .where((url) => url.isNotEmpty)
        .toList();

    if (!hasMedia) {
      final petName = post.pets.isNotEmpty ? post.pets.first.petName : null;
      final rawCity = post.location?.city.trim();
      final locationLabel = (rawCity != null && rawCity.isNotEmpty)
          ? rawCity
          : null;
      final dateRangeLabel = _postDateRangeLabel(post);
      final serviceTypesLabel = _serviceTypesDisplay(post.serviceTypes);

      return Padding(
        padding: EdgeInsets.only(bottom: 16.h),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            PostCandidatesBanner(postId: post.id),
            PetPostCard(
          onPetTap: openOwnPetGallery655, // 655 (audit P3-28)
          // Lot 10 — animal sans photo : « Ajoute une photo de Rex » → sa fiche.
          onAddPetPhoto: (pet) async {
            await Get.to(() => EditPetScreen(petId: pet.id));
            await postsController.refreshPosts();
          },
          userName: post.owner.name,
          userEmail: post.owner.email,
          userAvatar: post.owner.avatar.isNotEmpty ? post.owner.avatar : null,
          petImages: const <String>[],
          // v420 — maquette détail annonce : animaux + caractère + bio owner.
          pets: post.pets,
          ownerBio: post.owner.bio,
          serviceLocation: post.serviceLocation,
          meetingPoint: post.meetingPoint,
          budgetLabel: post.budgetLabel,
          hoursLabel: post.hoursLabel, // 1011
          ownerNoCar: post.ownerNoCar, // 1011
          foodProvided: post.foodProvided, // 639
          fromRateLabel: fromRate621,
          postBody: post.body,
          petName: petName,
          serviceTypes: serviceTypesLabel.isEmpty ? null : serviceTypesLabel,
          dateRange: dateRangeLabel,
          // v443 — heure → horloge sous « Service » (vide = pas d'heure).
          serviceTime: PostDateLabel.timeLabel(post),
          location: locationLabel,
          isNetworkImage: false,
          likeCount: post.likesCount,
          commentCount: post.commentsCount,
          isLiked: postsController.isPostLiked(post.id),
          onLike: () => postsController.toggleLike(post.id),
          onComment: () => PostCommentSheet.show(context, post),
          onDelete: () =>
              _confirmAndDeletePost(context, post.id, postsController),
          // v441 — « Modifier » ouvre le formulaire complet pré-rempli en mode
          // édition (tant que la résa n'est pas payée). Masqué (null) une fois
          // l'annonce payée → le stylo disparaît.
          onEdit: _canEditPost(post)
              ? () => _openEditPost(post, postsController)
              : null,
          isReserved: post.reservedBy != null,
          reservedProviderRole: post.reservedBy?.providerRole,
          ownerViewOfOwnPost: true,
          // v23.1.151 — Daniel : "sur la version 149 le boost sur la page
          // publication dans le profil owner je vois pas mon annonce avec
          // cadre urgent comme sur walker et sitter vois". L'owner doit
          // voir ses propres annonces avec le cadre rouge URGENT + ruban
          // quand son boost est actif, pour confirmer visuellement que
          // l'achat a fonctionne.
          // v23.1.180 — fallback frontend : si MES posts ET j'ai un boost/abo actif
// localement → ruban URGENT visible, indépendamment du backend cache.
isOwnerBoosted: post.isOwnerBoosted ||
    ActiveBenefitsRow.boostActiveAccessor.value,
          ownerBoostTier: post.ownerBoostTier,
          onViewPetDetails: null,
          onShare: () {
            () async {
              try {
                // v18.6 — deep link HoPetSit + texte localisé + ShareSheet natif.
                final petName = post.pets.isNotEmpty
                    ? post.pets.first.petName
                    : '';
                // v23.1.170 — fix .app → .com (domaine inexistant).
                final link = 'https://hopetsit.com/post/${post.id}';
                final subject = 'share_post_subject'
                    .trParams({'petName': petName.isEmpty ? 'HoPetSit' : petName});
                final shareText = 'share_post_body'.trParams({'link': link});
                await SharePlus.instance.share(
                  ShareParams(text: shareText, subject: subject),
                );
              } catch (error) {
                AppLogger.logError('MyPostsScreen: share failed', error: error);
                CustomSnackbar.showError(
                  title: 'common_error'.tr,
                  message: 'share_failed'.tr,
                );
              }
            }();
          },
        ),
          ],
        ),
      );
    }

    return Padding(
      padding: EdgeInsets.only(bottom: 16.h),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          PostCandidatesBanner(postId: post.id),
          PetPostCard(
        onPetTap: openOwnPetGallery655, // 655 (audit P3-28)
          // Lot 10 — animal sans photo : « Ajoute une photo de Rex » → sa fiche.
          onAddPetPhoto: (pet) async {
            await Get.to(() => EditPetScreen(petId: pet.id));
            await postsController.refreshPosts();
          },
        userName: post.owner.name,
        userEmail: post.owner.email,
        userAvatar: post.owner.avatar.isNotEmpty ? post.owner.avatar : null,
        petImages: imageUrls,
        // v420 — maquette détail annonce : animaux + caractère + bio owner.
        pets: post.pets,
        ownerBio: post.owner.bio,
        serviceLocation: post.serviceLocation,
        meetingPoint: post.meetingPoint,
        budgetLabel: post.budgetLabel,
        hoursLabel: post.hoursLabel, // 1011
        ownerNoCar: post.ownerNoCar, // 1011
        foodProvided: post.foodProvided, // 639
        fromRateLabel: fromRate621,
        postBody: post.body,
        petName: post.pets.isNotEmpty ? post.pets.first.petName : null,
        serviceTypes: _serviceTypesDisplay(post.serviceTypes).isEmpty
            ? null
            : _serviceTypesDisplay(post.serviceTypes),
        dateRange: _postDateRangeLabel(post),
        // v443 — heure → horloge sous « Service » (vide = pas d'heure).
        serviceTime: PostDateLabel.timeLabel(post),
        location: post.location?.city,
        isNetworkImage: imageUrls.isNotEmpty,
        likeCount: post.likesCount,
        commentCount: post.commentsCount,
        isLiked: postsController.isPostLiked(post.id),
        onLike: () => postsController.toggleLike(post.id),
        onComment: () => PostCommentSheet.show(context, post),
        onDelete: () =>
            _confirmAndDeletePost(context, post.id, postsController),
        // v441 — « Modifier » → formulaire complet pré-rempli (tant que non
        // payé) ; masqué une fois l'annonce payée.
        onEdit: _canEditPost(post)
            ? () => _openEditPost(post, postsController)
            : null,
        isReserved: post.reservedBy != null,
        reservedProviderRole: post.reservedBy?.providerRole,
        ownerViewOfOwnPost: true,
        // v23.1.151 — voir commentaire au-dessus : owner doit voir son
        // propre post avec ruban URGENT quand boostExpiry > now.
        // v23.1.180 — fallback frontend : si MES posts ET j'ai un boost/abo actif
// localement → ruban URGENT visible, indépendamment du backend cache.
isOwnerBoosted: post.isOwnerBoosted ||
    ActiveBenefitsRow.boostActiveAccessor.value,
        ownerBoostTier: post.ownerBoostTier,
        onShare: () {
          () async {
            try {
              final petName = post.pets.isNotEmpty
                  ? post.pets.first.petName
                  : '';
              // v23.1.170 — fix .app → .com (domaine inexistant).
                final link = 'https://hopetsit.com/post/${post.id}';
              final subject = 'share_post_subject'
                  .trParams({'petName': petName.isEmpty ? 'HoPetSit' : petName});
              final shareText = 'share_post_body'.trParams({'link': link});

              final filesToShare = <XFile>[];

              if (imageUrls.isNotEmpty) {
                final tmp = await getTemporaryDirectory();
                for (var i = 0; i < imageUrls.length; i++) {
                  final imageUrl = imageUrls[i];
                  if (imageUrl.startsWith('http')) {
                    // v23.1.175 — fix crash _Uri.resolve FormatException.
                    final uri = Uri.tryParse(imageUrl);
                    if (uri == null || !uri.hasScheme) {
                      continue;
                    }
                    final resp = await http.get(uri);
                    if (resp.statusCode == 200) {
                      final bytes = resp.bodyBytes;
                      final file = File('${tmp.path}/share_${post.id}_$i.jpg');
                      await file.writeAsBytes(bytes);
                      filesToShare.add(XFile(file.path));
                    }
                  } else {
                    try {
                      final data = await rootBundle.load(imageUrl);
                      final bytes = data.buffer.asUint8List();
                      final file = File('${tmp.path}/share_${post.id}_$i.png');
                      await file.writeAsBytes(bytes);
                      filesToShare.add(XFile(file.path));
                    } catch (_) {}
                  }
                }
              }

              if (filesToShare.isNotEmpty) {
                await SharePlus.instance.share(ShareParams(
                  files: filesToShare,
                  text: shareText,
                  subject: subject,
                ));
              } else {
                await SharePlus.instance.share(ShareParams(
                  text: shareText,
                  subject: subject,
                ));
              }
            } catch (error) {
              AppLogger.logError('MyPostsScreen: share failed', error: error);
              CustomSnackbar.showError(
                title: 'common_error'.tr,
                message: 'share_failed'.tr,
              );
            }
          }();
        },
      ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final postsController = Get.put(PostsController());
    // v23.1 — B3+B5 : load applications so the multi-candidatures banner
    // can show "X candidats" above the right post.
    Get.put(ApplicationsController());
    final storage = Get.find<GetStorage>();
    final userProfile =
        storage.read(StorageKeys.userProfile) as Map<String, dynamic>?;
    final userId = userProfile?['id'] as String?;

    return Scaffold(
      backgroundColor: AppColors.scaffold(context),
      appBar: AppBar(
        backgroundColor: AppColors.appBar(context),
        elevation: 0,
        scrolledUnderElevation: 0.5,
        surfaceTintColor: Colors.transparent,
        title: InterText(
          text: 'my_posts_title'.tr,
          fontSize: 18.sp,
          fontWeight: FontWeight.w700,
          color: AppColors.textPrimary(context),
        ),
        iconTheme: IconThemeData(color: AppColors.textPrimary(context)),
      ),
      body: PawPatternBackground(
          color: AppColors.activeRoleAccent(),
          child: SafeArea(
        child: Obx(() {
          final isLoading = postsController.isLoading.value;
          // v569 — l'écran ne montrait JAMAIS l'erreur du contrôleur : une
          // coupure réseau se lisait « aucune annonce ». On distingue
          // désormais vide / chargement / erreur + « Réessayer ».
          final errorMessage = postsController.errorMessage.value;

          final sortedMine = userId == null
              ? <PostModel>[]
              : _filterAndSortMyPosts(
                  postsController.posts,
                  postsController.postsWithoutMedia,
                  userId,
                );

          if (isLoading && sortedMine.isEmpty) {
            return const Center(child: CircularProgressIndicator());
          }

          if (sortedMine.isEmpty && errorMessage.isNotEmpty) {
            return _buildMessageState(
              context,
              icon: Icons.wifi_off_rounded,
              accent: AppColors.errorColor,
              title: 'lists569_load_error_title'.tr,
              message: 'lists569_load_error_msg'.tr,
              onRefresh: () => postsController.refreshPosts(),
              showRetryButton: true,
            );
          }

          if (sortedMine.isEmpty) {
            // v23.1 part 253 — empty state modernise (icone + titre + sous-
            // texte) pour un rendu plus pro, coherent avec les autres
            // empty states de l'app (amis, etc.).
            return _buildMessageState(
              context,
              icon: Icons.post_add_rounded,
              accent: AppColors.primaryColor,
              title: 'my_posts_no_posts'.tr,
              message: 'my_posts_empty_subtitle'.tr,
              onRefresh: () => postsController.refreshPosts(),
            );
          }

          return Column(
            children: [
              _buildHeader(context, sortedMine.length),
              Expanded(
                child: RefreshIndicator(
                  color: AppColors.primaryColor,
                  onRefresh: () => postsController.refreshPosts(),
                  child: ListView.builder(
                    physics: const AlwaysScrollableScrollPhysics(),
                    padding: EdgeInsets.fromLTRB(16.w, 16.h, 16.w, 66.h),
                    itemCount: sortedMine.length,
                    itemBuilder: (context, index) => _buildPostCard(
                      context,
                      sortedMine[index],
                      postsController,
                    ),
                  ),
                ),
              ),
            ],
          );
        }),
      ),
        ),
    );
  }
}
