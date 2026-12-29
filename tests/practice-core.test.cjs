const test=require('node:test'),assert=require('node:assert/strict'),P=require('../shared/practice-core.js'),C=require('../shared/teaching-core.js');
const I=(q,a)=>({id:'x',no:1,q,a,e:'풀이'}),pick='크기가 가장 큰 것은 무엇입니까?\n① 0.5\n② 0.7\n③ 0.35\n④ 0.6';

test('수를 읽는다',()=>{
 const f=s=>{const n=P.number(s);return n&&[Math.round(n.v*1e6)/1e6,n.form,n.unit];};
 assert.deepEqual(f('35'),[35,'35','']);assert.deepEqual(f('1,200원'),[1200,'1200','원']);assert.deepEqual(f('2와 5/6'),[2.833333,'2 5/6','']);assert.deepEqual(f('2 5/6'),[2.833333,'2 5/6','']);
 assert.deepEqual(f('３／４'),[0.75,'3/4','']);assert.deepEqual(f('0.50 L'),[0.5,'0.5','L']);assert.deepEqual(f('35 cm²'),[35,'35','cm²']);assert.deepEqual(f('-3'),[-3,'-3','']);
 for(const s of ['','가','3, 5','몫 3 나머지 2','1/0','3:4','x=3','12345678901번부터 끝까지 아주 길게'])assert.equal(f(s),null,s);
});
test('문제 꼴을 알아낸다',()=>{
 assert.deepEqual(P.shape(I(pick,'②')),{kind:'choice',stem:'크기가 가장 큰 것은 무엇입니까?',options:['0.5','0.7','0.35','0.6'],answer:[1]});
 for(const a of ['정답: ②','2번','② 0.7','0.7','답 ②번'])assert.deepEqual(P.shape(I(pick,a)).answer,[1],a);
 assert.deepEqual(P.shape(I(pick,'②, ④')).answer,[1,3]);assert.equal(P.shape(I(pick,'② 왜냐하면 크기 때문')).kind,'text');
 assert.deepEqual(P.shape(I('맞으면 ○, 틀리면 ×','×')).answer,[1]);
 assert.equal(P.shape(I('□ 안에 알맞은 수를 쓰세요. ① + ② = 5','① 3 ② 5')).kind,'text','보기가 아닌 ①②');
 assert.equal(P.shape(I('3 × 12 는?','36')).kind,'number');assert.equal(P.shape(I('넓이는?','36 cm²')).unit,'cm²');assert.equal(P.shape(I('식물이 양분을 만드는 일은?','광합성')).kind,'text');
 assert.equal(P.shape(I('몫과 나머지','몫 3, 나머지 2')).kind,'text');
});
test('고르기와 숫자는 바로, 글은 똑같을 때만 채점한다',()=>{
 assert.equal(P.grade(I(pick,'②'),[1]),true);assert.equal(P.grade(I(pick,'②'),[0]),false);assert.equal(P.grade(I(pick,'②, ④'),[3,1]),true);assert.equal(P.grade(I(pick,'②, ④'),[1]),false);
 const n=I('넓이는?','36 cm²');for(const v of ['36','36.0','３６',' 36cm² '])assert.equal(P.grade(n,v),true,v);for(const v of ['35','서른여섯',''])assert.equal(P.grade(n,v),false,v);
 assert.equal(P.grade(I('1/2 + 1/4','3/4'),'6/8'),true);assert.equal(P.grade(I('1/2 + 1/4','3/4'),'0.75'),true);
 const s=I('기약분수로 나타내세요. 6/8','3/4');assert.equal(P.grade(s,'6/8'),false);assert.equal(P.grade(s,'3/4'),true);
 assert.equal(P.grade(I('?','광합성'),'광합성 '),true);assert.equal(P.grade(I('?','광합성'),'빛 합성'),null,'다르면 틀렸다고 하지 않고 선생님이 본다');
});
test('답을 내기 전에 빠진 것을 알려 준다',()=>{
 assert.match(P.problem(I(pick,'②'),[]),/하나를/);assert.match(P.problem(I(pick,'②, ④'),[1]),/2개/);assert.match(P.problem(I('?','36'),' '),/적어/);assert.match(P.problem(I('?','36'),'모름'),/숫자로/);assert.equal(P.problem(I('?','36'),'3/4'),'');assert.equal(P.problem(I('?','광합성'),'몰라요'),'');
});
test('틀리면 한 번 더, 두 번 틀리면 다시 연습',()=>{
 const n=I('?','36');let a=P.submit(null,n,'35','t1');assert.deepEqual(a,{v:['35'],s:'again',at:'t1'});assert.equal(P.canAnswer(n,a),true);
 assert.deepEqual(P.submit(a,n,'36','t2'),{v:['35','36'],s:'ok',at:'t2'});a=P.submit(a,n,'34','t2');assert.deepEqual(a,{v:['35','34'],s:'retry',at:'t2'});assert.equal(P.canAnswer(n,a),false);
 const w=I('?','광합성'),b=P.submit(null,w,'빛','t1');assert.equal(b.s,'wait');assert.equal(P.canAnswer(w,b),false);
 const back={r:'retry',at:'t1'};assert.equal(P.stateOf(b,back),'retry');assert.equal(P.canAnswer(w,b,back),true,'선생님이 다시 풀라고 한 글 답');
 const c=P.submit(b,w,'빛으로 양분 만들기','t2',back);assert.deepEqual(c,{v:['빛으로 양분 만들기'],s:'wait',at:'t2'});assert.equal(P.stateOf(c,back),'wait','새 답에는 지난 표시가 붙지 않는다');
 assert.deepEqual(P.submit(null,I(pick,'②, ④'),[3,1],'t').v,['②, ④']);
});
const exam=()=>({id:'e1',name:'수학 단원평가',subject:'수학',totalQ:3,questions:[1,2,3].map(no=>({no,text:'원문'+no,answer:'1',skill:'내용',confirmed:no<3})),
 results:[C.examResult({num:1,name:'김비밀',totalQ:3,wrongRaw:'1, 2'}),C.examResult({num:2,name:'이비밀',totalQ:3,wrongRaw:'1'}),C.examResult({num:3,name:'박비밀',totalQ:3,wrongRaw:'0'})],
 personalTwins:[1,2].flatMap(no=>[1,2].map(k=>({id:no+'-0-'+k,sourceNo:no,round:0,question:'문제'+no+k,answer:String(no*10+k),explanation:'풀이',reviewed:!(no===2&&k===2)})))});
const key=(ex,id)=>P.keyOf(ex.personalTwins.find(t=>t.id===id)),ids=(ex,...l)=>l.map(id=>key(ex,id)),keyed=(ex,o)=>Object.fromEntries(Object.entries(o).map(([id,v])=>[ex.personalTwins.some(t=>t.id===id)?key(ex,id):id,v]));
const sheetOf=(ex,at='t')=>P.buildSheet(ex,n=>C.studentProgram(ex,n),at);
test('확인한 문제만, 틀린 학생에게만, 이름 없이 보낸다',()=>{
 const ex=exam(),s=sheetOf(ex);assert.deepEqual(s.kids,{1:ids(ex,'1-0-1','1-0-2','2-0-1'),2:ids(ex,'1-0-1','1-0-2')});assert.deepEqual(s.items.map(i=>i.id),ids(ex,'1-0-1','1-0-2','2-0-1'));assert.doesNotMatch(JSON.stringify(s),/비밀/);
 ex.programs={2:{results:{'1-0-1':'ok'}}};assert.deepEqual(sheetOf(ex).kids[2],ids(ex,'1-0-2'),'종이로 맞은 문제는 뺀다');
 ex.personalTwins.forEach(t=>t.reviewed=false);assert.equal(sheetOf(ex),null);
});
test('결과가 돌아오고, 선생님이 고친 것은 다시 바뀌지 않는다',()=>{
 const ex=exam(),got={1:keyed(exam(),{'1-0-1':{v:['11'],s:'ok',at:'a'},'1-0-2':{v:['1','2'],s:'retry',at:'a'},'2-0-1':{v:['빛'],s:'wait',at:'a'},'없는-문제':{v:['1'],s:'ok',at:'a'}}),2:keyed(exam(),{'1-0-1':{v:['3'],s:'again',at:'a'},'1-0-2':'이상한 값'})};
 ex.programs=P.merge(ex,got);assert.deepEqual(ex.programs[1].results,{'1-0-1':'ok','1-0-2':'retry'});assert.equal(ex.programs[1].answers['2-0-1'].s,'wait');assert.deepEqual(ex.programs[2].results,{});assert.equal(P.merge(ex,got),null,'새것이 없으면 저장하지 않는다');
 ex.programs[1].results['2-0-1']='retry';ex.programs[1].results['1-0-2']='ok';assert.equal(P.merge(ex,got),null);
 assert.deepEqual(sheetOf(ex).marks,{1:keyed(ex,{'1-0-2':{r:'ok',at:'a'},'2-0-1':{r:'retry',at:'a'}})});
 got[1][key(ex,'2-0-1')]={v:['새 답'],s:'wait',at:'b'};const next=P.merge(ex,got);assert.equal(next[1].results['2-0-1'],undefined,'새 답이 오면 다시 확인을 기다린다');assert.equal(next[1].results['1-0-2'],'ok');
 // 문항을 고쳐 문제가 새로 만들어지면 번호는 같아도 예전 답이 붙지 않는다
 const kept=C.keepPersonalTwins(ex,ex.questions.map(q=>q.no===1?{...q,text:'고친 원문'}:q));assert.deepEqual(Object.keys(kept.programs[1].answers),['2-0-1']);
 const again={...ex,...kept,personalTwins:[{id:'1-0-1',sourceNo:1,round:0,question:'새 문제',answer:'11',explanation:'풀이',reviewed:true},...kept.personalTwins]},m=P.merge(again,got);assert.equal(m[1].answers['1-0-1'],undefined);
});
test('학생마다 문항을 익혔는지 보인다',()=>{
 const ex=exam(),m=()=>{const p=C.studentProgram(ex,1);return p.items.map(i=>P.mastery(i,ex.programs?.[1]||{}));};assert.deepEqual(m(),['none','none']);
 ex.programs={1:{results:{'1-0-1':'ok'},answers:{'2-0-1':{s:'wait',v:['가'],at:'a'}}}};assert.deepEqual(m(),['doing','wait']);
 ex.programs={1:{results:{'1-0-1':'ok','1-0-2':'ok','2-0-1':'retry'}}};assert.deepEqual(m(),['ok','retry'],'확인하지 않은 문제는 세지 않는다');
 ex.personalTwins.forEach(t=>t.reviewed=false);assert.deepEqual(m(),['no','no']);
});
test('보낸 장은 시험마다 하나, 많아지면 오래된 것부터 뺀다',()=>{
 let v=null;for(let i=1;i<=8;i++)v=P.putSheet(v,'e'+i,{id:'e'+i,at:'2026-01-0'+i,items:[],kids:{}});assert.deepEqual(v.sheets.map(s=>s.id),['e3','e4','e5','e6','e7','e8']);
 v=P.putSheet(v,'e5',{id:'e5',at:'2026-02-01',items:[],kids:{}});assert.equal(v.sheets.length,6);assert.equal(v.sheets.at(-1).id,'e5');v=P.putSheet(v,'e5',null);assert.equal(v.sheets.some(s=>s.id==='e5'),false);
 const big={id:'b',at:'z',items:[{q:'가'.repeat(240000)}],kids:{}};assert.deepEqual(P.putSheet(v,'b',big).sheets.map(s=>s.id),['b']);
 assert.equal(P.sameSheet({id:1,at:'a',k:1},{id:1,at:'b',k:1}),true);assert.equal(P.sameSheet(null,{id:1}),false);
});
test('학생 화면에 보일 것만 고른다',()=>{
 const ex=exam(),value=P.putSheet(null,'e1',sheetOf(ex)),mine={e1:keyed(ex,{'1-0-1':{v:['11'],s:'ok',at:'a'},'1-0-2':{v:['1'],s:'again',at:'a'}})};
 const [s]=P.forStudent(value,1,mine);assert.deepEqual(s.items.map(i=>[i.state,i.open]),[['ok',false],['again',true],['new',true]]);assert.equal(s.left,2);
 assert.deepEqual(P.forStudent(value,3,{}),[]);assert.deepEqual(P.forStudent(null,1,null),[]);assert.equal(P.docId('07'),'practice-7');
});
