'use strict';
const mockState={};
const mockChain = x=>({select(){return this;},lean:async()=>x,then:r=>r(x)});
const mockModel = role=>({
 findById:()=>mockChain({_id:role,pawPoints:100,email:'test@example.invalid'}),
 findOne:()=>mockChain({_id:role,pawPoints:100,pawPointsSpendable:50}),
 findByIdAndUpdate:(_,op)=>{mockState.delta=op.$inc;return mockChain({pawPoints:100+op.$inc.pawPoints});},
 updateOne:async()=>({})
});
jest.mock('../src/models/Owner',()=>mockModel('owner'));
jest.mock('../src/models/Sitter',()=>mockModel('sitter'));
jest.mock('../src/models/Walker',()=>mockModel('walker'));
jest.mock('../src/models/UserSubscription',()=>({
 findOne:q=>mockChain(q.userId?.$in?.includes(mockState.premium)?{_id:'sub'}:null)
}));
jest.mock('../src/services/pins618',()=>({maybeRecordFirstPackLeader:async()=>{}}));
jest.mock('../src/utils/logger',()=>({info:jest.fn(),warn:jest.fn()}));
const p=require('../src/services/pawPointsService');
test.each(['owner','sitter','walker'])('points %s standard et Premium sur profil frère',async role=>{
  const opts={role,userId:role,points:10,skipLog:true,reason:'spot created'};
  mockState.premium=null;
  expect((await p.awardPointsDetailed(opts)).credited).toBe(10);
  mockState.premium=role==='owner'?'walker':'owner';
  expect((await p.awardPointsDetailed(opts)).credited).toBe(20);
  expect(mockState.delta).toEqual({pawPoints:20,pawPointsSpendable:20});
});
test('seuils et attribution des points PawSpot',()=>{
 for(const level of p.LEVELS) expect(p.levelFor(level.min)).toBe(level);
 expect(p.isGoldCreator(p.GOLD_CREATOR_MIN-1)).toBe(false);
 expect(p.isGoldCreator(p.GOLD_CREATOR_MIN)).toBe(true);
 expect(p.logKeyFromReason('spot created')).toBe('spotCreated');
 expect(p.logKeyFromReason('spot photo')).toBe('photoAdded');
});
