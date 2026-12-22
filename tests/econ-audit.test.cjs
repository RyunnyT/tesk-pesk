// 잔액 감사 (shared/econ-audit.js)
const test=require('node:test'),assert=require('node:assert/strict');
const A=require('../shared/econ-audit.js');
const log=(num,ts,before,after,detail='거래')=>({studentNum:num,ts,createdAt:new Date(ts).toISOString(),balanceBefore:before,balanceAfter:after,detail});
const T0=Date.parse('2026-11-17T09:00:00+09:00');
test('정상 기록은 아무것도 걸리지 않는다',()=>{
  const logs=[log(1,T0,0,100),log(1,T0+1000,100,70),log(2,T0,50,80)];
  assert.deepEqual(A.check({students:[{num:1,points:70},{num:2,points:80}],logs,today:'2026-11-17'}),[]);
  assert.equal(A.expected(1,logs),70);
});
test('기록 사이에서 잔액이 어긋나면 gap',()=>{
  const r=A.check({students:[{num:1,points:500}],logs:[log(1,T0,0,1000,'주식 매도'),log(1,T0+5000,300,500,'보상')],today:'2026-11-17'});
  assert.equal(r.length,1);assert.equal(r[0].kind,'gap');assert.equal(r[0].amount,-700);
});
test('기록 없이 지금 잔액이 다르면 drift',()=>{
  const r=A.check({students:[{num:1,points:200}],logs:[log(1,T0,0,900,'예금 해지')],today:'2026-11-17'});
  assert.equal(r[0].kind,'drift');assert.equal(r[0].amount,-700);
});
test('어제보다 설명 없이 줄면 rollback, 여러 명이면 한꺼번에 되돌아간 흔적',()=>{
  const snapshots=[{date:'2026-11-16',balances:{1:[1000,0,0],2:[800,0,0],3:[600,0,0]}}];
  const students=[{num:1,points:300},{num:2,points:100},{num:3,points:600}];
  const r=A.check({students,logs:[],snapshots,today:'2026-11-17'});
  assert.deepEqual(r.map(x=>x.kind),['rollback','rollback']);
  assert.equal(A.massRollback(r),0);
  assert.equal(A.massRollback([...r,{kind:'drift',amount:-50}]),3);
  // 오늘 기록으로 설명되면 걸리지 않는다
  assert.deepEqual(A.check({students:[{num:1,points:300}],logs:[log(1,Date.parse('2026-11-17T10:00:00+09:00'),1000,300,'경매 입찰')],snapshots,today:'2026-11-17'}),[]);
});
test('음수 잔액',()=>{
  assert.equal(A.check({students:[{num:1,points:-5}],logs:[],today:'2026-11-17'})[0].kind,'negative');
});
test('모험 정답 보상 하루 합계 줄이 매점 구매와 겹쳐도 어긋남으로 잡지 않는다 (2026-12-17)',()=>{
  // 100에서 시작 → 정답 +10 → 매점 -50 (60) → 정답 +10 (70). 정답 보상은 하루 한 줄(100→70, 합계 +20, 2번)로 나중에 올라간다.
  const shop=log(1,T0+2000,110,60,'매점 구매');
  const qz={...log(1,T0+9000,100,70,'모험 학습 정답 보상 (하루 합계)'),type:'quiz_reward',delta:20,count:2,meta:{date:'2026-11-17'}};
  const before=log(1,T0,0,100,'포인트 지급');
  assert.deepEqual(A.check({students:[{num:1,points:70}],logs:[before,shop,qz],today:'2026-11-17'}),[]);
  // 합계 줄로 설명할 수 없을 만큼 벌어지면 여전히 잡는다
  const r=A.check({students:[{num:1,points:70}],logs:[before,{...shop,balanceBefore:500},qz],today:'2026-11-17'});
  assert.equal(r[0].kind,'gap');
});
test('하루 합계 줄은 rollback 계산에서 실제 금액만 더한다',()=>{
  const snapshots=[{date:'2026-11-16',balances:{1:[100,0,0]}}];
  const day=Date.parse('2026-11-17T10:00:00+09:00');
  const logs=[log(1,day,100,40,'매점 구매'),{...log(1,day+5000,100,60,'모험 학습 정답 보상 (하루 합계)'),type:'quiz_reward',delta:20,count:2,meta:{date:'2026-11-17'}}];
  assert.deepEqual(A.check({students:[{num:1,points:60}],logs,snapshots,today:'2026-11-17'}),[]);
});
