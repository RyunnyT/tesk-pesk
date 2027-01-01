/* 「학생 기록」 친구 관계: 반 지도와 살펴볼 아이를 첫 화면에, 이름을 누르면 아이 한 명, 모둠 추천, 내가 본 모습, 우리 반 분석.
   셈은 peer-map.js · peer-relations.js · peer-answers.js. 조사 회차를 만들고 바꾸는 일은 tesk_teacher_v2.html 이 한다. */
(function(root){
'use strict';
const M=root.PeerMap,S=root.PeerSurvey,h=S.escape,$=id=>document.getElementById(id);
const roster=()=>students.slice().sort((a,b)=>Number(a.num)-Number(b.num)),nameOf=n=>students.find(s=>Number(s.num)===Number(n))?.name||n+'번',today=()=>new Date().toLocaleDateString('sv-SE');
const V={kid:0,panel:'',one:true},TM={mode:'size',value:4,groups:[],sel:0};
const kidBtn=(n,cls='')=>`<button type="button" class="tf-kid ${cls}" data-tf-kid="${n}">${h(nameOf(n))}</button>`,kidsHtml=l=>l.map(n=>kidBtn(n)).join('');
const md=d=>{const p=String(d||'').split('-');return p.length===3?`${+p[1]}월 ${+p[2]}일`:d;};

/* ── 자료 ── */
function data(round){
 const a=analyzeFriends(round)||{roundId:round||friendRoundView,roundLabel:_friendRoundLabel(round||friendRoundView),rows:[]};
 return {analysis:a,rows:a.rows,res:root.PeerRelationsUI.result(a),label:a.roundLabel,id:a.roundId};
}
const quick=n=>root.PeerRelationsUI.ratingOf(n)?.quick||'';
/* 안전 신호: 선생님 관찰 기록과 아이가 직접 쓴 글 */
function flags(rows){
 const FL=root.ObservationCore.FLAGS;return n=>{const r=rows.find(x=>Number(x.studentNum)===n),t=r?[...S.texts.map(q=>r.reflection?.[q.key]),...Object.values(r.trouble||{}).map(x=>x.note)].join(' '):'';
  return [...(root.TeskObservations?.flagsFor(n)||[]),...FL.filter(f=>f.re.test(t)).map(f=>({...f,label:f.label+' (아이가 쓴 글)'}))];};
}
function look(d){return M.overview({res:d.res,rows:d.rows,distance:root.TeskUnderstanding.distanceFor(d.id),obs:root.TeskObservations?.pairs()||[],flags:flags(d.rows),quick,today:today()});}
/* 답이 있는 조사를 오래된 것부터. 예전 자료와 직접 넣은 것은 맨 앞 */
function history(){
 const at=r=>peskSurveyRounds?.[r.id]?.createdAt||(r.id==='round-1'?'0001':'0000');
 return _friendRoundOptions().filter(r=>r.id!=='manual').map(r=>({...r,at:at(r)})).sort((a,b)=>a.at.localeCompare(b.at)).filter(r=>getFriendSurveyRows(r.id).length);
}
function before(id){const l=history(),i=l.findIndex(r=>r.id===id);return i>0?l[i-1]:null;}

/* ── 첫 화면 ── */
const card=(title,cls,rows,empty,max=6)=>{const li=rows.map(r=>`<li>${r}</li>`);return `<section class="tf-card ${cls}"><h4>${title}${rows.length?`<span>${rows.length}</span>`:''}</h4>${rows.length?`<ul>${li.slice(0,max).join('')}</ul>${li.length>max?`<details><summary>${li.length-max}개 더 보기</summary><ul>${li.slice(max).join('')}</ul></details>`:''}`:`<p>${empty}</p>`}</section>`;};
function tenseRow(p){
 const who=p.from.length===2?'서로 답함':p.from.length?h(nameOf(p.from[0]))+' 답함':'';
 return `${kidBtn(p.a)}<i>↔</i>${kidBtn(p.b)}<small>${[h(p.why.join(', ')),p.often&&h(p.often),who,p.seen&&`선생님이 본 다툼 ${p.seen}번`].filter(Boolean).join(' · ')}</small>`;
}
function mapSvg(d,o,W){
 const nums=roster().map(s=>Number(s.num)),H=W<520?Math.max(460,nums.length*17):460,pos=M.layout(nums,o.links,W,H),red=new Set(o.first.map(f=>f.num)),amber=new Set(o.care.map(c=>c.num));
 const line=l=>{const a=pos.get(l.a),b=pos.get(l.b);return `<line class="${l.kind}${l.close?' close':''}" data-l="${l.a} ${l.b}" x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}"/>`;};
 const obs=o.tense.filter(p=>!p.from.length&&p.level===3).map(p=>line({a:p.a,b:p.b,kind:'bad'})).join('');
 const blob=g=>{const c=g.map(n=>pos.get(n)),mx=M.mean(c.map(p=>p.x)),my=M.mean(c.map(p=>p.y));return `<polygon points="${c.sort((a,b)=>Math.atan2(a.y-my,a.x-mx)-Math.atan2(b.y-my,b.x-mx)).map(p=>p.x.toFixed(0)+','+p.y.toFixed(0)).join(' ')}"/>`;};
 const node=n=>{const p=pos.get(n),nm=nameOf(n),w=Math.max(46,[...nm].length*15+16),s=d.res.students.get(n);return `<g class="tf-n${red.has(n)?' red':amber.has(n)?' amber':''}${s.submitted?'':' none'}" data-tf-kid="${n}" tabindex="0" role="button" aria-label="${h(nm)}${red.has(n)?', 먼저 확인':amber.has(n)?', 관심 필요':''}${s.submitted?'':', 아직 답하지 않음'}"><rect x="${(p.x-w/2).toFixed(1)}" y="${(p.y-14).toFixed(1)}" width="${w}" height="28" rx="14"/><text x="${p.x.toFixed(1)}" y="${(p.y+5).toFixed(1)}">${h(nm)}</text></g>`;};
 return `<svg class="tf-map${V.one?'':' no-one'}" viewBox="0 0 ${W} ${H}" role="group" aria-label="친구 관계 지도"><g class="blob">${o.circles.slice(0,6).map(blob).join('')}</g>${['one','both','bad'].map(k=>o.links.filter(l=>l.kind===k).map(line).join('')).join('')}${obs}${nums.map(node).join('')}</svg>`;
}
function classHtml(d,o,W){
 return `<div class="tf-grid"><section class="tf-card tf-mapbox"><h4>우리 반 지도</h4>
  <div class="tf-key"><span class="both">서로 고름</span><label><input type="checkbox" data-tf-one ${V.one?'checked':''}><span class="one">한쪽만</span></label><span class="bad">불편한 일</span><span class="none">아직 안 냄</span></div>${mapSvg(d,o,W)}
  <div class="tf-circles"><b>친한 무리</b>${o.circles.length?o.circles.map(g=>`<div>${kidsHtml(g)}</div>`).join(''):'<p>셋 이상이 서로 고른 무리가 아직 없어요.</p>'}</div></section>
 <div class="tf-side">
  ${o.first.length?card('먼저 확인해 주세요','red',o.first.map(f=>`${kidBtn(f.num)}${f.peer?`<i>→</i>${kidBtn(f.peer)}`:''}<small>${h(f.text)}</small>`),''):''}
  ${card('관심이 필요한 아이','amber',o.care.map(c=>`${kidBtn(c.num)}<small>${h(c.why.slice(0,2).join(' · '))}</small>`),o.enough?'지금은 눈에 띄는 아이가 없어요.':'다섯 명 이상 답하면 보여 드려요.')}
  ${card('도움을 바라는 아이','',o.asks.map(a=>`${kidBtn(a.num)}<small>${h(a.text.join(' · '))}</small>`),'도움을 바란다고 답한 아이가 없어요.',5)}
  ${card('불편한 사이','',o.tense.filter(p=>p.level>1).map(tenseRow),'불편한 일이 있었다고 답한 아이가 없어요.')}
  ${o.mixed.length?card('좋아하는 친구도, 불편했던 친구도 많은 아이','',o.mixed.map(m=>`${kidBtn(m.num)}<small>고른 친구 ${m.pos}명 · 불편했던 친구 ${m.neg}명</small>`),'',4):''}
 </div></div>`;
}

/* ── 아이 한 명 ── full 이 아니면 「학생 한 명」 화면에 넣는 짧은 모습 */
function changeHtml(num,d){
 const p=before(d.id);if(!p)return '<p>두 번째 조사부터 달라진 점을 보여 드려요.</p>';
 const w=data(p.id),row=(x,n)=>x.rows.find(r=>Number(r.studentNum)===n),c=M.change(num,{res:d.res,row:row(d,num)},{res:w.res,row:row(w,num)},nameOf),ul=(t,l,k)=>l.length?`<div class="${k}"><b>${t}</b><ul>${l.map(x=>`<li>${h(x)}</li>`).join('')}</ul></div>`:'';
 return `<p class="tf-sub">${h(p.label)} → ${h(d.label)}</p>${ul('좋아진 점',c.up,'up')}${ul('더 볼 점',c.down,'down')}${c.up.length||c.down.length?'':'<p>뚜렷하게 달라진 점이 없어요.</p>'}${c.note.map(n=>`<p class="tf-sub">${h(n)}</p>`).join('')}`;
}
const quickHtml=n=>`<div class="tf-quick" role="group" aria-label="${h(nameOf(n))} 선생님이 본 모습">${M.QUICK.map(([k,l])=>`<button type="button" class="${k}" data-tf-quick="${n}:${k}" aria-pressed="${quick(n)===k}">${l}</button>`).join('')}</div>`;
function kidHtml(num,d,o,full=true){
 const s=d.res.students.get(num),row=d.rows.find(r=>Number(r.studentNum)===num),r=S.reflection(row?.reflection),dist=root.TeskUnderstanding.distanceFor(d.id).students.get(num);if(!s)return '';
 const pos=['study','play','support','leader','positive'],has=(l,k)=>l.some(x=>k.includes(x)),both=[],mine=[],theirs=[],wish=[];
 s.relations.forEach(x=>{const a=has(x.out,pos),b=has(x.inc,pos);if(a&&b)both.push(x.peer);else if(a)mine.push(x.peer);else if(b)theirs.push(x.peer);if(x.out.includes('aspire'))wish.push([x.peer,x.inc.includes('aspire')]);});
 const care=[...o.first.filter(f=>f.num===num).map(f=>`먼저 확인: ${f.text}${f.peer?` (${nameOf(f.peer)})`:''}`),...(o.care.find(c=>c.num===num)?.why||[])];
 const line=(t,l,extra='')=>`<dt>${t}</dt><dd>${l.length?l.map(n=>kidBtn(n)).join(''):'<span>없음</span>'}${extra}</dd>`;
 const said=Object.entries(row?.trouble||{}).map(([n,t])=>`<li>${kidBtn(n)}<small>${h(S.troubleText(t))}</small></li>`),bare=(row?.categories?.discomfort||[]).filter(n=>!row.trouble?.[n]).map(n=>`<li>${kidBtn(n)}</li>`),
  by=d.rows.filter(x=>(x.categories?.discomfort||[]).map(Number).includes(num)).map(x=>`<li>${kidBtn(x.studentNum)}<small>${h(x.trouble?.[num]?S.troubleText(x.trouble[num]):'')}</small></li>`);
 const words=[...Object.entries(row?.why||{}).map(([k,t])=>[root.PeerRelations.LABEL[k]+' 친구를 고른 까닭',t]),...S.texts.filter(q=>r[q.key]).map(q=>[q.label,r[q.key]])];
 const feel=S.scales.filter(q=>r[q.key]!=null&&!q.legacy).map(q=>`<li class="${q.key==='leftOut'?r[q.key]>=3?'low':'':r[q.key]===1?'low':''}"><span>${h(q.label)}</span><b>${S.SHORT[r[q.key]-1]}</b></li>`).join('');
 const st=M.NOW[s.status],notes=root.TeskNotes?.entries({num}).slice(0,full?6:0)||[];
 const now=`<section class="tf-card tf-now"><h4>지금 모습</h4><p class="big">${h(st)}</p><p class="tf-sub">함께하고 싶다고 고른 친구 ${s.posIn}명(반 평균 ${d.res.means.pos}명) · 불편했다고 답한 친구 ${s.negIn}명${dist?.receivedMean!=null?` · 친구들이 답한 마음거리 ${dist.receivedMean} / 5`:''}</p>${care.length?`<ul class="tf-why">${care.map(t=>`<li>${h(t)}</li>`).join('')}</ul>`:''}<p class="tf-sub">이번 조사에서 본 모습이에요. 아이의 성격을 뜻하지 않아요.${s.submitted?'':' 이 아이는 아직 답하지 않았어요.'}</p></section>`;
 const friends=`<section class="tf-card"><h4>친구</h4><dl>${line('서로 고름',both)}${line('이 아이만 고름',mine)}${line('이 아이를 고름',theirs)}${wish.length?`<dt>더 친해지고 싶음</dt><dd>${wish.map(([n,b])=>kidBtn(n)+(b?'<em>서로</em>':'')).join('')}</dd>`:''}</dl></section>`;
 const bad=said.length||bare.length||by.length?`<section class="tf-card red"><h4>불편한 일</h4>${said.length||bare.length?`<b>이 아이가 답한 것</b><ul>${said.join('')}${bare.join('')}</ul>`:''}${by.length?`<b>친구가 이 아이에 대해 답한 것</b><ul>${by.join('')}</ul>`:''}<p class="tf-sub">아이들에게는 누가 답했는지 말하지 말아 주세요.</p></section>`:'';
 if(!full)return `<div class="tf tf-brief">${now}${friends}${bad}</div>`;
 const list=roster().map(x=>Number(x.num)),i=list.indexOf(num),nav=(n,a,z)=>n==null?'':`<button type="button" class="btn btn-secondary" data-tf-kid="${n}">${a}${h(nameOf(n))}${z}</button>`;
 return `<div class="tf-kidhead"><button type="button" class="btn btn-secondary" data-tf-back>← 우리 반</button><h3>${num}. ${h(nameOf(num))}</h3><span></span>${nav(list[i-1],'‹ ','')}${nav(list[i+1],'',' ›')}<button type="button" class="btn btn-gold" data-tf-report="${num}">AI 학생 이해 결과지</button></div>
 <div class="tf-two"><div>${now}${friends}${bad}</div><div>
  <section class="tf-card"><h4>아이가 답한 것</h4>${r.request?`<p>바라는 도움: <b>${h(r.request)}</b></p>`:''}${words.map(([t,x])=>`<blockquote><small>${h(t)}</small>${h(x)}</blockquote>`).join('')}${feel?`<ul class="tf-feel">${feel}</ul>`:''}${words.length||feel||r.request?'':'<p>이번 조사에 스스로 쓴 것이 없어요.</p>'}</section>
  <section class="tf-card"><h4>선생님이 본 모습</h4>${quickHtml(num)}${notes.length?`<ul class="tf-notes">${notes.map(e=>`<li><small>${h(md(e.date))}</small>${h(e.text)}</li>`).join('')}</ul>`:'<p>아직 적은 기록이 없어요.</p>'}<button type="button" class="btn btn-secondary" data-tf-note="${num}">기록 적기</button></section>
  <section class="tf-card tf-change"><h4>지난 조사와 달라진 점</h4>${changeHtml(num,d)}</section></div></div>
 <details class="tf-card tf-more"><summary>자세한 자료 보기 (표, 마음거리, 사회성 12문항, 다른 조사와 견주기)</summary><div id="friend-focus-detail"></div></details>`;
}

/* ── 모둠 추천 ── */
function teamInput(d,o){
 const alone=[],leaders=[],warm=[],cut=Math.max(2,d.res.means.pos*.6);
 d.res.students.forEach(s=>{if(!s.close.length){alone.push(s.num);s.posInBy.forEach(n=>warm.push([n,s.num]));}if(s.leaderIn>=cut)leaders.push(s.num);});
 return {nums:roster().map(s=>Number(s.num)),mode:TM.mode,value:TM.value,tense:o.tense,links:o.links,circles:o.circles,alone,leaders,warm,apart:(load('tesk-seats',{})?.apart||[]).map(p=>p.map(Number)),last:TM.groups};
}
const rnd=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296;
function teamHtml(d,o){
 const g=TM.groups,e=g.length?M.explain(teamInput(d,o),g):{notes:[],clash:[]},hero=(load('pesk-features',{})||{}).heroBeta===true;
 return `<section class="tf-card"><h4>모둠 추천</h4><p>불편한 사이와 최근 다툰 사이는 떼어 놓고, 서로 고른 친구가 없는 아이 곁에는 함께하고 싶어 하는 친구를 한 명 두었어요. 친한 무리는 나누고, 잘 이끄는 아이는 고르게 놓았어요.</p>
  <div class="tf-tools"><span class="tf-seg"><button type="button" data-tf-mode="size" aria-pressed="${TM.mode==='size'}">사람 수로</button><button type="button" data-tf-mode="count" aria-pressed="${TM.mode==='count'}">모둠 수로</button></span><span class="tf-step"><button type="button" data-tf-step="-1" aria-label="줄이기">−</button><b>${TM.value}${TM.mode==='size'?'명씩':'모둠'}</b><button type="button" data-tf-step="1" aria-label="늘리기">+</button></span><button type="button" class="btn btn-primary" data-tf-team>${g.length?'다시 짜기':'모둠 짜기'}</button></div>
  ${g.length?`<div class="tf-teams">${g.map((x,i)=>`<section><h5>${i+1}모둠</h5><div>${x.map(n=>`<button type="button" class="tf-kid" data-tf-swap="${n}" aria-pressed="${TM.sel===n}">${h(nameOf(n))}</button>`).join('')}</div>${e.clash.filter(c=>c.group===i).map(c=>`<small class="bad">${h(nameOf(c.a))} · ${h(nameOf(c.b))} 불편한 사이예요</small>`).join('')}${e.notes.filter(c=>c.group===i).map(c=>`<small>${h(nameOf(c.num))} 곁에 ${h(nameOf(c.peer))} (${h(c.why)})</small>`).join('')}</section>`).join('')}</div>
  <p class="tf-sub">두 아이를 차례로 누르면 자리를 바꿔요. 까닭은 이 화면에만 보여요.</p><div class="tf-tools"><button type="button" class="btn btn-secondary" data-tf-send="tools">수업 도구에서 크게 보기</button>${hero?'<button type="button" class="btn btn-secondary" data-tf-send="hero">용사 모둠으로 쓰기</button>':''}<button type="button" class="btn btn-secondary" data-tf-send="copy">복사</button></div>`:''}</section>`;
}
const lookHtml=()=>root.TeskWatch?.board.k?`<section class="tf-card"><h4>선생님이 본 모습</h4>${root.TeskWatch.pickHtml()}${root.TeskWatch.boardHtml(kidBtn)}</section>`:`<section class="tf-card"><h4>선생님이 본 모습</h4>${root.TeskWatch?.pickHtml()||''}<p>이름 옆에서 한 번만 눌러 주세요. 다시 누르면 지워져요. 표시한 날짜가 남아서 학기 말에 달라진 점을 볼 수 있어요.</p><div class="tf-board">${roster().map(s=>`<div>${kidBtn(Number(s.num))}${quickHtml(Number(s.num))}</div>`).join('')}</div></section>`;
function answersHtml(d){
 const a=root.PeerAnswers.collect(d.rows,students),bar=q=>`<div class="tf-ans"><p>${h(q.label)}</p><div>${q.counts.map((c,i)=>c.nums.length?`<button type="button" class="v${q.key==='leftOut'?3-i:i}" style="flex:${c.nums.length}" data-tf-who="${h(c.label+': '+c.nums.map(nameOf).join(', '))}">${c.label} ${c.nums.length}</button>`:'').join('')||'<em>답한 아이가 없어요</em>'}</div></div>`,pick=(t,l)=>l.length?`<h5>${t}</h5><ul>${l.map(o=>`<li>${h(o.label)} <b>${o.nums.length}명</b> ${kidsHtml(o.nums)}</li>`).join('')}</ul>`:'';
 return `<section class="tf-card tf-answers"><h4>우리 반 대답 모아 보기</h4><p>막대를 누르면 누구인지 보여요.</p><p class="tf-who" aria-live="polite"></p>${a.scales.map(bar).join('')}${pick('바라는 도움',a.request)}${pick('혼자 있었던 까닭',a.solitude)}${pick('도움이 필요했던 때',a.contexts)}${S.texts.map(q=>{const l=a.texts.filter(t=>t.key===q.key);return l.length?`<h5>${h(q.label)}</h5><ul>${l.map(t=>`<li>${kidBtn(t.num)}<small>${h(t.text)}</small></li>`).join('')}</ul>`:'';}).join('')}</section>`;
}

/* ── 그리기 ── */
const PANEL=[['team','모둠 추천'],['look','내가 본 모습'],['ai','우리 반 분석'],['answers','대답 모아 보기']];
function topHtml(d){
 const sent=new Set(d.rows.map(r=>Number(r.studentNum))),miss=roster().filter(s=>!sent.has(Number(s.num))),opts=_friendRoundOptions(),live=friendRoundView===activePeskSurveyRoundId;
 return `<div class="tf-top"><label>조사 <select data-tf-round>${opts.map(r=>`<option value="${h(r.id)}" ${r.id===friendRoundView?'selected':''}>${h(r.label)}</option>`).join('')}</select></label>
  <details class="tf-miss"><summary><b>${students.length-miss.length} / ${students.length}명</b> 답함</summary><p>${miss.length?'아직 안 낸 아이: '+h(miss.map(s=>s.name).join(', ')):'모두 냈어요.'}</p></details>
  ${live?'':`<span class="tf-live">학생은 지금 「${h(_friendRoundLabel(activePeskSurveyRoundId))}」에 답해요${peskSurveyRounds?.[friendRoundView]?' <button type="button" class="ev-link" data-tf-do="live">이 조사로 바꾸기</button>':''}</span>`}<span class="tf-gap"></span>
  ${PANEL.map(([k,l])=>`<button type="button" class="btn ${k==='team'?'btn-primary':'btn-secondary'}" data-tf-panel="${k}" aria-pressed="${V.panel===k}">${l}</button>`).join('')}<button type="button" class="btn btn-secondary" data-tf-do="seats">자리 추천</button><button type="button" class="btn btn-secondary" data-tf-do="round">새 조사 열기</button>
  <details class="sr-more"><summary>더 보기</summary><div><button type="button" data-tf-do="hand">선생님이 직접 넣기</button><button type="button" data-tf-do="backup">답 따로 저장하기</button></div></details></div>`;
}
function render(){
 const el=$('friends-content');if(!el)return;if(el.querySelector('.pr-rating.dirty'))return;   // 적던 평정을 지우지 않는다
 if(friendRoundView==='active'||friendRoundView==='all')friendRoundView=activePeskSurveyRoundId||'round-1';
 if(!students.length){el.innerHTML='<div class="card">학생 명단을 먼저 넣어 주세요.</div>';return;}
 const d=data(),o=look(d);let body;if(V.kid&&!d.res.students.has(V.kid))V.kid=0;const wasOpen=el.querySelector('.tf-more')?.open;
 if(V.kid)body=kidHtml(V.kid,d,o);
 else if(V.panel)body=`<button type="button" class="btn btn-secondary tf-back" data-tf-back>← 지도로</button>`+(V.panel==='team'?teamHtml(d,o):V.panel==='look'?lookHtml():V.panel==='ai'?'<section id="su-class" class="tf-card su-class"></section>':answersHtml(d));
 else body=classHtml(d,o,Math.round(Math.max(330,Math.min(860,(el.clientWidth>900?el.clientWidth*.6:el.clientWidth||1200)-34))));
 el.innerHTML=`<div class="tf">${V.kid?'':topHtml(d)}${body}</div>`;
 if(V.panel==='ai'&&!V.kid)root.TeskUnderstanding.mountClass(d.analysis);
 const more=el.querySelector('.tf-more');if(more){const fill=()=>{if(more.open&&!more.dataset.on){more.dataset.on=1;root.PeerTeacher.detail(d.analysis,V.kid);}};more.addEventListener('toggle',fill);if(wasOpen){more.open=true;fill();}}
}
function lines(svg,n){svg.classList.toggle('pick',!!n);svg.querySelectorAll('line').forEach(l=>l.classList.toggle('on',!!n&&l.dataset.l.split(' ').includes(String(n))));}
const top=()=>$('friends-content').closest('.page')?.scrollIntoView?.({block:'start'});
function go(num,panel){V.kid=Number(num)||0;V.panel=panel||'';render();top();}
async function setQuick(n,k){
 try{await root.PeerRelationsUI.setQuick(n,quick(n)===k?'':k);}catch(e){return showToast('저장하지 못했어요: '+e.message);}
 document.querySelectorAll(`[data-tf-quick^="${n}:"]`).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tfQuick===n+':'+quick(n))));
}
const text=()=>TM.groups.map((g,i)=>`${i+1}모둠: ${g.map(nameOf).join(', ')}`).join('\n');
async function send(to){
 const l=TM.groups.map(g=>[...g]);if(to==='copy')return navigator.clipboard.writeText(text()).then(()=>showToast('모둠을 복사했어요.')).catch(()=>showToast('클립보드 접근을 허용해 주세요.'));
 if(to==='tools')return root.TeskTools.setGroups(l);
 if(await openAppConfirmModal({title:'용사 모둠으로 쓰기',message:'용사에서 쓰는 모둠을 이 모둠으로 바꿀까요?\n학생 화면에 바로 보여요. 아이들이 모은 기록은 그대로예요.',submitText:'바꾸기'}))saveHeroTeamsT(l.filter(g=>g.length>1).map((m,i)=>({n:`${i+1}모둠`,m})));
}
function click(e){
 const b=e.target.closest('button,[data-tf-kid]');if(!b)return;const d=b.dataset;
 if(d.tfKid){if(b.closest('.tf-brief'))return open(d.tfKid);return go(d.tfKid);}if('tfBack' in d)return go(0);
 if(d.tfPanel)return go(0,V.panel===d.tfPanel?'':d.tfPanel);if(d.tfQuick){const [n,k]=d.tfQuick.split(':');return setQuick(Number(n),k);}
 if(d.tfReport)return root.TeskUnderstanding.openReport(Number(d.tfReport));if(d.tfNote)return root.TeskQuick.open({tab:'note',nums:[Number(d.tfNote)]});
 if(d.tfMode){if(TM.mode!==d.tfMode){TM.mode=d.tfMode;TM.value=d.tfMode==='size'?4:6;TM.groups=[];}return render();}
 if(d.tfStep){TM.value=Math.max(2,Math.min(12,TM.value+Number(d.tfStep)));TM.groups=[];return render();}
 if(d.tfWho){document.querySelector('.tf-who').textContent=d.tfWho;return;}
 if('tfTeam' in d){const x=data();TM.groups=M.team(teamInput(x,look(x)),rnd).groups;TM.sel=0;return render();}
 if(d.tfSwap){const n=Number(d.tfSwap);if(!TM.sel)TM.sel=n;else{if(TM.sel!==n)TM.groups=root.ClassToolsCore.swap(TM.groups,TM.sel,n);TM.sel=0;}render();return document.querySelector(`[data-tf-swap="${n}"]`)?.focus();}
 if(d.tfSend)return send(d.tfSend);
 if(d.tfDo)return ({seats:()=>{_setFileTab('people','seats');goPage('students');showFileTab('people','seats');},round:createFriendSurveyRound,live:()=>setActiveFriendSurveyRound(friendRoundView),hand:openFriendSurvey,backup:importPeskFriendData})[d.tfDo]?.();
}
document.addEventListener('click',e=>{if(e.target.closest?.('.tf'))click(e);});
document.addEventListener('change',e=>{if(!e.target.closest?.('.tf'))return;if('tfRound' in e.target.dataset)selectFriendRound(e.target.value);if('tfOne' in e.target.dataset){V.one=e.target.checked;document.querySelector('.tf-map').classList.toggle('no-one',!V.one);}if(e.target.closest('.pr-rating'))e.target.closest('.pr-rating').classList.add('dirty');});
document.addEventListener('keydown',e=>{const n=e.target.closest?.('g[data-tf-kid]');if(n&&(e.key==='Enter'||e.key===' ')){e.preventDefault();go(n.dataset.tfKid);}});
['pointerover','focusin'].forEach(t=>document.addEventListener(t,e=>{const m=e.target.closest?.('.tf-map');if(m)lines(m,e.target.closest('g[data-tf-kid]')?.dataset.tfKid);}));
document.addEventListener('pointerout',e=>{const m=e.target.closest?.('.tf-map');if(m&&!m.contains(e.relatedTarget))lines(m,0);});
/* 다른 화면에서 이 아이를 연다 */
function open(num){V.kid=Number(num)||0;V.panel='';friendRoundView=activePeskSurveyRoundId||'round-1';if(!getFriendSurveyRows(friendRoundView).length)friendRoundView=history().pop()?.id||friendRoundView;goPage('friends');}
/* 「학생 한 명」 화면에 넣는 짧은 모습. 답이 있는 가장 새 조사로 */
function brief(num){const r=history().pop();if(!r)return '';const d=data(r.id);return `<p class="tf-sub">${h(r.label)} 조사</p>`+kidHtml(Number(num),d,look(d),false)+`<button type="button" class="btn btn-secondary" onclick="TeskFriends.open(${Number(num)})">친구 관계 자세히 보기</button>`;}
function showTab(){if(!repTabOpen('friends'))return;root.PeerRelationsUI.loadRatings()?.then(()=>{if(repTabOpen('friends'))render();});}
root.TeskFriends={render,open,go,brief,data,history,look,showTab,state:()=>({...V,team:TM})};
})(window);
