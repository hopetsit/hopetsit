// 667 (essai Android) — banc des derniers défauts : CGU et confidentialité
// mises en forme (A), portefeuille et règle des 48 h (B), bandeau « Service
// démarré » à la teinte du rôle (D). 393 et 320, clair et sombre, allemand,
// gros texte. Pour chacun : aucune exception, aucun aplat gris, textes lisibles.
//   DERNIERS667=<dossier> enregistre les images.
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/pet_owner/booking-application/owner_booking_detail_screen.dart';
import 'package:hopetsit/views/pet_sitter/booking-application/sitter_booking_detail_screen.dart';
import 'package:hopetsit/views/profile/privacy_policy_screen.dart';
import 'package:hopetsit/views/profile/terms_and_conditions_screen.dart';
import 'package:hopetsit/views/wallet/wallet_screen.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';

import 'design667_harness.dart';
import 'design667_regles.dart';
import 'gris667_rendu.dart';

String get _out => Platform.environment['DERNIERS667'] ?? '';

Map<String, dynamic>? _serveur(http.Request req) {
  final String p = req.url.path;
  if (p.endsWith('/wallet')) {
    return <String, dynamic>{
      'balance': 0, 'currency': 'EUR', 'pendingWithdrawals': 0, 'pendingAmount': 0,
      'pendingEscrowTotal': 32, 'minWithdrawal': 5,
    };
  }
  if (p.endsWith('/wallet/transactions')) {
    return <String, dynamic>{'transactions': <dynamic>[]};
  }
  if (p.contains('/terms/')) return <String, dynamic>{}; // pas de version publiée : texte de secours
  return null;
}

/// En-tête bleu du gardien (comme l'accueil de la capture p_57), puis le bandeau.
class _Bandeau667 extends StatefulWidget {
  const _Bandeau667();
  @override
  State<_Bandeau667> createState() => _Bandeau667State();
}

class _Bandeau667State extends State<_Bandeau667> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      CustomSnackbar.debugResetBannerDedupe();
      CustomSnackbar.showSuccess(title: 'service_started_snack_title', message: 'service_started_snack_msg');
    });
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        backgroundColor: D667.page(context),
        body: Align(
          alignment: Alignment.topCenter,
          child: Container(
            height: 300,
            decoration: BoxDecoration(gradient: D667.sitter.gradient),
          ),
        ),
      );
}


/// 667 (H) — un BOUTON PLEIN (aplat franc, 120 px de large ou plus, 36 à 90
/// de haut) sans aucun texte lisible dessus (vide, ou de la couleur du fond).
List<String> boutonsPleinsMuets667(WidgetTester t, {required Color base}) {
  final Size screen = t.view.physicalSize / t.view.devicePixelRatio;
  final List<String> out = <String>[];
  for (final Element e in find.byType(DecoratedBox).evaluate().followedBy(find.byType(Container).evaluate())) {
    final RenderObject? ro = e.renderObject;
    if (ro is! RenderDecoratedBox || !ro.hasSize) continue;
    final Decoration d = ro.decoration;
    if (d is! BoxDecoration || d.color == null || d.color!.a < 1 || d.gradient != null) continue;
    final Size sz = ro.size;
    if (sz.width < 120 || sz.height < 36 || sz.height > 90) continue;
    final Offset o = ro.localToGlobal(Offset.zero);
    if (o.dy > screen.height || o.dy + sz.height < 0) continue;
    final Color fill = d.color!;
    if (contraste667(fill, base) < 1.6) continue; // carte ou case pâle : pas un bouton plein
    bool lisible = false;
    void visit(RenderObject r) {
      if (lisible) return;
      if (r is RenderParagraph && r.text.toPlainText().trim().isNotEmpty) {
        Color? c;
        r.text.visitChildren((InlineSpan s) {
          c ??= s.style?.color;
          return c == null;
        });
        c ??= r.text.style?.color;
        if (c != null && contraste667(Color.alphaBlend(c!, fill), fill) >= 3) lisible = true;
      }
      r.visitChildren(visit);
    }
    ro.visitChildren(visit);
    if (!lisible) {
      out.add('${(fill.toARGB32() & 0xFFFFFF).toRadixString(16)} ${sz.width.round()}x${sz.height.round()} @${o.dy.round()}');
    }
  }
  return out.toSet().toList();
}

BookingModel _paye({bool libre = true, String role = 'walker'}) => BookingModel.fromJson(<String, dynamic>{
      'id': 'bk-h',
      'status': 'paid',
      'paymentStatus': 'paid',
      'date': '2027-03-06T10:30:00.000Z',
      'startDate': '2027-03-06T10:30:00.000Z',
      'endDate': '2027-03-06T11:30:00.000Z',
      'timeSlot': '10:30',
      'duration': 60,
      'petName': 'Rex',
      'serviceType': role == 'walker' ? 'dog_walking' : 'pet_sitting',
      'canSelfCancel': libre,
      'description': "Bonjour Camille ! Rex a l'air adorable.",
      'sitter': <String, dynamic>{'id': 's1', 'name': 'Paul Essai', 'currency': 'EUR'},
      'owner': <String, dynamic>{'id': 'u-test', 'name': 'Camille Essai'},
      'totalAmount': 126,
      'pricing': <String, dynamic>{'totalPrice': 126, 'currency': 'EUR'},
    });

Future<void> _toutEnBas(WidgetTester t) async {
  for (int i = 0; i < 4; i++) {
    await t.drag(find.byType(Scrollable).first, const Offset(0, -700));
    await Banc667.settle(t, rounds: 2);
  }
}

class _Mode {
  const _Mode(this.name, this.size, {this.dark = false, this.de = false, this.scale = 1});
  final String name;
  final Size size;
  final bool dark;
  final bool de;
  final double scale;
}

const List<_Mode> _modes = <_Mode>[
  _Mode('393_clair_fr', Size(393, 852)),
  _Mode('393_sombre_fr', Size(393, 852), dark: true),
  _Mode('320_sombre_de', Size(320, 568), dark: true, de: true),
  _Mode('320_clair_gros', Size(320, 568), scale: 1.3),
];

Future<void> _descend(WidgetTester t) async {
  await t.drag(find.byType(Scrollable).first, const Offset(0, -900));
  await Banc667.settle(t, rounds: 3);
}

void main() {
  final cas = <(String, String, Widget Function(), Future<void> Function(WidgetTester)?)>[
    ('owner', 'A_cgu', () => const TermsAndConditionsScreen(), null),
    ('owner', 'A_cgu_bas', () => const TermsAndConditionsScreen(), _descend),
    ('walker', 'A_confidentialite', () => const PrivacyPolicyScreen(), null),
    ('walker', 'A_confidentialite_tableau', () => const PrivacyPolicyScreen(), _descend),
    ('sitter', 'B_portefeuille', () => const WalletScreen(), null),
    ('walker', 'B_portefeuille_walker', () => const WalletScreen(), null),
    ('sitter', 'D_bandeau_gardien', () => const _Bandeau667(), null),
    ('walker', 'D_bandeau_promeneur', () => const _Bandeau667(), null),
    ('owner', 'D_bandeau_proprio', () => const _Bandeau667(), null),
    ('owner', 'H_resa_payee_proprio', () => OwnerBookingDetailScreen(booking: _paye()), _toutEnBas),
    ('owner', 'H_resa_payee_proprio_72h', () => OwnerBookingDetailScreen(booking: _paye(libre: false)), _toutEnBas),
    ('owner', 'H_resa_payee_proprio_haut', () => OwnerBookingDetailScreen(booking: _paye()), null),
    ('sitter', 'H_resa_payee_gardien', () => SitterBookingDetailScreen(booking: _paye(role: 'sitter')), _toutEnBas),
    ('walker', 'H_resa_payee_promeneur', () => SitterBookingDetailScreen(booking: _paye()), _toutEnBas),
  ];
  for (final m in _modes) {
    for (final (role, name, w, after) in cas) {
      testWidgets('$name · ${m.name}', (tester) async {
        await Banc667(
          role: role,
          size: m.size,
          top: m.size.height < 700 ? 20 : 47,
          bottom: m.size.height < 700 ? 0 : 34,
          dark: m.dark,
          locale: m.de ? const Locale('de', 'DE') : const Locale('fr', 'FR'),
          textScale: m.scale,
          respond: _serveur,
        ).pump(tester, w);
        if (after != null) await after(tester);
        final e = tester.takeException();
        final Color base = m.dark ? D667.pageDark : D667.cream;
        final gris = aplatsTernes667(tester, base: base).map((g) => '$g').toSet();
        final lis = textesPeuLisibles667(tester, base: base);
        final muets = boutonsPleinsMuets667(tester, base: base);
        if (_out.isNotEmpty) await Banc667.shot(tester, '$_out/${name}_${m.name}.png');
        await Banc667.close(tester);
        // ignore: avoid_print
        print('ECRAN $name ${m.name} ${e == null ? '' : 'EXC ${e.toString().split('\n').first}'} '
            '${gris.isEmpty ? '' : 'GRIS $gris '}${lis.isEmpty ? '' : 'LIS $lis '}${muets.isEmpty ? '' : 'MUET $muets'}');
        expect(e, isNull);
        expect(muets, isEmpty, reason: 'bouton plein sans texte lisible');
        if (name.startsWith('A_') || name.startsWith('D_')) {
          expect(gris, isEmpty, reason: 'aplats gris');
          expect(lis, isEmpty, reason: 'textes peu lisibles');
        }
      });
    }
  }
}
