/* HWPX 를 양식으로 쓰기: hwp-form.js 와 같은 나무(form-core.js)로 읽고 다시 만든다. 브라우저에서만 쓴다(DOMParser).
   글이 들어가는 <hp:p> 만 고치고 글꼴, 그림, 쪽 설정은 원본의 것을 그대로 둔다. open(File) → {tree,kind:'hwpx'}  build(양식, 나무) → Blob */
(function(root){
'use strict';
const HP='http://www.hancom.co.kr/hwpml/2011/paragraph',F=root.FormCore,is=(n,k)=>n.nodeType===1&&n.namespaceURI===HP&&n.localName===k,kidsOf=(n,k)=>[...n.children].filter(x=>is(x,k)),SP={lineBreak:'\n',tab:'\t',nbSpace:' ',fwSpace:' ',hyphen:'-'},SKIP=new Set(['markpenBegin','markpenEnd','titleMark','insertBegin','insertEnd','deleteBegin','deleteEnd']);
const BOX={header:'머리말',footer:'꼬리말',footNote:'각주',endNote:'미주'};
/* 줄의 조각: 글자 {c,s} 와 글이 아닌 것 {u,s} */
function tokens(p){
 const list=[];let base='0',got=false;kidsOf(p,'run').forEach(r=>{const s=r.getAttribute('charPrIDRef')||'0';if(!got){base=s;got=true;}
  [...r.children].forEach(n=>{if(!is(n,'t')){list.push({u:n,s});return;}n.childNodes.forEach(x=>{if(x.nodeType===3||x.nodeType===4)[...x.nodeValue].forEach(c=>c.split('').forEach(y=>list.push({c:y,s})));else if(SP[x.localName])list.push({c:SP[x.localName],s,raw:x});else if(!SKIP.has(x.localName))list.push({u:x,s,inT:true});});});});
 return {list,base};
}
const textOf=l=>l.map(x=>x.c||'').join('');
function setTokens(p,list,base){
 const d=p.ownerDocument,q=p.prefix?p.prefix+':':'',el=n=>d.createElementNS(HP,q+n);kidsOf(p,'run').forEach(r=>r.remove());kidsOf(p,'linesegarray').forEach(r=>r.remove());let run=null,t=null;const runs=[];
 const open=s=>{if(!run||run.getAttribute('charPrIDRef')!==s){run=el('run');run.setAttribute('charPrIDRef',s);runs.push(run);t=null;}},txt=()=>{if(!t){t=el('t');run.appendChild(t);}return t;};
 list.forEach(x=>{open(x.s);if(x.u){if(x.inT)txt().appendChild(x.u);else{run.appendChild(x.u);t=null;}}else if(x.raw)txt().appendChild(x.raw.cloneNode(true));else if(x.c==='\n')txt().appendChild(el('lineBreak'));else if(x.c==='\t')txt().appendChild(el('tab'));else{const l=txt().lastChild;if(l&&l.nodeType===3)l.nodeValue+=x.c;else t.appendChild(d.createTextNode(x.c));}});
 if(!runs.length){open(base);txt();}const at=p.firstChild;runs.forEach(r=>p.insertBefore(r,at));
}
function retext(p,text){
 const {list,base}=tokens(p),chars=list.filter(x=>x.c),old=textOf(chars);if(old===text)return;const s=F.restyle(chars,text,base);let a=0,b=0;while(a<old.length&&a<text.length&&old[a]===text[a])a++;while(b<old.length-a&&b<text.length-a&&old[old.length-1-b]===text[text.length-1-b])b++;
 const out=[],late=[];let n=0,done=false;const mid=()=>{if(done)return;done=true;for(let i=a;i<text.length-b;i++)out.push({c:text[i],s:s[i]});};
 list.forEach(x=>{if(!x.c){if(n>=a&&n<old.length-b&&n>0)late.push(x);else{if(n>=old.length-b&&n>=a&&n>0)mid();out.push(x);}return;}if(n<a)out.push(x);else if(n>=old.length-b){mid();out.push(...late.splice(0));out.push(x);}n++;});
 mid();out.push(...late);setTokens(p,out,base);
}
/* 줄 안에 든 표와 글상자. 표 안의 것은 그 표가 맡는다 */
function inner(p){const out=[];(function go(n){[...n.children].forEach(x=>{if(is(x,'tbl'))out.push({k:'tbl',n:x});else if(is(x,'subList')){const h=x.parentElement;out.push({k:'box',n:x,name:BOX[h.localName]||'글상자'});}else if(is(x,'pic')||is(x,'equation')||is(x,'ole')||is(x,'container')||is(x,'rect')||is(x,'ellipse')||is(x,'line')){if(!x.getElementsByTagNameNS(HP,'subList').length)out.push({k:'obj'});else go(x);}else if(!is(x,'t'))go(x);});})(p);return out;}
async function open(file){
 await root.TeskForm.ensureZip();const {zip,paths}=await root.TeskHwpx.openPackage(file),auto=new Set(),head=root.TeskHwpx.parse(await zip.file('Contents/header.xml').async('string'));
 [...head.getElementsByTagNameNS('*','paraPr')].forEach(x=>{const h=[...x.children].find(c=>c.localName==='heading');if(h&&!/^NONE$/i.test(h.getAttribute('type')||'NONE'))auto.add(x.getAttribute('id'));});
 const src=new Map(),secs=[],tree=[];let np=0,nt=0,nc=0,nb=0,size=0;
 const para=p=>{const id='p'+np++,kids=[];let objs=0;src.set(id,p);inner(p).forEach(x=>{
   if(x.k==='obj'){objs++;return;}
   if(x.k==='box'){const b={t:'box',id:'b'+nb++,name:x.name,blocks:kidsOf(x.n,'p').map(para)};b.src=b.id;src.set(b.id,x.n);if(b.blocks.length)kids.push(b);return;}
   const k={t:'tbl',id:'t'+nt++,rows:Number(x.n.getAttribute('rowCnt'))||kidsOf(x.n,'tr').length,cols:Number(x.n.getAttribute('colCnt'))||1,cells:[]};k.src=k.id;src.set(k.id,x.n);
   kidsOf(x.n,'tr').forEach(tr=>kidsOf(tr,'tc').forEach(tc=>{const a=kidsOf(tc,'cellAddr')[0],s=kidsOf(tc,'cellSpan')[0],l=kidsOf(tc,'subList')[0],cid='c'+nc++;if(!l)return;src.set(cid,tc);k.cells.push({id:cid,src:cid,r:Number(a?.getAttribute('rowAddr'))||0,c:Number(a?.getAttribute('colAddr'))||0,rs:Number(s?.getAttribute('rowSpan'))||1,cs:Number(s?.getAttribute('colSpan'))||1,blocks:kidsOf(l,'p').map(para)});}));kids.push(k);});
  return {t:'p',id,src:id,text:textOf(tokens(p).list),auto:auto.has(p.getAttribute('paraPrIDRef')),objs,fix:[...p.children].some(r=>is(r,'run')&&kidsOf(r,'secPr').length),kids};};
 for(const [i,path] of paths.entries()){const xml=await zip.file(path).async('string');size+=xml.length;if(size>80*1024*1024)throw new Error('본문이 너무 커서 처리할 수 없어요. 양식을 나눠 주세요.');const doc=root.TeskHwpx.parse(xml);secs.push({path,doc,decl:(xml.match(/^\uFEFF?\s*(<\?xml[^>]*\?>)/)||['',''])[1]});kidsOf(doc.documentElement,'p').forEach(p=>{const w=para(p);w.sec=i;tree.push(w);});}
 if(!tree.length)throw new Error('글이 없는 한글 파일이에요.');return {kind:'hwpx',tree,src,secs,zip};
}
async function build(m,tree){
 // 원본 나무는 다시 쓰므로 복사본에서 고친다. 복사본의 자리는 원본과 같은 차례다
 const all=d=>[...d.getElementsByTagNameNS(HP,'*')],twin=new Map(),docs=m.secs.map(s=>{const d=s.doc.cloneNode(true),a=all(s.doc),b=all(d);a.forEach((n,i)=>twin.set(n,b[i]));return d;}),fresh=new Map([...m.src].map(([k,n])=>[k,twin.get(n)])),orig=new Map([...m.src].map(([k,n])=>[k,n]));
 const plain=(w,d)=>{const p=d.importNode(orig.get(w.src),true),{list,base}=tokens(p);setTokens(p,list.filter(x=>x.c),base);[...p.children].filter(x=>!is(x,'run')).forEach(x=>x.remove());p.setAttribute('pageBreak','0');p.setAttribute('columnBreak','0');retext(p,w.text);return p;};
 const one=(w,d)=>{if(w.plain)return plain(w,d);const p=fresh.get(w.src);(w.kids||[]).forEach(k=>{const n=fresh.get(k.src);k.t==='tbl'?table(n,k,d):fill(n,k.blocks,d);});retext(p,w.text);return p;};
 const fill=(host,blocks,d)=>{const old=kidsOf(host,'p'),mark=d.createComment('');host.insertBefore(mark,old[0]||null);old.forEach(x=>x.remove());blocks.forEach(w=>host.insertBefore(one(w,d),mark));mark.remove();};
 const table=(n,k,d)=>{const trs=kidsOf(n,'tr'),same=Number(n.getAttribute('rowCnt'))===k.rows,shell=trs[0].cloneNode(false),mark=d.createComment(''),used=new Set();n.insertBefore(mark,trs[0]);trs.forEach(x=>x.remove());
  for(let r=0;r<k.rows;r++){const tr=shell.cloneNode(false);k.cells.filter(c=>c.r===r).sort((a,b)=>a.c-b.c).forEach(c=>{const first=!used.has(c.src);used.add(c.src);const made=c.blocks.every(b=>b.plain),tc=first&&!made?fresh.get(c.src):d.importNode(orig.get(c.src),true),a=kidsOf(tc,'cellAddr')[0],s=kidsOf(tc,'cellSpan')[0];a?.setAttribute('rowAddr',String(r));if(!same)s?.setAttribute('rowSpan',String(c.rs));fill(kidsOf(tc,'subList')[0],c.blocks,d);tr.appendChild(tc);});n.insertBefore(tr,mark);}
  mark.remove();if(!same){n.setAttribute('rowCnt',String(k.rows));const z=kidsOf(n,'sz')[0],h=c=>Number(kidsOf(orig.get(c.src),'cellSz')[0]?.getAttribute('height'))||0;if(z&&k.cells.every(c=>c.rs===1))z.setAttribute('height',String(Array.from({length:k.rows},(_,r)=>Math.max(0,...k.cells.filter(c=>c.r===r).map(h))).reduce((a,b)=>a+b,0)));}};
 docs.forEach((d,i)=>fill(d.documentElement,tree.filter(p=>secOf(p)===i),d));
 function secOf(p){return p.sec??m.secs.findIndex(s=>s.doc.contains(m.src.get(p.src)));}
 const zip=new JSZip();zip.file('mimetype','application/hwp+zip',{compression:'STORE'});for(const [n,e] of Object.entries(m.zip.files)){if(n==='mimetype')continue;if(e.dir)zip.folder(n);else zip.file(n,await e.async('uint8array'),{binary:true,compression:'DEFLATE'});}
 docs.forEach((d,i)=>{let xml=new XMLSerializer().serializeToString(d);if(!/^<\?xml/.test(xml))xml=(m.secs[i].decl||'<?xml version="1.0" encoding="UTF-8"?>')+xml;root.TeskHwpx.parse(xml);zip.file(m.secs[i].path,xml);});zip.file('Preview/PrvText.txt',F.text(tree).slice(0,2000));
 return zip.generateAsync({type:'blob',mimeType:'application/hwp+zip',compression:'DEFLATE'});
}
root.HwpxForm={open,build};
})(window);
