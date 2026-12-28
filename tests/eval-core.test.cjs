// 과정평가 계산과 통지표 문장 (shared/eval-core.js)
const test=require('node:test'),assert=require('node:assert/strict');
const E=require('../shared/eval-core.js');
const kids=[{num:1,name:'김하나'},{num:2,name:'이두리'},{num:3,name:'박세찬'}];
const item=E.normalizeItem({id:'i1',year:2026,sem:1,subj:'수학',unit:'5. 분수의 덧셈',element:'분모가 다른 분수의 덧셈하기',seq:1,
  levels:[{k:'h',label:'잘함',text:'분모가 다른 분수의 덧셈을 정확하게 계산할 수 있다.'},{k:'m',label:'보통',text:'분모가 다른 분수의 덧셈을 대체로 계산한다'},{k:'l',label:'노력 필요',text:'도움을 받아 통분을 익혀 가고 있음'}],
  phrases:[{id:'p1',btn:'통분을 스스로 함',text:'분모가 다른 분수를 스스로 통분함'},{id:'p2',btn:'과정을 설명함',text:'계산 과정을 친구에게 차근차근 설명한다.'}]});
const round=(id,date,marks,itemId='i1')=>({id,itemId,date,marks,u:'2026-05-01T00:00:00Z'});

test('문장 끝을 통지표 문체로 바꾼다',()=>{
  const cases={'분수를 계산할 수 있다.':'분수를 계산함','글을 읽을 수 있다':'글을 읽음','작품을 만들 수 있다':'작품을 만듦','문제를 풀 수 있다':'문제를 풂','글을 쓸 수 있다':'글을 씀','친구의 말을 들을 수 있다':'친구의 말을 들음',
    '차근차근 설명한다':'차근차근 설명함','작품을 만든다.':'작품을 만듦','문제를 푼다':'문제를 풂','책을 읽는다':'책을 읽음','말을 귀 기울여 듣는다':'말을 귀 기울여 들음','친구를 돕는다':'친구를 도움','시를 짓는다':'시를 지음',
    '이유를 찾는다':'이유를 찾음','포기하지 않는다':'포기하지 않음','어려움이 있다':'어려움이 있음','설명이 자연스럽다':'설명이 자연스러움','생각이 깊다':'생각이 깊음','태도가 바르다':'태도가 바름','표현이 좋습니다':'표현이 좋음','바르게 계산합니다':'바르게 계산함',
    '끝까지 해냈다':'끝까지 해냈음','원리를 안다':'원리를 앎','순서를 알 수 있다':'순서를 앎','예를 들 수 있다':'예를 듦','스스로 함':'스스로 함','작품을 만듦':'작품을 만듦','덧셈하기':'덧셈함','실험을 이끈다':'실험을 이끎','노래를 부른다':'노래를 부름','내용을 이해하였다':'내용을 이해하였음'};
  for(const [a,b] of Object.entries(cases))assert.equal(E.toNoun(a),b,a);
  assert.equal(E.toSentence('바르게 계산한다. 이유를 설명할 수 있다.'),'바르게 계산함. 이유를 설명함.');
  assert.equal(E.toSentence(''),'');
});
test('기준이 없으면 평가 요소로 단계마다 다른 초안을 만든다',()=>{
  const i=E.normalizeItem({subj:'수학',element:'분수의 덧셈하기'});
  assert.deepEqual(i.levels.map(l=>l.label),['잘함','보통','노력 필요']);
  assert.equal(i.levels[0].text,'분수의 덧셈을 스스로 정확하게 함.');
  assert.equal(new Set(i.levels.map(l=>l.text)).size,3);
  const n=E.normalizeItem({subj:'국어',element:'발표 태도'});
  assert.equal(n.levels[2].text,'도움을 받으며 발표 태도를 익혀 가고 있음.');
  assert.equal(E.normalizeItem({element:'지도를 읽고 설명할 수 있다'}).levels[0].text,'지도를 읽고 설명함.');
});
test('시기에서 학기를 읽는다',()=>{
  assert.equal(E.semFromWhen('4월'),1);assert.equal(E.semFromWhen('9~10월'),2);assert.equal(E.semFromWhen('2학기 초'),2);assert.equal(E.semFromWhen('12월 1주'),2);assert.equal(E.semFromWhen('수시'),0);
  assert.equal(E.semOf('2026-08-31'),1);assert.equal(E.semOf('2027-01-05'),2);
});
test('누르기: 같은 단계를 다시 누르면 지워지고, 나머지 채우기는 누른 학생과 결석을 건드리지 않는다',()=>{
  let m={};
  m=E.setLevel(m,1,'h','김하나');m=E.togglePhrase(m,1,'p1','김하나');m=E.setLevel(m,2,E.ABSENT,'이두리');
  assert.deepEqual([m[1].l,m[1].p],['h',['p1']]);
  const r=E.fillRest(m,kids,'m');
  assert.equal(r.count,1);assert.equal(r.marks[1].l,'h');assert.equal(r.marks[2].l,'x');assert.equal(r.marks[3].l,'m');
  assert.equal(E.setLevel(m,1,'h','김하나')[1].l,'');
  assert.deepEqual(E.setLevel(m,1,E.ABSENT,'김하나')[1].p,[],'결석이면 문장도 지운다');
  const t=E.tally(item,{marks:r.marks},kids);assert.deepEqual([t.done,t.absent,t.none,t.by.h,t.by.m,t.phrased],[2,1,0,1,1,1]);
  // 문장만 누른 학생도 단계는 채워진다
  const only=E.fillRest(E.togglePhrase({},3,'p2','박세찬'),kids,'m').marks[3];assert.deepEqual([only.l,only.p],['m',['p2']]);
});
test('통지표 문장: 문장 버튼이 있으면 그 문장, 없으면 단계 문장. 누르지 않은 내용은 넣지 않는다',()=>{
  const rs=[round('r1','2026-05-02',{1:{l:'h',p:['p1','p2'],nm:'김하나'},2:{l:'m',p:[],nm:'이두리'},3:{l:'x',p:[],nm:'박세찬'}})];
  const a=E.compose([item],rs,kids[0]);
  assert.equal(a.text,'분모가 다른 분수를 스스로 통분함. 계산 과정을 친구에게 차근차근 설명함.');assert.equal(a.plainOnly,false);
  assert.deepEqual(a.parts[0].dates,['2026-05-02']);
  const b=E.compose([item],rs,kids[1]);assert.equal(b.text,'분모가 다른 분수의 덧셈을 대체로 계산함.');assert.equal(b.plainOnly,true);
  assert.equal(E.compose([item],rs,kids[2]).text,'','결석은 문장이 없다');
});
test('나아진 학생은 성장 문장, 떨어진 학생은 마지막 기록 그대로',()=>{
  const rs=[round('r1','2026-05-02',{1:{l:'l',p:[]},2:{l:'h',p:[]}}),round('r2','2026-05-20',{1:{l:'h',p:[]},2:{l:'m',p:[]}})];
  assert.equal(E.compose([item],rs,kids[0]).text,'처음에는 어려워하였으나 점차 나아져 분모가 다른 분수의 덧셈을 정확하게 계산함.');
  assert.equal(E.compose([item],rs,kids[1]).text,'분모가 다른 분수의 덧셈을 대체로 계산함.');
  assert.equal(E.compose([item],[rs[0],round('r2','2026-05-20',{1:{l:'h',p:['p1']}})],kids[0]).text,'처음에는 분모가 다른 분수의 덧셈을 어려워하였으나 점차 나아져 분모가 다른 분수를 스스로 통분함.');
  // 뒤 회차에 결석이면 앞 기록을 쓴다
  assert.match(E.compose([item],[...rs,round('r3','2026-06-01',{1:{l:'x',p:[]}})],kids[0]).text,/점차 나아져/);
});
test('번호가 다른 학생에게 넘어간 기록, 지운 회차와 항목은 쓰지 않는다',()=>{
  const rs=[round('r1','2026-05-02',{1:{l:'h',p:[],nm:'전학간아이'}})];
  assert.equal(E.compose([item],rs,kids[0]).text,'');
  assert.equal(E.compose([item],[{...round('r1','2026-05-02',{1:{l:'h',p:[]}}),del:true}],kids[0]).text,'');
  assert.equal(E.compose([{...item,del:true}],[round('r1','2026-05-02',{1:{l:'h',p:[]}})],kids[0]).text,'');
});
test('항목이 많으면 구체적인 문장을 먼저 고르고 평가 순서대로 적는다',()=>{
  const mk=(id,seq)=>E.normalizeItem({id,year:2026,sem:1,subj:'수학',element:'요소'+seq,seq,levels:[{k:'h',label:'잘함',text:id+' 문장을 잘함'},{k:'m',label:'보통',text:id+' 문장을 함'}],phrases:[{id:'q',btn:'b',text:id+' 구체 문장을 씀'}]});
  const items=[mk('a',1),mk('b',2),mk('c',3)],rs=[round('1','2026-04-01',{1:{l:'m',p:[]}},'a'),round('2','2026-05-01',{1:{l:'h',p:[]}},'b'),round('3','2026-06-01',{1:{l:'m',p:['q']}},'c')];
  const r=E.compose(items,rs,kids[0],{max:2});assert.equal(r.text,'b 문장을 잘함. c 구체 문장을 씀.');assert.equal(r.left,1);
  const low=E.compose(items,rs,kids[0],{max:4,skipLow:true});assert.equal(low.parts.length,2);
});
test('두 기기의 기록은 낱개마다 늦게 고친 쪽이 남는다',()=>{
  const a={1:{l:'h',u:'2026-05-01T01:00:00Z'},2:{l:'m',u:'2026-05-01T03:00:00Z'}},b={1:{l:'l',u:'2026-05-01T02:00:00Z'},2:{l:'h',u:'2026-05-01T01:00:00Z'},3:{l:'m',u:'2026-05-01T01:00:00Z'}};
  const m=E.mergeEntries(a,b);assert.deepEqual([m[1].l,m[2].l,m[3].l],['l','m','m']);assert.deepEqual(E.mergeEntries(b,a),m);
});
test('작년 항목 가져오기: 새 id, 겹치는 항목은 빼기',()=>{
  const c=E.copyItems([item],2026,2027);assert.equal(c.length,1);assert.equal(c[0].year,2027);assert.notEqual(c[0].id,'i1');assert.equal(c[0].phrases.length,2);
  assert.equal(E.copyItems([item,c[0]],2026,2027).length,0);
});
test('AI 답은 기록에 있는 내용일 때만 받는다',()=>{
  const src='분모가 다른 분수를 스스로 통분함. 계산 과정을 친구에게 차근차근 설명함.';
  assert.equal(E.acceptPolish(src,'분모가 다른 분수를 스스로 통분하고 계산 과정을 친구에게 차근차근 설명함.').ok,true);
  assert.equal(E.acceptPolish(src,'수학 경시대회에서 뛰어난 성과를 거두고 리더십을 발휘하여 모둠을 훌륭하게 이끎.').ok,false);
  assert.equal(E.acceptPolish(src,'분모가 다른 분수를 스스로 통분하고 계산 과정을 친구에게 3번 설명함.').ok,false);
  assert.equal(E.acceptPolish(src,'분모가 다른 분수를 스스로 통분하고 계산 과정을 친구에게 설명합니다.').ok,false);
  const p=E.polishPrompt('수학',[{num:3,text:src}]);assert.match(p,/학생 03: /);assert.doesNotMatch(p,/박세찬/);
  const r=E.readPolish({items:[{student:'학생 03',text:src}]},[{num:3,text:src},{num:4,text:src}]);assert.deepEqual(r.map(x=>x.ok),[true,false]);
});
