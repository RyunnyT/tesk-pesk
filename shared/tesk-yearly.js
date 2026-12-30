/* 업무의 「매년 하는 일」: 실적과 평가 · 꼭 듣는 교육 · 담임이 하는 일을 한 화면에 모은다.
   계산 = flow-core.js 의 yearlyList. 답은 흐름도의 「이건 하셨나요?」와 같은 자리에 둔다: flow-<학년도> 의 d-<일>, 뺀 것은 flow-rules 의 x-<일>, 직접 더한 일은 flow-rules 의 y-…
   교육을 들은 날은 한 줄 실적으로 적혀 자기실적평가서까지 이어진다 */
(function(root){
'use strict';
const C=root.FlowCore,W=root.WorkCore,A=()=>root.TeskWork.api,h=v=>escHtml(String(v??'')),ui={open:'',busy:''};
const RULES='flow-rules',year=()=>A().ui.year,doc=()=>'flow-'+year(),rules=k=>A().rows(RULES).filter(r=>r.k===k);
const md=d=>d?Number(d.slice(5,7))+'월 '+Number(d.slice(8,10))+'일':'',opt=()=>A().rows(doc()).find(r=>r.id==='opt')||{};
/* 줄마다 갈 화면. log = 여기서 바로 적으면 한 줄 실적이 된다, up = 파일 올리기 */
const HOW={
 self:{go:'쓰기',say:'한 줄 실적과 마친 사업을 네 영역으로 모아 평가서를 써요.'},klass:{go:'쓰기',say:'목표를 정하고 계획서와 학기말 결과까지 써요.'},
 parent:{go:'상담 기록'},record:{go:'학생 기록',say:'학기말에 빠진 기록이 있는지 살펴봐요.'},
 open:{log:'수업공개',say:'공개한 날을 적으면 한 줄 실적에도 들어가요.',up:'수업안 올리기'},
 point:{up:'신청 서류 올리기',say:'올려 두면 내년에 그대로 다시 볼 수 있어요.'},award:{up:'공적조서 올리기',say:'공적조서를 올려 두면 다음 추천 때 바로 꺼내 쓸 수 있어요.'},
 rate:{up:'파일 올리기'},curri:{up:'파일 올리기'},room:{}
};
const how=r=>HOW[r.id]||(r.edu?{log:'연수',say:'들은 날과 시간을 적으면 한 줄 실적에도 들어가요.',up:'이수증 올리기'}:{up:'파일 올리기'});
function list(){
 const y=year(),a=A(),flow=a.years().flatMap(n=>{const R=a.rows('flow-'+n),w=new Map(R.filter(r=>r.k==='w').map(r=>[r.id,r]));return R.filter(r=>r.k==='i'&&w.has(r.w)).map(i=>({yid:w.get(i.w).yid||'',name:w.get(i.w).name,g:i.g||w.get(i.w).g||'',date:i.old||'',year:i.year}));});
 return C.yearlyList({year:y,files:a.allFiles(),jobs:a.jobs(),logs:[...a.logs(y),...a.logs(y-1),...a.logs(y-2)],flow,answers:Object.fromEntries(a.rows(doc()).filter(r=>r.k==='d').map(r=>[r.id.slice(2),r.a])),off:Object.fromEntries(rules('x').filter(r=>r.off).map(r=>[r.id.slice(2),1])),own:rules('y').map(r=>({id:r.id,name:r.name})),draft:{self:a.rows('self-'+y).length>0}});
}
const STATE={done:'✓ 했어요',doing:'쓰는 중',seen:'문서 있음',na:'해당 없음',todo:'아직'};
function rowHtml(r){
 const k=how(r),open=ui.open===r.id,l=r.last,when=[r.date&&r.state!=='na'?'올해 '+md(r.date):'',l?(l.year===year()-1?'작년 ':l.year+'년 ')+(md(l.date)||'에 함')+(l.files.length?' · 문서 '+l.files.length+'개':''):'작년 기록 없음'].filter(Boolean).join(' · ');
 const btn=k.go?`<button type="button" class="btn btn-sm btn-secondary" data-yr-go="${h(r.id)}">${k.go}</button>`:r.state==='todo'||r.state==='seen'?`<button type="button" class="btn btn-sm btn-secondary" data-yr-did="${h(r.id)}">${k.log==='연수'?'들었어요':'했어요'}</button>`:'<span></span>';
 return `<div class="yr-row"><div class="yr-line"><span class="yr-st ${r.state}">${STATE[r.state]}</span><button type="button" class="yr-name" data-yr-open="${h(r.id)}" aria-expanded="${open}"><b>${h(r.name)}</b><small>${h(when)}</small></button>${btn}</div>${open?moreHtml(r,k):''}</div>`;
}
const filesHtml=(t,l)=>l.length?`<p><b>${t}</b> ${l.map(f=>`<button type="button" class="ev-link" data-wk-view="${h(f.id)}">${h(f.name)}</button>`).join(' · ')}</p>`:'';
function moreHtml(r,k){
 return `<div class="yr-more">${k.say&&!(k.log&&r.state==="done")?`<p>${k.say}</p>`:''}${filesHtml('올해 문서',r.now)}${r.last?filesHtml((r.last.year===year()-1?'작년':r.last.year+'년')+' 문서',r.last.files):''}
 ${k.log&&r.state!=='done'?`<form data-wk-form="yrLog"><input type="hidden" name="id" value="${h(r.id)}"><label>${k.log==='연수'?'들은 날':'공개한 날'}<input type="date" name="date" value="${year()===W.schoolYear(A().today())?A().today():''}" required></label>${k.log==='연수'?'<label>시간<input type="number" name="hours" min="0" step="0.5" placeholder="예: 1"></label>':''}<button class="btn btn-sm btn-primary">적기</button></form>`:''}
 <div class="ev-actions">${k.up?`<label class="btn btn-sm btn-secondary ev-file">${ui.busy===r.id?'올리는 중…':k.up}<input type="file" multiple accept=".hwp,.hwpx,.pdf,.docx,.xlsx,.txt" data-yr-up="${h(r.id)}" ${ui.busy?'disabled':''}></label>`:''}
 ${r.a?`<button type="button" class="btn btn-sm btn-secondary" data-yr-set="${h(r.id)}|">다시 고르기</button>`:`${r.state!=='done'?`<button type="button" class="btn btn-sm btn-secondary" data-yr-set="${h(r.id)}|done">올해 했음</button>`:''}<button type="button" class="btn btn-sm btn-secondary" data-yr-set="${h(r.id)}|na">올해 해당 없음</button>`}
 <button type="button" class="ev-link" data-yr-off="${h(r.id)}">목록에서 빼기</button></div></div>`;
}
function html(){
 const G=list(),no=opt().home==='n',off=rules('x').filter(r=>r.off&&C.taskOf(r.id.slice(2)));
 return `<div class="yr">${G.filter(g=>g.g!=='own'||g.rows.length).map(g=>g.g==='home'&&no?`<section class="ev-edit"><h3>${g.label}</h3><p class="yr-say">${year()}학년도에 담임을 맡지 않는다고 하셨어요. <button type="button" class="ev-link" data-yr-home>담임을 맡아요</button></p></section>`:
 `<section class="ev-edit"><h3>${g.label} <small>${g.all?`${g.all}가지 중 ${g.done}가지 했어요`:''}</small></h3>${g.g==='edu'?'<p class="yr-say">교육의 종류와 횟수, 시간은 해와 지역마다 달라요. 최종 기준은 학교 공문이에요.</p>':''}${g.rows.map(rowHtml).join('')}</section>`).join('')}
 <form class="wk-new" data-wk-form="yrAdd"><input name="name" maxlength="40" required placeholder="해마다 하는 다른 일 더하기 (예: 과학의 날 행사)" aria-label="해마다 하는 일 이름"><button class="btn btn-secondary">더하기</button></form>
 ${off.length?`<p class="yr-say">목록에서 뺀 일: ${off.map(r=>`${h(C.taskOf(r.id.slice(2)).name)} <button type="button" class="ev-link" data-yr-on="${h(r.id)}">다시 넣기</button>`).join(', ')}</p>`:''}</div>`;
}
const redraw=q=>{A().render();if(q)document.querySelector('#work-host '+q)?.focus({preventScroll:true});};
const answer=(id,a)=>A().put(doc(),'flow',{['d-'+id]:a?{k:'d',a}:{del:true}},year()),rowOf=id=>list().flatMap(g=>g.rows).find(r=>r.id===id);
const CLICK={
 yrOpen:v=>{ui.open=ui.open===v?'':v;redraw(`[data-yr-open="${v}"]`);},
 yrGo:v=>{if(v==='self'||v==='klass'){A().ui.tab=v==='self'?'self':'plan';return A().render();}if(v==='parent')return root.goPage('counsel');root.goPage('report');root.showFileTab('rep','finish');},
 yrDid:v=>{if(how(rowOf(v)).log){ui.open=v;return redraw('[data-wk-form=yrLog] [name=date]');}answer(v,'done');redraw(`[data-yr-open="${v}"]`);},
 yrSet:v=>{const [id,a]=v.split('|');answer(id,a);redraw(`[data-yr-open="${id}"]`);},
 yrOff:v=>{if(v.startsWith('y-'))A().put(RULES,'flowrule',{[v]:{del:true}},0);else A().put(RULES,'flowrule',{['x-'+v]:{k:'x',off:true}},0);ui.open='';redraw();showToast('목록에서 뺐어요.'+(v.startsWith('y-')?'':' 맨 아래에서 다시 넣을 수 있어요.'));},
 yrOn:v=>{A().put(RULES,'flowrule',{[v]:{del:true}},0);redraw();},
 yrHome:()=>{const {id,u,...o}=opt();A().put(doc(),'flow',{opt:{...o,k:'o',home:'y'}},year());redraw();}
};
const FORM={
 yrLog:d=>{const r=rowOf(d.id),k=how(r).log;if(W.schoolYear(d.date)!==year())return showToast(year()+'학년도 안의 날짜를 골라 주세요.');A().saveLog(W.uid('g'),{date:d.date,kind:k,sec:W.kindSec(k),hours:Number(d.hours)||0,count:0,text:r.name+(k==='연수'?' 이수':'')});ui.open='';redraw(`[data-yr-open="${d.id}"]`);showToast('적었어요. 한 줄 실적에도 들어갔어요.');},
 yrAdd:d=>{const name=d.name.replace(/\s+/g,' ').trim();if(!name)return;if(list().some(g=>g.rows.some(r=>r.name===name)))return showToast('이미 목록에 있어요.');A().put(RULES,'flowrule',{['y-'+W.uid('t')]:{k:'y',name}},0);redraw('[data-wk-form=yrAdd] input');}
};
async function upload(id,l){
 ui.busy=id;redraw();let n=0;
 for(const f of l){try{let r={};try{r=await root.WorkFiles.read(f);}catch(_e){}const i=W.fileInfo({name:f.name,text:r.text||'',modified:new Date(f.lastModified||Date.now()).toLocaleDateString('sv')});await A().addFile({name:f.name,text:r.text||'',file:f,type:i.type,date:i.date||A().today(),yid:id});n++;}catch(e){console.warn('문서를 넣지 못했어요',e);}}
 ui.busy='';redraw(`[data-yr-open="${id}"]`);showToast(n?`문서 ${n}개를 보관함에 넣었어요.`:'문서를 넣지 못했어요.');
}
root.TeskYearly={html,CLICK,FORM,change:x=>{if(!('yrUp' in x.dataset))return false;const l=[...x.files];x.value='';if(l.length)upload(x.dataset.yrUp,l);return true;},input:()=>{},reset:()=>{ui.open='';}};
})(window);
