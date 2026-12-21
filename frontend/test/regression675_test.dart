import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/friend_controller.dart';
import 'package:hopetsit/controllers/pawspot_controller.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/utils/access667.dart';
import 'package:hopetsit/utils/pending_actions675.dart';

class _Api extends Fake implements ApiClient {
  final calls = <String>[];
  Map<String,dynamic> benefits = {};
  @override
  Future<dynamic> post(String endpoint,{Map<String,dynamic>? queryParameters,Object? body,
    Map<String,String>? headers,bool requiresAuth=false}) async {
    expect(requiresAuth,isTrue);
    calls.add(endpoint);
    return {'mode':'existing_user','spot':{'id':'spot1','lat':48.8,'lng':2.3}};
  }
  @override
  Future<dynamic> get(String endpoint,{Map<String,dynamic>? queryParameters,
    Map<String,String>? headers,bool requiresAuth=false}) async {
    if(endpoint=='/users/me/benefits') return benefits;
    return {'invitations':[], 'members':[], 'friendships':[], 'hasActiveFamilyPlan':true};
  }
}
void main() {
  late _Api api;
  setUp(() {api=_Api();Get.put<ApiClient>(api);});
  tearDown(() {Get.reset();});
  test('Amitié et famille indépendantes, un POST par double appui',() async {
    final c=FriendController();
    await Future.wait([for(var i=0;i<2;i++) c.sendRequest('A','sitter')]);
    await Future.wait([for(var i=0;i<2;i++) c.addFamilyMember(userId:'A',userRole:'sitter')]);
    await Future.wait([for(var i=0;i<2;i++) c.acceptFamilyInvitation('inv')]);
    await Future.wait([for(var i=0;i<2;i++) c.addFamilyMemberByEmail('test@example.invalid')]);
    expect(api.calls,['/friends/request','/friends/family/invite-member',
      '/friends/family/invitation/inv/accept','/friends/family/invite-by-email']);
  });
  test('Nouvel essai après échec',() async {
    final p=PendingActions675<int>();
    await expectLater(p.run('A',() async=>throw StateError('offline')),throwsStateError);
    expect(await p.run('A',() async=>7),7);
  });
  test('Famille et Premium activent des droits distincts',() async {
    final c=PawSpotController();
    api.benefits={'familyActive':true};
    expect(await c.refreshBenefits(),false);
    expect(c.followActive.value,true);
    api.benefits={'premiumActive':true};
    expect(await c.refreshBenefits(),true);
    expect(c.followActive.value,true);
    api.benefits={};expect(await c.refreshBenefits(),false);
    expect(c.followActive.value,false);
  });
  test('PawSpot double publication',() async {
    final c=PawSpotController();
    await Future.wait([for(var i=0;i<2;i++) c.create(type:'chill',name:'Parc',lat:48.8,lng:2.3)]);
    expect(api.calls,['/pawspots']);expect(c.spots.length,1);
  });
  test('Pas de cadeau expiré ni de jour perdu par arrondi',(){
    final t=DateTime.utc(2026,12,21);
    final old=t.subtract(const Duration(minutes:1)).toIso8601String();
    expect(accesses667({'accesses':[{'key':'family','origin':'gift','endsAt':old}]},now:t),isEmpty);
    expect(accesses667({'familyActive':true,'familyExpiry':old},now:t),isEmpty);
    expect(accesses667({'pawspotExpiry':t.add(const Duration(seconds:35)).toIso8601String()},now:t).single.daysLeft,1);
  });
}
