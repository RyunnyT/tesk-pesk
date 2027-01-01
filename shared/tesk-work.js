/* 업무 화면: 사업함 · 매년 하는 일(tesk-yearly.js, 그 안에서 자기실적평가서와 학급경영계획이 열린다) · 문서 보관함 · 한 줄 실적
   계산 = work-core.js, 저장 = eval-store.js(users/{선생님}/work), 파일 = work-files.js. 학급이 아니라 선생님 계정에 남아 해가 바뀌어도 이어집니다.
   문서: jobs(사업) budget-<학년도>(예산 장부, tesk-budget.js) logs-<학년도>(한 줄 실적) files-<학년도>(문서 목록, 공문·사업 정보는 tesk-docs.js) memory(알리지 않기) self-<학년도>(자기실적평가서)
   flow-<학년도>·flow-rules(1년 흐름도, tesk-flow.js) */
(function(root){
'use strict';
const W=root.WorkCore,h=v=>escHtml(String(v??''));
const OFF=['수업 자료','기타','추천·의견서'];
const ui={tab:'jobs',year:0,jobId:'',q:'',log:'',editLog:'',open:'',scan:null,selfFrom:null,showDone:false,view:null};
let host=null,store=null,files=null,who='',silent=false,lastPull=0,texts=new Map(),fileState={state:'idle',pending:0},timer=0;
const RAW='tesk-work-raw',rawOn=()=>localStorage.getItem(RAW)==='1',OLD_KEEP=650*1024;   // 사진 원본 그대로 보관할지(이 컴퓨터에서 올릴 때), 예전에 글만 올라간 크기
const kb=n=>n>=1048576?(n/1048576).toFixed(1)+'MB':Math.max(1,Math.round(n/1024))+'KB';
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
const thisYear=()=>W.schoolYear(today());
const md=d=>d?Number(d.slice(5,7))+'월 '+Number(d.slice(8,10))+'일':'';
const when=(d)=>{const y=Number(d.slice(0,4)),n=Number(today().slice(0,4));return (y===n?'지난 ':y===n-1?'작년 ':y+'년 ')+md(d);};
const left=n=>n===0?'오늘':n>0?n+'일 남음':-n+'일 지남';
const fsApi=()=>root._fbReady&&root._db&&root._fsRunTxn&&root._fsGetDocs&&(root._auth?.currentUser?root._auth.currentUser.uid===who:!root._auth)?{doc:root._fsDoc,collection:root._fsCollection,getDocs:root._fsGetDocs,getDoc:root._fsGetDoc,setDoc:root._fsSetDoc,deleteDoc:root._fsDeleteDoc,runTxn:root._fsRunTxn}:null;
function db(){
 const id=localStorage.getItem('tesk-teacher-uid')||'local';
 if(!store||who!==id){who=id;lastPull=0;texts=new Map();
  store=root.EvalStore.create({fs:fsApi,db:()=>root._db,path:['users',id,'work'],prefix:'tesk-work:'+id+':',label:'업무',storage:localStorage,onChange:changed});
  files=root.WorkFiles.create({uid:id,fs:fsApi,db:()=>root._db,onChange:()=>files&&files.status().then(s=>{fileState=s;drawStatus();}).catch(()=>{})});}
 return store;
}
const active=()=>host&&document.getElementById('page-work')?.classList.contains('active');
const typing=()=>host&&host.contains(document.activeElement)&&/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
function changed(what){
 drawStatus();root.TeskCurriculum?.changed(what);if(what!=='data')return;
 clearTimeout(timer);timer=setTimeout(()=>{if(document.getElementById('page-home')?.classList.contains('active'))root.renderHome?.();},300);
 if(!silent&&active()&&ui.tab!=='write'&&!ui.scan&&!typing())render();
}
function put(doc,kind,entries,year){silent=true;try{db().put(doc,{kind,year:year||0,entries});}finally{silent=false;}}
const rows=(doc)=>Object.entries(db().get(doc)?.entries||{}).filter(([,v])=>v&&!v.del).map(([id,v])=>({...v,id}));
const kindRows=k=>db().list(k).flatMap(d=>Object.entries(d.entries).filter(([,v])=>v&&!v.del).map(([id,v])=>({...v,id})));
const jobs=()=>rows('jobs'),job=id=>jobs().find(j=>j.id===id),logs=y=>rows('logs-'+y),allFiles=()=>kindRows('files'),file=id=>allFiles().find(f=>f.id===id);
const strip=o=>{const {id,u,...v}=o;return v;};
const saveJob=(id,v)=>put('jobs','jobs',{[id]:v}),editJob=(id,v)=>{const j=job(id);if(j)saveJob(id,{...strip(j),...v});};
const saveLog=(id,l)=>put('logs-'+W.schoolYear(l.date),'logs',{[id]:l},W.schoolYear(l.date));
/* 학년도를 바꾸면 문서 목록의 자리도 옮긴다 */
function saveFile(id,f){db().list('files').forEach(d=>{const o=d.entries[id];if(o&&!o.del&&d.year!==f.year)put(d.id,'files',{[id]:{del:true}},d.year);});put('files-'+f.year,'files',{[id]:f},f.year);}
const editFile=(id,v)=>{const f=file(id);if(f)saveFile(id,{...strip(f),...v});};
const memo=()=>Object.fromEntries(rows('memory').map(m=>[m.id,m]));
const jobYear=j=>W.schoolYear(j.doneAt||j.due||j.created||today());
const alerts=()=>W.reminders({files:allFiles(),jobs:jobs(),memo:memo(),today:today()});

/* ── 첫 화면 ── */
function homeRows(){
 try{db();pull();const out=[],a=alerts().filter(x=>!root.TeskFlow?.covers(x.topic));   // 흐름도가 「시작할 일」로 알리는 일은 빼고, 마감은 첫 화면의 「오늘 한 장」(tesk-class.js)이 보여 준다
  if(a.length)out.push({page:'work',icon:'book',title:'작년 이맘때 한 일',desc:a.slice(0,2).map(x=>when(x.date)+' 「'+x.title+'」').join(', ')+(a.length>2?' 외 '+(a.length-2)+'건':'')+' · 작년 파일을 바로 볼 수 있어요.',count:a.length});
  const b=root.TeskBudget?.homeRow();if(b)out.push(b);
  return out;}catch(e){console.warn('업무 알림을 만들지 못했어요',e);return [];}
}
function pull(){if(!fsApi()||Date.now()-lastPull<60000)return;lastPull=Date.now();db().pull().then(ok=>{if(ok)files.upload();});}

/* ── 틀 ── */
function open(){
 host=document.getElementById('work-host');if(!host)return;ui.year=ui.year||thisYear();db();render();pull();
 files.texts().then(m=>{texts=m;return files.sync(allFiles().map(f=>f.id),()=>{});}).then(n=>{if(n)return files.texts().then(m=>{texts=m;if(ui.q&&active()&&!typing())render();});}).catch(e=>console.warn('문서 내용 읽기',e));
 files.status().then(s=>{fileState=s;drawStatus();}).catch(()=>{});
}
function render(){
 if(!host)return;const box=host.closest('.content'),top=box?.scrollTop;
 const tabs=[['jobs','📁 사업함'],['yearly','📌 매년 하는 일'],['write','📄 문서 쓰기'],['files','🗂 문서 보관함'],['budget','💰 예산'],['flow','🗓 흐름도'],['logs','✏️ 한 줄 실적']],sub={plan:'학급경영계획',self:'자기실적평가서'}[ui.tab]||'',at=sub?'yearly':ui.tab,write=document.getElementById('work-write'),fresh=ui.tab==='write'&&write.hidden;
 host.innerHTML=`<div class="file-tabs" role="tablist" aria-label="업무 메뉴">${tabs.map(([k,l])=>`<button type="button" class="file-tab ${at===k?'active':''}" role="tab" aria-selected="${at===k}" data-wk-tab="${k}">${l}</button>`).join('')}</div>
 <div class="ev-top">${sub?`<button type="button" class="btn btn-sm btn-secondary" data-wk-tab="yearly">← 매년 하는 일</button><b class="wk-sub">${sub}</b>`:''}${ui.tab==='files'&&ui.scan||['flow','write','plan'].includes(ui.tab)?'':`<label>학년도 <select data-wk-year>${years().map(y=>`<option ${y===ui.year?'selected':''}>${y}</option>`).join('')}</select></label>`}<span class="ev-status" id="wk-status" role="status"></span></div>
 <div id="wk-body">${{jobs:()=>ui.jobId&&job(ui.jobId)?jobHtml(job(ui.jobId)):jobsHtml(),logs:logsHtml,files:()=>ui.scan?scanHtml():filesHtml(),budget:()=>root.TeskBudget.html(),flow:()=>root.TeskFlow.html(),yearly:()=>root.TeskYearly.html(),self:selfHtml,write:()=>'',plan:()=>'<div id="cl-plan" class="ev-host"></div>'}[ui.tab]()}</div>`;
 write.hidden=ui.tab!=='write';if(fresh)root.renderAiAssist();if(ui.tab==='plan')root.TeskClass.show('plan');
 bind();drawStatus();if(box&&top!=null)box.scrollTop=top;
}
const years=()=>[...new Set([thisYear(),ui.year,...jobs().map(jobYear),...db().list('files').map(d=>d.year),...db().list('logs').map(d=>d.year),...db().list('budget').map(d=>d.year)])].filter(Boolean).sort((a,b)=>b-a);
function drawStatus(){
 const el=document.getElementById('wk-status');if(!el||!store)return;const s=store.status(),d=s.state==='denied'||fileState.state==='denied';
 const [c,t]=!s.localOk?['bad','이 기기에 저장할 자리가 부족해요. 인터넷 연결을 확인해 주세요.']:d?['warn','서버에 업무 자리가 아직 열리지 않아 이 기기에만 저장돼요.']:s.state==='saving'?['','저장하는 중…']
  :fileState.state==='saving'?['','문서 '+fileState.pending+'개 올리는 중…']:s.pending||fileState.pending?['warn','이 기기에 저장했어요. 연결되면 서버에도 올려요.']:s.pulled||s.lastSaved?['ok','서버까지 저장됨']:['',''];
 el.className='ev-status '+c;el.textContent=t;
}
const empty=(t,d)=>`<div class="ev-empty"><b>${t}</b><p>${d}</p></div>`;
const options=(list,v)=>list.map(x=>`<option ${x===v?'selected':''}>${h(x)}</option>`).join('');

/* ── 사업함 ── */
function alertHtml(a,i){
 const f=a.items.filter(x=>x.kind==='file'),self=a.topic==='자기실적평가서';
 return `<div class="wk-alert"><div><small>${h(when(a.date))}에 한 일</small><b>${h(a.title)}</b>${f.length?`<p>${f.slice(0,3).map(x=>`<button type="button" class="ev-link" data-wk-view="${h(x.id)}">${h(x.title)}</button>`).join('')}</p>`:''}</div>
 <span><button type="button" class="btn btn-sm btn-primary" data-wk-start="${i}">${self?'올해 초안 만들기':'올해 사업으로 시작'}</button><button type="button" class="ev-link" data-wk-skip="${i}">올해는 안 함</button><button type="button" class="ev-link" data-wk-never="${i}">다시 알리지 않기</button></span></div>`;
}
function jobRow(j){
 const n=j.tasks?.length||0,d=(j.tasks||[]).filter(t=>t.done).length,next=(j.tasks||[]).filter(t=>!t.done&&t.due).map(t=>t.due).concat(j.due||[]).sort()[0];
 return `<div class="ev-item"><div><b>${h(j.title)}</b><small>${[h(j.sec),n&&`할 일 ${d}/${n}`,j.doneAt?h(md(j.doneAt))+' 마침':next&&h(md(next))+' · '+left(W.gap(today(),next))].filter(Boolean).join(' · ')}</small></div><span>${j.doneAt&&jobYear(j)<thisYear()?`<button type="button" class="btn btn-sm btn-secondary" data-wk-copy="${h(j.id)}">올해로 복사</button>`:''}<button type="button" class="btn btn-sm btn-secondary" data-wk-job="${h(j.id)}">열기</button></span></div>`;
}
function jobsHtml(){
 const a=ui.year===thisYear()?alerts():[],list=jobs().filter(j=>jobYear(j)===ui.year).sort((x,y)=>(x.due||'9').localeCompare(y.due||'9')),on=list.filter(j=>!j.doneAt),done=list.filter(j=>j.doneAt),hid=rows('memory').filter(m=>m.never||m.skip);
 if(root.TeskDocs?.hasLetter())return root.TeskDocs.letterHtml();
 return `${a.length?`<section class="wk-alerts"><h3>작년 이맘때 한 일</h3>${a.map(alertHtml).join('')}</section>`:''}
 <form class="wk-new" data-wk-form="job"><input name="title" list="wk-seeds" placeholder="새 사업 이름 (예: 현장체험학습)" aria-label="새 사업 이름" maxlength="60" required><datalist id="wk-seeds">${Object.keys(W.SEEDS).map(s=>`<option value="${h(s)}">`).join('')}</datalist><button class="btn btn-primary">사업 만들기</button></form>
 ${root.TeskDocs?.letterBar()||''}
 ${on.length?`<h3 class="wk-h">하고 있는 일 ${on.length}</h3>${on.map(jobRow).join('')}`:''}${done.length?`<h3 class="wk-h">마친 일 ${done.length}</h3>${done.map(jobRow).join('')}`:''}
 ${!list.length?empty(ui.year+'학년도 사업이 아직 없어요','일 하나를 사업 하나로 만들면 할 일, 문서, 결과가 한곳에 모여요. 마친 일은 내년 이맘때 다시 알려 드려요.'):''}
 ${hid.length?`<details class="wk-hid"><summary>알리지 않기로 한 일 ${hid.length}</summary>${hid.map(m=>`<p>${h(m.title||m.id)} ${m.never?'':'('+h(m.skip)+'년만)'} <button type="button" class="ev-link" data-wk-back="${h(m.id)}">다시 알리기</button></p>`).join('')}</details>`:''}`;
}
const fileLine=(f,extra='')=>`<li><button type="button" class="ev-link" data-wk-view="${h(f.id)}">${h(f.name)}</button><small>${h(f.type)}${f.date?' · '+h(f.date):''}</small>${extra}</li>`;
function jobHtml(j){
 const mine=allFiles().filter(f=>f.jobId===j.id),refs=allFiles().filter(f=>f.jobId!==j.id&&(j.refs?.includes(f.id)||j.from&&f.jobId===j.from||W.alike(f.topic,j.topic)>=.55)).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,8);
 const free=allFiles().filter(f=>!f.jobId&&f.year===jobYear(j)).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,200);
 return `<button type="button" class="ev-link" data-wk-job="">← 사업 목록</button>
 <div class="ev-edit" data-wk-edit="${h(j.id)}"><div class="ev-grid"><label class="wide">사업 이름<input data-j="title" value="${h(j.title)}" maxlength="60"></label><label>영역<select data-j="sec">${options(W.SECTIONS,j.sec)}</select></label><label>마감${j.prevDue?` (지난번 ${h(md(j.prevDue))})`:''}<input type="date" data-j="due" value="${h(j.due)}"></label></div>
 <h4>할 일</h4>${(j.tasks||[]).map(t=>`<div class="wk-task ${t.done?'done':''}"><input type="checkbox" data-t="done" data-id="${h(t.id)}" ${t.done?'checked':''} aria-label="${h(t.t)} 마침"><input data-t="t" data-id="${h(t.id)}" value="${h(t.t)}" aria-label="할 일" maxlength="80"><input type="date" data-t="due" data-id="${h(t.id)}" value="${h(t.due)}" aria-label="날짜"><button type="button" class="ev-x" data-wk-deltask="${h(t.id)}" aria-label="할 일 빼기">✕</button>${t.done?`<small>${h(md(t.done))}에 마침</small>`:t.src?`<small title="공문 원문">공문: ${h(t.src)}</small>`:t.prev?`<small>지난번 ${h(md(t.prev))}</small>`:''}</div>`).join('')}
 <form class="wk-new" data-wk-form="task"><input name="t" placeholder="할 일 더하기" aria-label="할 일 더하기" maxlength="80" required><button class="btn btn-secondary">더하기</button></form>
 ${root.TeskDocs?.jobBox(j)||''}
 ${root.TeskFlow?.jobBox(j)||''}
 <h4>이 사업의 문서</h4>${mine.length?`<ul class="wk-files">${mine.map(f=>fileLine(f,`${root.TeskDocs?.fileExtra(f)||''} <button type="button" class="ev-link" data-wk-detach="${h(f.id)}">떼기</button>`)).join('')}</ul>`:'<p class="wk-dim">아직 없어요.</p>'}
 <div class="ev-actions"><label class="btn btn-sm btn-secondary ev-file">파일 올리기<input type="file" multiple data-wk-up="${h(j.id)}" aria-label="사업에 파일 올리기"></label>${free.length?`<select data-wk-attach aria-label="보관함에서 붙이기"><option value="">보관함에서 붙이기…</option>${free.map(f=>`<option value="${h(f.id)}">${h(f.name)}</option>`).join('')}</select>`:''}</div>
 ${refs.length?`<h4>지난번에 쓴 비슷한 문서</h4><ul class="wk-files">${refs.map(f=>fileLine(f)).join('')}</ul>`:''}
 ${root.TeskBudget?.jobBox(j)||''}
 <label class="wk-l">결과 한 줄 <small>자기실적평가서의 추진 실적으로 들어가요.</small><textarea data-j="result" rows="2" placeholder="${h(j.prevResult?'지난번: '+j.prevResult:'예: 학생회와 연계한 건강체력 체육회 개최')}">${h(j.result)}</textarea></label>
 <label class="wk-l">메모 <small>다음 해로 복사해도 남아요.</small><textarea data-j="memo" rows="2">${h(j.memo)}</textarea></label>
 <label class="wk-chk"><input type="checkbox" data-j="yearly" ${j.yearly!==false?'checked':''}> 내년 이맘때 다시 알리기</label>
 <div class="ev-foot"><button type="button" class="ev-link danger" data-wk-deljob="${h(j.id)}">사업 지우기</button>${j.doneAt?`<button type="button" class="btn btn-secondary" data-wk-undone="${h(j.id)}">다시 열기</button>`:`<button type="button" class="btn btn-primary" data-wk-done="${h(j.id)}">일 마침</button>`}</div></div>`;
}

/* ── 한 줄 실적 ── */
function logPreview(){const p=W.parseLog(ui.log,today());return ui.log.trim()?`${h(md(p.date))} · <b>${h(p.kind)}</b> · ${h(p.text||'내용을 적어 주세요')}${p.hours?' · '+p.hours+'시간':''}${p.count?' · '+p.count+'회':''}`:'날짜, 시간, 횟수를 함께 적으면 알아서 나눠요. 날짜가 없으면 오늘로 적어요.';}
function logsHtml(){
 const list=logs(ui.year).sort((a,b)=>b.date.localeCompare(a.date)),t=W.totals(list);
 return `<form class="wk-new" data-wk-form="log"><input name="log" data-wk-log value="${h(ui.log)}" placeholder="예: 5/12 AI 활용 수업 연수 15시간" aria-label="한 줄 실적" maxlength="200" required autocomplete="off"><button class="btn btn-primary">적기</button></form><p class="wk-dim" id="wk-logp">${logPreview()}</p>
 ${list.length?`<p class="ev-note">연수 <b>${t.hours}시간</b> · 수업공개 <b>${t.open}회</b> · 학부모 상담 <b>${t.parent}회</b> · 대회 지도 <b>${t.contest}회</b></p>`:empty('아직 적은 실적이 없어요','연수, 공개수업, 대회 지도처럼 테스크 밖에서 한 일을 그때그때 한 줄로 적어 두면 연말에 자기실적평가서로 모여요.')}
 ${list.map(l=>ui.editLog===l.id?`<form class="ev-edit" data-wk-form="editlog"><div class="ev-grid"><label>날짜<input type="date" name="date" value="${h(l.date)}" required></label><label>종류<select name="kind">${options(W.KIND_NAMES,l.kind)}</select></label><label>영역<select name="sec">${options(W.SECTIONS,l.sec)}</select></label><label>시간<input type="number" name="hours" min="0" step="0.5" value="${l.hours||''}"></label><label>횟수<input type="number" name="count" min="0" value="${l.count||''}"></label><label class="wide">내용<input name="text" value="${h(l.text)}" required maxlength="200"></label></div><div class="ev-foot"><button type="button" class="ev-link danger" data-wk-dellog="${h(l.id)}">지우기</button><button type="button" class="btn btn-secondary" data-wk-editlog="">취소</button><button class="btn btn-primary">저장</button></div></form>`
  :`<div class="ev-item"><div><b>${h(W.logLine(l))}</b><small>${h(md(l.date))} · ${h(l.kind)} · ${h(l.sec)}</small></div><span><button type="button" class="btn btn-sm btn-secondary" data-wk-editlog="${h(l.id)}">고치기</button></span></div>`).join('')}`;
}

/* ── 문서 보관함 ── */
function filesHtml(){
 const all=allFiles(),pickable=WorkFiles.canPick(),q=ui.q.trim();
 const list=q?W.search(all,q,{year:thisYear(),textOf:id=>texts.get(id)||'',jobTitle:id=>id?job(id)?.title||'':''}):all.filter(f=>f.year===ui.year).sort((a,b)=>b.date.localeCompare(a.date));
 return `<form class="wk-new" data-wk-form="find"><input name="q" type="search" value="${h(ui.q)}" placeholder="예: 작년 현장체험학습 품의" aria-label="문서 찾기"><button class="btn btn-secondary">찾기</button></form>
 <div class="ev-actions">${pickable?`<button type="button" class="btn btn-primary" data-wk-scan>업무 폴더 살펴보기</button><button type="button" class="ev-link" data-wk-scan="new">다른 폴더 고르기</button>`:''}<label class="btn btn-secondary ev-file">파일 올리기<input type="file" multiple data-wk-up aria-label="문서 올리기"></label></div>
 <p class="wk-dim">한글, PDF, 엑셀, 워드 파일을 선생님 계정에 보관해서 어디서나 찾고 받을 수 있어요. 컴퓨터에 있는 원본은 고치지 않아요. HWPX는 큰 사진만 줄여 두고, 8MB가 넘으면 글만 보관해요.</p>
 <label class="wk-chk"><input type="checkbox" data-wk-raw ${rawOn()?'checked':''}> 사진 원본 그대로 보관하기 (자리를 더 써요)</label>
 ${q?`<p class="ev-note">「${h(q)}」 ${list.length}개 <button type="button" class="ev-link" data-wk-clearq>찾기 끝내기</button></p>`:''}
 ${list.length?list.slice(0,150).map(fileHtml).join('')+(list.length>150?`<p class="wk-dim">${list.length}개 중 150개만 보여요. 찾기를 써 주세요.</p>`:''):q?empty('찾는 문서가 없어요','낱말을 줄이거나 다른 말로 찾아 보세요.'):empty(ui.year+'학년도 문서가 아직 없어요','업무 폴더를 한 번 골라 두면 새로 생긴 파일만 골라서 보여 드려요.')}`;
}
function fileHtml(f){
 const openNow=ui.open===f.id;
 return `<div class="ev-item wk-file"><div><b>${h(f.name)}</b><small>${[h(f.type),f.date?h(f.date):'날짜 모름',f.yearly&&'해마다 알림',f.kept?(f.slim&&f.kept<f.size?kb(f.size)+' → '+kb(f.kept):kb(f.kept)):f.kept===0&&f.size?'글만 보관':'',f.jobId&&job(f.jobId)&&'사업: '+h(job(f.jobId).title)].filter(Boolean).join(' · ')}</small></div><span><button type="button" class="btn btn-sm btn-secondary" data-wk-view="${h(f.id)}">보기</button><button type="button" class="btn btn-sm btn-secondary" data-wk-open="${openNow?'':h(f.id)}" aria-expanded="${openNow}">고치기</button></span>
 ${openNow?`<div class="wk-fedit" data-wk-fedit="${h(f.id)}"><div class="ev-grid"><label>종류<select data-f="type">${options(W.TYPE_NAMES,f.type)}</select></label><label>학년도<input type="number" min="2000" max="2100" data-f="year" value="${f.year}"></label><label>쓴 날<input type="date" data-f="date" value="${h(f.date)}"></label></div><label class="wk-chk"><input type="checkbox" data-f="yearly" ${f.yearly?'checked':''}> 내년 이맘때 다시 알리기</label><button type="button" class="ev-link danger" data-wk-delfile="${h(f.id)}">보관함에서 빼기</button></div>`:''}</div>`;
}
function scanHtml(){
 const s=ui.scan;if(s.busy)return `<div class="ev-empty"><b>${h(s.busy)}</b><p>원본 파일은 읽기만 해요.</p><button type="button" class="btn btn-secondary" data-wk-stop>그만두기</button></div>`;
 const on=s.list.filter(x=>x.on).length,ys=[...new Set(s.list.map(x=>x.year))].sort((a,b)=>b-a);
 return `<div class="ev-edit wk-scan"><h3>${s.list.length}개를 찾았어요</h3><p class="wk-dim">연도와 종류가 맞는지 봐 주세요. 수업 자료와 개인 이름이 들어갈 수 있는 추천서·의견서는 빼 두었어요.${s.more?' 파일이 너무 많아 3,000개까지만 봤어요.':''}</p>
 ${ys.map(y=>`<section><h4>${y||'연도 모름'} <button type="button" class="ev-link" data-wk-all="${y}">${s.list.some(x=>x.year===y&&!x.on)?'모두 고르기':'모두 빼기'}</button></h4>${s.list.map((x,i)=>x.year!==y?'':`<div class="wk-srow"><input type="checkbox" data-s="on" data-i="${i}" ${x.on?'checked':''} aria-label="${h(x.name)} 넣기"><div><b>${h(x.name)}</b><small>${h(x.path.replace(/[^\/]*$/,''))}${x.id?' · 고친 파일':''}${x.why?' · '+h(x.why):''}</small></div><select data-s="type" data-i="${i}" aria-label="종류">${options(W.TYPE_NAMES,x.type)}</select><input type="number" data-s="year" data-i="${i}" value="${x.year}" aria-label="학년도"><label class="wk-chk"><input type="checkbox" data-s="yearly" data-i="${i}" ${x.yearly?'checked':''}> 해마다</label></div>`).join('')}</section>`).join('')}
 <div class="ev-foot"><button type="button" class="btn btn-secondary" data-wk-stop>취소</button><button type="button" class="btn btn-primary" data-wk-put ${on?'':'disabled'}>고른 ${on}개 넣기</button></div></div>`;
}
/* 찾은 파일을 하나씩 읽어 연도와 종류를 나눈다. 이미 넣은 것은 건너뛰고, 고친 것은 같은 자리에 새로 넣는다 */
async function readAll(found,{jobId='',more=false,quiet=false}={}){
 const have=allFiles(),moved=W.movedFiles(found),seen=new Set(),todo=[],late=[];
 found.forEach(x=>{const k=x.name+'|'+x.size;if(seen.has(k))return;seen.add(k);const same=have.find(f=>f.path===x.path)||have.find(f=>f.name===x.name&&f.size===x.size);if(same&&same.size===x.size&&(same.mt===x.mt||same.path!==x.path)){if(same.kept===undefined&&same.size>OLD_KEEP)late.push([same,x]);return;}todo.push({...x,id:same?.id||''});});
 for(const [f,x] of late){try{const t=texts.get(f.id)??(await WorkFiles.read(x.file)).text;editFile(f.id,await files.keep(f.id,{name:f.name,text:t,file:x.file,raw:rawOn()}));}catch(e){console.warn('큰 문서를 보관하지 못했어요',e);}}   // 예전에는 650KB 가 넘으면 글만 올렸다
 if(!todo.length){ui.scan=null;render();return showToast(late.length?'새 문서는 없고, 전에 글만 보관했던 큰 문서 '+late.length+'개의 파일도 보관했어요.':found.length?'새로 생기거나 고친 문서가 없어요.':'읽을 수 있는 문서가 없어요.');}
 const run=ui.scan={busy:'읽는 중…',list:[]};
 for(const x of todo){
  if(ui.scan!==run)return;run.busy=`${run.list.length+1}/${todo.length}개 읽는 중…`;if(run.list.length%3===0)render();
  let text='',why='';try{const r=await WorkFiles.read(x.file);text=r.text||'';why=r.why||'';}catch(e){why='글을 읽지 못해 이름만 넣어요';}
  const old=x.id&&file(x.id),i=W.fileInfo({name:x.name,text,modified:x.modified,moved:moved.has(x.path)});
  run.list.push({...x,...i,...(old?{type:old.type,year:old.year,yearly:old.yearly}:{}),date:i.from?i.date:'',text,why,jobId:jobId||old?.jobId||'',on:!!jobId||!!old||!OFF.includes(i.type)});
 }
 if(ui.scan!==run)return;
 run.busy='';run.more=more;run.list.sort((a,b)=>b.year-a.year||String(b.date).localeCompare(a.date));
 if(quiet)await putScan();else render();
}
async function putScan(){
 const s=ui.scan,list=s.list.filter(x=>x.on);ui.scan={busy:list.length+'개 넣는 중…',list:[]};render();let bad=0;
 for(const x of list){const id=x.id||W.uid('f');let k={};
  try{k=await files.keep(id,{name:x.name,text:x.text,file:x.file,raw:rawOn()})||{};}catch(e){bad++;console.warn('글을 이 기기에 두지 못했어요',e);}
  saveFile(id,{name:x.name,path:x.path,size:x.size,mt:x.mt,date:x.date||'',year:Number(x.year)||thisYear(),type:x.type,topic:W.topicOf(x.name,x.type),yearly:!!x.yearly,jobId:x.jobId||'',...k,head:String(x.text||'').replace(/\s+/g,' ').slice(0,120)});
  texts.set(id,x.text||'');}
 ui.scan=null;render();showToast('문서 '+list.length+'개를 넣었어요.'+(bad?' '+bad+'개는 글 내용을 저장하지 못했어요.':''));
}
async function scanFolder(fresh){
 try{let d=fresh?null:await files.folder();if(!d)d=await files.pickFolder();if(!await files.allow(d))return showToast('폴더를 읽도록 허용해 주세요.');
  const run=ui.scan={busy:'「'+d.name+'」 폴더를 살펴보는 중…',list:[]};ui.tab='files';render();const r=await files.scan(d);if(ui.scan===run)await readAll(r.list,{more:r.more});
 }catch(e){ui.scan=null;render();if(e?.name!=='AbortError')showToast('폴더를 읽지 못했어요. 「다른 폴더 고르기」로 다시 골라 주세요.');}
}
async function view(id){
 const f=file(id);if(!f)return;ui.view=document.activeElement;let t=texts.get(id);
 if(t==null){try{t=await files.text(id)??await files.fetchText(id);}catch(_e){t=null;}if(t!=null)texts.set(id,t);}
 closeView(false);const el=document.createElement('div');el.id='wk-view';
 el.innerHTML=`<div class="ev-dim" data-x></div><div class="ev-sheet wk-sheet" role="dialog" aria-modal="true" aria-label="${h(f.name)}"><header><h3>${h(f.name)}</h3><button type="button" class="ev-nav" data-x aria-label="닫기">✕</button></header><pre tabindex="0">${t?h(t):'이 기기에서 볼 수 있는 글이 없어요. 원본을 받아 확인해 주세요.'}</pre><div class="ev-actions"><button type="button" class="btn btn-primary" data-dl>${f.made?'한글 파일로 받기':/\.hwpx$/i.test(f.name)?'HWPX로 받기':'원본 받기'}</button>${t?'<button type="button" class="btn btn-secondary" data-cp>글 복사</button>':''}</div></div>`;
 (host||document.body).append(el);el.querySelector('.ev-nav').focus();
 el.onclick=async e=>{e.stopPropagation();const b=e.target.closest('[data-x],[data-dl],[data-cp]');if(!b)return;if('x' in b.dataset)return closeView();if('cp' in b.dataset)return copy(t);
  if(f.made){try{save(await _createPlainHwpxBlob(t||'',f.name),f.name+'.hwpx');}catch(e){showToast('한글 파일을 만들지 못했어요: '+e.message);}return;}
  b.disabled=true;const o=await files.original(id,f).catch(()=>null);b.disabled=false;b.focus();if(!o)return showToast('원본은 처음 넣은 컴퓨터의 업무 폴더에 있어요: '+f.path);save(o,f.name);if(o.slim)showToast('사진 '+o.slim+'장의 크기만 줄인 HWPX예요. 글과 표, 모양은 그대로예요.');};
 el.onkeydown=e=>{if(e.key==='Escape')closeView();};
}
function closeView(back=true){document.getElementById('wk-view')?.remove();if(back)ui.view?.focus?.();}
function save(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);}
async function copy(t){try{await navigator.clipboard.writeText(t);showToast('복사했어요.');}catch(_e){showToast('복사하지 못했어요. 글을 직접 골라 복사해 주세요.');}}

/* ── 자기실적평가서 ── */
const selfDoc=()=>'self-'+ui.year,selfRows=k=>rows(selfDoc()).filter(r=>r.k===k).sort((a,b)=>a.n-b.n);
const putSelf=e=>put(selfDoc(),'self',e,ui.year);
function facts(){
 const y=ui.year,t=W.totals(logs(y)),inY=d=>/^\d{4}-\d\d-\d\d/.test(String(d||''))&&W.schoolYear(String(d).slice(0,10))===y,now=y===thisYear();
 let set={};try{set=JSON.parse(localStorage.getItem('tesk-settings')||'{}');}catch(_e){}
 const counsel=(typeof counselRecords!=='undefined'?counselRecords:[]).filter(r=>inY(r.date)).length,evals=(()=>{try{return TeskEvals.store().list('round').filter(d=>!d.meta?.del&&inY(d.meta?.date)).length;}catch(_e){return 0;}})();
 const weekly=selfRows('b').find(b=>/수업시간/.test(b.label.replace(/\s/g,'')));
 return {...t,student:t.student+counsel,counsel,evals,students:now&&typeof students!=='undefined'?students.length||'':'',className:now?set.className||'':'',grade:now?Number(String(set.className||'').match(/(\d)\s*학년/)?.[1])||0:0,weekly:Number(String(weekly?.v||weekly?.prev||'').match(/\d+/)?.[0])||''};
}
function prevFiles(){return allFiles().filter(f=>f.type==='자기실적평가'&&f.year<=ui.year).sort((a,b)=>b.date.localeCompare(a.date));}
async function makeSelf(list){
 let prev=null,score=[];const bad=[];
 for(const x of list){try{const r=await WorkFiles.read(x);const p=W.parseSelf(r.text);if(p.sections.length&&!prev)prev=p;const s=W.parseScore(r.tables);if(s.length&&!score.length)score=s;if(!p.sections.length&&!s.length)bad.push(x.name);}catch(e){bad.push(x.name);}}
 const f=facts(),out={},have=rows(selfDoc()),src=new Set(Object.values(db().get(selfDoc())?.entries||{}).map(e=>e.src).filter(Boolean));let n=have.reduce((m,r)=>Math.max(m,r.n||0),0)+1,added=0;
 W.draftLines({prev,jobs:jobs().filter(j=>jobYear(j)===ui.year),logs:logs(ui.year)}).forEach(l=>{if(src.has(l.src))return;out[W.uid('l')]={k:'l',...l,n:n++};added++;});
 (prev?.basics||[]).forEach(b=>{if(src.has('b:'+b.label))return;const v=W.basicValue(b.label,f);out[W.uid('b')]={k:'b',src:'b:'+b.label,label:b.label,prev:b.value,v:v||b.value,st:v?'ok':'old',n:n++};});
 score.forEach(s=>{const key='s:'+s.area+s.name;if(src.has(key))return;out[W.uid('s')]={k:'s',src:key,...s,pick:-1,n:n++};});
 if(Object.keys(out).length)putSelf(out);
 render();showToast(bad.length?'「'+bad[0]+'」에서 평가서 칸을 찾지 못했어요.':added?'초안에 '+added+'줄을 넣었어요.':'새로 넣을 기록이 없어요.');
}
async function selfFromLibrary(){
 const list=[];for(const f of prevFiles().filter(f=>f.year<ui.year||W.gap(f.date||today(),today())>150).slice(0,4)){const o=await files.original(f.id,f).catch(()=>null);if(o)list.push(o);}
 await makeSelf(list);
}
function lineHtml(l){return `<div class="wk-line ${l.st}"><textarea rows="1" data-l="${h(l.id)}" aria-label="문장">${h(l.t)}</textarea><span>${l.st==='old'?`<em>작년 문장</em><button type="button" class="btn btn-sm btn-secondary" data-wk-keep="${h(l.id)}">올해도 맞음</button>`:''}<button type="button" class="ev-x" data-wk-delline="${h(l.id)}" aria-label="문장 빼기">✕</button></span></div>`;}
function selfHtml(){
 const L=selfRows('l'),B=selfRows('b'),S=selfRows('s'),f=facts(),prev=prevFiles().filter(x=>x.year<ui.year),old=[...L,...B].filter(x=>x.st==='old').length;
 const start=`<div class="ev-actions"><button type="button" class="btn ${L.length?'btn-secondary':'btn-primary'}" data-wk-self>${L.length?'올해 기록 다시 모으기':'올해 초안 만들기'}</button><label class="btn btn-secondary ev-file">작년 평가서 올리기<input type="file" multiple accept=".hwp,.hwpx" data-wk-selfup aria-label="작년 평가서 올리기"></label></div><p class="wk-dim">${prev.length?'보관함의 '+prev.slice(0,3).map(x=>'「'+h(x.name)+'」').join(', ')+'을 틀로 써요.':'작년에 낸 한글 파일을 올리면 그 틀과 목표를 가져와요. 없어도 올해 기록으로 만들 수 있어요.'}</p>`;
 if(!L.length&&!B.length&&!S.length)return start+empty(ui.year+'학년도 자기실적평가서','마친 사업과 한 줄 실적을 네 영역으로 모아 드려요. 기록에 없는 일은 지어내지 않아요.');
 const total=S.reduce((s,x)=>s+(x.pick>=0?x.choices[x.pick].score:0),0),leftS=S.filter(x=>x.pick<0).length;
 return `${start}<p class="ev-note">올해 기록: 학생 상담 ${f.student}회 · 학부모 상담 ${f.parent}회 · 수업공개 ${f.open}회 · 연수 ${f.hours}시간 · 과정평가 ${f.evals}회</p>${old?`<p class="ev-note warn">작년 문장 ${old}개를 아직 확인하지 않았어요. 「올해도 맞음」을 누르거나 고친 것만 복사돼요.</p>`:''}
 <div class="ev-actions"><button type="button" class="btn btn-primary" data-wk-selfform>한글 양식에 채우기</button><button type="button" class="btn btn-secondary" data-wk-copyall>확인한 것 모두 복사</button></div>
 ${B.length?`<section class="ev-edit"><h3>기초 자료</h3>${B.map(b=>`<div class="wk-basic ${b.st}"><label>${h(b.label)}<input data-b="${h(b.id)}" value="${h(b.v)}"></label><small>작년: ${h(b.prev||'빈칸')}</small>${b.st==='old'?`<button type="button" class="btn btn-sm btn-secondary" data-wk-keep="${h(b.id)}">올해도 맞음</button>`:''}</div>`).join('')}</section>`:''}
 ${W.SECTIONS.map(s=>{const m=L.filter(l=>l.sec===s);return `<section class="ev-edit"><h3>${h(s)}</h3>${[['goal','추진 목표'],['result','추진 실적'],['etc','그 밖의 사항']].map(([k,n])=>{const x=m.filter(l=>l.kind===k);return k==='etc'&&!x.length?'':`<h4>${n} <button type="button" class="ev-link" data-wk-copysec="${h(s)}|${k}">복사</button></h4>${x.map(lineHtml).join('')}<button type="button" class="ev-link" data-wk-addline="${h(s)}|${k}">+ 한 줄 더하기</button>`;}).join('')}</section>`;}).join('')}
 ${S.length?`<section class="ev-edit"><h3>정량평가 <small>${total}점${leftS?' · '+leftS+'개 더 골라 주세요':''}</small></h3>${S.map(x=>{const g=x.pick<0?W.suggestScore(x,f):-1;return `<fieldset class="wk-score"><legend>${h(x.name)}</legend><small>작년: ${h(x.prev||'빈칸')}${x.got!=null?' · '+x.got+'점':''}</small><div>${x.choices.map((c,i)=>`<button type="button" class="ev-b phrase" data-wk-pick="${h(x.id)}|${i}" aria-pressed="${x.pick===i}">${h(c.label)} <b>${c.score}</b>${g===i?' · 올해 기록과 맞음':''}</button>`).join('')}</div></fieldset>`;}).join('')}</section>`:''}`;
}

/* ── 누르기 ── */
const taskEdit=(tid,v)=>{const j=job(ui.jobId);if(j)editJob(j.id,{tasks:j.tasks.map(t=>t.id===tid?{...t,...v}:t)});};
const selfRow=id=>rows(selfDoc()).find(r=>r.id===id),editSelf=(id,v)=>{const r=selfRow(id);if(r)putSelf({[id]:{...strip(r),...v}});};
const hide=(i,v,msg)=>{const a=alerts()[i];if(!a)return;put('memory','memory',{[a.topic]:{title:a.title,...v}});render();showToast(msg);};
const CLICK={
 wkTab:v=>{ui.tab=v;ui.jobId='';ui.scan=null;mods().forEach(m=>m.reset());render();},
 wkJob:v=>{ui.jobId=v;ui.tab='jobs';render();},
 wkStart:v=>{const a=alerts()[v];if(!a)return;if(a.topic==='자기실적평가서'){ui.tab='self';ui.year=thisYear();render();return selfFromLibrary();}
  const old=a.jobId&&job(a.jobId),id=W.uid('j'),refs=a.items.filter(x=>x.kind==='file').map(x=>x.id),title=W.titleOf(a.title);
  saveJob(id,old?copyRefs(W.copyJob(old,today()),refs):{...W.newJob({title,today:today()}),topic:a.topic,prevDue:a.date,refs});ui.jobId=id;render();showToast('올해 사업을 만들었어요. 날짜만 정해 주세요.');},
 wkSkip:v=>hide(v,{skip:alerts()[v]?.at.slice(0,4)},'올해는 알리지 않을게요.'),wkNever:v=>hide(v,{never:true},'다시 알리지 않을게요.'),
 wkBack:v=>{put('memory','memory',{[v]:{del:true}});render();},
 wkCopy:v=>{const j=job(v);if(!j)return;const id=W.uid('j');saveJob(id,W.copyJob(j,today()));ui.year=thisYear();ui.jobId=id;render();showToast('올해 사업으로 복사했어요. 날짜는 비워 두었어요.');},
 wkDone:v=>{const j=job(v),open=(j.tasks||[]).filter(t=>!t.done).length;if(open&&!confirm('아직 안 한 일이 '+open+'개 있어요. 이 사업을 마칠까요?'))return;editJob(v,{doneAt:today()});ui.jobId='';render();showToast(j.result?'일을 마쳤어요. 내년 이맘때 다시 알려 드릴게요.':'일을 마쳤어요. 결과 한 줄을 적어 두면 평가서에 그대로 들어가요.');},
 wkUndone:v=>{editJob(v,{doneAt:''});render();},
 wkDeljob:v=>{if(!confirm('이 사업을 지울까요? 붙인 문서는 보관함에 남아요.'))return;allFiles().filter(f=>f.jobId===v).forEach(f=>editFile(f.id,{jobId:''}));saveJob(v,{del:true});ui.jobId='';render();},
 wkDeltask:v=>{const j=job(ui.jobId);editJob(j.id,{tasks:j.tasks.filter(t=>t.id!==v)});render();},
 wkDetach:v=>{editFile(v,{jobId:''});render();},wkView:v=>{view(v);},wkOpen:v=>{ui.open=v;render();},
 wkEditlog:v=>{ui.editLog=v;render();},wkDellog:v=>{const l=logs(ui.year).find(x=>x.id===v);if(!l||!confirm('이 실적을 지울까요?'))return;put('logs-'+ui.year,'logs',{[v]:{del:true}},ui.year);ui.editLog='';render();},
 wkScan:v=>scanFolder(v==='new'),wkStop:()=>{ui.scan=null;render();},wkPut:()=>putScan(),wkClearq:()=>{ui.q='';render();},
 wkAll:v=>{const l=ui.scan.list.filter(x=>String(x.year)===v),on=l.some(x=>!x.on);l.forEach(x=>{x.on=on;});render();},
 wkDelfile:async v=>{const f=file(v);if(!f||!confirm('「'+f.name+'」을 보관함에서 뺄까요? 컴퓨터에 있는 원본은 그대로 있어요.'))return;put('files-'+f.year,'files',{[v]:{del:true}},f.year);texts.delete(v);render();try{await files.remove(v);}catch(e){console.warn('서버의 문서 글을 지우지 못했어요',e);showToast('목록에서는 뺐지만 서버에 둔 글은 지우지 못했어요.');}},
 wkSelf:()=>selfFromLibrary(),wkKeep:v=>{editSelf(v,{st:'ok'});render();},wkDelline:v=>{const r=selfRow(v);putSelf({[v]:{del:true,k:r.k,src:r.src||''}});render();},
 wkAddline:v=>{const [sec,kind]=v.split('|'),id=W.uid('l'),n=rows(selfDoc()).reduce((m,r)=>Math.max(m,r.n||0),0)+1;putSelf({[id]:{k:'l',sec,kind,label:'',t:'',st:'ok',src:'',n}});render();host.querySelector(`[data-l="${id}"]`)?.focus();},
 wkCopysec:v=>{const [s,k]=v.split('|'),t=W.selfText(selfRows('l'),s,k);t?copy(t):showToast('확인한 문장이 아직 없어요.');},wkSelfform:()=>{const t=W.selfAll(selfRows('b'),selfRows('l'));t?root.TeskForms.openFor('self',{text:t}):showToast('확인한 문장이 아직 없어요. 「올해도 맞음」을 누르거나 고쳐 주세요.');},wkCopyall:()=>copy(W.selfAll(selfRows('b'),selfRows('l'))),
 wkPick:v=>{const [id,i]=v.split('|'),r=selfRow(id);editSelf(id,{pick:r.pick===Number(i)?-1:Number(i)});render();}
};
const copyRefs=(j,refs)=>({...j,refs});
const FORM={
 job:d=>{const id=W.uid('j');saveJob(id,W.newJob({title:d.title,today:today()}));ui.year=thisYear();ui.jobId=id;render();},
 task:d=>{const j=job(ui.jobId);editJob(j.id,{tasks:[...(j.tasks||[]),{id:W.uid('t'),t:d.t.trim(),due:'',done:''}]});render();host.querySelector('[data-wk-form=task] input')?.focus();},
 log:d=>{const p=W.parseLog(d.log,today());if(!p.text)return showToast('무엇을 했는지 적어 주세요.');saveLog(W.uid('g'),p);ui.log='';ui.year=W.schoolYear(p.date);render();host.querySelector('[data-wk-log]')?.focus();},
 editlog:d=>{const old=ui.year,l={date:d.date,kind:d.kind,sec:d.sec,hours:Number(d.hours)||0,count:Number(d.count)||0,text:d.text.trim()};if(W.schoolYear(l.date)!==old)put('logs-'+old,'logs',{[ui.editLog]:{del:true}},old);saveLog(ui.editLog,l);ui.editLog='';render();},
 find:d=>{ui.q=d.q;render();}
};
const mods=()=>[root.TeskBudget,root.TeskDocs,root.TeskFlow,root.TeskYearly,root.TeskForms].filter(Boolean);
function bind(){
 host.onclick=ev=>{const b=ev.target.closest('button');if(!b||b.disabled||!host.contains(b))return;const c=Object.assign({},CLICK,...mods().map(m=>m.CLICK)),k=Object.keys(b.dataset).find(x=>c[x]);if(k){ev.preventDefault();c[k](b.dataset[k]);}};
 host.onsubmit=ev=>{ev.preventDefault();const f=ev.target;Object.assign({},FORM,...mods().map(m=>m.FORM))[f.dataset.wkForm]?.(Object.fromEntries(new FormData(f)),f);};
 host.oninput=ev=>{if('wkLog' in ev.target.dataset){ui.log=ev.target.value;document.getElementById('wk-logp').innerHTML=logPreview();}mods().forEach(m=>m.input(ev.target));};
 host.onchange=ev=>{const x=ev.target,d=x.dataset,v=x.type==='checkbox'?x.checked:x.value;
  if(mods().some(m=>m.change(x)))return;
  if('wkRaw' in d){v?localStorage.setItem(RAW,'1'):localStorage.removeItem(RAW);showToast(v?'이제 넣는 문서는 사진을 줄이지 않아요.':'이제 넣는 HWPX는 큰 사진을 줄여 보관해요.');}
  else if('wkYear' in d){root.TeskBudget?.reset();ui.year=Number(v);ui.jobId='';ui.editLog='';render();}
  else if('wkUp' in d){const l=files.fromInput(x.files);x.value='';if(l.length)readAll(l,{jobId:d.wkUp,quiet:!!d.wkUp});else showToast('한글, PDF, 엑셀, 워드 파일을 올려 주세요.');}
  else if('wkSelfup' in d){const l=[...x.files];x.value='';if(l.length)makeSelf(l);}
  else if('wkAttach' in d){if(v){editFile(v,{jobId:ui.jobId});render();}}
  else if(d.j){const id=ui.jobId;if(d.j==='title'&&!v.trim())return render();editJob(id,d.j==='title'?{title:v.trim(),topic:W.topicOf(v)}:{[d.j]:v});}
  else if(d.t){if(d.t==='done'){taskEdit(d.id,{done:v?today():''});render();}else taskEdit(d.id,{[d.t]:v});}
  else if(d.f){const id=x.closest('[data-wk-fedit]').dataset.wkFedit,f=file(id);if(d.f==='year'&&!(v>=2000&&v<=2100))return render();editFile(id,d.f==='type'?{type:v,topic:W.topicOf(f.name,v)}:{[d.f]:d.f==='year'?Number(v):v});if(d.f!=='date')render();}
  else if(d.s){const r=ui.scan.list[d.i];r[d.s]=d.s==='year'?Number(v):v;if(d.s==='type'){r.yearly=W.yearly(v)&&!!r.date;}render();}
  else if(d.l){editSelf(d.l,{t:v,st:'ok'});render();}
  else if(d.b){editSelf(d.b,{v,st:'ok'});render();}
 };
}
/* 첫 화면 알림에서 올 때는 마지막에 보던 탭이 아니라 알림이 있는 사업 목록을 연다 */
function show(tab){mods().forEach(m=>m.reset());ui.tab=tab||'jobs';ui.jobId='';ui.scan=null;ui.year=thisYear();root.goPage('work');}
/* 「문서 쓰기」 탭. 사업이나 예산에서 이어 쓸 때도 오므로 그쪽 상태를 지우지 않는다 */
function write(){ui.tab='write';ui.scan=null;root.goPage('work');}
/* 예산 장부(tesk-budget.js)가 같은 저장 자리를 쓴다 */
async function addFile({id,name,text,file=null,type,date,jobId='',made='',yid=''}){
 const old=id&&allFiles().find(f=>f.id===id),fid=id||W.uid('f'),i=W.fileInfo({name,text,modified:date}),kind=type||i.type;
 let k={};try{const r=await files.keep(fid,{name,text,file,raw:rawOn()});if(file)k=r||{};}catch(e){console.warn('글을 이 기기에 두지 못했어요',e);}
 saveFile(fid,{...(old?strip(old):{}),name,path:name,size:file?.size||0,mt:file?.lastModified||0,date,year:W.schoolYear(date),type:kind,topic:W.topicOf(name,kind),yearly:W.yearly(kind),jobId,made,...k,...(yid?{yid}:{}),head:String(text||'').replace(/\s+/g,' ').slice(0,120)});
 texts.set(fid,text||'');return fid;
}
function openJob(id){const j=job(id);if(!j)return show('jobs');mods().forEach(m=>m.reset());ui.tab='jobs';ui.scan=null;ui.jobId=id;ui.year=jobYear(j);root.goPage('work');}
/* 첫 화면 달력: 사업의 할 일과 마감. 따로 복사하지 않아 날짜를 고치면 달력도 바뀐다 */
function calendar(){
 const out={},add=(d,title,id)=>{if(d)(out[d]||=[]).push({title,jobId:id,type:'work',color:'var(--tesk)'});};
 try{jobs().filter(j=>!j.doneAt).forEach(j=>{const l=(j.tasks||[]).filter(t=>!t.done&&t.due);l.forEach(t=>add(t.due,j.title+' · '+t.t,j.id));if(j.due&&!l.some(t=>t.due===j.due))add(j.due,j.title+' · 마감',j.id);});}catch(_e){}
 return out;
}
const api={ui,rows,put,render,jobs,today,saveJob,editJob,saveLog,logs,allFiles,addFile,openJob,text:id=>texts.get(id)||'',ready:()=>!!db(),pull,years:()=>db().list('flow').map(d=>d.year)};
root.TeskWork={api,openJob,calendar,open,show,write,render,homeRows,store:db,files:()=>{db();return files;}};
})(window);
