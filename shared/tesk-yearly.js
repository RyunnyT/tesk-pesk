/* 업무의 「매년 하는 일」: 우리 학교 양식 · 실적과 평가 · 담임이 하는 일을 한 화면에 모은다.
   어느 일이나 같은 차례로 쓴다: [쓰기] → 내용만 짧게 → 양식에 채워 한글 파일로(school-forms.js). 양식은 한 번만 올린다.
   계산 = flow-core.js 의 yearlyList. 답은 흐름도의 「이건 하셨나요?」와 같은 자리에 둔다: flow-<학년도> 의 d-<일>, 뺀 것은 flow-rules 의 x-<일>, 직접 더한 일은 flow-rules 의 y-… */
(function(root){
'use strict';
const C=root.FlowCore,W=root.WorkCore,A=()=>root.TeskWork.api,h=v=>escHtml(String(v??'')),ui={open:''},T=()=>root.TeskForms;
const RULES='flow-rules',year=()=>A().ui.year,doc=()=>'flow-'+year(),rules=k=>A().rows(RULES).filter(r=>r.k===k);
const md=d=>d?Number(d.slice(5,7))+'월 '+Number(d.slice(8,10))+'일':'',opt=()=>A().rows(doc()).find(r=>r.id==='opt')||{};
/* 양식으로 쓰지 않는 일만 적는다. log = 여기서 날을 적으면 한 줄 실적이 된다 */
const HOW={
 self:{say:'한 줄 실적과 마친 사업을 네 영역으로 모은 뒤 양식에 채워요.'},klass:{say:'목표를 정하고 계획서와 학기말 결과까지 써요.'},
 parent:{go:'상담 기록'},record:{go:'학생 기록',say:'학기말에 빠진 기록이 있는지 살펴봐요.'},room:{done:true},open:{log:'수업공개',say:'공개한 날을 적으면 한 줄 실적에도 들어가요.'}
};
const how=r=>HOW[r.id]||{};
function list(){
 const y=year(),a=A(),flow=a.years().flatMap(n=>{const R=a.rows('flow-'+n),w=new Map(R.filter(r=>r.k==='w').map(r=>[r.id,r]));return R.filter(r=>r.k==='i'&&w.has(r.w)).map(i=>({yid:w.get(i.w).yid||'',name:w.get(i.w).name,g:i.g||w.get(i.w).g||'',date:i.old||'',year:i.year}));});
 return C.yearlyList({year:y,files:a.allFiles(),jobs:a.jobs(),logs:[...a.logs(y),...a.logs(y-1),...a.logs(y-2)],flow,answers:Object.fromEntries(a.rows(doc()).filter(r=>r.k==='d').map(r=>[r.id.slice(2),r.a])),off:Object.fromEntries(rules('x').filter(r=>r.off).map(r=>[r.id.slice(2),1])),own:rules('y').map(r=>({id:r.id,name:r.name})),draft:{self:a.rows('self-'+y).length>0}});
}
const STATE={done:'✓ 했어요',doing:'쓰는 중',seen:'문서 있음',na:'해당 없음',todo:'아직'};
function rowHtml(r){
 const k=how(r),open=ui.open===r.id,l=r.last,when=[r.date&&r.state!=='na'?'올해 '+md(r.date):'',l?(l.year===year()-1?'작년 ':l.year+'년 ')+(md(l.date)||'에 함')+(l.files.length?' · 문서 '+l.files.length+'개':''):'작년 기록 없음'].filter(Boolean).join(' · ');
 const btn=k.done?(r.state==='done'||r.state==='na'?'<span></span>':`<button type="button" class="btn btn-sm btn-secondary" data-yr-set="${h(r.id)}|done">했어요</button>`):`<button type="button" class="btn btn-sm btn-secondary" data-yr-go="${h(r.id)}">${k.go||'쓰기'}</button>`;
 return `<div class="yr-row"><div class="yr-line"><span class="yr-st ${r.state}">${STATE[r.state]}</span><button type="button" class="yr-name" data-yr-open="${h(r.id)}" aria-expanded="${open}"><b>${h(r.name)}</b><small>${h(when)}</small></button>${btn}</div>${open?moreHtml(r,k):''}</div>`;
}
const filesHtml=(t,l)=>l.length?`<p><b>${t}</b> ${l.map(f=>`<button type="button" class="ev-link" data-wk-view="${h(f.id)}">${h(f.name)}</button>`).join(' · ')}</p>`:'';
function formHtml(r){
 const f=T().formOf(r.id),past=[...r.now,...r.last?.files||[]].some(x=>/\.hwpx?$/i.test(x.name));
 return `<p><b>양식</b> ${f?h(f.name):past?'지난 문서의 모양 그대로 써요. 새 양식이 나오면 올려 주세요.':'아직 없어요. 한 번만 올려 두면 다음부터는 내용만 쓰면 돼요.'}</p><div class="ev-actions">${T().upLabel(T().kindOf(r.id),!!f||past)}${f?`<button type="button" class="ev-link" data-fm-del="${h(f.id)}">양식 빼기</button>`:''}</div>`;
}
function moreHtml(r,k){
 return `<div class="yr-more">${k.say?`<p>${k.say}</p>`:''}${k.go||k.done?'':formHtml(r)}${filesHtml('올해 문서',r.now)}${r.last?filesHtml((r.last.year===year()-1?'작년':r.last.year+'년')+' 문서',r.last.files):''}
 ${k.log&&r.state!=='done'?`<form data-wk-form="yrLog"><input type="hidden" name="id" value="${h(r.id)}"><label>공개한 날<input type="date" name="date" value="${year()===W.schoolYear(A().today())?A().today():''}" required></label><button class="btn btn-sm btn-primary">적기</button></form>`:''}
 <div class="ev-actions">${r.a?`<button type="button" class="btn btn-sm btn-secondary" data-yr-set="${h(r.id)}|">다시 고르기</button>`:`${r.state!=='done'?`<button type="button" class="btn btn-sm btn-secondary" data-yr-set="${h(r.id)}|done">올해 했음</button>`:''}<button type="button" class="btn btn-sm btn-secondary" data-yr-set="${h(r.id)}|na">올해 해당 없음</button>`}
 <button type="button" class="ev-link" data-yr-off="${h(r.id)}">목록에서 빼기</button></div></div>`;
}
function html(){
 const G=list(),no=opt().home==='n',off=rules('x').filter(r=>r.off&&C.taskOf(r.id.slice(2)));
 return `<div class="yr">${T().setupHtml()}${G.filter(g=>g.g!=='own'||g.rows.length).map(g=>g.g==='home'&&no?`<section class="ev-edit"><h3>${g.label}</h3><p class="yr-say">${year()}학년도에 담임을 맡지 않는다고 하셨어요. <button type="button" class="ev-link" data-yr-home>담임을 맡아요</button></p></section>`:
 `<section class="ev-edit"><h3>${g.label} <small>${g.all?`${g.all}가지 중 ${g.done}가지 했어요`:''}</small></h3>${g.rows.map(rowHtml).join('')}</section>`).join('')}
 <form class="wk-new" data-wk-form="yrAdd"><input name="name" maxlength="40" required placeholder="해마다 하는 다른 일 더하기 (예: 과학의 날 행사)" aria-label="해마다 하는 일 이름"><button class="btn btn-secondary">더하기</button></form>
 ${off.length?`<p class="yr-say">목록에서 뺀 일: ${off.map(r=>`${h(C.taskOf(r.id.slice(2)).name)} <button type="button" class="ev-link" data-yr-on="${h(r.id)}">다시 넣기</button>`).join(', ')}</p>`:''}</div>`;
}
const redraw=q=>{A().render();if(q)document.querySelector('#work-host '+q)?.focus({preventScroll:true});};
const answer=(id,a)=>A().put(doc(),'flow',{['d-'+id]:a?{k:'d',a}:{del:true}},year()),rowOf=id=>list().flatMap(g=>g.rows).find(r=>r.id===id);
const CLICK={
 yrOpen:v=>{ui.open=ui.open===v?'':v;redraw(`[data-yr-open="${v}"]`);},
 yrGo:v=>{if(v==='self'||v==='klass'){A().ui.tab=v==='self'?'self':'plan';return A().render();}if(v==='parent')return root.goPage('counsel');if(v==='record'){root.goPage('report');return root.showFileTab('rep','finish');}T().openFor(v,{name:rowOf(v)?.name});},
 yrSet:v=>{const [id,a]=v.split('|');answer(id,a);redraw(`[data-yr-open="${id}"]`);},
 yrOff:v=>{if(v.startsWith('y-'))A().put(RULES,'flowrule',{[v]:{del:true}},0);else A().put(RULES,'flowrule',{['x-'+v]:{k:'x',off:true}},0);ui.open='';redraw();showToast('목록에서 뺐어요.'+(v.startsWith('y-')?'':' 맨 아래에서 다시 넣을 수 있어요.'));},
 yrOn:v=>{A().put(RULES,'flowrule',{[v]:{del:true}},0);redraw();},
 yrHome:()=>{const {id,u,...o}=opt();A().put(doc(),'flow',{opt:{...o,k:'o',home:'y'}},year());redraw();}
};
const FORM={
 yrLog:d=>{const r=rowOf(d.id),k=how(r).log;if(W.schoolYear(d.date)!==year())return showToast(year()+'학년도 안의 날짜를 골라 주세요.');A().saveLog(W.uid('g'),{date:d.date,kind:k,sec:W.kindSec(k),hours:0,count:0,text:r.name});ui.open='';redraw(`[data-yr-open="${d.id}"]`);showToast('적었어요. 한 줄 실적에도 들어갔어요.');},
 yrAdd:d=>{const name=d.name.replace(/\s+/g,' ').trim();if(!name)return;if(list().some(g=>g.rows.some(r=>r.name===name)))return showToast('이미 목록에 있어요.');A().put(RULES,'flowrule',{['y-'+W.uid('t')]:{k:'y',name}},0);redraw('[data-wk-form=yrAdd] input');}
};
/* 이 일의 올해와 지난 문서(새것부터). 양식이 없을 때 그 모양을 본뜬다 */
const files=id=>{const r=rowOf(id);return r?[...r.now,...r.last?.files||[]].sort((a,b)=>String(b.date).localeCompare(a.date)):[];};
root.TeskYearly={html,CLICK,FORM,files,change:()=>false,input:()=>{},reset:()=>{ui.open='';}};
})(window);
