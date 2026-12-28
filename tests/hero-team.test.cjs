const test=require('node:test'),assert=require('node:assert/strict'),T=require('../shared/hero-team.js'),S=require('../shared/pesk-quiz-store.js');
const D='2026-12-30',W='2026-12-28',F={heroBeta:true,heroTeams:[{n:'1모둠',m:[1,2,3,4]},{n:'2모둠',m:[5,6,1]}]};
test('한 주는 월요일부터',()=>{assert.equal(T.weekOf('2026-12-28'),W);assert.equal(T.weekOf('2027-01-03'),W);assert.equal(T.weekOf('2027-01-04'),'2027-01-04');});
test('합치기: 큰 값만, 지난 주 것은 받지 않는다',()=>{
 const a=T.merge({x:1},{w:W,math:5,eng:0,read:2},D);assert.deepEqual(a,{x:1,exped:{w:W,math:5,eng:0,read:2}});
 assert.equal(T.merge(a,{w:W,math:5,eng:0,read:2},D),a);assert.deepEqual(T.merge(a,{w:W,math:3,eng:4,read:0},D).exped,{w:W,math:5,eng:4,read:2});
 assert.equal(T.merge(a,{w:'2026-12-21',math:99},D),a);assert.deepEqual(T.merge(a,{w:'2027-01-04',math:1},'2027-01-05').exped,{w:'2027-01-04',math:1,eng:0,read:0});
});
test('모둠: 한 학생은 한 모둠에만, 두 명 이상만',()=>{assert.deepEqual(T.teams(F.heroTeams),[{n:'1모둠',m:[1,2,3,4]},{n:'2모둠',m:[5,6]}]);assert.deepEqual(T.teams([{n:'혼자',m:[7]}]),[]);assert.deepEqual(T.teams(null),[]);});
test('한 사람은 한 문에 20개까지만 보탠다 — 혼자서는 못 연다',()=>{
 const P={1:{exped:{w:W,math:300,eng:300,read:300}},2:{exped:{w:'2026-12-21',math:40,eng:40,read:40}}};
 let i=T.info(F,P,1,D);assert.deepEqual([i.need,i.gate,i.done,i.enough],[40,{math:20,eng:20,read:20},false,true]);
 P[2].exped={w:W,math:20,eng:5,read:20};P[3]={exped:{w:W,math:0,eng:15,read:0}};
 i=T.info(F,P,4,D);assert.deepEqual([i.done,i.enough,i.joined],[true,false,3]);
 assert.equal(T.info(F,P,4,D,{w:W,math:5}).enough,true,'아직 안 올린 내 것도 센다');
});
test('모둠이 없거나 용사가 꺼져 있으면 꺼짐',()=>{assert.deepEqual(T.info(F,{},9,D),{on:false});assert.deepEqual(T.info({heroTeams:F.heroTeams},{},1,D),{on:false});});
test('섞어 나누기: 모두 한 번씩, 크기 차이는 1 이하',()=>{for(const n of [4,7,23,28]){const s=T.split(Array.from({length:n},(_,i)=>i+1),4);assert.equal(s.flatMap(t=>t.m).sort((a,b)=>a-b).join(),Array.from({length:n},(_,i)=>i+1).join());const z=s.map(t=>t.m.length);assert.ok(Math.max(...z)-Math.min(...z)<=1&&Math.min(...z)>=4);}});
test('반 요약에 원정 개수가 실리고, 없으면 칸도 없다',()=>{assert.deepEqual(S.summaryOf({exped:{w:W,math:1,eng:0,read:0}}).exped,{w:W,math:1,eng:0,read:0});assert.equal('exped' in S.summaryOf({}),false);});
