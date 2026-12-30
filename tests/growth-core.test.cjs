const test=require('node:test'),assert=require('node:assert/strict');
const G=require('../shared/growth-core.js'),N=require('../shared/note-core.js'),P=require('../shared/record-phrases.js');
const note=(date,text,tags)=>({key:'n|'+date,kind:'note',date,text,tags:tags||[N.COMP],nums:[1]});
const obs=(date,types,text)=>({key:'o|'+date,kind:'obs',id:date,date,text,types,tags:[N.COMP],nums:[1]});
test('처음과 나중: 다툼이 줄고, 선생님이 본 모습이 바뀐다',()=>{
 const g=G.read({from:'2026-03-01',quickLog:[{d:'2026-04-01',v:'help'},{d:'2026-11-30',v:'good'}],entries:[obs('2026-04-02',['physical'],'등을 때림'),obs('2026-05-02',['verbal'],'놀림'),note('2026-09-10','넘어진 친구를 도와줌'),note('2026-12-01','친구를 도와 짐을 거들어 줌')],survey:{from:'3월 말',to:'12월 초',up:['혼자 남는 일이 줄었어요'],down:[]}});
 assert.deepEqual(g.up.map(x=>x.src),['teacher','teacher','survey']);assert.match(g.up[0].text,/「도움 필요」에서 「잘 지냄」으로/);assert.match(g.up[1].text,/2번에서 0번으로 줄/);assert.equal(g.down.length,0);
 assert.equal(g.steady[0].name,'배려');assert.equal(g.steady[0].count,2);assert.equal(g.good.length,2);
});
test('기간이 짧거나 기록이 적으면 견주지 않는다. 지난 학년도 기록은 보지 않는다',()=>{
 const g=G.read({from:'2026-03-01',entries:[obs('2026-12-01',['physical'],'밀침'),obs('2026-12-05',['physical'],'밀침'),note('2025-12-05','친구를 도와줌')]});
 assert.equal(g.up.length+g.down.length,0);assert.equal(g.good.length,0);
 assert.equal(G.read({quickLog:[{d:'2026-12-01',v:'good'}]}).up.length,0);
});
test('문장 후보는 선생님 기록에서만, 이름 없이, 다른 아이가 쓴 문장은 빼고 만든다',()=>{
 const g=G.read({entries:[note('2026-06-01','하늘이가 다온이를 도와 청소를 끝까지 함'),note('2026-10-01','모둠 활동에서 친구의 말을 끝까지 듣고 함께 완성함'),obs('2026-05-02',['verbal'],'친구를 놀림')],survey:{from:'a',to:'b',up:['서로 고른 친구가 새로 생겼어요: 다온'],down:[]}});
 const o={names:['김하늘','박다온'],self:'김하늘',taken:new Map(),max:6},c=G.sentences(g,o);assert.ok(c.length>=5);assert.equal(c.filter(x=>x.kind==='own').length,2);
 c.forEach(x=>{assert.doesNotMatch(x.t,/하늘|다온|놀림|고른 친구/);assert.match(x.t,/\.$/);});assert.ok(c.some(x=>/^친구를 도와 청소를 끝까지 함\.$/.test(x.t)),JSON.stringify(c.map(x=>x.t)));
 const bank=c.find(x=>x.kind==='bank'),again=G.sentences(g,{...o,taken:new Map([[P.norm(bank.t),2]])});assert.ok(!again.some(x=>x.t===bank.t));
 assert.doesNotMatch(G.source(g),/놀림|고른/);assert.match(G.source(g),/^6월 1일/);
});
test('기록이 없으면 지어내지 않는다',()=>{const g=G.read({entries:[]});assert.deepEqual(G.sentences(g,{names:[]}),[]);assert.equal(G.source(g),'');});
