'use strict';
const mockTransport = jest.fn();
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({sendEachForMulticast: mockTransport}) }));
jest.mock('../src/sockets/emitter', () => ({}));
jest.mock('../src/services/emailService', () => ({}));
jest.mock('../src/utils/logger', () => ({ info: jest.fn(), warn: jest.fn(), error: jest.fn() }));
const { sendPushForTest675: push } = require('../src/services/notificationSender');
const { expiredToken } = require('../src/services/pushBatch675');
const ok = ({tokens}) => ({responses: tokens.map(()=>({success:true})),successCount:tokens.length});
beforeEach(() => mockTransport.mockReset().mockImplementation(ok));
test('absence de destinataire', async () => {
  expect((await push([], 'a','b',{})).skipped).toBe(true);
  expect(mockTransport).not.toHaveBeenCalled();
});
test('un échec iOS ne bloque pas Android et le lot générique', async () => {
  mockTransport.mockRejectedValueOnce(new Error('private'));
  const r = await push(['a','b'],'A','B',{}, {badge:2,badgeTokens:['a'],generic:{tokens:['c'],title:'C',body:'D'}});
  expect(r.results.map(x=>x.success)).toEqual([false,true,true]);
  expect(r.results[0].code).toBe('transport_error');
  expect(mockTransport.mock.calls[2][0].notification.body).toBe('D');
  expect(mockTransport.mock.calls[1][0].android.notification.channelId).toBe('hopetsit_default_v2');
  expect(r.successCount).toBe(2);
});
test('1001 appareils et défaillance au milieu', async () => {
  mockTransport.mockImplementationOnce(ok).mockRejectedValueOnce({code:'messaging/internal-error'});
  const r=await push(Array.from({length:1001},(_,i)=>'t'+i),'a','b',{});
  expect(mockTransport.mock.calls.map(x=>x[0].tokens.length)).toEqual([500,500,1]);
  expect(r.results[500].code).toBe('messaging/internal-error');
  expect(r.successCount).toBe(501);
  expect(r.failureCount).toBe(500);
});
test('réponse partielle et indices conservés', async () => {
  mockTransport.mockResolvedValueOnce({responses:[{success:true}]});
  const r=await push(['a','b'],'A','B',{});
  expect(r.results[1]).toMatchObject({token:'b',code:'no_response',success:false});
});
test('un appareil déjà connecté ne reçoit pas aussi le texte générique',async()=>{
  await push(['a'],'A','B',{}, {generic:{tokens:['a'],title:'C',body:'D'}});
  expect(mockTransport).toHaveBeenCalledTimes(1);
});
test('Android récent reçoit les données et iOS garde son alerte riche',async()=>{
  const t=['a','b'];
  t.platformByToken=new Map([['a','android'],['b','ios']]);
  t.buildByToken=new Map([['a',674],['b',674]]);
  await push(t,'A','B',{}, {rich:{data:{route:'booking'},ttlSec:60}});
  const [android,ios]=mockTransport.mock.calls.map(x=>x[0]);
  expect(android.notification).toBeUndefined();
  expect(android.data.body).toBe('B');
  expect(ios.apns.payload.aps['mutable-content']).toBe(1);
});
test.each([['invalid-argument',false],['internal-error',false],['invalid-registration-token',true],['registration-token-not-registered',true]])('purge %s', (suffix,expected)=>{
  expect(expiredToken('messaging/'+suffix)).toBe(expected);
});
