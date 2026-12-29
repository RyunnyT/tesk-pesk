/* 과정평가 화면: 체크하기 · 평가 항목 · 통지표 문장
   계산 = eval-core.js, 평가계획서 읽기 = eval-plan.js, 저장 = eval-store.js. 여기서는 그리기와 누르기만 맡습니다. */
(function(root){
'use strict';
const E=root.EvalCore,P=root.EvalPlan,R=root.RecordCheck,h=v=>escHtml(String(v??''));
const SUBJECTS=['국어','사회','도덕','수학','과학','실과','체육','음악','미술','영어','창의적 체험활동','학교자율시간','생활 태도'];
/* 평가계획서에 없는 항목(발표, 모둠 활동…)을 만들 때 고를 수 있는 기본 문장 */
const SEEDS=[
 ['또렷하게 발표함','자신의 생각을 또렷한 목소리로 발표함'],['까닭을 들어 말함','알맞은 까닭을 들어 자신의 생각을 말함'],['친구 말을 잘 들음','친구의 발표를 귀 기울여 듣고 알맞게 반응함'],
 ['맡은 일을 끝까지 함','모둠에서 맡은 일을 끝까지 책임감 있게 해냄'],['친구를 도와줌','어려워하는 친구를 도와주며 함께 해결함'],['의견을 조정함','모둠 친구들의 의견을 듣고 알맞게 조정함'],
 ['준비를 잘해 옴','수업에 필요한 준비물을 스스로 챙겨 수업에 참여함'],['질문을 많이 함','궁금한 점을 질문하며 수업에 참여함'],['끝까지 풀어냄','어려운 문제도 포기하지 않고 끝까지 해결함'],
 ['글씨·정리가 깔끔함','배운 내용을 알아보기 쉽게 정리함'],['도와주면 해냄','선생님의 도움을 받아 과제를 차근차근 해냄'],['참여가 늘고 있음','수업에 참여하는 모습이 점차 늘고 있음']];
const PREF='tesk-evals-ui';
const pref=()=>{try{return JSON.parse(localStorage.getItem(PREF)||'{}');}catch(_e){return {};}};
const ui={tab:'check',year:R.schoolYear(),sem:E.semOf(new Date()),subj:'',itemId:'',roundId:'',layout:pref().layout||'num',brush:null,detail:0,undo:[],edit:null,imp:null,max:Number(pref().max)||4,skipLow:!!pref().skipLow,ai:false};
let host=null,store=null,silent=false,lastPull=0,homeWait=0;
const savePref=()=>{try{localStorage.setItem(PREF,JSON.stringify({layout:ui.layout,max:ui.max,skipLow:ui.skipLow}));}catch(_e){}};
const fsApi=()=>root._fbReady&&root._db&&root._fsRunTxn&&root._fsGetDocs?{doc:root._fsDoc,collection:root._fsCollection,getDocs:root._fsGetDocs,runTxn:root._fsRunTxn}:null;
function db(){
 if(!store){store=root.EvalStore.create({fs:fsApi,db:()=>root._db,room:TESK_ROOM,storage:localStorage,onChange:changed});}
 return store;
}
function changed(what){
 drawStatus();
 if(what==='data'&&!silent)refreshStudent();
 if(what==='data'&&document.getElementById('page-home')?.classList.contains('active')){clearTimeout(homeWait);homeWait=setTimeout(()=>root.TeskClass?.renderDay(),300);}
 if(silent||what!=='data'||!host||!document.getElementById('page-evals')?.classList.contains('active'))return;
 // 무언가 적고 있을 때는 다시 그리지 않는다
 if(ui.edit||ui.imp||ui.ai||(host.contains(document.activeElement)&&/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)))return;
 render();
}
function put(id,v){silent=true;try{db().put(id,v);}finally{silent=false;}drawStatus();}
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
const md=d=>{const m=String(d||'').match(/^\d+-(\d+)-(\d+)/);return m?Number(m[1])+'/'+Number(m[2]):'';};
const roster=()=>(typeof students!=='undefined'&&Array.isArray(students)?students:[]).map(s=>({num:Number(s.num),name:String(s.name||'')})).filter(s=>s.num).sort((a,b)=>a.num-b.num);

/* ── 자료 ── */
const itemsDoc=y=>'items-'+y;
const itemsOf=y=>Object.values(db().get(itemsDoc(y))?.entries||{}).filter(i=>i&&!i.del&&i.levels);
const allRounds=()=>db().list('round').filter(d=>!d.meta?.del).map(d=>({docId:d.id,id:d.id,itemId:d.meta.itemId,date:d.meta.date||'',marks:d.entries||{},year:d.year}));
const roundsOf=itemId=>allRounds().filter(r=>r.itemId===itemId).sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
const years=()=>[...new Set([R.schoolYear(),ui.year,...db().list('items').map(d=>d.year)])].filter(Boolean).sort((a,b)=>b-a);
const semItems=()=>itemsOf(ui.year).filter(i=>i.sem===ui.sem).sort(E.byOrder);
const subjectsIn=list=>{const s=[...new Set(list.map(i=>i.subj))];return s.sort((a,b)=>((SUBJECTS.indexOf(a)+99)%99)-((SUBJECTS.indexOf(b)+99)%99));};
const bank=()=>Object.values(db().get('bank')?.entries||{}).filter(b=>b&&!b.del);
const textIdOf=(y,sem,subj)=>'text-'+y+'-'+sem+'-'+String(subj).replace(/[\/.#$\[\]\s]/g,'_'),textId=()=>textIdOf(ui.year,ui.sem,ui.subj);
function pick(){
 const items=semItems(),subs=subjectsIn(items);
 if(!subs.includes(ui.subj)){ui.subj=subs[0]||'';ui.itemId='';}
 const mine=items.filter(i=>i.subj===ui.subj);
 if(!mine.some(i=>i.id===ui.itemId)){ui.itemId=mine[0]?.id||'';ui.roundId='';ui.brush=null;ui.undo=[];}
 return {items,subs,mine,item:mine.find(i=>i.id===ui.itemId)||null};
}
/* 열 회차: 고른 것 → 오늘 것 → 아직 다 못 한 마지막 회차 → 오늘 새로 */
function currentRound(item){
 const list=roundsOf(item.id);
 if(ui.roundId&&ui.roundId!=='new'){const r=list.find(x=>x.id===ui.roundId);if(r)return r;}
 if(ui.roundId!=='new'){
  const last=list[list.length-1];
  if(last&&(last.date===today()||E.tally(item,last,roster()).none>0)){ui.roundId=last.id;return last;}
 }
 ui.roundId='new';return {id:'new',itemId:item.id,date:today(),marks:{}};
}

/* ── 틀 ── */
function mount(el){host=el;render();}
let looked=false;
function open(){
 host=document.getElementById('evals-host');if(!host)return;
 // 새 학년 반을 3월 전에 만들었으면 그 학년도의 1학기부터, 지난 반을 열었으면 그 반의 학년도부터 보인다
 if(!looked){looked=true;const y=R.schoolYear();if(y!==ui.year){if(y>R.schoolYear(new Date()))ui.sem=1;ui.year=y;}}
 render();
 if(Date.now()-lastPull>60000){lastPull=Date.now();db().pull().then(ok=>{if(!ok)lastPull=0;});}
}
function render(){
 if(!host)return;
 const top=host.closest('.content')?.scrollTop,tabs=[['check','✅ 체크하기'],['items','🗂 평가 항목'],['text','📝 통지표 문장']];
 host.innerHTML=`<div class="file-tabs" role="tablist" aria-label="과정평가 메뉴">${tabs.map(([k,l])=>`<button type="button" class="file-tab ${ui.tab===k?'active':''}" role="tab" aria-selected="${ui.tab===k}" data-ev-tab="${k}">${l}</button>`).join('')}</div>
 <div class="ev-top"><label>학년도 <select data-ev-year>${years().map(y=>`<option value="${y}" ${y===ui.year?'selected':''}>${y}</option>`).join('')}</select></label>
  <span class="ev-seg" role="group" aria-label="학기">${[1,2].map(s=>`<button type="button" data-ev-sem="${s}" aria-pressed="${ui.sem===s}">${s}학기</button>`).join('')}</span>
  <span class="ev-status" id="ev-status" role="status"></span></div>
 ${mismatchHtml()}<div id="ev-body">${ui.tab==='items'?itemsHtml():ui.tab==='text'?textHtml():checkHtml()}</div>`;
 bind();drawStatus();
 host.style.setProperty('--ev-topbar',(document.querySelector('.topbar')?.offsetHeight||0)+'px');   // 고르는 칸이 위쪽 막대 뒤로 숨지 않게
 if(top!=null&&host.closest('.content'))host.closest('.content').scrollTop=top;
}
function drawStatus(){
 const el=document.getElementById('ev-status');if(!el||!store)return;
 const s=store.status();
 const [cls,text]=!s.localOk?['bad','이 기기에 저장할 자리가 부족해요. 화면을 닫지 말고 인터넷 연결을 확인해 주세요.']
  :s.state==='denied'?['warn','서버에 평가 기록 자리가 아직 열리지 않아 이 기기에만 저장돼요.']
  :s.state==='saving'?['','저장하는 중…']
  :s.pending?['warn','이 기기에 저장했어요. 연결되면 서버에도 올려요.']
  :s.pulled||s.lastSaved?['ok','서버까지 저장됨']:['',''];
 el.className='ev-status '+cls;el.textContent=text;
}
const empty=(title,desc,btn)=>`<div class="ev-empty"><b>${title}</b><p>${desc}</p>${btn||''}</div>`;

/* 번호는 같은데 이름이 다른 기록: 이름을 고친 것인지 다른 학생인지 선생님이 정한다 */
function mismatches(){
 const names=new Map(roster().map(s=>[String(s.num),s.name])),out=new Map();
 db().list().filter(d=>(d.kind==='round'&&!d.meta?.del||d.kind==='text')&&d.year===ui.year).forEach(d=>Object.entries(d.entries).forEach(([n,m])=>{
  if(!m?.nm||!names.has(n)||names.get(n)===m.nm||(d.kind==='round'?E.isBlank(m):!m.t))return;
  const k=n+'|'+m.nm;out.set(k,(out.get(k)||0)+1);}));
 return [...out].map(([k,count])=>{const [num,old]=k.split('|');return {num,old,now:names.get(num),count};});
}
function mismatchHtml(){return mismatches().map(m=>`<div class="ev-note warn">${h(m.num)}번 기록 ${m.count}개는 <b>${h(m.old)}</b> 이름으로 적혀 있는데 지금 명단은 <b>${h(m.now)}</b>이에요. 다른 학생일 수 있어 빼 두었어요. <button type="button" class="btn btn-sm btn-secondary" data-ev-same="${h(m.num)}|${h(m.old)}">같은 학생이에요</button></div>`).join('');}
function sameStudent(num,old){
 const now=roster().find(s=>String(s.num)===num)?.name;if(!now)return;
 db().list().filter(d=>(d.kind==='round'||d.kind==='text')&&d.year===ui.year&&d.entries[num]?.nm===old).forEach(d=>{const {u,...m}=d.entries[num];put(d.id,{entries:{[num]:{...m,nm:now}}});});
 render();showToast('기록의 이름을 '+now+'(으)로 맞췄어요.');
}

/* ── 체크하기 ── */
function checkHtml(){
 const {subs,mine,item}=pick(),kids=roster();
 if(!kids.length)return empty('학생 명단이 비어 있어요','「학생 관리」에서 학생을 먼저 넣어 주세요.');
 if(!item)return empty(ui.sem+'학기 평가 항목이 없어요','평가계획서를 올리면 항목을 한꺼번에 만들 수 있어요.','<button type="button" class="btn btn-primary" data-ev-goto="items">평가 항목 만들기</button>');
 const round=currentRound(item),list=roundsOf(item.id),t=E.tally(item,round,kids);
 if(!ui.brush||(ui.brush.t==='l'&&ui.brush.k!==E.ABSENT&&!item.levels.some(l=>l.k===ui.brush.k))||(ui.brush.t==='p'&&!item.phrases.some(p=>p.id===ui.brush.k)))ui.brush={t:'l',k:item.levels[0].k};
 const on=(t,k)=>ui.brush.t===t&&ui.brush.k===k,left=kids.filter(s=>!markOf(round,s)?.l).length;
 const lv=ui.brush.t==='l'?item.levels.find(l=>l.k===ui.brush.k):null;
 return `<div class="ev-pick">
  <label>과목<select data-ev-subj>${subs.map(s=>`<option ${s===ui.subj?'selected':''}>${h(s)}</option>`).join('')}</select></label>
  <label class="grow">평가 항목<select data-ev-item>${mine.map(i=>`<option value="${h(i.id)}" ${i.id===item.id?'selected':''}>${h((i.unit?i.unit+' · ':'')+E.itemTitle(i))}</option>`).join('')}</select></label>
  <label>날짜<select data-ev-round>${list.slice().reverse().map(r=>`<option value="${h(r.id)}" ${r.id===round.id?'selected':''}>${h(md(r.date))} 기록</option>`).join('')}<option value="new" ${round.id==='new'?'selected':''}>오늘(${md(today())}) ${list.length?'한 번 더':'시작'}</option></select></label></div>
 ${item.standard?`<p class="ev-std">${h(item.standard)}</p>`:''}
 <div class="ev-brush"><div class="ev-brush-row"><span class="ev-step">1. 고르기</span>
  ${item.levels.map((l,i)=>`<button type="button" class="ev-b ${tone(item,i)}" data-ev-brush="l:${h(l.k)}" aria-pressed="${on('l',l.k)}">${h(l.label)}</button>`).join('')}
  <button type="button" class="ev-b absent" data-ev-brush="l:${E.ABSENT}" aria-pressed="${on('l',E.ABSENT)}">결석</button></div>
  <div class="ev-brush-row phrases">${item.phrases.map(p=>`<button type="button" class="ev-b phrase" data-ev-brush="p:${h(p.id)}" aria-pressed="${on('p',p.id)}" title="${h(p.text)}">${h(p.btn)}</button>`).join('')}
  <button type="button" class="ev-link" data-ev-edit="${h(item.id)}">${item.phrases.length?'문장 버튼 고치기':'+ 구체적인 문장 버튼 만들기'}</button></div>
  <div class="ev-brush-row"><span class="ev-step">2. 학생 누르기</span><span class="ev-count">${t.done}명 체크${t.absent?' · 결석 '+t.absent:''} · <b>미평가 ${t.none}</b></span>
  ${lv&&left?`<button type="button" class="btn btn-sm btn-primary" data-ev-fill="${h(lv.k)}">안 누른 ${left}명 모두 「${h(lv.label)}」</button>`:''}
  <span class="ev-right"><button type="button" class="btn btn-sm btn-secondary" data-ev-undo ${ui.undo.length?'':'disabled'}>↩ 되돌리기</button>
  <span class="ev-seg" role="group" aria-label="배치"><button type="button" data-ev-layout="num" aria-pressed="${ui.layout==='num'}">번호순</button><button type="button" data-ev-layout="seat" aria-pressed="${ui.layout==='seat'}">자리표</button></span></span></div></div>
 ${tilesHtml(item,round,kids)}
 <div class="ev-fill">${left?'':'<span>모두 눌렀어요. 다른 학생만 다시 눌러 바꾸면 돼요.</span>'}
  ${round.id!=='new'?'<button type="button" class="ev-link danger" data-ev-delround>이 날짜 기록 지우기</button>':''}</div>
 ${ui.detail?detailHtml(item,round,kids):''}`;
}
const tone=(item,i)=>i===0?'t-high':i===item.levels.length-1?'t-low':'t-mid';
const markOf=(round,s)=>{const m=round.marks[s.num];return !E.isBlank(m)&&E.sameChild(m,s)?m:null;};
function tile(item,round,s){
 const m=markOf(round,s),i=m?item.levels.findIndex(l=>l.k===m.l):-1,ab=m?.l===E.ABSENT;
 const ph=(m?.p||[]).map(id=>item.phrases.find(p=>p.id===id)?.btn).filter(Boolean);
 return `<div class="ev-tile ${ab?'absent':i>=0?tone(item,i):ph.length?'some':''}"><button type="button" class="ev-hit" data-ev-num="${s.num}" aria-label="${h(s.num+'번 '+s.name+' '+(ab?'결석':i>=0?item.levels[i].label:'미평가')+(ph.length?', '+ph.join(', '):''))}">
  <span class="ev-who"><small>${s.num}</small>${h(s.name)}</span><span class="ev-lv">${ab?'결석':i>=0?h(item.levels[i].label):'·'}</span>${ph.length?`<span class="ev-ph">${ph.map(p=>`<i>${h(p)}</i>`).join('')}</span>`:''}</button>
  <button type="button" class="ev-more" data-ev-detail="${s.num}" aria-label="${h(s.name)} 한 명 자세히">⋯</button></div>`;
}
function tilesHtml(item,round,kids){
 if(ui.layout==='seat'){
  const raw=load('tesk-seats',{})||{},cols=Number(raw.cols)||6,grid=Array.isArray(raw.grid)?raw.grid:[],by=new Map(kids.map(s=>[s.num,s])),seen=new Set();
  const cells=grid.map(n=>{const s=by.get(Number(n));if(!s||seen.has(s.num))return '<div class="ev-gap"></div>';seen.add(s.num);return tile(item,round,s);});
  if(seen.size){const rest=kids.filter(s=>!seen.has(s.num));
   return `<div class="ev-board">칠판</div><div class="ev-seatwrap"><div class="ev-tiles seat" style="--cols:${cols}">${cells.join('')}</div></div>${rest.length?`<p class="ev-std">자리표에 없는 학생</p><div class="ev-tiles">${rest.map(s=>tile(item,round,s)).join('')}</div>`:''}`;}
  return `<div class="ev-note">저장된 자리표가 없어 번호순으로 보여요. 「생활 체크리스트 → 자리배치」에서 만들 수 있어요.</div><div class="ev-tiles">${kids.map(s=>tile(item,round,s)).join('')}</div>`;
 }
 return `<div class="ev-tiles">${kids.map(s=>tile(item,round,s)).join('')}</div>`;
}
function detailHtml(item,round,kids){
 const s=kids.find(x=>x.num===ui.detail);if(!s)return '';
 const m=markOf(round,s)||{l:'',p:[]},past=roundsOf(item.id).filter(r=>r.id!==round.id).map(r=>({r,m:markOf(r,s)})).filter(x=>x.m);
 const idx=kids.indexOf(s),ev=E.itemEvidence(item,[...roundsOf(item.id).filter(r=>r.id!==round.id),round],s);
 return `<div class="ev-dim" data-ev-close></div><section class="ev-sheet" role="dialog" aria-modal="true" aria-label="${h(s.name)} 체크"><header><button type="button" class="ev-nav" data-ev-detail="${kids[idx-1]?.num||''}" ${idx?'':'disabled'} aria-label="앞 학생">‹</button><h3>${s.num}번 ${h(s.name)}</h3><button type="button" class="ev-nav" data-ev-detail="${kids[idx+1]?.num||''}" ${idx<kids.length-1?'':'disabled'} aria-label="다음 학생">›</button><button type="button" class="ev-nav" data-ev-close aria-label="닫기">✕</button></header>
  <div class="ev-brush-row">${item.levels.map((l,i)=>`<button type="button" class="ev-b ${tone(item,i)}" data-ev-one="l:${h(l.k)}" aria-pressed="${m.l===l.k}">${h(l.label)}</button>`).join('')}<button type="button" class="ev-b absent" data-ev-one="l:${E.ABSENT}" aria-pressed="${m.l===E.ABSENT}">결석</button></div>
  <div class="ev-brush-row">${item.phrases.map(p=>`<button type="button" class="ev-b phrase" data-ev-one="p:${h(p.id)}" aria-pressed="${m.p.includes(p.id)}">${h(p.btn)}</button>`).join('')||'<span class="ev-std">문장 버튼이 없어요. 「평가 항목」에서 만들 수 있어요.</span>'}</div>
  ${past.length?`<p class="ev-std">지난 기록: ${past.map(x=>md(x.r.date)+' '+h(x.m.l===E.ABSENT?'결석':item.levels.find(l=>l.k===x.m.l)?.label||'문장만')).join(' · ')}</p>`:''}
  <p class="ev-prev"><small>통지표에는 이렇게 들어가요</small>${ev?h(ev.text):'아직 없어요'}</p></section>`;
}
/* 한 번 누른 것을 저장하고 되돌릴 수 있게 앞 상태를 남긴다 */
function applyMarks(item,round,next){
 const before={},entries={};
 Object.keys(next).forEach(n=>{if(next[n]!==round.marks[n]){before[n]=round.marks[n]||null;const {u,...v}=next[n];entries[n]=v;}});
 if(!Object.keys(entries).length)return 0;
 let id=round.id;
 if(id==='new'){id='round-'+E.uid('');ui.roundId=id;put(id,{kind:'round',year:item.year,meta:{id,itemId:item.id,date:round.date},entries});}
 else put(id,{entries});
 ui.undo.push({id,before});if(ui.undo.length>50)ui.undo.shift();
 return Object.keys(entries).length;
}
function tap(num,what){
 const {item}=pick(),s=roster().find(x=>x.num===num);if(!item||!s)return;
 const round=currentRound(item),base=round.marks[num]&&!E.sameChild(round.marks[num],s)?{...round.marks,[num]:{l:'',p:[]}}:round.marks,[t,k]=[what.slice(0,1),what.slice(2)];
 applyMarks(item,round,t==='l'?E.setLevel(base,num,k,s.name):E.togglePhrase(base,num,k,s.name));render();
}
function fill(level){
 const {item}=pick();if(!item)return;
 const round=currentRound(item),kids=roster();let marks=round.marks;
 kids.forEach(s=>{if(marks[s.num]&&!E.sameChild(marks[s.num],s))marks={...marks,[s.num]:{l:'',p:[]}};});
 const n=applyMarks(item,round,E.fillRest(marks,kids,level).marks);render();
 showToast(n?n+'명을 「'+item.levels.find(l=>l.k===level).label+'」(으)로 채웠어요.':'이미 모두 눌렀어요.');
}
function undo(){
 const u=ui.undo.pop();if(!u)return;
 const entries={};Object.entries(u.before).forEach(([n,m])=>{const {u:_u,...v}=m||{l:'',p:[]};entries[n]=v;});
 put(u.id,{entries});ui.roundId=u.id;render();
}
async function deleteRound(){
 const {item}=pick(),round=item&&currentRound(item);if(!round||round.id==='new')return;
 if(!await openAppConfirmModal({title:'이 날짜 기록 지우기',message:md(round.date)+' 「'+E.itemTitle(item)+'」 체크 기록을 지울까요? 통지표 문장에서도 빠져요.',submitText:'지우기',danger:true}))return;
 put(round.id,{meta:{del:true}});ui.roundId='';ui.undo=[];render();showToast('기록을 지웠어요.');
}

/* ── 평가 항목 ── */
function itemsHtml(){
 if(ui.imp)return importHtml();
 if(ui.edit)return editHtml();
 const items=semItems(),subs=subjectsIn(items),rounds=allRounds(),old=years().filter(y=>y<ui.year&&itemsOf(y).length)[0];
 return `<div class="ev-actions"><label class="btn btn-primary ev-file">평가계획서 올리기<input type="file" accept=".hwp,.hwpx,.pdf,.txt" data-ev-file></label>
  <button type="button" class="btn btn-secondary" data-ev-paste>표 붙여 넣기</button><button type="button" class="btn btn-secondary" data-ev-new>직접 추가</button>
  ${old?`<button type="button" class="btn btn-secondary" data-ev-copy="${old}">${old}학년도 항목 가져오기</button>`:''}</div>
 <p class="ev-std">한글 파일(HWP, HWPX)을 그대로 올리면 표에서 과목, 단원, 성취기준, 평가 요소, 단계별 기준을 찾아요. 발표나 모둠 활동처럼 계획서에 없는 것은 「직접 추가」로 넣어요.</p>
 ${items.length?subs.map(sub=>`<section class="ev-group"><h3>${h(sub)}</h3>${items.filter(i=>i.subj===sub).map(i=>{const n=rounds.filter(r=>r.itemId===i.id).length;
  return `<article class="ev-item"><div><b>${h(E.itemTitle(i))}</b><small>${h([i.unit,i.when,i.method].filter(Boolean).join(' · '))}</small><small>${h(i.levels.map(l=>l.label).join(' / '))} · 문장 버튼 ${i.phrases.length}개 · ${n?'체크 '+n+'번':'아직 체크 안 함'}</small></div>
  <span><button type="button" class="btn btn-sm btn-primary" data-ev-check="${h(i.id)}">체크</button><button type="button" class="btn btn-sm btn-secondary" data-ev-edit="${h(i.id)}">고치기</button><button type="button" class="btn btn-sm btn-secondary" data-ev-del="${h(i.id)}">지우기</button></span></article>`;}).join('')}</section>`).join('')
  :empty(ui.year+'학년도 '+ui.sem+'학기 항목이 아직 없어요','평가계획서를 올리거나 하나씩 직접 추가해 보세요.')}`;
}
const field=(k,l,v,ph,tag)=>`<label class="${tag==='wide'?'wide':''}">${l}${tag==='wide'?`<textarea rows="2" data-f="${k}" placeholder="${h(ph)}">${h(v)}</textarea>`:`<input data-f="${k}" value="${h(v)}" placeholder="${h(ph)}">`}</label>`;
function editHtml(){
 const d=ui.edit,used=new Set(d.phrases.map(p=>p.btn)),picks=[...bank().filter(b=>!b.subj||b.subj===d.subj).map(b=>[b.btn,b.text,b.id]),...SEEDS].filter(p=>!used.has(p[0]));
 return `<form class="ev-edit" data-ev-form><h3>${d.isNew?'평가 항목 추가':'평가 항목 고치기'}</h3>
 <div class="ev-grid"><label>과목<input data-f="subj" list="ev-subjects" value="${h(d.subj)}" placeholder="예: 수학"></label><datalist id="ev-subjects">${SUBJECTS.map(s=>`<option value="${s}">`).join('')}</datalist>
  <label>학기<select data-f="sem"><option value="1" ${d.sem===1?'selected':''}>1학기</option><option value="2" ${d.sem===2?'selected':''}>2학기</option></select></label>
  ${field('unit','단원',d.unit,'예: 5. 분수의 덧셈과 뺄셈')}${field('when','시기',d.when,'예: 5월')}
  ${field('element','평가 요소',d.element,'예: 분모가 다른 분수의 덧셈하기','wide')}${field('standard','성취기준 (없으면 비워 두세요)',d.standard,'','wide')}</div>
 <h4>단계와 문장</h4><p class="ev-std">문장 버튼을 누르지 않은 학생에게는 여기 적은 문장이 들어가요. 비워 두면 평가 요소로 만들어 드려요.</p>
 ${d.levels.map((l,i)=>`<div class="ev-line"><input data-l="${i}" data-k="label" value="${h(l.label)}" aria-label="${i+1}번째 단계 이름"><textarea rows="2" data-l="${i}" data-k="text" aria-label="${i+1}번째 단계 문장">${h(l.text)}</textarea><button type="button" class="ev-x" data-ev-dell="${i}" aria-label="단계 빼기" ${d.levels.length>2?'':'disabled'}>✕</button></div>`).join('')}
 ${d.levels.length<E.MAX_LEVELS?'<button type="button" class="ev-link" data-ev-addl>+ 단계 더하기</button>':''}
 <h4>구체적인 문장 버튼</h4><p class="ev-std">왼쪽은 체크할 때 보일 짧은 말, 오른쪽은 통지표에 들어갈 문장이에요. "~한다"로 적어도 "~함"으로 바꿔 드려요.</p>
 ${d.phrases.map((p,i)=>`<div class="ev-line"><input data-p="${i}" data-k="btn" value="${h(p.btn)}" placeholder="통분을 스스로 함" aria-label="버튼 이름"><textarea rows="2" data-p="${i}" data-k="text" placeholder="분모가 다른 분수를 스스로 통분하여 계산함" aria-label="통지표 문장">${h(p.text)}</textarea><button type="button" class="ev-x" data-ev-star="${i}" title="자주 쓰는 문장으로 저장" aria-label="자주 쓰는 문장으로 저장">☆</button><button type="button" class="ev-x" data-ev-delp="${i}" aria-label="문장 빼기">✕</button></div>`).join('')}
 <button type="button" class="ev-link" data-ev-addp>+ 문장 버튼 더하기</button> <button type="button" class="ev-link" data-ev-aip ${ui.ai?'disabled':''}>${ui.ai?'만드는 중…':'✨ AI로 문장 버튼 만들기'}</button>
 <details ${d.phrases.length?'':'open'}><summary>자주 쓰는 문장에서 고르기</summary><div class="ev-brush-row">${picks.map((p,i)=>`<button type="button" class="ev-b phrase" data-ev-pick="${i}" title="${h(p[1])}">${p[2]?'★ ':''}${h(p[0])}</button>`).join('')}</div></details>
 <div class="ev-foot"><button type="button" class="btn btn-secondary" data-ev-cancel>취소</button><button type="submit" class="btn btn-primary">저장</button></div></form>`;
}
function collect(){
 const d=ui.edit;if(!d||!host)return d;
 host.querySelectorAll('[data-f]').forEach(x=>{d[x.dataset.f]=x.dataset.f==='sem'?Number(x.value):x.value;});
 host.querySelectorAll('[data-l]').forEach(x=>{d.levels[x.dataset.l][x.dataset.k]=x.value;});
 host.querySelectorAll('[data-p]').forEach(x=>{d.phrases[x.dataset.p][x.dataset.k]=x.value;});
 return d;
}
function startEdit(id){
 const i=itemsOf(ui.year).find(x=>x.id===id);
 ui.edit=i?JSON.parse(JSON.stringify(i)):{isNew:true,id:E.uid('i'),year:ui.year,sem:ui.sem,subj:ui.subj||'',unit:'',standard:'',element:'',method:'',when:'',levels:E.DEFAULT_LEVELS.map(l=>({...l,text:''})),phrases:[]};
 ui.back=ui.tab;ui.tab='items';render();
}
const usedCount=(id,f)=>new Set(roundsOf(id).flatMap(r=>Object.entries(r.marks).filter(([,m])=>!E.isBlank(m)&&f(m)).map(([n])=>n))).size;
function saveEdit(){
 const d=collect();
 if(!d.subj.trim())return showToast('과목을 적어 주세요.');
 if(!d.element.trim()&&!d.unit.trim())return showToast('평가 요소를 적어 주세요.');
 d.phrases=d.phrases.filter(p=>p.btn.trim()||p.text.trim()).map(p=>({...p,btn:p.btn.trim()||p.text.trim().slice(0,20),text:p.text.trim()||p.btn}));
 const before=itemsOf(d.year).find(i=>i.id===d.id),{isNew,...rest}=d;
 // 평가 요소를 고쳤는데 단계 문장이 자동으로 만든 그대로면 새로 만든다
 if(before)rest.levels.forEach((l,i)=>{if(l.text===E.defaultText(before.element,i,before.levels.length))l.text='';});
 const seq=d.seq||Math.max(0,...itemsOf(d.year).map(i=>i.seq||0))+1,item=E.normalizeItem({...rest,seq});
 const {u,...v}=item;put(itemsDoc(d.year),{kind:'items',year:d.year,entries:{[item.id]:v}});
 ui.edit=null;ui.sem=item.sem;ui.subj=item.subj;
 if(ui.back==='check'){ui.tab='check';ui.itemId=item.id;}
 ui.back='';render();showToast('평가 항목을 저장했어요.');
}
async function deleteItem(id){
 const i=itemsOf(ui.year).find(x=>x.id===id);if(!i)return;const n=roundsOf(id).length;
 if(!await openAppConfirmModal({title:'평가 항목 지우기',message:'「'+E.itemTitle(i)+'」 항목을 지울까요?'+(n?'\n체크한 기록 '+n+'번도 통지표 문장에서 빠져요.':''),submitText:'지우기',danger:true}))return;
 const {u,...v}=i;put(itemsDoc(ui.year),{entries:{[id]:{...v,del:true}}});render();showToast('항목을 지웠어요.');
}
function addItems(list){
 let seq=Math.max(0,...itemsOf(ui.year).map(i=>i.seq||0));const entries={};
 list.forEach(x=>{const {u,...v}=E.normalizeItem({...x,seq:++seq},{year:ui.year,sem:ui.sem});entries[v.id]=v;});
 if(list.length)put(itemsDoc(ui.year),{kind:'items',year:ui.year,entries});
 return Object.values(entries);
}
async function copyYear(from){
 const list=E.copyItems([...itemsOf(from),...itemsOf(ui.year)],from,ui.year);
 if(!list.length)return showToast('가져올 새 항목이 없어요.');
 if(!await openAppConfirmModal({title:from+'학년도 항목 가져오기',message:'평가 항목 '+list.length+'개와 문장 버튼을 '+ui.year+'학년도로 가져올까요?\n학생 체크 기록은 가져오지 않아요.',submitText:'가져오기'}))return;
 addItems(list);render();showToast('항목 '+list.length+'개를 가져왔어요.');
}
async function suggestPhrases(){
 const d=collect();if(!d.element.trim())return showToast('평가 요소를 먼저 적어 주세요.');
 ui.ai=true;render();
 try{
  const prompt=`초등학교 교사가 수업 중에 학생을 보고 바로 누를 "관찰 버튼"을 만들려고 합니다.\n과목: ${d.subj}\n단원: ${d.unit}\n성취기준: ${d.standard}\n평가 요소: ${d.element}\n\n[지킬 것]\n- 눈으로 보고 판단할 수 있는 구체적인 행동만 씁니다. 성격이나 태도를 뭉뚱그리지 않습니다.\n- 잘하는 모습 4개, 나아지고 있거나 도움이 필요한 모습 3개를 만듭니다.\n- btn 은 14자 안의 짧은 말, text 는 생활통지표에 그대로 넣을 "~함." 문장입니다.\n- 도움이 필요한 모습도 비난하지 않고 하고 있는 노력을 중심으로 씁니다.\n\nJSON 객체 하나만 출력하세요. {"items":[{"btn":"통분을 스스로 함","text":"분모가 다른 분수를 스스로 통분하여 정확하게 계산함."}]}`;
  const raw=await callTeachAIJson(prompt,{},'{"items":[{"btn":"","text":""}]}'),have=new Set(d.phrases.map(p=>p.btn));
  const add=(Array.isArray(raw?.items)?raw.items:[]).filter(x=>x?.btn&&x?.text&&!have.has(x.btn)).slice(0,10);
  if(ui.edit!==d)return;
  collect();d.phrases=[...d.phrases.filter(p=>p.btn||p.text),...add.map(x=>({id:E.uid('p'),btn:String(x.btn).slice(0,40),text:E.toSentence(x.text)}))];
  showToast(add.length?'문장 버튼 '+add.length+'개를 넣었어요. 안 쓸 것은 빼 주세요.':'쓸 만한 문장을 받지 못했어요.');
 }catch(e){showToast('⚠️ '+e.message);}
 finally{ui.ai=false;render();}
}

/* ── 평가계획서 ── */
async function readPlan(file){
 ui.imp={name:file.name,busy:true,items:[],text:''};render();const me=ui.imp;
 try{
  let items=[],text='';const ctx={subj:P.subjectFromTitle(file.name.replace(/_/g,' '))};
  if(/\.hwpx$/i.test(file.name)){
   await TeskForm.ensureZip();const tables=await TeskHwpx.readTables(file);items=P.fromTables(tables,ctx);
   if(!items.length)text=(await TeskHwpx.readText(file)).text;
  }else if(/\.hwp$/i.test(file.name)){
   if(file.size>30*1024*1024)throw new Error('파일은 30MB 이하로 올려 주세요.');
   const r=await HwpRead.read(await file.arrayBuffer());items=P.fromTables(r.tables,ctx);if(!items.length)text=r.text;
  }
  else text=(await TeskForm.read(file)).text;
  if(ui.imp!==me)return;
  setImport(items,text);
 }catch(e){if(ui.imp===me){ui.imp=null;render();}showToast('⚠️ '+e.message);}
}
function setImport(items,text){
 const have=new Set(itemsOf(ui.year).map(E.itemKey)),grades=[...new Set(items.map(x=>x.grade||0))].sort();
 // 여러 학년이 한 파일에 있으면 우리 반 학년만 골라 둔다
 const mine=Number(R.gradeFromClassName(typeof settings!=='undefined'?settings?.className:''))||0,grade=grades.length>1?(grades.includes(mine)?mine:grades.find(Boolean)):0;
 ui.imp={...ui.imp,busy:false,text:text||'',grades:grades.length>1?grades:[],grade,items:items.map(x=>{const n=E.normalizeItem(x,{year:ui.year,sem:ui.sem}),dup=have.has(E.itemKey(n));return {...n,grade:x.grade||0,on:!dup&&(!grade||x.grade===grade),dup};})};
 render();
}
function importHtml(){
 const d=ui.imp,n=d.items.filter(i=>i.on).length;
 if(d.busy)return `<div class="ev-empty" role="status"><b>${h(d.name)}</b><p>읽는 중이에요…</p></div>`;
 if(!d.items.length)return `<div class="ev-empty"><b>표에서 평가 항목을 찾지 못했어요</b><p>${d.text?'글자는 읽었어요. AI로 읽으면 항목으로 나눌 수 있어요.':'항목 이름(평가 요소, 성취기준)이 있는 표가 필요해요.'}</p>${d.text?`<button type="button" class="btn btn-primary" data-ev-aiplan ${ui.ai?'disabled':''}>${ui.ai?'읽는 중…':'✨ AI로 읽기'}</button> `:''}<button type="button" class="btn btn-secondary" data-ev-impx>돌아가기</button></div>`;
 const show=d.items.map((i,x)=>[i,x]).filter(([i])=>!d.grade||i.grade===d.grade),subs=subjectsIn(show.map(([i])=>i));
 return `<div class="ev-edit"><h3>${h(d.name)}에서 ${show.length}개를 찾았어요</h3><p class="ev-std">넣을 것만 골라 주세요. 틀린 곳은 「고치기」를 열어 바꾸면 돼요. 넣은 뒤에도 고칠 수 있어요.</p>
 ${d.grades.length?`<div class="ev-brush-row"><span class="ev-step">학년</span>${d.grades.map(g=>`<button type="button" class="ev-b phrase" data-ev-grade="${g}" aria-pressed="${g===d.grade}">${g?g+'학년':'학년 모름'}</button>`).join('')}</div>`:''}
 ${subs.map(sub=>{const list=show.filter(([i])=>i.subj===sub),all=list.every(([i])=>i.on);return `<section class="ev-group"><h3>${h(sub)} <button type="button" class="ev-link" data-ev-subon="${h(sub)}">${all?'모두 빼기':'모두 고르기'}</button></h3>${list.map(([i,x])=>`<article class="ev-imp ${i.on?'':'off'}" data-x="${x}"><label class="ev-chk"><input type="checkbox" data-i="on" ${i.on?'checked':''} aria-label="${h(E.itemTitle(i))} 넣기"></label><div class="ev-impb"><b>${h(E.itemTitle(i))}</b><small>${i.dup?'<b class="ev-warn">이미 있는 항목이에요</b> · ':''}${h([i.sem+'학기',i.unit,i.when,i.levels.map(l=>l.label).join('/')].filter(Boolean).join(' · '))}</small>
  <details><summary>고치기</summary><div class="ev-grid"><label>과목<input data-i="subj" value="${h(i.subj)}"></label><label>학기<select data-i="sem"><option value="1" ${i.sem===1?'selected':''}>1학기</option><option value="2" ${i.sem===2?'selected':''}>2학기</option></select></label><label>단원<input data-i="unit" value="${h(i.unit)}"></label><label>시기<input data-i="when" value="${h(i.when)}"></label>
  <label class="wide">평가 요소<textarea rows="2" data-i="element">${h(i.element)}</textarea></label></div>${i.levels.map((l,y)=>`<div class="ev-line two"><input data-il="${y}" data-k="label" value="${h(l.label)}" aria-label="단계 이름"><textarea rows="2" data-il="${y}" data-k="text" aria-label="단계 문장">${h(l.text)}</textarea></div>`).join('')}</details></div></article>`).join('')}</section>`;}).join('')}
 <div class="ev-foot"><button type="button" class="btn btn-secondary" data-ev-impx>취소</button><button type="button" class="btn btn-primary" data-ev-impok>고른 ${n}개 넣기</button></div></div>`;
}
function collectImport(){
 host.querySelectorAll('.ev-imp').forEach(a=>{const i=ui.imp.items[a.dataset.x];
  a.querySelectorAll('[data-i]').forEach(x=>{i[x.dataset.i]=x.type==='checkbox'?x.checked:x.dataset.i==='sem'?Number(x.value):x.value;});
  a.querySelectorAll('[data-il]').forEach(x=>{i.levels[x.dataset.il][x.dataset.k]=x.value;});});
}
function finishImport(){
 collectImport();const list=ui.imp.items.filter(i=>i.on).map(({on,dup,grade,...i})=>i);
 if(!list.length)return showToast('넣을 항목을 골라 주세요.');
 const added=addItems(list);ui.imp=null;ui.sem=added.some(i=>i.sem===ui.sem)?ui.sem:added[0].sem;ui.subj='';render();
 const other=added.filter(i=>i.sem!==ui.sem).length;showToast('평가 항목 '+added.length+'개를 넣었어요.'+(other?' ('+(3-ui.sem)+'학기 '+other+'개)':''));
}
async function aiPlan(){
 const d=ui.imp;if(!d?.text)return;if(d.text.length>60000)return showToast('글이 너무 길어요. 과목별로 나눈 파일을 올려 주세요.');
 ui.ai=true;render();
 try{
  const m=aiMasker(null),raw=await callTeachAIJson(P.aiPrompt(m(d.text),{}),{privacy:m},'{"items":[{"subj":"","unit":"","standard":"","element":"","method":"","when":"","levels":[{"label":"","text":""}]}]}');
  const r=P.readAi(raw,d.text);if(ui.imp!==d)return;
  if(!r.items.length)showToast('항목을 찾지 못했어요. 「직접 추가」나 「표 붙여 넣기」를 써 주세요.');
  else if(r.dropped)showToast('계획서에 없는 내용 '+r.dropped+'개는 뺐어요.');
  ui.ai=false;setImport(r.items,d.text);
 }catch(e){showToast('⚠️ '+e.message);}
 finally{ui.ai=false;render();}
}
async function pasteTable(){
 const v=await openAppFormModal({title:'표 붙여 넣기',help:'한글이나 엑셀에서 표를 복사해 붙여 넣어 주세요. 첫 줄에 「평가 요소」 같은 칸 이름이 있어야 해요.',submitText:'읽기',fields:[{name:'t',label:'표',type:'textarea',rows:10,required:true}]});
 if(!v)return;ui.imp={name:'붙여 넣은 표'};setImport(P.fromTables([{title:'',rows:P.gridFromText(v.t)}],{}),v.t);
}

/* ── 통지표 문장 ── */
function rowsNow(){
 const items=semItems().filter(i=>i.subj===ui.subj),rounds=allRounds(),saved=db().get(textId())?.entries||{};
 return roster().map(s=>rowFor(s,items,rounds,saved));
}
/* 한 학생의 한 과목: 체크로 만든 문장(made)과 저장한 문장(text) */
function rowFor(s,items,rounds,saved){
 const made=E.compose(items,rounds,s,{max:ui.max,skipLow:ui.skipLow}),r=saved[s.num],row=r&&E.sameChild(r,s)?r:null;
 return {s,made,row,text:row?.t||'',stale:!!row?.t&&row.sig!==E.signature(made)};
}
function textHtml(){
 const {subs,mine}=pick();
 if(!subs.length)return empty(ui.sem+'학기 평가 항목이 없어요','항목을 만들고 체크하면 여기서 문장이 만들어져요.','<button type="button" class="btn btn-primary" data-ev-goto="items">평가 항목 만들기</button>');
 const rows=rowsNow(),has=rows.filter(r=>r.text),none=rows.filter(r=>!r.made.text),plain=rows.filter(r=>r.made.plainOnly);
 const same=new Map();has.forEach(r=>{const k=r.text.replace(/\s/g,'');same.set(k,(same.get(k)||0)+1);});
 const entries=has.map(r=>({num:r.s.num,text:r.text}));
 return `<div class="ev-pick"><label>과목<select data-ev-subj>${subs.map(s=>`<option ${s===ui.subj?'selected':''}>${h(s)}</option>`).join('')}</select></label>
  <label>한 과목에 넣을 항목 수<select data-ev-max>${[1,2,3,4,5,6,8].map(n=>`<option ${n===ui.max?'selected':''}>${n}</option>`).join('')}</select></label>
  <label class="ev-inline"><input type="checkbox" data-ev-skip ${ui.skipLow?'checked':''}> 가장 낮은 단계만 누른 항목은 빼기</label></div>
 <div class="ev-actions"><button type="button" class="btn btn-primary" data-ev-make>${has.length?'문장 다시 만들기':'반 전체 문장 만들기'}</button>
  <button type="button" class="btn btn-secondary" data-ev-polish ${has.length&&!ui.ai?'':'disabled'}>${ui.ai?h(ui.aiText||'다듬는 중…'):'✨ AI로 다듬기'}</button>
  <button type="button" class="btn btn-secondary" data-ev-copyall ${has.length?'':'disabled'}>모두 복사</button><button type="button" class="btn btn-secondary" data-ev-xlsx>엑셀로 받기</button></div>
 <p class="ev-std">항목 ${mine.length}개 가운데 체크한 내용만 문장에 들어가요. 고친 문장은 다시 만들어도 그대로 둬요.</p>
 ${none.length?`<div class="ev-note">문장으로 만들 기록이 없는 학생 ${none.length}명: ${h(none.map(r=>r.s.name).join(', '))}</div>`:''}
 ${plain.length?`<div class="ev-note">단계만 눌러 친구와 문장이 똑같아지는 학생 ${plain.length}명: ${h(plain.map(r=>r.s.name).join(', '))}. 구체적인 문장 버튼을 하나씩 더 눌러 주면 달라져요. <button type="button" class="ev-link" data-ev-goto="check">체크하러 가기</button></div>`:''}
 <div class="ev-rows">${rows.filter(r=>r.text||r.made.text).map(r=>rowHtml(r,same,entries)).join('')}</div>`;
}
function checksHtml(text,s,sameN,entries){
 const out=R.lint(text,{studentName:s.name}).map(x=>`<span class="ev-bad" title="${h(x.hint)}">${h(x.label)}: ${h(x.match)}</span>`),n=text.length;
 if(n>500)out.push('<span class="ev-bad">500자를 넘었어요</span>');
 if(sameN>1)out.push(`<span class="ev-warn">같은 문장 ${sameN}명</span>`);
 else{const sim=text?R.findSimilar(text,s.num,entries):[];if(sim.length)out.push(`<span class="ev-warn" title="${h(sim[0].otherSentence)}">${h(sim[0].otherNum)}번과 비슷한 문장</span>`);}
 return `<span>${n}자 · ${R.neisBytes(text)}바이트</span>${out.join('')}`;
}
function rowHtml(r,same,entries){
 const src={auto:'자동',edit:'고침',ai:'AI로 다듬음'}[r.row?.src]||'';
 return `<article class="ev-row" data-row="${r.s.num}"><header><b>${r.s.num} ${h(r.s.name)}</b>${r.text?`<small>${src}</small>`:''}${r.stale?'<small class="ev-warn">만든 뒤에 체크나 항목이 바뀌었어요</small>':''}
  <span>${r.text&&(r.stale||r.row.src!=='auto')&&r.made.text?`<button type="button" class="ev-link" data-ev-remake="${r.s.num}">기록으로 다시 만들기</button>`:''}${r.row?.prev?.t?`<button type="button" class="ev-link" data-ev-prev="${r.s.num}">앞 문장으로</button>`:''}${r.text?`<button type="button" class="ev-link" data-ev-copy1="${r.s.num}">복사</button>`:''}</span></header>
  ${r.text?`<textarea rows="3" data-ev-text="${r.s.num}" aria-label="${h(r.s.name)} 통지표 문장">${h(r.text)}</textarea>`:`<p class="ev-prev"><small>만들면 이렇게 들어가요</small>${h(r.made.text)}</p>`}
  <div class="ev-checks">${checksHtml(r.text||r.made.text,r.s,same.get(r.text.replace(/\s/g,''))||0,entries)}</div>
  <details><summary>어느 기록에서 왔는지 보기</summary><ul>${r.made.parts.map(p=>`<li>${p.dates.map(md).join(', ')} · ${h(p.title)}${p.level?' · '+h(p.level):''}${p.phrases.length?' · '+h(p.phrases.join(', ')):''}${p.grew?' · 나아짐':''}</li>`).join('')||'<li>지금은 남은 기록이 없어요.</li>'}${r.made.left?`<li>항목 수를 넘겨 뺀 것 ${r.made.left}개</li>`:''}</ul></details></article>`;
}
const rowOf=(r,t,src,keep)=>({t,src,sig:E.signature(r.made),nm:r.s.name,...(keep&&r.text&&r.text!==t?{prev:{t:r.text,src:r.row?.src||'edit'}}:{})});
const saveRows=entries=>put(textId(),{kind:'text',year:ui.year,meta:{sem:ui.sem,subj:ui.subj},entries});
function makeAll(){
 const entries={};let kept=0,made=0;
 rowsNow().forEach(r=>{if(r.text&&r.row.src!=='auto'){kept++;return;}if(!r.made.text){if(r.text)entries[r.s.num]=rowOf(r,'','auto',true);return;}made++;if(r.text!==r.made.text||r.stale)entries[r.s.num]=rowOf(r,r.made.text,'auto');});
 if(!made&&!kept)return showToast('아직 체크한 기록이 없어요.');
 if(Object.keys(entries).length)saveRows(entries);render();
 showToast(made+'명 문장을 만들었어요.'+(kept?' 고친 '+kept+'명은 그대로 뒀어요.':''));
}
function editText(num,value){
 const r=rowsNow().find(x=>x.s.num===num),t=value.trim();if(!r||t===r.text)return;
 const {u,...old}=r.row||{};saveRows({[num]:{...old,t,src:t===r.made.text?'auto':'edit',sig:r.row?.sig||E.signature(r.made),nm:r.s.name}});
}
async function polish(){
 const m=aiMasker(null),rows=rowsNow().filter(r=>r.text&&r.row.src!=='ai');
 if(!rows.length)return showToast('다듬을 문장이 없어요. 이미 모두 다듬었어요.');
 const key=!!_getApiCreds().key,size=key?10:rows.length,subj=ui.subj,id=textId();let ok=0,bad=[];
 ui.ai=true;ui.aiText='다듬는 중…';render();
 try{
  for(let i=0;i<rows.length;i+=size){
   const part=rows.slice(i,i+size),send=part.map(r=>({num:r.s.num,text:m(r.text)}));ui.aiText=`다듬는 중… ${i}/${rows.length}명`;const b=host.querySelector('[data-ev-polish]');if(b)b.textContent=ui.aiText;
   const raw=await callTeachAIJson(E.polishPrompt(subj,send),{privacy:m},'{"items":[{"student":"학생 01","text":""}]}'),entries={};
   E.readPolish(raw,send).forEach((x,n)=>{if(x.ok){entries[x.num]=rowOf(part[n],m.unmask(x.text),'ai',true);ok++;}else bad.push(part[n].s.name+'('+x.why+')');});
   if(Object.keys(entries).length)put(id,{kind:'text',year:ui.year,entries});
  }
  showToast(ok+'명을 다듬었어요.'+(bad.length?' '+bad.length+'명은 원래 문장을 뒀어요.':''));
 }catch(e){showToast('⚠️ '+(ok?ok+'명까지 다듬고 멈췄어요: ':'')+e.message);}
 finally{ui.ai=false;render();if(bad.length)console.info('원래 문장을 둔 학생:',bad.join(', '));}
}
async function copy(text,msg){
 try{await navigator.clipboard.writeText(text);}catch(_e){const t=document.createElement('textarea');t.value=text;document.body.appendChild(t);t.select();document.execCommand('copy');t.remove();}
 showToast(msg);
}
async function excel(){
 const keep=ui.subj,sheets=[],kids=roster();
 subjectsIn(semItems()).forEach(sub=>{ui.subj=sub;const saved=db().get(textId())?.entries||{};
  const rows=kids.map(s=>{const r=saved[s.num],t=r&&E.sameChild(r,s)?r.t||'':'';return [s.num,s.name,t,t.length,R.neisBytes(t)];});
  if(rows.some(r=>r[2]))sheets.push({name:sub,headers:['번호','이름','통지표 문장','글자 수','바이트'],rows,widths:[6,10,90,8,8]});});
 ui.subj=keep;
 if(!sheets.length)return showToast('먼저 문장을 만들어 주세요.');
 try{const blob=await TeskXlsx.build(sheets),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='통지표문장_'+ui.year+'_'+ui.sem+'학기.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);showToast('과목 '+sheets.length+'개를 엑셀로 받았어요.');}
 catch(e){showToast('⚠️ 엑셀을 만들지 못했어요: '+e.message);}
}

/* ── 누르기 ── */
async function leave(){
 if(!ui.edit&&!ui.imp)return true;
 if(!await openAppConfirmModal({title:'저장하지 않고 나갈까요?',message:'적고 있던 평가 항목은 저장되지 않아요.',submitText:'나가기',danger:true}))return false;
 ui.edit=null;ui.imp=null;return true;
}
const CLICK={
 evTab:async v=>{if(v===ui.tab&&!ui.edit&&!ui.imp)return;if(!await leave())return;ui.tab=v;ui.detail=0;render();},
 evGoto:v=>{ui.tab=v;render();},
 evSem:async v=>{if(!await leave())return;ui.sem=Number(v);ui.roundId='';ui.undo=[];render();},
 evSame:v=>{const i=v.indexOf('|');sameStudent(v.slice(0,i),v.slice(i+1));},
 evBrush:v=>{ui.brush={t:v[0],k:v.slice(2)};render();},
 evNum:v=>tap(Number(v),ui.brush.t+':'+ui.brush.k),
 evDetail:v=>{ui.detail=Number(v);render();host.querySelector('.ev-sheet [data-ev-close]')?.focus();},
 evClose:()=>{const n=ui.detail;ui.detail=0;render();host.querySelector(`[data-ev-num="${n}"]`)?.focus({preventScroll:true});},
 evOne:v=>tap(ui.detail,v),evFill:fill,evUndo:undo,evDelround:deleteRound,
 evLayout:v=>{ui.layout=v;savePref();render();},
 evNew:()=>startEdit(''),evEdit:startEdit,evDel:deleteItem,evCopy:v=>copyYear(Number(v)),evPaste:pasteTable,
 evCheck:v=>{const i=itemsOf(ui.year).find(x=>x.id===v);ui.subj=i.subj;ui.itemId=v;ui.roundId='';ui.undo=[];ui.brush=null;ui.tab='check';render();},
 evCancel:()=>{ui.edit=null;if(ui.back==='check')ui.tab='check';ui.back='';render();},
 evAddl:()=>{const d=collect();d.levels.push({k:E.uid('v'),label:'',text:''});render();},
 evDell:v=>{const d=collect(),l=d.levels[v],n=usedCount(d.id,m=>m.l===l.k);if(n)return showToast('「'+l.label+'」은 '+n+'명에게 눌러 두어서 뺄 수 없어요.');d.levels.splice(v,1);render();},
 evAddp:()=>{const d=collect();d.phrases.push({id:E.uid('p'),btn:'',text:''});render();const x=host.querySelectorAll('[data-p][data-k=btn]');x[x.length-1]?.focus();},
 evDelp:async v=>{const d=collect(),p=d.phrases[v],n=usedCount(d.id,m=>(m.p||[]).includes(p.id));
  if(n&&!await openAppConfirmModal({title:'문장 버튼 빼기',message:'「'+p.btn+'」은 '+n+'명에게 눌러 두었어요. 빼면 그 학생들의 통지표 문장에서도 빠져요.',submitText:'빼기',danger:true}))return;
  d.phrases=d.phrases.filter(x=>x!==p);render();},
 evStar:v=>{const d=collect(),p=d.phrases[v];if(!p.btn.trim()||!p.text.trim())return showToast('버튼 이름과 문장을 먼저 적어 주세요.');
  if(bank().some(b=>b.btn===p.btn.trim()&&b.subj===d.subj))return showToast('이미 저장해 둔 문장이에요.');
  const id=E.uid('b');put('bank',{kind:'bank',entries:{[id]:{id,btn:p.btn.trim(),text:E.toSentence(p.text),subj:d.subj.trim()}}});showToast('자주 쓰는 문장으로 저장했어요. '+(d.subj.trim()||'모든')+' 과목 항목에서 고를 수 있어요.');},
 evPick:v=>{const d=collect(),used=new Set(d.phrases.map(p=>p.btn)),picks=[...bank().filter(b=>!b.subj||b.subj===d.subj).map(b=>[b.btn,b.text]),...SEEDS].filter(p=>!used.has(p[0])),p=picks[v];if(p)d.phrases.push({id:E.uid('p'),btn:p[0],text:E.toSentence(p[1])});render();},
 evGrade:v=>{collectImport();const g=Number(v);ui.imp.grade=g;ui.imp.items.forEach(i=>{i.on=i.grade===g&&!i.dup;});render();},
 evSubon:v=>{collectImport();const list=ui.imp.items.filter(i=>i.subj===v&&(!ui.imp.grade||i.grade===ui.imp.grade)),on=!list.every(i=>i.on);list.forEach(i=>{i.on=on;});render();},
 evAip:suggestPhrases,evAiplan:aiPlan,evImpok:finishImport,evImpx:()=>{ui.imp=null;render();},
 evMake:makeAll,evPolish:polish,evXlsx:excel,
 evCopyall:()=>copy(rowsNow().filter(r=>r.text).map(r=>[r.s.num,r.s.name,r.text.replace(/\s+/g,' ')].join('\t')).join('\n'),'번호, 이름, 문장을 복사했어요. 엑셀에 그대로 붙여 넣을 수 있어요.'),
 evCopy1:v=>copy(rowsNow().find(r=>r.s.num===Number(v)).text,'문장을 복사했어요.'),
 evRemake:v=>{const r=rowsNow().find(x=>x.s.num===Number(v));saveRows({[v]:rowOf(r,r.made.text,'auto',true)});render();},
 evPrev:v=>{const r=rowsNow().find(x=>x.s.num===Number(v)),p=r.row.prev;saveRows({[v]:{...rowOf(r,p.t,p.src,true),sig:r.row.sig}});render();}
};
function bind(){
 host.onclick=ev=>{const b=ev.target.closest('button,[data-ev-close]');if(!b||b.disabled||!host.contains(b))return;
  const k=Object.keys(b.dataset).find(x=>CLICK[x]);if(k){ev.preventDefault();CLICK[k](b.dataset[k]);}};
 host.onkeydown=ev=>{if(ev.key==='Escape'&&ui.detail)CLICK.evClose();};
 host.onsubmit=ev=>{ev.preventDefault();if(ui.edit)saveEdit();};
 host.onchange=async ev=>{const x=ev.target,d=x.dataset;
  if('evYear' in d){if(!await leave())return render();ui.year=Number(x.value);ui.roundId='';ui.undo=[];render();}
  else if('evSubj' in d){ui.subj=x.value;ui.itemId='';ui.roundId='';ui.undo=[];render();}
  else if('evItem' in d){ui.itemId=x.value;ui.roundId='';ui.undo=[];ui.brush=null;render();}
  else if('evRound' in d){ui.roundId=x.value;ui.undo=[];render();}
  else if('evMax' in d){ui.max=Number(x.value);savePref();render();}
  else if('evSkip' in d){ui.skipLow=x.checked;savePref();render();}
  else if('evFile' in d){const f=x.files[0];x.value='';if(f)readPlan(f);}
  else if('evText' in d){editText(Number(d.evText),x.value);const rows=rowsNow(),r=rows.find(y=>y.s.num===Number(d.evText)),el=x.closest('.ev-row').querySelector('.ev-checks');
   el.innerHTML=checksHtml(r.text,r.s,rows.filter(y=>y.text&&y.text.replace(/\s/g,'')===r.text.replace(/\s/g,'')).length,rows.map(y=>({num:y.s.num,text:y.text})));}
  else if(d.i==='on'){collectImport();x.closest('.ev-imp').classList.toggle('off',!x.checked);host.querySelector('[data-ev-impok]').textContent='고른 '+ui.imp.items.filter(i=>i.on).length+'개 넣기';}
 };
}
/* 못 올린 기록이 있으면 과정평가 화면을 열지 않아도 올린다 */
root.addEventListener('online',()=>{if(store?.status().pending)store.flush();});
setTimeout(()=>{try{if(db().status().pending)db().flush();}catch(e){console.warn('과정평가 저장 준비 실패',e);}},8000);
/* ── 「학생 기록」 안의 과목 문장 ── 통지표 문장과 같은 자리(text-…)를 읽고 쓴다. 여기서 고치면 과정평가 화면도 바뀐다 */
const one={el:null,num:0,old:[],sem:0};
function mountStudent(el,num,old){Object.assign(one,{el,num,old:old||[],sem:one.sem||E.semOf(new Date())});drawStudent();pull(600000);}
function refreshStudent(){if(one.el?.offsetParent&&!(document.activeElement?.tagName==='TEXTAREA'&&one.el.contains(document.activeElement)))drawStudent();}
function oneRow(subj){
 const y=R.schoolYear(),s=roster().find(x=>x.num===one.num),saved=db().get(textIdOf(y,one.sem,subj))?.entries||{};
 return s?{...rowFor(s,itemsOf(y).filter(i=>i.sem===one.sem&&i.subj===subj),allRounds(),saved),saved}:null;
}
function saveOne(subj,entry){const y=R.schoolYear();put(textIdOf(y,one.sem,subj),{kind:'text',year:y,meta:{sem:one.sem,subj},entries:{[one.num]:entry}});}
function oneChecks(r){
 const kids=new Map(roster().map(s=>[String(s.num),s])),entries=Object.entries(r.saved).filter(([n,e])=>e?.t&&kids.has(n)&&E.sameChild(e,kids.get(n))&&n!==String(r.s.num)).map(([n,e])=>({num:Number(n),text:e.t}));
 return checksHtml(r.text||r.made.text,r.s,r.text?1+entries.filter(e=>e.text.replace(/\s/g,'')===r.text.replace(/\s/g,'')).length:0,entries);
}
function drawStudent(){
 const {el}=one,s=roster().find(x=>x.num===one.num);if(!el||!s)return;
 const items=itemsOf(R.schoolYear()).filter(i=>i.sem===one.sem).sort(E.byOrder),subs=subjectsIn(items),old=new Map(one.old.map(o=>[o.subj,o])),empty=[],
  oldHtml=o=>`<details class="sr-fold"><summary>예전 생활기록부에 쓴 글</summary><p>${h(o.text)}</p><button type="button" class="ev-link" data-es-oldcopy="${h(o.subj)}">복사</button>${subs.includes(o.subj)?`<button type="button" class="ev-link" data-es-old="${h(o.subj)}">이 글을 과목 문장으로 쓰기</button>`:''}</details>`,
  blocks=subs.map(subj=>{
   const r=oneRow(subj),o=old.get(subj);if(!r.text&&!r.made.text&&!o){empty.push(subj);return '';}
   const src=r.text?{auto:'체크로 만듦',edit:'고침',ai:'AI로 다듬음'}[r.row.src]||'':'';
   return `<div class="sr-field" data-subj="${h(subj)}"><div class="sr-field-head"><label>${h(subj)}</label>${src?`<small>${src}</small>`:''}${r.stale?'<small class="ev-warn">만든 뒤에 체크가 바뀌었어요</small>':''}
    ${r.text&&r.made.text&&(r.stale||r.row.src!=='auto')?`<button type="button" class="ev-link" data-es-make="${h(subj)}">체크로 다시 만들기</button>`:''}${r.row?.prev?.t?`<button type="button" class="ev-link" data-es-prev="${h(subj)}">앞 문장으로</button>`:''}${r.text?`<button type="button" class="ev-link" data-es-copy="${h(subj)}">복사</button>`:''}</div>
    ${r.text?`<textarea rows="3" data-es-text="${h(subj)}" aria-label="${h(subj)} 문장">${h(r.text)}</textarea>`:r.made.text?`<p class="ev-prev"><small>체크한 내용으로 만들면 이렇게 돼요</small>${h(r.made.text)}</p><button type="button" class="btn btn-sm btn-secondary" data-es-make="${h(subj)}">이 문장 쓰기</button>`:'<p class="sr-dim">아직 체크한 기록이 없어요.</p>'}
    ${r.text||r.made.text?`<div class="ev-checks">${oneChecks(r)}</div>`:''}${o?oldHtml(o):''}</div>`;}).join(''),
  rest=one.old.filter(o=>!subs.includes(o.subj));
 el.innerHTML=`<div class="sr-h"><h3>과목 문장</h3><span class="ev-seg" role="group" aria-label="학기">${[1,2].map(n=>`<button type="button" data-es-sem="${n}" aria-pressed="${n===one.sem}">${n}학기</button>`).join('')}</span></div>
 <p class="sr-dim">과정평가에서 체크한 내용으로 만들어요. 여기서 고치면 통지표 문장도 같이 바뀌어요.</p>
 ${subs.length?blocks:`<p class="sr-dim">${one.sem}학기 평가 항목이 아직 없어요.</p>`}
 ${empty.length?`<p class="sr-dim">체크한 기록이 없는 과목: ${h(empty.join(', '))}</p>`:''}
 <button type="button" class="ev-link" data-es-go>${subs.length?'과정평가에서 체크하기':'과정평가 항목 만들기'}</button>
 ${rest.length?`<div class="sr-field"><div class="sr-field-head"><label>예전에 쓴 과목 글</label></div>${rest.map(o=>oldHtml(o).replace('예전 생활기록부에 쓴 글',h(o.subj))).join('')}</div>`:''}`;
 el.onclick=e=>{
  const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if('esSem' in d){one.sem=Number(d.esSem);return drawStudent();}
  if('esGo' in d)return api.go(subs.length?'check':'items',items.find(i=>empty.includes(i.subj))?.id);
  if('esOldcopy' in d)return copy(old.get(d.esOldcopy).text,'글을 복사했어요.');
  const subj=d.esMake||d.esPrev||d.esCopy||d.esOld,r=subj&&oneRow(subj);if(!r)return;
  if(d.esCopy)return copy(r.text,'문장을 복사했어요.');
  if(d.esMake)saveOne(subj,rowOf(r,r.made.text,'auto',true));
  else if(d.esPrev)saveOne(subj,{...rowOf(r,r.row.prev.t,r.row.prev.src,true),sig:r.row.sig});
  else{saveOne(subj,rowOf(r,old.get(subj).text,'edit',true));showToast('과목 문장으로 옮겼어요. 예전 글도 그대로 남아 있어요.');}
  drawStudent();
 };
 el.onchange=e=>{
  const subj=e.target.dataset.esText,r=subj&&oneRow(subj),t=r&&e.target.value.trim();if(!r||t===r.text)return;
  const {u,...was}=r.row||{};saveOne(subj,{...was,t,src:t===r.made.text?'auto':'edit',sig:r.row?.sig||E.signature(r.made),nm:r.s.name});
  if(!t)return drawStudent();
  const box=e.target.closest('.sr-field').querySelector('.ev-checks'),next=oneRow(subj);if(box)box.innerHTML=oneChecks(next);
 };
}
/* 올해 이 학생에게 쓴 과목 문장: [{subj,text}] — 1학기와 2학기를 이어 붙인다 */
function sentences(num){
 const s=roster().find(x=>x.num===Number(num)),by=new Map();if(!s)return [];
 db().list('text').filter(d=>d.year===R.schoolYear()).sort((a,b)=>Number(a.meta?.sem)-Number(b.meta?.sem)).forEach(d=>{const e=d.entries?.[s.num],t=String(e?.t||'').trim();if(t&&E.sameChild(e,s))by.set(d.meta.subj,[by.get(d.meta.subj),t].filter(Boolean).join(' '));});
 return subjectsIn([...by.keys()].map(subj=>({subj}))).map(subj=>({subj,text:by.get(subj)}));
}
/* 첫 화면과 학생 기록이 읽는 창구. texts 의 text 는 저장 이름 t 를 풀어 쓴 것 */
const api={items:()=>db().list('items').flatMap(d=>Object.values(d.entries||{})).filter(i=>i&&!i.del&&i.levels),rounds:allRounds,texts:(y,s)=>db().list('text').filter(d=>d.year===y&&Number(d.meta?.sem)===s).map(d=>({subj:d.meta.subj,entries:Object.fromEntries(Object.entries(d.entries||{}).map(([n,e])=>[n,{...e,text:e?.t||''}]))})),sentences,
 go(tab,itemId){const i=itemId&&api.items().find(x=>x.id===itemId);if(i){ui.year=i.year;ui.sem=i.sem;ui.subj=i.subj;ui.itemId=i.id;ui.roundId='';ui.brush=null;ui.undo=[];}ui.tab=tab;ui.edit=null;ui.imp=null;root.goPage('evals');}};
function pull(ms){if(!fsApi()||Date.now()-lastPull<ms)return;lastPull=Date.now();db().pull().then(ok=>{if(!ok)lastPull=0;});}
root.TeskEvals={api,pull,open,mount,mountStudent,render,store:db,removeStudent:n=>db().removeStudent(n),exportAll:()=>db().exportAll(),restoreAll:d=>db().restoreAll(d),clearLocal:()=>db().clearLocal()};
})(window);
