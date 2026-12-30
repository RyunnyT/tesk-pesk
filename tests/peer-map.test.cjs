const test=require('node:test'),assert=require('node:assert/strict'),M=require('../shared/peer-map.js'),R=require('../shared/peer-relations.js'),S=require('../shared/peer-survey.js');
/* 지어낸 반: 1~4 친한 무리, 5~7 친한 무리, 8 아무도 고르지 않음, 9·10 다툼, 11·12 짝 */
const roster=Array.from({length:12},(_,i)=>({num:i+1,name:'학생'+(i+1)}));
const row=(n,play,o={})=>({studentNum:n,categories:{study:[],play,support:[],leader:o.leader||[],aspire:o.aspire||[],discomfort:o.bad||[]},reflection:o.self||{},trouble:o.trouble||{}});
const rows=[row(1,[2,3,4],{leader:[5]}),row(2,[1,3,4],{self:{leftOut:4,belonging:1}}),row(3,[1,2,4]),row(4,[1,2,3]),row(5,[6,7]),row(6,[5,7],{leader:[5]}),row(7,[5,6],{leader:[1]}),
 row(8,[1],{aspire:[11],self:{belonging:4,request:'선생님과 따로 이야기하고 싶어요'}}),row(9,[11],{bad:[10],trouble:{10:{what:[S.TROUBLE[4]],often:'자주',help:'',note:''}}}),row(10,[12],{bad:[9],trouble:{9:{what:[S.TROUBLE[2]],often:'자주',help:'당분간 떨어져 있고 싶어요',note:''}}}),row(11,[12],{aspire:[8]}),row(12,[11])];
const res=R.analyze(rows,roster),base={res,rows,today:'2026-12-30',obs:[{a:5,b:11,negative:1,last:'2026-12-20'},{a:3,b:12,negative:1,last:'2026-04-02'}],quick:n=>n===7?'help':''},o=M.overview(base);
const seq=()=>{let s=7;return()=>(s=(s*16807)%2147483647)/2147483647;};
test('무리와 살펴볼 아이를 까닭과 함께 찾는다',()=>{
 assert.deepEqual(o.circles,[[1,2,3,4],[5,6,7]]);const why=n=>o.care.find(c=>c.num===n)?.why.join('/')||'';
 assert.match(why(8),/이 아이를 고른 친구가 없어요/);assert.match(why(8),/스스로는 괜찮다고/);assert.match(why(2),/스스로는 혼자라고/);assert.match(why(7),/도움 필요/);assert.equal(why(3),'');
 assert.deepEqual(o.asks.map(a=>a.num),[8,10]);assert.deepEqual(o.first.map(f=>[f.num,f.peer]),[[10,9]]);
});
test('불편한 사이는 짝으로 모으고, 오래된 다툼은 약하게 본다',()=>{
 const t=(a,b)=>o.tense.find(p=>p.a===a&&p.b===b);assert.equal(t(9,10).level,3);assert.deepEqual(t(9,10).from,[9,10]);assert.deepEqual(t(9,10).why,['놀이 규칙·약속','때리거나 밂']);
 assert.equal(t(5,11).level,3);assert.equal(t(3,12).level,1);
});
test('지도 자리는 늘 같고, 이름이 겹치지 않고, 그림 안에 있다',()=>{
 const nums=roster.map(s=>s.num),p=M.layout(nums,o.links),q=M.layout(nums,o.links);assert.deepEqual([...p],[...q]);
 const l=[...p.values()];l.forEach((a,i)=>{assert.ok(a.x>=0&&a.x<=720&&a.y>=0&&a.y<=470);l.slice(i+1).forEach(b=>assert.ok(Math.abs(a.x-b.x)>=60||Math.abs(a.y-b.y)>=36));});
 const d=(a,b)=>Math.hypot(p.get(a).x-p.get(b).x,p.get(a).y-p.get(b).y);assert.ok(d(1,2)<d(1,6));
});
test('모둠 추천: 불편한 사이는 떼고, 혼자인 아이 곁에 한 명, 무리는 나누고, 이끄는 아이는 고르게',()=>{
 for(let i=0;i<5;i++){const c={nums:roster.map(s=>s.num),mode:'size',value:4,...o,alone:[8],leaders:[1,5,12],warm:[],apart:[[1,6]]},rnd=seq();for(let k=0;k<i;k++)rnd();const t=M.team(c,rnd),at=n=>t.groups.findIndex(g=>g.includes(n));
  assert.deepEqual(t.groups.map(g=>g.length),[4,4,4]);assert.deepEqual(t.groups.flat().sort((a,b)=>a-b),c.nums);
  [[9,10],[5,11],[1,6]].forEach(([a,b])=>assert.notEqual(at(a),at(b)));assert.equal(at(8),at(11));assert.equal(t.notes.find(n=>n.num===8).why,'서로 친해지고 싶은 친구');assert.deepEqual(t.clash,[]);
  assert.equal(new Set([1,5,12].map(at)).size,3);t.groups.forEach(g=>assert.ok(g.filter(n=>n<=4).length<=2));}
 assert.equal(M.explain({...o,alone:[]},[[9,10]]).clash.length,1);assert.deepEqual(M.team({nums:[],mode:'size',value:4}).groups,[]);
});
test('지난 조사와 견주기: 좋아진 점과 더 볼 점, 답하지 않은 조사는 견주지 않는다',()=>{
 const was=rows.map(r=>r.studentNum===11?row(11,[5],{self:{leftOut:4,voice:3}}):r),now=rows.map(r=>r.studentNum===11?row(11,[12],{self:{leftOut:2,voice:2}}):r),A=R.analyze(now,roster),B=R.analyze(was,roster),of=(l,n)=>l.find(r=>r.studentNum===n);
 const c=M.change(11,{res:A,row:of(now,11)},{res:B,row:of(was,11)},n=>'학생'+n);assert.deepEqual(c.up,['서로 고른 친구가 새로 생겼어요: 학생12','혼자 남는 일이 줄었어요']);assert.deepEqual(c.down,['생각을 편하게 말하는 때가 줄었어요']);
 assert.match(M.change(11,{res:A,row:null},{res:B,row:of(was,11)},String).note[0],/견주지 않았어요/);
});
