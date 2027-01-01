/* 교육과정의 ⑨ 수업 제안: 진도표를 보고 프로젝트·압축·활동 수업을 먼저 제안하고, 유튜브에서 영상을 찾아 제미나이가 미리 본다.
   틀과 누르기는 tesk-curriculum.js, 진도표는 tesk-progress.js 가 맡는다. 계산과 물을 말 = lesson-core.js
   저장(users/{선생님}/work): les-<학년도>  i-<열쇠> {key, name, at, m:{ref, plans, on}} 가장 최근 16묶음만
   유튜브 열쇠는 이 기기에만(localStorage 'tesk-youtube-key') 둔다. 열쇠가 없으면 유튜브 검색 링크만 보여 준다. */
(function(root){
'use strict';
const L=root.LessonCore,C=root.CurriculumCore,P=root.ProgressCore,F=root.FlowCore,G=root.TeskProgress,A=()=>root.TeskWork.api,K=()=>root.TeskCurriculum.kit,h=v=>escHtml(String(v??''));
const ui={mode:'unit',s:'',sem:0,u:null,from:'',weeks:2,wish:'',busy:'',say:'',open:-1,undo:null},docOf=y=>'les-'+y,MAX=16,KEYNAME='tesk-youtube-key',CHECKS=3;
const ytKey=()=>{try{return (localStorage.getItem(KEYNAME)||'').trim();}catch(_e){return '';}},gemini=()=>{const c=_getApiCreds();return !!c.key&&c.provider.startsWith('gemini');};
const md=x=>x?+x.slice(5,7)+'.'+ +x.slice(8):'',today=()=>A().today(),draw=f=>K().render(f),now=()=>K().data(),err=e=>showToast(e?.message||'제미나이가 답하지 못했어요. 잠시 뒤에 다시 눌러 주세요.');
const hash=s=>{let n=5381;for(const c of s)n=((n*33)^c.codePointAt(0))>>>0;return n.toString(36);};

/* ── 자료 ── */
const rowsOf=(d,s,sem)=>{const v=G.of(d);return P.dates(v.at,d.sched,s,sem,v.lists[s]?.[sem-1]||[]);};
const has=d=>Object.entries(G.of(d).lists).filter(([,t])=>t[0].length||t[1].length).map(([s])=>s);
function setup(d){
 const list=has(d),x=d.sched.find(x=>x.d>=today());ui.sem=ui.sem||x?.sem||1;if(!list.includes(ui.s))ui.s=list.find(s=>G.of(d).lists[s][ui.sem-1].length)||list[0];
 if(!G.of(d).lists[ui.s]?.[ui.sem-1]?.length)ui.sem=G.of(d).lists[ui.s]?.[0].length?1:2;
 const us=L.units(rowsOf(d,ui.s,ui.sem));if(!us.some(g=>g.u===ui.u))ui.u=(us.find(g=>!g.to||g.to>=today())||us[0])?.u??'';
 if(!ui.from)ui.from=x?.d||d.sched[0]?.d||'';return us;
}
const spanEnd=()=>C.add(ui.from,ui.weeks*7-1),spanSem=d=>d.sched.find(x=>x.d>=ui.from)?.sem||2;
function scope(d){
 if(ui.mode==='unit')return {key:['u',ui.s,ui.sem,ui.u].join('|'),name:`${ui.s} ${ui.u||'단원 이름 없음'}`,ref:L.pickUnit({s:ui.s,sem:ui.sem,u:ui.u,rows:rowsOf(d,ui.s,ui.sem),today:today()})};
 const sem=spanSem(d),to=spanEnd();return {key:['m',ui.from,ui.weeks].join('|'),name:`${md(ui.from)}부터 ${ui.weeks}주 프로젝트`,ref:ui.from?L.pickSpan({by:Object.fromEntries(has(d).map(s=>[s,rowsOf(d,s,sem)])),sem,from:ui.from,to}):[]};
}
const all=(y=K().ui.year)=>A().rows(docOf(y)).filter(r=>r.k==='i').sort((a,b)=>String(b.at).localeCompare(a.at));
const load=(key,y)=>{const r=all(y).find(r=>r.key===key);if(!r)return null;try{return {...JSON.parse(r.m),name:r.name,key};}catch(_e){return null;}};
function store(key,name,v,y=K().ui.year){
 const id='i-'+hash(key),e={[id]:{k:'i',key,name,at:new Date().toISOString(),m:JSON.stringify(v)}};all(y).filter(r=>r.id!==id).slice(MAX-1).forEach(r=>{e[r.id]={del:true};});A().put(docOf(y),'les',e,y);
}
const change1=(key,i,work,y)=>{const o=load(key,y);if(!o?.plans[i])return false;work(o.plans[i],o);store(key,o.name,{ref:o.ref,plans:o.plans,on:o.on??null},y);return true;};

/* ── ⑨ 화면 ── */
function html(d){
 const {btn,options}=K();if(!has(d).length)return `<div class="ev-empty"><b>진도표를 먼저 넣어 주세요</b><p>진도표에 적힌 단원과 배울 내용을 보고 수업을 제안해요.</p>${btn('cu-tab','prog','진도표 넣기','btn btn-primary')}</div>`;
 const us=setup(d),sc=scope(d),o=load(sc.key),ready=G.ready(d),end=C.add(today(),27),near=ready?L.soon(has(d).filter(s=>s!==C.CH).map(s=>({s,rows:rowsOf(d,s,semNow(d))})),semNow(d),today(),end).slice(0,8):[],got=all().filter(r=>r.key!==sc.key),n=C.sum(sc.ref.map(x=>x.n));
 const unit=ui.mode==='unit',busy=ui.busy;
 return `<section class="cu-card"><h3>수업 제안</h3><p class="wk-dim">진도표를 보고 교과서와는 다르게 실제로 해 볼 만한 수업을 세 가지 제안해요. 마음에 드는 것은 진도표에 바로 넣을 수 있어요.</p>
  ${near.length?`<div class="cu-near"><b>곧 시작하는 단원</b>${near.map(g=>btn('cu-idnear',[g.s,g.sem,g.u].join('|'),`${h(g.s)} ${h(g.u)} <small>${md(g.from)}부터</small>`,'cu-b',`aria-pressed="${unit&&ui.s===g.s&&ui.sem===g.sem&&ui.u===g.u}"`)).join('')}</div>`:''}
  <div class="cu-row" role="group" aria-label="무엇으로">${btn('cu-idmode','unit','한 단원','cu-b',`aria-pressed="${unit}"`)}${btn('cu-idmode','span','여러 과목 프로젝트','cu-b',`aria-pressed="${!unit}"`)}</div>
  ${unit?`<div class="cu-row"><label>학기 <select data-cu-idsem>${options([[1,'1학기'],[2,'2학기']],ui.sem)}</select></label><label>과목 <select data-cu-ids>${options(has(d).map(s=>[s,s]),ui.s)}</select></label><label>단원 <select data-cu-idu>${options(us.map(g=>[g.u,(g.u||'단원 이름 없음')+(g.from?` (${md(g.from)} ~ ${md(g.to)})`:` (${g.n}시간)`)]),ui.u)}</select></label></div>`
   :ready?`<div class="cu-row"><label>시작하는 날 <input type="date" data-cu-idfrom value="${h(ui.from)}"></label><label>기간 <select data-cu-idweeks>${options([1,2,3,4].map(n=>[n,n+'주']),ui.weeks)}</select></label></div>`:`<p class="wk-dim">여러 과목 프로젝트는 날짜가 있어야 해요. ${btn('cu-tab',d.need.length?'days':'base',d.need.length?'한 해 일정으로':'기초시간표로','ev-link')}</p>`}
  <label class="cu-memo">바라는 점 <input data-cu-idwish value="${h(ui.wish)}" maxlength="200" placeholder="예: 태블릿이 있어요, 밖에서 하고 싶어요, 4시간 안에"></label>
  <div class="ev-actions">${btn('cu-idask','',busy==='ask'?'제안을 만드는 중이에요…':o?'다른 제안 받기':'수업 제안 받기','btn btn-primary',busy||!sc.ref.length?'disabled':'')}</div>
  <p class="wk-dim" role="status">${busy==='ask'?'조금 걸려요. 다른 화면을 보고 있어도 괜찮아요.':sc.ref.length?(unit?`${h(ui.u||ui.s)}의 ${sc.ref.length}차시, ${n}시간을 보고 만들어요.`:`이 기간의 ${new Set(sc.ref.map(x=>x.s)).size}과목 ${n}시간을 보고 만들어요.`):unit?'':ready?'이 기간에는 진도표에 적힌 수업이 없어요.':''}</p></section>
 ${o?o.plans.map((p,i)=>planHtml(d,o,p,i)).join(''):''}
 ${got.length?`<section class="cu-card"><h3>받아 둔 제안</h3><div class="cu-row">${got.map(r=>btn('cu-idgo',r.key,h(r.name),'cu-b')).join('')}</div></section>`:''}`;
}
const semNow=d=>d.sched.find(x=>x.d>=today())?.sem||1;
function planHtml(d,o,p,i){
 const {btn}=K(),f=L.facts(p,o.ref),on=o.on===i,open=ui.open===i,many=f.subs.length>1,hs=x=>many?Object.entries(x).map(([s,n])=>`${h(s)} ${n}`).join('<br>'):C.sum(Object.values(x)),say=(t,v)=>v?`<dt>${t}</dt><dd>${h(v)}</dd>`:'',diff=f.was-f.now;
 return `<section class="cu-card cu-plan"><h3><span class="cu-tag">${h(p.kind)}</span>${h(p.title)}</h3><p>${h(p.why)}</p>
  <p class="cu-ph"><b>${f.now}시간</b> ${diff>0?`원래 ${f.was}시간에서 ${diff}시간 줄어요`:diff<0?`<span class="cu-lo">원래 ${f.was}시간보다 ${-diff}시간 더 들어요</span>`:`원래 ${f.was}시간과 같아요`}${many?` <span>${f.subs.map(x=>`${h(x.s)} ${x.now}`).join(', ')}</span>`:''}${on?' <em>진도표에 넣었어요</em>':''}</p>
  ${f.miss.length?`<p class="cu-miss"><b>이 제안에 없는 차시</b> ${f.miss.map(x=>h(x.t)).join(' / ')} <span>진도표에 넣어도 이 차시는 그대로 남아요.</span></p>`:''}
  <div class="ev-actions">${btn('cu-idopen',i,open?'접기':'자세히 보기','btn btn-secondary',`aria-expanded="${open}"`)}${on?'':btn('cu-idput',i,'진도표에 넣기','btn btn-primary')}${ui.undo?.key===o.key&&ui.undo.i===i&&ui.undo.y===d.y?btn('cu-idundo','','되돌리기'):''}${btn('cu-idhwp',i,'한글 파일로 받기')}</div>
  ${open?`<div class="cu-scroll"><table class="cu-t cu-steps"><thead><tr><th>시간</th><th>무엇을</th><th>어떻게</th></tr></thead><tbody>${p.steps.map(s=>`<tr><td>${hs(s.h)}</td><th>${h(s.name)}</th><td>${h(s.how)}</td></tr>`).join('')}</tbody></table></div>
  <dl class="cu-dl">${say('꼭 짚을 것',p.keep)}${say('준비물',p.ready)}${say('평가',p.check)}${say('살필 점',p.tip)}</dl>${vidHtml(p,i)}`:''}</section>`;
}
function vidHtml(p,i){
 const {btn}=K(),key=ytKey(),b=ui.busy.startsWith('vid')?ui.busy:'',mine=b==='vid'+i,links=p.find.map(q=>`<a class="ev-link" href="${h(L.findUrl(q))}" target="_blank" rel="noopener noreferrer">「${h(q)}」 유튜브에서 찾기</a>`).join(''),fit=v=>v.fit===2?'<span class="cu-tag">바로 쓸 수 있어요</span>':v.fit===1?'<span class="cu-tag mid">일부만 쓸 만해요</span>':'<span class="cu-tag none">제목만 보고 골랐어요</span>',shown=(p.vids||[]).filter(v=>v.fit!==0);
 return `<div class="cu-vids"><h4>함께 볼 영상</h4>${shown.length?`<ul>${shown.map(v=>`<li><a href="${h(L.watchUrl(v.id)+(v.a?'&t='+v.a+'s':''))}" target="_blank" rel="noopener noreferrer">${h(v.title)}</a><small>${h(v.ch)}, ${L.clock(v.sec)}</small>${fit(v)}${v.sum?`<p>${h(v.sum)}${v.use?' '+h(v.use):''}</p>`:''}${v.a!=null?`<p><b>볼 부분</b> ${L.clock(v.a)} ~ ${L.clock(v.b)}</p>`:''}${v.care?`<p class="care"><b>미리 알 것</b> ${h(v.care)}</p>`:''}</li>`).join('')}</ul>`:p.vids?'<p class="wk-dim">이 수업에 맞는 영상을 찾지 못했어요. 아래 검색으로 직접 찾아보세요.</p>':''}
 ${key?`<div class="ev-actions">${btn('cu-idvid',i,mine?h(ui.say||'찾는 중이에요…'):p.vids?'영상 다시 찾기':'유튜브에서 영상 찾기','btn btn-secondary',ui.busy?'disabled':'')}</div>`:`<p class="wk-dim">설정에 유튜브 열쇠를 넣으면 여기서 영상을 골라 드리고, 제미나이가 내용을 미리 봐 드려요. ${btn('cu-idset','','설정 열기','ev-link')}</p>`}
 ${links?`<p class="cu-links">${links}</p>`:''}<p class="wk-dim">아이들에게 보여 주기 전에 선생님이 한 번 봐 주세요.</p></div>`;
}

/* ── 제안 받기 ── */
function later(){if(!document.getElementById('page-curriculum')?.classList.contains('active'))return;const el=document.activeElement;if(el&&/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)&&K().host()?.contains(el)||K().ui.day)return setTimeout(later,600);draw();}
async function ask(){
 if(ui.busy)return;const d=now(),sc=scope(d);if(!sc.ref.length)return;const old=load(sc.key),y=d.y,mk=aiMasker(null),m=mk.mask,days=sc.ref.map(x=>x.d).filter(Boolean).sort(),a=days[0],b=days[days.length-1],hit=e=>a&&e.date<=b&&(e.to||e.date)>=a;
 const events=[...new Set([...d.sch.items.filter(hit).map(e=>e.what),...d.evs.filter(hit).map(e=>e.name)])].map(t=>m(t)),ref=sc.ref.map(x=>({...x,u:m(x.u),t:m(x.t)}));ui.busy='ask';draw();
 try{
  const raw=await callTeachAIJson(L.prompt({grade:d.grade,ref,wish:m(ui.wish),events,many:new Set(ref.map(x=>x.s)).size>1,had:(old?.plans||[]).map(p=>m(p.title))}),{maxTokens:14000,temperature:0.7,privacy:mk,json:true},L.SHAPE),plans=mk.unmaskDeep(L.read(raw,sc.ref));
  if(!plans.length)throw new Error('제안을 읽지 못했어요. 다시 눌러 주세요.');store(sc.key,sc.name,{ref:sc.ref,plans,on:null},y);ui.open=-1;ui.undo=null;showToast(`「${sc.name}」 수업을 ${plans.length}가지 제안했어요.`);
 }catch(e){console.warn('수업 제안을 받지 못했어요',e);err(e);}
 finally{ui.busy='';later();}
}

/* ── 영상 ── 검색 → 길이와 공개 여부로 거르기 → 제목으로 고르기 → 제미나이가 보고 확인 */
async function yt(url){
 let r,j=null;try{r=await fetch(url,{headers:{'x-goog-api-key':ytKey()}});}catch(_e){throw new Error('인터넷이 끊겨 유튜브를 찾지 못했어요.');}
 try{j=await r.json();}catch(_e){}if(!r.ok)throw new Error(L.ytError(r.status,j));return j;
}
async function findVideos(i){
 if(ui.busy)return;const d=now(),sc=scope(d),o=load(sc.key),p=o?.plans[i];if(!p?.find.length)return showToast('영상 찾을 말이 없어요. 제안을 다시 받아 주세요.');const y=d.y,g=d.grade,ai=gemini(),mk=aiMasker(null),m=mk.mask,step=t=>{ui.say=t;const b=K().host()?.querySelector(`[data-cu-idvid="${i}"]`);if(b)b.textContent=t;};
 const safe={...p,title:m(p.title),steps:p.steps.map(s=>({...s,name:m(s.name),how:m(s.how)}))},put=vids=>change1(sc.key,i,q=>{if(q.title===p.title)q.vids=vids.map(({about,...v})=>v);},y);ui.busy='vid'+i;ui.say='찾는 중이에요…';draw();
 try{
  const ids=[];for(const q of p.find.slice(0,2))ids.push(...L.idsOf(await yt(L.searchUrl(q))));
  const list=ids.length?L.videos(ids.slice(0,24),await yt(L.detailUrl([...new Set(ids)].slice(0,24)))):[];let pick=list.slice(0,4);
  if(list.length&&ai){step('알맞은 것을 고르는 중이에요…');try{pick=L.readPick(await callTeachAIJson(L.pickPrompt(safe,list,g),{maxTokens:1500,temperature:0.1,privacy:mk,json:true},'[1,2]'),list);}catch(e){console.warn('영상을 고르지 못했어요',e);}}
  put(pick);
  if(ai)for(let k=0;k<Math.min(CHECKS,pick.length);k++){
   step(`영상을 미리 보는 중이에요 (${k+1}/${Math.min(CHECKS,pick.length)})`);
   try{const c=L.readCheck(await callTeachAIJson(L.checkPrompt(safe,pick[k],g),{maxTokens:2500,temperature:0.1,privacy:mk,json:true,retries:1,videos:[L.watchUrl(pick[k].id)]},'{"fit":1,"sum":"","use":"","from":"0:00","to":"0:00","care":""}'),pick[k]);if(c)pick[k]={...pick[k],...c};}
   catch(e){console.warn('영상을 미리 보지 못했어요',e);if(/무료 횟수를 모두/.test(e?.message))break;}
   put(pick);
  }
  const good=pick.filter(v=>v.fit!==0).sort((a,b)=>(b.fit||0)-(a.fit||0));put(good);showToast(good.length?`영상 ${good.length}개를 찾았어요.`:'이 수업에 맞는 영상을 찾지 못했어요.');
 }catch(e){console.warn('영상을 찾지 못했어요',e);err(e);}
 finally{ui.busy='';ui.say='';later();}
}

/* ── 누르기 ── */
const pickUnit=(s,sem,u)=>{ui.mode='unit';ui.s=s;ui.sem=+sem;ui.u=u;ui.open=-1;};
const packs=lists=>Object.fromEntries(Object.entries(lists).flatMap(([s,two])=>two.map((l,i)=>[G.pid(s,i+1),l.length?{k:'p',s,sem:i+1,m:G.pack(l)}:{del:true}])));
const CLICK={
 cuIdask:ask,cuIdvid:v=>findVideos(+v),cuIdset:()=>openSettings(),
 cuIdmode:v=>{ui.mode=v;ui.open=-1;draw('[data-cu-idmode="'+v+'"]');},
 cuIdnear:v=>{const [s,sem,...u]=v.split('|');pickUnit(s,sem,u.join('|'));draw('[data-cu-idask]');},
 cuIdgo:v=>{const [k,a,b,...c]=v.split('|');if(k==='u')pickUnit(a,b,c.join('|'));else{ui.mode='span';ui.from=a;ui.weeks=+b;ui.open=-1;}draw();K().host().querySelector('.cu-plan')?.scrollIntoView({block:'nearest'});},
 cuIdhere:()=>{pickUnit(G.ui.s,G.ui.sem,null);K().ui.tab='idea';draw('[data-cu-idu]');},
 cuIdopen:v=>{ui.open=ui.open===+v?-1:+v;draw('[data-cu-idopen="'+v+'"]');},
 cuIdput:v=>{
  const i=+v,d=now(),sc=scope(d),o=load(sc.key);if(!o)return;const was=G.of(d).lists,r=L.apply(was,o.ref,o.plans[i]);if(!r)return showToast('그사이 진도표가 바뀌었어요. 제안을 다시 받아 주세요.');
  const f=L.facts(o.plans[i],o.ref);ui.undo={y:d.y,key:sc.key,i,on:o.on??null,e:packs(Object.fromEntries(Object.keys(r.lists).map(s=>[s,was[s]])))};G.put(packs(r.lists));change1(sc.key,i,(_p,o)=>{o.on=i;});draw('[data-cu-idundo]');
  showToast(`진도표에 넣었어요.${f.was>f.now?` 줄어든 ${f.was-f.now}시간만큼 뒤 수업이 당겨졌어요.`:f.now>f.was?` ${f.now-f.was}시간 더 들어 뒤 수업이 밀렸어요.`:''}`);
 },
 cuIdundo:()=>{const u=ui.undo;ui.undo=null;if(!u)return;G.put(u.e);change1(u.key,u.i,(_p,o)=>{o.on=u.on;},u.y);draw('[data-cu-idput="'+u.i+'"]');showToast('진도표를 넣기 전으로 되돌렸어요.');},
 cuIdhwp:async v=>{
  const d=now(),sc=scope(d),o=load(sc.key),p=o?.plans[+v];if(!p)return;
  try{await root.TeskForm.ensureZip();const b=await root.HwpxTable.build(L.doc(p,o.ref,{grade:d.grade,place:o.name}),{base:TESK_BASE_HWPX_B64,Zip:root.JSZip}),u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=`수업 제안 ${p.title.replace(/[\\/:*?"<>|]/g,' ').trim()}.hwpx`;a.click();setTimeout(()=>URL.revokeObjectURL(u),2000);showToast('한글 파일로 받았어요.');}
  catch(e){console.warn('한글 파일을 만들지 못했어요',e);showToast('한글 파일을 만들지 못했어요. 다시 눌러 주세요.');}
 }
};
function change(x){
 const d=x.dataset,v=x.value;
 if('cuIds' in d){pickUnit(v,ui.sem,null);draw('[data-cu-ids]');}
 else if('cuIdsem' in d){const l=G.of(now()).lists[ui.s]?.[+v-1]||[];if(!l.length){draw('[data-cu-idsem]');showToast(`${ui.s} ${v}학기 진도표가 아직 없어요.`);}else{pickUnit(ui.s,v,null);draw('[data-cu-idsem]');}}
 else if('cuIdu' in d){pickUnit(ui.s,ui.sem,v);draw('[data-cu-idu]');}
 else if('cuIdfrom' in d){if(v)ui.from=v;ui.open=-1;draw('[data-cu-idfrom]');}
 else if('cuIdweeks' in d){ui.weeks=+v;ui.open=-1;draw('[data-cu-idweeks]');}
 else if('cuIdwish' in d)ui.wish=v.trim();
 else return false;return true;
}
Object.assign(G.TABS,{idea:html});Object.assign(G.CLICK,CLICK);
root.TeskLesson={ui,change,scope,load,reset(){Object.assign(ui,{s:'',sem:0,u:null,from:'',open:-1,undo:null});}};
})(window);
