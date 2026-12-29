/* 학생 화면 「내 연습 문제」: 시험에서 틀린 문제와 닮은 문제를 풀고 바로 채점받는다.
   계산과 저장 모양은 shared/practice-core.js. 여기서는 그리기·누르기·저장만 맡는다. */
(function(root){
'use strict';
const P=root.PracticeCore,h=v=>escHtml(String(v??'')),$=id=>document.getElementById(id);
let sent=null,mine=null,loading=null,known=null;
const typed={},fresh=new Set(),busy=new Set();   // 적던 답 · 방금 푼 문제(접지 않는다) · 저장 중
const keyOf=(sheet,item)=>sheet.id+'|'+item.id;
const ref=()=>root._fsDoc(root._db,'classrooms',roomId,'data',...P.RESULT,P.docId(myStudentNum));
/* 같은 번호를 쓰던 다른 학생의 기록이면 쓰지 않는다 */
const own=v=>v&&(!v.uid||!myAccountUid||v.uid===myAccountUid)?v.sheets||{}:{};
const list=()=>P.forStudent(sent,Number(myStudentNum),mine||{});
const left=()=>mine?list().reduce((n,s)=>n+s.left,0):0;

/* 선생님이 보낸 문제가 오거나 바뀌었을 때 */
async function apply(raw){
 sent=raw||null;const has=list().length>0,ids=list().map(s=>s.sheet.id);
 if(has&&!mine)try{await(loading=loading||root._fsGetDoc(ref()).then(s=>{mine=own(s.exists()?s.data().value:null);}));}catch(e){loading=null;console.warn('연습 기록을 읽지 못함',e);}
 if(known&&ids.some(id=>!known.includes(id)))addNotif('📝 새 연습 문제가 왔어요. 더보기 → 연습 문제에서 풀어 보세요.');
 known=ids;refresh();
}
function refresh(){
 const panel=$('panel-practice');
 if(panel){
  keep();const at=document.activeElement?.id,pos=at&&document.activeElement.selectionStart;panel.innerHTML=html();
  if(at&&panel.contains($(at))){const el=$(at);el.focus({preventScroll:true});if(pos!=null&&el.setSelectionRange)try{el.setSelectionRange(pos,pos);}catch(_){}}
 }
 menu();if(typeof refreshTodayPanel==='function')refreshTodayPanel();
}
/* 받은 문제가 있을 때만 더보기 메뉴에 보인다 */
function menu(){const b=$('more-tab-practice');if(b)b.style.display=list().length?'':'none';}
function todayTask(){
 const n=left();if(!n)return null;
 return {icon:'📝',go:"showTab('practice')",hot:true,title:'내 연습 문제 '+n+'개',desc:'시험에서 틀린 문제와 닮은 문제를 다시 풀어 봐요.'};
}
function keep(){document.querySelectorAll('#panel-practice [data-pp-item]').forEach(box=>{const k=box.dataset.ppItem,t=box.querySelector('[data-pp-text]');if(t)typed[k]=t.value;else if(box.querySelector('[data-pp-pick]'))typed[k]=[...box.querySelectorAll('[data-pp-pick]:checked')].map(c=>Number(c.value));});}

const BADGE={ok:'⭕ 맞았어요',retry:'🔁 더 연습해요',wait:'👀 선생님이 확인해요',again:'한 번 더!',new:''};
function inputHtml(k,item,i){
 const s=P.shape(item),v=typed[k],id='pp-in-'+i;
 if(s.kind==='choice'){const many=s.answer.length>1;return '<fieldset class="pp-picks"><legend>'+(many?s.answer.length+'개를 골라요':'하나를 골라요')+'</legend>'+s.options.map((o,n)=>'<label><input type="'+(many?'checkbox':'radio')+'" name="'+id+'" id="'+id+'-'+n+'" data-pp-pick value="'+n+'"'+(Array.isArray(v)&&v.includes(n)?' checked':'')+'><span>'+(s.options[0]==='○'?'':'①②③④⑤⑥⑦⑧⑨'[n]+' ')+h(o)+'</span></label>').join('')+'</fieldset>';}
 if(s.kind==='number')return '<label class="pp-num"><span>답</span><input id="'+id+'" data-pp-text type="text" autocomplete="off" inputmode="'+(/[/-]/.test(s.answer.form)?'text':'decimal')+'" maxlength="30" value="'+h(v||'')+'">'+(s.unit?'<span>'+h(s.unit)+'</span>':'')+'</label>'+(s.answer.form.includes('/')?'<p class="pp-tip">분수는 3/4, 대분수는 2와 3/4처럼 적어요.</p>':'');
 return '<textarea id="'+id+'" data-pp-text rows="3" maxlength="300" aria-label="답" placeholder="답을 글로 적어 주세요.">'+h(v||'')+'</textarea>';
}
const solution=item=>'<div class="pp-sol"><b>정답</b> '+h(item.a)+'<p>'+h(item.e)+'</p></div>';
function itemHtml(sheet,x,i){
 const {item,ans,state,open}=x,k=keyOf(sheet,item),s=P.shape(item),back=open&&state==='retry';
 const said=ans?'<p class="pp-mine">내 답 <b>'+ans.v.map(h).join(' → ')+'</b></p>':'';
 const note=state==='again'?'<p class="pp-note">아쉬워요. 문제를 천천히 다시 읽고 한 번 더 풀어 봐요.</p>':back?'<p class="pp-note">선생님이 한 번 더 풀어 보라고 하셨어요.</p>':state==='wait'?'<p class="pp-note">선생님이 답을 확인해 주실 거예요. 풀이와 견주어 보세요.</p>':state==='retry'?'<p class="pp-note">풀이를 읽고 어디에서 달라졌는지 찾아봐요.</p>':state==='ok'&&fresh.has(k)?'<p class="pp-note good">잘했어요! 풀이도 한 번 읽어 봐요.</p>':'';
 const stem=s.kind==='choice'&&!open?item.q:s.stem;
 const body='<div class="pp-q">'+h(stem)+'</div>'+said+'<div aria-live="polite">'+note+'</div>'+(open?inputHtml(k,item,i)+'<button type="button" class="pesk-btn primary pp-go" data-pp-go="'+h(k)+'"'+(busy.has(k)?' disabled':'')+'>'+(busy.has(k)?'저장하는 중…':state==='new'?'답 내기':'다시 내기')+'</button>'+(back?'<details class="pp-more"><summary>풀이 다시 보기</summary>'+solution(item)+'</details>':''):solution(item));
 const head='<span class="pp-no">'+(i+1)+'</span>'+(BADGE[state]?'<span class="pp-badge '+state+'">'+BADGE[state]+'</span>':'');
 // 다 푼 문제는 접어 둔다. 방금 푼 문제는 풀이를 읽도록 펼쳐 둔다
 return open||fresh.has(k)?'<section class="pp-item" data-pp-item="'+h(k)+'" tabindex="-1"><div class="pp-head">'+head+'</div>'+body+'</section>':'<details class="pp-item done" data-pp-item="'+h(k)+'"><summary class="pp-head">'+head+'<span class="pp-short">'+h(s.stem.replace(/\s+/g,' ').slice(0,40))+'</span></summary>'+body+'</details>';
}
function html(){
 const all=list();
 if(!all.length)return '<div class="empty-state">아직 받은 연습 문제가 없어요.<br>시험을 본 뒤 선생님이 보내 주시면 여기에 나와요.</div>';
 if(!mine)return '<div class="empty-state">내 기록을 읽지 못했어요.<br><button type="button" class="pesk-btn secondary" style="width:auto;margin-top:10px;" data-pp-reload>다시 읽기</button></div>';
 let i=0;return all.map(s=>'<div class="pp-sheet"><h3>📝 '+h(s.sheet.name)+'</h3><p class="pp-sum">'+(s.left?'시험에서 틀린 문제와 닮은 문제예요. <b>'+s.left+'개</b> 남았어요.':'모두 풀었어요! 👏')+'</p>'+s.items.map(x=>itemHtml(s.sheet,x,i++)).join('')+'</div>').join('');
}
/* 답 내기. 저장이 끝난 뒤에 맞았는지 보여 준다 (저장에 실패하면 답을 낸 것으로 치지 않는다) */
async function answer(k){
 keep();const s=list().find(s=>s.items.some(x=>keyOf(s.sheet,x.item)===k)),x=s?.items.find(x=>keyOf(s.sheet,x.item)===k);if(!x||!x.open||busy.has(k))return;
 const input=typed[k],wrong=P.problem(x.item,input),box=()=>document.querySelector('#panel-practice [data-pp-item="'+CSS.escape(k)+'"]');
 if(wrong){box()?.querySelector('[data-pp-text],[data-pp-pick]')?.focus();return alert(wrong);}
 busy.add(k);refresh();let result=null,note='',saved=null;
 try{
  if(!(await ensureActiveStudentSession(false)))return;
  await root._fsRunTxn(root._db,async txn=>{
   const snap=await txn.get(ref()),sheets=own(snap.exists()?snap.data().value:null),old=sheets[s.sheet.id]?.[x.item.id];
   if(!P.canAnswer(x.item,old,x.mark)){saved=sheets;result=null;note='다른 기기에서 이미 답을 냈어요.';return;}
   result=P.submit(old,x.item,input,new Date().toISOString(),x.mark);
   const next={...sheets,[s.sheet.id]:{...sheets[s.sheet.id],[x.item.id]:result}},at=new Date().toISOString();
   txn.set(ref(),{value:{uid:myAccountUid||'',sheets:next},updatedAt:at});saved=next;note='';
  });
  mine=saved;delete typed[k];fresh.add(k);   // 저장이 끝난 뒤에만 낸 것으로 친다
 }catch(e){console.warn('연습 답을 저장하지 못함',e);note='답을 저장하지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.';result=null;}
 finally{busy.delete(k);refresh();}
 if(note)return alert(note);
 const el=box();if(result?.s==='again')(el?.querySelector('[data-pp-text],[data-pp-pick]')||el)?.focus({preventScroll:true});else el?.focus({preventScroll:true});
 el?.scrollIntoView({block:'nearest',behavior:'smooth'});
}
document.addEventListener('click',e=>{const b=e.target.closest?.('[data-pp-go],[data-pp-reload]');if(!b)return;if(b.dataset.ppGo)answer(b.dataset.ppGo);else apply(sent);});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing&&e.target.matches?.('input[data-pp-text]')){e.preventDefault();answer(e.target.closest('[data-pp-item]').dataset.ppItem);}});
root.PeskPractice={apply,html,menu,todayTask,left};
})(window);
