/* 수업 도구: 발표할 학생 뽑기, 타이머, 모둠 나누기를 큰 화면에 띄운다. 계산은 shared/class-tools-core.js
   이 컴퓨터에만 기억한다(뽑힌 학생, 오늘 없는 학생, 지난 모둠). 학생들이 함께 보는 화면이라 성적이나 관계는 보이지 않는다. */
(function(root){
'use strict';
const T=root.ClassToolsCore,h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today=()=>new Date().toLocaleDateString('sv-SE'),KEY=()=>'tesk-tools-'+TESK_ROOM,all=()=>students.map(s=>Number(s.num)).sort((a,b)=>a-b),nameOf=n=>students.find(s=>Number(s.num)===Number(n))?.name||n+'번';
const rnd=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296,calm=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
const TABS=[['pick','발표 뽑기'],['time','타이머'],['group','모둠 나누기']],MIN=[1,3,5,10,15,20];
let V=null,box=null,back=null,tab='pick',rolling=0,sel=0,audio=null,tick=0;
const clockState={total:300000,left:300000,end:0,rang:false};
function read(){let v={};try{v=JSON.parse(localStorage.getItem(KEY())||'{}')||{};}catch(e){}V={done:[],out:[],outAt:'',picked:[],count:1,again:false,mode:'count',value:6,groups:[],sound:true,...v};const a=new Set(all());V.done=V.done.filter(n=>a.has(n));V.picked=V.picked.filter(n=>a.has(n));V.groups=V.groups.map(g=>g.filter(n=>a.has(n))).filter(g=>g.length);if(V.outAt!==today()){V.out=[];V.outAt=today();}V.out=V.out.filter(n=>a.has(n));}
const keep=()=>{try{localStorage.setItem(KEY(),JSON.stringify(V));}catch(e){console.warn('이 컴퓨터에 기억하지 못했어요',e);}};
const here=()=>all().filter(n=>!V.out.includes(n));

/* ── 화면 ── */
const outHtml=()=>`<details class="ct-out" ${V.showOut?'open':''}><summary>오늘 없는 학생${V.out.length?` ${V.out.length}명`:''}</summary><div>${all().map(n=>`<button type="button" data-ct-out="${n}" aria-pressed="${V.out.includes(n)}">${h(nameOf(n))}</button>`).join('')}</div></details>`;
const step=(k,v,l)=>`<span class="ct-step"><span>${l}</span><button type="button" data-ct-step="${k}|-1" aria-label="${l} 줄이기">−</button><b>${v}</b><button type="button" data-ct-step="${k}|1" aria-label="${l} 늘리기">+</button></span>`;
function pickHtml(){
 const left=here().filter(n=>!V.done.includes(n)).length,p=V.picked;
 return `<div class="ct-stage n${Math.min(p.length||1,6)}" id="ct-names" aria-live="polite">${p.length?p.map(n=>`<b>${h(nameOf(n))}</b>`).join(''):'<p>누가 발표할까요?</p>'}</div>
 <div class="ct-main"><button type="button" class="ct-go" data-ct-pick ${here().length?'':'disabled'}>${p.length?'다시 뽑기':'뽑기'}</button></div>
 <div class="ct-set">${step('count',V.count+'명','한 번에')}<label><input type="checkbox" data-ct="again" ${V.again?'checked':''}> 뽑힌 학생도 다시 뽑기</label>${V.again?'':`<span>${left?`아직 안 뽑힌 학생 ${left}명`:'모두 한 번씩 뽑혔어요'}</span><button type="button" class="ct-link" data-ct-reset ${V.done.length?'':'disabled'}>처음부터</button>`}${p.length&&root.TeskQuick?'<button type="button" class="ct-link" data-ct-point>포인트 주기</button>':''}</div>${outHtml()}`;
}
const running=()=>clockState.end>0,left=()=>running()?clockState.end-Date.now():clockState.left;
function timeHtml(){
 return `<div class="ct-stage"><b class="ct-clock" id="ct-clock" role="timer">${T.clock(left())}</b></div><div class="ct-bar" aria-hidden="true"><i id="ct-bar"></i></div>
 <div class="ct-main"><button type="button" class="ct-go" data-ct-run>${running()?'멈추기':left()<=0?'다시 시작':clockState.left<clockState.total?'이어서':'시작'}</button><button type="button" class="ct-sub" data-ct-again>처음으로</button></div>
 <div class="ct-set">${MIN.map(m=>`<button type="button" class="ct-min" data-ct-min="${m}" aria-pressed="${clockState.total===m*60000}">${m}분</button>`).join('')}<button type="button" class="ct-min" data-ct-more="-60">−1분</button><button type="button" class="ct-min" data-ct-more="60">+1분</button><button type="button" class="ct-min" data-ct-more="10">+10초</button><label><input type="checkbox" data-ct="sound" ${V.sound?'checked':''}> 끝나면 소리</label></div>`;
}
function groupHtml(){
 const g=V.groups;
 return `${g.length?`<div class="ct-groups" style="--n:${Math.min(g.length,g.length>4?Math.ceil(g.length/2):g.length)}">${g.map((x,i)=>`<section><h3>${i+1}모둠</h3>${x.map(n=>`<button type="button" data-ct-swap="${n}" aria-pressed="${sel===n}">${h(nameOf(n))}</button>`).join('')}</section>`).join('')}</div><p class="ct-hint">${sel?h(nameOf(sel))+' 학생과 바꿀 학생을 누르세요.':'이름 두 개를 차례로 누르면 자리를 바꿔요.'}</p>`:'<div class="ct-stage"><p>모둠을 나눠 볼까요?</p></div>'}
 <div class="ct-main"><button type="button" class="ct-go" data-ct-group ${here().length>1?'':'disabled'}>${g.length?'다시 나누기':'나누기'}</button></div>
 <div class="ct-set"><span class="ct-seg"><button type="button" data-ct-mode="count" aria-pressed="${V.mode==='count'}">모둠 수로</button><button type="button" data-ct-mode="size" aria-pressed="${V.mode==='size'}">사람 수로</button></span>${step('value',V.mode==='size'?V.value+'명씩':V.value+'모둠',V.mode==='size'?'한 모둠에':'모두')}<span>${here().length}명 · ${T.sizes(here().length,V).reduce((m,s)=>(m.set(s,(m.get(s)||0)+1),m),new Map()).size?[...T.sizes(here().length,V).reduce((m,s)=>(m.set(s,(m.get(s)||0)+1),m),new Map())].map(([s,c])=>`${s}명 모둠 ${c}개`).join(', '):''}</span>${g.length?'<button type="button" class="ct-link" data-ct-copy>글로 복사</button>':''}</div>${outHtml()}`;
}
function draw(focus){
 if(!box)return;const act=focus||keepFocus();
 box.innerHTML=`<header><div class="ct-tabs" role="group" aria-label="수업 도구">${TABS.map(([k,l])=>`<button type="button" data-ct-tab="${k}" aria-pressed="${tab===k}">${l}</button>`).join('')}</div><button type="button" class="ct-link" data-ct-full>${document.fullscreenElement?'작은 화면':'전체 화면'}</button><button type="button" class="ct-x" data-ct-x aria-label="닫기">✕</button></header><main>${tab==='pick'?pickHtml():tab==='time'?timeHtml():groupHtml()}</main>`;
 paint();(act&&box.querySelector(act)||box).focus({preventScroll:true});
}
/* 다시 그려도 누르던 단추에 머문다 */
function keepFocus(){const a=document.activeElement;if(!box.contains(a))return '';const k=Object.keys(a.dataset||{})[0];if(!k)return '';const n=k.replace(/[A-Z]/g,c=>'-'+c.toLowerCase());return a.dataset[k]?`[data-${n}="${CSS.escape(a.dataset[k])}"]`:`[data-${n}]`;}
function open(t){
 if(t)tab=t;if(box)return draw();if(!students.length)return showToast('학생 목록을 먼저 넣어 주세요.');read();sel=0;back=document.activeElement;box=document.createElement('div');box.className='ct';box.tabIndex=-1;box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label','수업 도구');document.body.append(box);
 box.addEventListener('click',click);box.addEventListener('change',e=>{const k=e.target.dataset.ct;if(k){V[k]=e.target.checked;keep();draw();}});box.addEventListener('toggle',e=>{if(e.target.matches?.('.ct-out')){V.showOut=e.target.open;}},true);box.addEventListener('keydown',key);
 document.documentElement.style.overflow='hidden';draw(tab==='pick'?'[data-ct-pick]':tab==='time'?'[data-ct-run]':'[data-ct-group]');pill();
}
function close(){if(!box)return;clearInterval(rolling);rolling=0;if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{});box.remove();box=null;document.documentElement.style.overflow='';back?.isConnected&&back.focus?.();back=null;pill();}
function key(e){
 if(e.key==='Escape'){if(document.fullscreenElement)return;e.preventDefault();e.stopPropagation();return close();}
 if(e.key==='Tab'){const l=[...box.querySelectorAll('button:not(:disabled),input,summary')].filter(x=>x.offsetParent),a=l[0],z=l[l.length-1];if(e.shiftKey&&(document.activeElement===a||document.activeElement===box)){e.preventDefault();z.focus();}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus();}}
}
/* ── 뽑기 ── */
function roll(){
 if(rolling)return;const r=T.pick({all:all(),out:V.out,done:V.done,count:V.count,again:V.again},rnd);if(!r.picked.length)return showToast('뽑을 학생이 없어요.');
 const end=()=>{V.picked=r.picked;V.done=r.done;keep();draw('[data-ct-pick]');if(r.round)showToast('모두 한 번씩 뽑혀서 새로 시작했어요.');};if(calm())return end();
 const el=box.querySelector('#ct-names'),pool=here();el.className='ct-stage roll n'+Math.min(r.picked.length,6);el.removeAttribute('aria-live');box.querySelector('[data-ct-pick]').disabled=true;let n=0;
 rolling=setInterval(()=>{if(++n>14){clearInterval(rolling);rolling=0;return end();}el.innerHTML=T.shuffle(pool,rnd).slice(0,r.picked.length).map(x=>`<b>${h(nameOf(x))}</b>`).join('');},65);
}
/* ── 타이머 ── 끝나는 때를 기억해 두므로 다른 화면을 보거나 창이 가려져도 틀리지 않는다 */
function beep(){if(!V?.sound||!audio)return;[0,.45,.9].forEach(t=>{const o=audio.createOscillator(),g=audio.createGain(),at=audio.currentTime+t;o.frequency.value=880;o.connect(g);g.connect(audio.destination);g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(.35,at+.02);g.gain.exponentialRampToValueAtTime(.0001,at+.36);o.start(at);o.stop(at+.38);});}
function paint(){
 const ms=left(),c=box?.querySelector('#ct-clock');if(c){c.textContent=T.clock(ms);c.classList.toggle('soon',running()&&ms<=10000&&ms>0);c.classList.toggle('over',ms<=0);const b=box.querySelector('#ct-bar');if(b)b.style.width=Math.max(0,Math.min(100,ms/clockState.total*100))+'%';}
 const p=document.getElementById('ct-pill');if(p){p.firstElementChild.textContent=T.clock(ms);p.classList.toggle('over',ms<=0);}
}
function loop(){clearInterval(tick);tick=setInterval(()=>{if(!running()){clearInterval(tick);return;}if(left()<=0){clockState.end=0;clockState.left=0;clearInterval(tick);beep();if(box&&tab==='time')draw();else showToast('⏰ 시간이 다 됐어요.');}paint();},200);}
/* 수업 도구를 닫아도 타이머가 가고 있으면 구석에 작게 보인다 */
function pill(){const old=document.getElementById('ct-pill'),need=!box&&running();if(need&&!old){const b=document.createElement('button');b.type='button';b.id='ct-pill';b.className='ct-pill';b.innerHTML='<b></b><span>타이머</span>';b.onclick=()=>{if(!running())return b.remove();open('time');};document.body.append(b);paint();}else if(!need&&old)old.remove();}
const setLeft=ms=>{ms=Math.max(0,Math.min(ms,5400000));if(running())clockState.end=Date.now()+ms;else clockState.left=ms;if(ms>clockState.total)clockState.total=ms;};
/* ── 모둠 ── 자리 배치에서 「떨어뜨리기」로 정해 둔 짝은 다른 모둠에 둔다. 학생들이 보는 화면이라 그 까닭은 적지 않는다 */
const apart=()=>{const a=load('tesk-seats',{})?.apart;return Array.isArray(a)?a.filter(p=>Array.isArray(p)&&p.length===2).map(p=>p.map(Number)):[];};
const groupText=()=>V.groups.map((g,i)=>`${i+1}모둠: ${g.map(nameOf).join(', ')}`).join('\n');
function click(e){
 const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if('ctX' in d)return close();if(d.ctTab){if(rolling)return;tab=d.ctTab;sel=0;return draw();}
 if('ctFull' in d)return (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>showToast('이 브라우저에서는 전체 화면을 쓸 수 없어요.'));
 if('ctPick' in d)return roll();if('ctReset' in d){V.done=[];V.picked=[];keep();return draw('[data-ct-pick]');}
 if('ctPoint' in d){const l=[...V.picked];close();return root.TeskQuick.open({tab:'point',nums:l});}
 if(d.ctOut){const n=Number(d.ctOut);V.out=V.out.includes(n)?V.out.filter(x=>x!==n):[...V.out,n];V.outAt=today();V.showOut=true;keep();return draw();}
 if(d.ctStep){const [k,v]=d.ctStep.split('|'),max=k==='count'?6:k==='value'&&V.mode==='size'?12:15;V[k]=Math.max(k==='value'?2:1,Math.min(max,V[k]+Number(v)));keep();return draw();}
 if('ctRun' in d){try{audio=audio||new (root.AudioContext||root.webkitAudioContext)();audio.resume?.();}catch(err){}if(running()){clockState.left=left();clockState.end=0;}else{if(clockState.left<=0)clockState.left=clockState.total;clockState.end=Date.now()+clockState.left;loop();}return draw();}
 if('ctAgain' in d){clockState.end=0;clockState.left=clockState.total;return draw();}
 if(d.ctMin){clockState.end=0;clockState.total=clockState.left=Number(d.ctMin)*60000;return draw();}
 if(d.ctMore){const fresh=!running()&&clockState.left===clockState.total;setLeft(left()+Number(d.ctMore)*1000);if(fresh&&clockState.left>0)clockState.total=clockState.left;else if(fresh)clockState.left=clockState.total;return draw();}
 if('ctGroup' in d){V.groups=T.groups({all:all(),out:V.out,mode:V.mode,value:V.value,apart:apart(),last:V.groups},rnd);sel=0;keep();return draw();}
 if(d.ctMode){if(V.mode!==d.ctMode){V.mode=d.ctMode;V.value=V.mode==='size'?4:6;keep();}return draw();}
 if(d.ctSwap){const n=Number(d.ctSwap);if(!sel)sel=n;else{if(sel!==n){V.groups=T.swap(V.groups,sel,n);keep();}sel=0;}return draw();}
 if('ctCopy' in d)return navigator.clipboard.writeText(groupText()).then(()=>showToast('모둠을 복사했어요.')).catch(()=>showToast('클립보드 접근을 허용해 주세요.'));
}
document.addEventListener('fullscreenchange',()=>{if(box)draw();});
/* 친구 관계에서 짠 모둠을 받아 보여 준다. 까닭은 받지 않는다 */
function setGroups(l){read();V.groups=l;keep();if(box)close();open('group');}
root.TeskTools={open,close,setGroups};
})(window);
