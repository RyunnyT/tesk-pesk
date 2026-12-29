const test=require('node:test'),assert=require('node:assert/strict'),M=require('../shared/memo-core.js');
let n=0;const uid=()=>'m'+(++n),T='2027-04-13';// 화요일
const mk=(form,due='2027-04-14')=>M.build(form,{due,at:T,uid});
test('다음 학교 가는 날: 주말과 공휴일을 건너뛴다',()=>{
 assert.equal(M.nextDay(T),'2027-04-14');assert.equal(M.nextDay('2027-04-16'),'2027-04-19');assert.equal(M.nextDay('2027-05-04',d=>d==='2027-05-05'),'2027-05-06');
});
test('언제까지를 쉬운 말로',()=>{
 for(const [d,s] of [['2027-04-13','오늘까지'],['2027-04-14','내일까지'],['2027-04-16','금요일까지'],['2027-04-19','4월 19일(월)까지'],['2027-04-12','4월 12일(월)까지였어요']])assert.equal(M.until(d,T),s);
});
test('한 줄에 하나씩. 앞의 표시는 떼고, 수로 시작하는 말은 그대로 둔다',()=>{
 assert.deepEqual(M.lines('- 수학 익힘 32쪽\n2. 독서록 쓰기\n\n  ③ 일기  \n3학년 때 쓴 공책\n12색 색연필'),['수학 익힘 32쪽','독서록 쓰기','일기','3학년 때 쓴 공책','12색 색연필']);
});
test('보내기: 같은 말은 두 번 보내지 않고, 60일 지난 것은 비운다',()=>{
 const a=M.put([],mk({hw:'수학 익힘 32쪽',bring:'색종이\n가위'}),T);assert.equal(a.added,3);const b=M.put(a.items,mk({hw:'수학 익힘 32쪽'}),T);assert.equal(b.added,0);assert.equal(b.items.length,3);
 const c=M.put([...a.items,{id:'old',k:'hw',t:'옛 숙제',due:'2027-02-01',at:'2027-01-31'}],[],T);assert.deepEqual(c.gone,['old']);assert.equal(c.items.length,3);
});
test('보이는 것은 마감이 지나지 않은 것, 마감 차례와 종류 차례로',()=>{
 const items=[...mk({note:'내일은 단축 수업',bring:'색종이'}),...mk({hw:'독서록'},'2027-04-16'),...mk({hw:'지난 숙제'},'2027-04-12')],g=M.groups(items,T);
 assert.deepEqual(g.map(x=>[x.due,x.items.map(i=>i.k)]),[['2027-04-14',['bring','note']],['2027-04-16',['hw']]]);assert.deepEqual(M.groups(items,T,true).map(x=>x.due),['2027-04-12']);assert.equal(M.normalize({items:[{id:'x',k:'hw',t:'',due:T},{id:'y',k:'?',t:'a',due:T},null]}).length,0);
});
test('누가 아직인지: 알릴 말은 세지 않고, 지운 표시는 아직으로 본다',()=>{
 const items=mk({hw:'일기',note:'단축 수업'}),done={[items[0].id]:{1:true,2:false,3:true}};
 assert.deepEqual(M.missing(items[0],done,[3,1,2,4]),[2,4]);assert.deepEqual(M.missing(items[1],done,[1,2]),[]);assert.equal(M.left(items,done,2,T),1);assert.equal(M.left(items,done,1,T),0);
});
test('학생을 지우면 그 번호의 표시만 지운다',()=>{
 const d={a:{1:true,2:true},b:{2:false}};assert.deepEqual(M.dropStudent(d,2),{a:{1:true},b:{}});assert.equal(M.dropStudent(d,9),null);assert.deepEqual(M.dropItems(d,['a','z']),{b:{2:false}});assert.equal(M.dropItems(d,['z']),null);
});
test('학부모에게 보낼 글',()=>{
 assert.equal(M.text([...mk({hw:'수학 익힘 32쪽',bring:'색종이',note:'단축 수업'})],T),'[알림장] 4월 13일(화)\n\n■ 숙제\n- 수학 익힘 32쪽 (내일까지)\n\n■ 준비물\n- 색종이 (내일까지)\n\n■ 알릴 말\n- 단축 수업\n');assert.equal(M.text([],T),'');
});
