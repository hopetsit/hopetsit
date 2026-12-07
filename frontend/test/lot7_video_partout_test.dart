// 655 (lot 7, BOB après Daniel) — une personne qui a une présentation vidéo se
// reconnaît au MÊME petit bouton lecture sur sa photo, partout : fiche d'une
// épingle de la PawMap (sans quitter la carte) et listes « Pet-sitters » /
// « Promeneurs » de l'accueil. Rien sur l'épingle, rien sans vidéo.
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/models/sitter_model.dart';
import 'package:hopetsit/utils/video655.dart';
import 'package:hopetsit/views/map/pawmap_rates.dart';
import 'package:hopetsit/views/map/widgets/pawmap_sheets.dart';
import 'package:hopetsit/views/pet_owner/home/widgets/sitter_card.dart';

Widget _app(Widget child) => ScreenUtilInit(
      designSize: const Size(393, 852),
      builder: (_, __) => GetMaterialApp(
        translations: AppTranslations(),
        locale: const Locale('fr'),
        fallbackLocale: const Locale('en'),
        home: Scaffold(body: SingleChildScrollView(child: child)),
      ),
    );

const PresentationVideo655 _v = PresentationVideo655(
    url: 'https://x.test/v.mp4', thumbUrl: '', durationSec: 13, status: 'ready');

PawMapMemberSheet _sheet({PresentationVideo655? video, VoidCallback? onPlay, String role = 'sitter'}) =>
    PawMapMemberSheet(
      member: PawMapMemberData(id: 's1', role: role, name: 'Inès P.', online: true, priceFrom: 36, currency: 'EUR'),
      viewerRole: 'owner',
      viewerLoggedIn: true,
      friendState: PawFriendState.idle,
      priceLabel: '36 €',
      video: video,
      onPlayVideo: onPlay,
      onBook: () {},
      onProfile: () {},
      onMessage: () {},
      onFriend: () {},
      onDirections: null,
      onPropose: () {},
      onSignup: () {},
    );

void main() {
  setUpAll(() => GoogleFonts.config.allowRuntimeFetching = false);
  tearDown(() {
    Get.reset();
    Video655Flags.reset();
  });

  testWidgets('PawMap : fiche d\'un gardien avec vidéo → bouton lecture sur la photo, l\'appui lance la lecture', (t) async {
    var played = 0;
    await t.pumpWidget(_app(_sheet(video: _v, onPlay: () => played++)));
    await t.pump(const Duration(milliseconds: 80));
    final play = find.descendant(
        of: find.byKey(const ValueKey<String>('member_video655')),
        matching: find.byKey(const ValueKey<String>('video655_avatar_play')));
    expect(play, findsOneWidget);
    await t.tap(play);
    await t.pump();
    expect(played, 1);
  });

  testWidgets('PawMap : sans vidéo, ou propriétaire (pas un prestataire) → rien', (t) async {
    await t.pumpWidget(_app(_sheet()));
    await t.pump(const Duration(milliseconds: 80));
    expect(find.byKey(const ValueKey<String>('video655_avatar_play')), findsNothing);
    await t.pumpWidget(_app(_sheet(video: _v, onPlay: () {}, role: 'owner')));
    await t.pump(const Duration(milliseconds: 80));
    expect(find.byKey(const ValueKey<String>('video655_avatar_play')), findsNothing);
  });

  test('la vidéo lue avec les tarifs survit au taux du propriétaire ; repère de mesure', () {
    const r = PawProviderRates(currency: 'EUR', role: 'sitter', daily: 30, video: _v);
    expect(r.withOwnerFee(0.2).video, same(_v));
    expect(kEvPawMapVideoPlayed655, 'app_pawmap_video_lue');
  });

  testWidgets('accueil propriétaire : carte « Pet-sitters » avec vidéo → même bouton lecture', (t) async {
    final s = SitterModel.fromJson(<String, dynamic>{
      'id': 's1', 'name': 'Inès P.', 'dailyRate': 36, 'currency': 'EUR',
      'presentationVideo655': <String, dynamic>{'url': 'https://x.test/v.mp4', 'thumbUrl': '', 'durationSec': 13, 'status': 'ready'},
    });
    expect(s.presentationVideo655, isNotNull);
    await t.pumpWidget(_app(SitterCard(sitter: s, onTap: () {}, onSendRequest: () {})));
    await t.pump(const Duration(milliseconds: 80));
    expect(find.byKey(const ValueKey<String>('video655_avatar_play')), findsOneWidget);
    final none = SitterModel.fromJson(<String, dynamic>{'id': 's2', 'name': 'Tom B.', 'dailyRate': 25});
    await t.pumpWidget(_app(SitterCard(sitter: none, onTap: () {}, onSendRequest: () {})));
    await t.pump(const Duration(milliseconds: 80));
    expect(find.byKey(const ValueKey<String>('video655_avatar_play')), findsNothing);
  });
}
