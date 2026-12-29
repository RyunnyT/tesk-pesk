/* 교사 화면의 「알림장」: 숙제·준비물·알릴 말을 적어 학생 첫 화면에 보내고, 아직 안 챙긴 학생을 본다.
   따로 메뉴를 만들지 않고 첫 화면의 「오늘 한 장」에서 열린다. 계산과 저장 모양은 shared/memo-core.js */
(function(root){
'use strict';
const M=root.MemoCore,h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today=()=>new Date().toLocaleDateString('sv-SE'),nums=()=>students.map(s=>Number(s.num)).sort((a,b)=>a-b),nameOf=n=>students.find(s=>Number(s.num)===Number(n))?.name||n+'번';
const ref=(...p)=>root._fsDoc(root._db,'classrooms',TESK_ROOM,'data',...p),uid=()=>'m'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const FRESH=180000;
let room='',items=null,done={},at=0,pulling=null,failed=false,box=null,back=null,busy=false,form=null;
const blank=()=>({hw:'',bring:'',note:'',due:M.nextDay(today(),d=>!!root.FlowCore?.holiday(d))});
const home=()=>{if(document.getElementById('page-home')?.classList.contains('active'))root.TeskClass?.refresh();};
/* 알림장 한 장과 챙김 표시 한 장, 문서 두 개만 읽는다. 첫 화면을 다시 그릴 때마다 읽지 않게 3분은 기억한다 */
function pull(force){
 if(room!==TESK_ROOM){room=TESK_ROOM;items=null;done={};at=0;}
 if(pulling)return pulling;if(!force&&Date.now()-at<FRESH||!root._fbReady||!root._db)return Promise.resolve();
 return pulling=Promise.all([root._fsGetDoc(ref(M.KEY)),root._fsGetDoc(ref(...M.DONE))]).then(([a,b])=>{items=M.normalize(a.exists()?a.data().value:null);done=(b.exists()&&b.data().value)||{};failed=false;})
  .catch(e=>{failed=true;console.warn('알림장을 읽지 못했어요',e);}).finally(()=>{at=Date.now();pulling=null;draw();home();});
}
/* 첫 화면 묶음: [이름, 줄, 없을 때 글, 더 보기] */
function homeGroup(){
 pull();const t=today(),g=M.groups(items||[],t),n=nums(),rows=g.flatMap(d=>d.items.filter(M.needs).map(i=>({d,i,miss:M.missing(i,done,n)}))),near=rows.filter(r=>r.d.due===g[0]?.due);
 return ['알림장',near.slice(0,4).map(({d,i,miss})=>`<li class="${d.due===t&&miss.length?'hot':''}"><em>${M.until(d.due,t)}</em><div>${h(i.t)} <small>${miss.length?`${n.length-miss.length}/${n.length}명`:'모두 챙겼어요'}</small>${d.due===t&&miss.length&&miss.length<=8?`<p>아직: ${miss.map(x=>h(nameOf(x))).join(', ')}</p>`:''}</div></li>`),
  g.length?'':'학생에게 보이는 알림장이 없어요.',`<button type="button" class="ev-link" data-memo-open>${g.length?'알림장 열기':'+ 알림장 쓰기'}</button>`];
}
const itemHtml=(i,past)=>{const n=nums(),miss=M.missing(i,done,n),got=n.filter(x=>!miss.includes(x));
 return `<li><span class="mm-k ${i.k}">${M.NAME[i.k]}</span><div><b>${h(i.t)}</b>${M.needs(i)?`<details data-mm-d="${h(i.id)}"><summary>${miss.length?`${got.length}/${n.length}명 챙김 · 아직 ${miss.length}명`:'모두 챙겼어요'}</summary>${past?`<p>${miss.map(x=>h(nameOf(x))).join(', ')||'없어요'}</p>`:`<div class="mm-kids">${n.map(x=>`<button type="button" data-mm-mark="${h(i.id)}|${x}" aria-pressed="${!miss.includes(x)}">${h(nameOf(x))}</button>`).join('')}</div><p>이름을 누르면 선생님이 대신 표시할 수 있어요.</p>`}</details>`:''}</div>${past?'':`<button type="button" class="ev-link danger" data-mm-del="${h(i.id)}" aria-label="${h(i.t)} 지우기">지우기</button>`}</li>`;};
function draw(focus){
 if(!box)return;const s=box.querySelector('.ev-sheet'),open=[...box.querySelectorAll('details[open]')].map(d=>d.dataset.mmD||'past'),top=s.scrollTop,act=document.activeElement,keep=box.contains(act)&&act.dataset.mm;
 const g=M.groups(items||[],today()),past=M.groups(items||[],today(),true).slice(0,20);
 s.innerHTML=`<header><h3 id="mm-title">알림장</h3><button type="button" class="ev-nav" data-mm-x aria-label="닫기">✕</button></header>
 <form class="mm-form">${M.KINDS.map(([k,l])=>`<label>${l}<textarea rows="2" data-mm="${k}" placeholder="${{hw:'예: 수학 익힘 32~33쪽',bring:'예: 색종이, 가위',note:'예: 내일은 4교시 뒤에 집에 가요'}[k]}">${h(form[k])}</textarea></label>`).join('')}
 <div class="mm-send"><label>언제까지<input type="date" data-mm="due" value="${h(form.due)}" min="${today()}" required></label><button class="btn btn-primary" ${busy?'disabled':''}>${busy?'보내는 중…':'학생에게 보내기'}</button></div><p class="qk-hint">한 줄에 하나씩 적어요. 이 날이 지나면 학생 화면에서 저절로 사라져요.</p></form>
 <section class="mm-list"><h4>지금 학생에게 보여요</h4>${items===null?`<p class="qk-hint">${failed?'서버에서 읽지 못했어요. 「새로 고침」을 눌러 주세요.':root._fbReady?'불러오는 중…':'서버에 연결되면 보여 드려요.'}</p>`:g.length?g.map(d=>`<h5>${M.until(d.due,today())}</h5><ul>${d.items.map(i=>itemHtml(i)).join('')}</ul>`).join(''):'<p class="qk-hint">아직 보낸 것이 없어요.</p>'}
 ${past.length?`<details data-mm-d="past"><summary>지난 알림장</summary>${past.map(d=>`<h5>${M.md(d.due)}</h5><ul>${d.items.map(i=>itemHtml(i,true)).join('')}</ul>`).join('')}<p class="qk-hint">${M.KEEP}일까지 남아요.</p></details>`:''}</section>
 <footer><button type="button" class="btn btn-secondary" data-mm-re ${busy?'disabled':''}>새로 고침</button><button type="button" class="btn btn-secondary" data-mm-copy ${g.length?'':'disabled'}>글로 복사</button></footer>`;
 open.forEach(k=>{const d=s.querySelector(`details[data-mm-d="${CSS.escape(k)}"]`);if(d)d.open=true;});s.scrollTop=top;const f=focus||keep&&`[data-mm=${keep}]`;if(f)s.querySelector(f)?.focus({preventScroll:!focus});if(!box.contains(document.activeElement))s.focus({preventScroll:true});   // 자리를 잃으면 Esc 가 듣지 않는다
}
function open(){
 if(box)return;form=form||blank();if(form.due<today())form.due=blank().due;back=document.activeElement;box=document.createElement('div');box.className='mm-wrap';box.innerHTML='<div class="ev-dim" data-mm-x></div><div class="ev-sheet mm" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="mm-title"></div>';document.body.append(box);
 box.addEventListener('click',click);box.addEventListener('input',e=>{const k=e.target.dataset.mm;if(k)form[k]=e.target.value;});box.addEventListener('submit',e=>{e.preventDefault();send();});
 box.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}else if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();send();}
  else if(e.key==='Tab'){const l=[...box.querySelectorAll('button:not(:disabled),input,textarea,summary')].filter(x=>x.offsetParent),a=l[0],z=l[l.length-1];if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus();}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus();}}});
 draw('textarea');pull(true);
}
function close(){if(!box)return;box.remove();box=null;back?.isConnected&&back.focus();back=null;}
/* 서버의 지금 값을 읽어 그 위에 더하거나 뺀다(다른 기기에서 보낸 것을 덮어쓰지 않게) */
async function change(fn){
 if(!root._fbReady||!root._db)throw Error('서버에 연결된 뒤 다시 눌러 주세요.');let out;
 await root._fsRunTxn(root._db,async txn=>{const r=ref(M.KEY),s=await txn.get(r);out=fn(M.normalize(s.exists()?s.data().value:null));txn.set(r,{value:{items:out.items},updatedAt:new Date().toISOString()});});
 items=out.items;at=Date.now();
 if(out.gone?.length)root._fsRunTxn(root._db,async txn=>{const r=ref(...M.DONE),s=await txn.get(r),v=M.dropItems(s.exists()?s.data().value:null,out.gone);if(v)txn.set(r,{value:v,updatedAt:new Date().toISOString()});}).catch(e=>console.warn('지난 챙김 표시를 비우지 못했어요',e));
 return out;
}
async function run(fn){if(busy)return;busy=true;draw();try{await fn();}catch(e){console.warn(e);showToast('저장하지 못했어요. '+(e.message||''));}finally{busy=false;draw();home();}}
const send=()=>{
 const more=M.build(form,{due:form.due,at:today(),uid});if(!more.length){showToast('보낼 내용을 적어 주세요.');return box?.querySelector('textarea')?.focus();}if(!form.due||form.due<today()){showToast('오늘이나 그 뒤의 날짜를 골라 주세요.');return;}
 return run(async()=>{const r=await change(old=>M.put(old,more,today()));form={...blank(),due:form.due};showToast(r.added?`학생에게 ${r.added}개를 보냈어요.`:'이미 보낸 내용이에요.');});
};
async function mark(v){
 const i=v.lastIndexOf('|'),id=v.slice(0,i),n=Number(v.slice(i+1)),on=!M.isDone(done,id,n);
 await run(async()=>{if(!root._fbReady)throw Error('서버에 연결된 뒤 다시 눌러 주세요.');await root._fsSetDoc(ref(...M.DONE),{value:{[id]:{[n]:on}},updatedAt:new Date().toISOString()},{merge:true});done={...done,[id]:{...done[id],[n]:on}};});box?.querySelector(`[data-mm-mark="${CSS.escape(v)}"]`)?.focus();
}
async function click(e){
 const b=e.target.closest('[data-mm-x],button');if(!b)return;const d=b.dataset;
 if('mmX' in d)return close();if(d.mmMark)return mark(d.mmMark);
 if(d.mmDel)return run(async()=>{const id=d.mmDel;await change(old=>({items:old.filter(i=>i.id!==id),gone:[id]}));showToast('학생 화면에서 내렸어요.');});
 if('mmRe' in d){at=0;await pull(true);return showToast(failed?'서버에서 읽지 못했어요.':'새로 불러왔어요.');}
 if('mmCopy' in d)return navigator.clipboard.writeText(M.text(items,today())).then(()=>showToast('복사했어요. 학부모 알림 앱에 붙여 넣으세요.')).catch(()=>showToast('클립보드 접근을 허용해 주세요.'));
}
/* 학생을 지울 때 그 번호의 챙김 표시도 지운다 */
async function removeStudent(num){
 if(!root._fbReady||!root._db)return;await root._fsRunTxn(root._db,async txn=>{const r=ref(...M.DONE),s=await txn.get(r),v=M.dropStudent(s.exists()?s.data().value:null,num);if(v)txn.set(r,{value:v,updatedAt:new Date().toISOString()});});done=M.dropStudent(done,num)||done;
}
document.addEventListener('click',e=>{if(e.target.closest?.('[data-memo-open]'))open();});
root.TeskMemo={open,close,homeGroup,pull,removeStudent};
})(window);
