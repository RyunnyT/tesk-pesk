/* 과정평가 저장: 이 기기에 먼저 저장하고, 바뀐 낱개만 서버 문서에 합쳐 올립니다.
   업무 기억(tesk-work.js)도 같은 방식으로 users/{선생님}/work 에 저장합니다 — path·prefix·label 만 바꿔 부릅니다.
   서버 자리: classrooms/{학급}/evals/{문서} — 교사만 읽고 쓸 수 있는 자리 (firestore.rules)
   문서 모양: {kind, year, meta:{…,u}, metaU, entries:{열쇠:{…,u}}, updatedAt}
     items-2026        평가 항목 모음 (열쇠 = 항목 id)
     round-…           한 회차의 체크 (meta = {id,itemId,date,del}, 열쇠 = 학생 번호)
     text-2026-1-수학   통지표 문장 (열쇠 = 학생 번호)
     bank              자주 쓰는 문장 (열쇠 = 문장 id)
   두 기기에서 함께 고쳐도 낱개마다 늦게 고친 쪽이 남습니다. 인터넷이 끊기면 '아직 못 올린 것'으로 남겨 두었다가 다시 올립니다. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.EvalStore=factory();})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const COL='evals';
const clone=v=>JSON.parse(JSON.stringify(v));
const later=(a,b)=>String(a||'')>=String(b||'');
const blankDoc=(kind,year)=>({kind:kind||'',year:Number(year)||0,meta:{},metaU:'',entries:{}});
/* fs: {doc,collection,getDocs,runTxn,deleteDoc}(없으면 이 기기에만 저장), storage: localStorage 모양 */
function create({fs,db,room,path,prefix,label='과정평가',storage,onChange,delay=1200,now=()=>new Date().toISOString(),timer=setTimeout,clear=clearTimeout}){
 const P=prefix||'tesk-evals:'+room+':',DIRTY=P+'~dirty',AT=path||['classrooms',room,COL];
 const mem=new Map();let dirty={},state='idle',error='',running=null,wait=null,localOk=true,pulled=false,lastSaved='';
 const read=k=>{try{return JSON.parse(storage.getItem(k)||'null');}catch(_e){return null;}};
 const write=(k,v)=>{try{storage.setItem(k,JSON.stringify(v));localOk=true;return true;}catch(_e){localOk=false;return false;}};
 const ready=()=>{const f=typeof fs==='function'?fs():fs;return f&&f.runTxn?f:null;};
 const database=()=>typeof db==='function'?db():db;
 const ref=(f,id)=>f.doc(database(),...AT,id);
 (function loadLocal(){
  const keys=[];for(let i=0;i<storage.length;i++){const k=storage.key(i);if(k&&k.startsWith(P)&&k!==DIRTY)keys.push(k);}
  keys.forEach(k=>{const v=read(k);if(v&&v.entries)mem.set(k.slice(P.length),v);});
  dirty=read(DIRTY)||{};
 })();
 const emit=what=>{try{onChange&&onChange(what||'state',status());}catch(e){console.warn(label+' 화면 갱신 실패',e);}};
 const pending=()=>Object.keys(dirty).length;
 /* state: idle(모두 올림) saving waiting(연결 기다림) denied(서버 규칙이 아직 없음) */
 function status(){return {state:pending()&&state==='idle'?'waiting':state,pending:pending(),error,localOk,pulled,lastSaved};}
 const get=id=>mem.get(id)||null;
 const list=kind=>[...mem.entries()].filter(([,d])=>!kind||d.kind===kind).map(([id,d])=>({id,...d}));
 /* entries 는 고친 낱개만, meta 는 고친 칸만 넘긴다. 낱개의 u 가 없으면 지금 시각 */
 function put(id,{kind,year,meta,entries}){
  const d=clone(mem.get(id)||blankDoc(kind,year)),t=now(),k=dirty[id]||{meta:false,keys:[]};
  if(kind)d.kind=kind;if(year)d.year=Number(year);
  if(meta){d.meta={...d.meta,...meta};d.metaU=t;k.meta=true;}
  Object.entries(entries||{}).forEach(([key,v])=>{d.entries[key]={...v,u:v.u||t};if(!k.keys.includes(key))k.keys.push(key);});
  mem.set(id,d);dirty[id]=k;
  write(P+id,d);write(DIRTY,dirty);
  schedule();emit('data');return d;
 }
 function schedule(ms){if(wait)clear(wait);wait=timer(()=>{wait=null;flush();},ms??delay);}
 function mergeInto(server,mine,k){
  const out=server?{...blankDoc(mine.kind,mine.year),...server,meta:{...(server.meta||{})},entries:{...(server.entries||{})}}:blankDoc(mine.kind,mine.year);
  out.kind=mine.kind;out.year=mine.year;
  if(k.meta&&later(mine.metaU,out.metaU)){out.meta={...out.meta,...mine.meta};out.metaU=mine.metaU;}
  k.keys.forEach(key=>{const v=mine.entries[key];if(v&&later(v.u,out.entries[key]?.u))out.entries[key]=v;});
  return out;
 }
 /* 서버 것을 바탕으로, 아직 못 올린 낱개만 이 기기 것을 얹는다 */
 function adopt(id,server){
  const mine=mem.get(id),k=dirty[id];
  const next=mine&&k?mergeInto(server,mine,k):{...blankDoc(server.kind,server.year),...server};
  delete next.updatedAt;mem.set(id,next);write(P+id,next);
 }
 const isDenied=e=>/permission|insufficient/i.test(String(e&&(e.code||e.message)||e));
 async function flushNow(){
  const f=ready();if(!pending()){state='idle';error='';emit();return true;}
  if(!f){state='waiting';emit();schedule(15000);return false;}
  state='saving';emit();
  for(const id of Object.keys(dirty)){
   const k=clone(dirty[id]),mine=clone(mem.get(id)||blankDoc()),sent={};k.keys.forEach(key=>{sent[key]=mine.entries[key]?.u;});
   try{
    const merged=await f.runTxn(database(),async txn=>{
     const r=ref(f,id),snap=await txn.get(r),next=mergeInto(snap.exists()?snap.data():null,mine,k);
     txn.set(r,{...clone(next),updatedAt:now()});return next;
    });
    // 올리는 사이 또 고친 것은 남겨 둔다
    const cur=mem.get(id),d=dirty[id];
    if(d&&cur){
     d.keys=d.keys.filter(key=>!(key in sent)||cur.entries[key]?.u!==sent[key]);
     if(k.meta&&cur.metaU===mine.metaU)d.meta=false;
     if(!d.keys.length&&!d.meta)delete dirty[id];
    }
    adopt(id,merged);write(DIRTY,dirty);
   }catch(e){
    state=isDenied(e)?'denied':'waiting';error=String(e&&e.message||e);emit();
    schedule(state==='waiting'?30000:300000);
    return false;
   }
  }
  state='idle';error='';lastSaved=now();emit('data');
  if(pending())schedule();
  return true;
 }
 // 읽기와 올리기는 한 번에 하나씩 — 엇갈리면 옛 기록이 화면에 돌아올 수 있다
 let chain=Promise.resolve();
 const serial=fn=>{const p=chain.then(fn,fn);chain=p.catch(()=>{});return p;};
 function flush(){if(!running)running=serial(flushNow).finally(()=>{running=null;});return running;}
 const pull=()=>serial(pullNow);
 /* 서버에서 새로 읽기. 서버에서 사라진 문서(다른 기기에서 지움)는 못 올린 것이 없을 때만 이 기기에서도 뺀다 */
 async function pullNow(){
  const f=ready();if(!f)return false;
  try{
   const snap=await f.getDocs(f.collection(database(),...AT)),seen=new Set();
   snap.docs.forEach(x=>{seen.add(x.id);adopt(x.id,x.data());});
   if(!snap.metadata?.fromCache)[...mem.keys()].forEach(id=>{if(!seen.has(id)&&!dirty[id]){mem.delete(id);storage.removeItem(P+id);}});
   if(!snap.metadata?.fromCache)pulled=true;
   if(state==='denied')state='idle';
   emit('data');if(pending())schedule(0);
   return true;
  }catch(e){state=isDenied(e)?'denied':'waiting';error=String(e&&e.message||e);emit();return false;}
 }
 /* 학생 삭제: 회차와 문장에서 그 번호를 완전히 뺀다. 서버에서도 지워야 하므로 연결이 필요하다 */
 async function removeStudent(num){
  const key=String(num),f=ready();
  if(f&&state!=='denied')await pull();
  const ids=list().filter(d=>(d.kind==='round'||d.kind==='text')&&key in d.entries).map(d=>d.id);
  for(const id of ids){
   if(f&&state!=='denied'){
    await f.runTxn(database(),async txn=>{const r=ref(f,id),snap=await txn.get(r);if(!snap.exists())return;const v=clone(snap.data());delete v.entries[key];txn.set(r,{...v,updatedAt:now()});});
   }
   const d=clone(mem.get(id));delete d.entries[key];mem.set(id,d);write(P+id,d);
   if(dirty[id]){dirty[id].keys=dirty[id].keys.filter(k=>k!==key);if(!dirty[id].keys.length&&!dirty[id].meta)delete dirty[id];write(DIRTY,dirty);}
  }
  emit('data');return ids.length;
 }
 /* 백업: 못 올린 것까지 합친 전체. 연결이 안 되면 오류를 낸다(빠진 백업을 만들지 않으려고) */
 async function exportAll(){
  if(ready()){const ok=await pull();if(!ok&&state!=='denied')throw new Error(label+' 기록을 읽지 못했어요: '+error);}
  const out={};mem.forEach((d,id)=>{out[id]=clone(d);});return out;
 }
 /* 복원: 백업에 있는 문서로 바꿔 쓴다. 백업에 없는 문서는 그대로 둔다 */
 async function restoreAll(docs){
  const f=ready();let n=0;
  for(const [id,d] of Object.entries(docs||{})){
   if(!d||!d.entries)continue;
   const v={...blankDoc(d.kind,d.year),...clone(d)};
   if(f)await f.runTxn(database(),async txn=>{txn.set(ref(f,id),{...v,updatedAt:now()});});
   mem.set(id,v);delete dirty[id];write(P+id,v);n++;
  }
  write(DIRTY,dirty);emit('data');return n;
 }
 function clearLocal(){[...mem.keys()].forEach(id=>storage.removeItem(P+id));storage.removeItem(DIRTY);mem.clear();dirty={};}
 return {get,list,put,flush,pull,status,removeStudent,exportAll,restoreAll,clearLocal};
}
return {create,COL};
});
