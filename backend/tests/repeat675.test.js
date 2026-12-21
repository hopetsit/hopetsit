'use strict';
// Données synthétiques. Portefeuille : voir walletRelease675.test.js (vraie base Mongo jetable). Aucun accès à MongoDB, aux paiements ou aux notifications.
const mockQuery = data => ({
  select(){return this;}, session(s){if(!s) throw Error('session');return this;},
  lean:async()=>data, then(resolve){resolve(data);}
});
const mockDB = {rows:[], bookings:{}, balance:0};
jest.mock('../src/models/Booking',()=>({findById:id=>mockQuery(mockDB.bookings[id])}));
jest.mock('../src/utils/logger',()=>({info:jest.fn(),warn:jest.fn()}));
const {matchesBooking675,otherIntentAcceptable661}=require('../src/utils/paymentClaim661');
const {sendCode,markUsed,stepOf}=require('../src/services/handoverCodeSend672');
const {messageIdFor}=require('../src/services/paymentChatMessages667');
const A='a'.repeat(24),B='b'.repeat(24);
describe.each(['sitter','walker'])('%s, même propriétaire et même montant',role=>{
 beforeEach(()=>{
   mockDB.rows=[];mockDB.balance=0;mockDB.fail=false;
   for (const id of [A,B]) mockDB.bookings[id]={_id:id,ownerId:'owner',[role+'Id']:'alex',pricing:{totalPrice:30,currency:'EUR'},
     paymentStatus:'paid',status:'paid',confirmationStatus:'confirmed',handoverCode:id===A?'1234':'5678',airwallexPaymentIntentId:'pi'+id};
 });
 test('paiements croisés et devises',()=>{
   const pi={id:'pi'+A,metadata:{bookingId:A},amount:30,currency:'EUR'};
   expect(matchesBooking675(pi,mockDB.bookings[A],pi.id)).toBe(true);
   expect(matchesBooking675(pi,mockDB.bookings[B],pi.id)).toBe(false);
   expect(otherIntentAcceptable661(pi,mockDB.bookings[B]).ok).toBe(false);
   expect(otherIntentAcceptable661({...pi,currency:'USD'},mockDB.bookings[A]).ok).toBe(false);
   expect(otherIntentAcceptable661({...pi,amount:31},mockDB.bookings[A]).ok).toBe(false);
   expect(messageIdFor(A,'payment_confirmed').toString()).not.toBe(messageIdFor(B,'payment_confirmed').toString());
 });
 test('deux remises dans le même chat, retour et carte déjà utilisée',async()=>{
   const msgs=[],conv={_id:'conv'};
   const filter=q=>msgs.filter(m=>['bookingId','step','status'].every(k=>m.metadata[k]===q['metadata.'+k]));
   const deps={Booking:require('../src/models/Booking'),Conversation:{findOne:()=>({sort:async()=>conv}),findById:()=>mockQuery(conv),updateOne:async()=>{}},
    firstName:async()=>({name:'Sam',lang:'fr'}),sendNotification:async()=>{},emitter:{emitChatMessage(){}},
    Message:{findOne:q=>mockQuery(filter(q)[0]),find:q=>mockQuery(filter(q)),findById:id=>mockQuery(msgs[id]),
      create:async doc=>{const m={...doc,_id:String(msgs.length)};msgs.push(m);return m;},
      updateMany:async(q,u)=>q._id.$in.forEach(i=>{msgs[i].metadata.status=u.$set['metadata.status'];})}};
   const send=id=>sendCode({bookingId:id,userId:'owner',userRole:'owner'},deps);
   for(const id of [A,B]){mockDB.bookings[id].confirmationStatus='awaiting_start';await send(id);}
   expect((await send(A)).already).toBe(true);expect(msgs).toHaveLength(2);
   await markUsed(A,'pickup',deps);
   expect(msgs[0].metadata.status).toBe('used');expect(msgs[1].metadata.status).toBe('active');
   Object.assign(mockDB.bookings[A],{confirmationStatus:'in_progress',handover:{pickupProviderAt:new Date()}});
   await send(A);expect(msgs[2].metadata).toMatchObject({bookingId:A,step:'return',code:'1234'});
   expect(msgs[1].metadata).toMatchObject({bookingId:B,step:'pickup',code:'5678'});
   mockDB.bookings[A].confirmationStatus='confirmed';expect(stepOf(mockDB.bookings[A])).toBe('');
 });
});
