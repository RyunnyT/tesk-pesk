/* 1년 흐름도 2단계 「먼저 알려 주기」의 계산: 이번에 시작할 일, 빠졌을지 모르는 일, 바쁜 주, 학교 일정이 바뀐 곳, 올해 사업 만들기, 작년 글을 올해 초안으로.
   화면도 저장도 없는 순수 계산이고 AI 를 쓰지 않는다. rows 는 FlowCore.plan 의 결과에 {name, title} 을 더한 것. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./work-core.js'),require('./flow-core.js'));else root.FlowRemind=factory(root.WorkCore,root.FlowCore);})(typeof window!=='undefined'?window:globalThis,function(W,C){
'use strict';
const {add,gap}=W,flat=s=>String(s||'').replace(/\s+/g,''),md=C.md,mdw=C.mdw;
const wd=d=>new Date(d+'T00:00:00Z').getUTCDay(),monday=d=>add(d,-((wd(d)+6)%7));
/* 며칠 전부터 알리나. 기안은 작년에 올린 그 주, 계획 문서가 없는 행사는 2주 전 */
const AHEAD={draft:7,due:7,apply:7,train:7,event:14},LATE=7,MISS=45;
const batchim=w=>{const c=String(w||'').replace(/[^가-힣0-9A-Za-z]+$/,'').slice(-1),n=c.charCodeAt(0);return n>=0xAC00&&n<=0xD7A3?(n-0xAC00)%28>0:/[013678LMNRlmnr]/.test(c);};
const eul=w=>w+(batchim(w)?'을':'를'),iga=w=>w+(batchim(w)?'이':'가');
const ago=(d,today)=>{const n=+today.slice(0,4)-+d.slice(0,4);return n<=0?'지난':n===1?'작년':n===2?'재작년':d.slice(0,4)+'년';};
/* 오늘에서 본 날짜: 오늘, 내일, 이번 주, 다음 주, 지난주 */
function when(d,today){
 const n=gap(today,d);if(n===0)return '오늘';if(n===1)return '내일';if(n===-1)return '어제';
 const w=gap(monday(today),monday(d))/7;return w===0?'이번 주':w===1?'다음 주':w===-1?'지난주':n<0?-n+'일 전':n+'일 뒤';
}
const topicsOf=w=>[...new Set([...(w.topics||'').split(' '),W.topicOf(w.name)].filter(Boolean))];
/* 이 업무로 올해 이미 만든 사업. 흐름도에서 시작한 것이면 바로 알고, 아니면 이름과 만든 날로 견준다 */
function jobOf(w,y,jobs,near){
 return jobs.find(j=>j.flow===w.id)||jobs.find(j=>{if(j.flow)return false;const d=j.doneAt||j.due||j.created||'';return d&&W.schoolYear(d)===y&&(!near||Math.abs(gap(d,near))<=150)&&topicsOf(w).some(t=>W.sameWork(t,j.topic||W.topicOf(j.title)));})||null;
}
/* 이미 한 일인가: 「했어요」를 눌렀거나, 사업의 할 일을 마쳤거나, 올해 쓴 문서가 있거나 */
function doneBy(r,{w,y,jobs=[],files=[]}){
 const i=r.item;if(i.did)return '했다고 표시하셨어요';
 if(jobs.some(j=>(j.tasks||[]).some(t=>t.fl===r.id&&t.done)))return '사업에서 마쳤어요';
 if(i.kind==='draft'&&i.year===y&&i.old)return '올해 문서가 있어요';
 if(i.kind==='draft'){const mine=[flat(w.name+(i.what||'')),flat(i.what),...topicsOf(w)].filter(t=>t&&t.length>=3);
  if(files.some(f=>f.date&&W.schoolYear(f.date)===y&&gap(f.date,r.date)<=60&&gap(r.date,f.date)<=60&&mine.some(t=>W.sameWork(t,f.topic||''))))return '올해 문서가 보관함에 있어요';}
 return '';
}
function sayOne(r,today,rows){
 const i=r.item,what=r.title,w=when(r.date,today),day=mdw(r.date),a=r.anchor&&rows.find(x=>x.id===r.anchor);
 if(!i.old)return {did:'',now:`${w}, ${day}에 할 일로 적어 두셨어요.`};
 const y=ago(i.old,today);
 if(i.kind==='draft'){
  const n=a?gap(i.old,a.item.old):0,did=a&&n>0?`${y}에는 ${a.title===r.name?r.name:a.title} ${n}일 전에 올렸어요.`:a&&n<0?`${y}에는 ${a.title} 뒤 ${-n}일 만에 올렸어요.`:`${y}에는 ${md(i.old)}에 올렸어요.`;
  return {did,now:gap(today,r.date)<0?`올해는 ${day}쯤이 올릴 때였어요.`:`${w}에 올릴 때예요(${day}).`};
 }
 if(i.kind==='due'||i.kind==='apply'){const v=i.kind==='due'?'냈어요':'신청했어요';return {did:`${y}에는 ${md(i.old)}까지 ${v}.`,now:r.ok?`${w}, ${day}까지예요.`:`올해는 ${day}쯤이에요.`+(r.check?' 새 공문에서 날짜를 확인해 주세요.':'')};}
 if(i.kind==='event'&&r.lone)return {did:`${y}에는 ${md(i.old)}에 했어요.`,now:`올해는 ${day}${r.ok?'예요':'쯤이에요'}. 준비를 시작할 때예요.`};
 return {did:`${y}에는 ${md(i.old)}에 했어요.`,now:`${w}, ${day}${r.ok?'예요':'쯤이에요'}.`};
}
/* 올해 챙길 것인가: 맡지 않은 업무, 뺀 일정, 쉬어 가기로 한 업무는 아니다 */
const wanted=(r,w)=>!!w&&!w.off&&!w.skip&&!r.item.hid&&!r.dup&&r.g!=='once'&&r.item.kind!=='etc';
/* 업무마다 한 줄로 묶어 이번에 할 일을 고른다.
   {now:[이번에 시작할 일], miss:[작년 이맘때 했는데 표시가 없는 일], next:[그다음 할 일 몇 개]} */
function remind({y,rows=[],works=new Map(),jobs=[],files=[],today}){
 const now=new Map(),miss=[],next=[],live=rows.filter(r=>wanted(r,works.get(r.item.w)));
 live.forEach(r=>{
  const i=r.item,w=works.get(i.w),n=gap(today,r.date),plans=live.filter(x=>x.item.kind==='draft'&&(x.anchor===r.id||x.item.w===i.w&&x.date<r.date&&gap(x.date,r.date)<=90));
  const lone=i.kind==='event'&&!plans.length,x={...r,lone},job=jobOf(w,y,jobs,r.date);
  if(doneBy(r,{w,y,jobs,files}))return;
  if(job)return;   // 사업을 시작했으면 할 일과 마감은 사업이 알려 준다
  const ahead=i.kind==='event'&&!lone?7:AHEAD[i.kind]??7;
  if(i.kind==='event'&&n<0)return;   // 지난 행사는 묻지 않는다
  if(n>ahead){next.push(x);return;}
  if(n<-LATE){if(n>=-MISS)miss.push({...x,left:n,say:sayOne(x,today,rows)});return;}
  if(w.nap&&w.nap>today)return;
  const g=now.get(w.id)||{id:w.id,y,name:w.name,g:w.g||'',rows:[]};g.rows.push({...x,left:n,say:sayOne(x,today,rows)});now.set(w.id,g);
 });
 const R={draft:0,due:1,apply:1,train:2,event:3},list=[...now.values()].map(g=>{g.rows.sort((a,b)=>a.date.localeCompare(b.date)||R[a.item.kind]-R[b.item.kind]);g.at=g.rows[0].date;g.left=g.rows[0].left;const e=rows.find(r=>r.item.w===g.id&&r.item.kind==='event'&&!r.item.hid&&!r.dup&&r.date>=g.at);g.event=e?{date:e.date,title:e.title}:null;return g;});
 return {now:list.sort((a,b)=>a.at.localeCompare(b.at)),miss:miss.sort((a,b)=>b.date.localeCompare(a.date)),next:next.sort((a,b)=>a.date.localeCompare(b.date)).slice(0,5)};
}

/* ── 바쁜 주 ── 내 일이 네 개 이상이거나, 세 개이면서 학교 행사도 있는 주 */
const sameEvent=(a,b)=>W.alike(flat(a).replace(/\(.*?\)/g,''),flat(b).replace(/\(.*?\)/g,''))>=.7;
function busyWeeks({rows=[],school=[],works=new Map()}){
 const wk=new Map(),of=d=>{const k=monday(d);if(!wk.has(k))wk.set(k,{from:k,to:add(k,4),mine:[],school:[]});return wk.get(k);};
 rows.filter(r=>wanted(r,works.get(r.item.w))).forEach(r=>of(r.date).mine.push(r));
 school.filter(s=>!s.item.hid&&/^(event|exam)$/.test(s.item.kind)).forEach(s=>{let d=s.date;const end=s.to||s.date,seen=new Set();while(d<=end&&seen.size<60){const k=monday(d);if(!seen.has(k)&&wk.has(k)&&!wk.get(k).mine.some(m=>sameEvent(m.name,s.title)))wk.get(k).school.push(s);seen.add(k);d=add(d,1);}});
 return [...wk.values()].filter(w=>w.mine.length>=4||w.mine.length>=3&&w.school.length).sort((a,b)=>a.from.localeCompare(b.from));
}
const NTH=['첫째','둘째','셋째','넷째','다섯째','여섯째'];
/* "5월 둘째 주": 그 주 수요일이 든 달로 센다 */
const weekName=from=>{const w=add(from,2),first=monday(w.slice(0,8)+'01'),n=gap(wd(w.slice(0,8)+'01')>3||wd(w.slice(0,8)+'01')===0?add(first,7):first,from)/7;return +w.slice(5,7)+'월 '+NTH[n]+' 주';};
/* 내 행사·연수·제출일과 겹친 학교 행사 */
function clash(r,school=[]){
 if(!/^(event|train|due|apply)$/.test(r.item.kind))return [];const end=r.to||r.date;
 return school.filter(s=>!s.item.hid&&/^(event|exam)$/.test(s.item.kind)&&s.date<=end&&(s.to||s.date)>=r.date&&!sameEvent(s.title,r.name)&&!sameEvent(s.title,r.title)).map(s=>s.title);
}

/* ── 새 학사일정·월중·주간 행사계획과 견주기 ──
   old: 저장된 학교 일정 [{id,date,to,what,cal,memo,own,hid}], items: 새로 읽은 것 [{date,to,what,kind}]
   그 표가 맡은 날만 본다. 한 달 치 표이면 그 달, 주간 표이면 그 주, 한두 줄만 걸친 달은 적힌 날만 */
function scope(items,weekly){
 const m=new Map();items.forEach(i=>{const k=i.date.slice(0,7);(m.get(k)||m.set(k,[]).get(k)).push(i.date);});const all=items.length,out=[];
 m.forEach((ds,k)=>{ds.sort();const a=ds[0],b=ds[ds.length-1];if(weekly)out.push([monday(a),add(monday(b),6)]);else if(ds.length>=5||ds.length*10>=all*4)out.push([k+'-01',k+'-31']);else out.push([a,b]);});return out;
}
const isWeekly=name=>/주간|주중|주별|\d\s*주(차)?(?![가-힣]*년)/.test(String(name||''))&&!/월중|월간|연간/.test(String(name||''));
function calDiff(old,items,{name='',weekly=isWeekly(name)}={}){
 const part=new Set(items.map(i=>i.date.slice(0,7))).size<6,sc=scope(items,weekly),inside=d=>sc.some(([a,b])=>a<=d&&d<=b),used=new Set(),fresh=[],moved=[];
 items.forEach(i=>{const x=old.find(o=>!used.has(o.id)&&o.date===i.date&&o.what===i.what)||old.find(o=>!used.has(o.id)&&o.date===i.date&&sameEvent(o.what,i.what));if(x)used.add(x.id);else fresh.push(i);});
 const gone=old.filter(o=>!o.hid&&!used.has(o.id)&&o.cal&&inside(o.date));   // 선생님이 뺀 일정은 다시 넣지도, 지웠다고 알리지도 않는다
 const add1=[];fresh.forEach(i=>{const k=gone.findIndex(o=>sameEvent(o.what,i.what)&&Math.abs(gap(o.date,i.date))<=45);if(k>=0){const o=gone.splice(k,1)[0];moved.push({id:o.id,what:i.what,from:o.date,date:i.date,to:i.to||'',kind:i.kind,keep:!!(o.memo||o.own)});}else add1.push(i);});
 /* 한 달·한 주 치 계획에 방학식이나 쉬는 날이 안 적혔다고 없어진 것은 아니다 */
 return {add:add1,moved,del:gone.filter(o=>!o.memo&&!o.own&&(!part||!o.kind||o.kind==='event')).map(o=>({id:o.id,what:o.what,date:o.date,to:o.to||'',kind:o.kind||'event'})),first:!old.some(o=>o.cal)};
}
/* 저장해 두었다가 확인할 때까지 보일 짧은 글. 제목은 부르는 쪽에서 이름을 가린 것 */
const diffLines=d=>[...d.moved.map(x=>({t:'move',what:x.what,from:x.from,date:x.date})),...d.add.map(x=>({t:'add',what:x.what,date:x.date})),...d.del.map(x=>({t:'del',what:x.what,date:x.date,to:x.to,kind:x.kind}))].sort((a,b)=>a.date.localeCompare(b.date));
const sayDiff=x=>x.t==='move'?`「${x.what}」 ${mdw(x.from)} → ${mdw(x.date)}`:x.t==='add'?`새로 생김: 「${x.what}」 ${mdw(x.date)}`:`표에서 빠짐: 「${x.what}」 ${mdw(x.date)}`;

/* ── 흐름도에서 올해 사업으로 ── 작년 사업이 있으면 그 할 일을 이어받고, 흐름도의 날짜를 붙인다 */
function jobFrom({work,y,rows,prev=null,today}){
 const mine=rows.filter(r=>r.item.w===work.id&&!r.item.hid&&!r.dup&&r.item.kind!=='etc').sort((a,b)=>a.date.localeCompare(b.date)),V={draft:' 올리기',due:' 내기',apply:' 신청하기',event:'',train:''};
 const name=r=>{const t=r.title,v=V[r.item.kind];return !v||/(제출|신청|기안|올리기|내기|보고)$/.test(t)?t:t+v;};
 const tasks=mine.map(r=>({id:W.uid('t'),t:name(r).slice(0,80),due:r.date,done:r.item.did||'',prev:r.item.old||'',fl:r.id,fd:r.date}));
 const base=prev?W.copyJob(prev,today):{...W.newJob({title:work.name,today}),...(mine.length>1?{tasks:[]}:{})};
 const rest=(base.tasks||[]).filter(t=>!tasks.some(x=>W.alike(flat(x.t),flat(t.t))>=.7)),ev=mine.filter(r=>r.item.kind==='event').pop(),memo=[base.memo,...mine.map(r=>r.item.memo&&r.title+': '+r.item.memo)].filter(Boolean).join('\n');
 return {...base,title:prev?prev.title:work.name,due:ev?.date||mine[mine.length-1]?.date||'',tasks:[...tasks,...rest],memo,flow:work.id,fy:y};
}
/* 흐름도의 날짜를 고치면 사업의 할 일도 따라간다. 선생님이 사업에서 직접 고친 날짜(fd 와 다름)는 두고, 마친 일도 둔다 */
function follow(job,rows){
 let n=0;const at=new Map(rows.map(r=>[r.id,r])),tasks=(job.tasks||[]).map(t=>{const r=t.fl&&at.get(t.fl);if(!r||t.done||t.due!==t.fd||r.date===t.fd)return t;n++;return {...t,due:r.date,fd:r.date};});
 if(!n)return null;const old=(job.tasks||[]).find(t=>t.fl&&t.due===job.due&&t.due===t.fd),now=old&&tasks.find(t=>t.id===old.id);return {tasks,...(now?{due:now.due}:{}),n};
}

/* ── 작년 글을 올해 초안으로 ── 학년도는 올해로 바꾸고, 해가 적힌 작년 날짜와 요일이 붙은 날짜는 확인할 곳으로 남긴다 */
function carry(text,{from,to}){
 let s=String(text||'').replace(/\r/g,'').replace(/[ \t]+\n/g,'\n').replace(/\n{3,}/g,'\n\n').trim();const n=to-from;if(!s||!n)return s;
 const mark=x=>`[확인 필요: 작년 ${x.trim()}]`;
 s=s.replace(/(?<!\d)((?:20)?\d\d)\s*[.\-\/년]\s*\d{1,2}\s*[.\-\/월]\s*\d{1,2}(?!\d)\s*[일.]?(?:\s*\([월화수목금토일]\))?/g,(m,y)=>{const v=y.length===2?2000+ +y:+y;return v===from||v===from+1?mark(m)+(/\s$/.test(m)?' ':''):m;});
 s=s.replace(/(?<![\d:：작년.] ?)(\d{1,2}\s*(?:월\s*\d{1,2}\s*일|[.\/]\s*\d{1,2}\s*\.?))\s*(\([월화수목금토일]\))/g,m=>mark(m));
 s=s.replace(/(?<!\d)(20\d\d)(\s*(?:학년도|년도|년)|\.\s*3\.?\s*~)/g,(m,y,r)=>+y===from?to+r:+y===from+1?(to+1)+r:m);
 return s;
}
return {remind,busyWeeks,weekName,clash,calDiff,diffLines,sayDiff,isWeekly,jobFrom,follow,carry,when,monday,eul,iga,jobOf,doneBy,wanted,AHEAD,MISS};
});
