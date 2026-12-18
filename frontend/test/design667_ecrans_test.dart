// 667 (PAM, 17/12/2026) — DESIGN COMPLET : tous les écrans de mon lot, ouverts
// pour de vrai (faux serveur), en 393 et 320, clair et sombre, français,
// allemand et texte agrandi. Pour chacun : aucune exception (rien ne déborde),
// aucun aplat gris rendu, textes lisibles (4,5).
//
//   D667=<dossier>  enregistre les images ; ONLY=<regex> limite les écrans ;
//   MODE=393_clair_fr | 320_sombre_de | 320_clair_gros | 393_sombre_fr
import 'dart:io';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:http/http.dart' as http;
import 'package:hopetsit/controllers/profile_controller.dart';
import 'package:hopetsit/controllers/email_first1711.dart';
import 'package:hopetsit/controllers/forgot_password_controller.dart';
import 'package:hopetsit/controllers/otp_verification_controller.dart';
import 'package:hopetsit/controllers/quick_request649.dart';
import 'package:hopetsit/controllers/publish_reservation_request_controller.dart';
import 'package:hopetsit/controllers/sign_up_controller.dart';
import 'package:hopetsit/models/pet_model.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/auth/forgot_flow/forgot_password_otp_screen.dart';
import 'package:hopetsit/views/auth/forgot_flow/password_reset_success_screen.dart';
import 'package:hopetsit/views/auth/forgot_flow/reset_password_screen.dart';
import 'package:hopetsit/views/auth/otp_verification_screen.dart';
import 'package:hopetsit/views/auth/login_screen.dart';
import 'package:hopetsit/views/auth/sign_up_as.dart';
import 'package:hopetsit/views/auth/signup_wizard_screen.dart';
import 'package:hopetsit/views/auth/social_city_screen.dart';
import 'package:hopetsit/views/auth/forgot_flow/forgot_password_email_screen.dart';
import 'package:hopetsit/views/boost/coin_shop_screen.dart';
import 'package:hopetsit/views/boost/shop_home667.dart';
import 'package:hopetsit/views/boost/pawspot_leaderboard_screen.dart';
import 'package:hopetsit/views/friends/friends_screen.dart';
import 'package:hopetsit/views/friends/people_live_screen.dart';
import 'package:hopetsit/views/guest/guest_landing_screen.dart';
import 'package:hopetsit/views/guest/need649_screen.dart';
import 'package:hopetsit/views/guest/published649_screen.dart';
import 'package:hopetsit/views/guest/signup_wall_sheet.dart';
import 'package:hopetsit/views/notifications/notification_test_screen.dart';
import 'package:hopetsit/views/notifications/notifications_screen.dart';
import 'package:hopetsit/views/pet_owner/posts/my_posts_screen.dart';
import 'package:hopetsit/views/pet_owner/reservation_request/publish_reservation_request_screen.dart';
import 'package:hopetsit/views/pet_owner/payments/saved_cards_screen.dart';
import 'package:hopetsit/views/pet_owner/payments/owner_payments_screen.dart';
import 'package:hopetsit/views/pet_sitter/profile/edit_sitter_profile_screen.dart';
import 'package:hopetsit/views/pet_sitter/profile/sitter_profile_screen.dart';
import 'package:hopetsit/views/pet_sitter/payment/payment_management_screen.dart';
import 'package:hopetsit/views/pet_walker/profile/walker_profile_screen.dart';
import 'package:hopetsit/views/profile/billing_info_screen.dart';
import 'package:hopetsit/views/profile/blocked_users_screen.dart' as bl;
import 'package:hopetsit/views/profile/bug_report_screen.dart';
import 'package:hopetsit/views/profile/change_password_screen.dart';
import 'package:hopetsit/views/profile/edit_owner_profile_screen.dart';
import 'package:hopetsit/views/profile/edit_pet_screen.dart';
import 'package:hopetsit/views/profile/idea_box_screen.dart';
import 'package:hopetsit/views/profile/my_pets_screen.dart';
import 'package:hopetsit/views/profile/my_rates_screen.dart';
import 'package:hopetsit/views/profile/my_referrals_screen.dart';
import 'package:hopetsit/views/profile/preferences_screen.dart';
import 'package:hopetsit/views/profile/profile_screen.dart';
import 'package:hopetsit/views/profile/promo_code_screen.dart';
import 'package:hopetsit/views/profile/security_screen.dart';
import 'package:hopetsit/views/reviews/my_reviews_screen.dart';
import 'package:hopetsit/views/shared/availability_calendar_screen.dart';
import 'package:hopetsit/views/wallet/wallet_screen.dart';
import 'package:hopetsit/views/invoices/invoices_screen.dart';

import 'package:hopetsit/widgets/time_sheet667.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/views/chat_shared/chat_change667.dart' show ChangeDatesSheet667;
import 'package:hopetsit/views/pet_owner/posts/widgets/post_dates_sheet2610.dart';

import 'design667_harness.dart';
import 'design667_regles.dart';
import 'gris667_rendu.dart';

String get _out => Platform.environment['D667'] ?? '';

Widget _page(String r) => r == 'owner'
    ? const ProfileScreen()
    : r == 'sitter'
        ? const SitterProfileScreen()
        : const WalkerProfileScreen();

/// Ouvre une rangée du profil par sa clé.
/// 18/12 — hôte : un bouton qui ouvre le choix de l'heure comme l'écran d'origine (couleur du rôle actif).
class _Heure667 extends StatelessWidget {
  const _Heure667({required this.h, required this.m});
  final int h;
  final int m;
  @override
  Widget build(BuildContext context) => Scaffold(
        backgroundColor: D667.page(context),
        body: Center(
          child: TextButton(
            key: const ValueKey<String>('heure667_open'),
            onPressed: () => showTimeSheet667(context, initial: TimeOfDay(hour: h, minute: m)),
            child: const Text('ouvrir'),
          ),
        ),
      );
}

Future<void> _heure(WidgetTester t) => _ouvre(t, 'heure667_open');

/// 18/12 — « Changer mes dates ou mes animaux » : les deux feuilles des dates
/// (candidats, conversation), ouvertes comme dans l'app, nombre d'animaux 2 → 3.
PostModel _demande667() {
  final DateTime n = DateTime.now();
  String d(int k) {
    final DateTime x = DateTime(n.year, n.month, n.day + k);
    return '${x.year}-${x.month.toString().padLeft(2, '0')}-${x.day.toString().padLeft(2, '0')}';
  }
  return PostModel.fromJson(<String, dynamic>{
    '_id': 'p667', 'id': 'p667', 'postType': 'request', 'serviceTypes': <String>['pet_sitting'], 'dateMode': 'exact', 'dayOnly': true,
    'startDay': d(7), 'endDay': d(10), 'startDate': '${d(7)}T00:00:00.000Z', 'endDate': '${d(10)}T00:00:00.000Z',
    'status': 'open', 'animalCount': 2, 'owner': <String, dynamic>{'id': 'u-test', 'name': 'Camille'},
    'createdAt': '2026-12-01T10:00:00Z', 'updatedAt': '2026-12-01T10:00:00Z',
  });
}

class _Animaux667 extends StatelessWidget {
  const _Animaux667({required this.chat});
  final bool chat;
  @override
  Widget build(BuildContext context) => Scaffold(
        backgroundColor: D667.page(context),
        body: Center(
          child: TextButton(
            key: const ValueKey<String>('animaux667_open'),
            onPressed: () => chat
                ? showModalBottomSheet<void>(
                    context: context,
                    isScrollControlled: true,
                    useSafeArea: true,
                    backgroundColor: Colors.transparent,
                    barrierColor: D667.veilOf(context),
                    builder: (_) => ChangeDatesSheet667(post: _demande667(), app: null, peerFirst: 'Léa', accent: const Color(0xFFE53715)),
                  )
                : PostDatesSheet2610.show(context, _demande667()),
            child: const Text('ouvrir'),
          ),
        ),
      );
}

Future<void> _animaux(WidgetTester t) async {
  await _ouvre(t, 'animaux667_open');
  await _ouvre(t, 'dates2610_pets_plus');
}

Future<void> _ouvre(WidgetTester t, String key) async {
  final f = find.byKey(ValueKey<String>(key));
  await t.ensureVisible(f);
  await Banc667.settle(t, rounds: 2);
  await t.tap(f);
  await Banc667.settle(t, rounds: 6);
  await Banc667.images(t);
}

/// Réponses du faux serveur : accès en cours (forme du serveur, 17/12).
Map<String, dynamic>? _serveur(http.Request req) {
  if (req.url.path.endsWith('/users/me/benefits')) {
    return <String, dynamic>{
      'kycStatus': 'none',
      'accesses': <dynamic>[
        {'key': 'premium', 'origin': 'gift', 'daysLeft': 84, 'endsAt': '2027-03-11T20:00:00.000Z'},
        {'key': 'boost', 'origin': null, 'daysLeft': 6, 'endsAt': '2026-12-23T20:00:00.000Z'},
      ],
      'premiumActive': true,
      'premiumExpiry': '2027-03-11T20:00:00.000Z',
    };
  }
  if (req.url.path.endsWith('/pawspots/plans')) {
    return {'plans': [{'plan': 'monthly', 'amount': 4.99, 'currency': 'EUR'}, {'plan': 'yearly', 'amount': 39.99, 'currency': 'EUR'}]};
  }
  if (req.url.path.endsWith('/boost/packages')) {
    return {'packages': [{'tier': 'bronze', 'amount': 3.99, 'days': 3, 'currency': 'EUR'}]};
  }
  // 18/12 (contrôle 667) — 3 animaux, une fiche remplie, des notifications.
  if (req.url.path.endsWith('/pets/me')) {
    return {'pets': [_pet('pet1', 'Rex', 'dog'), _pet('pet2', 'Minou', 'cat'), _pet('pet3', 'Coco', 'bird')], 'count': 3};
  }
  if (RegExp(r'/pets/pet[0-9]+$').hasMatch(req.url.path)) {
    return {'pet': _pet('pet1', 'Rex', 'dog')};
  }
  if (req.url.path.endsWith('/notifications/my')) {
    final now = DateTime.now().toUtc();
    Map<String, dynamic> n(String id, String type, String title, String body, int h, bool read) => {
          'id': id, 'recipientRole': 'owner', 'recipientId': 'u-test', 'type': type,
          'title': title, 'body': body, 'data': <String, dynamic>{},
          'readAt': read ? now.toIso8601String() : null,
          'createdAt': now.subtract(Duration(hours: h)).toIso8601String(),
        };
    return {
      'notifications': [
        n('n1', 'new_message', 'Nouveau message', 'Léa : « Rex a bien mangé ce matin »', 1, false),
        n('n2', 'booking_accepted', 'Réservation acceptée', 'Garde de Rex du 8 au 11 janvier', 3, false),
        n('n3', 'friend_request', 'Nouvelle demande d\'ami', 'Paul veut devenir ton ami', 26, true),
        n('n4', 'booking_paid_owner', 'Paiement confirmé', 'Ta réservation est payée', 50, true),
      ],
      'nextCursor': null,
    };
  }
  if (req.url.path.endsWith('/subscriptions/plans')) {
    return {'plans': [
      {'plan': 'monthly', 'amount': 6.99, 'currency': 'EUR', 'intervalDays': 30, 'label': ''},
      {'plan': 'yearly', 'amount': 49.99, 'currency': 'EUR', 'intervalDays': 365, 'label': ''},
      {'plan': 'premium_monthly', 'amount': 7.99, 'currency': 'EUR', 'intervalDays': 30, 'label': ''},
      {'plan': 'premium_yearly', 'amount': 59.99, 'currency': 'EUR', 'intervalDays': 365, 'label': ''},
    ]};
  }
  return null;
}

/// La demande courte à un moment donné du parcours.
QuickRequest649Controller _demande(String at) {
  final c = QuickRequest649Controller(initialService: 'garde');
  c.animal.value = 'chien';
  c.setDates(DateTime(2027, 1, 8), DateTime(2027, 1, 11));
  if (at == 'account' || at == 'code') c.phase.value = QuickPhase649.account;
  if (at == 'code') {
    c.emailFirst.pendingEmail.value = 'lea.martin@example.test';
    c.emailFirst.phase.value = EmailGatePhase.code;
  }
  return c;
}

Published649 _publiee() => const Published649(
    postId: 'p1', notified: 12, service: 'garde', accountCreated: true, city: 'Paris', country: 'FR', phoneCountry: 'FR');

/// Ouvre l'étape [i] de l'assistant, adresse déjà confirmée.
Future<void> _etape(WidgetTester t, String role, int i) async {
  final c = Get.find<SignUpController>(tag: role);
  c.emailController.text = 'lea@example.test';
  c.emailFirst.phase.value = EmailGatePhase.done;
  c.firstNameController.text = 'Léa';
  c.lastNameController.text = 'Martin';
  c.currentStep.value = i;
  await Banc667.settle(t, rounds: 4);
  await Banc667.images(t);
}

Map<String, dynamic> _pet(String id, String name, String type) => <String, dynamic>{
      'id': id, 'ownerId': 'u-test', 'petName': name, 'category': type,
      'breed': type == 'dog' ? 'Golden retriever' : (type == 'cat' ? 'Européen' : 'Perruche'),
      'dob': '2021-04-12', 'weight': 28, 'height': 56, 'age': 4, 'gender': 'male',
      'colour': 'Doré', 'bio': 'Très doux, adore les balades au parc et les câlins.',
      'behavior': 'Calme avec les enfants, joueur avec les autres chiens.',
      'medicationAllergies': 'Aucune', 'vaccination': 'À jour',
      'vaccinations': ['Rage', 'CHPL'], 'characterTraits': ['calm', 'playful', 'cuddly'],
      'history': 'Adopté à 2 mois.', 'notes': 'Croquettes matin et soir.',
      'chipNumber': '250269812345678', 'passportNumber': 'FR123456',
      'sterilized': true, 'microchipped': true, 'vaccinationStatus': 'up_to_date',
      'regularVet': {'name': 'Clinique du Parc', 'phone': '+33 1 23 45 67 89'},
    };

/// 18/12 — descend tout en bas de la plus grande liste verticale de l'écran.
Future<void> _bas(WidgetTester t) async {
  ScrollableState? best;
  double h = 0;
  for (final ScrollableState st in t.stateList<ScrollableState>(find.byType(Scrollable))) {
    if (st.position.axis != Axis.vertical || !st.position.hasContentDimensions) continue;
    if (st.position.viewportDimension > h) {
      h = st.position.viewportDimension;
      best = st;
    }
  }
  for (int i = 0; i < 3 && best != null; i++) {
    best.position.jumpTo(best.position.maxScrollExtent);
    await Banc667.settle(t, rounds: 3);
  }
  await Banc667.images(t);
}

/// 18/12 — amène un texte en haut de la zone qui défile (sous les onglets).
Future<void> _enHaut(WidgetTester t, String text) async {
  final f = find.text(text);
  await t.ensureVisible(f.first);
  await Banc667.settle(t, rounds: 3);
  await Banc667.images(t);
}

/// 18/12 — appui long sur une notification : mode sélection.
Future<void> _selection(WidgetTester t) async {
  await Banc667.settle(t, rounds: 4);
  final f = find.byKey(const ValueKey<String>('notif_n1'));
  await t.longPress(f);
  await Banc667.settle(t, rounds: 3);
  // En mode sélection les cartes changent de clé : on touche le texte.
  await t.tap(find.text('Garde de Rex du 8 au 11 janvier'));
  await Banc667.settle(t, rounds: 3);
}

/// 18/12 (BOB) — « Publier ma demande » avec une ville connue : la ligne
/// « Paris · Changer » amenée à l'écran (contraste du lien « Changer »).
Future<void> _villeConnue(WidgetTester t) async {
  final c = Get.find<PublishReservationRequestController>();
  c.applyGpsPlace663('Paris', 48.8566, 2.3522, postal: '75011');
  c.postalText.value = '75011';
  await Banc667.settle(t, rounds: 4);
  final f = find.byKey(const Key('dem661_city_change'));
  if (f.evaluate().isNotEmpty) {
    await t.ensureVisible(f);
    await t.drag(find.byType(Scrollable).first, const Offset(0, -120));
  }
  await Banc667.settle(t, rounds: 3);
  await Banc667.images(t);
}

class _Mode {
  const _Mode(this.name, this.size, {this.dark = false, this.de = false, this.en = false, this.scale = 1, this.only = ''});
  final String name;
  final Size size;
  final bool dark;
  final bool de;
  /// 18/12 — anglais (feuilles « dates ou animaux » seulement).
  final bool en;
  final double scale;
  /// 18/12 — mode réservé à quelques écrans (regex sur le nom), vide = tous.
  final String only;
}

const List<_Mode> _modes = <_Mode>[
  _Mode('393_clair_fr', Size(393, 852)),
  _Mode('393_sombre_fr', Size(393, 852), dark: true),
  _Mode('320_sombre_de', Size(320, 568), dark: true, de: true),
  _Mode('320_clair_gros', Size(320, 568), scale: 1.3),
  // 18/12 (contrôle 667) — gros texte en allemand sur les accueils de profil :
  // aucun mot coupé en deux (« Verfügbarkei-t »).
  _Mode('393_clair_gros_de', Size(393, 852), de: true, scale: 1.3, only: r'^30_profil_'),
  _Mode('320_clair_gros_de', Size(320, 568), de: true, scale: 1.3, only: r'^30_profil_'),
  _Mode('393_clair_en', Size(393, 852), en: true, only: r'^96_animaux_'),
  _Mode('320_clair_gros_de', Size(320, 568), de: true, scale: 1.3, only: r'^96_animaux_'),
];

void main() {
  final t = <(String, String, Widget Function(), Future<void> Function(WidgetTester)?)>[
    ('guest', '01_besoin', () => const Need649Screen(), null),
    ('guest', '02_accueil_invite', () => const GuestLandingScreen(), null),
    ('guest', '04_roles', () => const SignUpAsScreen(), null),
    ('guest', '05_connexion', () => const LoginScreen(), null),
    ('guest', '06_demande', () => const QuickRequest649Screen(initialService: 'garde'), null),
    ('guest', '06_demande_pleine', () => QuickRequest649Screen(initialService: 'garde', controller: _demande('form')), null),
    ('guest', '06_demande_balade', () => const QuickRequest649Screen(initialService: 'promenade'), null),
    ('guest', '06_demande_compte', () => QuickRequest649Screen(controller: _demande('account')), null),
    ('guest', '06_demande_code', () => QuickRequest649Screen(controller: _demande('code')), null),
    ('guest', '06_demande_publiee', () => Published649Screen(done: _publiee()), null),
    ('guest', '04_mur', () => const Scaffold(body: Align(alignment: Alignment.bottomCenter, child: SignupWallSheet(trigger: 'provider', recommendedRole: 'pet_sitter'))), null),
    ('guest', '07_insc_proprio', () => const SignupWizardScreen(userType: 'pet_owner'), null),
    ('guest', '08_insc_gardien', () => const SignupWizardScreen(userType: 'pet_sitter'), null),
    ('guest', '09_insc_promeneur', () => const SignupWizardScreen(userType: 'pet_walker'), null),
    for (final (String r, int n) in const [('pet_owner', 4), ('pet_sitter', 5), ('pet_walker', 5)])
      for (int i = 0; i < n; i++)
        ('guest', '09_insc_${r.substring(4)}_$i', () => SignupWizardScreen(userType: r), (t) => _etape(t, r, i)),
    ('guest', '10_code', () => const OtpVerificationScreen(email: 'lea@example.test', verificationType: VerificationType.signup, userType: 'pet_sitter'), null),
    ('guest', '10_nouveau_mdp', () { Get.put(ForgotPasswordController(Get.find())); return const ResetPasswordScreen(); }, null),
    ('guest', '10_mdp_code', () { Get.put(ForgotPasswordController(Get.find())); return const ForgotPasswordOtpScreen(); }, null),
    ('guest', '10_mdp_change', () => const PasswordResetSuccessScreen(), null),
    ('guest', '10_mdp_oublie', () => ForgotPasswordEmailScreen(), null),
    ('guest', '11_social_ville', () => const SocialCityScreen(provider: 'google', userType: 'pet_owner'), null),
    ('owner', '20_publier', () => const PublishReservationRequestScreen(), null),
    ('owner', '20_publier_ville', () => const PublishReservationRequestScreen(), _villeConnue),
    ('owner', '21_mes_annonces', () => const MyPostsScreen(), null),
    ('owner', '30_profil_owner', () => const ProfileScreen(), null),
    ('sitter', '30_profil_sitter', () => const SitterProfileScreen(), null),
    ('walker', '30_profil_walker', () => const WalkerProfileScreen(), null),
    for (final r in const ['owner', 'sitter', 'walker']) ...[
      (r, '30_compte_$r', () => _page(r), (t) => _ouvre(t, 'profile667_p_account')),
      (r, '30_travail_$r', () => _page(r), (t) => _ouvre(t, r == 'owner' ? 'profile667_p_pets' : 'profile667_p_activity')),
      (r, '30_argent_$r', () => _page(r), (t) => _ouvre(t, r == 'owner' ? 'profile667_p_pay_owner' : 'profile667_p_pay_pro')),
      (r, '30_boutique_$r', () => _page(r), (t) => _ouvre(t, 'profile667_p_shop')),
      (r, '30_prefs_$r', () => _page(r), (t) => _ouvre(t, 'profile667_p_prefs')),
      (r, '30_securite_$r', () => _page(r), (t) => _ouvre(t, 'profile667_p_safe')),
      (r, '30_manque_$r', () => _page(r), (t) => _ouvre(t, 'profile667_progress')),
    ],
    ('owner', '31_modifier_owner', () => const EditOwnerProfileScreen(), null),
    ('sitter', '31_modifier_sitter', () => const EditSitterProfileScreen(), null),
    ('owner', '32_animaux', () => const MyPetsScreen(), null),
    ('owner', '33_animal_edit', () => const EditPetScreen(), null),
    ('sitter', '34_tarifs', () => const MyRatesScreen(role: 'sitter'), null),
    ('sitter', '35_dispos', () => const AvailabilityCalendarScreen(), null),
    ('owner', '40_boutique0', () => const CoinShopScreen(), null),
    ('owner', '40_boutique1', () => const CoinShopScreen(initialTab: 1), null),
    ('owner', '40_boutique2', () => const CoinShopScreen(initialTab: 2), null),
    ('owner', '40_boutique3', () => const CoinShopScreen(initialTab: 3), null),
    ('owner', '41_boutique_accueil', () => const ShopHome667(), null),
    ('sitter', '42_abonnements', () => const MySubscriptions667Screen(), null),
    ('owner', '50_points', () => const PawspotLeaderboardScreen(), null),
    ('owner', '50_recompenses', () => const PawspotLeaderboardScreen(initialTab: 3), null),
    ('owner', '60_amis', () => const FriendsScreen(), null),
    ('owner', '60_demandes', () => const FriendsScreen(initialIndex: 1), null),
    ('owner', '60_ajouter', () => const FriendsScreen(initialIndex: 2), null),
    ('owner', '60_famille', () => const FriendsScreen(initialIndex: 3), null),
    ('owner', '61_en_direct', () => const PeopleLiveScreen(), null),
    ('owner', '70_notifications', () => const NotificationsScreen(), null),
    ('owner', '71_test_notif', () => const NotificationTestScreen(), null),
    ('owner', '80_preferences', () => ProfilePreferencesScreen(host: Get.put(ProfileController()), accent: const Color(0xFFE53715)), null),
    ('owner', '81_securite', () => ProfileSecurityScreen(host: Get.put(ProfileController()), accent: const Color(0xFFE53715)), null),
    ('owner', '82_mdp', () => const ChangePasswordScreen(), null),
    ('owner', '83_bloques', () => const bl.BlockedUsersScreen(), null),
    ('owner', '84_bug', () => const BugReportScreen(), null),
    ('owner', '85_idees', () => const IdeaBoxScreen(), null),
    ('owner', '86_parrainage', () => const MyReferralsScreen(), null),
    ('owner', '87_promo', () => const PromoCodeScreen(accent: Color(0xFFE53715)), null),
    ('owner', '88_facturation', () => const BillingInfoScreen(accent: Color(0xFFE53715)), null),
    ('owner', '89_cartes', () => const SavedCardsScreen(), null),
    ('owner', '90_paiements', () => const OwnerPaymentsScreen(), null),
    ('sitter', '91_wallet', () => const WalletScreen(), null),
    ('sitter', '92_gerer_paiements', () => const PaymentManagementScreen(), null),
    ('sitter', '93_avis', () => const MyReviewsScreen(reviews: []), null),
    // 18/12 (contrôle 667) — vues ajoutées : bas des pages qui défilent, mode
    // sélection des notifications, fiche animal remplie, 3 animaux, et la carte
    // « Gratuit pour tous / Avec PawFollow » amenée en haut, sous les onglets.
    ('owner', '30_profil_owner_bas', () => const ProfileScreen(), _bas),
    ('sitter', '30_profil_sitter_bas', () => const SitterProfileScreen(), _bas),
    ('walker', '30_profil_walker_bas', () => const WalkerProfileScreen(), _bas),
    for (int i = 0; i < 4; i++)
      ('owner', '40_boutique${i}_bas', () => CoinShopScreen(initialTab: i), _bas),
    ('owner', '40_boutique1_valeur', () => const CoinShopScreen(initialTab: 1), (t) => _enHaut(t, 'shop569_compare_title'.tr)),
    ('sitter', '34_tarifs_bas', () => const MyRatesScreen(role: 'sitter'), _bas),
    ('owner', '32_animaux_3', () => const MyPetsScreen(), null),
    ('owner', '32_animaux_3_bas', () => const MyPetsScreen(), _bas),
    ('owner', '33_animal_rempli', () => EditPetScreen(petId: 'pet1', petData: PetModel.fromJson(_pet('pet1', 'Rex', 'dog'))), null),
    ('owner', '33_animal_rempli_bas', () => EditPetScreen(petId: 'pet1', petData: PetModel.fromJson(_pet('pet1', 'Rex', 'dog'))), _bas),
    ('owner', '70_notifications_liste', () => const NotificationsScreen(), null),
    ('owner', '70_notifications_selection', () => const NotificationsScreen(), _selection),
    ('owner', '94_factures', () => const InvoicesScreen(), null),
    // 18/12 (choix de l'heure 667) — les 9 endroits qui ouvrent le choix de l'heure. Les 4 premiers sur le
    // vrai écran (« À la journée », c1011, est ouvert par conclure1011_test) ; pour les 5 autres (feuilles ouvertes depuis une conversation, une annonce ou une fiche),
    // la même feuille appelée avec les mêmes paramètres que l'écran (couleur du rôle, heure de départ).
    ('owner', '95_heure_publier_balade', () => const PublishReservationRequestScreen(initialServiceType: 'dog_walking'),
        (t) async { await _ouvre(t, 'form663_tomorrow'); await _ouvre(t, 'form663_pick_time'); }),
    ('owner', '95_heure_publier_debut', () => const PublishReservationRequestScreen(initialServiceType: 'pet_sitting'),
        (t) async { await _ouvre(t, 'dem661_set_hour'); await _ouvre(t, 'neo610_start_time'); }),
    ('owner', '95_heure_publier_fin', () => const PublishReservationRequestScreen(initialServiceType: 'pet_sitting'),
        (t) async { await _ouvre(t, 'dem661_set_hour'); await _ouvre(t, 'neo610_end_time'); }),
    ('guest', '95_heure_invite_balade', () => const QuickRequest649Screen(initialService: 'promenade'),
        (t) async { await _ouvre(t, 'form663_tomorrow'); await _ouvre(t, 'form663_pick_time'); }),
    ('owner', '95_heure_annonce_dates', () => const _Heure667(h: 10, m: 0), _heure),
    ('sitter', '95_heure_envoyer_demande', () => const _Heure667(h: 9, m: 0), _heure),
    ('walker', '95_heure_rencontre', () => const _Heure667(h: 18, m: 0), _heure),
    ('owner', '95_heure_changer_dates', () => const _Heure667(h: 14, m: 30), _heure),
    // 18/12 — nombre d'animaux dans « Changer mes dates ou mes animaux ».
    ('owner', '96_animaux_candidats', () => const _Animaux667(chat: false), _animaux),
    ('owner', '96_animaux_conversation', () => const _Animaux667(chat: true), _animaux),
  ];
  final String only = Platform.environment['ONLY'] ?? '';
  final String mode = Platform.environment['MODE'] ?? '';
  final bool soft = Platform.environment['SOFT'] == '1';
  for (final m in _modes) {
    if (mode.isNotEmpty && !RegExp(mode).hasMatch(m.name)) continue;
    for (final (role, name, w, after) in t) {
      if (only.isNotEmpty && !RegExp(only).hasMatch(name)) continue;
      if (m.only.isNotEmpty && !RegExp(m.only).hasMatch(name)) continue;
      testWidgets('$name · ${m.name}', (tester) async {
        await Banc667(
          role: role == 'guest' ? 'owner' : role,
          signedIn: role != 'guest',
          size: m.size,
          top: m.size.height < 700 ? 20 : 47,
          bottom: m.size.height < 700 ? 0 : 34,
          dark: m.dark,
          locale: m.de ? const Locale('de', 'DE') : (m.en ? const Locale('en', 'US') : const Locale('fr', 'FR')),
          textScale: m.scale,
          respond: _serveur,
        ).pump(tester, w);
        if (after != null) await after(tester);
        final e = tester.takeException();
        final Color base = m.dark ? D667.pageDark : D667.cream;
        final gris = aplatsTernes667(tester, base: base).map((g) => '$g').toSet();
        final lis = textesPeuLisibles667(tester, base: base);
        // 18/12 — mots coupés au milieu : contrôlés sur les accueils de profil
        // (gros texte, fr et de), affichés partout en mode SOFT.
        final coupes = motsCoupes667(tester);
        final bool coupesComptent = name.startsWith('30_profil_') && m.scale > 1;
        if (_out.isNotEmpty) await Banc667.shot(tester, '$_out/${name}_${m.name}.png');
        await Banc667.close(tester);
        // ignore: avoid_print
        if (soft) print('ECRAN $name ${m.name} ${e == null ? '' : 'EXC ${e.toString().split('\n').first}'} '
            '${gris.isEmpty ? '' : 'GRIS $gris '}${lis.isEmpty ? '' : 'LIS $lis '}'
            '${coupes.isEmpty ? '' : 'COUPE $coupes'}');
        if (soft) return;
        expect(e, isNull);
        expect(gris, isEmpty, reason: 'aplats gris');
        expect(lis, isEmpty, reason: 'textes peu lisibles');
        if (coupesComptent) expect(coupes, isEmpty, reason: 'mots coupés au milieu');
      });
    }
  }
}
