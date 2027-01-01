/* 업무 문서 보관함의 파일 쪽: 컴퓨터의 업무 폴더 살펴보기, 글 읽기, 글과 작은 원본을 서버에 올리기.
   원본 파일은 읽기만 하고 옮기거나 고치거나 지우지 않습니다.
   이 기기: IndexedDB 'tesk-work' (글 내용, 폴더 연결, 아직 못 올린 것) / 서버: users/{선생님}/workText·workFile
   원본은 650KB 씩 나눠 workFile/{문서} , {문서}~1, {문서}~2 … 에 둔다(한 자리에 1MB 까지만 들어간다). HWPX 는 큰 사진을 줄여 보관한다(hwpx-slim.js).
   흐름도(tesk-flow.js)로 넣은 문서는 keep 이 아니라 keepHere 로 둔다: 이 기기에만 있고 서버로 보내지 않는다. */
(function(root){
'use strict';
const DOCS=/\.(hwpx?|hwtx|pdf|docx?|xlsx?|cell|pptx?|show|txt)$/i,MAX_READ=30*1024*1024,PIECE=650*1024,MAX_KEEP=8*1024*1024,MAX_TEXT=200000,MAX_HERE=10*1024*1024;
const localDay=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
function openDb(){return new Promise((ok,no)=>{const r=indexedDB.open('tesk-work',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});}
const b64=b=>{let s='';for(let i=0;i<b.length;i+=32768)s+=String.fromCharCode(...b.subarray(i,i+32768));return btoa(s);};
const bytes=t=>{const b=atob(t),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u;};
async function zipText(file,pick){await TeskForm.ensureZip();const z=await JSZip.loadAsync(await file.arrayBuffer()),out=[];
 for(const n of Object.keys(z.files).filter(n=>pick.test(n)).sort())out.push((await z.file(n).async('string')).replace(/<\/(w:p|a:p|si|row)>/g,'\n').replace(/<[^>]+>/g,' ').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&amp;/g,'&'));
 return out.join('\n');}
/* 엑셀과 워드의 표 (sheet-read.js). 표를 못 읽어도 글은 쓴다 */
async function sheetTables(file,kind){
 try{const z=await JSZip.loadAsync(await file.arrayBuffer()),get=async n=>z.file(n)?z.file(n).async('string'):'';return kind==='xlsx'?await SheetRead.xlsx(Object.keys(z.files),get):SheetRead.docx(await get('word/document.xml'));}
 catch(e){console.warn('표를 읽지 못했어요',e);return [];}
}
/* 파일 안에 적힌 마지막으로 저장한 날. 폴더를 통째로 옮기면 파일의 날짜는 모두 옮긴 날이 되므로 이것을 먼저 믿는다. 모르면 '' */
async function savedOn(file){
 const n=file.name.toLowerCase(),day=t=>{const d=new Date(t);return d.getFullYear()>=2000&&d<=Date.now()+864e5?localDay(d):'';};
 try{
  if(file.size>MAX_READ)return '';
  if(/\.(hwp|xls|doc|ppt)$/.test(n)){const d=HwpRead.saved(await file.arrayBuffer());return d?day(d):'';}
  if(/\.(hwpx|hwtx|docx|xlsx|pptx)$/.test(n)){await TeskForm.ensureZip();const z=await JSZip.loadAsync(await file.arrayBuffer()),f=z.file(/\.hw[pt]x$/.test(n)?'Contents/content.hpf':'docProps/core.xml'),x=f?await f.async('string'):'',m=x.match(/name="ModifiedDate"[^>]*>\s*(\d{4}-[\dT:.\-+Z]+)/)||x.match(/<dcterms:modified[^>]*>\s*(\d{4}-[\dT:.\-+Z]+)/);return m?day(m[1]):'';}
  if(n.endsWith('.pdf')){const t=new TextDecoder('latin1').decode(await file.arrayBuffer()),m=[...t.matchAll(/\/(?:ModDate|CreationDate)\s*\(D:(\d{4})(\d\d)(\d\d)/g)].map(x=>x.slice(1,4).join('-')).filter(d=>day(d)).sort().pop();return m||'';}
 }catch(e){console.warn('저장한 날을 읽지 못했어요',e);}
 return '';
}
/* 글과 표를 읽는다. 못 읽는 종류면 빈 글. lines: PDF 를 한 줄씩 나눠 읽는다(흐름도의 근거 문장) */
async function read(file,{lines=false}={}){
 const n=file.name.toLowerCase();if(file.size>MAX_READ)return {text:'',why:'파일이 커서 이름만 넣어요'};
 if(n.endsWith('.hwp')){const r=await HwpRead.read(await file.arrayBuffer());return {text:r.text,tables:r.tables};}
 if(/\.hw[pt]x$/.test(n)){await TeskForm.ensureZip();const r=await TeskHwpx.readText(file);return {text:r.text,tables:await TeskHwpx.readTables(file)};}
 if(n.endsWith('.pdf'))return {text:lines?await TeskForm.pdfText(file):await _extractPdfText(file)};
 if(n.endsWith('.txt'))return {text:await file.text()};
 if(n.endsWith('.docx'))return {text:await zipText(file,/^word\/document\.xml$/),tables:await sheetTables(file,'docx')};
 if(n.endsWith('.xlsx'))return {text:await zipText(file,/^xl\/sharedStrings\.xml$/),tables:await sheetTables(file,'xlsx')};
 if(n.endsWith('.pptx'))return {text:await zipText(file,/^ppt\/slides\/slide\d+\.xml$/)};
 return {text:'',why:'이 종류는 이름만 넣어요'};
}
function create({uid,fs,db,onChange=()=>{}}){
 let conn=null,running=null,state='idle';
 const box=async(mode,fn)=>{const d=await(conn||=openDb()),tx=d.transaction('kv',mode),s=tx.objectStore('kv'),r=fn(s);return new Promise((ok,no)=>{tx.oncomplete=()=>ok(r&&r.result);tx.onerror=tx.onabort=()=>no(tx.error);});};
 const K=(k,id='')=>uid+'|'+k+'|'+id,get=(k,id)=>box('readonly',s=>s.get(K(k,id))),set=(k,id,v)=>box('readwrite',s=>s.put(v,K(k,id))),del=(k,id)=>box('readwrite',s=>s.delete(K(k,id)));
 const ids=async k=>{const p=K(k);return (await box('readonly',s=>s.getAllKeys(IDBKeyRange.bound(p,p+'\uffff')))).map(x=>x.slice(p.length));};
 const at=(col,id)=>{const f=fs();return f.doc(db(),'users',uid,col,id);};
 const denied=e=>/permission|insufficient/i.test(String(e&&(e.code||e.message)||e));
 /* 폴더: 한 번 고르면 기억한다. 브라우저가 다시 물어볼 수 있다 */
 async function pickFolder(){const h=await root.showDirectoryPicker({id:'tesk-work',mode:'read'});await set('folder','',h);return h;}
 const folder=()=>get('folder','').catch(()=>null);
 async function allow(h){if(!h.queryPermission)return true;if(await h.queryPermission({mode:'read'})==='granted')return true;return await h.requestPermission({mode:'read'})==='granted';}
 async function scan(h,max=3000,re=DOCS){
  const out=[];let more=false;
  async function walk(dir,path,depth){for await(const [name,e] of dir.entries()){
   if(out.length>=max){more=true;return;}if(/^(\.|~\$)/.test(name)&&e.kind==='directory')continue;
   if(e.kind==='directory'){if(depth<6)await walk(e,path+name+'/',depth+1);continue;}
   if(!re.test(name)||name.startsWith('~$'))continue;
   const f=await e.getFile();out.push({name,path:path+name,size:f.size,modified:localDay(f.lastModified),mt:f.lastModified,file:f});}}
  await walk(h,h.name+'/',0);return {list:out,more};
 }
 const fromInput=(files,re=DOCS)=>[...files].filter(f=>re.test(f.name)&&!f.name.startsWith('~$')).map(f=>({name:f.name,path:f.webkitRelativePath||f.name,size:f.size,modified:localDay(f.lastModified),mt:f.lastModified,file:f}));
 /* 글을 이 기기에 두고, 서버에 올릴 것을 줄 세운다 */
 async function keep(id,{name,text,file,raw=false}){
  const t=String(text||'').slice(0,MAX_TEXT);await set('text',id,t);let f=file||null,slim=0;
  if(f&&!raw&&/\.hwpx$/i.test(name)&&f.size<=MAX_READ&&root.HwpxSlim){try{await TeskForm.ensureZip();const r=await HwpxSlim.slim(f,JSZip);if(r){f=new File([r.blob],name,{lastModified:file.lastModified});slim=r.photos;}}catch(e){console.warn('사진을 줄이지 못해 원본을 보관해요',e);}}
  if(f&&f.size>MAX_KEEP)f=null;
  await set('up',id,{name,t,file:f,slim});upload();return {kept:f?f.size:0,slim};   // kept: 서버에 두는 크기(0 = 너무 커서 글만), slim: 줄인 사진 수
 }
 /* 이 기기에만 두기: 서버에 올리는 줄('up')에 세우지 않는다 */
 async function keepHere(id,{meta,text,file}){await set('here',id,meta);await set('hereText',id,String(text||'').slice(0,MAX_TEXT));if(file&&file.size<=MAX_HERE)await set('hereFile',id,file);}
 const metaHere=(id,meta)=>set('here',id,meta);   // 이름표만 고친다(글과 원본은 그대로)
 async function listHere(){const m=new Map();for(const id of await ids('here'))m.set(id,await get('here',id));return m;}
 /* 자주 여는 파일(우리 학교 양식)을 이 기기에도 한 벌 둔다. 문서 목록에는 나오지 않는다 */
 const holdFile=(id,file)=>set('hereFile',id,file);
 const textHere=async id=>(await get('hereText',id))??'',fileHere=async id=>(await get('hereFile',id))||null;
 async function removeHere(id){for(const k of ['here','hereText','hereFile'])await del(k,id);}
 const text=async id=>{const t=await get('text',id);return t===undefined?null:t;};
 async function fetchText(id){const f=fs();if(!f)return null;const s=await f.getDoc(at('workText',id));if(!s.exists())return null;const t=String(s.data().t||'');await set('text',id,t);return t;}
 /* 다른 기기에서 넣은 문서의 글을 한 번씩만 받아 온다 */
 async function sync(all,every=()=>{}){const have=new Set(await ids('text'));let n=0;for(const id of all){if(have.has(id))continue;try{if(await fetchText(id)!==null)n++;}catch(e){if(denied(e))return n;break;}every(n);}return n;}
 async function texts(){const m=new Map();for(const id of await ids('text'))m.set(id,await get('text',id));return m;}
 /* 뒤 조각부터 올리고 첫 조각을 마지막에 올린다. 첫 조각이 있으면 모두 있는 것이다. v 가 다르면 다른 때 올린 조각이 섞인 것 */
 async function putFile(f,id,u){
  const b=new Uint8Array(await u.file.arrayBuffer()),n=Math.max(1,Math.ceil(b.length/PIECE)),v=n>1?Date.now().toString(36):'',part=i=>b64(b.subarray(i*PIECE,(i+1)*PIECE)),old=await f.getDoc(at('workFile',id)),was=old.exists()&&old.data().n||1;
  for(let i=1;i<n;i++)await f.setDoc(at('workFile',id+'~'+i),{b:part(i),v});
  await f.setDoc(at('workFile',id),{b:part(0),name:u.name,size:b.length,...(n>1?{n,v}:{}),...(u.slim?{slim:u.slim}:{})});
  for(let i=n;i<was;i++)await f.deleteDoc(at('workFile',id+'~'+i));
 }
 async function getFile(f,id,name){
  const s=await f.getDoc(at('workFile',id));if(!s.exists())return null;const d=s.data(),out=[bytes(d.b)];
  for(let i=1;i<(d.n||1);i++){const p=await f.getDoc(at('workFile',id+'~'+i));if(!p.exists()||p.data().v!==d.v)return null;out.push(bytes(p.data().b));}
  const file=new File(out,name);if(d.size&&file.size!==d.size)return null;file.slim=d.slim||0;return file;
 }
 async function uploadNow(){
  const f=fs(),list=await ids('up');if(!list.length){state='idle';onChange();return true;}if(!f){state='waiting';onChange();return false;}
  state='saving';onChange();
  for(const id of list){const u=await get('up',id);if(!u)continue;
   try{await f.setDoc(at('workText',id),{t:u.t,name:u.name,at:new Date().toISOString()});
    if(u.file)await putFile(f,id,u);
    // 올리는 사이 새로 고친 파일이 들어왔으면 그것도 올려야 하므로 지우지 않는다
    const now=await get('up',id);if(now&&now.t===u.t&&now.file?.size===u.file?.size&&now.file?.lastModified===u.file?.lastModified)await del('up',id);
   }catch(e){state=denied(e)?'denied':'waiting';onChange();return false;}}
  state='idle';onChange();return true;
 }
 function upload(){if(!running)running=uploadNow().catch(e=>{state='waiting';console.warn('업무 문서 올리기 실패',e);return false;}).finally(()=>{running=null;});return running;}
 const status=async()=>({state,pending:(await ids('up')).length});
 /* 원본: 업무 폴더의 진짜 원본 → 아직 못 올린 것 → 서버에 둔 파일. 사진을 줄인 파일이면 slim 에 장수가 적힌다 */
 async function original(id,entry){
  const wait=await get('up',id);if(wait?.file&&!wait.slim)return wait.file;
  const h=await folder();
  if(h&&entry.path&&entry.path.startsWith(h.name+'/')&&await allow(h)){try{const p=entry.path.split('/').slice(1),n=p.pop();let d=h;for(const x of p)d=await d.getDirectoryHandle(x);return await(await d.getFileHandle(n)).getFile();}catch(_e){}}
  if(wait?.file){const w=new File([wait.file],entry.name);w.slim=wait.slim||0;return w;}
  const f=fs();return f?getFile(f,id,entry.name):null;
 }
 async function remove(id){await del('text',id);await del('up',id);const f=fs();if(!f)return;const s=await f.getDoc(at('workFile',id)).catch(()=>null),n=s?.exists()&&s.data().n||1;for(let i=1;i<n;i++)await f.deleteDoc(at('workFile',id+'~'+i));for(const c of ['workText','workFile'])await f.deleteDoc(at(c,id));}
 return {pickFolder,folder,allow,scan,fromInput,keep,text,fetchText,sync,texts,upload,status,original,remove,keepHere,metaHere,listHere,textHere,fileHere,holdFile,removeHere};
}
root.WorkFiles={create,read,savedOn,DOCS,canPick:()=>typeof root.showDirectoryPicker==='function'};
})(window);
