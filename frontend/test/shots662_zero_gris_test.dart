// 662 (PAM) — captures « zéro gris » des écrans plus anciens, à 360 dp, avec
// le VRAI thème de l'app (AppTheme662) et les polices embarquées.
//   SHOTS662=~/hopetsit-social/captures_661/retour_daniel \
//     flutter test test/shots662_zero_gris_test.dart
// Sans SHOTS662 : construit seulement chaque écran (aucune exception).
// Données fictives (Camille Durand, Rex, Zone test) ; aucun réseau.
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:http/http.dart' as http;
import 'package:intl/date_symbol_data_local.dart';

import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/app_theme662.dart';
import 'package:hopetsit/views/auth/login_screen.dart';
import 'package:hopetsit/views/auth/signup_wizard_screen.dart';
import 'package:hopetsit/views/boost/coin_shop_screen.dart';
import 'package:hopetsit/views/map/widgets/pawmap_focus_card.dart';
import 'package:hopetsit/views/pet_owner/chat/individual_chat_screen.dart';
import 'package:hopetsit/views/pet_sitter/profile/availability_calendar_screen.dart';
import 'package:hopetsit/views/pet_sitter/widgets/short_post_card655.dart';
import 'package:hopetsit/views/profile/profile_screen.dart';
import 'package:hopetsit/views/wallet/wallet_screen.dart';
import 'package:hopetsit/widgets/paw_pattern_background.dart';
import 'package:hopetsit/widgets/ui661.dart';

import 'home640_harness.dart';
import 'lotd_harness.dart';

String get _shots => Platform.environment['SHOTS662'] ?? '';

Future<void> _fonts() async {
  GoogleFonts.config.allowRuntimeFetching = false;
  await home640LoadIconFont();
  const weights = <String, String>{
    'Regular': 'regular',
    'Medium': '500',
    'SemiBold': '600',
    'Bold': '700',
    'ExtraBold': '800',
    'Black': '900',
  };
  for (final fam in <String>['Inter', 'Poppins']) {
    for (final face in weights.keys) {
      final f = File('assets/fonts/$fam-$face.ttf');
      if (!f.existsSync()) continue;
      final bytes = f.readAsBytesSync();
      for (final n in <String>['${fam}_${weights[face]}', fam]) {
        await (FontLoader(
          n,
        )..addFont(Future<ByteData>.value(ByteData.view(bytes.buffer)))).load();
      }
    }
  }
}

/// L'app de test avec le thème RÉEL (clair ou sombre) de l'app.
Widget _app(Widget home, {bool dark = false}) {
  Get.addTranslations(AppTranslations().keys);
  Get.locale = const Locale('fr', 'FR');
  Get.fallbackLocale = const Locale('en', 'US');
  return ScreenUtilInit(
    designSize: const Size(393, 852),
    builder: (_, __) => GetMaterialApp(
      debugShowCheckedModeBanner: false,
      translations: AppTranslations(),
      locale: const Locale('fr', 'FR'),
      fallbackLocale: const Locale('en', 'US'),
      theme: AppTheme662.light(),
      darkTheme: AppTheme662.dark(),
      themeMode: dark ? ThemeMode.dark : ThemeMode.light,
      home: home,
    ),
  );
}

final GlobalKey _shotKey = GlobalKey();

Future<void> _pump(
  WidgetTester t,
  Widget home, {
  bool dark = false,
  int frames = 10,
}) async {
  lotdPhone(t, width: 360, height: 780);
  await t.pumpWidget(
    RepaintBoundary(
      key: _shotKey,
      child: _app(home, dark: dark),
    ),
  );
  await lotdSettle(t, frames: frames);
}

Future<void> _save(WidgetTester t, String name) async {
  expect(t.takeException(), isNull);
  if (_shots.isEmpty) return;
  final RenderRepaintBoundary b =
      t.renderObject(find.byKey(_shotKey)) as RenderRepaintBoundary;
  debugDisableShadows = false;
  b.markNeedsPaint();
  await t.pump();
  try {
    await t.runAsync(() async {
      final ui.Image img = await b.toImage(pixelRatio: 2);
      final data = await img.toByteData(format: ui.ImageByteFormat.png);
      Directory(_shots).createSync(recursive: true);
      File('$_shots/$name.png').writeAsBytesSync(data!.buffer.asUint8List());
    });
  } finally {
    debugDisableShadows = true;
    b.markNeedsPaint();
    await t.pump();
  }
}

Map<String, dynamic> _walletServer(http.Request req) {
  final p = req.url.path;
  if (p.endsWith('/wallet')) {
    return <String, dynamic>{
      'balance': 124.5,
      'currency': 'EUR',
      'pendingWithdrawals': 0,
      'pendingAmount': 0,
      'pendingEscrowTotal': 36,
      'minWithdrawal': 5,
      'billingMandateAcceptedAt': '2026-11-02T10:00:00.000Z',
      'billingMandateVersion': '2.4',
      'billingMandateCurrentVersion': '2.4',
    };
  }
  if (p.contains('/wallet/transactions')) {
    return <String, dynamic>{
      'transactions': <dynamic>[
        <String, dynamic>{
          'type': 'credit_booking',
          'amount': 38.4,
          'currency': 'EUR',
          'createdAt': '2026-12-08T17:20:00.000Z',
          'description': 'Promenade de Rex',
        },
        <String, dynamic>{
          'type': 'credit_booking',
          'amount': 86.1,
          'currency': 'EUR',
          'createdAt': '2026-12-02T12:00:00.000Z',
          'description': 'Promenade de Rex',
        },
      ],
    };
  }
  if (p.contains('iban'))
    return <String, dynamic>{'ibanNumberMasked': 'FR76 •••• 4021'};
  return <String, dynamic>{};
}

Map<String, dynamic> _emptyServer(http.Request req) => <String, dynamic>{
  'posts': <dynamic>[],
  'bookings': <dynamic>[],
  'sitters': <dynamic>[],
  'walkers': <dynamic>[],
  'blocks': <dynamic>[],
  'notifications': <dynamic>[],
  'conversations': <dynamic>[],
  'count': 0,
  'pets': <dynamic>[],
};

void main() {
  setUpAll(() async {
    await initializeDateFormatting('fr');
    await _fonts();
  });
  tearDown(() async {
    AppColors.activeRoleOverride = null;
    await Get.deleteAll(force: true);
    Get.reset();
  });

  // `lotdSetUp` dans `setUp` : dans testWidgets, `GetStorage.init`
  // attendrait un minuteur jamais déclenché.
  void roleGroup(String role, void Function() body) {
    group(role, () {
      setUp(() async {
        await lotdSetUp(role: role);
        TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
            .setMockMethodCallHandler(
              SystemChannels.platform,
              (MethodCall c) async => null,
            );
      });
      body();
    });
  }

  roleGroup('walker', () {
    for (final dark in <bool>[false, true]) {
      testWidgets(
        '30/39 — Mon wallet (promeneur, ${dark ? 'sombre' : 'clair'})',
        (t) async {
          lotdResponder = _walletServer;
          await _pump(t, const WalletScreen(), dark: dark);
          await _save(t, dark ? '39_wallet_sombre' : '30_wallet');
        },
      );
    }

    testWidgets('31 — feuille « Retirer » (virement bancaire seul)', (t) async {
      lotdResponder = _walletServer;
      await _pump(t, const WalletScreen());
      final btn = find.text('wallet_withdraw_button'.tr);
      expect(btn, findsWidgets);
      await t.tap(btn.first);
      await lotdSettle(t, frames: 8);
      await _save(t, '31_retrait');
    });

    for (final dark in <bool>[false, true]) {
      testWidgets(
        '40/41 — carte d\'une demande (promeneur, ${dark ? 'sombre' : 'clair'})',
        (t) async {
          lotdResponder = _emptyServer;
          final accent = AppColors.roleAccent('walker');
          await _pump(
            t,
            Builder(
              builder: (context) {
                // Comme l'écran réel : le fond du kit fixe la couleur du profil.
                U661.bg(context, accent: accent);
                return Scaffold(
                  backgroundColor: AppColors.scaffold(context),
                  body: PawPatternBackground(
                    color: accent,
                    child: SafeArea(
                      child: ListView(
                        padding: const EdgeInsets.fromLTRB(16, 24, 16, 24),
                        children: <Widget>[
                          ShortPostCard655(
                            postId: 'p1',
                            accent: accent,
                            title: 'Promenade · Rex',
                            dates: '17 déc.',
                            time: 'de 10 h à 11 h',
                            duration: '1 h',
                            km: 1,
                            kmExact: 0.5,
                            city: 'Zone test',
                            gain: '',
                            hint:
                                'Ajoute ton prix de balade pour voir ton gain.',
                            sent: false,
                            reserved: false,
                            boosted: false,
                            onOpen: () {},
                          ),
                          ShortPostCard655(
                            postId: 'p2',
                            accent: accent,
                            title: 'Promenade · Mila',
                            dates: '19 déc.',
                            time: 'de 14 h à 15 h',
                            duration: '1 h',
                            km: 2,
                            kmExact: 1.8,
                            city: 'Zone test',
                            gain: '19,20 €',
                            hint: '',
                            sent: true,
                            reserved: false,
                            boosted: false,
                            onOpen: () {},
                          ),
                        ],
                      ),
                    ),
                  ),
                );
              },
            ),
            dark: dark,
          );
          await _save(t, dark ? '41_carte_demande_sombre' : '40_carte_demande');
        },
      );
    }
  });

  roleGroup('owner', () {
    testWidgets('32 — connexion', (t) async {
      lotdResponder = _emptyServer;
      await _pump(t, const LoginScreen());
      await _save(t, '32_connexion');
    });

    testWidgets('33 — inscription (propriétaire)', (t) async {
      lotdResponder = _emptyServer;
      await _pump(t, const SignupWizardScreen(userType: 'pet_owner'));
      await _save(t, '33_inscription');
    });

    testWidgets('34 — profil propriétaire', (t) async {
      lotdResponder = _emptyServer;
      await _pump(t, const ProfileScreen());
      await _save(t, '34_profil_proprietaire');
    });

    testWidgets('35 — conversation', (t) async {
      // Enregistreur vocal (plugin natif absent en test).
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(const MethodChannel('com.llfbandit.record/messages'),
              (MethodCall c) async => null);
      lotdResponder = (req) {
        final p = req.url.path;
        if (p.contains('/messages')) {
          return <String, dynamic>{
            'messages': <dynamic>[
              <String, dynamic>{
                '_id': 'm1',
                'id': 'm1',
                'body': 'Bonjour Camille, je peux promener Rex jeudi à 10 h.',
                'senderId': 's-1',
                'sender': <String, dynamic>{'_id': 's-1', 'name': 'Inès Petit'},
                'createdAt': '2026-12-10T09:02:00.000Z',
              },
              <String, dynamic>{
                '_id': 'm2',
                'id': 'm2',
                'body': 'Parfait, merci ! Il adore le parc.',
                'senderId': 'u-test',
                'sender': <String, dynamic>{
                  '_id': 'u-test',
                  'name': 'Camille Durand',
                },
                'createdAt': '2026-12-10T09:05:00.000Z',
              },
              <String, dynamic>{
                '_id': 'm3',
                'id': 'm3',
                'body': 'Super, à jeudi !',
                'senderId': 's-1',
                'sender': <String, dynamic>{'_id': 's-1', 'name': 'Inès Petit'},
                'createdAt': '2026-12-10T09:06:00.000Z',
              },
            ],
          };
        }
        return _emptyServer(req);
      };
      await _pump(
        t,
        const IndividualChatScreen(
          conversationId: 'conv-662',
          contactName: 'Inès Petit',
          contactImage: '',
        ),
      );
      await _save(t, '35_chat');
    });

    testWidgets('37 — boutique', (t) async {
      lotdResponder = _emptyServer;
      await _pump(t, const CoinShopScreen());
      await _save(t, '37_boutique');
    });

    testWidgets('38 — fiche d\'un membre sur la PawMap (sans carte Google)', (
      t,
    ) async {
      lotdResponder = _emptyServer;
      final accent = AppColors.roleAccent('owner');
      await _pump(
        t,
        Scaffold(
          body: PawPatternBackground(
            color: accent,
            child: Align(
              alignment: Alignment.bottomCenter,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(12, 0, 12, 40),
                child: PawFocusCard(
                  info: PawFocusInfo(
                    key: 's-1',
                    name: 'Inès Petit',
                    role: 'walker',
                    roles: const <String>['walker', 'sitter'],
                    info: 'Promeneuse · à moins de 1 km',
                    verified: true,
                    friend: true,
                    onOpen: () {},
                  ),
                  onClose: () {},
                ),
              ),
            ),
          ),
        ),
      );
      await _save(t, '38_fiche_pawmap');
    });
  });

  roleGroup('sitter', () {
    testWidgets('36 — calendrier des disponibilités (gardien)', (t) async {
      lotdResponder = _emptyServer;
      await _pump(t, const AvailabilityCalendarScreen());
      await _save(t, '36_calendrier_dispos');
    });
  });
}
