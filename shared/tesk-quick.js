/* 빠른 기록: 어느 화면에서든 학생을 고르고 관찰 한 줄, 포인트, 상담 약속을 바로 남긴다.
   새로 저장하는 곳은 없다. 관찰은 학생 기록에, 포인트는 학급 경제에, 약속은 「오늘 한 장」에 적힌다. */
(function(root){
'use strict';
const h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today=()=>new Date().toLocaleDateString('sv-SE'),roster=()=>students.slice().sort((a,b)=>Number(a.num)-Number(b.num)),nameOf=n=>students.find(s=>Number(s.num)===Number(n))?.name||n+'번';
const TABS=[['note','관찰 한 줄'],['point','포인트'],['meet','상담 약속']];
const blank=()=>({nums:new Set(),q:'',text:'',date:today(),amount:'',reason:'',mdate:today(),time:'',who:'학생',memo:''});
let tab='note',V=blank(),box=null,back=null,busy=false;
const hangul='ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ',first=s=>[...String(s)].map(c=>{const n=c.charCodeAt(0)-0xAC00;return n>=0&&n<11172?hangul[Math.floor(n/588)]:c;}).join('');
/* 이름, 번호, 첫소리(ㄱㅅㅎ)로 찾는다. "3 5 7"처럼 번호를 여러 개 적으면 한꺼번에 고른다 */
const numbers=q=>/^\d+([\s,.]+\d+)+$/.test(q.trim())?q.trim().split(/[\s,.]+/).map(Number):null;
function matches(q){q=q.trim().replace(/\s+/g,'');if(!q)return roster();if(/^\d+$/.test(q))return roster().filter(s=>String(s.num).startsWith(q));return roster().filter(s=>String(s.name||'').replace(/\s+/g,'').includes(q)||first(s.name).includes(q));}
function whoText(){const a=[...V.nums].sort((x,y)=>x-y).map(nameOf);return a.length?a.slice(0,3).join(', ')+(a.length>3?` 외 ${a.length-3}명`:''):'';}
const kidsHtml=()=>{const l=matches(numbers(V.q)?'':V.q);return l.map(s=>`<button type="button" data-qk-kid="${Number(s.num)}" aria-pressed="${V.nums.has(Number(s.num))}"><small>${Number(s.num)}</small>${h(s.name)}</button>`).join('')||'<p>맞는 학생이 없어요.</p>';};
function areaText(){const l=V.text.trim()?RecordCheck.suggestAreas(V.text,NOTE_AREA_OPTIONS.map(o=>o.value)):[];return l.length?l.map(a=>_NOTE_AREA_MAP[a]?.label).filter(Boolean).join(', ')+' 문장을 쓸 때 근거가 돼요.':'학생 기록에 쌓이고, 행동특성 문장을 쓸 때 근거가 돼요.';}
function paneHtml(){
 if(tab==='point'){const last=root.TeskPoints?.last();return `<div class="qk-pre" role="group" aria-label="자주 주는 포인트">${quickPointPresets.map(p=>{const a=Number(p.amount||0);return `<button type="button" data-qk-pre="${h(p.id)}" aria-pressed="${Number(V.amount)===a&&V.reason===p.reason}"><b>${a>0?'+':''}${a}</b> ${h(p.reason||'빠른 지급')}</button>`;}).join('')}</div>
  <div class="qk-row"><label>포인트<input type="number" step="1" data-qk="amount" value="${h(V.amount)}" placeholder="10"></label><label class="wide">내용<input data-qk="reason" value="${h(V.reason)}" maxlength="40" placeholder="예: 친구 도와주기"></label></div>
  ${last?`<p class="qk-last">방금 ${h(last.nums.slice(0,2).map(nameOf).join(', '))}${last.nums.length>2?` 외 ${last.nums.length-2}명`:''}에게 ${last.amount>0?'+':''}${last.amount} · ${h(last.reason)} <button type="button" class="ev-link" data-qk-undo>되돌리기</button></p>`:''}`;}
 if(tab==='meet')return `<div class="qk-row"><label>날짜<input type="date" data-qk="mdate" value="${h(V.mdate)}"></label><label>시각<input type="time" data-qk="time" value="${h(V.time)}"></label><label>누구와<select data-qk="who">${['학생','보호자'].map(x=>`<option ${x===V.who?'selected':''}>${x}</option>`).join('')}</select></label><label class="wide">메모<input data-qk="memo" value="${h(V.memo)}" maxlength="80" placeholder="예: 전화로"></label></div><p class="qk-hint">첫 화면의 「오늘 한 장」에 나와요. 선생님만 볼 수 있어요.</p>`;
 return `<textarea rows="3" data-qk="text" maxlength="500" aria-label="관찰 한 줄" placeholder="예: 모둠에서 의견이 갈리자 두 의견을 합쳐 보자고 제안함">${h(V.text)}</textarea><div class="qk-row"><label>날짜<input type="date" data-qk="date" value="${h(V.date)}" max="${today()}"></label></div><p class="qk-hint" id="qk-area">${h(areaText())}</p>`;
}
function footHtml(){
 const n=V.nums.size,a=Number(V.amount),what=tab==='point'&&n&&Number.isInteger(a)&&a?`${n}명에게 ${a>0?'+':''}${a}`:tab==='meet'?'약속 적기':'적기';
 return `<span id="qk-who">${n?h(whoText()):'학생을 골라 주세요'}</span><button type="button" class="btn btn-secondary" data-qk-more ${busy?'disabled':''}>적고 하나 더</button><button type="submit" class="btn btn-primary" ${busy?'disabled':''}>${h(what)}</button>`;
}
function draw(focus){
 if(!box)return;const f=box.querySelector('form'),top=box.querySelector('.qk-kids')?.scrollTop||0;
 f.innerHTML=`<header><h3 id="qk-title">빠른 기록</h3><button type="button" class="ev-nav" data-qk-x aria-label="닫기">✕</button></header>
 ${students.length?`<div class="qk-find"><input type="search" data-qk="q" value="${h(V.q)}" placeholder="이름, 첫소리, 번호로 찾기" aria-label="학생 찾기" autocomplete="off">${V.nums.size?'<button type="button" class="ev-link" data-qk-none>모두 빼기</button>':'<button type="button" class="ev-link" data-qk-all>모두 고르기</button>'}</div>
 <div class="qk-kids" role="group" aria-label="학생">${kidsHtml()}</div>
 <div class="ev-seg" role="group" aria-label="무엇을 남길까요">${TABS.map(([k,l])=>`<button type="button" data-qk-tab="${k}" aria-pressed="${tab===k}">${l}</button>`).join('')}</div>
 <div class="qk-pane">${paneHtml()}</div><footer>${footHtml()}</footer>`:'<p class="qk-hint">학생 목록이 비어 있어요. 「학생 관리」에서 학생을 먼저 넣어 주세요.</p>'}`;
 const k=box.querySelector('.qk-kids');if(k)k.scrollTop=top;if(focus)box.querySelector(focus)?.focus();if(!box.contains(document.activeElement))f.focus();
}
const part=(sel,html)=>{const e=box?.querySelector(sel);if(e)e.innerHTML=html;},foot=()=>{part('footer',footHtml());if(box&&!box.contains(document.activeElement))box.querySelector('form').focus();};
function kids(){part('.qk-kids',kidsHtml());const b=box?.querySelector('[data-qk-none],[data-qk-all]');if(b){const on=V.nums.size>0;b.textContent=on?'모두 빼기':'모두 고르기';b.toggleAttribute('data-qk-none',on);b.toggleAttribute('data-qk-all',!on);}foot();}
function open(o={}){
 if(box)return;if(o.tab)tab=o.tab;V.date=V.text?V.date:today();V.mdate=V.memo||V.time?V.mdate:today();
 if(o.nums?.length){V.nums=new Set(o.nums.map(Number));o={...o,num:0};}
 // 학생 기록을 보고 있었으면 그 학생을 골라 둔다. 적던 것이 있으면 그대로 둔다
 const seen=!o.nums&&(document.getElementById('page-report')?.classList.contains('active')&&repTabOpen('one')&&Number(selectedRecordStudent));if(seen&&!(V.nums.size&&(V.text||V.reason||V.memo))&&students.some(s=>Number(s.num)===Number(seen)))V.nums=new Set([Number(seen)]);
 back=document.activeElement;box=document.createElement('div');box.className='qk-wrap';box.innerHTML='<div class="ev-dim" data-qk-x></div><form class="ev-sheet qk" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="qk-title"></form>';document.body.append(box);
 box.addEventListener('click',click);box.addEventListener('input',input);box.addEventListener('submit',e=>{e.preventDefault();save(false);});box.addEventListener('keydown',key);draw(V.nums.size?tab==='note'?'textarea':'.qk-pane input':'[data-qk=q]');
}
function close(){if(!box)return;box.remove();box=null;back?.focus?.();back=null;}
function key(e){
 if(e.key==='Escape'){e.preventDefault();e.stopPropagation();return close();}
 if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();return save(false);}
 if(e.key==='Enter'&&e.target.dataset.qk==='q'){e.preventDefault();if(e.isComposing)return;const l=numbers(V.q),hit=l?l.filter(n=>students.some(s=>Number(s.num)===n)):V.q.trim()?matches(V.q).slice(0,1).map(s=>Number(s.num)):[];
  // 번호는 똑같은 것을 먼저 고른다(1을 적으면 10번이 아니라 1번)
  const one=!l&&/^\d+$/.test(V.q.trim())&&students.find(s=>Number(s.num)===Number(V.q));(one?[Number(one.num)]:hit).forEach(n=>V.nums.add(n));if(hit.length||one){V.q='';e.target.value='';kids();}return;}
 if(e.key==='Tab'){const l=[...box.querySelectorAll('button:not(:disabled),input,select,textarea')].filter(x=>x.offsetParent),a=l[0],z=l[l.length-1];if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus();}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus();}}
}
function input(e){const k=e.target.dataset.qk;if(!k)return;V[k]=e.target.value;if(k==='q')part('.qk-kids',kidsHtml());else if(k==='text')part('#qk-area',h(areaText()));else if(k==='amount'||k==='reason'){box.querySelectorAll('[data-qk-pre]').forEach(b=>{const p=quickPointPresets.find(p=>p.id===b.dataset.qkPre);b.setAttribute('aria-pressed',Number(V.amount)===Number(p?.amount)&&V.reason===p?.reason);});foot();}}
async function click(e){
 const b=e.target.closest('[data-qk-x],button');if(!b)return;const d=b.dataset;
 if('qkX' in d)return close();
 if(d.qkKid){const n=Number(d.qkKid);V.nums.has(n)?V.nums.delete(n):V.nums.add(n);kids();return box.querySelector(`[data-qk-kid="${n}"]`)?.focus();}
 if('qkAll' in d){roster().forEach(s=>V.nums.add(Number(s.num)));return kids();}
 if('qkNone' in d){V.nums.clear();return kids();}
 if(d.qkTab){tab=d.qkTab;return draw(`[data-qk-tab=${tab}]`);}
 if(d.qkPre){const p=quickPointPresets.find(p=>p.id===d.qkPre);if(p){V.amount=String(p.amount);V.reason=p.reason||'빠른 지급';draw(`[data-qk-pre="${CSS.escape(p.id)}"]`);}return;}
 if('qkUndo' in d){busy=true;b.disabled=true;try{await root.TeskPoints.undo();}finally{busy=false;draw('[data-qk=amount]');}return;}
 if('qkMore' in d)return save(true);
}
const need=(msg,sel)=>{showToast(msg);box?.querySelector(sel)?.focus();return false;};
async function write(){
 const nums=[...V.nums].filter(n=>students.some(s=>Number(s.num)===n)).sort((a,b)=>a-b),who=whoText();if(!nums.length)return need('먼저 학생을 골라 주세요.','[data-qk=q]');
 if(tab==='note'){
  const text=V.text.trim();if(!text)return need('본 것을 한 줄 적어 주세요.','textarea');const tags=RecordCheck.suggestAreas(text,NOTE_AREA_OPTIONS.map(o=>o.value)),at=Date.now();
  nums.forEach((n,i)=>root._ensureRecord(n).notes.push({id:'note_'+at+'_'+i+Math.random().toString(36).slice(2,7),date:V.date||today(),areaTags:tags.length?tags:['comprehensive'],text,createdAt:at}));
  root.save('tesk-records',records);if(document.getElementById('page-report')?.classList.contains('active')&&repTabOpen('one')){renderNotesPanel();root.TeskClass?.redrawLine();renderRecordContextPreview();}
  showToast(`${who} 학생의 기록에 적었어요.`);V.text='';
 }else if(tab==='point'){
  const amount=Number(V.amount),reason=V.reason.trim();if(!Number.isInteger(amount)||!amount)return need('포인트를 0이 아닌 수로 적어 주세요.','[data-qk=amount]');if(!reason)return need('무엇 때문인지 적어 주세요.','[data-qk=reason]');
  if(!await root.TeskPoints.give(nums,amount,reason))return false;V.amount=V.reason='';
 }else{
  if(!V.mdate)return need('날짜를 골라 주세요.','[data-qk=mdate]');nums.forEach(num=>root.TeskClass.addMeet({num,who:V.who,date:V.mdate,time:V.time,memo:V.memo}));root.TeskClass.refresh();showToast(`${who} 상담 약속을 적었어요. 선생님 화면에만 보여요.`);V.time=V.memo='';
 }
 return true;
}
async function save(more){
 if(busy||!box)return;busy=true;foot();let ok=false;try{ok=await write();}catch(e){console.warn(e);showToast('적지 못했어요: '+e.message);}finally{busy=false;}
 if(!ok)return foot();V.nums.clear();V.q='';if(more)draw('[data-qk=q]');else close();
}
document.addEventListener('keydown',e=>{if(e.altKey&&!e.ctrlKey&&!e.metaKey&&e.code==='KeyQ'&&!document.querySelector('.modal-bg.open,.ev-sheet')){e.preventDefault();open();}});
root.TeskQuick={open,close};
})(window);
