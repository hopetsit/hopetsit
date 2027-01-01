import 'package:hopetsit/utils/care677.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:hopetsit/utils/pet_age_format.dart';
import 'package:hopetsit/widgets/status0912.dart';
import 'package:hopetsit/utils/nbsp655.dart';
import 'package:hopetsit/widgets/net_image620.dart';
import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:hopetsit/utils/status_bar667.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:hopetsit/widgets/paw_icons.dart';
import 'package:flutter/services.dart' show HapticFeedback;
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/post_price_estimator.dart';
import 'package:hopetsit/views/pet_sitter/widgets/post_card_kit.dart';
import 'package:hopetsit/views/shared/pet_sheet655.dart';
import 'package:hopetsit/views/pet_sitter/widgets/short_post_card655.dart'
    show Apply661, ApplyFacts661, ApplySent661, Collapsible661;
import 'package:hopetsit/views/shared/widgets/home640_kit.dart'
    show kProviderHome640;
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/name_text655.dart';
import 'package:photo_view/photo_view.dart';
import 'package:photo_view/photo_view_gallery.dart';
import 'package:hopetsit/widgets/photo_viewer_screen.dart';
import 'package:hopetsit/widgets/report_dialog.dart';
import 'package:hopetsit/widgets/paw_pattern_background.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/de_nom667.dart';

/// 663 (D4) — teinte de l'avatar d'un PROPRIÉTAIRE sans photo (auteur d'une demande) : le rouge propriétaire.
const Color kOwnerAvatarTint663 = Color(0xFFE53715);

/// 663 (D4) — initiale affichée dans l'avatar sans photo (« C » pour « Camille E. », « ? » sans nom).
String ownerInitial663(String name) {
  final String n = name.trim();
  return n.isEmpty ? '?' : n.characters.first.toUpperCase();
}

/// 655 (audit ZOE n°15) — après la candidature : « C'est parti ! … » + lien
/// « Retirer ma candidature ». `--dart-define=AFTER_APPLY_655=false` : d'avant.
const bool kAfterApply655 = bool.fromEnvironment('AFTER_APPLY_655', defaultValue: true);

class PetPostCard extends StatelessWidget {
  final String userName;
  final String userEmail;
  final String? userAvatar;
  final List<String> petImages; // Changed to list
  final String? postBody;
  final String? petName;
  final String? serviceTypes;
  final String? dateRange;
  final String? location;
  final bool isNetworkImage;
  final int likeCount;
  final int commentCount;
  final bool isLiked;
  final VoidCallback? onLike;
  final VoidCallback? onComment;
  final VoidCallback? onShare;
  final VoidCallback? onDelete;
  /// v18.6 — callback "Modifier l'annonce". Si null, l'icône stylo n'est
  /// pas affichée. Désactivée UI-side quand isReserved=true pour éviter
  /// de modifier une annonce déjà prise.
  final VoidCallback? onEdit;
  final VoidCallback? onViewPetDetails;
  final VoidCallback? onSendRequest;
  final bool isRequestLoading;
  final String? requestButtonText;
  final bool isCancelRequest;
  final VoidCallback? onBlockUser;
  final VoidCallback? onReportPost;

  /// v16.3g — estimated earning for the current walker/sitter viewing
  /// this post. When provided, a price block (brut + net + breakdown) is
  /// displayed right above the action buttons.
  final PostPriceEstimate? priceEstimate;

  /// 646 (PAM, 25/11/2026) — quand il n'y a PAS de gain à afficher parce que
  /// le prestataire n'a pas le tarif qu'il faut : une phrase simple à la place
  /// (« Ajoute ton prix par jour pour voir ton gain. »), plus jamais un gain
  /// inventé. [priceHintTitle] : « 💶 Ton gain », ou « Tarif à venir » une
  /// fois la candidature envoyée. Un appui ouvre Mes tarifs ([onPriceHintTap]).
  final String? priceHint;
  final String? priceHintTitle;
  final VoidCallback? onPriceHintTap;

  /// v16.3h — role of the viewer ('walker' | 'sitter' | null). Controls the
  /// accent color of the price block (green for walker, blue for sitter).
  final String? viewerRole;

  /// Session v17.1 — when the post has an active reservation (owner already
  /// accepted a sitter/walker application), the card shows a "Reserved"
  /// badge in the header so other providers know the slot is taken.
  /// [reservedProviderRole] ('walker' | 'sitter' | null) colours the badge.
  final bool isReserved;
  /// v18.6 — #24 : true quand l'owner consulte SA propre publication.
  /// Force la couleur du badge "Réservé" en orange HoPetSit pour un état
  /// immédiatement lisible côté owner. Sur le feed sitter/walker, garde
  /// la couleur du provider qui a réservé.
  final bool ownerViewOfOwnPost;
  final String? reservedProviderRole;

  /// v420 — maquette "Daniel C" : liste des animaux de l'annonce (nom +
  /// nb de photos + caractère + type), pour la bande animaux et la carte
  /// "Caractère des animaux". Null/vide ⇒ ces sections sont masquées.
  final List<PostPet>? pets;

  /// v420 — "À propos de moi" du propriétaire affiché sous la demande de
  /// réservation. Null/vide ⇒ masqué.
  final String? ownerBio;

  /// v435 — Daniel : "Lieu de garde" choisi par l'owner ('at_owner' |
  /// 'at_sitter' | 'both'). Affiché comme une case de la grille de
  /// réservation. Null/vide ⇒ la case est masquée.
  final String? serviceLocation;

  /// 677 — le propriétaire a vraiment choisi ce lieu (`placeChosen667`).
  final bool placeChosen;

  /// 667 — le lieu de la garde en une phrase (prestataire) ; '' = rien.
  final String placeSentence;

  /// v587 (point 8) — adresse / quartier du point de rendez-vous (promenade).
  final String? meetingPoint;
  /// BOB 06/12 — lieu de RDV masqué par le serveur (`meetingPointHidden655`).
  final bool meetingPointHidden;

  /// Lot 10 — propriétaire sur SA demande : animal sans photo → invitation
  /// « Ajoute une photo de Rex » qui ouvre la fiche de l'animal.
  final void Function(PostPet pet)? onAddPetPhoto;

  /// ZOE P3 — MA candidature a été retenue sur cette demande : prénom du
  /// propriétaire (« » si inconnu). Remplace « Déjà réservé » (cadenas) par
  /// « Camille a retenu ta candidature ». null = pas moi.
  final String? chosenMe655;

  /// 09/12 (lot E) — retenue mais pas encore payée (true) / payée (false).
  /// null = inconnu : seul le bandeau « X a retenu ta candidature » s'affiche.
  final bool? chosenAwaitingPay0912;

  /// Lot 10 — « Fiche de Rex » EN HAUT (prestataire, et propriétaire sur sa
  /// propre demande) : galerie + identité + soins, un bloc par animal.
  bool get _petSheets655 =>
      pets != null && pets!.isNotEmpty && (_isProviderView || ownerViewOfOwnPost);
  /// v587 (budget, option A de Daniel) — « 35 € » ou vide (jamais « 0 € »).
  final String budgetLabel;
  /// 1011 — horaires souhaités (« 09:00 – 18:00 », '' = aucun) et « le
  /// propriétaire n'a pas de voiture » (cellule masquée si faux).
  final String hoursLabel;
  final bool ownerNoCar;
  /// 639 — « Nourriture fournie » / « à prévoir » ; null = non précisé
  /// (ancien serveur ou propriétaire qui n'a rien dit) → case absente.
  final bool? foodProvided;
  /// 621 — « à partir de 12 €/visite · estimation ~86 € » d'une demande
  /// OUVERTE (propriétaire, serveur 620b) ; vide = case absente.
  final String fromRateLabel;

  /// v442 — détail annonce prestataire (maquettes walker/sitter) : libellé
  /// « Publié il y a 2 h » affiché sous le nom du propriétaire. Null/vide ⇒
  /// masqué.
  final String? publishedLabel;

  /// v442 — libellé de distance « 2 km de vous » affiché à côté de la
  /// localisation dans l'en-tête. Null/vide ⇒ masqué.
  final String? distanceLabel;

  /// v442 — durée d'UNE sortie pour une demande de promenade (minutes),
  /// dérivée de la fenêtre start/end de l'annonce côté hôte. Null ⇒ la case
  /// « Durée » de la grille walker est masquée.
  final int? walkDurationMinutes;

  /// v442 — nombre de sorties par jour pour une demande de promenade. Null ⇒
  /// défaut « 1 fois / jour » (cas le plus courant : une sortie).
  final int? walkTimesPerDay;

  /// v443 — Daniel : l'heure quitte la cellule « Dates » (qui n'affiche plus
  /// que la DATE) pour une petite horloge sous la cellule « Service » (ex.
  /// « 14:00 → 15:00 »). Calculé par les appelants via PostDateLabel.timeLabel.
  /// Null/vide ⇒ aucune horloge (annonce sans heure réelle).
  final String? serviceTime;

  /// #107 — quand un prestataire (promeneur / pet-sitter) consulte l'annonce
  /// d'un owner, l'en-tête (avatar + nom) devient cliquable pour ouvrir le
  /// profil PROPRIÉTAIRE en lecture seule. Null ⇒ en-tête non cliquable (cas
  /// « Mes publications » de l'owner sur sa propre annonce).
  final VoidCallback? onOwnerTap;

  /// 667 (BOB, point 8) — identité du propriétaire vérifiée (serveur). La coche
  /// sur son portrait n'apparaît QUE dans ce cas (avant : chez tous).
  final bool ownerVerified;

  /// DEEP WORK — tap sur un animal de la bande « animaux » de l'annonce :
  /// ouvre la fiche complète de CET animal (PetRepository.getPetById →
  /// PetDetailScreen, même chemin que onViewPetDetails). Reçoit l'id de
  /// l'animal tapé. Null ⇒ la bande animaux n'est pas cliquable.
  final void Function(String petId)? onPetTap;

  /// 08/12 (ZOE, lot C, §3) — vue prestataire : « Écrire à [prénom] » ouvre
  /// (ou retrouve) la conversation avec le propriétaire de l'annonce, à côté
  /// de l'action métier « Proposer mon service ». Null ⇒ pas de bouton.
  final VoidCallback? onMessageOwner;

  /// Ouverture de la conversation en cours (bouton inerte).
  final bool isMessageOwnerLoading;

  const PetPostCard({
    super.key,
    required this.userName,
    required this.userEmail,
    this.userAvatar,
    required this.petImages, // Changed to list
    this.postBody,
    this.petName,
    this.serviceTypes,
    this.dateRange,
    this.location,
    this.isNetworkImage = false,
    required this.likeCount,
    required this.commentCount,
    this.isLiked = false,
    this.onLike,
    this.onComment,
    this.onShare,
    this.onDelete,
    this.onEdit,
    this.onViewPetDetails,
    this.onSendRequest,
    this.isRequestLoading = false,
    this.requestButtonText,
    this.isCancelRequest = false,
    this.onBlockUser,
    this.onReportPost,
    this.priceEstimate,
    this.priceHint,
    this.priceHintTitle,
    this.onPriceHintTap,
    this.viewerRole,
    this.isReserved = false,
    this.ownerViewOfOwnPost = false,
    this.reservedProviderRole,
    this.pets,
    this.ownerBio,
    this.serviceLocation,
    this.placeChosen = false,
    this.placeSentence = '',
    this.meetingPoint,
    this.meetingPointHidden = false,
    this.onAddPetPhoto,
    this.chosenMe655,
    this.chosenAwaitingPay0912,
    this.budgetLabel = '',
    this.hoursLabel = '',
    this.ownerNoCar = false,
    this.foodProvided,
    this.fromRateLabel = '',
    this.publishedLabel,
    this.distanceLabel,
    this.walkDurationMinutes,
    this.walkTimesPerDay,
    this.serviceTime,
    this.onOwnerTap,
    this.ownerVerified = false,
    this.onPetTap,
    this.onMessageOwner,
    this.isMessageOwnerLoading = false,
    // v23.1 part 116 — Daniel : "sitter et walker aussi vois que lannonce
    // et booster et en haut". Quand isOwnerBoosted=true, on affiche un
    // ruban "🚀 Urgent" en haut de la card pour attirer l'œil.
    this.isOwnerBoosted = false,
    this.ownerBoostTier,
    this.applyDuration661 = '',
    this.applyGain661 = '',
    this.applyGainNote661 = '',
    this.applyBarShown661 = false,
    this.onTrackApplication661,
    this.confirmApply661,
  });

  /// 661 — durée lisible (« 45 min », « 3 jours ») pour le résumé du haut.
  final String applyDuration661;

  /// 661 — montant « Tu touches » déjà formaté, fourni par l'écran (chiffre du
  /// serveur quand il est connu). Vide ⇒ repli sur [priceEstimate].
  final String applyGain661;

  /// 661 — sous-titre du montant (« Prix fixé par le propriétaire… ») ; '' =
  /// « Montant net pour toi ».
  final String applyGainNote661;

  /// 661 — l'écran affiche la barre fixe « Postuler » : un seul bouton par
  /// étape, celui du pied de carte disparaît (favori et partage restent).
  final bool applyBarShown661;

  /// 661 — « Suivre dans Réservations » après l'envoi. Null ⇒ pas de bouton.
  final VoidCallback? onTrackApplication661;

  /// 661 — feuille courte de candidature AVANT l'envoi (montant, suite). Rend
  /// true pour envoyer. Null ⇒ envoi direct (comportement d'avant).
  final Future<bool> Function()? confirmApply661;

  /// 661 — fiche prestataire lisible (résumé, détails repliés, « Postuler »).
  bool get _apply661 => Apply661.on && _isProviderView;

  /// 661 — « Tu touches » : l'écran d'abord, sinon l'estimation reçue.
  String get _gain661 {
    if (applyGain661.trim().isNotEmpty) return applyGain661.trim();
    final e = priceEstimate;
    if (e == null || e.isZero || e.net <= 0) return '';
    return CurrencyHelper.formatCompact(e.currency, e.net);
  }

  /// 661 — « Paris · à 2 km » (zone et distance).
  String get _where661 => <String>[(location ?? '').trim(), (distanceLabel ?? '').trim()]
      .where((x) => x.isNotEmpty)
      .join(' · ');

  /// v23.1 part 116 — owner boost annotation (du backend listPosts).
  final bool isOwnerBoosted;
  final String? ownerBoostTier;

  /// v425 — maquettes 221/223/224 : la carte prend la couleur du RÔLE qui la
  /// regarde — orange (owner sur sa propre annonce), vert (promeneur), bleu
  /// (pet-sitter). Avant tout était orange même côté walker/sitter.
  Color get _accent {
    switch (viewerRole) {
      case 'walker':
        return const Color(0xFF078A3C);
      case 'sitter':
        return const Color(0xFF2B6AFD);
      default:
        return AppColors.primaryColor;
    }
  }

  /// v442 — true quand un prestataire (promeneur / pet-sitter) consulte le
  /// détail d'une annonce owner. Pilote les variantes maquettes (grille
  /// Durée/Fréquence vs Animaux/Service, titre caractère, gain « PawMap 10% »).
  bool get _isWalkerView => (viewerRole ?? '').toLowerCase() == 'walker';
  bool get _isSitterView => (viewerRole ?? '').toLowerCase() == 'sitter';
  bool get _isProviderView => _isWalkerView || _isSitterView;

  /// 640 (PAM) — habillage des maquettes de Daniel, UNIQUEMENT pour la carte
  /// vue par le gardien / le promeneur (liseré à la couleur du rôle, pastille
  /// contour, puces carrées, panneau de l'animal). Aucune action ne change.
  /// `kProviderHome640 = false` → rendu d'avant.
  bool get _dress640 => kProviderHome640 && _isProviderView;

  // ── v569 — en-tête, pastille de type et bouton principal ─────────────────

  /// Ligne de contexte sous le nom du propriétaire :
  /// « Paris · 2 km de vous · il y a 3 h ». Les morceaux absents sautent ;
  /// s'il n'en reste aucun on retombe sur le libellé de rôle.
  String get _headerMetaLabel {
    final parts = <String>[];
    final loc = (location ?? '').trim();
    final dist = (distanceLabel ?? '').trim();
    final pub = (publishedLabel ?? '').trim();
    // 661 — la zone et la distance vivent dans le résumé, une seule fois.
    if (!_apply661 && loc.isNotEmpty) parts.add(loc);
    if (!_apply661 && dist.isNotEmpty) parts.add(dist);
    if (pub.isNotEmpty) parts.add(pub);
    if (parts.isEmpty) return 'role_pet_owner'.tr;
    return parts.join(' · ');
  }

  /// Description libre de l'annonce, déjà localisée. Vide ⇒ bloc masqué.
  // 655 (P3-22) — le texte par défaut « Demande de réservation » ne fait pas un bloc.
  String get _descriptionText => isDefaultPostBody655(postBody) ? '' : _localizePostBody((postBody ?? '').trim());

  /// Pastille du TYPE de demande affichée à droite de l'en-tête (garde /
  /// promenade / visite). Null quand l'annonce ne porte aucun service.
  Widget? get _requestTypeChip {
    final raw = (serviceTypes ?? '').toLowerCase().trim();
    if (raw.isEmpty) return null;
    if (raw.contains('visit') ||
        raw.contains('visite') ||
        raw.contains('drop_in') ||
        raw.contains('visita') ||
        raw.contains('besuch')) {
      return PostTypeChip(
        icon: Icons.door_front_door_outlined,
        label: 'post569_type_visit'.tr,
        color: const Color(0xFFE28800),
        outlined: _dress640,
      );
    }
    final walkColor = const Color(0xFF078A3C);
    final sitColor = const Color(0xFF2B6AFD);
    final serviceColor = _serviceTextColor;
    if (serviceColor == walkColor) {
      return PostTypeChip(
        icon: Icons.directions_walk_rounded,
        label: 'post569_type_walk'.tr,
        color: walkColor,
        outlined: _dress640,
      );
    }
    if (serviceColor == sitColor) {
      return PostTypeChip(
        icon: Icons.home_rounded,
        label: 'post569_type_sitting'.tr,
        color: sitColor,
        outlined: _dress640,
      );
    }
    return PostTypeChip(
      icon: Icons.pets_rounded,
      label: 'post569_type_generic'.tr,
      color: _accent,
      outlined: _dress640,
    );
  }

  /// 655 — prénom du propriétaire (jamais prénom + nom).
  String get _ownerFirst655 {
    final n = userName.trim();
    return n.isEmpty ? '' : n.split(RegExp(r'\s+')).first;
  }

  /// Retour haptique au moment où le prestataire propose son service. Le
  /// callback métier [onSendRequest] n'est ni remplacé ni enveloppé d'une
  /// condition : il est simplement appelé ensuite.
  Future<void> _tapSendRequest() async {
    HapticFeedback.selectionClick();
    // 661 — postuler : la feuille courte d'abord (montant, suite) ; retirer
    // sa candidature reste direct, comme avant.
    if (_apply661 && !isCancelRequest && confirmApply661 != null) {
      final ok = await confirmApply661!();
      if (!ok) return;
    }
    onSendRequest?.call();
  }

  /// LE bouton principal du prestataire, et ses états :
  ///   • disponible     → pilule pleine, couleur du rôle, « Proposer mon service »
  ///   • envoi en cours → petit indicateur DANS la pilule, non cliquable
  ///   • demande envoyée→ pilule en contour couleur du rôle (l'appui annule,
  ///                      comme avant : le libellé reste celui de l'appelant)
  ///   • déjà réservé   → pilule grise inerte
  Widget _buildProviderCta() {
    // v18.5 — #18 : annonce déjà prise ⇒ aucune candidature possible.
    if (chosenMe655 != null && _isProviderView) {
      // Lot 10 — pas une pilule « désactivée » (grise, texte coupé) : un
      // bandeau teinté couleur du rôle, sur 2 lignes si besoin.
      return Builder(builder: (context) {
        return Container(
          key: const ValueKey<String>('post655_chosen_me'),
          padding: EdgeInsets.symmetric(horizontal: 12.w, vertical: 10.h),
          decoration: BoxDecoration(
            color: AppColors.softTint(_accent, 0.10),
            borderRadius: BorderRadius.circular(14.r),
            border: Border.all(color: _accent.withValues(alpha: 0.35)),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              Row(
                children: <Widget>[
                  Icon(Icons.celebration_rounded, size: 18.sp, color: AppColors.accentOn(context, _accent)),
                  SizedBox(width: 8.w),
                  Expanded(
                    child: InterText(
                      text: 'lot10_kept'.tr.nom667('{name}',
                          chosenMe655!.isNotEmpty ? chosenMe655! : 'ux651_owner_fallback'.tr),
                      fontSize: 13,
                      fontWeight: FontWeight.w700,
                      color: AppColors.accentOn(context, _accent),
                      maxLines: 2,
                    ),
                  ),
                ],
              ),
              // 09/12 (lot E) — grammaire commune : acceptée + attente du
              // paiement, puis « Réservation payée ».
              if (chosenAwaitingPay0912 != null) ...<Widget>[
                SizedBox(height: 8.h),
                StatusChips0912(
                  key: const ValueKey<String>('st0912_post_card_status'),
                  labels: providerPostStatus0912(
                    chosenAwaitingPay: chosenAwaitingPay0912!,
                    kept: true,
                    reserved: false,
                    sent: true,
                    otherChosen: false,
                  ),
                  expand: false,
                  dense: true,
                ),
              ],
            ],
          ),
        );
      });
    }
    if (isReserved) {
      return PostPill(
        label: 'post569_already_taken'.tr,
        color: AppColors.grey500Color,
        icon: Icons.lock_rounded,
        style: PostPillStyle.ghost,
      );
    }
    // 661 — la barre fixe porte « Postuler » (et son « Envoi… ») : pas de
    // second bouton dans le pied de carte. Retirer sa candidature reste ici.
    if (_apply661 && applyBarShown661 && !isCancelRequest) {
      return const SizedBox.shrink(key: ValueKey<String>('apply661_card_apply_hidden'));
    }
    if (isRequestLoading) {
      return PostPill(
        label: isCancelRequest
            ? 'request_cancel_button_cancelling'.tr
            : 'post569_sending'.tr,
        color: _accent,
        isLoading: true,
      );
    }
    if (isCancelRequest && kAfterApply655 && _isProviderView) {
      // 655 (audit ZOE n°15) — plus de pilule « Annuler la demande » cochée
      // en vert (on croyait à une action réussie) : un lien discret, loin du
      // pouce, couleur brun doux.
      return Semantics(
        button: true,
        child: InkWell(
          key: const ValueKey<String>('post655_withdraw'),
          borderRadius: BorderRadius.circular(10.r),
          onTap: _tapSendRequest,
          child: Padding(
            padding: EdgeInsets.symmetric(horizontal: 8.w, vertical: 12.h),
            child: InterText(
              text: 'post655_withdraw'.tr,
              fontSize: 12.5,
              fontWeight: FontWeight.w600,
              color: const Color(0xFF8B553F),
            ),
          ),
        ),
      );
    }
    if (isCancelRequest) {
      return PostPill(
        label: requestButtonText ?? 'service_card_cancel'.tr,
        color: _accent,
        icon: Icons.check_circle_rounded,
        style: PostPillStyle.outlined,
        onTap: _tapSendRequest,
      );
    }
    return PostPill(
      key: _apply661 ? const ValueKey<String>('apply661_card_apply') : null,
      label: _apply661 || _isProviderView
          ? 'apply661_apply'.tr // 677 — « Postuler » partout
          : (requestButtonText ?? 'send_request_button'.tr),
      color: _accent,
      icon: Icons.volunteer_activism_rounded,
      onTap: _tapSendRequest,
    );
  }


  @override
  Widget build(BuildContext context) {
    // v23.1 part 116 — bordure rouge + halo subtil pour les posts boostés.
    // v442 — détail prestataire : bordure boost teintée à l'accent du rôle
    // (vert walker / bleu sitter) pour matcher le ruban « BOOST ACTIF ».
    final boostBorderColor =
        _isProviderView ? _accent : const Color(0xFFF5551A);
    // v569 — pastille du type de demande construite UNE fois (évite deux
    // constructions du même widget dans un feed qui défile).
    final typeChip = _requestTypeChip;
    final boostBorder = isOwnerBoosted
        ? Border.all(
            color: boostBorderColor,
            width: 2.w,
          )
        : Border.all(
            // 640 — fin liseré à la couleur du rôle côté prestataire.
            color: _dress640
                ? _accent.withValues(alpha: 0.24)
                : AppColors.divider(context).withValues(alpha: 0.35),
            width: 1.w,
          );
    // v23.1 part 232 — Daniel : "sa surrame le scroll est au ralenti".
    // RepaintBoundary isole chaque card du repaint des voisins quand on
    // scrolle. Sur Oppo low-end : gros gain de fluidite scroll feed.
    // 667 — maquettes « accueils v2 » : carte crème très ronde, ombre douce
    // teintée du profil, sans contour (sauf le cadre d'une annonce boostée).
    final BorderRadius shellR = BorderRadius.circular(D667.rCard);
    return RepaintBoundary(
      child: Container(
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        color: D667.card(context),
        borderRadius: shellR,
        border: isOwnerBoosted ? boostBorder : null,
        boxShadow: D667.cardShadow(context, ownerViewOfOwnPost ? AppColors.ownerAccent : _accent),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // v23.1 part 116 — Ruban "🚀 URGENT" en haut pour les posts dont
          // l'owner a un boost actif. Plus le tier est haut, plus c'est
          // explicite (Platinum = "URGENT — Boost Platinum").
          if (isOwnerBoosted) _buildUrgentBanner(),
          // Header with profile info
          Container(
            padding: EdgeInsets.fromLTRB(14.w, 14.h, 10.w, 12.h),
            decoration: BoxDecoration(
              // v569 — en-tête sobre : la bande grise disparaît. Seule « Ma
              // publication » (owner sur son propre post) garde un voile
              // orange pâle pour se distinguer du feed.
              // 661 (PAM, 2e passe) — plus de voile rose : en-tête sur la
              // surface de la carte, séparé par un filet.
              color: Colors.transparent,
              border: ownerViewOfOwnPost
                  ? Border(bottom: BorderSide(color: U661.line(context)))
                  : null,
              borderRadius: BorderRadius.only(
                topLeft: isOwnerBoosted
                    ? Radius.zero
                    : Radius.circular(PostCardKit.cardRadius.r),
                topRight: isOwnerBoosted
                    ? Radius.zero
                    : Radius.circular(PostCardKit.cardRadius.r),
              ),
            ),
            child: Row(
              children: [
                // #107 — en-tête (avatar + nom) cliquable côté prestataire :
                // ouvre le profil propriétaire en lecture seule. Quand
                // onOwnerTap est null (owner sur « Mes publications »), le
                // GestureDetector reste inerte (pas d'onTap).
                Expanded(
                  child: GestureDetector(
                    behavior: HitTestBehavior.opaque,
                    onTap: onOwnerTap,
                    child: Row(
                      children: [
                // v442 — avatar + pastille « vérifié » colorée au rôle
                // (maquettes walker vert / sitter bleu) pour le détail
                // prestataire ; sinon l'avatar simple (owner / feed).
                Stack(
                  clipBehavior: Clip.none,
                  children: [
                    // v569 — avatar 40 px (anneau fin à la couleur du rôle).
                    CircleAvatar(
                      radius: 20.r,
                      backgroundColor: _apply661 ? U661.line(context) : AppColors.softTint(_accent, 0.22),
                      // 663 (D4 du contrôle de ZOE, PAM) — propriétaire SANS photo : son initiale sur le fond
                      // teinté de son profil (rouge propriétaire), comme les autres avatars de l'app. Avant :
                      // l'image `assets/icons/placeholder.jpg`, un rond GRIS (204, 204, 204) — le gris est interdit.
                      child: (userAvatar != null && userAvatar!.isNotEmpty)
                          ? CircleAvatar(
                              onBackgroundImageError: netImageOnError620, // 620
                              radius: 18.r,
                              // Photo illisible : un disque teinté, jamais la couleur par défaut du thème.
                              backgroundColor: G662.quiet(context, accent: kOwnerAvatarTint663),
                              // v23.1 part 243 round 3 — perf : NetworkImage brut
                              // decode le bitmap pleine resolution serveur (~5-10 MB
                              // pour un avatar 50px). CachedNetworkImageProvider + maxWidth
                              // limite a un thumbnail 150px = ~30 KB.
                              backgroundImage: CachedNetworkImageProvider(userAvatar!, maxWidth: 150),
                            )
                          : Avatar662(
                              key: const ValueKey<String>('aff663_owner_initial'),
                              initial: ownerInitial663(userName),
                              accent: kOwnerAvatarTint663,
                              size: 36.r,
                            ),
                    ),
                    if (_isProviderView && ownerVerified)
                      Positioned(
                        key: const ValueKey<String>('post667_owner_verified'),
                        right: -1.w,
                        bottom: -1.h,
                        child: Container(
                          padding: EdgeInsets.all(2.w),
                          decoration: BoxDecoration(
                            color: AppColors.card(context),
                            shape: BoxShape.circle,
                          ),
                          child: Icon(
                            Icons.verified_rounded,
                            size: 15.sp,
                            color: _accent,
                          ),
                        ),
                      ),
                  ],
                ),
                SizedBox(width: 12.w),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      // 655 (lot 6) — jamais « Camille … » : le prénom
                      // seul quand la place manque.
                      // Lot 10 (BOB) — la pastille « Réservé » ne partage
                      // plus la ligne du prénom (en allemand, « Reserviert »
                      // + « Betreuung » le faisaient rétrécir) : elle ouvre
                      // la ligne de contexte, le prénom garde toute sa taille.
                      NameText655(
                        userName,
                        key: const ValueKey<String>('post_card_owner_name'),
                        fontSize: 15,
                        fontWeight: FontWeight.w700,
                        color: AppColors.textPrimary(context),
                      ),
                      SizedBox(height: 2.h),
                      // v569 — une SEULE ligne de contexte sous le nom :
                      // « ville · 2 km de vous · il y a 3 h ». Les morceaux
                      // absents disparaissent ; s'il n'en reste aucun on
                      // retombe sur le libellé de rôle « Propriétaire ».
                      Row(
                        children: [
                          if (isReserved) ...[
                            _buildReservedBadge(),
                            SizedBox(width: 6.w),
                          ],
                          Expanded(
                            child: OneLine657(child: InterText(
                              text: _headerMetaLabel,
                              fontSize: 11.sp,
                              fontWeight: FontWeight.w500,
                              color: AppColors.textSecondary(context),
                              maxLines: 1,
                            )),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
                      ],
                    ),
                  ),
                ),
                // v569 — la pastille du TYPE de demande (garde / promenade /
                // visite) remplace les icônes d'action dans l'en-tête ;
                // « Modifier » et « Supprimer » descendent dans la rangée
                // basse, au même langage que le bouton principal.
                if (typeChip != null && !_apply661) ...[
                  SizedBox(width: 8.w),
                  typeChip,
                ],
                if (onBlockUser != null || onReportPost != null)
                  PopupMenuButton<String>(
                    icon: Icon(Icons.more_vert, size: 20.sp, color: AppColors.textSecondary(context)),
                    tooltip: 'post_more_options'.tr,
                    onSelected: (value) {
                      if (value == 'block' && onBlockUser != null) {
                        onBlockUser!();
                      } else if (value == 'report' && onReportPost != null) {
                        onReportPost!();
                      }
                    },
                    itemBuilder: (context) => [
                      if (onBlockUser != null)
                        PopupMenuItem<String>(
                          value: 'block',
                          child: Row(
                            children: [
                              Icon(Icons.block, color: AppColors.errorColor, size: 18.sp),
                              SizedBox(width: 8.w),
                              Text('post_action_block_user'.tr),
                            ],
                          ),
                        ),
                      if (onReportPost != null)
                        PopupMenuItem<String>(
                          value: 'report',
                          child: Row(
                            children: [
                              Icon(Icons.flag_outlined, color: AppColors.textSecondary(context), size: 18.sp),
                              SizedBox(width: 8.w),
                              Text('post_action_report'.tr),
                            ],
                          ),
                        ),
                    ],
                  ),
              ],
            ),
          ),

          // v425 — maquette 221 : grande photo bannière (1re photo) + badge
          // "N photos", tap → galerie plein écran. Remplace l'ancienne grille.
          // v442 — masquée pour le détail prestataire (maquettes walker/sitter)
          // où les photos vivent dans la bande animaux ; conservée pour
          // owner / feed.
          // 661 — dès le premier écran : animal, service, date et heure,
          // durée, zone, « Tu touches », consigne à connaître.
          if (_apply661)
            Padding(
              padding: EdgeInsets.fromLTRB(16.w, 4.h, 16.w, 4.h),
              child: ApplyFacts661(
                accent: _accent,
                pets: pets ?? const <PostPet>[],
                service: (serviceTypes ?? '').trim(),
                date: (dateRange ?? '').trim(),
                time: (serviceTime ?? '').trim(),
                duration: applyDuration661,
                where: _where661,
                place: placeSentence,
                gain: _gain661,
                hint: _gain661.isEmpty ? (priceHint ?? '').trim() : '',
                gainNote: applyGainNote661,
                onHintTap: onPriceHintTap,
                onPetTap: (pets ?? const <PostPet>[]).isNotEmpty && onPetTap != null
                    ? () => onPetTap!(pets!.first.id)
                    : onViewPetDetails,
              ),
            ),
          if (_petSheets655) ...[
            Padding(
              padding: EdgeInsets.fromLTRB(16.w, _apply661 ? 0 : 12.h, 16.w, 0),
              child: _apply661
                  // 661 — la fiche de l'animal en UN appui (repliée).
                  ? Collapsible661(
                      key: const ValueKey<String>('apply661_pet_sheets'),
                      title: 'apply661_pet_sheet'.tr.nom667('{pet}',
                          pets!.map((p) => p.petName.trim()).where((n) => n.isNotEmpty).join(', ').isNotEmpty
                              ? pets!.map((p) => p.petName.trim()).where((n) => n.isNotEmpty).join(', ')
                              : (_isProviderView ? 'pet_any677' : 'bh0812_pet_fallback').tr),
                      icon: Icons.pets_rounded,
                      accent: _accent,
                      child: PetSheets655(
                        pets: pets!,
                        accent: _accent,
                        onAddPhoto: null,
                      ),
                    )
                  : PetSheets655(
                      pets: pets!,
                      accent: ownerViewOfOwnPost ? kPetOwnerRed655 : _accent,
                      onAddPhoto: ownerViewOfOwnPost ? onAddPetPhoto : null,
                    ),
            ),
            // Seulement quand le LIEU est le point de rendez-vous masqué (pas
            // une garde chez le propriétaire, que le serveur marque aussi).
            if (_isProviderView && meetingPointHidden &&
                _localizedServiceLocation(serviceLocation ?? '') == 'mp655_after_booking'.tr)
              Padding(
                key: const ValueKey<String>('lot10_where_when'),
                padding: EdgeInsets.fromLTRB(16.w, 4.h, 16.w, 0),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    PoppinsText(
                      text: 'lot10_where_when'.tr,
                      fontSize: 15,
                      fontWeight: FontWeight.w800,
                      color: AppColors.textPrimary(context),
                    ),
                    SizedBox(height: 8.h),
                    MeetingAfterBooking655(accent: _accent),
                  ],
                ),
              ),
          ] else if (petImages.isNotEmpty && !_isProviderView)
            Padding(
              padding: EdgeInsets.fromLTRB(16.w, 12.h, 16.w, 0),
              child: _buildHeroBanner(context),
            )
          else
            SizedBox(height: 4.h),

          // v420/v425 — maquette : bande des animaux (avatar + nom + nb de
          // photos + ›) puis carte "Caractère des animaux".
          if (pets != null && pets!.isNotEmpty && !_petSheets655) ...[
            SizedBox(height: 14.h),
            _buildPetsStrip(context),
          ],
          // v442 — owner / feed : la carte « Caractère des animaux » reste
          // AVANT la grille (comportement historique). Côté prestataire elle
          // passe APRÈS la grille (cf. bloc réservation ci-dessous, maquettes).
          if (_hasCharacterData && !_isProviderView && !_petSheets655)
            Padding(
              padding: EdgeInsets.fromLTRB(16.w, 12.h, 16.w, 0),
              child: _buildCharacterCard(context),
            ),

          if ((postBody ?? '').trim().isNotEmpty ||
              (petName ?? '').trim().isNotEmpty ||
              (serviceTypes ?? '').trim().isNotEmpty ||
              (dateRange ?? '').trim().isNotEmpty ||
              (location ?? '').trim().isNotEmpty)
            Padding(
              padding: EdgeInsets.fromLTRB(16.w, 12.h, 16.w, 8.h),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // 661 — fiche prestataire : la consigne du propriétaire reste
                  // visible ; tout le reste (grille, caractère, à propos,
                  // détail du prix) en UN appui, « Tous les détails ».
                  if (_apply661) ...[
                    if (_hasImportantInfo) ...[
                      _buildImportantInfoCard(context),
                      SizedBox(height: 4.h),
                    ],
                    Collapsible661(
                      key: const ValueKey<String>('apply661_details'),
                      title: 'apply661_details'.tr,
                      openTitle: 'apply661_hide_details'.tr,
                      icon: Icons.list_alt_rounded,
                      accent: _accent,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          PostBlock(
                            accent: _accent,
                            title: 'post569_essentials'.tr,
                            titleIcon: Icons.checklist_rounded,
                            trailing: _buildRequestStatusBadge(context),
                            borderColor: _accent.withValues(alpha: 0.28),
                            child: _buildReservationGrid(context),
                          ),
                          if (_hasCharacterData && !_petSheets655) ...[
                            SizedBox(height: 10.h),
                            _buildCharacterCard(context),
                          ],
                          if ((ownerBio ?? '').trim().isNotEmpty) ...[
                            SizedBox(height: 10.h),
                            _buildAboutOwner(context),
                          ],
                          if (priceEstimate != null && !priceEstimate!.isZero) ...[
                            SizedBox(height: 10.h),
                            _buildPriceBlock(context, priceEstimate!),
                          ],
                        ],
                      ),
                    ),
                  ] else ...[
                    // v569 — « L'essentiel » : 2-3 puces à icônes (dates,
                    // animaux, service…) au lieu d'une grille 3 colonnes qui
                    // débordait en allemand et en polonais. Mêmes données,
                    // mêmes libellés, lecture d'un coup d'œil.
                    PostBlock(
                      accent: _accent,
                      title: 'post569_essentials'.tr,
                      titleIcon: Icons.checklist_rounded,
                      trailing: _buildRequestStatusBadge(context),
                      borderColor: _accent.withValues(alpha: 0.28),
                      child: _buildReservationGrid(context),
                    ),
                    // v569 — la description de l'annonce quitte la grille pour
                    // un bloc propre, clampé à 3 lignes avec « Voir plus ».
                    // Côté prestataire elle reste dans « Informations
                    // importantes » (mise en page à puces existante).
                    if (!_isProviderView && _descriptionText.isNotEmpty) ...[
                      SizedBox(height: 10.h),
                      PostBlock(
                        accent: _accent,
                        title: 'post569_description'.tr,
                        titleIcon: Icons.notes_rounded,
                        background: AppColors.inputFill(context),
                        borderColor:
                            AppColors.divider(context).withValues(alpha: 0.35),
                        child: PostExpandableText(
                          text: _descriptionText,
                          moreLabel: 'post569_see_more'.tr,
                          lessLabel: 'post569_see_less'.tr,
                          accent: _accent,
                        ),
                      ),
                    ],
                    // v442 — détail prestataire (maquettes) : la carte caractère
                    // (« À propos de la promenade » walker / « Caractère de vos
                    // animaux » sitter) vient APRÈS la grille, puis « 📋
                    // Informations importantes ».
                    // Lot 10 — déjà dans la « Fiche de Rex » en tête : pas en double.
                    if (_isProviderView && _hasCharacterData && !_petSheets655) ...[
                      SizedBox(height: 10.h),
                      _buildCharacterCard(context),
                    ],
                    if (_hasImportantInfo) ...[
                      SizedBox(height: 10.h),
                      _buildImportantInfoCard(context),
                    ],
                    // v420 — "À propos de moi" du propriétaire (maquette).
                    if ((ownerBio ?? '').trim().isNotEmpty) ...[
                      SizedBox(height: 10.h),
                      _buildAboutOwner(context),
                    ],
                    if (priceEstimate != null && !priceEstimate!.isZero) ...[
                      SizedBox(height: 10.h),
                      _buildPriceBlock(context, priceEstimate!),
                    ] else if ((priceHint ?? '').trim().isNotEmpty) ...[
                      // 646 — pas de tarif pour ce service : la phrase qui dit
                      // quoi faire, à la place du gain.
                      SizedBox(height: 10.h),
                      _buildPriceHint646(context),
                    ],
                  ],
                  // v569 — « Voir les animaux » devient un secondaire pleine
                  // largeur ; LE bouton principal du prestataire vit
                  // désormais dans la rangée d'actions, en bas de la carte.
                  if (onViewPetDetails != null) ...[
                    SizedBox(height: 10.h),
                    SizedBox(
                      width: double.infinity,
                      child: PostSecondaryButton(
                        // v442 — maquettes : « 🐾 Voir les détails du chien »
                        // (promenade 1 chien) / « 🐾 Voir les animaux »
                        // (sitter) ; sinon libellé générique.
                        icon: Icons.pets_rounded,
                        label: _isWalkerView
                            ? 'post_view_dog_details'.tr
                            : _isSitterView
                                ? 'post_view_pets'.tr
                                : 'sitter_post_pet_details'.tr,
                        color: _accent,
                        onTap: onViewPetDetails,
                      ),
                    ),
                  ],
                  // 08/12 (ZOE, lot C) — écrire au propriétaire depuis
                  // l'annonce (le fil est le même que depuis son profil).
                  if (onMessageOwner != null && _isProviderView) ...[
                    SizedBox(height: 8.h),
                    SizedBox(
                      width: double.infinity,
                      child: PostSecondaryButton(
                        key: const Key('post0812_message_owner'),
                        icon: Icons.chat_bubble_rounded,
                        label: 'c0812_write_to'.tr.nom667('{name}',
                            _ownerFirst655.isEmpty
                                ? 'common_user'.tr
                                : _ownerFirst655),
                        color: _accent,
                        onTap: isMessageOwnerLoading ? null : onMessageOwner,
                      ),
                    ),
                  ],
                  // v442 — note rassurante sous les CTA (maquettes) :
                  // « 🛡️ Le propriétaire examinera votre profil… ».
                  if (onSendRequest != null &&
                      _isProviderView &&
                      !isReserved &&
                      chosenMe655 == null &&
                      !isCancelRequest) ...[
                    SizedBox(height: 8.h),
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Icon(Icons.shield_outlined,
                            size: 13.sp,
                            color: AppColors.textSecondary(context)),
                        SizedBox(width: 6.w),
                        Expanded(
                          child: InterText(
                            text: 'post_apply_review_note'.tr,
                            fontSize: 11.sp,
                            fontWeight: FontWeight.w500,
                            color: AppColors.textSecondary(context),
                            maxLines: 3,
                          ),
                        ),
                      ],
                    ),
                  ],
                ],
              ),
            ),

          // v569 — rangée d'actions unique, lisible d'un coup d'œil :
          // à GAUCHE « j'aime » et « partager » en boutons-icônes discrets
          // (44 px, compteur à côté), à DROITE LE bouton principal du
          // prestataire (pilule pleine à la couleur de SON rôle).
          Padding(
            padding: EdgeInsets.symmetric(horizontal: 16.w),
            child: Divider(
              height: 1,
              color: AppColors.divider(context).withValues(alpha: 0.25),
            ),
          ),
          Padding(
            padding: EdgeInsets.fromLTRB(10.w, 4.h, 12.w, 0),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // État « Demande envoyée ✓ » : le prestataire sait que sa
                // candidature est partie ; la pilule à droite reste l'action
                // (annuler), exactement comme avant.
                // 661 — « Candidature envoyée », statut, prochaine étape et
                // « Suivre dans Réservations ».
                if (_apply661 &&
                    onSendRequest != null &&
                    isCancelRequest &&
                    !isRequestLoading &&
                    !isReserved &&
                    chosenMe655 == null)
                  Padding(
                    key: const ValueKey<String>('apply661_card_sent'),
                    padding: EdgeInsets.only(left: 6.w, top: 8.h, bottom: 2.h),
                    child: ApplySent661(
                      accent: _accent,
                      ownerFirst: _ownerFirst655,
                      onTrack: onTrackApplication661,
                    ),
                  )
                else if (onSendRequest != null &&
                    isCancelRequest &&
                    !isRequestLoading &&
                    !isReserved &&
                    // Lot 10 — déjà retenu : plus « Camille compare les profils ».
                    chosenMe655 == null &&
                    kAfterApply655 &&
                    _isProviderView)
                  // 655 (audit ZOE n°15) — ce qui se passe ensuite.
                  Container(
                    key: const ValueKey<String>('post655_next'),
                    width: double.infinity,
                    margin: EdgeInsets.only(left: 6.w, top: 8.h, bottom: 2.h),
                    padding: EdgeInsets.symmetric(horizontal: 12.w, vertical: 10.h),
                    decoration: BoxDecoration(
                      color: AppColors.softTint(_accent, 0.09),
                      borderRadius: BorderRadius.circular(14.r),
                      border: Border.all(color: _accent.withValues(alpha: 0.28)),
                    ),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Icon(Icons.rocket_launch_rounded, size: 18.sp, color: AppColors.accentOn(context, _accent)),
                        SizedBox(width: 8.w),
                        Expanded(
                          child: InterText(
                            text: 'post655_next'.tr.nom667('{name}', _ownerFirst655),
                            fontSize: 13,
                            fontWeight: FontWeight.w600,
                            color: AppColors.textPrimary(context),
                          ),
                        ),
                      ],
                    ),
                  )
                else if (onSendRequest != null &&
                    isCancelRequest &&
                    !isRequestLoading &&
                    !isReserved &&
                    // 09/12 (lot E) — retenue : jamais « Candidature envoyée ».
                    chosenMe655 == null)
                  Padding(
                    padding: EdgeInsets.only(left: 6.w, top: 6.h),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(Icons.check_circle_rounded,
                            size: 13.sp, color: _accent),
                        SizedBox(width: 5.w),
                        InterText(
                          text: 'post655_applied'.tr,
                          fontSize: 11.sp,
                          fontWeight: FontWeight.w700,
                          color: _accent,
                        ),
                      ],
                    ),
                  ),
                Row(
                  children: [
                    // v442 — côté prestataire « j'aime » sert de favori
                    // (icône signet, libellé « Sauvegarder »).
                    PostIconAction(
                      icon: _isProviderView
                          ? (isLiked
                              ? Icons.bookmark_rounded
                              : Icons.bookmark_border_rounded)
                          : (isLiked
                              ? Icons.favorite_rounded
                              : Icons.favorite_border_rounded),
                      color: _apply661
                          ? U661.soft(context)
                          : _isProviderView
                          ? _accent
                          : const Color(0xFFE63131),
                      tooltip: _isProviderView
                          ? 'post_action_save'.tr
                          : 'post_action_like'.tr,
                      count: _isProviderView ? null : likeCount,
                      isActive: isLiked,
                      onTap: onLike,
                    ),
                    SizedBox(width: 2.w),
                    PostIconAction(
                      icon: Icons.ios_share_rounded,
                      // v446 — Daniel : « Partager » en ROSE sur Ma
                      // publication ; couleur de rôle en vue prestataire.
                      color: _isProviderView
                          ? _accent
                          : const Color(0xFFFC4D7F),
                      tooltip: 'post_action_share'.tr,
                      onTap: onShare,
                    ),
                    if (onSendRequest != null)
                      Expanded(
                        child: Align(
                          alignment: Alignment.centerRight,
                          child: _buildProviderCta(),
                        ),
                      ),
                  ],
                ),
                // v569 — côté propriétaire, « Modifier » et « Supprimer »
                // quittent l'en-tête et parlent le même langage que le
                // bouton principal : secondaire en contour, destructif en
                // texte rouge. Les callbacks et la condition isReserved
                // (annonce déjà prise ⇒ non modifiable) sont inchangés.
                if (onEdit != null || onDelete != null) ...[
                  SizedBox(height: 4.h),
                  Row(
                    children: [
                      if (onEdit != null)
                        Expanded(
                          child: PostSecondaryButton(
                            icon: Icons.edit_outlined,
                            label: 'post_action_edit'.tr,
                            color: AppColors.ownerAccent, // 667 — rose hors charte retiré
                            onTap: isReserved ? null : onEdit,
                          ),
                        ),
                      if (onEdit != null && onDelete != null)
                        SizedBox(width: 8.w),
                      if (onDelete != null)
                        PostDestructiveButton(
                          icon: Icons.delete_outline_rounded,
                          label: 'post_action_delete'.tr,
                          onTap: onDelete,
                        ),
                    ],
                  ),
                ],
              ],
            ),
          ),
          SizedBox(height: 12.h),
        ],
      ),
      ),
    );
  }

  // ── v420 — maquette "Daniel C" : helpers détail d'annonce ────────────────

  /// Types d'animaux distincts (ex. "Chien, Chat").
  String get _petTypesLabel {
    if (pets == null || pets!.isEmpty) return '';
    final seen = <String>{};
    final labels = <String>[];
    for (final p in pets!) {
      final c = p.category.trim().toLowerCase();
      if (c.isEmpty || seen.contains(c)) continue;
      seen.add(c);
      labels.add(_categoryLabel(c));
    }
    return labels.join(', ');
  }

  String _categoryLabel(String c) {
    switch (c) {
      case 'dog':
        return 'pet_type_dog'.tr;
      case 'cat':
        return 'pet_type_cat'.tr;
      case 'small':
      case 'small_animal':
        return 'pet_type_small'.tr;
      case 'nac':
        return 'pet_type_nac'.tr;
      case 'bird':
        return 'pet_type_bird'.tr;
      default:
        // Lot 10 — « Rabbit » affiché brut : on passe par les mêmes mots que
        // la fiche de l'animal (Lapin, Oiseau, Autre animal…).
        return c.isEmpty ? c : petSpeciesLabel655(c);
    }
  }

  /// v442 — libellé d'âge localisé (« 4 ans » / « 1 an »).
  String _ageLabel(int years) =>
      petYears676(years, years <= 1 ? '$years ${'pet_year_unit'.tr}' : '$years ${'pet_years_unit'.tr}');

  /// v442 — libellé de sexe localisé (Mâle / Femelle). '' si inconnu.
  String _sexLabel(String sex) {
    switch (sex.trim().toLowerCase()) {
      case 'male':
      case 'm':
      case 'mâle':
      case 'macho':
        return 'pet_sex_male'.tr;
      case 'female':
      case 'f':
      case 'femelle':
      case 'hembra':
        return 'pet_sex_female'.tr;
      default:
        return '';
    }
  }

  /// Bande des animaux concernés (maquettes walker/sitter) — avatar + nom
  /// (accent rôle) + race + âge + chip de sexe. Côté propriétaire / feed on
  /// garde la version compacte « Nom • N photos › ».
  Widget _buildPetsStrip(BuildContext context) {
    if (_isProviderView) {
      // v569 — l'IntrinsicHeight qui enveloppait ces Expanded est retiré :
      // règle projet (release Flutter) « jamais Expanded sous IntrinsicHeight ».
      return Padding(
        padding: EdgeInsets.symmetric(horizontal: 16.w),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            for (int i = 0; i < pets!.length; i++) ...[
              if (i > 0) SizedBox(width: 12.w),
              Expanded(
                child: _wrapPetTap(
                  pets![i],
                  // 640 — un seul animal : panneau large avec la photo à
                  // droite. Plusieurs animaux côte à côte : la tuile étroite
                  // d'avant (le panneau n'y tiendrait pas).
                  _dress640 && pets!.length == 1
                      ? _buildPetPanel640(context, pets![i])
                      : _buildPetStripCard(context, pets![i]),
                ),
              ),
            ],
          ],
        ),
      );
    }
    return Padding(
      padding: EdgeInsets.symmetric(horizontal: 16.w),
      child: Wrap(
        spacing: 18.w,
        runSpacing: 10.h,
        children: pets!.map((p) {
          final count = p.photos.length;
          return _wrapPetTap(
            p,
            Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                CircleAvatar(onBackgroundImageError: (p.avatar.isNotEmpty) ? netImageOnError620 : null, 
                  radius: 18.r,
                  backgroundColor: AppColors.softTint(_accent, 0.12),
                  backgroundImage: p.avatar.isNotEmpty
                      ? CachedNetworkImageProvider(p.avatar, maxWidth: 150)
                          as ImageProvider
                      : null,
                  child: p.avatar.isEmpty
                      ? Icon(Icons.pets, size: 16.sp, color: _accent)
                      : null,
                ),
                SizedBox(width: 8.w),
                PawIconWidget(petSpeciesPawIcon(p.category),
                    size: 15.sp, color: _accent),
                SizedBox(width: 4.w),
                InterText(
                  text: p.petName,
                  fontSize: 13.sp,
                  fontWeight: FontWeight.w800,
                  color: AppColors.textPrimary(context),
                ),
                // v470 — Daniel : « l'âge du chien n'apparaît pas ». On affiche
                // l'âge aussi dans la vue compacte (feed owner) si connu.
                if (p.age != null && p.age! > 0) ...[
                  SizedBox(width: 6.w),
                  InterText(
                    text: '• ${_ageLabel(p.age!)}',
                    fontSize: 11.sp,
                    fontWeight: FontWeight.w700,
                    color: AppColors.textPrimary(context),
                  ),
                ],
                // 655 (audit P3-28) — plus de « 0 photo » en rouge : le
                // propriétaire lit « Ajoute une photo » (le nom tapé ouvre la
                // fiche de l'animal) ; le prestataire ne voit rien.
                if (count > 0) ...[
                  SizedBox(width: 6.w),
                  InterText(
                    text: count == 1
                        ? '• $count ${'post_photos_count_one'.tr}'
                        : '• $count ${'post_photos_count'.tr}',
                    fontSize: 11.sp,
                    fontWeight: FontWeight.w600,
                    color: _accent,
                  ),
                ] else if (!_isProviderView) ...[
                  SizedBox(width: 6.w),
                  Icon(Icons.add_a_photo_outlined,
                      key: const ValueKey<String>('post655_add_photo'),
                      size: 13.sp, color: AppColors.textSecondary(context)),
                  SizedBox(width: 3.w),
                  Flexible(
                    child: OneLine657(child: Text(
                      'post655_add_photo'.tr,
                      maxLines: 1,
                      style: TextStyle(
                        fontSize: 11.sp,
                        fontWeight: FontWeight.w700,
                        color: AppColors.textSecondary(context),
                        decoration: TextDecoration.underline,
                      ),
                    )),
                  ),
                ],
                // v449 — Daniel : enlever la petite flèche (chevron) à côté de
                // « Nom • N photo » sur la publication.
              ],
            ),
          );
        }).toList(),
      ),
    );
  }

  /// DEEP WORK — rend un élément de la bande animaux cliquable → ouvre la fiche
  /// de l'animal tapé via [onPetTap]. Si onPetTap est null ou l'animal n'a pas
  /// d'id, l'élément reste inerte (pas de feedback tactile).
  Widget _wrapPetTap(PostPet p, Widget child) {
    final id = p.id.trim();
    if (onPetTap == null || id.isEmpty) return child;
    return InkWell(
      onTap: () => onPetTap!(id),
      borderRadius: BorderRadius.circular(14.r),
      child: child,
    );
  }

  /// 640 — panneau de l'animal (un seul animal, vue prestataire) : mêmes
  /// données que [_buildPetStripCard], présentées comme sur les maquettes.
  Widget _buildPetPanel640(BuildContext context, PostPet p) {
    final metaParts = <String>[
      if (p.breed.trim().isNotEmpty) p.breed.trim(),
      if (p.age != null) _ageLabel(p.age!),
    ];
    return PostPetPanel640(
      name: p.petName,
      accent: _accent,
      meta: metaParts.join(' • '),
      sexLabel: _sexLabel(p.sex),
      photo: p.avatar.isNotEmpty
          ? CachedNetworkImageProvider(p.avatar,
              maxWidth: (76.w * MediaQuery.devicePixelRatioOf(context))
                  .ceil().clamp(96, 512).toInt())
          : null,
    );
  }

  /// v442 — bloc animal (détail prestataire) : photo + nom (accent) + race +
  /// âge + chip de sexe (maquettes Hélios / Tommy).
  Widget _buildPetStripCard(BuildContext context, PostPet p) {
    final sex = _sexLabel(p.sex);
    final metaParts = <String>[
      if (p.breed.trim().isNotEmpty) p.breed.trim(),
      if (p.age != null) _ageLabel(p.age!),
    ];
    return Container(
      padding: EdgeInsets.fromLTRB(10.w, 10.h, 10.w, 10.h),
      decoration: BoxDecoration(
        color: AppColors.softTint(_accent, 0.06),
        borderRadius: BorderRadius.circular(14.r),
        border: Border.all(color: AppColors.paleTint(_accent).withValues(alpha: 0.18)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              CircleAvatar(onBackgroundImageError: (p.avatar.isNotEmpty) ? netImageOnError620 : null, 
                radius: 20.r,
                backgroundColor: AppColors.softTint(_accent, 0.12),
                backgroundImage: p.avatar.isNotEmpty
                    ? CachedNetworkImageProvider(p.avatar, maxWidth: 150)
                        as ImageProvider
                    : null,
                child: p.avatar.isEmpty
                    ? Icon(Icons.pets, size: 18.sp, color: _accent)
                    : null,
              ),
              SizedBox(width: 8.w),
              Expanded(
                child: InterText(
                  text: p.petName,
                  fontSize: 14.sp,
                  fontWeight: FontWeight.w800,
                  color: _accent,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
            ],
          ),
          if (metaParts.isNotEmpty) ...[
            SizedBox(height: 8.h),
            InterText(
              text: metaParts.join(' • '),
              fontSize: 11.5.sp,
              fontWeight: FontWeight.w500,
              color: AppColors.textSecondary(context),
              maxLines: 2,
            ),
          ],
          if (sex.isNotEmpty) ...[
            SizedBox(height: 6.h),
            Container(
              padding: EdgeInsets.symmetric(horizontal: 8.w, vertical: 3.h),
              decoration: BoxDecoration(
                color: AppColors.softTint(_accent, 0.12),
                borderRadius: BorderRadius.circular(8.r),
              ),
              child: InterText(
                text: sex,
                fontSize: 10.5.sp,
                fontWeight: FontWeight.w700,
                color: _accent,
              ),
            ),
          ],
        ],
      ),
    );
  }

  /// v425 — grande photo bannière (maquette 221) + badge "N photos".
  Widget _buildHeroBanner(BuildContext context) {
    final first = petImages.first;
    return GestureDetector(
      onTap: () => _openPhotoViewer(context, 0),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(16.r),
        child: Stack(
          children: [
            SizedBox(
              width: double.infinity,
              height: 190.h,
              child: isNetworkImage
                  ? CachedNetworkImage(
                      imageUrl: first,
                      memCacheWidth: (MediaQuery.sizeOf(context).width *
                          MediaQuery.devicePixelRatioOf(context))
                          .ceil().clamp(360, 1600).toInt(),
                      fit: BoxFit.cover,
                      // v569 — chargement : aplat neutre (pas de spinner qui
                      // clignote dans un feed qui défile).
                      placeholder: (c, _) =>
                          Container(color: AppColors.lightGrey),
                      // v569 — erreur : message explicite au lieu d'une icône
                      // seule, cohérent avec le reste de l'app.
                      errorWidget: (c, _, __) => Container(
                        color: AppColors.lightGrey,
                        alignment: Alignment.center,
                        padding: EdgeInsets.symmetric(horizontal: 16.w),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(Icons.broken_image_outlined,
                                size: 24.sp, color: AppColors.textSecondary(context)),
                            SizedBox(height: 6.h),
                            InterText(
                              text: 'post569_photo_failed'.tr,
                              fontSize: 11.5.sp,
                              fontWeight: FontWeight.w500,
                              color: AppColors.textSecondary(context),
                              maxLines: 2,
                              textAlign: TextAlign.center,
                            ),
                          ],
                        ),
                      ),
                    )
                  : Image.asset(first, fit: BoxFit.cover),
            ),
            if (petImages.length > 1)
              Positioned(
                right: 10.w,
                top: 10.h,
                child: Container(
                  padding:
                      EdgeInsets.symmetric(horizontal: 10.w, vertical: 5.h),
                  decoration: BoxDecoration(
                    color: AppColors.scrim(0.55),
                    borderRadius: BorderRadius.circular(20.r),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(Icons.photo_camera_rounded,
                          size: 13.sp, color: Colors.white),
                      SizedBox(width: 5.w),
                      InterText(
                        text: '${petImages.length} ${'post_photos_count'.tr}',
                        fontSize: 12.sp,
                        fontWeight: FontWeight.w600,
                        color: Colors.white,
                      ),
                    ],
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }


  /// Animaux ayant des données de caractère (bio OU traits OU infos clés
  /// — vaccins / stérilisé / compatibilité — v440).
  List<PostPet> get _petsWithCharacter =>
      pets == null
          ? const <PostPet>[]
          : pets!
              .where((p) =>
                  p.bio.trim().isNotEmpty ||
                  p.characterTraits.isNotEmpty ||
                  p.vaccinationStatus.isNotEmpty ||
                  p.sterilized ||
                  !p.compatibilities.isEmpty)
              .toList();

  bool get _hasCharacterData => _petsWithCharacter.isNotEmpty;

  /// Carte "Caractère des animaux" — un bloc PAR animal (icône espèce + nom +
  /// race + description), maquette 221. 2 animaux côte à côte, sinon empilés.
  Widget _buildCharacterCard(BuildContext context) {
    final withChar = _petsWithCharacter;
    Widget body;
    if (withChar.length == 2) {
      // v569 — plus d'IntrinsicHeight au-dessus d'Expanded (règle projet) :
      // le trait séparateur devient une simple gouttière.
      body = Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(child: _petCharacterBlock(context, withChar[0])),
          SizedBox(width: 20.w),
          Expanded(child: _petCharacterBlock(context, withChar[1])),
        ],
      );
    } else {
      body = Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          for (int i = 0; i < withChar.length; i++) ...[
            if (i > 0)
              Padding(
                padding: EdgeInsets.symmetric(vertical: 10.h),
                child: Divider(
                    height: 1,
                    color: AppColors.divider(context).withValues(alpha: 0.5)),
              ),
            _petCharacterBlock(context, withChar[i]),
          ],
        ],
      );
    }
    return Container(
      width: double.infinity,
      padding: EdgeInsets.fromLTRB(14.w, 12.h, 14.w, 12.h),
      decoration: BoxDecoration(
        // v441 — Daniel : carte « Caractère des animaux » en JAUNE PÂLE
        // (au lieu du gris inputFill).
        // Audit mode sombre — le jaune pâle restait un pavé lumineux et le
        // texte, thémé, y devenait blanc sur jaune clair : en sombre on garde
        // la teinte mais en fond translucide (règle des teintes de statut).
        color: Theme.of(context).brightness == Brightness.dark
            ? const Color(0xFFFFC45F).withValues(alpha: 0.18)
            : const Color(0xFFFFF5E2),
        borderRadius: BorderRadius.circular(14.r),
        border: Border.all(
          color: const Color(0xFFFFC45F).withValues(alpha: 0.6),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(Icons.pets_rounded,
                  size: 16.sp,
                  // Audit mode sombre — le vieil or (#B8860B) disparaissait
                  // sur le fond sombre : variante éclaircie.
                  color: Theme.of(context).brightness == Brightness.dark
                      ? const Color(0xFFFFC45F)
                      : const Color(0xFFB06300)),
              SizedBox(width: 8.w),
              InterText(
                // v442 — titre adapté au rôle : promeneur (1 chien) →
                // « À propos de la promenade » ; pet-sitter → « Caractère de
                // vos animaux » ; owner / feed → titre générique historique.
                text: _isWalkerView
                    ? 'post_walk_about_section'.tr
                    : _isSitterView
                        ? 'post_pets_character_section'.tr
                        : 'post_character_section'.tr,
                fontSize: 13.sp,
                fontWeight: FontWeight.w800,
                color: AppColors.textPrimary(context),
              ),
            ],
          ),
          SizedBox(height: 12.h),
          body,
        ],
      ),
    );
  }

  /// Bloc caractère d'UN animal : icône espèce + nom + race + description.
  /// v442 — pour le détail prestataire (walker/sitter), les traits de
  /// caractère sont affichés en lignes ✓ vertes (maquettes) ; la bio reste
  /// affichée en texte. Pour owner / feed on garde la bio (ou traits joints).
  Widget _petCharacterBlock(BuildContext context, PostPet p) {
    final traits = p.characterTraits;
    final desc = p.bio.trim().isNotEmpty
        ? p.bio.trim()
        : (_isProviderView ? '' : traits.map((t) => 'pet_trait_$t'.tr).join(', '));
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            PawIconWidget(petSpeciesPawIcon(p.category), size: 20.sp, color: _accent),
            SizedBox(width: 6.w),
            Flexible(
              child: InterText(
                text: p.petName,
                fontSize: 14.sp,
                fontWeight: FontWeight.w800,
                // v442 — nom de l'animal coloré à l'accent du rôle côté
                // prestataire (vert walker / bleu sitter), sinon noir.
                color: _isProviderView ? _accent : AppColors.textPrimary(context),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
            ),
          ],
        ),
        // v469 — Daniel : afficher l'ÂGE du chien dans « Caractère de vos
        // animaux » (à côté de la race), lors d'une publication.
        if (p.breed.isNotEmpty || (p.age != null && p.age! > 0)) ...[
          SizedBox(height: 2.h),
          InterText(
            text: [
              if (p.breed.isNotEmpty) p.breed,
              if (p.age != null && p.age! > 0) _ageLabel(p.age!),
            ].join(' • '),
            fontSize: 12.sp,
            color: AppColors.textSecondary(context),
          ),
        ],
        if (desc.isNotEmpty) ...[
          SizedBox(height: 6.h),
          InterText(
            text: desc,
            fontSize: 12.5.sp,
            color: AppColors.textSecondary(context),
            maxLines: 5,
          ),
        ],
        // v442 — traits de caractère en lignes ✓ vertes (maquettes prestataire).
        if (_isProviderView && traits.isNotEmpty) ...[
          SizedBox(height: 6.h),
          for (final t in traits) _traitCheckLine(context, 'pet_trait_$t'.tr),
        ],
        // v440 — infos clés (vacciné / stérilisé / compatibilité) en chips.
        if (_petInfoChips(p).isNotEmpty) ...[
          SizedBox(height: 8.h),
          Wrap(
            spacing: 6.w,
            runSpacing: 6.h,
            children: _petInfoChips(p),
          ),
        ],
      ],
    );
  }

  /// v440 — petites pastilles d'info pour un animal sur la carte d'annonce.
  List<Widget> _petInfoChips(PostPet p) {
    final chips = <Widget>[];
    if (p.vaccinationStatus == 'up_to_date') {
      chips.add(_infoChip('pet_vax_up_to_date'.tr, const Color(0xFF078A3C),
          Icons.vaccines_rounded));
    } else if (p.vaccinationStatus == 'partial') {
      chips.add(_infoChip('pet_vax_partial'.tr, const Color(0xFFF09300),
          Icons.vaccines_rounded));
    }
    if (p.sterilized) {
      chips.add(_infoChip('pet_sterilized'.tr, _accent, Icons.healing_rounded));
    }
    // Compatibilité : on surface celles qui sont 'compatible'.
    final c = p.compatibilities;
    if (c.withChildren == 'compatible') {
      chips.add(_infoChip('pet_compat_children'.tr, const Color(0xFF2B6AFD),
          Icons.child_care_rounded));
    }
    if (c.withDogs == 'compatible') {
      chips.add(_infoChip('pet_compat_dogs'.tr, const Color(0xFF2B6AFD),
          Icons.pets_rounded));
    }
    if (c.withCats == 'compatible') {
      chips.add(_infoChip('pet_compat_cats'.tr, const Color(0xFF2B6AFD),
          Icons.pets_rounded));
    }
    return chips;
  }

  Widget _infoChip(String label, Color color, IconData icon) => Container(
        padding: EdgeInsets.symmetric(horizontal: 8.w, vertical: 3.h),
        decoration: BoxDecoration(
          color: AppColors.softTint(color, 0.10),
          borderRadius: BorderRadius.circular(10.r),
          border: Border.all(color: color.withValues(alpha: 0.3)),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 11.sp, color: color),
            SizedBox(width: 4.w),
            InterText(
              text: label,
              fontSize: 10.sp,
              fontWeight: FontWeight.w600,
              color: color,
            ),
          ],
        ),
      );

  /// v442 — ligne « ✓ trait » verte (maquettes prestataire : caractère animal).
  Widget _traitCheckLine(BuildContext context, String label) => Padding(
        padding: EdgeInsets.only(bottom: 4.h),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(Icons.check_circle_rounded,
                size: 13.sp, color: const Color(0xFF078A3C)),
            SizedBox(width: 6.w),
            Expanded(
              child: InterText(
                text: label,
                fontSize: 12.sp,
                fontWeight: FontWeight.w500,
                color: AppColors.textSecondary(context),
                maxLines: 2,
              ),
            ),
          ],
        ),
      );

  /// v442 — « 📋 Informations importantes » (maquettes prestataire) : les
  /// notes/détails de l'owner en liste à puces. Masquée si vide.
  bool get _hasImportantInfo =>
      _isProviderView &&
      (postBody ?? '').trim().isNotEmpty &&
      // 655 (audit P3-22) — le texte par défaut « Demande de réservation »
      // n'apprend rien : pas de cadre pour lui.
      !isDefaultPostBody655(postBody);

  Widget _buildImportantInfoCard(BuildContext context) {
    if (_apply661) return _importantInfo661(context);
    return _buildImportantInfoCardLegacy(context);
  }

  /// 661 (PAM, finition) — « Informations importantes » sobre : encart crème,
  /// titre anthracite, puces discrètes, texte lisible (plus de teinte du rôle).
  Widget _importantInfo661(BuildContext context) {
    final raw = _localizePostBody((postBody ?? '').trim());
    final lines = raw
        .split(RegExp(r'[\n•]'))
        .map((s) => s.trim())
        .where((s) => s.isNotEmpty)
        .toList();
    final items = lines.isEmpty ? [raw] : lines;
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.fromLTRB(16, 14, 16, 12),
      decoration: BoxDecoration(
        color: U661.quiet(context),
        borderRadius: BorderRadius.circular(16),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(Icons.assignment_outlined, size: 17, color: U661.muted(context)),
              const SizedBox(width: 10),
              Flexible(child: Text('post_important_info_section'.tr, style: T661.bodyStrong(context).copyWith(fontSize: 14))),
            ],
          ),
          const SizedBox(height: 8),
          for (final it in items)
            Padding(
              padding: const EdgeInsets.only(bottom: 4),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Padding(
                    padding: const EdgeInsets.only(top: 8, right: 10, left: 4),
                    child: Container(
                      width: 4,
                      height: 4,
                      decoration: BoxDecoration(color: U661.muted(context), shape: BoxShape.circle),
                    ),
                  ),
                  Expanded(
                    child: Text(nbsp655(it), maxLines: 4, style: T661.body(context).copyWith(fontSize: 14)),
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildImportantInfoCardLegacy(BuildContext context) {
    final raw = _localizePostBody((postBody ?? '').trim());
    // Découpe en lignes (retours à la ligne ou puces), nettoyées.
    final lines = raw
        .split(RegExp(r'[\n•]'))
        .map((s) => s.trim())
        .where((s) => s.isNotEmpty)
        .toList();
    final items = lines.isEmpty ? [raw] : lines;
    return Container(
      width: double.infinity,
      padding: EdgeInsets.fromLTRB(14.w, 12.h, 14.w, 12.h),
      decoration: BoxDecoration(
        color: AppColors.softTint(_accent, 0.06),
        borderRadius: BorderRadius.circular(14.r),
        border: Border.all(color: AppColors.paleTint(_accent).withValues(alpha: 0.18)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(Icons.assignment_outlined, size: 15.sp, color: _accent),
              SizedBox(width: 8.w),
              InterText(
                text: 'post_important_info_section'.tr,
                fontSize: 12.sp,
                fontWeight: FontWeight.w700,
                color: AppColors.textPrimary(context),
              ),
            ],
          ),
          SizedBox(height: 8.h),
          for (final it in items)
            Padding(
              padding: EdgeInsets.only(bottom: 4.h),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Padding(
                    padding: EdgeInsets.only(top: 6.h, right: 7.w),
                    child: Container(
                      width: 5.w,
                      height: 5.w,
                      decoration: BoxDecoration(
                        color: _accent,
                        shape: BoxShape.circle,
                      ),
                    ),
                  ),
                  Expanded(
                    child: InterText(
                      text: nbsp655(it),
                      fontSize: 12.sp,
                      color: AppColors.textSecondary(context),
                      maxLines: 4,
                    ),
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }

  /// Section "À propos de moi" du propriétaire.
  Widget _buildAboutOwner(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: EdgeInsets.fromLTRB(14.w, 12.h, 14.w, 12.h),
      decoration: BoxDecoration(
        // v449 — cadre owner « À propos de moi » en ORANGE pâle (couleur du
        // rôle owner) au lieu du jaune.
        // 08/12 — essai réel : en mode sombre, fond rose pâle + texte clair
        // = illisible. Sombre → voile orange sur le fond de l'écran.
        color: Theme.of(context).brightness == Brightness.dark
            ? AppColors.softTint(AppColors.ownerAccent, 0.16)
            : AppColors.scaffoldOwnerLight,
        borderRadius: BorderRadius.circular(14.r),
        border: Border.all(
          color: AppColors.ownerAccent.withValues(alpha: 0.35),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(Icons.person_rounded, size: 15.sp, color: AppColors.ownerAccent),
              SizedBox(width: 8.w),
              InterText(
                // 655 (audit P3-23) — « À propos de Camille », plus « À propos de moi ».
                text: _ownerFirst655.isEmpty
                    ? 'post_about_owner'.tr
                    : 'post655_about_name'.tr.nom667('{name}', _ownerFirst655),
                fontSize: 12.sp,
                fontWeight: FontWeight.w700,
                color: AppColors.textPrimary(context),
              ),
            ],
          ),
          SizedBox(height: 8.h),
          InterText(
            text: ownerBio!.trim(),
            fontSize: 12.sp,
            color: AppColors.textSecondary(context),
          ),
        ],
      ),
    );
  }

  /// v442 — durée d'une sortie pour la grille walker (« 1 heure par sortie »,
  /// « 30 min par sortie »). Vide si non renseignée.
  String _walkDurationLabel() {
    final m = walkDurationMinutes;
    if (m == null || m <= 0) return '';
    if (m % 60 == 0) {
      final h = m ~/ 60;
      final hLabel = h == 1 ? 'pet_walk_hour_one'.tr : 'pet_walk_hours'.tr;
      return '$h $hLabel ${'post_walk_per_outing'.tr}';
    }
    return '$m ${'pet_walk_minutes'.tr} ${'post_walk_per_outing'.tr}';
  }

  /// v442 — fréquence des sorties pour la grille walker (« 1 fois / jour »).
  /// Défaut 1×/jour (cas le plus courant) quand non précisé.
  String _walkFrequencyLabel() {
    final n = (walkTimesPerDay != null && walkTimesPerDay! > 0)
        ? walkTimesPerDay!
        : 1;
    final times = n == 1 ? 'post_walk_time_one'.tr : 'post_walk_times'.tr;
    return '$n $times ${'post_walk_per_day'.tr}';
  }

  /// Ligne label : valeur de la demande de réservation.
  /// Grille 3 colonnes de la demande de réservation (maquette 221) :
  /// chaque case = pastille icône + libellé + valeur.
  /// v443 — Daniel : couleur du texte du SERVICE dans la grille selon le type
  /// (bleu pet-sitting / vert promenade) ; null = couleur de texte par défaut.
  /// Détecté depuis serviceTypes (clés backend ou libellés localisés déjà
  /// résolus). Inconnu ⇒ null (texte neutre).
  Color? get _serviceTextColor {
    final raw = (serviceTypes ?? '').toLowerCase();
    if (raw.trim().isEmpty) return null;
    final isWalk = raw.contains('walk') ||
        raw.contains('promenade') ||
        raw.contains('promeneur') ||
        raw.contains('paseo') ||
        raw.contains('passeggi') ||
        raw.contains('gassi') ||
        raw.contains('passeio');
    if (isWalk) return const Color(0xFF078A3C);
    final isSitting = raw.contains('sitting') ||
        raw.contains('garde') ||
        raw.contains('hébergement') ||
        raw.contains('hebergement') ||
        raw.contains('boarding') ||
        raw.contains('care') ||
        raw.contains('cuidado') ||
        raw.contains('guardia') ||
        raw.contains('betreuung') ||
        raw.contains('custodia') ||
        // 677 — le nom court dans les autres langues.
        raw.contains('guarda') ||
        raw.contains('opieka') ||
        raw.contains('돌봄') ||
        raw.contains('世話') ||
        raw.contains('お預かり');
    if (isSitting) return const Color(0xFF2B6AFD);
    return null;
  }

  Widget _buildReservationGrid(BuildContext context) {
    final cells = <Widget>[];
    void add(IconData icon, String label, String value) {
      if (value.trim().isEmpty) return;
      cells.add(_resCell(context, icon, label, value.trim()));
    }

    // 1011 — horaires souhaités et « sans voiture » du propriétaire.
    void addExtras1011() {
      add(Icons.schedule_rounded, 'c1011_hours'.tr, hoursLabel);
      if (ownerNoCar) {
        add(Icons.directions_car_rounded, 'c1011_transport'.tr,
            'c1011_no_car_short'.tr);
      }
      // 639 — nourriture : case présente seulement si le propriétaire a
      // répondu (true / false), jamais inventée.
      final food639 = foodProvided;
      if (food639 != null) {
        add(Icons.restaurant_rounded, 'f639_food_label'.tr,
            (food639 ? 'f639_food_short_yes' : 'f639_food_short_no').tr);
      }
    }

    // v443 — cellule « Service » : valeur colorée par type (bleu/vert) + petite
    // horloge sous le texte quand l'annonce porte une heure réelle.
    void addService(String value) {
      if (value.trim().isEmpty) return;
      cells.add(_resCell(
        context,
        Icons.volunteer_activism_rounded,
        'post_field_service'.tr,
        value.trim(),
        valueColor: _serviceTextColor,
      ));
    }

    // v442 — maquette WALKER : grille Dates / Lieu / Durée / Fréquence.
    if (_isWalkerView) {
      add(Icons.calendar_today_rounded, 'post_field_dates'.tr, dateRange ?? '');
      add(Icons.location_on_rounded, 'post_field_location'.tr, location ?? '');
      final duration = _walkDurationLabel();
      if (duration.isNotEmpty) {
        add(Icons.timelapse_rounded, 'post_field_walk_duration'.tr, duration);
      }
      add(Icons.repeat_rounded, 'post_field_walk_frequency'.tr,
          _walkFrequencyLabel());
      add(Icons.payments_rounded, 'budget587_field'.tr, budgetLabel);
      addExtras1011();
      return _gridWithTime(context, cells);
    }

    // v442 — maquette SITTER : grille Dates / Lieu / Animaux (compte) / Service.
    if (_isSitterView) {
      add(Icons.calendar_today_rounded, 'post_field_dates'.tr, dateRange ?? '');
      add(Icons.location_on_rounded, 'post_field_location'.tr, location ?? '');
      if (pets != null && pets!.isNotEmpty) {
        add(Icons.pets_rounded, 'post_field_pet_count'.tr, '${pets!.length}');
      }
      if ((serviceTypes ?? '').trim().isNotEmpty) {
        addService(_localizedServices(serviceTypes!.trim()));
      }
      final svcLoc = _localizedServiceLocation((serviceLocation ?? '').trim());
      if (svcLoc.isNotEmpty) {
        // BOB 06/12 — lieu masqué avant paiement : cadenas, jamais « — ».
        add(
            svcLoc == 'mp655_after_booking'.tr
                ? Icons.lock_clock_rounded
                : Icons.home_rounded,
            'svc587_field'.tr,
            svcLoc);
      }
      add(Icons.payments_rounded, 'budget587_field'.tr, budgetLabel);
      addExtras1011();
      return _gridWithTime(context, cells);
    }

    // Owner / feed — grille générique historique (inchangée).
    add(Icons.calendar_today_rounded, 'post_field_dates'.tr, dateRange ?? '');
    add(Icons.location_on_rounded, 'post_field_location'.tr, location ?? '');
    if (pets != null && pets!.isNotEmpty) {
      add(Icons.pets_rounded, 'post_field_pet_count'.tr, '${pets!.length}');
    }
    add(Icons.category_rounded, 'post_field_pet_types'.tr, _petTypesLabel);
    if ((serviceTypes ?? '').trim().isNotEmpty) {
      addService(_localizedServices(serviceTypes!.trim()));
    }
    // v435 — Daniel : afficher le "Lieu de garde" choisi à la publication.
    final svcLoc = _localizedServiceLocation((serviceLocation ?? '').trim());
    if (svcLoc.isNotEmpty) {
      add(Icons.home_rounded, 'svc587_field'.tr, svcLoc);
    }
    // v569 — le corps de l'annonce a son propre bloc « La demande » (3 lignes
    // + « Voir plus »), il ne remplit plus une case de la grille.
    if ((pets == null || pets!.isEmpty) && (petName ?? '').trim().isNotEmpty) {
      add(Icons.pets_rounded, 'post_field_animals'.tr, petName!.trim());
    }

    // v587 — budget du propriétaire (case absente sans budget).
    add(Icons.payments_rounded, 'budget587_field'.tr, budgetLabel);
    addExtras1011();
    // 621 — « à partir de » (demande ouverte, tarif minimum du rayon).
    add(Icons.sell_rounded, 'dates620_from_rate_field'.tr, fromRateLabel);
    return _gridWithTime(context, cells);
  }

  /// v448 — Daniel : « l'icône heure n'a pas été rajoutée ». L'heure devient une
  /// CASE de la grille (horloge ORANGE + « Heure » + « – HH:mm »), exactement
  /// comme la case « Nombre d'animaux », au lieu d'une ligne séparée sous la
  /// grille (qui passait inaperçue). Insérée juste après « Dates » (1re case).
  /// Affichée seulement si une heure réelle existe (pas minuit).
  Widget _gridWithTime(BuildContext context, List<Widget> cells) {
    final time = (serviceTime ?? '').trim();
    if (time.isEmpty) return _gridFromCells(cells);
    final timeCell = _resCell(
      context,
      Icons.schedule_rounded,
      // 656 — plus de « Heure – 08:00 » : l'horloge + la phrase (« à 8 h »,
      // « de 14 h à 15 h ») que les appelants calculent par
      // PostDateLabel.timePhrase656. Pas de libellé : la phrase se lit seule.
      '',
      time,
      // v449 — Daniel : la valeur de l'heure en NOIR gras (comme Dates /
      // Localisation), plus en jaune. L'icône horloge garde l'accent du rôle.
    );
    final withTime = List<Widget>.from(cells);
    withTime.insert(withTime.isEmpty ? 0 : 1, timeCell);
    return _gridFromCells(withTime);
  }

  /// v569 — les cases deviennent des PUCES empilées (icône + libellé +
  /// valeur). Plus d'IntrinsicHeight ni de colonnes de 100 px : les libellés
  /// allemands et polonais ne débordent plus.
  Widget _gridFromCells(List<Widget> cells) => Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: cells,
      );

  /// v569 — une puce de « L'essentiel ».
  Widget _resCell(
      BuildContext context, IconData icon, String label, String value,
      {Color? valueColor}) {
    return PostBullet(
      icon: icon,
      label: label,
      value: value,
      accent: _accent,
      // v443 — texte du Service coloré par type (bleu sitting / vert
      // promenade) ; sinon couleur de texte par défaut.
      valueColor: valueColor,
      squared: _dress640,
    );
  }

  /// Badge de statut de la demande ("En attente" tant que non réservée).
  Widget _buildRequestStatusBadge(BuildContext context) {
    if (isReserved) return const SizedBox.shrink();
    // ZOE P3 (06/12) — prestataire qui n'a PAS encore postulé : « En attente »
    // se lisait « ta candidature est en attente » → « Ouverte », à sa couleur.
    if (_isProviderView && !isCancelRequest && chosenMe655 == null) {
      return Container(
        key: const ValueKey<String>('post_status_open'),
        padding: EdgeInsets.symmetric(horizontal: 8.w, vertical: 3.h),
        decoration: BoxDecoration(
          color: AppColors.softTint(_accent, 0.12),
          borderRadius: BorderRadius.circular(10.r),
        ),
        child: InterText(
          text: 'lot10_open'.tr,
          fontSize: 10.sp,
          fontWeight: FontWeight.w700,
          color: AppColors.accentOn(context, _accent),
        ),
      );
    }
    return Container(
      padding: EdgeInsets.symmetric(horizontal: 8.w, vertical: 3.h),
      decoration: BoxDecoration(
        color: const Color(0xFFF09300).withValues(alpha: 0.14),
        borderRadius: BorderRadius.circular(10.r),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(Icons.schedule_rounded,
              size: 11.sp, color: const Color(0xFFBA3408)),
          SizedBox(width: 4.w),
          InterText(
            text: 'post_status_pending'.tr,
            fontSize: 10.sp,
            fontWeight: FontWeight.w700,
            color: const Color(0xFFBA3408),
          ),
        ],
      ),
    );
  }

  // Maps known post body strings (any language) from backend to the user's
  // current locale. v23.1.168 — Daniel : la string était stockée en FR pur
  // dans la DB ("Demande de réservation") donc quand l'utilisateur changeait
  // la langue de l'app, l'en-tête restait en FR.
  String _localizePostBody(String body) {
    if (isDefaultPostBody655(body)) return 'post_card_reservation_request'.tr;
    switch (body.toLowerCase().trim()) {
      case 'reservation request':
      case 'demande de réservation':
      case 'demande de reservation':
      case 'solicitud de reserva':
      case 'reservierungsanfrage':
      case 'richiesta di prenotazione':
      case 'pedido de reserva':
        return 'post_card_reservation_request'.tr;
      default:
        return body;
    }
  }

  // Maps raw backend service strings (e.g. "house sitting", "dog walking")
  // to localized labels. Preserves unknown values verbatim.
  String _localizedServices(String raw) {
    final items = raw.split(',').map((e) => e.trim()).where((e) => e.isNotEmpty);
    String map(String s) {
      switch (s.toLowerCase()) {
        case 'house sitting':
        case 'house_sitting':
          return 'post_card_service_house_sitting'.tr;
        case 'dog walking':
        case 'dog_walking':
          return 'post_card_service_dog_walking'.tr;
        case 'pet sitting':
        case 'pet_sitting':
          return 'service_pet_sitting'.tr; // 677 — « Garde », le lieu a sa case
        case 'pet grooming':
        case 'pet_grooming':
          return 'post_card_service_pet_grooming'.tr;
        case 'pet training':
        case 'pet_training':
          return 'post_card_service_pet_training'.tr;
        case 'overnight care':
        case 'overnight_care':
          return 'post_card_service_overnight_care'.tr;
        case 'pet boarding':
        case 'pet_boarding':
          return 'post_card_service_pet_boarding'.tr;
        default:
          return s;
      }
    }
    return items.map(map).toSet().join(', ');
  }

  // v435 — mappe la valeur backend de serviceLocation vers un libellé court
  // (Chez moi / Chez le sitter / Les deux). Valeur inconnue ⇒ '' (case masquée).
  // v587 (point 8) — libellés NEUTRES (le prestataire lisait « Chez moi »
  // alors qu'il s'agit du domicile du propriétaire) + promenade : prise en
  // charge au domicile / point de rendez-vous (avec l'adresse).
  // 677 — et selon QUI LIT, seulement si le lieu est sûr (`carePlaceLine677`).
  String _localizedServiceLocation(String raw) => carePlaceLine677(
        serviceType: _locationService677(raw),
        location: raw,
        chosen: placeChosen,
        viewerIsOwner: !_isProviderView,
        meetingPoint: meetingPoint,
        meetingHidden: meetingPointHidden,
      );

  /// La carte reçoit le service déjà traduit : la famille se lit dans la valeur du lieu ; la visite, dans son nom.
  String _locationService677(String raw) {
    if (raw == 'pickup' || raw == 'meeting_point') return 'dog_walking';
    final String label = (serviceTypes ?? '').trim();
    return label.isNotEmpty && (label == 'service_home_visit'.tr || label.toLowerCase() == 'home_visit')
        ? 'home_visit'
        : 'pet_sitting';
  }


  /// Session v17.1 — tiny "Reserved" pill rendered in the card header when
  /// the post has an active reservation. Colour matches the provider role
  /// that reserved it (green walker / blue sitter). Uses the `reserved_badge`
  /// translation key; falls back to "Réservé" when the key is missing.
  Widget _buildReservedBadge() {
    final role = (reservedProviderRole ?? '').toLowerCase();
    // v18.6 — #24 : quand l'owner visualise SES propres publications
    // (ownerViewOfOwnPost=true, passé depuis "Mes publications"), on force
    // la couleur orange HoPetSit pour que le badge soit immédiatement
    // reconnaissable comme état du post. Pour les autres rôles (sitter/
    // walker qui voient le post d'un owner), on garde la couleur du
    // provider qui a réservé (vert walker / bleu sitter).
    final Color accent = ownerViewOfOwnPost
        ? AppColors.primaryColor
        : (role == 'walker'
            ? const Color(0xFF078A3C)
            : role == 'sitter'
                ? const Color(0xFF2B6AFD)
                : const Color(0xFF89543E));
    final String label = 'reserved_badge'.tr == 'reserved_badge'
        ? 'Réservé'
        : 'reserved_badge'.tr;
    return Container(
      padding: EdgeInsets.symmetric(horizontal: 8.w, vertical: 3.h),
      decoration: BoxDecoration(
        color: AppColors.softTint(accent, 0.15),
        borderRadius: BorderRadius.circular(10.r),
        border: Border.all(color: accent.withValues(alpha: 0.4)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(Icons.lock_rounded, size: 11.sp, color: accent),
          SizedBox(width: 4.w),
          InterText(
            text: label,
            fontSize: 10.sp,
            fontWeight: FontWeight.w700,
            color: accent,
          ),
        ],
      ),
    );
  }

  /// v16.3g — earning estimate block for the walker/sitter viewing this
  /// post. v16.3h: accent color depends on viewer role (green for walker,
  /// blue for sitter, fallback to primary color).
  Widget _buildPriceBlock(BuildContext context, PostPriceEstimate est) {
    final accent = _accent;
    // v442 — détail prestataire (maquettes) : « 👛 Votre gain estimé » avec
    // ligne Client paie / Commission PawMap 10% / Vous recevez 90%.
    if (_isProviderView) {
      return _buildProviderGainBlock(context, est, accent);
    }

    // Owner / feed — layout brut + net historique (inchangé).
    final brutLabel = _formatMoneyShort(est.brut, est.currency);
    final netLabel = _formatMoneyShort(est.net, est.currency);

    return Container(
      width: double.infinity,
      padding: EdgeInsets.symmetric(horizontal: 14.w, vertical: 12.h),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          colors: [
            AppColors.paleTint(accent).withValues(alpha: 0.10),
            AppColors.paleTint(accent).withValues(alpha: 0.04),
          ],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(14.r),
        border: Border.all(
          color: accent.withValues(alpha: 0.25),
          width: 1.w,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(Icons.payments_outlined, size: 16.sp, color: accent),
              SizedBox(width: 6.w),
              InterText(
                text: 'post_price_estimate_title'.tr,
                fontSize: 11.sp,
                fontWeight: FontWeight.w600,
                color: accent,
              ),
            ],
          ),
          SizedBox(height: 8.h),
          // Brut + net side-by-side.
          Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    InterText(
                      text: 'post_price_brut_label'.tr,
                      fontSize: 10.sp,
                      fontWeight: FontWeight.w500,
                      color: AppColors.textSecondary(context),
                    ),
                    SizedBox(height: 2.h),
                    InterText(
                      text: brutLabel,
                      fontSize: 15.sp,
                      fontWeight: FontWeight.w600,
                      color: AppColors.textSecondary(context),
                    ),
                  ],
                ),
              ),
              Container(
                width: 1.w,
                height: 28.h,
                color: accent.withValues(alpha: 0.25),
                margin: EdgeInsets.symmetric(horizontal: 10.w),
              ),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    InterText(
                      text: 'post_price_net_label'.tr,
                      fontSize: 10.sp,
                      fontWeight: FontWeight.w500,
                      color: accent,
                    ),
                    SizedBox(height: 2.h),
                    InterText(
                      text: netLabel,
                      fontSize: 18.sp,
                      fontWeight: FontWeight.w700,
                      color: accent,
                    ),
                  ],
                ),
              ),
            ],
          ),
          SizedBox(height: 6.h),
          InterText(
            text: est.breakdown,
            fontSize: 10.sp,
            fontWeight: FontWeight.w500,
            color: AppColors.textSecondary(context),
          ),
        ],
      ),
    );
  }

  /// v442/v443 — « 👛 Votre gain estimé » du prestataire (maquettes walker/sitter).
  ///
  /// MODÈLE DE PAIEMENT (backend pricing.js) : la commission de 20% est payée
  /// par le PROPRIÉTAIRE EN PLUS du tarif ; le prestataire reçoit son tarif
  /// PLEIN (la commission n'est PAS déduite de son gain).
  ///   • est.net  = ce que le prestataire reçoit (= son tarif plein)
  ///   • est.brut = ce que le propriétaire paie (tarif + 20%)
  /// → « Vous recevez » = est.net (gros chiffre), « Le client paie » = est.brut.
  Widget _buildProviderGainBlock(
      BuildContext context, PostPriceEstimate est, Color accent) {
    final clientTotal = est.brut;
    final providerEarnings = est.net;
    final totalLabel = _formatMoneyShort(clientTotal, est.currency);
    final earningsLabel = _formatMoneyShort(providerEarnings, est.currency);

    Widget line(String label, String value, {Color? valueColor}) => Padding(
          padding: EdgeInsets.only(bottom: 6.h),
          child: Row(
            children: [
              Expanded(
                child: InterText(
                  text: label,
                  fontSize: 11.5.sp,
                  fontWeight: FontWeight.w500,
                  color: AppColors.textSecondary(context),
                ),
              ),
              InterText(
                text: value,
                fontSize: 12.5.sp,
                fontWeight: FontWeight.w700,
                color: valueColor ?? AppColors.textPrimary(context),
              ),
            ],
          ),
        );

    return Container(
      width: double.infinity,
      padding: EdgeInsets.symmetric(horizontal: 14.w, vertical: 12.h),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          colors: [
            AppColors.paleTint(accent).withValues(alpha: 0.10),
            AppColors.paleTint(accent).withValues(alpha: 0.04),
          ],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(14.r),
        border: Border.all(color: accent.withValues(alpha: 0.25), width: 1.w),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(Icons.account_balance_wallet_outlined,
                  size: 16.sp, color: accent),
              SizedBox(width: 6.w),
              InterText(
                text: 'post_gain_estimate_title'.tr,
                fontSize: 12.sp,
                fontWeight: FontWeight.w800,
                color: accent,
              ),
            ],
          ),
          SizedBox(height: 10.h),
          line('post_gain_client_pays'.tr, totalLabel),
          Divider(
            height: 14.h,
            color: accent.withValues(alpha: 0.25),
          ),
          Row(
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              Expanded(
                child: InterText(
                  text: 'post_gain_you_get'.tr,
                  fontSize: 12.sp,
                  fontWeight: FontWeight.w700,
                  color: AppColors.textPrimary(context),
                ),
              ),
              InterText(
                text: earningsLabel,
                fontSize: 22.sp,
                fontWeight: FontWeight.w900,
                color: accent,
              ),
            ],
          ),
          SizedBox(height: 6.h),
          InterText(
            text: 'post_gain_variation_note'.tr,
            fontSize: 10.sp,
            fontWeight: FontWeight.w500,
            color: AppColors.textSecondary(context),
            maxLines: 3,
          ),
        ],
      ),
    );
  }

  /// 646 — « 💶 Ton gain — Ajoute ton prix par jour pour voir ton gain. »
  /// + « Ajouter mon tarif › ». Tout le bloc est un bouton (≥ 48 px).
  Widget _buildPriceHint646(BuildContext context) {
    final accent = _accent;
    final title = (priceHintTitle ?? '').trim().isNotEmpty
        ? priceHintTitle!.trim()
        : 'pam646_gain_title'.tr;
    final block = Container(
      key: const Key('rate646_price_hint'),
      width: double.infinity,
      constraints: const BoxConstraints(minHeight: 48),
      padding: EdgeInsets.symmetric(horizontal: 14.w, vertical: 12.h),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          colors: [
            AppColors.paleTint(accent).withValues(alpha: 0.10),
            AppColors.paleTint(accent).withValues(alpha: 0.04),
          ],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(14.r),
        border: Border.all(color: accent.withValues(alpha: 0.25), width: 1.w),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          InterText(
            text: title,
            fontSize: 12.sp,
            fontWeight: FontWeight.w800,
            color: accent,
            maxLines: 2,
          ),
          SizedBox(height: 6.h),
          InterText(
            text: priceHint!.trim(),
            fontSize: 13.sp,
            fontWeight: FontWeight.w600,
            color: AppColors.textPrimary(context),
            height: 1.35,
            maxLines: 5,
          ),
          if (onPriceHintTap != null) ...[
            SizedBox(height: 8.h),
            Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Flexible(
                  child: InterText(
                    text: 'pam646_gain_cta'.tr,
                    fontSize: 13.sp,
                    fontWeight: FontWeight.w800,
                    color: accent,
                    maxLines: 2,
                  ),
                ),
                SizedBox(width: 2.w),
                Icon(Icons.chevron_right_rounded, size: 18.sp, color: accent),
              ],
            ),
          ],
        ],
      ),
    );
    if (onPriceHintTap == null) return block;
    return Semantics(
      button: true,
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          key: const Key('rate646_price_hint_tap'),
          borderRadius: BorderRadius.circular(14.r),
          onTap: onPriceHintTap,
          child: block,
        ),
      ),
    );
  }

  /// Lot D — même format monétaire que partout (langue de l'app).
  String _formatMoneyShort(double amount, String currency) =>
      CurrencyHelper.formatCompact(currency, amount);

  // v425 — remplacé par _buildHeroBanner (maquette 221). Conservé au cas où.
  // ignore: unused_element
  Widget _buildImagesGrid(BuildContext context) {
    final imageCount = petImages.length;
    final spacing = 4.w; // Consistent spacing

    if (imageCount == 1) {
      // Single image - full width
      return _buildImageItem(context, petImages[0], 0, 1);
    } else if (imageCount == 2) {
      // Two images - side by side
      return Row(
        children: [
          Expanded(child: _buildImageItem(context, petImages[0], 0, 2)),
          SizedBox(width: spacing),
          Expanded(child: _buildImageItem(context, petImages[1], 1, 2)),
        ],
      );
    } else if (imageCount == 3) {
      // Three images - one large, two small
      return Row(
        children: [
          Expanded(
            flex: 2,
            child: _buildImageItem(context, petImages[0], 0, 3),
          ),
          SizedBox(width: spacing),
          Expanded(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                _buildImageItem(context, petImages[1], 1, 3),
                SizedBox(height: spacing),
                _buildImageItem(context, petImages[2], 2, 3),
              ],
            ),
          ),
        ],
      );
    } else if (imageCount == 4) {
      // Four images - 2x2 grid
      return Column(
        children: [
          Row(
            children: [
              Expanded(child: _buildImageItem(context, petImages[0], 0, 4)),
              SizedBox(width: spacing),
              Expanded(child: _buildImageItem(context, petImages[1], 1, 4)),
            ],
          ),
          SizedBox(height: spacing),
          Row(
            children: [
              Expanded(child: _buildImageItem(context, petImages[2], 2, 4)),
              SizedBox(width: spacing),
              Expanded(child: _buildImageItem(context, petImages[3], 3, 4)),
            ],
          ),
        ],
      );
    } else {
      // More than 4 images - show first 4 in 2x2 grid with overlay
      return Column(
        children: [
          Row(
            children: [
              Expanded(
                child: _buildImageItem(context, petImages[0], 0, imageCount),
              ),
              SizedBox(width: spacing),
              Expanded(
                child: _buildImageItem(context, petImages[1], 1, imageCount),
              ),
            ],
          ),
          SizedBox(height: spacing),
          Row(
            children: [
              Expanded(
                child: Stack(
                  fit: StackFit.expand,
                  children: [
                    _buildImageItem(context, petImages[2], 2, imageCount),
                    if (imageCount > 4)
                      Container(
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(12.r),
                          color: AppColors.scrim(0.6),
                        ),
                        child: Center(
                          child: Container(
                            padding: EdgeInsets.symmetric(
                              horizontal: 16.w,
                              vertical: 8.h,
                            ),
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              color: AppColors.scrim(0.3),
                            ),
                            child: InterText(
                              text: '+${imageCount - 4}',
                              fontSize: 24.sp,
                              fontWeight: FontWeight.bold,
                              color: AppColors.whiteColor,
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
              ),
              SizedBox(width: spacing),
              Expanded(
                child: _buildImageItem(context, petImages[3], 3, imageCount),
              ),
            ],
          ),
        ],
      );
    }
  }

  Widget _buildImageItem(
    BuildContext context,
    String imageUrl,
    int index,
    int total,
  ) {
    final height = _getImageHeight(total, index);
    final borderRadius = 12.r; // Consistent border radius

    return GestureDetector(
      onTap: () => _openPhotoViewer(context, index),
      onLongPress: () => ReportDialog.show(
        context: context,
        targetType: 'photo',
        targetId: '',
        photoUrl: imageUrl,
      ),
      child: Container(
        height: height,
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(borderRadius),
          color: AppColors.lightGrey,
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(borderRadius),
          child: Stack(
            fit: StackFit.expand,
            children: [
              isNetworkImage
                  ? CachedNetworkImage(
                      imageUrl: imageUrl,
                      memCacheWidth: 800, // v235.5 perf post image.
                      fit: BoxFit.cover,
                      placeholder: (context, url) => Container(
                        color: AppColors.lightGrey,
                        child: Center(
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            valueColor: AlwaysStoppedAnimation<Color>(
                              AppColors.primaryColor,
                            ),
                          ),
                        ),
                      ),
                      errorWidget: (context, url, error) => Container(
                        color: AppColors.lightGrey,
                        child: _buildImageLoadError(
                          context,
                          imageUrl: url,
                          isNetwork: true,
                        ),
                      ),
                    )
                  : Image.asset(
                      imageUrl,
                      fit: BoxFit.cover,
                      errorBuilder: (context, error, stackTrace) {
                        return Container(
                          color: AppColors.lightGrey,
                          child: _buildImageLoadError(context),
                        );
                      },
                    ),
              // Subtle overlay on hover/tap for better UX
              Material(
                color: Colors.transparent,
                child: InkWell(
                  onTap: () => _openPhotoViewer(context, index),
                  borderRadius: BorderRadius.circular(borderRadius),
                  child: Container(),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  double _getImageHeight(int total, int index) {
    // More consistent heights
    if (total == 1) {
      return 280.h; // Single image - slightly reduced for consistency
    } else if (total == 2) {
      return 220.h; // Two images - taller for better visibility
    } else if (total == 3) {
      if (index == 0) {
        return 220.h; // Large image
      } else {
        return 108.h; // Small images - calculated to fit perfectly
      }
    } else {
      // 4 or more images - consistent square-ish aspect ratio
      return 160.h;
    }
  }

  Widget _buildImageLoadError(
    BuildContext context, {
    String? imageUrl,
    bool isNetwork = false,
  }) {
    return Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(
            Icons.broken_image_outlined,
            size: 26.sp,
            color: AppColors.textSecondary(context),
          ),
          SizedBox(height: 6.h),
          InterText(
            text: 'post569_photo_failed'.tr,
            fontSize: 11.5.sp,
            fontWeight: FontWeight.w500,
            color: AppColors.textSecondary(context),
            maxLines: 2,
            textAlign: TextAlign.center,
          ),
          SizedBox(height: 4.h),
          TextButton.icon(
            onPressed: () async {
              if (isNetwork && imageUrl != null && imageUrl.isNotEmpty) {
                await CachedNetworkImage.evictFromCache(imageUrl);
              }
              (context as Element).markNeedsBuild();
            },
            icon: Icon(
              Icons.refresh,
              size: 16.sp,
              color: AppColors.primaryColor,
            ),
            label: InterText(
              text: 'common_refresh'.tr,
              fontSize: 12.sp,
              fontWeight: FontWeight.w500,
              color: AppColors.ownerText,
            ),
          ),
        ],
      ),
    );
  }

  void _openPhotoViewer(BuildContext context, int initialIndex) {
    // v573 — la visionneuse n'est plus un `Scaffold` noir coiffé d'une
    // `AppBar` noire (barre invisible sur fond noir, pas de compteur).
    //
    // Photos du réseau — le cas réel des annonces : on passe par la
    // visionneuse COMMUNE `lib/widgets/photo_viewer_screen.dart` (bouton
    // fermer rond translucide, compteur « 3 / 8 », `InteractiveViewer`,
    // décodage borné).
    final bool allNetwork = petImages.isNotEmpty &&
        petImages.every((String u) =>
            u.startsWith('http://') || u.startsWith('https://'));
    if (allNetwork) {
      openPhotoViewer(petImages, initialIndex: initialIndex);
      return;
    }

    // Photos locales (`isNetworkImage: false`) : la visionneuse commune ne
    // sait afficher que des URL, on garde donc `PhotoViewGallery` ici — mais
    // avec le même habillage : plus d'AppBar, bouton fermer rond translucide
    // et compteur.
    Get.to(
      () => _AssetPhotoViewer(
        images: petImages,
        initialIndex: initialIndex,
        isNetworkImage: isNetworkImage,
      ),
      transition: Transition.fadeIn,
      fullscreenDialog: true,
    );
  }

  /// v23.1 part 116 — Ruban URGENT pour les posts dont l'owner a un Boost
  /// profil actif. Le tier décide de l'intensité visuelle.
  /// v23.1 part 117 — i18n keys post_urgent_*.
  Widget _buildUrgentBanner() {
    String label;
    Color bg;
    PawIcon emoji;
    // v442 — détail prestataire (maquettes) : ruban « 🚀 BOOST ACTIF » teinté
    // à l'accent du rôle (vert walker / bleu sitter) au lieu du ruban URGENT
    // rouge/orange par tier (qui reste côté owner / feed).
    if (_isProviderView) {
      label = 'post_boost_active'.tr;
      bg = _accent;
      emoji = PawIcon.rocket;
    } else {
      switch (ownerBoostTier) {
        case 'platinum':
          label = 'post_urgent_platinum'.tr;
          bg = const Color(0xFFD32929);
          emoji = PawIcon.bolt;
          break;
        case 'gold':
          label = 'post_urgent_gold'.tr;
          bg = const Color(0xFFF5551A);
          emoji = PawIcon.rocket;
          break;
        case 'silver':
          label = 'post_urgent_silver'.tr;
          bg = const Color(0xFFE53715);
          emoji = PawIcon.rocket;
          break;
        case 'bronze':
        default:
          label = 'post_urgent_bronze'.tr;
          bg = const Color(0xFFF09300);
          emoji = PawIcon.rocket;
      }
    }
    return Container(
      width: double.infinity,
      padding: EdgeInsets.symmetric(horizontal: 14.w, vertical: 8.h),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          colors: [bg, bg.withValues(alpha: 0.85)],
          begin: Alignment.centerLeft,
          end: Alignment.centerRight,
        ),
        borderRadius: BorderRadius.only(
          topLeft: Radius.circular(19.r),
          topRight: Radius.circular(19.r),
        ),
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          PawIconWidget(emoji, size: 16.sp, color: Colors.white, fill: Colors.white.withValues(alpha: 0.3)),
          SizedBox(width: 6.w),
          Text(
            label,
            style: TextStyle(
              color: Colors.white,
              fontSize: 11.sp,
              fontWeight: FontWeight.w900,
              letterSpacing: 1.2,
            ),
          ),
        ],
      ),
    );
  }
}

/// v573 — visionneuse plein écran pour les photos LOCALES (assets).
///
/// Les annonces réelles passent par `openPhotoViewer` (visionneuse commune,
/// réseau). Celle-ci ne sert qu'au cas `isNetworkImage: false` et reprend le
/// même habillage : fond noir sans AppBar, bouton fermer rond translucide et
/// compteur « 3 / 8 ».
class _AssetPhotoViewer extends StatefulWidget {
  const _AssetPhotoViewer({
    required this.images,
    required this.initialIndex,
    required this.isNetworkImage,
  });

  final List<String> images;
  final int initialIndex;
  final bool isNetworkImage;

  @override
  State<_AssetPhotoViewer> createState() => _AssetPhotoViewerState();
}

class _AssetPhotoViewerState extends State<_AssetPhotoViewer> {
  late final PageController _pages;
  late int _index;

  @override
  void initState() {
    super.initState();
    _index = widget.images.isEmpty
        ? 0
        : widget.initialIndex.clamp(0, widget.images.length - 1);
    _pages = PageController(initialPage: _index);
  }

  @override
  void dispose() {
    _pages.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final MediaQueryData mq = MediaQuery.of(context);
    final bool multiple = widget.images.length > 1;
    // 667 (BOB, ZOE) — visionneuse sur fond noir : heure et icônes du
    // téléphone en BLANC (règle unique StatusBar667), iOS et Android.
    return StatusBar667.region(
      style: StatusBar667.colored(),
      child: Scaffold(
      backgroundColor: Colors.black,
      body: PawPatternBackground(
          color: AppColors.activeRoleAccent(),
          child: Stack(
        children: <Widget>[
          Positioned.fill(
            child: PhotoViewGallery.builder(
              scrollPhysics: const BouncingScrollPhysics(),
              builder: (BuildContext context, int index) {
                return PhotoViewGalleryPageOptions(
                  imageProvider: widget.isNetworkImage
                      ? NetworkImage(widget.images[index])
                      : AssetImage(widget.images[index]) as ImageProvider,
                  initialScale: PhotoViewComputedScale.contained,
                  minScale: PhotoViewComputedScale.contained,
                  maxScale: PhotoViewComputedScale.covered * 2,
                  // 620 — photo morte (401/404) : patte, jamais une erreur.
                  errorBuilder: (_, __, ___) => const NetImageFallback620(),
                );
              },
              itemCount: widget.images.length,
              loadingBuilder: (context, event) => const Center(
                child: SizedBox(
                  width: 28,
                  height: 28,
                  child: CircularProgressIndicator(
                    strokeWidth: 2.4,
                    valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
                  ),
                ),
              ),
              backgroundDecoration: const BoxDecoration(color: Colors.black),
              pageController: _pages,
              onPageChanged: (int index) => setState(() => _index = index),
            ),
          ),
          Positioned(
            top: mq.padding.top + 8,
            left: 12,
            child: Material(
              color: Colors.white.withValues(alpha: 0.16),
              shape: const CircleBorder(),
              clipBehavior: Clip.antiAlias,
              child: InkWell(
                onTap: () => Navigator.of(context).maybePop(),
                child: SizedBox(
                  width: 44,
                  height: 44,
                  child: Tooltip(
                    message: 'common_close'.tr,
                    child: const Icon(Icons.close_rounded,
                        color: Colors.white, size: 22),
                  ),
                ),
              ),
            ),
          ),
          if (multiple)
            Positioned(
              top: mq.padding.top + 14,
              left: 0,
              right: 0,
              child: Center(
                child: Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
                  decoration: BoxDecoration(
                    color: Colors.white.withValues(alpha: 0.16),
                    borderRadius: BorderRadius.circular(20),
                  ),
                  child: InterText(
                    text: '${_index + 1} / ${widget.images.length}',
                    fontSize: 13,
                    fontWeight: FontWeight.w700,
                    color: Colors.white,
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
}

/// 655 (audit P3-22) — corps d'annonce posé par défaut (« Demande de
/// réservation » dans une des langues), donc sans information à montrer.
bool isDefaultPostBody655(String? body) {
  switch ((body ?? '').toLowerCase().trim()) {
    case 'reservation request':
    case 'demande de réservation':
    case 'demande de reservation':
    case 'solicitud de reserva':
    case 'reservierungsanfrage':
    case 'richiesta di prenotazione':
    case 'pedido de reserva':
      return true;
    default:
      return false;
  }
}
