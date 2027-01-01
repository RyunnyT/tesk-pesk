/* 교육과정의 ⑦ 범교과, 그리고 ⑥ 진도표의 비고 칸.
   틀과 누르기는 tesk-curriculum.js, 진도표는 tesk-progress.js 가 맡고 여기는 범교과만 맡는다. 계산 = cross-core.js
   저장(users/{선생님}/work, prog-<학년도>)
     x-<주제>  {on, n, name, w}  켬·끔, 목표 시간(직접 만든 주제는 이름과 찾을 말도)     x-auto  한 번이라도 넣었다는 표시. 새 진도표를 넣으면 저절로 다시 맞춘다
   어느 차시에 넣었는지는 진도표의 차시에 함께 적힌다(tesk-progress.js 의 pack). */
(function(root){
'use strict';
const X=root.CrossCore,C=root.CurriculumCore,P=root.ProgressCore,G=root.TeskProgress,K=()=>root.TeskCurriculum.kit,h=v=>escHtml(String(v??''));
const ui={open:'',note:-1,undo:null,busy:false,own:false},memo=new WeakMap();
/* 화면 하나를 그리는 동안 함께 쓰는 것 */
function of(d){
 if(memo.has(d))return memo.get(d);const v=G.of(d),T=X.topics(d.grade,v.cross),evs=[];
 // 수업에 넣은 행사(생존수영, 학교폭력 예방교육 …)도 이름을 보고 센다
 d.evs.forEach(e=>{const o={};d.sched.forEach(x=>x.cells.forEach(c=>{if(c.ev===e.id&&c.from==='ev')(o[x.sem]=o[x.sem]||{name:e.name,sem:x.sem,n:0,date:x.d}).n++;}));evs.push(...Object.values(o));});
 const r={T,evs,have:X.count(v.lists,T,evs)};memo.set(d,r);return r;
}
const put=e=>G.put(e),saveLists=(d,lists)=>{const old=G.of(d).lists,e={};Object.entries(lists).forEach(([s,two])=>two.forEach((l,i)=>{const m=G.pack(l);if(l.length&&m!==G.pack(old[s]?.[i]||[]))e[G.pid(s,i+1)]={k:'p',s,sem:i+1,m};}));if(Object.keys(e).length)put(e);return Object.keys(e).length;};
const keep=d=>{const e={};Object.entries(G.of(d).lists).forEach(([s,two])=>two.forEach((l,i)=>{if(l.length)e[G.pid(s,i+1)]={k:'p',s,sem:i+1,m:G.pack(l)};}));ui.undo={y:d.y,e};};
const md=x=>+x.slice(5,7)+'.'+ +x.slice(8),draw=f=>K().render(f),now=()=>K().data();

/* ── ⑦ 범교과 ── */
function html(d){
 const {btn}=K(),{T,have}=of(d),v=G.of(d),on=T.filter(t=>t.on),goal=on.filter(t=>t.n),full=goal.filter(t=>!have[t.id].lack),lack=goal.filter(t=>have[t.id].lack),safe=on.filter(t=>t.g1===X.SAFE),none=!Object.values(v.lists).some(l=>l[0].length||l[1].length);
 const room=roomOf(d),spare=C.sum(room),canFill=lack.some(t=>t.ex?.length);
 const when=new Map();if(ui.open)Object.entries(v.lists).forEach(([s,two])=>two.forEach((l,i)=>P.dates(v.at,d.sched,s,i+1,l).forEach((x,idx)=>when.set(s+(i+1)+'|'+idx,x.days[0]||''))));
 const row=t=>{const r=have[t.id],st=!t.on?['','']:r.lack?['lo',r.lack+'시간 모자람']:r.few.some(Boolean)?['hi',`${r.few.map((n,i)=>n?(i+1)+'학기 '+n+'번 더':'').filter(Boolean).join(', ')}`]:r.all?['ok','됐어요']:['',t.n?'':'시간을 정해 주세요'];
  return `<tr class="${t.on?'':'off'}"><th><label class="cu-on"><input type="checkbox" data-cu-xon="${t.id}" ${t.on?'checked':''}><span>${h(t.name)}</span></label><small>${h(t.say)}</small></th><td><input type="number" inputmode="numeric" min="0" max="99" data-cu-xn="${t.id}" value="${t.n||''}" aria-label="${h(t.name)} 목표 시간"></td><td>${r.n[0]}</td><td>${r.n[1]}</td><td><b>${r.all}</b></td><td class="${st[0]}">${st[1]}</td><td class="act">${r.items.length?btn('cu-xopen',t.id,ui.open===t.id?'접기':'수업 보기','ev-link',`aria-expanded="${ui.open===t.id}"`):''}${t.own?btn('cu-xdel',t.id,'없애기','ev-link'):''}</td></tr>
  ${ui.open===t.id?`<tr class="cu-xitems"><td colspan="7"><ul class="cu-list">${r.items.map(i=>`<li><span><b>${i.ev?'행사':h(i.s)}</b> ${i.ev?h(md(i.date)):h(when.get(i.s+i.sem+'|'+i.idx)?md(when.get(i.s+i.sem+'|'+i.idx)):i.sem+'학기')} ${h(i.l.t)}${i.l.n>1?` (${i.l.n}시간)`:''}${i.sub?` <small>${h(i.sub)}</small>`:''}</span>${i.ev?'':btn('cu-xoff',[t.id,i.s,i.sem,i.idx].join('|'),'빼기','ev-link')}</li>`).join('')}</ul></td></tr>`:''}`;};
 const groups=[...new Set(T.map(t=>t.g1))];
 return `<section class="cu-card"><h3>범교과 학습 <small>${goal.length}개 가운데 ${full.length}개 채움</small></h3><p class="wk-dim">주제와 시간을 정하고 버튼을 누르면 내용이 비슷한 수업을 찾아 넣고, 진도표 비고에 【생활안전-시설 안전】처럼 적어 드려요. 파일에 적혀 있던 것과 직접 넣은 것은 그대로 두어요.</p>
  ${none?`<p class="wk-dim">먼저 진도표가 있어야 해요. ${btn('cu-tab','prog','진도표 넣기','ev-link')}</p>`:`<div class="ev-actions">${btn('cu-xput','','비슷한 수업에 넣기','btn btn-primary')}${lack.length?btn('cu-xask','',ui.busy?'찾는 중이에요…':'제미나이로 더 찾기','btn btn-secondary',ui.busy?'disabled':''):''}${canFill&&spare?btn('cu-xfill','','남는 창체 시간에 새로 넣기'):''}${ui.undo?.y===d.y?btn('cu-xundo','','되돌리기'):''}${btn('cu-pghwp','cross','편성표 한글 파일로 받기')}</div>
  ${lack.length?`<p class="wk-dim">아직 모자란 주제가 ${lack.length}개 있어요. 아래 표에서 빨간 글씨를 봐 주세요.</p>${canFill&&!spare?'<p class="wk-dim">창체에 빈 시간이 없어요. 모자란 것은 진도표 비고에서 직접 넣을 수 있어요.</p>':''}`:goal.length?'<p class="cu-ok">켠 주제를 모두 채웠어요.</p>':''}`}</section>
 ${groups.map(g=>{const l=T.filter(t=>t.g1===g),sum=g===X.SAFE?` <small>${C.sum(safe.map(t=>have[t.id].all))}시간 / ${C.sum(safe.map(t=>t.n))}시간</small>`:'';return {g,l,sum};}).reduce((o,x)=>{if(x.g===X.SAFE)o.unshift([x]);else (o.find(y=>y[0].g!==X.SAFE)||(o.push([]),o[o.length-1])).push(x);return o;},[]).map(part=>`<section class="cu-card"><h3>${part[0].g===X.SAFE?h(X.SAFE)+part[0].sum:'그 밖의 주제'}</h3><div class="cu-scroll"><table class="cu-t cu-x"><thead><tr><th>주제</th><th>목표</th><th>1학기</th><th>2학기</th><th>합계</th><th>살펴볼 것</th><th></th></tr></thead><tbody>${part.flatMap(x=>x.l).map(row).join('')}</tbody></table></div></section>`).join('')}
 <section class="cu-card"><h3>우리 학교 주제</h3><p class="wk-dim">생태 교육이나 한자 교육처럼 학교에서 따로 정한 주제를 더할 수 있어요.</p>${ui.own?`<form class="cu-ev" data-cu-form="xown"><div class="cu-row"><label>이름<input name="name" maxlength="30" required placeholder="예: 생태모니터링"></label><label>한 해 시간<input type="number" name="n" min="0" max="99" inputmode="numeric" placeholder="10"></label><label>찾을 말(쉼표로 나누기)<input name="w" maxlength="120" placeholder="예: 생태, 숲, 갯벌"></label></div><div class="cu-row"><button class="btn btn-primary">더하기</button>${btn('cu-xown','','그만두기')}</div></form>`:`<div class="ev-actions">${btn('cu-xown','','주제 더하기')}</div>`}
 <p class="wk-dim">기준 시간은 교육부 안내와 2026학년도 경기도교육청 자료에서 가져왔어요. 해마다, 교육청마다 달라지니 우리 학교 공문에 맞춰 목표를 고쳐 주세요.</p></section>`;
}
/* 창체 칸 가운데 진도가 없는 시간. 지금 학년도면 이미 지난 차시 뒤에만 넣는다 */
const roomOf=d=>[0,1].map(i=>{const s=G.of(d).stat[C.CH]?.[i];return s&&G.ready(d)?Math.max(0,s.slots-s.hours):0;});
const pastOf=d=>{const v=G.of(d),t=root.TeskWork.api.today();return [1,2].map(sem=>P.dates(v.at,d.sched,C.CH,sem,v.lists[C.CH]?.[sem-1]||[]).reduce((n,x,i)=>x.days[0]&&x.days[0]<t?i+1:n,0));};

/* ── ⑥ 진도표의 비고 ── */
const noteText=(d,l)=>X.noteText(l,of(d).T);
const noteCell=(d,x,i)=>{const {btn}=K(),t=X.tags(x).map(v=>`<span class="cu-tag">${h(X.label(v,of(d).T))}</span>`).join('');return `${t}${x.b?`<small>${h(x.b)}</small>`:''}${btn('cu-xnote',i,ui.note===i?'접기':t||x.b?'고치기':'적기','ev-link',`aria-label="${i+1}번째 비고 고치기" aria-expanded="${ui.note===i}"`)}`;};
function noteRow(d,x,i){
 if(ui.note!==i)return '';const {btn}=K(),T=of(d).T,mine=X.tags(x);
 return `<tr class="cu-xrow"><td colspan="7"><div class="cu-row">${mine.map(v=>`<span class="cu-tag">${h(X.label(v,T))} ${btn('cu-xtagoff',i+'|'+v.k,'×','',`aria-label="${h(X.label(v,T))} 빼기"`)}</span>`).join('')}<select data-cu-xadd="${i}" aria-label="범교과 더하기"><option value="">범교과 더하기</option>${T.filter(t=>t.on&&!mine.some(v=>v.k===t.id)).map(t=>t.sub?`<optgroup label="${h(t.name)}">${t.sub.map(s=>`<option value="${t.id}|${h(s[0])}">${h(s[0])}</option>`).join('')}</optgroup>`:`<option value="${t.id}|">${h(t.name)}</option>`).join('')}</select><label class="cu-xb">그 밖의 비고 <input data-cu-xb="${i}" value="${h(x.b||'')}" maxlength="120" placeholder="예: 평가, 준비물"></label></div></td></tr>`;
}
const readNotes=list=>{const own=of(now()).T;return list.map(l=>{if(!l.b)return l;const {b,...r}=l,n=X.parseNote(b,own);return {...r,...(n.x.length?{x:n.x}:{}),...(n.b?{b:n.b}:{})};});};

/* ── 편성표 ── */
function doc(d){
 const {T,have}=of(d),on=T.filter(t=>t.on&&(t.n||have[t.id].all)),where=r=>{const by=new Map();r.items.forEach(i=>{const k=i.ev?'행사':i.s;by.set(k,(by.get(k)||0)+i.l.n);});return [...by].map(([s,n])=>s+' '+n).join(', ');},rows=[];
 [...new Set(on.map(t=>t.g1))].forEach(g=>{const l=on.filter(t=>t.g1===g);l.forEach((t,i)=>{const r=have[t.id];rows.push([...(i?[]:[{t:g,rs:l.length+(g===X.SAFE?1:0),bold:true}]),{t:t.name,align:'left'},t.n?String(t.n):'',String(r.n[0]),String(r.n[1]),{t:String(r.all),bold:true},{t:where(r),align:'left',size:8}]);});
  if(g===X.SAFE)rows.push([{t:'안전교육 합계',bold:true,fill:'gray'},...[C.sum(l.map(t=>t.n)),C.sum(l.map(t=>have[t.id].n[0])),C.sum(l.map(t=>have[t.id].n[1])),C.sum(l.map(t=>have[t.id].all))].map(n=>({t:String(n),bold:true,fill:'gray'})),{t:'',fill:'gray'}]);});
 return {name:'범교과 편성표',doc:{title:`${d.y}학년도 ${d.grade}학년 범교과 학습 편성표`,blocks:[{cols:[20,36,9,9,9,9,34],head:1,rows:[['영역','주제','목표','1학기','2학기','합계','어느 수업에서(시간)'],...rows]}]}};
}

/* ── 누르기 ── */
const tagEdit=(s,sem,idx,work)=>{const d=now(),two=G.of(d).lists[s];if(!two)return;const l=two[sem-1].map(x=>({...x}));if(!l[idx])return;work(l[idx]);put({[G.pid(s,sem)]:{k:'p',s,sem,m:G.pack(l)}});};
const off=k=>l=>{l.x=(l.x||[]).map(v=>v.k===k?{...v,a:2}:v);};   // 뺀 것은 2 로 남겨, 다시 맞출 때 또 들어가지 않게 한다
const setting=(id,v)=>{const {u,id:_id,...r}=G.of(now()).cross.find(r=>r.id===id)||{};put({['x-'+id]:{...r,k:'x',...v}});};
function place(d){const r=X.place(G.of(d).lists,of(d).T,of(d).evs);saveLists(d,r.lists);return r.put;}
/* 새 진도표를 넣은 뒤. 한 번도 넣은 적이 없으면 아무것도 하지 않는다 */
function auto(){const d=now();if(!G.of(d).cross.some(r=>r.id==='auto'))return false;place(d);return true;}
const lackSay=()=>{const {T,have}=of(now()),n=T.filter(t=>have[t.id].lack).length;return n?` 아직 ${n}개 주제가 모자라요.`:' 모든 주제를 채웠어요.';};
const CLICK={
 cuXopen:v=>{ui.open=ui.open===v?'':v;draw('[data-cu-xopen="'+v+'"]');},
 cuXput:()=>{const d=now();keep(d);const n=place(d);put({'x-auto':{k:'x'}});draw('[data-cu-xput]');showToast(n?`비슷한 수업 ${n}곳에 넣었어요.${lackSay()}`:'더 넣을 비슷한 수업을 찾지 못했어요.');},
 cuXfill:()=>{const d=now(),v=G.of(d),o=of(d),r=X.fill(v.lists[C.CH]||[[],[]],o.T,o.have,{room:roomOf(d),after:pastOf(d)});if(!r.put)return showToast('새로 넣을 차시가 없어요.');keep(d);saveLists(d,{[C.CH]:r.list});draw('[data-cu-xundo]');showToast(`창체에 ${r.put}차시를 새로 넣었어요. 진도표에서 내용을 고칠 수 있어요.${lackSay()}`);},
 cuXundo:()=>{const u=ui.undo;ui.undo=null;if(u){const has=new Set(Object.keys(u.e)),e={...u.e};Object.entries(G.of(now()).lists).forEach(([s,two])=>two.forEach((l,i)=>{const k=G.pid(s,i+1);if(l.length&&!has.has(k))e[k]={del:true};}));put(e);}draw('[data-cu-xput]');showToast('넣기 전으로 되돌렸어요.');},
 cuXoff:v=>{const [k,s,sem,idx]=v.split('|');tagEdit(s,+sem,+idx,off(k));draw('[data-cu-xopen="'+k+'"]');showToast('뺐어요. 다시 맞춰도 이 수업에는 넣지 않아요.');},
 cuXown:()=>{ui.own=!ui.own;draw(ui.own?'[data-cu-form=xown] input':'[data-cu-xown]');},
 cuXdel:v=>{const t=of(now()).T.find(t=>t.id===v);if(!t||!confirm('「'+t.name+'」 주제를 없앨까요? 진도표 비고에서도 빠져요.'))return;const d=now();keep(d);const all=Object.fromEntries(Object.entries(G.of(d).lists).map(([s,two])=>[s,two.map(l=>l.map(x=>x.x?{...x,x:x.x.filter(y=>y.k!==v)}:x))]));saveLists(d,all);put({['x-'+v]:{del:true}});ui.undo=null;draw('[data-cu-xown]');showToast('없앴어요.');},
 cuXnote:v=>{ui.note=ui.note===+v?-1:+v;draw(ui.note<0?'[data-cu-xnote="'+v+'"]':'[data-cu-xadd="'+v+'"]');},
 cuXtagoff:v=>{const [i,k]=v.split('|');G.edit(l=>off(k)(l[+i]));draw('[data-cu-xadd="'+i+'"]');},
 cuXask:async()=>{
  if(ui.busy)return;const d=now(),o=of(d),{ref,prompt}=X.askPrompt(G.of(d).lists,o.T,o.have,d.grade);if(!ref.length)return;ui.busy=true;draw();let msg='';
  try{
   const raw=await callTeachAIJson(prompt,{maxTokens:12000,temperature:0.1},'차시 번호와 주제로 된 JSON 배열'),e=now();
   if(e.y!==d.y)return;const f=X.fromAsk(raw,ref,o.T,o.have),lists=Object.fromEntries(Object.entries(G.of(e).lists).map(([s,two])=>[s,two.map(l=>l.map(x=>({...x})))]));let n=0;
   // 기다리는 사이에 진도표가 바뀌었을 수 있어 같은 차시인지 보고 넣는다
   f.forEach(({x,k,s})=>{const l=lists[x.s]?.[x.sem-1]?.[x.idx];if(l&&l.t===x.l.t&&!(l.x||[]).some(v=>v.k===k)){l.x=[...(l.x||[]),{k,s,a:0}];n++;}});
   if(n){keep(e);saveLists(e,lists);}msg=n?`제미나이가 ${n}곳을 더 찾았어요. 「수업 보기」에서 확인해 주세요.${lackSay()}`:'제미나이도 어울리는 수업을 더 찾지 못했어요.';
  }catch(err){console.warn('범교과를 찾지 못했어요',err);msg=err?.message||'제미나이가 답하지 못했어요. 잠시 뒤에 다시 눌러 주세요.';}
  finally{ui.busy=false;if(document.getElementById('page-curriculum')?.classList.contains('active')&&!/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName||''))draw();if(msg)showToast(msg);}
 }
};
const FORM={xown:f=>{const name=f.name.replace(/\s+/g,' ').trim();if(!name)return showToast('이름을 적어 주세요.');if(of(now()).T.some(t=>X.flat(t.name)===X.flat(name)))return showToast('같은 이름의 주제가 있어요.');put({['x-c'+Date.now().toString(36)]:{k:'x',name,n:Math.max(0,Math.min(99,Math.round(+f.n||0))),w:f.w.trim(),on:1}});ui.own=false;draw('[data-cu-xown]');showToast('「'+name+'」을 더했어요. 「비슷한 수업에 넣기」를 누르면 찾아 넣어요.');}};
function change(x){
 const d=x.dataset,v=x.value;
 if(d.cuXon){setting(d.cuXon,{on:x.checked?1:0});draw('[data-cu-xon="'+d.cuXon+'"]');}
 else if(d.cuXn){setting(d.cuXn,{n:Math.max(0,Math.min(99,Math.round(+v||0)))});draw('[data-cu-xn="'+d.cuXn+'"]');}
 else if(d.cuXadd){if(v){const [k,s]=v.split('|');G.edit(l=>{const o=l[+d.cuXadd];o.x=[...(o.x||[]).filter(t=>t.k!==k),{k,s,a:0}];});}draw('[data-cu-xadd="'+d.cuXadd+'"]');}
 else if(d.cuXb!=null){G.edit(l=>{const o=l[+d.cuXb],t=P.line(v);if(t)o.b=t;else delete o.b;});draw('[data-cu-xb="'+d.cuXb+'"]');}
 else return false;return true;
}
Object.assign(G.TABS,{cross:html});Object.assign(G.CLICK,CLICK);Object.assign(G.FORM,FORM);
root.TeskCross={core:X,ui,of,noteCell,noteRow,noteText,readNotes,auto,change,doc,reset(){Object.assign(ui,{open:'',note:-1,undo:null,own:false});}};
})(window);
