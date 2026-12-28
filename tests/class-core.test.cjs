// 학급 운영 계산 (shared/class-core.js) — 이름과 기록은 모두 지어낸 것
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../shared/class-core.js'),W=require('../shared/work-core.js');
const T='2026-10-14',R=['김하늘','박다온','이서준','정수아','최지우','한도윤'].map((name,i)=>({num:i+1,name}));
const item=(id,o={})=>({id,year:2026,sem:2,subj:'수학',element:id,seq:1,when:'',levels:[{k:'h',label:'잘함',text:'잘함.'},{k:'l',label:'노력',text:'노력함.'}],phrases:[],...o});
const marks=o=>Object.fromEntries(Object.entries(o).map(([n,l])=>[n,{l,p:[],nm:R[n-1].name}]));
const tick=(...n)=>Object.fromEntries(n.map(x=>[x,{checked:true}]));

test('평가 시기를 날짜로 읽는다',()=>{
 assert.deepEqual(C.whenRange('10월 2주',2026),{from:'2026-10-08',to:'2026-10-14'});assert.deepEqual(C.whenRange('9~10월',2026),{from:'2026-09-01',to:'2026-10-31'});
 assert.deepEqual(C.whenRange('2월',2026),{from:'2027-02-01',to:'2027-02-28'});assert.equal(C.whenRange('수시',2026),null);
});
test('오늘 평가할 항목: 하다 만 것, 지금 시기, 결석, 지난 시기 차례',()=>{
 const items=[item('지난것',{when:'9월'}),item('지금것',{when:'10월 2주'}),item('하다만것'),item('결석'),item('다한것'),item('일학기',{sem:1,when:'10월'}),item('시기모름')];
 const all=l=>marks({1:l,2:l,3:l,4:l,5:l,6:l});
 const rounds=[{id:'a',itemId:'하다만것',date:'2026-10-13',marks:marks({1:'h',2:'h'})},{id:'b',itemId:'결석',date:'2026-10-12',marks:{...all('h'),...marks({3:'x',4:'x'})}},{id:'b0',itemId:'결석',date:'2026-10-01',marks:marks({4:'l'})},{id:'c',itemId:'다한것',date:'2026-10-12',marks:all('h')}];
 const r=C.evalsToday({items,rounds,roster:R,today:T});
 assert.deepEqual(r.map(x=>[x.title,x.kind,x.count]),[['하다만것','left',4],['지금것','now',0],['결석','absent',1],['지난것','late',0]]);assert.deepEqual(r[2].nums,[3],'다른 날에라도 한 4번은 뺀다');
});
test('어제까지의 마지막 체크 날에 안 한 학생만, 몇 명만 한 항목은 빼고',()=>{
 const days={'2026-10-13':{hw:tick(1,2,3,4),x:tick(1)},'2026-10-12':{hw:tick(1,2)},[T]:{hw:tick(1,2)}};
 assert.deepEqual(C.missedChecks({days,roster:R,items:[{id:'hw',title:'숙제'},{id:'x',title:'청소'}],today:T}),[{date:'2026-10-13',title:'숙제',nums:[5,6]}]);
});
test('날짜순: 늦은 것부터, 날짜를 모르면 빼고, 체크는 한 주에 한 줄',()=>{
 const l=C.timeline([{date:'2026-10-01',kind:'a',title:'1'},{date:'2026-10-03T09:00:00',kind:'b',title:'2'},{date:'어제',kind:'a',title:'3'}]);assert.deepEqual(l.map(x=>x.title),['2','1']);
 const w=C.checkWeeks({'2026-10-12':{a:tick(1,2)},'2026-10-13':{a:tick(2,3)},'2026-10-06':{a:tick(1,2)}},R,1);assert.deepEqual(w,[{date:'2026-10-06',done:1,all:1},{date:'2026-10-13',done:1,all:2}]);
});
test('한 주 돌아보기: 기록 없는 학생은 오래된 차례, 달라진 학생은 넉넉히 견줄 수 있을 때만',()=>{
 const days={};for(let i=0;i<35;i++){const d=W.add(T,-i);days[d]={a:tick(...(i<7?[2,3,4]:[1,2,3]))};}
 const r=C.weekReview({roster:R,today:T,days,notes:[{num:1,date:T},{num:2,date:'2026-09-01'}],conflicts:[{num:5,date:T},{num:5,date:'2026-10-13'},{num:6,date:T}]});
 assert.equal(r.from,'2026-10-08');assert.deepEqual(r.quiet.map(x=>x.num),[3,4,5,6,2]);assert.equal(r.noted,1);
 assert.deepEqual(r.changed.map(x=>[x.num,x.label,x.dir]),[[1,'생활 체크','down'],[5,'갈등 관찰','down'],[4,'생활 체크','up']]);assert.match(r.changed[0].text,/지난 4주 100% → 이번 주 0%/);
 const few=C.weekReview({roster:R,today:T,days:{[T]:{a:tick(2,3)}}});assert.deepEqual(few.changed,[],'하루만 보고 달라졌다고 하지 않는다');
});
test('목표: 설문이 다섯 명보다 적으면 평균을 내지 않고, 자료가 없으면 0이라고 하지 않는다',()=>{
 const survey=[3,3,2,2,2].map(belonging=>({belonging,leftOut:3,voice:4}));const v=C.measure({roster:R,today:T,survey,days:{[T]:{a:tick(1,2,3)}}});
 assert.equal(v['s:belonging'],2.4);assert.equal(v.check,50);assert.equal(v.write,null);assert.equal(v.conflict,null);assert.equal(C.measure({roster:R,today:T,survey:survey.slice(1)})['s:belonging'],null);
 const g=C.suggestGoals(v);assert.deepEqual(g.map(x=>x.metric),['s:leftOut','s:belonging','check']);assert.equal(g[0].target,2.5,'혼자 남는 일은 줄어야 좋다');
 assert.equal(C.judge(g[0],2.4).state,'hit');assert.equal(C.judge(g[0],2.8).state,'up');assert.equal(C.judge(g[0],3.2).state,'down');assert.equal(C.judge(g[0],null).state,'none');assert.equal(C.judge({metric:''},3).state,'manual');
 const t=C.planText({year:2026,className:'4학년 2반',roster:R,values:v,goals:g,answered:5,months:{10:['운동회']}});
 assert.match(t,/^2026학년도 4학년 2반 학급경영계획/);assert.match(t,/10월: 운동회/);assert.match(t,/3점 → 2\.5점/);assert.doesNotMatch(t,/null|undefined|김하늘/);
 assert.match(C.resultText({year:2026,goals:g,values:{...v,'s:leftOut':2.4},today:T}),/처음 3점, 지금 2\.4점, 목표 2\.5점 \(이룸\)/);
});
test('학기말: 문장과 생활기록부에서 빈 곳을 찾는다',()=>{
 const items=[item('가'),item('나',{subj:'국어'})],r=C.finish({roster:R.slice(0,2),items,rounds:[{id:'a',itemId:'가',date:T,marks:marks({1:'h'})}],texts:[{subj:'수학',entries:{1:{text:'잘함.',nm:'김하늘'},2:{text:'',nm:'박다온'}}}],records:{1:{fields:{beh:'성실함'}}},fields:[{key:'beh',label:'행동특성'},{key:'auto',label:'자율'}]});
 assert.deepEqual([r[0].written,r[0].subjects,r[0].fields,r[0].missing,r[0].noMark],[1,2,1,['자율'],['국어']]);assert.equal(r[1].written,0);
});
test('학부모 상담 자료에 다른 학생 이름이 남지 않는다',()=>{
 assert.equal(C.hideOthers('박다온을 도와주고 서준이와 놀았음. 하늘이는 웃음.',R,1),'친구를 도와주고 친구와 놀았음. 하늘이는 웃음.');
 const t=C.meetingText({student:R[0],roster:R,good:[{date:'2026-10-01',text:'이서준에게 양보함'}],talk:[{date:'2026-10-02',text:'정수아와 다툼'}],evals:[{subj:'수학',text:'분수를 잘함.'}],today:T,checks:{done:3,all:4}});
 assert.match(t,/친구에게 양보함/);assert.match(t,/친구와 다툼/);assert.match(t,/4번 가운데 3번/);assert.doesNotMatch(t,/이서준|정수아/);
});
