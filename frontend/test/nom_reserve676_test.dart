// 676 (lot N, partie 5) — un nom qui contient « hopetsit » : la phrase du SERVEUR s'affiche, pour ce code seulement.
// Les vrais contrôleurs, le vrai bandeau. Simulés : le serveur, et les fenêtres de Google, d'Apple et de Firebase.
import 'dart:async';

import 'package:firebase_auth_platform_interface/firebase_auth_platform_interface.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:google_sign_in_platform_interface/google_sign_in_platform_interface.dart';
import 'package:hopetsit/controllers/auth_controller.dart';
import 'package:hopetsit/controllers/edit_owner_profile_controller.dart';
import 'package:hopetsit/controllers/edit_sitter_profile_controller.dart';
import 'package:hopetsit/controllers/edit_walker_profile_controller.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/utils/name_reserved676.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/widgets/hps_banner670.dart';
import 'package:plugin_platform_interface/plugin_platform_interface.dart';
import 'package:sign_in_with_apple_platform_interface/sign_in_with_apple_platform_interface.dart';

import 'lotd_harness.dart';

// Les vraies phrases de `reservedName676.js` : la française, et l'allemande, la plus longue en largeur.
const String _fr = 'Ce nom est réservé à l’équipe HoPetSit. Mets ton prénom et ton nom.';
const String _de = 'Dieser Name ist dem HoPetSit-Team vorbehalten. Gib deinen Vor- und Nachnamen ein.';

class _Google extends GoogleSignInPlatform {
  final StreamController<AuthenticationEvent> _events = StreamController<AuthenticationEvent>.broadcast();
  static const GoogleSignInUserData _u = GoogleSignInUserData(email: 'x@example.test', id: 'g1', displayName: 'HoPetSit Support');
  static const AuthenticationTokenData _t = AuthenticationTokenData(idToken: 'jeton-de-test');
  @override
  Stream<AuthenticationEvent>? get authenticationEvents => _events.stream;
  @override
  Future<void> init(InitParameters params) async {}
  @override
  bool supportsAuthenticate() => true;
  @override
  bool authorizationRequiresUserInteraction() => false;
  @override
  Future<AuthenticationResults> authenticate(AuthenticateParameters params) async {
    _events.add(const AuthenticationEventSignIn(user: _u, authenticationTokens: _t));
    return const AuthenticationResults(user: _u, authenticationTokens: _t);
  }

  @override
  dynamic noSuchMethod(Invocation i) => super.noSuchMethod(i);
}

class _Apple extends SignInWithApplePlatform {
  @override
  Future<AuthorizationCredentialAppleID> getAppleIDCredential(
          {required List<AppleIDAuthorizationScopes> scopes, WebAuthenticationOptions? webAuthenticationOptions, String? nonce, String? state}) async =>
      const AuthorizationCredentialAppleID(
          userIdentifier: 'a1', givenName: 'HoPetSit', familyName: 'Support', authorizationCode: 'code', email: null, identityToken: 'jeton-de-test', state: null);
}

class _User extends Fake with MockPlatformInterfaceMixin implements UserPlatform {
  @override
  String? get displayName => 'HoPetSit Support';
  @override
  Future<String?> getIdToken(bool forceRefresh) async => 'jeton-firebase-de-test';
}

class _Cred extends Fake with MockPlatformInterfaceMixin implements UserCredentialPlatform {}

class _Auth extends Fake with MockPlatformInterfaceMixin implements FirebaseAuthPlatform {
  @override
  FirebaseAuthPlatform delegateFor({required dynamic app, Persistence? persistence}) => this;
  @override
  FirebaseAuthPlatform setInitialValues({InternalUserDetails? currentUser, String? languageCode}) => this;
  @override
  UserPlatform? get currentUser => _User();
  @override
  Future<UserCredentialPlatform> signInWithCredential(AuthCredential credential) async => _Cred();
}

Map<String, dynamic> _refus(String? error, {String code = 'NAME_RESERVED_676'}) => <String, dynamic>{'__status': 400, 'error': ?error, 'code': code};

void main() {
  setUpAll(() {
    TestWidgetsFlutterBinding.ensureInitialized();
    FirebaseAuthPlatform.instance = _Auth();
    GoogleSignInPlatform.instance = _Google();
    SignInWithApplePlatform.instance = _Apple();
  });
  tearDown(() async {
    HpsBanner670.clear();
    await Get.deleteAll(force: true);
    Get.reset();
  });

  /// Lance le geste réel, le serveur répondant [answer] à l'envoi du nom, et rend ce que le bandeau écrit.
  Future<void> play(WidgetTester t, String where, Map<String, dynamic> answer, {double zoom = 1}) async {
    final String role = const <String, String>{'gardien': 'sitter', 'promeneur': 'walker'}[where] ?? 'owner';
    await t.runAsync(() => lotdSetUp(role: role));
    HpsBanner670.clear();
    CustomSnackbar.debugResetBannerDedupe();
    lotdPhone(t, width: 320, height: 640);
    addTearDown(t.view.reset);
    bool sent = false;
    lotdResponder = (r) {
      if (r.method == 'GET') return <String, dynamic>{};
      sent = true;
      return answer;
    };
    GlobalKey<FormState>? form;
    late Future<void> Function() go;
    if (where == 'google') {
      go = () => Get.find<AuthController>().loginWithGoogle(role: 'owner');
    } else if (where == 'apple') {
      go = () => Get.find<AuthController>().loginWithApple(role: 'owner');
    } else {
      final dynamic c = switch (where) {
        'proprietaire' => EditOwnerProfileController(),
        'gardien' => EditSitterProfileController(),
        _ => EditWalkerProfileController(),
      };
      form = c.formKey as GlobalKey<FormState>;
      c.firstNameController.text = 'HoPetSit';
      c.lastNameController.text = 'Support';
      go = () async => c.validateAndUpdateProfile();
    }
    await t.pumpWidget(lotdApp(Builder(
        builder: (BuildContext x) => MediaQuery(
            data: MediaQuery.of(x).copyWith(textScaler: TextScaler.linear(zoom)), child: Scaffold(body: Form(key: form, child: const SizedBox.expand()))))));
    t.platformDispatcher.textScaleFactorTestValue = zoom;
    addTearDown(t.platformDispatcher.clearTextScaleFactorTestValue);
    await t.pump();
    HpsBanner670.clear();
    CustomSnackbar.debugResetBannerDedupe();
    await t.runAsync(() async {
      unawaited(go());
      await Future<void>.delayed(const Duration(milliseconds: 500));
    });
    for (int i = 0; i < 8; i++) {
      await t.pump(const Duration(milliseconds: 100));
    }
    expect(sent, isTrue, reason: 'le nom est bien parti au serveur');
  }

  Future<void> end(WidgetTester t) async {
    HpsBanner670.clear();
    await t.pumpWidget(const SizedBox.shrink());
    await t.pump(const Duration(seconds: 30));
  }

  const Map<String, String> generic = <String, String>{
    'proprietaire': 'fixes576_err_invalid', 'gardien': 'fixes576_err_invalid', 'promeneur': 'fixes576_err_invalid',
    'google': 'auth_google_signin_failed', 'apple': 'auth_apple_signin_failed_generic',
  };
  for (final MapEntry<String, String> w in generic.entries) {
    testWidgets('${w.key} : la phrase du serveur, entière à 320 px et texte ×1,5', (WidgetTester t) async {
      for (final (String said, double zoom) in const <(String, double)>[(_fr, 1), (_fr, 1.5), (_de, 1.5)]) {
        await play(t, w.key, _refus(said), zoom: zoom);
        expect(find.text(said), findsOneWidget, reason: '$zoom');
        expect(t.takeException(), isNull);
        final RenderParagraph para = t.renderObject(find.descendant(of: find.text(said), matching: find.byType(RichText)));
        expect(para.didExceedMaxLines, isFalse, reason: 'jamais coupée');
        final RenderBox box = t.renderObject(find.text(said)) as RenderBox;
        final Rect r = box.localToGlobal(Offset.zero) & box.size;
        expect(r.left >= 0 && r.right <= 320 && r.top >= 0 && r.bottom <= 640, isTrue, reason: '$r');
        expect(find.text(w.value.tr), findsNothing);
        await end(t);
      }
    });
    testWidgets('${w.key} : autre refus, ou pas de phrase : le texte d\'aujourd\'hui', (WidgetTester t) async {
      for (final Map<String, dynamic> a in <Map<String, dynamic>>[_refus('Some english text.', code: 'OTHER'), _refus(null)]) {
        await play(t, w.key, a);
        expect(find.text(w.value.tr), findsOneWidget, reason: '$a');
        expect(find.textContaining('english'), findsNothing);
        await end(t);
      }
    });
  }

  test('la règle : ce code seulement, et une vraie phrase', () {
    ApiException e(dynamic d) => ApiException('x', statusCode: 400, details: d);
    expect(nameReserved676(e(<String, dynamic>{'code': 'NAME_RESERVED_676', 'error': ' $_fr '})), _fr);
    for (final dynamic d in <dynamic>[null, 'texte', <String, dynamic>{'code': 'NAME_RESERVED_676'}, <String, dynamic>{'code': 'NAME_RESERVED_676', 'error': ' '}, <String, dynamic>{'code': 'NAME_REQUIRED', 'error': _fr}]) {
      expect(nameReserved676(e(d)), isNull, reason: '$d');
    }
    expect(nameReserved676(StateError('x')), isNull);
  });
}
