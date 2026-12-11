import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/services/open_on_prefs_3110.dart';

void main() {
  int? d({
    OpenOnChoice3110 choice = OpenOnChoice3110.auto,
    String role = 'owner',
    int todo = 0,
    int current = 0,
    bool link = false,
    bool onTop = false,
    bool map = false,
  }) =>
      openOnDecide3110(
        choice: choice,
        lastTab: null,
        deepLinkPending: link,
        routeOnTop: onTop,
        mapRequested: map,
        currentTab: current,
        role: role,
        todoCount: todo,
      );

  test('Automatique : une action en attente → Réservations, pour les 3 profils', () {
    expect(d(role: 'owner', todo: 1), 3);
    expect(d(role: 'sitter', todo: 2), 3);
    expect(d(role: 'walker', todo: 1), 3);
  });
  test('Automatique : sans action, les 3 profils → Accueil, JAMAIS la PawMap (Daniel 11/12) ; déjà sur l’Accueil = rien', () {
    expect(d(role: 'sitter'), isNull);
    expect(d(role: 'walker'), isNull);
    expect(d(role: 'owner'), isNull);
    expect(d(role: 'owner', current: 2), 0);
    expect(d(role: 'sitter', current: 2), 0);
    expect(d(role: 'walker', current: 2), 0);
    expect(openOnAuto661(role: 'walker', todoCount: 0), 0);
    expect(openOnAuto661(role: 'sitter', todoCount: 0), 0);
  });
  test('une notification ou un lien gagne toujours', () {
    expect(d(role: 'walker', todo: 3, link: true), isNull);
    expect(d(role: 'walker', onTop: true), isNull);
    expect(d(role: 'owner', todo: 1, map: true), isNull);
  });
  test('le choix explicite de la personne prime sur « Automatique »', () {
    expect(d(choice: OpenOnChoice3110.home, role: 'walker', todo: 2), isNull);
    expect(d(choice: OpenOnChoice3110.pawmap, role: 'owner', todo: 2), 2);
    expect(d(choice: OpenOnChoice3110.chat, role: 'sitter'), 1);
  });
  test('défaut = Automatique ; « Accueil » déjà choisi reste « Accueil »', () {
    expect(OpenOnChoice3110.fromCode(null), OpenOnChoice3110.auto);
    expect(OpenOnChoice3110.fromCode('home'), OpenOnChoice3110.home);
  });
}
