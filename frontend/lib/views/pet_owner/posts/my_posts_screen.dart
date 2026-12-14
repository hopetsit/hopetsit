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
import 'package:hopetsit/utils/slot_display663.dart'; // 663 — créneau unique d'une promenade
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
import 'package:hopetsit/widgets/ui661.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:hopetsit/utils/owner_price661.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/service_location587.dart';
import 'package:hopetsit/widgets/net_image620.dart';
import 'package:hopetsit/widgets/paw_icons.dart';
import 'package:hopetsit/views/pet_owner/reservation_request/widgets/pub662_kit.dart';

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
  // 663 (D2 du contrôle de ZOE, PAM) — promenade à heure précise : le créneau unique, écrit comme sur l'accueil
  // et la fiche (« Aujourd'hui · 19 h 45–20 h 45 »), plus « 12/12/2026 · de 19 h 45 à 20 h 45 ».
  String? _postDateRangeLabel(PostModel post) => postDatesOrWalk663(post, PostDateLabel.dateOnly(post));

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
        color: P662.surface(context),
        border: Border(bottom: BorderSide(color: P662.line(context))),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(
                Icons.campaign_rounded,
                size: 18.sp,
                color: P662.accentText(context),
              ),
              SizedBox(width: 8.w),
              Expanded(
                child: OneLine657(child: InterText(
                  text: label,
                  fontSize: 14,
                  fontWeight: FontWeight.w700,
                  color: P662.ink(context),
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
                size: 18,
                color: P662.accentText(context),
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
    return Chip662(
      label: label,
      selected: selected,
      onTap: () => setState(() => _sortOrder = value),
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
                color: AppColors.softTint(accent, 0.10),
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
            color: P662.ink(context),
            textAlign: TextAlign.center,
          ),
          SizedBox(height: 6.h),
          InterText(
            text: message,
            fontSize: 13.5,
            color: P662.soft(context),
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
            // 662 (PAM) — carte « propriétaire » zéro gris : animal, service
            // à sa couleur, quand / où, « Prix fixé : 10 € » (plus de
            // « Budget prévu » quand le prix est fixé), actions claires.
            // Mêmes actions qu'avant (modifier, partager, commentaires,
            // supprimer, galerie de l'animal, ajouter sa photo).
            _OwnerPostCard662(
              post: post,
              serviceLabel: serviceTypesLabel,
              dateLabel: dateRangeLabel,
              timeLabel: postTimeOrWalk663(post, PostDateLabel.timeLabel(post)),
              city: locationLabel,
              boosted: post.isOwnerBoosted || ActiveBenefitsRow.boostActiveAccessor.value,
              onPetTap: openOwnPetGallery655,
              onAddPetPhoto: (pet) async {
                await Get.to(() => EditPetScreen(petId: pet.id));
                await postsController.refreshPosts();
              },
              onEdit: _canEditPost(post) ? () => _openEditPost(post, postsController) : null,
              onDelete: () => _confirmAndDeletePost(context, post.id, postsController),
              onComment: () => PostCommentSheet.show(context, post),
              onShare: () async {
                try {
                  final petName = post.pets.isNotEmpty ? post.pets.first.petName : '';
                  final link = 'https://hopetsit.com/post/${post.id}';
                  final subject = 'share_post_subject'
                      .trParams({'petName': petName.isEmpty ? 'HoPetSit' : petName});
                  final shareText = 'share_post_body'.trParams({'link': link});
                  await SharePlus.instance.share(ShareParams(text: shareText, subject: subject));
                } catch (error) {
                  AppLogger.logError('MyPostsScreen: share failed', error: error);
                  CustomSnackbar.showError(title: 'common_error'.tr, message: 'share_failed'.tr);
                }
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
        serviceTime: postTimeOrWalk663(post, PostDateLabel.timeLabel(post)),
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

    // 662 (PAM) — fond à motifs du profil (jamais d'aplat blanc), barre du
    // haut au même ton, aucun gris.
    return Scaffold(
      backgroundColor: U661.bg(context, accent: P662.owner),
      appBar: AppBar(
        backgroundColor: P662.surface(context),
        elevation: 0,
        scrolledUnderElevation: 0,
        surfaceTintColor: Colors.transparent,
        title: Text('my_posts_title'.tr, style: P662.question(context)),
        iconTheme: IconThemeData(color: P662.ink(context)),
      ),
      body: Backdrop661(
          accent: P662.owner,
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

/// 662 (PAM, retour de Daniel du 11/12 — ZOE : « Fiche de Rex · Animal »,
/// « L'essentiel », « Budget prévu 10 € » alors que le prix est FIXÉ,
/// encadrés roses) — carte d'une demande vue par SON propriétaire, zéro gris :
/// l'animal en tête, le service à sa couleur (garde bleu, promenade vert),
/// quand et où, « Prix fixé : 10 € » + total frais compris, puis les actions.
/// HABILLAGE SEULEMENT : mêmes actions que l'ancienne carte.
class _OwnerPostCard662 extends StatelessWidget {
  const _OwnerPostCard662({
    required this.post,
    required this.serviceLabel,
    required this.dateLabel,
    required this.timeLabel,
    required this.city,
    required this.boosted,
    required this.onPetTap,
    required this.onAddPetPhoto,
    required this.onEdit,
    required this.onDelete,
    required this.onComment,
    required this.onShare,
  });

  final PostModel post;
  final String serviceLabel;
  final String? dateLabel;
  final String? timeLabel;
  final String? city;
  final bool boosted;
  final Future<void> Function(String petId) onPetTap;
  final Future<void> Function(PostPet pet) onAddPetPhoto;
  final VoidCallback? onEdit;
  final VoidCallback onDelete;
  final VoidCallback onComment;
  final VoidCallback onShare;

  Widget _fact(BuildContext context, IconData icon, String text, {Key? key}) => Padding(
        key: key,
        padding: const EdgeInsets.only(top: 10),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.center,
          children: [
            Container(
              width: 34,
              height: 34,
              alignment: Alignment.center,
              decoration: BoxDecoration(color: P662.chipBg(context), shape: BoxShape.circle),
              child: Icon(icon, size: 18, color: P662.accentText(context)),
            ),
            const SizedBox(width: 12),
            Expanded(child: Text(text, style: P662.strong(context, size: 14.5).copyWith(fontWeight: FontWeight.w500))),
          ],
        ),
      );

  Widget _pill(BuildContext context, String label, Color color, {IconData? icon, bool solid = false}) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
        decoration: BoxDecoration(
          color: solid ? color : P662.pale(context, color),
          borderRadius: BorderRadius.circular(999),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (icon != null) ...[
              Icon(icon, size: 14, color: solid ? Colors.white : P662.on(context, color)),
              const SizedBox(width: 5),
            ],
            Flexible(
              child: Text(label,
                  maxLines: 2,
                  style: P662.strong(context, color: solid ? Colors.white : P662.on(context, color), size: 12.5)),
            ),
          ],
        ),
      );

  Widget _iconAction(BuildContext context,
          {required Key key, required IconData icon, required String tip, required VoidCallback onTap, Color? color, String? badge}) =>
      Semantics(
        button: true,
        label: tip,
        child: Tooltip(
          message: tip,
          child: InkWell(
            key: key,
            customBorder: const CircleBorder(),
            onTap: onTap,
            child: Container(
              width: 48,
              height: 48,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: P662.pale(context, color ?? P662.owner),
                shape: BoxShape.circle,
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(icon, size: 20, color: P662.on(context, color ?? P662.owner)),
                  if (badge != null) ...[
                    const SizedBox(width: 2),
                    Text(badge, style: P662.strong(context, color: P662.on(context, color ?? P662.owner), size: 12)),
                  ],
                ],
              ),
            ),
          ),
        ),
      );

  @override
  Widget build(BuildContext context) {
    final String first = post.serviceTypes.isNotEmpty ? post.serviceTypes.first : '';
    final Color svc = P662.service(first);
    final PostPet? pet = post.pets.isNotEmpty ? post.pets.first : null;
    final String petNames = post.pets.map((p) => p.petName.trim()).where((n) => n.isNotEmpty).join(', ');
    final String cur = post.budgetCurrency.isNotEmpty ? post.budgetCurrency : 'EUR';
    final OwnerPrice661? price = post.budget > 0 ? OwnerPrice661.of(post.budget, cur) : null;
    final String place = serviceLocationDisplay(post.serviceLocation, meetingPoint: post.meetingPoint);
    final String when = [
      if ((dateLabel ?? '').trim().isNotEmpty) dateLabel!.trim(),
      if ((timeLabel ?? '').trim().isNotEmpty) timeLabel!.trim(),
    ].join(' · ');
    final bool reserved = post.reservedBy != null;
    final String avatar = pet?.avatar ?? '';

    return Container(
      key: ValueKey<String>('pub662_owner_card_${post.id}'),
      width: double.infinity,
      decoration: BoxDecoration(
        color: P662.surface(context),
        borderRadius: BorderRadius.circular(22),
        border: Border.all(color: boosted ? P662.owner : P662.line(context), width: boosted ? 1.6 : 1),
        boxShadow: P662.dark(context)
            ? null
            : const <BoxShadow>[BoxShadow(color: Color(0x0FE53715), blurRadius: 28, offset: Offset(0, 3))],
      ),
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          // ── L'animal ─────────────────────────────────────────────────
          Row(
            children: [
              GestureDetector(
                onTap: pet == null ? null : () => onPetTap(pet.id),
                child: Container(
                  width: 58,
                  height: 58,
                  padding: const EdgeInsets.all(2.5),
                  decoration: BoxDecoration(shape: BoxShape.circle, color: svc),
                  child: CircleAvatar(
                    backgroundColor: P662.pale(context, svc),
                    backgroundImage: avatar.isNotEmpty ? CachedNetworkImageProvider(avatar, maxWidth: 180) : null,
                    onBackgroundImageError: avatar.isNotEmpty ? netImageOnError620 : null,
                    child: avatar.isEmpty
                        ? PawIconWidget(petSpeciesPawIcon(pet?.category ?? 'dog'), size: 26, color: P662.on(context, svc))
                        : null,
                  ),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(petNames.isEmpty ? serviceLabel : petNames,
                        maxLines: 2, style: P662.question(context).copyWith(fontSize: 19)),
                    const SizedBox(height: 6),
                    Wrap(
                      spacing: 6,
                      runSpacing: 6,
                      children: [
                        if (serviceLabel.isNotEmpty)
                          _pill(context, serviceLabel, svc,
                              icon: first == 'dog_walking' ? Icons.directions_walk_rounded : Icons.home_rounded, solid: true),
                        _pill(context, reserved ? 'reserved_badge'.tr : 'pub662_online'.tr,
                            reserved ? P662.walker : P662.owner,
                            icon: reserved ? Icons.verified_rounded : Icons.wifi_tethering_rounded),
                        if (boosted) _pill(context, 'post_urgent_gold'.tr, P662.owner, icon: Icons.bolt_rounded, solid: true),
                      ],
                    ),
                  ],
                ),
              ),
            ],
          ),
          if (pet != null && avatar.isEmpty)
            Padding(
              padding: const EdgeInsets.only(top: 10),
              child: Semantics(
                button: true,
                child: InkWell(
                  key: ValueKey<String>('pub662_add_photo_${post.id}'),
                  borderRadius: BorderRadius.circular(14),
                  onTap: () => onAddPetPhoto(pet),
                  child: Container(
                    constraints: const BoxConstraints(minHeight: 48),
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                    decoration: BoxDecoration(
                      color: P662.pale(context, P662.owner),
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: Row(
                      children: [
                        Icon(Icons.add_a_photo_rounded, size: 20, color: P662.accentText(context)),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Text(
                            'lot10_add_photo'.tr.replaceAll('{name}', pet.petName),
                            style: P662.strong(context, color: P662.chipFg(context), size: 13.5)
                                .copyWith(fontWeight: FontWeight.w500),
                          ),
                        ),
                        Icon(Icons.chevron_right_rounded, size: 20, color: P662.accentText(context)),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          const Rule662(vertical: 10),
          // ── Quand / où ───────────────────────────────────────────────
          if (when.isNotEmpty) _fact(context, Icons.calendar_month_rounded, when),
          if (place.trim().isNotEmpty) _fact(context, Icons.home_rounded, place),
          if ((city ?? '').trim().isNotEmpty) _fact(context, Icons.location_on_rounded, city!.trim()),
          // ── Prix ─────────────────────────────────────────────────────
          if (price != null) ...[
            const SizedBox(height: 14),
            Container(
              key: ValueKey<String>('pub662_price_${post.id}'),
              width: double.infinity,
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
              decoration: BoxDecoration(
                color: P662.pale(context, P662.owner),
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: P662.paleLine(context, P662.owner)),
              ),
              child: Row(
                children: [
                  Icon(Icons.payments_rounded, size: 22, color: P662.accentText(context)),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          post.ownerPriceFixed
                              ? 'pub662_price_fixed'.tr.replaceAll('{price}', CurrencyHelper.formatCompact(cur, price.price))
                              : '${'budget587_field'.tr} : ${CurrencyHelper.formatCompact(cur, price.price)}',
                          style: P662.strong(context, size: 16).copyWith(fontWeight: FontWeight.w700),
                        ),
                        if (post.ownerPriceFixed)
                          Text(
                            'pub662_total_paid'.tr.replaceAll('{total}', CurrencyHelper.formatCompact(cur, price.total)),
                            style: P662.caption(context),
                          ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ],
          const SizedBox(height: 14),
          // ── Actions ──────────────────────────────────────────────────
          Row(
            children: [
              if (onEdit != null)
                Expanded(
                  child: Semantics(
                    button: true,
                    label: 'post_action_edit'.tr,
                    excludeSemantics: true,
                    child: Material(
                      color: P662.owner,
                      borderRadius: BorderRadius.circular(16),
                      child: InkWell(
                        key: ValueKey<String>('pub662_edit_${post.id}'),
                        borderRadius: BorderRadius.circular(16),
                        onTap: onEdit,
                        child: Container(
                          constraints: const BoxConstraints(minHeight: 48),
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                          alignment: Alignment.center,
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              const Icon(Icons.edit_rounded, size: 18, color: Colors.white),
                              const SizedBox(width: 8),
                              Flexible(
                                child: Text('pub662_edit'.tr,
                                    textAlign: TextAlign.center,
                                    style: P662.strong(context, color: Colors.white, size: 15)),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                )
              else
                const Spacer(),
              const SizedBox(width: 8),
              _iconAction(context,
                  key: ValueKey<String>('pub662_comment_${post.id}'),
                  icon: Icons.chat_bubble_rounded,
                  tip: 'post_action_comment'.tr,
                  badge: post.commentsCount > 0 ? '${post.commentsCount}' : null,
                  onTap: onComment),
              const SizedBox(width: 8),
              _iconAction(context,
                  key: ValueKey<String>('pub662_share_${post.id}'),
                  icon: Icons.ios_share_rounded,
                  tip: 'post_action_share'.tr,
                  onTap: onShare),
              const SizedBox(width: 8),
              _iconAction(context,
                  key: ValueKey<String>('pub662_delete_${post.id}'),
                  icon: Icons.delete_rounded,
                  tip: 'post_action_delete'.tr,
                  color: P662.error,
                  onTap: onDelete),
            ],
          ),
        ],
      ),
    );
  }
}
