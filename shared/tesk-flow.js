/* 1년 업무 흐름도 화면: 업무 화면의 「흐름도」 탭.
   계산 = flow-core.js. 저장은 tesk-work.js 의 자리(users/{선생님}/work)를 그대로 쓴다.
     flow-<학년도>  w…(업무) i…(내 일정) s…(학교 일정) m<학년도>(개학·방학식) r…(쉬는 날) opt(학년·담임 여부·맡은 업무) d-…(「이건 하셨나요?」의 답)
     flow-rules     선생님이 고친 업무 이름과 묶음, 목록에서 뺀 일. 해가 바뀌어도 따른다
   서버에는 제목·날짜·업무 이름·근거 문장 한 줄·메모·학교 일정만 올린다.
   문서의 이름과 글, 원본은 이 기기(IndexedDB)에만 둔다: WorkFiles.keepHere
   넣기 → (이 기기에 모두 둔다) → 올해 학년과 맡은 업무 고르기 → 추천에서 고르기 → 지도. 다음 해에는 넣어 둔 문서에서 다시 고른다 */
(function(root){
'use strict';
const C=root.FlowCore,R=root.FlowRemind,W=root.WorkCore,F=root.DocFlow,A=()=>root.TeskWork.api,h=v=>escHtml(String(v??'')),$=s=>document.querySelector('#work-host '+s);
const PICK=/\.(hwpx?|pdf|docx?|xlsx?|cell|pptx?|show|txt|zip)$/i,MAX_FILES=1500,MAX_ROWS=1000,RULES='flow-rules',KEEP='이 문서는 넣은 컴퓨터에서만 열려요.';
const ui={year:0,layer:'both',work:'',group:'',month:'',open:'',panel:'',imp:null,etc:new Set(),draft:{}};
let docs=new Map(),docsFor='',view=null,ready=Promise.resolve();
const thisYear=()=>W.schoolYear(A().today());
/* 처음 열 때: 11월부터는 새 학년도를 준비하는 때라 다음 학년도를 보여 준다. 올해 흐름도가 이미 있으면 올해 */
const year=()=>ui.year||=(+A().today().slice(5,7)>=11||+A().today().slice(5,7)<3)&&!A().rows('flow-'+thisYear()).some(r=>r.k==='i')?thisYear()+1:thisYear();
const doc=(y=year())=>'flow-'+y,all=(k,y)=>A().rows(doc(y)).filter(r=>r.k===k),rules=()=>A().rows(RULES).map(r=>({...r,topic:r.id})).filter(r=>r.k==='g');
const lean=o=>Object.fromEntries(Object.entries(o).filter(([k,v])=>k!=='id'&&k!=='u'&&v!==''&&v!==undefined&&v!==null&&v!==false));
const put=(e,y=year())=>A().put(doc(y),'flow',Object.fromEntries(Object.entries(e).map(([k,v])=>[k,lean(v)])),y),putRule=e=>A().put(RULES,'flowrule',e,0);
const rowIn=(y,id)=>A().rows(doc(y)).find(r=>r.id===id),editIn=(y,id,v)=>{const r=rowIn(y,id);if(r)put({[id]:{...r,...v}},y);},row=id=>rowIn(year(),id),edit=(id,v)=>editIn(year(),id,v);
const redraw=focus=>{A().render();if(focus)$(focus)?.focus();};
/* 반 명단에 있는 이름, 전화번호, 주민번호, 메일을 가린다. 서버에 올리는 글은 모두 이것을 거친다 */
function hider(){
 const list=(typeof students!=='undefined'?students:[]).map(s=>({num:s.num,name:String(s.name||'').trim()})),m=root.AiPrivacy.forRoster(list),full=list.map(s=>s.name).filter(n=>/^[가-힣]{3,}$/.test(n)).map(n=>new RegExp([...n].join('\\s*'),'g'));   // PDF 는 글자 사이가 벌어져 읽히기도 한다
 return (s,max=200)=>{let v=String(s||'');if(!v)return '';full.forEach(n=>{v=v.replace(n,'○○○');});return C.maskNames(F.styleText(m.mask(v),max).replace(/학생 \d{2}(?![\d명])/g,'○○○'));};
}

/* ── 지도에 보일 것 ── */
function data(y=year()){
 const works=new Map(all('w',y).map(w=>[w.id,w])),S=all('s',y),opt=rowIn(y,'opt')||{},marks=Object.fromEntries(all('m',y).map(m=>[m.y,m]));
 const days=n=>[...S.filter(s=>s.year===n&&!s.hid&&(s.kind==='off'||s.kind==='holiday'&&!C.holiday(s.date))).map(s=>({date:s.date,to:s.to||'',name:s.what})),...all('r',y).map(r=>({date:r.date,to:r.to||'',name:r.name}))];
 const cal=n=>C.calendar({year:n,marks:marks[n]||{},days:days(n)}),now=cal(y),items=all('i',y).filter(i=>works.has(i.w)),cals={},jobs=A().jobs(),files=A().allFiles();
 [...new Set([...items,...S].map(i=>i.year))].forEach(n=>{if(n&&n!==y)cals[n]=cal(n);});
 const G=i=>i.g||works.get(i.w).g||'',mine=C.plan(items,now,cals).map(r=>({...r,mine:true,g:G(r.item),name:works.get(r.item.w).name,title:r.item.what||works.get(r.item.w).name}));
 const has=S.filter(s=>s.year===y&&s.cal).length>=5;
 // 올해 학사일정표가 없으면 작년 것을 옮겨 보인다(행사와 시험만). 개학과 방학은 학교마다 정하므로 옮기지 않는다
 const school=[...S.filter(s=>s.year===y).map(s=>({id:s.id,item:s,date:s.date,to:s.to||'',why:s.cal?'올해 학사일정표에 적힌 날':'직접 적은 일정',ok:true,title:s.what})),
  ...(has?[]:C.plan(S.filter(s=>s.year!==y&&/^(event|exam)$/.test(s.kind)).map(s=>({id:s.id,w:'',kind:'event',year:s.year,old:s.date,oldTo:s.to||'',what:s.what,line:'',set:s.set,ok:s.ok})),now,cals).map(r=>({...r,item:S.find(s=>s.id===r.id),title:r.item.what})))];
 mine.forEach(r=>{if(r.item.kind!=='event'||r.ok||r.item.set)return;const s=school.find(s=>s.item.year===y&&s.item.kind==='event'&&Math.abs(W.gap(s.date,r.date))<=60&&W.alike(s.title.replace(/\(.*?\)|\s/g,''),r.name.replace(/\s/g,''))>=.7);if(s)s.date===r.date?r.same=true:r.hint=s.date;});
 mine.forEach(r=>{r.done=R.doneBy(r,{w:works.get(r.item.w),y,jobs,files});});
 return {y,works,mine,school,now,marks,opt,S,has,jobs,files};
}
const live=r=>!r.item.hid&&!r.dup;
/* 올해 보일 내 일정인가. 담임이 아니면 담임 일은, 올해 맡지 않은 업무는 숨긴다 */
const shown=(r,d)=>live(r)&&r.g!=='once'&&!(r.g==='home'&&d.opt.home==='n')&&!d.works.get(r.item.w).off&&(!ui.work||r.item.w===ui.work)&&(!ui.group||(ui.group==='ask'?!r.g:r.g===ui.group));
function rowsFor(d){
 // 학사일정표에도 공휴일이 적혀 있으면 한 번만 보인다
 const hol=ui.layer==='mine'||ui.work||ui.group?[]:C.holidaysOf(d.y).list.map(x=>({id:'',date:x.date,to:'',title:x.name,hol:true,ok:true,item:{}}));
 const m=ui.layer==='school'?[]:d.mine.filter(r=>shown(r,d)),s=ui.layer==='mine'||ui.work||ui.group?[]:d.school.filter(live).filter(r=>!(hol.length&&r.item.kind==='holiday'&&!r.item.own&&C.holiday(r.date)&&(!r.to||C.holiday(r.to)))&&!m.some(x=>x.item.kind==='event'&&x.date===r.date&&W.alike(x.name.replace(/\s/g,''),r.title.replace(/\s|\(.*?\)/g,''))>=.7));
 return [...m,...s,...hol].sort((a,b)=>a.date.localeCompare(b.date)||(a.hol?0:a.mine?2:1)-(b.hol?0:b.mine?2:1));
}

/* ── 먼저 알려 주기 ── 첫 화면의 「오늘 한 장」과 흐름도 위쪽에 같은 것을 보인다 */
const mineRows=d=>d.mine.filter(r=>!(r.g==='home'&&d.opt.home==='n')),busyOf=d=>R.busyWeeks({rows:mineRows(d),school:d.school,works:d.works}),changes=y=>all('c',y);
function notice(){
 const today=A().today(),out={now:[],miss:[],next:[],busy:[],chg:[]};
 [thisYear(),thisYear()+1].forEach(y=>{
  changes(y).forEach(c=>out.chg.push({...c,y}));if(!all('i',y).length)return;
  const d=data(y),r=R.remind({y,rows:mineRows(d),works:d.works,jobs:d.jobs,files:d.files,today});out.now.push(...r.now);out.miss.push(...r.miss.map(x=>({...x,y})));out.next.push(...r.next.map(x=>({...x,y})));
  out.busy.push(...busyOf(d).filter(w=>w.to>=today&&W.gap(today,w.from)<=28));});
 out.next.sort((a,b)=>a.date.localeCompare(b.date));out.next.splice(5);return out;
}
const sayBusy=w=>`${R.weekName(w.from)}(${C.md(w.from)}~${w.from.slice(0,7)===w.to.slice(0,7)?+w.to.slice(8)+'일':C.md(w.to)})에 할 일이 ${w.mine.length}개${w.school.length?`, 학교 행사 「${w.school[0].title}」${w.school.length>1?' 외 '+(w.school.length-1)+'개':''}도`:''} 있어요.`;
const act=(k,v,l,c='ev-link')=>`<button type="button" class="${c}" data-${k}="${h(v)}">${l}</button>`;
const nowItem=(g,home)=>{const [r,...rest]=g.rows,key=g.y+'|'+g.id;
 return `<li class="${r.left<=0?'hot':''}"><em>${R.when(r.date,A().today())}</em><div>${act('fn-open',g.y+'|'+r.id,h(g.name))}${r.title!==g.name?` <small>${h(r.title)}</small>`:''}<p>${h([r.say.did,r.say.now].filter(Boolean).join(' '))}</p>${rest.length&&home!==true?`<p>이어서 ${rest.slice(0,3).map(x=>h(x.title)+' '+h(C.md(x.date))).join(', ')}</p>`:''}<span class="fn-do">${act('fn-start',key,home===true?'시작하기':'올해 사업으로 시작','btn btn-sm btn-primary')}${act('fn-did',g.y+'|'+r.id,'했어요')}${act('fn-nap',key,'1주 뒤에')}${home===true?'':act('fn-skip',key,'올해는 안 함')}</span></div></li>`;};
const missItem=r=>`<li><em>${C.KIND_NAMES[r.item.kind]}</em><div>${act('fn-open',r.y+'|'+r.id,h(r.title===r.name||r.title.includes(r.name)?r.title:r.name+' · '+r.title))}<p>${h([r.say.did,r.say.now].filter(Boolean).join(' '))}</p><span class="fn-do">${act('fn-did',r.y+'|'+r.id,'했어요')}${act('fn-hide',r.y+'|'+r.id,'올해는 없어요')}</span></div></li>`;
/* 바뀐 학교 일정: 확인을 누를 때까지 보인다 */
const chgHtml=c=>`<section class="fn-chg"><h3>학교 일정이 바뀌었어요 <small>${c.list.length}개</small></h3><p>${h(c.name)}</p><ul>${c.list.map((x,n)=>`<li class="c-${x.t}">${h(R.sayDiff(x))}${x.t==='del'?' '+act('fn-back',c.y+'|'+c.id+'|'+n,'다시 넣기'):''}</li>`).join('')}</ul>${act('fn-seen',c.y+'|'+c.id,'확인했어요','btn btn-sm btn-secondary')}</section>`;
/* 첫 화면에 넣을 묶음: [이름, 줄, 없을 때 글, 더 보기]. 알릴 것이 없으면 아예 보이지 않는다 */
function homeGroups(){
 const n=notice(),out=[];
 if(n.now.length)out.push(['시작할 일',n.now.slice(0,2).map(g=>nowItem(g,true)),'',(n.now.length>2?`<details><summary>${n.now.length-2}개 더</summary><ul>${n.now.slice(2).map(g=>nowItem(g,true)).join('')}</ul></details>`:'')]);
 if(n.miss.length)out.push(['빠진 일은 없나요',[],'',`<details><summary>작년 이맘때 했는데 올해는 표시가 없는 일 ${n.miss.length}개</summary><p>문서가 없을 뿐, 이미 하셨을 수 있어요.</p><ul>${n.miss.map(missItem).join('')}</ul></details>`]);
 if(n.busy.length)out.push(['바쁜 주',n.busy.slice(0,2).map(w=>`<li><div>${h(sayBusy(w))}</div></li>`),'']);
 n.chg.forEach(c=>out.push(['학교 일정이 바뀌었어요',c.list.slice(0,4).map(x=>`<li><div>${h(R.sayDiff(x))}</div></li>`),'',`${c.list.length>4?`<p>그 밖에 ${c.list.length-4}개. 업무의 흐름도에서 모두 볼 수 있어요.</p>`:''}${act('fn-seen',c.y+'|'+c.id,'확인했어요')}`]));
 return out;
}
function nowHtml(d){
 const n=notice(),mine=k=>n[k].filter(x=>x.y===d.y),now=mine('now'),miss=mine('miss'),next=mine('next');
 return `${changes(d.y).map(c=>chgHtml({...c,y:d.y})).join('')}<section class="fn-now" aria-label="먼저 알려 드려요">${now.length?`<h3>이번에 시작할 일 <small>${now.length}개</small></h3><ul>${now.map(g=>nowItem(g)).join('')}</ul>`:`<p class="wk-dim">지금 시작할 일은 없어요.${next[0]?` 다음은 ${h(C.mdw(next[0].date))} 「${h(next[0].title)}」이에요. 때가 되면 첫 화면에서 알려 드려요.`:''}</p>`}
 ${miss.length?`<details><summary>작년 이맘때 했는데 올해는 표시가 없는 일 ${miss.length}개</summary><p class="wk-dim">문서가 없을 뿐, 이미 하셨을 수 있어요. 「했어요」를 누르면 지도에도 표시돼요.</p><ul>${miss.map(missItem).join('')}</ul></details>`:''}</section>`;
}
/* 「작년 이맘때 한 일」(업무 보관함의 알림)과 같은 일을 첫 화면에서 두 번 알리지 않는다 */
const covers=topic=>notice().now.some(g=>[...(rowIn(g.y,g.id)?.topics||'').split(' '),W.topicOf(g.name)].some(t=>t&&W.sameWork(t,topic)));
const again=()=>{if(document.getElementById('page-home')?.classList.contains('active'))root.renderHome();else redraw();},two=v=>{const i=v.indexOf('|');return [+v.slice(0,i),v.slice(i+1)];};
/* 흐름도 → 올해 사업. 날짜, 작년에 한 사업의 할 일, 보관함의 작년 문서를 함께 잇는다 */
function start(y,wid){
 const d=data(y),w=d.works.get(wid);if(!w)return;const had=R.jobOf(w,y,d.jobs.filter(j=>!j.doneAt));if(had)return root.TeskWork.openJob(had.id);
 const topics=[...(w.topics||'').split(' '),W.topicOf(w.name)].filter(Boolean),like=t=>topics.some(x=>W.sameWork(x,t||'')),prev=d.jobs.filter(j=>j.doneAt&&like(j.topic)).sort((a,b)=>b.doneAt.localeCompare(a.doneAt))[0],id=W.uid('j');
 A().saveJob(id,{...R.jobFrom({work:w,y,rows:d.mine.filter(r=>!r.done||r.item.did),prev,today:A().today()}),refs:d.files.filter(f=>f.year<y&&like(f.topic)).slice(0,8).map(f=>f.id)});
 root.TeskWork.openJob(id);showToast('올해 사업을 만들었어요. 날짜는 흐름도에서 가져왔어요.');
}
/* 흐름도의 날짜가 바뀌면, 직접 고치지 않은 사업의 할 일도 따라간다 */
function sync(y=year()){
 const rows=data(y).mine;let n=0;A().jobs().filter(j=>j.fy===y&&!j.doneAt).forEach(j=>{const v=R.follow(j,rows);if(v){n+=v.n;const {n:_n,...x}=v;A().editJob(j.id,x);}});return n;
}
const NOTICE={
 fnOpen:v=>{const [y,id]=two(v),r=data(y).mine.find(r=>r.id===id);if(!r)return;root.TeskWork.show('flow');ui.year=y;ui.open=id;ui.month=r.date.slice(0,7);ui.work='';ui.group='';ui.layer='both';redraw();document.querySelector('#work-host .fl-row.on')?.scrollIntoView({block:'center'});},
 fnStart:v=>start(...two(v)),fnDid:v=>{const [y,id]=two(v),on=!rowIn(y,id)?.did;editIn(y,id,{did:on?A().today():''});again();showToast(on?'했다고 표시했어요.':'표시를 지웠어요.');},
 fnNap:v=>{const [y,id]=two(v);editIn(y,id,{nap:W.add(A().today(),7)});again();showToast('일주일 뒤에 다시 알려 드릴게요.');},
 fnSkip:v=>{const [y,id]=two(v);editIn(y,id,{skip:1});again();showToast(y+'학년도에는 알리지 않을게요. 흐름도의 「업무 목록」에서 다시 켤 수 있어요.');},
 fnHide:v=>{const [y,id]=two(v);editIn(y,id,{hid:1});again();showToast('올해 지도에서 뺐어요. 「뺀 것」에서 되돌릴 수 있어요.');},
 fnBack:v=>{const [y,r]=two(v),[id,n]=r.split('|'),c=rowIn(y,id),x=c?.list[+n];if(!x)return;const list=c.list.filter((_,k)=>k!==+n),{id:_id,...rest}=c;put({[W.uid('s')]:{k:'s',cal:1,own:1,year:y,date:x.date,to:x.to||'',what:x.what,kind:x.kind||'event'},[id]:list.length?{...rest,list}:{del:true}},y);again();showToast('다시 넣었어요.');},
 fnSeen:v=>{const [y,id]=two(v);put({[id]:{del:true}},y);again();}
};

/* ── 사업 화면에 보일 작년 문서(이 컴퓨터에 둔 것) ── */
const matesOf=j=>{const w=j.flow&&rowIn(j.fy,j.flow);return [...docs].filter(([,m])=>m.w&&(w?m.w===w.name:W.sameWork(W.topicOf(m.w),j.topic||W.topicOf(j.title)))).map(([id,m])=>({id,...m})).sort((a,b)=>String(b.d?.draft||b.d?.modified||'').localeCompare(String(a.d?.draft||a.d?.modified||'')));};
const kindOf=m=>/현장체험/.test(m.type)?'trip':/결과/.test(m.type)?'report':/회의/.test(m.type)?'minutes':/학급경영/.test(m.type)?'klass':/가정통신/.test(m.type)?'letter':/공문/.test(m.type)?'gongmun':'plan';
function jobBox(j){
 load();const l=matesOf(j),w=j.flow&&rowIn(j.fy,j.flow);if(!l.length)return w&&all('i',j.fy).some(i=>i.w===w.id&&i.doc)?`<h4>작년 문서</h4><p class="wk-dim">흐름도에 넣은 작년 문서는 넣은 컴퓨터에서만 열려요. 같은 폴더를 이 컴퓨터의 흐름도에 다시 넣으면 여기에도 보여요.</p>`:'';
 return `<h4>작년 문서 <small>이 컴퓨터에 둔 것</small></h4><ul class="wk-files">${l.slice(0,10).map(m=>`<li><button type="button" class="ev-link" data-fl-doc="${h(m.id)}">${h(m.name)}</button><small>${h(m.type)}</small> ${m.d?.year?`<button type="button" class="btn btn-sm btn-secondary" data-fl-carry="${h(j.id)}|${h(m.id)}">올해 초안으로</button>`:''}</li>`).join('')}</ul><p class="wk-dim">「올해 초안으로」는 작년 글을 문서 쓰기에 열어요. 학년도는 바꾸고, 날짜는 [확인 필요]로 남기고, 사람 이름은 ○○○으로 가려요. AI를 쓰지 않아요.</p>`;
}
async function carryDoc(v){
 const [jid,id]=v.split('|'),j=A().jobs().find(j=>j.id===jid),m=docs.get(id);if(!j||!m)return;const t=await root.TeskWork.files().textHere(id).catch(()=>'');if(!String(t||'').trim())return showToast('글을 읽지 못한 문서예요. 이름을 눌러 원본을 열어 주세요.');
 const to=j.fy||W.schoolYear(j.due||j.created||A().today()),hide=root.AiPrivacy?hider():s=>s;const body=R.carry(hide(t,1e6),{from:m.d.year,to}),top=body.split('\n').map(x=>x.trim()).find(Boolean)||'';
 await root.TeskDocs.draft(kindOf(m),body,{jobId:jid,title:top.length>=6&&top.length<=50&&W.sameWork(W.topicOf(top),W.topicOf(m.name))?top:R.carry(W.titleOf(hide(m.name)),{from:m.d.year,to}),msg:'작년 글을 가져왔어요. 노란 곳의 날짜와 숫자를 올해 것으로 고쳐 주세요.'});
}
const monthName=m=>+m.slice(5)+'월',dd=r=>`${+r.date.slice(8)}(${C.day(r.date)})${r.to?` ~ ${r.to.slice(0,7)===r.date.slice(0,7)?'':+r.to.slice(5,7)+'/'}${+r.to.slice(8)}(${C.day(r.to)})`:''}`;
const kindName=r=>r.mine?C.KIND_NAMES[r.item.kind]:C.S_NAMES[r.item.kind]||'행사';

function rowHtml(r){
 if(r.hol)return `<div class="fl-row hol"><span class="fl-main"><time>${dd(r)}</time><span><b>${h(r.title)}</b></span></span></div>`;
 const on=ui.open===r.id,sub=[r.mine&&r.title!==r.name&&!r.title.includes(r.name)&&h(r.name),r.rule==='anchor'&&h(r.why),r.check&&'<strong>새 공문 확인</strong>',r.mine&&r.rest&&`<strong>${h(r.rest.why)}이에요</strong>`,r.hint&&`<strong>학사일정표는 ${h(C.mdw(r.hint))}</strong>`,r.same&&'학사일정표와 같은 날',r.clash?.length&&`<strong>같은 날 ${h(r.clash[0])}</strong>`,r.item.memo&&'메모 있음'].filter(Boolean).join(' · ');
 return `<div class="fl-row ${r.mine?'mine':'school'}${on?' on':''}${r.done?' done':''}"><button type="button" class="fl-main" data-fl-open="${h(r.id)}" aria-expanded="${on}"><time>${dd(r)}</time><em class="k-${h(r.mine?r.item.kind:'s')}">${kindName(r)}</em><span><b>${h(r.title)}</b>${sub?`<small>${sub}</small>`:''}</span><i class="${r.ok||r.done?'ok':''}">${r.done?'✓ 했어요':r.ok?'확정':'예상'}</i></button><button type="button" class="ev-x" data-fl-hide="${h(r.id)}" aria-label="${h(r.title)} 빼기">✕</button></div>`;
}
function monthHtml(m,list,busy=[]){
 const main=list.filter(r=>!r.mine||r.item.kind!=='etc'||r.ok||r.rest||r.item.set||r.id===ui.open),etc=list.filter(r=>!main.includes(r)),open=ui.etc.has(m);
 return `<section class="fl-month${m===ui.month?' cur':''}" id="fl-${m}"><h3>${monthName(m)}${m.slice(5)==='01'||m===year()+'-02'?` <small>${m.slice(0,4)}년${m===year()+'-02'?' · 새 학년 준비':''}</small>`:''}</h3>${busy.filter(w=>W.add(w.from,2).slice(0,7)===m).map(w=>`<p class="fl-busy"><b>바쁜 주</b> ${h(sayBusy(w))}</p>`).join('')}${main.map(rowHtml).join('')||(etc.length?'':'<p class="wk-dim">일정이 없어요.</p>')}${etc.length?`<button type="button" class="ev-link" data-fl-etc="${m}" aria-expanded="${open}">${open?'그 밖의 날짜 접기':'그 밖의 날짜 '+etc.length+'개 더 보기'}</button>${open?etc.map(rowHtml).join(''):''}`:''}</section>`;
}
function mapHtml(d){
 const list=rowsFor(d),ms=C.months(d.y,list.map(r=>r.date)),cur=A().today().slice(0,7),busy=ui.layer==='school'||ui.work||ui.group?[]:busyOf(d);list.forEach(r=>{if(r.mine)r.clash=R.clash(r,d.school);});
 if(!ms.includes(ui.month))ui.month=ms.includes(cur)?cur:ms[0];
 const at=ms.indexOf(cur),front=at>0?ms.slice(at):ms,past=at>0?ms.slice(0,at):[],of=m=>list.filter(r=>r.date.slice(0,7)===m),n=m=>of(m).filter(r=>!r.hol).length;
 return `<nav class="fl-strip" aria-label="달 고르기">${ms.map(m=>`<button type="button" data-fl-month="${m}" aria-pressed="${m===ui.month}" class="${n(m)?'':'none'}${busy.some(w=>W.add(w.from,2).slice(0,7)===m)?' busy':''}">${monthName(m)}<small>${n(m)||'–'}</small></button>`).join('')}</nav>
 <div class="fl-map"><div>${front.map(m=>monthHtml(m,of(m),busy)).join('')}${past.length?`<details class="fl-past" ${past.includes(ui.month)?'open':''}><summary>지난 달 ${past.length}개</summary>${past.map(m=>monthHtml(m,of(m),busy)).join('')}</details>`:''}</div>${detailHtml(d)}</div>`;
}

/* ── 일정 하나 ── */
const options=(list,v)=>list.map(([k,l])=>`<option value="${h(k)}" ${k===(v||'')?'selected':''}>${h(l)}</option>`).join(''),groupOpts=v=>options([['','확인해 주세요'],...C.GROUPS.map(g=>[g[0],g[1]])],v);
function detailHtml(d){
 const r=[...d.mine,...d.school].find(r=>r.id===ui.open);if(!r)return `<aside class="fl-side none"><p class="wk-dim">일정을 누르면 근거 문장이 여기에 나오고, 날짜와 업무를 고칠 수 있어요.</p></aside>`;
 const i=r.item,w=r.mine&&d.works.get(i.w),old=i.old||(i.year!==d.y?i.date:''),mates=w?[...docs].filter(([,x])=>x.w===w.id||x.w===w.name).slice(0,8):[];
 return `<aside class="fl-side" aria-label="일정 자세히"><header><h3>${h(r.title)}</h3><button type="button" class="ev-nav" data-fl-open="" aria-label="닫기">✕</button></header>
 <p class="fl-when"><b>${h(C.mdw(r.date))}${r.to?' ~ '+h(C.mdw(r.to)):''}</b> <i class="${r.ok?'ok':''}">${r.ok?'확정':'예상'}</i><small>${h(r.why)}${r.guess&&r.guess!==r.date?` · 옮겨 본 날은 ${h(C.mdw(r.guess))}`:''}</small></p>
 ${r.check?'<p class="ev-note warn">교육청이 정하는 날이에요. 올해 공문이 오면 날짜를 확인해 주세요.</p>':''}
 ${r.hint?`<p class="ev-note warn">올해 학사일정표에는 ${h(C.mdw(r.hint))}로 적혀 있어요. <button type="button" class="btn btn-sm btn-secondary" data-fl-to="${h(r.hint)}">${h(C.md(r.hint))}로 바꾸기</button></p>`:''}
 ${r.rest&&(r.mine||!/^(vac|open|off|holiday)$/.test(i.kind))?`<div class="ev-note warn">${h(C.md(r.date))}은 ${h(r.rest.why)}이에요. 날짜는 그대로 두었어요.<div class="ev-actions">${[r.rest.before,r.rest.after].filter(Boolean).map(v=>`<button type="button" class="btn btn-sm btn-secondary" data-fl-to="${v}">${h(C.mdw(v))}로</button>`).join('')}</div></div>`:''}
 ${r.mine&&R.clash(r,d.school).length?`<p class="ev-note warn">같은 날 학교 일정이 있어요: ${h(R.clash(r,d.school).join(', '))}</p>`:''}${r.done&&!i.did?`<p class="ev-note">${h(r.done)}.</p>`:''}
 ${old?`<blockquote><small>근거 · ${h(old.slice(0,4))}년 ${h(C.mdw(old))}</small>${i.line?h(i.line):'근거 문장을 저장하지 않은 일정이에요.'}</blockquote>`:i.line?`<blockquote><small>근거</small>${h(i.line)}</blockquote>`:''}
 <div class="ev-actions">${r.ok?i.old||i.year!==d.y&&!r.mine?'<button type="button" class="btn btn-sm btn-secondary" data-fl-ok="">예상으로 되돌리기</button>':'':'<button type="button" class="btn btn-sm btn-primary" data-fl-ok="1">이 날짜로 확정</button>'}${i.set&&old?'<button type="button" class="ev-link" data-fl-to="">옮겨 본 날로 되돌리기</button>':''}${r.mine?act('fn-did',d.y+'|'+r.id,i.did?'「했어요」 지우기':'했어요','btn btn-sm btn-secondary')+(d.y<=thisYear()+1?act('fn-start',d.y+'|'+i.w,R.jobOf(w,d.y,d.jobs.filter(j=>!j.doneAt))?'사업 열기':'올해 사업으로 시작','btn btn-sm btn-secondary'):''):''}</div>
 <div class="ev-grid"><label>날짜<input type="date" data-fl-i="set" value="${h(r.date)}"></label><label class="wide">제목<input data-fl-i="what" value="${h(i.what||'')}" placeholder="${h(r.title)}" maxlength="60"></label>
 ${r.mine?`<label>종류<select data-fl-i="kind">${options(Object.entries(C.KIND_NAMES),i.kind)}</select></label><label>업무<select data-fl-i="w">${options([...d.works.values()].map(x=>[x.id,x.name]),i.w)}</select></label><label>묶음<select data-fl-i="g">${options([['',`업무대로 (${C.GROUP_NAMES[w.g||'']})`],...C.GROUPS.map(g=>[g[0],g[1]])],i.g)}</select></label>`:`<label>종류<select data-fl-i="kind">${options(Object.entries(C.S_NAMES),i.kind)}</select></label>`}</div>
 <label class="wk-l">메모<textarea data-fl-i="memo" rows="2" maxlength="300">${h(i.memo)}</textarea></label>
 ${w?`<details class="fl-work"><summary>업무 「${h(w.name)}」 고치기</summary>${workFields(w)}</details>`:''}
 ${i.doc?docs.has(i.doc)?`<p><button type="button" class="ev-link" data-fl-doc="${h(i.doc)}">근거 문서 보기</button></p>`:`<p class="wk-dim">${KEEP}</p>`:''}${mates.filter(([id])=>id!==i.doc).length?`<p class="wk-dim">같은 업무의 문서: ${mates.filter(([id])=>id!==i.doc).map(([id,x])=>`<button type="button" class="ev-link" data-fl-doc="${h(id)}">${h(x.name)}</button>`).join(' ')}</p>`:''}
 <div class="ev-foot"><button type="button" class="ev-link danger" data-fl-hide="${h(r.id)}">지도에서 빼기</button></div></aside>`;
}
const workFields=w=>`<div class="fl-w" data-fl-wid="${h(w.id)}"><label>이름<input data-fl-w="name" value="${h(w.name)}" maxlength="40"></label><label>묶음<select data-fl-w="g">${groupOpts(w.g)}</select></label>${w.g==='duty'||w.off?`<label class="wk-chk"><input type="checkbox" data-fl-w="off" ${w.off?'':'checked'}> ${year()}학년도에도 맡음</label>`:''}${w.skip||w.nap>A().today()?`<label class="wk-chk"><input type="checkbox" data-fl-w="skip"> 다시 알리기</label>`:''}</div>`;

/* ── 위쪽 판 ── */
function panelHtml(d,n){
 const p=ui.panel;
 if(p==='in')return `<section class="ev-edit fl-panel"><h3>문서 넣기</h3><p class="wk-dim">고르지 말고 모두 넣으셔도 돼요. 지도에 넣을 것은 다음 화면에서 추천을 보고 골라요. 폴더째 골라도 되고, 압축 파일이나 파일 여러 개를 골라도 돼요. 학사일정표도 함께 넣어 주세요. 한글(HWP·HWPX), PDF, 엑셀, 워드 파일을 읽어요. 이미 넣은 문서는 건너뛰니 새 문서가 생기면 같은 폴더를 다시 골라 주세요.</p>
  <div class="ev-actions">${WorkFiles.canPick()?'<button type="button" class="btn btn-primary" data-fl-folder>폴더 고르기</button>':'<label class="btn btn-primary ev-file">폴더 고르기<input type="file" webkitdirectory multiple data-fl-up aria-label="문서 폴더 고르기"></label>'}<label class="btn btn-secondary ev-file">파일·압축 파일 고르기<input type="file" multiple accept=".hwp,.hwpx,.pdf,.doc,.docx,.xls,.xlsx,.cell,.ppt,.pptx,.show,.txt,.zip" data-fl-up aria-label="문서나 압축 파일 고르기"></label></div>
  <p class="ev-note">문서의 글과 원본은 <b>이 컴퓨터에만</b> 두고 서버로 보내지 않아요. 선생님 계정에는 일정 제목, 날짜, 업무 이름, 근거 문장 한 줄, 메모만 저장해요. 문서를 미리 살펴보지 않으셔도 돼요. 제목과 근거 문장에 나온 사람 이름은 ○○○로 가리고, 학생 개인의 일이 담긴 문서는 빼 둬요.</p></section>`;
 if(p==='add')return `<form class="ev-edit fl-panel" data-wk-form="flAdd"><h3>직접 적기</h3><div class="ev-grid"><label>날짜<input type="date" name="date" value="${h(ui.draft.date||'')}" required></label><label>끝나는 날 <input type="date" name="to"></label><label>어디에<select name="layer"><option value="mine">내 업무</option><option value="school" ${ui.draft.school?'selected':''}>학교 전체</option></select></label><label>종류<select name="kind">${options(Object.entries(C.KIND_NAMES),'event')}</select></label><label class="wide">제목<input name="what" value="${h(ui.draft.what||'')}" maxlength="60" required placeholder="예: 체육대회 평가 협의회"></label><label class="wide">업무<input name="work" value="${h(ui.draft.work||d.works.get(ui.work)?.name||'')}" list="fl-works" maxlength="40" placeholder="비워 두면 제목을 업무 이름으로 써요"></label><datalist id="fl-works">${[...d.works.values()].map(w=>`<option value="${h(w.name)}">`).join('')}</datalist></div><div class="ev-foot"><button type="button" class="btn btn-secondary" data-fl-panel="">닫기</button><button class="btn btn-primary">지도에 넣기</button></div></form>`;
 if(p==='ask'){const list=[...d.works.values()].filter(w=>!w.g);return `<section class="ev-edit fl-panel"><h3>확인해 주세요</h3><p class="wk-dim">어느 묶음인지 정하기 어려운 업무예요. 한 번 고르면 다음부터 같은 일은 고르신 대로 나눠요.</p>${list.map(w=>`<div class="fl-ask"><b>${h(w.name)}</b><small>${h(w.why||'')}</small><div>${C.GROUPS.map(g=>`<button type="button" class="ev-b phrase" data-fl-group="${h(w.id)}|${g[0]}" title="${h(g[2])}">${g[1]}</button>`).join('')}</div></div>`).join('')||'<p>모두 정하셨어요.</p>'}</section>`;}
 if(p==='miss')return missHtml(d,n.miss);
 if(p==='works')return `<section class="ev-edit fl-panel"><h3>업무 목록</h3><p class="wk-dim">이름과 묶음을 고치면 다음에 넣는 문서도 그대로 따라요. 이름을 다른 업무와 같게 고치면 하나로 합쳐요.</p>${[...C.GROUPS.map(g=>[g[0],g[1],g[2]]),['','확인해 주세요','']].map(([g,l,t])=>{const list=[...d.works.values()].filter(w=>(w.g||'')===g);return list.length?`<h4>${l} <small>${t}</small></h4>${list.map(w=>workFields(w)).join('')}`:'';}).join('')||'<p class="wk-dim">아직 업무가 없어요.</p>'}${docs.size?`<p class="fl-line"><span>이 컴퓨터에 둔 문서 ${docs.size}개 <small>근거 문서를 다시 볼 때 써요. 여럿이 쓰는 컴퓨터라면 지워 두세요.</small></span><button type="button" class="ev-link" data-fl-wipe>모두 지우기</button></p>`:''}</section>`;
 if(p==='days')return daysHtml(d);
 if(p==='hid'){const list=[...d.mine,...d.school].filter(r=>r.item.hid),once=d.mine.filter(r=>!r.item.hid&&r.g==='once');return `<section class="ev-edit fl-panel"><h3>뺀 것</h3>${list.map(r=>`<p class="fl-line"><span>${h(r.mine?r.name+(r.title===r.name?'':' · '+r.title):r.title)} <small>${h(C.mdw(r.date))}</small></span><button type="button" class="btn btn-sm btn-secondary" data-fl-back="${h(r.id)}">되돌리기</button></p>`).join('')||'<p class="wk-dim">뺀 일정이 없어요.</p>'}${once.length?`<h4>올해만 한 일 <small>지도에 옮기지 않고 적어만 두었어요.</small></h4>${once.map(r=>`<p class="fl-line"><span>${h(r.title)} <small>${h((r.item.old||r.date).slice(0,4))}년 ${h(C.mdw(r.item.old||r.date))}</small></span></p>`).join('')}`:''}</section>`;}
 return '';
}
function missHtml(d,list){
 const wait=list.filter(x=>!x.a),done=list.filter(x=>x.a==='done'),na=list.filter(x=>x.a==='na'),line=(x,b)=>`<div class="fl-ask"><b>${h(x.name)}</b><small>${x.g==='grade'?d.opt.grade+'학년이 하는 일'+(x.sure?'':' · 학교마다 달라요'):C.GROUP_NAMES[x.g]}</small><div>${b}</div></div>`;
 return `<section class="ev-edit fl-panel"><h3>이건 하셨나요?</h3><p class="wk-dim">해마다 하는 일 가운데 넣어 주신 문서에서 찾지 못한 것이에요. 문서가 없을 뿐, 이미 하셨을 수 있어요. 의무 교육의 종류와 횟수, 시간은 해와 지역마다 달라요. <b>최종 기준은 학교 공문</b>이에요.</p>
 ${d.opt.home?`<p class="fl-line"><span>${d.y}학년도에 ${d.opt.home==='y'?(d.opt.grade?d.opt.grade+'학년 ':'')+'담임을 맡아요':'담임을 맡지 않아요'}.</span><button type="button" class="ev-link" data-fl-home="${d.opt.home==='y'?'n':'y'}">바꾸기</button></p>`:`<div class="ev-note"><b>${d.y}학년도에 담임을 맡으시나요?</b> 담임이 해마다 하는 일을 보일지 정해요.<div class="ev-actions"><button type="button" class="btn btn-sm btn-secondary" data-fl-home="y">담임을 맡아요</button><button type="button" class="btn btn-sm btn-secondary" data-fl-home="n">맡지 않아요</button></div></div>`}
 ${wait.map(x=>line(x,`<button type="button" class="ev-b phrase" data-fl-did="${x.id}|done">했음</button><button type="button" class="ev-b phrase" data-fl-did="${x.id}|na">올해 해당 없음</button><button type="button" class="ev-b phrase" data-fl-did="${x.id}|off">목록에서 빼기</button>`)).join('')||'<p>모두 확인하셨어요.</p>'}
 ${done.length?`<h4>했다고 하신 일</h4>${done.map(x=>line(x,`<button type="button" class="ev-link" data-fl-dated="${x.id}">날짜 적어 지도에 넣기</button><button type="button" class="ev-link" data-fl-did="${x.id}|">다시 고르기</button>`)).join('')}`:''}
 ${na.length?`<h4>올해 해당 없음</h4>${na.map(x=>line(x,`<button type="button" class="ev-link" data-fl-did="${x.id}|">다시 고르기</button>`)).join('')}`:''}
 ${A().rows(RULES).some(r=>r.k==='x'&&r.off)?`<p class="wk-dim">목록에서 뺀 일: ${A().rows(RULES).filter(r=>r.k==='x'&&r.off).map(r=>`${h(C.taskOf(r.id.slice(2))?.name)} <button type="button" class="ev-link" data-fl-on="${h(r.id)}">다시 넣기</button>`).join(', ')}</p>`:''}</section>`;
}
function daysHtml(d){
 const H=C.holidaysOf(d.y),src=[...new Set(d.mine.map(r=>r.item.year).filter(y=>y&&y<d.y))].sort().pop()||d.y-1,rest=[...all('r').map(r=>({...r,own:true})),...d.S.filter(s=>s.year===d.y&&s.kind==='off'&&!s.hid).map(s=>({id:s.id,date:s.date,to:s.to,name:s.what}))].sort((a,b)=>a.date.localeCompare(b.date));
 return `<section class="ev-edit fl-panel"><h3>개학·방학·쉬는 날</h3><p class="wk-dim">학사일정표를 넣으면 저절로 채워져요. 없으면 앞의 네 칸만 적어 주세요. 두 해를 모두 알면 학기 초와 학기 말의 일을 「개학 뒤 며칠째」로 옮겨요.</p>
 ${[d.y,src].map(y=>`<h4>${y}학년도</h4><div class="ev-grid">${C.MARKS.map(([k,l],n)=>`<label>${l}${n>3?' (있으면)':''}<input type="date" data-fl-m="${y}|${k}" value="${h(d.marks[y]?.[k]||'')}"></label>`).join('')}</div>`).join('')}
 <h4>재량휴업일과 임시공휴일</h4>${rest.map(r=>`<p class="fl-line"><span>${h(C.mdw(r.date))}${r.to?' ~ '+h(C.mdw(r.to)):''} ${h(r.name)}</span>${r.own?`<button type="button" class="ev-link" data-fl-delday="${h(r.id)}">빼기</button>`:'<small>학사일정표</small>'}</p>`).join('')||'<p class="wk-dim">아직 없어요.</p>'}
 <form class="wk-new" data-wk-form="flDay"><input type="date" name="date" aria-label="쉬는 날" required><select name="name" aria-label="쉬는 까닭"><option>재량휴업일</option><option>임시공휴일</option><option>개교기념일</option></select><button class="btn btn-secondary">더하기</button></form>
 <p class="ev-note">${H.none.length?`${H.none.join('년, ')}년 공휴일은 아직 확인하지 못해 넣지 않았어요. 쉬는 날을 직접 적어 주세요.`:`${d.y}학년도 공휴일은 대체공휴일까지 넣어 두었어요.`}${H.soon.length?` 다만 ${H.soon[0]}년 1~2월은 정부 발표 전 자료라 「발표 전」이라고 적어 두었어요.`:''} 갑자기 정해지는 임시공휴일은 위에 적어 주세요.</p></section>`;
}

/* ── 틀 ── */
function html(){
 load();document.getElementById('work-host')?.style.setProperty('--ev-topbar',(document.querySelector('.topbar')?.offsetHeight||0)+'px');if(ui.imp)return impHtml();
 const d=data(),empty=!d.mine.length&&!d.school.length,off=Object.fromEntries(A().rows(RULES).filter(r=>r.k==='x'&&r.off).map(r=>[r.id.slice(2),true])),ans=Object.fromEntries(all('d').map(r=>[r.id.slice(2),r.a]));
 const n={ask:[...d.works.values()].filter(w=>!w.g).length,miss:C.missing({works:[...d.works.values()],home:d.opt.home==='y',grade:d.opt.grade,names:d.mine.map(r=>r.title),answers:ans,off}),hid:[...d.mine,...d.school].filter(r=>r.item.hid||r.mine&&r.g==='once'&&!r.dup).length};
 const homeHid=d.opt.home==='n'?d.mine.filter(r=>live(r)&&r.g==='home').length:0,offHid=d.mine.filter(r=>live(r)&&d.works.get(r.item.w).off).length,wait=n.miss.filter(x=>!x.a).length,tab=(k,l,c,hot)=>`<button type="button" class="fl-tab${hot?' hot':''}" data-fl-panel="${ui.panel===k?'':k}" aria-expanded="${ui.panel===k}">${l}${c?` <b>${c}</b>`:''}</button>`;
 const pool=[...docs.values()].filter(m=>m.d&&!m.d.off).length,ys=[...new Set([thisYear()+1,thisYear(),year(),...A().years()])].sort((a,b)=>b-a);
 return `<div class="fl-head"><label><select data-fl-year aria-label="학년도">${ys.map(y=>`<option value="${y}" ${y===d.y?'selected':''}>${y}학년도</option>`).join('')}</select></label><button type="button" class="btn btn-primary" data-fl-panel="${ui.panel==='in'?'':'in'}" aria-expanded="${ui.panel==='in'}">문서 넣기</button><button type="button" class="btn btn-secondary" data-fl-pick>내 업무 고르기</button><button type="button" class="btn btn-secondary" data-fl-panel="${ui.panel==='add'?'':'add'}" aria-expanded="${ui.panel==='add'}">직접 적기</button>${empty?'':'<button type="button" class="btn btn-secondary" data-fl-print>인쇄</button>'}</div>
 ${empty&&!ui.panel?`<div class="ev-empty"><b>${d.y}학년도 흐름도가 아직 없어요</b><p>${pool?`넣어 둔 문서가 ${pool}개 있어요. ${d.y}학년도에 맡은 학년과 업무를 고르면 맞는 문서를 추천해 드려요.`:'그동안 만든 문서를 폴더째 넣고 올해 맡은 학년과 업무를 고르면, 맞는 문서를 추천해 언제 무엇을 할지 한 장으로 보여 드려요. 학사일정표도 함께 넣으면 날짜가 더 잘 맞아요.'}</p>${pool?'<button type="button" class="btn btn-primary" data-fl-pick>내 업무 고르기</button> <button type="button" class="btn btn-secondary" data-fl-panel="in">문서 더 넣기</button>':'<button type="button" class="btn btn-primary" data-fl-panel="in">문서 넣기</button>'}</div>`:''}
 ${!empty&&pool&&!d.opt.picked?`<p class="ev-note fl-line"><span>${d.y}학년도에 맡은 학년과 업무를 아직 고르지 않으셨어요. 고르면 넣어 둔 문서에서 맞는 것을 추천해 드려요.</span><button type="button" class="btn btn-sm btn-secondary" data-fl-pick>고르기</button></p>`:''}
 ${empty?'':`<div class="fl-tabs">${n.ask?tab('ask','확인해 주세요',n.ask,true):''}${tab('miss','이건 하셨나요?',wait,wait>0)}${tab('works','업무 목록',d.works.size)}${tab('days','개학·방학·쉬는 날','')}${n.hid?tab('hid','뺀 것',n.hid):''}</div>`}
 ${empty&&!/^(in|add|days)$/.test(ui.panel)?'':panelHtml(d,n)}
 ${empty||ui.panel?'':nowHtml(d)}
 ${empty?'':`<div class="fl-filter"><span class="ev-seg" role="group" aria-label="보기">${[['mine','내 업무'],['school','학교 전체'],['both','함께 보기']].map(([k,l])=>`<button type="button" data-fl-layer="${k}" aria-pressed="${ui.layer===k}">${l}</button>`).join('')}</span>${ui.layer==='school'?'':`<label>묶음 <select data-fl-f="group">${options([['','전체'],...C.GROUPS.filter(g=>g[0]!=='once').map(g=>[g[0],g[1]]),['ask','확인해 주세요']],ui.group)}</select></label><label>업무 <select data-fl-f="work">${options([['','전체'],...[...d.works.values()].filter(w=>w.g!=='once').map(w=>[w.id,w.name])],ui.work)}</select></label>`}</div>
 ${homeHid||offHid?`<p class="wk-dim">${[homeHid&&`담임을 맡지 않아 담임 일 ${homeHid}개`,offHid&&`올해 맡지 않은 업무 ${offHid}개`].filter(Boolean).join(', ')}를 숨겼어요.</p>`:''}${ui.layer!=='mine'&&!d.has&&!ui.work&&!ui.group?`<p class="wk-dim">${d.y}학년도 학사일정표를 넣으면 개학, 방학, 재량휴업일을 피해 볼 수 있어요.</p>`:''}
 ${mapHtml(d)}`}`;
}
/* 이 기기에 둔 문서의 이름을 한 번 읽어 온다 */
function load(){
 const f=root.TeskWork.files(),who=localStorage.getItem('tesk-teacher-uid')||'local';if(docsFor===who)return;docsFor=who;docs=new Map();
 ready=f.listHere().then(m=>{m.forEach((v,k)=>docs.set(k,v));if(m.size&&(A().ui.tab==='flow'&&!ui.imp||A().ui.tab==='jobs'&&A().ui.jobId&&!/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName||'')))A().render();}).catch(e=>console.warn('이 기기의 문서를 읽지 못했어요',e));
}

/* ── 넣기 ── */
const day=t=>{const d=new Date(t);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
/* 한글 윈도우에서 만든 압축 파일은 이름이 옛 글자표(CP949)로 적혀 있다 */
function zipName(b){const u=b instanceof Uint8Array?b:Uint8Array.from(b,c=>typeof c==='string'?c.charCodeAt(0):c);try{return new TextDecoder('utf-8',{fatal:true}).decode(u);}catch(_e){return new TextDecoder('euc-kr').decode(u);}}
async function unzip(x,out,bad,depth=0){
 try{
  await TeskForm.ensureZip();const z=await JSZip.loadAsync(await x.file.arrayBuffer(),{decodeFileName:zipName});
  for(const e of Object.values(z.files)){
   const path=e.name.replace(/\\/g,'/'),name=path.split('/').pop();if(e.dir||!PICK.test(name)||/^(~\$|\._)/.test(name)||/__MACOSX/.test(path))continue;if(out.length>=MAX_FILES)return;
   if((e._data?.uncompressedSize||0)>30*1024*1024){bad.push({name,why:'파일이 너무 커서 읽지 않았어요'});continue;}
   // 압축 안의 시각은 만든 컴퓨터의 시각 그대로라 UTC 로 읽는다
   const mt=e.date?e.date.getTime():0,file=new File([await e.async('blob')],name,{lastModified:mt}),one={name,path:x.path.replace(/\.zip$/i,'')+'/'+path,size:file.size,mt,modified:e.date?e.date.toISOString().slice(0,10):'',file};
   if(/\.zip$/i.test(name)){if(depth<2)await unzip(one,out,bad,depth+1);}else out.push(one);
  }
 }catch(e){bad.push({name:x.name,why:/encrypt/i.test(e?.message)?'암호가 걸린 압축 파일이에요':'압축을 풀지 못했어요'});}
}
/* PDF 에서 읽은 「가 . 일시 : 4. 22.( 수 ) 까지」의 벌어진 자리를 붙인다 */
const tidy=t=>String(t||'').replace(/[ \t]+/g,' ').replace(/ +([).,:」])/g,'$1').replace(/([(「]) +/g,'$1').replace(/\) (까지|부터)/g,')$1');
async function take(found){
 const run=ui.imp={busy:'파일을 살펴보는 중…',docs:[],cals:[],bad:[],rules:[],same:0,no:new Set(),rec:new Map()};ui.panel='';redraw();await ready;
 const list=[];for(const x of found){if(ui.imp!==run)return;if(/\.zip$/i.test(x.name))await unzip(x,list,run.bad);else list.push(x);}
 const seen=new Set(),have=new Set([...docs.values()].map(x=>x.name+'|'+x.size+'|'+x.mt)),todo=list.filter(x=>{const k=x.name+'|'+x.size+'|'+x.mt;if(seen.has(k))return false;seen.add(k);if(have.has(k)){run.same++;return false;}return true;}).slice(0,MAX_FILES),moved=W.movedFiles(todo);run.self=C.selfNames(todo.map(x=>x.name));
 let drew=0;
 for(const [n,x] of todo.entries()){
  if(ui.imp!==run)return;run.busy=`${n+1}/${todo.length}개 읽는 중…`;if(Date.now()-drew>300){drew=Date.now();redraw();await new Promise(r=>setTimeout(r));}
  let r={text:'',tables:[]},why='';try{r=await WorkFiles.read(x.file,{lines:true});if(/\.pdf$/i.test(x.name))r.text=tidy(r.text);why=r.why||(!String(r.text||'').trim()&&!r.tables?.length?'글을 읽지 못했어요(스캔한 문서일 수 있어요)':'');}catch(e){why=/암호/.test(e?.message)?'암호가 걸려 글을 읽지 못했어요':/배포용/.test(e?.message)?'배포용으로 잠긴 문서라 글을 읽지 못했어요':/60쪽/.test(e?.message)?'60쪽이 넘는 PDF라 글을 읽지 않았어요':/모듈/.test(e?.message)?'인터넷에 연결되지 않아 글을 읽지 못했어요':'글을 읽지 못했어요';}
  const saved=await WorkFiles.savedOn(x.file),src={name:x.name,path:x.path,size:x.size,mt:x.mt,saved,modified:saved||x.modified,moved:!saved&&moved.has(x.path),self:run.self,text:String(r.text||''),tables:r.tables||[],file:x.file,why};
  if(why)run.bad.push({name:x.name,why:why+' · 이름에 적힌 것만 썼어요'});
  await add(run,src,C.calendarNamed(x.name));
 }
 if(ui.imp!==run)return;
 run.fresh=run.docs.length+run.cals.filter(c=>!c.inside).length;
 if(!run.fresh&&!run.same){ui.imp=null;ui.panel='in';redraw();return showToast(run.bad[0]?`「${run.bad[0].name}」: ${run.bad[0].why.split(' · ')[0]}`:'읽을 수 있는 문서가 없어요.');}
 if(run.full)showToast(`이 컴퓨터에 자리가 모자라 문서 ${run.full}개는 넣어 두지 못했어요. 지금 고르는 데에는 쓸 수 있어요.`);
 fill(run);
}
/* 글이 똑같은 사본을 알아보는 짧은 표 */
const mark=t=>{if((t=String(t||'')).length<=80)return '';let a=7,b=11;for(let i=0;i<t.length;i++){const c=t.charCodeAt(i);a=(Math.imul(a,31)+c)|0;b=(Math.imul(b,131)^c)|0;}return t.length+'.'+a+'.'+b;};
const calOf=(c,src,inside)=>({year:c.year,items:c.items,marks:c.marks,inside:!!inside,mod:src.modified||''});
/* 이 기기에 둔다. 개인의 일이 담긴 문서는 두지 않고, 명단·서식처럼 뺀 문서는 이름표만 둔다 */
async function stash(run,id,src,v,body){
 const meta={name:src.name,path:src.path||'',size:src.size,mt:src.mt,type:v.d?.type||'학사일정',w:'',in:[],...v};
 try{await root.TeskWork.files().keepHere(id,{meta,text:body?src.text:'',file:body?src.file:null});docs.set(id,meta);}catch(e){run.full=(run.full||0)+1;console.warn('이 기기에 두지 못했어요',e);}
}
async function add(run,src,cal){
 const id=W.uid('d');
 if(cal){const c=C.readCalendar(src,{today:A().today()});if(c.items.length>=1){run.cals.push({...calOf(c,src),id,src,name:src.name,on:true,fresh:true});return stash(run,id,src,{cals:[calOf(c,src)]},true);}}
 /* 제목과 근거 문장을 자르기 전에 글째 가린다(잘린 뒤에는 이름인지 알아볼 말이 없을 수 있다). 학생 개인의 문서는 그 표시를 읽어야 하므로 그대로 읽고, 근거 문장을 남기지 않는다 */
 const hide=run.hide||=hider(),all=s=>hide(s,1e6),safe=C.isPrivate(src.name,src.text)?src:{...src,name:all(src.name),text:all(src.text),tables:src.tables.map(t=>({...t,title:all(t.title),rows:(t.rows||[]).map(r=>r.map(all))}))};
 const d={...C.readDoc(safe),head:all(src.text.slice(0,400)),same:mark(src.text)},inside=d.secret?[]:C.embedded(src,{today:A().today()}).map(c=>calOf(c,src,true));
 inside.forEach(c=>run.cals.push({...c,id,name:src.name,on:true,fresh:true}));
 run.docs.push({...d,name:src.name,id,src,size:src.size,mt:src.mt,on:!d.off,fresh:true});
 if(!d.secret)await stash(run,id,src,{d,cals:inside},!d.off);
}
/* 넣어 둔 문서를 모두 얹고, 맡은 업무를 고르셨으면 추천으로 간다 */
function fill(run,step){
 if(!step&&run.fresh&&!run.docs.length&&all('i').length){run.only=true;run.busy='';run.step='pick';run.rec=new Map();run.no=new Set();return redraw();}   // 행사계획표만 넣었으면 업무는 다시 고르지 않는다
 const have=new Set([...run.docs,...run.cals].map(x=>x.id)),known=new Set(all('s').filter(s=>s.cal).map(s=>s.year));
 docs.forEach((m,id)=>{if(have.has(id))return;
  if(m.d)run.docs.push({...m.d,name:m.name,id,size:m.size,mt:m.mt,on:!m.d.off});
  (m.cals||[]).forEach(c=>{if(!known.has(c.year)&&Math.abs(c.year-year())<=1)run.cals.push({...c,id,name:m.name,on:true});});});
 run.docs.forEach(d=>{if(d.year>year()){d.on=false;d.late=true;}});sift(run);
 run.busy='';run.step=step||(who().picked?'pick':'who');if(run.step==='who')run.who=who();else choose(run);redraw();
}
/* 넣어 둔 문서에서 고르기(새로 넣지 않고) */
async function pickAgain(){ui.panel='';ui.imp={busy:'넣어 둔 문서를 펼치는 중…',docs:[],cals:[],bad:[],rules:[],same:0,no:new Set(),rec:new Map()};const run=ui.imp;redraw();await ready;if(ui.imp===run)fill(run,'who');}
/* 같은 문서의 앞 판은 빼 둔다 */
function sift(run){const {old}=C.lastOnly(run.docs);old.forEach(o=>{o.doc.on=false;o.doc.by=o.by.name;});
 // 이름만 다른 똑같은 문서는 하나만 남긴다
 const seen=new Map();run.docs.filter(d=>d.on&&d.same).forEach(d=>{const o=seen.get(d.same);if(o){d.on=false;d.by=o.name;}else seen.set(d.same,d);});
 // 다른 문서 속의 학사일정은 한 학년도에 하나만: 따로 넣은 학사일정표가 있으면 그것, 없으면 가장 많이 적힌 것
 const best={};run.cals.forEach(c=>{const b=best[c.year],v=c=>(c.inside?0:1000)+c.items.length+Object.keys(c.marks).length*10+(c.mod||'').slice(0,4)/1e4;if(!b||v(c)>v(b))best[c.year]=c;});run.cals=run.cals.filter(c=>c.fresh&&!c.inside||best[c.year]===c);}
/* 올해 학년과 맡은 업무 */
function who(){const o=row('opt')||{};return {home:o.home||'',grade:+o.grade||0,duty:(o.duty||'').split(' ').filter(Boolean),own:(o.own||'').split('|').filter(Boolean),picked:!!o.picked};}
/* 추천한 업무를 켜 둔다. 이미 지도에 있는 업무는, 맡은 일을 바꾸지 않았으면 켠 채로 둔다 */
function choose(run,changed){
 const w=who(),inMap=new Set(all('w').filter(x=>!x.off).map(x=>x.name)),hide=run.hide||=hider();run.no=new Set();run.rec=new Map();
 impWorks(run).forEach(x=>{const name=hide(x.name).slice(0,40);let v=C.recommend({...x,name},w);if(!v.on&&!changed&&inMap.has(name))v={on:true,why:'이미 지도에 있는 업무예요',skip:[]};
  x.docs.forEach(d=>{run.rec.set(d.id,v);if(!v.on||v.skip.includes(d.id))run.no.add(d.id);});});
}
const recOf=(run,w)=>run.rec.get(w.docs.find(d=>run.rec.has(d.id))?.id)||{on:true,why:w.why,skip:[]};
const impWorks=run=>C.groupDocs(run.docs.filter(d=>d.on).map(d=>({...d})),[...run.rules,...rules()]);
const OFF={secret:'개인의 일이 담긴 문서로 보여 뺐어요. 넣어도 글과 근거 문장은 저장하지 않아요',type:'수업 자료나 확인서로 보여 뺐어요',form:'서식이나 참고 자료로 보여 뺐어요',roster:'명단이나 목록으로 보여 뺐어요',none:'언제 할 일인지 찾지 못해 뺐어요'};
/* 1) 올해 학년과 맡은 업무 고르기 */
function whoHtml(r){
 const w=r.who,works=impWorks(r),n={},left=[];works.forEach(x=>{const ds=C.dutiesOf(x);ds.forEach(id=>{n[id]=(n[id]||0)+x.docs.length;});if(!ds.length&&x.g==='duty')left.push(x);});
 const chip=(k,v,l,c,on)=>`<button type="button" class="ev-b phrase" data-fl-${k}="${h(v)}" aria-pressed="${on}">${h(l)}${c?` <small>문서 ${c}</small>`:''}</button>`,duty=x=>chip('duty',x.id,x.name,n[x.id]||0,w.duty.includes(x.id));
 const near=C.DUTIES.filter(x=>n[x.id]||w.duty.includes(x.id)).sort((a,b)=>(n[b.id]||0)-(n[a.id]||0)),far=C.DUTIES.filter(x=>!near.includes(x)),own=[...new Set([...left.map(x=>x.name),...w.own])],tasks=w.home==='y'&&w.grade?C.gradeWork(w.grade,works.flatMap(x=>[x.name,...x.docs.map(d=>d.title)])):[];
 return `<div class="ev-edit fl-imp"><h3>${year()}학년도에 맡은 일을 골라 주세요</h3><p class="wk-dim">${works.length?`넣어 둔 문서에서 업무 ${works.length}개를 찾았어요. 맡은 일을 고르면 그에 맞는 문서를 추천해 드려요.`:'아직 넣어 둔 문서가 없어요. 먼저 골라 두면 문서를 넣을 때 추천해 드려요.'}</p>
 <h4>학년</h4><div class="fl-chips" role="group" aria-label="학년">${[1,2,3,4,5,6].map(g=>chip('grade',g,g+'학년 담임',0,w.home==='y'&&w.grade===g)).join('')}${chip('grade','0','담임을 맡지 않아요',0,w.home==='n')}</div>
 ${tasks.length?`<div class="ev-note fl-tasks"><b>${w.grade}학년이 하는 일</b><ul>${tasks.map(t=>`<li>${h(t.name)} <small>${[t.found?'문서가 있어요':'문서를 찾지 못했어요',!t.sure&&'학교마다 달라요'].filter(Boolean).join(' · ')}</small></li>`).join('')}</ul><small>흔히 하는 일을 모은 목록이에요. 정확한 대상과 시기는 학교 공문을 봐 주세요.</small></div>`:''}
 <h4>담당 업무 <small>여러 개를 골라도 돼요</small></h4><div class="fl-chips" role="group" aria-label="담당 업무">${near.map(duty).join('')}${own.map(x=>chip('own',x,x,left.find(y=>y.name===x)?.docs.length||0,w.own.includes(x))).join('')}${near.length?'':far.map(duty).join('')}</div>
 ${near.length&&far.length?`<details class="fl-off"><summary>다른 업무 더 보기</summary><div class="fl-chips">${far.map(duty).join('')}</div></details>`:''}
 <form class="wk-new" data-wk-form="flOwn"><input name="name" maxlength="40" placeholder="목록에 없는 업무 적기" aria-label="목록에 없는 업무"><button class="btn btn-secondary">더하기</button></form>
 <div class="ev-foot"><button type="button" class="btn btn-secondary" data-fl-stop>취소</button><button type="button" class="btn btn-primary" data-fl-who>${works.length?'추천 보기':'저장'}</button></div></div>`;
}
/* 2) 추천에서 고르기 */
function impHtml(){
 const r=ui.imp;if(r.busy)return `<div class="ev-empty"><b role="status">${h(r.busy)}</b><p>원본 파일은 읽기만 해요. 서버로 보내지 않아요.</p><button type="button" class="btn btn-secondary" data-fl-stop>그만두기</button></div>`;
 if(r.step==='who')return whoHtml(r);
 const w0=who(),works=impWorks(r),sel=w=>w.docs.filter(d=>!r.no.has(d.id)),picked=works.map(w=>({...w,docs:sel(w)})).filter(w=>w.docs.length),n=picked.reduce((s,w)=>s+C.itemsOf(w).length,0),off=r.docs.map((d,i)=>[d,i]).filter(([d])=>!d.on);
 const line=(d,i)=>`<label class="wk-chk fl-doc"><input type="checkbox" data-fl-don="${i}" ${d.on&&!r.no.has(d.id)?'checked':''}><span>${h(d.name)}<small>${d.year}학년도 · ${h(d.type)} · 날짜 ${d.items.length}개${d.by?` · 「${h(d.by)}」의 앞 판이라 뺐어요`:d.late?' · 이 흐름도보다 뒤 학년도예요':!d.on&&d.offWhy?' · '+OFF[d.offWhy]:''}</small></span></label>`;
 const card=w=>{const k=sel(w).length,rec=recOf(r,w),t=h(w.topics.join(' '));return `<div class="fl-iw${k?'':' out'}"><div class="fl-w"><label class="wk-chk fl-won"><input type="checkbox" data-fl-won="${h(w.docs[0].id)}" ${k?'checked':''} aria-label="${h(w.name)} 넣기"></label><label>이름<input data-fl-rn="${t}" value="${h(w.name)}" maxlength="40"></label><label>묶음<select data-fl-rg="${t}">${groupOpts(w.g)}</select></label></div><small class="${w.g?'':'ask'}">${h(rec.why)}${w.g||!k?'':` · 확인해 주세요: ${h(w.why)}`}</small><details><summary>문서 ${w.docs.length}개${k&&k<w.docs.length?` 가운데 ${k}개`:''}${r.docs.some(d=>d.on&&!d.fresh)&&w.docs.some(d=>d.fresh)?` · 새 문서 ${w.docs.filter(d=>d.fresh).length}개`:''}</summary>${w.docs.map(d=>line(d,r.docs.findIndex(x=>x.id===d.id))).join('')}</details></div>`;};
 // 전에 넣어 둔 문서가 있을 때 새 문서를 넣으면, 새 문서가 든 업무를 맨 위에 보인다
 const news=r.docs.some(d=>d.on&&!d.fresh)?works.filter(w=>w.docs.some(d=>d.fresh)):[],others=works.filter(w=>!news.includes(w)),good=others.filter(w=>recOf(r,w).on),rest=others.filter(w=>!recOf(r,w).on),duty=[w0.home==='y'&&w0.grade?w0.grade+'학년 담임':w0.home==='n'?'담임 아님':'',...w0.duty.map(id=>C.DUTIES.find(x=>x.id===id)?.name),...w0.own].filter(Boolean),lost=w0.home==='y'&&w0.grade?C.gradeWork(w0.grade,picked.flatMap(w=>[w.name,...w.docs.map(d=>d.title)])).filter(t=>!t.found):[];
 return `<div class="ev-edit fl-imp"><h3>${r.only?'학교 일정을 지도에 넣을까요?':year()+'학년도 지도에 넣을 업무를 골라 주세요'}</h3>${r.only?'<p class="wk-dim">이미 있는 일정과 견줘 바뀐 것만 고치고, 무엇이 바뀌었는지 알려 드려요.</p>':`<p class="wk-dim"><b role="status">업무 ${picked.length}개, 일정 ${n}개를 골랐어요.</b>${r.fresh?` 새로 읽은 문서는 ${r.fresh}개예요.`:''}${r.same?` 이미 넣어 둔 문서 ${r.same}개는 다시 읽지 않았어요.`:''} 이름과 묶음은 나중에도 고칠 수 있어요.</p>`}
 ${r.only?'':`<p class="fl-line"><span>${duty.length?`맡은 일: ${h(duty.join(', '))}`:'맡은 일을 고르지 않으셨어요.'}</span><button type="button" class="ev-link" data-fl-rewho>바꾸기</button></p>`}
 ${r.cals.length?`<h4>${r.only?'넣은 표':'학사일정표'}</h4>${r.cals.map((c,i)=>`<div class="fl-cal"><label class="wk-chk"><input type="checkbox" data-fl-con="${i}" ${c.on?'checked':''}><span>${h(c.name)}<small>${c.inside?'이 문서 안의 학사일정 · ':''}일정 ${c.items.length}개${C.MARKS.filter(([k])=>c.marks[k]).map(([k,l])=>' · '+l+' '+(+c.marks[k].slice(5,7))+'/'+(+c.marks[k].slice(8))).join('')}</small></span></label>${c.src?`<label>학년도 <input type="number" min="2000" max="2100" data-fl-cy="${i}" value="${c.year}"></label><button type="button" class="ev-link" data-fl-swap="${i}">업무 문서로 읽기</button>`:`<small>${c.year}학년도</small>`}</div>`).join('')}`:all('s').some(s=>s.cal)?'':'<p class="ev-note">학사일정표를 찾지 못했어요. 나중에 따로 넣어도 돼요.</p>'}
 ${news.length?`<h4>새 문서가 든 업무 <small>${news.length}개</small></h4>${news.map(card).join('')}`:''}
 ${works.length?`<div class="fl-pickhead"><h4>추천해 드려요 <small>${good.length}개</small></h4><button type="button" class="ev-link" data-fl-all="1">모두 고르기</button><button type="button" class="ev-link" data-fl-all="">모두 빼기</button></div>${good.map(card).join('')||news.length&&'<p class="wk-dim">다른 문서에서는 찾지 못했어요.</p>'||'<p class="wk-dim">맡은 일에 맞는 문서를 찾지 못했어요. 아래에서 직접 골라 주세요.</p>'}`:''}
 ${rest.length?`<details class="fl-rest" ${r.open||!good.length&&!news.length?'open':''}><summary>추천하지 않은 업무 ${rest.length}개</summary>${rest.map(card).join('')}</details>`:''}
 ${lost.length&&!r.only?`<p class="ev-note">${w0.grade}학년이 하는 일 가운데 고른 문서에 없는 것: ${lost.map(t=>h(t.name)+(t.sure?'':'(학교마다 달라요)')).join(', ')}. 지도의 「이건 하셨나요?」에 적어 둘게요.</p>`:''}
 ${off.length?`<details class="fl-off"><summary>빼 둔 문서 ${off.length}개</summary>${off.map(([d,i])=>line(d,i)).join('')}</details>`:''}
 ${r.bad.length?`<details class="fl-off"><summary>글을 읽지 못한 파일 ${r.bad.length}개</summary>${r.bad.map(b=>`<p class="wk-dim">${h(b.name)}: ${h(b.why)}</p>`).join('')}</details>`:''}
 <div class="ev-foot"><button type="button" class="btn btn-secondary" data-fl-stop>취소</button><button type="button" class="btn btn-primary" data-fl-put ${picked.length||r.cals.some(c=>c.on)||r.recheck?'':'disabled'}>지도에 넣기</button></div></div>`;
}
async function commit(){
 const run=ui.imp,y=year(),hide=hider(),e={},every=impWorks(run),works=every.map(w=>({...w,docs:w.docs.filter(d=>!run.no.has(d.id))})).filter(w=>w.docs.length);run.busy='지도에 넣는 중…';redraw();await new Promise(r=>setTimeout(r));
 const have=all('w'),live=A().rows(doc()).length,keys=new Set(all('i').map(i=>i.key)),keep=[];let added=0,same=0,over=0;
 const topicOf=t=>hide(t).replace(/[^가-힣A-Za-z0-9]/g,'');
 for(const w of works){
  const list=C.itemsOf(w);if(!list.length&&!w.yid)continue;
  const name=hide(w.name).slice(0,40)||'이름 없는 업무',topics=w.topics.map(topicOf).filter(Boolean);
  let to=have.find(x=>x.name===name)||have.find(x=>(x.topics||'').split(' ').some(t=>t&&topics.includes(t)));
  if(!to){to={id:W.uid('w'),k:'w',name,g:w.g,why:w.why,yid:w.yid,topics:topics.join(' ')};have.push(to);e[to.id]=to;}
  else{if(to.off){to.off='';e[to.id]=to;}const t=[...new Set([...(to.topics||'').split(' '),...topics].filter(Boolean))].slice(0,12).join(' ');if(t!==to.topics){to.topics=t;e[to.id]=to;}}
  list.forEach(i=>{
   const v={k:'i',w:to.id,kind:i.kind,year:i.year,old:i.date,oldTo:i.to||'',what:hide(i.what).slice(0,60),line:hide(i.line).slice(0,160),gov:i.gov?1:'',doc:i.doc,wide:w.dir?1:''};
   v.key=C.itemKey(to.name,v);if(keys.has(v.key)){same++;return;}if(live+Object.keys(e).length>=MAX_ROWS){over++;return;}
   keys.add(v.key);if(i.year===y&&i.gov){v.ok=1;v.set=i.date;}   // 올해 공문에 적힌 날은 확정
   e[W.uid('i')]=v;added++;});
  w.docs.forEach(d=>{const x=run.docs.find(x=>x.id===d.id);if(!x.secret)keep.push([x,to.name]);});
 }
 // 맡은 일을 바꾼 뒤 고르지 않은 업무가 지도에 있으면 숨긴다(지우지 않는다. 「업무 목록」에서 다시 켠다)
 let hidden=0;if(run.recheck){const on=new Set(works.map(w=>hide(w.name).slice(0,40)));every.filter(w=>!works.some(x=>x.docs[0].id===w.docs[0].id||x.name===w.name)).forEach(w=>{const n=hide(w.name).slice(0,40),x=!on.has(n)&&have.find(x=>x.name===n&&!x.off);if(x){x.off=1;e[x.id]=x;hidden++;}});}
 for(const c of run.cals.filter(c=>c.on))added+=putCalendar(c,e,hide,y);
 run.rules.forEach(r=>{const t=topicOf(r.topic);if(t)run.learn={...(run.learn||{}),[t]:lean({k:'g',g:r.g,name:hide(r.name)})};});
 let bad=0;for(const [x,name] of keep){const old=docs.get(x.id),meta={...(old||{name:x.name,size:x.size,mt:x.mt,type:x.type}),w:name,in:[...new Set([...(old?.in||[]),y])]};try{const f=root.TeskWork.files();if(x.src&&(!old||x.off))await f.keepHere(x.id,{meta,text:x.src.text,file:x.src.file});else await f.metaHere(x.id,meta);docs.set(x.id,meta);}catch(err){bad++;console.warn('이 기기에 두지 못했어요',err);}}
 put(e);if(run.learn)learn(run.learn);sync(y);const moved=Object.values(e).filter(v=>v.k==='c').reduce((s,v)=>s+v.list.length,0);
 ui.imp=null;ui.panel=have.some(w=>!w.g)?'ask':'';ui.month='';redraw();document.querySelector('#work-host .fl-head')?.scrollIntoView({block:'start'});
 showToast((added?`일정 ${added}개를 지도에 넣었어요.`:'새로 넣을 일정이 없어요.')+(moved?` 학교 일정이 ${moved}개 바뀌었어요. 위쪽에서 확인해 주세요.`:'')+(hidden?` 맡지 않은 업무 ${hidden}개는 숨겼어요.`:'')+(same?` 이미 있는 ${same}개는 그대로 두었어요.`:'')+(over?` 한 해에 담을 수 있는 수를 넘어 ${over}개는 넣지 못했어요.`:'')+(bad?` 문서 ${bad}개는 이 컴퓨터에 자리가 모자라 글을 두지 못했어요.`:''));
}
/* 묶음 '' 은 "모른다"로 저장해 두어야 하므로 lean 을 거치지 않는다 */
function learn(more){const old=Object.fromEntries(rules().map(r=>[r.id,r]));putRule(Object.fromEntries(Object.entries(more).map(([t,v])=>{const {id,u,topic,...o}=old[t]||{};return [t,{k:'g',...o,...v}];})));}
/* 새 학사일정·월중·주간 행사계획: 그 표가 맡은 날에서 바뀐 것만 고치고, 무엇이 바뀌었는지 적어 둔다. 직접 적었거나 메모가 있는 줄은 지우지 않는다 */
function putCalendar(c,e,hide,y){
 const S=all('s',y).filter(s=>s.year===c.year),D=R.calDiff(S,c.items.map(i=>({...i,what:hide(i.what).slice(0,40)})),{name:c.name}),now=x=>e[x.id]||S.find(s=>s.id===x.id);
 D.add.forEach(i=>{e[W.uid('s')]={k:'s',cal:1,year:c.year,date:i.date,to:i.to||'',what:i.what,kind:i.kind};});
 D.moved.forEach(i=>{e[i.id]={...now(i),date:i.date,to:i.to,cal:1,...(i.keep?{}:{what:i.what,kind:i.kind})};});D.del.forEach(i=>{e[i.id]={del:true};});
 if(!D.first&&!c.inside){const l=R.diffLines(D);if(l.length)e[W.uid('c')]={k:'c',name:hide(c.name).slice(0,60),at:A().today(),list:l.slice(0,60)};}
 const old=rowIn(y,'m'+c.year)||{},own=old.own||'',m={k:'m',y:c.year,...old};Object.entries(c.marks).forEach(([k,v])=>{if(!own.split(' ').includes(k))m[k]=v;});if(Object.keys(c.marks).length)e['m'+c.year]=m;
 return D.add.length+D.moved.length;
}
async function folder(){
 let d;try{d=await root.showDirectoryPicker({id:'tesk-flow',mode:'read'});}catch(e){if(e?.name!=='AbortError')showToast('폴더를 열지 못했어요. 파일이나 압축 파일로 넣어 주세요.');return;}
 ui.imp={busy:'「'+d.name+'」 폴더를 살펴보는 중…',docs:[],cals:[]};redraw();const run=ui.imp;
 try{const r=await root.TeskWork.files().scan(d,MAX_FILES,PICK);if(ui.imp!==run)return;if(r.more)showToast('파일이 너무 많아 '+MAX_FILES.toLocaleString('ko-KR')+'개까지만 읽어요.');await take(r.list);}
 catch(e){console.warn(e);ui.imp=null;redraw();showToast('폴더를 읽지 못했어요. 압축 파일로 묶어 넣어 주세요.');}
}

/* ── 이 기기에 둔 문서 보기 ── */
async function showDoc(id){
 const m=docs.get(id);if(!m)return showToast(KEEP);view=document.activeElement;const f=root.TeskWork.files(),t=await f.textHere(id).catch(()=>''),o=await f.fileHere(id).catch(()=>null);
 document.getElementById('wk-view')?.remove();const el=document.createElement('div');el.id='wk-view';
 el.innerHTML=`<div class="ev-dim" data-x></div><div class="ev-sheet wk-sheet" role="dialog" aria-modal="true" aria-label="${h(m.name)}"><header><h3>${h(m.name)}</h3><button type="button" class="ev-nav" data-x aria-label="닫기">✕</button></header><pre tabindex="0">${t?h(t):'읽을 수 있는 글이 없어요. 원본을 열어 확인해 주세요.'}</pre><div class="ev-actions">${o?'<button type="button" class="btn btn-primary" data-dl>원본 열기</button>':''}<small class="wk-dim">이 컴퓨터에만 있는 문서예요.</small></div></div>`;
 document.getElementById('work-host').append(el);el.querySelector('.ev-nav').focus();const close=()=>{el.remove();view?.focus?.();};
 el.onclick=e=>{e.stopPropagation();const b=e.target.closest('[data-x],[data-dl]');if(!b)return;if('x' in b.dataset)return close();const a=document.createElement('a');a.href=URL.createObjectURL(o);a.download=m.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);};
 el.onkeydown=e=>{if(e.key==='Escape')close();};
}
async function wipe(){
 if(!confirm('이 컴퓨터에 둔 문서 '+docs.size+'개의 글과 원본을 지울까요? 지도의 일정과 근거 문장은 그대로 남고, 선생님이 가진 원래 파일도 그대로예요.'))return;
 try{for(const id of [...docs.keys()]){await root.TeskWork.files().removeHere(id);docs.delete(id);}showToast('이 컴퓨터에서 문서를 지웠어요.');}catch(e){console.warn(e);showToast('다 지우지 못했어요. 다시 눌러 주세요.');}
 redraw();
}
function print(){
 const d=data(),list=rowsFor(d).filter(r=>!r.mine||r.item.kind!=='etc'||r.ok||r.rest||r.item.set),ms=C.months(d.y,list.map(r=>r.date)),w=root.open('','_blank');if(!w)return showToast('새 창이 막혔어요. 주소창 옆에서 팝업을 허용해 주세요.');
 const f=[ui.layer==='mine'?'내 업무':ui.layer==='school'?'학교 전체':'',ui.work&&d.works.get(ui.work)?.name,ui.group&&(ui.group==='ask'?'확인해 주세요':C.GROUP_NAMES[ui.group])].filter(Boolean).join(' · ');
 w.document.write(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${d.y}학년도 업무 흐름도</title><style>@page{size:A4;margin:12mm}body{font-family:"Malgun Gothic","Noto Sans KR",sans-serif;color:#222;font-size:9.5pt;line-height:1.45;margin:0}h1{font-size:15pt;margin:0 0 2mm}.s{color:#666;margin:0 0 4mm;font-size:8.5pt}.m{columns:2;column-gap:8mm}section{margin:0 0 4mm}h2{font-size:11pt;margin:0 0 1mm;border-bottom:1.2pt solid #333;break-after:avoid}p{display:grid;grid-template-columns:23mm 9mm 1fr 9mm;gap:1.5mm;margin:0;padding:.7mm 0;border-bottom:.3pt solid #ccc;break-inside:avoid}.school,.hol{color:#777}.mine b{font-weight:700}b{font-weight:400}small{color:#777}button{margin:0 0 4mm;font:inherit;padding:6px 14px}@media print{button{display:none}}</style></head><body><button onclick="print()">인쇄</button><h1>${d.y}학년도 업무 흐름도</h1><p class="s" style="display:block;border:0">${f?h(f)+' · ':''}「예상」은 작년 날짜를 옮긴 것이에요. 올해 공문과 학사일정으로 확인해 주세요.</p><div class="m">${ms.map(m=>{const l=list.filter(r=>r.date.slice(0,7)===m);return l.length?`<section><h2>${m.slice(0,4)}년 ${monthName(m)}</h2>${l.map(r=>`<p class="${r.hol?'hol':r.mine?'mine':'school'}"><span>${dd(r)}</span><span>${r.hol?'':kindName(r)}</span><b>${h(r.title)}${r.mine&&!r.title.includes(r.name)?` <small>${h(r.name)}</small>`:''}</b><small>${r.hol?'':r.ok?'확정':'예상'}</small></p>`).join('')}</section>`:'';}).join('')}</div></body></html>`);
 w.document.close();setTimeout(()=>{try{w.print();}catch(_e){}},300);
}

/* ── 누르기 ── */
const found=()=>{const d=data();return [...d.mine,...d.school].find(r=>r.id===ui.open);};
function setDate(v){
 const r=found();if(!r)return;const own=r.item.year===year()&&!r.mine;if(!v&&(own||!r.item.old&&r.mine))return redraw();
 if(own){const len=r.to?W.gap(r.date,r.to):0;edit(r.id,{date:v,to:len?W.add(v,len):'',own:1});}else if(!r.item.old&&r.mine)edit(r.id,{set:v,setTo:r.to?W.add(v,W.gap(r.date,r.to)):''});else edit(r.id,{set:v});
 if(v)ui.month=v.slice(0,7);const n=r.mine&&r.item.kind==='event'?data().mine.filter(x=>x.anchor===r.id&&!x.ok&&!x.item.set).length:0;const nj=sync();redraw('[data-fl-i=set]');showToast((v?C.mdw(v)+'로 바꿨어요.':'옮겨 본 날로 되돌렸어요.')+(n?` 이 행사에 맞춘 기안 ${n}개도 함께 옮겼어요.`:'')+(nj?` 사업의 할 일 ${nj}개도 고쳤어요.`:''));
}
/* 업무 이름과 묶음 고치기. 다음 문서도 따르도록 적어 둔다 */
function editWork(id,v){
 const w=row(id);if(!w)return;
 if(v.name!==undefined){v.name=v.name.trim();if(!v.name)return redraw();}
 const topics=(w.topics||'').split(' ').filter(Boolean),more={...('g' in v?{g:v.g}:{}),...(v.name?{name:v.name}:{})};
 if(topics.length&&Object.keys(more).length)learn(Object.fromEntries(topics.map(t=>[t,more])));
 const twin=v.name&&all('w').find(x=>x.id!==id&&x.name===v.name);
 if(twin){const e={[id]:{del:true},[twin.id]:{...twin,topics:[...new Set([...(twin.topics||'').split(' '),...topics].filter(Boolean))].slice(0,12).join(' ')}};all('i').filter(i=>i.w===id).forEach(i=>{e[i.id]={...i,w:twin.id};});if(ui.work===id)ui.work='';put(e);redraw();return showToast('「'+twin.name+'」과 합쳤어요.');}
 edit(id,{...v,...('g' in v?{why:'직접 고르셨어요'}:{})});redraw();if('g' in v)showToast(`「${w.name}」: ${C.GROUP_NAMES[v.g]}`);else if(v.name)showToast('이름을 고쳤어요.');
}
const toggle=(k,v)=>{const w=ui.imp.who;w[k]=w[k].includes(v)?w[k].filter(x=>x!==v):[...w[k],v];redraw(`[data-fl-${k}="${CSS.escape(v)}"]`);};
const CLICK={
 ...NOTICE,flCarry:v=>carryDoc(v),
 flPanel:v=>{ui.panel=v;ui.draft={};redraw(v?'.fl-panel input, .fl-panel button':`[data-fl-panel]`);},flFolder:()=>folder(),flPick:()=>pickAgain(),
 flGrade:v=>{const w=ui.imp.who;w.home=+v?'y':'n';w.grade=+v;redraw(`[data-fl-grade="${v}"]`);},flDuty:v=>toggle('duty',v),flOwn:v=>toggle('own',v),
 flWho:()=>{const run=ui.imp,w=run.who,old=who(),key=x=>[x.home,x.grade,[...x.duty].sort(),[...x.own].sort()].join('|'),changed=!old.picked||key(old)!==key(w);put({opt:{...(row('opt')||{}),k:'o',home:w.home,grade:w.grade||'',duty:w.duty.join(' '),own:w.own.map(x=>(run.hide||=hider())(x).slice(0,40)).join('|').slice(0,600),picked:1}});run.recheck=run.recheck||old.picked&&changed;if(!run.docs.length&&!run.cals.length){ui.imp=null;redraw('[data-fl-panel]');return showToast('적어 두었어요. 문서를 넣으면 맞는 것을 추천해 드려요.');}choose(run,changed);run.step='pick';redraw('.fl-imp input');document.querySelector('#work-host .fl-imp')?.scrollIntoView({block:'nearest'});},
 flRewho:()=>{ui.imp.step='who';ui.imp.who=who();redraw('[data-fl-grade]');},flAll:v=>{const run=ui.imp;run.no=new Set(v?[]:run.docs.map(d=>d.id));run.open=true;redraw(`[data-fl-all="${v}"]`);},flStop:()=>{ui.imp=null;redraw();},flPut:()=>commit(),flPrint:()=>print(),
 flOpen:v=>{const old=ui.open;ui.open=ui.open===v?'':v;redraw(ui.open&&matchMedia('(max-width:900px)').matches?'.fl-side .ev-nav':`[data-fl-open="${v||old}"]`);},
 flHide:v=>{const near=$(`[data-fl-hide="${v}"]`)?.closest('.fl-row')?.nextElementSibling?.querySelector('[data-fl-open]')?.dataset.flOpen;edit(v,{hid:1});if(ui.open===v)ui.open='';redraw(near?`[data-fl-open="${near}"]`:'');showToast('지도에서 뺐어요. 「뺀 것」에서 되돌릴 수 있어요.');},
 flBack:v=>{edit(v,{hid:''});redraw();showToast('지도에 되돌렸어요.');},
 flLayer:v=>{ui.layer=v;if(v==='school'){ui.work='';ui.group='';}redraw(`[data-fl-layer=${v}]`);},flEtc:v=>{ui.etc.has(v)?ui.etc.delete(v):ui.etc.add(v);redraw(`[data-fl-etc="${v}"]`);},
 flMonth:v=>{ui.month=v;redraw(`[data-fl-month="${v}"]`);if(!matchMedia('(max-width:900px)').matches)document.getElementById('fl-'+v)?.scrollIntoView({block:'start',behavior:'smooth'});},
 flOk:v=>{const r=found();if(!r)return;edit(r.id,v?{ok:1,set:r.date}:{ok:'',set:r.guess===r.date?'':r.item.set});redraw('[data-fl-ok]');showToast(v?'확정했어요.':'예상으로 되돌렸어요.');},flTo:v=>setDate(v),
 flGroup:v=>{const [id,g]=v.split('|');editWork(id,{g});},flDoc:v=>showDoc(v),flWipe:()=>wipe(),
 flHome:v=>{put({opt:{...(row('opt')||{}),k:'o',home:v}});redraw();},
 flDid:v=>{const [id,a]=v.split('|');if(a==='off'){putRule({['x-'+id]:{k:'x',off:true}});showToast('목록에서 뺐어요. 아래에서 다시 넣을 수 있어요.');}else put({['d-'+id]:a?{k:'d',a}:{del:true}});redraw();},
 flOn:v=>{putRule({[v]:{del:true}});redraw();},
 flDated:v=>{const y=C.taskOf(v);ui.panel='add';ui.draft={what:y.name,work:y.name,yid:v};redraw('[data-wk-form=flAdd] [name=date]');},
 flDelday:v=>{put({[v]:{del:true}});redraw();},
 flSwap:v=>{const run=ui.imp,[c]=run.cals.splice(v,1);docs.delete(c.id);root.TeskWork.files().removeHere(c.id).then(()=>add(run,c.src,false)).then(()=>{const d=run.docs[run.docs.length-1];d.on=true;sift(run);redraw();});}
};
const FORM={
 flOwn:d=>{const v=d.name.trim().replace(/\|/g,' ');if(v&&!ui.imp.who.own.includes(v))ui.imp.who.own.push(v);redraw('[data-wk-form=flOwn] input');},
 flAdd:d=>{
  if(d.to&&d.to<d.date)return showToast('끝나는 날이 시작하는 날보다 빨라요.');
  const lo=year()+'-02-01',hi=(year()+1)+'-03-01';if(d.date<lo||d.date>=hi)return showToast(`${year()}학년도(${year()}년 3월~${year()+1}년 2월) 안의 날짜를 적어 주세요.`);
  const id=W.uid(d.layer==='school'?'s':'i'),what=d.what.trim();if(d.layer==='school')put({[id]:{k:'s',year:year(),date:d.date,to:d.to,what,kind:C.kindOf(what),own:1}});
  else{const name=(d.work||what).trim().slice(0,40),e={};let w=all('w').find(w=>w.name===name);if(!w){const g=C.groupOf({name}),y=C.taskOf(ui.draft.yid);w={id:W.uid('w'),k:'w',name,g:y?y.g:g.g,why:y?'목록에서 고르셨어요':g.why,yid:y?y.id:g.id,topics:C.topicKey({yid:y?y.id:g.id,topic:W.topicOf(name),core:C.coreOf(name)})};e[w.id]=w;}
   e[id]={k:'i',w:w.id,kind:d.kind,year:year(),set:d.date,setTo:d.to,what:what===name?'':what,ok:1};put(e);}
  ui.panel='';ui.draft={};ui.open=id;ui.month=d.date.slice(0,7);if(ui.layer!=='both')ui.layer=d.layer;ui.work='';ui.group='';redraw(`[data-fl-open="${id}"]`);showToast('지도에 넣었어요.');},
 flDay:d=>{put({[W.uid('r')]:{k:'r',date:d.date,name:d.name}});redraw('[data-wk-form=flDay] [name=date]');showToast(C.mdw(d.date)+'을 쉬는 날로 적었어요.');}
};
const relearn=(run,topics,v)=>topics.split(' ').forEach(t=>{const r=run.rules.find(r=>r.topic===t);r?Object.assign(r,v):run.rules.push({topic:t,...v});});
function change(x){
 const d=x.dataset,v=x.type==='checkbox'?x.checked:x.value;
 if('flYear' in d){ui.year=+v;ui.month='';ui.open='';ui.work='';ui.group='';ui.panel='';redraw('[data-fl-year]');return true;}
 if('flUp' in d){const l=root.TeskWork.files().fromInput(x.files,PICK);x.value='';l.length?take(l):showToast('한글, PDF, 엑셀, 워드, 압축 파일을 골라 주세요.');return true;}
 if(d.flF){ui[d.flF]=v;redraw(`[data-fl-f=${d.flF}]`);return true;}
 if(d.flM){const [y,k]=d.flM.split('|'),m=row('m'+y)||{k:'m',y:+y};put({['m'+y]:{...m,[k]:v,own:[...new Set([...(m.own||'').split(' '),k].filter(Boolean))].join(' ')}});redraw(`[data-fl-m="${d.flM}"]`);return true;}
 if(d.flW==='skip'){edit(x.closest('[data-fl-wid]').dataset.flWid,{skip:'',nap:''});redraw();showToast('때가 되면 다시 알려 드릴게요.');return true;}
 if(d.flW){editWork(x.closest('[data-fl-wid]').dataset.flWid,{[d.flW]:d.flW==='off'?(v?'':1):v});return true;}
 if(d.flI){const k=d.flI,r=found();if(!r)return true;if(k==='set'){setDate(v);return true;}if(k==='what'&&!v.trim()&&!r.mine){redraw();return true;}edit(r.id,{[k]:k==='what'||k==='memo'?v.trim():v,...(r.mine?{}:{own:1})});redraw(`[data-fl-i=${k}]`);return true;}
 const run=ui.imp;
 if('flDon' in d){const t=run.docs[d.flDon];if(v){t.on=true;run.no.delete(t.id);}else run.no.add(t.id);const box=x.closest('details'),i=[...document.querySelectorAll('#work-host details')].indexOf(box);redraw();const b=document.querySelectorAll('#work-host details')[i];if(b)b.open=true;return true;}
 if('flWon' in d){const w=impWorks(run).find(w=>w.docs.some(x=>x.id===d.flWon)),skip=recOf(run,w).skip;w?.docs.forEach(x=>v&&!skip.includes(x.id)?run.no.delete(x.id):run.no.add(x.id));if(x.closest('.fl-rest'))run.open=true;redraw(`[data-fl-won="${d.flWon}"]`);return true;}
 if('flCon' in d){run.cals[d.flCon].on=v;redraw();return true;}
 if('flCy' in d){const c=run.cals[d.flCy];if(v>=2000&&v<=2100)Object.assign(c,C.readCalendar(c.src,{year:+v,today:A().today()}));redraw();return true;}
 if('flRn' in d){if(v.trim())relearn(run,d.flRn,{name:v.trim()});redraw();return true;}
 if('flRg' in d){relearn(run,d.flRg,{g:v});redraw();return true;}
 return false;
}
/* ── 교육과정(tesk-curriculum.js)과 함께 쓰는 학사일정 ── 한 학년도의 개학·방학, 쉬는 날, 학교 일정.
   그 학년도의 자리에 없으면 이듬해 흐름도에 넣어 둔 「작년 학사일정」을 쓴다. 고치면 그 학년도의 자리에 적힌다 */
const school={
 get(y){const own=A().rows(doc(y)),next=A().rows(doc(y+1)),pure=({k,y,own,id,u,...m}={})=>m,mine=own.some(r=>r.k==='s'&&r.year===y&&r.cal),S=[...own,...(mine?[]:next)].filter(r=>r.k==='s'&&r.year===y&&!r.hid);
  return {marks:{...pure(next.find(r=>r.id==='m'+y)),...pure(own.find(r=>r.id==='m'+y))},days:[...S.filter(s=>s.kind==='off'||s.kind==='holiday'&&!C.holiday(s.date)).map(s=>({date:s.date,to:s.to||'',name:s.what})),...own.filter(r=>r.k==='r').map(r=>({date:r.date,to:r.to||'',name:r.name,id:r.id}))].sort((a,b)=>a.date.localeCompare(b.date)),
   items:S.filter(s=>s.kind==='event'||s.kind==='exam').map(s=>({id:s.id,date:s.date,to:s.to||'',what:s.what})).sort((a,b)=>a.date.localeCompare(b.date))};},
 mark(y,k,v){const m=rowIn(y,'m'+y)||{};put({['m'+y]:{...school.get(y).marks,k:'m',y,[k]:v,own:[...new Set([...(m.own||'').split(' '),k].filter(Boolean))].join(' ')}},y);},
 rest(y,v){put({[W.uid('r')]:{k:'r',...v}},y);},unrest(y,id){put({[id]:{del:true}},y);},
 file(y,c){const e={},n=putCalendar(c,e,hider(),y);put(e,y);return n;}
};
root.TeskFlow={school,html,CLICK,FORM,change,input:()=>{},reset:()=>{ui.imp=null;ui.panel='';ui.open='';},ui,data,take,print,notice,homeGroups,NOTICE,covers,jobBox};
})(window);
