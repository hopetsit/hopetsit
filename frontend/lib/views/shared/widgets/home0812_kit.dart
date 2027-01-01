// 08/12 — lot D (cahier « Opetit » §1-§2, après l'essai réel de Daniel et de
// son frère). Chacun sait quoi faire dès l'accueil :
//
//   · le PROFIL ACTIF est écrit en toutes lettres (la couleur reste un repère
//     parmi d'autres) avec une bascule explicite « Changer », qui ouvre « Mes
//     profils » (même confirmation, même `AuthController.switchRole`, non
//     destructif : un compte, jusqu'à trois profils) ;
//   · PROPRIÉTAIRE : trois tuiles — mon animal, prochain rendez-vous (ou « à
//     payer »), réponses reçues (TOUS les candidats, jamais un seul) ;
//   · GARDIEN / PROMENEUR : le dossier du rendez-vous en tête quand il est
//     imminent ou en cours, puis disponibilités · rayon · Mes gains, et un
//     bouton dominant « Voir les N demandes proches » (ou « Élargir mon rayon »
//     quand le rayon ne laisse rien : jamais de cul-de-sac).
//
// Les actions urgentes (payer, candidats à traiter, récupération / rendu)
// restent au bandeau `HomeQuickActionBar`, juste au-dessus : ce fichier ne
// les duplique pas, il donne le tableau de bord. Aucun contrôleur ni route
// nouveaux : tout passe par les contrôleurs et le routeur existants
// (`DeepLinkService.openRoute('/bookings/<id>')`, `openOwnerCandidates657`).
//
// Pas de ScreenUtil ici (tailles fixes, comme le hero 3110) : le kit se teste
// sans initialisation d'écran.
import 'package:hopetsit/utils/care677.dart';
import 'package:hopetsit/views/booking/widgets/rdv661.dart' show hubAllDayText664;
import 'package:hopetsit/views/payment/money_open0812.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:get/get.dart';
import 'package:intl/intl.dart' show DateFormat;
import 'package:hopetsit/utils/time_phrase656.dart';
import 'package:hopetsit/utils/units657.dart';

import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/controllers/bookings_controller.dart';
import 'package:hopetsit/controllers/my_pets_controller.dart';
import 'package:hopetsit/controllers/sitter_bookings_controller.dart';
import 'package:hopetsit/controllers/walker_bookings_controller.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/models/pet_model.dart';
import 'package:hopetsit/services/deep_link_service.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/pet_species_color.dart';
import 'package:hopetsit/views/pet_owner/pet_profile/pet_profile_screen.dart';
import 'package:hopetsit/views/profile/my_pets_screen.dart';
import 'package:hopetsit/views/profile/widgets/my_profiles_card.dart';
import 'package:hopetsit/views/shared/availability_calendar_screen.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/cand_banner655.dart'
    show openOwnerCandidates657;
import 'package:hopetsit/widgets/role_chip.dart'
    show roleAccentColor, roleIconData, roleLabelKey;
import 'package:hopetsit/widgets/status0912.dart';
import 'package:hopetsit/widgets/follow_card661.dart' show providerFollowShows667;
import 'package:hopetsit/utils/suivi661.dart' show ProviderApps661;

// ═══════════════════════════════════════════════════════════════════════════
// Logique pure (testée : test/home0812_test.dart)
// ═══════════════════════════════════════════════════════════════════════════

/// Statuts terminés : jamais un « prochain rendez-vous ».
const Set<String> kEndedStatuses0812 = <String>{
  'cancelled',
  'canceled',
  'refunded',
  'refund',
  'completed',
  'rejected',
  'declined',
  'expired',
};

/// Statuts « accepté, en attente de paiement » (mêmes que le bandeau payer).
const Set<String> kToPayStatuses0812 = <String>{
  'accepted',
  'agreed',
  'mutually_accepted',
};

/// Un rendez-vous à mettre en avant sur l'accueil.
class HomeVisit0812 {
  const HomeVisit0812({
    required this.booking,
    required this.start,
    this.inProgress = false,
    this.toPay = false,
  });

  final BookingModel booking;
  final DateTime? start;

  /// Animal récupéré, pas encore rendu.
  final bool inProgress;

  /// Propriétaire : accepté, pas encore payé.
  final bool toPay;
}

bool _isPaid0812(BookingModel b) =>
    (b.paymentStatus ?? '').toLowerCase().trim() == 'paid' ||
    b.status.toLowerCase().trim() == 'paid';

bool _filled0812(String? s) => (s ?? '').trim().isNotEmpty;

/// Rendez-vous à montrer, par priorité : en cours → payé à venir (le plus
/// proche) → [withToPay] accepté à payer. Un rendez-vous payé reste visible
/// jusqu'à sa fin prévue (sinon début + 3 h). null = rien. Pure.
HomeVisit0812? nextVisit0812(
  Iterable<BookingModel> bookings, {
  required DateTime now,
  bool withToPay = false,
}) {
  HomeVisit0812? running;
  HomeVisit0812? paid;
  HomeVisit0812? pay;
  for (final b in bookings) {
    final status = b.status.toLowerCase().trim();
    if (kEndedStatuses0812.contains(status)) continue;
    final started = _filled0812(b.serviceStartedAt);
    final ended = _filled0812(b.serviceEndedAt);
    if (ended) continue;
    final start = b.plannedStart;
    if (started || status == 'in_progress') {
      running ??= HomeVisit0812(booking: b, start: start, inProgress: true);
      continue;
    }
    if (_isPaid0812(b)) {
      if (start == null) continue;
      final until = b.plannedEnd ?? start.add(const Duration(hours: 3));
      if (until.isBefore(now)) continue;
      if (paid == null || start.isBefore(paid.start!)) {
        paid = HomeVisit0812(booking: b, start: start);
      }
    } else if (withToPay && kToPayStatuses0812.contains(status)) {
      // Même garde que le bandeau : au-delà de 3 jours passés, on oublie.
      if (start != null && now.difference(start) > const Duration(days: 3)) {
        continue;
      }
      final keep = pay == null ||
          (start != null && (pay.start == null || start.isBefore(pay.start!)));
      if (keep) pay = HomeVisit0812(booking: b, start: start, toPay: true);
    }
  }
  return running ?? paid ?? pay;
}

/// En cours, ou début dans les 24 h : le dossier passe en priorité. Pure.
bool isImminent0812(HomeVisit0812 v, DateTime now) {
  if (v.inProgress) return true;
  final s = v.start;
  if (s == null || v.toPay) return false;
  return s.difference(now) <= const Duration(hours: 24);
}

/// Réponses (candidatures) en attente sur les demandes où personne n'est
/// encore choisi. TOUTES comptées (règle de Daniel : les gens aiment choisir).
/// Pure.
int pendingAnswers0812(Iterable<ApplicationModel> apps) {
  final all = apps.toList();
  final chosenPosts = <String>{
    for (final a in all)
      if (const <String>{'accepted', 'agreed'}
              .contains(a.status.toLowerCase().trim()) &&
          (a.postId ?? '').isNotEmpty)
        a.postId!,
  };
  return all
      .where((a) =>
          a.status.toLowerCase().trim() == 'pending' &&
          !chosenPosts.contains(a.postId ?? ''))
      .length;
}

/// Le tableau de bord du propriétaire n'apparaît qu'avec quelque chose à
/// suivre : un rendez-vous (ou un paiement) ou des réponses reçues. Pure.
bool ownerGlanceVisible0812(HomeVisit0812? visit, int answers) =>
    visit != null || answers > 0;

/// « Aujourd'hui · 20:00 », « Demain · 8:00 PM », « jeu. 10 déc. · 20:00 »,
/// « En cours ». Pure (traductions par `.tr`).
String visitWhenLabel0812(HomeVisit0812 v, DateTime now, {String? locale}) {
  if (v.inProgress) return 'h0812_in_progress'.tr;
  final s = v.start;
  if (s == null) return '';
  final loc = locale ?? Get.locale?.languageCode ?? 'en';
  String time;
  String day;
  // ZOE 658 — même heure que la carte et la fiche de réservation
  // (« 22 h 39 » en français, « 8:00 PM » en anglais, « 20:00 Uhr »…).
  // ZOE 661 (phase 4) — rendez-vous sans heure : « dans la journée », jamais « 0 h » (minuit).
  time = v.booking.isDayOnly661
      ? hubAllDayText664(v.booking) // 664 — garde : « Toute la journée » ; promenade : « Dans la journée »
      : TimePhrase656.clock(s.hour, s.minute, loc);
  try {
    day = DateFormat.MMMEd(loc).format(s);
  } catch (_) {
    day = DateFormat('EEE d MMM').format(s);
  }
  final today = DateTime(now.year, now.month, now.day);
  final d = DateTime(s.year, s.month, s.day);
  final diff = d.difference(today).inDays;
  if (diff == 0) return 'h0812_today'.tr.replaceAll('{time}', time);
  if (diff == 1) return 'h0812_tomorrow'.tr.replaceAll('{time}', time);
  return '$day · $time';
}

/// Libellé du bouton dominant du prestataire. Pure.
String nearbyCtaLabel0812(int count) {
  if (count <= 0) return 'h0812_widen'.tr;
  if (count == 1) return 'h0812_see_nearby_one'.tr;
  return 'h0812_see_nearby_n'.tr.replaceAll('{n}', '$count');
}

/// Libellé de la tuile « Réponses reçues ». Pure.
String answersLabel0812(int count, {required bool hasOpenRequest}) {
  if (count == 1) return 'h0812_answers_one'.tr;
  if (count > 1) return 'h0812_answers_n'.tr.replaceAll('{n}', '$count');
  return hasOpenRequest ? 'h0812_answers_wait'.tr : 'h0812_publish'.tr;
}

// ═══════════════════════════════════════════════════════════════════════════
// Navigation
// ═══════════════════════════════════════════════════════════════════════════

/// « Mes gains » du gardien / promeneur. Le lot B (paiements) crée l'écran
/// dédié : il branche ici sa fonction (`Home0812Hooks.openEarnings = …`) ou
/// remplace le repli. En attendant : le portefeuille existant (solde,
/// historique, versements), à la couleur du rôle.
class Home0812Hooks {
  Home0812Hooks._();
  static void Function(String role)? openEarnings;
}

void openMyEarnings0812(String role) {
  final hook = Home0812Hooks.openEarnings;
  if (hook != null) {
    hook(role);
    return;
  }
  // 662 (Daniel 11/12) — « Mon wallet » du profil, via le routeur argent.
  openMoneyForRole(role);
}

void _openBooking0812(BookingModel b) {
  // Routeur unique : fiche de la réservation pour les 3 rôles (propriétaire :
  // fiche + paiement ; prestataire : chronologie de remise).
  DeepLinkService.instance.openRoute('/bookings/${b.id}');
}

/// Feuille « Mes profils » ouverte depuis l'accueil (bascule explicite).
Future<void> showProfilesSheet0812(BuildContext context) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    builder: (ctx) => Container(
      decoration: BoxDecoration(
        color: G662.bg(ctx),
        borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
      ),
      padding: EdgeInsets.fromLTRB(16, 10, 16, 16 + appBottomInset(ctx)),
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            Center(
              child: Container(
                width: 40,
                height: 4,
                decoration: BoxDecoration(
                  color: G662.line(ctx),
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
            ),
            // ZOE 658 — la carte dit déjà « Un seul compte, trois profils » :
            // la phrase d'en-tête répétait la même idée juste au-dessus.
            const SizedBox(height: 12),
            const MyProfilesCard(),
          ],
        ),
      ),
    ),
  );
}

/// Valeur observable lue par chaque Obx de ce fichier : un Obx doit TOUJOURS
/// lire un `.value` (sinon écran gris en release), même si aucun contrôleur
/// n'est encore monté.
final RxInt home0812Tick = 0.obs;

// ═══════════════════════════════════════════════════════════════════════════
// Widgets
// ═══════════════════════════════════════════════════════════════════════════

/// « ● Profil actif — Promeneur        [⇄ Changer] ».
class ActiveRoleHeader0812 extends StatelessWidget {
  const ActiveRoleHeader0812({super.key, required this.role});

  final String role;

  @override
  Widget build(BuildContext context) {
    final accent = roleAccentColor(role);
    return Row(
      children: <Widget>[
        // 661 (PAM, 2e passe) — icône du rôle sur une teinte légère (plus
        // d'aplat saturé), nom du rôle en anthracite.
        Container(
          width: 36,
          height: 36,
          decoration: BoxDecoration(
            color: G662.quiet(context, accent: accent),
            borderRadius: BorderRadius.circular(12),
          ),
          child: Icon(roleIconData(role), size: 18, color: G662.deep(context, accent: accent)),
        ),
        const SizedBox(width: 10),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              Text('h0812_active_role'.tr, maxLines: 1, style: G662.caption(context, accent: accent)),
              Text(roleLabelKey(role).tr, style: T661.cardTitle(context).copyWith(fontSize: 16)),
            ],
          ),
        ),
        const SizedBox(width: 8),
        Semantics(
          button: true,
          label: 'h0812_switch_a11y'.tr,
          child: Material(
            // 662 — « Changer » : contour de la couleur du profil.
            color: G662.surface(context, accent: accent),
            shape: StadiumBorder(side: BorderSide(color: G662.outline(context, accent: accent), width: 1.5)),
            child: InkWell(
              key: const ValueKey<String>('home0812_switch'),
              borderRadius: BorderRadius.circular(999),
              onTap: () => showProfilesSheet0812(context),
              child: Padding(
                padding: const EdgeInsets.fromLTRB(10, 7, 12, 7),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: <Widget>[
                    Icon(Icons.swap_horiz_rounded, size: 16, color: G662.deep(context, accent: accent)),
                    const SizedBox(width: 4),
                    Text('h0812_switch'.tr,
                        maxLines: 1,
                        style: T661.caption(context, color: G662.deep(context, accent: accent))
                            .copyWith(fontWeight: FontWeight.w600)),
                  ],
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}

/// Carte blanche commune.
class _Shell0812 extends StatelessWidget {
  const _Shell0812({required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      // 661 (PAM, 2e passe) — carte du kit : filet chaud, aucune ombre.
      padding: const EdgeInsets.fromLTRB(16, 14, 16, 16),
      decoration: BoxDecoration(
        color: G662.surface(context),
        borderRadius: BorderRadius.circular(U661.rCard),
        border: Border.all(color: G662.line(context)),
      ),
      child: child,
    );
  }
}

/// Valeur d'une tuile « coup d'œil » : les mots vont à la ligne entre eux,
/// jamais au milieu ; un mot trop large pour la tuile rétrécit seul.
class GlanceWords0812 extends StatelessWidget {
  const GlanceWords0812({
    super.key,
    required this.text,
    required this.maxWidth,
    required this.color,
  });
  final String text;
  final double maxWidth;
  final Color color;

  @override
  Widget build(BuildContext context) {
    final words =
        text.split(RegExp(r'\s+')).where((w) => w.isNotEmpty).toList();
    final bounded = maxWidth.isFinite && maxWidth > 0;
    return Wrap(
      spacing: 3.5,
      children: <Widget>[
        for (final w in words)
          ConstrainedBox(
            constraints:
                BoxConstraints(maxWidth: bounded ? maxWidth : double.infinity),
            child: FittedBox(
              fit: BoxFit.scaleDown,
              alignment: Alignment.centerLeft,
              child: PoppinsText(
                text: w,
                fontSize: 13,
                fontWeight: FontWeight.w700,
                color: color,
                maxLines: 1,
              ),
            ),
          ),
      ],
    );
  }
}

/// Tuile : pastille, petit titre, valeur (2 lignes max), toute cliquable.
class Glance0812Tile extends StatelessWidget {
  const Glance0812Tile({
    super.key,
    required this.accent,
    required this.label,
    required this.value,
    required this.onTap,
    this.icon,
    this.leading,
    this.sub,
  });

  final Color accent;
  final String label;
  final String value;
  final String? sub;
  final IconData? icon;
  final Widget? leading;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final ink = AppColors.accentOn(context, accent);
    return Semantics(
      button: true,
      label: '$label, $value',
      child: Material(
        color: AppColors.softTint(accent, 0.07),
        borderRadius: BorderRadius.circular(14),
        child: InkWell(
          borderRadius: BorderRadius.circular(14),
          onTap: onTap,
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 96),
            child: Padding(
              padding: const EdgeInsets.fromLTRB(10, 10, 8, 10),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: <Widget>[
                  leading ??
                      Container(
                        width: 28,
                        height: 28,
                        decoration: BoxDecoration(
                          color: AppColors.softTint(accent, 0.14),
                          shape: BoxShape.circle,
                        ),
                        child: Icon(icon ?? Icons.circle, size: 16, color: ink),
                      ),
                  const SizedBox(height: 8),
                  // Rien n'est coupé (raccord 657) : sur 320 pt la tuile
                  // grandit d'une ligne plutôt que d'afficher « … ».
                  InterText(
                    text: label,
                    fontSize: 11,
                    fontWeight: FontWeight.w600,
                    color: G662.soft(context),
                  ),
                  const SizedBox(height: 2),
                  // ZOE 658 (vu en allemand : « 3 Bewerbun / gen ») : un mot
                  // ne se coupe jamais au milieu. Chaque mot est posé tel quel
                  // et seul un mot plus large que la tuile rétrécit (FittedBox)
                  // — indépendant des métriques de police (Poppins arrive par
                  // le réseau après la première mise en page).
                  LayoutBuilder(
                    builder: (ctx, c) => GlanceWords0812(
                      text: value,
                      maxWidth: c.maxWidth,
                      color: AppColors.textPrimary(context),
                    ),
                  ),
                  if ((sub ?? '').isNotEmpty) ...<Widget>[
                    const SizedBox(height: 1),
                    InterText(
                      text: sub!,
                      fontSize: 11,
                      color: G662.soft(context),
                    ),
                  ],
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

Widget _tilesRow0812(List<Widget> tiles) {
  final children = <Widget>[];
  for (var i = 0; i < tiles.length; i++) {
    if (i > 0) children.add(const SizedBox(width: 8));
    children.add(Expanded(child: tiles[i]));
  }
  return Row(crossAxisAlignment: CrossAxisAlignment.start, children: children);
}

// ── Propriétaire ──────────────────────────────────────────────────────────

/// Tableau de bord du propriétaire : profil actif + animal · prochain
/// rendez-vous · réponses reçues.
class OwnerGlanceCard0812 extends StatelessWidget {
  const OwnerGlanceCard0812({
    super.key,
    required this.hasOpenRequest,
    required this.onPublish,
    this.padding = EdgeInsets.zero,
    this.now,
  });

  /// Marge autour de la carte (rien quand la carte est cachée).
  final EdgeInsetsGeometry padding;

  /// Au moins une demande publiée (compteur de l'accueil).
  final bool hasOpenRequest;

  /// Même geste que le champ du hero (« Publier ma demande »).
  final VoidCallback onPublish;

  /// Tests seulement.
  final DateTime? now;

  @override
  Widget build(BuildContext context) {
    final petsCtl = Get.isRegistered<MyPetsController>()
        ? Get.find<MyPetsController>()
        : Get.put(MyPetsController());
    const accent = AppColors.ownerAccent;
    return Obx(() {
      home0812Tick.value;
      final pets = petsCtl.pets.toList();
      final bookings = Get.isRegistered<BookingsController>()
          ? Get.find<BookingsController>().bookings.toList()
          : const <BookingModel>[];
      final apps = Get.isRegistered<ApplicationsController>()
          ? Get.find<ApplicationsController>().applications.toList()
          : const <ApplicationModel>[];
      final t = now ?? DateTime.now();
      final visit = nextVisit0812(bookings, now: t, withToPay: true);
      final answers = pendingAnswers0812(apps);
      // Nouveau propriétaire, rien en cours : l'accueil garde UNE action
      // dominante (« Publie ta demande », au-dessus du menu dès l'ouverture —
      // règle 641) ; le rôle est déjà écrit dans le hero.
      if (!ownerGlanceVisible0812(visit, answers)) return const SizedBox.shrink();
      return Padding(
        padding: padding,
        child: _Shell0812(
        child: Column(
          key: const ValueKey<String>('home0812_owner_card'),
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            const ActiveRoleHeader0812(role: 'owner'),
            const SizedBox(height: 12),
            _tilesRow0812(<Widget>[
              _petTile(context, pets, accent),
              _visitTile(visit, t, accent),
              Glance0812Tile(
                key: const ValueKey<String>('home0812_tile_answers'),
                accent: accent,
                icon: Icons.how_to_reg_rounded,
                label: 'h0812_answers'.tr,
                value: answersLabel0812(answers, hasOpenRequest: hasOpenRequest),
                onTap: () {
                  if (answers == 0 && !hasOpenRequest) {
                    onPublish();
                  } else {
                    // Tous les candidats, sur la même feuille que le bandeau.
                    openOwnerCandidates657(context);
                  }
                },
              ),
            ]),
          ],
        ),
      ),
      );
    });
  }

  Widget _petTile(BuildContext context, List<PetModel> pets, Color accent) {
    if (pets.isEmpty) {
      return Glance0812Tile(
        key: const ValueKey<String>('home0812_tile_pet'),
        accent: accent,
        icon: Icons.add_rounded,
        label: 'h0812_my_pet'.tr,
        value: 'h0812_add'.tr,
        onTap: () => Get.to(() => const MyPetsScreen()),
      );
    }
    final p = pets.first;
    final url = p.avatar.url;
    return Glance0812Tile(
      key: const ValueKey<String>('home0812_tile_pet'),
      accent: accent,
      leading: CircleAvatar(
        radius: 14,
        backgroundColor: AppColors.softTint(petSpeciesColor(p.category), 0.18),
        backgroundImage:
            url.isNotEmpty ? CachedNetworkImageProvider(url) : null,
        onBackgroundImageError: url.isNotEmpty ? (_, __) {} : null,
        child: url.isEmpty
            ? Icon(Icons.pets_rounded,
                size: 15, color: petSpeciesColor(p.category))
            : null,
      ),
      label: 'h0812_my_pet'.tr,
      value: pets.length > 1 ? '${p.petName} +${pets.length - 1}' : p.petName,
      onTap: () => Get.to(() => PetProfileScreen(
            pet: p,
            accent: petSpeciesColor(p.category),
          )),
    );
  }

  Widget _visitTile(HomeVisit0812? v, DateTime t, Color accent) {
    if (v == null) {
      return Glance0812Tile(
        key: const ValueKey<String>('home0812_tile_visit'),
        accent: accent,
        icon: Icons.event_rounded,
        label: 'h0812_next_visit'.tr,
        value: 'h0812_none_yet'.tr,
        onTap: () => DeepLinkService.instance.openRoute('/bookings'),
      );
    }
    final b = v.booking;
    String value;
    if (v.toPay) {
      final amount = (b.pricing?.totalPrice ?? b.totalAmount ?? 0).toDouble();
      final cur = b.pricing?.currency ?? b.sitter.currency;
      value = 'h0812_to_pay'
          .tr
          .replaceAll('{amount}', CurrencyHelper.format(cur, amount));
    } else {
      value = visitWhenLabel0812(v, t);
    }
    final who = b.sitter.name.trim().split(RegExp(r'\s+')).first;
    final pet = b.petName.trim();
    return Glance0812Tile(
      key: const ValueKey<String>('home0812_tile_visit'),
      accent: accent,
      icon: v.toPay ? Icons.credit_card_rounded : Icons.event_rounded,
      label: 'h0812_next_visit'.tr,
      value: value,
      sub: <String>[pet, who].where((s) => s.isNotEmpty).join(' · '),
      onTap: () => _openBooking0812(b),
    );
  }
}

// ── Gardien / promeneur ──────────────────────────────────────────────────

/// Tableau de bord du prestataire : profil actif, dossier en priorité,
/// disponibilités · rayon · Mes gains, bouton « Voir les demandes proches ».
class ProviderGlanceCard0812 extends StatelessWidget {
  const ProviderGlanceCard0812({
    super.key,
    required this.role,
    required this.nearbyCount,
    required this.radiusKm,
    required this.onSeeRequests,
    required this.onRadius,
    this.now,
  });

  /// 'sitter' | 'walker'.
  final String role;

  /// Demandes encore proposables dans le rayon (même compte que le hero).
  final int nearbyCount;
  final int radiusKm;
  final VoidCallback onSeeRequests;

  /// Ouvre le réglage du rayon (curseur de l'accueil).
  final VoidCallback onRadius;

  /// Tests seulement.
  final DateTime? now;

  bool get _walker => role == 'walker';

  List<BookingModel> _bookings() {
    if (_walker) {
      return Get.isRegistered<WalkerBookingsController>()
          ? Get.find<WalkerBookingsController>().bookings.toList()
          : const <BookingModel>[];
    }
    return Get.isRegistered<SitterBookingsController>()
        ? Get.find<SitterBookingsController>().bookings.toList()
        : const <BookingModel>[];
  }

  @override
  Widget build(BuildContext context) {
    final accent = roleAccentColor(role);
    return Obx(() {
      home0812Tick.value;
      final t = now ?? DateTime.now();
      final List<BookingModel> bookings = _bookings();
      HomeVisit0812? visit = nextVisit0812(bookings, now: t);
      // 667 (BOB, §0.6) — même rendez-vous déjà montré par la carte de suivi
      // en tête d'accueil : pas de seconde carte « Prochain rendez-vous ».
      if (visit != null &&
          providerFollowShows667(bookings, visit.booking.id,
              providerApps: ProviderApps661.appsFor(role), now: t)) {
        visit = null;
      }
      // 667 — maquettes « accueils v2 » : à même le fond, sous le titre
      // « Tableau de bord » posé par l'accueil ; le rendez-vous en carte, trois
      // pastilles crème, puis le bouton plein des demandes proches.
      final List<_Pill0812> pills = <_Pill0812>[
        _Pill0812(
          key: const ValueKey<String>('home0812_tile_availability'),
          accent: accent,
          icon: Icons.calendar_month_rounded,
          label: 'h0812_availability'.tr,
          onTap: () => Get.to(() =>
              AvailabilityCalendarScreen(role: _walker ? 'walker' : null)),
        ),
        _Pill0812(
          key: const ValueKey<String>('home0812_tile_radius'),
          accent: accent,
          icon: Icons.radar_rounded,
          // 667 (BOB, point 4) — en miles aux États-Unis (outil d'unités).
          label: Units657.text('$radiusKm km'),
          a11y: Units657.text('${'h0812_radius'.tr} $radiusKm km'),
          onTap: onRadius,
        ),
        _Pill0812(
          key: const ValueKey<String>('home0812_tile_earnings'),
          accent: accent,
          icon: Icons.account_balance_wallet_rounded,
          // 662 (Daniel 11/12) — « Mon portefeuille » : ouvre le portefeuille
          // du profil (openMoneyForRole).
          label: 'm0912_wallet_provider'.tr,
          onTap: () => openMyEarnings0812(role),
        ),
      ];
      return Column(
        key: ValueKey<String>('home0812_provider_card_$role'),
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          // 665 — plus de « Profil actif · Changer » ici : c'est la pastille
          // de l'en-tête, comme chez le propriétaire.
          if (visit != null) ...<Widget>[
            _VisitRow0812(
              visit: visit,
              now: t,
              accent: accent,
              priority: isImminent0812(visit, t),
            ),
            const SizedBox(height: 12),
          ],
          // Pastilles à la taille de leur libellé : sur UNE ligne quand elles
          // tiennent, sinon elles passent à la ligne (jamais un mot coupé).
          LayoutBuilder(builder: (BuildContext c, BoxConstraints box) {
            final List<double> w = <double>[for (final _Pill0812 p in pills) p.naturalWidth(c)];
            final double sum = w.fold<double>(0, (double a, double b) => a + b) + 16;
            if (box.hasBoundedWidth && sum <= box.maxWidth) {
              return Row(
                children: <Widget>[
                  for (int i = 0; i < pills.length; i++) ...<Widget>[
                    if (i > 0) const SizedBox(width: 8),
                    Expanded(flex: (w[i] * 10).round(), child: pills[i]),
                  ],
                ],
              );
            }
            return Wrap(spacing: 8, runSpacing: 8, children: pills);
          }),
          const SizedBox(height: 10),
          _PrimaryButton0812(
            key: const ValueKey<String>('home0812_see_requests'),
            accent: accent,
            icon: nearbyCount > 0
                ? Icons.search_rounded
                : Icons.zoom_out_map_rounded,
            label: nearbyCtaLabel0812(nearbyCount),
            onTap: nearbyCount > 0 ? onSeeRequests : onRadius,
          ),
        ],
      );
    });
  }
}

/// Pastille d'action compacte, à la taille de son libellé (jamais coupé).
class _Pill0812 extends StatelessWidget {
  const _Pill0812({
    super.key,
    required this.accent,
    required this.icon,
    required this.label,
    required this.onTap,
    this.a11y,
  });

  final Color accent;
  final IconData icon;
  final String label;
  final String? a11y;
  final VoidCallback onTap;

  static TextStyle _style(BuildContext c) =>
      T661.bodyStrong(c, color: D667.ink(c)).copyWith(fontSize: 11.5, fontWeight: FontWeight.w700, height: 1.2);

  /// Largeur naturelle (icône + libellé + marges), avec l'agrandissement du texte.
  double naturalWidth(BuildContext c) {
    final TextPainter tp = TextPainter(
      text: TextSpan(text: label, style: _style(c)),
      textDirection: Directionality.maybeOf(c) ?? TextDirection.ltr,
      textScaler: MediaQuery.textScalerOf(c),
      maxLines: 1,
    )..layout();
    // 667 — icône 14 + écart 4 + marges 2 × 9 (maquettes : 3 pastilles sur une ligne).
    final double w = tp.width + 14 + 4 + 18;
    tp.dispose();
    return w.ceilToDouble() + 1;
  }

  @override
  Widget build(BuildContext context) {
    // 667 — pilule crème à ombre douce, icône de la couleur du profil.
    return Semantics(
      button: true,
      label: a11y ?? label,
      excludeSemantics: true,
      child: DecoratedBox(
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(23),
          boxShadow: D667.cardShadow(context, accent),
        ),
        child: Material(
          color: D667.card(context),
          borderRadius: BorderRadius.circular(23),
          child: InkWell(
            borderRadius: BorderRadius.circular(23),
            onTap: onTap,
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 46),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 6),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: <Widget>[
                    Icon(icon, size: 14, color: D667.accent(context, accent)),
                    const SizedBox(width: 4),
                    Flexible(
                      child: FittedBox(
                        fit: BoxFit.scaleDown,
                        child: Text(label, maxLines: 1, softWrap: false, style: _style(context)),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Le rendez-vous : « Aujourd'hui · 20:00 — Promenade · Rex · avec Daniel ».
/// En priorité (imminent / en cours) : fond teinté, bouton plein.
class _VisitRow0812 extends StatelessWidget {
  const _VisitRow0812({
    required this.visit,
    required this.now,
    required this.accent,
    required this.priority,
  });

  final HomeVisit0812 visit;
  final DateTime now;
  final Color accent;
  final bool priority;

  @override
  Widget build(BuildContext context) {
    final b = visit.booking;
    final owner = b.owner.name.trim().split(RegExp(r'\s+')).first;
    final service = careLabelOfBooking677(b, viewerIsOwner: false); // 677 — accueil du prestataire
    final line = <String>[
      service,
      b.petName.trim(),
      if (owner.isNotEmpty) 'h0812_with'.tr.replaceAll('{name}', owner),
    ].where((s) => s.trim().isNotEmpty).join(' · ');
    // 667 — dans les 24 h (ou en cours) : carte pleine en dégradé du profil,
    // bouton blanc ; plus tard : carte crème, bouton pâle.
    final Role667 tone = D667.of(accent);
    final Color fg = priority ? Colors.white : D667.ink(context);
    final Color fg2 = priority ? Colors.white : D667.soft(context);
    final BorderRadius r = BorderRadius.circular(D667.rCard);
    return DecoratedBox(
      decoration: BoxDecoration(
        borderRadius: r,
        boxShadow: D667.dark(context)
            ? const <BoxShadow>[]
            : <BoxShadow>[
                BoxShadow(
                  color: tone.main.withValues(alpha: priority ? 0.25 : 0.09),
                  blurRadius: priority ? 26 : 24,
                  offset: const Offset(0, 10),
                ),
              ],
      ),
      child: Material(
        key: const ValueKey<String>('home0812_visit'),
        color: priority ? Colors.transparent : D667.card(context),
        borderRadius: r,
        clipBehavior: Clip.antiAlias,
        child: Ink(
          decoration: BoxDecoration(gradient: priority ? tone.gradient : null, borderRadius: r),
          child: InkWell(
            onTap: () => _openBooking0812(b),
            child: Padding(
              padding: const EdgeInsets.all(D667.pad),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                mainAxisSize: MainAxisSize.min,
                children: <Widget>[
                  Text(
                    'h0812_next_visit'.tr,
                    style: T661.bodyStrong(context, color: fg2).copyWith(fontSize: 13),
                  ),
                  const SizedBox(height: 4),
                  Text(visitWhenLabel0812(visit, now), style: T661.title(context, 22, color: fg)),
                  if (line.isNotEmpty)
                    Text(line, style: T661.body(context, color: fg2).copyWith(fontSize: 14.5)),
                  const SizedBox(height: 14),
                  Container(
                    constraints: const BoxConstraints(minHeight: 46),
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: priority ? Colors.white : D667.tint(context, accent),
                      borderRadius: BorderRadius.circular(23),
                    ),
                    child: Text(
                      'h0812_open_file'.tr,
                      style: T661.bodyStrong(context, color: priority ? tone.onTint : D667.onTint(context, accent))
                          .copyWith(fontSize: 14.5, fontWeight: FontWeight.w700),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Bouton dominant pleine largeur, libellé jamais coupé (réduit au besoin).
class _PrimaryButton0812 extends StatelessWidget {
  const _PrimaryButton0812({
    super.key,
    required this.accent,
    required this.icon,
    required this.label,
    required this.onTap,
  });

  final Color accent;
  final IconData icon;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    // 667 — bouton plein du kit (dégradé du profil), 52 de haut.
    return Primary661(label: label, accent: accent, onTap: onTap, height: 52, fontSize: 16);
  }
}
