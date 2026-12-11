// 655 (PAM, audit ZOE P1 n°1) — accueil gardien : une annonce = une carte
// COURTE (service · animal, dates, « à X km », « Tu reçois X € » en gros,
// « Voir ») ; la fiche complète s'ouvre en place au toucher ; la plus proche
// d'abord. Vrai écran, faux serveur.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:http/http.dart' as http;

import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/views/shared/widgets/provider_home3110.dart';
import 'package:hopetsit/views/pet_sitter/home/sitter_homescreen.dart';
import 'package:hopetsit/views/pet_sitter/widgets/pet_post_card.dart';
import 'package:hopetsit/views/pet_sitter/widgets/short_post_card655.dart';
import 'package:hopetsit/views/shared/photo_nudge644.dart';

import 'home640_harness.dart';
import 'lotd_harness.dart';
import 'package:hopetsit/views/pet_sitter/widgets/short_post_card655.dart' as apply661;

const double kLat = -35.0;
const double kLng = -30.0;
const _langs = <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];

Finder _k(String key) => find.byKey(ValueKey<String>(key));

Map<String, dynamic> _postJson(String id, double kmEast, {String created = '2026-11-25T10:00:00Z', String pet = 'Rex'}) =>
    <String, dynamic>{
      'id': id,
      'postType': 'request',
      'body': 'PAM test 655',
      'serviceTypes': <String>['house_sitting'],
      'startDate': DateTime.utc(2026, 12, 10, 9).toIso8601String(),
      'endDate': DateTime.utc(2026, 12, 12, 18).toIso8601String(),
      'houseSittingVenue': 'owners_home',
      'notes': '',
      'images': const <dynamic>[],
      'videos': const <dynamic>[],
      'likes': const <dynamic>[],
      'comments': const <dynamic>[],
      'location': <String, dynamic>{'city': 'Zone test', 'lat': kLat, 'lng': kLng + kmEast / 91.2},
      'createdAt': created,
      'updatedAt': created,
      'owner': <String, dynamic>{'id': 'o-$id', 'name': 'Camille Proprio', 'email': '', 'avatar': ''},
      'pets': <Map<String, dynamic>>[
        <String, dynamic>{'id': 'pet-$id', 'petName': pet, 'avatar': '', 'photos': <String>[], 'breed': 'x', 'age': 3, 'sex': 'male'},
      ],
    };

void _serve(List<Map<String, dynamic>> posts,
    {Map<String, dynamic> rates = const <String, dynamic>{'dailyRate': 25}, List<Map<String, dynamic>> apps = const <Map<String, dynamic>>[]}) {
  lotdResponder = (http.Request req) {
    final String path = req.url.path;
    if (path.endsWith('/applications/my')) return <String, dynamic>{'applications': apps};
    if (path.endsWith('/posts/requests')) return <String, dynamic>{'posts': posts};
    if (path.endsWith('/sitters/u-test')) {
      return <String, dynamic>{
        'sitter': <String, dynamic>{'id': 'u-test', 'name': 'Léa Martin', 'currency': 'EUR', 'mobile': '+33600000000', 'address': 'x', 'city': 'Zone test', ...rates},
      };
    }
    if (path.endsWith('/sitters/me/rates')) return <String, dynamic>{'rates': rates};
    return <String, dynamic>{
      'pets': <Map<String, dynamic>>[],
      'posts': <Map<String, dynamic>>[],
      'notifications': <Map<String, dynamic>>[],
      'blocks': <Map<String, dynamic>>[],
      'bookings': <Map<String, dynamic>>[],
      'applications': <Map<String, dynamic>>[],
      'conversations': <Map<String, dynamic>>[],
      'count': 0,
    };
  };
}

Future<void> _open(WidgetTester t, {double width = 393, double height = 2400, double scale = 1, Locale? locale}) async {
  lotdPhone(t, width: width, height: height);
  if (scale != 1) {
    t.platformDispatcher.textScaleFactorTestValue = scale;
    addTearDown(t.platformDispatcher.clearTextScaleFactorTestValue);
  }
  if (locale != null) Get.locale = locale;
  await t.pumpWidget(home640App(const SitterHomescreen(), designHeight: height));
  if (locale != null) Get.updateLocale(locale);
  await lotdSettle(t, frames: 10);
}

void main() {
  // 661 — ces tests décrivent la fiche prestataire d'AVANT (grille visible,
  // « Proposer mes services ») ; la nouvelle (résumé, détails repliés, barre
  // « Postuler ») est couverte par test/apply661_test.dart.
  setUpAll(() => apply661.Apply661.on = false);
  tearDownAll(apply661.Apply661.reset);
  setUpAll(() async {
    GoogleFonts.config.allowRuntimeFetching = false;
    await home640LoadIconFont();
  });
  setUp(() async {
    ShortPosts655.reset();
    await lotdSetUp(role: 'sitter');
    await GetStorage().write(StorageKeys.userProfile, <String, dynamic>{
      'id': 'u-test', '_id': 'u-test', 'name': 'Léa Martin', 'email': 'lea@example.test', 'role': 'sitter',
      'city': 'Zone test', 'mobile': '+33600000000', 'address': 'x',
      'location': <String, dynamic>{'city': 'Zone test', 'country': 'Test', 'lat': kLat, 'lng': kLng},
    });
    PhotoNudge644.resetForTest();
    PhotoNudge644.enabled = false;
  });
  tearDown(() {
    PhotoNudge644.resetForTest();
    ShortPosts655.reset();
  });

  testWidgets('cartes courtes, la plus proche d\'abord, gain en gros, « Voir » ouvre la fiche en place', (t) async {
    _serve(<Map<String, dynamic>>[
      _postJson('loin', 9, created: '2026-11-27T10:00:00Z', pet: 'Loin'),
      _postJson('pres', 2, created: '2026-11-20T10:00:00Z', pet: 'Pres'),
      _postJson('moyen', 5, created: '2026-11-26T10:00:00Z', pet: 'Moyen'),
    ]);
    await _open(t);
    expect(t.takeException(), isNull);
    expect(find.byType(PetPostCard), findsNothing, reason: 'fiches complètes repliées');
    expect(find.byType(ShortPostCard655), findsNWidgets(3));
    final y = <String, double>{
      for (final id in const ['pres', 'moyen', 'loin']) id: t.getTopLeft(_k('short655_$id')).dy,
    };
    expect(y['pres']!, lessThan(y['moyen']!));
    expect(y['moyen']!, lessThan(y['loin']!));
    // Lot 8 : distance depuis la position de profil, au dixième (« à 2,0 km »).
    expect(find.textContaining(RegExp(r'à 2[,.]\d km')), findsOneWidget);
    expect(find.text('Tu reçois'), findsNWidgets(3));
    expect(find.descendant(of: _k('short655_gain_pres'), matching: find.textContaining('€')), findsOneWidget);
    // « Voir » : la fiche complète s'ouvre en place, avec ses actions.
    await t.ensureVisible(_k('short655_open_moyen'));
    await t.tap(_k('short655_open_moyen'));
    await lotdSettle(t, frames: 6);
    expect(find.byType(PetPostCard), findsOneWidget);
    expect(find.byType(ShortPostCard655), findsNWidgets(2));
    expect(find.text('home628_offer_services'.tr), findsOneWidget, reason: 'action « Proposer mon service » intacte');
    await t.ensureVisible(_k('short655_close_moyen'));
    await t.tap(_k('short655_close_moyen'));
    await lotdSettle(t, frames: 6);
    expect(find.byType(PetPostCard), findsNothing);
  });

  test('choisi, paiement attendu : seulement « accepted » non payé, prénom du propriétaire', () {
    final m = chosenAwaitingPay655(<Map<String, dynamic>>[
      {'status': 'accepted', 'postId': 'p1', 'owner': {'name': 'Camille Durand'}, 'bookingId': {'status': 'agreed', 'paymentStatus': 'cancelled'}},
      {'status': 'accepted', 'postId': 'p2', 'owner': {'name': 'Marc'}, 'bookingId': {'status': 'paid', 'paymentStatus': 'paid'}},
      {'status': 'pending', 'postId': 'p3', 'owner': {'name': 'Léo'}},
      {'status': 'accepted', 'postId': 'p4', 'owner': {'name': 'Ana'}, 'bookingId': {'status': 'cancelled', 'paymentStatus': 'pending'}},
    ]);
    expect(m, <String, String>{'p1': 'Camille'});
  });

  testWidgets('audit n°16 : choisi → haut de l\'accueil « Camille t\'a choisi ! », carte « paiement attendu »', (t) async {
    _serve(<Map<String, dynamic>>[_postJson('p1', 3)], apps: <Map<String, dynamic>>[
      {'id': 'a1', 'status': 'accepted', 'postId': 'p1', 'owner': {'id': 'o-p1', 'name': 'Camille Durand'},
       'bookingId': {'_id': 'b1', 'status': 'agreed', 'paymentStatus': 'pending'}},
    ]);
    await _open(t);
    expect(t.takeException(), isNull);
    expect(find.text("Camille a retenu ta candidature !"), findsOneWidget);
    // Le haut de l'accueil ne dit plus « 1 demande près de chez toi » (le
    // compteur « 1 demande » de la liste, lot 8, reste à sa place).
    expect(find.textContaining('1 demande près'), findsNothing);
    // 09/12 (lot E) — grammaire commune : « Candidature acceptée » + « En
    // attente du paiement du propriétaire » (jamais « Candidature envoyée »).
    expect(find.text('st0912_accepted'.tr), findsWidgets);
    expect(find.text('st0912_await_pay'.tr), findsWidgets);
    expect(find.text('post655_applied'.tr), findsNothing);
    expect(find.text('post569_already_taken'.tr), findsNothing);
  });

  testWidgets('retouche 1 : annonces sous l\'en-tête, « Mes candidatures » ensuite, rayon replié sur une ligne', (t) async {
    _serve(<Map<String, dynamic>>[_postJson('a', 3)], apps: <Map<String, dynamic>>[
      {'id': 'x1', 'status': 'pending', 'postId': 'autre', 'owner': {'id': 'o9', 'name': 'Léa'}},
    ]);
    await _open(t);
    expect(t.takeException(), isNull);
    expect(_k('radius655_chip'), findsOneWidget);
    expect(find.byType(RadiusCard3110), findsNothing, reason: 'curseur replié');
    final yCard = t.getTopLeft(_k('short655_a')).dy;
    await t.scrollUntilVisible(_k('ux651_entry'), 200, scrollable: find.byType(Scrollable).first);
    await lotdSettle(t, frames: 4);
    expect(_k('ux651_entry'), findsOneWidget);
    expect(t.getTopLeft(_k('ux651_entry')).dy, greaterThan(t.getTopLeft(_k('short655_a')).dy),
        reason: '« Mes candidatures » sous la carte d\'annonce (carte à $yCard au départ)');
    await t.scrollUntilVisible(_k('radius655_chip'), -200, scrollable: find.byType(Scrollable).first);
    await t.tap(_k('radius655_chip'));
    await lotdSettle(t, frames: 4);
    expect(find.byType(RadiusCard3110), findsOneWidget, reason: 'la pastille ouvre le curseur');
    await t.tap(_k('radius655_chip'));
    await lotdSettle(t, frames: 4);
    expect(find.byType(RadiusCard3110), findsNothing);
  });

  testWidgets('coupe-circuit SHORT_POSTS_655 : fiches complètes d\'avant', (t) async {
    ShortPosts655.on = false;
    _serve(<Map<String, dynamic>>[_postJson('a', 3)]);
    await _open(t);
    expect(find.byType(PetPostCard), findsOneWidget);
    expect(find.byType(ShortPostCard655), findsNothing);
  });

  for (final l in _langs) {
    testWidgets('320×568, ×1,5, $l : carte courte sans débordement', (t) async {
      _serve(<Map<String, dynamic>>[_postJson('a', 3, pet: 'Maximilien-Alexandre')]);
      await _open(t, width: 320, height: 1400, scale: 1.5, locale: Locale(l));
      expect(t.takeException(), isNull, reason: l);
      expect(find.byType(ShortPostCard655), findsOneWidget);
    });
  }
}
