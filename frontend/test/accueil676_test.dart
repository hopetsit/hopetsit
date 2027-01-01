// 676 (lot J, PAM) — accueil du propriétaire.
//   31. rien ne se lit sous le menu flottant (3 rôles, 320 et 375, iPhone et Android) ;
//    a. petit téléphone et grands caractères : le bouton de la carte reste entier au-dessus du menu ;
//    b. une garde finie n'annonce plus « N candidats t'attendent » ;
//    8. photo ou nom d'une feuille de l'accueil = la fiche ;
//   14. « Ta demande est en ligne », une fois ;
//    maquette du 21/12 : rien de retiré.
// Aucune date en dur. Images : ACC676=<dossier> flutter test test/accueil676_test.dart
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:http/http.dart' as http;
import 'package:intl/date_symbol_data_local.dart';

import 'package:hopetsit/controllers/friend_controller.dart';
import 'package:hopetsit/localization/v565/accueil676_i18n.dart';
import 'package:hopetsit/localization/v565/v565_i18n.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/models/friendship_model.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/views/pet_owner/home/home_screen.dart';
import 'package:hopetsit/views/pet_owner/home/widgets/owner_hero676.dart';
import 'package:hopetsit/views/pet_owner/home/widgets/site_live676.dart';
import 'package:hopetsit/views/pet_owner/posts/my_posts_screen.dart';
import 'package:hopetsit/views/pet_sitter/home/sitter_homescreen.dart';
import 'package:hopetsit/views/service_provider/owner_profile_view_screen.dart';
import 'package:hopetsit/views/service_provider/service_provider_detail_screen.dart';
import 'package:hopetsit/views/service_provider/walker_detail_screen.dart';
import 'package:hopetsit/widgets/action_banner_kit.dart';
import 'package:hopetsit/widgets/cand_banner655.dart';
import 'package:hopetsit/widgets/home_quick_action_bar.dart';
import 'package:hopetsit/widgets/paw_tab_bar.dart';
import 'package:hopetsit/widgets/stacked_navigation_wrapper.dart';
import 'package:hopetsit/widgets/todo_card661.dart';

import 'home640_harness.dart';
import 'home662_shot_test.dart' as h;
import 'lotd_harness.dart';
import 'zoe676i_dates.dart';

const List<String> kLangs = <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
String get _dir => Platform.environment['ACC676'] ?? '';
Finder _k(String v) => find.byKey(ValueKey<String>(v));

Map<String, dynamic> _app(String id, String name, String d1, String d2, {String postId = 'p2', bool? dayOnly}) =>
    <String, dynamic>{
      'id': id,
      'postId': postId,
      'status': 'pending',
      'petName': 'Rex',
      'startDate': d1,
      'endDate': d2,
      'dayOnly': dayOnly,
      'createdAt': DateTime.now().toUtc().subtract(const Duration(minutes: 5)).toIso8601String(),
      'description': '',
      'sitter': <String, dynamic>{'id': 's-$id', 'name': name, 'currency': 'EUR', 'rating': 0, 'reviewsCount': 0},
      'pricing': <String, dynamic>{'totalPrice': 96, 'appliedRate': 30, 'unit': 'day', 'currency': 'EUR'},
    };
List<Map<String, dynamic>> _three(String d1, String d2) => <Map<String, dynamic>>[
      _app('c1', 'Inès Petit', d1, d2),
      _app('c2', 'Tom Bernard', d1, d2),
      _app('c3', 'Léa Martin', d1, d2),
    ];

Map<String, dynamic> _booking({String pay = 'paid', String? code = '4821', DateTime? start}) {
  final DateTime n = DateTime.now();
  final DateTime s = start ?? n.add(const Duration(minutes: 20));
  return <String, dynamic>{
    'id': 'b1',
    'status': pay == 'paid' ? 'paid' : 'agreed',
    'paymentStatus': pay,
    'date': s.toUtc().toIso8601String(),
    'startDate': s.toUtc().toIso8601String(),
    'endDate': s.add(const Duration(hours: 1)).toUtc().toIso8601String(),
    'timeSlot': '${s.hour.toString().padLeft(2, '0')}:${s.minute.toString().padLeft(2, '0')}',
    'dayOnly661': false,
    'handoverOpensAt661': s.subtract(const Duration(hours: 2)).toUtc().toIso8601String(),
    'petName': 'Rex',
    'serviceType': 'dog_walking',
    'providerRole': 'walker',
    if (code != null) 'handoverCode': code,
    'walker': <String, dynamic>{'id': 'w-b1', 'name': 'Paul Mercier', 'currency': 'EUR'},
    'owner': <String, dynamic>{'id': 'u-test', 'name': 'Camille Durand'},
    'totalAmount': 24,
    'pricing': <String, dynamic>{'totalPrice': 24, 'currency': 'EUR'},
  };
}

Map<String, dynamic> _post({
  String id = 'site1',
  bool pending = false,
  DateTime? activated,
  int? notified = 12,
  String status = 'open',
  bool hidden = false,
  bool reserved = false,
}) =>
    <String, dynamic>{
      'id': id,
      'postType': 'request',
      'status': status,
      'hidden': hidden || pending,
      'serviceTypes': <String>['pet_sitting'],
      'appPending2712': pending,
      'appActivated2712At': activated?.toUtc().toIso8601String(),
      if (reserved) 'reservedBy': <String, dynamic>{'bookingId': 'b9'},
      if (notified != null) 'reach0512': <String, dynamic>{'notified': notified, 'candidates': 0, 'pending': 0},
    };
Map<String, dynamic> _mine(List<Map<String, dynamic>> posts) => <String, dynamic>{
      'posts': posts,
      'reachSummary655': <String, dynamic>{
        'requests': posts.where((p) => p['hidden'] != true).length,
        'notified': 12, 'candidates': 0, 'pending': 0, 'latestPostId': posts.isEmpty ? null : posts.first['id'],
      },
    };

Future<void> _fonts() async {
  GoogleFonts.config.allowRuntimeFetching = false;
  await home640LoadIconFont();
  const weights = <String, String>{
    'Regular': 'regular', 'Medium': '500', 'SemiBold': '600', 'Bold': '700', 'ExtraBold': '800', 'Black': '900',
  };
  for (final fam in <String>['Inter', 'Poppins']) {
    for (final face in weights.keys) {
      final f = File('assets/fonts/$fam-$face.ttf');
      if (!f.existsSync()) continue;
      final bytes = f.readAsBytesSync();
      for (final n in <String>['${fam}_${weights[face]}', fam]) {
        await (FontLoader(n)..addFont(Future<ByteData>.value(ByteData.view(bytes.buffer)))).load();
      }
    }
  }
}

Future<void> _shot(WidgetTester t, GlobalKey k, String name) async {
  if (_dir.isEmpty) return;
  await home640Precache(t);
  final RenderRepaintBoundary b = t.renderObject(find.byKey(k)) as RenderRepaintBoundary;
  await t.runAsync(() async {
    final ui.Image img = await b.toImage(pixelRatio: 2);
    final d = await img.toByteData(format: ui.ImageByteFormat.png);
    Directory(_dir).createSync(recursive: true);
    File('$_dir/$name.png').writeAsBytesSync(d!.buffer.asUint8List());
  });
}

/// L'accueil dans le VRAI menu. [bottom] : marge système du bas (34 iPhone, 0 ou 48 Android).
Future<GlobalKey> _open(
  WidgetTester t, {
  double width = 375,
  double height = 812,
  double bottom = 0,
  double top = 0,
  double scale = 1,
  String lang = 'fr',
  bool dark = false,
  Widget home = const HomeScreen(),
  Map<String, dynamic>? mine,
  h.Scene662 scene = const h.Scene662('x'),
}) async {
  h.serveScene662(scene);
  if (mine != null) {
    final base = lotdResponder!;
    lotdResponder = (http.Request r) => r.url.path.endsWith('/posts/my') ? mine : base(r);
  }
  lotdPhone(t, width: width, height: height);
  t.view.viewPadding = FakeViewPadding(bottom: bottom, top: top);
  t.view.padding = FakeViewPadding(bottom: bottom, top: top);
  if (scale != 1) {
    t.platformDispatcher.textScaleFactorTestValue = scale;
    addTearDown(t.platformDispatcher.clearTextScaleFactorTestValue);
  }
  final k = GlobalKey();
  await t.pumpWidget(RepaintBoundary(
    key: k,
    child: lotdApp(
      StackedNavigationWrapper(screens: <Widget>[home, for (int i = 0; i < 4; i++) const SizedBox.expand()]),
      locale: Locale(lang),
      brightness: dark ? Brightness.dark : Brightness.light,
    ),
  ));
  await t.pump(const Duration(seconds: 7));
  await lotdSettle(t, frames: 8);
  return k;
}

double _menuTop(WidgetTester t) => t.getRect(_k('paw_tab_0')).top;

/// Opacité du fondu à la hauteur [y] de l'écran (0 au-dessus de lui).
double _fadeAt(WidgetTester t, double y) {
  final Rect r = t.getRect(_k('nav666_fade'));
  if (y < r.top) return 0;
  final g = (t.widget<DecoratedBox>(_k('nav666_fade')).decoration as BoxDecoration).gradient! as LinearGradient;
  final double p = ((y - r.top) / r.height).clamp(0, 1);
  for (int i = 1; i < g.stops!.length; i++) {
    if (p <= g.stops![i]) {
      final double f = (p - g.stops![i - 1]) / (g.stops![i] - g.stops![i - 1]);
      return ui.lerpDouble(g.colors[i - 1].a, g.colors[i].a, f)!;
    }
  }
  return g.colors.last.a;
}

void main() {
  setUpAll(() async {
    await GetStorage.init();
    for (final l in kLangs) {
      await initializeDateFormatting(l);
    }
    await _fonts();
  });
  setUp(h.setUpOwnerHome662);
  tearDown(() async {
    debugBottomInsetForceAndroid = null;
    SiteLiveStore676.stop();
    await h.tearDownOwnerHome662();
  });

  test('textes : 9 langues, mêmes clés, repères gardés, paquet branché', () {
    final fr = accueil676I18n['fr']!;
    for (final l in kLangs) {
      expect(accueil676I18n[l]!.keys.toSet(), fr.keys.toSet(), reason: l);
      for (final k in fr.keys) {
        expect(v565For(l)[k], accueil676I18n[l]![k], reason: '$l $k');
        for (final ph in <String>['{name}', '{pet}']) {
          expect(accueil676I18n[l]![k]!.contains(ph), fr[k]!.contains(ph), reason: '$l $k $ph');
        }
      }
    }
  });

  group('31 · sous le menu', () {
    for (final role in <String>['owner', 'sitter', 'walker']) {
      for (final w in <double>[320, 375]) {
        for (final b in <double>[0, 34, 48]) {
          testWidgets('$role, $w px, marge du bas $b : plein au ras de la barre, transparent au-dessus', (t) async {
            if (role != 'owner') {
              await t.runAsync(() => lotdSetUp(role: role));
            }
            await _open(t, width: w, bottom: b, home: role == 'owner' ? const HomeScreen() : const SitterHomescreen());
            final double barBottom = 812 - b - kPawTabBarBottomMargin;
            for (int tab = 0; tab < 5; tab++) {
              if (tab == 2) continue;
              await t.tap(_k('paw_tab_$tab'));
              await t.pump(const Duration(milliseconds: 400));
              // Au ras du bas de la barre, sous ses coins ronds, et jusqu'au bord.
              for (final double y in <double>[barBottom - 20, barBottom, barBottom + 2, 811]) {
                expect(_fadeAt(t, y), closeTo(1, 0.001), reason: 'onglet $tab, y=$y');
              }
              // Jamais au-dessus du haut de la barre : la dernière ligne utile reste nette.
              expect(t.getRect(_k('nav666_fade')).top, greaterThan(barBottom - kPawTabBarPillHeight), reason: 'onglet $tab');
            }
            await t.tap(_k('paw_tab_2'));
            await t.pump(const Duration(milliseconds: 400));
            expect(_k('nav666_fade'), findsNothing, reason: 'jamais sur la carte');
            while (t.takeException() != null) {}
          });
        }
      }
    }

    for (final dark in <bool>[false, true]) {
      testWidgets('images iPhone ${dark ? 'sombre' : 'clair'}', (t) async {
        final k = await _open(t, bottom: 34, top: 47, dark: dark, scene: const h.Scene662('x', openRequest: true));
        await t.drag(find.byType(CustomScrollView).first, const Offset(0, -190));
        await lotdSettle(t);
        await _shot(t, k, '31_sous_le_menu_${dark ? 'sombre' : 'clair'}');
        expect(t.takeException(), isNull);
      });
    }
  });

  group('a · bouton de la carte toujours entier (320 × 568, texte ×1,5)', () {
    final int y = DateTime.now().year;
    final Map<String, (String, String)> when = <String, (String, String)>{
      'dates_courtes': (jour676i(aVenir676i(jours: 3)), jour676i(aVenir676i(jours: 6))),
      'nouvel_an': ('$y-12-30', '${y + 1}-01-02'),
      'annee_prochaine': ('${y + 1}-01-10', '${y + 1}-01-13'),
    };
    for (final lang in kLangs) {
      for (final e in when.entries) {
        testWidgets('$lang · ${e.key}', (t) async {
          final k = await _open(t,
              width: 320, height: 568, scale: 1.5, lang: lang,
              scene: h.Scene662('a', apps: _three(e.value.$1, e.value.$2), openRequest: true));
          expect(t.takeException(), isNull);
          final Finder btn = _k('todo661_button');
          expect(btn, findsOneWidget);
          final Rect r = t.getRect(btn);
          if (lang != 'ko' && lang != 'ja') await _shot(t, k, 'a_${e.key}_$lang');
          expect(r.height, greaterThanOrEqualTo(48));
          expect(r.bottom, lessThanOrEqualTo(_menuTop(t)), reason: 'bas ${r.bottom}, menu ${_menuTop(t)}');
          expect(btn.hitTestable(), findsOneWidget);
          // Rien de retiré : les dates et le prix sont toujours dans la carte.
          expect(find.descendant(of: find.byType(TodoCard661), matching: _k('card661_subtitle')), findsOneWidget);
          expect(find.textContaining('96'), findsWidgets);
        });
      }
      testWidgets('$lang · à payer', (t) async {
        await _open(t, width: 320, height: 568, scale: 1.5, lang: lang, scene: h.Scene662('a', bookings: <Map<String, dynamic>>[
          _booking(pay: 'pending', code: null, start: aVenir676i(jours: 3)),
        ]));
        expect(t.takeException(), isNull);
        expect(t.getRect(_k('todo661_button')).bottom, lessThanOrEqualTo(_menuTop(t)));
      });
      testWidgets('$lang · envoyer mon code', (t) async {
        await _open(t, width: 320, height: 568, scale: 1.5, lang: lang,
            scene: h.Scene662('a', bookings: <Map<String, dynamic>>[_booking()]));
        expect(t.takeException(), isNull);
        expect(t.getRect(_k('send672_button')).bottom, lessThanOrEqualTo(_menuTop(t)));
        expect(_k('todo676_show_code'), findsOneWidget);
      });
    }
  });

  group('b · garde finie', () {
    ApplicationModel a(String d1, String d2, {bool? dayOnly}) => ApplicationModel.fromJson(_app('c1', 'Inès', d1, d2, dayOnly: dayOnly));
    String j(int d) => jour676i(aVenir676i(jours: d));
    test('règle : finie = non ; commencée, aujourd\'hui, à venir, sans date = oui', () {
      expect(candStillUseful676(a(j(-4), j(-1))), isFalse);
      expect(candStillUseful676(a(j(-4), j(0))), isTrue);
      expect(candStillUseful676(a(j(-1), j(2))), isTrue);
      expect(candStillUseful676(a(j(3), j(5))), isTrue);
      expect(candStillUseful676(a('', '')), isTrue);
      final n = DateTime.now();
      String iso(int min) => n.add(Duration(minutes: min)).toUtc().toIso8601String();
      expect(candStillUseful676(a(iso(-90), iso(-30), dayOnly: false)), isFalse);
      expect(candStillUseful676(a(iso(-30), iso(30), dayOnly: false)), isTrue);
    });
    test('« À faire » : la demande finie s\'efface, celle à venir reste', () {
      final past = a(j(-4), j(-1));
      final next = ApplicationModel.fromJson(_app('c2', 'Tom', j(3), j(5), postId: 'p3'));
      Todo661? p(List<ApplicationModel> l) => pickTodo661(isOwner: true, bookings: const <BookingModel>[], applications: l);
      expect(p(<ApplicationModel>[past]), isNull);
      expect(p(<ApplicationModel>[past, next])?.target?.postId, 'p3');
    });
    testWidgets('accueil : plus de carte « candidats », « De quoi as-tu besoin ? » à la place', (t) async {
      await _open(t, scene: h.Scene662('b', apps: _three(j(-4), j(-1))));
      expect(find.byType(TodoCard661), findsNothing);
      expect(find.text('home662_need_title'.tr), findsOneWidget);
    });
  });

  group('8 · photo ou nom = fiche', () {
    testWidgets('en-tête : photo et nom touchables ; sans personne connue, inerte', (t) async {
      int n = 0;
      Widget head(VoidCallback? f) => lotdApp(Scaffold(
          body: ActionSheetHeader(name: 'Paul', tone: Colors.green, statusLabel: 'x', statusIcon: Icons.check, onTap: f)));
      await t.pumpWidget(head(() => n++));
      await t.pump();
      await t.tap(find.text('Paul'));
      await t.tap(find.byType(CircleAvatar));
      expect(n, 2);
      await t.pumpWidget(head(null));
      await t.pump();
      expect(_k('sheet676_profile'), findsNothing);
    });

    Future<void> social(WidgetTester t, {String role = '', bool family = false}) async {
      await _open(t);
      final fc = Get.find<FriendController>();
      if (family) {
        fc.incomingFamilyInvitations.assignAll(<Map<String, dynamic>>[
          <String, dynamic>{'invitationId': 'i1', 'familyOwnerId': 'x9', 'familyOwnerName': 'Nora Lambert', 'familyOwnerRole': role},
        ]);
      } else {
        fc.incomingRequests.assignAll(<Friendship>[
          Friendship.fromJson(<String, dynamic>{
            'id': 'f1', 'status': 'pending', 'initiatedByMe': false,
            'other': <String, dynamic>{'id': 'x9', 'model': role.capitalizeFirst, 'name': 'Nora Lambert', 'avatar': '', 'city': 'Paris'},
          }),
        ]);
      }
      await lotdSettle(t, frames: 6);
      await t.tap(find.text((family ? 'family_invitation_received_title' : 'friend_request_banner_title').tr).first);
      await lotdSettle(t, frames: 4);
    }

    const Map<String, Type> page = <String, Type>{
      'owner': OwnerProfileViewScreen,
      'sitter': ServiceProviderDetailScreen,
      'walker': WalkerDetailScreen,
    };
    for (final r in page.keys) {
      for (final family in <bool>[false, true]) {
        testWidgets('${family ? 'invitation Famille' : 'demande d\'ami'} de $r : le nom ouvre SA fiche, rien n\'est accepté', (t) async {
          await social(t, role: r, family: family);
          expect(find.text('pawfollow_accept'.tr), findsOneWidget);
          lotdRequests.clear();
          await t.tap(find.descendant(of: _k('sheet676_profile'), matching: find.text('Nora Lambert')));
          await lotdSettle(t, frames: 5);
          expect(find.byType(page[r]!), findsOneWidget, reason: '${t.takeException()} ${Get.currentRoute}');
          expect(lotdRequests.where((q) => q.method == 'POST' && q.path.contains('accept')), isEmpty);
          while (t.takeException() != null) {}
        });
      }
    }

    test('les 6 en-têtes de la bande sont branchés', () {
      final src = File('lib/widgets/home_quick_action_bar.dart').readAsStringSync();
      final heads = RegExp(r'ActionSheetHeader\([\s\S]*?statusIcon').allMatches(src).toList();
      expect(heads.length, 6);
      for (final m in heads) {
        expect(m.group(0), contains('onTap: _'), reason: m.group(0));
      }
    });

    for (final role in <String>['owner', 'sitter', 'walker']) {
      testWidgets('feuille d\'une réservation, $role : la photo ouvre la fiche de l\'autre', (t) async {
        if (role != 'owner') await t.runAsync(() => lotdSetUp(role: role));
        h.serveScene662(h.Scene662('8', bookings: <Map<String, dynamic>>[
          if (role == 'owner')
            <String, dynamic>{
              ..._booking(start: DateTime.now().subtract(const Duration(minutes: 75))),
              'confirmationStatus': 'awaiting_confirmation',
              'serviceStartedAt': DateTime.now().subtract(const Duration(minutes: 75)).toUtc().toIso8601String(),
              'serviceEndedAt': DateTime.now().subtract(const Duration(minutes: 3)).toUtc().toIso8601String(),
            }
          else
            <String, dynamic>{
              ..._booking(pay: 'pending', code: null, start: aVenir676i(jours: 3)),
              'status': 'pending',
              'providerRole': role,
            },
        ]));
        lotdPhone(t);
        await t.pumpWidget(lotdApp(Scaffold(body: SingleChildScrollView(child: HomeQuickActionBar(role: role)))));
        await lotdSettle(t, frames: 8);
        final Finder banner = find.byType(ActionBanner);
        expect(banner, findsWidgets);
        await t.tap(banner.first);
        await lotdSettle(t, frames: 4);
        expect(_k('sheet676_profile'), findsOneWidget);
        await t.tap(find.descendant(of: _k('sheet676_profile'), matching: find.byType(CircleAvatar)));
        await lotdSettle(t, frames: 5);
        expect(find.byType(role == 'owner' ? WalkerDetailScreen : OwnerProfileViewScreen), findsOneWidget);
        while (t.takeException() != null) {}
      });
    }
  });

  group('14 · « Ta demande est en ligne »', () {
    final now = DateTime.now();
    SiteLiveRead676 read(List<Map<String, dynamic>> l, {Set<String> seen = const <String>{}}) =>
        readSiteLive676(_mine(l), seen: seen, now: now);
    final DateTime justNow = now.subtract(const Duration(minutes: 1));

    test('règle : seulement une demande du site, fraîche, ouverte, libre, jamais vue', () {
      expect(read(<Map<String, dynamic>>[_post(activated: justNow)]).live?.postId, 'site1');
      expect(read(<Map<String, dynamic>>[_post(activated: justNow)], seen: <String>{'site1'}).live, isNull);
      for (final p in <Map<String, dynamic>>[
        _post(), // faite dans l'app
        _post(activated: now.subtract(const Duration(hours: 30))),
        _post(activated: justNow, status: 'closed'),
        _post(activated: justNow, hidden: true),
        _post(activated: justNow, reserved: true),
      ]) {
        final r = read(<Map<String, dynamic>>[p]);
        expect(r.live, isNull, reason: '$p');
        expect(r.checked, contains('site1'), reason: 'plus jamais relue');
      }
      expect(read(<Map<String, dynamic>>[_post(pending: true)]).waiting, isTrue);
    });

    for (final dark in <bool>[false, true]) {
      testWidgets('à l\'arrivée : dit une fois, mêmes mots, pas deux cartes ; ${dark ? 'sombre' : 'clair'}', (t) async {
        final mine = _mine(<Map<String, dynamic>>[_post(activated: DateTime.now())]);
        final k = await _open(t, mine: mine, bottom: 34, top: 47, dark: dark);
        expect(t.takeException(), isNull);
        expect(_k('site_live676'), findsOneWidget);
        expect(find.text('Ta demande est en ligne'), findsOneWidget, reason: 'une seule carte le dit');
        expect(find.text('12 gardiens prévenus près de chez toi.'), findsOneWidget);
        await _shot(t, k, '14_demande_en_ligne_${dark ? 'sombre' : 'clair'}');
        if (dark) return;
        // Deuxième ouverture : plus d'annonce, la carte ordinaire revient.
        await t.pumpWidget(const SizedBox());
        await _open(t, mine: mine);
        expect(_k('site_live676'), findsNothing);
        expect(_k('home661_card_open', ), findsOneWidget);
      });
    }

    testWidgets('fermer la croix ; « Voir ma demande » ouvre mes demandes', (t) async {
      final mine = _mine(<Map<String, dynamic>>[_post(activated: DateTime.now())]);
      await _open(t, mine: mine);
      expect(t.getSize(_k('site_live676_close')).height, greaterThanOrEqualTo(44));
      await t.tap(_k('site_live676_open'));
      await lotdSettle(t, frames: 4);
      expect(find.byType(MyPostsScreen), findsOneWidget);
      while (t.takeException() != null) {}
    });

    testWidgets('elle attend encore : relue, puis annoncée', (t) async {
      int n = 0;
      h.serveScene662(const h.Scene662('x'));
      final old = fetchMyPosts655;
      addTearDown(() => fetchMyPosts655 = old);
      fetchMyPosts655 = () async {
        n++;
        return _mine(<Map<String, dynamic>>[
          if (n <= 2) _post(pending: true) else _post(activated: DateTime.now()),
        ]);
      };
      await _open(t);
      expect(_k('site_live676'), findsOneWidget);
    });

    testWidgets('jamais par-dessus un paiement à faire, et pas perdue pour autant', (t) async {
      final mine = _mine(<Map<String, dynamic>>[_post(activated: DateTime.now())]);
      await _open(t, mine: mine, scene: h.Scene662('p', bookings: <Map<String, dynamic>>[
        _booking(pay: 'pending', code: null, start: aVenir676i(jours: 3)),
      ]));
      expect(_k('todo661_button'), findsOneWidget);
      expect(_k('site_live676'), findsNothing);
      expect(SiteLiveStore676.seen(), isEmpty);
    });

    test('demande faite dans l\'app : relue UNE fois, puis plus jamais', () async {
      int n = 0;
      final old = fetchMyPosts655;
      addTearDown(() => fetchMyPosts655 = old);
      fetchMyPosts655 = () async {
        n++;
        return _mine(<Map<String, dynamic>>[_post()]);
      };
      await loadOwnerReach655();
      expect(n, 1);
      await SiteLiveStore676.check();
      expect(n, 2);
      expect(SiteLiveStore676.live.value, isNull);
      await SiteLiveStore676.check();
      await SiteLiveStore676.check();
      expect(n, 2, reason: 'mémoire : aucune lecture de plus');
    });
    testWidgets('demande faite dans l\'app : jamais de carte', (t) async {
      await _open(t, mine: _mine(<Map<String, dynamic>>[_post()]));
      expect(_k('site_live676'), findsNothing);
    });

    for (final lang in kLangs) {
      testWidgets('320 px, texte ×1,5, $lang : rien ne déborde, rien de coupé', (t) async {
        await _open(t, width: 320, height: 640, scale: 1.5, lang: lang,
            mine: _mine(<Map<String, dynamic>>[_post(activated: DateTime.now())]));
        expect(t.takeException(), isNull);
        expect(_k('site_live676'), findsOneWidget);
        for (final e in find.descendant(of: _k('site_live676'), matching: find.byType(RichText)).evaluate()) {
          final p = e.renderObject! as RenderParagraph;
          expect(p.didExceedMaxLines, isFalse, reason: p.text.toPlainText());
        }
      });
    }
  });

  group('maquette du 21/12', () {
    test('grand en-tête sur un téléphone normal, petit ailleurs', () {
      bool c(double w, double hh, double s) => ownerHeroCompact676(size: Size(w, hh), textScale: s);
      expect(c(375, 812, 1), isFalse);
      expect(c(360, 800, 1), isFalse);
      expect(c(375, 667, 1), isTrue);
      expect(c(320, 812, 1), isTrue);
      expect(c(375, 812, 1.5), isTrue);
    });

    for (final lang in kLangs) {
      for (final w in <double>[320, 375]) {
        for (final s in <double>[1, 1.5]) {
          testWidgets('en-tête $lang, $w px, ×$s : portrait, profil, boutique, cloche, rien ne déborde', (t) async {
            await _open(t, width: w, scale: s, lang: lang);
            expect(t.takeException(), isNull);
            for (final k in <String>['home_hero_role_switch661', 'home_hero_rocket', 'home_hero_bell']) {
              expect(_k(k).hitTestable(), findsOneWidget, reason: k);
              expect(t.getSize(_k(k)).height, greaterThanOrEqualTo(44), reason: k);
            }
            expect(find.textContaining('Camille'), findsWidgets);
          });
        }
      }
    }

    testWidgets('rien en cours : « De quoi as-tu besoin ? »', (t) async {
      await _open(t);
      expect(find.text('De quoi as-tu besoin ?'), findsOneWidget);
    });
    testWidgets('une demande en ligne : « Une autre demande ? »', (t) async {
      await _open(t, scene: const h.Scene662('x', openRequest: true));
      expect(find.text('Une autre demande ?'), findsOneWidget);
      expect(_k('home662_need_sitting'), findsOneWidget);
      expect(_k('home662_need_walking'), findsOneWidget);
    });

    for (final dark in <bool>[false, true]) {
      testWidgets('rendez-vous du jour : « Payé », « Rex avec Paul », le bouton, « Montrer mon code » (${dark ? 'sombre' : 'clair'})', (t) async {
        final k = await _open(t, bottom: 34, top: 47, dark: dark, scene: h.Scene662('c', bookings: <Map<String, dynamic>>[_booking()]));
        expect(t.takeException(), isNull);
        expect(find.text('Rex avec Paul'), findsOneWidget);
        expect(find.text('Payé'), findsOneWidget);
        expect(_k('send672_button'), findsOneWidget);
        expect(_k('todo676_show_code'), findsOneWidget);
        expect(find.text('Confie Rex, puis envoie ton code à Paul'), findsOneWidget);
        await _shot(t, k, 'maquette_code_${dark ? 'sombre' : 'clair'}');
      });
      testWidgets('images ${dark ? 'sombre' : 'clair'}', (t) async {
        final k = await _open(t, bottom: 34, top: 47, dark: dark);
        await _shot(t, k, 'maquette_calme_${dark ? 'sombre' : 'clair'}');
        await t.pumpWidget(const SizedBox());
        final k2 = await _open(t, bottom: 34, top: 47, dark: dark, scene: h.Scene662('c',
            apps: _three(jour676i(aVenir676i(jours: 3)), jour676i(aVenir676i(jours: 6))), openRequest: true));
        await _shot(t, k2, 'maquette_candidats_${dark ? 'sombre' : 'clair'}');
        expect(t.takeException(), isNull);
      });
    }

    for (final lang in kLangs) {
      testWidgets('carte du rendez-vous, $lang, 320 px ×1 et 375 px ×1,5 : rien ne déborde', (t) async {
        for (final (double w, double s) in <(double, double)>[(320, 1), (375, 1.5)]) {
          await _open(t, width: w, scale: s, lang: lang, scene: h.Scene662('c', bookings: <Map<String, dynamic>>[_booking()]));
          expect(t.takeException(), isNull, reason: '$w $s');
          expect(_k('send672_button'), findsOneWidget);
          await t.pumpWidget(const SizedBox());
        }
      });
    }
  });
}
