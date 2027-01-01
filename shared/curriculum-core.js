/* 교육과정의 뼈대 계산: 기준 시수, 수업일수, 기초시간표 → 1년 시간표, 시수 세기, 모자란 시수 맞추기.
   화면도 저장도 AI도 없는 순수 계산입니다(화면 = tesk-curriculum.js). 날짜는 'YYYY-MM-DD', 학년도는 3월에 시작합니다.
   1년 시간표는 저장하지 않고 늘 다시 만든다. 한 칸은 아래 차례로 정해지고, 앞의 것이 이긴다.
     손으로 고친 칸(chg) → 행사(evs) → 시수 맞추기(fit) → 기초시간표(base)
   칸 열쇠는 '2026-03-05|3'(날짜|교시). */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./flow-core.js'));else root.CurriculumCore=factory(root.FlowCore);})(typeof window!=='undefined'?window:globalThis,function(F){
'use strict';
const pad=n=>String(n).padStart(2,'0'),wd=d=>new Date(d+'T00:00:00Z').getUTCDay(),add=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
const sum=a=>a.reduce((x,y)=>x+(+y||0),0),flat=s=>String(s??'').replace(/\s+/g,'');
const DAYS=['월','화','수','목','금'],MAXP=8,CH='창체',OWN='학교자율시간',AREAS=['자율·자치','동아리','진로'];

/* ── 기준 시수 ── 교육부 고시 제2022-33호 [별책 1] 초·중등학교 교육과정 총론 17쪽 <표 1>. 두 학년을 합친 시간이다(2027-01-01 원문 확인) */
const STD={
 1:{groups:[[['국어'],482],[['수학'],256],[['바른 생활'],144],[['슬기로운 생활'],224],[['즐거운 생활'],400],[[CH],238]],total:1744},
 3:{groups:[[['국어'],408],[['사회','도덕'],272],[['수학'],272],[['과학'],204],[['체육'],204],[['음악','미술'],272],[['영어'],136],[[CH],204]],total:1972},
 5:{groups:[[['국어'],408],[['사회','도덕'],272],[['수학'],272],[['과학','실과'],340],[['체육'],204],[['음악','미술'],272],[['영어'],204],[[CH],204]],total:2176}
};
const KEEP=['체육','음악','미술'];   // 기준보다 줄일 수 없는 교과(총론 18쪽 1)-다))
const stdOf=g=>STD[g<3?1:g<5?3:5];
/* 한 교과군 안에서 흔히 나누는 비율(한 주 시간). 선생님이 고친다 */
const SPLIT={사회:3,도덕:1,과학:3,실과:2,음악:2,미술:2};
const subjects=g=>[...stdOf(g).groups.flatMap(x=>x[0]),...(g>=3?[OWN]:[])];
const SHORT={국어:'국',사회:'사',도덕:'도',수학:'수',과학:'과',실과:'실',체육:'체',음악:'음',미술:'미',영어:'영','바른 생활':'바','슬기로운 생활':'슬','즐거운 생활':'즐',[CH]:'창','자율·자치':'자율',동아리:'동아',진로:'진로',[OWN]:'학교'};
const isCh=s=>s===CH||AREAS.includes(s),root=s=>isCh(s)?CH:s;
/* 학년을 고르면 채워 주는 첫 시수: 두 해 기준의 절반을 두 학기로 나눈다. 창체 영역은 학교마다 달라 나누지 않는다 */
function firstPlan(grade){
 const p={};stdOf(grade).groups.forEach(([ss,h])=>{const w=sum(ss.map(s=>SPLIT[s]||1));ss.forEach(s=>{const y=Math.round(h/2*(SPLIT[s]||1)/w);p[s]=[Math.ceil(y/2),Math.floor(y/2)];});});
 if(grade>=3)p[OWN]=[0,0];return p;
}
const year1=(plan,s)=>sum(plan[s]||[]),planTotal=(plan,sem)=>sum(Object.entries(plan||{}).filter(([s])=>!AREAS.includes(s)).map(([,v])=>sem?v[sem-1]:sum(v)));
/* 시수가 기준에 맞는지. 기준은 두 해를 합친 것이라 한 해는 그 절반과 견주어 알려만 준다 → [{t:'bad'|'warn'|'note', s, text}] */
function checkPlan(grade,plan){
 const std=stdOf(grade),out=[],own=year1(plan,OWN),total=planTotal(plan),half=std.total/2;
 if(total<half)out.push({t:'warn',s:'',text:`한 해 ${total}시간이에요. ${grade<3?'1~2':grade<5?'3~4':'5~6'}학년은 두 해에 적어도 ${std.total.toLocaleString('ko-KR')}시간이라, 절반인 ${half}시간보다 ${half-total}시간 적어요.`});
 std.groups.forEach(([ss,h])=>{
  const n=sum(ss.map(s=>year1(plan,s))),b=h/2,name=ss.join('·'),week=b/34*2,keep=KEEP.includes(ss[0]);   // week = 학기마다 1주씩, 한 해 두 주의 수업 시간
  if(keep&&n<b){
   if(own>0&&n>=b-week)out.push({t:'note',s:ss[0],text:`${name} ${n}시간은 기준의 절반 ${b}시간보다 적지만, 학교자율시간으로 학기마다 1주씩 뺀 만큼(${b-week}시간)까지예요.`});
   else out.push({t:'warn',s:ss[0],text:`${name} ${n}시간은 기준의 절반 ${b}시간보다 ${b-n}시간 적어요. 체육과 음악·미술은 기준보다 줄일 수 없어서, 두 해를 합쳐 ${h}시간이 되는지 확인해 주세요.`});
  }else if(!keep&&(n<b*.8||n>b*1.2)&&!(ss[0]==='영어'&&n>b))out.push({t:'warn',s:ss[0],text:`${name} ${n}시간은 기준의 절반 ${b}시간에서 20%를 넘게 ${n<b?'줄었어요':'늘었어요'}. 두 해를 합쳐 ${Math.round(h*.8)}~${Math.round(h*1.2)}시간이어야 해요.`});
  else if(ss[0]==='영어'&&n>b*1.2)out.push({t:'note',s:'영어',text:`영어 ${n}시간은 기준의 절반 ${b}시간보다 ${Math.round((n/b-1)*100)}% 많아요. 학교자율시간으로 더한 것인지 확인해 주세요.`});
 });
 [1,2].forEach(sem=>{const a=sum(AREAS.map(x=>plan[x]?.[sem-1])),c=+plan[CH]?.[sem-1]||0;if(a&&a!==c)out.push({t:'warn',s:CH,text:`${sem}학기 창체는 ${c}시간인데 영역을 더하면 ${a}시간이에요.`});});
 return out;
}

/* ── 수업일 ── */
/* marks: 흐름도와 같은 개학·방학식 날짜. 학기 = 개학한 날부터 방학식(종업식) 날까지 */
function terms(marks={}){
 const {open1,vac1,open2,vac2,open3,end}=marks,last=vac2||end||'',t=[[],[]];
 if(open1&&vac1&&open1<=vac1)t[0].push([open1,vac1]);
 if(open2&&last&&open2<=last)t[1].push([open2,last]);
 if(open3&&end&&vac2&&open3>vac2&&open3<=end)t[1].push([open3,end]);
 return t;
}
const needMarks=m=>[['open1','1학기 개학'],['vac1','여름방학식'],['open2','2학기 개학']].filter(([k])=>!m?.[k]).map(x=>x[1]).concat(m?.vac2||m?.end?[]:['겨울방학식(또는 종업식)']);
/* → [{d, w:0~4(월~금), sem:1|2}] */
function schoolDays({year,marks,days=[]}){
 const out=[];terms(marks).forEach((spans,i)=>spans.forEach(([a,b])=>{for(let d=a;d<=b;d=add(d,1)){const w=wd(d)-1;if(w<0||w>4||F.holiday(d)||days.some(x=>x.date<=d&&d<=(x.to||x.date)))continue;out.push({d,w,sem:i+1});}}));
 return out.sort((a,b)=>a.d.localeCompare(b.d));
}
const countDays=list=>[1,2].map(sem=>{const w=DAYS.map((_,i)=>list.filter(x=>x.sem===sem&&x.w===i).length);return {w,n:sum(w)};});

/* 학기의 수업일을 하루 늘리거나(n=1) 줄인다(n=-1): 1학기는 여름방학식, 2학기는 마지막 날(종업식 또는 겨울방학식)을 옮긴다.
   → 바꿀 날짜 {vac1:'…'} 또는 옮길 수 없으면 null */
function shiftEnd({year,marks,days=[]},sem,n){
 const key=sem===1?'vac1':marks.open3&&marks.end?'end':marks.vac2?'vac2':'end',now=marks[key],mine=schoolDays({year,marks,days}).filter(x=>x.sem===sem);if(!now||!mine.length)return null;
 let to='';
 if(n<0){if(mine.length<2)return null;to=mine[mine.length-2].d;}
 else{const stop=sem===1?marks.open2||(year+'-09-01'):(year+1)+'-03-01';for(let d=add(now,1);d<stop;d=add(d,1)){const w=wd(d);if(w&&w<6&&!F.holiday(d)&&!days.some(x=>x.date<=d&&d<=(x.to||x.date))){to=d;break;}}if(!to)return null;}
 const out={[key]:to};if(key==='vac2'&&marks.end&&!marks.open3)out.end=to;return out;
}
/* 한 학기의 시수 합계를 정하면 과목마다 비율대로 나눈다. 줄일 때 체육·음악·미술은 그대로 두고, 창체 영역은 창체를 따라간다 → 새 계획 또는 null */
function scalePlan(plan,sem,total){
 const i=sem-1,out=Object.fromEntries(Object.entries(plan).map(([s,v])=>[s,[+v[0]||0,+v[1]||0]])),all=Object.keys(out).filter(s=>!AREAS.includes(s)),now=sum(all.map(s=>out[s][i]));if(total===now)return out;
 const fixed=total<now?all.filter(s=>KEEP.includes(s)):[];
 const share=(list,goal)=>{const t=sum(list.map(s=>out[s][i]));if(!t||goal<0)return false;const x=list.map(s=>{const v=out[s][i]*goal/t;return {s,n:Math.floor(v),r:v-Math.floor(v)};});let left=goal-sum(x.map(o=>o.n));x.slice().sort((a,b)=>b.r-a.r).forEach(o=>{if(left>0){o.n++;left--;}});x.forEach(o=>{out[o.s][i]=o.n;});return true;};
 const area=AREAS.filter(a=>out[a]&&out[a][i]),whole=area.length&&sum(area.map(a=>out[a][i]))===out[CH]?.[i];
 if(!share(all.filter(s=>!fixed.includes(s)),total-sum(fixed.map(s=>out[s][i]))))return null;
 if(whole)share(area,out[CH][i]);return out;
}

/* ── 1년 시간표 ── */
const key=(d,p)=>d+'|'+p,inRange=(x,d)=>x.date<=d&&d<=(x.to||x.date);
/* base: [1학기, 2학기], 한 학기 = 요일 다섯 개 × 교시 과목 이름. hours: [[6,6,5,6,6],[…]]
   lens: [{date,to,n}|{date,to,by:-1}] 그날만 교시 수가 다른 날(뒤에 적은 것이 이긴다). evs: [{id,date,to,ps:[1,2],s,name}] s 가 비면 과목은 그대로 두고 이름만
   → [{d,w,sem,norm,cells:[{s,from,name,ev,base}]}] */
function build({days,base=[[],[]],hours=[[],[]],lens=[],evs=[],fit={},chg={}}){
 return days.map(x=>{
  const norm=+hours[x.sem-1]?.[x.w]||0,l=lens.filter(l=>inRange(l,x.d)).pop(),n=Math.max(0,Math.min(MAXP,l?(l.n!=null?+l.n:norm+(+l.by||0)):norm)),mine=evs.filter(e=>inRange(e,x.d)),cells=[];
  for(let p=1;p<=n;p++){
   const k=key(x.d,p),b=base[x.sem-1]?.[x.w]?.[p-1]||'',e=mine.filter(e=>e.ps.includes(p)).pop(),c={s:b,from:'base',base:b};
   if(fit[k]){c.s=fit[k];c.from='fit';}
   if(e){c.ev=e.id;c.name=e.name;if(e.s){c.s=e.s;c.from='ev';}}
   if(k in chg){c.s=chg[k];c.from='chg';}
   cells.push(c);
  }
  return {...x,norm,cells,evs:mine.map(e=>({id:e.id,name:e.name}))};
 });
}
/* → [{국어:94,…,'':빈 칸}, {…}] */
function tally(sched){const t=[{},{}];sched.forEach(x=>x.cells.forEach(c=>{t[x.sem-1][c.s]=(t[x.sem-1][c.s]||0)+1;}));return t;}
const have=(t,s)=>s===CH?sum([CH,...AREAS].map(x=>t[x])):t[s]||0,haveTotal=t=>sum(Object.entries(t).filter(([s])=>s).map(x=>x[1]));
/* 과목마다 계획과 시간표 견주기 → [{s, plan:[a,b], have:[a,b], diff:[a,b]}] 창체 영역은 계획에 적었거나 시간표에 있을 때만 */
function compare(plan,t,list){
 const row=(s,area)=>{const p=[0,1].map(i=>+plan[s]?.[i]||0),v=[0,1].map(i=>have(t[i],s));return {s,area:!!area,plan:p,have:v,diff:[v[0]-p[0],v[1]-p[1]]};};
 return list.flatMap(s=>s!==CH?[row(s)]:[row(s),...AREAS.filter(a=>sum(plan[a]||[])||t[0][a]||t[1][a]).map(a=>row(a,true))]);
}
/* 기초시간표의 주당 시간 */
const weekly=(base,hours)=>{const o={};(base||[]).forEach((d,w)=>d.slice(0,+hours?.[w]||0).forEach(s=>{o[s]=(o[s]||0)+1;}));return o;};

/* 창체 활동: 행사 가운데 창체로 넣은 것을 이름마다 모은다. 이름을 적은 동아리는 시간표의 동아리 시간을 모두 센다
   → [{name, cat:'auto'|'club'|'career'|'', date, dates, hours, evs:[행사 id]}] 수업이 없는 날뿐이면 hours 는 0 */
const AREA_CAT={'자율·자치':'auto',동아리:'club',진로:'career'};
function chActs({sched,evs=[],club=''}){
 const by=new Map(),id2=new Map(),get=(name,cat,date)=>{let o=by.get(name);if(!o){o={name,cat:cat||'',date:date||'',dates:[],hours:0,evs:[]};by.set(name,o);}return o;};
 evs.filter(e=>isCh(e.s)&&String(e.name||'').trim()).forEach(e=>{const o=get(e.name.trim(),AREA_CAT[e.s],e.date);if(!o.cat)o.cat=AREA_CAT[e.s]||'';if(e.date<o.date)o.date=e.date;o.evs.push(e.id);id2.set(e.id,o);});
 const c=String(club||'').trim();
 sched.forEach(x=>x.cells.forEach(v=>{const o=v.ev&&id2.get(v.ev)||(!v.ev&&c&&v.s==='동아리'?get(c,'club',x.d):null);if(!o||!isCh(v.s))return;o.hours++;if(!o.dates.includes(x.d))o.dates.push(x.d);}));
 by.forEach(o=>{if(o.dates[0]&&(!o.date||o.dates[0]<o.date))o.date=o.dates[0];});
 return [...by.values()].sort((a,b)=>a.date.localeCompare(b.date));
}

/* ── 시수 맞추기 ──
   from 날짜부터 기초시간표 그대로인 칸만 옮긴다. 행사, 손으로 고친 칸, 지난 날, lock(전담 과목)은 건드리지 않는다.
   남는 과목의 칸을 한 학기에 고르게 골라 모자란 과목에 넘긴다 → {fit:{열쇠:과목}, moved, lack:{1:{과목:n},2:{…}}} */
function balance({sched,plan,fit={},from='',lock=[]}){
 const out={},lack={1:{},2:{}};let moved=0;
 Object.entries(fit).forEach(([k,v])=>{if(k.slice(0,10)<from)out[k]=v;});
 [1,2].forEach(sem=>{
  const days=sched.filter(x=>x.sem===sem),got={},slots=[],dayOf=new Map();
  days.forEach(x=>{const cnt={};dayOf.set(x.d,cnt);x.cells.forEach((c,i)=>{
   const on=x.d>=from,tied=lock.includes(c.base),free=on&&(c.from==='base'||c.from==='fit')&&!c.ev&&!tied,s=free||on&&tied&&c.from==='fit'?c.base:c.s;if(on&&!free&&!tied&&c.from==='fit')out[key(x.d,i+1)]=c.s;got[s]=(got[s]||0)+1;cnt[root(s)]=(cnt[root(s)]||0)+1;if(free)slots.push({d:x.d,p:i+1,s});});});
  const need={};Object.entries(plan).forEach(([s,v])=>{need[s]=+v[sem-1]||0;});
  const areas=sum(AREAS.map(a=>need[a]));if(areas)need[CH]=Math.max(0,(need[CH]||0)-areas);else{need[CH]=Math.max(0,(need[CH]||0)-sum(AREAS.map(a=>got[a])));AREAS.forEach(a=>{need[a]=got[a]||0;});}
  lock.forEach(s=>{if(s in need&&(got[s]||0)>=need[s])need[s]=got[s]||0;});
  const want=Object.keys(need).map(s=>({s,q:need[s]-(got[s]||0),put:0})).filter(x=>x.q>0&&!lock.includes(x.s)),all=sum(want.map(x=>x.q));
  // 내놓을 칸: 빈 칸 먼저, 그다음 계획보다 많은 과목의 칸을 학기에 고르게
  const give=slots.filter(x=>!x.s),spare=[...new Set(slots.map(x=>x.s))].filter(Boolean).map(s=>({s,mine:slots.filter(x=>x.s===s),k:0})).map(o=>({...o,k:Math.min(o.mine.length,Math.max(0,(got[o.s]||0)-(need[o.s]||0)))}));
  let left=Math.max(0,all-give.length);const many=sum(spare.map(o=>o.k));
  // 남는 칸이 모자란 시간보다 많으면 많이 남는 과목부터 내놓는다
  if(many>left){const cut=spare.map(o=>({...o,take:0}));while(left>0){const o=cut.filter(o=>o.take<o.k).sort((a,b)=>(b.k-b.take)-(a.k-a.take))[0];o.take++;left--;}cut.forEach(o=>{spare.find(x=>x.s===o.s).k=o.take;});}
  spare.forEach(o=>{for(let i=0;i<o.k;i++)give.push(o.mine[Math.floor((i+.5)*o.mine.length/o.k)]);});
  give.sort((a,b)=>a.d.localeCompare(b.d)||a.p-b.p);
  // 칸이 모자라면 많이 모자란 과목부터 한 시간씩 덜어, 한 과목에 몰리지 않게 남긴다
  let over=all-give.length;while(over>0){const o=want.filter(x=>x.q>0).sort((a,b)=>b.q-a.q)[0];if(!o)break;o.q--;lack[sem][o.s]=(lack[sem][o.s]||0)+1;over--;}
  give.forEach(x=>{
   const cnt=dayOf.get(x.d),o=want.filter(w=>w.put<w.q).map(w=>({w,v:(w.put+.5)/w.q+(cnt[root(w.s)]||0)*.25})).sort((a,b)=>a.v-b.v)[0]?.w;if(!o)return;
   o.put++;cnt[root(x.s)]--;cnt[root(o.s)]=(cnt[root(o.s)]||0)+1;x.to=o.s;});
  // 같은 과목이 하루에 세 번 들어간 날은 다른 날과 맞바꾼다
  give.filter(x=>x.to).forEach(x=>{const c=dayOf.get(x.d),r=root(x.to);if(c[r]<3)return;const y=give.find(y=>{if(!y.to||y.d===x.d||root(y.to)===r)return false;const e=dayOf.get(y.d);return (e[r]||0)<2&&(c[root(y.to)]||0)<2;});if(!y)return;
   const e=dayOf.get(y.d),q=root(y.to);c[r]--;c[q]=(c[q]||0)+1;e[q]--;e[r]=(e[r]||0)+1;[x.to,y.to]=[y.to,x.to];});
  give.forEach(x=>{if(x.to&&x.to!==x.s){out[key(x.d,x.p)]=x.to;moved++;}});
 });
 return {fit:out,moved,lack};
}

/* ── 기초시간표 읽기 ── 월~금이 가로로 놓이고 줄마다 교시가 적힌 표 → [{base:[5][교시], hours:[5]}] (학기가 둘이면 둘) */
const NAMES=[[/^국(어)?/,'국어'],[/^사(회)?$/,'사회'],[/^도(덕)?$/,'도덕'],[/^수(학)?$/,'수학'],[/^과(학)?$/,'과학'],[/^실(과)?$/,'실과'],[/^체(육)?$/,'체육'],[/^음(악)?$/,'음악'],[/^미(술)?$/,'미술'],[/^영(어)?$/,'영어'],[/^바(생|른생활)?$/,'바른 생활'],[/^슬(생|기로운생활)?$/,'슬기로운 생활'],[/^즐(생|거운생활)?$/,'즐거운 생활'],[/^(자율|자치|자)/,'자율·자치'],[/^(동아리|동)/,'동아리'],[/^진(로)?/,'진로'],[/^(창체|창의적?체험활동|창)$/,CH],[/^(A|학교자율시간|학자)$/,OWN]];
function subjectIn(v){const s=flat(String(v??'').trim().split('\n')[0]).replace(/\(.*$/,'').replace(/[\[\]<>]/g,'');return s?NAMES.find(([re])=>re.test(s))?.[1]||'':'';}
function readTimetable(tables){
 const out=[];
 (tables||[]).forEach(t=>{
  const R=t.rows.map(r=>r.map(c=>String(c??'').trim()));
  R.forEach((r,hi)=>{
   const cols=DAYS.map(d=>r.findIndex(c=>c===d||c===d+'요일'));if(cols.some(c=>c<0))return;
   const base=DAYS.map(()=>[]);let last=0;
   for(const row of R.slice(hi+1)){if(DAYS.every(d=>row.some(c=>c===d||c===d+'요일')))break;
    const p=+(row.slice(0,Math.min(...cols)).map(c=>flat(c).match(/^(\d)(교시)?/)).find(Boolean)||[])[1]||0;if(!p||p>MAXP||p<=last)continue;last=p;
    cols.forEach((c,w)=>{base[w][p-1]=subjectIn(row[c]);});}
   const hours=base.map(b=>{let n=0;b.forEach((s,i)=>{if(s)n=i+1;});return n;});
   if(sum(hours)>=15)out.push({base:base.map((b,w)=>Array.from({length:hours[w]},(_,i)=>b[i]||'')),hours});
  });
 });
 return out.slice(0,2);
}
/* ── 시수표 읽기 ── 줄마다 과목, 칸마다 학기가 적힌 표 → {plan:{과목:[1학기,2학기]}, half:한 해 시간만 있어 반으로 나눔} 또는 null
   머리줄이 여러 줄이거나(학년 > 학기 > 증감·본교) 두 학년이 한 표에 있어도 grade 의 칸을 찾는다 */
function readPlanTable(tables,grade){
 const num=v=>{const m=flat(v).replace(/,/g,'').match(/^[^\d+\-−±]*(\d{1,4})(?!\d|학|교시|월|일|주)/);return m?+m[1]:null;},GR=/([1-6])학년(?!군|도)/g;let best=null;
 (tables||[]).forEach(t=>{
  const R=(t.rows||[]).map(r=>r.map(c=>String(c??'').trim())),labelOf=r=>{let s='',at=-1;for(let i=0;i<Math.min(r.length,6);i++){if(num(r[i])!=null)break;const v=/^국가/.test(flat(r[i]))?'':subjectIn(r[i]);if(v){s=v;at=i;}}return {s,at};},isRow=r=>{const l=labelOf(r);return l.s&&r.slice(l.at+1).filter(c=>num(c)!=null).length>=1;};
  const first=R.findIndex(isRow);if(first<1||R.filter(isRow).length<3)return;
  const head=Array.from({length:Math.max(...R.map(r=>r.length))},(_,c)=>[...new Set(R.slice(0,first).map(r=>flat(r[c])).filter(x=>x&&x.length<40))].join('|')),grades=h=>[...h.matchAll(GR)].map(m=>+m[1]),many=head.some(h=>grades(h).length);
  const mine=head.map((h,i)=>({h,i})).filter(({h})=>h&&(!many||grades(h).includes(+grade))&&!/증감|증배|순증|기준|비고|과목|교과|구분|차이|주당|시간표/.test(h.replace(/교과편제/g,''))),rank=h=>(/본교|편성|최종|운영|배당/.test(h)?2:0)+(/순수|감축|연계/.test(h)?-2:0),pick=re=>mine.filter(({h})=>re.test(h)).sort((a,b)=>rank(b.h)-rank(a.h)||a.i-b.i)[0]?.i;
  const a=pick(/1학기/),b=pick(/2학기/),y=a==null||b==null?pick(/(^|\|)(계|합계|연간|총계|본교|편성시수|한해|시수|최종편성시수|연간시수|시간)(\||$)/)??mine.find(({h})=>many&&grades(h).includes(+grade))?.i:null;if((a==null||b==null)&&y==null)return;
  const plan={};R.slice(first).forEach(r=>{const {s}=labelOf(r);if(!s||/소계|합계|총계/.test(r.slice(0,4).map(flat).join('|'))&&s!==CH)return;const v=y==null?[num(r[a]),num(r[b])]:(n=>n==null?[null,null]:[Math.ceil(n/2),Math.floor(n/2)])(num(r[y]));if(v[0]==null&&v[1]==null||plan[s])return;plan[s]=v.map(n=>Math.min(400,n||0));});
  const ar=AREAS.filter(x=>plan[x]);if(!plan[CH]&&ar.length)plan[CH]=[0,1].map(i=>sum(ar.map(x=>plan[x][i])));
  const ok=subjects(+grade),n=Object.keys(plan).filter(s=>ok.includes(s)).length;if(n>=3&&(!best||n>best.n))best={n,half:y!=null,plan:Object.fromEntries(Object.entries(plan).filter(([s])=>ok.includes(s)||AREAS.includes(s)))};
 });
 return best;
}
/* 날짜가 든 주의 월요일, 달마다의 주 */
const monday=d=>add(d,-((wd(d)+6)%7));
function weeks(sched,month){const by=new Map();sched.filter(x=>x.d.slice(0,7)===month).forEach(x=>by.set(monday(x.d),true));return [...by.keys()].sort();}
const months=sched=>[...new Set(sched.map(x=>x.d.slice(0,7)))].sort();
return {DAYS,MAXP,CH,OWN,AREAS,STD,SHORT,subjects,stdOf,firstPlan,planTotal,year1,checkPlan,terms,needMarks,schoolDays,countDays,shiftEnd,scalePlan,build,tally,chActs,have,haveTotal,compare,weekly,balance,readTimetable,readPlanTable,subjectIn,key,add,wd,monday,weeks,months,isCh,sum};
});
