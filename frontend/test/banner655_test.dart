// 655 (PAM, 05/12/2026) — bandeau d'accueil du propriétaire refait sur capture
// de Daniel : « 6 gardiens ont répondu » (prénom seul quand il n'y en a qu'un),
// sous-ligne animal · dates une seule fois, « dès 120 € · le plus proche à
// 2 km », pile de 3 visages + « +3 », bouton pleine largeur sur UNE ligne
// (« Voir mes 6 candidats »), portée `reach0512` (« 12 gardiens prévenus »)
// seulement si le serveur la donne. Ligne du haut (audit ZOE P1 n°5).

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:http/http.dart' as http;
import 'package:intl/date_symbol_data_local.dart';

import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/localization/v565/cand655_i18n.dart';
import 'package:hopetsit/localization/v565/lot10_i18n.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand644.dart';
import 'package:hopetsit/widgets/cand_banner655.dart';
import 'package:hopetsit/widgets/home_quick_action_bar.dart';

import 'cand655_harness.dart';
import 'lotd_harness.dart';
import 'zoe676i_dates.dart';

const _langs = <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
const double _pLat = 48.8566, _pLng = 2.3522;

Map<String, dynamic> _app(String id, String name,
        {String role = 'sitter', double total = 120, double? dlat, int minutesAgo = 0, String postId = 'p1'}) =>
    <String, dynamic>{
      'id': id,
      'postId': postId,
      'status': 'pending',
      'petName': 'Rex',
      'startDate': cetteAnnee676i('12-25'),
      'endDate': cetteAnnee676i('12-28'),
      'createdAt': DateTime.utc(2026, 12, 5, 12).subtract(Duration(minutes: minutesAgo)).toIso8601String(),
      'description': '',
      role: <String, dynamic>{
        'id': 's-$id',
        'name': name,
        'currency': 'EUR',
        'rating': 0,
        'reviewsCount': 0,
        if (dlat != null) 'location': {'lat': _pLat + dlat, 'lng': _pLng},
      },
      'pricing': <String, dynamic>{'totalPrice': total, 'appliedRate': 10, 'unit': 'day', 'currency': 'EUR'},
    };

List<Map<String, dynamic>> _six() => <Map<String, dynamic>>[
      _app('a1', 'Zoé Roux', total: 202.4, dlat: 0.05, minutesAgo: 1),
      _app('a2', 'Inès Petit', total: 134, dlat: 0.018, minutesAgo: 5),
      _app('a3', 'Tom Bernard', total: 120, dlat: 0.09, minutesAgo: 9),
      _app('a4', 'Léa Martin', total: 150, minutesAgo: 20),
      _app('a5', 'Hugo Garcia', total: 175, minutesAgo: 30),
      _app('a6', 'Maximilienne Dupont-Lefebvre', total: 1184.85, minutesAgo: 40),
    ];

Map<String, dynamic> _myPost({Map<String, dynamic>? reach, String status = 'open'}) => <String, dynamic>{
      'id': 'p1',
      'postType': 'request',
      'status': status,
      'serviceTypes': ['house_sitting'],
      'location': {'city': 'Paris', 'lat': _pLat, 'lng': _pLng},
      if (reach != null) 'reach0512': reach,
    };

ApplicationModel _m(Map<String, dynamic> j) => ApplicationModel.fromJson(j);

void main() {
  setUpAll(() async {
    for (final l in _langs) {
      await initializeDateFormatting(l);
    }
  });

  setUp(() async {
    await lotdSetUp(role: 'owner');
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(SystemChannels.platform, (MethodCall c) async => null);
    Flags644.reset();
    installFakeCandMap655();
    ownerReach655.clear();
    ownerReachLoaded655.value = false;
  });
  tearDown(() async {
    Flags644.reset();
    ownerReach655.clear();
    ownerReachLoaded655.value = false;
    await Get.deleteAll(force: true);
    Get.reset();
  });

  group('logique pure (français)', () {
    setUp(() {
      Get.locale = const Locale('fr', 'FR');
      Get.addTranslations(<String, Map<String, String>>{'fr_FR': cand655I18n['fr']!});
    });
    test('titre : le fait utile, prénom seul, jamais prénom + nom', () {
      expect(candBannerTitle655([_m(_app('a', 'Zoé Roux'))]), 'Zoé a répondu');
      expect(candBannerTitle655(_six().map(_m).toList()), '6 gardiens ont répondu');
      expect(candBannerTitle655([_m(_app('a', 'A B', role: 'walker')), _m(_app('b', 'C D', role: 'walker'))]),
          '2 promeneurs ont répondu');
      expect(candBannerTitle655([_m(_app('a', 'A B', role: 'walker')), _m(_app('b', 'C D'))]), '2 réponses');
      expect(candBannerCta655(6), 'Voir mes 6 candidats');
      expect(candBannerCta655(1), 'Voir sa candidature');
    });

    test('deux demandes ouvertes : le bandeau compte la demande du plus récent seulement', () {
      // Banc du 06/12 : 6 gardiens sur la garde + Paul (promeneur) sur une
      // promenade publiée après → avant : « 7 réponses · Voir mes 7 candidats »
      // puis une feuille à 1 candidat.
      final apps = <ApplicationModel>[
        ..._six().map(_m),
        _m(_app('w1', 'Paul Mercier', role: 'walker', postId: 'p2', minutesAgo: 0)),
      ];
      final shown = topPostOnly655(sortRecent655(apps));
      expect(shown.map((a) => a.id), ['w1']);
      expect(candBannerCta655(shown.length), 'Voir sa candidature');
      expect(candBannerTitle655(shown), 'Paul a répondu');
      // Une seule demande : rien ne change.
      expect(topPostOnly655(sortRecent655(_six().map(_m))).length, 6);
      expect(topPostOnly655(const <ApplicationModel>[]), isEmpty);
    });

    test('bandeau « Tu as choisi » : Rex · 25 → 28 déc. (toute la garde, plus un seul jour)', () {
      final b = BookingModel.fromJson(<String, dynamic>{
        'id': 'b1', 'status': 'agreed', 'paymentStatus': 'cancelled', 'petName': 'Rex',
        'date': '${cetteAnnee676i('12-25')}T16:33:49.437Z', 'startDate': '${cetteAnnee676i('12-25')}T16:33:49.437Z',
        'endDate': '${cetteAnnee676i('12-28')}T16:33:49.437Z', 'sitter': <String, dynamic>{'id': 's', 'name': 'Nora Lambert'},
      });
      final sub = ownerPaySubtitle655(b);
      expect(sub, startsWith('Rex · 25'));
      expect(sub, contains('28'));
      expect(sub, isNot(contains('${DateTime.now().year}')));
      expect(ownerPaySubtitle655(b, held: 'Nora'), startsWith('Nora · Rex · 25'));
    });

    test('ZOE 655 — bandeau « Tu as choisi » : TOUS les animaux (« Mia et Lou »)', () {
      Get.addTranslations(<String, Map<String, String>>{'fr_FR': <String, String>{...cand655I18n['fr']!, ...lot10I18n['fr']!}});
      Map<String, dynamic> pet(String n) => <String, dynamic>{'_id': n, 'petName': n};
      BookingModel bk(List<String> names) => BookingModel.fromJson(<String, dynamic>{
            'id': 'b2', 'status': 'agreed', 'paymentStatus': 'pending',
            'date': '${cetteAnnee676i('12-31')}T10:00:00.000Z', 'startDate': '${cetteAnnee676i('12-31')}T10:00:00.000Z',
            'endDate': '${DateTime.now().year + 1}-01-03T10:00:00.000Z', 'sitter': <String, dynamic>{'id': 's', 'name': 'Nora Lambert'},
            'pets': names.map(pet).toList(),
          });
      expect(ownerPaySubtitle655(bk(<String>['Mia', 'Lou'])), startsWith('Mia et Lou · 31'));
      expect(ownerPaySubtitle655(bk(<String>['Mia', 'Lou']), held: 'Nora'), startsWith('Nora · Mia et Lou · '));
      expect(bookingPetNames655(bk(<String>['Mia', 'Lou', 'Rex'])), 'Mia, Lou et Rex');
      expect(bookingPetNames655(bk(<String>['A', 'B', 'C', 'D'])), 'A, B et 2 autres');
      expect(bookingPetNames655(bk(<String>['Mia'])), 'Mia');
      expect(bookingPetNames655(bk(const <String>[])), '');
    });

    test('sous-lignes : animal · dates une fois ; dès le plus bas (arrondi) · le plus proche', () {
      final six = sortRecent655(_six().map(_m));
      expect(six.first.id, 'a1', reason: 'le plus récent d\'abord');
      expect(candBannerWhat655(six.first), startsWith('Rex · 25'));
      final reach = <String, OwnerReach655>{'p1': OwnerReach655.fromPost(_myPost())!};
      final help = candBannerHelp655(six, reach);
      expect(help, startsWith('dès 120'));
      expect(help, contains('le plus proche à ~2 km'));
      expect(candBannerHelp655(six, const {}), isNot(contains('km')), reason: 'sans point de la demande : pas de distance');
    });

    test('portée : rien sans champ serveur, jamais « 0 prévenu »', () {
      expect(reachText655(OwnerReach655.fromPost(_myPost())), '');
      expect(reachText655(OwnerReach655.fromPost(_myPost(reach: {'notified': 0, 'candidates': 0, 'pending': 0}))), '');
      expect(reachText655(OwnerReach655.fromPost(_myPost(reach: {'notified': 12, 'candidates': 6, 'pending': 6}))),
          '12 gardiens prévenus');
      expect(reachText655(OwnerReach655.fromPost(_myPost(reach: {'notified': 1}))), '1 gardien prévenu');
    });

    test('ligne du haut : null = garder la phrase ; \'\' = rien ; sinon prévenus · candidats', () {
      Map<String, OwnerReach655> m(Map<String, dynamic> p) => {'p1': OwnerReach655.fromPost(p)!};
      expect(heroReachLine655(const {}, loaded: false), isNull);
      expect(heroReachLine655(const {}, loaded: true), isNull, reason: 'aucune demande');
      expect(heroReachLine655(m(_myPost(status: 'closed')), loaded: true), isNull, reason: 'demande fermée');
      expect(heroReachLine655(m(_myPost()), loaded: true), '', reason: 'champ absent : rien de faux');
      expect(heroReachLine655(m(_myPost(reach: {'notified': 12, 'candidates': 6, 'pending': 6})), loaded: true),
          '12 gardiens prévenus · 6 candidats');
      expect(heroReachLine655(m(_myPost(reach: {'notified': 7, 'candidates': 0, 'pending': 0})), loaded: true),
          '7 gardiens prévenus · pas encore de candidat');
    });
  });

  group('bandeau à l\'écran', () {
    Future<void> open(WidgetTester t,
        {Map<String, dynamic>? reach,
        List<Map<String, dynamic>>? apps,
        double width = 393,
        double height = 852,
        double textScale = 1,
        Locale locale = const Locale('fr', 'FR')}) async {
      final list = apps ?? _six();
      lotdResponder = (http.Request req) {
        final p = req.url.path;
        if (p.endsWith('/applications/my')) return <String, dynamic>{'applications': list};
        if (p.endsWith('/posts/my')) return <String, dynamic>{'posts': [_myPost(reach: reach)]};
        if (p.endsWith('/posts')) return <String, dynamic>{'posts': <dynamic>[]};
        return <String, dynamic>{};
      };
      lotdPhone(t, width: width, height: height);
      if (textScale != 1) {
        t.platformDispatcher.textScaleFactorTestValue = textScale;
        addTearDown(t.platformDispatcher.clearTextScaleFactorTestValue);
      }
      await loadOwnerReach655();
      // Comme dans l'app quand l'accueil a déjà chargé les candidatures.
      await Get.put(ApplicationsController()).loadApplications();
      await t.pumpWidget(lotdApp(const Scaffold(body: SingleChildScrollView(child: HomeQuickActionBar(role: 'owner'))),
          locale: locale));
      await lotdSettle(t, frames: 10);
    }

    testWidgets('6 candidats + portée : titre, visages +3, sous-lignes, bouton une ligne, pas de « +5 »', (t) async {
      await open(t, reach: {'notified': 12, 'candidates': 6, 'pending': 6});
      expect(t.takeException(), isNull);
      expect(find.text('6 gardiens ont répondu'), findsOneWidget);
      expect(find.textContaining('Zoé Roux'), findsNothing, reason: 'jamais prénom + nom');
      expect(find.textContaining('Nouvelle candidature'), findsNothing);
      expect(find.byKey(const Key('cand655_faces')), findsOneWidget);
      expect(find.byKey(const Key('cand655_face_a1')), findsOneWidget, reason: 'le plus récent en tête');
      expect(find.text('+3'), findsOneWidget);
      expect(find.text('+5'), findsNothing);
      expect(find.textContaining('Rex · 25'), findsOneWidget);
      expect(find.textContaining('dès 120'), findsOneWidget);
      expect(find.textContaining('le plus proche à ~2 km'), findsOneWidget);
      // retouche 3 : la portée n'est plus dans le bandeau (la ligne du haut de l'accueil la dit).
      expect(find.textContaining('gardiens prévenus'), findsNothing);
      expect(find.byKey(const Key('banner655_quiet')), findsNothing);
      final cta = find.text('Voir mes 6 candidats');
      expect(cta, findsOneWidget);
      expect((t.widget(cta) as Text).maxLines, 1, reason: 'bouton sur une seule ligne');
      // pleine largeur : le bouton fait toute la largeur du bandeau (moins les marges)
      final w = t.getSize(find.byKey(const Key('banner628_trailing'))).width;
      expect(w, greaterThan(393 - 16 * 2 - 16 - 12 - 2));
    });

    testWidgets('sans champ serveur : aucune portée affichée ; un seul candidat : « Zoé a répondu »', (t) async {
      await open(t, apps: [_app('a1', 'Zoé Roux', dlat: 0.018)]);
      expect(find.text('Zoé a répondu'), findsOneWidget);
      expect(find.textContaining('prévenu'), findsNothing);
      expect(find.text('Voir sa candidature'), findsOneWidget);
      expect(find.textContaining('à ~2 km'), findsOneWidget);
      expect(find.text('+1'), findsNothing);
    });

    testWidgets('coupe-circuit CAND_BANNER_655 : bandeau d\'avant', (t) async {
      Flags644.homeBanner = false;
      await open(t, reach: {'notified': 12, 'candidates': 6, 'pending': 6});
      expect(find.byKey(const Key('cand655_faces')), findsNothing);
      expect(find.textContaining('Nouvelle candidature'), findsOneWidget);
    });

    for (final l in _langs) {
      testWidgets('320×568, caractères ×1,5, $l : titre une ligne, bouton une ligne, aucun débordement', (t) async {
        await open(t,
            reach: {'notified': 12, 'candidates': 6, 'pending': 6},
            width: 320,
            height: 568,
            textScale: 1.5,
            locale: Locale(l));
        expect(t.takeException(), isNull);
        final cta = find.text(candBannerCta655(6));
        expect(cta, findsOneWidget, reason: l);
        expect((t.widget(cta) as Text).maxLines, 1, reason: l);
        expect(find.byKey(const Key('banner655_title')), findsOneWidget);
        final title = find.descendant(of: find.byKey(const Key('banner655_title')), matching: find.byType(Text));
        expect((t.widget(title) as Text).maxLines, 1, reason: l);
        expect(t.getSize(find.byKey(const Key('banner628_trailing'))).width, lessThanOrEqualTo(320));
      });
    }
  });
}
