/* 학생에게 적는 한 줄 기록 화면: 달력의 「학생 기록」 칸, 빠른 기록의 안내 줄, 학생 기록에서 한 줄로 문장 만들기.
   계산 = note-core.js. 새로 저장하는 곳은 없다. 기록은 records[번호].notes, 친구 사이에 있었던 일은 관찰 기록에 적힌다. */
(function(root){
'use strict';
const N=root.NoteCore,P=root.RecordPhrases,h=v=>escHtml(String(v??'')),$=id=>document.getElementById(id);
const roster=()=>students.slice().sort((a,b)=>Number(a.num)-Number(b.num)),nameOf=n=>students.find(s=>Number(s.num)===Number(n))?.name||n+'번',who=l=>l.slice(0,4).map(nameOf).join(', ')+(l.length>4?` 외 ${l.length-4}명`:'');
const obsList=()=>root.TeskObservations?.all()||[],own=()=>{try{return root.TeskWork.api.rows('phrases');}catch(_e){return [];}};
const acts=()=>root.TeskPhrases?.actList?.()||P.groups('a',own()),recs=()=>students.map(s=>({num:Number(s.num),rec:records[Number(s.num)]})).filter(r=>r.rec);
const day=()=>new Date().toLocaleDateString('sv-SE'),md=d=>Number(d.slice(5,7))+'월 '+Number(d.slice(8,10))+'일 '+'일월화수목금토'[new Date(d+'T00:00:00').getDay()]+'요일';
const blank=()=>({nums:new Set(),text:'',tags:null,obs:null,outcome:'',action:''});

/* ── 안내 줄: 어느 칸에 쓸 기록인지, 어떤 특성인지 ── st.tags 가 null 이면 글을 보고 저절로 고른다 */
function look(st){const r=N.read(st.text,acts());return {...r,tags:st.tags||r.areas,obs:st.obs??r.trouble};}
function example(area,st,taken){
 const mine=N.own(st.text,students.map(s=>s.name)),b=N.bank(st.text,area,{acts:acts(),traits:P.groups('t',own()),taken,max:1})[0];
 return {from:b?.from||'',text:mine||b?.t||'',mine:!!mine};
}
function hintHtml(st){
 if(!st.text.trim())return '<p class="qk-hint">적으면 어느 칸에 쓸 기록인지 골라 드려요. 학생에게는 보이지 않아요.</p>';
 const r=look(st),taken=P.takenBy(recs(),-1);
 return `<div class="nc-areas" role="group" aria-label="학생부 어느 칸에 쓸까요">${N.AREAS.map(a=>`<button type="button" data-nc-area="${a}" aria-pressed="${r.tags.includes(a)}">${N.NAME[a]}</button>`).join('')}${root.TeskObservations?`<button type="button" class="nc-obs" data-nc-obs aria-pressed="${!!r.obs}">친구 사이 일</button>`:''}<small>${st.tags||st.obs!=null?'':'저절로 골랐어요. 누르면 바뀌어요.'}</small></div>
 ${r.obs?`<p class="qk-hint">다툼이나 놀림처럼 친구 사이에 있었던 일은 「친구 관계」에도 함께 보여요. 학생부 문장을 만들 때는 저절로 빠져요.</p><div class="qk-row"><label>어떻게 됐나요<select data-nc="outcome">${root.ObservationCore.OUTCOMES.map(o=>`<option value="${o.key}" ${o.key===(st.outcome||root.ObservationCore.outcomeOf(st.text))?'selected':''}>${h(o.label)}</option>`).join('')}</select></label><label class="wide">한 일<input data-nc="action" maxlength="200" value="${h(st.action)}" placeholder="예: 두 학생과 따로 이야기함"></label></div>`
 :r.tags.map(a=>{const e=example(a,st,taken),kind=e.from||r.acts.find(x=>x.field===a)?.name||'';return `<p class="nc-line"><b>${N.NAME[a]}</b>${kind?`<em>${h(kind)}</em>`:''}<span>${e.text?`“${h(e.text)}”`:h(N.HOW[a])}</span></p>`;}).join('')}`;
}
/* 안내 줄에서 누른 것. 다뤘으면 true */
function hintClick(b,st){
 const r=look(st);
 if('ncArea' in b.dataset){const a=b.dataset.ncArea,l=r.tags.includes(a)?r.tags.filter(x=>x!==a):[...r.tags,a];st.tags=l.length?l:[N.COMP];return true;}
 if('ncObs' in b.dataset){st.obs=!r.obs;return true;}
 return false;
}
function hintInput(t,st){const k=t.dataset.nc;if(k!=='outcome'&&k!=='action')return false;st[k]=t.value;return true;}

/* ── 저장 ── entry 를 주면 고치기 */
function write(st,entry){
 const nums=[...st.nums].map(Number).filter(n=>students.some(s=>Number(s.num)===n)).sort((a,b)=>a-b),text=st.text.trim(),r=look(st);
 if(!nums.length)throw Error('학생을 골라 주세요.');if(!text)throw Error('본 것을 한 줄 적어 주세요.');
 const v={nums,text,date:st.date||day(),tags:r.tags},isObs=entry?entry.kind==='obs':r.obs;
 if(isObs){const O=root.ObservationCore,seen=O.mentioned(text,students).filter(n=>!nums.includes(n)),prev=entry&&obsList().find(e=>e.id===entry.id);
  root.TeskObservations.put({...(prev||{}),date:v.date,text,action:st.action,outcome:st.outcome||(prev?prev.outcome:O.outcomeOf(text)),types:prev&&prev.text===text?prev.types:O.typesOf(text),areas:v.tags,students:[...nums.map(num=>({num,role:'involved'})),...seen.map(num=>({num,role:'mentioned'}))]});}
 else{if(entry)N.edit(root._ensureRecord,entry,v);else N.add(root._ensureRecord,v);save('tesk-records',records);}
 changed();return {nums,obs:isObs};
}
async function erase(entry){
 if(!await openAppConfirmModal({title:'기록 지우기',message:`${md(entry.date)} ${who(entry.nums)} 기록을 지울까요?\n${entry.nums.length>1?'함께 적은 학생들의 기록에서도 지워져요. ':''}되돌릴 수 없어요.`,submitText:'지우기',danger:true}))return false;
 if(entry.kind==='obs')root.TeskObservations.drop(entry.id);else{N.remove(root._ensureRecord,entry);save('tesk-records',records);}
 changed();showToast('기록을 지웠어요.');return true;
}
/* 기록이 바뀌면 지금 보이는 화면을 모두 다시 그린다 */
function changed(){
 if($('page-home')?.classList.contains('active')){renderCalendar();root.TeskClass?.refresh();}
 if(repTabOpen('one')){renderNotesPanel();root.TeskClass?.redrawLine();renderRecordContextPreview();}
 else if(repTabOpen('observe'))root.TeskObservations?.render();
 else if(repTabOpen('finish'))root.TeskGrowth?.render();
 else if(repTabOpen('friends'))root.TeskFriends?.render();
}

/* ── 달력의 「학생 기록」 칸 ── */
let st=null,edit=null,more=false;
const list=date=>N.entries(records,obsList(),{date});
function rowHtml(e){return `<li><div><b>${h(who(e.nums))}</b>${(e.tags||[]).filter(a=>N.NAME[a]).map(a=>`<em>${N.NAME[a]}</em>`).join('')}${e.kind==='obs'?`<em class="nc-o">${h(e.types.map(root.ObservationCore.typeLabel).join(', '))}</em>`:''}</div><p>${h(e.text)}${e.action?`<small>한 일: ${h(e.action)}</small>`:''}</p><button type="button" data-nc-edit="${h(e.key)}">고치기</button></li>`;}
function paneHtml(date){
 const l=list(date);
 return `${l.length&&!edit?`<ul class="nc-list">${(more?l:l.slice(0,5)).map(rowHtml).join('')}</ul>${l.length>5&&!more?`<button type="button" class="ev-link" data-nc-more>${l.length-5}개 더 보기</button>`:''}`:''}
 <h4 class="nc-h">${edit?'기록 고치기':l.length?'더 적기':'이 날 본 것 적기'}</h4>
 <div class="qk-kids nc-kids" role="group" aria-label="학생">${roster().map(s=>`<button type="button" data-nc-kid="${Number(s.num)}" aria-pressed="${st.nums.has(Number(s.num))}"><small>${Number(s.num)}</small>${h(s.name)}</button>`).join('')||'<p>「학생 관리」에서 학생을 먼저 넣어 주세요.</p>'}</div>
 <textarea rows="3" class="form-input" data-nc="text" maxlength="500" aria-label="본 것 한 줄" placeholder="예: 학급 회의에서 의견이 갈리자 두 의견을 합쳐 보자고 함">${h(st.text)}</textarea>
 <div id="nc-hint">${hintHtml(st)}</div>
 ${edit?'<div class="nc-edit"><button type="button" class="ev-link" data-nc-stop>그만두기</button><button type="button" class="ev-link danger" data-nc-del>지우기</button></div>':''}`;
}
function pane(date){
 const box=$('cal-note-pane');if(!box)return;if(!st)st=blank();const top=box.querySelector('.nc-kids')?.scrollTop||0;st.date=date;
 box.innerHTML=paneHtml(date);const k=box.querySelector('.nc-kids');if(k)k.scrollTop=top;$('cal-note-save').textContent=edit?'고쳐 적기':'적기';
 box.onclick=e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.ncKid){const n=Number(d.ncKid);st.nums.has(n)?st.nums.delete(n):st.nums.add(n);st.picked=true;b.setAttribute('aria-pressed',st.nums.has(n));return;}
  if('ncMore' in d){more=true;return pane(date);}
  if(d.ncEdit){edit=list(date).find(x=>x.key===d.ncEdit);if(!edit)return pane(date);load(edit);pane(date);return box.querySelector('textarea').focus();}
  if('ncStop' in d){reset();return pane(date);}
  if('ncDel' in d)return erase(edit).then(ok=>{if(ok){reset();pane(date);}});
  if(hintClick(b,st)){const at=[...box.querySelectorAll('#nc-hint button')].indexOf(b);$('nc-hint').innerHTML=hintHtml(st);box.querySelectorAll('#nc-hint button')[at]?.focus();}
 };
 box.oninput=e=>{const t=e.target;if(hintInput(t,st))return;if(t.dataset.nc!=='text')return;st.text=t.value;$('nc-hint').innerHTML=hintHtml(st);
  // 글에 이름을 적으면 그 학생을 골라 둔다. 손으로 고른 뒤에는 바꾸지 않는다
  if(!st.picked&&!edit){st.nums=new Set(root.ObservationCore.mentioned(st.text,students));box.querySelectorAll('[data-nc-kid]').forEach(b=>b.setAttribute('aria-pressed',st.nums.has(Number(b.dataset.ncKid))));}};
}
const load=e=>{st={...blank(),nums:new Set(e.nums),text:e.text,tags:(e.tags||[]).filter(a=>N.NAME[a]),obs:e.kind==='obs',outcome:e.outcome||'',action:e.action||'',picked:true};if(!st.tags.length)st.tags=[N.COMP];};
function reset(){st=blank();edit=null;}
function saveDay(date){
 try{st.date=date;const r=write(st,edit);showToast(edit?'기록을 고쳤어요.':`${who(r.nums)} 학생의 기록에 적었어요.${r.obs?' 「친구 관계」에도 보여요.':''}`);reset();pane(date);$('cal-note-pane').scrollIntoView?.({block:'nearest'});return true;}
 catch(e){showToast(e.message);$('cal-note-pane')?.querySelector(/학생/.test(e.message)?'.nc-kids button':'textarea')?.focus();return false;}
}
/* 다른 화면에서 열기: 그 날짜 창에서 그 기록을 고친다 */
function openDay(date,key){reset();more=false;const e=key&&list(date).find(x=>x.key===key);if(e){edit=e;load(e);}openCalEventForDate(date,'note');}

/* ── 한 줄로 문장 만들기 (학생 기록) ── */
const ai=new Map();let busy='';
function sentencesHtml(num,note,area){
 const rec=root._ensureRecord(num),taken=P.takenBy(recs(),num),text=String(note.text||'').replace(/^\[[^\]]*\]\s*/,''),r=N.read(text,acts()),bad=r.trouble||/^\[관찰·[^\]]*(다툼|놀림|침범|따돌림)/.test(note.text||'');
 if(bad)return '<p class="qk-hint">다툼이나 놀림은 학생부 문장으로 쓰지 않아요. 나아진 모습을 보았을 때 새로 적어 주세요.</p>';
 const list0=N.own(text,students.map(s=>s.name)),bank=N.bank(text,area,{acts:acts(),traits:P.groups('t',own()),taken,max:5}),made=(ai.get(note.id+area)||[]).filter(t=>!taken.has(P.norm(t))),club=area===N.AUTO?root.TeskPhrases?.clubIn?.(text)||'':'',has=t=>P.norm(rec.fields[area]||'').includes(P.norm(t));
 const btn=t=>{t=N.clubbed(t,club);return `<button type="button" class="ph-s" data-ns-put="${h(t)}" aria-pressed="${has(t)}">${h(t)}${has(t)?'<em>✓ 넣었어요 · 누르면 빼요</em>':''}</button>`;};
 return `<div class="nc-areas" role="group" aria-label="넣을 칸">${N.AREAS.map(a=>`<button type="button" data-ns-area="${a}" aria-pressed="${a===area}">${N.NAME[a]}</button>`).join('')}<small>${h(N.HOW[area])}</small></div>
 ${list0&&!taken.has(P.norm(list0))?`<h5>적은 그대로</h5>${btn(list0)}`:''}
 ${made.length?`<h5>이 기록으로 만든 문장 <small>AI가 썼어요. 사실과 맞는지 읽고 고쳐 써 주세요.</small></h5>${made.map(btn).join('')}`:''}
 ${bank.length?`<h5>비슷한 모습의 예문 <small>${h(bank[0].from)} · 장면이 다르면 고쳐 써 주세요.</small></h5>${bank.map(b=>btn(b.t)).join('')}`:''}
 <button type="button" class="btn btn-sm btn-secondary" data-ns-ai ${busy?'disabled':''}>${busy===note.id?'만드는 중…':made.length?'5개 더 만들기':'이 기록으로 문장 5개 만들기'}</button>`;
}
async function make(num,note,area){
 if(busy)return;busy=note.id;
 try{const s=students.find(x=>Number(x.num)===Number(num)),text=String(note.text||'').replace(/^\[[^\]]*\]\s*/,''),r=N.read(text,acts()),m=aiMasker(num,{selfAlias:RecordCheck.MASK}),k=note.id+area,had=ai.get(k)||[],names=students.map(x=>x.name).filter(x=>x?.length>1);
  const used=recs().flatMap(x=>P.textsOf(x.rec)).filter(t=>!names.some(n=>t.includes(n)));
  const raw=await callTeachAIJson(N.prompt({gradeText:_recordGradeInfo().text,area,text:m.mask(text),traits:area===N.COMP?r.traits:[],act:r.acts.find(a=>a.field===area)?.name,existing:[...used.slice(-20),...had],count:5}),{maxTokens:6000,temperature:0.6,privacy:m},'문자열 5개로 된 JSON 배열');
  const g=P.accept(raw,[...recs().flatMap(x=>P.textsOf(x.rec)),...had]);ai.set(k,[...had,...g.list]);showToast(g.list.length?`${s?.name||''} 학생 문장 ${g.list.length}개를 만들었어요.`:'쓸 수 있는 문장이 오지 않았어요. 한 번 더 눌러 주세요.');}
 catch(e){showToast('문장을 만들지 못했어요: '+e.message);}finally{busy='';}
}
/* 날짜순 기록에서 「문장으로」를 누른 자리 (tesk-class.js 의 한 줄 아래). 한 번에 하나만 연다 */
let open='',field='';
const noteOf=(num,id)=>root._ensureRecord(num).notes.find(n=>n.id===id);
const lineBtn=id=>`<button type="button" class="ev-link ns-open" data-ns-open="${h(id)}" aria-expanded="${open===id}">${open===id?'문장 닫기':'문장으로'}</button>`;
function lineHtml(num,id){if(open!==id)return '';const n=noteOf(num,id);if(!n)return '';if(!field)field=(n.areaTags||[]).find(a=>N.NAME[a])||N.COMP;return `<div class="ns-box">${sentencesHtml(num,n,field)}</div>`;}
function openLine(id){open=id;field='';}
document.addEventListener('click',async e=>{
 const b=e.target.closest?.('#cl-timeline button');if(!b)return;const d=b.dataset,num=Number($('cl-timeline').dataset.num),again=s=>{root.TeskClass.redrawLine();s&&document.querySelector('#cl-timeline '+s)?.focus({preventScroll:true});};
 if('nsOpen' in d){openLine(open===d.nsOpen?'':d.nsOpen);return again(`[data-ns-open="${CSS.escape(d.nsOpen)}"]`);}
 if('nsArea' in d){field=d.nsArea;return again(`[data-ns-area=${field}]`);}
 if('nsPut' in d){root.TeskPhrases.insert(num,field,d.nsPut,'n:'+open);return again(`[data-ns-put="${CSS.escape(d.nsPut)}"]`);}
 if('nsAi' in d){const p=make(num,noteOf(num,open),field);again();await p;return again('[data-ns-ai]');}
});
root.TeskNotes={lineBtn,lineHtml,openLine,blank,look,hintHtml,hintClick,hintInput,write,erase,pane,saveDay,openDay,reset,changed,sentencesHtml,make,entries:f=>N.entries(records,obsList(),f),counts:m=>N.counts(records,obsList(),m),who,busy:()=>busy};
})(window);
