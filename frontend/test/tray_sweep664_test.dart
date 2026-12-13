// 664 — « une fois l'action faite, la notification est lue » : elle quitte aussi la barre du téléphone,
// celle qui reste à traiter y reste.
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/controllers/notifications_controller.dart';
import 'package:hopetsit/models/app_notification_model.dart';

AppNotificationModel _n(String id, String title, String body, {bool read = false}) => AppNotificationModel.fromJson(<String, dynamic>{
      'id': id, 'type': 'application_new', 'title': title, 'body': body, 'data': <String, dynamic>{},
      'recipientRole': 'owner', 'recipientId': 'o', 'createdAt': '2026-12-13T10:00:00.000Z', if (read) 'readAt': '2026-12-13T11:00:00.000Z',
    });

void main() {
  test('seules les notifications lues quittent la barre du téléphone', () {
    final r = NotificationsController.traySweep664([
      _n('a', 'Ta demande est publiée', '1 gardien prévenu', read: true),
      _n('b', 'Ton prix est accepté', 'Paul · Payer 9 €'),
    ]);
    expect(r.ids, {'a'});
    expect(r.contents, [(title: 'Ta demande est publiée', body: '1 gardien prévenu')]);
  });

  test('même texte lu et non lu : celle à traiter reste affichée', () {
    final r = NotificationsController.traySweep664([
      _n('a', 'Nouveau candidat', 'Pour ta promenade', read: true),
      _n('b', 'Nouveau candidat', 'Pour ta promenade'),
    ]);
    expect(r.ids, {'a'});
    expect(r.contents, isEmpty);
  });

  test('rien de lu : rien à retirer', () {
    expect(NotificationsController.traySweep664([_n('b', 'x', 'y')]).ids, isEmpty);
  });
}
