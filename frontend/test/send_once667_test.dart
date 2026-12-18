// 667 (essai Android, p_77) — « J'ai rendu Rex » ne part qu'UNE fois, même si
// l'écran pas encore relu remontre le bouton ; la fiche restée dessous est
// prévenue de se relire.
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/utils/send_once667.dart';
import 'package:hopetsit/views/booking/widgets/booking_actions0812.dart';

void main() {
  test('second appui après un envoi réussi : rien n’est renvoyé (promeneur, gardien, propriétaire)', () async {
    final once = SendOnce667();
    for (final act in <String>['return', 'pickup', 'confirm_return']) {
      int sends = 0;
      expect(await once.run('bk1', act, () async => sends++), isTrue);
      expect(await once.run('bk1', act, () async => sends++), isFalse);
      expect(sends, 1, reason: act);
      expect(once.wasSent('bk1', act), isTrue);
      // Une autre réservation n'est pas bloquée.
      expect(await once.run('bk2', act, () async => sends++), isTrue);
      expect(sends, 2);
    }
  });

  test('double appui pendant l’envoi : un seul envoi', () async {
    final once = SendOnce667();
    int sends = 0;
    final f1 = once.run('bk', 'return', () async {
      sends++;
      await Future<void>.delayed(const Duration(milliseconds: 20));
    });
    final f2 = once.run('bk', 'return', () async => sends++);
    expect(await f2, isFalse);
    expect(await f1, isTrue);
    expect(sends, 1);
  });

  test('envoi raté : le verrou est libéré, on peut réessayer', () async {
    final once = SendOnce667();
    await expectLater(once.run('bk', 'return', () async => throw Exception('réseau')), throwsException);
    expect(once.wasSent('bk', 'return'), isFalse);
    expect(once.isBusy('bk', 'return'), isFalse);
    int sends = 0;
    expect(await once.run('bk', 'return', () async => sends++), isTrue);
    expect(sends, 1);
  });

  test('fenêtre ouverte (begin sans fin) : un second appui n’ouvre rien', () {
    final once = SendOnce667();
    expect(once.begin('bk', 'return'), isTrue);
    expect(once.begin('bk', 'return'), isFalse);
    once.markSent('bk', 'return');
    once.end('bk', 'return');
    expect(once.begin('bk', 'return'), isFalse, reason: 'déjà parti');
  });

  test('chaque geste réussi prévient la fiche « Mon rendez-vous » restée dessous', () async {
    int seen = 0;
    void l() => seen++;
    BookingActions0812.changed667.addListener(l);
    await BookingActions0812.reload('walker'); // aucun contrôleur enregistré : le compteur bouge quand même
    BookingActions0812.changed667.removeListener(l);
    expect(seen, 1);
    // Le verrou de l'app est le même pour Réservations, le chat et l'accueil.
    expect(BookingActions0812.once667, isA<SendOnce667>());
  });
}
