import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/booking/widgets/booking667_kit.dart' show ResaSheetHandle667;
// 656 (point 16 — Daniel, 06/12/2026) : « dans Réservations, si j'appuie sur
// la photo de profil du gardien ou du promeneur que j'ai déjà payé, ça me
// donne la possibilité de le recontacter, de l'ajouter en favoris et de le
// noter ».
//
// Côté PROPRIÉTAIRE seulement. Feuille du bas ouverte depuis la photo (ou le
// nom) du prestataire d'une réservation PAYÉE : photo, nom, rôle, puis
//   · « Écrire à … »  → même chemin que la feuille des candidats
//     (OwnerRepository.startConversation puis IndividualChatScreen ; un refus
//     du serveur passe par ChatAccessUpsellHelper, aucun verrou contourné) ;
//   · « Garder » / « Gardé » → le cœur du lot 4 tel quel (FavHeart655) ;
//   · « Noter » → l'écran d'avis existant de la réservation (ReviewsScreen),
//     avec la MÊME condition que la tuile d'avis de la liste (service
//     confirmé ou réservation terminée). Avant : ligne grisée + une phrase.
//     Déjà noté : sa note, et un appui ouvre l'avis pour le modifier ;
//   · « Voir le profil » → la fiche publique existante.
// Réservation non payée : rien ne s'ouvre d'ici, le comportement d'avant est
// gardé (pas de contact en plus avant le paiement).
import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/repositories/owner_repository.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/ret655.dart';
import 'package:hopetsit/views/map/pawmap_member_profile_route.dart';
import 'package:hopetsit/views/pet_owner/chat/individual_chat_screen.dart';
import 'package:hopetsit/views/reviews/reviews_screen.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/chat_access_upsell_helper.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/widgets/ret655_widgets.dart';

/// Rôle du prestataire d'une réservation : 'walker' ou 'sitter'. Pure.
String bookingProviderRole656(BookingModel b) {
  final String r = (b.providerRole ?? '').trim().toLowerCase();
  if (r == 'walker' || r == 'sitter') return r;
  final String s = (b.serviceType ?? '').toLowerCase();
  return s.contains('walking') ? 'walker' : 'sitter';
}

/// La réservation est PAYÉE et toujours valable (ni annulée, ni remboursée) :
/// c'est la condition pour ouvrir la feuille. Pure.
bool bookingPaid656(BookingModel b) {
  final String status = b.status.trim().toLowerCase();
  if (status == 'cancelled' || status == 'refunded') return false;
  return (b.paymentStatus ?? '').trim().toLowerCase() == 'paid';
}

/// « Noter » est possible : même condition que la tuile d'avis de la liste
/// des réservations (service confirmé, ou réservation terminée). Pure.
bool bookingCanRate656(BookingModel b) =>
    b.confirmationStatus == 'confirmed' ||
    b.status.trim().toLowerCase() == 'completed';

/// La feuille peut-elle s'ouvrir pour [b] ? (payée + prestataire connu)
bool bookingProviderSheetAvailable656(BookingModel b) =>
    bookingPaid656(b) && b.sitter.id.trim().isNotEmpty;

/// Ouvre la feuille. Sans effet si la réservation n'est pas payée.
Future<void> showBookingProviderSheet656(
  BuildContext context,
  BookingModel booking,
) async {
  if (!bookingProviderSheetAvailable656(booking)) return;
  await showModalBottomSheet<void>(
    context: context,
    barrierColor: D667.veilOf(context), // 667 — voile brun
    useSafeArea: true,
    isScrollControlled: true,
    // 667 — feuille crème des accueils v2 (coins hauts 32).
    backgroundColor: D667.card(context),
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(D667.rSheet)),
    ),
    builder: (BuildContext ctx) => Scope667(child: ProviderSheet656(booking: booking)),
  );
}

class ProviderSheet656 extends StatefulWidget {
  const ProviderSheet656({super.key, required this.booking, this.loadReview});

  final BookingModel booking;

  /// Lecture de l'avis déjà laissé (remplaçable en test).
  final Future<Map<String, dynamic>?> Function(String bookingId)? loadReview;

  @override
  State<ProviderSheet656> createState() => _ProviderSheet656State();
}

class _ProviderSheet656State extends State<ProviderSheet656> {
  Map<String, dynamic>? _review;
  bool _reviewLoading = true;
  bool _writing = false;

  BookingModel get _b => widget.booking;
  String get _role => bookingProviderRole656(_b);
  bool get _isWalker => _role == 'walker';
  Color get _accent =>
      _isWalker ? AppColors.walkerAccent : AppColors.sitterAccent;
  String get _name =>
      _b.sitter.name.trim().isNotEmpty ? _b.sitter.name.trim() : '—';
  String get _first => _name.split(' ').first;

  @override
  void initState() {
    super.initState();
    _loadReview();
  }

  Future<void> _loadReview() async {
    Map<String, dynamic>? r;
    try {
      r = widget.loadReview != null
          ? await widget.loadReview!(_b.id)
          : await Get.find<OwnerRepository>().getMyReview(bookingId: _b.id);
    } catch (_) {
      r = null; // pas d'avis lisible : on propose de noter si c'est possible
    }
    if (!mounted) return;
    setState(() {
      _review = r;
      _reviewLoading = false;
    });
  }

  Future<void> _write() async {
    if (_writing) return;
    setState(() => _writing = true);
    try {
      final Map<String, dynamic> res =
          await Get.find<OwnerRepository>().startConversation(
        sitterId: _isWalker ? null : _b.sitter.id,
        walkerId: _isWalker ? _b.sitter.id : null,
      );
      final dynamic conv = res['conversation'];
      final String id =
          conv is Map ? (conv['id'] ?? conv['_id'] ?? '').toString() : '';
      if (id.isEmpty) {
        CustomSnackbar.showError(
            title: 'common_error'.tr, message: 'cand2610_write_fail'.tr);
        return;
      }
      if (!mounted) return;
      Navigator.of(context).pop();
      await Get.to(() => IndividualChatScreen(
            conversationId: id,
            contactName: _b.sitter.name,
            contactImage: _b.sitter.avatar.url,
          ));
    } on ApiException catch (e) {
      if (mounted && ChatAccessUpsellHelper.maybeShowChatUpsell(context, e)) {
        return;
      }
      CustomSnackbar.showError(
          title: 'common_error'.tr, message: 'cand2610_write_fail'.tr);
    } catch (_) {
      CustomSnackbar.showError(
          title: 'common_error'.tr, message: 'cand2610_write_fail'.tr);
    } finally {
      if (mounted) setState(() => _writing = false);
    }
  }

  void _openReview() {
    Navigator.of(context).pop();
    Get.to(
      () => ReviewsScreen(
        serviceProviderName: _b.sitter.name,
        phoneNumber: _b.sitter.mobile,
        email: _b.sitter.email,
        profileImagePath:
            _b.sitter.avatar.url.isNotEmpty ? _b.sitter.avatar.url : null,
        serviceProviderId: _b.sitter.id,
        bookingId: _b.id,
        revieweeRole: _role,
        initialRating: 0,
      ),
    );
  }

  void _openProfile() {
    Navigator.of(context).pop();
    Get.to(
      () => pawMapMemberProfilePage(
        id: _b.sitter.id,
        role: _role,
        name: _first,
        avatar: _b.sitter.avatar.url,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final Color accentText = AppColors.accentOn(context, _accent);
    return SingleChildScrollView(
      padding: EdgeInsets.fromLTRB(
          20.w, 12.h, 20.w, 16.h + appBottomInset(context)),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          ResaSheetHandle667(accent: AppColors.activeRoleAccent()),
          SizedBox(height: 16.h),
          // 676 (point 8) — la photo et le nom ouvrent la fiche, comme la ligne « Voir le profil ».
          Semantics(
            button: true,
            hint: 'common_view_profile'.tr,
            child: GestureDetector(
            key: const ValueKey<String>('prov676_face_tap'),
            behavior: HitTestBehavior.opaque,
            onTap: _openProfile,
            child: Row(
            crossAxisAlignment: CrossAxisAlignment.center,
            children: <Widget>[
              _Avatar656(url: _b.sitter.avatar.url, accent: _accent),
              SizedBox(width: 14.w),
              Expanded(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: <Widget>[
                    PoppinsText(
                      text: _name,
                      fontSize: 18.sp,
                      fontWeight: FontWeight.w800,
                      color: AppColors.textPrimary(context),
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                    SizedBox(height: 2.h),
                    OneLine657(child: InterText(
                      text: (_isWalker ? 'card_role_walker' : 'card_role_sitter').tr,
                      fontSize: 13.sp,
                      fontWeight: FontWeight.w700,
                      color: accentText,
                      maxLines: 1,
                    )),
                  ],
                ),
              ),
            ],
          ))),
          SizedBox(height: 16.h),
          _Action656(
            key: const ValueKey<String>('prov656_write'),
            icon: Icons.chat_bubble_rounded,
            label: 'cand2610_write'.tr.replaceAll('{name}', _first),
            accent: _accent,
            busy: _writing,
            onTap: _write,
          ),
          if (Ret655Flags.on)
            Padding(
              key: const ValueKey<String>('prov656_fav'),
              padding: EdgeInsets.symmetric(vertical: 2.h),
              child: FavHeart655(
                providerId: _b.sitter.id,
                providerRole: _role,
                name: _first,
                size: 24,
                withLabel: true,
              ),
            ),
          _rateRow(context),
          _Action656(
            key: const ValueKey<String>('prov656_profile'),
            icon: Icons.person_rounded,
            label: 'common_view_profile'.tr,
            accent: _accent,
            onTap: _openProfile,
          ),
        ],
      ),
    );
  }

  Widget _rateRow(BuildContext context) {
    if (_reviewLoading) {
      return _Action656(
        key: const ValueKey<String>('prov656_rate_loading'),
        icon: Icons.star_rounded,
        label: 'review_prompt_cta'.tr,
        accent: _accent,
        busy: true,
        onTap: null,
      );
    }
    if (_review != null) {
      final int rating = ((_review!['rating'] as num?) ?? 0).round().clamp(0, 5);
      return _Action656(
        key: const ValueKey<String>('prov656_rated'),
        icon: Icons.star_rounded,
        label: 'review_already_rated'.tr,
        accent: _accent,
        onTap: _openReview,
        below: Row(
          mainAxisSize: MainAxisSize.min,
          children: List<Widget>.generate(
            5,
            (int i) => Icon(
              i < rating ? Icons.star_rounded : Icons.star_border_rounded,
              size: 18.sp,
              color: const Color(0xFFF09300),
            ),
          ),
        ),
      );
    }
    if (bookingCanRate656(_b)) {
      return _Action656(
        key: const ValueKey<String>('prov656_rate'),
        icon: Icons.star_rounded,
        label: 'review_prompt_cta'.tr,
        accent: _accent,
        onTap: _openReview,
      );
    }
    return _Action656(
      key: const ValueKey<String>('prov656_rate_later'),
      icon: Icons.star_border_rounded,
      label: 'review_prompt_cta'.tr,
      accent: _accent,
      onTap: null,
      hint: (_isWalker ? 'prov656_rate_later_walk' : 'prov656_rate_later_sit').tr,
    );
  }
}

class _Avatar656 extends StatelessWidget {
  const _Avatar656({required this.url, required this.accent});

  final String url;
  final Color accent;

  @override
  Widget build(BuildContext context) {
    final Widget empty = Container(
      width: 56.w,
      height: 56.w,
      color: AppColors.softTint(accent, 0.14),
      alignment: Alignment.center,
      child: Icon(Icons.person_rounded,
          size: 30.sp, color: AppColors.accentOn(context, accent)),
    );
    return Container(
      padding: EdgeInsets.all(2.w),
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        border: Border.all(color: accent.withValues(alpha: 0.35), width: 2),
      ),
      child: ClipOval(
        child: url.trim().isNotEmpty
            ? CachedNetworkImage(
                imageUrl: url.trim(),
                width: 56.w,
                height: 56.w,
                memCacheWidth: 168,
                fit: BoxFit.cover,
                placeholder: (_, __) => empty,
                errorWidget: (_, __, ___) => empty,
              )
            : empty,
      ),
    );
  }
}

/// Une ligne de la feuille : icône du rôle, libellé, chevron. `onTap` nul =
/// ligne grisée (avec [hint] pour dire pourquoi).
class _Action656 extends StatelessWidget {
  const _Action656({
    super.key,
    required this.icon,
    required this.label,
    required this.accent,
    required this.onTap,
    this.busy = false,
    this.hint,
    this.below,
  });

  final IconData icon;
  final String label;
  final Color accent;
  final VoidCallback? onTap;
  final bool busy;
  final String? hint;
  final Widget? below;

  @override
  Widget build(BuildContext context) {
    final bool off = onTap == null;
    final Color fg = off
        ? AppColors.textSecondary(context).withValues(alpha: 0.75)
        : AppColors.textPrimary(context);
    final Color ic = off
        ? AppColors.textSecondary(context).withValues(alpha: 0.6)
        : AppColors.accentOn(context, accent);
    return Semantics(
      button: true,
      enabled: !off,
      child: InkWell(
        onTap: busy ? null : onTap,
        borderRadius: BorderRadius.circular(14.r),
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 52),
          child: Padding(
            padding: EdgeInsets.symmetric(vertical: 8.h, horizontal: 4.w),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.center,
              children: <Widget>[
                Container(
                  width: 38.w,
                  height: 38.w,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: AppColors.softTint(accent, off ? 0.14 : 0.18), // 676 — teinte franche, jamais terne
                    borderRadius: BorderRadius.circular(11.r),
                  ),
                  child: Icon(icon, size: 20.sp, color: ic),
                ),
                SizedBox(width: 12.w),
                Expanded(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: <Widget>[
                      InterText(
                        text: label,
                        fontSize: 14.5.sp,
                        fontWeight: FontWeight.w700,
                        color: fg,
                        maxLines: 2,
                      ),
                      if ((hint ?? '').isNotEmpty) ...<Widget>[
                        SizedBox(height: 2.h),
                        InterText(
                          text: hint!,
                          fontSize: 12.5.sp,
                          fontWeight: FontWeight.w500,
                          color: AppColors.textSecondary(context),
                          maxLines: 3,
                        ),
                      ],
                      if (below != null) ...<Widget>[
                        SizedBox(height: 4.h),
                        below!,
                      ],
                    ],
                  ),
                ),
                SizedBox(width: 8.w),
                if (busy)
                  SizedBox(
                    width: 18.w,
                    height: 18.w,
                    child: CircularProgressIndicator(
                        strokeWidth: 2, color: accent),
                  )
                else if (!off)
                  Icon(Icons.chevron_right_rounded,
                      size: 22.sp, color: AppColors.textSecondary(context)),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
