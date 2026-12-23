// 수학 유형 판별·쌍둥이 문제: 문제 은행의 모든 문제를 알아보는지, 쌍둥이가 정말 같은 유형·다른 수인지
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
globalThis.window=globalThis;require('../quiz-bank.js');
const M=require('../math-types.js'),Q=globalThis.QUIZ;
const units=Q.curriculum().flatMap(s=>s.units.filter(u=>u.supported).map(u=>({g:s.grade,t:s.term,no:u.no})));
test('문제 은행의 모든 문제(계산·이야기)를 유형으로 알아본다. 이야기 문제는 같은 계산 문제와 같은 유형이다',()=>{
  const miss=new Set();
  for(const u of units)for(let i=0;i<120;i++){
    const o={grade:u.g,term:u.t,unitNos:[u.no],tier:1+i%3,seed:'a'+i,responseMode:'choice'};
    const a=Q.makeQuestion({...o,contextMode:'plain'}),b=Q.makeQuestion({...o,contextMode:'word'}),x=M.classify(a.q,a.unit),y=M.classify(b.q,b.unit);
    if(!x)miss.add(a.q);if(!y)miss.add(b.q);
    if(x&&y)assert.equal(y.key,x.key,a.q+' / '+b.q);
  }
  assert.deepEqual([...miss],[]);
});
test('쌍둥이 문제는 같은 단원·같은 유형이고, 원래 문제나 서로와 겹치지 않으며 보기에 정답이 하나 있다',()=>{
  const T=M.types(),few=[];
  assert.ok(Object.keys(T.label).length>80);
  for(const key of Object.keys(T.label)){
    const [one]=M.twins(key,{count:1,seed:'o'}),L=M.twins(key,{count:3,seed:'z',avoid:[one.q]});
    assert.ok(L.every(q=>M.classify(q.q,q.unit).key===key),key);
    assert.equal(new Set([one,...L].map(q=>q.q+(/가장 큰 분수/.test(q.q)?[...q.options].sort():''))).size,L.length+1,key);
    L.forEach(q=>assert.equal(q.options.filter(o=>String(o)===String(q.answer)).length,1,q.q));
    if(L.length<3)few.push(key+' '+L.length);
  }
  console.log('쌍둥이가 3개보다 적은 유형:',few.join(', ')||'없음');
  assert.ok(few.length<=8,few.join());
});
test('게임의 그림 문제도 유형을 알아보고, 못 만드는 단원은 같은 유형의 다른 단원에서 빌린다',()=>{
  const c=M.classify('삼각형의 두 각이 40°, 60° 입니다. ?는 몇 도일까요?','4-2 2단원 삼각형');
  assert.equal(c.key,'4-2-2|ang-tri');
  const L=M.twins(c.key,{count:3,seed:1});assert.equal(L.length,3);L.forEach(q=>assert.match(q.q,/삼각형의 두 각/));
  assert.deepEqual(M.twins('4-2-6|sym-axis',{count:3}),[]);   // 문제 은행에 없는 유형은 엉뚱한 문제로 대신하지 않는다
  assert.equal(M.classify('다음 단어의 뜻으로 알맞은 것은?\n\napple','영어 단어'),null);
});
test('유형별 집계: 틀린 뒤 두 번 이어 맞히면 다시 익힌 것',()=>{
  const u='5-1 5단원 분수의 덧셈과 뺄셈',r=(q,ok)=>({q:'계산해 보세요.\n'+q,u,ok});
  let t=M.tally([r('1/2 + 1/3',0),r('1/4 + 1/3',1)])['5-1-5|frac-add-diff'];
  assert.deepEqual(t,{n:2,ok:1,s:1});assert.equal(M.need(t),true);
  t=M.tally([r('1/2 + 1/3',0),r('1/4 + 1/3',1),r('1/5 + 1/3',1)])['5-1-5|frac-add-diff'];assert.equal(M.need(t),false);
  assert.equal(M.info('5-1-5|frac-add-diff').label,'분모가 다른 분수의 덧셈');assert.equal(M.info('5-1-5|frac-add-diff').unitLabel,'5-1 분수의 덧셈과 뺄셈');
});
test('옆 폴더 게임의 math-types.js 와 내용이 같다',t=>{
  const p=path.join(__dirname,'../../hero-hunt/math-types.js');if(!fs.existsSync(p))return t.skip('hero-hunt 없음');
  const n=f=>fs.readFileSync(f,'utf8').replace(/\r/g,'');assert.equal(n(p),n(path.join(__dirname,'../math-types.js')));
});
