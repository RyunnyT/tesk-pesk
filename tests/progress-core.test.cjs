const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const C=require('../shared/curriculum-core.js'),P=require('../shared/progress-core.js'),H=require('../shared/hwpx-table.js'),Zip=require('../shared/tesk-jszip.min.js');
const marks={open1:'2026-03-02',vac1:'2026-07-20',open2:'2026-08-19',vac2:'2027-01-06',end:'2027-01-06'},week=[['국어','수학','과학'],['국어','창체'],['국어','수학'],['과학','동아리'],['국어']];
const mk=o=>C.build({...o,days:C.schoolDays({year:2026,marks,days:o?.days||[]}),base:[week,week],hours:[[3,2,2,2,1],[3,2,2,2,1]]});
const L=(n,u='1단원')=>Array.from({length:n},(_,i)=>({u,t:'내용 '+(i+1),p:'',n:1})),words=(r,s,n=5)=>[...r.at].filter(([,v])=>v.s===s).slice(0,n).map(([k,v])=>k.slice(5)+' '+v.t);
test('합쳐진 칸, 두 줄 머리, 날짜가 있는 지도계획 표를 읽는다',()=>{
 const rows=[['과학 (5학년) 연간지도계획','과학 (5학년) 연간지도계획','','','',''],['1학기','1학기','','','',''],['주','날짜','단원명','학습 주제','차시','쪽수'],['1','3.3','1. 빛','들어가기','1/4','8'],['1','3.5','1. 빛','그림자 만들기','2~3/4','9~10'],['2','3.9','1. 빛','마무리','4/4','11'],['2','3.9','1. 빛','더 알아보기','4/4','12'],['','','','계','',''],['3','3.16','2. 소리','소리 내기','1/2','14']];
 const g=P.readPlan({name:'계획.hwp',tables:[{rows}]});assert.equal(g.length,1);assert.deepEqual([g[0].s,g[0].sem,g[0].grade,P.hoursOf(g[0].list)],['과학',1,5,5]);
 assert.deepEqual(g[0].list.map(x=>[x.u,x.t,x.n,x.p]),[['1. 빛','들어가기',1,'8'],['1. 빛','그림자 만들기',2,'9~10'],['1. 빛','마무리 · 더 알아보기',1,'11'],['2. 소리','소리 내기',1,'14']]);
 const two=P.readPlan({name:'가나_수학5-2_지도계획.hwp',tables:[{rows:[['단원','성취기준','단원 학습 목표','차시','주제','교과서 쪽수'],['단원','성취기준','단원 학습 목표','차시','주제','『수학』'],['1. 수','기준','목표','1/2','준비하기','9~11'],['','기준','목표','2/2','범위 알기','12']]}]})[0];assert.deepEqual([two.s,two.sem,two.grade,two.list],['수학',2,5,[{u:'1. 수',t:'준비하기',p:'9~11',n:1},{u:'1. 수',t:'범위 알기',p:'12',n:1}]]);
});
test('차시 칸에 시간 수를 적은 표, 시수 칸, 과목이 섞인 표, 두 학기가 든 표',()=>{
 const a=P.readPlan({name:'국어 1학기.xlsx',tables:[{rows:[['단원','학습 내용','차시'],['1','가','2'],['1','나','2'],['1','다','1']]}]})[0];assert.deepEqual(a.list.map(x=>x.n),[2,2,1]);
 const b=P.readPlan({name:'계획.xlsx',tables:[{rows:[['월','교과','단원','활동 내용','시수'],['3월','국어','1','가','2'],['3월','도덕','1','나','1'],['9월','국어','5','다','3']]}]});assert.deepEqual(b.map(g=>[g.s,g.sem,P.hoursOf(g.list)]),[['국어',1,2],['도덕',1,1],['국어',2,3]]);
 const c=P.readPlan({name:'창의적 체험활동 1학기.hwp',tables:[{rows:[['영역','활동 내용','시간'],['자율·자치','학급 회의','1'],['동아리 활동','부서 정하기','2']]}]})[0];assert.deepEqual([c.s,c.list.map(x=>x.a)],['창체',['자율·자치','동아리']]);
 assert.deepEqual(P.readPlan({name:'명단.hwp',tables:[{rows:[['번호','이름'],['1','가나다']]}]}),[]);
 assert.deepEqual(P.readPlan({name:'연간.hwp',tables:[{rows:[['단원','내용','차시'],['1','가','1/1']]}]}).map(g=>[g.s,g.sem]),[['',0]]);
});
test('진도를 시간표에 차례로 놓고, 쉬는 날과 행사가 생기면 뒤로 밀린다',()=>{
 const lists={국어:[L(200),[]]};let r=P.lay({sched:mk(),lists});assert.deepEqual(words(r,'국어',4),['03-03|1 내용 1','03-04|1 내용 2','03-06|1 내용 3','03-09|1 내용 4']);
 r=P.lay({sched:mk({days:[{date:'2026-03-04'}]}),lists});assert.deepEqual(words(r,'국어',3),['03-03|1 내용 1','03-06|1 내용 2','03-09|1 내용 3']);
 const evs=[{id:'a',date:'2026-03-04',ps:[1,2],s:'자율·자치',name:'현장체험'},{id:'b',date:'2026-03-06',ps:[1],s:'',name:'공개수업'}];r=P.lay({sched:mk({evs}),lists});assert.equal(r.at.get('2026-03-04|1').t,'현장체험');assert.deepEqual(words(r,'국어',2),['03-03|1 내용 1','03-06|1 내용 2']);
 r=P.lay({sched:mk(),lists,skip:new Set(['2026-03-03|1']),text:{'2026-03-04|1':'내가 적은 말'}});assert.equal(r.at.get('2026-03-03|1').skip,true);assert.deepEqual([r.at.get('2026-03-04|1').t,r.at.get('2026-03-04|1').was],['내가 적은 말','내용 1']);assert.equal(r.at.get('2026-03-06|1').t,'내용 2');
 const st=r.stat.국어[0];assert.equal(st.hours,200);assert.equal(st.used,st.slots);assert.equal(r.stat.국어[1].used,0);
});
test('여러 시간짜리 차시, 창체 영역, 차시마다 배우는 날',()=>{
 const s=mk(),r=P.lay({sched:s,lists:{과학:[[{u:'1',t:'가',p:'',n:3},{u:'1',t:'나',p:'',n:1}],[]],창체:[[{u:'',t:'회의',p:'',n:1,a:'자율·자치'},{u:'',t:'부서 정하기',p:'',n:1,a:'동아리'}],[]]}});
 assert.deepEqual(P.dates(r.at,s,'과학',1,[{n:3},{n:1}]).map(x=>x.days),[['2026-03-05','2026-03-09','2026-03-12'],['2026-03-16']]);
 assert.equal(r.at.get('2026-03-03|2').t,'회의');assert.equal(r.at.get('2026-03-05|2').t,'부서 정하기');assert.equal(r.at.get('2026-03-03|2').s,'자율·자치');
});
test('두 학기 나누기, 붙여 넣은 글, 주 세기',()=>{
 assert.deepEqual(P.split([{t:'가',n:2},{t:'나',n:3},{t:'다',n:1}],3).map(l=>l.map(x=>x.t+x.n)),[['가2','나1'],['나2','다1']]);
 assert.deepEqual(P.readLines('가 알기\n\n나 하기 (2시간)\n2단원\t다\t3','1단원').map(x=>[x.u,x.t,x.n]),[['1단원','가 알기',1],['1단원','나 하기',2],['2단원','다',3]]);
 const w=P.weekList(mk());assert.deepEqual([w[0].mon,w[0].no,w[0].days.length],['2026-03-02',1,4]);assert.deepEqual([w.find(x=>x.sem===2).no,w.find(x=>x.sem===2).mon],[1,'2026-08-17']);
});
test('표가 든 한글 파일을 만든다',async()=>{
 const base=fs.readFileSync(require.resolve('../tesk_teacher_v2.html'),'utf8').match(/TESK_BASE_HWPX_B64 = '([^']+)'/)[1],doc={title:'가 & 나 <표>',landscape:true,blocks:[{p:'글'},{cols:[1,1,2],head:1,rows:[['가','나','다'],[{t:'합침',rs:2},{t:'옆으로',cs:2}],['라','마']]},{br:true},{cols:[1],rows:[['끝']]}]};
 const z=await Zip.loadAsync(await H.build(doc,{base,Zip,type:'nodebuffer'})),sec=await z.file('Contents/section0.xml').async('string'),head=await z.file('Contents/header.xml').async('string');
 assert.equal(Object.keys(z.files)[0],'mimetype');assert.match(sec,/가 &amp; 나 &lt;표&gt;/);assert.match(sec,/rowCnt="3" colCnt="3"/);assert.match(sec,/colSpan="2" rowSpan="1"/);assert.match(sec,/<hp:cellAddr colAddr="1" rowAddr="2"\/>/);assert.match(sec,/landscape="NARROWLY"/);assert.match(sec,/pageBreak="1"/);
 for(const [g,t,ref] of [['charProperties','charPr','charPrIDRef'],['paraProperties','paraPr','paraPrIDRef'],['borderFills','borderFill','borderFillIDRef']]){const ids=[...head.matchAll(new RegExp(`<hh:${t} id="(\\d+)"`,'g'))].map(m=>m[1]);assert.equal(new Set(ids).size,ids.length);assert.equal(+head.match(new RegExp(`<hh:${g} itemCnt="(\\d+)"`))[1],ids.length);[...sec.matchAll(new RegExp(ref+'="(\\d+)"','g'))].forEach(m=>assert.ok(ids.includes(m[1]),t+m[1]));}
 await assert.rejects(H.build({title:'',blocks:[{cols:[1,1],rows:[['하나']]}]},{base,Zip}),/칸 수/);
});
