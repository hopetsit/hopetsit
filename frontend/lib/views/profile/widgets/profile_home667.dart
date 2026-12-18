// 667 (PAM, 17/12/2026) — LE PROFIL des 3 rôles (maquettes « prof0..2 »).
//
// Avant : une page de trois écrans de haut où tout était à la suite. Maintenant
// un en-tête court, « Mon profil » et son avancement, trois raccourcis, puis
// SIX rangées. Chaque rangée ouvre une page avec ses réglages — les mêmes qu'avant
// (`ProfileCategories`), aucun retiré.
//
// « Boutique et abonnements » dit l'accès en cours (Daniel, 16/12) : voir
// `utils/access667.dart`.
import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/models/profile_model.dart';
import 'package:hopetsit/utils/access667.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/profile_completion.dart';
import 'package:hopetsit/views/auth/widgets/entry667.dart' show EntryRex667, dz667;
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667, pop667;
import 'package:hopetsit/views/pet_owner/payments/owner_payments_screen.dart';
import 'package:hopetsit/views/pet_owner/posts/my_posts_screen.dart';
import 'package:hopetsit/views/pet_sitter/profile/availability_calendar_screen.dart';
import 'package:hopetsit/views/profile/my_pets_screen.dart';
import 'package:hopetsit/views/profile/my_rates_screen.dart';
import 'package:hopetsit/views/profile/widgets/my_profiles_card.dart';
import 'package:hopetsit/views/profile/widgets/profile0812.dart';
import 'package:hopetsit/views/profile/widgets/profile_categories.dart';
import 'package:hopetsit/views/profile/widgets/profile_completion_card.dart';
import 'package:hopetsit/views/profile/widgets/profile_hero.dart';
import 'package:hopetsit/views/profile/widgets/profile_load_reveal.dart';
import 'package:hopetsit/views/profile/widgets/profile_settings_host.dart';
import 'package:hopetsit/views/profile/widgets/profile_ui_kit.dart';
import 'package:hopetsit/views/shared/widgets/home667_kit.dart' show HomeBackdrop667;
import 'package:hopetsit/views/shared/widgets/scroll_veil656.dart';
import 'package:hopetsit/views/wallet/wallet_screen.dart';
import 'package:hopetsit/widgets/active_benefits_row.dart';
import 'package:hopetsit/views/boost/shop_home667.dart';

/// Ce que chaque rôle branche : mêmes contrôleurs et mêmes actions qu'avant.
class ProfileKit667 {
  const ProfileKit667({
    required this.role,
    required this.host,
    required this.userName,
    required this.profileImageUrl,
    required this.isLoading,
    required this.onCamera,
    required this.onEdit,
    required this.onLogout,
    this.isUploadingImage,
    this.onPets,
    this.onPhoto,
    this.accountExtra = const <Widget>[],
    this.workExtra = const <Widget>[],
    this.banner,
  });

  /// 'owner' | 'sitter' | 'walker'.
  final String role;
  final ProfileSettingsHost host;
  final RxString userName;
  final RxString profileImageUrl;
  final RxBool isLoading;
  final RxBool? isUploadingImage;
  final VoidCallback onCamera;

  /// Ouvre « Modifier mon profil », au besoin sur un champ. ATTENDU : le
  /// pourcentage est relu au retour (Daniel, 21/09).
  final Future<void> Function(String? focusField) onEdit;
  final Future<void> Function()? onPets;
  final Future<void> Function()? onPhoto;
  final void Function(BuildContext context) onLogout;

  /// Pièces propres au rôle (« Ramène tes clients », vidéo…).
  final List<Widget> accountExtra;
  final List<Widget> workExtra;

  /// Bandeau d'identité à vérifier (prestataires), sous « Mon profil ».
  final Widget? banner;

  bool get isOwner => role == 'owner';
  Color get accent => AppColors.roleAccent(role);
  Rxn<ProfileModel> get profile => host.profile;

  Future<void> editThenReload([String? focus]) async {
    await onEdit(focus);
    await host.loadMyProfile();
  }
}

class ProfileHome667 extends StatelessWidget {
  const ProfileHome667({super.key, required this.kit});
  final ProfileKit667 kit;

  @override
  Widget build(BuildContext context) {
    final Color accent = kit.accent;
    return Scaffold(
      backgroundColor: D667.page(context),
      body: ScrollVeil656(
        // 656 — rien ne passe sous l'heure du téléphone en défilant.
        color: D667.page(context),
        child: HomeBackdrop667(
          accent: accent,
          child: SingleChildScrollView(
            child: Column(
              children: <Widget>[
                ProfileHero(
                  role: kit.role,
                  userName: kit.userName,
                  profileImageUrl: kit.profileImageUrl,
                  profile: kit.profile,
                  isUploadingImage: kit.isUploadingImage,
                  onCamera: kit.onCamera,
                ),
                // v592 — le contenu sous l'en-tête apparaît d'UN seul fondu,
                // déjà à sa forme finale (chez les prestataires, le bandeau
                // d'identité dépend de /users/me/benefits : on l'attend).
                ProfileLoadReveal(
                  isReady: () =>
                      (kit.profile.value != null || !kit.isLoading.value) &&
                      (kit.isOwner || ActiveBenefitsRow.settledForSession),
                  child: Padding(
                    // Dégage le bas au-dessus du menu flottant.
                    padding: EdgeInsets.fromLTRB(16, 14, 16, 124 + appBottomInset(context)),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: <Widget>[
                        ProfileProgress667(kit: kit),
                        if (kit.banner != null) kit.banner!,
                        const SizedBox(height: 14),
                        _Quick667(kit: kit),
                        const SizedBox(height: 14),
                        ProfileMenu667(kit: kit),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// « Mon profil · 43 % », la barre et Rex. Un appui : ce qui manque, ou
/// « Modifier mon profil » quand tout est rempli.
class ProfileProgress667 extends StatelessWidget {
  const ProfileProgress667({super.key, required this.kit});
  final ProfileKit667 kit;

  @override
  Widget build(BuildContext context) {
    final Color accent = kit.accent;
    return Obx(() {
      final ProfileModel? p = kit.profile.value;
      final int percent = p == null
          ? 0
          : profileCompletionPercentFor(ProfileCompletionInput.fromProfile(p), kit.role);
      final bool full = percent >= 100;
      return Semantics(
        button: true,
        child: Material(
          key: const ValueKey<String>('profile667_progress'),
          color: D667.card(context),
          borderRadius: BorderRadius.circular(D667.rCard),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: () => full || p == null ? kit.editThenReload() : showProfileMissing667(context, kit),
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 12, 10, 12),
              child: Row(children: <Widget>[
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: <Widget>[
                      Row(children: <Widget>[
                        Expanded(
                          child: Text(dz667('p_my'), style: pop667(size: 17, color: D667.ink(context))),
                        ),
                        const SizedBox(width: 8),
                        Text(p == null ? '' : '$percent %',
                            style: inter667(
                                size: 14, weight: FontWeight.w700, color: D667.accent(context, accent))),
                      ]),
                      const SizedBox(height: 9),
                      ClipRRect(
                        borderRadius: BorderRadius.circular(4),
                        child: LinearProgressIndicator(
                          value: percent / 100,
                          minHeight: 7,
                          backgroundColor: D667.slot(context, accent),
                          valueColor: AlwaysStoppedAnimation<Color>(D667.of(accent).main),
                        ),
                      ),
                      const SizedBox(height: 10),
                      Text(full || p == null ? dz667('p_edit') : dz667('p_fill'),
                          style: inter667(
                              size: 14, weight: FontWeight.w700, color: D667.accent(context, accent))),
                    ],
                  ),
                ),
                const SizedBox(width: 10),
                EntryRex667(
                  kit.isOwner
                      ? EntryRex667.heart
                      : kit.role == 'sitter'
                          ? EntryRex667.cat
                          : EntryRex667.leash,
                  width: 76,
                  height: 76,
                ),
              ]),
            ),
          ),
        ),
      );
    });
  }
}

/// Ce qu'il manque au profil : une pastille par élément, chacune ouvre SON
/// écran ; la liste se met à jour au retour.
Future<void> showProfileMissing667(BuildContext context, ProfileKit667 kit) => showProfileSheet<void>(
      context,
      builder: (ctx) => SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
        child: Column(mainAxisSize: MainAxisSize.min, children: <Widget>[
          const ProfileSheetHandle(),
          Obx(() => ProfileCompletionCard(
                profile: kit.profile.value,
                role: kit.role,
                accent: kit.accent,
                onEditProfile: kit.onEdit,
                onPets: kit.onPets,
                onPhoto: kit.onPhoto,
                onChanged: kit.host.loadMyProfile,
              )),
          ProfilePrimaryButton(
            label: dz667('p_edit'),
            accent: kit.accent,
            onTap: () {
              Navigator.of(ctx).pop();
              kit.editThenReload();
            },
          ),
        ]),
      ),
    );

/// Trois raccourcis du rôle : case teintée, nom dessous.
class _Quick667 extends StatelessWidget {
  const _Quick667({required this.kit});
  final ProfileKit667 kit;

  @override
  Widget build(BuildContext context) {
    final List<(String, IconData, VoidCallback)> tiles = kit.isOwner
        ? <(String, IconData, VoidCallback)>[
            ('q_pets', Icons.pets_rounded, () => Get.to(() => const MyPetsScreen())),
            ('q_posts', Icons.campaign_rounded, () => Get.to(() => const MyPostsScreen())),
            ('q_pay', Icons.credit_card_rounded, () => Get.to(() => const OwnerPaymentsScreen())),
          ]
        : <(String, IconData, VoidCallback)>[
            ('q_rates', Icons.sell_rounded, () => Get.to(() => MyRatesScreen(role: kit.role))),
            (
              'q_dispo',
              Icons.calendar_month_rounded,
              () => Get.to(() => AvailabilityCalendarScreen(role: kit.role == 'walker' ? 'walker' : null))
            ),
            ('q_wallet', Icons.account_balance_wallet_rounded, () => Get.to(() => const WalletScreen())),
          ];
    final Color accent = kit.accent;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: <Widget>[
        for (final (String k, IconData icon, VoidCallback go) in tiles)
          Expanded(
            child: Semantics(
              button: true,
              label: dz667(k),
              excludeSemantics: true,
              child: GestureDetector(
                key: ValueKey<String>('profile667_$k'),
                behavior: HitTestBehavior.opaque,
                onTap: go,
                child: Column(children: <Widget>[
                  Container(
                    width: 52,
                    height: 52,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                        color: D667.tint(context, accent), borderRadius: BorderRadius.circular(18)),
                    child: Icon(icon, size: 25, color: D667.onTint(context, accent)),
                  ),
                  const SizedBox(height: 7),
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 3),
                    child: FittedBox(
                      fit: BoxFit.scaleDown,
                      child: Text(dz667(k),
                          maxLines: 1,
                          style: inter667(
                              size: 13.5, weight: FontWeight.w700, color: D667.ink(context), height: 1.2)),
                    ),
                  ),
                ]),
              ),
            ),
          ),
      ],
    );
  }
}

/// Les six rangées du profil.
class ProfileMenu667 extends StatelessWidget {
  const ProfileMenu667({super.key, required this.kit});
  final ProfileKit667 kit;

  void _open(String title, Set<ProfileSection667> sections) =>
      Get.to(() => ProfileSectionPage667(kit: kit, title: title, sections: sections));

  @override
  Widget build(BuildContext context) {
    final Color accent = kit.accent;
    Widget row(String key, IconData icon, Set<ProfileSection667> s, {String? page, String? sub}) => ProfileRow(
          key: ValueKey<String>('profile667_$key'),
          icon: icon,
          color: accent,
          title: dz667(key),
          subtitle: sub,
          onTap: () => _open(dz667(page ?? key), s),
        );
    return ProfileGroupCard(children: <Widget>[
      row('p_account', Icons.person_outline_rounded, {ProfileSection667.account}),
      kit.isOwner
          ? row('p_pets', Icons.pets_rounded, {ProfileSection667.work})
          : row('p_activity', Icons.work_outline_rounded, {ProfileSection667.work}),
      row(kit.isOwner ? 'p_pay_owner' : 'p_pay_pro', Icons.account_balance_wallet_outlined,
          {ProfileSection667.payments}),
      // Daniel, 16/12 — l'accès en cours, dit par le serveur.
      Obx(() {
        final String line = accessLine667(accesses667(ActiveBenefitsRow.sessionBenefits));
        return ProfileRow(
          key: const ValueKey<String>('profile667_p_shop'),
          icon: Icons.shopping_bag_outlined,
          color: accent,
          title: dz667('p_shop'),
          subtitle: line.isEmpty ? 'profile_shop_subtitle'.tr : line,
          onTap: () => Get.to(() => const ShopHome667()),
        );
      }),
      row('p_prefs', Icons.tune_rounded, {ProfileSection667.prefs}),
      row('p_safe', Icons.verified_user_outlined, {ProfileSection667.security, ProfileSection667.help},
          page: 'p_safe_t'),
    ]);
  }
}

/// Une section du profil sur sa page.
class ProfileSectionPage667 extends StatelessWidget {
  const ProfileSectionPage667({super.key, required this.kit, required this.title, required this.sections});
  final ProfileKit667 kit;
  final String title;
  final Set<ProfileSection667> sections;

  @override
  Widget build(BuildContext context) {
    final bool account = sections.contains(ProfileSection667.account);
    final bool work = sections.contains(ProfileSection667.work);
    final bool safe = sections.contains(ProfileSection667.security);
    return ProfileSubPageScaffold(
      title: title,
      accent: kit.accent,
      body: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: <Widget>[
            if (account) ...<Widget>[
              ProfileStats667(role: kit.role, profile: kit.profile),
              _EditRow667(kit: kit),
              const SizedBox(height: 8),
              ...kit.accountExtra,
            ],
            if (work && !kit.isOwner) ...kit.workExtra,
            ProfileCategories(
              role: kit.role,
              accent: kit.accent,
              host: kit.host,
              onEditProfile: () => kit.editThenReload(),
              only: sections,
              titles: sections.length > 1,
            ),
            if (account) ...<Widget>[
              const SizedBox(height: 12),
              const MyProfilesCard(),
              const SizedBox(height: 14),
              // 08/12 — fiche publique ≠ coordonnées privées.
              ProfileVisibilityCard0812(
                role: kit.role,
                profile: kit.profile,
                onChanged: kit.host.loadMyProfile,
              ),
            ],
            if (safe) ...<Widget>[
              const SizedBox(height: 14),
              ProfileSecondaryButton(
                label: 'button_logout'.tr,
                accent: kit.accent,
                icon: Icons.logout_rounded,
                onTap: () => kit.onLogout(context),
              ),
            ],
          ],
        ),
    );
  }
}

/// Photo, nom, « Modifier mon profil ».
class _EditRow667 extends StatelessWidget {
  const _EditRow667({required this.kit});
  final ProfileKit667 kit;

  @override
  Widget build(BuildContext context) => Material(
        key: const ValueKey<String>('profile0812_edit'),
        color: D667.card(context),
        borderRadius: BorderRadius.circular(18),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: () => kit.editThenReload(),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(11, 9, 12, 9),
            child: Row(children: <Widget>[
              Obx(() {
                final String url = kit.profileImageUrl.value;
                final Widget none = ColoredBox(
                  color: D667.tint(context, kit.accent),
                  child: Icon(Icons.person_rounded, size: 24, color: D667.onTint(context, kit.accent)),
                );
                return ClipRRect(
                  borderRadius: BorderRadius.circular(15),
                  child: SizedBox(
                    width: 46,
                    height: 46,
                    child: url.isEmpty
                        ? none
                        : CachedNetworkImage(
                            imageUrl: url,
                            fit: BoxFit.cover,
                            memCacheWidth: 180,
                            placeholder: (_, __) => none,
                            errorWidget: (_, __, ___) => none,
                          ),
                  ),
                );
              }),
              const SizedBox(width: 12),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: <Widget>[
                  Obx(() => Text(kit.userName.value.isEmpty ? dz667('p_my') : kit.userName.value,
                      style: inter667(size: 15.5, weight: FontWeight.w700, color: D667.ink(context)))),
                  const SizedBox(height: 2),
                  Text(dz667('p_edit'), style: inter667(size: 13, color: D667.soft(context))),
                ]),
              ),
              Icon(Icons.chevron_right_rounded, size: 22, color: D667.soft(context)),
            ]),
          ),
        ),
      );
}
