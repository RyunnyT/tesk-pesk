// 옛 한글 파일(.hwp)을 읽고 다시 쓰기. 지어낸 작은 파일만 쓴다. (실제 문서 120개로 견준 것은 저장소 밖에서 했다)
const test=require('node:test'),assert=require('node:assert/strict'),{hwp,para,table}=require('./hwp-fixture.cjs'),H=require('../shared/hwp-form.js'),F=require('../shared/form-core.js'),R=require('../shared/hwp-read.js');
const buf=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.length),make=(o={})=>H.open(buf(hwp(Buffer.concat([para(0,'봄 나들이 계획'),table([[0,0,'성명'],[0,1,''],[1,0,'소속'],[1,1,'5학년']]),para(0,'끝.')]),o)));
test('고치지 않으면 그대로, 고치면 그 자리만 바뀐다',async()=>{
 for(const flags of [1,0]){const m=make({flags}),same=H.open(buf(await H.build(m,m.tree)));assert.deepEqual(same.tree,m.tree);assert.equal(F.text(m.tree),'봄 나들이 계획\n성명 | \n소속 | 5학년\n끝.');
 const t=F.tables(m.tree)[0],r=F.apply(m.tree,{set:[[m.tree[0].id,'가을 나들이 계획'],[t.cells[1].blocks[0].id,'가온 <선생님> & 다온']],add:[{after:m.tree[0].id,like:m.tree[0].id,text:'1. 목적'}],rows:[{table:t.id,after:1,cells:['연락','없음']}]});
 const out=await H.build(m,r.tree);assert.equal(F.text(H.open(buf(out)).tree),'가을 나들이 계획\n1. 목적\n성명 | 가온 <선생님> & 다온\n소속 | 5학년\n연락 | 없음\n끝.');
 const read=await R.read(buf(out));assert.match(read.text,/연락[\s\S]*없음/,'보통 읽기로도 읽힌다');}
});
test('긴 글(큰 조각)로 바꾸어도 다시 열린다',async()=>{const m=make(),long=Array.from({length:3000},(_,i)=>'줄'+i).join(' ');const T=JSON.parse(JSON.stringify(m.tree));T[0].text=long;assert.equal(H.open(buf(await H.build(m,T))).tree[0].text,long);});
test('암호와 배포용 문서는 까닭을 알린다',()=>{assert.throws(()=>make({flags:3}),/암호/);assert.throws(()=>make({flags:5}),/배포용/);assert.throws(()=>H.open(new ArrayBuffer(600)));});
