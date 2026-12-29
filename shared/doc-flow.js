/* 공문에서 결과보고서까지: 받은 공문 읽기, 사업 정보, 문서 이어쓰기, 결과보고서·정산서 초안, 문서끼리 견주기.
   AI를 쓰지 않는 순수 계산입니다. 찾은 것은 늘 원문 문장(line)과 함께 돌려주고, 기록에 없는 것은 [확인 필요]로 남깁니다. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./work-core.js'),require('./doc-prompts.js'));else root.DocFlow=factory(root.WorkCore,root.DocPrompts);})(typeof window!=='undefined'?window:globalThis,function(W,P){
'use strict';
const WEEK=['일','월','화','수','목','금','토'],pad=n=>String(n).padStart(2,'0'),flat=s=>String(s||'').replace(/\s+/g,'');
const iso=(y,m,d)=>{const t=new Date(Date.UTC(y,m-1,d));return t.getUTCMonth()===m-1&&t.getUTCDate()===d?y+'-'+pad(m)+'-'+pad(d):'';};
const day=d=>WEEK[new Date(d+'T00:00:00Z').getUTCDay()];
const korean=d=>d?`${+d.slice(0,4)}. ${+d.slice(5,7)}. ${+d.slice(8,10)}.(${day(d)})`:'';
const won=n=>P.moneyText(n)==='세부 산출내역 참조'?'금0원':P.moneyText(n);

/* ── 날짜 찾기: 연도가 없으면 같은 줄 앞 날짜의 해, 그다음은 기준일(near) 뒤로 가장 가까운 해 ── */
const DATE=/(?:(20\d\d)|[‘’'`](\d\d))\s*[.\-\/년]\s*(\d{1,2})\s*[.\-\/월]\s*(\d{1,2})(?!\d)\s*[.일]?|(?<![\d.\-\/])(\d{1,2})\s*(월|[.\/])\s*(\d{1,2})(?!\d)\s*([.일]?)/g;
function dates(line,near){
 const s=String(line||''),out=[];let m,year=0;DATE.lastIndex=0;
 while((m=DATE.exec(s))){
  let y=m[1]?+m[1]:m[2]?2000+ +m[2]:0,mo=+(m[3]||m[5]),d=+(m[4]||m[7]);const rest=s.slice(m.index+m[0].length);
  if(!y){
   // "1.5배", "2/3"처럼 날짜가 아닌 것: 월·일이 아니면 요일, 까지, 물결표, 마침점이 있어야 한다
   if(m[6]!=='월'&&!/^\s*(\([일월화수목금토]\)|까지|[~∼〜-]|\d{1,2}:)/.test(rest)&&!(m[8]==='.'&&m.index>0&&/[:：~∼〜(\s]$/.test(s.slice(0,m.index))))continue;
   y=year||(()=>{const b=near||'2000-01-01',v=iso(+b.slice(0,4),mo,d);return v&&W.gap(v,b)>60?+b.slice(0,4)+1:+b.slice(0,4);})();
  }
  if(m[6]==='월'&&/^\s*(째\s*)?주/.test(rest))continue;   // "3월 3주차"는 3일이 아니다
  const v=iso(y,mo,d);if(!v)continue;year=y;
  const w=rest.match(/^\s*\(([일월화수목금토])\)/),t=rest.slice(w?w[0].length:0).match(/^\s*(?:(\d{1,2}):(\d\d)|(오전|오후)?\s*(\d{1,2})시(?:\s*(\d{1,2})분)?)/);
  let time='';if(t){let hh=+(t[1]??t[4]);if(t[3]==='오후'&&hh<12)hh+=12;time=pad(hh)+':'+pad(+(t[2]??t[5]??0));}
  out.push({iso:v,time,at:m.index,end:m.index+m[0].length+(w?w[0].length:0)+(t?t[0].length:0),wrongDay:!!w&&w[1]!==day(v),said:w?w[1]:''});
  // "9월 20~21일", "3월 17일부터 21일까지": 뒤에는 날만 적혀 있다
  const e=rest.match(/^\s*(?:\([일월화수목금토]\))?\s*(?:[~∼〜]|부터)\s*(\d{1,2})\s*일/),v2=e&&iso(y,mo,+e[1]);
  if(v2&&v2>v)out.push({iso:v2,time:'',at:out[out.length-1].end,end:m.index+m[0].length+e[0].length,wrongDay:false,said:''});
 }
 return out;
}

/* ── 받은 공문 읽기 ── */
const DUE=/까지|기한|마감|제출일|이내/,ASK=/제출|신청|회신|보고|등록|접수|입력|응답|참여\s*명단/,HAPPEN=/일시|일자|날짜|기간|행사일|연수일|개최일|운영일/;
const BULLET=/^[\s\-–—·•◦○●□■▪▶☞※*ㅇ⇒→❍❏․∙ㆍ\uE000-\uF8FF]+|^\s*(?:\d{1,2}|[가-하])\s*[.)]\s*|^\s*[①-⑳➊-➓]\s*/;
const bare=s=>{let v=String(s||''),p;do{p=v;v=v.replace(BULLET,'');}while(v!==p);return v.trim();};
function lines(text){
 const src=String(text||'').replace(/\r/g,'').split(/\n|\t{2,}/).map(s=>s.replace(/[\u00a0\t]+/g,' ').replace(/ {2,}/g,' ').trim()).filter(Boolean),out=[];
 for(const l of src){const p=out[out.length-1];
  if(p&&(/^까지/.test(l)||(flat(p).length<=9&&/(기한|기간|마감일?|일시|일자|장소|대상|제출일|제목)$/.test(flat(p))&&!/^\d+\s*[.)]\s*[가-힣]/.test(l)&&!/[:：]/.test(l.slice(0,8)))))out[out.length-1]=p+(/^까지/.test(l)?'':': ')+l;else out.push(l);}
 return out;
}
const cutDates=(s,ds)=>{let v=s;[...ds].reverse().forEach(d=>{v=v.slice(0,d.at)+' '+v.slice(d.end);});return v;};
function whatOf(line,ds){
 let v=bare(cutDates(line,ds)).replace(/까지|이내/g,' ').replace(/[~∼〜]+/g,' ').replace(/\(\s*\)/g,' ').replace(/\s+/g,' ').trim();
 const verb=(v.match(/제출|신청|회신|보고|등록|접수|입력|응답/)||['제출'])[0],lab=flat(v.replace(/[:：\s.,)]+$/,''));
 if(!lab||/^[(\[]?(제출|신청|회신|보고|등록|접수|입력|모집|공고|응답)?(기한|기간|마감일?|일자|일)?[)\]]?$/.test(lab))return verb+' 마감';
 v=v.replace(/^[(\[]([^)\]]{2,14})[)\]]\s*/,'$1: ').replace(/^(제출|신청|회신|접수)?\s*(기한|기간|마감)\s*[:：]\s*/,'').replace(/[\s:：,.]+$/,'');
 return (v.length>42?v.slice(0,41)+'…':v)||verb+' 마감';
}
function eventName(s,head){
 const v=bare(s).replace(/[~∼〜]+/g,' ').replace(/\s*[:：]\s*/g,': ').replace(/\s+/g,' ').replace(/^[(\[]([^)\]]{2,14})[)\]]/,'$1').replace(/[\s:：,.\/]+$/,'').trim(),plain=/^(일시|일자|날짜|기간|대회기간|행사일|운영일)(?!\S{2})/;
 return ((!v||plain.test(v))&&head?head:v||'일정').slice(0,40);
}
/* opt: {near: 연도가 없는 날짜의 기준일, max: 기한과 일정을 몇 개까지} — 흐름도(flow-core.js)가 긴 계획서를 읽을 때 쓴다 */
function readLetter(text,today,opt={}){
 const L=lines(text),out={title:'',docNo:'',docDate:'',from:'',related:[],dues:[],events:[],asks:[],who:'',place:'',attach:[],wrong:[]};let m;
 const t=L.slice(0,60).find(l=>/^제\s*목\s*[:：]?\s*\S/.test(l));
 out.title=(t?t.replace(/^제\s*목\s*[:：]?\s*/,''):L.find(l=>flat(l).length>=6&&!/^(수신|경유|시행|우\d|협조|기안|검토|결재|전결|\d{4}\.)/.test(flat(l))&&!/(교육청|교육지원청|학교)$/.test(l))||'').replace(/[「」『』]/g,'').trim().slice(0,80);
 // 시행 체육건강과-1234(2026. 3. 5.)
 const s=L.find(l=>/^시행/.test(flat(l))&&/-\s*\d+/.test(l)),no=s&&s.match(/시\s*행\s*[:：]?\s*(.+?-\s*\d+)\s*\(?\s*(20\d\d\s*[.\-]\s*\d{1,2}\s*[.\-]\s*\d{1,2})?/);
 if(no){out.docNo=no[1].replace(/\s*-\s*/,'-').trim();out.docDate=no[2]?dates(no[2])[0]?.iso||'':'';}
 out.from=(L.find(l=>/^[가-힣\s]{2,30}(교육청|교육지원청|학교|교육원|연수원|센터|재단|공사|시청|군청|구청)(교육감|교육장|교장|장|원장|이사장)?$/.test(l)&&!/수신/.test(l))||'').replace(/\s+/g,' ').replace(/(교육청)교육감$|(교육지원청)교육장$/,'$1$2');
 const near=opt.near||out.docDate||today;
 let rel=false,att=false,head='';
 for(const l of L){
  if(/^\d?\s*[.)]?\s*관련(\s*근거|\s*문서)?\s*[:：]/.test(l)){rel=true;const v=l.replace(/^.*?[:：]\s*/,'');if(v)out.related.push(v);continue;}
  if(rel){if(/^[가-하]\s*[.)]/.test(l)&&/-\s*\d+|호|\(/.test(l)){out.related.push(bare(l));continue;}rel=false;}
  if(/^붙\s*임/.test(l)){att=true;const v=l.replace(/^붙\s*임\s*[:：]?\s*/,'');if(v)out.attach.push(v);if(/끝\.?\s*$/.test(l))att=false;continue;}
  if(att){if(/^\d+\s*[.)]/.test(l)&&out.attach.length<12){out.attach.push(l);if(/끝\.?\s*$/.test(l))att=false;continue;}att=false;}
  if(l===s||/^(수신|경유|우\s*\d{5})|\[시행|공포|개정/.test(l))continue;
  const ds=dates(l,near),clean=bare(l);if(!ds.length&&clean.length>=3&&clean.length<=36&&!/[:：]/.test(clean))head=clean;
  ds.filter(d=>d.wrongDay).forEach(d=>out.wrong.push({line:l,iso:d.iso,said:d.said,real:day(d.iso)}));
  if(ds.length){
   const cut=l.indexOf('까지'),before=cut<0?ds:ds.filter(d=>d.at<cut),last=(before.length?before:ds)[(before.length?before:ds).length-1],since=cut<0&&/^\s*(이후|부터|기준|현재|자로|전후)/.test(l.slice(last.end));
   if(since);
   else if(DUE.test(l)||ASK.test(cutDates(l,ds))&&!/일시/.test(l)){if(!out.dues.some(x=>x.date===last.iso&&x.line===l))out.dues.push({date:last.iso,time:last.time,what:whatOf(l,ds),line:l});}
   else if(HAPPEN.test(l))out.events.push({date:ds[0].iso,to:ds.length>1&&ds[ds.length-1].iso!==ds[0].iso?ds[ds.length-1].iso:'',time:ds[0].time,what:eventName(cutDates(l,ds),head),line:l});
  }
  if(!out.who&&(m=clean.match(/^\(?(?:참가\s*|지원\s*|신청\s*|모집\s*)?대상\)?\s*[:：]?\s+?(.{2,80})$/)||clean.match(/^\(?대상\)?\s*[:：]\s*(.{2,80})$/)))out.who=m[1].trim();
  if(!out.place&&(m=clean.match(/^\(?(?:행사\s*|연수\s*)?장소\)?\s*[:：]\s*(.{2,60})$/)))out.place=m[1].trim();
  if(!ds.length&&ASK.test(clean)&&/서식|양식|자료|방법|\d+\s*부|에듀파인|공문으로|메일|엑셀|서류|명단|첨부|누리집|홈페이지|링크/.test(clean)&&out.asks.length<6&&clean.length>=8&&clean.length<=160&&!out.asks.includes(clean))out.asks.push(clean);
 }
 out.attach=out.attach.map(a=>bare(a).replace(/\s*끝\.?\s*$/,'').trim()).filter(Boolean);
 out.dues.sort((a,b)=>a.date.localeCompare(b.date));out.dues=out.dues.slice(0,opt.max||15);out.events=out.events.slice(0,opt.max||10);
 out.rel=out.docNo?(out.from&&!out.docNo.includes(out.from)?out.from+' ':'')+out.docNo+(out.docDate?'('+korean(out.docDate).replace(/\(.\)$/,'')+')':''):'';
 out.short=W.titleOf(out.title.replace(/\s*(안내|알림|제출|협조|요청|통보|실시|개최|신청)(\s*(요청|안내|알림|협조))*\s*$/,''))||out.title;
 return out;
}

/* ── 사업 정보: 한 번 적으면 모든 문서에 들어간다 ── */
const INFO=[['rel','근거 공문·계획','예: 체육건강과-1234(2026. 3. 5.)'],['when','일시','예: 2026. 4. 10. 09:00~15:00'],['place','장소',''],['who','대상','예: 5학년 1반 학생'],['n','인원(명)','숫자만'],['goal','목적',''],['need','준비물',''],['fee','참가비',''],['ask','문의','']];
const label=k=>INFO.find(x=>x[0]===k)[1];
const RE={when:/^(?:운영\s*|행사\s*|체험\s*)?(?:일시|일자|날짜|기간|행사일)\s*[:：]\s*(.+)$/,place:/^(?:체험\s*|행사\s*|운영\s*)?장소\s*[:：]\s*(.+)$/,who:/^(?:참가\s*|운영\s*)?대상\s*[:：]\s*(.+)$/,n:/^(?:참가\s*|참여\s*)?인원\s*[:：]\s*(.+)$/,goal:/^목적\s*[:：]\s*(.+)$/,need:/^(?:개인\s*)?준비물\s*[:：]\s*(.+)$/,fee:/^(?:참가비|비용|경비|수익자\s*부담(?:금|경비)?)\s*[:：]\s*(.+)$/,ask:/^문의(?:처)?\s*[:：]\s*(.+)$/,rel:/^(?:추진\s*근거|관련)\s*[:：]\s*(.+)$/};
const people=s=>{const c=[...String(s||'').matchAll(/(\d[\d,]*)\s*명/g)].map(x=>+x[1].replace(/,/g,''));return c.length?c:[];};
const headcount=s=>{const total=String(s||'').match(/(?:총|합계|모두)\s*(\d[\d,]*)\s*명/);if(total)return +total[1].replace(/,/g,'');return people(s)[0]||0;};
function infoFrom(text){
 const out={},L=lines(text);
 L.forEach((l,i)=>{const c=bare(l).replace(/\s*끝\.\s*$/,'');
  for(const k in RE){if(out[k])continue;const m=c.match(RE[k]);if(m&&(k!=='when'||/\d/.test(m[1]))&&!/확인 ?필요/.test(m[1])&&m[1].trim())out[k]=bare(m[1]).slice(0,200)||m[1].trim();}
  if(!out.goal&&/^목\s*적$/.test(c)&&L[i+1]&&!/확인 ?필요/.test(L[i+1]))out.goal=bare(L[i+1]).slice(0,200);});
 const n=headcount(out.n||'')||headcount(out.who||'');if(n)out.n=String(n);else if(out.n)out.n=(out.n.match(/\d+/)||[''])[0];
 Object.keys(out).forEach(k=>{if(!out[k])delete out[k];});return out;
}
const fillEmpty=(info,more)=>{const v={...info},added=[];INFO.forEach(([k])=>{if(!String(v[k]||'').trim()&&more[k]){v[k]=more[k];added.push(label(k));}});return {info:v,added};};
const infoLines=(info,keys=INFO.map(x=>x[0]))=>keys.filter(k=>String(info[k]||'').trim()).map(k=>label(k).replace('(명)','')+': '+(k==='n'?String(info[k]).replace(/\D/g,'')+'명':String(info[k]).trim()));

/* ── 문서 이어쓰기: 도우미의 칸에 넣을 값 ── */
const KINDS=[['plan','계획서',1],['pumi','품의',2],['letter','가정통신문',3],['report','결과보고서',1],['settle','정산서',1],['minutes','회의록',1],['gongmun','공문',0]];
const TYPE_OF={plan:'계획서',trip:'현장체험학습',pumi:'예산·품의',letter:'가정통신문',report:'결과보고',settle:'예산·품의',minutes:'회의록',klass:'학급경영',gongmun:'공문'};
const isTrip=t=>/체험학습|수학여행|수련|견학|답사/.test(t);
function fill(kind,{job,info={},year,money=[],planName=''}){
 const t=job.title,has=infoLines(info),plan=planName||info.rel||'';
 const cash=money.length?'예산: '+money.map(p=>p.name+' '+(p.amount||0).toLocaleString('ko-KR')+'원').join(', '):'';
 if(kind==='plan')return {'pl-kind':isTrip(t)?'trip':'plan','pl-title':`${year}학년도 ${t} ${/계획$/.test(t)?'':'운영 계획'}`.trim(),'pl-content':[...has,cash].filter(Boolean).join('\n')};
 if(kind==='minutes')return {'pl-kind':'minutes','pl-title':`${t} 협의회 회의록`,'pl-content':['회의 일시: ','회의 장소: ','참석자: ','안건: '+t,'나눈 이야기와 정한 것: '].join('\n')};
 if(kind==='pumi')return {'pm-title':t+' 물품 구입','pm-related':plan,'pm-budget':money[0]?money[0].subj||money[0].name:'','pm-purpose':info.goal?info.goal.replace(/[.\s]+$/,''):t+' 운영'};
 if(kind==='letter')return {'lt-title':t+' 안내','lt-content':infoLines(info,['when','place','who','goal','need','fee','ask']).join('\n')};
 if(kind==='gongmun')return {'gm-title':`${year}학년도 ${t}`,'gm-content':job.tasks?.find(x=>x.src&&!x.done)?.t||'','gm-detail':infoLines(info,['when','place','who','n']).join('\n'),rels:[info.rel].filter(Boolean)};
 return {'pl-kind':kind};
}

/* ── 결과보고서와 정산서: 기록만으로 쓰는 초안. 돈은 장부에서만 온다 ── */
const need=x=>`[확인 필요: ${x}]`;
/* money: [{name,subj,amount,req,paid,left,rows:[{title,date,paid,st}]}] */
function moneyPart(money,no){
 const spent=money.reduce((s,p)=>s+p.paid,0),out=[`${no}. 예산 집행`];
 if(!money.length)return [...out,'  가. 집행액: '+need('예산을 쓰지 않았으면 비예산')];
 const KO='가나다라마바사아자차카타파하';let i=0;const add=s=>out.push('  '+KO[Math.min(i++,13)]+'. '+s);
 const amount=money.reduce((s,p)=>s+(p.amount||0),0);if(amount)add('배정액: '+won(amount));
 add('집행액: '+won(spent));if(amount)add('집행 잔액: '+(amount<spent?'배정액보다 '+won(spent-amount)+' 더 씀':won(amount-spent)));
 const rows=money.flatMap(p=>p.rows).filter(r=>r.st!=='req');if(rows.length){add('집행 내역');rows.forEach((r,k)=>out.push(`    ${k+1}) ${r.title}: ${r.paid.toLocaleString('ko-KR')}원${r.date?' ('+korean(r.date)+')':''}`));}
 return out;
}
function report({job,info={},year,money=[],docs=[]}){
 const done=(job.tasks||[]).filter(t=>t.done).sort((a,b)=>a.done.localeCompare(b.done)),KO='가나다라마바사아자차카타파하',res=String(job.result||'').trim();
 return [`${year}학년도 ${job.title} 결과 보고`,'',`1. 관련: ${info.rel||need('관련 공문이나 계획')}`,'','2. 운영 개요',`  가. 일시: ${info.when||need('일시')}`,`  나. 장소: ${info.place||need('장소')}`,`  다. 대상: ${info.who||need('대상')}${info.n&&!headcount(info.who)?' '+info.n+'명':''}`,...(info.goal?['  라. 목적: '+info.goal]:[]),'',
  '3. 추진 내용',...(done.length?done.slice(0,14).map((t,i)=>`  ${KO[i]}. ${t.t} (${korean(t.done)})`):['  가. '+need('한 일')]),'',...moneyPart(money,4),'','5. 운영 결과',...(res?res.split(/\n+/).slice(0,14).map((l,i)=>`  ${KO[i]}. ${l.trim()}`):['  가. '+need('잘된 점')]),'','6. 개선할 점','  가. '+need('다음에 고칠 점'),'',
  attachLine(docs)].join('\n');
}
const attachLine=d=>!d.length?'끝.':d.length===1?`붙임  ${d[0]} 1부.  끝.`:'붙임  '+d.map((x,i)=>(i?'      ':'')+`${i+1}. ${x} 1부.`+(i===d.length-1?'  끝.':'')).join('\n');
function settleText({job,year,money=[],info={}}){
 return [`${year}학년도 ${job.title} 정산서`,'',`1. 관련: ${info.rel||need('관련 공문이나 계획')}`,'',...moneyPart(money,2),'','붙임  정산표 1부.  끝.'].join('\n');
}

/* ── 내기 전 검사: 문서끼리, 그리고 사업 정보·장부와 다른 곳 ── */
const num=s=>Number(String(s).replace(/[^\d]/g,''));
function read1(d,near){
 const i=infoFrom(d.text),t=String(d.text||''),ds=i.when?dates(i.when,near):[];
 const spent=t.match(/집행액\s*[:：]\s*금?\s*([\d,]+)\s*원/),total=t.match(/(?:소요\s*예산|총\s*예산|합계|총액)\s*[:：]?\s*(?:금|총)?\s*([\d,]{4,})\s*원/);
 return {name:d.name,type:d.type,day:ds[0]?.iso||'',to:ds.length>1?ds[ds.length-1].iso:'',place:i.place||'',n:+i.n||0,spent:spent?num(spent[1]):null,total:total?num(total[1]):null};
}
const samePlace=(a,b)=>{const x=flat(a).replace(/[^가-힣A-Za-z0-9]/g,''),y=flat(b).replace(/[^가-힣A-Za-z0-9]/g,'');return x.includes(y)||y.includes(x)||W.alike(x,y)>=.6;};
/* docs: [{name,type,text}], money: 장부, → [{what,a:[이름,값],b:[이름,값]}] */
function compare({docs=[],info={},money=[],near=''}){
 const out=[],list=docs.filter(d=>d.type!=='공문'&&d.type!=='회의록'&&d.text).map(d=>read1(d,near)),me=read1({name:'사업 정보',type:'',text:infoLines(info).join('\n')},near);
 const chk=(what,key,same,show)=>{const v=[me,...list].filter(x=>x[key]);if(v.length<2)return;const base=v[0];v.slice(1).forEach(x=>{if(!same(base[key],x[key]))out.push({what,a:[base.name,show(base)],b:[x.name,show(x)]});});};
 chk('날짜','day',(a,b)=>a===b,x=>korean(x.day));chk('장소','place',samePlace,x=>x.place);chk('인원','n',(a,b)=>a===b,x=>x.n+'명');
 const spent=money.reduce((s,p)=>s+p.paid,0),amount=money.reduce((s,p)=>s+(p.amount||0),0),reqs=money.flatMap(p=>p.rows.map(r=>r.req)).filter(v=>v!=null);
 list.forEach(d=>{
  if(d.spent!=null&&money.length&&d.spent!==spent)out.push({what:'쓴 돈',a:['예산 장부',spent.toLocaleString('ko-KR')+'원'],b:[d.name,d.spent.toLocaleString('ko-KR')+'원']});
  if(d.total&&/품의/.test(d.type+d.name)&&d.spent==null&&reqs.length&&!reqs.includes(d.total)&&reqs.reduce((s,v)=>s+v,0)!==d.total)out.push({what:'품의 금액',a:['예산 장부',reqs.map(v=>v.toLocaleString('ko-KR')+'원').join(', ')],b:[d.name,d.total.toLocaleString('ko-KR')+'원']});
  if(d.total&&/계획|체험/.test(d.type)&&amount&&d.total!==amount)out.push({what:'예산',a:['예산 장부',amount.toLocaleString('ko-KR')+'원'],b:[d.name,d.total.toLocaleString('ko-KR')+'원']});
 });
 return out;
}

/* ── 우리 학교 말투로: 결재받은 문서를 틀로만 쓴다 ── */
const hide=s=>String(s||'').replace(/\d{6}\s*-\s*[1-4]\d{6}/g,'[번호]').replace(/0\d{1,2}[-)\s.]{1,2}\d{3,4}[-\s.]\d{4}/g,'[전화번호]').replace(/[\w.+-]+@[\w-]+\.[\w.]+/g,'[메일]');
const styleText=(text,max=12000)=>hide(String(text||'').replace(/[ \t]+/g,' ').replace(/\n{3,}/g,'\n\n').trim()).slice(0,max);
/* 새 문서에 지난 문서의 날짜·금액이 남았는지. input = 이번에 준 값 */
function leftovers(text,old,input){
 const src=JSON.stringify(input||{}),known=new Set(dates(src).map(d=>d.iso)),before=new Set(dates(old).map(d=>d.iso)),out=[];
 dates(text).forEach(d=>{if(before.has(d.iso)&&!known.has(d.iso)&&!out.includes(korean(d.iso)))out.push(korean(d.iso));});
 const cash=s=>new Set([...String(s||'').matchAll(/\d{1,3}(?:,\d{3})+(?=\s*원)/g)].map(m=>m[0])),mine=cash(src);
 const oldCash=cash(old);cash(text).forEach(v=>{if(oldCash.has(v)&&!mine.has(v)&&!src.includes(v.replace(/,/g,'')))out.push(v+'원');});
 return out;
}
return {INFO,KINDS,TYPE_OF,dates,lines,bare,korean,readLetter,infoFrom,infoLines,fillEmpty,fill,report,settleText,compare,styleText,leftovers,headcount,isTrip};
});
