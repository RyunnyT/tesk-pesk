const test=require('node:test'),assert=require('node:assert/strict');
const N=require('../shared/note-core.js'),O=require('../shared/observation-core.js');
const maker=()=>{const r={};return [r,n=>r[n]||=({notes:[],fields:{}})];};
test('여러 아이에게 함께 적은 한 줄은 한 덩어리로 보이고, 고치면 모두 바뀐다',()=>{
 const [r,en]=maker();N.add(en,{nums:[1,2],date:'2026-05-14',text:'의견을 모음',tags:['comprehensive']},1000);
 let l=N.entries(r,[],{date:'2026-05-14'});assert.equal(l.length,1);assert.deepEqual(l[0].nums,[1,2]);assert.deepEqual(N.counts(r,[],'2026-05'),{'2026-05-14':1});
 N.edit(en,l[0],{nums:[2,3],date:'2026-05-14',text:'살을 붙임',tags:['comprehensive']},2000);
 assert.equal(r[1].notes.length,0);assert.equal(r[2].notes[0].text,'살을 붙임');assert.equal(r[3].notes[0].text,'살을 붙임');
 l=N.entries(r,[],{date:'2026-05-14'});N.remove(en,l[0]);assert.equal(r[2].notes.length+r[3].notes.length,0);
});
test('어느 칸인지, 친구 사이 일인지 알아본다',()=>{
 const a=N.read('학급 회의에서 의견이 갈리자 두 의견을 합쳐 보자고 함',[]);assert.deepEqual(a.areas,['comprehensive','cea_auto_club']);assert.ok(!a.trouble);
 assert.ok(N.read('쉬는 시간에 친구의 등을 때림',[]).trouble);
});
test('다툼은 학생부 문장으로 바꾸지 않고, 이름은 가린다',()=>{
 assert.equal(N.own('친구의 등을 때림',['김가람']),'');assert.doesNotMatch(N.own('가람이가 넘어진 친구를 도와줌',['김가람']),/가람/);
});
test('관찰 기록은 고른 칸을 지키고, 모르는 칸은 버린다',()=>{
 const e=O.normalize({date:'2026-05-14',text:'사과함',areas:['cea_career','x'],students:[{num:1,role:'involved'}]},{roster:[{num:1,name:'김가람'}]});assert.deepEqual(e.areas,['cea_career']);
});
