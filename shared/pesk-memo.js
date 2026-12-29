/* 학생 첫 화면의 「알림장」: 숙제와 준비물을 보고 「챙겼어요」를 누른다. 계산과 저장 모양은 shared/memo-core.js */
(function(root){
'use strict';
const M=root.MemoCore,h=v=>escHtml(String(v??''));
let items=null,done=null,loading=null,known=null;const busy=new Set();
const today=()=>new Date().toLocaleDateString('sv-SE'),num=()=>Number(myStudentNum);
const ref=()=>root._fsDoc(root._db,'classrooms',roomId,'data',...M.DONE);
const live=()=>M.groups(items||[],today()).flatMap(g=>g.items);
/* 선생님이 알림장을 보내거나 고쳤을 때 */
async function apply(raw){
 items=M.normalize(raw);const ids=live().map(i=>i.id);
 if(known&&ids.some(id=>!known.includes(id)))addNotif('📒 새 알림장이 왔어요. 오늘 화면에서 확인해 보세요.');known=ids;
 if(live().some(M.needs)&&!done)try{await(loading=loading||root._fsGetDoc(ref()).then(s=>{done=(s.exists()&&s.data().value)||{};}));}catch(e){loading=null;console.warn('챙김 표시를 읽지 못함',e);}
 redraw();
}
const redraw=()=>{if(typeof refreshTodayPanel==='function')refreshTodayPanel(true);};
function row(i){
 const on=M.isDone(done,i.id,num()),wait=busy.has(i.id);
 return `<li class="pm-row${on?' on':''}"><span class="pm-ic" aria-hidden="true">${M.ICON[i.k]}</span><span class="pm-t"><small>${M.NAME[i.k]}</small>${h(i.t)}</span>${M.needs(i)?`<button type="button" class="pm-btn" onclick="PeskMemo.toggle('${h(i.id)}')" aria-pressed="${on}" ${wait||!done?'disabled':''} aria-label="${h(i.t)} ${on?'챙김 표시 지우기':'챙겼어요'}">${wait?'저장 중':on?'✓ 챙겼어요':'챙겼어요'}</button>`:''}</li>`;
}
function homeHtml(){
 if(!items||!num())return '';const g=M.groups(items,today());if(!g.length)return '';const n=M.left(items,done,num(),today());
 return `<section class="pm" aria-label="알림장"><header><b>📒 알림장</b><span>${!done?'':n?`${n}개 남았어요`:live().some(M.needs)?'다 챙겼어요! 👍':''}</span></header>${g.map(d=>`<h4>${d.items.some(M.needs)?M.until(d.due,today()):'알려요'}</h4><ul>${d.items.map(row).join('')}</ul>`).join('')}</section>`;
}
/* 저장이 된 뒤에만 챙긴 것으로 보인다 */
async function toggle(id){
 if(busy.has(id)||!done||!live().some(i=>i.id===id))return;const on=!M.isDone(done,id,num());busy.add(id);redraw();
 try{await root._fsSetDoc(ref(),{value:{[id]:{[num()]:on}},updatedAt:new Date().toISOString()},{merge:true});done={...done,[id]:{...done[id],[num()]:on}};}
 catch(e){console.warn('챙김 표시 저장 실패',e);showFeedbackNotice('저장하지 못했어요. 다시 눌러 주세요.');}
 finally{busy.delete(id);redraw();}
}
root.PeskMemo={apply,homeHtml,toggle};
})(window);
