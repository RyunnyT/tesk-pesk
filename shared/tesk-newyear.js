/* 새 학년 넘기기: 올해 반은 그대로 두고 새 명단으로 새 반을 만들어 옮겨 간다. 지난 반은 설정에서 다시 열어 본다.
   순서: 백업 → 새 반 자리와 학급코드 → 새 반 자료(한꺼번에) → 선생님 계정의 반 목록 → 이 컴퓨터를 새 반으로.
   중간에 끊기면 지금 반에 그대로 머문다. 지난 반 자료는 읽기만 한다(「넘긴 때」 표시 하나만 남긴다).
   반 목록은 선생님만 읽는 자리(users/{선생님}/work/classes)에 둔다. 학생이 읽는 자리에 다른 반의 번호를 적지 않는다. */
(function(root){
'use strict';
const N=root.NewYearCore,h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today=()=>new Date().toLocaleDateString('sv-SE'),stamp=()=>new Date().toISOString(),doc=(...p)=>root._fsDoc(root._db,...p),uid=()=>root._auth?.currentUser?.uid||'',LS=k=>localStorage.getItem(k)||'';
let box=null,back=null,form=null,view='form',old=null,ev=null,why='',busy='',made=null,mine=null,past=false,find=null;
const online=()=>root._fbReady&&root._db&&uid()?'':'서버에 연결된 뒤 다시 눌러 주세요.';
/* 인터넷이 끊겨 이 컴퓨터에 남은 옛 값을 주면 쓰지 않는다 */
async function get(...p){const s=await root._fsGetDoc(doc(...p));if(s.metadata?.fromCache)throw Error('인터넷 연결을 확인해 주세요.');return s.exists()?s.data():null;}
const readRoom=async(room,keys)=>{const v=await Promise.all(keys.map(k=>get('classrooms',room,'data',k)));return Object.fromEntries(keys.map((k,i)=>[k,v[i]?.value]).filter(([,x])=>x!==undefined&&x!==null));};
const here=()=>({room:TESK_ROOM,name:settings.className||'우리 반',year:Number(settings.schoolYear)||RecordCheck.schoolYear(),code:settings.classCode||'',classId:LS('tesk-school-classid'),schoolCode:LS('tesk-school-code'),schoolName:LS('tesk-school-name'),kids:students.length});
/* 아직 서버에 올리지 못한 것이 있으면 넘기지 않는다: 이 컴퓨터를 새 반으로 바꾸면 사라진다 */
async function unsaved(){
 const bad=Object.keys(_saveFailures).filter(k=>!_saveFailures[k].local);if(bad.length)return '서버에 저장되지 않은 자료가 있어요. 화면 위의 「다시 시도」를 먼저 눌러 주세요.';
 const s=root.TeskEvals?.store();if(s?.status().pending){await s.flush();if(s.status().pending)return '과정평가에 아직 올리지 못한 체크가 있어요. 인터넷을 확인하고 잠시 뒤 다시 눌러 주세요.';}return '';
}
const fresh=()=>({year:N.yearFor(today()),name:'',names:'',school:null,picks:N.PICKS.map(p=>p[0]),backup:true});
/* ── 화면 ── */
const FORM=()=>{
 const c=old&&N.counts(old,ev.items,ev.bank),r=N.roster(form.names);
 return `<p class="ny-lead"><b>${h(settings.className||'지금 반')}</b>의 기록은 하나도 지우지 않아요. 새 반을 빈 반으로 따로 만들고, 지난 반은 설정에서 언제든 다시 열어 볼 수 있어요.</p>
 <div class="ny-two"><label>학년도<input type="number" data-ny="year" value="${form.year}" min="2024" max="2099" inputmode="numeric"></label><label>새 반 이름<input data-ny="name" value="${h(form.name)}" maxlength="30" placeholder="예: 5학년 1반"></label></div>
 <div class="ny-school"><span>학교: <b>${h(form.school?.SCHUL_NM||LS('tesk-school-name')||'정하지 않음')}</b></span>${find?'':'<button type="button" class="ev-link" data-ny-find>학교가 바뀌었어요</button>'}</div>
 ${find?`<div class="ny-find"><input data-ny="q" value="${h(find.q)}" placeholder="학교 이름" aria-label="학교 이름"><button type="button" class="btn btn-secondary" data-ny-search>찾기</button>${find.rows?`<ul>${find.rows.map((s,i)=>`<li><button type="button" data-ny-pick="${i}"><b>${h(s.SCHUL_NM)}</b> <small>${h(s.ORG_RDNMA||s.LCTN_SC_NM||'')}</small></button></li>`).join('')||'<li>찾는 학교가 없어요.</li>'}</ul>`:''}</div>`:''}
 <label>새 명단<textarea data-ny="names" rows="7" placeholder="한 줄에 한 명씩 적거나 엑셀에서 붙여 넣으세요.&#10;1 김하늘&#10;2 이다온">${h(form.names)}</textarea></label><p class="qk-hint" id="ny-names">${rosterText(r)}</p>
 <fieldset><legend>지금 반에서 가져올 것</legend>${c?N.PICKS.map(([k,l])=>`<label class="ny-pick ${c[k]?'':'none'}"><input type="checkbox" data-ny-on="${k}" ${c[k]&&form.picks.includes(k)?'checked':''} ${c[k]?'':'disabled'}><span><b>${l}</b><small>${c[k]?h(c.say[k]):'없음'}</small></span></label>`).join(''):`<p class="qk-hint">${why?h(why)+' <button type="button" class="ev-link" data-ny-again>다시 읽기</button>':'가져올 수 있는 것을 확인하는 중…'}</p>`}</fieldset>
 <p class="qk-hint">학생 기록, 글, 상담, 포인트, 시험, 자리는 지난 반에 남고 새 반으로 옮기지 않아요. 1년 업무 흐름도와 업무 기록은 선생님 계정에 있어서 그대로 이어져요.</p>
 <label class="ny-pick"><input type="checkbox" data-ny-on="backup" ${form.backup?'checked':''}><span><b>지금 반을 백업 파일로도 내려받기</b><small>파일 하나로 이 컴퓨터에 저장해요</small></span></label>
 <footer><button type="button" class="btn btn-secondary" data-ny-x>닫기</button><button class="btn btn-primary" ${c?'':'disabled'}>다음</button></footer>`;
};
const rosterText=r=>r.twice.length?`<b class="bad">번호 ${r.twice.join(', ')}번이 두 번 나와요.</b>`:r.bad.length?`<b class="bad">읽지 못한 줄: ${h(r.bad.slice(0,3).join(' / '))}</b>`:r.kids.length?`${r.kids.length}명: ${r.kids.slice(0,4).map(k=>k.num+' '+h(k.name)).join(', ')}${r.kids.length>4?' …':''}`:'아직 명단이 없으면 비워 두고 「학생 관리」에서 나중에 넣어도 돼요.';
const picked=()=>{const c=N.counts(old,ev.items,ev.bank);return N.PICKS.filter(([k])=>form.picks.includes(k)&&c[k]);};
const CHECK=()=>{const r=N.roster(form.names);
 return `<p class="ny-lead">이렇게 시작할까요?</p><dl class="ny-sum"><dt>새 반</dt><dd><b>${form.year}학년도 ${h(form.name)}</b>${form.school?' · '+h(form.school.SCHUL_NM):''}</dd><dt>학생</dt><dd>${r.kids.length?`${r.kids.length}명 (${h(r.kids[0].name)}${r.kids.length>1?' ~ '+h(r.kids[r.kids.length-1].name):''})`:'나중에 넣기'}</dd><dt>가져올 것</dt><dd>${picked().map(p=>p[1]).join(', ')||'없음'}</dd><dt>지금 반</dt><dd>${h(settings.className||'지금 반')}, 학생 ${students.length}명. 그대로 보관해요.</dd></dl>
 <p class="qk-hint">새 학급코드가 생겨요. 지금 반 학생은 예전 코드로 계속 들어올 수 있어요.</p>${why?`<p class="ny-bad" role="alert">${h(why)}</p>`:''}<footer><button type="button" class="btn btn-secondary" data-ny-back ${busy?'disabled':''}>고치기</button><button type="button" class="btn btn-primary" data-ny-go ${busy?'disabled':''}>${busy?h(busy):'새 반 시작하기'}</button></footer>`;};
const DONE=()=>{const n=students.length,a=students.filter(s=>accounts[s.num]).length;
 return `<p class="ny-lead"><b>${h(N.label(here()))}</b>을 시작했어요.</p><dl class="ny-sum"><dt>학급코드</dt><dd><b class="ny-code">${h(settings.classCode)}</b></dd><dt>학생</dt><dd>${n?n+'명':'아직 없음'}</dd><dt>학생 계정</dt><dd>${n?a===n?'모두 만들었어요':`${a}/${n}명`:'명단을 넣은 뒤 만들어요'}</dd></dl>
 <p class="qk-hint">지난 반은 「설정 · 연동」의 「새 학년」에서 다시 열어 볼 수 있어요.</p><footer>${!n?'<button type="button" class="btn btn-primary" data-ny-people>명단 넣으러 가기</button>':a<n?'<button type="button" class="btn btn-primary" data-ny-acc>학생 계정 만들기</button>':'<button type="button" class="btn btn-primary" data-ny-cards>계정 카드 인쇄</button>'}<button type="button" class="btn btn-secondary" data-ny-x>닫기</button></footer>`;};
function draw(focus){
 if(!box)return;const s=box.querySelector('.ny'),top=s.scrollTop,a=document.activeElement,keep=s.contains(a)&&(a.dataset.ny?`[data-ny="${a.dataset.ny}"]`:a.dataset.nyOn?`[data-ny-on="${a.dataset.nyOn}"]`:'');
 s.innerHTML=`<header><h3 id="ny-title">${view==='done'?'새 반을 시작했어요':'새 학년 시작'}</h3><button type="button" class="ev-nav" data-ny-x aria-label="닫기" ${busy?'disabled':''}>✕</button></header><form>${view==='form'?FORM():view==='check'?CHECK():DONE()}</form>`;
 s.scrollTop=focus?0:top;const f=focus||keep;if(f)s.querySelector(f)?.focus({preventScroll:true});if(!s.contains(document.activeElement))s.focus({preventScroll:true});
}
function show(v){
 view=v;if(box)return draw();back=document.activeElement;box=document.createElement('div');box.innerHTML='<div class="ev-dim" data-ny-x></div><div class="ev-sheet ny" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="ny-title"></div>';document.body.append(box);
 box.addEventListener('click',click);box.addEventListener('submit',e=>{e.preventDefault();if(view==='form')next();});
 box.addEventListener('input',e=>{const k=e.target.dataset.ny;if(k==='q')find.q=e.target.value;else if(k){form[k]=k==='year'?Number(e.target.value):e.target.value;if(k==='names')box.querySelector('#ny-names').innerHTML=rosterText(N.roster(form.names));}});
 box.addEventListener('change',e=>{const k=e.target.dataset.nyOn;if(k==='backup')form.backup=e.target.checked;else if(k)form.picks=e.target.checked?[...form.picks,k]:form.picks.filter(x=>x!==k);});
 box.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}else if(e.key==='Enter'&&e.target.dataset?.ny==='q'){e.preventDefault();search();}
  else if(e.key==='Tab'){const l=[...box.querySelectorAll('button:not(:disabled),input:not(:disabled),textarea')].filter(x=>x.offsetParent),a=l[0],z=l[l.length-1];if(e.shiftKey&&(document.activeElement===a||document.activeElement===box.querySelector('.ny'))){e.preventDefault();z.focus();}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus();}}});
 draw(v==='form'?'[data-ny=name]':'.btn-primary');
}
function close(){if(!box||busy)return;box.remove();box=null;find=null;back?.isConnected&&back.focus?.();back=null;}
async function open(){
 const no=online();if(no)return showToast(no);if(past)return showToast('지난 반을 보고 있어요. 지금 반으로 돌아간 뒤 눌러 주세요.');if(root._notMyClassroom)return showToast('이 학급의 선생님만 할 수 있어요.');
 form=form||fresh();why='';show('form');load0();
}
async function load0(){
 old=null;ev=null;why='';draw();
 try{const st=root.TeskEvals?.store(),[o,ok]=await Promise.all([readRoom(TESK_ROOM,N.READ),st?st.pull():true]);if(!ok)throw Error('과정평가 항목을 읽지 못했어요.');
  const l=(st?.list('items')||[]).map(d=>[d.year,Object.values(d.entries||{}).filter(i=>i&&!i.del&&i.levels)]).filter(x=>x[1].length).sort((a,b)=>b[0]-a[0])[0];
  ev={items:l?.[1]||[],bank:Object.values(st?.get('bank')?.entries||{}).filter(b=>b&&!b.del)};old=o;
 }catch(e){console.warn(e);why='지금 반 자료를 읽지 못했어요. '+(e.message||'');}draw();
}
function next(){
 const r=N.roster(form.names),stop=(m,f)=>{showToast(m);box.querySelector(`[data-ny=${f}]`)?.focus();};form.name=form.name.trim();
 if(!(form.year>=2024&&form.year<=2099))return stop('학년도를 확인해 주세요.','year');if(!form.name)return stop('새 반 이름을 적어 주세요.','name');if(r.twice.length)return stop('번호가 겹치는 학생이 있어요.','names');if(r.bad.length)return stop('읽지 못한 줄이 있어요.','names');
 why='';view='check';draw('[data-ny-go]');
}
async function search(){
 const q=find.q.trim();if(!q)return;try{const d=await (await fetch('https://open.neis.go.kr/hub/schoolInfo?KEY='+NEIS_KEY+'&Type=json&pSize=10&SCHUL_NM='+encodeURIComponent(q))).json();find.rows=d.schoolInfo?.[1]?.row||[];}catch(e){return showToast('학교를 찾지 못했어요. 인터넷을 확인해 주세요.');}draw();
}
/* ── 새 반 만들기 ── */
const step=t=>{busy=t;draw();};
/* 새 반 자리와 학급코드. 이미 쓰는 코드면 다른 번호로 다시 */
async function place(school){
 for(let i=0;i<8;i++){
  const code=genClassCode(),room=(school.code||uid())+'_'+code,meta=doc('classrooms',room,'info','meta'),cref=doc('classCodes',code),at=stamp(),own={ownerUid:uid(),ownerEmail:root._auth.currentUser.email||'',updatedAt:at};
  const ok=await root._fsRunTxn(root._db,async txn=>{const a=await txn.get(meta),b=await txn.get(cref);if(a.exists()||b.exists())return false;txn.set(meta,{classCode:code,teacherName:settings.teacherName||'',className:form.name,schoolName:school.name,schoolCode:school.code,...own});txn.set(cref,{roomId:room,className:form.name,schoolName:school.name,...own});return true;});
  if(ok)return {room,code};
 }
 throw Error('학급코드를 만들지 못했어요.');
}
const listRef=()=>doc('users',uid(),'work','classes');
const moveTo=(txn,c)=>txn.set(doc('users',uid()),{lastRoomId:c.room,lastClassCode:c.code||'',lastSchoolCode:c.schoolCode||'',lastClassId:c.classId||'',lastRoomUpdatedAt:stamp()},{merge:true});
async function go(){
 if(busy)return;why='';
 try{
  step('확인하는 중…');const no=online()||await unsaved();if(no)throw Error(no);
  if(form.backup){step('백업 파일을 만드는 중…');if(!await exportClassBackup({prefix:'새학년전_백업',quiet:true,activity:'💾 새 학년 전 백업'}))throw Error('백업 파일을 만들지 못했어요. 「고치기」에서 백업을 끄고 할 수도 있어요.');}
  step('새 반을 만드는 중…');const school=form.school?{code:form.school.ATPT_OFCDC_SC_CODE+form.school.SD_SCHUL_CODE,name:form.school.SCHUL_NM}:{code:LS('tesk-school-code'),name:LS('tesk-school-name')},sign=JSON.stringify([school.code,form.name]);
  // 앞서 자리만 만들고 끊겼으면 그 자리를 이어서 쓴다
  if(made?.sign!==sign)made={...await place(school),sign};
  const {room,code}=made,at=stamp(),picks=picked().map(p=>p[0]),docs=N.pack({old,picks,kids:N.roster(form.names).kids,name:form.name,year:form.year,code,room,grade:RecordCheck.gradeFromClassName(form.name)});
  const evals=picks.includes('evals')?N.packEvals({items:ev.items.map(i=>root.EvalCore.normalizeItem({...i,id:'',year:form.year,u:at})),bank:ev.bank,year:form.year,at}):{};
  step('새 반에 자료를 넣는 중…');
  await root._fsRunTxn(root._db,async txn=>{const w=Object.entries(docs).map(([k,v])=>[doc('classrooms',room,'data',k),v]);for(const [r] of w)if(root.EconGuard?.isRevRef(r))await txn.get(r);w.forEach(([r,v])=>txn.set(r,{value:v,updatedAt:at}));Object.entries(evals).forEach(([k,v])=>txn.set(doc('classrooms',room,'evals',k),v));});
  // 여기까지 되면 새 반은 온전하다. 반 목록과 「마지막에 쓴 반」을 한꺼번에 바꾼다
  const was=here();if(!settings.schoolYear&&was.year>=form.year)was.year=form.year-1;const now={room,name:form.name,year:form.year,code,classId:code,schoolCode:school.code,schoolName:school.name,kids:docs['tesk-students'].length,start:at};
  await root._fsRunTxn(root._db,async txn=>{const s=await txn.get(listRef()),d=s.exists()?s.data():{},e={...(d.entries||{})},k=N.keyOf(was.room);e[k]={...e[k],...was,start:e[k]?.start||'',u:at};e[N.keyOf(room)]={...now,u:at};txn.set(listRef(),{kind:'classes',year:0,meta:{},metaU:'',entries:e,updatedAt:at});moveTo(txn,now);});
  try{await root._fsSetDoc(doc('classrooms',was.room,'info','meta'),{closedAt:at},{merge:true});}catch(e){console.warn('지난 반 표시를 남기지 못했어요',e);}
  sessionStorage.setItem('tesk-newyear-done',room);land(now,docs);
 }catch(e){console.warn(e);busy='';why=(e.message||'')+' 지금 반은 그대로예요.';draw();}
}
/* 이 컴퓨터를 다른 반으로: 반마다 다른 자료를 비우고 새로 읽은 것으로 채운 뒤 화면을 다시 연다 */
function land(c,docs,old){
 setPast(c.room,old?Number(c.year)||0:0); N.CLASS_KEYS.forEach(k=>localStorage.removeItem(k));Object.entries(docs).forEach(([k,v])=>{if(N.CLASS_KEYS.includes(k))try{localStorage.setItem(k,JSON.stringify(v));}catch(e){console.warn(k,e);}});
 const set=(k,v)=>v?localStorage.setItem(k,v):localStorage.removeItem(k);set('tesk-school-code',c.schoolCode);set('tesk-school-name',c.schoolName);set('tesk-school-classid',c.classId);set('tesk-room-id',c.room);set('tesk-last-active-room-id',c.room);
 ['tesk-initial-synced','tesk-room-sync-reloaded'].forEach(k=>sessionStorage.removeItem(k));box?.remove();box=null;busy='';root.TeskNewYear.reload();
}
/* ── 지난 반 ── */
async function classes(){if(!mine){const d=await get('users',uid(),'work','classes');mine=N.classes(d);}return mine;}
async function goTo(room,b){
 if(busy)return;const no=online();if(no)return showToast(no);busy='옮기는 중…';if(b)b.disabled=true;
 try{
  const bad=await unsaved();if(bad)throw Error(bad);const c=(await classes()).find(x=>x.room===room);if(!c)throw Error('반을 찾지 못했어요.');
  const docs=await readRoom(room,SYNC_KEYS);if(!docs['tesk-settings'])throw Error('이 반은 서버에 자료가 없어요. 지운 반이에요.');
  await root._fsRunTxn(root._db,async txn=>moveTo(txn,{...c,code:docs['tesk-settings'].classCode||c.code}));land(c,docs,c!==mine[0]);
 }catch(e){console.warn(e);busy='';if(b)b.disabled=false;showToast((e.message||'')+' 지금 보던 반은 그대로예요.');}
}
/* 넘긴 반을 열면 위에 띠를 띄운다 (meta.closedAt 은 앱을 열 때 이미 읽는다) */
async function closed(){
 try{const l=await classes();if(!l.length||l[0].room===TESK_ROOM)return setPast();past=true;const me=l.find(c=>c.room===TESK_ROOM);if(me)setPast(me.room,Number(me.year)||0);let b=document.getElementById('ny-band');if(!b){b=document.createElement('div');b.id='ny-band';b.className='ny-band';b.setAttribute('role','status');document.getElementById('main-content')?.prepend(b);b.style.top=(document.querySelector('.topbar')?.offsetHeight||0)+6+'px';}
  b.innerHTML=`<span><b>지난 반을 보고 있어요.</b> ${h(N.label(here()))}. 여기서 고치면 지난 반 기록이 바뀌어요.</span><button type="button" class="btn btn-primary" data-ny-to="${h(l[0].room)}">지금 반(${h(l[0].name)})으로 돌아가기</button>`;card();
 }catch(e){console.warn('반 목록을 읽지 못했어요',e);}
}
function card(){
 const el=document.getElementById('ny-card');if(!el)return;const l=(mine||[]).filter(c=>c.room!==TESK_ROOM);
 el.innerHTML=`<div class="card-header"><div class="card-title">새 학년</div>${past?'':'<button type="button" class="btn btn-primary" data-ny-open>새 학년 시작</button>'}</div><p class="ny-card-p">${past?'지난 반을 보고 있어요.':'새 명단으로 새 반을 만들어요. 올해 기록은 그대로 보관하고, 평가 항목과 글쓰기 주제, 체크 항목은 가져와요.'}</p>
 <details ${el.querySelector('details')?.open?'open':''}><summary>다른 학년도 반 보기</summary>${mine===null?'<p class="qk-hint">불러오는 중…</p>':l.length?`<ul>${l.map(c=>`<li><span><b>${h(N.label(c))}</b> <small>${c.kids?c.kids+'명':''}${c===mine[0]?' · 지금 쓰는 반':''}</small></span><button type="button" class="btn btn-secondary" data-ny-to="${h(c.room)}">열어 보기</button></li>`).join('')}</ul>`:'<p class="qk-hint">아직 없어요. 새 학년을 시작하면 지금 반이 여기에 남아요.</p>'}</details>`;
}
/* 2월에는 첫 화면에서도 알린다 */
function homeRow(){const d=today(),y=N.yearFor(d);return d.slice(5,7)==='02'&&!past&&(Number(settings.schoolYear)||0)<y?[{page:'workspace',icon:'settings',title:'새 학년 반 만들기',desc:'3월에 쓸 반을 미리 만들 수 있어요. 올해 기록은 그대로 남아요.',count:null}]:[];}
async function forget(room){try{await root._fsRunTxn(root._db,async txn=>{const s=await txn.get(listRef());if(!s.exists())return;const d=s.data(),k=N.keyOf(room);if(d.entries?.[k])txn.set(listRef(),{...d,entries:{...d.entries,[k]:{...d.entries[k],del:true,u:stamp()}},updatedAt:stamp()});});}catch(e){console.warn(e);}}
async function click(e){
 const b=e.target.closest('button,[data-ny-x]');if(!b||b.disabled)return;const d=b.dataset;
 if('nyX' in d)return close();if('nyFind' in d){find={q:'',rows:null};return draw('[data-ny=q]');}if('nySearch' in d)return search();if(d.nyPick){form.school=find.rows[Number(d.nyPick)];find=null;return draw();}
 if('nyAgain' in d)return load0();if('nyBack' in d){view='form';why='';return draw('[data-ny=name]');}if('nyGo' in d)return go();
 if('nyAcc' in d){b.disabled=true;await bulkCreateAccounts();return draw('.btn-primary');}if('nyCards' in d){close();return printAccountCards();}if('nyPeople' in d){close();return goPage('students');}
}
function start(){
 card();document.addEventListener('click',e=>{const b=e.target.closest?.('[data-ny-open],[data-ny-to]');if(!b||b.disabled)return;if('nyOpen' in b.dataset)open();else goTo(b.dataset.nyTo,b);});
 document.addEventListener('toggle',e=>{if(e.target.open&&e.target.parentElement?.id==='ny-card'&&mine===null&&!online())classes().catch(()=>{mine=null;showToast('반 목록을 읽지 못했어요.');}).then(()=>card());},true);
 // 같은 브라우저의 다른 창에서 반을 바꿨으면 이 창은 더 쓰지 않는다. 지난 반 자료가 새 반에 섞이지 않게
 addEventListener('storage',e=>{if(e.key!=='tesk-room-id'||!e.newValue||e.newValue===TESK_ROOM||document.getElementById('ny-moved'))return;const x=document.createElement('div');x.id='ny-moved';x.className='ny-moved';x.innerHTML='<div role="alertdialog" aria-label="다른 창에서 반을 바꿨어요"><b>다른 창에서 반을 바꿨어요.</b><p>이 창도 새로 열어 주세요.</p><button type="button" class="btn btn-primary">새로 열기</button></div>';x.querySelector('button').onclick=()=>root.TeskNewYear.reload();document.body.append(x);x.querySelector('button').focus();});
 if(sessionStorage.getItem('tesk-newyear-done')===TESK_ROOM){sessionStorage.removeItem('tesk-newyear-done');setTimeout(()=>show('done'),1500);}
}
/* 다시 열어 본 지난 반의 학년도. 생활기록부와 과정평가가 그 해 기록을 「올해」로 본다 */
const PAST='tesk-past-year',setPast=(room,year)=>year?localStorage.setItem(PAST,JSON.stringify({room,year})):localStorage.removeItem(PAST);
function pastYear(){try{const p=JSON.parse(localStorage.getItem(PAST)||'null');return p&&p.room===TESK_ROOM?Number(p.year)||0:0;}catch(e){return 0;}}
RecordCheck.classYear=()=>{try{return {from:Number(settings.schoolYear)||0,only:pastYear()};}catch(e){return {};}};   // 앱이 다 열리기 전에는 날짜로만
root.TeskNewYear={open,close,closed,card,homeRow,forget,reload:()=>location.reload()};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})(window);
