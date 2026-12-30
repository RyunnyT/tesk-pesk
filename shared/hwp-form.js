/* 옛 한글 파일(.hwp)을 양식으로 쓰기: 줄과 표를 나무(form-core.js)로 읽고, 고친 나무를 다시 .hwp 로 만든다.
   글과 줄만 바꾸고 글꼴, 그림, 쪽 설정은 원본의 것을 그대로 옮긴다. 원본 파일은 고치지 않는다.
   open(ArrayBuffer) → {tree,kind:'hwp'}   build(양식, 나무) → Uint8Array
   기록 모양은 한글 문서 파일 형식 5.0 을 따른다: 66 줄, 67 글, 68 글자 모양, 69 줄 배치(지우면 한글이 다시 계산), 71 표·그림, 72 칸, 77 표 */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./hwp-read.js'),require('./form-core.js'));else root.HwpForm=factory(root.HwpRead,root.FormCore);})(typeof window!=='undefined'?window:globalThis,function(R,F){
'use strict';
const P=66,TEXT=67,SHAPE=68,SEG=69,RANGE=70,CTRL=71,LIST=72,TABLE=77,END=0xFFFFFFFE,FREE=0xFFFFFFFF;
const ONE=new Set([0,10,13,24,25,26,27,28,29,30,31]),TBL=0x74626C20,BOX={0x67736F20:'글상자',0x68656164:'머리말',0x666F6F74:'꼬리말',0x666E2020:'각주',0x656E2020:'미주'};
const dv=b=>new DataView(b.buffer,b.byteOffset,b.length),copy=b=>new Uint8Array(b);
/* ── 기록을 나무로, 나무를 기록으로 ── */
function parse(b){
 const v=dv(b),top={level:-1,kids:[]},st=[top];let o=0;
 while(o+4<=b.length){const h=v.getUint32(o,true);o+=4;let n=h>>>20;if(n===0xFFF){n=v.getUint32(o,true);o+=4;}if(o+n>b.length)throw new Error('한글 파일의 본문이 손상되어 있어요.');
  const r={tag:h&0x3FF,level:(h>>>10)&0x3FF,d:b.subarray(o,o+n),kids:[]};o+=n;while(st[st.length-1].level>=r.level)st.pop();st[st.length-1].kids.push(r);st.push(r);}
 return top.kids;
}
function write(kids){
 const out=[];let n=0;(function go(l){l.forEach(r=>{const big=r.d.length>=0xFFF,h=new Uint8Array(big?8:4),v=dv(h);v.setUint32(0,(r.tag|r.level<<10|(big?0xFFF:r.d.length)<<20)>>>0,true);if(big)v.setUint32(4,r.d.length,true);out.push(h,r.d);n+=h.length+r.d.length;go(r.kids);});})(kids);
 const b=new Uint8Array(n);let o=0;out.forEach(x=>{b.set(x,o);o+=x.length;});return b;
}
const dup=r=>({tag:r.tag,level:r.level,d:copy(r.d),kids:r.kids.map(dup)}),kid=(r,t)=>r.kids.find(k=>k.tag===t),ctrlId=r=>r.d.length>=4?dv(r.d).getUint32(0,true):0;
/* ── 글 ── 조각: {c,s} 글자 하나 또는 {u,s} 글이 아닌 것(여덟 글자 자리) */
function tokens(p){
 const t=kid(p,TEXT),sh=kid(p,SHAPE),S=[];if(sh){const v=dv(sh.d);for(let i=0;i+8<=sh.d.length;i+=8)S.push([v.getUint32(i,true),v.getUint32(i+4,true)]);}
 const at=i=>{let s=S[0]?.[1]??0;for(const [p0,x] of S){if(p0>i)break;s=x;}return s;},out=[];if(!t)return {list:out,base:at(0)};const v=dv(t.d);
 for(let i=0;i+2<=t.d.length;i+=2){const c=v.getUint16(i,true),s=at(i/2);if(c>31)out.push({c:String.fromCharCode(c),s});else if(c===13)break;else if(c===10)out.push({c:'\n',s,u:t.d.subarray(i,i+2)});else if(c===9){out.push({c:'\t',s,u:t.d.subarray(i,i+16)});i+=14;}else if(ONE.has(c))out.push({c:c===24?'-':' ',s,u:t.d.subarray(i,i+2)});else{out.push({u:t.d.subarray(i,i+16),s});i+=14;}}
 return {list:out,base:at(0)};
}
const textOf=l=>l.map(x=>x.c||'').join('');
function setTokens(p,list,base){
 const units=list.reduce((n,x)=>n+(x.u?x.u.length/2:x.c==='\t'?8:1),0)+1,b=new Uint8Array(units*2),v=dv(b),S=[];let o=0,mask=0;
 list.forEach(x=>{if(!S.length||S[S.length-1][1]!==x.s)S.push([o,x.s]);if(x.u){b.set(x.u,o*2);mask|=1<<dv(x.u).getUint16(0,true);o+=x.u.length/2;}else if(x.c==='\t'){v.setUint16(o*2,9,true);v.setUint16(o*2+14,9,true);mask|=1<<9;o+=8;}else if(x.c==='\n'){v.setUint16(o*2,10,true);mask|=1<<10;o++;}else{v.setUint16(o*2,x.c.charCodeAt(0),true);o++;}});
 v.setUint16(o*2,13,true);if(!S.length)S.push([0,base]);const sb=new Uint8Array(S.length*8),sv=dv(sb);S.forEach(([i,s],k)=>{sv.setUint32(k*8,i,true);sv.setUint32(k*8+4,s,true);});
 const rest=p.kids.filter(k=>![TEXT,SHAPE,SEG,RANGE].includes(k.tag)),L=p.level+1;p.kids=[...(units>1?[{tag:TEXT,level:L,d:b,kids:[]}]:[]),{tag:SHAPE,level:L,d:sb,kids:[]},...rest];
 const h=dv(p.d);h.setUint32(0,((h.getUint32(0,true)&0x80000000)|units)>>>0,true);h.setUint32(4,mask>>>0,true);h.setUint16(12,S.length,true);h.setUint16(14,0,true);h.setUint16(16,0,true);
}
/* 글을 갈아 끼운다. 표나 그림 자리는 앞뒤 차례를 지킨다 */
function retext(p,text){
 const {list,base}=tokens(p),chars=list.filter(x=>x.c),old=textOf(chars);if(old===text)return;
 const s=F.restyle(chars,text,base);let a=0,b=0;while(a<old.length&&a<text.length&&old[a]===text[a])a++;while(b<old.length-a&&b<text.length-a&&old[old.length-1-b]===text[text.length-1-b])b++;
 const out=[];let n=0,done=false;const mid=()=>{if(done)return;done=true;for(let i=a;i<text.length-b;i++)out.push({c:text[i],s:s[i]});},late=[];
 list.forEach(x=>{if(!x.c){if(n>=a&&n<old.length-b&&n>0)late.push(x);else{if(n>=old.length-b&&n>=a&&n>0)mid();out.push(x);}return;}
  if(n<a)out.push(x);else if(n>=old.length-b){mid();out.push(...late.splice(0));out.push(x);}n++;});
 mid();out.push(...late);setTokens(p,out,base);
}
const strip=p=>{const {list,base}=tokens(p);p.kids=p.kids.filter(k=>k.tag!==CTRL);setTokens(p,list.filter(x=>x.c),base);p.d[11]=0;return p;};   // 표·그림·쪽 나눔을 뺀 줄
/* ── 양식 읽기 ── */
function groups(node){const out=[];node.kids.forEach((k,i)=>{if(k.tag===LIST){let j=i+1;while(node.kids[j]?.tag===P)j++;out.push({head:k,host:node,from:i,to:j,ps:node.kids.slice(i+1,j)});}else if(k.tag!==P&&k.tag!==CTRL)out.push(...groups(k));});return out;}
async function pack(b){const c=new CompressionStream('deflate-raw'),w=c.writable.getWriter();w.write(b);w.close();return new Uint8Array(await new Response(c.readable).arrayBuffer());}
function open(buffer){
 const files=R.openCfb(buffer),head=files.get('FileHeader')?.();if(!head||String.fromCharCode(...head.subarray(0,17))!=='HWP Document File')throw new Error('한글 5.0(HWP) 파일이 아니에요.');
 const flags=dv(head).getUint32(36,true);if(flags&2)throw new Error('암호가 걸린 한글 파일이에요. 암호를 풀고 저장한 뒤 올려 주세요.');if(flags&4)throw new Error('배포용으로 잠근 한글 파일이라 양식으로 쓸 수 없어요. 원본 파일을 올려 주세요.');if(flags&16)throw new Error('보안이 걸린 한글 파일이라 양식으로 쓸 수 없어요.');
 const get=n=>{const raw=files.get(n)();return flags&1?R.inflate(raw):raw;},auto=[];
 if(files.has('DocInfo'))parse(get('DocInfo')).forEach(function f(r){if(r.tag===25)auto.push((dv(r.d).getUint32(0,true)>>>23&3)>0);r.kids.forEach(f);});
 const names=[...files.keys()].filter(n=>/^BodyText\/Section\d+$/.test(n)).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})),src=new Map(),secs=[];let np=0,nt=0,nc=0,nb=0;
 const para=p=>{const id='p'+np++,{list}=tokens(p),ctrls=p.kids.filter(k=>k.tag===CTRL),kids=[];let objs=0,fix=false;src.set(id,p);
  ctrls.forEach(c=>{const i=ctrlId(c),t=kid(c,TABLE);
   if(i===TBL&&t){const v=dv(t.d),k={t:'tbl',id:'t'+nt++,rows:v.getUint16(4,true),cols:v.getUint16(6,true),cells:[]};k.src=k.id;src.set(k.id,c);const at=c.kids.indexOf(t);
    groups(c).filter(g=>g.from>at&&g.head.d.length>=16).forEach(g=>{const h=dv(g.head.d),cid='c'+nc++;src.set(cid,g);k.cells.push({id:cid,src:cid,r:h.getUint16(10,true),c:h.getUint16(8,true),rs:h.getUint16(14,true)||1,cs:h.getUint16(12,true)||1,blocks:g.ps.map(para)});});kids.push(k);return;}
   const g=BOX[i]?groups(c):[];if(!g.length){if(i===0x67736F20||i===0x65716564||i===TBL)objs++;else if(i===0x73656364)fix=true;return;}
   g.forEach(x=>{const b={t:'box',id:'b'+nb++,name:BOX[i],blocks:x.ps.map(para)};b.src=b.id;src.set(b.id,x);kids.push(b);});});
  return {t:'p',id,src:id,text:textOf(list),auto:!!auto[dv(p.d).getUint16(8,true)],objs,fix,kids};};
 const tree=[];names.forEach((n,i)=>{const kids=parse(get(n)),from=tree.length;kids.filter(k=>k.tag===P).forEach(p=>tree.push(para(p)));secs.push({n,kids});for(let j=from;j<tree.length;j++)tree[j].sec=i;});
 if(!tree.length)throw new Error('글이 없는 한글 파일이에요.');return {kind:'hwp',tree,src,secs,files,flags};
}
/* ── 다시 만들기 ── */
async function build(m,tree){
 const used=new Set();
 const list=ps=>{ps.forEach((p,i)=>{const h=dv(p.d),n=h.getUint32(0,true)&0x7FFFFFFF;h.setUint32(0,(i===ps.length-1?n|0x80000000:n)>>>0,true);});return ps;};
 const one=w=>{const s=m.src.get(w.src);let p;if(w.plain){p=strip(dup(s));if(p.d.length>=22)dv(p.d).setUint32(18,0,true);}else p={tag:s.tag,level:s.level,d:copy(s.d),kids:s.kids.slice()};
  retext(p,w.text);if(!w.plain&&w.kids?.length){const T=new Map(),B=new Map();w.kids.forEach(k=>{const o=m.src.get(k.src);if(k.t==='tbl')T.set(o,k);else B.set(o.host,[...(B.get(o.host)||[]),[o,k]]);});p.kids=p.kids.map(x=>T.has(x)?table(x,T.get(x)):B.size?boxes(x,B):x);}return p;};
 /* 글상자: 한 묶음에 여러 개가 있을 수 있어 뒤의 것부터 갈아 끼운다 */
 const boxes=(node,B)=>{const kids=node.kids.map(x=>boxes(x,B)),mine=B.get(node);if(!mine)return kids.some((x,i)=>x!==node.kids[i])?{...node,kids}:node;
  [...mine].sort((x,y)=>y[0].from-x[0].from).forEach(([g,k])=>{const ps=list(k.blocks.map(one)),h={...g.head,d:copy(g.head.d)};dv(h.d).setUint16(0,ps.length,true);kids.splice(g.from,g.to-g.from,h,...ps);});return {...node,kids};};
 const table=(o,k)=>{const t=kid(o,TABLE),i=o.kids.indexOf(t),v=dv(t.d),n0=v.getUint16(4,true),same=n0===k.rows,d=new Uint8Array(t.d.length+(k.rows-n0)*2);d.set(t.d.subarray(0,18));d.set(t.d.subarray(18+n0*2),18+k.rows*2);const nv=dv(d);nv.setUint16(4,k.rows,true);
  for(let r=0;r<k.rows;r++)nv.setUint16(18+r*2,k.cells.filter(c=>c.r===r).length,true);
  const head=copy(o.d),cells=[...k.cells].sort((a,b)=>a.r-b.r||a.c-b.c).flatMap(c=>{const g=m.src.get(c.src),h={...g.head,d:copy(g.head.d)},hv=dv(h.d),ps=list(c.blocks.map(one));hv.setUint16(0,ps.length,true);hv.setUint16(10,c.r,true);if(!same)hv.setUint16(14,c.rs,true);return [h,...ps];});
  if(!same&&head.length>=24){const hv=dv(head),hgt=x=>x.reduce((s,c)=>s+(c.rs===1&&m.src.get(c.src).head.d.length>=24?dv(m.src.get(c.src).head.d).getUint32(20,true):0),0),col=[...new Set(k.cells.map(c=>c.c))].map(c=>hgt(k.cells.filter(x=>x.c===c))),z=Math.max(...col,0);if(z>0&&k.cells.every(c=>c.rs===1))hv.setUint32(20,z,true);}
  return {...o,d:head,kids:[...o.kids.slice(0,i),{...t,d},...cells]};};
 const put=new Map();
 for(const [i,s] of m.secs.entries()){const ps=list(tree.filter(p=>secOf(p)===i).map(one)),rest=s.kids.filter(k=>k.tag!==P);const b=write([...ps,...rest]);put.set(s.n,m.flags&1?await pack(b):b);}
 function secOf(p){return p.sec??m.secs.findIndex(s=>s.kids.includes(m.src.get(p.src)));}
 const prv=F.text(tree).slice(0,1000),pb=new Uint8Array(prv.length*2);[...Array(prv.length)].forEach((_,i)=>dv(pb).setUint16(i*2,prv.charCodeAt(i),true));if(m.files.has('PrvText'))put.set('PrvText',pb);
 return cfb(m.files.raw,put);
}
/* ── 묶음 파일(CFB) 쓰기 ── 이름표(폴더 구조, 만든 때)는 원본 그대로 두고 내용의 자리만 다시 정한다 */
function cfb(raw,put){
 const pad=(b,n)=>{const o=new Uint8Array(Math.ceil(b.length/n)*n);o.set(b);return o;},dir=copy(raw.dir),V=dv(dir),sectors=[],fat=[],mini=[],mfat=[];let msize=0;
 const big=b=>{if(!b.length)return END;const p=pad(b,512),n=p.length/512,s=fat.length;for(let i=0;i<n;i++){sectors.push(p.subarray(i*512,i*512+512));fat.push(i===n-1?END:s+i+1);}return s;};
 raw.ents.forEach((e,i)=>{if(e.type!==2)return;const b=put.get(e.path)||raw.read(i);let s=END;
  if(b.length>=4096)s=big(b);else if(b.length){const p=pad(b,64),n=p.length/64;s=mfat.length;for(let j=0;j<n;j++)mfat.push(j===n-1?END:s+j+1);mini.push(p);msize+=p.length;}
  V.setUint32(i*128+116,s,true);V.setUint32(i*128+120,b.length,true);V.setUint32(i*128+124,0,true);});
 const ms=new Uint8Array(msize);let o=0;mini.forEach(p=>{ms.set(p,o);o+=p.length;});V.setUint32(116,big(ms),true);V.setUint32(120,msize,true);V.setUint32(124,0,true);
 const u32=l=>{const b=new Uint8Array(l.length*4),v=dv(b);l.forEach((x,i)=>v.setUint32(i*4,x,true));return b;},fill=(l,n)=>[...l,...Array((n-l.length%n)%n).fill(FREE)];
 const mf=mfat.length?u32(fill(mfat,128)):new Uint8Array(),ms0=big(mf),ds=big(pad(dir,512));
 let nf=0,nd=0;for(;;){const t=fat.length+nf+nd,f=Math.ceil(t/128),d=f>109?Math.ceil((f-109)/127):0;if(f===nf&&d===nd)break;nf=f;nd=d;}
 const f0=fat.length,F2=[...fat,...Array(nf).fill(0xFFFFFFFD),...Array(nd).fill(0xFFFFFFFC)],fb=u32(fill(F2,128)),ids=Array.from({length:nf},(_,i)=>f0+i);
 for(let i=0;i<nf;i++)sectors.push(fb.subarray(i*512,i*512+512));
 for(let i=0;i<nd;i++){const l=ids.slice(109+i*127,109+(i+1)*127);sectors.push(u32([...l,...Array(127-l.length).fill(FREE),i===nd-1?END:f0+nf+i+1]));}
 const out=new Uint8Array(512+sectors.length*512),H=dv(out);out.set(raw.head.subarray(0,24));H.setUint16(24,0x3E,true);H.setUint16(26,3,true);H.setUint16(28,0xFFFE,true);H.setUint16(30,9,true);H.setUint16(32,6,true);
 H.setUint32(44,nf,true);H.setUint32(48,ds,true);H.setUint32(56,4096,true);H.setUint32(60,ms0,true);H.setUint32(64,mf.length/512,true);H.setUint32(68,nd?f0+nf:END,true);H.setUint32(72,nd,true);
 for(let i=0;i<109;i++)H.setUint32(76+i*4,ids[i]??FREE,true);sectors.forEach((s,i)=>out.set(s,512+i*512));return out;
}
return {open,build,_:{parse,write,tokens,kid}};
});
