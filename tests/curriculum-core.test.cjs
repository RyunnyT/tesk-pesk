// 교육과정 계산 시험. 숫자는 5학년 2026학년도 편제(국어 188 … 학교자율시간 34, 합 1,088)와 달력에서 손으로 확인한 값이다. 학교 이름과 사람 이름은 넣지 않는다.
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../shared/curriculum-core.js');
const marks={open1:'2026-03-03',vac1:'2026-07-20',open2:'2026-08-19',vac2:'2027-01-06',end:'2027-01-06'},off=[{date:'2026-05-04',name:'학교장 재량휴업일'}],days=C.schoolDays({year:2026,marks,days:off});
const T=`수학 수학 수학 수학 음악
창체 영어 사회 체육 영어
영어 체육 사회 과학 실과
과학 사회 국어 과학 실과
국어 미술 음악 영어 도덕
국어 미술 - 국어 국어`.split('\n').map(l=>l.split(' ')),week=C.DAYS.map((_,w)=>T.map(r=>r[w]).filter(s=>s!=='-')),base=[week,week],hours=[[6,6,5,6,6],[6,6,5,6,6]];
const lens=[{date:'2026-07-10',to:'2026-07-16',by:-1},{date:'2026-07-20',n:4},{date:'2026-12-28',to:'2027-01-06',by:-1}];
const plan={국어:[94,94],사회:[45,45],도덕:[16,16],수학:[66,66],과학:[46,46],실과:[31,31],체육:[48,48],음악:[32,32],미술:[32,32],영어:[66,66],창체:[51,51],학교자율시간:[17,17],'자율·자치':[39,28],동아리:[10,20],진로:[2,3]};
const mk=o=>C.build({days,base,hours,lens,...o});

test('고시의 시간 배당 기준: 교과군을 더하면 총 시간이 된다',()=>{
 for(const g of [1,3,5]){const s=C.STD[g];assert.equal(C.sum(s.groups.map(x=>x[1])),s.total);}
 for(let g=1;g<=6;g++)assert.equal(C.planTotal(C.firstPlan(g)),C.stdOf(g).total/2,g+'학년');
 assert.deepEqual(C.firstPlan(5).과학,[51,51]);assert.deepEqual(C.firstPlan(5).실과,[34,34]);assert.equal(C.firstPlan(2).학교자율시간,undefined);
 assert.deepEqual(C.subjects(4).includes('실과'),false);
});
test('수업일수: 학기별, 요일별',()=>{
 assert.deepEqual(C.countDays(days),[{w:[18,19,19,20,18],n:94},{w:[19,20,21,19,16],n:95}]);
 assert.deepEqual(C.needMarks({open1:'2026-03-03'}),['여름방학식','2학기 개학','겨울방학식(또는 종업식)']);assert.deepEqual(C.needMarks(marks),[]);
 // 겨울방학 뒤에 다시 나오는 학교
 const two=C.schoolDays({year:2026,marks:{...marks,vac2:'2026-12-31',open3:'2027-02-01',end:'2027-02-05'}});assert.equal(two.filter(x=>x.d>='2027-01-01').length,5);assert.ok(two.filter(x=>x.d>='2027-01-01').every(x=>x.sem===2));
});
test('수업일을 하루씩 늘리고 줄이면 방학식이 옮겨 간다',()=>{
 const n=(m,s)=>C.countDays(C.schoolDays({year:2026,marks:m,days:off}))[s-1].n,go=(m,s,k)=>C.shiftEnd({year:2026,marks:m,days:off},s,k);
 assert.deepEqual(go(marks,1,1),{vac1:'2026-07-21'});assert.deepEqual(go(marks,1,-1),{vac1:'2026-07-16'},'제헌절과 주말을 건너뛴다');assert.deepEqual(go(marks,2,1),{vac2:'2027-01-07',end:'2027-01-07'});assert.deepEqual(go(marks,2,-1),{vac2:'2027-01-05',end:'2027-01-05'});
 for(const s of [1,2])for(const k of [1,-1])assert.equal(n({...marks,...go(marks,s,k)},s),n(marks,s)+k);
 const two={...marks,vac2:'2026-12-31',open3:'2027-02-01',end:'2027-02-05'};assert.deepEqual(go(two,2,1),{end:'2027-02-10'},'설 연휴를 건너뛴다');
 assert.equal(go({...marks,vac1:'2026-08-18'},1,1),null);assert.equal(go({},1,1),null);
});
test('학기 시수 합계를 정하면 과목에 나눠진다',()=>{
 for(const [sem,t] of [[1,560],[1,530],[2,500],[2,544]]){const p=C.scalePlan(plan,sem,t);assert.equal(C.planTotal(p,sem),t);assert.equal(C.planTotal(p,3-sem),544);assert.equal(C.sum(C.AREAS.map(a=>p[a][sem-1])),p.창체[sem-1]);if(t<544)['체육','음악','미술'].forEach(s=>assert.deepEqual(p[s],plan[s]));}
 assert.equal(plan.국어[0],94,'원래 계획은 그대로');assert.equal(C.scalePlan({국어:[0,0]},1,10),null);assert.equal(C.scalePlan(plan,1,50),null);
});
test('기초시간표의 주당 시간과 1학기 총 시수',()=>{
 assert.deepEqual(C.weekly(week,hours[0]),{국어:5,사회:3,도덕:1,수학:4,과학:3,실과:2,체육:2,음악:2,미술:2,영어:4,창체:1});
 const t=C.tally(mk());assert.equal(C.haveTotal(t[0]),538);assert.equal(C.haveTotal(C.tally(C.build({days,base,hours}))[0]),545);
 assert.equal(C.planTotal(plan),1088);assert.equal(C.planTotal(plan,1),544);
 assert.equal(mk().find(x=>x.d==='2026-07-15').cells.length,4,'수요일은 5교시에서 한 시간 준다');assert.equal(mk().find(x=>x.d==='2026-07-20').cells.length,4);
});
test('시수 확인: 학교자율시간으로 1주씩 뺀 체육·예술은 알림, 까닭 없이 적으면 주의',()=>{
 const r=C.checkPlan(5,plan);assert.deepEqual(r.filter(x=>x.s==='체육').map(x=>x.t),['note']);assert.deepEqual(r.filter(x=>x.s==='음악').map(x=>x.t),['note']);assert.equal(r.some(x=>x.t==='warn'),false);
 const none=C.checkPlan(5,{...plan,학교자율시간:[0,0],국어:[111,111]});assert.deepEqual(none.filter(x=>x.t==='warn').map(x=>x.s),['체육','음악']);
 assert.ok(C.checkPlan(5,{...plan,체육:[47,48]}).some(x=>x.t==='warn'&&x.s==='체육'),'1주보다 더 빼면 주의');
 assert.ok(C.checkPlan(5,{...plan,국어:[80,80]}).filter(x=>x.t==='warn').length===2);assert.ok(C.checkPlan(5,{...plan,동아리:[9,20]}).some(x=>/1학기 창체는 51시간인데 영역을 더하면 50시간/.test(x.text)));
 assert.deepEqual(C.checkPlan(5,C.firstPlan(5)),[]);
});
test('시수 맞추기: 계획과 같아지고, 칸이 모자란 만큼만 남는다',()=>{
 const b=C.balance({sched:mk(),plan}),s=mk({fit:b.fit}),cmp=C.compare(plan,C.tally(s),C.subjects(5)),tot=i=>C.sum(cmp.filter(x=>!x.area).map(x=>x.diff[i]));
 assert.equal(tot(0),-6);assert.equal(tot(1),-2);assert.equal(C.sum(Object.values(b.lack[1])),6);
 cmp.filter(x=>!x.area).forEach(x=>x.diff.forEach(n=>assert.ok(n<=0&&n>=-6,x.s+n)));
 assert.equal(C.have(C.tally(s)[0],'창체')-51,cmp.find(x=>x.s==='창체').diff[0]);
 s.forEach(x=>{const n={};x.cells.forEach(c=>{const k=C.isCh(c.s)?'창체':c.s;n[k]=(n[k]||0)+1;});Object.entries(n).forEach(([k,v])=>assert.ok(v<=3,x.d+k+v));});
 const many=s.filter(x=>{const n={};x.cells.forEach(c=>{n[c.s]=(n[c.s]||0)+1;});return Math.max(...Object.values(n))>2;}).length;assert.ok(many<=3,'한 과목이 하루 세 번인 날 '+many);
 // 한 학기에 고르게: 학교자율시간이 앞이나 뒤에 몰리지 않는다
 const own=s.filter(x=>x.sem===1&&x.cells.some(c=>c.s==='학교자율시간')).map(x=>x.d.slice(5,7));assert.ok(new Set(own).size>=4,own.join());
 assert.deepEqual(C.balance({sched:mk({fit:b.fit}),plan,fit:b.fit}).fit,b.fit,'다시 눌러도 그대로');
});
test('창체 활동을 이름마다 모으고 시간을 센다',()=>{
 const evs=[{id:'a',date:'2026-10-16',ps:[1,2,3,4,5,6],s:'자율·자치',name:'현장체험'},{id:'b',date:'2026-04-10',ps:[1,2],s:'자율·자치',name:'현장체험'},{id:'c',date:'2026-05-12',ps:[3],s:'진로',name:'직업인과 만남'},{id:'d',date:'2026-06-08',ps:[1,2],s:'체육',name:'생존수영'},{id:'e',date:'2026-05-05',ps:[1],s:'자율·자치',name:'쉬는 날 행사'}];
 const l=C.chActs({sched:mk({evs,chg:{'2026-03-10|1':'동아리','2026-09-08|1':'동아리'}}),evs,club:'보드게임반'});
 assert.deepEqual(l.map(a=>[a.name,a.cat,a.date,a.hours,a.evs.join()]),[['보드게임반','club','2026-03-10',2,''],['현장체험','auto','2026-04-10',8,'a,b'],['쉬는 날 행사','auto','2026-05-05',0,'e'],['직업인과 만남','career','2026-05-12',1,'c']]);
 assert.deepEqual(C.chActs({sched:mk(),evs:[],club:'보드게임반'}),[]);
});
test('지난 날, 전담 과목, 행사, 손으로 고친 칸은 옮기지 않는다',()=>{
 const evs=[{id:'a',date:'2026-09-02',ps:[1,2,3,4,5],s:'자율·자치',name:'생태 체험'},{id:'b',date:'2026-10-13',ps:[1],s:'',name:'진단평가'}],chg={'2026-09-07|1':'체육'},first=mk({evs,chg});
 const b=C.balance({sched:first,plan,from:'2026-09-01',lock:['과학','실과']}),s=mk({evs,chg,fit:b.fit});
 assert.ok(Object.keys(b.fit).length>20);assert.ok(Object.keys(b.fit).every(k=>k>='2026-09-01'));
 s.forEach((x,i)=>x.cells.forEach((c,j)=>{const o=first[i].cells[j];if(x.d<'2026-09-01'||['과학','실과'].includes(o.base)||o.from!=='base'||o.ev)assert.equal(c.s,o.s,x.d+j);}));
 assert.equal(s.find(x=>x.d==='2026-09-02').cells.every(c=>c.s==='자율·자치'&&c.name==='생태 체험'),true);assert.equal(s.find(x=>x.d==='2026-10-13').cells[0].s,'수학');assert.equal(s.find(x=>x.d==='2026-09-07').cells[0].s,'체육');
 // 나중 날부터 다시 맞춰도 앞에서 맞춘 것은 남는다
 const again=C.balance({sched:s,plan,fit:b.fit,from:'2026-11-02'});Object.entries(b.fit).filter(([k])=>k<'2026-11-02').forEach(([k,v])=>assert.equal(again.fit[k],v));
 const t=C.tally(mk({evs,chg,fit:again.fit}))[1];assert.equal(C.have(t,'국어')<=94,true);
});
test('남는 칸이 더 많으면 모자란 만큼만 옮긴다, 빈 칸은 먼저 채운다',()=>{
 const some={국어:[60,0],수학:[40,0],체육:[30,0]},w2=C.DAYS.map(()=>['국어','국어','수학','']),d=days.filter(x=>x.d<='2026-04-30'),s=C.build({days:d,base:[w2,w2],hours:[[4,4,4,4,4],[4,4,4,4,4]]}),b=C.balance({sched:s,plan:some}),t=C.tally(C.build({days:d,base:[w2,w2],hours:[[4,4,4,4,4],[4,4,4,4,4]],fit:b.fit}))[0];
 assert.equal(t.체육,30);assert.equal(t.국어,d.length*2);assert.deepEqual(b.lack[1],{});
});
test('시간표 표 읽기: 줄인 이름, 칸 안의 전담 이름, 두 학기',()=>{
 const one=[['','월','화','수','목','금','토'],...['수수수수음','창영사체영','영체사과실','과사국과실','국미음영도'].map((r,i)=>[i+1+'교시',...r,'']),['6교시','국','미','','국','국',''],['7교시','','','','','','']];
 const r=C.readTimetable([{title:'1학기',rows:one},{title:'표',rows:[['월','행사'],['3','개학']]},{title:'2학기',rows:one}]);
 assert.equal(r.length,2);assert.deepEqual(r[0].hours,[6,6,5,6,6]);assert.deepEqual(r[0].base,week);
 assert.equal(C.subjectIn('과학\n과학실'),'과학');assert.equal(C.subjectIn('자율활동'),'자율·자치');assert.equal(C.subjectIn('점심'),'');assert.equal(C.subjectIn('즐거운 생활'),'즐거운 생활');
});
test('주와 달',()=>{
 const s=mk();assert.deepEqual(C.weeks(s,'2027-01'),['2027-01-04']);assert.equal(C.months(s)[0],'2026-03');assert.equal(C.months(s).includes('2026-08'),true);assert.equal(C.monday('2026-03-08'),'2026-03-02');
});
