// 우리 학교 양식의 계산. 지어낸 문서만 쓴다.
const test=require('node:test'),assert=require('node:assert/strict'),F=require('../shared/form-core.js');
let n=0;const p=(text,x={})=>({t:'p',id:'p'+n,src:'p'+n++,text,auto:false,objs:0,fix:false,kids:[],...x});
const tbl=rows=>{const id='t'+n++;return {t:'tbl',id,src:id,rows:rows.length,cols:rows[0].length,cells:rows.flatMap((r,i)=>r.map((t,c)=>({id:'c'+n,src:'c'+n++,r:i,c,rs:1,cs:1,blocks:[p(t)]})))};};
const doc=()=>{n=0;return [p('2025학년도 봄 나들이 운영 계획'),p('1. 목적'),p('  가. 자연을 가까이에서 살펴본다.'),p('2. 운영 개요'),p('  가. 일시: 2025. 4. 18.(금) 09:00'),p('  나. 인원: 25명'),p('',{kids:[tbl([['시간','활동'],['09:00','출발'],['12:00','점심']])]}),p('끝.')];};
const id=(t,s)=>F.paras(t).find(x=>x.p.text.includes(s)).p.id;
test('글을 바꾸고, 줄과 표 줄을 더하고 뺀다. 원래 양식은 그대로 둔다',()=>{
 const t=doc(),before=JSON.stringify(t),k=F.tables(t)[0].id,r=F.apply(t,{set:[[id(t,'봄 나들이'),'2026학년도 가을 나들이 운영 계획'],['없는줄','x']],add:[{after:id(t,'자연을'),like:id(t,'자연을'),text:'  나. 함께 걷는 즐거움을 안다.'}],del:[id(t,'인원')],rows:[{table:k,after:2,cells:['15:00','도착']}],delRows:[{table:k,row:1}]});
 assert.equal(JSON.stringify(t),before);assert.equal(r.skip,1);
 assert.equal(F.text(r.tree),'2026학년도 가을 나들이 운영 계획\n1. 목적\n  가. 자연을 가까이에서 살펴본다.\n  나. 함께 걷는 즐거움을 안다.\n2. 운영 개요\n  가. 일시: 2025. 4. 18.(금) 09:00\n시간 | 활동\n12:00 | 점심\n15:00 | 도착\n끝.');
 assert.equal(F.apply(t,{set:'엉뚱',add:[null],rows:[{table:k,after:99,cells:[]}],del:['zz']}).skip,3);
});
test('칸 이름은 지키고, 번호가 저절로 붙는 줄에는 번호를 또 쓰지 않는다',()=>{
 n=0;const t=[p('',{kids:[tbl([['성명',''],['소속','']])]}),p('추진 배경',{auto:true})],name=id(t,'성명'),cell=F.tables(t)[0].cells[1].blocks[0].id;
 const r=F.apply(t,{set:[[name,'이름'],[cell,'홍길동'],[id(t,'추진'),'1. 추진 목적']]});assert.match(F.text(r.tree),/성명 \| 홍길동/);assert.match(F.text(r.tree),/\n추진 목적$/);assert.equal(r.skip,1);
 assert.equal(F.isBlank(t),true);assert.equal(F.isBlank(doc()),false);
 assert.equal(F.labelOf(F.paras(t).find(x=>x.p.id===cell)),'성명');
});
test('합쳐진 칸이 있는 표의 줄을 더하면 합친 칸이 늘어난다',()=>{
 n=0;const k=tbl([['가','나'],['','다']]);k.cells=k.cells.filter(c=>!(c.r===1&&c.c===0));k.cells[0].rs=2;assert.ok(F.addRow(k,1,['라']));assert.deepEqual([k.rows,k.cells[0].rs,k.cells.find(c=>c.r===2).blocks[0].text],[3,3,'라']);assert.equal(F.delRow(k,0),false);assert.equal(F.delRow(k,2),true);assert.equal(k.cells[0].rs,2);
});
test('지난 문서의 날짜와 인원이 그대로면 알리고, 이번에 적은 값이면 알리지 않는다',()=>{
 const t=doc(),why=(T,input)=>F.check(T,t,input).map(x=>x.why+':'+F.paras(T).find(y=>y.p.id===x.id).p.text.trim());
 assert.deepEqual(why(t,'인원 25명 09:00 12:00'),['old:가. 일시: 2025. 4. 18.(금) 09:00']);
 const r=F.apply(t,{set:[[id(t,'일시'),'  가. 일시: [확인 필요: 날짜]']]});assert.deepEqual(why(r.tree,'25명 09:00 12:00'),['need:가. 일시: [확인 필요: 날짜]']);
});
test('전화번호와 전자우편을 가렸다가 되살린다',()=>{const h=F.hider(),t=h.hide('문의 064-123-4567, 010 1234-5678 / a.b@c.kr, 2026. 3. 4. 1,200-1,300원');assert.equal(t,'문의 [연락처1], [연락처2] / [연락처3], 2026. 3. 4. 1,200-1,300원');assert.equal(h.show('전화 [연락처1] [연락처9]'),'전화 064-123-4567 [연락처9]');});
test('양식에서 번호 차례와 표를 배운다',()=>{const l=F.learn(doc());assert.deepEqual(l.levels,['1.','가.']);assert.equal(l.tables,1);assert.deepEqual(l.heads,['목적','운영 개요']);});
test('바뀐 글자는 그 자리의 글자 모양을 잇는다',()=>{
 const old=[...'제목: 봄 나들이'].map((c,i)=>({c,s:i<3?1:2}));assert.deepEqual(F.restyle(old,'제목: 가을 운동회',9),[1,1,1,2,2,2,2,2,2,2]);assert.deepEqual(F.restyle([],'새',7),[7]);
});
test('쓰기 지시: 가리는 함수를 거치고, 답의 글만 되돌린다',()=>{
 const t=doc(),s=F.prompt({name:'계획서',tree:t,request:'가을 나들이',mask:x=>x.replace('나들이','○○'),dates:[],ctx:{school:'지어낸초'}});assert.match(s,/\[p0\] 2025학년도 봄 ○○/);assert.match(s,/줄1: \[p\d+\] 09:00 \| \[p\d+\] 출발/);assert.match(s,/날짜, 시간, 장소, 인원, 금액.*이번 것으로/);assert.match(F.prompt({name:'계획서',tree:t,request:'가',mask:x=>x,refine:true}),/이미 다 쓴 글/);
 assert.deepEqual(F.mapText({set:[['p1','가']],rows:[{table:'t',after:1,cells:['가',3]}]},x=>x+'!'),{set:[['p1','가!']],add:[],del:[],rows:[{table:'t',after:1,cells:['가!',3]}],delRows:[]});
});
test('화면에서 넣은 줄바꿈은 같은 모양의 줄로 나뉜다',()=>{const t=doc(),T=JSON.parse(JSON.stringify(t));T[1].text='1. 목적\n  더한 줄';const r=F.normalize(T,t);assert.equal(r.length,t.length+1);assert.deepEqual([r[2].src,r[2].text],['p1','  더한 줄']);});
