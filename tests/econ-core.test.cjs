const test=require('node:test'),assert=require('node:assert/strict');
const E=require('../shared/econ-core.js');

test('indicators: totals, shares and gini match hand calculation',()=>{
  const r=E.indicators([{num:1,cash:100,deposits:0,stocks:0},{num:2,cash:100,deposits:0,stocks:0},{num:3,cash:100,deposits:0,stocks:0},{num:4,cash:100,deposits:600,stocks:100}]);
  assert.equal(r.total,1100);assert.equal(r.cash,400);assert.equal(r.deposits,600);assert.equal(r.stocks,100);
  assert.equal(r.median,100);assert.equal(r.max,800);assert.equal(r.top10Share,72.7);
  assert.equal(E.gini([5,5,5,5]),0);assert.equal(E.gini([0,0,0,10]),0.75);
  assert.equal(E.giniLabel(0.83),'아주 쏠림');assert.equal(E.giniLabel(0.2),'고른 편');
});

test('deposits: legacy deposits keep the 30% early rule, new ones follow the class rule, and the cap counts active principal',()=>{
  const start=new Date('2026-01-01T00:00:00Z').getTime(),half=start+90*86400000;
  const old={amount:10000,rate:20,termDays:180,startDate:'2026-01-01T00:00:00Z'};
  assert.equal(E.depositValueAt(old,half),10300);                       // 20% × 30% × 절반
  assert.equal(E.depositValueAt({...old,earlyPct:0},half),10000);       // 새 규칙: 중도 해지 이자 없음
  assert.equal(E.depositValueAt({...old,earlyPct:0},start+181*86400000),12000);   // 만기는 그대로
  assert.equal(E.depositRoom([{amount:30000},{amount:5000}],{maxPerStudent:50000}),15000);
  assert.equal(E.depositRoom([{amount:999999}],{}),Infinity,'한도를 켜지 않은 학급은 지금과 같다');
  assert.deepEqual(E.bankSettings(null),{maxPerStudent:0,earlyPct:30});
});

test('wealth tax is progressive on the part above each bracket, and unpaid tax carries over without negative cash',()=>{
  const s={brackets:[{min:0,rate:0},{min:10000,rate:1},{min:50000,rate:3},{min:200000,rate:5}]};
  assert.equal(E.wealthTax(5000,s).tax,0);
  assert.equal(E.wealthTax(30000,s).tax,200);                           // 20,000 × 1%
  assert.equal(E.wealthTax(100000,s).tax,400+1500);                     // 40,000×1% + 50,000×3%
  assert.equal(E.wealthTax(1026220,s).tax,400+4500+41311);
  assert.equal(E.wealthTax(100000,s).top.rate,3);
  assert.deepEqual(E.payTax(1614,41000,0),{paid:1614,due:39386,cashAfter:0});
  assert.deepEqual(E.payTax(5000,200,300),{paid:500,due:0,cashAfter:4500});
  assert.equal(E.wealthSettings(null).enabled,false,'선생님이 켜기 전에는 꺼져 있다');
  assert.equal(E.wealthSettings({brackets:[{min:100,rate:2}]}).brackets[0].min,0,'0원 구간을 채운다');
});

test('fund: donations fill a goal, overflow goes to the balance, closed goals refuse donations',()=>{
  let f={goals:[{id:'g1',title:'영화',target:1000,raised:900}]};
  let r=E.donate(f,{goalId:'g1',amount:300,num:3,name:'가'});
  assert.equal(r.toGoal,100);assert.equal(r.toBalance,200);assert.equal(r.fund.goals[0].status,'funded');assert.equal(r.fund.balance,200);
  assert.throws(()=>E.donate(r.fund,{goalId:'g1',amount:10,num:4}),/GOAL_CLOSED/);
  assert.throws(()=>E.donate(r.fund,{amount:0,num:4}),/DONATE_AMOUNT/);
  f=E.addToFund(r.fund,500,'tax','재산세');assert.equal(f.balance,700);
  f.goals.push({id:'g2',title:'체육',target:400,raised:0,status:'open'});
  f=E.allocate(f,'g2',1000);assert.equal(f.balance,300);assert.equal(f.goals[1].status,'funded');
  assert.equal(f.history.at(-1).type,'allocate');
});

test('auction: escrow, refund of the previous top bidder, raising my own bid pays only the difference',()=>{
  const now=Date.parse('2026-10-09T01:00:00Z');
  let a={id:'a',title:'자리 선점',startPrice:1000,step:200,endsAt:'2026-10-10T00:00:00Z',status:'open'};
  assert.throws(()=>E.placeBid(a,{num:1,amount:900,cash:5000,now}),/BID_TOO_LOW:1000/);
  let r=E.placeBid(a,{num:1,name:'가',amount:1000,cash:5000,now});
  assert.equal(r.pay,1000);assert.equal(r.refund,null);
  assert.throws(()=>E.placeBid(r.auction,{num:2,amount:1100,cash:5000,now}),/BID_TOO_LOW:1200/);
  assert.throws(()=>E.placeBid(r.auction,{num:2,amount:1200,cash:1000,now}),/NOT_ENOUGH_CASH:1200/);
  r=E.placeBid(r.auction,{num:2,name:'나',amount:1200,cash:5000,now});
  assert.deepEqual(r.refund,{num:1,name:'가',amount:1000});
  r=E.placeBid(r.auction,{num:2,name:'나',amount:1500,cash:300,now});
  assert.equal(r.pay,300,'이미 최고 입찰자면 차액만');assert.equal(r.refund,null);
  assert.throws(()=>E.placeBid(r.auction,{num:3,amount:2000,cash:9999,now:Date.parse('2026-10-10T00:00:01Z')}),/AUCTION_ENDED/);
  const won=E.closeAuction(r.auction,{now});assert.equal(won.winner.num,2);assert.equal(won.winner.amount,1500);assert.equal(won.refund,null);
  const cancelled=E.closeAuction(r.auction,{cancel:true,now});assert.deepEqual(cancelled.refund,{num:2,amount:1500});
  assert.throws(()=>E.placeBid(won.auction,{num:1,amount:5000,cash:9999,now}),/AUCTION_CLOSED/);
});

test('log: daily quiz rewards merge into one row, old rows move to weekly archives, pending requests stay',()=>{
  const logs=[];
  E.upsertLog(logs,{id:'qz-2026-10-08-3',type:'quiz_reward',delta:5,count:1,balanceAfter:105});
  E.upsertLog(logs,{id:'qz-2026-10-08-3',type:'quiz_reward',delta:15,count:3,balanceAfter:120});
  assert.equal(logs.length,1);assert.equal(logs[0].delta,20);assert.equal(logs[0].count,4);assert.equal(logs[0].balanceAfter,120);
  const day=86400000,now=Date.parse('2026-10-30T00:00:00Z');
  const old=[...Array(5)].map((_,i)=>({id:'q'+i,type:'quiz_reward',studentNum:3,delta:5,ts:now-40*day+i*1000,balanceAfter:100+i*5}));
  const rows=[...old,{id:'p',type:'shop_use_request',status:'pending',ts:now-40*day},{id:'b',type:'bank_deposit',ts:now-30*day},{id:'n',type:'stock_buy',ts:now-day}];
  const {keep,archive}=E.splitForArchive(rows,{now,keepDays:21});
  assert.deepEqual(keep.map(l=>l.id),['p','n']);
  const archived=Object.values(archive).flat();
  const quiz=archived.find(l=>l.type==='quiz_reward');assert.equal(quiz.delta,25);assert.equal(quiz.count,5);assert.equal(quiz.balanceAfter,120);
  assert.ok(archived.some(l=>l.id==='b'));
  assert.match(Object.keys(archive)[0],/^\d{4}-W\d{2}$/);
  assert.equal(E.weekKey(Date.parse('2026-10-08T03:00:00Z')),'2026-W41');
});

test('class fund index follows the average move of listed stocks',()=>{
  assert.equal(E.indexPrice({a:110,b:90},{a:100,b:100}),1000);
  assert.equal(E.indexPrice({a:120,b:110},{a:100,b:100}),1150);
  assert.equal(E.indexPrice({},{}),1000);
});

test('seat auction: one top seat per student, escrow/refund per seat, close and place winners on the chart',()=>{
  const now=Date.parse('2026-10-09T01:00:00Z');
  let a={id:'s',kind:'seats',startPrice:500,step:100,endsAt:'2026-10-10T00:00:00Z',status:'open',layout:{rows:2,cols:3},lots:[{seat:0},{seat:2},{seat:9}]};
  assert.equal(E.seatAuctionState(a).lots.length,2,'자리표 밖 자리는 버린다');
  let r=E.placeSeatBid(a,{num:1,seat:0,amount:500,cash:900,now});assert.equal(r.pay,500);
  assert.throws(()=>E.placeSeatBid(r.auction,{num:1,seat:2,amount:500,cash:900,now}),/ALREADY_TOP_ELSEWHERE/);
  assert.throws(()=>E.placeSeatBid(r.auction,{num:2,seat:1,amount:500,cash:900,now}),/SEAT_NOT_IN_AUCTION/);
  r=E.placeSeatBid(r.auction,{num:2,seat:0,amount:600,cash:900,now});assert.deepEqual(r.refund,{num:1,amount:500});
  r=E.placeSeatBid(r.auction,{num:1,seat:2,amount:500,cash:900,now});assert.equal(r.refund,null,'밀려난 뒤에는 다른 자리에 입찰할 수 있다');
  assert.equal(E.seatMinBid(r.auction,0),700);assert.equal(r.auction.lots[0].top.name,undefined,'이름을 남기지 않는다');
  const c=E.closeSeatAuction(r.auction,{now});assert.deepEqual(c.winners,{0:2,2:1});
  const x=E.closeSeatAuction(r.auction,{cancel:true,now});assert.deepEqual(x.refunds.map(f=>f.amount).sort(),[500,600]);
  // 자리표: [3,1,4 / 2,5,null] 에서 2번이 0자리, 1번이 2자리를 낙찰
  const g=E.applySeatWinners([3,1,4,2,5,null],2,3,c.winners,[1,2,3,4,5,6]);
  assert.equal(g[0],2);assert.equal(g[2],1);
  assert.deepEqual([...g].sort(),[1,2,3,4,5,6],'모두 한 번씩 앉는다');
});

test('seat chart: no-desk cells are skipped by winners, filling, reshaping and the planner',()=>{
  const SP=require('../shared/seat-planner.js');
  // 2줄×3칸, 1번 칸(0줄 1칸)은 책상 없음
  assert.deepEqual(E.fillSeats([null,null,null,null,null,null],2,3,[3,1,2],[1]),[1,null,2,3,null,null]);
  const g=E.applySeatWinners([1,null,2,3,4,5],2,3,{4:1},[1,2,3,4,5],[1]);
  assert.equal(g[1],null,'책상 없는 칸에는 앉히지 않는다');assert.equal(g[4],1);assert.deepEqual(g.filter(x=>x!=null).sort(),[1,2,3,4,5]);
  const r=E.reshapeSeats({grid:[1,null,2,3,4,5],voids:[1],rows:2,cols:3},3,2);
  assert.deepEqual(r.voids,[1]);assert.deepEqual(r.grid,[1,null,3,4,null,null],'같은 줄·칸 위치를 유지하고 밖으로 나간 칸은 버린다');
  assert.deepEqual(E.seatAuctionState({kind:'seats',layout:{rows:2,cols:3,voids:[1]},lots:[{seat:0},{seat:1}]}).lots.map(l=>l.seat),[0]);
  const p=SP.plan({students:[1,2,3,4,5].map(num=>({num})),rows:2,cols:3,voids:[1],seed:3});
  assert.equal(p.grid[1],null);assert.deepEqual(p.grid.filter(x=>x!=null).sort(),[1,2,3,4,5]);
  assert.throws(()=>SP.plan({students:[1,2,3,4,5,6].map(num=>({num})),rows:2,cols:3,voids:[1]}),/자리 수\(5\)/);
});

test('auction with several items: top N bidders each win one, the lowest is pushed out and refunded, cancel refunds everyone',()=>{
  const now=Date.parse('2026-11-12T00:00:00Z'),a={id:'q',qty:2,startPrice:100,step:50,endsAt:'2026-11-13T00:00:00Z',status:'open'};
  let r=E.placeBid(a,{num:1,name:'가',amount:100,cash:1000,now});assert.equal(r.refund,null);
  r=E.placeBid(r.auction,{num:2,name:'나',amount:100,cash:1000,now:now+1});assert.equal(r.refund,null,'두 개라 둘 다 낙찰권');
  assert.equal(E.minBid(r.auction),150,'다 차면 최저 + 호가');assert.equal(E.minBid(r.auction,1),150,'내 입찰 + 호가');
  assert.throws(()=>E.placeBid(r.auction,{num:3,amount:140,cash:1000,now}),/BID_TOO_LOW:150/);
  r=E.placeBid(r.auction,{num:3,name:'다',amount:150,cash:1000,now:now+2});assert.deepEqual([r.refund.num,r.refund.amount],[2,100],'같은 값이면 늦게 부른 사람이 밀린다');
  r=E.placeBid(r.auction,{num:1,amount:300,cash:200,now:now+3});assert.equal(r.pay,200,'낙찰권 안이면 차액만');assert.equal(r.refund,null);
  assert.deepEqual(r.auction.tops.map(t=>[t.num,t.amount]),[[1,300],[3,150]]);assert.equal(r.auction.top.num,1);
  const won=E.closeAuction(r.auction,{now});assert.deepEqual(won.winners.map(w=>[w.num,w.amount]),[[1,300],[3,150]]);assert.deepEqual(won.refunds,[]);
  const x=E.closeAuction(r.auction,{cancel:true,now});assert.deepEqual(x.refunds,[{num:1,amount:300},{num:3,amount:150}]);
  // 예전 기록(top 만 있음)은 1개짜리로 그대로 읽힌다
  const old=E.auctionState({startPrice:100,step:10,top:{num:5,amount:120}});assert.equal(old.qty,1);assert.equal(old.tops[0].num,5);assert.equal(E.minBid(old),130);
});

test('auction list: trimming never drops an open auction (escrowed money); only finished ones can be deleted',()=>{
  const list=[{id:'open-old',status:'open'},...Array.from({length:30},(_,i)=>({id:'c'+i,status:i%2?'closed':'cancelled'}))];
  const t=E.trimAuctions([...list,{id:'new',status:'open'}]);
  assert.equal(t.length,30);assert.ok(t.some(a=>a.id==='open-old'),'오래 열린 경매가 사라지면 맡긴 돈도 사라진다');assert.ok(t.some(a=>a.id==='new'));
  assert.equal(E.trimAuctions(Array.from({length:35},(_,i)=>({id:'o'+i,status:'open'}))).length,35,'진행 중인 경매뿐이면 하나도 버리지 않는다');
  assert.deepEqual(E.removeAuction(list,'c0').map(a=>a.id).includes('c0'),false);
  assert.throws(()=>E.removeAuction(list,'open-old'),/AUCTION_STILL_OPEN/);assert.throws(()=>E.removeAuction(list,'zz'),/AUCTION_NOT_FOUND/);
});
test('seat auction gender seats: only matching students may bid, unknown gender is blocked from gendered seats',()=>{
  const a={kind:'seats',status:'open',startPrice:10,step:5,layout:{rows:1,cols:3},lots:[{seat:0,sex:'m'},{seat:1,sex:'f'},{seat:2}]};
  assert.throws(()=>E.placeSeatBid(a,{num:1,seat:0,amount:10,cash:100,sex:'f'}),/SEAT_SEX_MISMATCH:m/);
  assert.throws(()=>E.placeSeatBid(a,{num:1,seat:1,amount:10,cash:100,sex:'m'}),/SEAT_SEX_MISMATCH:f/);
  assert.throws(()=>E.placeSeatBid(a,{num:1,seat:0,amount:10,cash:100}),/SEX_UNKNOWN/);
  assert.equal(E.placeSeatBid(a,{num:1,seat:2,amount:10,cash:100}).pay,10);   // 누구나 자리는 성별 몰라도 된다
  const r=E.placeSeatBid(a,{num:2,seat:1,amount:10,cash:100,sex:'여'});
  assert.equal(r.auction.lots.find(l=>l.seat===1).sex,'f');                   // 성별 정보가 상태에 남는다
  assert.equal(E.seatSex('male'),'m');assert.equal(E.seatSex('x'),null);
  assert.equal(E.seatAuctionState({kind:'seats',layout:{rows:1,cols:2},lots:[{seat:0,sex:'zz'}]}).lots[0].sex,null);
});
test('random seating keeps auction winners fixed, seats everyone else once, fills front desks first and skips voids',()=>{
  let x=7;const rand=()=>{x=(x*16807)%2147483647;return x/2147483647;};
  const roster=[1,2,3,4,5,6,7,8];
  const g=E.shuffleSeats(3,4,roster,[1],{5:3,0:8,11:99},rand);   // 99 는 명단에 없음, 1번 칸은 책상 없음
  assert.equal(g[5],3);assert.equal(g[0],8);assert.equal(g[1],null);assert.equal(g[11],null);
  const seated=g.filter(v=>v!=null);assert.deepEqual([...seated].sort((a,b)=>a-b),roster);   // 모두 한 번씩
  // 앞자리부터 채운다: 빈자리는 뒤쪽에
  const lastSeated=g.reduce((m,v,i)=>v!=null?i:m,-1);assert.ok(g.slice(0,lastSeated).every((v,i)=>v!=null||i===1));
  // 시드가 다르면 다른 배치
  let y=99;const g2=E.shuffleSeats(3,4,roster,[1],{5:3,0:8},()=>{y=(y*16807)%2147483647;return y/2147483647;});
  assert.notDeepEqual(g,g2);assert.equal(g2[5],3);
});
