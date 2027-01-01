/* 교육과정의 ⑥ 진도표와 ⑦ 주간학습안내, 그리고 시수표·진도표·주간학습안내를 한글 파일로 받기.
   틀과 누르기는 tesk-curriculum.js 가 맡고 여기는 그 안의 두 탭만 그린다. 계산 = progress-core.js, 한글 파일 = hwpx-table.js
   저장(users/{선생님}/work): prog-<학년도>
     p-<과목>-<학기>   차시 목록 m = [[단원, 배울 내용, 쪽, 시간, 창체 영역, 범교과 [[주제, 세부 영역, 0|1|2], …], 비고], …] (뒤의 셋은 있을 때만)
     s-<날짜>-<교시>   진도를 쉬는 시간    t-<날짜>-<교시>  그 시간에 따로 적은 말    w-<월요일>  주간학습안내의 알림
     x-<주제>          범교과 주제 설정(tesk-cross.js)
   어느 날 무엇을 배우는지는 저장하지 않는다. 시간표가 바뀌면 진도도 저절로 다시 놓인다. */
(function(root){
'use strict';
const P=root.ProgressCore,C=root.CurriculumCore,F=root.FlowCore,A=()=>root.TeskWork.api,K=()=>root.TeskCurriculum.kit,h=v=>escHtml(String(v??'')),mdw=F.mdw;
const ui={s:'',sem:0,week:'',pick:null,add:false,undo:null},docOf=y=>'prog-'+y,memo=new WeakMap();
const put=(e,y=K().ui.year)=>{A().put(docOf(y),'prog',e,y);K().fresh();};
const pack=l=>JSON.stringify(l.map(x=>{const g=x.x?.length,r=[x.u,x.t,x.p,x.n];if(x.a||g||x.b)r.push(x.a||'');if(g||x.b)r.push((x.x||[]).map(v=>[v.k,v.s||'',v.a||0]));if(x.b)r.push(x.b);return r;})),unpack=m=>{try{return JSON.parse(m).map(([u,t,p,n,a,x,b])=>({u,t,p,n:+n||1,...(a?{a}:{}),...(x?.length?{x:x.map(([k,s,a])=>({k,s,a}))}:{}),...(b?{b}:{})}));}catch(_e){return [];}};
const X=()=>root.TeskCross;
const pid=(s,sem)=>'p-'+s+'-'+sem,save=(s,sem,list)=>put({[pid(s,sem)]:list.length?{k:'p',s,sem,m:pack(list)}:{del:true}});
/* 1년 시간표에 진도를 얹은 것. d = TeskCurriculum 의 data() */
function of(d){
 if(memo.has(d))return memo.get(d);
 const lists={},skip=new Set(),text={},notes={},cross=[];A().rows(docOf(d.y)).forEach(r=>{if(r.k==='p')(lists[r.s]=lists[r.s]||[[],[]])[r.sem-1]=unpack(r.m);else if(r.k==='s')skip.add(C.key(r.d,r.p));else if(r.k==='t')text[C.key(r.d,r.p)]=r.t;else if(r.k==='w')notes[r.d]=r.t;else if(r.k==='x')cross.push({...r,id:r.id.slice(2)});});
 const v={lists,skip,text,notes,cross,...P.lay({sched:d.sched,lists,skip,text}),weeks:P.weekList(d.sched)};memo.set(d,v);return v;
}
const page=p=>!p?'':/[쪽p]/.test(p)?p:p+'쪽',say=v=>v.u&&v.t.length<9&&!v.own?v.u+' - '+v.t:v.t;
const ready=d=>!d.need.length&&d.filled,stuck=d=>`<div class="ev-empty"><b>1년 시간표를 먼저 만들어 주세요</b><p>${d.need.length?'개학과 방학식 날짜를 적으면':'기초시간표를 짜면'} 진도가 날짜마다 놓여요.</p>${K().btn('cu-tab',d.need.length?'days':'base',d.need.length?'한 해 일정으로':'기초시간표로','btn btn-primary')}</div>`;
const today=()=>A().today(),semNow=d=>{const x=d.sched.find(x=>x.d>=today());return x?x.sem:1;},subs=d=>d.list.filter(s=>s!==C.OWN||C.year1(d.plan,s)||of(d).lists[s]);
const gapSay=(st,on)=>!on?['',st.hours+'시간']:st.hours>st.slots?['lo',`${st.hours-st.slots}시간 넘침`]:st.hours<st.slots?['hi',`${st.slots-st.hours}시간 빔`]:['ok','딱 맞음'];

/* ── ⑥ 진도표 ── */
function progHtml(d){
 const {btn,options}=K(),v=of(d),list=subs(d),on=ready(d);ui.sem=ui.sem||semNow(d);if(!list.includes(ui.s))ui.s=list.find(s=>v.lists[s]?.[ui.sem-1]?.length)||list[0];
 const has=Object.values(v.lists).some(l=>l[0].length||l[1].length),old=!has&&[d.y-1,d.y-2].find(y=>A().rows(docOf(y)).some(r=>r.k==='p'));
 return `<section class="cu-card"><h3>지도계획 파일 넣기</h3><p class="wk-dim">과목마다(창체도) 단원, 차시, 배울 내용이 적힌 한글이나 엑셀 표를 읽어 시간표에 차례로 놓아요. 쉬는 날이나 행사가 생기면 뒤 진도가 저절로 밀려요.</p>
  <div class="ev-actions"><label class="btn btn-primary ev-file">지도계획 파일 고르기<input type="file" data-cu-pgfile multiple accept=".hwp,.hwpx,.hwtx,.xlsx,.docx"></label>${btn('cu-pghwp','form','빈 양식 받기')}${old?btn('cu-pgold',old,old+'학년도 진도표 가져오기'):''}</div>${ui.pick?pickHtml(d):''}</section>
 <div class="cu-months" role="group" aria-label="학기">${[1,2].map(n=>btn('cu-pgsem',n,n+'학기','cu-b',`aria-pressed="${ui.sem===n}"`)).join('')}</div>
 <div class="cu-subs" role="group" aria-label="과목">${list.map(s=>{const st=v.stat[s]?.[ui.sem-1],l=v.lists[s]?.[ui.sem-1]?.length,g=l?gapSay(st,on):['','아직 없음'];return btn('cu-pgs',s,`<b>${h(s)}</b><small class="${g[0]}">${g[1]}</small>`,'cu-sub',`aria-pressed="${ui.s===s}"`);}).join('')}</div>
 ${subHtml(d)}
 ${has?`<section class="cu-card"><h3>한글 파일로 받기</h3><div class="ev-actions">${v.lists[ui.s]?btn('cu-pghwp','one',h(ui.s)+' 진도표'):''}${btn('cu-pghwp','all','모든 과목 진도표')}</div></section>`:''}`;
}
function pickHtml(d){
 const {options,btn}=K(),L=d.list;return `<form class="cu-ev" data-cu-form="pgput"><p class="wk-dim">읽은 내용이 맞는지 보고 넣어 주세요. 이미 넣은 과목은 새 것으로 바뀌어요.</p>${ui.pick.map((g,i)=>`<div class="cu-pick"><div><b>${h(g.file)}</b><span>${g.list.length}차시, ${P.hoursOf(g.list)}시간${g.list.some(x=>x.x)?', 비고의 범교과도 읽었어요':''}${g.grade&&g.grade!==d.grade?` <em>${g.grade}학년 파일 같아요</em>`:''}</span><small>${h(g.list[0].u?g.list[0].u+' - ':'')}${h(g.list[0].t)}</small></div><label>과목<select name="s${i}">${options([['','고르기'],...L.map(s=>[s,s]),['-','넣지 않음']],g.s)}</select></label><label>학기<select name="m${i}">${options([['1','1학기'],['2','2학기'],['0','두 학기 모두']],g.sem)}</select></label></div>`).join('')}<div class="cu-row"><button class="btn btn-primary">진도표에 넣기</button>${btn('cu-pgno','','그만두기')}</div></form>`;
}
function subHtml(d){
 const {btn}=K(),v=of(d),s=ui.s,sem=ui.sem,l=v.lists[s]?.[sem-1]||[],st=v.stat[s]?.[sem-1],on=ready(d),rows=P.dates(v.at,d.sched,s,sem,l);
 const note=!l.length?'':!on?'개학과 방학식 날짜, 기초시간표를 넣으면 날짜가 나와요.':st.hours>st.slots?`시간표는 ${st.slots}시간인데 진도는 ${st.hours}시간이에요. 비슷한 차시를 합치거나 시간을 줄여 주세요.`:st.hours<st.slots?`시간표는 ${st.slots}시간, 진도는 ${st.hours}시간이라 마지막 ${st.slots-st.hours}시간이 비어 있어요.`:`시간표와 진도가 ${st.hours}시간으로 딱 맞아요.`;
 const day=x=>!on?'':!x.days.length?'<em>날짜 없음</em>':h(+x.days[0].slice(5,7)+'.'+ +x.days[0].slice(8)+(x.days.length>1?' ~ '+ +x.days.at(-1).slice(5,7)+'.'+ +x.days.at(-1).slice(8):''));
 return `<section class="cu-card"><h3>${h(s)} <small>${sem}학기</small></h3>${note?`<p class="wk-dim">${note}</p>`:''}${ui.undo&&ui.undo.y===d.y&&ui.undo.s===s&&ui.undo.sem===sem?`<div class="cu-row">${btn('cu-pgundo','','되돌리기')}</div>`:''}
 ${l.length?`<div class="cu-scroll"><table class="cu-t cu-pg"><thead><tr><th>날짜</th><th>단원</th><th>배울 내용</th><th>쪽</th><th>시간</th><th>비고</th><th></th></tr></thead><tbody>${rows.map((x,i)=>`<tr><td>${day(x)}</td><td class="u">${i&&rows[i-1].u===x.u?'':h(x.u)}${x.a?`<small>${h(x.a)}</small>`:''}</td><td><input data-cu-pgt="${i}" value="${h(x.t)}" maxlength="120" aria-label="${i+1}번째 배울 내용"></td><td>${h(x.p)}</td><td><input type="number" inputmode="numeric" min="1" max="20" data-cu-pgn="${i}" value="${x.n}" aria-label="${i+1}번째 시간 수"></td><td class="note">${X().noteCell(d,x,i)}</td><td class="act">${i?btn('cu-pgjoin',i,'위와 합치기','ev-link'):''}${btn('cu-pgdel',i,'빼기','ev-link')}</td></tr>${X().noteRow(d,x,i)}`).join('')}</tbody></table></div>`:'<p class="wk-dim">아직 진도표가 없어요. 위에서 파일을 넣거나 아래에 직접 적어 주세요.</p>'}
 ${ui.add?`<form data-cu-form="pgadd"><textarea name="t" rows="5" aria-label="배울 내용" placeholder="한 줄에 한 차시씩 적어 주세요.&#10;예: 온도를 재는 까닭 알아보기&#10;예: 단원 마무리 (2시간)" required></textarea><div class="cu-row"><button class="btn btn-primary">더하기</button>${btn('cu-pgadd','','그만두기')}</div></form>`:`<div class="ev-actions">${l.length?btn('cu-idhere','','수업 제안 받기'):''}${btn('cu-pgadd','',l.length?'끝에 더 적기':'직접 적기')}${l.length?btn('cu-pgclear','','이 진도표 비우기'):''}</div>`}</section>`;
}

/* ── ⑦ 주간학습안내 ── */
function weekOf(d){const W=of(d).weeks;let w=W.find(w=>w.mon===ui.week&&(!ui.wsem||w.sem===ui.wsem))||W.find(w=>C.add(w.mon,4)>=today())||W[W.length-1];if(!ui.week&&W[0]&&W[W.length-1]&&C.add(W[W.length-1].mon,6)<today())w=W[0];return w;}
const range=w=>mdw(C.add(w.mon,0))+' ~ '+mdw(C.add(w.mon,4)),whyOff=(d,x)=>F.holiday(x)||d.sch.days.find(r=>r.date<=x&&x<=(r.to||r.date))?.name||'';
function weekHtml(d){
 if(!ready(d))return stuck(d);const {btn,options}=K(),v=of(d),W=v.weeks,w=weekOf(d),i=W.indexOf(w),ds=C.DAYS.map((_,n)=>C.add(w.mon,n)),by=new Map(w.days.map(x=>[x.d,x])),max=Math.max(...w.days.map(x=>x.cells.length)),none=!Object.values(v.lists).some(l=>l[0].length||l[1].length);
 const nav=(x,t,l)=>btn('cu-pgweek',x?x.mon+'|'+x.sem:'',t,'ev-nav',`aria-label="${l}" ${x?'':'disabled'}`);
 return `<section class="cu-card"><div class="cu-row cu-wnav">${nav(W[i-1],'‹','앞 주')}<select data-cu-pgw aria-label="주">${options(W.map(x=>[x.mon+'|'+x.sem,`${x.sem}학기 ${x.no}주 (${range(x)})`]),w.mon+'|'+w.sem)}</select>${nav(W[i+1],'›','다음 주')}${btn('cu-pghwp','week','한글 파일로 받기','btn btn-primary')}</div>
 ${none?`<p class="wk-dim">진도표를 넣으면 과목마다 배울 내용이 나와요. ${btn('cu-tab','prog','진도표 넣기','ev-link')}</p>`:'<p class="wk-dim">날짜를 누르면 그날 내용을 고치거나 진도를 쉬게 할 수 있어요.</p>'}
 <div class="cu-scroll"><table class="cu-wk"><thead><tr><th></th>${ds.map((x,n)=>`<th class="${x===today()?'today':''}">${by.has(x)?btn('cu-day',x,`${+x.slice(5,7)}.${+x.slice(8)} (${C.DAYS[n]})`,'',`aria-label="${h(mdw(x))} 고치기"`):`${+x.slice(5,7)}.${+x.slice(8)} (${C.DAYS[n]})`}</th>`).join('')}</tr></thead><tbody>${Array.from({length:max},(_,p)=>`<tr><th>${p+1}</th>${ds.map(x=>{const g=by.get(x);if(!g)return p?'':`<td class="rest" rowspan="${max}">${h(whyOff(d,x)||'수업 없음')}</td>`;const c=g.cells[p];if(!c)return '<td class="none"></td>';const o=v.at.get(C.key(x,p+1));return `<td class="${o?.ev?'ev':''}"><b>${h(o?.s||c.s||'')}</b>${o?.t?`<span>${h(say(o))}</span>`:o?.skip?'<small>진도 쉼</small>':''}${o?.p?`<small>${h(page(o.p))}</small>`:''}${c.name&&!o?.ev?`<small class="e">${h(c.name)}</small>`:''}</td>`;}).join('')}</tr>`).join('')}</tbody></table></div>
 <label class="cu-note">알림과 준비물<textarea data-cu-pgnote="${w.mon}" rows="3" maxlength="1000" placeholder="예: 수요일 미술 준비물 - 색종이, 풀">${h(v.notes[w.mon]||'')}</textarea></label></section>`;
}
/* 하루 고치기 창에서 교시마다 붙는 칸 */
function cellHtml(d,x,p,c){
 const v=of(d),k=C.key(x.d,p),o=v.at.get(k);if(!c.s||o?.ev)return '';const has=v.lists[P.keyOf(c.s)]?.[x.sem-1]?.length,rest=v.skip.has(k);
 return `<input class="cu-pgtext" data-cu-pgtext="${p}" value="${h(o?.t||'')}" maxlength="120" placeholder="${rest?'이 시간에 할 일':'배울 내용'}" aria-label="${p}교시 배울 내용">${has?`<label class="cu-pgrest"><input type="checkbox" data-cu-pgrest="${p}" ${rest?'checked':''}>이 시간은 진도를 나가지 않아요</label>`:''}`;
}

/* ── 한글 파일 ── */
const klass=d=>{const n=typeof settings!=='undefined'&&settings?.className||'';return n.replace(/\s/g,'').includes(d.grade+'학년')&&d.y===root.WorkCore.schoolYear(today())?n:d.grade+'학년';};
function weekDoc(d){
 const v=of(d),w=weekOf(d),ds=C.DAYS.map((_,n)=>C.add(w.mon,n)),by=new Map(w.days.map(x=>[x.d,x])),max=Math.max(...w.days.map(x=>x.cells.length)),note=(v.notes[w.mon]||'').trim(),evs=ds.map(x=>[...new Set((by.get(x)?.evs||[]).map(e=>e.name))].join(', '));
 const rows=[[{t:'교시',h:8},...ds.map((x,n)=>({t:`${+x.slice(5,7)}월 ${+x.slice(8)}일(${C.DAYS[n]})`,h:8}))]];if(evs.some(Boolean))rows.push([{t:'행사',h:8,bold:true,fill:'gray'},...evs.map(t=>({t,h:8}))]);
 for(let p=0;p<max;p++)rows.push([{t:String(p+1),bold:true,fill:'gray'},...ds.flatMap(x=>{const g=by.get(x);if(!g)return p?[]:[{t:whyOff(d,x)||'수업 없음',rs:max,fill:'gray'}];const c=g.cells[p];if(!c)return [''];const o=v.at.get(C.key(x,p+1));return [{fill:o?.ev?'blue':'',lines:[{t:o?.s||c.s||'',bold:true},...(o?.t?[{t:say(o)}]:[]),...(o?.p?[{t:page(o.p),size:8}]:[])]}];})]);
 return {name:`주간학습안내 ${w.sem}학기 ${w.no}주`,doc:{title:`${d.y}학년도 ${w.sem}학기 ${w.no}주 주간학습안내`,blocks:[{p:`${klass(d)}   ${range(w)}`,align:'center'},{cols:[7,19,19,19,19,19],head:1,h:Math.max(18,Math.min(24,Math.floor(150/max))),rows},...(note?[{p:'',size:5},{cols:[14,88],h:16,rows:[[{t:'알림',bold:true,fill:'gray'},{t:note,align:'left',size:10}]]}]:[])]}};
}
function progDoc(d,list){
 const v=of(d),no=new Map(v.weeks.flatMap(w=>w.days.map(x=>[x.d,w.no]))),blocks=[];
 list.forEach(s=>[1,2].forEach(sem=>{const l=P.dates(v.at,d.sched,s,sem,v.lists[s]?.[sem-1]);if(!l.length)return;if(blocks.length)blocks.push({br:true});blocks.push({p:`${s} ${sem}학기 (${P.hoursOf(l)}시간)`,size:12,bold:true});
  let n=0;const tot=P.hoursOf(l),rows=l.map(x=>{const a=n+1;n+=x.n;return {w:x.days[0]?String(no.get(x.days[0])):'',u:x.u,c:[x.days.length?x.days.map(t=>+t.slice(5,7)+'.'+ +t.slice(8)+'('+C.DAYS[C.wd(t)-1]+')').filter((_,i,z)=>!i||i===z.length-1).join(' ~ '):'',{t:x.t,align:'left'},x.p,(x.n>1?a+'~'+n:n)+'/'+tot]};});
  const ch=s===C.CH;if(ch)rows.forEach((x,i)=>{x.c[2]=l[i].a||'';});rows.forEach((x,i)=>{x.c.push({t:X().noteText(d,l[i]),size:8});});
  const span=(k,i)=>{if(i&&rows[i-1][k]===rows[i][k])return null;let r=1;while(rows[i+r]&&rows[i+r][k]===rows[i][k])r++;return r;};
  blocks.push({cols:[6,18,21,42,ch?13:10,10,24],head:1,rows:[['주','날짜','단원','배울 내용',ch?'영역':'쪽','차시','비고'],...rows.map((x,i)=>{const w=span('w',i),u=span('u',i);return [...(w?[{t:x.w,rs:w}]:[]),x.c[0],...(u?[{t:x.u,rs:u}]:[]),...x.c.slice(1)];}),...(ch?[[{t:`${sem}학기 ${tot}시간 (${C.AREAS.map(a=>a+' '+C.sum(l.filter(x=>x.a===a).map(x=>x.n))).join(', ')})`,cs:7,bold:true,fill:'gray'}]]:[])]});}));
 return {name:list.length===1?list[0]+' 진도표':'진도표',doc:{title:`${d.y}학년도 ${d.grade}학년 ${list.length===1?list[0]+' ':''}진도표`,blocks}};
}
function planDoc(d){
 const n=C.countDays(d.days),std=C.stdOf(d.grade),cell=x=>String(x||0),rows=[['과목','1학기','2학기','한 해','기준']];
 d.list.filter(s=>s!==C.OWN||C.year1(d.plan,s)).forEach(s=>{const i=std.groups.findIndex(g=>g[0].includes(s)),g=std.groups[i],first=g?.[0].filter(x=>d.list.includes(x))[0]===s;rows.push([s,...[0,1].map(k=>cell(d.plan[s]?.[k])),{t:cell(C.year1(d.plan,s)),bold:true},...(!g?['']:first?[{t:String(g[1]/2),rs:g[0].length}]:[])]);if(s===C.CH)C.AREAS.filter(a=>C.year1(d.plan,a)).forEach(a=>rows.push([{t:'('+a+')',size:8},...[0,1].map(k=>cell(d.plan[a]?.[k])),cell(C.year1(d.plan,a)),'']));});
 rows.push([{t:'합계',bold:true,fill:'gray'},...[1,2].map(k=>({t:cell(C.planTotal(d.plan,k)),bold:true,fill:'gray'})),{t:cell(d.total),bold:true,fill:'gray'},{t:cell(std.total/2),fill:'gray'}]);
 return {name:'시수표',doc:{title:`${d.y}학년도 ${d.grade}학년 시수표`,blocks:[{p:'과목별 시수',bold:true,size:12},{cols:[30,18,18,18,18],head:1,rows},...(d.need.length?[]:[{p:'',size:6},{p:'수업일수',bold:true,size:12},{cols:[30,12,12,12,12,12,14],head:1,rows:[['',...C.DAYS,'합계'],...n.map((x,i)=>[(i+1)+'학기',...x.w.map(String),{t:String(x.n),bold:true}]),[{t:'한 해',bold:true},...C.DAYS.map((_,w)=>String(n[0].w[w]+n[1].w[w])),{t:String(n[0].n+n[1].n),bold:true}]]}])]}};
}
/* 적어서 그대로 다시 넣을 수 있는 빈 양식 */
function formDoc(d){const s=ui.s||d.list[0],ch=s===C.CH;return {name:`${s} 지도계획 양식`,doc:{title:`${d.grade}학년 ${ui.sem||1}학기 ${s} 연간지도계획`,blocks:[{p:'한 줄에 한 차시씩 적어 「지도계획 파일 고르기」에 넣으세요. 차시에는 몇 번째 시간인지(예: 1/6, 2~3/6), 비고에는 범교과(예: 생활안전-시설 안전)를 적어요.',size:9},{cols:[24,52,14,12,28],head:1,rows:[['단원','배울 내용',ch?'영역':'쪽','차시','비고'],...Array.from({length:24},()=>['','','','',''])]}]}};}
const docs=(d,v)=>v==='week'?weekDoc(d):v==='plan'?planDoc(d):v==='form'?formDoc(d):v==='cross'?X().doc(d):progDoc(d,v==='one'?[ui.s]:subs(d));
async function hwp(v){
 try{const d=K().data(),o=docs(d,v);await root.TeskForm.ensureZip();const b=await root.HwpxTable.build(o.doc,{base:TESK_BASE_HWPX_B64,Zip:root.JSZip}),u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=`${d.y}학년도 ${d.grade}학년 ${o.name}.hwpx`;a.click();setTimeout(()=>URL.revokeObjectURL(u),2000);showToast('「'+o.name+'」를 한글 파일로 받았어요.');}
 catch(e){console.warn('한글 파일을 만들지 못했어요',e);showToast('한글 파일을 만들지 못했어요. 다시 눌러 주세요.');}
}

/* ── 누르기 ── */
const draw=f=>K().render(f),listNow=()=>(of(K().data()).lists[ui.s]?.[ui.sem-1]||[]).map(x=>({...x}));
const edit=(work,keep)=>{const l=listNow(),was=pack(l);work(l);if(keep)ui.undo={y:K().ui.year,s:ui.s,sem:ui.sem,m:was};save(ui.s,ui.sem,l);};
const goWeek=v=>{const [mon,sem]=v.split('|');ui.week=mon;ui.wsem=+sem;};
const CLICK={
 cuPgno:()=>{ui.pick=null;draw();},
 cuPgs:v=>{ui.s=v;ui.add=false;X().ui.note=-1;draw('[data-cu-pgs="'+v+'"]');},
 cuPgsem:v=>{ui.sem=+v;ui.add=false;X().ui.note=-1;draw('[data-cu-pgsem="'+v+'"]');},
 cuPgadd:()=>{ui.add=!ui.add;draw(ui.add?'[data-cu-form=pgadd] textarea':'[data-cu-pgadd]');},
 cuPgjoin:v=>{const i=+v;edit(l=>{const a=l[i-1],b=l[i];a.t=P.line(a.t+' · '+b.t);if(!a.p)a.p=b.p;const m=X().core.merge(a,b);delete a.x;delete a.b;Object.assign(a,m);l.splice(i,1);},true);draw('[data-cu-pgundo]');showToast('앞 차시와 합쳤어요. 시간 수는 앞 차시의 것이에요.');},
 cuPgdel:v=>{edit(l=>l.splice(+v,1),true);draw('[data-cu-pgundo]');showToast('차시를 뺐어요.');},
 cuPgclear:()=>{if(!confirm(ui.s+' '+ui.sem+'학기 진도표를 비울까요?'))return;edit(l=>{l.length=0;},true);draw('[data-cu-pgundo]');},
 cuPgundo:()=>{const u=ui.undo;ui.undo=null;if(u)save(u.s,u.sem,unpack(u.m));draw();showToast('되돌렸어요.');},
 cuPgold:v=>{const e={};A().rows(docOf(+v)).filter(r=>r.k==='p'||r.k==='x').forEach(({id,u,...r})=>{e[id]=r;});put(e);ui.s='';draw();showToast(v+'학년도 진도표를 가져왔어요. 날짜는 올해 시간표에 맞춰 다시 놓았어요.');},
 cuPgweek:v=>{if(v){goWeek(v);draw('[data-cu-pgw]');}},
 cuPghwp:v=>hwp(v)
};
const FORM={
 pgput:f=>{
  const d=K().data(),v=of(d),by=new Map();if(ui.pick.some((_,i)=>!f['s'+i]))return showToast('과목을 골라 주세요.');
  ui.pick.forEach((g,i)=>{const s=f['s'+i],m=+f['m'+i];if(s==='-')return;const first=v.stat[s]?.[0]?.slots||d.sched.reduce((n,x)=>n+(x.sem===1?x.cells.filter(c=>P.keyOf(c.s)===s).length:0),0)||+d.plan[s]?.[0]||Math.ceil(P.hoursOf(g.list)/2),two=m?m===1?[g.list,[]]:[[],g.list]:P.split(g.list,first);two.forEach((l,n)=>{if(l.length){const k=pid(s,n+1),o=by.get(k)||{s,sem:n+1,list:[]};o.list.push(...l);by.set(k,o);}});});
  if(!by.size)return showToast('넣을 과목이 없어요.');put(Object.fromEntries([...by].map(([k,o])=>[k,{k:'p',s:o.s,sem:o.sem,m:pack(o.list)}])));const o=[...by.values()][0];ui.pick=null;ui.undo=null;ui.s=o.s;ui.sem=o.sem;const again=X().auto();draw('[data-cu-pgs="'+o.s+'"]');showToast(`진도표 ${by.size}개를 넣었어요.${again?' 범교과도 다시 맞췄어요.':''}`);
 },
 pgadd:f=>{const n=P.readLines(f.t,listNow().at(-1)?.u||'');if(!n.length)return showToast('배울 내용을 적어 주세요.');edit(l=>l.push(...n),true);ui.add=false;draw('[data-cu-pgadd]');showToast(n.length+'차시를 더했어요.');}
};
async function files(x){
 const fs=[...x.files||[]];x.value='';if(!fs.length)return;showToast('파일을 읽는 중이에요…');const got=[],bad=[];
 for(const f of fs){try{const r=await root.WorkFiles.read(f,{lines:true}),g=P.readPlan({name:f.name.normalize('NFC'),tables:r.tables||[]});if(g.length)got.push(...g.map(o=>({...o,list:X().readNotes(o.list),file:f.name.normalize('NFC')})));else bad.push(f.name);}catch(e){console.warn('지도계획을 읽지 못했어요',e);bad.push(f.name);}}
 const L=K().data().list;got.forEach(g=>{if(!L.includes(g.s))g.s='';});ui.pick=got.length?got:null;draw();K().host().querySelector('.cu-pick')?.scrollIntoView({block:'center'});
 showToast(bad.length?`${bad.length===fs.length?'지도계획 표를 찾지 못했어요':'읽지 못한 파일이 '+bad.length+'개 있어요'}. 단원, 차시, 배울 내용이 한 줄씩 적힌 표인지 확인해 주세요.`:'다 읽었어요. 과목과 학기를 확인해 주세요.');
}
/* 내가 맡은 칸이면 true */
function change(x){
 const d=x.dataset,v=x.value,day=K().ui.day;
 if('cuPgfile' in d)files(x);
 else if('cuPgw' in d){goWeek(v);draw('[data-cu-pgw]');}
 else if(d.cuPgt!=null){const t=P.line(v);if(!t)showToast('빈 칸으로 둘 수 없어요. 없애려면 「빼기」를 눌러 주세요.');else edit(l=>{l[+d.cuPgt].t=t;});draw('[data-cu-pgt="'+d.cuPgt+'"]');}
 else if(d.cuPgn!=null){edit(l=>{l[+d.cuPgn].n=Math.max(1,Math.min(20,Math.round(+v||1)));});draw('[data-cu-pgn="'+d.cuPgn+'"]');}
 else if(d.cuPgnote){const t=v.trim();put({['w-'+d.cuPgnote]:t?{k:'w',d:d.cuPgnote,t}:{del:true}});}
 else if(d.cuPgtext){const p=+d.cuPgtext,o=of(K().data()).at.get(C.key(day,p)),t=P.line(v);put({['t-'+day+'-'+p]:t&&t!==o?.was?{k:'t',d:day,p,t}:{del:true}});draw('[data-cu-pgtext="'+p+'"]');}
 else if(d.cuPgrest){const p=+d.cuPgrest;put({['s-'+day+'-'+p]:x.checked?{k:'s',d:day,p}:{del:true}});draw('[data-cu-pgrest="'+p+'"]');}
 else return X().change(x)||!!root.TeskLesson?.change(x);return true;
}
root.TeskProgress={TABS:{prog:progHtml,week:weekHtml},CLICK,FORM,change,cellHtml,of,docs,ui,stuck,ready,edit,put,pid,pack,unpack,reset(){Object.assign(ui,{s:'',sem:0,week:'',pick:null,add:false,undo:null});X()?.reset();root.TeskLesson?.reset();}};
})(window);
