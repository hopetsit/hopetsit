// 676 (Daniel, 23/12) — FICHE PROPRIÉTAIRE vue par quelqu'un d'autre, avec le
// MÊME habillage que les fiches gardien et promeneur (`profile_kit670.dart`) :
// photo en couverture, portrait rond, pastilles, cartes. Affichage seulement :
// mêmes demandes, même candidature, même « Écrire à … », même fiche d'animal.
// Vrai nom et TOUS les animaux : lus sur le profil public quand l'écran qui
// ouvre la fiche ne les connaît pas (lien d'ami) ou n'en connaît qu'une partie
// (ouverte depuis une demande).
import 'package:hopetsit/utils/units657.dart';
import 'package:hopetsit/views/shared/my_price665.dart';
import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/paw_icons.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/repositories/pet_repository.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/logger.dart';
import 'package:hopetsit/views/pet_sitter/widgets/pet_detail_screen.dart';
import 'package:hopetsit/views/shared/pet_sheet655.dart' show petAge655;
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/views/service_provider/widgets/owner_profile676.dart';
import 'package:hopetsit/views/service_provider/widgets/profile_kit670.dart';
import 'package:hopetsit/views/service_provider/widgets/public_profile_kit.dart' show PublicProfileActionBar;
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/views/map/pawmap_rates.dart';
import 'package:geolocator/geolocator.dart';
import 'package:hopetsit/data/network/secure_token_store.dart';
import 'package:hopetsit/models/owner_active_request.dart';
import 'package:hopetsit/repositories/sitter_repository.dart';
import 'package:hopetsit/services/propose_services_service.dart';
import 'package:hopetsit/services/self_profiles_service.dart';
import 'package:hopetsit/views/map/widgets/pawmap_buttons.dart';
import 'package:hopetsit/views/map/widgets/pawmap_pins.dart';
import 'package:hopetsit/views/service_provider/widgets/book_as_owner.dart';
import 'package:hopetsit/views/chat_shared/chat_open0812.dart'; // 08/12 lot C
import 'package:hopetsit/views/service_provider/widgets/owner_requests_card.dart';

/// #107 — Vue PROFIL PROPRIÉTAIRE en lecture seule, ouverte par un prestataire
/// (promeneur / pet-sitter) depuis l'en-tête (avatar + nom) d'une annonce
/// owner. Affiche : avatar + nom, ville/localisation, « membre depuis » si
/// connu, « À propos de moi » (bio), puis les ANIMAUX de l'annonce sous forme
/// de cartes cliquables → chaque carte ouvre la fiche animal via le même
/// chemin que sitter_homescreen._handleCardTap (PetRepository.getPetById →
/// PetDetailScreen).
///
/// On réutilise les données déjà portées par le post (owner + pets) ; aucune
/// nouvelle source réseau côté owner. Les fiches animaux, elles, sont
/// chargées à la demande au tap (même endpoint que le feed).
class OwnerProfileViewScreen extends StatefulWidget {
  const OwnerProfileViewScreen({
    super.key,
    required this.ownerId,
    required this.ownerName,
    this.ownerAvatar,
    this.ownerBio,
    this.ownerCity,
    this.memberSince,
    this.pets = const <PostPet>[],
    this.requestsLoader,
    this.proposer,
    this.profileLoader,
  });

  /// v594 — injection pour les tests : lecture du profil public (null = réseau).
  final Future<Map<String, dynamic>?> Function(String ownerId)? profileLoader;

  /// v586 (point 9) — injection pour les tests : lecture des demandes
  /// actives et envoi de la candidature (null = réseau réel).
  final Future<List<OwnerActiveRequest>> Function(String ownerId)?
  requestsLoader;
  final Future<OwnerRequestApplyState> Function(
    OwnerActiveRequest r,
    String role,
  )?
  proposer;

  final String ownerId;
  final String ownerName;
  final String? ownerAvatar;
  final String? ownerBio;
  final String? ownerCity;

  /// Libellé déjà localisé « Membre depuis … » (optionnel). Null/vide ⇒ masqué.
  final String? memberSince;

  /// Animaux de l'annonce (cartes cliquables → fiche animal).
  final List<PostPet> pets;

  @override
  State<OwnerProfileViewScreen> createState() => _OwnerProfileViewScreenState();
}

class _OwnerProfileViewScreenState extends State<OwnerProfileViewScreen> {
  // v586 (point 9) — demandes en cours + candidature en un appui.
  List<OwnerActiveRequest> _requests = const <OwnerActiveRequest>[];
  final Map<String, OwnerRequestApplyState> _states =
      <String, OwnerRequestApplyState>{};
  bool _startingChat = false;

  // v594 — Daniel : « ma grande page de profil est vide ». Depuis la PawMap
  // la page ne recevait que nom + photo : on charge le profil public (bio,
  // ville, animaux) et on complète ce que l'appelant n'a pas fourni.
  String? _bio;
  String? _city;
  String? _avatar;
  List<PostPet> _pets = const <PostPet>[];

  // 676 — vrai nom, date d'inscription, identité : du profil public.
  String _serverName = '';
  String? _createdAt;
  bool _verified = false;

  /// Le profil public n'a pas encore répondu : aucun nom inventé entre-temps.
  bool _loading = true;

  /// Le nom à montrer : celui reçu, sinon celui du serveur.
  String get _name => ownerName676(widget.ownerName, _serverName, generic: 'common_user'.tr);
  String get _avatarUrl => (widget.ownerAvatar ?? '').trim().isNotEmpty ? widget.ownerAvatar!.trim() : (_avatar ?? '').trim();

  /// Rôle du spectateur : seul un gardien / promeneur connecté, qui ne regarde
  /// pas sa propre fiche, voit les demandes, la candidature et « Message ».
  String get _viewerRole => viewerRoleNow();
  bool get _providerViewer {
    final String r = _viewerRole;
    if (r != 'sitter' && r != 'walker') return false;
    if (widget.ownerId.trim().isEmpty || SelfProfiles.isMe(widget.ownerId)) {
      return false;
    }
    return widget.requestsLoader != null ||
        (SecureTokenStore.currentToken() ?? '').isNotEmpty;
  }

  @override
  void initState() {
    super.initState();
    if (_providerViewer) _loadRequests();
    _loadPublicProfile();
  }

  Future<void> _loadPublicProfile() async {
    await _readPublicProfile();
    if (mounted) setState(() => _loading = false);
  }

  Future<void> _readPublicProfile() async {
    final String id = widget.ownerId.trim();
    if (id.isEmpty) return;
    try {
      Map<String, dynamic>? m;
      if (widget.profileLoader != null) {
        m = await widget.profileLoader!(id);
      } else {
        if ((SecureTokenStore.currentToken() ?? '').isEmpty) return;
        if (!Get.isRegistered<SitterRepository>()) return;
        m = await Get.find<SitterRepository>().getOwnerPublicProfile(id);
      }
      if (m == null || !mounted) return;
      final pets = (m['pets'] is List)
          ? (m['pets'] as List)
              .whereType<Map>()
              .map((e) => PostPet.fromJson(Map<String, dynamic>.from(e)))
              .toList()
          : const <PostPet>[];
      setState(() {
        _bio = (m!['bio'] ?? '').toString();
        _city = (m['city'] ?? '').toString();
        _avatar = (m['avatar'] ?? '').toString();
        _pets = pets;
        _serverName = (m['name'] ?? '').toString();
        _createdAt = m['createdAt']?.toString();
        _verified = m['identityVerified'] == true; // absent du serveur aujourd'hui : pas de pastille
      });
    } catch (e) {
      // La page reste lisible avec ce que l'appelant a fourni.
      AppLogger.logError('[owner profile] profil public', error: e);
    }
  }

  /// 676 — ceux de la demande d'abord, puis tous les autres.
  List<PostPet> get _shownPets => ownerPets676(widget.pets, _pets);

  Future<void> _loadRequests() async {
    try {
      final List<OwnerActiveRequest> list;
      if (widget.requestsLoader != null) {
        list = await widget.requestsLoader!(widget.ownerId);
      } else {
        if (!Get.isRegistered<SitterRepository>()) return;
        final Position? pos = await _lastKnownPosition();
        list = await Get.find<SitterRepository>().getOwnerActiveRequests(
          widget.ownerId,
          lat: pos?.latitude,
          lng: pos?.longitude,
        );
      }
      if (!mounted) return;
      setState(() => _requests = list);
    } catch (e) {
      // Pas de carte plutôt qu'une erreur : la fiche reste lisible.
      AppLogger.logError('[owner profile] demandes en cours', error: e);
    }
  }

  /// Dernière position connue SANS jamais demander l'autorisation (la
  /// distance est un plus ; la ville suffit).
  Future<Position?> _lastKnownPosition() async {
    try {
      final p = await Geolocator.checkPermission();
      if (p != LocationPermission.always && p != LocationPermission.whileInUse) {
        return null;
      }
      return await Geolocator.getLastKnownPosition().timeout(
        const Duration(seconds: 2),
      );
    } catch (_) {
      return null;
    }
  }

  Future<void> _propose(OwnerActiveRequest r) async {
    final OwnerRequestApplyState current =
        _states[r.id] ?? applyStateFromServer(r.myApplication);
    if (current != OwnerRequestApplyState.idle) return;
    setState(() => _states[r.id] = OwnerRequestApplyState.busy);
    final String role = _viewerRole;
    final OwnerRequestApplyState next = widget.proposer != null
        ? await widget.proposer!(r, role)
        : await proposeMyServices(r, role: role);
    if (!mounted) return;
    setState(() => _states[r.id] = next);
    if (widget.proposer == null && next == OwnerRequestApplyState.sent) {
      await photoAfterApply665(context, r.id); // 665 — après l'envoi
    }
  }

  /// 665 — je donne mon prix, puis la candidature part avec.
  Future<void> _proposeAtMyPrice665(OwnerActiveRequest r) async {
    final double? v = await showMyPriceSheet665(
      context,
      accent: _viewerRole == 'walker' ? AppColors.walkerAccent : AppColors.sitterAccent,
      currency: r.currency,
      currentNet: r.budget > 0 ? r.budget : null,
      ownerFirst: _name.split(RegExp(r'\s+')).first,
      sendLabel: 'price665_send'.tr,
    );
    if (v == null || !mounted) return;
    ApplyPrice665.put(r.id, v);
    await _propose(r);
    ApplyPrice665.put(r.id, null);
  }

  /// Message au propriétaire : route du prestataire (`start-by-sitter` /
  /// `start-by-walker`), la même que depuis une candidature.
  // 08/12 (ZOE, lot C) — carte « Ses demandes » : cible de « Voir les
  // demandes de [prénom] » quand le serveur dit qu'il faut d'abord candidater.
  final GlobalKey _requestsKey0812 = GlobalKey();

  Future<void> _message() async {
    if (_startingChat) return;
    setState(() => _startingChat = true);
    try {
      // 08/12 (ZOE, lot C) — chemin unique : fil existant retrouvé, double
      // appui sans 2e écran, étape manquante expliquée (402).
      await ChatOpen0812.open(
        context: context,
        peerId: widget.ownerId,
        peerRole: 'owner',
        peerName: _name,
        peerAvatar: _avatarUrl,
        viewerRole: _viewerRole == 'walker' ? 'walker' : 'sitter',
        onApply: _requests.isEmpty
            ? null
            : () {
                final ctx = _requestsKey0812.currentContext;
                if (ctx != null) {
                  Scrollable.ensureVisible(ctx,
                      duration: const Duration(milliseconds: 350),
                      alignment: 0.1);
                }
              },
      );
    } finally {
      if (mounted) setState(() => _startingChat = false);
    }
  }

  Widget _actionBar() {
    final Color color = PawMapLegend.roleColor(_viewerRole);
    return PublicProfileActionBar(
      key: const ValueKey<String>('owner_profile_action_bar'),
      child: PawSignatureButton(
        key: const ValueKey<String>('owner_profile_message'),
        // Avec une demande active, l'action principale est la candidature
        // (dans la carte) : Message passe en secondaire.
        kind: _requests.isEmpty
            ? PawButtonKind.primary
            : PawButtonKind.secondary,
        // 08/12 (ZOE, lot C, §3) — « Écrire à [prénom] ».
        label: ChatOpen0812.writeLabel(_name),
        icon: Icons.chat_bubble_rounded,
        color: color,
        loading: _startingChat,
        onTap: _message,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final String bio = ((widget.ownerBio ?? '').trim().isNotEmpty ? widget.ownerBio! : (_bio ?? '')).trim();
    final String city = ((widget.ownerCity ?? '').trim().isNotEmpty ? widget.ownerCity! : (_city ?? '')).trim();
    final List<PostPet> pets = _shownPets;
    final String given = (widget.memberSince ?? '').trim();
    final String since = given.isNotEmpty ? given : memberSince676(_createdAt);

    return Scaffold(
      backgroundColor: AppColors.scaffold(context),
      body: Profile670(
        role: 'owner',
        // Ni nom reçu ni nom du serveur (profil introuvable) : le mot général, jamais avant d'avoir la réponse.
        name: _name.isNotEmpty || _loading ? _name : 'common_user'.tr,
        photo: _avatarUrl,
        title: const SizedBox.shrink(),
        location: city,
        verified: _verified,
        facts676: <(IconData, String)>[
          if (pets.isNotEmpty) (Icons.pets_rounded, petsText676(pets.length)),
          if (since.isNotEmpty) (Icons.event_available_rounded, since),
        ],
        rates: const PawProviderRates(currency: 'EUR', role: 'owner'), // un propriétaire n'a pas de tarif : carte absente
        // v586 (point 9) — ses demandes en cours d'abord, candidature en un
        // appui (gardien / promeneur).
        booking: _providerViewer && _requests.isNotEmpty
            ? KeyedSubtree(
                key: _requestsKey0812, // 08/12 lot C
                child: OwnerRequestsCard(
                  requests: _requests,
                  viewerRole: _viewerRole,
                  states: _states,
                  onPropose: _propose,
                  onProposePrice665: _proposeAtMyPrice665,
                ),
              )
            : null,
        bio: bio,
        sections: <Widget>[
          if (pets.isNotEmpty)
            ProfileCard670(
              key: const ValueKey<String>('owner676_pets'),
              role: 'owner',
              icon: Icons.pets_rounded,
              title: 'owner_profile_pets'.tr,
              count676: pets.length,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: <Widget>[
                  for (int i = 0; i < pets.length; i++) ...<Widget>[
                    if (i > 0) const SizedBox(height: 10),
                    _petRow(pets[i]),
                  ],
                ],
              ),
            ),
        ],
        bottomBar: _providerViewer ? _actionBar() : SizedBox(height: appBottomInset(context)),
      ),
    );
  }

  Widget _petRow(PostPet pet) => ProfilePet676(
        key: ValueKey<String>('owner676_pet_${pet.id}'),
        role: 'owner',
        name: pet.petName.trim().isNotEmpty ? pet.petName.trim() : 'lists569_pet_fallback'.tr,
        meta: <String>[
          if (pet.breed.trim().isNotEmpty) pet.breed.trim(),
          if (petAge655(pet.age).isNotEmpty) petAge655(pet.age).replaceAll(' ', '\u00A0'), // « 3 ans » ne se coupe pas
        ].join(' · '),
        photo: pet.avatar,
        species: petSpeciesPawIcon(pet.category),
        onTap: pet.id.isNotEmpty ? () => _openPetDetails(pet.id) : null,
      );

  /// Ouvre la fiche animal — MÊME chemin que sitter_homescreen._handleCardTap :
  /// PetRepository.getPetById → mapping → PetDetailScreen.
  Future<void> _openPetDetails(String petId) async {
    showDialog(
      context: context,
      barrierDismissible: false,
      // v569 — même carte de chargement que le reste du lot.
      builder: (context) => Center(
        child: Container(
          padding: EdgeInsets.symmetric(horizontal: 24.w, vertical: 22.h),
          decoration: BoxDecoration(
            color: AppColors.card(context),
            borderRadius: BorderRadius.circular(18.r),
            boxShadow: AppColors.cardShadow(context),
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              CircularProgressIndicator(
                strokeWidth: 2.6,
                valueColor: AlwaysStoppedAnimation<Color>(
                  AppColors.primaryColor,
                ),
              ),
              SizedBox(height: 16.h),
              InterText(
                text: 'pet_detail_loading'.tr,
                fontSize: 13,
                fontWeight: FontWeight.w600,
                color: AppColors.textPrimary(context),
              ),
            ],
          ),
        ),
      ),
    );

    try {
      final petRepository = Get.find<PetRepository>();
      final pet = await petRepository.getPetById(petId);

      if (mounted) Navigator.of(context).pop();

      final age = pet.age.isNotEmpty ? pet.age : 'label_not_available'.tr;
      final gender = 'pet_detail_gender_unknown'.tr;
      final weight = pet.weight.isNotEmpty
          ? Units657.weight(pet.weight) // 667 — livres pour un compte US
          : 'label_not_available'.tr;
      final height = pet.height.isNotEmpty
          ? Units657.height(pet.height) // 667 — pouces pour un compte US
          : 'label_not_available'.tr;
      final description = pet.bio.isNotEmpty
          ? pet.bio
          : 'pet_detail_no_description'.tr;

      final List<String> galleryImages = [];
      if (pet.photos.isNotEmpty) {
        for (var photo in pet.photos) {
          if (photo is Map<String, dynamic> && photo['url'] != null) {
            galleryImages.add(photo['url'].toString());
          } else if (photo is String) {
            galleryImages.add(photo);
          }
        }
      }

      // Lot 10 — rien de renseigné (ou masqué par le serveur) : section
      // cachée, jamais « Aucune vaccination » à la place de « non précisé ».
      final vaccinations = pet.vaccinations;

      final List<String> petImages = [];
      if (pet.avatar.url.isNotEmpty) {
        petImages.add(pet.avatar.url);
      }
      for (var galleryImage in galleryImages) {
        if (!petImages.contains(galleryImage)) {
          petImages.add(galleryImage);
        }
      }

      final ownerName = pet.owner?.name;
      final ownerAvatar = pet.owner?.avatar;
      final ownerCity = pet.owner?.city;
      final ownerCreatedAt = pet.owner?.createdAt;
      final ownerUpdatedAt = pet.owner?.updatedAt;

      final passportNumber = pet.passportNumber.isNotEmpty
          ? pet.passportNumber
          : null;
      final chipNumber = pet.chipNumber.isNotEmpty ? pet.chipNumber : null;
      final medicationAllergies = pet.medicationAllergies.isNotEmpty
          ? pet.medicationAllergies
          : null;
      final dob = pet.dob.isNotEmpty ? pet.dob : null;
      final category = pet.category.isNotEmpty ? pet.category : null;

      if (mounted) {
        Navigator.push(
          context,
          MaterialPageRoute(
            builder: (context) => PetDetailScreen(
              petName: pet.petName,
              breed: pet.breed.isNotEmpty
                  ? pet.breed
                  : 'pet_detail_breed_unknown'.tr,
              age: age,
              gender: gender,
              weight: weight,
              height: height,
              description: description,
              vaccinations: vaccinations,
              galleryImages: galleryImages,
              petImages: petImages,
              ownerName: ownerName,
              ownerAvatar: ownerAvatar,
              ownerCity: ownerCity,
              ownerCreatedAt: ownerCreatedAt,
              ownerUpdatedAt: ownerUpdatedAt,
              passportNumber: passportNumber,
              chipNumber: chipNumber,
              medicationAllergies: medicationAllergies,
              dob: dob,
              category: category,
            ),
          ),
        );
      }
    } on ApiException catch (error) {
      if (mounted) Navigator.of(context).pop();
      AppLogger.logError('Failed to load pet details', error: error.message);
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: error.message,
      );
    } catch (error) {
      if (mounted) Navigator.of(context).pop();
      AppLogger.logError('Failed to load pet details', error: error);
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'pet_detail_load_error'.tr,
      );
    }
  }
}
