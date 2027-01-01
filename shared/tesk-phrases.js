/* 학생 기록의 특성 단추와 활동 단추 화면. 계산·문장 = record-phrases.js
   아이가 고른 것: records[번호].picks = [{g,v,f,t,d}] (t 가 빈 글이면 「초안 만들 때만 쓰기」)
   교육과정에 올린 창체 활동(tesk-curriculum.js)은 저장을 따로 하지 않고 활동 표에 함께 보여 준다. 날짜와 시간은 늘 교육과정의 것을 쓴다.
   선생님이 더한 것: users/{선생님}/work 의 phrases(문장·모습·활동 이름), acts-<학년도>(우리 반이 한 활동: date, off, absent) */
(function(root){
'use strict';
const P=root.RecordPhrases,h=v=>escHtml(String(v??'')),$=id=>document.getElementById(id);
const FIELDS=[P.COMP,P.AUTO,P.CAREER],ui={};let busy='';
const W=()=>root.TeskWork.api,year=()=>RecordCheck.schoolYear(),actDoc=(y=year())=>'acts-'+y;
const phr=()=>{try{return W().rows('phrases');}catch(_e){return [];}},stored=(y=year())=>{try{return W().rows(actDoc(y));}catch(_e){return [];}};
const fromCur=(y=year())=>{try{return root.TeskCurriculum?.acts(y)||[];}catch(e){console.warn('교육과정의 창체 활동을 읽지 못했어요',e);return [];}};
const fieldOf=cat=>cat==='career'?P.CAREER:P.AUTO;
/* 선생님이 더한 활동 + 교육과정에서 온 활동 */
const own=(y=year())=>{const l=phr(),had=new Set(l.filter(r=>r.k==='act').map(r=>r.name));return [...l,...fromCur(y).filter(a=>!had.has(a.name)).map(a=>({k:'act',name:a.name,field:fieldOf(a.cat)}))];};
function acts(y=year()){
 const l=stored(y),cur=fromCur(y);if(!cur.length)return l;const by=new Map(l.map(a=>[a.name,a]));
 cur.forEach(c=>{const o=by.get(c.name)||{};by.set(c.name,{...o,name:c.name,on:!o.hide,cat:c.cat||o.cat,date:c.date,hours:P.hoursOf(c.hours),cur:true,evs:c.evs});});
 return [...by.values()];
}
/* 저장해 둔 줄만 고친다. 교육과정에서 온 날짜와 시간은 적어 두지 않는다 */
function saveAct(name,v,y=year()){const {id:_i,u:_u,...x}=stored(y).find(a=>a.name===name)||{name};W().put(actDoc(y),'acts',{[id(name)]:{...x,...v}},y);}
const kindOf=f=>f===P.COMP?'t':'a';
const recs=()=>students.map(s=>({num:Number(s.num),rec:records[Number(s.num)]})).filter(r=>r.rec&&_recordMatchesStudent(r.rec,students.find(s=>Number(s.num)===r.num)));
const shortDay=d=>d?Number(d.slice(5,7))+(d.length>7?'/'+Number(d.slice(8,10)):'월'):'';
const id=s=>'x'+[...s].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,7).toString(36)+s.length;
/* 동아리는 이름이 저마다 달라서 「동아리 활동」 문장을 함께 쓴다 */
const groupsOf=(k,y=year())=>{const l=P.groups(k,own(y));if(k!=='a')return l;const base=l.find(g=>g.name==='동아리 활동')?.views||[],on=new Map(acts(y).map(a=>[a.name,a]));return l.map(g=>({...g,at:on.get(g.name),cat:P.catOf({...on.get(g.name),name:g.name},g.field)})).map(g=>g.cat==='club'&&g.name!=='동아리 활동'?{...g,views:[...base.map(v=>({...v,s:[...v.s,...(g.views.find(x=>x.name===v.name)?.s||[])]})),...g.views.filter(x=>!base.some(v=>v.name===x.name))]}:g);};
const byId=(k,g,y)=>groupsOf(k,y).find(x=>x.id===g);
/* 한 학년도의 활동 표에 있는 것 */
const chosenActs=(y=year())=>groupsOf('a',y).filter(g=>g.at?.on).map(g=>({...g,hours:g.at.hours||'',date:g.at.date||''})).sort((a,b)=>(a.date||'9')<(b.date||'9')?-1:1);
/* 동아리 문장 앞에 붙일 이름. 「동아리 활동」처럼 이름을 적지 않은 것에는 붙이지 않는다 */
const clubOf=g=>g?.cat==='club'&&g.name!=='동아리 활동'?g.name:'';
const clubPut=(cur,t,club)=>P.put(cur,club&&!String(cur||'').includes(`(${club})`)?`(${club}) ${t}`:t);
function clubDrop(cur,t,club,rest){
 const w=club?P.drop(cur,`(${club}) ${t}`):null;if(w===null)return P.drop(cur,t);
 const next=rest.find(x=>w.includes(x));return next?w.replace(next,`(${club}) ${next}`):w;
}
/* 우리 반 활동: 하나도 켜지 않았으면 기본 목록을 모두 보여 준다 */
function classActs(field){
 const on=new Map(acts().filter(a=>a.on).map(a=>[a.name,a])),all=groupsOf('a').filter(g=>g.field===field),mine=all.filter(g=>on.has(g.name));
 return {picked:!!mine.length,list:(mine.length?mine:all).map(g=>({...g,at:on.get(g.name)})).sort((a,b)=>(a.at?.date||'9')<(b.at?.date||'9')?-1:1)};
}
const nowNum=()=>Number(selectedRecordStudent),recOf=n=>_ensureRecord(n);
const mineOf=(rec,g,v)=>P.livePicks(rec).filter(p=>p.g===g&&p.v===v);

function html(f){
 const k=kindOf(f),u=ui[f]||={},rec=recOf(nowNum()),live=P.livePicks(rec),ca=k==='a'?classActs(f):null,list=k==='t'?groupsOf('t'):ca.list,g=list.find(x=>x.id===u.g),v=g?.views.find(x=>x.name===u.v);
 const chip=(attr,val,label,on,cnt)=>`<button type="button" class="ph-chip" ${attr}="${h(val)}" aria-pressed="${on}">${label}${cnt?`<i aria-label="고른 것 ${cnt}개">${cnt}</i>`:''}</button>`;
 let out=`<div class="ph-row" role="group" aria-label="${k==='t'?'특성':'활동'}">${list.map(x=>chip('data-ph-g',x.id,h(x.name)+(x.at?.date?` <small>${shortDay(x.at.date)}</small>`:''),x.id===u.g,live.filter(p=>p.g===x.id&&p.f===f).length)).join('')}${k==='a'?'<button type="button" class="ph-chip ph-set" data-ph-set>＋ 활동 표</button>':''}</div>`;
 if(k==='a'&&!ca.picked&&!g)out+=`<p class="ph-note">「활동 표」에 우리 반이 한 것을 넣으면 그것만 보여요. 진도표에서 찾아 넣을 수도 있어요.</p>`;
 if(!g)return out;
 out+=`<div class="ph-row ph-views" role="group" aria-label="${h(g.name)}에서 본 모습">${g.views.map(x=>chip('data-ph-v',x.name,h(x.name),x.name===u.v,mineOf(rec,g.id,x.name).length)).join('')}<button type="button" class="ph-chip ph-set" data-ph-view>＋ 직접 적기</button></div>`;
 if(!g.views.length)out+=`<p class="ph-note">아직 문장이 없는 활동이에요. <button type="button" class="btn btn-sm btn-primary" data-ph-fill ${busy?'disabled':''}>${busy==='act'?'만드는 중…':'AI로 문장 25개 만들기'}</button></p>`;
 if(!v)return out;
 if(g.at?.absent?.includes(nowNum())&&!u.go)return out+`<p class="ph-note">이 활동을 한 날 결석한 학생으로 적혀 있어요. <button type="button" class="ev-link" data-ph-go>그래도 문장 보기</button></p>`;
 const taken=P.takenBy(recs(),nowNum()),have=mineOf(rec,g.id,v.name),mine=t=>have.some(p=>p.t&&P.norm(p.t)===P.norm(t)),free=v.s.filter(t=>mine(t)||!taken.has(P.norm(t))),hid=v.s.length-free.length,mark=have.some(p=>!p.t);
 out+=`<div class="ph-list">${free.map(t=>`<button type="button" class="ph-s" data-ph-s="${h(t)}" aria-pressed="${mine(t)}">${h(t)}${mine(t)?'<em>✓ 넣었어요 · 누르면 빼요</em>':''}</button>`).join('')||'<p class="ph-note">남은 문장이 없어요. 새 문장을 만들어 주세요.</p>'}</div>
 ${hid?`<p class="ph-note">다른 아이에게 쓴 문장 ${hid}개는 뺐어요.</p>`:''}
 <div class="ph-more"><button type="button" class="btn btn-sm btn-secondary" data-ph-new ${busy?'disabled':''}>${busy==='new'?'만드는 중…':'새 문장 5개 더'}</button><button type="button" class="btn btn-sm btn-secondary" data-ph-many>여러 명에게 넣기</button>
 <label><input type="checkbox" data-ph-mark ${mark?'checked':''}> 문장은 넣지 않고 초안 만들 때만 쓰기</label></div>`;
 return out;
}
function draw(f){(f?[f]:FIELDS).forEach(k=>{const b=document.querySelector(`[data-ph="${k}"]`);if(b)b.innerHTML=html(k);});}
/* 문장 칸 위의 자리를 만들고 누르기를 잇는다 */
function mount(){
 FIELDS.forEach(f=>{const b=document.querySelector(`[data-ph="${f}"]`);if(!b)return;b.innerHTML=html(f);b.onclick=e=>click(e,f);b.onchange=e=>{if(e.target.matches('[data-ph-mark]'))mark(f,e.target.checked);};});
}
function write(num,f,text){
 const rec=recOf(num);rec.fields[f]=text;const ta=$('rf-'+f);if(num===nowNum()&&ta){ta.value=text;}
}
/* 고른 것이 바뀐 뒤: 저장하고, 문장 칸 숫자와 근거 목록을 다시 그린다 */
function after(f,focus){
 save('tesk-records',records);_rebuildRecordSentenceIndex();if($('rf-'+f))updateRecordCounter(f);draw(f);renderRecordContextPreview();
 if(focus)[...document.querySelectorAll(`[data-ph="${f}"] [${focus[0]}]`)].find(b=>b.getAttribute(focus[0])===focus[1])?.focus({preventScroll:true});
}
const setPicks=(rec,list)=>{if(list.length)rec.picks=list;else delete rec.picks;};
function toggle(f,t){
 const num=nowNum(),rec=recOf(num),u=ui[f],cur=rec.fields[f]||'',old=P.livePicks(rec),hit=old.find(p=>p.t&&p.f===f&&P.norm(p.t)===P.norm(t));
 snapshotRecord(num,'문장 고르기 전');
 const club=clubOf(byId(kindOf(f),u.g));
 if(hit){const next=clubDrop(cur,hit.t,club,old.filter(p=>p!==hit&&p.f===f&&p.g===u.g&&p.t).map(p=>p.t));if(next===null)return showToast('고쳐 쓴 문장이라 칸에서 직접 지워 주세요.');write(num,f,next);setPicks(rec,old.filter(p=>p!==hit));}
 else{write(num,f,clubPut(cur,t,club));setPicks(rec,[...old.filter(p=>p.t||p.g!==u.g||p.v!==u.v),pick(u.g,u.v,f,t)]);}
 after(f,['data-ph-s',t]);
}
const pick=(g,v,f,t)=>({g,v,f,t,d:acts().find(a=>'a:'+a.name===g)?.date?.slice(0,10)||''});
/* 한 줄 기록에서 고른 문장 넣고 빼기 (tesk-notes.js). g = 'n:기록 번호' */
function insert(num,f,t,g){
 const rec=recOf(num),cur=rec.fields[f]||'',old=P.livePicks(rec),hit=P.norm(cur).includes(P.norm(t));snapshotRecord(num,'문장 고르기 전');
 if(hit){const next=P.drop(cur,t);if(next===null)return showToast('고쳐 쓴 문장이라 칸에서 직접 지워 주세요.');write(num,f,next);setPicks(rec,old.filter(p=>!(p.f===f&&P.norm(p.t)===P.norm(t))));}
 else{write(num,f,P.put(cur,t));setPicks(rec,[...old,{g,v:'',f,t,d:''}]);}
 after(f);
}
function mark(f,on){const num=nowNum(),rec=recOf(num),u=ui[f],l=P.livePicks(rec).filter(p=>p.t||p.g!==u.g||p.v!==u.v);setPicks(rec,on?[...l,pick(u.g,u.v,f,'')]:l);after(f);}
async function click(e,f){
 const b=e.target.closest('button');if(!b)return;const u=ui[f],d=b.dataset;
 if('phG' in d){const same=u.g===d.phG;ui[f]=same?{}:{g:d.phG};draw(f);return refocus(f,'data-ph-g',d.phG);}
 if('phV' in d){u.v=u.v===d.phV?'':d.phV;u.go=false;draw(f);return refocus(f,'data-ph-v',d.phV);}
 if('phS' in d)return toggle(f,d.phS);
 if('phGo' in d){u.go=true;return draw(f);}
 if('phSet' in d)return openActs(f);
 if('phMany' in d)return openMany(f);
 if('phFill' in d)return fillAct(f,byId('a',u.g));
 if('phNew' in d)return moreSentences(f,5);
 if('phView' in d){const r=await openAppFormModal({title:'본 모습 직접 적기',submitText:'더하기',fields:[{name:'v',label:'본 모습',placeholder:'예: 자리를 바꿔 줌',required:true}]});const v=String(r?.v||'').replace(/\s+/g,' ').trim().slice(0,20);if(!v)return;W().put('phrases','phrases',{[id(u.g+v)]:{k:'view',g:u.g,v}});u.v=v;draw(f);}
}
const refocus=(f,a,v)=>[...document.querySelectorAll(`[data-ph="${f}"] [${a}]`)].find(b=>b.getAttribute(a)===v)?.focus({preventScroll:true});
const everyUsed=()=>recs().flatMap(r=>P.textsOf(r.rec));
/* AI에는 특성·활동 이름과 문장만 보낸다. 아이의 이름이나 기록은 보내지 않는다 */
async function make(g,v,count){
 const have=[...g.views.flatMap(x=>x.s),...everyUsed()],names=new RegExp(students.map(s=>String(s.name||'')).filter(n=>n.length>1).map(n=>n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')||'(?!)');
 const raw=await callTeachAIJson(P.morePrompt({gradeText:_recordGradeInfo().text,group:g,view:v,count,existing:g.views.find(x=>x.name===v)?.s.concat(everyUsed().filter(t=>!names.test(t)).slice(-20))}),{maxTokens:6000,temperature:0.6},`문자열 ${count}개로 된 JSON 배열`);
 const r=P.accept(raw,have);if(r.list.length)W().put('phrases','phrases',Object.fromEntries(r.list.map(t=>[id(g.id+v+t),{k:'s',g:g.id,v,t}])));
 return r;
}
async function moreSentences(f,count){
 const u=ui[f],g=byId(kindOf(f),u.g);if(busy||!g)return;busy='new';draw(f);
 try{const r=await make(g,u.v,count);showToast(r.list.length?`새 문장 ${r.list.length}개를 더했어요.${r.bad?` 비슷하거나 쓸 수 없는 ${r.bad}개는 뺐어요.`:''}`:'이미 있는 문장과 비슷해서 모두 뺐어요. 한 번 더 눌러 주세요.');}
 catch(e){showToast('문장을 만들지 못했어요: '+e.message);}finally{busy='';draw(f);}
}
/* 활동 하나의 문장을 25개씩 만든다. 이미 있으면 다른 모습과 장면으로 더 만든다. 「한 일」에 적힌 이름은 가려서 보낸다 */
async function fillAct(f,g,y=year()){
 if(busy||!g)return false;busy='act';draw(f);
 try{const m=aiMasker(null),mine=g.views.filter(v=>v.own||g.own),have=mine.flatMap(v=>v.s),names=new RegExp(students.map(s=>String(s.name||'')).filter(n=>n.length>1).map(n=>n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')||'(?!)');
  const raw=await callTeachAIJson(P.actPrompt({gradeText:_recordGradeInfo().text,name:m.mask(g.name),field:g.field,cat:g.cat,memo:m.mask(acts(y).find(a=>a.name===g.name)?.memo||''),views:g.views.map(v=>v.name),existing:[...g.views.flatMap(v=>v.s),...everyUsed()].filter(t=>!names.test(t))}),{maxTokens:12000,temperature:0.7,privacy:m},'본 모습 5개와 문장 25개로 된 JSON 배열');
  const r=P.acceptAct(raw,[...P.ACTS.flatMap(x=>x.views.flatMap(v=>v.s)),...have,...everyUsed()]);r.rows=r.rows.filter(x=>!names.test(x.t)&&!/학생\s*\d/.test(x.t));r.views=r.views.filter(v=>r.rows.some(x=>x.v===v));
  if(!r.rows.length)throw Error('쓸 수 있는 문장이 오지 않았어요. 한 번 더 눌러 주세요.');
  W().put('phrases','phrases',Object.fromEntries([...r.views.map(v=>[id(g.id+v),{k:'view',g:g.id,v}]),...r.rows.map(x=>[id(g.id+x.v+x.t),{k:'s',g:g.id,v:x.v,t:x.t}])]));showToast(`「${g.name}」 문장 ${r.rows.length}개를 만들어 저장했어요.`);return true;}
 catch(e){showToast('문장을 만들지 못했어요: '+e.message);return false;}finally{busy='';draw(f);}
}

/* ── 창 ── */
function sheet(title,cls,done){
 const el=document.createElement('div'),back=document.activeElement;el.className='ev-host';
 el.innerHTML=`<div class="ev-dim" data-x></div><div class="ev-sheet ph-sheet ${cls||''}" role="dialog" aria-modal="true" aria-label="${h(title)}"><header><h3>${h(title)}</h3><button type="button" class="ev-nav" data-x aria-label="닫기">✕</button></header><div class="ph-body"></div></div>`;
 const close=()=>{el.remove();document.removeEventListener('keydown',key);back?.isConnected&&back.focus();draw();done?.();},key=e=>{if(e.key==='Escape'&&!document.querySelector('.modal-bg.open'))close();};
 document.addEventListener('keydown',key);document.body.append(el);el.addEventListener('click',e=>{if(e.target.closest('[data-x]'))close();});
 const body=el.querySelector('.ph-body');el.querySelector('.ev-nav').focus();return {el,body,close};
}
/* 우리 반 활동 표: 위에는 갈래마다 넣은 활동(날짜와 시간은 적고 싶을 때만), 아래에는 넣는 방법 셋 */
function openActs(f,{y=year(),tab='list',done}={}){
 const s=sheet((y===year()?'우리 반':y+'학년도')+' 활동 표','ph-wide',done),st={tab,found:null,text:'',msg:'',busy:false,last:null,cat:f===P.CAREER?'career':'auto'};
 const keep=(name,v)=>saveAct(name,v,y);
 const addOwn=(name,field)=>{if(!P.groups('a',phr()).some(g=>g.name===name))W().put('phrases','phrases',{[id('act'+name)]:{k:'act',name,field}});};
 const chosen=()=>chosenActs(y);
 const show1=n=>Number.isInteger(n)?n:n.toFixed(1);
 function tableHtml(){
  const l=chosen(),sum=P.totals(l);
  return `<div class="at-cols">${P.CATS.map(([k,name])=>{const m=l.filter(x=>x.cat===k);return `<section><h4>${name}${sum[k]?` <b>${show1(sum[k])}시간</b>`:''}</h4>${m.length?`<ul>${m.map(x=>`<li><span>${h(x.name)}</span><button type="button" class="ev-nav" data-off="${h(x.name)}" aria-label="${h(x.name)} 표에서 빼기">✕</button>${x.at.cur?`<small class="at-cur">교육과정 · ${shortDay(x.date)}${x.hours?` · ${x.hours}시간`:''}</small>`:`<input type="${x.date.length===7?'month':'date'}" data-date="${h(x.name)}" value="${h(x.date)}" aria-label="${h(x.name)} 한 날"><label><input type="number" min="0" step="0.5" data-hours="${h(x.name)}" value="${h(x.hours)}" aria-label="${h(x.name)} 시간">시간</label>`}</li>`).join('')}</ul>`:'<p class="ph-note">아직 없어요.</p>'}</section>`;}).join('')}</div>`;
 }
 function listHtml(){return P.CATS.map(([k,name])=>`<h5>${name}</h5><ul class="ph-acts">${groupsOf('a',y).filter(g=>g.cat===k).map(g=>`<li><label><input type="checkbox" data-on="${h(g.name)}" ${g.at?.on?'checked':''}> ${h(g.name)}</label></li>`).join('')}</ul>`).join('');}
 function planHtml(){return `<p class="ph-note">한글, 엑셀, PDF 파일을 올리거나 글을 붙여 넣어 주세요. 활동 이름과 날짜를 찾고, 시간이 적혀 있으면 함께 가져와요. 파일은 저장하지 않아요.</p>
   <div class="ev-actions"><label class="btn btn-secondary ev-file">진도표 파일 고르기<input type="file" data-file accept=".hwp,.hwpx,.hwtx,.xlsx,.docx,.pdf,.txt"></label><button type="button" class="btn btn-secondary" data-find>붙여 넣은 글에서 찾기</button>${st.last?`<button type="button" class="btn btn-secondary" data-ai ${st.busy?'disabled':''}>${st.busy?'찾는 중…':'AI로 더 찾기'}</button>`:''}</div>
   <textarea rows="3" data-paste aria-label="진도표 글 붙여 넣기" placeholder="예: 5월 14일 화재 대피 훈련 2시간">${h(st.text)}</textarea>
   ${st.msg?`<p role="status">${h(st.msg)}</p>`:''}
   ${st.found?.length?`<ul class="ph-acts ph-found">${st.found.map((x,i)=>`<li><label><input type="checkbox" data-pick="${i}" ${x.on?'checked':''}> ${h(x.name)}${x.known?'':' <small>새 활동</small>'}</label><small>${P.CATS.find(c=>c[0]===x.cat)[1]} · ${shortDay(x.date)||'날짜 없음'}${x.hours?` · ${x.hours}시간`:''}</small></li>`).join('')}</ul><button type="button" class="btn btn-primary" data-add>고른 활동 ${st.found.filter(x=>x.on).length}개 넣기</button>`:''}`;}
 function ownHtml(){return `<p class="ph-note">이름만 적어도 돼요. 동아리는 「보드게임반」처럼 동아리 이름을 적으면 문장 앞에 (보드게임반)이 붙어요.</p>
   <form class="ph-new"><select name="c" aria-label="갈래">${P.CATS.map(([k,n])=>`<option value="${k}" ${k===st.cat?'selected':''}>${n}</option>`).join('')}</select><input name="n" maxlength="24" required placeholder="예: 감자 심기" aria-label="활동 이름"><input type="date" name="d" aria-label="한 날"><input type="number" name="h" min="0" step="0.5" placeholder="시간" aria-label="시간"><button class="btn btn-primary" ${busy?'disabled':''}>${busy==='act'?'문장 만드는 중…':'넣기'}</button></form>`;}
 function view(){
  const top=s.body.parentElement.scrollTop;
  s.body.innerHTML=`${tableHtml()}<div class="ev-seg at-tabs" role="group" aria-label="활동 넣는 방법">${[['list','목록에서 고르기'],['plan','진도표 올리기'],['own','직접 적기']].map(([k,l])=>`<button type="button" data-at="${k}" aria-pressed="${st.tab===k}">${l}</button>`).join('')}</div><div class="at-pane">${st.tab==='list'?listHtml():st.tab==='plan'?planHtml():ownHtml()}</div>`;
  s.body.parentElement.scrollTop=top;
 }
 function show(list,msg){const old=new Set(acts(y).filter(a=>a.on).map(a=>a.name));st.found=list.map(x=>({...x,on:x.known&&!old.has(x.name)}));st.msg=msg;view();}
 function find(text,tables){st.last={text};const l=P.findActivities({text,tables,year:y,acts:P.groups('a',own(y))});show(l,l.length?`활동 ${l.length}개를 찾았어요. 맞는 것만 골라 넣어 주세요.`:'활동 이름을 찾지 못했어요. 「AI로 더 찾기」를 누르거나 직접 적어 주세요.');}
 s.body.addEventListener('input',e=>{if(e.target.matches('[data-paste]'))st.text=e.target.value;});
 s.body.addEventListener('change',async e=>{
  const t=e.target,d=t.dataset;
  if('on' in d){keep(d.on,{on:t.checked,hide:!t.checked});view();[...s.body.querySelectorAll('[data-on]')].find(x=>x.dataset.on===d.on)?.focus({preventScroll:true});}
  else if('date' in d)keep(d.date,{date:t.value});
  else if('hours' in d){keep(d.hours,{hours:P.hoursOf(t.value)});const n=d.hours;view();[...s.body.querySelectorAll('[data-hours]')].find(x=>x.dataset.hours===n)?.focus({preventScroll:true});}
  else if('pick' in d){st.found[+d.pick].on=t.checked;const b=s.body.querySelector('[data-add]');if(b)b.textContent=`고른 활동 ${st.found.filter(x=>x.on).length}개 넣기`;}
  else if('file' in d&&t.files[0]){const file=t.files[0];st.msg='파일을 읽는 중이에요…';st.found=null;view();
   try{const r=await root.WorkFiles.read(file,{lines:true});if(!String(r.text||'').trim())throw Error(r.why||'글자를 찾지 못했어요');find(r.text,r.tables||[]);}catch(err){st.msg='파일을 읽지 못했어요: '+err.message;view();}}
 });
 s.body.addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b)return;
  if('at' in b.dataset){st.tab=b.dataset.at;view();s.body.querySelector(`[data-at=${st.tab}]`).focus();}
  else if('off' in b.dataset){keep(b.dataset.off,{on:false,hide:true});view();s.body.querySelector('[data-at]').focus();}
  else if('find' in b.dataset){if(!st.text.trim())return showToast('진도표의 글을 붙여 넣어 주세요.');find(st.text,[]);}
  else if('add' in b.dataset){const l=st.found.filter(x=>x.on);l.forEach(x=>{addOwn(x.name,x.field);keep(x.name,{on:true,hide:false,date:x.date,cat:x.cat,...(x.hours?{hours:x.hours}:{})});});st.found=st.found.filter(x=>!x.on);st.msg=`활동 ${l.length}개를 넣었어요.`;view();}
  else if('ai' in b.dataset){st.busy=true;view();try{const m=aiMasker(null),raw=await callTeachAIJson(P.planPrompt({year:y,text:m.mask(st.last.text)}),{maxTokens:12000,temperature:0.1,privacy:m},'활동 이름과 날짜로 된 JSON 배열'),l=P.fromAi(raw,y,P.groups('a',own(y))),had=new Set((st.found||[]).map(x=>x.name)),more=l.filter(x=>!had.has(x.name));st.busy=false;const keep=st.found||[];show([...keep,...more],more.length?`AI가 ${more.length}개를 더 찾았어요.`:'더 찾은 활동이 없어요.');}catch(err){st.busy=false;st.msg='찾지 못했어요: '+err.message;view();}}
 });
 s.body.addEventListener('submit',async e=>{e.preventDefault();const fd=new FormData(e.target),n=String(fd.get('n')||'').replace(/\s+/g,' ').trim(),cat=String(fd.get('c')),field=P.CATS.find(c=>c[0]===cat)[2];if(n.length<2||busy)return;
  addOwn(n,field);const day=String(fd.get('d')||''),hrs=P.hoursOf(fd.get('h'));keep(n,{on:true,hide:false,cat,...(day?{date:day}:{}),...(hrs?{hours:hrs}:{})});st.cat=cat;ui[field]={g:'a:'+n};const g=byId('a','a:'+n,y);view();
  if(g.views.length)return showToast(`「${n}」을 표에 넣었어요.`);
  const p=fillAct(field,g,y);view();await p;if(s.el.isConnected)view();});
 view();
}
/* 과정평가에서 그날 결석으로 적은 학생 */
function absentOn(date){if(!date||date.length<10)return [];try{return root.TeskEvals.api.rounds().filter(r=>r.date===date).flatMap(r=>Object.entries(r.marks||{}).filter(([,m])=>m?.l===root.EvalCore.ABSENT).map(([n])=>Number(n)));}catch(_e){return [];}}
/* 여러 명에게 넣기: 한 명씩 다른 문장. 모자라면 넣지 않고 알린다 */
function openMany(f,done){
 const u=ui[f],k=kindOf(f),act=k==='a'?acts().find(a=>'a:'+a.name===u.g):null,out=new Set([...(act?.absent||[]),...absentOn(act?.date)]);
 const s=sheet(byId(k,u.g).name+' · 여러 명에게 넣기','ph-wide',done),club=clubOf(byId(k,u.g));
 const had=new Map(recs().map(r=>[r.num,P.livePicks(r.rec).filter(p=>p.g===u.g&&p.f===f&&p.t).length]));
 let plan=students.map(x=>({num:Number(x.num),v:out.has(Number(x.num))||had.get(Number(x.num))?'':u.v}));
 function calc(){const g=byId(k,u.g),a=P.assign(g,plan,recs());return {g,a,go:Object.entries(a.out)};}
 function view(){
  const {g,a,go}=calc(),top=s.body.querySelector('.ph-table')?.scrollTop||0;
  s.body.innerHTML=`<p class="ph-note">학생마다 다른 문장이 들어가요. 본 모습을 바꾸거나, 보지 못한 학생은 「넣지 않음」으로 두세요.${k==='a'?' 결석한 학생은 이름 앞의 표시를 꺼 주세요.':''}</p>
  <div class="ev-actions"><label>모두 <select data-all aria-label="모든 학생의 본 모습"><option value="-">고르기</option><option value="">넣지 않음</option>${g.views.map(v=>`<option>${h(v.name)}</option>`).join('')}</select></label>${a.missing?`<button type="button" class="btn btn-sm btn-secondary" data-spread>남은 모습으로 나누기</button><button type="button" class="btn btn-sm btn-secondary" data-more ${busy?'disabled':''}>${busy?'만드는 중…':'모자란 문장 만들기'}</button>`:''}</div>
  ${a.missing?`<p class="ph-warn" role="status">문장이 ${a.missing}개 모자라요 (${Object.entries(a.short).map(([v,n])=>h(v)+' '+n+'개').join(', ')}). 같은 문장은 넣지 않아요.</p>`:''}
  <div class="ph-table"><table><tbody>${students.map(x=>{const n=Number(x.num),p=plan.find(y=>y.num===n),t=a.out[n],gone=out.has(n);return `<tr class="${gone?'off':''}"><th>${k==='a'?`<label><input type="checkbox" data-in="${n}" ${gone?'':'checked'} aria-label="${h(x.name)} 참여함"> ${n}. ${h(x.name)}</label>`:`${n}. ${h(x.name)}`}</th><td>${gone?'<small>결석</small>':`<select data-one="${n}" aria-label="${h(x.name)} 본 모습"><option value="">넣지 않음</option>${g.views.map(v=>`<option ${v.name===p.v?'selected':''}>${h(v.name)}</option>`).join('')}</select>`}</td><td>${!p.v?had.get(n)?'<small>이미 넣은 문장이 있어요</small>':'':!t?'<span class="ph-warn">문장이 모자라요</span>':h(t)}</td></tr>`;}).join('')}</tbody></table></div>
  <div class="ev-actions"><button type="button" class="btn btn-primary" data-do ${go.length?'':'disabled'}>${go.length}명에게 넣기</button><button type="button" class="btn btn-secondary" data-x>닫기</button></div>`;
  const b=s.body.querySelector('.ph-table');b.scrollTop=top;
 }
 s.body.addEventListener('change',e=>{const d=e.target.dataset;
  if('all' in d){if(e.target.value!=='-')plan=plan.map(p=>out.has(p.num)?p:{...p,v:e.target.value});}
  else if('one' in d)plan.find(p=>p.num===+d.one).v=e.target.value;
  else if('in' in d){const n=+d.in,p=plan.find(x=>x.num===n);if(e.target.checked){out.delete(n);p.v=had.get(n)?'':u.v;}else{out.add(n);p.v='';}saveAct(u.g.slice(2),{on:true,hide:false,absent:[...out]});}
  view();if('one' in d)s.body.querySelector(`[data-one="${d.one}"]`)?.focus({preventScroll:true});if('in' in d)s.body.querySelector(`[data-in="${d.in}"]`)?.focus({preventScroll:true});});
 s.body.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;
  if('spread' in b.dataset){plan=P.spreadViews(byId(k,u.g),plan,recs());view();}
  else if('more' in b.dataset){const {a}=calc();busy='new';view();let n=0;try{for(const [v,c] of Object.entries(a.short))n+=(await make(byId(k,u.g),v,Math.min(15,Math.max(5,c+2)))).list.length;showToast(`새 문장 ${n}개를 더했어요.`);}catch(err){showToast('문장을 만들지 못했어요: '+err.message);}finally{busy='';if(s.el.isConnected)view();}}
  else if('do' in b.dataset){const {a,go}=calc();go.forEach(([n,t])=>{const num=Number(n),rec=recOf(num);snapshotRecord(num,'여러 명에게 넣기 전');write(num,f,clubPut(rec.fields[f],t,club));setPicks(rec,[...P.livePicks(rec).filter(p=>p.t||p.g!==u.g||p.v!==plan.find(x=>x.num===num).v),pick(u.g,plan.find(x=>x.num===num).v,f,t)]);});after(f);s.close();showToast(`${go.length}명에게 서로 다른 문장을 넣었어요.${a.missing?` ${a.missing}명은 문장이 모자라 넣지 않았어요.`:''}`);}
 });
 view();
}
/* 한 줄 기록에 나온 동아리 이름 */
const clubIn=text=>{const l=groupsOf('a').filter(g=>clubOf(g)&&g.at?.on);return (l.find(g=>P.norm(text).includes(P.norm(g.name)))||(/동아리/.test(text)&&l.length===1?l[0]:null))?.name||'';};
/* 교육과정의 「창체 활동」 탭이 쓰는 것: 활동마다 문장이 몇 개인지, 문장 만들기, 학생에게 넣기 */
const forCurriculum={
 list:y=>chosenActs(y).map(g=>({name:g.name,cat:g.cat,date:g.date,hours:g.hours,memo:g.at.memo||'',cur:!!g.at.cur,evs:g.at.evs||[],views:g.views.map(v=>({name:v.name,s:v.s.slice()})),n:g.views.reduce((a,v)=>a+v.s.length,0)})),
 memo:(name,v,y)=>saveAct(name,{memo:v,...(fromCur(y).some(a=>a.name===name)?{}:{on:true})},y),off:(name,y)=>saveAct(name,{on:false,hide:true},y),busy:()=>!!busy,
 fill:(name,y)=>{const g=byId('a','a:'+name,y);return g?fillAct(g.field,g,y):Promise.resolve(false);},
 many:(name,done)=>{const g=byId('a','a:'+name);if(!g)return;ui[g.field]={g:g.id,v:''};openMany(g.field,done);},year
};
root.TeskPhrases={forCurriculum,insert,clubIn,actList:()=>groupsOf('a'),mount,draw,openActs,takenNow:()=>P.takenBy(recs(),nowNum())};
})(window);
