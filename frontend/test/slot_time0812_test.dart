import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/models/booking_model.dart';

void main() {
  final cases = <String, (int, int)?>{
    '8:00 PM': (20, 0),
    '8:00PM': (20, 0),
    '8 pm': (20, 0),
    '12:30 AM': (0, 30),
    '12:00 PM': (12, 0),
    '10:00 AM': (10, 0),
    '20:00': (20, 0),
    '20h00': (20, 0),
    '20 h': (20, 0),
    '20h': (20, 0),
    'morning': null,
    '': null,
  };
  cases.forEach((slot, want) {
    test('créneau « $slot »', () {
      expect(BookingModel.slotTime0812(slot), want);
    });
  });
  test('plage 12 h : fin = 2e heure', () {
    expect(BookingModel.slotTime0812('9:00 AM - 11:30 AM', occurrence: 1), (11, 30));
    expect(BookingModel.slotTime0812('14:00 – 16:00', occurrence: 1), (16, 0));
  });
}
