/* 학생 관찰 화면: 「학생 한 명」의 관찰 칸과 「친구 관계 → 내가 본 모습」의 반 전체 판.
   지문과 셈 = watch-core.js. 저장 = classrooms/{학급}/peer-support/watch/entries/{번호} (선생님만 읽고 쓰는 자리).
   누른 칸 하나만 합쳐 쓰므로(merge) 다른 기기에서 적은 것을 지우지 않는다. 0 은 지운 것 */
(function(root){
'use strict';
const C=root.WatchCore,h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),$=id=>document.getElementById(id);
const today=()=>new Date().toLocaleDateString('sv-SE'),nameOf=n=>students.find(s=>Number(s.num)===Number(n))?.name||n+'번';
const roster=()=>students.slice().sort((a,b)=>Number(a.num)-Number(b.num)),NO=['①','②','③','④','⑤'];
const data=new Map();let room='',loading=null,failed=false;
const ui={num:0,area:'peer',open:'',date:''},board={k:''};

/* ── 저장 ── */
const col=r=>_fsCollection(_db,'classrooms',r||TESK_ROOM,'peer-support','watch','entries'),ready=()=>room===TESK_ROOM;
function load(){
 if(ready())return Promise.resolve();if(loading)return loading;
 if(!root._fbReady||!root._db||!root._fsGetDocs)return Promise.resolve();
 const r=TESK_ROOM;loading=(async()=>{try{const snap=await _fsGetDocs(col(r)),l=[];snap.docs.forEach(d=>{const v=d.data();if(v&&v.days)l.push([Number(d.id),C.clean(v.days)]);});data.clear();l.forEach(([n,d])=>data.set(n,d));room=r;failed=false;}
  catch(e){failed=true;console.warn('관찰 항목 불러오기 실패',e);}finally{loading=null;}})();return loading;
}
const daysOf=n=>ready()&&data.get(Number(n))||{};
async function set(num,date,k,v){
 num=Number(num);if(!C.item(k)||!/^\d{4}-\d\d-\d\d$/.test(date))return false;
 if(!root._fbReady||!root._db){showToast('서버에 연결된 뒤에 다시 눌러 주세요.');return false;}
 await load();if(!ready()){showToast('적어 둔 관찰을 아직 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.');return false;}
 const put=x=>{const d={...(data.get(num)||{})},m={...(d[date]||{})};if(x)m[k]=x;else delete m[k];if(Object.keys(m).length)d[date]=m;else delete d[date];data.set(num,d);},old=data.get(num)?.[date]?.[k]||0;
 put(v);redraw(num);
 try{await _fsSetDoc(_fsDoc(col(),String(num)),{studentNum:num,days:{[date]:{[k]:v}},updatedAt:new Date().toISOString()},{merge:true});return true;}
 catch(e){put(old);redraw(num);showToast('저장하지 못했어요: '+e.message);return false;}
}
async function removeStudent(num){await _fsDeleteDoc(_fsDoc(col(),String(num)));data.delete(Number(num));}
async function exportAll(){const snap=await _fsGetDocs(col()),o={};snap.docs.forEach(d=>{const v=d.data();if(v?.days)o[d.id]=C.clean(v.days);});return o;}
/* 백업에 있는 것으로 바꾼다. 백업에 없는 학생의 것은 그대로 둔다 */
async function restoreAll(o){for(const [n,d] of Object.entries(o||{}))if(/^\d+$/.test(n))await _fsSetDoc(_fsDoc(col(),n),{studentNum:Number(n),days:C.clean(d),updatedAt:new Date().toISOString()});room='';}

/* ── 학생 한 명 ── */
function itemHtml(i,days,date){
 const l=C.log(days,i.k),now=days[date]?.[i.k]||0,z=l[l.length-1],v=now||z?.v||0,open=ui.open===i.k,past=l.filter(x=>x.d!==date).slice(-4).reverse();
 return `<li class="${v?'v'+v:''}${open?' open':''}"><button type="button" class="tw-row" data-tw-open="${i.k}" aria-expanded="${open}"><b>${i.name}</b><span>${v?h(C.say(i.k,v)):'아직 적지 않음'}</span><small>${now?(date===today()?'오늘':C.md(date)):z?C.md(z.d):''}</small></button>
 ${open?`<div class="tw-say" role="group" aria-label="${i.name}">${i.says.map((t,n)=>`<button type="button" data-tw-set="${i.k}:${5-n}" aria-pressed="${now===5-n}"><i>${NO[n]}</i>${h(t)}</button>`).join('')}</div>${now===1&&i.warn?`<p class="tw-warn" role="alert">${h(i.warn)}</p>`:''}
 ${past.length?`<p class="tw-past"><b>지난 기록</b>${past.map(x=>`<span>${C.md(x.d)} ${h(C.say(i.k,x.v))}</span>`).join('')}</p>`:''}`:''}</li>`;
}
function boxHtml(num){
 const date=ui.date||today(),days=daysOf(num),sum=C.summary(days);
 if(!ready())return `<div class="rp-sec-head"><span class="rp-sec-label">👀 관찰</span></div><p class="rp-note">${failed?'적어 둔 관찰을 불러오지 못했어요. <button type="button" class="ev-link" data-tw-load>다시 불러오기</button>':'적어 둔 관찰을 불러오는 중이에요.'}</p>`;
 return `<div class="rp-sec-head"><span class="rp-sec-label">👀 관찰</span><span class="rp-sec-value">${sum.n?`${sum.n}가지 적음 · 마지막 ${C.md(sum.last)}`:'눈에 띈 것만 적으면 돼요'}</span></div>
 <div class="tw-top"><span class="tw-tabs" role="group" aria-label="관찰 영역">${C.AREAS.map(([a,n])=>{const s=C.summary(days,{area:a});return `<button type="button" data-tw-area="${a}" aria-pressed="${ui.area===a}">${n}${s.help.length?` <em title="살펴볼 것">${s.help.length}</em>`:''}</button>`;}).join('')}</span>
 <label>본 날<input type="date" data-tw-date value="${date}" max="${today()}"></label></div>
 <ul class="tw-list">${C.of(ui.area).map(i=>itemHtml(i,days,date)).join('')}</ul>
 <div class="tw-foot"><button type="button" class="btn btn-sm btn-primary" data-tw-meet="${num}">학부모 상담 자료 만들기</button><span>학생 화면에는 보이지 않아요. 같은 지문을 다시 누르면 지워져요.</span></div>`;
}
function html(num){
 num=Number(num);if(ui.num!==num){ui.num=num;ui.open='';ui.date='';}
 if(!ready()&&!failed)load().then(()=>redraw(num));
 return `<div class="rp-sec tw" id="tw-box" data-num="${num}">${boxHtml(num)}</div>`;
}
function redraw(num){
 const b=$('tw-box');if(b&&(!num||Number(b.dataset.num)===Number(num))){const a=b.contains(document.activeElement)?document.activeElement:null,key=a&&['twOpen','twSet','twArea'].map(k=>a.dataset[k]&&`[data-tw-${k.slice(2).toLowerCase()}="${a.dataset[k]}"]`).find(Boolean);b.innerHTML=boxHtml(Number(b.dataset.num));if(key)b.querySelector(key)?.focus({preventScroll:true});}
 root.TeskClass?.redrawLine?.();
}
function show(num,area,date){if(C.AREA[area])ui.area=area;ui.open='';if(date)ui.date=date;redraw(num);$('tw-box')?.scrollIntoView({block:'start'});}

/* ── 반 전체 표의 칸 ── */
function mark(num,areas){const l=C.read(daysOf(num)).filter(x=>areas.includes(x.area));return {n:l.length,help:l.filter(x=>x.v<=2).length,names:l.filter(x=>x.v<=2).map(x=>x.name)};}

/* ── 내가 본 모습: 항목 하나를 골라 반 전체를 차례로 ── */
const pickHtml=()=>`<label class="tw-pick">무엇을 볼까요 <select data-tw-item><option value="">전체 모습</option>${C.AREAS.map(([a,n])=>`<optgroup label="${n}">${C.of(a).map(i=>`<option value="${i.k}" ${board.k===i.k?'selected':''}>${i.name}</option>`).join('')}</optgroup>`).join('')}</select></label>`;
const cellHtml=(n,i)=>{const d=daysOf(n),now=d[today()]?.[i.k]||0,l=C.log(d,i.k),z=now?0:l[l.length-1]?.v||0;return `<div class="tw-five" role="group" aria-label="${h(nameOf(n))}">${i.says.map((t,x)=>`<button type="button" class="v${5-x}${z===5-x?' was':''}" data-tw-board="${n}:${5-x}" aria-pressed="${now===5-x}" title="${h(t)}" aria-label="${h(t)}">${NO[x]}</button>`).join('')}</div>`;};
function boardHtml(kid){
 const i=C.item(board.k);if(!i)return '';if(!ready()){if(!failed)load().then(()=>root.TeskFriends?.render());return `<p>${failed?'적어 둔 관찰을 불러오지 못했어요.':'불러오는 중이에요.'}</p>`;}
 return `<ol class="tw-key">${i.says.map((t,x)=>`<li class="v${5-x}"><i>${NO[x]}</i>${h(t)}</li>`).join('')}</ol><p>오늘 본 모습만 누르면 돼요. 점선은 지난번에 누른 것이에요.</p><div class="tf-board">${roster().map(s=>`<div>${kid(Number(s.num))}${cellHtml(Number(s.num),i)}</div>`).join('')}</div>`;
}

document.addEventListener('click',async e=>{
 const b=e.target.closest?.('button');if(!b)return;const d=b.dataset,box=b.closest('#tw-box');
 if(d.twBoard){const [n,v]=d.twBoard.split(':').map(Number),k=board.k,t=today(),at=b.parentElement,same=daysOf(n)[t]?.[k]===v;const p=set(n,t,k,same?0:v);if(at.isConnected)paint(at,n);await p;if(at.isConnected)paint(at,n);return;}
 if(!box)return;const num=Number(box.dataset.num);
 if('twLoad' in d){failed=false;redraw(num);return load().then(()=>redraw(num));}
 if(d.twArea){ui.area=d.twArea;ui.open='';return redraw(num);}
 if(d.twOpen){ui.open=ui.open===d.twOpen?'':d.twOpen;return redraw(num);}
 if(d.twMeet)return root.TeskClass.meeting(Number(d.twMeet));
 if(d.twSet){const i=d.twSet.lastIndexOf(':'),k=d.twSet.slice(0,i),v=Number(d.twSet.slice(i+1)),date=ui.date||today();return set(num,date,k,daysOf(num)[date]?.[k]===v?0:v);}
});
function paint(at,n){const i=C.item(board.k),t=document.createElement('div'),had=at.contains(document.activeElement)&&document.activeElement.dataset.twBoard;if(!i)return;t.innerHTML=cellHtml(n,i);at.innerHTML=t.firstElementChild.innerHTML;if(had)at.querySelector(`[data-tw-board="${had}"]`)?.focus({preventScroll:true});}
document.addEventListener('change',e=>{
 const d=e.target.dataset||{};if('twItem' in d){board.k=e.target.value;return root.TeskFriends?.render();}
 if('twDate' in d){const v=e.target.value;ui.date=!v||v>=today()?'':v;redraw(ui.num);}
});
root.TeskWatch={load,ready,daysOf,set,html,redraw,show,mark,pickHtml,boardHtml,board,removeStudent,exportAll,restoreAll};
})(window);
