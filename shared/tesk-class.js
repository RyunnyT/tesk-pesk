/* 학급 운영 화면: 첫 화면의 「오늘 한 장」, 학생 기록의 날짜순 기록 · 한 주 돌아보기 · 학기말 정리, 업무의 학급경영계획.
   계산 = class-core.js. 이미 있는 기록을 읽기만 하고, 새로 저장하는 것은 상담 약속과 학급 운영 목표뿐이다.
   저장 자리: 선생님 계정의 업무 문서 class-<학년도> (학생은 읽을 수 없다). 열쇠 m… = 상담 약속, g… = 목표, about = 급훈 */
(function(root){
'use strict';
const C=root.ClassCore,W=root.WorkCore,E=root.EvalCore,h=v=>escHtml(String(v??'')),$=id=>document.getElementById(id),A=()=>root.TeskWork.api;
const WD='일월화수목금토',today=()=>A().today(),year=()=>W.schoolYear(today()),md=d=>d?Number(d.slice(5,7))+'/'+Number(d.slice(8,10)):'',mdw=d=>md(d)+'('+WD[new Date(d+'T00:00:00').getDay()]+')';
const left=d=>{const n=W.gap(today(),d);return n===0?'오늘':n===1?'내일':n>0?n+'일 남음':-n+'일 지남';};
const roster=()=>(students||[]).map(s=>({num:Number(s.num),name:String(s.name||''),gender:s.gender||''})).filter(s=>s.num).sort((a,b)=>a.num-b.num);
const nameOf=n=>roster().find(s=>s.num===Number(n))?.name||n+'번';
const ui={form:false,kind:'',all:false,note:0,sem:0,meet:null,open:false};
const doc=()=>'class-'+year(),mine=()=>A().rows(doc()),strip=({id,u,...v})=>v;
const put=(id,v)=>A().put(doc(),'class',{[id]:v},year()),edit=(id,v)=>{const o=mine().find(x=>x.id===id);if(o)put(id,{...strip(o),...v});};
const meets=()=>mine().filter(x=>x.kind==='meet').sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)),goals=()=>mine().filter(x=>x.kind==='goal').sort((a,b)=>(a.seq||0)-(b.seq||0));

/* ── 자료 모으기 ── */
const mineIs=(rec,s)=>root._recordBelongsToStudent(rec,s);
const writes=()=>(peskWritingsAll||[]).map(w=>({num:Number(w.studentNum),date:root.getPeskWritingDateKey(w)})).filter(w=>w.num&&w.date);
const observed=()=>root.TeskObservations?.all()||[],negative=()=>observed().filter(e=>root.ObservationCore.isNegative?root.ObservationCore.isNegative(e):e.types.some(k=>root.ObservationCore.TYPES.find(t=>t.key===k)?.negative));
const conflicts=()=>negative().flatMap(e=>e.students.filter(s=>s.role!=='mentioned').map(s=>({id:e.id,num:s.num,date:e.date})));
function notes(){
 const out=observed().flatMap(e=>e.students.map(s=>({num:s.num,date:e.date})));
 roster().forEach(s=>{(records[s.num]?.notes||[]).forEach(n=>out.push({num:s.num,date:n.date}));(counselRecords||[]).filter(c=>mineIs(c,s)).forEach(c=>out.push({num:s.num,date:c.date}));});return out;
}
const evalData=()=>{const x=root.TeskEvals?.api;return {items:x?x.items():[],rounds:x?x.rounds():[]};};
function survey(){
 const read=id=>(root.getFriendSurveyRows(id)||[]).map(r=>r.reflection).filter(r=>r&&C.SCALES.some(([k])=>r[k]));
 try{const a=read('active');return a.length?a:read('all');}catch(e){console.warn('설문 자료 읽기',e);return [];}
}
const values=()=>C.measure({roster:roster(),today:today(),days:checklistHistory(),writings:writes(),conflicts:conflicts(),survey:survey()});
const review=()=>C.weekReview({roster:roster(),today:today(),notes:notes(),conflicts:conflicts(),writings:writes(),days:checklistHistory()});
/* 마지막 글쓰기 요일(마감이 지난 날)에 안 낸 학생. 반의 셋에 하나도 안 낸 날은 쉬는 날로 본다 */
function missedWriting(){
 const cfg=root.writingDutyCfg(),s=root.todoSchedule(),t=today(),r=roster().filter(x=>!cfg.exempt.includes(x.num)),all=writes();
 for(let i=new Date().getHours()<cfg.deadlineHour?1:0;i<8;i++){const d=W.add(t,-i);if(!root.TodoSchedule.isOn(s,'writing',d))continue;
  const done=new Set(all.filter(w=>w.date===d).map(w=>w.num));if(done.size<Math.max(1,Math.ceil(r.length/3)))continue;
  const nums=r.filter(x=>!done.has(x.num)).map(x=>x.num);return nums.length?{date:d,title:'글쓰기',nums}:null;}
 return null;
}

/* ── 첫 화면: 오늘 한 장 ── */
const chips=(nums,max=6)=>`<span class="cl-names">${nums.slice(0,max).map(n=>`<button type="button" data-cl-stu="${n}">${h(nameOf(n))}</button>`).join('')}${nums.length>max?`<small>외 ${nums.length-max}명</small>`:''}</span>`;
const row=(tag,text,extra='',tone='')=>`<li class="${tone}"><em>${tag}</em><div>${text}</div>${extra}</li>`;
function dayGroups(){
 const t=today(),out=[],cal=(calEvents?.[t]||[]).map(e=>row('오늘',h(e.title)));
 out.push(['오늘 일정',cal,'오늘 적어 둔 일정이 없어요.']);
 if(root.TeskMemo)out.push(root.TeskMemo.homeGroup());
 const due=Object.entries(root.TeskWork.calendar()).flatMap(([d,l])=>l.map(x=>({...x,date:d}))).sort((a,b)=>a.date.localeCompare(b.date)),near=due.filter(x=>W.gap(t,x.date)<=7),far=due.filter(x=>W.gap(t,x.date)>7);
 const dueRow=x=>row(left(x.date),`<button type="button" class="ev-link" data-cl-job="${h(x.jobId)}">${h(x.title)}</button> <small>${mdw(x.date)}</small>`,'',x.date<=t?'hot':'');
 if(due.length)out.push(['업무 마감',near.map(dueRow),'7일 안에 마감인 일이 없어요.',far.length?`<details><summary>그 뒤 마감 ${far.length}건</summary><ul>${far.map(dueRow).join('')}</ul></details>`:'']);
 try{out.push(...(root.TeskFlow?.homeGroups()||[]));}catch(e){console.warn('흐름도 알림을 만들지 못했어요',e);}
 const {items,rounds}=evalData(),ev=C.evalsToday({items,rounds,roster:roster(),today:t}),late=ev.filter(x=>x.kind==='late'),show=ev.filter(x=>x.kind!=='late');
 const evRow=x=>row(x.kind==='left'?'하다 만 평가':x.kind==='absent'?'결석했던 학생':x.kind==='now'?'이번에 할 평가':'시기 지남',`<button type="button" class="ev-link" data-cl-eval="${h(x.itemId)}">${h(x.subj)} · ${h(x.title)}</button>${x.nums.length?' '+(x.nums.length>12?`<small>${x.nums.length}명 남음</small>`:chips(x.nums,5)):x.when?` <small>${h(x.when)}</small>`:''}`);
 if(ev.length)out.push(['평가',show.slice(0,5).map(evRow),'지금 할 평가가 없어요.',(show.length>5?`<details><summary>평가 ${show.length-5}개 더</summary><ul>${show.slice(5).map(evRow).join('')}</ul></details>`:'')+(late.length?`<details><summary>시기가 지났는데 기록이 없는 평가 ${late.length}개</summary><ul>${late.map(evRow).join('')}</ul></details>`:'')]);
 const m=meets().filter(x=>!x.done&&W.gap(t,x.date)<=7),re=(counselRecords||[]).filter(r=>r&&r.reviewDate&&String(r.reviewDate)<=t&&r.state!=='closed');
 out.push(['상담',[...m.map(x=>row(left(x.date),`${chips([x.num])} ${x.who==='보호자'?'보호자 ':''}상담 <small>${mdw(x.date)}${x.time?' '+h(x.time):''}${x.memo?' · '+h(x.memo):''}</small>`,`<button type="button" class="ev-link" data-cl-done="${h(x.id)}">마쳤어요</button>`,x.date<=t?'hot':'')),
  ...re.map(r=>row('다시 확인',`<button type="button" class="ev-link" data-cl-counsel="${h(r.id)}">${h(r.studentName||'이름 없음')}</button> <small>${md(String(r.reviewDate))}에 다시 보기로 했어요</small>`,'','hot'))],'일주일 안에 잡힌 상담 약속이 없어요.',meetForm()]);
 const wk=review(),down=wk.changed.filter(x=>x.dir==='down').slice(0,4);
 if(down.length)out.push(['챙겨 볼 학생',down.map(x=>row('달라짐',`${chips([x.num])} <small>${h(x.text)}</small>`)),'','<button type="button" class="ev-link" data-cl-week>한 주 돌아보기</button>']);
 const miss=[...C.missedChecks({days:checklistHistory(),roster:roster(),items:(checklistItems||[]).filter(i=>i.active!==false),today:t}),missedWriting()].filter(Boolean);
 if(miss.length)out.push(['안 낸 것',miss.map(x=>row(mdw(x.date),`${h(x.title)} ${chips(x.nums)}`)),'']);
 return out;
}
const meetForm=()=>ui.form?`<form class="cl-meet" data-cl-form="meet"><label>학생<select name="num" required><option value="">고르기</option>${roster().map(s=>`<option value="${s.num}">${s.num}. ${h(s.name)}</option>`).join('')}</select></label><label>누구와<select name="who"><option>학생</option><option>보호자</option></select></label><label>날짜<input type="date" name="date" value="${today()}" required></label><label>시각<input type="time" name="time"></label><label class="wide">메모<input name="memo" maxlength="80" placeholder="예: 전화로"></label><button class="btn btn-sm btn-primary">약속 적기</button><button type="button" class="ev-link" data-cl-form0>닫기</button></form>`:'<button type="button" class="ev-link" data-cl-form1>+ 상담 약속 적기</button>';
function renderDay(){
 const box=$('home-day');if(!box)return;
 if(!roster().length||!A().ready()){box.hidden=true;return;}
 if(box.contains(document.activeElement)&&/^(INPUT|SELECT)$/.test(document.activeElement.tagName))return;   // 약속을 적는 중
 try{root.TeskEvals?.pull(600000);
  const open=[...box.querySelectorAll('details[open]')].map(d=>d.closest('section')?.dataset.g);
  box.innerHTML=`<header><h2>오늘 한 장</h2><span>${mdw(today())}</span></header><div class="cl-groups">${dayGroups().map(([t,rows,none,more])=>`<section data-g="${t}"><h3>${t}</h3>${rows.length?`<ul>${rows.join('')}</ul>`:none?`<p>${none}</p>`:''}${more||''}</section>`).join('')}</div>`;
  open.forEach(g=>{const d=box.querySelector(`section[data-g="${g}"] details`);if(d)d.open=true;});box.hidden=false;bind(box,()=>root.renderHome());
 }catch(e){console.warn('오늘 한 장을 만들지 못했어요',e);box.hidden=true;}
}

/* ── 학생 한 명: 날짜순 기록 ── */
const KINDS={observe:'관찰',note:'메모',counsel:'상담',eval:'과정평가',write:'글쓰기',exam:'시험',check:'생활 체크'};
function events(num){
 const s=roster().find(x=>x.num===num),out=[],cut=t=>{const v=String(t||'').replace(/\s+/g,' ').trim();return v.length>140?v.slice(0,140)+'…':v;};if(!s)return out;
 observed().filter(e=>e.students.some(x=>x.num===num)).forEach(e=>out.push({date:e.date,kind:'observe',title:e.types.map(k=>root.ObservationCore.typeLabel(k)).join(', '),text:cut(e.text)+(e.action?' / 조치: '+cut(e.action):''),go:'observe:'+e.id}));
 (records[num]?.notes||[]).filter(n=>!n.obsId).forEach(n=>out.push({date:n.date||(n.createdAt?new Date(n.createdAt).toLocaleDateString('sv-SE'):year()+'-03-01'),kind:'note',title:(n.areaTags||[]).map(t=>_NOTE_AREA_MAP[t]?.label).filter(Boolean).join(', ')||'적은 기록',text:String(n.text||'').trim(),go:'note:'+n.id}));
 (counselRecords||[]).filter(c=>mineIs(c,s)).forEach(c=>out.push({date:c.date,kind:'counsel',title:c.type||'상담',text:cut(c.content||c.summary),go:'counsel:'+c.id}));
 meets().filter(m=>m.num===num&&m.nm===s.name&&(m.done||m.date>=today())).forEach(m=>out.push({date:m.date,kind:'counsel',title:(m.who==='보호자'?'보호자 ':'')+'상담 약속'+(m.done?'(마침)':''),text:m.memo||''}));
 const {items,rounds}=evalData(),by=new Map(items.map(i=>[i.id,i]));
 rounds.forEach(r=>{const i=by.get(r.itemId),m=r.marks?.[num];if(!i||E.isBlank(m)||!E.sameChild(m,s))return;const l=m.l===E.ABSENT?'결석':i.levels.find(x=>x.k===m.l)?.label||'',p=(m.p||[]).map(id=>i.phrases.find(x=>x.id===id)?.btn).filter(Boolean);out.push({date:r.date,kind:'eval',title:i.subj+' · '+E.itemTitle(i),text:[l,...p].filter(Boolean).join(' · '),go:'eval:'+i.id});});
 root.getStudentWritingRows(s).forEach(w=>out.push({date:w.dateKey||w.date,kind:'write',title:w.title||'제목 없음',text:cut(w.content).slice(0,80)}));
 (examResults||[]).forEach(e=>(e.results||[]).filter(r=>r.num!=null?Number(r.num)===num:r.name===s.name).forEach(r=>out.push({date:e.date,kind:'exam',title:[e.subject,e.name].filter(Boolean).join(' · '),text:r.took===false?'미응시':r.score!=null&&r.score!==''?r.score+'점':''})));
 C.checkWeeks(checklistHistory(),roster(),num).forEach(x=>out.push({date:x.date,kind:'check',title:'한 주 생활 체크',text:`${x.all}번 가운데 ${x.done}번`}));
 return out;
}
function lineHtml(num){
 const from=root._reportPeriodFrom()||'',all=C.timeline(events(num),{from}),have=Object.keys(KINDS).filter(k=>all.some(e=>e.kind===k)),kind=have.includes(ui.kind)?ui.kind:'',list=kind?all.filter(e=>e.kind===kind):all,shown=ui.all?list:list.slice(0,10);
 return `<div class="rp-sec-head"><span class="rp-sec-label">🗓 날짜순 기록</span><span class="rp-sec-value">${all.length}건</span></div>${all.length?`<div class="cl-kinds" role="group" aria-label="기록 종류">${['',...have].map(k=>`<button type="button" data-cl-kind="${k}" aria-pressed="${k===kind}">${k?KINDS[k]:'전체'}</button>`).join('')}</div>
 <ol class="cl-line">${shown.map(e=>`<li class="k-${e.kind}"><time>${md(e.date)}</time><div><em>${KINDS[e.kind]}</em> ${e.go?`<button type="button" class="ev-link" data-cl-go="${h(e.go)}">${h(e.title)}</button>`:`<b>${h(e.title)}</b>`}${e.text?`<p>${h(e.text)}</p>`:''}</div></li>`).join('')}</ol>${list.length>shown.length?`<button type="button" class="ev-link" data-cl-all="1">${list.length-shown.length}건 더 보기</button>`:ui.all&&list.length>10?'<button type="button" class="ev-link" data-cl-all="">줄이기</button>':''}`:'<p class="rp-note">이 기간에 날짜가 적힌 기록이 없어요.</p>'}`;
}
const timelineHtml=num=>`<div class="rp-sec cl-tl" id="cl-timeline" data-num="${num}">${lineHtml(Number(num))}</div>`;
function drawLine(){const b=$('cl-timeline');if(b)b.innerHTML=lineHtml(Number(b.dataset.num));}
function go(v){
 const i=v.indexOf(':'),k=v.slice(0,i),id=v.slice(i+1),num=Number($('cl-timeline')?.dataset.num);
 if(k==='observe')root.TeskObservations.openEntry(id);else if(k==='note')root.editNote(id);else if(k==='counsel')root.openStudentCounsel(num,id);else if(k==='eval')root.TeskEvals.api.go('check',id);
}

/* ── 학생 기록의 다른 탭과 업무의 학급경영계획 ── */
function show(tab){const box=$('cl-'+tab);if(!box)return;box.innerHTML={week:weekHtml,finish:finishHtml,plan:planHtml}[tab]();bind(box,()=>show(tab));if(tab==='finish'||tab==='week')root.TeskEvals?.pull(600000);}
function weekHtml(){
 const r=review(),line=x=>`<li>${chips([x.num])} <small>${h(x.text)}</small></li>`,down=r.changed.filter(x=>x.dir==='down'),up=r.changed.filter(x=>x.dir==='up');
 return `<div class="cl-two"><section class="ev-edit"><h3>7일 동안 기록이 없는 학생 ${r.quiet.length}명</h3><p class="wk-dim">${mdw(r.from)}부터 ${mdw(r.to)}까지 관찰, 적은 기록, 상담이 없는 학생이에요. 오래 비어 있던 학생부터 보여요.</p>
 ${r.quiet.length?`<ul class="cl-quiet">${r.quiet.map(x=>`<li><div>${chips([x.num])}<small>${x.last?'마지막 기록 '+md(x.last):'아직 기록 없음'}</small>${ui.note===x.num?'':`<button type="button" class="ev-link" data-cl-note="${x.num}">한 줄 적기</button>`}</div>${ui.note===x.num?`<form data-cl-form="note" data-num="${x.num}"><input name="t" maxlength="300" required placeholder="예: 모둠에서 친구의 의견을 끝까지 듣고 정리함" aria-label="${h(nameOf(x.num))} 한 줄 기록" autocomplete="off"><button class="btn btn-sm btn-primary">적기</button></form>`:''}</li>`).join('')}</ul>`:'<p>모든 학생에게 기록이 있어요.</p>'}</section>
 <section class="ev-edit"><h3>지난 4주와 달라진 학생</h3><p class="wk-dim">생활 체크, 글쓰기 제출, 갈등 관찰의 횟수만 견준 것이에요. 까닭은 알 수 없으니 직접 살펴봐 주세요.</p>
 ${down.length?`<h4>살펴볼 학생</h4><ul class="cl-list">${down.map(line).join('')}</ul>`:''}${up.length?`<h4>좋아진 학생</h4><ul class="cl-list">${up.map(line).join('')}</ul>`:''}${r.changed.length?'':'<p>크게 달라진 학생이 없거나 견줄 기록이 아직 적어요.</p>'}</section></div>`;
}
function semester(){const sem=ui.sem||E.semOf(today()),x=root.TeskEvals?.api,items=(x?x.items():[]).filter(i=>i.year===year()&&i.sem===sem);return {sem,items,rounds:x?x.rounds():[],texts:x?x.texts(year(),sem):[]};}
function finishHtml(){
 const {sem,items,rounds,texts}=semester(),areas=_recordShownFields(),at=areas.map(f=>RECORD_FIELDS.indexOf(f)),rec=root.recordOverview(),by=new Map(rec.rows.map(r=>[r.num,r])),
  rows=C.finish({roster:roster(),items,rounds,texts,records,fields:RECORD_FIELDS}).map(r=>({...r,rec:by.get(r.num),endT:!!r.subjects&&r.written===r.subjects,endR:!!r.fieldsAll&&r.fields===r.fieldsAll})),
  okT=rows.filter(r=>r.endT).length,okR=rows.filter(r=>r.endR).length,shown=ui.open?rows.filter(r=>!r.endT||!r.endR||r.rec.done<areas.length):rows,t=rec.totals,
  state=[[t.draft,'초안 확인'],[t.warn,'확인 필요'],[t.error,'쓸 수 없는 내용'],[t.over,'분량 넘침']].filter(x=>x[0]).map(x=>x[1]+' '+x[0]+'칸').join(', '),
  cell=(a,b)=>b?`<span class="${a===b?'cl-ok':a?'cl-half':'cl-no'}">${a}/${b}</span>`:'<span class="cl-no">항목 없음</span>';
 return `<div class="ev-top"><span class="ev-seg" role="group" aria-label="학기">${[1,2].map(s=>`<button type="button" data-cl-sem="${s}" aria-pressed="${s===sem}">${s}학기</button>`).join('')}</span></div>
 <section class="ev-edit"><h3>${year()}학년도 ${sem}학기 마무리</h3><div class="cl-sum"><div><b>${okT}/${rows.length}명</b><span>과목 문장 끝</span><button type="button" class="ev-link" data-cl-text>과정평가에서 쓰기</button></div><div><b>${okR}/${rows.length}명</b><span>행동특성·자율·진로 끝</span>${state?`<small>${state}</small>`:''}</div></div>
 <div class="cl-legend"><label><input type="checkbox" data-cl-open ${ui.open?'checked':''}> 다 못 쓴 학생만</label><span><i class="ro-done">✓</i> 다 씀</span><span><i class="ro-empty">·</i> 아직</span><span><i class="ro-draft">◐</i> AI 초안 확인하기</span><span><i class="ro-warn">⚠</i> 확인 필요</span><span><i class="ro-error">⛔</i> 쓸 수 없는 내용</span><span><i class="ro-over">!</i> 분량 넘침</span></div>
 <div class="cl-scroll"><table class="cl-table"><thead><tr><th>학생</th><th>과목 문장</th>${areas.map(f=>`<th>${h(f.group==='overall'?'행동특성':f.short)}</th>`).join('')}<th>적은 기록</th><th>학부모 상담</th></tr></thead><tbody>${shown.map(r=>`<tr><td>${chips([r.num])}</td><td>${cell(r.written,r.subjects)}${r.noMark.length?`<small>평가 기록 없음: ${h(r.noMark.join(', '))}</small>`:''}</td>${at.map((i,n)=>{const c=r.rec.cells[i];return `<td><button type="button" class="cl-cell ro-${c.cls}" data-cl-rec="${r.num}:${areas[n].key}" title="${h(c.tip)}" aria-label="${h(r.name+' '+areas[n].label+' '+c.tip)}">${c.sym}</button></td>`;}).join('')}<td title="${h(r.rec.gap)}">${r.rec.notes}개</td><td><button type="button" class="ev-link" data-cl-meet="${r.num}">상담 자료</button></td></tr>`).join('')||`<tr><td colspan="${areas.length+4}">모든 학생의 문장을 다 썼어요.</td></tr>`}</tbody></table></div></section>`;
}
/* 학부모 상담 자료: 화면에서 고쳐 쓰고 복사하거나 한글 파일로 받는다. 저장하지 않는다 */
function meeting(num){
 const s=roster().find(x=>x.num===num),{items,rounds,texts}=semester(),from=year()+'-03-01',mineObs=observed().filter(e=>e.date>=from&&e.students.some(x=>x.num===num&&x.role!=='mentioned')).sort((a,b)=>b.date.localeCompare(a.date)),neg=new Set(negative().map(e=>e.id));
 const subs=[...new Set(items.map(i=>i.subj))],evals=subs.map(subj=>{const t=texts.find(x=>x.subj===subj)?.entries?.[num];return {subj,text:t&&!t.del&&(!t.nm||t.nm===s.name)&&t.text||C&&E.compose(items.filter(i=>i.subj===subj),rounds,s,{max:3}).text};}).filter(x=>x.text);
 const good=[...mineObs.filter(e=>e.types.includes('positive')&&!neg.has(e.id)),...(records[num]?.notes||[]).filter(n=>!n.obsId&&String(n.date)>=from)].sort((a,b)=>String(b.date).localeCompare(String(a.date))),wk=C.checkWeeks(checklistHistory(),roster(),num).filter(x=>x.date>=from);
 const text=C.meetingText({student:s,roster:roster(),today:today(),evals,good,talk:mineObs.filter(e=>neg.has(e.id)),writes:root.getStudentWritingRows(s).filter(w=>(w.dateKey||w.date)>=from).length,checks:{done:wk.reduce((n,x)=>n+x.done,0),all:wk.reduce((n,x)=>n+x.all,0)},
  exams:(examResults||[]).filter(e=>String(e.date)>=from).flatMap(e=>(e.results||[]).filter(r=>r.took!==false&&r.score!=null&&r.score!==''&&(r.num!=null?Number(r.num)===num:r.name===s.name)).map(r=>({name:[e.subject,e.name].filter(Boolean).join(' '),score:r.score})))});
 const el=document.createElement('div'),back=document.activeElement;el.className='ev-host';
 el.innerHTML=`<div class="ev-dim" data-x></div><div class="ev-sheet wk-sheet" role="dialog" aria-modal="true" aria-label="${h(s.name)} 학부모 상담 자료"><header><h3>${h(s.name)} 학부모 상담 자료</h3><button type="button" class="ev-nav" data-x aria-label="닫기">✕</button></header><p class="wk-dim">다른 학생의 이름은 「친구」로 바꿨어요. 학생이 상담에서 한 말은 넣지 않았어요. 보여 드리기 전에 한 번 읽어 주세요.</p><textarea rows="16" aria-label="상담 자료">${h(text)}</textarea><div class="ev-actions"><button type="button" class="btn btn-primary" data-dl>한글 파일로 받기</button><button type="button" class="btn btn-secondary" data-cp>글 복사</button></div></div>`;
 const close=()=>{el.remove();document.removeEventListener('keydown',key);back?.focus?.();},key=e=>{if(e.key==='Escape')close();},ta=el.querySelector('textarea');document.addEventListener('keydown',key);document.body.append(el);ta.focus();ta.setSelectionRange(0,0);ta.scrollTop=0;
 el.onclick=async e=>{const b=e.target.closest('[data-x],[data-dl],[data-cp]');if(!b)return;if('x' in b.dataset)return close();
  if('cp' in b.dataset)return navigator.clipboard.writeText(ta.value).then(()=>showToast('상담 자료를 복사했어요.')).catch(()=>showToast('클립보드 접근을 허용해 주세요.'));
  try{const blob=await _createPlainHwpxBlob(ta.value,'학부모 상담 자료'),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`${s.num}번_${s.name}_학부모상담자료.hwpx`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);}catch(err){showToast('한글 파일을 만들지 못했어요: '+err.message);}};
}

/* ── 학급경영계획 ── */
function planHtml(){
 const g=goals(),v=values(),about=mine().find(x=>x.id==='about')||{},has=Object.values(v).some(x=>x!=null);
 return `<section class="ev-edit"><h3>${year()}학년도 학급 운영 목표</h3><p class="wk-dim">목표를 정할 때의 값을 적어 두었다가 학기말에 같은 자료로 견줘요. 설문은 다섯 명 이상 답했을 때만 평균을 내요.</p>
 <label class="wk-l">급훈<input data-cl-about value="${h(about.motto)}" maxlength="60" placeholder="예: 함께 자라는 우리"></label>
 ${g.map((x,i)=>{const m=C.metric(x.metric),now=m?v[x.metric]:null,j=C.judge(x,now);return `<div class="cl-goal"><b>${i+1}</b><div><input data-cl-g="text" data-id="${h(x.id)}" value="${h(x.text)}" maxlength="80" aria-label="${i+1}번 목표"><div class="cl-gm"><label>무엇으로 볼까요<select data-cl-g="metric" data-id="${h(x.id)}"><option value="">선생님이 글로 적기</option>${C.METRICS.filter(y=>v[y.key]!=null||y.key===x.metric).map(y=>`<option value="${y.key}" ${y.key===x.metric?'selected':''}>${h(y.label)}</option>`).join('')}</select></label>${m?`<label>목표(${m.unit})<input type="number" step="0.1" data-cl-g="target" data-id="${h(x.id)}" value="${h(x.target)}"></label>`:''}</div>
  ${m?`<p class="cl-cmp"><span>처음 <b>${C.show(m,x.base)}</b> <small>${md(x.baseAt)}</small></span><span>지금 <b>${C.show(m,now)}</b></span><em class="g-${j.state}">${j.text}</em></p>`:''}<label class="wk-l">되돌아보기<textarea rows="2" data-cl-g="note" data-id="${h(x.id)}" maxlength="400" placeholder="학기말에 한 일과 달라진 점을 적어요.">${h(x.note)}</textarea></label></div><button type="button" class="ev-nav" data-cl-gdel="${h(x.id)}" aria-label="${i+1}번 목표 지우기">✕</button></div>`;}).join('')}
 <div class="ev-actions"><button type="button" class="btn btn-secondary" data-cl-gadd>+ 목표 더하기</button>${!g.length&&has?'<button type="button" class="btn btn-secondary" data-cl-gsug>설문과 기록으로 목표 권하기</button>':''}</div>
 ${!g.length&&!has?'<p class="wk-dim">설문이나 생활 체크 기록이 쌓이면 목표를 권해 드려요.</p>':''}
 <div class="ev-foot"><button type="button" class="btn btn-secondary" data-cl-result ${g.length?'':'disabled'}>학기말 결과 글 쓰기</button><button type="button" class="btn btn-primary" data-cl-plan>학급경영계획 초안 쓰기</button></div></section>`;
}
const info=()=>({year:year(),className:settings.className||'',motto:mine().find(x=>x.id==='about')?.motto||'',goals:goals(),values:values(),today:today()});
function planDraft(){
 const S=root.TodoSchedule,s=root.todoSchedule(),months={},put=(m,t)=>{const l=months[m]||=[];t=String(t||'').trim();if(t&&l.length<5&&!l.includes(t))l.push(t);},y=year(),inYear=d=>W.schoolYear(d)===y;
 Object.entries(calEvents||{}).forEach(([d,l])=>{if(inYear(d))l.filter(e=>/school|class|exam/.test(e.type||'')).forEach(e=>put(Number(d.slice(5,7)),e.title));});
 A().jobs().forEach(j=>{const d=j.due||j.created;if(d&&/생활|학습/.test(j.sec||'')&&inYear(d))put(Number(d.slice(5,7)),j.title);});
 root.TeskDocs.draft('klass',C.planText({...info(),roster:roster(),answered:survey().length,months,routine:S.ACTIVITIES.filter(a=>s.weekly[a.id]?.length).map(a=>`${a.label}(${S.dowLabel(s.weekly[a.id])})`),checks:(checklistItems||[]).filter(i=>i.active!==false).map(i=>i.title),duties:(jobs||[]).map(j=>j.title).filter(Boolean)}));
}

/* ── 누르기 ── */
const CLICK={
 clStu:v=>root.openStudentFromSearch(Number(v)),clJob:v=>root.TeskWork.openJob(v),clEval:v=>root.TeskEvals.api.go('check',v),clCounsel:v=>{const r=counselRecords.find(x=>x.id===v);if(r)root.openStudentCounsel(Number(r.studentNum),v);},
 clWeek:()=>{root._setFileTab('rep','week');root.goPage('report');},clForm1:(v,re)=>{ui.form=true;re();$('home-day').querySelector('[name=num]').focus();},clForm0:(v,re)=>{ui.form=false;re();},
 clDone:(v,re)=>{edit(v,{done:today()});re();showToast('상담을 마쳤어요. 기록은 상담 기록에 적어 주세요.');},
 clKind:v=>{ui.kind=v;ui.all=false;drawLine();},clAll:v=>{ui.all=!!v;drawLine();},clGo:go,
 clNote:(v,re)=>{ui.note=Number(v);re();document.querySelector('[data-cl-form=note] input')?.focus();},clSem:(v,re)=>{ui.sem=Number(v);re();},clMeet:v=>meeting(Number(v)),
 clText:()=>root.TeskEvals.api.go('text'),clRec:v=>{const [n,key]=v.split(':');root.openStudentRecord(Number(n));$('rf-'+key)?.scrollIntoView({block:'center'});$('rf-'+key)?.focus({preventScroll:true});},
 clGadd:(v,re)=>{const id=W.uid('g');put(id,{kind:'goal',text:'',metric:'',seq:Date.now()});re();document.querySelector(`[data-cl-g=text][data-id="${id}"]`)?.focus();},
 clGsug:(v,re)=>{C.suggestGoals(values()).forEach((g,i)=>put(W.uid('g'),{kind:'goal',...g,baseAt:today(),seq:Date.now()+i}));re();},
 clGdel:async(v,re)=>{const g=goals().find(x=>x.id===v);if((g?.text||g?.note)&&!await openAppConfirmModal({title:'목표 지우기',message:'이 목표와 되돌아보기 글을 지울까요?',submitText:'지우기',danger:true}))return;put(v,{del:true});re();},
 clPlan:planDraft,clResult:()=>root.TeskDocs.draft('klass',C.resultText(info()))
};
const addMeet=d=>{const num=Number(d.num);put(W.uid('m'),{kind:'meet',num,nm:nameOf(num),who:d.who,date:d.date,time:d.time||'',memo:String(d.memo||'').trim(),done:''});};
const FORM={
 meet:(d,f,re)=>{addMeet(d);ui.form=false;document.activeElement?.blur();re();showToast('상담 약속을 적었어요. 선생님 화면에만 보여요.');},
 note:(d,f,re)=>{const num=Number(f.dataset.num),rec=root._ensureRecord(num);rec.notes.push({id:'note_'+Date.now()+'_'+Math.random().toString(36).slice(2,7),date:today(),areaTags:['comprehensive'],text:d.t.trim(),createdAt:Date.now()});save('tesk-records',records);ui.note=0;re();showToast(nameOf(num)+' 학생의 기록에 적었어요.');}
};
function change(x,re){
 const d=x.dataset;
 if('clOpen' in d){ui.open=x.checked;return re();}
 if('clAbout' in d)return put('about',{kind:'about',motto:x.value.trim()});
 if(d.clG==='metric'){edit(d.id,{metric:x.value,base:x.value?values()[x.value]:null,baseAt:today(),target:''});re();}
 else if(d.clG){edit(d.id,{[d.clG]:d.clG==='target'?(x.value===''?'':Number(x.value)):x.value.trim()});if(d.clG==='target')re();}
}
function bind(box,re){
 const N=root.TeskFlow?.NOTICE||{};
 box.onclick=e=>{const b=e.target.closest('button');if(!b||!box.contains(b)||b.type==='submit')return;const k=Object.keys(b.dataset).find(x=>CLICK[x]||N[x]);if(k){e.stopPropagation();(CLICK[k]||N[k])(b.dataset[k],re);}};
 box.onsubmit=e=>{const k=e.target.dataset.clForm;if(!k)return;e.preventDefault();FORM[k](Object.fromEntries(new FormData(e.target)),e.target,re);};
 box.onchange=e=>change(e.target,re);
}
document.addEventListener('click',e=>{const b=e.target.closest?.('#cl-timeline button');if(!b)return;const k=Object.keys(b.dataset).find(x=>CLICK[x]);if(k)CLICK[k](b.dataset[k]);});
/* 학생을 지울 때 상담 약속도 지운다 */
function removeStudent(num){A().ready();root.TeskWork.store().list('class').forEach(d=>Object.entries(d.entries).forEach(([id,v])=>{if(v&&!v.del&&v.kind==='meet'&&Number(v.num)===Number(num))A().put(d.id,'class',{[id]:{del:true}},d.year);}));}
/* 서버 자료가 첫 화면보다 늦게 오면 다시 그린다 */
let wait=0;const refresh=()=>{clearTimeout(wait);wait=setTimeout(()=>{if($('page-home')?.classList.contains('active'))renderDay();},400);};
root.TeskClass={renderDay,refresh,timelineHtml,redrawLine:drawLine,show,removeStudent,addMeet};
})(window);
