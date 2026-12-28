/* 학급 운영 계산: 오늘 평가할 항목, 날짜순 기록, 한 주 돌아보기, 학급경영계획, 학기말 정리.
   화면과 저장을 모르는 순수 함수이고 AI를 쓰지 않습니다. 화면은 tesk-class.js. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./work-core.js'),require('./eval-core.js'));
 else root.ClassCore=factory(root.WorkCore,root.EvalCore);
})(typeof window!=='undefined'?window:globalThis,function(W,E){
'use strict';
const pad=n=>String(n).padStart(2,'0'),DAY=/^\d{4}-\d{2}-\d{2}$/;
const day=v=>{const s=String(v||'').slice(0,10);return DAY.test(s)?s:'';};
const add=W.add,gap=W.gap;
const lastOf=(y,m)=>new Date(y,m,0).getDate();
const pct=(a,b)=>b?Math.round(a/b*100):null;

/* ── 오늘 평가할 항목 ── */
/* '4월 2주', '9~10월', '5월' → {from,to}. 1·2월은 다음 해. 못 읽으면 null */
function whenRange(when,schoolYear){
 const s=String(when||''),m=s.match(/(\d{1,2})\s*(?:월)?\s*[~∼–-]\s*(\d{1,2})\s*월/)||s.match(/(\d{1,2})\s*월/);if(!m)return null;
 const a=Number(m[1]),b=Number(m[2]||m[1]);if(a<1||a>12||b<1||b>12)return null;
 const y=n=>n<3?schoolYear+1:schoolYear,w=!m[2]&&s.match(/(\d)\s*주/),week=w?Number(w[1]):0,end=lastOf(y(b),b);
 if(week>=1&&week<=5){const f=(week-1)*7+1;if(f<=end)return {from:y(a)+'-'+pad(a)+'-'+pad(f),to:y(a)+'-'+pad(a)+'-'+pad(week===5?end:Math.min(end,week*7))};}
 return {from:y(a)+'-'+pad(a)+'-01',to:y(b)+'-'+pad(b)+'-'+pad(end)};
}
/* left: 하다 만 것, absent: 결석해서 못 한 학생이 있는 것, now: 지금이 시기인 것, late: 시기가 지났는데 기록이 없는 것 */
function evalsToday({items=[],rounds=[],roster=[],today}){
 const year=W.schoolYear(today),sem=E.semOf(today),out=[];
 items.filter(i=>!i.del&&i.year===year&&i.sem===sem).forEach(item=>{
  const mine=rounds.filter(r=>r.itemId===item.id&&!r.del).sort((a,b)=>String(a.date).localeCompare(String(b.date))||String(a.id).localeCompare(String(b.id))),base={itemId:item.id,subj:item.subj,title:E.itemTitle(item),when:item.when||''};
  const last=mine.filter(r=>{const t=E.tally(item,r,roster);return t.done+t.absent>0;}).pop();
  if(last){
   const t=E.tally(item,last,roster);
   if(t.none>0)out.push({...base,kind:'left',date:last.date,count:t.none,nums:roster.filter(s=>{const m=last.marks?.[s.num];return E.isBlank(m)||!E.sameChild(m,s);}).map(s=>s.num)});
   // 결석한 학생은 다른 회차에서라도 했으면 뺀다
   const nums=roster.filter(s=>last.marks?.[s.num]?.l===E.ABSENT&&!mine.some(r=>{const m=r.marks?.[s.num];return !E.isBlank(m)&&m.l!==E.ABSENT;})).map(s=>s.num);
   if(nums.length&&!t.none)out.push({...base,kind:'absent',date:last.date,count:nums.length,nums});
   return;
  }
  const r=whenRange(item.when,year);if(!r)return;
  if(today>=r.from&&today<=r.to)out.push({...base,kind:'now',until:r.to,count:0,nums:[]});
  else if(today>r.to)out.push({...base,kind:'late',until:r.to,count:0,nums:[]});
 });
 const order={left:0,now:1,absent:2,late:3};
 return out.sort((a,b)=>order[a.kind]-order[b.kind]||String(a.until||a.date).localeCompare(String(b.until||b.date)));
}

/* ── 생활 체크 ── days: {날짜:{항목:{번호:{checked}}}}. 반의 셋에 하나 이상이 한 항목만 '하는 날'로 센다 */
const ticked=v=>!!(v&&v.checked);
function checkDays(days,roster,{from='',to='9999-12-31'}={}){
 const need=Math.max(1,Math.ceil(roster.length/3)),out=[];
 Object.keys(days||{}).filter(d=>DAY.test(d)&&d>=from&&d<=to).sort().forEach(date=>Object.entries(days[date]||{}).forEach(([item,by])=>{
  const nums=roster.filter(s=>ticked(by?.[s.num])).map(s=>s.num);if(nums.length>=need)out.push({date,item,nums:new Set(nums)});}));
 return out;
}
/* 마지막으로 체크한 날에 안 한 학생. 오늘이면 아직 하는 중일 수 있어 어제까지만 본다 */
function missedChecks({days,roster,items=[],today}){
 const all=checkDays(days,roster,{from:add(today,-7),to:add(today,-1)}),date=all.map(x=>x.date).pop();if(!date)return [];
 const name=new Map(items.map(i=>[String(i.id),i.title]));
 return all.filter(x=>x.date===date&&name.has(String(x.item))).map(x=>({date,title:name.get(String(x.item)),nums:roster.filter(s=>!x.nums.has(s.num)).map(s=>s.num)})).filter(x=>x.nums.length);
}

/* ── 날짜순 기록 ── events: [{date,kind,title,text,open}] */
function timeline(events,{kinds=null,from=''}={}){
 return events.map(e=>({...e,date:day(e.date)})).filter(e=>e.date&&(!from||e.date>=from)&&(!kinds||kinds.includes(e.kind)))
  .sort((a,b)=>b.date.localeCompare(a.date)||String(a.kind).localeCompare(String(b.kind)));
}
const monday=d=>{const w=(new Date(d+'T00:00:00').getDay()+6)%7;return add(d,-w);};
/* 생활 체크는 날마다 적으면 다른 기록이 묻히므로 한 주에 한 줄로 */
function checkWeeks(days,roster,num){
 const by=new Map();checkDays(days,roster).forEach(x=>{const k=monday(x.date),o=by.get(k)||{date:x.date,done:0,all:0};o.date=x.date;o.all++;if(x.nums.has(num))o.done++;by.set(k,o);});
 return [...by.values()];
}

/* ── 한 주 돌아보기 ── 지난 7일을 그 앞 4주와 견준다
   notes: 선생님이 남긴 기록 [{num,date}], conflicts: 갈등 관찰 [{num,date}], writings: [{num,date}] */
function weekReview({roster,today,notes=[],conflicts=[],writings=[],days={}}){
 const from=add(today,-6),before=add(from,-28),inWeek=d=>d>=from&&d<=today,inPast=d=>d>=before&&d<from,last=new Map();
 notes.forEach(n=>{const d=day(n.date);if(d&&d<=today&&d>(last.get(Number(n.num))||''))last.set(Number(n.num),d);});
 const quiet=roster.filter(s=>!(last.get(s.num)>=from)).map(s=>({num:s.num,last:last.get(s.num)||''})).sort((a,b)=>a.last.localeCompare(b.last)||a.num-b.num);
 const need=Math.max(1,Math.ceil(roster.length/3)),wrote=new Map();
 writings.forEach(w=>{const d=day(w.date);if(d)(wrote.get(d)||wrote.set(d,new Set()).get(d)).add(Number(w.num));});
 const wDays=[...wrote].filter(([,s])=>s.size>=need).map(([date,nums])=>({date,nums})),cDays=checkDays(days,roster,{from:before,to:today});
 const changed=[];
 const compare=(list,num,label,few)=>{
  const now=list.filter(x=>inWeek(x.date)),past=list.filter(x=>inPast(x.date));if(now.length<few||past.length<few*2)return;
  const a=now.filter(x=>x.nums.has(num)).length,b=past.filter(x=>x.nums.has(num)).length,pa=pct(a,now.length),pb=pct(b,past.length);
  if(Math.abs(pa-pb)>=40)changed.push({num,label,dir:pa>pb?'up':'down',now:pa,past:pb,text:`${label}: 지난 4주 ${pb}% → 이번 주 ${pa}% (${now.length}번 가운데 ${a}번)`});
 };
 roster.forEach(s=>{
  compare(cDays,s.num,'생활 체크',3);compare(wDays,s.num,'글쓰기 제출',2);
  const mine=conflicts.filter(c=>Number(c.num)===s.num).map(c=>day(c.date)),n=mine.filter(inWeek).length,p=mine.filter(inPast).length;
  if(n>=2&&n>p)changed.push({num:s.num,label:'갈등 관찰',dir:'down',now:n,past:p,text:`갈등 관찰: 이번 주 ${n}건, 지난 4주 ${p}건`});
 });
 return {from,to:today,quiet,changed:changed.sort((a,b)=>(a.dir==='down'?0:1)-(b.dir==='down'?0:1)||a.num-b.num),noted:roster.length-quiet.length};
}

/* ── 학급경영계획 ── */
const SCALES=[['belonging','우리 반의 한 사람으로 받아들여진다고 느낌'],['voice','의견이 달라도 편하게 말함'],['friendHelp','도움을 요청할 친구가 있음'],['adultHelp','찾아갈 어른이 학교에 있음'],['boundaries','싫다고 말하면 친구가 존중해 줌'],['repair','다툰 뒤 이야기하며 풂'],['leftOut','함께하고 싶은데 혼자 남는 일이 있음',true]];
const METRICS=[{key:'check',label:'생활 체크 실천율(최근 4주)',unit:'%'},{key:'write',label:'글쓰기 제출률(최근 4주)',unit:'%'},{key:'conflict',label:'갈등 관찰(최근 4주)',unit:'건',down:true},
 ...SCALES.map(([k,l,down])=>({key:'s:'+k,label:'설문 「'+l+'」 평균',unit:'점',down:!!down}))];
const metric=k=>METRICS.find(m=>m.key===k)||null;
/* 목표에 견줄 값. 자료가 없으면 null 이고 0 으로 적지 않는다. 설문은 다섯 명이 답해야 평균을 낸다 */
function measure({roster,today,days={},writings=[],conflicts=[],survey=[]}){
 const from=add(today,-27),n=roster.length,v={},need=Math.max(1,Math.ceil(n/3)),nums=new Set(roster.map(s=>s.num));
 const c=checkDays(days,roster,{from,to:today});v.check=pct(c.reduce((a,x)=>a+x.nums.size,0),c.length*n);
 const by=new Map();writings.forEach(w=>{const d=day(w.date);if(d>=from&&d<=today&&nums.has(Number(w.num)))(by.get(d)||by.set(d,new Set()).get(d)).add(Number(w.num));});
 const wd=[...by.values()].filter(s=>s.size>=need);v.write=pct(wd.reduce((a,s)=>a+s.size,0),wd.length*n);
 v.conflict=conflicts.length?new Set(conflicts.filter(x=>day(x.date)>=from&&day(x.date)<=today).map(x=>x.id||x.date+x.num)).size:null;
 SCALES.forEach(([k])=>{const a=survey.map(r=>Number(r?.[k])).filter(x=>x>=1&&x<=4);v['s:'+k]=a.length>=5?Math.round(a.reduce((x,y)=>x+y,0)/a.length*10)/10:null;});
 return v;
}
const show=(m,v)=>v==null?'자료 없음':v+m.unit;
/* 설문에서 가장 낮은 두 가지와 생활 체크를 목표로 권한다 */
const ADVICE={belonging:'모두가 우리 반의 한 사람으로 받아들여지는 교실 만들기',voice:'의견이 달라도 편하게 말하는 교실 만들기',friendHelp:'서로 도움을 주고받는 친구 관계 만들기',adultHelp:'어려울 때 선생님을 찾아오는 관계 만들기',boundaries:'친구의 싫다는 말을 존중하는 교실 만들기',repair:'다툼을 이야기로 푸는 힘 기르기',leftOut:'혼자 남는 친구가 없는 교실 만들기'};
function suggestGoals(v){
 const s=SCALES.map(([k,,down])=>({k,v:v['s:'+k],good:v['s:'+k]==null?9:down?5-v['s:'+k]:v['s:'+k],down})).filter(x=>x.v!=null).sort((a,b)=>a.good-b.good).slice(0,2);
 const out=s.map(x=>({text:ADVICE[x.k],metric:'s:'+x.k,base:x.v,target:Math.round((x.down?Math.max(1,x.v-.5):Math.min(4,x.v+.5))*10)/10}));
 if(v.check!=null)out.push({text:'스스로 하루 생활을 챙기는 습관 기르기',metric:'check',base:v.check,target:Math.min(95,v.check+10)});
 if(v.write!=null&&out.length<3)out.push({text:'꾸준히 글을 쓰는 습관 기르기',metric:'write',base:v.write,target:Math.min(95,v.write+10)});
 return out;
}
/* 이룸 / 나아짐 / 그대로 / 자료 없음. 숫자로 견줄 것이 없는 목표는 선생님이 적는다 */
function judge(goal,now){
 const m=metric(goal.metric);if(!m)return {state:'manual',text:'선생님이 적는 목표'};
 if(now==null||goal.base==null)return {state:'none',text:'견줄 자료가 없어요'};
 const s=m.down?-1:1,hit=goal.target!=null&&goal.target!==''&&(now-Number(goal.target))*s>=0,d=(now-goal.base)*s;
 return hit?{state:'hit',text:'이룸'}:d>0?{state:'up',text:'나아짐'}:d<0?{state:'down',text:'처음보다 낮아짐'}:{state:'same',text:'그대로'};
}
/* year, className, motto, roster(성별), values(measure), goals, routine:[글], checks:[글], duties:[글], months:{월:[글]}, answered */
function planText({year,className='',motto='',roster=[],values={},goals=[],routine=[],checks=[],duties=[],months={},answered=0}){
 const m=roster.filter(s=>s.gender==='m').length,f=roster.filter(s=>s.gender==='f').length,L=[`${year}학년도 ${className||'우리 반'} 학급경영계획`,'','1. 학급 실태',`  가. 학생 수: ${roster.length}명${m+f===roster.length&&roster.length?`(남 ${m}명, 여 ${f}명)`:''}`];
 const s=SCALES.filter(([k])=>values['s:'+k]!=null),li=['나','다','라','마'];let i=0;
 if(s.length){L.push(`  ${li[i++]}. 학급 설문(${answered}명 응답, 4점 만점)`);s.forEach(([k,l])=>L.push(`    - ${l}: ${values['s:'+k]}점`));}
 const w=[['check','생활 체크 실천율'],['write','글쓰기 제출률']].filter(([k])=>values[k]!=null);
 if(w.length)L.push(`  ${li[i++]}. 최근 4주 생활: ${w.map(([k,l])=>l+' '+values[k]+'%').join(', ')}`);
 L.push(`  ${li[i++]}. 학급의 좋은 점과 도울 점: [확인 필요: 선생님이 본 학급의 모습]`,'','2. 학급 운영 방향',`  가. 급훈: ${motto||'[확인 필요: 급훈]'}`,'  나. 운영 목표');
 if(goals.length)goals.forEach((g,n)=>{const x=metric(g.metric);L.push(`    ${n+1}) ${g.text}${x&&g.base!=null?` (${x.label} ${show(x,g.base)}${g.target!=null&&g.target!==''?' → '+show(x,g.target):''})`:''}`);});else L.push('    [확인 필요: 운영 목표]');
 L.push('','3. 중점 운영 내용',`  가. 매주 하는 활동: ${routine.join(', ')||'[확인 필요: 매주 하는 활동]'}`,`  나. 생활 습관: ${checks.join(', ')||'[확인 필요: 생활 습관 지도]'}`,`  다. 학급 역할: ${duties.join(', ')||'[확인 필요: 1인 1역]'}`,'','4. 생활 지도와 상담','  가. 학생 상담: [확인 필요: 상담 시기와 방법]','  나. 학부모 상담과 소통: [확인 필요: 상담 주간과 연락 방법]','  다. 안전과 학교폭력 예방: [확인 필요: 교육 시기]','','5. 월별 계획');
 [3,4,5,6,7,8,9,10,11,12,1,2].forEach(n=>L.push(`  ${n}월: ${(months[n]||[]).join(', ')||'[확인 필요: '+n+'월 활동]'}`));
 L.push('','6. 평가와 환류','  가. 학기말에 위 목표를 같은 자료(설문, 생활 체크, 관찰 기록)로 다시 살펴보고 다음 학기 계획에 반영한다.','끝.');
 return L.join('\n');
}
/* 학기말: 처음과 지금을 나란히 */
function resultText({year,className='',goals=[],values={},today}){
 const L=[`${year}학년도 ${className||'우리 반'} 학급경영 결과`,'',`1. 목표별 결과 (${today} 기준)`];
 goals.forEach((g,i)=>{const m=metric(g.metric),now=m?values[g.metric]:null,j=judge(g,now);L.push(`  ${i+1}) ${g.text}`);if(m)L.push(`    - ${m.label}: 처음 ${show(m,g.base)}, 지금 ${show(m,now)}${g.target!=null&&g.target!==''?', 목표 '+show(m,g.target):''} (${j.text})`);L.push(`    - 되돌아보기: ${g.note||'[확인 필요: 한 일과 달라진 점]'}`);});
 if(!goals.length)L.push('  [확인 필요: 운영 목표]');
 L.push('','2. 다음 학기(학년)에 이어 갈 점','  [확인 필요: 이어 갈 점]','끝.');return L.join('\n');
}

/* ── 학기말 정리 ── texts: [{subj,entries:{번호:{text}}}], records: {번호:{fields}}, fields: [{key,label}] */
function finish({roster,items=[],rounds=[],texts=[],records={},fields=[]}){
 const subs=[...new Set(items.map(i=>i.subj))];
 return roster.map(s=>{
  const written=subs.filter(x=>{const e=texts.find(t=>t.subj===x)?.entries?.[s.num];return e&&!e.del&&String(e.text||'').trim()&&(!e.nm||e.nm===s.name);});
  const marked=new Set(items.filter(i=>E.itemEvidence(i,rounds,s)).map(i=>i.subj)),f=records[s.num]?.fields||{},done=fields.filter(x=>String(f[x.key]||'').trim());
  return {num:s.num,name:s.name,written:written.length,subjects:subs.length,noMark:subs.filter(x=>!marked.has(x)),fields:done.length,fieldsAll:fields.length,missing:fields.filter(x=>!done.includes(x)).map(x=>x.label)};
 });
}

/* ── 학부모 상담 자료 ── 다른 학생의 이름은 '친구'로 바꾼다. 학생이 상담에서 한 말은 넣지 않는다 */
function hideOthers(text,roster,num){
 let t=String(text||'');const me=roster.find(s=>s.num===num),mine=String(me?.name||''),given=n=>n.length>=3?n.slice(1):'';
 roster.filter(s=>s.num!==num&&s.name&&s.name!==mine).map(s=>s.name).sort((a,b)=>b.length-a.length).forEach(n=>{t=t.split(n).join('친구');});
 roster.filter(s=>s.num!==num).map(s=>given(s.name)).filter(g=>g&&g!==given(mine)&&!mine.includes(g)).forEach(g=>{t=t.replace(new RegExp('(^|[^가-힣])'+g+'(?=이?(?:가|는|를|와|랑|의|에게|한테|도|야|아|,|·|\\s|$))','g'),'$1친구');});
 return t.replace(/친구(?:이)(?=[가는를와랑의도])/g,'친구').replace(/친구(과|은|을)(?![가-힣])/g,(_,p)=>'친구'+({과:'와',은:'는',을:'를'})[p]);
}
/* {student, roster, evals:[{subj,text}], good:[{date,text}], talk:[{date,text}], exams:[{date,name,score}], writes, checks:{done,all}} */
function meetingText({student,roster,evals=[],good=[],talk=[],exams=[],writes=0,checks=null,today}){
 const hide=t=>hideOthers(String(t||'').replace(/\s+/g,' ').trim(),roster,student.num),md=d=>Number(d.slice(5,7))+'월 '+Number(d.slice(8,10))+'일',L=[`${student.num}번 ${student.name} 학부모 상담 자료 (${today})`,'','1. 학교생활에서 좋았던 점'];
 good.length?good.slice(0,5).forEach(x=>L.push(`  - ${md(x.date)}: ${hide(x.text)}`)):L.push('  - [확인 필요: 좋았던 점]');
 L.push('','2. 배움');evals.length?evals.forEach(x=>L.push(`  - ${x.subj}: ${hide(x.text)}`)):L.push('  - [확인 필요: 과목별 배움]');
 if(exams.length)L.push('  - 시험: '+exams.slice(0,5).map(x=>`${x.name} ${x.score}점`).join(', '));if(writes)L.push(`  - 글쓰기: ${writes}편 제출`);
 L.push('','3. 생활 습관');L.push(checks&&checks.all?`  - 생활 체크 ${checks.all}번 가운데 ${checks.done}번 실천`:'  - [확인 필요: 생활 습관]');
 L.push('','4. 함께 이야기할 점');talk.length?talk.slice(0,5).forEach(x=>L.push(`  - ${md(x.date)}: ${hide(x.text)}`)):L.push('  - [확인 필요: 가정과 함께 도울 점]');
 L.push('','5. 가정에 여쭐 것','  - 집에서 요즘 즐겨 하는 것과 걱정되는 점','  - 학교에 바라는 점');return L.join('\n');
}
return {SCALES,METRICS,metric,whenRange,evalsToday,checkDays,missedChecks,timeline,checkWeeks,weekReview,measure,suggestGoals,judge,show,planText,resultText,finish,hideOthers,meetingText,monday,day};
});
