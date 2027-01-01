// 범교과: 비고 읽기, 비슷한 차시 찾기, 창체에 새로 넣기, 시수표 읽기. 자료는 모두 지어낸 것이다.
const test=require('node:test'),assert=require('node:assert/strict'),X=require('../shared/cross-core.js'),P=require('../shared/progress-core.js'),C=require('../shared/curriculum-core.js');
const L=(u,t,n=1,more={})=>({u,t,p:'',n,...more}),T=X.topics(5),only=(...ids)=>T.map(t=>({...t,on:ids.includes(t.id)}));
test('안전교육 7대 영역은 51시간이고 학년에 맞는 주제만 나온다',()=>{
 assert.equal(T.filter(t=>t.g1===X.SAFE).reduce((n,t)=>n+t.n,0),51);assert.ok(T.some(t=>t.id==='inf'));assert.ok(!X.topics(2).some(t=>t.id==='inf'||t.id==='swim'));
 assert.equal(X.topics(3).find(t=>t.id==='swim').n,10);assert.equal(X.topics(4).find(t=>t.id==='swim').n,6);
 const t=X.topics(5,[{id:'s1',n:20},{id:'dok',on:0},{id:'c1',name:'숲 체험',n:4,w:'숲, 나무(큰)',on:1}]);assert.equal(t.find(x=>x.id==='s1').n,20);assert.equal(t.find(x=>x.id==='dok').on,false);assert.ok(t.find(x=>x.id==='c1').hit.test('나무(큰)심기'));
});
test('비고를 읽고 그대로 다시 쓴다',()=>{
 const rt=s=>{const n=X.parseNote(s);return X.noteText({x:n.x,b:n.b});};
 for(const s of ['【생활안전-시설 안전】','【폭력예방 및 신변보호-학교폭력, 학교폭력 예방교육, 정보교육】','【진로교육】','◈생태모니터링','●평가<노래 부르기>'])assert.equal(rt(s),s);
 assert.deepEqual(X.parseNote('【폭력및신변안전-학교폭력】').x,[{k:'s3',s:'학교폭력',a:0}]);assert.equal(X.parseNote('【약물 및 사이버 중독 예방-사이버중독】').x[0].k,'s5');assert.equal(X.parseNote('【약물 및 사이버 중독 예방-약물중독】').x[0].k,'s4');
 assert.deepEqual(X.parseNote('【인성교육, 우리 학교 자랑】 준비물: 풀'),{x:[{k:'mor',s:'',a:0}],b:'【우리 학교 자랑】 준비물: 풀'});assert.equal(X.parseNote('').b,'');
});
test('비슷한 차시에 넣고, 이미 있던 것과 뺀 것은 지킨다',()=>{
 const lists={사회:[[L('1. 국토','독도의 위치 알아보기'),L('1. 국토','자연재해의 피해 줄이기',2)],[]],체육:[[L('5. 안전','화재 시 대피요령 익히기'),L('5. 안전','응급처치 방법 익히기')],[L('3. 놀이','공을 주고받기')]],음악:[[L('문화재','문화재 노래 부르기')],[]]};
 const on=only('s6','s8','dok'),r=X.place(lists,on),h=X.count(r.lists,on);assert.equal(h.s6.all,3);assert.equal(h.s8.all,1);assert.equal(h.dok.all,1);assert.equal(h.s6.items.find(i=>i.s==='체육').sub,'화재');assert.equal(h.s6.items.find(i=>i.s==='사회').sub,'자연재난');
 assert.ok(!r.lists.음악[0][0].x,'문화재는 화재가 아니다');assert.ok(!lists.사회[0][0].x,'받은 목록은 바꾸지 않는다');
 // 손으로 넣은 것은 남고, 뺀 것(2)은 다시 들어가지 않는다
 const mine=structuredClone(r.lists);mine.체육[1][0].x=[{k:'s8',s:'',a:0}];mine.체육[0][1].x=[{k:'s8',s:'',a:2}];const h2=X.count(X.place(mine,on).lists,on);assert.deepEqual(h2.s8.items.map(i=>i.l.t),['공을 주고받기']);
 assert.deepEqual(X.place(r.lists,on).lists,r.lists,'다시 눌러도 같다');
});
test('목표를 넘겨 넣지 않고 한 차시에 세 개까지만, 두 학기에 나눠 넣는다',()=>{
 const many=n=>Array.from({length:n},(_,i)=>L('단원'+i,'학교폭력 예방과 사이버폭력 대처, 생명존중, 스마트폰, 인권 이야기')),r=X.place({도덕:[many(20),many(20)]},T),h=X.count(r.lists,T);
 assert.equal(h.bul.all,11);assert.ok(Math.abs(h.bul.n[0]-h.bul.n[1])<=1,h.bul.n.join());X.each(r.lists).forEach(x=>assert.ok(X.tags(x.l).length<=3));
});
test('행사 이름도 센다',()=>{const h=X.count({},T,[{name:'소방 대피훈련',sem:2,n:1,date:'2026-09-03'},{name:'가을 운동회',sem:2,n:4,date:'2026-10-01'}]);assert.equal(h.s6.all,1);assert.equal(h.s6.items[0].ev,true);assert.equal(h.s1.all,0);});
test('창체의 빈 시간만큼만 새로 넣고 지난 차시 앞에는 넣지 않는다',()=>{
 const two=[[L('가','하나'),L('가','둘'),L('가','셋')],[]],have=X.count({창체:two},T),r=X.fill(two,T,have,{room:[3,2],after:[2,0]});assert.equal(r.put,5);assert.equal(r.list[0].length,6);assert.deepEqual(r.list[0].slice(0,2).map(l=>l.t),['하나','둘']);assert.equal(two[0].length,3);
 const h=X.count({창체:r.list},T);r.list.flat().filter(l=>l.x).forEach(l=>{assert.equal(l.a,'자율·자치');l.x.forEach(v=>assert.ok(h[v.k].all>0));});assert.equal(X.fill(two,T,have,{room:[0,0]}).put,0);
});
test('제미나이 답에서 맞는 것만 받는다',()=>{
 const lists={국어:[[L('1','가'),L('1','나')],[]]},have=X.count(lists,T),{ref,prompt}=X.askPrompt(lists,T,have,5);assert.match(prompt.user,/1\|국어\|1\|1\|가/);assert.match(prompt.user,/s1: 생활안전, 12시간/);
 const r=X.fromAsk([{no:1,k:'s1',sub:'시설 안전'},{no:1,k:'s1'},{no:9,k:'s1'},{no:2,k:'없음'},{no:2,k:'s2',sub:'이상한 말'}],ref,T,have);assert.deepEqual(r.map(v=>[v.x.l.t,v.k,v.s]),[['가','s1','시설 안전'],['나','s2','']]);assert.deepEqual(X.fromAsk(null,ref,T,have),[]);
});
test('창체 지도계획: 영역과 비고가 있는 표',()=>{
 const rows=[['창의적 체험활동 교육과정 연간지도계획','','','','','',''].map(()=>'창의적 체험활동 교육과정 연간지도계획'),['2026학년도 2학기','2026학년도 2학기','2026학년도 2학기','5학년 1반','5학년 1반','5학년 1반','5학년 1반'],['주','기간','단원명','학습 주제','차시','영역','비고'],['1','8.19~8.22','생활안전','가정에서 안전하게 생활하기','1/2','자율⋅자치','【생활안전-시설 안전】'],['2','8.24~8.29','동아리 활동','단소 익히기','1/1','동아리',''],['2','8.24~8.29','생활안전','체육시설 안전하게 이용하기','2/2','자율⋅자치','【생활안전-시설 안전】'],['3','8.31~9.5','진로 탐구','되고 싶은 직업 알아보기','1/1','진로','【진로교육】'],Array(7).fill('▶ 2학기 총 시수: 4시간 [ 자:2, 동:1, 진:1 ]  ◆ 연간 총 시수: 100시간')];
 const [g]=P.readPlan({name:'계획.hwtx',tables:[{title:'',rows}]});assert.deepEqual([g.s,g.sem,g.grade,P.hoursOf(g.list)],['창체',2,5,4]);assert.deepEqual(g.list.map(l=>l.a),['자율·자치','동아리','자율·자치','진로']);assert.equal(g.list[0].b,'【생활안전-시설 안전】');
});
test('시수표 읽기: 학년이 둘인 표, 간단한 표, 한 해 시간만 있는 표',()=>{
 const big=[['학년','학년','기준','5학년(2026학년도)','5학년(2026학년도)','5학년(2026학년도)','5학년(2026학년도)','6학년(2026학년도)','6학년(2026학년도)'],['학년','학년','국가 기준','1학기','1학기','2학기','2학기','1학기','2학기'],['학년','학년','국가 기준','증감','본교','증감','본교','본교','본교'],['교과','국 어','204','-2','100','0','98','101','97'],['교과','사회','102','0','51','0','51','52','50'],['교과','수학','136','0','68','0','68','69','67'],['교과','소계','986','','493','','493','493','493'],['창의적 체험활동','자율·자치활동','','','30','','28','30','28'],['창의적 체험활동','동아리활동','','','15','','20','15','20'],['창의적 체험활동','소계','102','','45','','48','45','48']];
 const a=C.readPlanTable([{rows:big}],5).plan;assert.deepEqual([a.국어,a.사회,a.수학,a['자율·자치'],a.창체],[[100,98],[51,51],[68,68],[30,28],[45,48]]);assert.deepEqual(C.readPlanTable([{rows:big}],6).plan.국어,[101,97]);
 const s=C.readPlanTable([{rows:[['과목','1학기','2학기','한 해','기준'],['국어','120','121','241','241'],['수학','64','64','128','128'],['바른 생활','36','36','72','72'],['창체','60','59','119','119']]}],1);assert.deepEqual(s.plan['바른 생활'],[36,36]);assert.equal(s.half,false);
 const y=C.readPlanTable([{rows:[['교과','기준','편성 시수'],['국어','204','201'],['과학','102','102'],['영어','68','70']]}],3);assert.deepEqual(y.plan.국어,[101,100]);assert.equal(y.half,true);
 assert.equal(C.readPlanTable([{rows:[['번호','이름'],['1','가'],['2','나']]}],3),null);
});
test('엑셀이 날짜로 바꾼 차시도 읽는다',()=>{const [g]=P.readPlan({name:'5학년 1학기 사회.xlsx',tables:[{title:'',rows:[['단원','배울 내용','차시','비고'],['1. 국토','가','2026-01-06',''],['1. 국토','나','2026-02-06',''],['1. 국토','다','3~4/6','독도교육']]}]});assert.deepEqual(g.list.map(l=>[l.t,l.n,l.b||'']),[['가',1,''],['나',1,''],['다',2,'독도교육']]);});
