// 607 (BOB, 02/10/2026) — pilote de vérification interne, DEBUG SEULEMENT.
//
// Pourquoi : le Mac est verrouillé la nuit, aucun clic n'est possible dans le
// simulateur, et `flutter test integration_test` réinstalle l'app (fenêtres
// système). Ce pilote lit des ordres dans Documents/hps_cmd.json (écrits par
// l'hôte via le dossier du simulateur) et injecte de VRAIS appuis dans l'app
// qui tourne : tap, glisser, texte, retour, route. Il n'est démarré que par
// main.dart sous `!kReleaseMode` + clé locale `hps_dev_remote` : jamais dans
// une app de store.
import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/gestures.dart';
import 'package:flutter/widgets.dart';
import 'package:get/get.dart';
import 'package:hopetsit/services/deep_link_service.dart';
import 'package:hopetsit/controllers/quick_request649.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/views/guest/published649_screen.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/services/meta_events_636.dart';
import 'package:hopetsit/services/meta_events_service.dart';
import 'package:path_provider/path_provider.dart';

int _pointer = 9000;

Future<void> _tap(double x, double y, {int holdMs = 70}) async {
  final p = Offset(x, y);
  final id = ++_pointer;
  final b = GestureBinding.instance;
  b.handlePointerEvent(PointerAddedEvent(pointer: id, position: p));
  b.handlePointerEvent(PointerDownEvent(pointer: id, position: p));
  await Future<void>.delayed(Duration(milliseconds: holdMs));
  b.handlePointerEvent(PointerUpEvent(pointer: id, position: p));
  b.handlePointerEvent(PointerRemovedEvent(pointer: id, position: p));
}

Future<void> _drag(double x1, double y1, double x2, double y2) async {
  final id = ++_pointer;
  final b = GestureBinding.instance;
  var p = Offset(x1, y1);
  b.handlePointerEvent(PointerAddedEvent(pointer: id, position: p));
  b.handlePointerEvent(PointerDownEvent(pointer: id, position: p));
  const n = 12;
  for (var i = 1; i <= n; i++) {
    final q = Offset(x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n);
    await Future<void>.delayed(const Duration(milliseconds: 16));
    b.handlePointerEvent(PointerMoveEvent(pointer: id, position: q, delta: q - p));
    p = q;
  }
  b.handlePointerEvent(PointerUpEvent(pointer: id, position: p));
  b.handlePointerEvent(PointerRemovedEvent(pointer: id, position: p));
}

/// Centre (pixels logiques) du premier Text visible qui contient [needle].
Offset? _findText(String needle) {
  Offset? found;
  void visit(Element e) {
    if (found != null) return;
    final w = e.widget;
    String? s;
    if (w is Text) s = w.data ?? w.textSpan?.toPlainText();
    if (w is RichText) s = w.text.toPlainText();
    if (s != null && s.contains(needle)) {
      final r = e.renderObject;
      if (r is RenderBox && r.hasSize && r.attached) {
        final c = r.localToGlobal(r.size.center(Offset.zero));
        final view = WidgetsBinding.instance.platformDispatcher.views.first;
        final size = view.physicalSize / view.devicePixelRatio;
        if (c.dx >= 0 && c.dy >= 0 && c.dx <= size.width && c.dy <= size.height) {
          found = c;
          return;
        }
      }
    }
    e.visitChildren(visit);
  }

  WidgetsBinding.instance.rootElement?.visitChildren(visit);
  return found;
}

/// 650 — centre du premier widget visible dont la clé vaut [key] (les
/// parcours pilotés ne dépendent plus de la langue ni de la mise en page).
Offset? _findKey(String key) {
  Offset? found;
  void visit(Element e) {
    if (found != null) return;
    final k = e.widget.key;
    if (k is ValueKey && k.value.toString() == key) {
      final r = e.renderObject;
      if (r is RenderBox && r.hasSize && r.attached) {
        final c = r.localToGlobal(r.size.center(Offset.zero));
        final view = WidgetsBinding.instance.platformDispatcher.views.first;
        final size = view.physicalSize / view.devicePixelRatio;
        if (c.dx >= 0 && c.dy >= 0 && c.dx <= size.width && c.dy <= size.height) {
          found = c;
          return;
        }
      }
    }
    e.visitChildren(visit);
  }

  WidgetsBinding.instance.rootElement?.visitChildren(visit);
  return found;
}

/// 649 — remplace le texte du champ actif (comme une saisie au clavier).
bool _typeFocused(String text) {
  final ctx = FocusManager.instance.primaryFocus?.context;
  if (ctx == null) return false;
  EditableTextState? state;
  if (ctx is StatefulElement && ctx.state is EditableTextState) {
    state = ctx.state as EditableTextState;
  }
  state ??= ctx.findAncestorStateOfType<EditableTextState>();
  if (state == null) {
    void visit(Element e) {
      if (state != null) return;
      if (e is StatefulElement && e.state is EditableTextState) {
        state = e.state as EditableTextState;
        return;
      }
      e.visitChildren(visit);
    }

    ctx.visitChildElements(visit);
  }
  final st = state;
  if (st == null) return false;
  st.userUpdateTextEditingValue(
    TextEditingValue(text: text, selection: TextSelection.collapsed(offset: text.length)),
    SelectionChangedCause.keyboard,
  );
  return true;
}

void startDevRemote607() {
  var last = -1;
  var busy = false;
  Timer.periodic(const Duration(milliseconds: 300), (_) async {
    if (busy) return;
    busy = true;
    try {
      final dir = await getApplicationDocumentsDirectory();
      final f = File('${dir.path}/hps_cmd.json');
      if (!f.existsSync()) return;
      final Map<String, dynamic> c = jsonDecode(f.readAsStringSync()) as Map<String, dynamic>;
      final seq = (c['seq'] as num?)?.toInt() ?? -1;
      if (seq == last) return;
      last = seq;
      var res = 'ok';
      final op = c['op'];
      double d(String k) => (c[k] as num).toDouble();
      if (op == 'tap') {
        await _tap(d('x'), d('y'));
      } else if (op == 'long') {
        await _tap(d('x'), d('y'), holdMs: 900);
      } else if (op == 'drag') {
        await _drag(d('x1'), d('y1'), d('x2'), d('y2'));
      } else if (op == 'tapText') {
        final o = _findText(c['text'] as String);
        if (o == null) {
          res = 'introuvable';
        } else {
          await _tap(o.dx, o.dy);
          res = 'ok ${o.dx.round()},${o.dy.round()}';
        }
      } else if (op == 'tapKey') {
        final o = _findKey(c['key'] as String);
        if (o == null) {
          res = 'introuvable';
        } else {
          await _tap(o.dx, o.dy);
          res = 'ok ${o.dx.round()},${o.dy.round()}';
        }
      } else if (op == 'hasKey') {
        res = _findKey(c['key'] as String) == null ? 'non' : 'oui';
      } else if (op == 'has') {
        res = _findText(c['text'] as String) == null ? 'non' : 'oui';
      } else if (op == 'route') {
        await DeepLinkService.instance.openRoute(c['route'] as String);
      } else if (op == 'back') {
        Get.back();
      } else if (op == 'text') {
        // 649 — écrit dans le champ qui a le focus (après un `tap` dessus).
        res = _typeFocused(c['text'] as String) ? 'ok' : 'aucun champ actif';
      } else if (op == 'info649') {
        // 649 — langue affichée, puis `lang` et `country` envoyés au serveur.
        final l = LocalizationService.getCurrentLanguageCode();
        res = 'langue=$l lang=${serverLang649(l)} appLocale=${appLocale649(l)} country=${country649(Get.deviceLocale, l)} '
            'telephone=${Get.deviceLocale} '
            // 650d — fuseau réellement vu par l'app (preuve « Dallas » / « Paris »).
            'fuseau=${DateTime.now().timeZoneName} utc${DateTime.now().timeZoneOffset.inMinutes >= 0 ? '+' : ''}${DateTime.now().timeZoneOffset.inMinutes / 60}';
      } else if (op == 'social650') {
        // 650 — la feuille Google / Apple est une fenêtre du système (aucun
        // clic possible ici) : le pilote fournit le jeton à sa place. Tout le
        // reste est le vrai parcours (route serveur, preuve, publication).
        final token = (c['token'] as String?) ?? '';
        final name = (c['name'] as String?) ?? '';
        QuickRequest649Controller.debugSocialProver650 = token.isEmpty
            ? null
            : (String p) async => (idToken: token, name: name);
        res = token.isEmpty ? 'retiré' : 'posé';
      } else if (op == 'att650') {
        // 650 — état de la retenue de la fenêtre « suivi » et événements Meta en attente.
        res = 'retenue=${MetaEventsService.guestHold650} formulaire=${MetaEventsService.shortPathOpen650} '
            'en_attente=${MetaEvents636.instance.pendingCount650} '
            'sur_disque=${MetaEvents636.instance.storedCount650}';
      } else if (op == 'state650') {
        // 650 — ce que le téléphone garde (brouillon, carte mot de passe, rôle).
        final box = GetStorage();
        res = 'brouillon=${QuickRequest649Controller.storedDraft650() != null} '
            'mdp=${box.read('need650_pwd_todo') ?? ''} role=${box.read('user_role') ?? ''} '
            'vu=${box.read('install_seen_v650') ?? ''}';
      } else if (op == 'preview649') {
        // 649 — écran « Demande publiée » avec des valeurs d'exemple (il ne
        // s'atteint sinon qu'après une vraie publication sur le serveur).
        unawaited(Get.to<void>(() => Published649Screen(
              done: Published649(
                postId: 'apercu',
                notified: (c['n'] as num?)?.toInt() ?? 7,
                service: (c['service'] as String?) ?? 'garde',
                accountCreated: true,
                alreadyOnline: c['existing'] == true,
                city: (c['city'] as String?) ?? '',
                country: (c['country'] as String?) ?? '',
                phoneCountry: country649(Get.deviceLocale, LocalizationService.getCurrentLanguageCode()),
              ),
            )));
      }
      File('${dir.path}/hps_ack.txt').writeAsStringSync('$seq $res');
    } catch (e) {
      // pilote de vérification : une erreur ne doit jamais gêner l'app
    } finally {
      busy = false;
    }
  });
}
