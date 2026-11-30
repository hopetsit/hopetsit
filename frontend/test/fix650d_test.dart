// 650d (PAM, 30/11/2026) — les 4 points relevés par ZOE hors de son correctif.
//
//   a · l'écran ouvert par la carte « Crée ton mot de passe » dit « Crée »,
//       pas « Changer » (compte sans mot de passe) ;
//   b · « Pas de mot de passe ? » : plus de « créé depuis le site » (faux
//       quand le compte vient de l'app) ;
//   c · feuille téléphone + adresse : plus aucun texte coupé (9 langues,
//       320 px), l'erreur du téléphone sur toute la largeur.
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';

import 'package:hopetsit/controllers/change_password_controller.dart';
import 'package:hopetsit/localization/v565/fix650d_i18n.dart';
import 'package:hopetsit/localization/v565/ownerlink636_i18n.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/views/guest/password_card650.dart';
import 'package:hopetsit/views/profile/change_password_screen.dart';
import 'package:hopetsit/views/profile/widgets/contact_info_gate.dart';

import 'lotd_harness.dart';

const _langs = <String>['en', 'fr', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
const _email = 'lea.martin@example.test';

void _noCutText(WidgetTester tester, String why) {
  for (final p in tester.renderObjectList<RenderParagraph>(find.byType(RichText))) {
    expect(p.didExceedMaxLines, isFalse, reason: 'texte coupé ($why) : « ${p.text.toPlainText()} »');
  }
}

void main() {
  setUp(() async {
    await lotdSetUp(role: 'owner');
    lotdResponder = (req) => const <String, dynamic>{};
  });
  tearDown(() async {
    await Get.deleteAll(force: true);
    Get.reset();
  });

  group('textes', () {
    test('fix650d : 9 langues, mêmes clés, aucune vide', () {
      final ref = fix650dI18n['en']!.keys.toSet();
      expect(ref.length, 8);
      for (final l in _langs) {
        expect(fix650dI18n[l]!.keys.toSet(), ref, reason: l);
        for (final e in fix650dI18n[l]!.entries) {
          expect(e.value.trim(), isNotEmpty, reason: '$l ${e.key}');
        }
      }
    });
    test('b · « Pas de mot de passe ? » ne dit plus d\'où vient le compte', () {
      const banned = ['site', 'website', 'web', 'Website', 'sito', 'stronie', '웹사이트', 'ウェブ'];
      for (final l in _langs) {
        final body = ownerlink636I18n[l]!['ownerlink636_body']!;
        for (final w in banned) {
          expect(RegExp('(^|[^a-zA-Z])${RegExp.escape(w)}([^a-zA-Z]|\$)').hasMatch(body), isFalse, reason: '$l : « $w » dans « $body »');
        }
        expect(body.trim().length, greaterThan(30), reason: l);
      }
      expect(ownerlink636I18n['fr']!['ownerlink636_body'],
          "Ton compte n'a pas de mot de passe ? Entre ton e-mail : tu reçois un lien qui ouvre directement tes candidats dans l'app.");
    });
  });

  group('a · écran du mot de passe', () {
    Future<void> open(WidgetTester tester, Locale locale, {double width = 393, double height = 852}) async {
      lotdPhone(tester, width: width, height: height);
      await tester.pumpWidget(lotdApp(ChangePasswordScreen(key: UniqueKey(), userType: 'pet_owner'), locale: locale));
      await lotdSettle(tester);
    }

    testWidgets('compte SANS mot de passe (carte de l\'accueil) : « Crée ton mot de passe », jamais « Changer »', (tester) async {
      await GetStorage().write(StorageKeys.userProfile, {'email': _email});
      PasswordTodo650.remember(_email);
      await open(tester, const Locale('fr', 'FR'));
      expect(find.text('Crée ton mot de passe'), findsOneWidget);
      expect(find.text('Changer le mot de passe'), findsNothing);
      expect(find.text('Nouveau mot de passe'), findsNothing);
      expect(find.text('Ton mot de passe'), findsOneWidget);
      expect(find.text('Créer mon mot de passe'), findsOneWidget);
      expect(find.textContaining("n'a pas encore de mot de passe"), findsOneWidget);
    });

    testWidgets('compte qui A un mot de passe (Profil › Sécurité) : inchangé, « Changer le mot de passe »', (tester) async {
      await open(tester, const Locale('fr', 'FR'));
      expect(find.text('Changer le mot de passe'), findsOneWidget);
      expect(find.text('Crée ton mot de passe'), findsNothing);
      expect(find.text('Nouveau mot de passe'), findsOneWidget);
    });

    testWidgets('carte d\'un AUTRE compte du téléphone : l\'écran reste « Changer »', (tester) async {
      PasswordTodo650.remember('autre@example.test');
      await open(tester, const Locale('fr', 'FR'));
      expect(find.text('Changer le mot de passe'), findsOneWidget);
    });

    testWidgets('création : 9 langues, 320 px, erreurs affichées, aucun débordement, aucun texte coupé', (tester) async {
      for (final l in _langs) {
        Get.delete<ChangePasswordController>(force: true);
        GetStorage().write(StorageKeys.userProfile, {'email': _email});
        PasswordTodo650.remember(_email);
        await open(tester, Locale(l), width: 320, height: 568);
        expect(find.text(fix650dI18n[l]!['pwd650_create_title']!), findsWidgets, reason: l);
        // Bouton touché à vide : les 2 messages d'erreur s'affichent.
        await tester.tap(find.text(fix650dI18n[l]!['pwd650_create_cta']!).last);
        await lotdSettle(tester);
        expect(tester.takeException(), isNull, reason: l);
        expect(find.textContaining('pwd650_'), findsNothing, reason: 'clé brute $l');
        _noCutText(tester, 'mot de passe $l');
        await tester.pump(const Duration(seconds: 6)); // bandeau d'erreur refermé
      }
    });
  });

  group('c · feuille téléphone + adresse', () {
    Future<bool?> Function() sheet(WidgetTester tester, String role, Locale locale, {double width = 320, double height = 568}) {
      lotdPhone(tester, width: width, height: height);
      bool? result;
      var closed = false;
      return () async {
        await tester.pumpWidget(lotdApp(
          Scaffold(
            key: UniqueKey(),
            body: Builder(
              builder: (ctx) => Center(
                child: TextButton(
                  onPressed: () async {
                    result = await showContactInfoSheet(ctx, role: role);
                    closed = true;
                  },
                  child: const Text('ouvrir'),
                ),
              ),
            ),
          ),
          locale: locale,
        ));
        await lotdSettle(tester);
        await tester.tap(find.text('ouvrir'));
        await lotdSettle(tester, frames: 6);
        return closed ? result : null;
      };
    }

    testWidgets('9 langues × 2 rôles, 320 px : rien de coupé, à vide ET avec les erreurs', (tester) async {
      for (final l in _langs) {
        for (final role in ['owner', 'sitter']) {
          await sheet(tester, role, Locale(l))();
          expect(tester.takeException(), isNull, reason: '$l $role');
          _noCutText(tester, 'feuille $l $role');
          // « Enregistrer » à vide : erreurs téléphone + adresse.
          final save = find.byIcon(Icons.check_rounded);
          await tester.ensureVisible(save);
          await tester.tap(save);
          await lotdSettle(tester);
          expect(find.byKey(const Key('contact_gate_phone_error')), findsOneWidget, reason: '$l $role');
          expect(tester.takeException(), isNull, reason: '$l $role erreurs');
          expect(find.textContaining('error_phone'), findsNothing, reason: 'clé brute $l');
          expect(find.textContaining('contact_gate_'), findsNothing, reason: 'clé brute $l');
          _noCutText(tester, 'feuille en erreur $l $role');
          // L'erreur prend la largeur de la feuille, pas celle du champ étroit.
          final w = tester.getSize(find.byKey(const Key('contact_gate_phone_error'))).width;
          expect(w, lessThanOrEqualTo(320 - 40));
          Navigator.of(tester.element(save)).pop(false);
          await lotdSettle(tester, frames: 6);
        }
      }
    });

    testWidgets('l\'erreur du téléphone s\'efface dès qu\'on retape, et un numéro trop court est refusé', (tester) async {
      await sheet(tester, 'owner', const Locale('fr', 'FR'), width: 393, height: 852)();
      final save = find.byIcon(Icons.check_rounded);
      await tester.ensureVisible(save);
      await tester.tap(save);
      await lotdSettle(tester);
      expect(find.byKey(const Key('contact_gate_phone_error')), findsOneWidget);
      await tester.enterText(find.byType(TextFormField).first, '61');
      await lotdSettle(tester);
      expect(find.byKey(const Key('contact_gate_phone_error')), findsNothing);
      await tester.ensureVisible(save);
      await tester.tap(save);
      await lotdSettle(tester);
      expect(find.byKey(const Key('contact_gate_phone_error')), findsOneWidget);
      expect(lotdRequests.where((r) => r.method == 'PUT'), isEmpty, reason: 'rien enregistré');
    });

    testWidgets('enregistré → la feuille rend VRAI : l\'action demandée continue (elle ramène où la personne allait)', (tester) async {
      lotdPhone(tester);
      var went = false;
      await tester.pumpWidget(lotdApp(
        Scaffold(
          body: Builder(
            builder: (ctx) => Center(
              child: TextButton(
                onPressed: () async {
                  if (!await ensureContactInfo(ctx, role: 'owner')) return;
                  went = true;
                },
                child: const Text('publier'),
              ),
            ),
          ),
        ),
      ));
      await lotdSettle(tester);
      // Profil rendu par le serveur : ni téléphone ni adresse → la feuille s'ouvre.
      lotdResponder = (req) => req.method == 'GET'
          ? <String, dynamic>{'profile': {'id': 'u', 'name': 'Léa', 'email': _email, 'city': 'Paris', 'country': 'FR'}}
          : const <String, dynamic>{};
      await tester.tap(find.text('publier'));
      await lotdSettle(tester, frames: 8);
      expect(find.text('Complète tes coordonnées'), findsOneWidget);
      expect(went, isFalse);
      final fields = find.byType(TextFormField);
      await tester.enterText(fields.at(0), '612345678');
      await tester.enterText(fields.at(1), '12 rue Oberkampf');
      await lotdSettle(tester);
      final save = find.byIcon(Icons.check_rounded);
      await tester.ensureVisible(save);
      await tester.tap(save);
      await lotdSettle(tester, frames: 10);
      final put = lotdRequests.where((r) => r.method == 'PUT' && r.path.endsWith('/users/me/profile')).toList();
      expect(put.length, 1);
      expect(put.single.body!['mobile'], '612345678');
      expect(put.single.body!['address'], '12 rue Oberkampf');
      expect(find.text('Complète tes coordonnées'), findsNothing);
      expect(went, isTrue, reason: 'l\'action reprend après l\'enregistrement');
      await tester.pump(const Duration(seconds: 6));
    });

    testWidgets('feuille fermée sans enregistrer → l\'action ne part pas (et rien n\'est envoyé)', (tester) async {
      lotdPhone(tester);
      var went = false;
      lotdResponder = (req) => req.method == 'GET'
          ? <String, dynamic>{'profile': {'id': 'u', 'name': 'Léa', 'email': _email}}
          : const <String, dynamic>{};
      await tester.pumpWidget(lotdApp(
        Scaffold(
          body: Builder(
            builder: (ctx) => Center(
              child: TextButton(
                onPressed: () async {
                  if (!await ensureContactInfo(ctx, role: 'owner')) return;
                  went = true;
                },
                child: const Text('publier'),
              ),
            ),
          ),
        ),
      ));
      await lotdSettle(tester);
      await tester.tap(find.text('publier'));
      await lotdSettle(tester, frames: 8);
      await tester.tap(find.byIcon(Icons.close_rounded));
      await lotdSettle(tester, frames: 8);
      expect(went, isFalse);
      expect(lotdRequests.where((r) => r.method == 'PUT'), isEmpty);
    });
  });
}
