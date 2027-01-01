/* 진도표 계산: 연간지도계획 표 읽기 → 과목별 차시 목록 → 1년 시간표의 칸에 차례로 얹기 → 주간학습안내.
   화면도 저장도 없는 순수 계산입니다(화면 = tesk-progress.js). 1년 시간표는 curriculum-core.js 의 build() 결과를 받습니다.
   날짜는 저장하지 않는다. 그 과목 칸에 앞에서부터 차례로 놓을 뿐이라, 휴업일이나 행사가 끼면 뒤 진도가 저절로 밀린다.
   차시 하나 = {u:단원, t:배울 내용, p:쪽, n:시간 수, a:창체 영역(있을 때만), b:비고에 적힌 말(있을 때만)}. 비고의 범교과는 cross-core.js 가 읽는다 */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./curriculum-core.js'));else root.ProgressCore=factory(root.CurriculumCore);})(typeof window!=='undefined'?window:globalThis,function(C){
'use strict';
const flat=s=>String(s??'').replace(/\s+/g,''),line=(s,n=120)=>String(s??'').replace(/[\u0000-\u001f\s]+/g,' ').trim().slice(0,n);

/* ── 어느 과목, 몇 학기 ── */
const FULL=[['국어','국어'],['사회','사회'],['도덕','도덕'],['수학','수학'],['과학','과학'],['실과','실과'],['체육','체육'],['음악','음악'],['미술','미술'],['영어','영어'],['바른생활','바른 생활'],['슬기로운생활','슬기로운 생활'],['즐거운생활','즐거운 생활'],['창의적체험활동',C.CH],['창체',C.CH],['자율·자치',C.CH],['자율활동',C.CH],['동아리활동',C.CH],['진로활동',C.CH],['학교자율시간',C.OWN]];
function subjectOf(text){const s=flat(text).replace(/수학여행/g,'');let best='',at=1e9;FULL.forEach(([w,v])=>{const i=s.indexOf(w);if(i>=0&&i<at){at=i;best=v;}});return best;}
function semOf(text){const s=flat(text),one=/1학기/.test(s),two=/2학기/.test(s);if(one||two)return one&&two?0:one?1:2;const m=s.match(/(?:^|\D)[1-6][-‐–]([12])(?!\d)/);return m?+m[1]:0;}
function gradeOf(text){const s=flat(text),m=s.match(/([1-6])학년(?!도|군)/)||s.match(/(?:^|\D)([1-6])[-‐–][12](?!\d)/);return m?+m[1]:0;}
const semOfMonth=(m,d)=>m>=3&&(m<8||m===8&&d&&d<10)?1:2;
function monthSem(v){const m=String(v??'').match(/(\d{1,2})\s*(?:[.\/월])\s*(\d{1,2})?/);return m&&+m[1]>=1&&+m[1]<=12?semOfMonth(+m[1],+m[2]||0):0;}

/* ── 표의 머리줄 ── */
const TITLE=[/^(학습)?주제(명)?$|학습주제|차시명|제재/,/(학습|지도|교육|수업|활동|배울)내용|^내용$/,/(학습|주요)?활동(명|주제)?$/,/^(차시)?(학습)?목표$/];
function header(r){
 const f=r.map(flat),find=re=>f.findIndex(c=>c.length<16&&re.test(c)),unit=find(/^(대)?단원(명)?(\(.*\))?$/),no=find(/^차시(\(.*\))?$/),hours=find(/^(시수|시간|시간수|배당시간|배당시수|수업시수)$/);
 const t=TITLE.map(find).find(i=>i>=0&&i!==unit);if(t==null||(unit<0&&no<0&&hours<0))return null;
 return {unit,no,hours,t,page:find(/쪽|페이지/),when:find(/^(날짜|월일|일자|월|시기|기간|월\/일)$/),sub:find(/^(교과|과목|교과목)(명)?$/),area:find(/^영역(명)?$/),note:find(/^비고(\(.*\))?$|^범교과/)};
}
/* '9~10/11' → [9,10], '3' → [3,3]. 엑셀은 1/6 을 1월 6일로 바꿔 담으므로 날짜로 온 것은 달을 차시로 읽는다 */
function range(v){const day=flat(v).match(/^\d{4}-(\d\d)-\d\d$/);if(day)return [+day[1],+day[1]];const s=flat(v).replace(/차시/g,'').split('/')[0],m=s.match(/^\(?(\d{1,3})(?:[~\-–,·](\d{1,3}))?/);if(!m)return null;const a=+m[1],b=+(m[2]||m[1]);return b>=a&&b-a<30?[a,b]:[a,a];}
const areaOf=v=>{const s=flat(v);return /자율|자치/.test(s)?'자율·자치':/동아리/.test(s)?'동아리':/진로/.test(s)?'진로':'';};

/* 파일 하나 → [{s:과목, sem:0|1|2, grade, list:[차시]}] 과목이나 학기를 모르면 '' 과 0 으로 두고 선생님이 고른다 */
function readPlan({name='',tables=[]}){
 const out=new Map(),nameSub=subjectOf(name.replace(/\.[^.]+$/,'')),nameSem=semOf(name),nameGrade=gradeOf(name);
 tables.forEach(t=>{
  const R=(t.rows||[]).map(r=>r.map(c=>String(c??'').trim()));let H=null,head=t.title||'',sub='',sem=0,grade=0,unit='',prev=null;
  const rows=[];
  R.forEach(r=>{
   const h=header(r);
   if(h){if(!H||h.t!==H.t||h.no!==H.no||h.unit!==H.unit)H=h;const s=semOf(head);if(head){sub=subjectOf(head)||sub;sem=s||sem;grade=gradeOf(head)||grade;}head='';unit='';return;}
   const full=[...new Set(r.map(flat).filter(Boolean))];
   if(!H){head+=' '+[...new Set(r.map(c=>line(c)).filter(Boolean))].join(' ');return;}
   if(full.length===1&&r.length>2){const s=semOf(full[0]);if(s&&full[0].length<30)sem=s;head=full[0].length<60?full[0]:'';return;}   // 표 가운데에 낀 제목 줄
   head='';
   // 머리줄이 두 줄이면 둘째 줄에도 '차시'나 '단원'이 그대로 적혀 있다
   if([H.unit,H.no,H.t].some(i=>i>=0&&/^(차시|단원명?|대단원|주제|학습주제)$/.test(flat(r[i]))))return;
   const u=H.unit>=0?line(r[H.unit],60):'';if(u)unit=u;const title=line(r[H.t]);if(!title||/^(계|합계|소계|총계|누계)$/.test(flat(title)))return;
   rows.push({u:unit,t:title,p:H.page>=0?line(r[H.page],20):'',no:H.no>=0?r[H.no]:'',h:H.hours>=0?parseInt(flat(r[H.hours]),10)||0:0,sem:(H.when>=0?monthSem(r[H.when]):0),base:sem,s:H.sub>=0?C.subjectIn(r[H.sub])||subjectOf(r[H.sub]):'',sub,grade,a:H.area>=0?areaOf(r[H.area]):'',b:H.note>=0?line(r[H.note],200):''});
  });
  if(!rows.length)return;
  // '차시' 칸에 1, 1, 2처럼 시간 수를 적은 표도 있다. 한 단원 안에서 늘어나지 않으면 시간 수로 읽는다
  const nums=rows.map(x=>range(x.no)),plain=rows.every(x=>!/[\/~,\-–·]/.test(flat(x.no)));let up=0,same=0;rows.forEach((x,i)=>{if(i&&nums[i]&&nums[i-1]&&rows[i-1].u===x.u){if(nums[i][0]>nums[i-1][0])up++;else same++;}});
  const count=plain&&same>up;
  rows.forEach((x,i)=>{
   let s=x.s||x.sub||nameSub;if(C.AREAS.includes(s)){x.a=x.a||s;s=C.CH;}if(!x.a&&s===C.CH)x.a=areaOf(x.u);
   const sm=x.base||nameSem||x.sem,k=s+'|'+sm,g=out.get(k)||{s,sem:sm,grade:x.grade||nameGrade,list:[]},r=nums[i];let n=1,join=false;
   if(!out.has(k)){out.set(k,g);prev=null;}
   if(count)n=r?r[0]:x.h||1;
   else if(r){n=r[1]-r[0]+1;if(prev&&prev.k===k&&prev.u===x.u&&r[0]<=prev.b&&!(r[0]===1&&prev.b>1)){n=Math.max(0,r[1]-prev.b);join=!n;}prev={k,u:x.u,b:join?prev.b:r[1]};}
   else if(x.h)n=x.h;
   const last=g.list[g.list.length-1];
   if(join&&last){if(!last.t.includes(x.t))last.t=line(last.t+' · '+x.t);if(x.b&&!(last.b||'').includes(x.b))last.b=line([last.b,x.b].filter(Boolean).join(' '),200);return;}
   g.list.push({u:x.u,t:x.t,p:x.p,n:Math.max(1,Math.min(20,n)),...(x.a?{a:x.a}:{}),...(x.b?{b:x.b}:{})});
  });
 });
 return [...out.values()].filter(g=>g.list.length);
}
/* 붙여 넣은 글: 한 줄에 한 차시. '단원(탭)내용(탭)시간'이나 '내용 (2시간)'도 읽는다 */
function readLines(text,u=''){
 return String(text||'').split(/\r?\n/).map(l=>{const c=l.split('\t').map(x=>line(x)),m=l.match(/\(\s*(\d{1,2})\s*(?:시간|차시)\s*\)\s*$/);if(c.length>1&&c[1]){if(c[0])u=c[0].slice(0,60);return {u,t:c[1],p:'',n:Math.max(1,Math.min(20,parseInt(c[2],10)||1))};}const t=line(m?l.slice(0,m.index):l);return t?{u,t,p:'',n:m?Math.max(1,Math.min(20,+m[1])):1}:null;}).filter(Boolean);
}
const hoursOf=list=>C.sum((list||[]).map(x=>x.n));
/* 두 학기가 한데 적힌 목록을 1학기 시간만큼 잘라 둘로 나눈다. 한 차시가 걸치면 그 차시도 나눈다 */
function split(list,first){const a=[],b=[];let left=first;list.forEach(x=>{if(left<=0)b.push(x);else if(x.n<=left)a.push(x);else{a.push({...x,n:left});b.push({...x,n:x.n-left});}left-=x.n;});return [a,b];}

/* ── 1년 시간표에 얹기 ──
   lists: {국어:[1학기 목록, 2학기 목록]}, skip: 진도를 나가지 않는 칸 열쇠들(Set), text: {칸 열쇠: 선생님이 적은 말}
   과목까지 바꾼 행사 칸은 행사 이름만 남고 진도를 쓰지 않는다. 이름만 붙은 행사(과목은 그대로)는 진도를 나간다.
   → {at:Map(열쇠 → {s,u,t,p,i,n,a,idx,skip,own}), stat:{과목:[{slots,hours,used},{…}]}} */
const keyOf=s=>C.isCh(s)?C.CH:s;
function lay({sched,lists={},skip=new Set(),text={}}){
 const at=new Map(),stat={},Q={};
 const queue=(s,sem)=>{const k=s+'|'+sem;if(!Q[k]){const l=lists[s]?.[sem-1]||[];Q[k]=l.flatMap((x,idx)=>Array.from({length:x.n},(_,i)=>({...x,i:i+1,idx,on:true})));(stat[s]=stat[s]||[1,2].map(n=>({slots:0,hours:hoursOf(lists[s]?.[n-1]),used:0})));}return Q[k];};
 Object.keys(lists).forEach(s=>[1,2].forEach(n=>queue(s,n)));
 sched.forEach(x=>x.cells.forEach((c,i)=>{
  const k=C.key(x.d,i+1),own=text[k];if(!c.s){if(own)at.set(k,{s:'',t:own,own:true});return;}
  if(c.ev&&c.from==='ev'){at.set(k,{s:c.s,t:own||c.name,ev:true,own:!!own});return;}
  const s=keyOf(c.s),q=queue(s,x.sem),st=stat[s][x.sem-1];
  if(skip.has(k)){at.set(k,{s:c.s,t:own||'',skip:true,own:!!own});return;}
  st.slots++;
  // 창체는 칸에 영역이 정해져 있으면 그 영역의 차시부터
  const j=q.findIndex(o=>o.on&&(s!==C.CH||c.s===C.CH||!o.a||o.a===c.s));
  if(j<0){if(own)at.set(k,{s:c.s,t:own,own:true});return;}
  const o=q[j];o.on=false;st.used++;at.set(k,{s:s===C.CH&&o.a||c.s,u:o.u,t:own||o.t,p:o.p,i:o.i,n:o.n,idx:o.idx,was:o.t,own:!!own});
 }));
 return {at,stat};
}
/* 과목 하나의 차시마다 배우는 날 → [{...차시, days:['2026-03-05',…]}] */
function dates(at,sched,s,sem,list){
 const o=(list||[]).map(x=>({...x,days:[]}));sched.forEach(x=>{if(x.sem===sem)x.cells.forEach((c,i)=>{const v=at.get(C.key(x.d,i+1));if(v&&v.idx!=null&&keyOf(c.s)===s&&o[v.idx]&&!o[v.idx].days.includes(x.d))o[v.idx].days.push(x.d);});});return o;
}
/* ── 주 ── 학기마다 1주부터 센다 → [{mon, sem, no, days:[수업일]}] */
function weekList(sched){const o=[];sched.forEach(x=>{const mon=C.monday(x.d);let w=o[o.length-1];if(!w||w.mon!==mon||w.sem!==x.sem){w={mon,sem:x.sem,no:o.filter(y=>y.sem===x.sem).length+1,days:[]};o.push(w);}w.days.push(x);});return o;}
return {readPlan,readLines,subjectOf,semOf,gradeOf,hoursOf,split,lay,dates,weekList,keyOf,line};
});
