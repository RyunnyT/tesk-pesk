// 흐름도 2단계 「먼저 알려 주기」 계산 시험. 자료는 모두 지어낸 것이다.
const test=require('node:test'),assert=require('node:assert/strict'),R=require('../shared/flow-remind.js'),C=require('../shared/flow-core.js');
const W=[['w1','체육대회','duty','체육대회운영'],['w2','학교폭력 예방교육','all','학교폭력예방교육'],['w3','학교체육 활성화 계획','duty','학교체육활성화'],['w4','학예회','home','학예회']].map(([id,name,g,topics])=>({id,k:'w',name,g,topics}));
const I=(id,w,kind,old,what='',more={})=>({id,k:'i',w,kind,year:2026,old,what,...more});
const ITEMS=[I('e1','w1','event','2026-05-08'),I('d1','w1','draft','2026-04-16','체육대회 운영 계획'),I('d2','w1','draft','2026-04-28','체육대회 물품 품의'),I('d3','w1','draft','2026-05-13','체육대회 결과 보고'),
 I('t1','w2','train','2026-04-07'),I('u1','w3','due','2026-04-10','활성화 계획',{gov:1}),I('e4','w4','event','2026-12-11'),I('x1','w1','etc','2026-04-15','아무 날')];
const data=(items=ITEMS,works=W)=>{const m=new Map(works.map(w=>[w.id,w])),now=C.calendar({year:2027}),rows=C.plan(items,now,{2026:C.calendar({year:2026})}).map(r=>({...r,mine:true,g:m.get(r.item.w).g,name:m.get(r.item.w).name,title:r.item.what||m.get(r.item.w).name}));return {rows,works:m};};
const go=(today,o={})=>R.remind({y:2027,...data(o.items,o.works),jobs:o.jobs||[],files:o.files||[],today}),ids=l=>l.flatMap(g=>g.rows?g.rows.map(r=>r.id):[g.id]);

test('작년에 올린 그 주에 알린다. 행사 며칠 전이었는지 말한다',()=>{
 const r=go('2027-04-13');assert.deepEqual(ids(r.now),['t1','u1','d1'],'가까운 차례');const g=r.now.find(x=>x.id==='w1');
 assert.equal(g.rows[0].id,'d1');assert.equal(g.rows[0].date,'2027-04-15');assert.equal(g.rows[0].say.did,'작년에는 체육대회 22일 전에 올렸어요.');assert.equal(g.rows[0].say.now,'이번 주에 올릴 때예요(4월 15일(목)).');assert.deepEqual(g.event,{date:'2027-05-07',title:'체육대회'});
 assert.equal(ids(go('2027-04-07').now).includes('d1'),false,'여드레 전에는 아직 알리지 않는다');assert.equal(ids(go('2027-04-08').now).includes('d1'),true);
 assert.match(go('2027-04-08').now.find(x=>x.id==='w1').rows[0].say.now,/^다음 주/);
});
test('계획 문서가 없는 행사는 2주 전, 문서가 있는 행사는 그 주에 알린다',()=>{
 assert.equal(ids(go('2027-11-25').now).includes('e4'),false);const g=go('2027-11-27').now.find(x=>x.id==='w4');assert.match(g.rows[0].say.now,/준비를 시작할 때예요/);
 assert.equal(ids(go('2027-04-28').now).includes('e1'),false);assert.equal(ids(go('2027-05-03').now).includes('e1'),true);
});
test('제출은 7일 전부터, 교육청 날짜는 새 공문을 보라고 한다',()=>{
 const r=go('2027-04-05').now.find(x=>x.id==='w3');assert.match(r.rows[0].say.did,/작년에는 4월 10일까지 냈어요/);assert.match(r.rows[0].say.now,/새 공문/);
});
test('했다고 누른 일, 올해 문서가 있는 일, 사업을 시작한 업무는 알리지 않는다',()=>{
 const t='2027-04-13';assert.equal(ids(go(t,{items:ITEMS.map(i=>i.id==='d1'?{...i,did:'2027-04-12'}:i)}).now).includes('d1'),false);
 assert.equal(ids(go(t,{files:[{topic:'체육대회운영계획',date:'2027-04-10'}]}).now).includes('d1'),false);assert.equal(ids(go(t,{files:[{topic:'체육대회운영계획',date:'2026-04-10'}]}).now).includes('d1'),true,'작년 문서는 올해 한 일이 아니다');
 assert.equal(ids(go(t,{jobs:[{id:'j',title:'아무 이름',flow:'w1',created:'2027-04-01'}]}).now).includes('d1'),false);assert.equal(ids(go(t,{jobs:[{id:'j',title:'체육대회 운영',topic:'체육대회운영',created:'2027-04-01'}]}).now).includes('d1'),false);
 assert.equal(ids(go(t,{jobs:[{id:'j',title:'체육대회 운영',topic:'체육대회운영',created:'2026-04-01',doneAt:'2026-05-20'}]}).now).includes('d1'),true,'작년 사업은 상관없다');
 // 올해 문서를 흐름도에 넣으면 그 기안은 이미 한 일
 assert.equal(ids(go(t,{items:[...ITEMS,{...I('n1','w1','draft','2027-04-12','체육대회 운영 계획'),year:2027}]}).now).filter(x=>x==='d1'||x==='n1').length,0);
});
test('나중에, 올해는 안 함, 맡지 않은 업무, 뺀 일정',()=>{
 const t='2027-04-13',w=v=>W.map(x=>x.id==='w1'?{...x,...v}:x);for(const v of [{nap:'2027-04-20'},{skip:1},{off:1}])assert.equal(ids(go(t,{works:w(v)}).now).includes('d1'),false,JSON.stringify(v));
 assert.equal(ids(go(t,{works:w({nap:'2027-04-13'})}).now).includes('d1'),true,'미룬 날이 되면 다시 알린다');assert.equal(ids(go(t,{items:ITEMS.map(i=>i.id==='d1'?{...i,hid:1}:i)}).now).includes('d1'),false);
});
test('빠진 일: 여드레부터 45일 지난 것만. 지난 행사는 묻지 않는다',()=>{
 const at=d=>ids(go(d).miss);assert.ok(!at('2027-04-22').includes('d1'));assert.ok(at('2027-04-23').includes('d1'));assert.ok(at('2027-05-30').includes('d1'));assert.ok(!at('2027-05-31').includes('d1'));
 assert.ok(!at('2027-05-20').includes('e1'));assert.match(go('2027-04-23').miss.find(r=>r.id==='d1').say.now,/4월 15일\(목\)쯤이 올릴 때였어요/);assert.ok(!ids(go('2027-04-23').now).includes('d1'),'두 곳에 함께 나오지 않는다');
});
test('다음에 할 일을 가까운 차례로',()=>{const r=go('2027-03-02');assert.deepEqual(r.now,[]);assert.equal(r.next[0].id,'t1');assert.equal(r.next.length,5);assert.ok(!ids(r.next).includes('x1'),'그 밖의 날짜는 알리지 않는다');});
test('바쁜 주와 겹침, 주 이름',()=>{
 const school=[{date:'2027-04-14',to:'2027-04-15',title:'5학년 현장체험학습',item:{kind:'event'}},{date:'2027-05-07',to:'',title:'체육대회',item:{kind:'event'}},{date:'2027-04-15',to:'',title:'공휴일',item:{kind:'off'}}];
 const items=[...ITEMS,I('a','w2','draft','2026-04-15','예방교육 계획'),I('b','w3','draft','2026-04-17','활성화 기안')],b=R.busyWeeks({...data(items),school});
 assert.equal(b.length,1);assert.equal(b[0].from,'2027-04-12');assert.deepEqual(b[0].school.map(s=>s.title),['5학년 현장체험학습']);assert.equal(R.weekName('2027-04-12'),'4월 둘째 주');assert.equal(R.weekName('2027-03-01'),'3월 첫째 주');assert.equal(R.weekName('2027-04-26'),'4월 넷째 주');
 assert.deepEqual(R.busyWeeks({...data(),school:[]}),[]);
 const {rows}=data();assert.deepEqual(R.clash({...rows.find(r=>r.id==='t1'),date:'2027-04-14'},school),['5학년 현장체험학습']);assert.deepEqual(R.clash(rows.find(r=>r.id==='e1'),school),[],'같은 행사는 겹침이 아니다');assert.deepEqual(R.clash({...rows.find(r=>r.id==='d1'),date:'2027-04-14'},school),[],'기안은 겹쳐도 괜찮다');
});
test('행사계획 견주기: 바뀐 것만, 그 표가 맡은 날만',()=>{
 const old=[['a','2027-04-14','진단평가'],['b','2027-04-20','과학의 날 행사'],['c','2027-04-28','소방 대피 훈련'],['d','2027-05-07','체육대회'],['e','2027-04-22','직접 적은 회의',{own:1}]].map(([id,date,what,m])=>({id,date,what,cal:1,...m}));
 const april=['2027-04-02|식목일 행사','2027-04-14|진단평가','2027-04-21|과학의 날 행사','2027-04-23|학부모 공개수업','2027-04-30|현장체험학습'].map(x=>{const [date,what]=x.split('|');return {date,what,kind:'event'};});
 const d=R.calDiff(old,april,{name:'4월 월중 행사계획.hwp'});assert.deepEqual(d.moved.map(x=>[x.what,x.from,x.date]),[['과학의 날 행사','2027-04-20','2027-04-21']]);assert.deepEqual(d.add.map(x=>x.what),['식목일 행사','학부모 공개수업','현장체험학습']);assert.deepEqual(d.del.map(x=>x.what),['소방 대피 훈련'],'5월 일정과 직접 적은 것은 두고, 표에서 빠진 것만');
 // 한 주 치 표가 그달의 다른 주를 지우지 않는다
 const w=R.calDiff(old,[{date:'2027-04-14',what:'진단평가'},{date:'2027-04-16',what:'영어 듣기평가'}],{name:'4월 2주 주간 계획.hwp'});assert.deepEqual([w.add.length,w.moved.length,w.del.length],[1,0,0]);assert.equal(R.isWeekly('4월 월중 행사계획'),false);assert.equal(R.isWeekly('7주 주간학습안내'),true);
 assert.deepEqual(R.diffLines(d).map(R.sayDiff).slice(0,2),['새로 생김: 「식목일 행사」 4월 2일(금)','「과학의 날 행사」 4월 20일(화) → 4월 21일(수)']);assert.equal(R.calDiff([],april).first,true);
 // 달마다 나오는 계획에 방학식이 안 적혔다고 지우지 않는다. 한 해 치 표이면 빠진 것으로 본다
 const vac=[{id:'v',date:'2027-04-29',what:'재량휴업일',kind:'off',cal:1}];assert.equal(R.calDiff(vac,april).del.length,0);assert.equal(R.calDiff(vac,[...april,...[5,6,7,9,10].map(m=>({date:`2027-${String(m).padStart(2,'0')}-10`,what:'행사 '+m+'월 모임'}))]).del.length,1);
});
test('흐름도에서 올해 사업: 날짜와 작년 날짜가 함께, 작년 사업의 할 일도 이어받는다',()=>{
 const {rows}=data(),j=R.jobFrom({work:W[0],y:2027,rows,today:'2027-04-13'});assert.equal(j.title,'체육대회');assert.equal(j.flow,'w1');assert.equal(j.due,'2027-05-07');assert.deepEqual(j.tasks.map(t=>[t.t,t.due,t.prev,t.fl]).slice(0,2),[['체육대회 운영 계획 올리기','2027-04-15','2026-04-16','d1'],['체육대회 물품 품의 올리기','2027-04-27','2026-04-28','d2']]);
 assert.ok(!j.tasks.some(t=>t.fl==='x1'));const p=R.jobFrom({work:W[0],y:2027,rows,today:'2027-04-13',prev:{id:'old',title:'가을 체육대회',tasks:[{t:'체육대회 운영 계획',done:'2026-04-16'},{t:'심판 모으기',done:'2026-05-01'}],memo:'천막 일찍 빌리기'}});
 assert.equal(p.from,'old');assert.equal(p.tasks.filter(t=>/운영 계획/.test(t.t)).length,1,'같은 할 일은 한 번만');assert.ok(p.tasks.some(t=>t.t==='심판 모으기'&&!t.due));assert.match(p.memo,/천막/);
 // 흐름도 날짜를 고치면 사업도 따라간다. 직접 고친 할 일과 마친 일은 둔다
 const moved=rows.map(r=>({...r,date:r.id==='e1'?'2027-05-14':r.id==='d1'?'2027-04-22':r.id==='d2'?'2027-05-04':r.date})),k={...j,tasks:j.tasks.map(t=>t.fl==='d1'?{...t,done:'2027-04-15'}:t.fl==='d2'?{...t,due:'2027-04-20'}:t)},f=R.follow(k,moved);
 assert.equal(f.n,1);assert.equal(f.due,'2027-05-14');assert.equal(f.tasks.find(t=>t.fl==='d1').due,'2027-04-15');assert.equal(f.tasks.find(t=>t.fl==='d2').due,'2027-04-20');assert.equal(R.follow(j,rows),null);
});
test('작년 글을 올해 초안으로: 학년도는 바꾸고 날짜는 확인할 곳으로',()=>{
 const t=R.carry('2026학년도 체육대회 운영 계획\n가. 일시: 2026. 5. 8.(금) 09:00~12:00\n나. 장소: 운동장\n다. 준비 모임 4월 20일(월), 1.5배 준비\n라. 관련: 샛별초-12(2025. 3. 2.)\n마. 2027년 2월까지 정리',{from:2026,to:2027});
 assert.match(t,/^2027학년도 체육대회/);assert.match(t,/일시: \[확인 필요: 작년 2026\. 5\. 8\.\(금\)\] 09:00~12:00/);assert.match(t,/모임 \[확인 필요: 작년 4월 20일\(월\)\], 1\.5배/);assert.match(t,/2025\. 3\. 2\./);assert.match(t,/2028년 2월까지/);assert.equal(R.carry('그대로 2026학년도',{from:2026,to:2026}),'그대로 2026학년도');
});
test('조사와 때를 자연스럽게',()=>{assert.equal(R.eul('계획'),'계획을');assert.equal(R.eul('품의'),'품의를');assert.equal(R.iga('학예회'),'학예회가');assert.equal(R.when('2027-04-13','2027-04-13'),'오늘');assert.equal(R.when('2027-04-19','2027-04-16'),'다음 주');assert.equal(R.when('2027-04-09','2027-04-13'),'지난주');});
