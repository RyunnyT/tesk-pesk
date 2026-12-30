// 1년 업무 흐름도 계산 (shared/flow-core.js) — 이름과 문서는 모두 지어낸 것
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../shared/flow-core.js'),{DOCS,CAL_LAST,CAL_NEXT}=require('./flow-fixture.cjs');
const read=(d,i=0)=>({...C.readDoc(d),id:'d'+i,head:d.text.slice(0,400)}),doc=(name,text,modified='2026-04-16',more={})=>read({name,text,modified,...more});
const pack=(works)=>works.flatMap(w=>C.itemsOf(w).map((i,n)=>({id:w.name+n,w:w.name,kind:i.kind,year:i.year,old:i.date,oldTo:i.to,what:i.what,line:i.line,gov:i.gov})));
const cals=()=>{const a=C.readCalendar(CAL_LAST),b=C.readCalendar(CAL_NEXT),mk=c=>C.calendar({year:c.year,marks:c.marks,days:c.items.filter(i=>i.kind==='off').map(i=>({...i,name:i.what}))});return {old:mk(a),now:mk(b)};};
const now0=C.calendar({year:2027});

test('같은 주 같은 요일: 5월 8일(금) → 5월 7일(금)',()=>{
 assert.equal(C.sameWeek('2026-05-08',1),'2027-05-07');assert.equal(C.day('2027-05-07'),'금');
 assert.equal(C.sameWeek('2027-12-31',1),'2028-12-29');assert.equal(C.sameWeek('2028-02-29',1),'2029-02-27');
 for(let d='2026-03-01';d<'2027-03-01';d=new Date(Date.parse(d)+86400000).toISOString().slice(0,10)){const v=C.sameWeek(d,1);assert.equal(C.day(v),C.day(d));assert.ok(Math.abs((Date.parse(v)-Date.parse(d))/86400000-365)<=3);}
});
test('행사 22일 전에 올린 계획 → 2027년 4월 15일(목)',()=>{
 const [w]=C.groupDocs([read(DOCS[1])]),p=C.plan(pack([w]),now0),d=p.find(x=>x.item.kind==='draft'),e=p.find(x=>x.item.kind==='event');
 assert.equal(e.date,'2027-05-07');assert.equal(d.date,'2027-04-15');assert.equal(C.day(d.date),'목');assert.equal(d.why,'행사 22일 전');assert.equal(d.ok,false,'옮긴 날짜는 예상');
});
test('행사일을 고치면 기안도 따라 셈한다. 확정한 기안은 그대로',()=>{
 const [w]=C.groupDocs([read(DOCS[1])]),items=pack([w]);items.find(i=>i.kind==='event').set='2027-05-14';
 assert.equal(C.plan(items,now0).find(x=>x.item.kind==='draft').date,'2027-04-22');
 Object.assign(items.find(i=>i.kind==='draft'),{set:'2027-04-15',ok:true});assert.equal(C.plan(items,now0).find(x=>x.item.kind==='draft').date,'2027-04-15');
});
test('쉬는 날에 걸리면 표시하고 앞뒤 평일을 권하지만 날짜는 그대로',()=>{
 const [w]=C.groupDocs([read(DOCS[1])]),r=C.plan(pack([w]),now0).find(x=>/협의회/.test(x.item.what));
 assert.equal(r.date,'2027-05-13');assert.deepEqual(r.rest,{why:'부처님오신날',before:'2027-05-12',after:'2027-05-14'});
 const {now}=cals();assert.equal(C.check('2027-05-04',now).why,'재량휴업일');assert.equal(C.check('2027-08-10',now).why,'여름방학');assert.equal(C.check('2027-08-10',now).after,'2027-08-23');assert.equal(C.check('2027-05-08',now).why,'토요일');assert.equal(C.check('2027-05-07',now),null);
});
test('월말은 같은 날짜, 교육청 제출일은 같은 주와 새 공문 확인',()=>{
 const m=(i,o={})=>C.move({kind:'due',year:2026,line:'12. 31.까지 제출',old:'2026-12-31',...i},{now:now0,...o});
 assert.equal(m({}).date,'2027-12-31');assert.equal(m({old:'2027-02-28',line:'2월 말일까지'}).date,'2028-02-29');
 const g=m({old:'2026-04-10',line:'제출기한: 2026. 4. 10.(금)까지',gov:true});assert.equal(g.date,'2027-04-09');assert.equal(g.check,true);
});
test('학기 초와 말은 개학일과 방학식에서 센다',()=>{
 const {old,now}=cals(),m=(d,kind='etc')=>C.move({kind,year:2026,old:d,what:'',line:''},{old,now});
 assert.deepEqual([m('2026-03-03').date,m('2026-03-03').why],['2027-03-02','개학하는 날']);
 assert.equal(m('2026-03-05').date,'2027-03-04');assert.equal(m('2026-03-05').why,'개학 뒤 3일째');
 assert.equal(m('2026-07-22').date,'2027-07-21');assert.match(m('2026-07-22').why,/여름방학식 2일 전/);assert.equal(m('2026-05-20').rule,'week');
});
test('올해 문서는 옮기지 않고, 직접 적은 것은 확정',()=>{
 const p=C.plan([{id:'a',w:'가',kind:'due',year:2027,old:'2027-04-09',what:'',line:''},{id:'b',w:'가',kind:'event',set:'2027-04-10',what:'회의'}],now0);
 assert.deepEqual(p.map(x=>[x.date,x.ok]),[['2027-04-09',false],['2027-04-10',true]]);assert.equal(p[1].rest.why,'토요일');
});
test('기간은 길이를 지키고, 두 해 치를 넣으면 새 해 것만 남는다',()=>{
 assert.deepEqual((({date,to})=>[date,to])(C.move({kind:'event',year:2026,old:'2026-10-14',oldTo:'2026-10-16',line:''},{now:now0})),['2027-10-13','2027-10-15']);
 const p=C.plan([{id:'a',w:'체육대회',kind:'event',year:2025,old:'2025-05-09',what:'',line:''},{id:'b',w:'체육대회',kind:'event',year:2026,old:'2026-05-08',what:'',line:''}],now0);assert.deepEqual(p.map(x=>!!x.dup),p.map(x=>x.item.year===2025));
});

test('문서에서 날짜를 모두 찾고 근거 문장을 붙인다',()=>{
 const d=read(DOCS[1]),k=d.items.map(i=>[i.kind,i.date,i.what]);
 assert.deepEqual(k,[['apply','2026-04-22','참가 종목 신청'],['event','2026-05-08',''],['etc','2026-05-06','사전 안전 점검'],['etc','2026-05-14','평가 협의회'],['draft','2026-04-16','체육대회 운영 계획']]);
 assert.ok(d.items.every(i=>i.line));assert.match(d.items[1].line,/일시: 2026\. 5\. 8\.\(금\)/);assert.ok(!d.items.some(i=>i.date==='2026-01-05'),'1.5배수는 날짜가 아니다');
});
test('표의 추진 일정도 읽는다. 표 안 글이 한 줄씩 흩어져 있어도 한 번만',()=>{
 const rows=[['일정','내용','담당'],['4.15','계획 수립 및 결재','체육부'],['4. 20.(월) ~ 4. 24.(금)','참가 신청','담임'],['5. 8.(금)','체육대회','전체']];
 const d=doc('체육대회 추진 계획.hwp','체육대회 추진 계획\n일시: 2026. 5. 8.(금)\n'+rows.flat().join('\n')+'\n2026. 4. 16.','2026-04-16',{tables:[{title:'추진 일정',rows}]});
 const [w]=C.groupDocs([d]),i=C.itemsOf(w);
 assert.ok(i.some(x=>x.kind==='draft'&&x.date==='2026-04-15'&&/계획 수립/.test(x.what)));assert.ok(i.some(x=>x.kind==='apply'&&x.date==='2026-04-20'&&x.to==='2026-04-24'));assert.equal(i.filter(x=>x.date==='2026-05-08').length,1);
});
test('받은 공문은 기안으로 보지 않고, 내부결재와 우리 학교 공문은 기안으로 본다',()=>{
 const g=read(DOCS[5]);assert.equal(g.gov,true);assert.deepEqual(g.items.map(i=>[i.kind,i.date]),[['apply','2026-03-27'],['due','2026-04-10']]);assert.ok(!g.items.some(i=>i.date==='2026-03-02'),'관련 공문의 날짜는 뺀다');
 const own=doc('현장체험학습 차량 임차 품의.hwp','샛별초등학교\n수신  내부결재\n제목  현장체험학습 차량 임차 품의\n1. 관련: 샛별초등학교-10(2026. 4. 2.)\n끝.\n시행 샛별초등학교-55 (2026. 4. 9.)');
 assert.equal(own.gov,false);assert.deepEqual(own.items.map(i=>[i.kind,i.date]),[['draft','2026-04-09']]);assert.equal(own.core,'현장체험학습');
});
test('연도 없는 날짜는 그 학년도 안으로 읽는다',()=>{
 const d=doc('2026학년도 독서교육 운영 계획.hwp','2026학년도 독서교육 운영 계획\n독서 주간 운영 기간: 9. 7.(월)~9. 11.(금)\n결과 제출: 1. 8.(금)까지\n사전 협의: 2. 20.(금)\n2024. 5. 3. 지난 행사');
 assert.deepEqual(d.items.filter(i=>i.kind!=='draft').map(i=>i.date).sort(),['2026-02-20','2026-09-07','2027-01-08']);
});
test('쓴 날을 모르면 기안을 만들지 않는다. 글을 못 읽어도 이름은 쓴다',()=>{
 assert.equal(doc('급식 운영 계획.hwp','급식 운영 계획','2026-04-16',{moved:true}).items.length,0);
 const d=doc('20260428 체육대회 물품 구입 품의.hwp','','2027-01-05',{moved:true});assert.deepEqual(d.items.map(i=>[i.kind,i.date,i.line]),[['draft','2026-04-28','파일 이름에 적힌 날']]);
});

test('같은 일끼리 묶고 마지막 판만 쓴다',()=>{
 const {keep,old}=C.lastOnly(DOCS.map(read));assert.deepEqual(old.map(o=>[o.doc.name,o.by.name]),[['2026학년도 체육대회 운영 계획(초안).hwp','2026학년도 체육대회 운영 계획(최종).hwp']]);
 const w=C.groupDocs(keep).find(w=>w.name==='체육대회');assert.equal(w.docs.length,3);assert.equal(C.itemsOf(w).filter(i=>i.kind==='event').length,1,'여러 문서에 적힌 같은 행사는 하나');
 const r=a=>C.lastOnly(a.map((n,i)=>doc(n,'','2026-04-1'+i))).keep.map(d=>d.name);
 assert.deepEqual(r(['가을 축제 계획 v1.hwp','가을 축제 계획 v3.hwp','가을 축제 계획 v2.hwp']),['가을 축제 계획 v3.hwp']);
 assert.equal(r(['20260310 스포츠클럽 물품 품의.hwp','20260910 스포츠클럽 물품 품의.hwp']).length,2,'날짜가 먼 품의는 다른 문서');
 assert.equal(r(['3학년 현장체험학습 계획.hwp','5학년 현장체험학습 계획.hwp']).length,2);assert.equal(r(['물품 구입 품의(축구공).hwp','물품 구입 품의(조끼).hwp']).length,2);
});
test('이름이 두루뭉술하면 폴더 이름을 업무로 쓴다',()=>{assert.equal(C.coreOf('운영 계획.hwp','2026 업무/학예회/운영 계획.hwp'),'학예회');assert.equal(C.coreOf('학예회 안내장.hwp','2026 업무/기안문서/학예회 안내장.hwp'),'학예회');});
test('업무 이름을 고쳐 두면 다음 문서도 그 이름과 묶음을 따른다',()=>{
 const [w]=C.groupDocs([read(DOCS[2])],[{topic:'체육대회',g:'once',name:'한마음 체육대회'}]);assert.deepEqual([w.name,w.g,w.why],['한마음 체육대회','once','전에 고치신 대로예요']);
});

test('네 묶음과 확인해 주세요',()=>{
 const g=n=>C.groupOf({name:n}).g;
 for(const [n,v] of [['자기실적평가서.hwp','all'],['아동학대 신고의무자 교육 이수 결과.hwp','all'],['개인정보보호 연수 이수증.pdf','all'],['교원능력개발평가 자료.hwp','all'],['학교폭력 예방교육 이수증.pdf','all'],
  ['학급교육과정 운영 계획.hwp','home'],['학급경영 계획.hwp','home'],['1학기 통지표 문구.hwp','home'],['학부모 상담주간 안내.hwp','home'],
  ['학교폭력 예방교육 운영 계획.hwp','duty'],['학교폭력 예방교육 실적 보고.hwp','duty'],['체육대회 물품 구입 품의.hwp','duty'],['현장체험학습 안전교육 계획.hwp','duty'],
  ['개교 50주년 기념식 계획.hwp','once'],['코딩 연수 이수증.pdf','once'],['장애인식개선교육 결과.hwp',''],['성희롱 예방교육 이수 현황.hwp',''],['회의 메모.hwp','']])assert.equal(g(n),v,n);
 assert.ok(C.groupOf({name:'장애인식개선교육 결과.hwp'}).why.length>5,'왜 그렇게 봤는지 보여 준다');
});
test('같은 주제라도 내 이수 기록과 맡은 업무는 따로 묶는다',()=>{
 const w=C.groupDocs(C.lastOnly(DOCS.map(read)).keep.filter(d=>!d.off)),v=w.filter(x=>x.yid==='violence');
 assert.deepEqual(Object.fromEntries(v.map(x=>[x.name,x.g])),{'학교폭력 예방교육':'all','학교폭력 예방교육 운영':'duty'});
 assert.deepEqual(w.filter(x=>!x.g).map(x=>x.name).sort(),['성희롱 등 폭력 예방교육','장애인식개선교육','학교체육 활성화']);assert.ok(w.some(x=>x.name==='교원평가'&&C.itemsOf(x).length));
});
test('학생 개인의 일이 담긴 문서는 빼 두고 근거 문장도 남기지 않는다',()=>{
 const d=read(DOCS[16]);assert.equal(d.secret,true);assert.equal(d.off,true);assert.ok(d.items.every(i=>!i.line&&i.what==='학생 관련 업무'));
 for(const n of ['상담 기록 4월.hwp','학교폭력 전담기구 심의 결과.hwp','아동학대 의심 신고서.hwp'])assert.ok(C.isPrivate(n,''),n);
 for(const n of ['아동학대 신고의무자 교육 이수 결과.hwp','학교폭력 예방교육 운영 계획.hwp','학부모 상담주간 안내.hwp','특수교육 연수 이수증.hwp'])assert.ok(!C.isPrivate(n,''),n);
});
test('이건 하셨나요: 못 찾은 것만, 담임이 아니면 담임 일은 묻지 않는다',()=>{
 const works=[{yid:'violence',g:'duty'},{yid:'child',g:'all'}],ids=o=>C.missing({works,...o}).map(x=>x.id);
 assert.ok(ids({}).includes('violence'),'맡은 업무로 한 것은 내 이수 기록이 아니다');assert.ok(!ids({}).includes('child'));assert.ok(!ids({}).includes('klass'));assert.ok(ids({home:true}).includes('klass'));assert.ok(!ids({off:{virus:true}}).includes('virus'));assert.equal(C.missing({works,answers:{self:'done'}}).find(x=>x.id==='self').a,'done');
});

test('학사일정표: 달이 가로로 놓인 표',()=>{
 const a=C.readCalendar(CAL_NEXT);assert.equal(a.year,2027);assert.deepEqual(a.marks,{open1:'2027-03-02',vac1:'2027-07-23',open2:'2027-08-23',vac2:'2027-12-30',end:'2028-02-10'});
 assert.ok(a.items.some(i=>i.kind==='off'&&i.date==='2027-05-04'));assert.ok(a.items.some(i=>i.kind==='exam'&&i.date==='2027-04-14'));assert.ok(a.items.some(i=>i.date==='2027-10-20'&&i.to==='2027-10-21'),'이틀짜리는 한 기간으로');
});
test('학사일정표: 월, 일, 행사가 줄마다 있는 표',()=>{
 const a=C.readCalendar({name:'학사일정.xlsx',tables:[{title:'2027학년도 학사일정',rows:[['월','일','요일','행사명','비고'],['3','2','화','개학식, 입학식',''],['3','15~19','월~금','학부모 상담주간','담임'],['7','23','금','여름방학식',''],['8','23(월)','월','2학기 개학식',''],['12','30','목','겨울방학식',''],['1','28','금','개학식',''],['2','9','수','종업식','']]}]});
 assert.deepEqual(a.marks,{open1:'2027-03-02',vac1:'2027-07-23',open2:'2027-08-23',vac2:'2027-12-30',open3:'2028-01-28',end:'2028-02-09'});assert.ok(a.items.some(i=>i.what==='학부모 상담주간'&&i.date==='2027-03-15'&&i.to==='2027-03-19'));
});
test('학사일정표: 달마다 칸 하나에 "입학식(2)"처럼 적힌 표',()=>{
 const a=C.readCalendar({name:'2027학년도 연간 행사 계획.hwp',tables:[{title:'',rows:[['월','주요 행사'],['3월','개학식(2), 학부모총회(17일)\n진단평가(9~10)'],['4월','3 과학의 날 행사\n6학년 졸업사진 촬영(8)'],['7월','여름방학식(23.금)']]}]}),k=a.items.map(i=>i.date.slice(5)+(i.to?'~'+i.to.slice(5):'')+' '+i.what);
 assert.deepEqual(k,['03-02 개학식','03-09~03-10 진단평가','03-17 학부모총회','04-03 과학의 날 행사','04-08 6학년 졸업사진 촬영','07-23 여름방학식']);
});
test('학사일정표: 요일 달력과, 주마다 행사 칸이 있는 표',()=>{
 const a=C.readCalendar({name:'2027학년도 월중행사.hwp',tables:[{title:'4월 행사 계획',rows:[['일','월','화','수','목','금','토'],['28','29','30','31','1','2 식목 행사','3'],['4','5','6','7','8','9','10'],['','','과학 행사','','','현장체험학습',''],['11','12','13','14 진단평가','15','16','17']]}]});
 assert.deepEqual(a.items.map(i=>i.date+' '+i.what),['2027-04-02 식목 행사','2027-04-06 과학 행사','2027-04-09 현장체험학습','2027-04-14 진단평가']);
 const b=C.readCalendar({name:'2027학년도 학사력.hwp',tables:[{title:'',rows:[['월','주','일','월','화','수','목','금','토','행사'],['3','1','28','1','2','3','4','5','6','개학식(2), 1학년 적응활동(3~5)'],['3','5','28','29','30','31','1','2','3','학부모 공개수업(31), 식목 행사(2)']]}]});
 assert.deepEqual(b.items.map(i=>i.date+(i.to?'~'+i.to:'')+' '+i.what),['2027-03-02 개학식','2027-03-03~2027-03-05 1학년 적응활동','2027-03-31 학부모 공개수업','2027-04-02 식목 행사']);
});
test('학사일정표: 글로 적힌 것과 방학 기간만 적힌 것, 요일로 해 알아내기',()=>{
 const a=C.readCalendar({name:'학사일정.pdf',text:'학사일정 안내\n3. 2.(화) 개학식, 3. 17.(수) 학부모총회\n여름방학: 7. 24.(토) ~ 8. 22.(일)\n재량휴업일 5. 4.(화)\n겨울방학: 2027. 12. 31.(금) ~ 2028. 1. 27.(목)'},{today:'2026-12-28'});
 assert.equal(a.year,2027);assert.equal(a.marks.vac1,'2027-07-23');assert.equal(a.marks.open2,'2027-08-23');assert.equal(a.marks.vac2,'2027-12-30');assert.equal(a.marks.open3,'2028-01-31','설 연휴와 주말을 건너뛴다');assert.ok(a.items.some(i=>i.kind==='off'));
 assert.equal(C.calendarYear('학사일정','3. 2.(화) 개학 7. 23.(금) 방학',[],'2026-12-28'),2027);
});
test('학사일정표: 시작일과 종료일, 방학이 가로로 놓인 표',()=>{
 const a=C.readCalendar({name:'2027학년도 학사일정',tables:[{title:'',rows:[['구분','시작일','종료일'],['여름방학','2027-07-24','2027-08-22']]},{title:'',rows:[['구분','여름방학','겨울방학'],['방학식','7. 23.(금)','12. 30.(목)'],['개학식','8. 23.(월)','1. 31.(월)']]}]});
 assert.ok(a.items.some(i=>i.what==='여름방학'&&i.to==='2027-08-22'));assert.deepEqual([a.marks.vac1,a.marks.open2,a.marks.vac2,a.marks.open3],['2027-07-23','2027-08-23','2027-12-30','2028-01-31']);
});
test('학사일정표인지, 어떤 일정인지',()=>{
 for(const n of ['2027학년도 학사일정(안).hwp','학사력.xlsx','4월 월중행사.hwp'])assert.ok(C.isCalendar(n,''),n);assert.ok(!C.isCalendar('체육대회 계획.hwp','개학 뒤 방학식 전까지'));
 for(const [w,k] of [['재량휴업일','off'],['개교기념일','off'],['여름방학식','vac'],['졸업식','vac'],['입학식','open'],['중간평가','exam'],['어린이날','holiday'],['방학 중 돌봄','event'],['체육대회','event']])assert.equal(C.kindOf(w),k,w);
});

test('공휴일: 대체공휴일까지, 모르는 해는 모른다고 한다',()=>{
 assert.equal(C.holiday('2027-05-13'),'부처님오신날');assert.equal(C.holiday('2027-05-03'),'대체공휴일(노동절)');assert.equal(C.holiday('2027-06-07'),'');assert.equal(C.holiday('2028-01-27'),'설날(발표 전)');
 const h=C.holidaysOf(2027);assert.deepEqual([h.soon,h.none],[[2028],[]]);assert.equal(h.list[0].date,'2027-03-01');assert.deepEqual(C.holidaysOf(2028).none,[2029]);
 // 대체공휴일은 모두 평일이고, 까닭이 된 공휴일은 주말
 for(const [y,o] of Object.entries(C.HOLIDAYS))for(const [k,n] of Object.entries(o))if(/^대체/.test(n))assert.ok(!'토일'.includes(C.day(y+'-'+k)),y+k);
});
test('다시 넣어도 같은 열쇠, 지도의 달',()=>{
 assert.equal(C.itemKey('체육대회',{kind:'event',date:'2026-05-08',what:'다른 말'}),C.itemKey('체육 대회',{kind:'event',old:'2026-05-08',what:''}));
 assert.deepEqual(C.months(2027).slice(0,2).concat(C.months(2027).slice(-1)),['2027-03','2027-04','2028-02']);assert.equal(C.months(2027,['2027-02-19'])[0],'2027-02');
});

test('명단에 없는 이름도 가린다(이름은 모두 지어낸 것)',()=>{
 const M=C.maskNames;
 assert.equal(M('대표: 최가온 학생, 4. 24.(금)까지'),'대표: ○○○ 학생, 4. 24.(금)까지');
 assert.equal(M('성명: 정 나 래'),'성명: ○○○');assert.equal(M('참가: 최가온, 정나래, 오마루'),'참가: ○○○, ○○○, ○○○');
 assert.equal(M('5학년 2반 최가온'),'5학년 2반 ○○○');assert.equal(M('5학년 2반 13번 최가온'),'5학년 2반 13번 ○○○');assert.equal(M('최가온 학생의 보호자'),'○○○ 학생의 보호자');
 for(const s of ['신청한 학생은 4. 22.(수)까지 제출','2. 참가 신청: 4. 22.(수)까지','가. 일시: 2026. 5. 8.(금) 09:00~12:00','전교생 대상 학교폭력 예방교육','이수증, 신청서, 안내장 제출','선거일, 현충일','한글날, 설명회','5학년 2반 현장체험학습','체육대회 운영 계획','장애인식개선교육 결과','성명: 해당 없음'])assert.equal(M(s),s,s);
});

/* ── 실제 문서 묶음에서 드러난 것들(자료는 지어낸 것) ── */
test('파일 이름의 머리말과 선생님 이름을 떼고, 받은 곳을 안다',()=>{
 const N=['계획서(한도윤).hwp','평가_한도윤.hwp','신청서(한도윤)1.hwp','안내(최가온).hwp'];assert.deepEqual(C.selfNames(N),['한도윤']);
 assert.equal(C.cleanName('★붙임 2. 체육대회 계획(한도윤).hwp',['한도윤']).name.replace(/\s+/g,' '),'체육대회 계획 .hwp');
 assert.equal(C.cleanName('한빛교육지원청 교육과정과_붙임1 신청서.hwp').from,'한빛교육지원청 교육과정과');
});
test('개인의 일, 서식, 명단은 까닭과 함께 뺀다',()=>{
 const why=n=>{const d=doc(n,'2026. 5. 8.(금)까지 제출');return [d.offWhy,d.off];};
 for(const n of ['범죄경력 조회 회신서(최가온).pdf','심리평가보고서.pdf','비상연락망.xlsx','장학금 신청서.hwp','상담기록부.hwp','개인정보 수집 동의서.pdf'])assert.deepEqual(why(n),['secret',true],n);
 assert.deepEqual(why('(서식) 운영계획서.hwp'),['form',true]);assert.deepEqual(why('5학년 명렬표.xlsx'),['roster',true]);
 assert.equal(doc('체육대회 운영 계획.hwp','가. 일시: 2026. 5. 8.(금)').offWhy,'');
});
test('나눠 둔 폴더가 곧 업무이고, 「기타」 같은 폴더는 업무가 아니다',()=>{
 const T='가. 일시: 2026. 5. 8.(금)',D=[['작년/텃밭/모종 심기 계획.hwp','모종 심기 계획.hwp'],['작년/텃밭/물 주기 안내.hwp','물 주기 안내.hwp'],['작년/기타/독서 행사 계획.hwp','독서 행사 계획.hwp'],['작년/기타/급식 안내 계획.hwp','급식 안내 계획.hwp']].map(([path,name],i)=>read({name,text:T,modified:'2026-04-16',path},i));
 const g=C.groupDocs(D);assert.equal(g.find(w=>w.docs.length===2)?.name,'텃밭');assert.equal(g.length,3);
});
test('날짜가 잔뜩 적힌 시수표의 날짜는 일정으로 삼지 않는다',()=>{
 const text=Array.from({length:20},(_,i)=>`${i%9+4}. ${i+2}.(${C.day(`2026-${String(i%9+4).padStart(2,'0')}-${String(i+2).padStart(2,'0')}`)}) ${'가나다라마바사아자차'[i%10]}활동하기`).join('\n');
 assert.equal(doc('활동 운영 계획.hwp',text).items.filter(i=>i.kind==='etc').length,0);
});
test('「3월 3주차」는 3월 3일이 아니고, 제목은 무슨 일인지만 남긴다',()=>{
 assert.equal(doc('부원 모집 계획.hwp','1) 3월 3주차에 공고 및 면접').items.filter(i=>i.date.endsWith('03-03')).length,0);
 const e=doc('알뜰시장 운영 계획.hwp','가. 만족도 조사 개요\n나. 일시: 2026. 5. 8.(금) 10:00').items.find(i=>i.kind==='event');assert.equal(e.date,'2026-05-08');assert.ok(!/일시/.test(e.what));
});
test('회의록에 적힌 행사는 바로 위의 이름을 쓴다',()=>{
 const e=doc('학생 자치회 회의록.hwp','1. 10월 행사 계획\n1) 줄넘기 대회(최가온 의견)\n- 운영 기간: 2026. 11. 2.(월) ~ 11. 6.(금)').items.find(i=>i.kind==='event');
 assert.equal(e.what,'줄넘기 대회');assert.equal(e.to,'2026-11-06');
});
test('다음 학년도 이름이어도 그 전에 쓴 문서는 쓴 해의 일이다',()=>{
 assert.equal(doc('2027학년도 자치회 선거 계획.hwp','후보자 등록: 2026. 12. 7.(월) ~ 2026. 12. 10.(목)\n선거 일시: 2026. 12. 22.(화)','2026-12-03').year,2026);
});
test('다른 문서 속의 학사일정과 시수표에서 개학·방학을 찾는다',()=>{
 const rows=[['월','일정'],['3','1(월) 삼일절 2(화) 입학식'],['5','4(화) 재량휴업일 5(수) 어린이날'],['6','6(일) 현충일'],['7','16(금) 여름방학식'],['8','18(수) 2학기 개학'],['10','3(일) 개천절 9(토) 한글날'],['12','25(토) 성탄절']];
 const got=C.embedded({name:'협의 자료.hwp',tables:[{title:'2027학년도 학사일정(안)',rows}]},{today:'2026-12-28'});
 assert.equal(got.length,1);assert.equal(got[0].year,2027);assert.ok(got[0].items.some(i=>i.kind==='off'&&i.date==='2027-05-04'));
 assert.deepEqual(C.embedded({name:'계획.hwp',tables:[{title:'',rows:[['순','내용'],['1','준비']]}]}),[]);
 assert.equal(C.calendarNamed('2027학년도 학사일정.hwp'),true);assert.equal(C.calendarNamed('현장체험학습 계획.hwp'),false);
});
test('담임·담당으로 적힌 교직원과 회장 이름도 가린다',()=>{
 assert.equal(C.maskNames('3학년 담임 최가온 4학년 담임 정나래 수영장'),'3학년 담임 ○○○ 4학년 담임 ○○○ 수영장');assert.equal(C.maskNames('담당자: 최가온'),'담당자: ○○○');assert.equal(C.maskNames('전교 회장(최가온) 소감'),'전교 회장(○○○) 소감');
 for(const s of ['학급 담임 선생님께 제출','담당자 연수 2026. 5. 8.','회장 선거 안내'])assert.equal(C.maskNames(s),s);
});

/* ── 학기 초에 고르기 ── */
test('이름에 적힌 학년을 읽는다',()=>{
 for(const [n,g] of [['5학년 계획',[5]],['2026학년도 1학기 안내',[]],['2026학년 1학기 5학년',[5]],['5,6학년 체험',[5,6]],['3~4학년 수영',[3,4]],['점검표(5-1)',[5]],['1~6학년 명단',[]]])assert.deepEqual(C.gradesOf(n),g,n);
});
test('맡은 업무와 학년에 맞는 문서를 추천한다',()=>{
 const T='가. 일시: 2026. 5. 8.(금)',mk=(name,i,path='')=>read({name:name+'.hwp',text:T,modified:'2026-04-16',path},i),W=C.groupDocs([mk('학생자치회 임원선거 계획',1),mk('도서관 행사 계획',2),mk('5학년 현장체험학습 계획',3),mk('3학년 현장체험학습 계획',4),mk('자기실적평가서',5),mk('학급경영 계획',6),mk('개교 50주년 기념식 계획',7)]);
 const on=who=>W.filter(w=>C.recommend(w,who).on).flatMap(w=>w.docs.filter(d=>!C.recommend(w,who).skip.includes(d.id)).map(d=>d.name.replace('.hwp',''))).sort();
 assert.deepEqual(on({home:'y',grade:5,duty:['council']}),['5학년 현장체험학습 계획','자기실적평가서','학급경영 계획','학생자치회 임원선거 계획']);
 assert.deepEqual(on({home:'n',duty:['book']}),['도서관 행사 계획','자기실적평가서'],'담임이 아니면 담임 일은 추천하지 않는다');
 assert.ok(on({home:'y',grade:3,duty:[]}).includes('3학년 현장체험학습 계획'));assert.ok(!on({home:'y',grade:3,duty:[]}).includes('5학년 현장체험학습 계획'));
 assert.ok(on({home:'n',duty:['trip']}).includes('3학년 현장체험학습 계획'),'체험학습 담당이면 모든 학년');
 const by=C.recommend({name:'5학년 여름방학',g:'home',docs:[{id:'a',name:'방학 안내.hwp'},{id:'b',name:'5학년 방학 과제.hwp'}]},{home:'y',grade:3});assert.equal(by.on,false,'업무 이름에 적힌 학년도 본다');
 const own=W.find(w=>/50주년/.test(w.name));assert.equal(C.recommend(own,{own:[own.name]}).on,false);
});
test('학년마다 하는 일을 보이고, 문서에 있으면 묻지 않는다',()=>{
 const ids=g=>C.gradeWork(g).map(t=>t.id);assert.ok(ids(1).includes('gr-health')&&ids(4).includes('gr-health')&&!ids(5).includes('gr-health'));assert.ok(ids(6).includes('gr-middle')&&!ids(5).includes('gr-middle'));
 const miss=(names,o={})=>C.missing({works:[],home:true,grade:5,names,...o}).filter(x=>x.g==='grade').map(x=>x.id);
 assert.ok(miss([]).includes('gr-camp'));assert.ok(!miss(['수련활동 운영 계획']).includes('gr-camp'));assert.deepEqual(miss([],{home:false}),[]);assert.ok(!miss([],{off:{'gr-camp':true}}).includes('gr-camp'));
 assert.ok(!C.gradeWork(1,['교직원 건강검진 복지점수']).find(t=>t.id==='gr-health').found,'교직원 건강검진은 학생 일이 아니다');assert.equal(C.taskOf('gr-camp').name,'수련활동·수학여행');
});
test('매년 하는 일: 올해 했는지, 작년에 언제 했는지를 기록에서 찾는다',()=>{
 const f=(id,name,date,x={})=>({id,name,date,year:+date.slice(0,4)-(+date.slice(5,7)<3?1:0),...x}),run=o=>new Map(C.yearlyList({year:2026,...o}).flatMap(g=>g.rows).map(r=>[r.id,r]));
 assert.deepEqual(C.yearlyList({year:2026}).map(g=>g.rows.length),[5,13,5,0]);
 let m=run({files:[f('a','자기실적평가서.hwp','2025-12-19'),f('b','아동학대 신고의무자 교육 이수증.pdf','2026-05-12'),f('c','2026 청렴 교육 운영계획.hwp','2026-04-01'),f('d','공적조서(교원).hwp','2025-04-20'),f('e','학급경영계획.hwp','2026-03-05')],logs:[{date:'2026-06-02',kind:'연수',text:'심폐소생술 교육 이수'},{date:'2026-06-09',kind:'수업공개',text:'국어 공개'}]});
 assert.deepEqual([m.get('self').state,m.get('self').last.date,m.get('self').last.files[0].id],['todo','2025-12-19','a']);
 assert.deepEqual([m.get('child').state,m.get('child').date],['done','2026-05-12']);assert.equal(m.get('clean').state,'todo','학교 전체의 계획은 내가 들은 교육이 아니다');
 assert.equal(m.get('cpr').state,'done');assert.equal(m.get('open').state,'done');assert.equal(m.get('award').last.year,2025);assert.equal(m.get('klass').state,'seen');
 m=run({answers:{life:'done',virus:'na'},draft:{self:true},own:[{id:'y-1',name:'과학의 날 행사'}],jobs:[{id:'j',title:'과학의 날 행사 운영',doneAt:'2026-04-21'}],files:[f('z','아무개.hwp','2026-05-01',{yid:'award'})]});
 assert.deepEqual(['life','virus','self','y-1','award'].map(k=>m.get(k).state),['done','na','doing','done','done']);
 assert.equal(run({off:{rate:1}}).has('rate'),false);assert.equal(run({flow:[{yid:'privacy',name:'개인정보보호 교육',g:'duty',date:'2026-05-01',year:2026}]}).get('privacy').state,'todo');
 assert.equal(run({files:[f('s','모범학생 표창 추천.hwp','2026-05-01')]}).get('award').state,'todo');
});
