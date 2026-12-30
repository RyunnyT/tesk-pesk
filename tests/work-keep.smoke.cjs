// 문서 보관: HWPX 사진 줄이기 → 650KB 씩 나눠 올리기 → 다시 합쳐 받기. 서버는 흉내이고, 문서와 사진은 지어낸 것이다.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),R=p=>path.join(__dirname,'..',p),PORT=process.env.PORT||8765;
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true}),page=await b.newPage();
 try{
 await page.goto(`http://127.0.0.1:${PORT}/shared/hwpx-slim.js`);await page.setContent('<p>시험</p>');
 await page.addScriptTag({path:require.resolve('jszip/dist/jszip.min.js')});for(const f of ['shared/hwpx-slim.js','shared/work-files.js'])await page.addScriptTag({path:R(f)});
 const r=await page.evaluate(async()=>{
  window.TeskForm={ensureZip:async()=>{}};const out={},pic=async(w,h,type,hole)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d'),d=x.createImageData(w,h);for(let i=0,s=7;i<d.data.length;i+=4){s=(s*1103515245+12345)&0x7fffffff;const v=(i/4%w)/w*200;d.data[i]=v+(s&31);d.data[i+1]=(i/4/w)/h*200+(s>>5&31);d.data[i+2]=90+(s>>9&31);d.data[i+3]=hole&&i<4000?0:255;}x.putImageData(d,0,0);return new Uint8Array(await (await new Promise(k=>c.toBlob(k,type,.95))).arrayBuffer());};
  const sec='<hs:sec><hp:p><hp:t>지어낸 문서</hp:t><hp:pic binaryItemIDRef="image1"/></hp:p></hs:sec>',z=new JSZip();z.file('mimetype','application/hwp+zip',{compression:'STORE'});
  z.file('Contents/header.xml','<h/>');z.file('Contents/section0.xml',sec);z.file('Preview/PrvImage.png',new Uint8Array(9000).map((_,i)=>i*31));z.file('Preview/PrvText.txt','미리보기 글');z.file('META-INF/container.xml','<c><r full-path="Contents/content.hpf"/><r full-path="Preview/PrvText.txt"/></c>');
  z.file('Contents/content.hpf','<opf:manifest><opf:item id="image1" href="BinData/image1.png" media-type="image/png" isEmbeded="1"/><opf:item id="image2" href="BinData/image2.png" media-type="image/png" isEmbeded="1"/></opf:manifest>');
  z.file('BinData/image1.png',await pic(2400,1500,'image/png'));z.file('BinData/image2.png',await pic(700,500,'image/png',true));
  const file=new File([await z.generateAsync({type:'blob'})],'지어낸 계획.hwpx',{lastModified:1});out.size=file.size;
  // 서버 흉내
  const S=new Map(),log=[];let full=false;const fs={doc:(_d,...p)=>p.join('/'),getDoc:async k=>({exists:()=>S.has(k),data:()=>S.get(k)}),setDoc:async(k,v)=>{const n=JSON.stringify(v).length;if(n>1048576)throw Error('1MB 넘음 '+n);if(full&&k.includes('~2'))throw Error('끊김');S.set(k,v);log.push(k);},deleteDoc:async k=>{S.delete(k);}};
  const w=WorkFiles.create({uid:'시험'+Date.now(),fs:()=>fs,db:()=>0});
  const keep=async(...a)=>{const k=await w.keep(...a);while((await w.status()).pending&&!full)await w.upload();return k;},same=async(a,b)=>{const x=new Uint8Array(await a.arrayBuffer()),y=new Uint8Array(await b.arrayBuffer());return x.length===y.length&&x.every((v,i)=>v===y[i]);},keys=()=>[...S.keys()].filter(k=>k.includes('workFile')).map(k=>k.split('/').pop()).sort();
  out.k=await keep('a',{name:file.name,text:'지어낸 문서',file});const got=await w.original('a',{name:file.name});out.slim=got.slim;out.name=got.name;out.got=got.size;
  const g=await JSZip.loadAsync(await got.arrayBuffer());out.files=Object.keys(g.files).filter(n=>!g.files[n].dir).sort();out.sec=await g.file('Contents/section0.xml').async('string')===sec;out.hpf=await g.file('Contents/content.hpf').async('string');const j=HwpxSlim.info(await g.file('BinData/image1.jpg').async('uint8array'));out.pic=[j.type,j.w,j.h,j.dpi];out.head=[...new Uint8Array(await got.slice(30,49).arrayBuffer())].map(c=>String.fromCharCode(c)).join('');
  // 원본 그대로: 여러 조각으로 나눠 올리고 똑같이 합친다
  out.raw=await keep('b',{name:file.name,text:'',file,raw:true});out.parts=keys().filter(k=>k.startsWith('b'));out.order=log.filter(k=>/workFile\/b/.test(k)).pop().endsWith('/b');out.whole=await same(file,await w.original('b',{name:file.name}));
  // 큰 옛 한글 문서도 나눠 올린다. 작은 것으로 바꾸면 남은 조각을 치운다
  const big=new File([new Uint8Array(3e6).map((_,i)=>i*7%251)],'옛 문서.hwp');await keep('c',{name:big.name,text:'',file:big});out.hwp=await same(big,await w.original('c',{name:big.name}));out.c3=keys().filter(k=>k.startsWith('c')).length;const small=new File(['작은'],'옛 문서.hwp');await keep('c',{name:big.name,text:'',file:small});out.c1=keys().filter(k=>k.startsWith('c')).length;
  // 올리다 끊기면 첫 조각이 없어 덜 된 파일을 주지 않고, 이어 올리면 된다
  full=true;await w.keep('d',{name:big.name,text:'',file:big});await w.upload();out.cut=S.has('users/'+[...S.keys()][0].split('/')[1]+'/workFile/d');out.wait=(await w.status()).pending;full=false;await w.upload();out.again=await same(big,await w.original('d',{name:big.name}));
  const mix=[...S.keys()].find(k=>k.endsWith('/d~1'));S.set(mix,{...S.get(mix),v:'다른 때'});out.mixed=await w.original('d',{name:big.name});
  await w.remove('b');out.gone=keys().filter(k=>k.startsWith('b')).length;out.over=await keep('e',{name:'큰.hwp',text:'글',file:new File([new Uint8Array(9e6)],'큰.hwp')});out.text=await w.fetchText('e');return out;});
 assert.equal(r.slim,1);assert.equal(r.k.kept,r.got);assert.ok(r.got<r.size*.5,`${r.size} → ${r.got}`);assert.equal(r.name,'지어낸 계획.hwpx');console.log('PASS 사진 줄이기',(r.size/1024|0)+'KB →',(r.got/1024|0)+'KB');
 assert.deepEqual(r.files,['BinData/image1.jpg','BinData/image2.png','Contents/content.hpf','Contents/header.xml','Contents/section0.xml','META-INF/container.xml','Preview/PrvText.txt','mimetype'].sort());assert.ok(r.sec);assert.match(r.hpf,/id="image1" href="BinData\/image1\.jpg" media-type="image\/jpg"/);assert.match(r.hpf,/image2\.png" media-type="image\/png"/);assert.deepEqual([r.pic[0],Math.max(r.pic[1],r.pic[2])<=1600],['jpg',true]);assert.match(r.head,/^mimetypeapplicatio/);console.log('PASS 글과 모양은 그대로, 투명한 그림도 그대로');
 assert.equal(r.raw.kept,r.size);assert.ok(r.parts.length>1);assert.ok(r.order&&r.whole);assert.ok(r.hwp);assert.equal(r.c3,5);assert.equal(r.c1,1);console.log('PASS 나눠 올리고 합쳐 받기',r.parts.length+'조각');
 assert.equal(r.cut,false);assert.equal(r.wait,1);assert.ok(r.again);assert.equal(r.mixed,null);console.log('PASS 끊겨도 덜 된 파일을 주지 않는다');
 assert.equal(r.gone,0);assert.deepEqual(r.over,{kept:0,slim:0});assert.equal(r.text,'글');console.log('PASS 지우기와 너무 큰 파일');console.log('통과');
 }catch(e){console.error(e);process.exitCode=1;}finally{await b.close();}
})();
