// 667 (PAM, 15/12/2026) — le Chat au nouveau design (accueils v2) : les
// fonctions sont GARDÉES, seul l'habit change. Prouvé ici, sans réseau :
//   1. en-tête des pages d'onglet : flèche de retour seulement quand la page
//      est empilée (même pop), titre et pastille du rôle jamais coupés à
//      320 px en allemand / polonais, texte ×1,3, clair et sombre ;
//   2. états vide / erreur : le bouton fait toujours la même chose ;
//   3. feuille « Supprimer la conversation » : Supprimer = vrai, Annuler = faux ;
//   4. barre du bas de la discussion : carte crème jusqu'au bord de l'écran,
//      même dégagement qu'avant (marge système + complément) ;
//   5. zone de saisie : « + » ouvre le menu, envoyer appelle l'envoi, le
//      bouton d'envoi est en dégradé du rôle, aucun gris au repos ;
//   6. aucun aplat terne mesuré à l'écran (gris667_rendu) sur ces pièces.
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:google_fonts/google_fonts.dart';

import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/utils/app_theme662.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart';
import 'package:hopetsit/views/chat_shared/chat_composer.dart';
import 'package:hopetsit/views/chat_shared/chat_conversation_body.dart';
import 'package:hopetsit/views/chat_shared/chat_delete_sheet.dart';
import 'package:hopetsit/views/chat_shared/chat_models.dart';
import 'package:hopetsit/views/chat_shared/chat_session.dart';
import 'package:hopetsit/views/chat_shared/chat_states.dart';
import 'package:hopetsit/views/chat_shared/chat_theme.dart';
import 'package:hopetsit/views/chat_shared/new_conversation_button.dart';

import 'gris667_rendu.dart';

class _Msg extends ChatMessageBase {
  _Msg(String id, String body, {required bool mine})
      : super(
          id: id,
          message: body,
          isFromCurrentUser: mine,
          timestamp: DateTime(2026, 12, 14, 14, 5),
          senderId: mine ? 'me' : 'peer',
          senderName: 'x',
          senderImage: '',
        );
}

/// Session factice : seuls les membres lus par les widgets testés existent.
class _FakeSession implements ChatSession {
  _FakeSession({List<ChatMessageBase> msgs = const []}) : messagesRx = RxList<ChatMessageBase>(msgs);

  @override
  final RxList<ChatMessageBase> messagesRx;
  @override
  final RxList<ChatConversationBase> conversationsRx = RxList<ChatConversationBase>();
  @override
  final RxBool isLoading = false.obs;
  @override
  final RxBool isMessagesLoading = false.obs;
  @override
  final RxString errorMessage = ''.obs;
  @override
  final RxBool isPaymentRequired = false.obs;
  @override
  final RxBool isChatLocked = false.obs;
  @override
  final Rx<ChatFeatureFlags> features = const ChatFeatureFlags().obs;
  @override
  final RxBool autoTranslate = false.obs;
  @override
  final RxBool peerOnline = false.obs;
  @override
  final Rxn<DateTime> peerLastSeen = Rxn<DateTime>();
  @override
  final RxMap<String, String> translations = <String, String>{}.obs;
  @override
  final RxSet<String> translating = <String>{}.obs;
  @override
  final ValueNotifier<bool> newChatExpanded = ValueNotifier<bool>(true);
  @override
  final RxString deletedConversationId = ''.obs;
  @override
  final Rxn<ChatMessageBase> replyTarget = Rxn<ChatMessageBase>();
  @override
  String get currentUserId => 'me';
  @override
  Future<void> loadChatMessages(String chatId, {String? contactName, String? contactImage}) async {}
  @override
  dynamic noSuchMethod(Invocation invocation) => null;
}

Widget _app(Widget home, {String lang = 'fr', bool dark = false, double text = 1}) {
  Get.addTranslations(AppTranslations().keys);
  Get.locale = Locale(lang);
  return ScreenUtilInit(
    designSize: const Size(393, 852),
    builder: (_, __) => GetMaterialApp(
      translations: AppTranslations(),
      locale: Locale(lang),
      fallbackLocale: const Locale('en'),
      // Le thème de l'app (main.dart) : ses neutres sont teintés du profil.
      theme: AppTheme662.light(),
      darkTheme: AppTheme662.dark(),
      themeMode: dark ? ThemeMode.dark : ThemeMode.light,
      builder: (BuildContext c, Widget? child) => MediaQuery(
        data: MediaQuery.of(c).copyWith(textScaler: TextScaler.linear(text)),
        child: child!,
      ),
      home: home,
    ),
  );
}

void _size(WidgetTester t, double w, {double h = 800, double bottom = 0}) {
  t.view.physicalSize = Size(w, h);
  t.view.devicePixelRatio = 1;
  t.view.padding = FakeViewPadding(top: 47, bottom: bottom);
  t.view.viewPadding = FakeViewPadding(top: 47, bottom: bottom);
  addTearDown(t.view.reset);
}

void main() {
  setUpAll(() async {
    GoogleFonts.config.allowRuntimeFetching = false;
    // 676 (lot I) — GetStorage ouvert ICI, dans le vrai temps. Sinon le premier test qui le touche le crée dans le
    // temps factice de `testWidgets` : son ouverture (une minuterie de 0 s) reste en attente, « A Timer is still pending ».
    await GetStorage.init();
  });
  tearDown(Get.reset);

  group('1. en-tête des pages d\'onglet', () {
    for (final (String lang, String role) in <(String, String)>[('de', 'walker'), ('pl', 'walker'), ('fr', 'owner')]) {
      for (final bool dark in <bool>[false, true]) {
        testWidgets('$lang $role 320 px texte ×1,3 ${dark ? 'sombre' : 'clair'}', (t) async {
          _size(t, 320);
          // 668 — la flèche n'existe que sur une page EMPILÉE : on l'empile.
          await t.pumpWidget(_app(const Scaffold(), lang: lang, dark: dark, text: 1.3));
          Get.to<void>(() => Scaffold(
                body: TabHeader667(
                  role: role,
                  title: 'nav_chat'.tr,
                  name: 'Camille-Marie Durand-Lefèvre',
                  showBack: true,
                  backLabel: 'Retour',
                ),
              ));
          await t.pumpAndSettle();
          expect(t.takeException(), isNull, reason: 'aucun débordement');
          expect(find.byKey(const ValueKey<String>('tab_header667_back')), findsOneWidget);
          expect(aplatsTernes667(t, base: dark ? D667.pageDark : D667.cream), isEmpty);
        });
      }
    }

    testWidgets('la flèche ramène à la page d\'avant (même pop)', (t) async {
      _size(t, 393);
      await t.pumpWidget(_app(const Scaffold(body: Text('page 1'))));
      Get.to<void>(() => Scaffold(
            body: Builder(
              builder: (c) => TabHeader667(
                role: 'owner',
                title: 'Chat',
                showBack: Navigator.of(c).canPop(),
                backLabel: 'Retour',
              ),
            ),
          ));
      await t.pumpAndSettle();
      expect(find.text('page 1'), findsNothing);
      await t.tap(find.byKey(const ValueKey<String>('tab_header667_back')));
      await t.pumpAndSettle();
      expect(find.text('page 1'), findsOneWidget);
    });

    testWidgets('page racine : pas de flèche', (t) async {
      _size(t, 393);
      await t.pumpWidget(_app(const Scaffold(body: TabHeader667(role: 'sitter', title: 'Chat'))));
      await t.pump();
      expect(find.byKey(const ValueKey<String>('tab_header667_back')), findsNothing);
    });
  });

  group('2. états vide et erreur', () {
    testWidgets('vide : « Démarrer une conversation » appelle l\'action', (t) async {
      _size(t, 320, h: 640);
      var started = 0;
      await t.pumpWidget(_app(Scaffold(
        body: ChatEmptyState(
          theme: ChatRoleTheme.sitter,
          icon: Icons.forum_rounded,
          title: 'cs_list_empty_title'.tr,
          body: 'cs_list_empty_body'.tr,
          action: () => started++,
          actionLabel: 'cs_start_conversation'.tr,
        ),
      ), lang: 'de', text: 1.3));
      await t.pump();
      expect(t.takeException(), isNull);
      await t.tap(find.byType(StartConversationButton));
      expect(started, 1);
      expect(aplatsTernes667(t, base: D667.cream), isEmpty);
    });

    testWidgets('erreur : « Réessayer » relance, jamais de texte technique', (t) async {
      _size(t, 320, h: 640);
      var retries = 0;
      await t.pumpWidget(_app(Scaffold(
        body: ChatErrorState(
          theme: ChatRoleTheme.walker,
          title: 'chat_error_loading_conversations'.tr,
          detail: 'Request failed (500)',
          onRetry: () => retries++,
        ),
      ), dark: true));
      await t.pump();
      expect(t.takeException(), isNull);
      expect(find.textContaining('500'), findsNothing);
      await t.tap(find.byKey(const ValueKey<String>('chat_retry667')));
      expect(retries, 1);
      expect(aplatsTernes667(t, base: D667.pageDark), isEmpty);
    });
  });

  group('3. feuille « Supprimer la conversation »', () {
    for (final (String key, bool expected) in <(String, bool)>[('chatdel667_confirm', true), ('chatdel667_cancel', false)]) {
      testWidgets('$key → $expected', (t) async {
        _size(t, 375, bottom: 34);
        bool? result;
        await t.pumpWidget(_app(Scaffold(
          body: Builder(
            builder: (c) => Center(
              child: TextButton(
                onPressed: () async => result = await showChatDeleteSheet(c,
                    contactName: 'Léa Bernard', contactImage: '', theme: ChatRoleTheme.owner),
                child: const Text('ouvrir'),
              ),
            ),
          ),
        )));
        await t.tap(find.text('ouvrir'));
        await t.pumpAndSettle();
        expect(find.text('chatdel569_sheet_title'.tr), findsOneWidget);
        expect(aplatsTernes667(t, base: D667.cream), isEmpty);
        await t.tap(find.byKey(ValueKey<String>(key)));
        await t.pumpAndSettle();
        expect(result, expected);
      });
    }
  });

  group('4-5. discussion : barre du bas et zone de saisie', () {
    testWidgets('carte crème jusqu\'au bord, même dégagement, envoi et menu branchés', (t) async {
      _size(t, 375, h: 812, bottom: 34);
      final session = _FakeSession(msgs: <ChatMessageBase>[_Msg('m1', 'Bonjour !', mine: false), _Msg('m2', 'Salut', mine: true)]);
      final TextEditingController text = TextEditingController();
      final FocusNode focus = FocusNode();
      addTearDown(text.dispose);
      addTearDown(focus.dispose);
      var sent = 0;
      await t.pumpWidget(_app(Scaffold(
        body: ChatConversationBody(
          session: session,
          theme: ChatRoleTheme.sitter,
          conversationId: 'c1',
          contactName: 'Léa',
          specialCardBuilder: (_) => null,
          bottomBuilder: () => ChatComposer(
            session: session,
            theme: ChatRoleTheme.sitter,
            textController: text,
            focusNode: focus,
            onSendText: () => sent++,
            contactName: 'Léa',
          ),
        ),
      )));
      await t.pump(const Duration(milliseconds: 300));
      expect(t.takeException(), isNull);

      // 4. La carte du bas touche le bord de l'écran et porte la marge système.
      final Finder bar = find.byKey(const ValueKey<String>('chat667_bottom_bar'));
      expect(t.getBottomLeft(bar).dy, 812);
      final Container c = t.widget<Container>(bar);
      final double pad = (c.padding! as EdgeInsets).bottom;
      expect(pad, greaterThanOrEqualTo(34), reason: 'la barre système est dégagée DANS la carte');
      expect((c.decoration! as BoxDecoration).color, D667.cardLight);

      // 5. Au repos : micro en dégradé (aucun gris) ; avec du texte : envoyer.
      expect(find.byIcon(Icons.mic_rounded), findsOneWidget);
      await t.enterText(find.byType(TextField), 'Merci');
      await t.pump();
      expect(find.byIcon(Icons.send_rounded), findsOneWidget);
      await t.tap(find.byIcon(Icons.send_rounded));
      expect(sent, 1);
      final Iterable<DecoratedBox> gradients = t
          .widgetList<DecoratedBox>(find.ancestor(of: find.byIcon(Icons.send_rounded), matching: find.byType(DecoratedBox)))
          .where((b) => b.decoration is BoxDecoration && (b.decoration as BoxDecoration).gradient != null);
      expect(gradients, isNotEmpty, reason: 'bouton envoyer en dégradé du rôle');

      // « + » ouvre le menu (photo, caméra, vidéo, vocal, traduction).
      await t.tap(find.byKey(const ValueKey<String>('chat_composer_plus')));
      await t.pumpAndSettle();
      expect(find.text('cs_menu_title'.tr), findsOneWidget);
      expect(find.text('cs_action_photo'.tr), findsOneWidget);
      expect(find.text('cs_action_voice'.tr), findsOneWidget);
      expect(aplatsTernes667(t, base: D667.cream), isEmpty);
    });
  });
}
