// 676 (lot M, PAM) — BANC des écrans « Amis et famille » et « Mon portefeuille » : vrais écrans, faux
// serveur (réponses dans la forme lue dans `friendRoutes.js` et `walletRoutes.js`), aucune donnée réelle.
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;

/// Dates RELATIVES : aucune date en dur.
String _ago(Duration d) => DateTime.now().toUtc().subtract(d).toIso8601String();

Map<String, dynamic> _p(String id, String model, String name, {bool online = false, String spot = '', bool premium = false, String city = 'Paris'}) =>
    <String, dynamic>{
      'id': id, 'model': model, 'name': name, 'avatar': '', 'city': city, 'isOnline': online,
      'pawSpotTier': spot, 'isPremium': premium, 'personIds': <String>[id],
      'lastSeenAt': _ago(const Duration(hours: 3)),
    };

Map<String, dynamic>? friends676(http.Request r,
    {bool none = false, bool plan = true, bool holder = true, bool full = false}) {
  final String p = r.url.path;
  if (p.endsWith('/friends/whoami')) return <String, dynamic>{'id': 'u-test'};
  if (p.endsWith('/friends/diagnose')) {
    return <String, dynamic>{
      'viewerHasPawFollow': true,
      'friendships': none
          ? <dynamic>[]
          : <dynamic>[
              <String, dynamic>{
                'friendshipId': 'f9', 'status': 'pending', 'iAmRequester': false, 'iAmAddressee': true, 'addresseeId': 'u-test',
                'otherId': 'p9', 'otherModel': 'Sitter', 'otherName': 'Camille L.', 'otherExists': true, 'createdAt': _ago(const Duration(hours: 2)),
              },
              <String, dynamic>{
                'friendshipId': 'f8', 'status': 'pending', 'iAmRequester': true, 'iAmAddressee': false, 'requesterId': 'u-test',
                'otherId': 'p8', 'otherModel': 'Owner', 'otherName': 'Hugo R.', 'otherExists': true, 'createdAt': _ago(const Duration(days: 1)),
              },
            ],
    };
  }
  if (p.endsWith('/friends/family/members')) {
    return <String, dynamic>{
      'hasActiveFamilyPlan': plan, 'isHolder': holder, 'remainingSlots': full ? 0 : 3,
      if (!holder) 'holder': <String, dynamic>{'id': 'h1', 'name': 'Camille L.'},
      'members': !plan
          ? <dynamic>[]
          : <dynamic>[
              <String, dynamic>{'id': 'p1', 'name': 'Paul M.', 'role': 'walker', 'avatar': '', 'status': 'active', 'removable': true},
              <String, dynamic>{'id': 'p7', 'name': 'Inès B.', 'role': 'owner', 'avatar': '', 'status': 'pending', 'removable': true},
              if (full)
                for (int i = 0; i < 3; i++)
                  <String, dynamic>{'id': 'q$i', 'name': 'Proche $i', 'role': 'owner', 'avatar': '', 'status': 'active', 'removable': true},
            ],
    };
  }
  if (p.contains('/friends/family/invitations')) {
    return <String, dynamic>{
      'invitations': none ? <dynamic>[] : <dynamic>[<String, dynamic>{'id': 'i1', 'familyOwnerName': 'Camille L.', 'familyOwnerAvatar': ''}],
    };
  }
  if (p.endsWith('/friends/search')) {
    return <String, dynamic>{'users': <dynamic>[<String, dynamic>{'id': 's1', 'role': 'sitter', 'name': 'Léa Martin', 'avatar': ''}]};
  }
  if (p.endsWith('/friends')) {
    return <String, dynamic>{
      'friends': none
          ? <dynamic>[]
          : <dynamic>[
              <String, dynamic>{'id': 'f1', 'status': 'accepted', 'initiatedByMe': true, 'mySharePosition': false, 'theirSharePosition': true,
                'other': _p('p1', 'Walker', 'Paul M.', online: true)},
              <String, dynamic>{'id': 'f2', 'status': 'accepted', 'initiatedByMe': false, 'mySharePosition': true, 'theirSharePosition': false,
                'other': _p('p2', 'Sitter', 'Léa Martin', spot: 'gold', premium: true, city: 'Levallois-Perret')},
            ],
    };
  }
  return null;
}

const String kBooking676 = '6a5007807b1c2d3e4f5a6b7c';

Map<String, dynamic>? wallet676(http.Request r,
    {double balance = 24, double escrow = 24, String cur = 'EUR', double min = 5, bool iban = true, int pending = 0, bool empty = false}) {
  final String p = r.url.path;
  if (p.contains('/wallet/transactions')) {
    return <String, dynamic>{
      'transactions': empty
          ? <dynamic>[]
          : <dynamic>[
              <String, dynamic>{'id': 't1', 'type': 'credit_booking', 'status': 'completed', 'amount': 24, 'currency': cur, 'bookingId': kBooking676,
                'serviceType': 'dog_walking', 'meta': <String, dynamic>{'withdrawable': false}, 'createdAt': _ago(const Duration(hours: 6))},
              <String, dynamic>{'id': 't2', 'type': 'credit_booking', 'status': 'completed', 'amount': 24, 'currency': cur, 'bookingId': '6a5007807b1c2d3e4f5a0001',
                'serviceType': 'dog_walking', 'createdAt': _ago(const Duration(days: 7))},
              <String, dynamic>{'id': 't3', 'type': 'debit_withdrawal', 'status': 'pending', 'amount': 36.5, 'currency': cur, 'withdrawalMethod': 'iban',
                'createdAt': _ago(const Duration(days: 12))},
            ],
    };
  }
  if (p.endsWith('/wallet')) {
    return <String, dynamic>{
      'balance': balance, 'currency': cur, 'pendingWithdrawals': pending, 'pendingAmount': pending * 36.5,
      'pendingEscrowTotal': escrow, 'minWithdrawal': min, 'billingMandateAcceptedAt': _ago(const Duration(days: 40)),
      'billingMandateVersion': '2.4', 'billingMandateCurrentVersion': '2.4',
    };
  }
  if (p.contains('iban')) {
    return <String, dynamic>{'ibanNumberMasked': iban ? 'FR76 •••• 4021' : '', 'ibanHolder': 'Camille D.', 'ibanVerified': iban};
  }
  if (p.endsWith('/bookings/my')) {
    Map<String, dynamic> b(String id, String status, String payout, int days) => <String, dynamic>{
          'id': id, '_id': id, 'status': status, 'paymentStatus': 'paid', 'payoutStatus': payout, 'dayOnly': true,
          'date': _ago(Duration(days: days)), 'serviceType': 'dog_walking', 'petName': 'Rex',
          'owner': <String, dynamic>{'id': 'o1', 'name': 'Julie R.'}, 'walker': <String, dynamic>{'id': 'u-test', 'name': 'Paul M.', 'currency': cur},
          'pricing': <String, dynamic>{'basePrice': 24, 'commission': 6, 'platformFee': 6, 'totalPrice': 30, 'netPayout': 24, 'currency': cur},
          'createdAt': _ago(Duration(days: days + 2)), 'paidAt': _ago(Duration(days: days + 1)),
          if (payout == 'completed') 'payoutCompletedAt': _ago(Duration(days: days)),
        };
    return <String, dynamic>{'bookings': empty ? <dynamic>[] : <dynamic>[b('b1', 'paid', 'pending', 0), b('b2', 'completed', 'completed', 7)]};
  }
  return null;
}

/// L'écran ouvert PAR-DESSUS un autre, comme dans l'app : la flèche de retour existe.
class Pushed676 extends StatefulWidget {
  const Pushed676(this.screen, {super.key});
  final Widget Function() screen;
  @override
  State<Pushed676> createState() => _Pushed676State();
}

class _Pushed676State extends State<Pushed676> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => Navigator.of(context)
        .push(PageRouteBuilder<void>(transitionDuration: Duration.zero, pageBuilder: (_, __, ___) => widget.screen())));
  }

  @override
  Widget build(BuildContext context) => const Scaffold(body: SizedBox(key: Key('derriere676')));
}
