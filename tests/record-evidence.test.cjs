const test=require('node:test'),assert=require('node:assert/strict');
const E=require('../shared/record-evidence.js'),RC=require('../shared/record-check.js'),P=require('../shared/record-prompts.js');
const fields=RC.recordFields('5-6');
const input={
 writings:[{id:'w1',title:'일회용품을 줄이자',dateKey:'2026-05-12',content:'일회용품은 썩지 않는다. 첫째, 바다가 더러워진다. 둘째, 자원이 낭비된다.'},
  {id:'w2',title:'나의 꿈',dateKey:'2026-09-03',content:'나는 수의사가 되고 싶다. 다친 고양이를 도운 적이 있다. 나는 착하고 책임감이 강하다.'},
  {id:'w3',title:'작년 글',dateKey:'2025-11-03',content:'지난 학년도에 쓴 글이다.'},
  {id:'w4',title:'속상한 날',dateKey:'2026-10-01',content:'죽고 싶다는 생각이 들었다.'}],
 notes:[{id:'n1',date:'2026-06-02',areaTags:['comprehensive'],text:'[관찰·도움·긍정] 다리를 다친 친구의 가방을 들어 줌'},
  {id:'n2',date:'2026-06-09',areaTags:['comprehensive'],text:'[관찰·신체 다툼] 복도에서 친구를 밀쳤음 / 조치: 지도함'},
  {id:'n3',date:'2026-07-01',areaTags:[],text:'분수의 나눗셈 문제를 그림으로 설명함'}],
 exams:[{examId:'e1',date:'2026-07-10',subject:'수학',examName:'1학기 평가',score:90,took:true},{examId:'e2',subject:'수학',took:false}]
};
const USE={'writing:w1':true,'writing:w2':true};   // 학생 글은 고른 것만 쓴다
const items=(picks)=>E.collect(input,{fields,year:2026,picks:{...USE,...picks}});
const by=(l,uid)=>l.find(i=>i.uid===uid);

test('학생 글은 고르기 전에는 AI에 보내지 않는다',()=>{
 const l=E.collect(input,{fields,year:2026});
 assert.ok(l.filter(i=>i.kind==='writing').every(i=>!i.on&&!i.base));assert.equal(by(l,'note:n1').on,true);
 assert.ok(!E.pack(l).some(p=>p.item.kind==='writing'));
});
test('올해 자료만 모으고 조심할 자료는 빼 둔다',()=>{
 const l=items();
 assert.ok(!by(l,'writing:w3'));
 assert.equal(by(l,'writing:w1').on,true);
 assert.equal(by(l,'writing:w4').on,false);assert.equal(by(l,'writing:w4').sensitive,'걱정되는 표현');
 assert.equal(by(l,'note:n1').on,true);assert.equal(by(l,'note:n2').on,false);
 assert.equal(by(items({'note:n2':true}),'note:n2').on,true);
 assert.deepEqual(by(l,'writing:w2').areas,['subj_korean','comprehensive','cea_career']);
 assert.deepEqual(by(l,'note:n3').areas,['subj_math']);
 assert.equal(l.filter(i=>i.kind==='exam').length,1);
});
test('영역별 근거 수를 센다',()=>{
 const c=Object.fromEntries(E.coverage(items(),fields).map(x=>[x.key,x]));
 assert.deepEqual([c.subj_korean.writing,c.comprehensive.note,c.subj_math.count,c.subj_music.count],[2,1,2,0]);
});
test('근거 없는 문장과 글만으로 쓴 행동특성은 버린다',()=>{
 const p=E.pack(items()),ref=uid=>p.find(x=>x.item.uid===uid).ref;
 assert.ok(!p.some(x=>x.item.uid==='note:n2'));
 const r=E.normalize({
  subj_korean:[{text:'일회용품 문제를 까닭 두 가지를 들어 주장함. [E1]',refs:[ref('writing:w1')]},{text:'토론 대회를 이끎.',refs:['E99']},{text:'근거 없음.',refs:[]}],
  comprehensive:[{text:'책임감이 강함.',refs:[ref('writing:w2')]},{text:'다친 친구의 가방을 들어 주며 도움.',refs:[ref('note:n1')]}],
  subj_music:'리코더를 잘 붊.'},p,fields);
 assert.equal(r.values.subj_korean,'일회용품 문제를 까닭 두 가지를 들어 주장함.');
 assert.equal(r.values.comprehensive,'다친 친구의 가방을 들어 주며 도움.');
 assert.equal(r.values.subj_music,undefined);assert.equal(r.dropped,4);
 assert.equal(r.sentences.comprehensive[0].sources[0].uid,'note:n1');assert.equal(r.sentences.comprehensive[0].weak,false);
 assert.equal(E.normalize({subj_korean:[{text:'리코더 합주를 이끎.',refs:[ref('writing:w1')]}]},p,fields).sentences.subj_korean[0].weak,true);
 assert.deepEqual(E.normalize(null,p,fields).values,{});
});
test('글이 많고 길어도 처음 글과 마지막 글, 글의 끝부분이 들어간다',()=>{
 const writings=Array.from({length:90},(_,i)=>({id:'x'+i,title:'글'+i,dateKey:new Date(Date.UTC(2026,2,2+i)).toISOString().slice(0,10),content:'시작'+'가'.repeat(3000)+'끝맺음'}));
 const p=E.pack(E.collect({writings},{fields,year:2026,picks:Object.fromEntries(writings.map(w=>['writing:'+w.id,true]))}));
 assert.equal(p.length,40);assert.equal(p[0].item.id,'x0');assert.equal(p.at(-1).item.id,'x89');
 assert.ok(p.every(x=>x.text.includes('시작')&&x.text.endsWith('끝맺음')));
 assert.ok(p.reduce((n,x)=>n+x.text.length,0)<18000);
});
test('프롬프트에는 근거가 있는 영역만 들어가고 가린 글이 나간다',()=>{
 const p=E.pack(items(),t=>t.replace(/수의사/g,'○○'));
 const text=P.fromEvidence({gradeText:'5학년',bandLabel:'5~6학년',fields,evidence:p.map(x=>({ref:x.ref,kindLabel:E.KIND[x.item.kind],date:x.item.date,areas:x.item.areas,text:x.text}))});
 assert.ok(text.includes('"subj_korean"')&&!text.includes('"subj_music"')&&!text.includes('수의사')&&!text.includes('밀쳤음'));
});
