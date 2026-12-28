// 예산 장부 계산 (shared/budget-core.js) — 금액은 모두 지어낸 것
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),B=require('../shared/budget-core.js');
const pot=(id,amount,o={})=>({id,k:'b',name:id,amount,year:2026,...o}),item=(name,qty,price,pay=null)=>({name,qty,unit:'개',price,req:qty*B.ceilPrice(price),pay});
const spend=(id,bid,st,items,o={})=>B.settleSpend({id,k:'s',bid,title:id,date:'2026-05-01',st,items,...o});
const base=()=>({pots:[pot('학급운영비',500000),pot('독서',100000)],spends:[
 spend('놀이 도구','학급운영비','done',[item('공',3,12500,37500),item('줄넘기',10,3000,28000)],{extra:3000,paidAt:'2026-05-09'}),
 spend('색지','학급운영비','req',[item('색지',4,8000)]),spend('취소한 것','학급운영비','stop',[item('의자',1,90000)]),
 spend('간식','학급운영비','done',[],{req:50000,paid:48200,paidAt:'2026-05-02'}),spend('책','독서','done',[item('책',5,11000,55000)],{extra:-5000,paidAt:'2026-06-01'})]});

test('품의한 돈과 쓴 돈을 따로 세고, 안 산 품의는 쓸 수 있는 돈에서 뺀다',()=>{
 const {pots,spends}=base(),l=B.ledger(pots[0],spends);
 assert.equal(l.req,60000+30000+32000+50000);assert.equal(l.paid,37500+28000+3000+48200);assert.equal(l.wait,32000);
 assert.equal(l.left,500000-116700);assert.equal(l.free,500000-116700-32000);assert.equal(l.over,false);assert.equal(l.rate,23.3);
 assert.equal(B.ledger(pots[1],spends).paid,50000,'할인은 뺀다');assert.equal(B.ledger(pots[1],spends).req,100000,'11,000원은 20,000원으로 올려 품의한다');
 assert.equal(B.total(pots,spends).paid,166700);assert.equal(B.ledger(pot('빈 것',0),[]).rate,0);
});
test('장부, 품의, 정산표의 합계가 같고 다르면 알려 준다',()=>{
 const d=base(),t=B.settle(d);
 assert.equal(t.foot[8],B.total(d.pots,d.spends).req);assert.equal(t.foot[9],B.total(d.pots,d.spends).paid);assert.deepEqual(B.verify(d,t),[]);
 assert.equal(t.rows.filter(r=>r[3]==='취소한 것').length,0);assert.ok(t.rows.some(r=>r[4]==='배송비 등'&&r[9]===3000));assert.ok(t.rows.some(r=>r[4]==='할인'&&r[9]===-5000));
 const w=t.rows.find(r=>r[3]==='색지');assert.equal(w[2],'아직 안 삼');assert.equal(w[9],'');
 assert.equal(t.sumFoot[4],166700);assert.ok(t.rows.every(r=>r.length===t.head.length));
 d.spends[0]={...d.spends[0],paid:1};assert.match(B.verify(d,B.settle(d))[0],/놀이 도구.*쓴 돈/);
 d.spends.push(spend('떠도는 품의','없는 예산','req',[item('풀',1,500)]));assert.ok(B.verify(d,B.settle(d)).some(x=>/떠도는 품의.*예산이 없어요/.test(x)));
 const e=base(),bad=B.settle(e);bad.foot[9]+=1;assert.match(B.verify(e,bad)[0],/정산표의 쓴 돈/);
});
test('무작위 장부 300개에서도 합계가 늘 같다',()=>{
 let s=7;const r=n=>(s=(s*1103515245+12345)&0x7fffffff)%n;
 for(let k=0;k<300;k++){
  const pots=[...Array(1+r(4))].map((_,i)=>pot('p'+i,r(900)*1000)),spends=[...Array(r(12))].map((_,i)=>{const st=['req','done','stop'][r(3)],n=r(4);return spend('s'+i,'p'+r(pots.length),st,[...Array(n)].map((_,j)=>item('i'+j,1+r(30),r(40000),r(200000))),n?{extra:r(6000)-3000}:{req:r(90000),paid:r(90000)});});
  const d={pots,spends},t=B.settle(d);assert.deepEqual(B.verify(d,t),[]);assert.equal(t.sums.reduce((a,x)=>a+x[4],0),t.foot[9]);assert.equal(t.sums.reduce((a,x)=>a+x[3],0),t.foot[8]);
 }
});
test('넘은 예산, 오래 멈춘 품의, 남은 돈을 먼저 알린다',()=>{
 const pots=[pot('가',10000,{due:'2026-07-20'}),pot('나',100000)],spends=[spend('풀','가','req',[item('풀',30,500)],{date:'2026-06-01'})];
 let a=B.alerts({pots,spends,today:'2026-06-10'});assert.deepEqual(a.map(x=>x.kind),['over']);assert.match(a[0].text,/5,000원 넘었어요/);
 a=B.alerts({pots,spends,today:'2026-06-22'});assert.deepEqual(a.map(x=>x.kind),['over','stale']);assert.match(a[1].text,/21일째/);
 a=B.alerts({pots,spends:[],today:'2026-07-01'});assert.deepEqual(a.map(x=>x.text),['「가」에 10,000원 남았어요. 19일 안에 써야 해요.']);
 assert.equal(B.alerts({pots,spends:[],today:'2026-05-01'}).length,0);
 a=B.alerts({pots:[pots[1]],spends:[],today:'2027-01-05'});assert.match(a[0].text,/학년이 끝나기 전에/);assert.equal(B.alerts({pots:[pots[1]],spends:[],today:'2027-12-05'}).length,0,'지난 학년도 것은 알리지 않는다');
});
test('살 물건을 한 줄로 적으면 이름, 수량, 값을 나눈다',()=>{
 for(const [t,name,qty,unit,price] of [['색연필 12색 5개 3,500원','색연필 12색',5,'개',3500],['A4 용지 2박스 2만5천원','A4 용지',2,'박스',25000],['A4 용지 2박스 2만원','A4 용지',2,'박스',20000],['도화지 100장','도화지',100,'장',0],['3단 책꽂이 1.5만원','3단 책꽂이',1,'개',15000],['풀','풀',1,'개',0],['20000원 공 3개','공',3,'개',20000]])
  assert.deepEqual(B.parseItem(t),{name,spec:'',unit,qty,price},t);
});
test('품의 화면에서 넘어온 품목과 지난해 예산',()=>{
 const i=B.fromPumi([{name:'강연대',spec:'',unit:'',qty:2,price:385000,ceiledPrice:390000,sum:780000}]);assert.deepEqual(i,[{name:'강연대',spec:'',unit:'개',qty:2,price:385000,req:780000,pay:null}]);
 assert.equal(B.guessPay(i[0]),770000,'올리기 전 값이 쓴 돈의 처음 제안');assert.equal(B.guessPay({...i[0],pay:0}),0);assert.equal(B.guessPay({req:5000,qty:1,price:0}),5000);
 assert.equal(B.saidTotal('  다. 소요예산: 금780,000원(금칠십팔만원)'),780000);assert.equal(B.saidTotal('없음'),null);
 assert.deepEqual(B.copyPots([pot('a',7000,{due:'2026-12-01'}),pot('b',1)],[pot('b',0)]),[{k:'b',name:'a',subj:'',amount:0,prev:7000,due:'',jobId:''}]);
});
test('품의 화면의 단가 올림과 장부의 올림은 같은 규칙이다',()=>{
 const html=fs.readFileSync(path.join(__dirname,'../tesk_teacher_v2.html'),'utf8'),f=new Function('BudgetCore',html.match(/function _ceilPrice\(p\)\{[\s\S]*?\n\}/)[0]+';return _ceilPrice;')(B);
 for(const p of [0,1,9999,10000,10001,12500,20000,99999.5])assert.equal(f(p),B.ceilPrice(p));
});
