'use strict';
const {withoutViewer,friendshipsPreferredFirst}=require('../src/utils/friendshipOrder589');
const {respondDecision}=require('../src/utils/pawfollowRespond599');
const {isOfferedOnlyPerson,isPaidActivePerson}=require('../src/utils/paidSubscription0612');
const {REWARDS,rewardById}=require('../src/services/pawPointsCatalog607');
test('PawMap masque mes profils secondaires',()=>{
 expect(withoutViewer([{id:'a'},{roles:[{id:'b'}]},{personIds:['a']},{id:'c'}],['a','b'])).toEqual([{id:'c'}]);
});
test('amitié récente prioritaire entre deux profils',()=>{
 expect(friendshipsPreferredFirst([{updatedAt:10},{updatedAt:20}])[0].updatedAt).toBe(20);
});
test.each([['a','pending',false],['b','pending',true],['c','pending',false],['b','accepted',false]])('suivi ami %s %s',(id,status,ok)=>{
 const conversation={friendChat:true,participants:[{userId:'a'},{userId:'b'}]};
 expect(respondDecision({conversation,myIds:[id,'other'],message:{type:'pawfollow_request',senderId:'a',metadata:{status}}}).ok).toBe(ok);
});
const now=new Date('2026-12-21T11:00:00Z'),end=new Date('2027-01-01T11:00:00Z');
test.each(['familyExpiry','pawspotExpiry','premiumExpiry','currentPeriodEnd'])('droit %s • cadeau, achat, expiration, remboursement',field=>{
 const gift={[field]:end,history:[{expiresAt:end,paymentProvider:'pawpoints'}]};
 expect(isOfferedOnlyPerson([gift,{[field]:end}],now)).toBe(true);
 expect(isPaidActivePerson([gift],now)).toBe(false);
 expect(isOfferedOnlyPerson([gift],end)).toBe(false);
 const paid={[field]:end,payments:[{periodEnd:end,paymentProvider:'airwallex',amount:10}]};
 expect(isPaidActivePerson([gift,paid],now)).toBe(true);
 paid.payments[0].refundedAt=now;expect(isPaidActivePerson([gift,paid],now)).toBe(false);
});
test('PawSpot 7 jours et solde nécessaire',()=>{
 expect(rewardById('sub_days_ps_7')).toMatchObject({days:7,cost:4000,plan:'pawspot'});
 expect(rewardById('unknown')).toBeNull();
});
test('récompenses uniques avec 9 textes et coût positif',()=>{
 expect(new Set(REWARDS.map(r=>r.id)).size).toBe(REWARDS.length);
 for(const r of REWARDS){
   expect(r.cost).toBeGreaterThan(0);
   for(const l of 'fr en es it de pt ko ja pl'.split(' ')) expect(r.t[l]?.trim()).toBeTruthy();
 }
});
