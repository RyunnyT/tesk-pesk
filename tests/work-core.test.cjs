// 업무 기억 계산 (shared/work-core.js) — 이름은 모두 지어낸 것
const test=require('node:test'),assert=require('node:assert/strict'),W=require('../shared/work-core.js');
const F=(id,name,date,o={})=>({id,name,...W.fileInfo({name,modified:date}),...o});
test('파일 이름과 내용으로 종류, 날짜, 학년도를 나눈다',()=>{
  const c=n=>W.classify(n);
  assert.equal(c('(가나초)정성평가-교사자기실적평가서(홍길동.vol1).hwp'),'자기실적평가');assert.equal(c('2025학년도 1학기 5학년 전과목 교수학습 및 평가 계획-1안.hwp'),'평가계획');
  assert.equal(c('2025.2학기 가나초등학교 5학년 행동발달_vol1.hwpx'),'통지표·생기부');assert.equal(c('현장체험학습 운영 계획.hwp'),'현장체험학습');assert.equal(c('생활교육 학습지.hwp'),'수업 자료');assert.equal(c('사진 모음.pdf'),'기타');
  let i=W.fileInfo({name:'교사자기실적평가서.hwp',text:'평가 기간 2025년 3월 1일부터\n2025년  12월  19일\n작성자',modified:'2025-12-21'});assert.deepEqual([i.date,i.from,i.year,i.yearly],['2025-12-19','내용',2025,true]);
  i=W.fileInfo({name:'20260512 체험학습 품의.hwp',modified:'2026-05-20'});assert.deepEqual([i.date,i.from,i.year],['2026-05-12','이름',2026]);
  i=W.fileInfo({name:'2026학년도 강사 모집 계획.hwp',modified:'2026-01-31'});assert.deepEqual([i.date,i.year],['2026-01-31',2026]);
  i=W.fileInfo({name:'결과보고서.hwp',modified:'2026-02-10'});assert.equal(i.year,2025,'2월은 앞 학년도');
  i=W.fileInfo({name:'운영 계획서.hwp',modified:'2025-07-25',moved:true});assert.equal(i.yearly,false,'한꺼번에 옮긴 파일의 날짜로는 알리지 않는다');
  assert.equal(W.dateIn('99999999 20261340',''),'');assert.equal(W.dateIn('241128_내지','2025-07-25'),'2024-11-28');
});
test('한꺼번에 옮긴 폴더를 알아본다',()=>{
  const l=[...Array(7)].map((_,i)=>({path:'자료/'+i+'.hwp',modified:'2025-07-25'}));l.push({path:'업무/a.hwp',modified:'2025-07-25'});const m=W.movedFiles(l);assert.equal(m.size,7);assert.ok(!m.has('업무/a.hwp'));
});
test('같은 일인지: 연도·학년·판 번호는 무시하고 학기는 가린다',()=>{
  const t=n=>W.topicOf(n),s=(a,b)=>W.sameWork(t(a),t(b));
  assert.ok(s('2025학년도 가나초 1학기 5학년 전과목 교수학습 및 평가 계획-1안.hwp','2026학년도 가나초 1학기 6학년 전과목 교수학습 및 평가 계획.hwpx'));
  assert.ok(!s('2025학년도 1학기 5학년 평가 계획.hwp','2025학년도 2학기 5학년 평가 계획.hwp'));assert.ok(!s('현장체험학습 계획.hwp','동료장학 과정안.hwp'));
  assert.equal(W.topicOf('정량평가-교사자기실적평가서.hwp'),W.topicOf('정성평가 자기 실적 평가서.hwp'));
});
test('알림: 이듬해 3주 전부터 2주 뒤까지, 이미 시작했거나 끈 일은 빼고',()=>{
  const files=[F('a','정성평가-자기실적평가서.hwp','2025-12-21'),F('b','정량평가-자기실적평가서.hwp','2025-12-20'),F('c','2025 현장체험학습 계획.hwp','2025-05-10'),F('n','분수 학습지.hwp','2025-12-21')],go=(today,o={})=>W.reminders({files,today,...o});
  let r=go('2026-12-10');assert.equal(r.length,1);assert.equal(r[0].title,'자기실적평가서');assert.deepEqual([r[0].date,r[0].at,r[0].left,r[0].items.length],['2025-12-21','2026-12-21',11,2]);
  assert.equal(go('2026-11-20').length,0);assert.equal(go('2027-01-03').length,1);assert.equal(go('2027-01-10').length,0);assert.equal(go('2025-12-25').length,0,'쓴 해에는 알리지 않는다');
  assert.equal(go('2027-12-10').length,1,'두 해 전 일도 알린다');
  assert.equal(go('2026-12-10',{memo:{[r[0].topic]:{never:true}}}).length,0);assert.equal(go('2026-12-10',{memo:{[r[0].topic]:{skip:'2026'}}}).length,0);assert.equal(go('2027-12-10',{memo:{[r[0].topic]:{skip:'2026'}}}).length,1);
  assert.equal(go('2026-12-10',{jobs:[{id:'j',title:'자기실적평가서',created:'2026-12-01',doneAt:''}]}).length,0,'올해 이미 시작함');
  r=W.reminders({files:[],jobs:[{id:'j',title:'학예회',created:'2025-10-01',doneAt:'2025-11-07'},{id:'k',title:'이사',created:'2025-10-01',doneAt:'2025-11-07',yearly:false}],today:'2026-10-20'});assert.deepEqual(r.map(x=>[x.title,x.jobId]),[['학예회','j']]);
  assert.equal(W.reminders({files:[{...F('z','결과보고.hwp','2024-02-29')}],today:'2025-02-20'})[0].at,'2025-02-28');
});
test('사업: 기본 할 일, 다음 해 복사는 날짜만 비운다, 마감 알림',()=>{
  const j={...W.newJob({title:'현장체험학습',today:'2025-04-01'}),id:'j'};assert.ok(j.tasks.length>=5);assert.equal(j.sec,'담당 업무');
  j.tasks[0].due='2025-04-10';j.tasks[0].done='2025-04-09';j.result='숲 체험 2회';j.doneAt='2025-05-20';j.memo='버스 일찍 예약';
  const c=W.copyJob(j,'2026-04-01');assert.equal(c.tasks.length,j.tasks.length);assert.deepEqual([c.tasks[0].due,c.tasks[0].done,c.tasks[0].prev,c.doneAt,c.result,c.prevResult,c.memo,c.prevDue,c.from],['','','2025-04-09','','','숲 체험 2회','버스 일찍 예약','2025-05-20','j']);assert.notEqual(c.tasks[0].id,j.tasks[0].id);
  const o={id:'o',title:'학예회',due:'2026-11-07',tasks:[{id:'1',t:'안내장',due:'2026-11-01',done:''},{id:'2',t:'연습',due:'2026-11-02',done:'2026-11-01'},{id:'3',t:'정리',due:'2026-12-01',done:''}]};
  assert.deepEqual(W.dueTasks([o,{...o,id:'d',doneAt:'2026-11-01'}],'2026-11-03').map(x=>[x.text,x.left]),[['안내장',-2],['마감',4]]);
});
test('한 줄 실적 읽기',()=>{
  const p=s=>{const r=W.parseLog(s,'2026-12-28');return [r.date,r.kind,r.text,r.hours,r.count,r.sec];};
  assert.deepEqual(p('5/12 AI 활용 수업 연수 15시간'),['2026-05-12','연수','AI 활용 수업 연수',15,0,'전문성개발']);
  assert.deepEqual(p('9월 3일 동료장학 수업 공개'),['2026-09-03','수업공개','동료장학 수업 공개',0,0,'학습지도']);
  assert.deepEqual(p('학부모 상담 3회'),['2026-12-28','학부모 상담','학부모 상담',0,3,'생활지도']);
  assert.equal(p('어제 교내 과학 대회 지도')[0],'2026-12-27');assert.equal(p('2026.4.2. 독서 활동')[0],'2026-04-02');
  assert.equal(W.parseLog('12/20 체육회 운영','2027-01-05').date,'2026-12-20','해가 바뀌면 지난해로');
  assert.equal(W.parseLog('2/30 회의','2026-05-01').date,'2026-05-01');assert.equal(W.parseLog('3번째 회의','2026-05-01').count,0);
  assert.equal(W.logLine({kind:'연수',text:'AI 활용 수업 연수',hours:15}),'AI 활용 수업 연수 이수(15시간)');
  assert.deepEqual(W.totals([{kind:'연수',hours:15},{kind:'연수',hours:30},{kind:'수업공개'},{kind:'수업공개',count:2},{kind:'연수',hours:9,del:true}]),{hours:45,open:3,contest:0,student:0,parent:0});
});
const SELF=`2. 평가 기간： 2025년 3월 1일부터
○ 소속：가나초
4. 평가자 기초 자료
○ 담당 학년 및 학급: 5학년
○ 연간 수업공개 실적: 2번
○ 그 밖의 실적 사항
- 연간 연수 이수 실적: 121시간 이수
5. 자기실적 평가
가. 학습지도
○ 학습지도 추진 목표(학년 초에 계획되었던 목표)
- 독서 교육 강화
○ 학습지도 추진 실적(구체적으로 작성)
- 아침 독서 활동
나. 생활지도
○ 생활지도 추진 목표
- 바른 인성 함양
○ 생활지도 추진 실적
- 예절 교육 실시
다. 전문성개발
○ 전문성개발 추진 목표
- 연수 이수
라. 담당 업무
○ 담당 업무 추진 실적
- 체육회 개최
○ 창의적 업무개선 사항
- 해당사항 없음
※ 자기 평가 종합 상황
2025년 12월 19일`;
test('자기실적평가서: 작년 틀을 읽고 올해 기록만 확인된 줄로 넣는다',()=>{
  const prev=W.parseSelf(SELF);assert.deepEqual(prev.basics.map(b=>b.label),['담당 학년 및 학급','연간 수업공개 실적','연간 연수 이수 실적']);assert.deepEqual(prev.sections.map(s=>s.key),W.SECTIONS);
  const L=W.draftLines({prev,jobs:[{id:'j',title:'건강체력 체육회',sec:'담당 업무',doneAt:'2026-05-20',result:''},{id:'x',title:'안 끝난 일',sec:'담당 업무',doneAt:''}],logs:[{id:'g',date:'2026-05-12',kind:'연수',text:'AI 연수',hours:15}]});
  assert.deepEqual(L.filter(l=>l.st==='ok').map(l=>[l.sec,l.t]),[['전문성개발','AI 연수 이수(15시간)'],['담당 업무','건강체력 체육회 추진']]);assert.equal(L.filter(l=>l.st==='old').length,7);
  const t=W.selfAll([{label:'연수',v:'15시간',st:'ok'},{label:'담임',v:'O',st:'old'}],L);assert.match(t,/AI 연수 이수/);assert.doesNotMatch(t,/독서 교육 강화|담임/,'확인하지 않은 작년 문장은 복사되지 않는다');
  assert.equal(W.basicValue('연간 연수 이수 실적',{hours:45}),'45시간 이수');assert.equal(W.basicValue('연간 학부모 상담 실적',{student:9,parent:0}),'');
});
test('정량평가: 배점표를 묶고, 숫자로 알 수 있는 칸만 고른다',()=>{
  const H=['평가요소','평가 내용','평가 내용','배점','실적내용','평정점'],T=[{rows:[H,['학습','1) 주당 수업시간','24시간 이상','10','24시간','10'],['학습','1) 주당 수업시간','18이상 23시간 이하','9','24시간','10'],['생활','2) 다인수 학급','20명 이상','10','18명','9'],['생활','2) 다인수 학급','15이상 20명 미만','9','18명','9'],['생활','1) 곤란도(지도학년)','1,6학년 담임','10','','8'],['생활','1) 곤란도(지도학년)','2~5학년 담임, 전담','8','','8'],['업무','업무 곤란도','그 외 업무','19','','19'],['총점','총점','총점','87','87','87']]}];
  const s=W.parseScore(T);assert.equal(s.length,4);assert.equal(s[0].got,10);const f={weekly:20,students:15,grade:5};assert.deepEqual(s.map(x=>W.suggestScore(x,f)),[1,1,1,-1]);
  assert.equal(W.inRange('90시간 이상이며 2건 이상',100),null);assert.equal(W.inRange('해당됨',3),null);assert.deepEqual(W.parseScore([{rows:[['가','나']]}]),[]);
});
test('찾기: 작년·올해와 낱말, 조사, 글 내용',()=>{
  const fs=[{...F('a','현장체험학습 품의.hwp','2025-05-02'),head:''},{...F('b','현장체험학습 품의.hwp','2026-05-02'),head:''},{...F('c','운영 보고.hwp','2025-09-02'),head:''}],go=(q,t={})=>W.search(fs,q,{year:2026,textOf:id=>t[id]||''}).map(f=>f.id);
  assert.deepEqual(go('작년 현장체험학습 품의'),['a']);assert.deepEqual(go('현장체험학습'),['b','a']);assert.deepEqual(go('2025학년도 품의를'),['a']);assert.deepEqual(go('버스',{c:'버스 두 대'}),['c']);assert.deepEqual(go('없는말'),[]);
});
test('알림과 새 사업의 이름에서 날짜와 연도만 뺀다',()=>{
 for(const [a,b] of [['20260102 학예회 운영 계획.txt','학예회 운영 계획'],['2025학년도 현장체험학습 계획.hwp','현장체험학습 계획'],['260102_품의서.hwpx','품의서'],['학예회 결과(2025.12.19.).hwp','학예회 결과'],['2025. 12. 19. 안내장.pdf','안내장'],['교구 구입 2000000원.xlsx','교구 구입 2000000원'],['4학년 1학기 평가계획.hwp','4학년 1학기 평가계획'],['2025.2학기 가나초등학교 5학년 행동발달_vol1.hwpx','2학기 5학년 행동발달'],['2025.hwp','2025.hwp']])assert.equal(W.titleOf(a),b);
});
