/* 업무 기억 계산: 파일 이름과 내용으로 종류·날짜 나누기, 이듬해 알림, 사업 복사, 한 줄 실적 읽기, 자기실적평가서 초안.
   화면도 저장도 없는 순수 계산입니다. 날짜는 모두 'YYYY-MM-DD', 학년도는 3월에 시작합니다. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.WorkCore=factory();})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const DAY=86400000,pad=n=>String(n).padStart(2,'0');
const iso=(y,m,d)=>{const t=new Date(Date.UTC(y,m-1,d));return t.getUTCFullYear()===y&&t.getUTCMonth()===m-1&&t.getUTCDate()===d?y+'-'+pad(m)+'-'+pad(d):'';};
const ms=d=>Date.parse(d+'T00:00:00Z'),add=(d,n)=>new Date(ms(d)+n*DAY).toISOString().slice(0,10),gap=(a,b)=>Math.round((ms(b)-ms(a))/DAY);
const schoolYear=d=>{const [y,m]=String(d).split('-').map(Number);return m<3?y-1:y;};
const uid=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const flat=s=>String(s||'').replace(/\s+/g,'');

/* ── 문서 종류: 위에서부터 먼저 맞는 것. 셋째 칸 = 해마다 다시 하는 일인가 ── */
const TYPES=[
 ['자기실적평가',/자기실적/,true],['추천·의견서',/추천서|탄원서|의견서|확인서/,false],['평가계획',/평가(기준안|계획)|평가및.*계획/,true],
 ['통지표·생기부',/행발|행동발달|평어|생활기록부|생기부|통지표|세특/,true],['장학·공개수업',/과정안|지도안|장학|공개수업|수업공개/,true],
 ['현장체험학습',/현장체험|체험학습|수련활동|수학여행/,true],['예산·품의',/품의|예산|정산|지출|구입|견적/,true],
 ['학급경영',/학급경영|학급살이|생활규칙|학급규칙|자기소개|나의이야기/,true],['결과보고',/결과보고|추진상황|추진실적|운영결과|실적/,true],
 ['채용·강사',/채용|모집|강사/,true],['교육과정',/교육과정|성취기준|내용체계|각론|자율시간|자율학교/,false],['연수',/연수|이수증/,false],
 ['회의록',/회의록|협의록/,false],['가정통신문',/가정통신문|안내문|안내장|에대한안내/,true],['계획서',/계획/,true],['공문',/공문|시행문/,false],
 ['수업 자료',/학습지|활동지|교과서|교육내용|이름표|단원/,false]];
const TYPE_NAMES=[...TYPES.map(t=>t[0]),'기타'];
const yearly=type=>!!TYPES.find(t=>t[0]===type)?.[2];
function classify(name,text){
 const n=flat(name),hit=TYPES.find(t=>t[1].test(n));if(hit)return hit[0];
 const head=flat(String(text||'').slice(0,200)),h=TYPES.find(t=>t[1].test(head));return h?h[0]:'기타';
}
/* 해마다 바뀌는 것(연도, 학교 이름, 학년반, 판 번호)을 뺀 이름. 같은 일인지 견주는 열쇠 */
function topicOf(name,type){
 if(type==='자기실적평가'||/자기\s*실적/.test(name))return '자기실적평가서';
 let s=String(name||'').replace(/\.(hwpx?|pdf|docx?|xlsx?|pptx?|cell|show|txt)$/i,'').replace(/[(\[【][^)\]】]*[)\]】]/g,' ')
  .replace(/20\d\d\s*(학년도|학년(?!\s*\d)|년도|년)?/g,' ').replace(/[가-힣]{1,8}초(등학교)?(?=[\s_.\-]|$)/g,' ').replace(/\d\s*학년(\s*\d+\s*반)?/g,' ')
  .replace(/(vol|ver|v)\s*\.?\s*\d+/gi,' ').replace(/-?\s*\d+\s*안(?![가-힣])/g,' ').replace(/최종본?|수정본?|완료|사본|복사본|초안|copy/gi,' ').replace(/\d{4,8}/g,' ');
 s=s.replace(/[^가-힣A-Za-z0-9]/g,'').toLowerCase();return s||flat(name).toLowerCase();
}
/* 알림과 새 사업의 이름: 확장자, 날짜, 연도를 뺀다 */
function titleOf(name){
 const s=String(name||'').replace(/\.(hwpx?|pdf|docx?|xlsx?|pptx?|cell|show|txt)$/i,'').replace(/(?<!\d)(20)?\d\d[01]\d[0-3]\d(?!\d)/g,' ').replace(/(?<!\d)20\d\d\s*[년.\-\/]\s*\d{1,2}\s*[월.\-\/]\s*\d{1,2}(?!\d)\s*[일.]?/g,' ')
  .replace(/(?<!\d)20\d\d(?!\d)\s*(학년도|년도|년)?/g,' ').replace(/[가-힣]+초등학교(?![가-힣])/g,' ').replace(/[\s_.\-]*(vol|ver)\s*\.?\s*\d+/gi,' ').replace(/[(\[]\s*[)\]]/g,' ').replace(/\s+/g,' ').replace(/^[\s_.\-]+|[\s_.\-]+$/g,'');
 return s||String(name||'').trim();
}
const grams=s=>{const g=new Set();for(let i=0;i<s.length-1;i++)g.add(s.slice(i,i+2));return g;};
function alike(a,b){
 if(!a||!b)return 0;if(a===b)return 1;
 const sem=s=>s.match(/([12])학기/)?.[1],x=sem(a),y=sem(b);if(x&&y&&x!==y)return 0;   // 1학기 일과 2학기 일은 다른 일
 const A=grams(a),B=grams(b);let n=0;A.forEach(g=>{if(B.has(g))n++;});const small=Math.min(A.size,B.size);
 return small<2?0:Math.max(n/(A.size+B.size-n),n/small*.8);
}
const sameWork=(a,b)=>alike(a,b)>=.7;

/* ── 날짜: 이름에 적힌 것 → 글 끝에 적힌 것 → 파일을 고친 날 ── */
function dateIn(s,near){
 const ok=(y,m,d)=>{const v=iso(y,m,d);return v&&(!near||Math.abs(gap(v,near))<800)?v:'';};let m;
 for(const re of [/(20\d\d)\s*[년.\-\/]\s*(\d{1,2})\s*[월.\-\/]\s*(\d{1,2})/g,/(?<!\d)(20\d\d)([01]\d)([0-3]\d)(?!\d)/g,/(?<!\d)(\d\d)([01]\d)([0-3]\d)(?!\d)/g]){
  let last='';while((m=re.exec(s)))last=ok(m[1].length===2?2000+Number(m[1]):Number(m[1]),Number(m[2]),Number(m[3]))||last;if(last)return last;
 }
 return '';
}
function fileInfo({name,text,modified,moved}){
 const type=classify(name,text),near=modified||'';let date=dateIn(name,near),from='이름';
 if(!date){const v=dateIn(String(text||'').slice(-500),near);if(v&&(!near||gap(near,v)<=45)){date=v;from='내용';}}
 if(!date){date=near;from=moved?'':'고친 날';}
 const y=String(name).match(/(20\d\d)\s*학년도/)||String(name).match(/(?<!\d)(20\d\d)(?!\d)/);
 let year=y?Number(y[1]):date?schoolYear(date):0;
 if(y&&!/학년도/.test(y[0])&&date&&Math.abs(schoolYear(date)-year)>1)year=schoolYear(date);
 return {type,date,from,year,topic:topicOf(name,type),yearly:yearly(type)&&!!from};
}
/* 한꺼번에 옮긴 파일: 같은 폴더에서 고친 날이 같은 파일이 많으면 그 날짜는 쓴 날이 아니다 */
function movedFiles(files,min=6){
 const n=new Map(),k=f=>String(f.path||'').replace(/[^\/]*$/,'')+'|'+f.modified;files.forEach(f=>n.set(k(f),(n.get(k(f))||0)+1));
 return new Set(files.filter(f=>n.get(k(f))>=min).map(f=>f.path));
}

/* ── 이듬해 알림 ──
   files: [{id,name,topic,date,yearly,jobId,del}], jobs: [{id,title,topic,doneAt,yearly,created,del}], memo: {topic:{never,skip}}
   지난해 한 날의 before일 전부터 after일 뒤까지 알린다. 올해 이미 시작한 일은 알리지 않는다 */
function anniversary(date,today,before,after){
 const [y,m,d]=date.split('-').map(Number),ty=Number(today.slice(0,4));
 for(const k of [ty-1,ty,ty+1]){if(k<=y)continue;const a=iso(k,m,d)||iso(k,m,28);if(gap(today,a)<=before&&gap(a,today)<=after)return a;}
 return '';
}
function reminders({files=[],jobs=[],memo={},today,before=21,after=14}){
 const live=files.filter(f=>!f.del),lj=jobs.filter(j=>!j.del),src=[];
 lj.filter(j=>j.doneAt&&j.yearly!==false).forEach(j=>src.push({kind:'job',topic:j.topic||topicOf(j.title),date:j.doneAt,title:j.title,id:j.id}));
 live.filter(f=>f.yearly&&f.date&&!lj.some(j=>j.id===f.jobId)).forEach(f=>src.push({kind:'file',topic:f.topic,date:f.date,title:f.name,id:f.id}));
 const begun=[...live.map(f=>[f.topic,f.date]),...lj.map(j=>[j.topic||topicOf(j.title),j.doneAt||j.created||''])].filter(x=>x[1]);
 const out=[];
 src.forEach(s=>{
  const at=anniversary(s.date,today,before,after);if(!at)return;
  const key=Object.keys(memo).find(k=>sameWork(k,s.topic)),m=key&&memo[key];if(m&&(m.never||m.skip===at.slice(0,4)))return;
  if(begun.some(([t,d])=>d>add(at,-150)&&d>add(s.date,150)&&sameWork(t,s.topic)))return;
  const g=out.find(o=>sameWork(o.topic,s.topic));
  if(g){g.items.push(s);if(s.kind==='job'&&!g.jobId)g.jobId=s.id;if(s.date>g.date){g.date=s.date;g.at=at;}}
  else out.push({topic:s.topic,date:s.date,at,items:[s],jobId:s.kind==='job'?s.id:''});
 });
 out.forEach(o=>{o.items.sort((a,b)=>b.date.localeCompare(a.date));const j=o.items.find(i=>i.kind==='job');o.title=o.topic==='자기실적평가서'?'자기실적평가서':titleOf((j||o.items[0]).title);o.left=gap(today,o.at);});
 return out.sort((a,b)=>a.at.localeCompare(b.at));
}
function dueTasks(jobs,today,days=7){
 const out=[];jobs.filter(j=>!j.del&&!j.doneAt).forEach(j=>{
  (j.tasks||[]).filter(t=>!t.done&&t.due&&gap(today,t.due)<=days).forEach(t=>out.push({jobId:j.id,title:j.title,text:t.t,due:t.due,left:gap(today,t.due)}));
  if(j.due&&gap(today,j.due)<=days&&!out.some(o=>o.jobId===j.id&&o.due===j.due))out.push({jobId:j.id,title:j.title,text:'마감',due:j.due,left:gap(today,j.due)});});
 return out.sort((a,b)=>a.due.localeCompare(b.due));
}

/* ── 사업 ── */
const SECTIONS=['학습지도','생활지도','전문성개발','담당 업무'];
const SEEDS={'현장체험학습':['담당업무',['장소 정하고 답사하기','운영 계획서 결재','가정통신문과 참가 동의서','차량과 입장료 품의','안전교육','결과보고와 정산']],
 '학부모 상담주간':['생활지도',['상담 안내장 보내기','상담 시간표 짜기','학생 자료 정리','상담 기록 남기기']],'학부모 공개수업':['학습지도',['교수학습 과정안 쓰기','안내장 보내기','수업 공개','참관록 정리']],
 '동료장학':['학습지도',['교수학습 과정안 쓰기','수업 공개','협의록 정리']],'교육과정 평가계획':['학습지도',['평가계획서 쓰기','과정평가에 넣기','학부모에게 안내']],'독서교육':['학습지도',['운영 계획','읽을 책 정하기','활동 기록','결과 정리']],
 '학예회':['담당업무',['종목 정하기','연습 계획','준비물 품의','안내장 보내기','결과 정리']],'자기실적평가서':['담당업무',['올해 한 일 모으기','정성평가 쓰기','정량평가 점수 확인','제출']]};
const secOf=s=>SECTIONS.find(x=>flat(x)===flat(s))||'담당 업무';
function newJob({title,today,due=''}){
 const seed=SEEDS[String(title).trim()];
 return {title:String(title).trim(),topic:topicOf(title),sec:secOf(seed?.[0]),due,created:today,doneAt:'',yearly:true,memo:'',result:'',tasks:(seed?.[1]||[]).map(t=>({id:uid('t'),t,due:'',done:''}))};
}
/* 다음 해로 복사: 할 일은 그대로, 날짜는 비우고 지난번 날짜만 참고로 남긴다 */
function copyJob(job,today){
 return {title:job.title,topic:job.topic||topicOf(job.title),sec:job.sec||'담당 업무',due:'',prevDue:job.due||job.doneAt||'',created:today,doneAt:'',yearly:true,memo:job.memo||'',result:'',prevResult:job.result||job.prevResult||'',from:job.id||'',
  ...(job.info?{info:Object.fromEntries(['goal','who','need','ask'].filter(k=>job.info[k]).map(k=>[k,job.info[k]]))}:{}),   // 날짜와 근거 공문은 해마다 달라 가져오지 않는다
  tasks:(job.tasks||[]).map(t=>({id:uid('t'),t:t.t,due:'',done:'',prev:t.done||t.due||t.prev||''}))};
}

/* ── 한 줄 실적: "5/12 AI 연수 15시간" ── */
const KINDS=[['연수','전문성개발',/연수|이수|워크숍|세미나/],['수업공개','학습지도',/공개수업|수업\s*공개|동료장학|학부모\s*공개/],['대회 지도','담당 업무',/대회|입상|수상|출전/],
 ['학부모 상담','생활지도',/학부모.*상담|상담.*학부모/],['학생 상담','생활지도',/상담/],['책·자료','전문성개발',/서적|도서\s*구입|책\s*구입|구독/],
 ['생활지도','생활지도',/생활\s*지도|인성|예절|안전|학교\s*폭력|갈등|캠페인/],['학습지도','학습지도',/독서|기초\s*학력|방과\s*후|보충|수업|프로젝트|학습|코딩|경제\s*교육/],['행사·업무','담당 업무',/./]];
const KIND_NAMES=KINDS.map(k=>k[0]),kindSec=k=>KINDS.find(x=>x[0]===k)?.[1]||'담당 업무';
function parseLog(input,today){
 let s=' '+String(input||'').trim()+' ',date='',m;
 const ty=Number(today.slice(0,4)),near=(mo,d)=>{const v=iso(ty,mo,d);return !v?'':gap(today,v)>31?iso(ty-1,mo,d):v;};
 if((m=s.match(/(20\d\d)[.\-\/년]\s*(\d{1,2})[.\-\/월]\s*(\d{1,2})\s*[일.]?/)))date=iso(+m[1],+m[2],+m[3]);
 else if((m=s.match(/(?<!\d)(\d{1,2})\s*월\s*(\d{1,2})\s*일/)||s.match(/(?<![\d\/])(\d{1,2})[\/](\d{1,2})(?![\d\/])/)))date=near(+m[1],+m[2]);
 else if((m=s.match(/(어제|오늘|그제)/)))date=add(today,m[1]==='어제'?-1:m[1]==='그제'?-2:0);
 if(date&&m)s=s.replace(m[0],' ');
 let hours=0,count=0;if((m=s.match(/(\d+(?:\.\d+)?)\s*(시간|차시)/))){hours=Number(m[1]);s=s.replace(m[0],' ');}
 if((m=s.match(/(\d+)\s*(회|번|건)(?![가-힣])/))){count=Number(m[1]);s=s.replace(m[0],' ');}
 const text=s.replace(/\(\s*\)/g,' ').replace(/\s+/g,' ').replace(/^[\s,·:]+|[\s,·:]+$/g,'');
 const kind=KINDS.find(k=>k[2].test(text))?.[0]||'행사·업무';
 return {date:date||today,text,hours,count,kind,sec:kindSec(kind)};
}
const shortDate=d=>d?Number(d.slice(5,7))+'월':'';
function logLine(l){
 const t=String(l.text||'').trim();
 if(l.kind==='연수'){const b=t.replace(/\s*이수$/,'');return b+' 이수'+(l.hours?'('+l.hours+'시간)':'');}
 const extra=[l.hours&&l.hours+'시간',l.count>1&&l.count+'회'].filter(Boolean).join(', ');return t+(extra?'('+extra+')':'');
}
function totals(logs){
 const v=logs.filter(l=>!l.del),n=k=>v.filter(l=>l.kind===k).reduce((s,l)=>s+(Number(l.count)||1),0);
 return {hours:v.filter(l=>l.kind==='연수').reduce((s,l)=>s+(Number(l.hours)||0),0),open:n('수업공개'),contest:n('대회 지도'),student:n('학생 상담'),parent:n('학부모 상담')};
}

/* ── 자기실적평가서 ── */
/* 정성평가: 기초 자료(○ 이름: 값)와 네 영역의 목표·추진 실적 */
function parseSelf(text){
 const lines=String(text||'').replace(/\t/g,'\n').split(/\n/).map(s=>s.replace(/\u00a0/g,' ').trim()).filter(Boolean),basics=[],sections=[];let sec=null,part=null;
 for(const l of lines){
  const h=l.match(/^[가-라]\s*[.)]\s*(학습\s*지도|생활\s*지도|전문성\s*개발|담당\s*업무)/);
  if(h){sec={key:secOf(h[1].replace(/\s+/g,'')),parts:[]};if(!sections.some(s=>s.key===sec.key))sections.push(sec);part=null;continue;}
  if(!sec){const m=l.match(/^[○◦o\-·]\s*([^:：]{2,24})[:：]\s*(.*)$/);if(m&&!/소속|직위|성명|사항$/.test(m[1]))basics.push({label:m[1].trim(),value:m[2].trim()});continue;}
  if(/^※|^\d+\s*\.\s|서명/.test(l)||/^20\d\d\s*년/.test(l)){sec=null;if(sections.length>=4)break;sec=null;part=null;continue;}
  const o=l.match(/^[○◦]\s*(.+)$/);if(o){const label=o[1].replace(/\(.*$/,'').trim();part={label,kind:/목표/.test(label)?'goal':/실적/.test(label)?'result':'etc',lines:[]};sec.parts.push(part);continue;}
  const d=l.match(/^[-–·•]\s*(.*)$/);if(part&&d){if(d[1].trim())part.lines.push(d[1].trim());}
  else if(part&&part.lines.length)part.lines[part.lines.length-1]+=' '+l;else if(part)part.lines.push(l);
 }
 return {basics,sections};
}
/* 정량평가: 배점표를 항목마다 묶는다 */
function parseScore(tables){
 for(const t of tables||[]){
  const hi=t.rows.findIndex(r=>r.some(c=>flat(c)==='배점'));if(hi<0)continue;
  const head=t.rows[hi].map(flat),sc=head.indexOf('배점'),vi=head.findIndex(c=>/실적/.test(c)),gi=head.findIndex(c=>/평정|점수/.test(c)&&c!=='배점');if(sc<2)continue;
  const items=[];
  t.rows.slice(hi+1).forEach(r=>{
   const score=Number(String(r[sc]).trim()),name=String(r[1]||'').trim(),label=String(r[sc-1]||'').trim();if(!name||!label||!Number.isFinite(score)||!String(r[sc]).trim()||flat(r[0])==='총점'||name===label)return;
   let it=items.find(x=>x.area===r[0]&&x.name===name);
   if(!it){it={area:String(r[0]).trim(),name,choices:[],prev:vi>=0?String(r[vi]||'').replace(/\s*\n\s*/g,' ').trim():'',got:gi>=0&&String(r[gi]).trim()?Number(r[gi]):null};items.push(it);}
   it.choices.push({label,score});
  });
  if(items.length)return items;
 }
 return [];
}
/* "15이상 20명 미만" 같은 칸에 n 이 드는가. 다른 조건이 섞이면 모른다(null) */
function inRange(label,n){
 const s=flat(label);if(/[➀-➓①-⑳]|이며|이거나|이나/.test(s))return null;
 const c=[...s.matchAll(/(\d+(?:\.\d+)?)(?:시간|명|회|학급|건)?(이상|초과|이하|미만)/g)];if(!c.length)return null;
 return c.every(([,v,w])=>{v=Number(v);return w==='이상'?n>=v:w==='초과'?n>v:w==='이하'?n<=v:n<v;});
}
function inGrades(label,g){const s=flat(label),m=s.match(/^([\d,~∼\-·]+)학년/);if(!m)return null;
 return m[1].split(/[,·]/).some(p=>{const r=p.split(/[~∼\-]/).map(Number);return r.length>1?g>=r[0]&&g<=r[1]:g===r[0];});}
/* 숫자로 바로 알 수 있는 항목만 고른다. 나머지는 선생님이 고른다 */
function suggestScore(item,facts){
 const n=flat(item.name);let hit=[];
 if(/지도학년/.test(n)&&facts.grade)hit=item.choices.filter(c=>inGrades(c.label,facts.grade)===true);
 else{const v=/수업시간/.test(n)?facts.weekly:/공개/.test(n)?facts.open:/다인수|학생수/.test(n)?facts.students:null;
  if(v!=null&&v!=='')hit=item.choices.filter(c=>inRange(c.label,Number(v))===true);}
 return hit.length===1?item.choices.indexOf(hit[0]):-1;
}
/* 초안 줄: 작년 문장은 st:'old'(확인 전), 올해 기록에서 온 줄은 st:'ok' */
function draftLines({prev,jobs=[],logs=[]}){
 const out=[],push=(sec,kind,label,t,st,src)=>out.push({sec,kind,label,t,st,src,n:out.length});
 SECTIONS.forEach(sec=>{
  const p=prev?.sections.find(s=>s.key===sec),parts=p?.parts||[];
  parts.filter(x=>x.kind==='goal').forEach(x=>x.lines.forEach((t,i)=>push(sec,'goal',x.label,t,'old','prev:'+sec+':g'+i)));
  jobs.filter(j=>!j.del&&j.doneAt&&(j.sec||'담당 업무')===sec&&j.topic!=='자기실적평가서').forEach(j=>push(sec,'result','',j.result?j.result.trim().replace(/\s*\n\s*/g,', '):j.title+' 추진','ok','job:'+j.id));
  logs.filter(l=>!l.del&&(l.sec||kindSec(l.kind))===sec).sort((a,b)=>a.date.localeCompare(b.date)).forEach(l=>push(sec,'result','',logLine(l),'ok','log:'+l.id));
  parts.filter(x=>x.kind==='result').forEach(x=>x.lines.forEach((t,i)=>push(sec,'result',x.label,t,'old','prev:'+sec+':r'+i)));
  parts.filter(x=>x.kind==='etc').forEach((x,k)=>x.lines.forEach((t,i)=>push(sec,'etc',x.label,t,'old','prev:'+sec+':e'+k+'_'+i)));
 });
 return out;
}
/* 기초 자료에서 올해 숫자로 바꿀 수 있는 칸 */
function basicValue(label,facts){
 const s=flat(label);
 if(/학부모상담/.test(s))return facts.parent?facts.parent+'회':'';if(/학생상담/.test(s))return facts.student?facts.student+'회':'';
 if(/공개/.test(s))return facts.open?facts.open+'회':'';if(/연수/.test(s))return facts.hours?facts.hours+'시간 이수':'';
 if(/대회/.test(s))return facts.contest?facts.contest+'회':'';if(/학년및학급|담당학년/.test(s))return facts.className||'';return '';
}
function selfText(lines,sec,kind){return lines.filter(l=>!l.del&&l.st==='ok'&&(!sec||l.sec===sec)&&(!kind||l.kind===kind)&&String(l.t).trim()).sort((a,b)=>a.n-b.n).map(l=>'- '+l.t.trim()).join('\n');}
function selfAll(basics,lines){
 const L=['가','나','다','라'],out=['○ 기초 자료',...basics.filter(b=>b.st==='ok'&&b.v).map(b=>'- '+b.label+': '+b.v),''];
 SECTIONS.forEach((s,i)=>{out.push(L[i]+'. '+s);[['goal','추진 목표'],['result','추진 실적'],['etc','그 밖의 사항']].forEach(([k,n])=>{const t=selfText(lines,s,k);if(t)out.push('○ '+s+' '+n,t);});out.push('');});
 return out.join('\n').trim();
}

/* ── 찾기: "작년 현장체험학습 품의" ── */
function search(files,q,{year,textOf=()=>'',jobTitle=()=>''}={}){
 let s=' '+String(q||'')+' ',want=0;const m=s.match(/재작년|작년|지난해|올해|(20\d\d)(학년도|년)?/);
 if(m){want=m[1]?Number(m[1]):m[0]==='올해'?year:m[0]==='재작년'?year-2:year-1;s=s.replace(m[0],' ');}
 const words=s.toLowerCase().split(/\s+/).map(w=>w.replace(/(에서|에|의|을|를|은|는)$/,'')||w).filter(Boolean),out=[];
 files.filter(f=>!f.del&&(!want||f.year===want)).forEach(f=>{
  const name=flat(f.name+' '+f.type+' '+jobTitle(f.jobId)).toLowerCase(),body=words.length?flat(f.head+' '+textOf(f.id)).toLowerCase():'';let score=0;
  for(const w of words){if(name.includes(w))score+=3;else if(body.includes(w))score+=1;else return;}
  out.push({f,score});});
 return out.sort((a,b)=>b.score-a.score||String(b.f.date).localeCompare(String(a.f.date))).map(x=>x.f);
}
return {SECTIONS,TYPE_NAMES,KIND_NAMES,SEEDS,schoolYear,uid,add,gap,classify,topicOf,titleOf,alike,sameWork,dateIn,fileInfo,movedFiles,yearly,reminders,dueTasks,newJob,copyJob,parseLog,kindSec,logLine,totals,parseSelf,parseScore,inRange,inGrades,suggestScore,draftLines,basicValue,selfText,selfAll,search,shortDate};
});
