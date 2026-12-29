// 옛 한글 파일 읽기 (shared/hwp-read.js) — 학교 계획서와 같은 표 모양을 만들어 시험한다
const test=require('node:test'),assert=require('node:assert/strict');
const H=require('../shared/hwp-read.js'),P=require('../shared/eval-plan.js'),{hwp,table,para}=require('./hwp-fixture.cjs');
const ab=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.length);
const small=(n,s)=>table([[0,0,String(n)],[0,1,s]]);
const plan=(unit,code,el)=>table([[0,0,'시기'],[0,1,'성취기준'],[0,2,'단원명\n(평가영역)'],[0,3,'평가 요소'],[0,4,'평가 기준',1,2],
  [1,0,'9월\n1주',3],[1,1,code+'\n성취기준 문장이다.',3],[1,2,unit,3],[1,3,el,3],[1,4,'상'],[1,5,'정확하게 설명한다.'],[2,4,'중'],[2,5,'설명한다.'],[3,4,'하'],[3,5,'도움을 받아 설명할 수 있다.']]);
const doc=Buffer.concat([para(0,'2025학년 2학기 교수학습 및 평가계획'),para(0,'5학년 1반'),small(1,'국어'),plan('2. 글쓰기\n(쓰기)','[6국03-05]','▪첫째 활동하기\n▪둘째 활동하기'),small(2,'사회'),plan('1. 문화','','▪홍보 자료 만들기')]);
test('압축된 HWP 에서 합친 칸과 과목을 읽는다',async()=>{
  const r=await H.read(ab(hwp(doc)));assert.equal(r.tables.length,4);assert.deepEqual(r.tables[1].rows[3].slice(0,5),['9월\n1주','[6국03-05]\n성취기준 문장이다.','2. 글쓰기\n(쓰기)','▪첫째 활동하기\n▪둘째 활동하기','하']);
  assert.equal(r.tables[0].title,'2025학년 2학기 교수학습 및 평가계획\n5학년 1반');assert.equal(r.tables[1].title,'');
  const items=P.fromTables(r.tables,{});assert.deepEqual(items.map(i=>[i.subj,i.unit,i.element,i.when,i.levels.length,i.grade]),[['국어','2. 글쓰기 (쓰기)','첫째 활동하기, 둘째 활동하기','9월 1주',3,5],['사회','1. 문화','홍보 자료 만들기','9월 1주',3,5]]);
});
test('압축 안 한 파일, 뒤에 남은 글자가 붙은 파일, 큰 파일',async()=>{
  assert.equal((await H.read(ab(hwp(doc,{flags:0})))).tables.length,4);
  assert.equal((await H.read(ab(hwp(doc,{tail:Buffer.from('남은 글자')})))).tables.length,4);
  const rows=[];for(let i=0;i<400;i++)rows.push(para(0,'문단 '+i+' '+Math.random().toString(36)+Math.random().toString(36)));
  assert.match((await H.read(ab(hwp(Buffer.concat(rows))))).text,/문단 399/);
});
test('못 읽는 파일은 까닭을 알려 준다',async()=>{
  await assert.rejects(H.read(ab(hwp(doc,{flags:3}))),/암호/);await assert.rejects(H.read(ab(hwp(doc,{flags:5}))),/배포용/);
  await assert.rejects(H.read(ab(Buffer.from('PK 아무 파일'.repeat(100)))),/HWP/);
  const cut=hwp(doc.subarray(0,doc.length-9),{flags:0});await assert.rejects(H.read(ab(cut)),/읽지 못했어요/);
});
test('압축 풀기: 압축 정도가 달라도, 뒤에 무엇이 붙어도 같다. 잘린 것은 오류',()=>{
  const zlib=require('node:zlib');let s='';for(let i=0;i<6000;i++)s+='단원 '+(i*7919%997)+' 평가 '+(i%13)+'\n';
  for(const src of [Buffer.from(s),Buffer.from('짧은 글'),Buffer.alloc(0),require('node:crypto').randomBytes(70000)])for(const o of [{level:0},{level:1},{level:9},{strategy:zlib.constants.Z_FIXED},{strategy:zlib.constants.Z_HUFFMAN_ONLY}]){
    const z=zlib.deflateRawSync(src,o);assert.ok(Buffer.from(H.inflate(Buffer.concat([z,Buffer.from([1,2,3,4,5,6,7,8])]))).equals(src),JSON.stringify(o)+src.length);
    if(z.length>40)assert.throws(()=>H.inflate(z.subarray(0,z.length-20)));}
});

test('파일 안에 적힌 마지막 저장일을 읽고, 없으면 비워 둔다',()=>{
  const b=hwp(doc);assert.equal(H.saved(ab(b)),null);assert.equal(H.saved(ab(Buffer.from('글'))),null);
  // 속성 하나(13 = 마지막으로 저장한 때)만 든 요약 정보로 바꿔 넣는다
  const name=Buffer.from('FileHeader','utf16le'),at=b.indexOf(name),body=b.indexOf('HWP Document File'),t=BigInt(Date.UTC(2026,3,15,3))*10000n+116444736000000000n,to='\x05HwpSummaryInformation';
  b.fill(0,at,at+64);b.write(to,at,'utf16le');b.writeUInt16LE((to.length+1)*2,at+64);b.fill(0,body,body+256);
  b.writeUInt32LE(48,body+44);b.writeUInt32LE(1,body+52);b.writeUInt32LE(13,body+56);b.writeUInt32LE(16,body+60);b.writeUInt32LE(64,body+64);b.writeBigUInt64LE(t,body+68);
  assert.equal(H.saved(ab(b))?.toISOString(),'2026-04-15T03:00:00.000Z');
});
