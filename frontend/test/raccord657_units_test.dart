// 657 — raccord 5, partie COMPTE + hors carte : `Units657.accountCountry` vient
// du champ `country` (ISO-2) du profil — jamais de l'indicatif « +1 » ni de la
// devise —, renseigné à la connexion / au chargement du profil / au démarrage,
// vidé à la déconnexion ; les bandeaux (CustomSnackbar) affichent leurs
// distances en miles pour l'app en anglais aux États-Unis.
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/models/profile_model.dart';
import 'package:hopetsit/utils/km655.dart';
import 'package:hopetsit/utils/units657.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';

class _Obj657 {
  _Obj657(this.country);
  final String country;
}

void main() {
  tearDown(() {
    Units657.imperialForTests = null;
    Units657.accountCountry = null;
    CustomSnackbar.debugResetBannerDedupe();
  });

  group('pays du compte (countryOf)', () {
    test('champ `country` ISO-2, en majuscules', () {
      expect(Units657.countryOf(<String, dynamic>{'country': 'us'}), 'US');
      expect(Units657.countryOf(<String, dynamic>{'country': ' FR '}), 'FR');
      expect(Units657.countryOf('us'), 'US');
      expect(Units657.countryOf(_Obj657('US')), 'US');
      expect(Units657.countryOf(ProfileModel.fromJson(<String, dynamic>{'country': 'us'})), 'US');
    });

    test('jamais déduit de l\'indicatif ni de la devise', () {
      expect(Units657.countryOf(<String, dynamic>{'countryCode': '+1', 'currency': 'USD'}), isNull);
      expect(Units657.countryOf(<String, dynamic>{'country': '', 'countryCode': '+1'}), isNull);
      expect(Units657.countryOf(<String, dynamic>{'country': '+1'}), isNull);
      expect(Units657.countryOf(<String, dynamic>{'country': 'United States'}), isNull);
      expect(Units657.countryOf(<String, dynamic>{'country': 'USA'}), isNull);
      expect(Units657.countryOf(null), isNull);
      expect(Units657.countryOf(42), isNull, reason: 'objet sans champ country');
    });

    test('réponse serveur enveloppée (`user` / `profile`)', () {
      expect(Units657.countryOf(<String, dynamic>{'user': <String, dynamic>{'country': 'us'}}), 'US');
      expect(Units657.countryOf(<String, dynamic>{'profile': <String, dynamic>{'country': 'FR'}}), 'FR');
      // Le champ du premier niveau passe avant.
      expect(Units657.countryOf(<String, dynamic>{'country': 'GB', 'user': <String, dynamic>{'country': 'US'}}), 'GB');
    });
  });

  group('syncAccount / clearAccount', () {
    test('connexion : le pays du compte est retenu ; réponse partielle : rien ne change', () {
      expect(Units657.syncAccount(<String, dynamic>{'country': 'US', 'countryCode': '+1'}), 'US');
      expect(Units657.accountCountry, 'US');
      // Profil rechargé sans pays (réponse partielle) : on garde US.
      expect(Units657.syncAccount(<String, dynamic>{'name': 'Camille'}), 'US');
      expect(Units657.accountCountry, 'US');
      // Le compte change de pays : on suit.
      Units657.syncAccount(<String, dynamic>{'country': 'FR'});
      expect(Units657.accountCountry, 'FR');
    });

    test('déconnexion : vidé → la région du téléphone refait foi', () {
      Units657.syncAccount(<String, dynamic>{'country': 'US'});
      Units657.clearAccount();
      expect(Units657.accountCountry, isNull);
    });

    test('anglais : compte US → miles ; compte GB sur un téléphone US → km', () {
      Get.locale = const Locale('en', 'US');
      Units657.syncAccount(<String, dynamic>{'country': 'US'});
      expect(Units657.imperial, isTrue);
      expect(approxKm655(2), '~1.2 mi');
      Units657.syncAccount(<String, dynamic>{'country': 'GB'});
      expect(Units657.imperial, isFalse);
      expect(approxKm655(2), '~2 km');
      // Un indicatif +1 ne fait PAS un compte américain.
      Units657.clearAccount();
      Units657.syncAccount(<String, dynamic>{'country': 'GB', 'countryCode': '+1', 'currency': 'USD'});
      expect(Units657.imperial, isFalse);
      Get.locale = const Locale('fr', 'FR');
      Units657.syncAccount(<String, dynamic>{'country': 'US'});
      expect(Units657.imperial, isFalse, reason: 'français : toujours des km');
    });
  });

  group('bandeaux hors carte (CustomSnackbar)', () {
    Future<void> app(WidgetTester t) async {
      await t.pumpWidget(ScreenUtilInit(
        designSize: const Size(393, 852),
        builder: (_, __) => const GetMaterialApp(home: Scaffold(body: SizedBox())),
      ));
      await t.pump();
    }

    Future<void> close(WidgetTester t) async {
      await t.pump(const Duration(seconds: 6));
      await t.pump(const Duration(milliseconds: 600));
    }

    testWidgets('anglais + US : « 100 km » du message s\'affiche en miles', (t) async {
      await app(t);
      Units657.imperialForTests = true;
      CustomSnackbar.showWarning(title: 'Zz657 title', message: 'Zz657 within 100 km.');
      await t.pump();
      await t.pump(const Duration(milliseconds: 400));
      expect(find.text('Zz657 within 62 mi.'), findsOneWidget);
      expect(find.textContaining('100 km'), findsNothing);
      await close(t);
    });

    testWidgets('ailleurs : le message est inchangé', (t) async {
      await app(t);
      Units657.imperialForTests = false;
      CustomSnackbar.showError(title: 'Zz657 title', message: 'Zz657 within 100 km.');
      await t.pump();
      await t.pump(const Duration(milliseconds: 400));
      expect(find.text('Zz657 within 100 km.'), findsOneWidget);
      await close(t);
    });
  });
}
