// 과정평가 저장 (shared/eval-store.js) — 가짜 서버로 두 기기, 끊긴 인터넷, 규칙 거부를 흉내 낸다
const test=require('node:test'),assert=require('node:assert/strict');
const S=require('../shared/eval-store.js');
const storage=(m=new Map())=>({map:m,getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]??null,get length(){return m.size;}});
function server(){
  const docs=new Map(),s={docs,mode:'ok',hook:null};
  const guard=()=>{if(s.mode==='off')throw new Error('unavailable');if(s.mode==='denied')throw Object.assign(new Error('Missing or insufficient permissions.'),{code:'permission-denied'});};
  s.fs={doc:(db,...p)=>({path:p.join('/'),id:p.at(-1)}),collection:(db,...p)=>({path:p.join('/')}),
    getDocs:async c=>{guard();return {metadata:{fromCache:false},docs:[...docs].filter(([k])=>k.startsWith(c.path+'/')).map(([k,v])=>({id:k.split('/').at(-1),data:()=>structuredClone(v)}))};},
    runTxn:async(db,fn)=>{guard();const w=[];const out=await fn({get:async r=>({exists:()=>docs.has(r.path),data:()=>structuredClone(docs.get(r.path))}),set:(r,v)=>w.push([r.path,structuredClone(v)])});if(s.hook)s.hook();w.forEach(([k,v])=>docs.set(k,v));return out;}};
  return s;
}
let tick=0;const now=()=>new Date(1.8e12+(tick++)*1000).toISOString();
const make=(srv,st)=>S.create({fs:srv&&srv.fs,db:{},room:'r1',storage:st||storage(),timer:()=>0,clear:()=>{},now});
const P='classrooms/r1/evals/';
test('기기에 먼저 저장하고 서버에 올린다. 새로 열어도 남아 있다',async()=>{
  const srv=server(),st=storage(),a=make(srv,st);
  a.put('round-1',{kind:'round',year:2026,meta:{itemId:'i',date:'2026-05-01'},entries:{1:{l:'h',p:[]}}});
  assert.equal(a.status().pending,1);assert.equal(srv.docs.size,0);
  assert.equal(make(null,st).get('round-1').entries[1].l,'h','서버에 올리기 전에 껐다 켜도 남는다');
  assert.equal(await a.flush(),true);assert.equal(a.status().state,'idle');assert.equal(a.status().pending,0);
  assert.equal(srv.docs.get(P+'round-1').entries[1].l,'h');
});
test('두 기기가 같은 회차를 함께 체크해도 서로 지우지 않는다',async()=>{
  const srv=server(),a=make(srv),b=make(srv);
  a.put('round-1',{kind:'round',year:2026,meta:{date:'d'},entries:{1:{l:'h',p:[]},2:{l:'m',p:[]}}});await a.flush();await b.pull();
  a.put('round-1',{entries:{1:{l:'l',p:[]}}});b.put('round-1',{entries:{2:{l:'h',p:[]},3:{l:'m',p:[]}}});
  await b.flush();await a.flush();await b.pull();
  for(const x of [a,b])assert.deepEqual([1,2,3].map(n=>x.get('round-1').entries[n].l),['l','h','m']);
});
test('인터넷이 끊기면 남겨 두었다가 올리고, 올리는 사이 누른 것도 잃지 않는다',async()=>{
  const srv=server(),st=storage(),a=make(srv,st);srv.mode='off';
  a.put('round-1',{kind:'round',year:2026,entries:{1:{l:'h',p:[]}}});
  assert.equal(await a.flush(),false);assert.equal(a.status().state,'waiting');
  const b=make(srv,st);assert.equal(b.status().pending,1);srv.mode='ok';
  srv.hook=()=>{srv.hook=null;b.put('round-1',{entries:{1:{l:'l',p:[]},5:{l:'m',p:[]}}});};
  await b.flush();assert.equal(b.get('round-1').entries[1].l,'l');assert.equal(b.status().pending,1);
  await b.flush();assert.equal(srv.docs.get(P+'round-1').entries[1].l,'l');assert.equal(srv.docs.get(P+'round-1').entries[5].l,'m');
});
test('서버 규칙이 없으면 이 기기에 남기고 그 사실을 알린다. 백업은 기기 것으로 만든다',async()=>{
  const srv=server(),a=make(srv);srv.mode='denied';
  a.put('bank',{kind:'bank',entries:{p:{btn:'가'}}});await a.flush();
  assert.equal(a.status().state,'denied');assert.equal(a.get('bank').entries.p.btn,'가');
  assert.equal((await a.exportAll()).bank.entries.p.btn,'가');
  srv.mode='off';await assert.rejects(a.exportAll(),/읽지 못했어요/);
});
test('한 번도 못 올린 문서는 서버에서 읽어도 사라지지 않고, 다른 기기에서 지운 문서는 따라 지운다',async()=>{
  const srv=server(),a=make(srv);
  a.put('x',{kind:'round',year:2026,entries:{1:{l:'h'}}});await a.pull();assert.ok(a.get('x'));
  await a.flush();srv.docs.delete(P+'x');await a.pull();assert.equal(a.get('x'),null);
});
test('학생 삭제는 서버와 기기에서 그 번호만 뺀다',async()=>{
  const srv=server(),a=make(srv),b=make(srv);
  a.put('round-1',{kind:'round',year:2026,entries:{1:{l:'h'},2:{l:'m'}}});a.put('text-2026-1-수학',{kind:'text',year:2026,entries:{1:{t:'가'}}});a.put('items-2026',{kind:'items',year:2026,entries:{1:{element:'x'}}});await a.flush();
  await b.pull();assert.equal(await b.removeStudent(1),2);
  assert.deepEqual(Object.keys(srv.docs.get(P+'round-1').entries),['2']);assert.equal(srv.docs.get(P+'items-2026').entries[1].element,'x');
  await a.pull();assert.equal(a.get('round-1').entries[1],undefined);
});
test('복원은 백업에 있는 문서만 바꾼다',async()=>{
  const srv=server(),a=make(srv);a.put('a',{kind:'bank',entries:{p:{btn:'옛'}}});await a.flush();const copy=await a.exportAll();
  a.put('a',{entries:{p:{btn:'새'}}});a.put('b',{kind:'bank',entries:{q:{btn:'남음'}}});await a.flush();
  assert.equal(await a.restoreAll(copy),1);assert.equal(srv.docs.get(P+'a').entries.p.btn,'옛');assert.equal(srv.docs.get(P+'b').entries.q.btn,'남음');
});
test('업무 기억: 저장 자리와 이 기기의 열쇠를 바꿔 쓴다',async()=>{
  const srv=server(),st=storage(),a=S.create({fs:srv.fs,db:{},path:['users','t1','work'],prefix:'tesk-work:t1:',label:'업무',storage:st,timer:()=>0,clear:()=>{},now});
  a.put('jobs',{kind:'jobs',entries:{j1:{title:'학예회'}}});await a.flush();assert.ok(srv.docs.has('users/t1/work/jobs'));assert.ok([...st.map.keys()].every(k=>k.startsWith('tesk-work:t1:')));
  assert.equal(make(srv,st).list().length,0,'과정평가 저장과 섞이지 않는다');srv.mode='off';await assert.rejects(a.exportAll(),/업무 기록/);
});
