/* 교육과정 화면: 한 해 일정 · 시수 · 기초시간표 · 1년 시간표 · 창체 활동 (진도표와 주간학습안내 = tesk-progress.js, 범교과 = tesk-cross.js, 수업 제안 = tesk-lesson.js)
   계산 = curriculum-core.js. 저장은 업무와 같은 자리(users/{선생님}/work, tesk-work.js)를 쓴다.
     cur-<학년도>  opt(학년, 전담 과목, 목표 수업일수, 동아리 이름) plan(과목별 학기 시수) b1·b2(기초시간표와 요일별 교시) l…(단축·연장) e…(수업에 넣은 행사) c…(손으로 고친 칸) fit(시수 맞추기로 옮긴 칸)
   개학·방학, 쉬는 날, 학교 행사는 여기에 따로 두지 않고 1년 흐름도(TeskFlow.school)의 것을 함께 쓴다.
   1년 시간표는 저장하지 않고 늘 위의 것으로 다시 만든다. */
(function(root){
'use strict';
const C=root.CurriculumCore,F=root.FlowCore,W=root.WorkCore,A=()=>root.TeskWork.api,S=()=>root.TeskFlow.school,h=v=>escHtml(String(v??''));
const TABS=[['days','① 한 해 일정'],['plan','② 시수'],['base','③ 기초시간표'],['year','④ 1년 시간표'],['ch','⑤ 창체 활동'],['prog','⑥ 진도표'],['cross','⑦ 범교과'],['week','⑧ 주간학습안내'],['idea','⑨ 수업 제안']],HOURS={1:[5,5,4,5,4],3:[5,6,5,5,5],5:[6,6,5,6,6]};
const ui={year:0,tab:'',month:'',day:'',brush:'',ev:null,from:'',undo:null,planUndo:null,more:false,ai:'',open:''},DAYS_GOAL=190;
let host=null,memo=null,timer=0,made=new Map();
const thisYear=()=>W.schoolYear(A().today()),docOf=y=>'cur-'+y,rows=(y=ui.year)=>A().rows(docOf(y)),row=(id,y)=>rows(y).find(r=>r.id===id);
const strip=({id,u,...v})=>v,put=(e,y=ui.year)=>{A().put(docOf(y),'cur',e,y);memo=null;made.clear();};
const mdw=F.mdw,span=x=>mdw(x.date)+(x.to&&x.to!==x.date?' ~ '+mdw(x.to):''),signed=n=>n>0?'+'+n:n<0?'−'+-n:'0',thousand=n=>n.toLocaleString('ko-KR');
const G=()=>root.TeskProgress;
const active=()=>host&&document.getElementById('page-curriculum')?.classList.contains('active');
const typing=()=>host&&host.contains(document.activeElement)&&/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName);

/* ── 자료 ── 화면 하나를 그리는 동안 여러 번 쓰므로 묶어 둔다 */
function data(){
 if(memo)return memo;
 const y=ui.year,R=rows(y),opt=R.find(r=>r.id==='opt'),grade=+opt?.grade||0,sch=S().get(y),b=[1,2].map(n=>R.find(r=>r.id==='b'+n)||{}),json=s=>{try{return JSON.parse(s||'{}');}catch(_e){return {};}};
 const base=b.map(x=>C.DAYS.map((_,w)=>String(x['d'+w]||'').split('|'))),hours=b.map(x=>C.DAYS.map((_,w)=>+x.h?.[w]||0)),plan=json(R.find(r=>r.id==='plan')?.m),fit=json(R.find(r=>r.id==='fit')?.m);
 const lens=R.filter(r=>r.k==='l').sort((a,b)=>String(a.at||'').localeCompare(b.at||'')),evs=R.filter(r=>r.k==='e').map(e=>({...e,ps:String(e.ps||'').split(',').map(Number).filter(Boolean)})).sort((a,b)=>a.date.localeCompare(b.date)),chg=Object.fromEntries(R.filter(r=>r.k==='c').map(r=>[C.key(r.d,r.p),r.s]));
 const need=C.needMarks(sch.marks),days=C.schoolDays({year:y,marks:sch.marks,days:sch.days}),sched=C.build({days,base,hours,lens,evs,fit,chg}),t=C.tally(sched),filled=base.some(s=>s.some(d=>d.some(Boolean)));
 const list=grade?C.subjects(grade):[],cmp=C.compare(plan,t,list),total=C.planTotal(plan),now=C.sum(t.map(C.haveTotal)),empty=(t[0]['']||0)+(t[1]['']||0),lock=String(opt?.lock||'').split('|').filter(Boolean);
 return memo={y,goal:+opt?.days||DAYS_GOAL,opt,grade,sch,need,days,base,hours,plan,fit,lens,evs,chg,sched,t,cmp,total,now,empty,lock,filled,list,picks:[...list.flatMap(s=>s===C.CH?[...C.AREAS,C.CH]:[s])]};
}
const options=(list,v)=>list.map(([k,l])=>`<option value="${h(k)}" ${String(k)===String(v)?'selected':''}>${h(l)}</option>`).join('');
const btn=(k,v,l,c='btn btn-secondary',more='')=>`<button type="button" class="${c}" data-${k}="${h(v)}" ${more}>${l}</button>`;
const offBy=d=>d.cmp.filter(x=>!x.area&&(x.diff[0]||x.diff[1]));

/* ── 틀 ── */
function open(){
 host=document.getElementById('curriculum-host');if(!host)return;A().ready();A().pull();
 if(!ui.year){const y=thisYear(),m=+A().today().slice(5,7);ui.year=!row('opt',y)&&(m>=11||m<3)?y+1:y;}   // 11월부터는 새 학년도를 짜는 때. 올해 것을 이미 짰으면 올해
 memo=null;if(!ui.tab){const d=data();ui.tab=!d.need.length&&d.filled?'year':d.need.length||!d.total?'days':'base';}
 render();
}
function changed(what){drawStatus();if(what!=='data')return;memo=null;made.clear();clearTimeout(timer);timer=setTimeout(()=>{if(active()&&!ui.day&&!typing())render();},250);}
function drawStatus(){
 const el=document.getElementById('cu-status');if(!el)return;const s=root.TeskWork.store().status();
 const [c,t]=!s.localOk?['bad','이 기기에 저장할 자리가 부족해요.']:s.state==='saving'?['','저장하는 중…']:s.pending?['warn','이 기기에 저장했어요. 연결되면 서버에도 올려요.']:s.pulled||s.lastSaved?['ok','서버까지 저장됨']:['',''];
 el.className='ev-status '+c;el.textContent=t;
}
/* 칸을 고친 바로 뒤에 다시 그리면, 그때 누르던 단추나 옮겨 가던 칸이 사라진다. 누르기가 끝난 뒤에 그리고, 지금 있는 칸에 머문다 */
let hold=false,wait=null,pressing=false;
const selOf=el=>{if(!el||!host?.contains(el))return '';const q=v=>String(v).replace(/["\\]/g,'\\$&'),a=[...el.attributes].find(a=>a.name.startsWith('data-cu-'));return a?`[${a.name}="${q(a.value)}"]`:el.name&&el.form?`[data-cu-form="${q(el.form.dataset.cuForm)}"] [name="${q(el.name)}"]`:'';};
function flush(){if(!wait||pressing)return;const f=wait.focus,el=document.activeElement,s=selOf(el);wait=null;if(!active())return;keepEv();render(s||f);if(el?.type==='number'&&s&&s!==f)host.querySelector(s)?.select();}
document.addEventListener('pointerdown',()=>{pressing=true;},true);
['pointerup','pointercancel'].forEach(t=>document.addEventListener(t,()=>setTimeout(()=>{pressing=false;flush();}),true));
function render(focus){
 if(!host)return;if(hold){wait={focus};return;}wait=null;const box=host.closest('.content'),top=box?.scrollTop;memo=null;made.clear();const d=data(),y=thisYear();
 host.innerHTML=`<div class="ev-top"><label>학년도 <select data-cu-year>${options([...new Set([y+1,y,ui.year,...A().years()])].sort((a,b)=>b-a).map(v=>[v,v]),ui.year)}</select></label>${d.grade?`<label>학년 <select data-cu-grade>${options([1,2,3,4,5,6].map(g=>[g,g+'학년']),d.grade)}</select></label>`:''}<span id="cu-status" class="ev-status" role="status"></span></div>
 ${d.grade?`${sumHtml(d)}<div class="file-tabs" role="tablist" aria-label="교육과정 메뉴">${TABS.map(([k,l])=>`<button type="button" class="file-tab ${ui.tab===k?'active':''}" role="tab" aria-selected="${ui.tab===k}" data-cu-tab="${k}">${l}</button>`).join('')}</div><div id="cu-body">${{days:daysHtml,plan:planHtml,base:baseHtml,year:yearHtml,ch:chHtml,...G()?.TABS}[ui.tab](d)}</div>${ui.day?sheetHtml(d):''}`:startHtml()}`;
 bind();drawStatus();if(box&&top!=null)box.scrollTop=top;if(focus)host.querySelector(focus)?.focus();
}
function startHtml(){
 const old=[ui.year-1,ui.year+1,ui.year-2].find(y=>row('opt',y));
 return `<div class="ev-empty"><b>${ui.year}학년도 교육과정을 시작할까요?</b><p>학년을 고르면 나라에서 정한 기준 시수를 채워 드려요. 시간표와 학사일정을 넣으면 1년 시간표와 모자란 시수가 바로 나와요.</p><div class="cu-row center">${[1,2,3,4,5,6].map(g=>btn('cu-start',g,g+'학년')).join('')}</div>${old?`<p>${btn('cu-copy',old,old+'학년도 시수와 기초시간표 가져오기','btn btn-primary')}</p>`:''}</div>`;
}
function sumHtml(d){
 const n=C.countDays(d.days),days=n[0].n+n[1].n,gap=d.now-d.total,say=d.need.length?['warn','먼저 적어 주세요: '+d.need.join(', ')]:!d.filled?['warn','기초시간표를 짜면 모자란 시수가 나와요.']:!d.total?['warn','시수 계획을 적어 주세요.']:gap<0?['bad',`계획보다 ${-gap}시간 모자라요`]:offBy(d).length?['warn',`합계는 ${gap?gap+'시간 많아요':'맞아요'}. 과목 ${offBy(d).length}개의 시수가 달라요`]:['ok','모든 과목의 시수가 계획과 맞아요'];
 return `<div class="cu-sum"><div><small>수업일수</small><b>${days}일</b><span>1학기 ${n[0].n} · 2학기 ${n[1].n}</span>${d.need.length?'':`<em class="${days<d.goal?'lo':''}">${goalSay(days,d.goal)}</em>`}</div><div><small>시간표</small><b>${thousand(d.now)}시간</b><span>계획 ${thousand(d.total)}시간</span></div><p class="${say[0]}" role="status">${h(say[1])}</p></div>`;
}

const goalSay=(n,g)=>n<g?`목표 ${g}일보다 ${g-n}일 모자라요`:n>g?`목표 ${g}일보다 ${n-g}일 많아요`:`목표 ${g}일과 같아요`;

/* ── ① 한 해 일정 ── */
const LEN=[['by-1','한 시간 줄이기'],['by-2','두 시간 줄이기'],...[1,2,3,4,5,6,7].map(n=>['n'+n,n+'교시까지']),['by1','한 시간 늘리기']],lenName=l=>l.n!=null?l.n+'교시까지':Math.abs(l.by)+'시간 '+(l.by<0?'줄이기':'늘리기');
function daysHtml(d){
 const n=C.countDays(d.days),H=F.holidaysOf(d.y),evOf=s=>d.evs.find(e=>e.src===s.id),list=[...d.sch.items.map(s=>({...s,ev:evOf(s)})),...d.evs.filter(e=>!d.sch.items.some(s=>s.id===e.src)).map(e=>({id:'',date:e.date,to:e.to,what:e.name,ev:e}))].sort((a,b)=>a.date.localeCompare(b.date)),shown=ui.more?list:list.filter(x=>x.ev||ui.ev?.src===x.id&&x.id);
 return `<section class="cu-card"><h3>개학과 방학</h3><p class="wk-dim">학사일정표 파일을 넣으면 저절로 채워져요. 업무의 「흐름도」와 같은 일정이라 한 번만 넣으면 돼요.</p>
  <div class="ev-grid">${F.MARKS.map(([k,l])=>`<label>${l}${k==='open3'||k==='end'?' (있으면)':''}<input type="date" data-cu-mark="${k}" value="${h(d.sch.marks[k]||'')}"></label>`).join('')}</div>
  <div class="ev-actions"><label class="btn btn-secondary ev-file">학사일정표 파일 넣기<input type="file" data-cu-cal accept=".hwp,.hwpx,.hwtx,.xlsx,.docx,.pdf,.txt"></label></div></section>
 <section class="cu-card"><h3>수업일수 <b>${n[0].n+n[1].n}일</b></h3><div class="cu-row"><label>한 해 목표 <input type="number" inputmode="numeric" min="1" max="260" class="cu-num" data-cu-goal value="${d.goal}">일</label>${d.need.length?'':`<b class="${n[0].n+n[1].n<d.goal?'cu-lo':''}">${goalSay(n[0].n+n[1].n,d.goal)}</b>`}</div><p class="wk-dim">합계 옆의 −와 +를 누르면 방학식(2학기는 학기 마지막 날)이 앞뒤로 옮겨져 수업일이 하루씩 바뀌어요.</p><div class="cu-scroll"><table class="cu-t"><thead><tr><th></th>${C.DAYS.map(x=>`<th>${x}</th>`).join('')}<th>합계</th></tr></thead><tbody>${n.map((x,i)=>`<tr><th>${i+1}학기</th>${x.w.map(v=>`<td>${v}</td>`).join('')}<td><span class="cu-pm in">${btn('cu-dayn',(i+1)+'|-1','−','',`aria-label="${i+1}학기 수업일 하루 줄이기" ${x.n<2?'disabled':''}`)}<b>${x.n}</b>${btn('cu-dayn',(i+1)+'|1','+','',`aria-label="${i+1}학기 수업일 하루 늘리기" ${x.n?'':'disabled'}`)}</span></td></tr>`).join('')}</tbody></table></div></section>
 <div class="cu-two"><section class="cu-card"><h3>쉬는 날</h3><p class="wk-dim">${H.none.length?`${H.none.join('년, ')}년 공휴일은 아직 확인하지 못했어요. 쉬는 날을 직접 적어 주세요.`:'공휴일과 대체공휴일은 넣어 두었어요.'}${H.soon.length?` ${H.soon[0]}년 1~2월은 정부 발표 전 자료예요.`:''} 재량휴업일만 적어 주세요.</p>
  <ul class="cu-list">${d.sch.days.map(r=>`<li><span>${h(span(r))} ${h(r.name)}</span>${r.id?btn('cu-unrest',r.id,'빼기','ev-link'):'<small>학사일정표</small>'}</li>`).join('')}</ul>
  <form class="cu-row" data-cu-form="rest"><input type="date" name="date" aria-label="쉬는 날" required><select name="name" aria-label="쉬는 까닭"><option>재량휴업일</option><option>임시공휴일</option><option>개교기념일</option></select><button class="btn btn-secondary">더하기</button></form></section>
 <section class="cu-card"><h3>단축 · 연장 수업</h3><p class="wk-dim">방학 앞처럼 교시 수가 달라지는 날이에요.</p>
  <ul class="cu-list">${d.lens.slice().sort((a,b)=>a.date.localeCompare(b.date)).map(l=>`<li><span>${h(span(l))} <b>${lenName(l)}</b></span>${btn('cu-del',l.id,'빼기','ev-link')}</li>`).join('')}</ul>
  <form class="cu-row" data-cu-form="len"><input type="date" name="date" aria-label="첫날" required><span>부터</span><input type="date" name="to" aria-label="끝나는 날(하루면 비워 두기)"><span>까지</span><select name="len" aria-label="교시">${options(LEN,'')}</select><button class="btn btn-secondary">더하기</button></form></section></div>
 <section class="cu-card"><h3>학교 행사 <small>수업에 넣은 것 ${d.evs.length}개</small></h3><p class="wk-dim">현장체험학습이나 생존수영처럼 수업 대신 하는 행사를 몇 교시인지 정하면 시수에 바로 반영돼요.</p>
  ${ui.ev?evForm(d):''}<ul class="cu-list">${shown.map(x=>`<li><span>${h(span(x))} <b>${h(x.what)}</b>${x.ev?` <small>${h(evSay(x.ev))}</small>`:''}</span><span class="cu-acts">${x.ev?btn('cu-evedit',x.ev.id,'고치기','ev-link')+btn('cu-del',x.ev.id,'빼기','ev-link'):btn('cu-evnew',x.id,'수업에 넣기','ev-link')}</span></li>`).join('')}</ul>
  <div class="ev-actions">${ui.ev?'':btn('cu-evnew','','행사 직접 넣기')}${d.sch.items.some(s=>!evOf(s))?btn('cu-more','',ui.more?'넣은 것만 보기':`학사일정의 행사 ${d.sch.items.filter(s=>!evOf(s)).length}개 더 보기`):''}</div></section>`;
}
const runs=ps=>{const o=[];ps.slice().sort((a,b)=>a-b).forEach(p=>{const l=o[o.length-1];if(l&&p===l[1]+1)l[1]=p;else o.push([p,p]);});return o.map(([a,b])=>a===b?a:a+'~'+b).join(', ')+'교시';};
const evSay=e=>(e.ps.length?runs(e.ps):'교시를 정하지 않음')+', '+(e.s||'과목은 그대로');
function evForm(d){
 const e=ui.ev;return `<form class="cu-ev" data-cu-form="ev"><div class="cu-row"><label>행사 이름<input name="name" value="${h(e.name)}" maxlength="40" required></label><label>날짜<input type="date" name="date" value="${h(e.date)}" required></label><label>끝나는 날<input type="date" name="to" value="${h(e.to)}"></label><label>과목<select name="s">${options([['','과목은 그대로'],...d.picks.map(s=>[s,s])],e.s)}</select></label></div>
 <div class="cu-row" role="group" aria-label="몇 교시"><span>교시</span>${Array.from({length:C.MAXP},(_,i)=>btn('cu-evp',i+1,i+1,'cu-p',`aria-pressed="${e.ps.includes(i+1)}" aria-label="${i+1}교시"`)).join('')}</div><div class="cu-row"><button class="btn btn-primary">${e.id?'고친 것 저장':'수업에 넣기'}</button>${btn('cu-evoff','','그만두기')}</div></form>`;
}

/* ── ② 시수 ── */
function planHtml(d){
 const std=C.stdOf(d.grade),group=s=>std.groups.find(g=>g[0][0]===s),cell=(s,i)=>`<td><input type="number" inputmode="numeric" min="0" max="400" data-cu-plan="${h(s)}|${i}" value="${d.plan[s]?.[i]??''}" aria-label="${h(s)} ${i+1}학기 시수"></td>`,dif=n=>`<td class="${n<0?'lo':n>0?'hi':'eq'}">${d.filled?signed(n):'·'}</td>`,cmp=s=>d.cmp.find(x=>x.s===s);
 const line=s=>{const c=cmp(s)||{have:[0,0],diff:[0,0]},g=group(s),area=C.AREAS.includes(s);return `<tr class="${area?'area':''}"><th>${h(s)}</th>${cell(s,0)}${cell(s,1)}<td><b>${C.year1(d.plan,s)}</b></td><td class="dim">${g?`${g[1]/2}${g[0].length>1?`<small>${h(g[0].join('+'))}</small>`:''}`:''}</td><td>${d.filled?c.have[0]+c.have[1]:'·'}</td>${dif(c.diff[0])}${dif(c.diff[1])}<td>${area||s===C.CH||s===C.OWN?'':`<label class="cu-lock"><input type="checkbox" data-cu-lock="${h(s)}" ${d.lock.includes(s)?'checked':''} aria-label="${h(s)} 전담"></label>`}</td></tr>`;};
 const notes=C.checkPlan(d.grade,d.plan);
 return `<section class="cu-card"><h3>과목별 시수</h3><p class="wk-dim">${d.grade<3?'1~2':d.grade<5?'3~4':'5~6'}학년의 과목과 기준이에요. 학교마다 다르니 우리 학교 시수로 고치거나, 시수표 파일을 넣으면 그대로 채워져요. 맨 아래 합계를 고치면 과목마다 비율대로 나눠 드려요. 전담을 켠 과목은 「시수 맞추기」에서 자리를 옮기지 않아요.</p>
 <div class="cu-scroll"><table class="cu-t plan"><thead><tr><th>과목</th><th>1학기</th><th>2학기</th><th>한 해</th><th>기준</th><th>시간표</th><th>1학기 차이</th><th>2학기 차이</th><th>전담</th></tr></thead><tbody>${d.list.flatMap(s=>s===C.CH?[line(s),...C.AREAS.map(line)]:[line(s)]).join('')}
 <tr class="tot"><th>합계</th>${[1,2].map(s=>`<td><input type="number" inputmode="numeric" min="0" max="999" data-cu-total="${s}" value="${C.planTotal(d.plan,s)}" aria-label="${s}학기 시수 합계"></td>`).join('')}<td><b>${thousand(d.total)}</b></td><td class="dim">${std.total/2}</td><td>${d.filled?thousand(d.now):'·'}</td>${[0,1].map(i=>dif(C.haveTotal(d.t[i])-C.planTotal(d.plan,i+1))).join('')}<td></td></tr></tbody></table></div>
 <p class="wk-dim">기준은 교육부 고시의 두 해 시수를 반으로 나눈 값이에요. 창체 영역 세 칸은 비워 두어도 돼요.</p><div class="ev-actions"><label class="btn btn-primary ev-file">시수표 파일 넣기<input type="file" data-cu-planfile accept=".hwp,.hwpx,.hwtx,.xlsx,.docx"></label>${btn('cu-pghwp','plan','시수표 한글 파일로 받기')}</div>${ui.planUndo?.y===d.y?`<div class="cu-row">${btn('cu-planundo','','바꾸기 전으로 되돌리기')}</div>`:''}</section>
 ${notes.length?`<section class="cu-card"><h3>살펴볼 것</h3><ul class="cu-notes">${notes.map(n=>`<li class="${n.t}">${n.t==='warn'?'<b>확인</b>':'<b>참고</b>'} ${h(n.text)}</li>`).join('')}</ul></section>`:''}`;
}

/* ── ③ 기초시간표 ── */
function baseHtml(d){
 const brush=d.picks.includes(ui.brush)?ui.brush:'';
 const grid=i=>{const max=Math.max(1,...d.hours[i]),wk=C.weekly(d.base[i],d.hours[i]),blank=wk['']||0;return `<section class="cu-card"><h3>${i+1}학기 <small>한 주 ${C.sum(d.hours[i])}시간${blank?` · 빈 칸 ${blank}개`:''}</small></h3><div class="cu-scroll"><table class="cu-g"><thead><tr><th></th>${C.DAYS.map((x,w)=>`<th>${x}<span class="cu-pm">${btn('cu-hour',i+'|'+w+'|-1','−','',`aria-label="${x}요일 한 시간 줄이기" ${d.hours[i][w]<1?'disabled':''}`)}${btn('cu-hour',i+'|'+w+'|1','+','',`aria-label="${x}요일 한 시간 늘리기" ${d.hours[i][w]>=C.MAXP?'disabled':''}`)}</span></th>`).join('')}</tr></thead><tbody>${Array.from({length:max},(_,p)=>`<tr><th>${p+1}</th>${C.DAYS.map((x,w)=>p<d.hours[i][w]?`<td>${btn('cu-cell',i+'|'+w+'|'+p,h(d.base[i][w][p]||'')||'<i>비어 있음</i>','cu-c'+(d.base[i][w][p]?'':' blank'),`aria-label="${i+1}학기 ${x}요일 ${p+1}교시 ${h(d.base[i][w][p]||'비어 있음')}"`)}</td>`:'<td class="none"></td>').join('')}</tr>`).join('')}</tbody></table></div><p class="cu-week">${Object.entries(wk).filter(([s])=>s).map(([s,n])=>`<span>${h(s)} <b>${n}</b></span>`).join('')}</p></section>`;};
 return `<div class="cu-brush" role="group" aria-label="넣을 과목"><p>과목을 고르고 시간표 칸을 누르세요.</p><div class="cu-row">${d.picks.map(s=>btn('cu-brush',s,h(s),'cu-b',`aria-pressed="${brush===s}"`)).join('')}${btn('cu-brush','-','지우기','cu-b',`aria-pressed="${ui.brush==='-'}"`)}</div></div>
 <div class="cu-two">${grid(0)}${grid(1)}</div>
 <div class="ev-actions">${btn('cu-same','','2학기를 1학기와 같게')}<label class="btn btn-secondary ev-file">시간표 파일에서 가져오기<input type="file" data-cu-tt accept=".hwp,.hwpx,.hwtx,.xlsx,.docx"></label></div><p class="wk-dim">파일은 월~금이 가로로 놓인 표면 읽어요. 스쿨마스터에서 한글로 받은 시간표도 넣을 수 있어요.</p>`;
}

/* ── ④ 1년 시간표 ── */
function yearHtml(d){
 if(d.need.length||!d.filled)return `<div class="ev-empty"><b>아직 1년 시간표를 만들 수 없어요</b><p>${d.need.length?'개학과 방학식 날짜를 먼저 적어 주세요.':'기초시간표를 먼저 짜 주세요.'}</p>${btn('cu-tab',d.need.length?'days':'base',d.need.length?'한 해 일정으로':'기초시간표로','btn btn-primary')}</div>`;
 const M=C.months(d.sched),today=A().today();if(!M.includes(ui.month))ui.month=M.includes(today.slice(0,7))?today.slice(0,7):M[0];
 const off=offBy(d),by=new Map(d.sched.map(x=>[x.d,x])),from=ui.from||(d.days[0]?.d<today&&today<=d.days[d.days.length-1].d?today:d.days[0]?.d||'');
 const wk=mon=>{const ds=C.DAYS.map((_,w)=>C.add(mon,w)),max=Math.max(...ds.map(x=>by.get(x)?.cells.length||0));return `<table class="cu-w"><thead><tr><th></th>${ds.map((x,w)=>{const v=by.get(x),why=v?'':F.holiday(x)||d.sch.days.find(r=>r.date<=x&&x<=(r.to||r.date))?.name||'';return `<th class="${x===today?'today':''}">${v?btn('cu-day',x,`${C.DAYS[w]} ${+x.slice(8)}`,'',`aria-label="${h(mdw(x))} 고치기"`):`${C.DAYS[w]} ${+x.slice(8)}`}${v&&v.evs.length?`<small title="${h(v.evs.map(e=>e.name).join(', '))}">${h(v.evs[0].name)}</small>`:why?`<small class="rest">${h(why)}</small>`:''}</th>`;}).join('')}</tr></thead><tbody>${Array.from({length:max},(_,p)=>`<tr><th>${p+1}</th>${ds.map(x=>{const v=by.get(x),c=v?.cells[p];if(!v)return '<td class="rest"></td>';if(!c)return `<td class="${p<v.norm?'cut':'none'}"></td>`;return `<td class="${c.ev?'ev':c.from!=='base'?'mv':''}${c.s?'':' blank'}" title="${h((c.s||'비어 있음')+(c.name?' · '+c.name:''))}">${h(C.SHORT[c.s]||c.s||'?')}</td>`;}).join('')}</tr>`).join('')}</tbody></table>`;};
 return `<section class="cu-card"><h3>시수 맞추기</h3><p class="wk-dim">남는 과목의 시간을 모자란 과목으로 고르게 옮겨요. 행사, 전담 과목, 손으로 고친 칸은 그대로 두어요.</p>
 <div class="cu-row"><label>이 날부터 <input type="date" data-cu-from value="${h(from)}"></label>${btn('cu-fit',from,'시수 맞추기','btn btn-primary',d.total?'':'disabled')}${ui.undo&&ui.undo.y===d.y?btn('cu-undo','','되돌리기'):''}${Object.keys(d.fit).length?btn('cu-unfit','','기초시간표대로 돌리기'):''}</div>
 ${off.length?`<p class="cu-off">${off.map(x=>`<span>${h(x.s)} ${x.diff.map((n,i)=>n?`${i+1}학기 <b class="${n<0?'lo':'hi'}">${signed(n)}</b>`:'').filter(Boolean).join(' ')}</span>`).join('')}</p>${d.now<d.total&&Object.keys(d.fit).length?`<p class="wk-dim">수업 시간이 모두 ${d.total-d.now}시간 모자라요. 교시를 늘리거나 시수 계획을 줄이면 맞아요.</p>`:''}`:''}</section>
 <div class="cu-months" role="group" aria-label="달">${M.map(m=>btn('cu-month',m,+m.slice(5)+'월','cu-b',`aria-pressed="${m===ui.month}"`)).join('')}</div>
 <p class="cu-key"><span class="mv">기초시간표와 다름</span><span class="ev">행사</span><span class="cut">단축</span><span class="rest">쉬는 날</span><em>날짜를 누르면 그날을 고칠 수 있어요.</em></p><div class="cu-weeks">${C.weeks(d.sched,ui.month).map(wk).join('')}</div>`;
}
/* ── ⑤ 창체 활동 ── 학생 기록의 「활동 표」(tesk-phrases.js)와 같은 것을 보여 준다 */
const CAT=[['auto','자율·자치'],['club','동아리'],['career','진로']],X=()=>root.TeskPhrases?.forCurriculum;
function chHtml(d){
 const L=X()?.list(d.y)||[],none=L.filter(a=>!a.n),sents=a=>a.n?`<details class="cu-sent" ${ui.open===a.name?'open':''} data-cu-open="${h(a.name)}"><summary>만든 문장 ${a.n}개 보기</summary>${a.views.filter(v=>v.s.length).map(v=>`<h5>${h(v.name)}</h5><ul>${v.s.map(s=>`<li>${h(s)}</li>`).join('')}</ul>`).join('')}</details>`:'';
 const evs=a=>a.evs.map(id=>d.evs.find(e=>e.id===id)).filter(Boolean),one=a=>`<li class="cu-act"><div class="cu-acth"><b>${h(a.name)}</b><span>${a.date?h(a.date.length>7?mdw(a.date):+a.date.slice(5)+'월'):'날짜 없음'}${a.hours?` · ${a.hours}시간`:''}</span>${evs(a).map((e,i,l)=>btn('cu-evedit',e.id,l.length>1?h(mdw(e.date))+' 고치기':'고치기','ev-link')).join('')}${a.cur?'':btn('cu-chput',a.name,'시간표에 넣기','ev-link')+btn('cu-choff',a.name,'빼기','ev-link')}</div>
  <label class="cu-memo">한 일 <input data-cu-memo="${h(a.name)}" value="${h(a.memo)}" maxlength="300" placeholder="예: 모둠별로 갯벌 생물을 찾아 그리고 발표함"></label>
  <div class="cu-row">${btn('cu-ai',a.name,ui.ai===a.name?'만드는 중…':a.n?'다른 문장 25개 더':'AI로 문장 25개 만들기',a.n?'btn btn-secondary':'btn btn-primary',ui.ai?'disabled':'')}${a.n&&d.y===X().year()?btn('cu-many',a.name,'학생에게 넣기'):''}</div>${sents(a)}</li>`;
 return `<section class="cu-card"><h3>창체 활동</h3><p class="wk-dim">여기에 올린 활동은 학생 기록의 자율·자치, 동아리, 진로 특기사항에 저절로 나와요. 「한 일」을 적고 문장을 만들면 그 활동에 맞는 문장이 나와요. 문장은 직접 보신 학생에게만 골라 넣어 주세요.</p>
  ${ui.ev?evForm(d):''}<div class="ev-actions">${ui.ev?'':btn('cu-chnew','자율·자치','활동 올리기','btn btn-primary')}${btn('cu-chfile','','창체 계획 파일에서 찾기')}${none.length>1?btn('cu-aiall','',ui.ai?'만드는 중…':`문장 없는 활동 ${none.length}개 모두 만들기`,'btn btn-secondary',ui.ai?'disabled':''):''}</div></section>
 ${CAT.map(([k,area])=>{const l=L.filter(a=>a.cat===k),p=C.year1(d.plan,area),n=Math.round(C.sum(l.map(a=>a.hours))*10)/10;return `<section class="cu-card"><h3>${area} <small>${p?`계획 ${p}시간 · `:''}올린 활동 ${n}시간</small></h3>${k==='club'?`<div class="cu-row"><label>우리 반 동아리 이름 <input data-cu-club value="${h(d.opt?.club||'')}" maxlength="24" placeholder="예: 보드게임반"></label></div><p class="wk-dim">이름을 적으면 시간표의 동아리 시간이 모두 이 동아리로 모여요.</p>`:''}${l.length?`<ul class="cu-acts2">${l.map(one).join('')}</ul>`:'<p class="wk-dim">아직 올린 활동이 없어요.</p>'}<div class="ev-actions">${btn('cu-chnew',area,area+' 활동 더하기')}</div></section>`;}).join('')}`;
}
/* 글을 적는 중이면 다 적은 뒤에 다시 그린다 */
function later(){if(!active())return;if(typing()||ui.day)return setTimeout(later,600);render();}
async function makeAll(names){
 if(ui.ai||X().busy())return showToast('다른 문장을 만드는 중이에요. 잠시 뒤에 눌러 주세요.');const y=ui.year;let ok=0;
 for(const n of names){ui.ai=n;if(active()&&!typing())render();if(!await X().fill(n,y))break;ok++;ui.open=names.length===1?n:'';}
 ui.ai='';later();if(names.length>1)showToast(`활동 ${names.length}개 가운데 ${ok}개의 문장을 만들었어요.`);
}
/* 하루 고치기 */
function sheetHtml(d){
 const x=d.sched.find(x=>x.d===ui.day);if(!x){ui.day='';return '';}const i=d.sched.indexOf(x),evs=d.evs.filter(e=>e.date<=x.d&&x.d<=(e.to||e.date));
 return `<div class="ev-dim" data-cu-close></div><section class="ev-sheet cu-sheet" role="dialog" aria-modal="true" aria-label="${h(mdw(x.d))} 시간표"><header>${btn('cu-day',d.sched[i-1]?.d||'','‹','ev-nav',`aria-label="앞 수업일" ${i?'':'disabled'}`)}<h3>${h(mdw(x.d))}</h3>${btn('cu-day',d.sched[i+1]?.d||'','›','ev-nav',`aria-label="다음 수업일" ${d.sched[i+1]?'':'disabled'}`)}${btn('cu-close','','×','ev-nav','aria-label="닫기"')}</header>
 <ol class="cu-day">${x.cells.map((c,p)=>`<li><label><b>${p+1}교시</b><select data-cu-set="${p+1}">${options([['=','기초시간표대로'+(c.base?' ('+c.base+')':'')],...d.picks.map(s=>[s,s])],c.s||'=')}</select></label>${c.name?`<small>${h(c.name)}</small>`:''}${G()?.cellHtml(d,x,p+1,c)||''}</li>`).join('')}</ol>
 <label class="cu-len">이날은 <select data-cu-len>${options(Array.from({length:C.MAXP+1},(_,n)=>[n,n?n+'교시까지':'수업 없음']),x.cells.length)}</select></label>
 <div class="cu-row">${btn('cu-evday',x.d,'이날에 행사 넣기')}${btn('cu-rest',x.d,'재량휴업일로')}</div>${evs.length?`<ul class="cu-list">${evs.map(e=>`<li><span><b>${h(e.name)}</b> <small>${h(evSay(e))}</small></span>${btn('cu-del',e.id,'빼기','ev-link')}</li>`).join('')}</ul>`:''}</section>`;
}

/* ── 누르기 ── */
const saveBase=(i,v)=>{const d=data(),b={k:'b',h:d.hours[i].slice()};C.DAYS.forEach((_,w)=>{b['d'+w]=d.base[i][w].join('|');});put({['b'+(i+1)]:{...b,...v}});};
const delChg=(from,to,ps)=>Object.fromEntries(rows().filter(r=>r.k==='c'&&r.d>=from&&r.d<=(to||from)&&ps.includes(r.p)).map(r=>[r.id,{del:true}]));
const newEv=v=>({id:'',src:'',name:'',date:'',to:'',s:'자율·자치',ps:[],...v});
const keepEv=()=>{const f=host.querySelector('[data-cu-form=ev]');if(f&&ui.ev)Object.assign(ui.ev,Object.fromEntries(new FormData(f)));};
const CLICK={
 cuTab:v=>{ui.tab=v;ui.ev=null;render('[data-cu-tab="'+v+'"]');},
 cuStart:v=>{const g=+v,b={k:'b',h:HOURS[g<3?1:g<5?3:5]};put({opt:{k:'opt',grade:g},plan:{k:'plan',m:JSON.stringify(C.firstPlan(g))},b1:b,b2:b});ui.tab='days';render('[data-cu-tab=days]');},
 cuCopy:v=>{const e={};['opt','plan','b1','b2'].forEach(k=>{const r=row(k,+v);if(r)e[k]=strip(r);});put(e);ui.tab='days';render('[data-cu-tab=days]');showToast(v+'학년도 시수와 기초시간표를 가져왔어요.');},
 cuUnrest:v=>{S().unrest(ui.year,v);render();},
 cuDel:v=>{const r=row(v);if(!r)return;put({[v]:{del:true}});if(ui.ev?.id===v)ui.ev=null;render();showToast((r.name?'「'+r.name+'」을 ':'')+'뺐어요.');},
 cuMore:()=>{keepEv();ui.more=!ui.more;render('[data-cu-more]');},
 cuEvnew:v=>{const s=data().sch.items.find(s=>s.id===v);ui.ev=newEv(s?{src:s.id,name:s.what,date:s.date,to:s.to}:{});render();host.querySelector('.cu-ev')?.scrollIntoView({block:'center'});host.querySelector('.cu-ev input')?.focus();},
 cuEvedit:v=>{const e=data().evs.find(e=>e.id===v);if(!e)return;ui.ev=newEv({...e,ps:e.ps.slice()});render();host.querySelector('.cu-ev')?.scrollIntoView({block:'center'});host.querySelector('.cu-ev input')?.focus();},
 cuEvp:v=>{keepEv();const n=+v,p=ui.ev.ps;ui.ev.ps=p.includes(n)?p.filter(x=>x!==n):[...p,n];render('[data-cu-evp="'+v+'"]');},
 cuEvoff:()=>{ui.ev=null;render();},
 cuEvday:v=>{ui.day='';ui.tab='days';CLICK.cuEvnew('');ui.ev.date=v;render('.cu-ev input');},
 cuChnew:v=>{ui.ev=newEv({s:v});render();host.querySelector('.cu-ev')?.scrollIntoView({block:'center'});host.querySelector('.cu-ev input')?.focus();},
 cuChput:v=>{const a=X().list(ui.year).find(a=>a.name===v);if(!a)return;ui.ev=newEv({name:a.name,date:a.date.length>7?a.date:'',s:CAT.find(c=>c[0]===a.cat)[1]});render();host.querySelector('.cu-ev')?.scrollIntoView({block:'center'});host.querySelector('.cu-ev input')?.focus();},
 cuChoff:v=>{X().off(v,ui.year);render();showToast('「'+v+'」을 뺐어요. 만든 문장은 그대로 있어요.');},
 cuChfile:()=>root.TeskPhrases.openActs(root.RecordPhrases.AUTO,{y:ui.year,tab:'plan',done:render}),
 cuAi:v=>makeAll([v]),cuAiall:()=>makeAll(X().list(ui.year).filter(a=>!a.n).map(a=>a.name)),cuMany:v=>X().many(v,()=>render()),
 cuBrush:v=>{ui.brush=ui.brush===v?'':v;render('[data-cu-brush="'+v+'"]');},
 cuCell:v=>{const [i,w,p]=v.split('|').map(Number),d=data();if(!ui.brush)return showToast('넣을 과목을 먼저 골라 주세요.');const s=ui.brush==='-'||d.base[i][w][p]===ui.brush?'':ui.brush,list=Array.from({length:Math.max(d.hours[i][w],p+1)},(_,n)=>d.base[i][w][n]||'');list[p]=s;saveBase(i,{['d'+w]:list.join('|')});render('[data-cu-cell="'+v+'"]');},
 cuHour:v=>{const [i,w,n]=v.split('|').map(Number),H=data().hours[i].slice();H[w]=Math.max(0,Math.min(C.MAXP,H[w]+n));saveBase(i,{h:H});render('[data-cu-hour="'+v+'"]');},
 cuSame:()=>{const b=row('b1');if(data().base[1].some(x=>x.some(Boolean))&&!confirm('2학기 기초시간표를 1학기와 똑같이 바꿀까요?'))return;put({b2:strip(b)});render('[data-cu-same]');},
 cuDayn:v=>{const [sem,n]=v.split('|').map(Number),d=data(),m=C.shiftEnd({year:d.y,marks:d.sch.marks,days:d.sch.days},sem,n);if(!m)return showToast(n>0?'더 늘릴 날이 없어요. 다음 개학일을 먼저 늦춰 주세요.':'더 줄일 수 없어요.');
  Object.entries(m).forEach(([k,x])=>S().mark(d.y,k,x));render('[data-cu-dayn="'+v+'"]');const [k,x]=Object.entries(m)[0];showToast(F.MARKS.find(a=>a[0]===k)[1]+'을 '+mdw(x)+'로 옮겼어요.');},
 cuPlanundo:()=>{const u=ui.planUndo;ui.planUndo=null;if(u)put({plan:{k:'plan',m:u.m}});render('[data-cu-planfile]');},
 cuMonth:v=>{ui.month=v;render('[data-cu-month="'+v+'"]');},
 cuDay:v=>{if(!v)return;ui.day=v;render('.cu-sheet [data-cu-close]');},
 cuClose:()=>{const v=ui.day;ui.day='';render('[data-cu-day="'+v+'"]');},
 cuRest:v=>{if(!confirm(mdw(v)+'을 재량휴업일로 바꿀까요? 그날 수업은 시수에서 빠져요.'))return;S().rest(ui.year,{date:v,name:'재량휴업일'});ui.day='';render();},
 cuFit:v=>{const d=data(),r=C.balance({sched:d.sched,plan:d.plan,fit:d.fit,from:v||d.days[0]?.d||'',lock:d.lock});ui.undo={y:d.y,m:JSON.stringify(d.fit)};ui.from=v;put({fit:{k:'fit',m:JSON.stringify(r.fit)}});render('[data-cu-fit]');const lack=C.sum([1,2].flatMap(s=>Object.values(r.lack[s])));showToast(r.moved?`시간표 ${r.moved}칸을 옮겨 시수를 맞췄어요.${lack?` ${lack}시간은 칸이 모자라 남았어요.`:''}`:'옮길 칸이 없어요.');},
 cuUndo:()=>{const u=ui.undo;ui.undo=null;if(u)put({fit:{k:'fit',m:u.m}});render('[data-cu-fit]');showToast('맞추기 전으로 되돌렸어요.');},
 cuUnfit:()=>{ui.undo={y:ui.year,m:JSON.stringify(data().fit)};put({fit:{k:'fit',m:'{}'}});render('[data-cu-fit]');showToast('옮긴 칸을 기초시간표대로 돌렸어요.');}
};
const FORM={
 rest:v=>{S().rest(ui.year,{date:v.date,name:v.name});render('[data-cu-form=rest] input');},
 len:v=>{if(v.to&&v.to<v.date)return showToast('끝나는 날이 첫날보다 빨라요.');const by=v.len.startsWith('by'),n=+v.len.replace(/^(by|n)/,'');put({[W.uid('l')]:{k:'l',date:v.date,to:v.to===v.date?'':v.to,at:new Date().toISOString(),...(by?{by:n}:{n})}});render('[data-cu-form=len] input');},
 ev:v=>{const e=ui.ev;if(v.to&&v.to<v.date)return showToast('끝나는 날이 첫날보다 빨라요.');if(!e.ps.length)return showToast('몇 교시에 하는지 골라 주세요.');const to=v.to===v.date?'':v.to;
  put({...delChg(v.date,to,e.ps),[e.id||W.uid('e')]:{k:'e',src:e.src,name:v.name.trim(),date:v.date,to,ps:e.ps.slice().sort((a,b)=>a-b).join(','),s:v.s}});ui.ev=null;render();
  const hit=data().days.some(x=>x.d>=v.date&&x.d<=(to||v.date));showToast(hit?'「'+v.name.trim()+'」을 수업에 넣었어요.':'넣었어요. 그날은 수업이 없는 날이라 시수에는 들어가지 않아요.');}
};
async function readFile(x,work){
 const f=x.files?.[0];x.value='';if(!f)return;showToast('파일을 읽는 중이에요…');
 try{const r=await root.WorkFiles.read(f,{lines:true});work({name:f.name,text:String(r.text||''),tables:r.tables||[]});}
 catch(e){console.warn('파일을 읽지 못했어요',e);showToast(/암호/.test(e?.message)?'암호가 걸린 파일이라 읽지 못했어요.':'파일을 읽지 못했어요. 다른 형식으로 저장해 넣어 주세요.');}
}
function takeCal(src){
 const y=ui.year,t={today:A().today()},named=F.calendarNamed(src.name);
 // 학급교육과정처럼 긴 문서는 그 속의 학사일정표만 읽는다
 const inside=named?[]:F.embedded(src,t),c=inside.find(c=>c.year===y)||inside[0]||(named||src.text.length<20000?F.readCalendar(src,t):{items:[]});if(!c.items.length)return showToast('이 파일에서 학사일정을 찾지 못했어요. 개학과 방학식 날짜를 직접 적어 주세요.');
 if(c.year!==y&&inside.length)return showToast(`이 파일에는 ${c.year}학년도 학사일정이 들어 있어요. 위에서 학년도를 ${c.year}로 바꾸고 넣어 주세요.`);
 if(c.year!==y&&!confirm(`이 파일은 ${c.year}학년도 학사일정 같아요. ${y}학년도에 넣을까요?`))return;
 const use=c.year===y||inside.length?c:F.readCalendar(src,{...t,year:y}),n=S().file(y,{...use,name:src.name});render();const need=data().need;showToast(`학교 일정 ${n}개를 넣었어요.${need.length?' 직접 적어 주세요: '+need.join(', '):''}`);
}
/* 학교에서 만든 시수표 */
function takePlan(src){
 const d=data(),r=C.readPlanTable(src.tables,d.grade);if(!r)return showToast(`이 파일에서 ${d.grade}학년 시수표를 찾지 못했어요. 과목이 세로로, 1학기와 2학기가 가로로 적힌 표인지 확인해 주세요.`);
 const miss=d.list.filter(s=>s!==C.OWN&&!r.plan[s]),plan={...d.plan};C.AREAS.forEach(a=>{delete plan[a];});Object.assign(plan,r.plan);ui.planUndo={y:d.y,m:JSON.stringify(d.plan)};put({plan:{k:'plan',m:JSON.stringify(plan)}});render('[data-cu-planundo]');
 showToast(`시수표를 넣었어요. 한 해 ${thousand(C.planTotal(plan))}시간이에요.${r.half?' 학기가 나뉘어 있지 않아 반씩 나눴어요.':''}${miss.length?' 파일에 없던 과목은 그대로 두었어요: '+miss.join(', '):''}`);
}
function takeTable(src){
 const r=C.readTimetable(src.tables);if(!r.length)return showToast('이 파일에서 시간표를 찾지 못했어요. 월~금이 가로로 놓인 표인지 확인해 주세요.');
 if(data().filled&&!confirm('지금 기초시간표를 파일의 것으로 바꿀까요?'))return;
 const e={};[r[0],r[1]||r[0]].forEach((t,i)=>{const b={k:'b',h:t.hours};t.base.forEach((d,w)=>{b['d'+w]=d.join('|');});e['b'+(i+1)]=b;});put(e);render();
 const blank=C.sum(r.map(t=>t.base.flat().filter(s=>!s).length));showToast(`시간표를 가져왔어요.${r[1]?'':' 두 학기에 똑같이 넣었어요.'}${blank?` 과목을 알아보지 못한 칸이 ${blank}개 있어요.`:''}`);
}
function bind(){
 host.onclick=ev=>{pressing=false;if(ev.target.matches('.ev-dim'))return CLICK.cuClose();const b=ev.target.closest('button');if(!b||b.disabled||!host.contains(b))return;const all={...CLICK,...G()?.CLICK},k=Object.keys(b.dataset).find(k=>all[k]);if(k){ev.preventDefault();all[k](b.dataset[k]);}};
 host.onsubmit=ev=>{ev.preventDefault();const f=ev.target;({...FORM,...G()?.FORM})[f.dataset.cuForm]?.(Object.fromEntries(new FormData(f)));};
 host.onkeydown=ev=>{if(ev.key==='Escape'&&ui.day){ev.preventDefault();CLICK.cuClose();}};
 if(!host.dataset.cuOn){host.dataset.cuOn='1';host.addEventListener('toggle',ev=>{const n=ev.target.dataset?.cuOpen;if(n)ui.open=ev.target.open?n:ui.open===n?'':ui.open;},true);}
 host.onchange=ev=>{hold=true;try{change(ev);}finally{hold=false;}setTimeout(flush);};
 const change=ev=>{const x=ev.target,d=x.dataset,v=x.value;if(G()?.change(x))return;
  if('cuYear' in d){ui.year=+v;ui.month='';ui.from='';ui.day='';ui.ev=null;ui.undo=null;ui.planUndo=null;ui.more=false;G()?.reset();render('[data-cu-year]');}
  else if('cuGrade' in d){if(!confirm(v+'학년으로 바꾸면 시수 계획을 '+v+'학년 기준으로 다시 채워요. 시간표는 그대로 있어요. 바꿀까요?'))return render('[data-cu-grade]');put({opt:{...strip(row('opt')),grade:+v},plan:{k:'plan',m:JSON.stringify(C.firstPlan(+v))}});render('[data-cu-grade]');}
  else if('cuGoal' in d){const n=Math.round(+v);put({opt:{...strip(row('opt')),days:n>0&&n<=260?n:DAYS_GOAL}});render('[data-cu-goal]');}
  else if(d.cuTotal){const now=data().plan,n=Math.max(0,Math.min(999,Math.round(+v||0))),p=C.scalePlan(now,+d.cuTotal,n);if(!p){render('[data-cu-total="'+d.cuTotal+'"]');return showToast('이 합계로는 나눌 수 없어요. 과목 시수를 먼저 적어 주세요.');}
   if(n!==C.planTotal(now,+d.cuTotal)){ui.planUndo={y:ui.year,m:JSON.stringify(now)};put({plan:{k:'plan',m:JSON.stringify(p)}});showToast(d.cuTotal+'학기 시수를 모두 '+n+'시간으로 나눴어요.');}render('[data-cu-total="'+d.cuTotal+'"]');}
  else if(d.cuMark){S().mark(ui.year,d.cuMark,v);render('[data-cu-mark="'+d.cuMark+'"]');}
  else if('cuCal' in d)readFile(x,takeCal);
  else if('cuTt' in d)readFile(x,takeTable);
  else if('cuPlanfile' in d)readFile(x,takePlan);
  else if(d.cuPlan){const [s,i]=d.cuPlan.split('|'),p={...data().plan},a=[+p[s]?.[0]||0,+p[s]?.[1]||0];a[i]=Math.max(0,Math.min(400,Math.round(+v||0)));p[s]=a;if(C.AREAS.includes(s)&&!a[0]&&!a[1])delete p[s];ui.planUndo=null;put({plan:{k:'plan',m:JSON.stringify(p)}});render('[data-cu-plan="'+d.cuPlan+'"]');}
  else if(d.cuLock){const l=data().lock;put({opt:{...strip(row('opt')),lock:(x.checked?[...l,d.cuLock]:l.filter(s=>s!==d.cuLock)).join('|')}});render('[data-cu-lock="'+d.cuLock+'"]');}
  else if('cuMemo' in d)X().memo(d.cuMemo,v.replace(/\s+/g,' ').trim(),ui.year);
  else if('cuClub' in d){put({opt:{...strip(row('opt')),club:v.replace(/\s+/g,' ').trim()}});render('[data-cu-club]');}
  else if('cuFrom' in d){ui.from=v;render('[data-cu-from]');}
  else if(d.cuSet){const p=+d.cuSet,id='c-'+ui.day+'-'+p;put({[id]:v==='='?{del:true}:{k:'c',d:ui.day,p,s:v}});
   if(v==='='){const f={...data().fit},k=C.key(ui.day,p);if(f[k]){delete f[k];put({fit:{k:'fit',m:JSON.stringify(f)}});}}render('[data-cu-set="'+p+'"]');}
  else if('cuLen' in d){const day=ui.day,t=data().sched.find(x=>x.d===day),e=Object.fromEntries(rows().filter(r=>r.k==='l'&&r.date===day&&!r.to).map(r=>[r.id,{del:true}]));put(e);const now=data().sched.find(x=>x.d===day);if(now.cells.length!==+v)put({[W.uid('l')]:{k:'l',date:day,to:'',at:new Date().toISOString(),n:+v}});render('[data-cu-len]');}
 };
}
/* 학생 기록이 쓰는 창체 활동. 한 화면에서 여러 번 물어서 잠깐 담아 둔다 */
function acts(y){
 const hit=made.get(y);if(hit&&Date.now()-hit.at<1000)return hit.v;const R=rows(y),club=R.find(r=>r.id==='opt')?.club||'';let v=[];
 if(club||R.some(r=>r.k==='e'&&C.isCh(r.s))){const d=root.TeskCurriculum.data(y);v=C.chActs({sched:d.sched,evs:d.evs,club});}
 made.set(y,{at:Date.now(),v});return v;
}
root.TeskCurriculum={open,changed,acts,data:y=>{if(y&&y!==ui.year){const o=ui.year;ui.year=y;memo=null;const d=data();ui.year=o;memo=null;return d;}return data();},ui,kit:{fresh(){memo=null;made.clear();},data,render,btn,options,ui,host:()=>host}};
})(window);
