/* 1년 업무 흐름도 계산: 문서에서 날짜 모두 찾기, 같은 일끼리 묶기, 마지막 판만 고르기, 네 묶음으로 나누기,
   학사일정표 읽기, 올해 날짜로 옮기기.
   화면도 저장도 AI도 없는 순수 계산입니다. 날짜는 'YYYY-MM-DD', 학년도는 3월에 시작합니다.
   찾은 날짜에는 늘 근거 문장 한 줄(line)이 붙고, 옮긴 날짜는 모두 '예상'입니다. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./work-core.js'),require('./doc-flow.js'));else root.FlowCore=factory(root.WorkCore,root.DocFlow);})(typeof window!=='undefined'?window:globalThis,function(W,F){
'use strict';
const WEEK='일월화수목금토',pad=n=>String(n).padStart(2,'0'),flat=s=>String(s||'').replace(/\s+/g,''),{add,gap,schoolYear}=W;
const iso=(y,m,d)=>{const t=new Date(Date.UTC(y,m-1,d));return t.getUTCMonth()===m-1&&t.getUTCDate()===d?y+'-'+pad(m)+'-'+pad(d):'';};
const wd=d=>new Date(d+'T00:00:00Z').getUTCDay(),day=d=>WEEK[wd(d)],md=d=>+d.slice(5,7)+'월 '+ +d.slice(8,10)+'일',mdw=d=>md(d)+'('+day(d)+')';
const lastDay=(y,m)=>new Date(Date.UTC(y,m,0)).getUTCDate();
/* 연도가 없는 날짜를 그 학년도 안(3월~2월)으로 읽게 하는 기준일. dates 는 기준일보다 60일 넘게 앞이면 이듬해로 본다 */
const nearOf=y=>y+'-04-30';
const cut=(s,n)=>s.length>n?s.slice(0,n-1)+'…':s;

/* ── 공휴일 ──
   확인한 날 2026-12-28. 이 자료를 만든 컴퓨터에서는 정부 누리집이 열리지 않아, 다른 창에서 읽은 두 자료와 검색 결과를 서로 견주었다.
   - 한국천문연구원 달력자료 https://astro.kasi.re.kr/kor/life/post/calendarData (2026·2027·2028년. "공식 발표 전 자료"라고 적혀 있음)
   - 인사혁신처 보도자료(2026-04-29) https://www.mpm.go.kr/mpm/comm/newsPress/newsPressRelease/?cntId=4250&mode=view (노동절·제헌절이 2026년부터 공휴일)
   - 2027년 월력요항 발표(2026-06-29)를 다룬 기사들: 대체공휴일 7일이 아래와 같음
   확인하지 못한 것: 2027년 월력요항 본문과 법령 조문, 2026년에 따로 정한 임시공휴일. 2025년은 확인하지 못해 넣지 않았다.
   2028년은 아직 정부 발표 전이라 1~2월만 SOON 에 따로 두고, 화면에 '발표 전'이라고 밝힌다. 해마다 월력요항이 나오면(6월쯤) 여기에 더한다. */
const HOLIDAYS={
 2026:{'01-01':'신정','02-16':'설날 연휴','02-17':'설날','02-18':'설날 연휴','03-01':'삼일절','03-02':'대체공휴일(삼일절)','05-01':'노동절','05-05':'어린이날','05-24':'부처님오신날','05-25':'대체공휴일(부처님오신날)','06-03':'지방선거일','06-06':'현충일','07-17':'제헌절','08-15':'광복절','08-17':'대체공휴일(광복절)','09-24':'추석 연휴','09-25':'추석','09-26':'추석 연휴','10-03':'개천절','10-05':'대체공휴일(개천절)','10-09':'한글날','12-25':'성탄절'},
 2027:{'01-01':'신정','02-06':'설날 연휴','02-07':'설날','02-08':'설날 연휴','02-09':'대체공휴일(설날)','03-01':'삼일절','05-01':'노동절','05-03':'대체공휴일(노동절)','05-05':'어린이날','05-13':'부처님오신날','06-06':'현충일','07-17':'제헌절','07-19':'대체공휴일(제헌절)','08-15':'광복절','08-16':'대체공휴일(광복절)','09-14':'추석 연휴','09-15':'추석','09-16':'추석 연휴','10-03':'개천절','10-04':'대체공휴일(개천절)','10-09':'한글날','10-11':'대체공휴일(한글날)','12-25':'성탄절','12-27':'대체공휴일(성탄절)'}
};
const SOON={2028:{'01-01':'신정','01-26':'설날 연휴','01-27':'설날','01-28':'설날 연휴'}};
const holiday=d=>HOLIDAYS[+d.slice(0,4)]?.[d.slice(5)]||(SOON[+d.slice(0,4)]?.[d.slice(5)]?SOON[+d.slice(0,4)][d.slice(5)]+'(발표 전)':'');
/* 한 학년도의 공휴일과, 아직 확인되지 않은 해 */
function holidaysOf(year){
 const out=[];for(const src of [HOLIDAYS,SOON])for(const y of [year,year+1])Object.keys(src[y]||{}).forEach(k=>{const d=y+'-'+k;if(schoolYear(d)===year)out.push({date:d,name:holiday(d)});});
 return {list:out.sort((a,b)=>a.date.localeCompare(b.date)),soon:[year,year+1].filter(y=>!HOLIDAYS[y]&&SOON[y]),none:[year,year+1].filter(y=>!HOLIDAYS[y]&&!SOON[y])};
}

/* ── 네 묶음 ── */
const GROUPS=[['all','교사라면 매년','담당 업무가 바뀌어도 해마다 하는 일'],['home','담임이라면 매년','담임을 맡은 해에 하는 일'],['duty','내 담당 업무','맡은 해에만 하는 일'],['once','올해만 한 일','지도에 옮기지 않고 적어만 두는 일']];
const GROUP_NAMES={grade:'우리 학년이 하는 일',...Object.fromEntries(GROUPS.map(g=>[g[0],g[1]])),'':'확인해 주세요'};
/* 해마다 하는 일의 기본 목록. ask = 「이건 하셨나요?」에서 묻는가. edu(교육·연수)는 올린 문서를 가려 묶는 데만 쓰고 화면에서 따로 묻지 않는다(2026-12-30 선생님 요청).
   의무 교육의 이름은 2026-12-28 에 검색 결과로 본 시도교육청 연수원의 법정·필수 연수 묶음에서 가져왔다(본문은 열어 보지 못함):
   서울특별시교육청교육연수원 https://www.seti.go.kr , 강원 https://www.geti.or.kr , 전남 https://www.jnstudy.kr , 양산교육지원청 https://ysedu.gne.go.kr (심폐소생술 등 응급처치, 학교안전교육)
   횟수·시간·근거 조문은 확인하지 못해 적지 않았다. 해와 지역마다 다르므로 화면에도 "최종 기준은 학교 공문"이라고 밝힌다. */
const YEARLY=[
 {id:'self',name:'자기실적평가서',g:'all',re:/자기실적/,ask:true},
 {id:'point',name:'학교폭력 예방 기여교원 가산점',g:'all',re:/가산점/,ask:false},
 {id:'award',name:'유공교원 표창',g:'all',re:/^(?!.*(학생|어린이|학부모)).*(공적(조서|요약서)|유공교원|모범교원|교원표창|표창.{0,4}(추천|상신))/,ask:false},
 {id:'violence',name:'학교폭력 예방교육',g:'all',re:/학교폭력.{0,6}(예방|근절)|학폭예방/,edu:true,ask:true},
 {id:'child',name:'아동학대 예방·신고의무자 교육',g:'all',re:/아동학대/,edu:true,ask:true},
 {id:'four',name:'성희롱 등 폭력 예방교육',g:'all',re:/^(?!.*(조회|동의)).*(성희롱|성폭력|성매매|가정폭력|4대폭력|성인지|폭력예방통합)/,edu:true,ask:true},
 {id:'aware',name:'장애인식개선교육',g:'all',re:/장애인?인식개선|장애이해교육/,edu:true,ask:true},
 {id:'disabled',name:'장애인학대 신고의무자 교육',g:'all',re:/^(?!.*(조회|동의)).*장애인학대/,edu:true,ask:true},
 {id:'welfare',name:'긴급복지 신고의무자 교육',g:'all',re:/긴급복지/,edu:true,ask:true},
 {id:'clean',name:'청렴·부패방지 교육',g:'all',re:/청렴|부패방지|청탁금지|부정청탁|행동강령|이해충돌/,edu:true,ask:true},
 {id:'privacy',name:'개인정보보호·정보보안 교육',g:'all',re:/^(?!.*(동의|수집|신청|명단|목록)).*(개인정보|정보보안)/,edu:true,ask:true},
 {id:'cpr',name:'심폐소생술·응급처치 교육',g:'all',re:/심폐소생|응급처치/,edu:true,ask:true},
 {id:'safe',name:'교직원 안전교육',g:'all',re:/^(?!.*(체험|수련|수영|수상|익사|여행|체육|실험|과학실|학년|학생)).*안전교육/,edu:true,ask:true},
 {id:'rights',name:'교육활동 침해 예방교육',g:'all',re:/교육활동침해.{0,4}예방|교권.{0,4}예방/,edu:true,ask:true},
 {id:'life',name:'자살 예방·생명존중 교육',g:'all',re:/자살예방|생명존중/,edu:true,ask:true},
 {id:'virus',name:'감염병 예방교육',g:'all',re:/감염병.{0,6}(교육|연수)/,edu:true,ask:true},
 {id:'rate',name:'교원평가',g:'all',re:/교원능력개발|교원역량개발|교원업적평가|다면평가/,ask:false},
 {id:'open',name:'수업 공개',g:'all',re:/공개수업|수업공개|동료장학|과정안|자기장학/,ask:false},
 {id:'curri',name:'학년·학급 교육과정',g:'home',re:/(학급|학년)교육과정/,ask:false},
 {id:'room',name:'교실 안전점검',g:'home',re:/(교실|특별실|담당구역).{0,8}안전점검/,ask:false},
 {id:'klass',name:'학급경영',g:'home',re:/학급경영|학급운영|학급살이|학급규칙/,ask:true},
 {id:'record',name:'통지표·생활기록부',g:'home',re:/통지표|생활기록부|생기부|행동발달|행발|학기말종합의견/,ask:true},
 {id:'parent',name:'학부모 상담',g:'home',re:/학부모상담|상담주간/,ask:true}
];
const OWN=/이수|수료|내연수|연수실적|참석확인/,TEAM=/운영계획|추진계획|실시계획|시행계획|교육계획|예산|품의|정산|실적보고|실적제출|추진실적|운영결과|운영보고|전교생|전교직원|전체교직원|학생대상|캠페인/,SUM=/현황|명단|집계|취합|미이수/;
const ONCE=/\d+주년|이전|신축|증축|공사|파견|출장|공모전|임시대체/;
/* 학생 개인의 일이 담겼을 수 있는 문서. '신고의무자 교육'이나 '예방교육 계획'은 걸리지 않게 이름을 먼저 본다 */
const PRIVATE=/(학교폭력|학폭).{0,8}(사안|조사|접수|전담기구|심의|확인서|신고서|조치)|사안(조사|처리|보고|접수)|진술서|학생확인서|상담(기록|일지|카드|내용)|아동학대.{0,4}(신고서|사안|의심)|위기학생|정서행동특성|선도위원회|생활교육위원회|교권보호위원회|침해사안|진단서|개별화교육|특수교육대상자|학업중단|결석생|미인정결석/;
/* 이름에 이런 말이 있으면 계획이나 안내가 아닌 한 개인의 기록이다: 심리검사, 범죄경력 조회, 건강 상태, 장학금 신청, 동의서, 탄원서 */
const PERSONAL=/심리(평가|검사)|지능검사|K-?WISC|KOLRA|선별검사|범죄(경력|전력)|성범죄|상담(실적|부|일정표|신청서)|탄원서|건강상태|건강조사|학습클리닉|(장학금|치료비|교육비|급식비).{0,6}신청서|관계회복|위기관리|동의서|개인정보.{0,4}동의|소견서|입원|결석(신고|계)|보조.{0,6}대상자|비상연락망|학생부/i;
const PRIVATE_TEXT=/사안\s*(번호|개요)|진술서|(피해|가해|관련)\s*학생\s*(성명|이름)|상담\s*(내용|일시)\s*[:：][\s\S]{0,200}학생/;
function isPrivate(name,text){
 const n=flat(name).replace(/[·・.]/g,'');if(PRIVATE.test(n))return true;
 if(PERSONAL.test(n)&&!/계획|안내|연수|매뉴얼|지침/.test(n.replace(/치료비지원계획.*신청서/,'')))return true;
 return !/계획|안내|연수|교육/.test(n)&&PRIVATE_TEXT.test(String(text||'').slice(0,800));
}
const yearlyOf=(name,text)=>{const n=flat(name).replace(/[·・.]/g,''),hit=YEARLY.find(y=>y.re.test(n));if(hit)return hit;const h=flat(String(text||'').split('\n').slice(0,4).join(' ').slice(0,120)).replace(/[·・.]/g,'');return YEARLY.find(y=>y.re.test(h))||null;};
/* 문서 하나가 어느 묶음인가 → {g, why, id}. g 가 '' 이면 선생님께 여쭙는다 */
function groupOf({name,text='',type='',gov=false}){
 const n=flat(name).replace(/[·・.]/g,''),y=yearlyOf(name,text),kind=type||W.classify(name,text);
 if(y&&y.edu){
  const own=OWN.test(n),team=TEAM.test(n),sum=SUM.test(n);
  if(team&&!own)return {g:'duty',id:y.id,why:'학교 전체의 계획·예산·실적 문서로 보여요'};
  if(own&&!team&&!sum)return {g:'all',id:y.id,why:'내가 교육을 받은 기록으로 보여요'};
  if(gov)return {g:'',id:y.id,why:'받은 공문이라, 내가 받을 교육인지 맡은 업무인지 알 수 없어요'};
  return {g:'',id:y.id,why:own||sum?'내 이수 기록인지, 학교 전체를 모은 것인지 알 수 없어요':'내가 받은 교육인지, 맡아서 한 일인지 알 수 없어요'};
 }
 if(y)return {g:y.g,id:y.id,why:y.g==='home'?'담임이 해마다 하는 일이에요':'교사가 해마다 하는 일이에요'};
 if(ONCE.test(n))return {g:'once',id:'',why:'한 해에만 있는 일로 보여요'};
 if(kind==='추천·의견서')return {g:'once',id:'',why:'그때 한 번 쓰는 문서예요'};
 if(kind==='연수')return {g:'once',id:'',why:'해마다 받는 의무 교육 목록에 없는 연수예요'};
 if(/학급/.test(n))return {g:'home',id:'',why:'학급 일로 보여요'};
 if(!gov&&kind!=='평가계획'&&(n.match(/\d학년(?!도)/g)||[]).length===1&&!/[,~·]\d학년/.test(n)&&/현장체험|수련|여행|계획|안내|결과|품의|구입/.test(n))return {g:'home',id:'',why:'한 학년의 일이라 담임이라서 하는 일로 보여요'};
 if(kind==='평가계획')return /학교평가|교육과정평가/.test(n)?{g:'duty',id:'',why:'학교 단위 평가 문서로 보여요'}:{g:'all',id:'',why:'수업하는 교사가 해마다 세우는 평가 계획이에요'};
 if(gov)return {g:'',id:'',why:'받은 공문만 있어 맡은 업무인지 알 수 없어요'};
 if(/계획서|예산·품의|결과보고|현장체험학습|가정통신문|채용·강사|교육과정|회의록|장학·공개수업|공문/.test(kind))return {g:'duty',id:'',why:'계획·품의·보고처럼 업무를 맡아 만든 문서예요'};
 return {g:'',id:'',why:'이름만으로는 어떤 일인지 알 수 없어요'};
}

/* ── 파일 이름 다듬기 ──
   업무포털에서 받은 이름: "(우리학교-1382 (첨부) ○○교육지원청 ○○과) 제목", "○○교육지원청 ○○과_(붙임2) 제목" → 보낸 곳과 제목
   self: 파일마다 붙은 선생님 이름(업무 이름에 섞이지 않게 뺀다) */
function cleanName(name,self=[]){
 let s=String(name||'').normalize('NFC'),from='';const m=s.match(/^\s*\([^()]*-\d+\s*\((?:첨부|본문|붙임)\)\s*([^()]*)\)\s*/)||s.match(/^\s*([가-힣]{2,20}(?:교육지원청|교육청|교육원|연수원|시청|도청)(?:\s+[가-힣]+(?:과|부|팀|센터|원))?)\s*_\s*/);
 if(m){from=m[1].trim();s=s.slice(m[0].length);}
 self.forEach(n=>{s=s.split(n).join(' ');});s=s.replace(/[(\[]\s*[)\]]/g,' ');
 s=s.replace(/(?<![\d.])(2\d)년(?!\s*\d)/,'20$1년');
 for(let p='';p!==s;){p=s;s=s.replace(/^[\s★☆♣♧◆◇■□●○※_.\-]+/,'').replace(/^[(\[【]\s*(붙임|첨부|별첨|협조|협조_공문|수합|제출|공유|\d{1,2})\s*\d*\s*[)\]】]\s*/,'').replace(/^(붙임|첨부|별첨)\s*\d*\s*(?:[).:_]|(?=\s)|(?=20\d\d))\s*/,'').replace(/^\d+(?:-\d+)+\s+/,'').replace(/^\d{1,2}\s*[.)]\s+/,'');}
 s=s.replace(/^\s*[초중고]\s+/,'');
 return {name:s.trim()||String(name||''),from};
}
/* 여러 파일의 괄호 안이나 밑줄 뒤에 거듭 나오는 이름 = 파일을 만든 선생님 */
function selfNames(names){
 const n={};names.forEach(x=>new Set([...String(x).normalize('NFC').matchAll(/[(_]\s*([가-힣]{3})\s*(?=[)_.]|$)/g)].map(m=>m[1])).forEach(v=>{if(new RegExp('^'+FULL+'$').test(v)&&!NOTNAME.test(v)&&!/[서표안장록과식물용생원실부]$/.test(v))n[v]=(n[v]||0)+1;}));
 return Object.keys(n).filter(k=>n[k]>=3);
}
const TPL=/서식|양식|예시|샘플|학교명|(^|[^\d])[0○]학년|참고|매뉴얼|편람|길라잡이|작성법|작성방법|이용절차|도움자료|신구대조|시간표|자료집|사용법/,ROSTER=/명단|명부|명렬|일람표|등록부|방배정|모둠|사이즈|투표용지|이름표|등록원서|발표원서|목록$/;
/* 날짜가 이보다 많이 적힌 문서는 시수표나 차시 계획이다. 그 날짜들은 업무 일정이 아니다 */
const MANY=12;
/* "선거 일시: 10시~", "만족도 조사 개요", "운영 기간(*바뀔 수 있음)" 에서 무슨 일인지만 남긴다. 남는 것이 없으면 '' (화면은 문서나 업무 이름을 쓴다) */
function label(what){
 let s=String(what||'');if(s.includes('|'))s=s.split('|').find(x=>(x.match(/[가-힣]/g)||[]).length>=3)||'';s=s.replace(/^[^가-힣A-Za-z0-9(「『]+/,'').replace(/\([^)가-힣]*\)?/g,' ').replace(/\s+/g,' ').trim();
 const c=s.split(/\s*[:：]\s*/)[0];if(c!==s&&/[가-힣]{2}/.test(c))s=c;
 s=s.replace(/\s*[(（]?\*.*$/,'').replace(/\s*(운영|행사)?\s*(일시|일자|날짜|기간|개요)$/,'').replace(/([가-힣]{2,}(?:종료|조사|검진|발표))일$/,'$1').replace(/(\s*,)+\s*\d*$/,'').replace(/^([^(]*)\)/,'$1').replace(/^[\s,.\-~·]+|[\s,.\-~·]+$/g,'');
 return /안녕하|합니다|습니다|바랍니다|드립니다/.test(s)||flat(s).length>34||(s.match(/[가-힣]/g)||[]).length<3&&!/^(면접|투표|연수|답사)$/.test(s)||GENERIC.test(flat(s))?'':s;
}

/* ── 문서에서 날짜 모두 찾기 ──
   kind: draft(기안) due(제출) apply(신청) event(행사) train(내가 받은 교육) etc(그 밖) */
const KIND_NAMES={draft:'기안',due:'제출',apply:'신청',event:'행사',train:'교육',etc:'그 밖'};
const DRAFT_TYPES=/계획서|예산·품의|결과보고|현장체험학습|가정통신문|채용·강사|교육과정|평가계획|학급경영|장학·공개수업|자기실적평가|통지표·생기부/;
const OFF_TYPES=['수업 자료','추천·의견서'];
const GENERIC=/^([가-힣]*(초|중|고)?등?학교|[월화수목금토일]요일|(주요|상세|세부)(내용|계획|일정)|발송일?|제출년월일|점검일?|견적일?|방학|(이론)?교육희망일시|기타사항|일시|일자|날짜|기간|일정|시기|때|개요|(운영|행사|대회|체험|추진|실시|교육|연수|활동|회의)?(일시|일자|날짜|기간|기일|개요|방침|계획|일정|목적|내용|방법|사항|장소|근거|일)|세부(추진)?(계획|내용|일정)|목적|방침|장소|대상|(제출|신청|회신|보고|등록|접수|입력|응답)?마감|납품기한|비고|구분|내용|순|일정표)$/;
const SKIP=/생년월일|출생|개정|공포|고시|법률|시행령|시행규칙|훈령|예규|조례|제\s*\d+\s*호|호봉|임용|유효\s*기간|유\s*효\s*기\s*간|보유\s*(및\s*이용\s*)?기간|보관|(평가|평정|대상|근무|산정)\s*(대상)?\s*기간|전년도|매년|사안|가해|피해|등교\s*시|\|.*\||계약\s*기간\s*만료/;
const DRAFT_WORD=/(계획|계획서|안내장|보고서|품의서?|기본안)\s*(을|를)?\s*(수립|작성|기안|결재|상신|올리기)|품의|기안|내부\s*결재/;
/* 연도 없이 적힌 날짜의 요일이 다르면 앞뒤 해를 견준다 (2월에 미리 쓴 새 학년 계획) */
function settle(d,lo,hi){
 if(d.wrongDay)for(const n of [-1,1]){const v=iso(+d.iso.slice(0,4)+n,+d.iso.slice(5,7),+d.iso.slice(8,10));if(v&&day(v)===d.said&&v>=lo&&v<=hi)return v;}
 return d.iso;
}
const BARE_MD=/^\(?\s*(\d{1,2})\s*[.\/]\s*(\d{1,2})\s*\.?\s*\)?$/;
/* 표의 날짜 칸: "4.15", "4/15", "4.15~4.20" 처럼 짧게 적은 것도 날짜로 읽는다 */
function cellDates(cell,near){
 const s=String(cell||'').replace(/\s*\n\s*/g,' ').trim();if(!s)return [];
 const ds=F.dates(s,near);if(ds.length&&!/[~∼〜-]/.test(s))return ds;
 const p=s.split(/\s*[~∼〜]\s*|\s+-\s+/);
 if(p.length<=2&&p.every(x=>BARE_MD.test(x)||/^\d{1,2}\s*[.\/]\s*\d{1,2}\s*\.?\s*\([일월화수목금토]\)$/.test(x)))return F.dates(p.map(x=>x.replace(/^\(?\s*(\d{1,2})\s*[.\/]\s*(\d{1,2})\s*\.?\s*\)?/,'$1월 $2일')).join(' ~ '),near);
 return ds;
}
const cutDates=(s,ds)=>{let v=s;[...ds].reverse().forEach(d=>{v=v.slice(0,d.at)+' '+v.slice(d.end);});return v;};
const tidy=s=>F.bare(String(s||'').replace(/\(\s*[일월화수목금토]?\s*\)/g,' ').replace(/[~∼〜]+/g,' ').replace(/까지|부터/g,' ').replace(/\s+/g,' ')).replace(/^[\s:：,.\-–·|/]+|[\s:：,.\-–·|/]+$/g,'').trim();
/* 표의 한 줄에서 날짜 칸 하나와 나머지 글을 짝지은 문장 */
function tableLines(tables,near){
 const out=[];
 (tables||[]).forEach(t=>t.rows.forEach(r=>{
  const cells=r.map(c=>String(c||'').replace(/\s*\n\s*/g,' ').trim()).filter((c,i,a)=>c&&a.indexOf(c)===i),dated=cells.filter(c=>c.length<=40&&cellDates(c,near).length&&!tidy(cutDates(c,F.dates(c,near))).match(/[가-힣]{3}/));
  if(dated.length!==1)return;const rest=cells.filter(c=>c!==dated[0]&&/[가-힣]/.test(c)&&c.length<=80&&!/^(일|월|화|수|목|금|토)$/.test(c));
  if(rest.length)out.push({ds:cellDates(dated[0],near),what:rest[0],line:cut(dated[0]+' '+rest.join(' · '),160)});
 }));return out;
}
/* 문서를 쓴 날: 시행 줄 → 이름 → 작성일 줄이나 날짜만 있는 마지막 줄 → 파일을 고친 날 */
function draftDay({name,L,letter,modified,moved,lo,hi}){
 const ok=d=>d&&d>=lo&&d<=hi;
 if(letter.docDate)return {date:letter.docDate,line:L.find(l=>/^시행/.test(flat(l)))||''};
 const n=W.dateIn(name,modified||'');if(ok(n))return {date:n,line:'파일 이름에 적힌 날'};
 const own=L.find(l=>/^(작성일|기안일|기안날짜|등록일|품의일|발송일|발행일|점검일|견적일|제출년월일)/.test(flat(F.bare(l))));
 if(own){const d=F.dates(own,nearOf(schoolYear(lo)))[0]?.iso||W.dateIn(own);if(ok(d))return {date:d,line:own};}
 const tail=L.slice(-12).reverse().find(l=>W.dateIn(l)&&!/[가-힣]{2}/.test(l.replace(/[년월일요]/g,'').replace(/\([일월화수목금토]\)/g,'')));
 if(tail&&ok(W.dateIn(tail)))return {date:W.dateIn(tail),line:tail};
 if(modified&&!moved&&ok(modified))return {date:modified,line:'파일을 고친 날',weak:true};
 return null;
}
/* 이름은 다음 학년도인데 그 학년도가 되기 전에 쓴 문서(12월에 여는 다음 해 학생자치회 선거). 요일이 맞는 날짜가 어느 해에 많은지 본다 */
function earlier(text,named){
 const n=y=>{const lo=y+'-03-01',hi=(y+1)+'-02-'+lastDay(y+1,2);let k=0;F.lines(text).slice(0,400).forEach(l=>F.dates(l,nearOf(y)).forEach(d=>{if(d.iso>=lo&&d.iso<=hi&&!d.wrongDay)k+=d.said?2:1;}));return k;};
 return n(named)>n(named-1)?named:named-1;
}
/* saved: 파일 안에 적힌 마지막으로 저장한 날. {name,text,tables,modified,moved,path,year,self} → {type,year,topic,core,title,gov,g,why,yid,secret,draft,items:[{kind,date,to,time,what,line}]} */
function readDoc(doc){
 const {text='',tables=[],modified='',moved=false,path='',self=[]}=doc,cl=cleanName(doc.name,self),name=cl.name,info=W.fileInfo({name,text,modified,moved}),pub=/수신/.test(flat(text))&&/시행/.test(flat(text));
 const L=F.lines(text),first=F.readLetter(text,modified||nearOf(info.year||2000));
 const head=String(text).slice(0,400).match(/(20\d\d)\s*학년도/),made=doc.saved||first.docDate||modified,named=doc.year||(/(20\d\d)\s*학년도/.test(name)?info.year:head?+head[1]:first.docDate?schoolYear(first.docDate):info.year),year=!doc.year&&made&&made<named+'-02-01'&&schoolYear(made)===named-1?earlier(text,named):named;
 const near=nearOf(year),lo=year+'-02-01',hi=(year+1)+'-02-'+lastDay(year+1,2),inside=d=>d>=lo&&d<=hi;
 // 받은 공문: 우리가 쓴 것(내부결재, 학교장 이름)은 기안으로 본다
 const gov=!!cl.from||pub&&!/수신(자)?[:：]?내부결재/.test(flat(text))&&!/학교장?$/.test(flat(first.from)),sender=cl.from||first.from;
 const type=pub&&(gov||info.type==='기타')?'공문':info.type,secret=isPrivate(name,text);
 const letter=F.readLetter(text,near,{near,max:60}),wrong=new Map();
 const fix=(line,date)=>{const d=F.dates(line,near).find(x=>x.iso===date);return d?settle(d,lo,hi):date;};
 // 회의록의 "- 운영 기간: 11.2.~" 은 바로 위의 "1) 포스터 그리기" 가 행사 이름이다(괄호 안의 이름은 뺀다)
 const above=line=>{const L=String(text||'').split('\n'),at=L.findIndex(l=>l.trim()&&l.trim()===String(line).trim());for(let k=at-1;at>0&&k>=Math.max(0,at-10);k--){const m=L[k].match(/^\s*(?:\d{1,2}|[가-하])[.)]\s+(.+)$/);if(!m||/[:：]/.test(m[1])||F.dates(m[1],near).length)continue;const s=label(m[1].replace(/\([^)]*\)/g,' '));if(flat(m[1]).length>30)return '';if(s&&!/(상세|세부)|월.{0,4}행사|회의$/.test(s))return s;}return '';};
 const items=[],push=i=>{if(!inside(i.date))return;if(i.to&&(i.to<=i.date||!inside(i.to)))i.to='';i.what=String(i.what||'').trim().replace(/([가-힣]{2,})(?:은|는|을|를) (제출|신청|회신|보고|입력)$/,'$1 $2');if(!i.main&&(SKIP.test(i.line)||/^[\s(]*[가-힣]+\d*-\d+\s*\(/.test(i.line)))return;const s=i.main?cut(i.what,44):label(i.what);if(i.kind==='etc'&&(!s||HOLI.test(flat(s))||/^(여름|겨울|봄|학년말)방학$/.test(flat(s))))return;if(!s&&i.kind==='event'&&/회의록|협의록/.test(type+name))i.what=above(i.line);else i.what=s;items.push({...i,line:cut(String(i.line||'').trim(),160)});};
 letter.dues.forEach(x=>push({kind:/신청|접수|모집|응모/.test(x.what+' '+x.line)&&!/신청서\s*제출/.test(x.line)?'apply':'due',date:fix(x.line,x.date),to:'',time:x.time,what:x.what.replace(/^(제출|신청|회신|보고|등록|접수|입력|응답) 마감$/,''),line:x.line}));
 letter.events.forEach(x=>push({kind:'event',date:fix(x.line,x.date),to:x.to?fix(x.line,x.to):'',time:x.time,what:x.what,line:x.line}));
 const seen=new Set(items.map(i=>i.date+'|'+flat(i.line)));
 const loose=(ds,what,line)=>{
  if(!ds.length||SKIP.test(line)||/^(관련|근거|시행|붙임|수신)/.test(flat(F.bare(line))))return;const w=tidy(what);if(!/[가-힣]{2}/.test(w)||GENERIC.test(flat(w)))return;
  const a=settle(ds[0],lo,hi),b=ds.length>1?settle(ds[ds.length-1],lo,hi):'';
  const kind=DRAFT_WORD.test(w)?'draft':/까지|기한|마감/.test(line)&&/제출|회신|보고|입력/.test(line)?'due':/신청|접수|모집/.test(w)?'apply':'etc';
  push({kind,date:a,to:b>a?b:'',time:ds[0].time||'',what:w,line});
 };
 tableLines(tables,near).forEach(t=>loose(t.ds,t.what,t.line));
 L.forEach(l=>{const ds=F.dates(l,near);if(!ds.length||l.length>300||seen.has(settle(ds[0],lo,hi)+'|'+flat(l))||items.some(i=>flat(i.line)===flat(cut(l,160))))return;loose(ds,cutDates(l,ds),l);});
 const title=cleanTitle(gov&&!cl.from?first.short||name:name)||W.titleOf(name);
 items.forEach(i=>{if(i.kind==='event'&&W.alike(flat(cleanTitle(i.what)),flat(title))>=.8)i.what='';});
 const sort=groupOf({name,text,type,gov}),own=!!sort.id&&sort.g!=='duty'&&OWN.test(flat(name)),draft=gov?null:draftDay({name,L,letter,modified,moved,lo,hi});
 if(draft&&own)push({kind:'train',date:draft.date,to:'',time:'',what:title,line:draft.line,main:true});
 else if(draft&&(DRAFT_TYPES.test(type)||pub||sort.id||type==='기타'&&/결과|공고|신청서|안내|계획|보고|답사|취합/.test(flat(name))))push({kind:'draft',date:draft.date,to:'',time:'',what:title,line:draft.line,main:true});
 if(items.filter(i=>i.kind==='etc').length>MANY||/^(교육과정|평가계획)$/.test(type)||sort.id==='point')for(let i=items.length;i--;)if(items[i].kind==='etc'||/^(교육과정|평가계획)$/.test(type)&&!items[i].main||sort.id==='point'&&!items[i].main)items.splice(i,1);
 if(items.length>MANY*3)items.splice(0,items.length,...items.filter(i=>i.main));
 const list=items.filter((i,n)=>items.findIndex(j=>j.date===i.date&&(j.kind===i.kind||i.kind==='etc')&&(flat(j.what)===flat(i.what)||!i.what||flat(j.what).includes(flat(i.what))))===n);
 const raw=flat(doc.name),named_=self.some(n=>raw.includes(n)),offWhy=secret?'secret':OFF_TYPES.includes(type)?'type':!named_&&TPL.test(raw)?'form':ROSTER.test(flat(cleanTitle(name)))&&!/계획|결과/.test(raw)?'roster':type==='기타'&&!sort.id&&!list.some(i=>i.kind!=='etc')?'none':'';
 return {name:doc.name,path,type,year,topic:info.topic,core:coreOf(gov&&!cl.from?first.short||name:name,path),title,gov,secret,g:sort.g,why:sort.why,yid:sort.id,draft:draft?.date||'',modified,from:gov?sender:'',
  items:secret?list.map(i=>({...i,what:'학생 관련 업무',line:''})):list,off:!!offWhy,offWhy};
}

/* ── 업무 이름과 묶기 ── */
const FILLER=/운영|계획서?|계획안|물품|구입|구매|품의서?|결과|보고서?|안내장?|안내문|가정통신문|정산서?|개최|실시|추진|신청서?|제출|협의회|회의록|협의록|참가|알림장?|요청|통보|협조|시행문?|공문|작성|양식|서식|붙임|세부|기본|관련|이수증?|(?<!본|참여)예산(?!제)|견적서?|지출|사용|강사비|강사|채용|모집|차량|임차|실적|현황|평가회|발송|배부|자료/g;
const cleanTitle=name=>W.titleOf(String(name||'').replace(/[+]/g,' ').replace(/(^|[\s_(])[가-힣]{1,4}초(등학교)?(?=[\s_()]|$)/g,'$1 ').replace(/\.(\w{2,5})$/,'')).replace(/[(\[【][^)\]】]*[)\]】]/g,' ').replace(/[_]+/g,' ').replace(/(최종|수정|초안|사본|복사본|완료)\s*(본|안)?\s*\d*(?=\s|$)/g,' ').replace(/(?<![가-힣A-Za-z0-9])v?\d{1,2}(?=\s|$)/gi,' ').replace(/^\s*\d{1,2}[.)]\s*/,'').replace(/\s*-\s*$/,'').replace(/\s+/g,' ').replace(/^[\s\-.]+|[\s\-.]+$/g,'');
const DIRTY_FOLDER=/^(\d+|20\d\d.*|\d{1,2}월|.*(기안|결재|공문|문서|업무|폴더|파일|자료|보관|완료|새|다운로드|바탕|나머지|기타|제출|서류|서식|양식|사진|영상|이미지|이것저것|잡동사니|임시|백업).*|(\d{2,4}\.?)?\d학년(\d반)?)$/;
/* 업무 이름의 열쇠: 모든 문서에 붙는 말(운영, 계획, 품의…)을 뺀 나머지. 남는 것이 없으면 폴더 이름을 쓴다 */
function coreOf(name,path=''){
 const strip=s=>W.topicOf(cleanTitle(s)||s).replace(FILLER,'').replace(/^(및|의|위한|대한|에따른)|(및|의|을|를|위한|대한|용)$/g,'');
 const c=strip(name);if(c.length>=2)return c;
 const dir=String(path).split('/').slice(0,-1).reverse().find(p=>p&&!DIRTY_FOLDER.test(flat(p)));const d=dir?strip(dir):'';
 return d.length>=2?d:c||W.topicOf(name);
}
/* 화면에 보일 이름: 열쇠와 같은 글자를 원래 띄어쓰기로 */
function nameOf(d){
 let s=cleanTitle(d.gov?d.title:d.name);const words=s.split(' ').filter(w=>{const c=flat(w).replace(FILLER,'').replace(/^(및|의)$/,'');return c.length>0;}).map(w=>{const c=w.replace(FILLER,'');return c.length>=2?c:w;});
 s=words.join(' ').replace(/\s+/g,' ').replace(/(^|\s)(및|의|을|를|위한|대한)(?=\s|$)/g,' ').replace(/\s+/g,' ').trim();
 return flat(s).length>=2&&d.core&&W.alike(flat(s).toLowerCase(),d.core)>=.5?s:d.core||s||d.title;
}
/* 선생님이 나눠 둔 폴더가 곧 업무다. 두 문서 넘게 든 폴더만 쓰고, 다른 폴더 이름이 문서 이름에 있으면(현장체험학습 폴더 안의 생존수영 답사) 그쪽으로 보낸다 */
const folderName=p=>String(p).replace(/[(\[][^)\]]*$/,'').replace(/[(\[][^)\]]*[)\]]/g,' ').replace(/^\s*\d{1,2}[.)_\-\s]+/,'').replace(/(?<!\d)20\d\d\s*(학년도|년도|년)?/g,' ').replace(/\s+/g,' ').trim();
const folderOf=path=>{const p=String(path||'').split('/').slice(0,-1).reverse().find(p=>p&&!DIRTY_FOLDER.test(flat(p))&&flat(folderName(p)).length>=2);return p?folderName(p):'';};
function withFolders(docs){
 const n=new Map();docs.forEach(d=>{const f=folderOf(d.path);if(f)n.set(f,(n.get(f)||0)+1);});
 const over=new Set();docs.forEach(d=>{const own=folderOf(d.path);String(d.path||'').split('/').slice(0,-1).forEach(p=>{const f=folderName(p);if(own&&f!==own&&n.has(f))over.add(f);});});
 const dirs=[...n].filter(([f,c])=>c>=2&&!over.has(f)).map(([f])=>f).sort((a,b)=>flat(b).length-flat(a).length);
 docs.forEach(d=>{if(d.yid)return;const t=flat(d.title+' '+d.core),own=folderOf(d.path),k=dirs.find(f=>flat(f).length>=3&&(t.includes(flat(f))||sameCore(flat(f),d.core)));const f=k||(dirs.includes(own)?own:'');if(f)d.dir=f;});
}
const sameCore=(a,b)=>!!a&&!!b&&(a===b||a.length>=4&&b.length>=4&&W.sameWork(a,b));

/* 같은 문서의 초안·수정본·최종본: 이름이 같고 날짜가 가까우면 마지막 것만 */
const VER=/최종|수정|초안|사본|복사본|완료|copy|ver?\.?\s*\d+|vol\.?\s*\d+/i;
const rank=n=>{const s=flat(n);return (/초안/.test(s)?0:/최종|완료/.test(s)?3:/수정/.test(s)?2:1)*100+Math.min(99,+(s.match(/(?:v|ver|vol|최종본?|수정본?)\.?_?\(?(\d{1,2})/i)||[])[1]||0);};
const docKey=d=>{const n=String(d.name),paren=[...n.matchAll(/[(\[【]([^)\]】]*)[)\]】]/g)].map(m=>flat(m[1])).filter(x=>!VER.test(x)&&!/^\d*$/.test(x)).join(','),grade=(flat(n).match(/\d학년(?!도)/g)||[]).join(',');return [d.topic,paren,grade,d.year].join('|');};
/* docs → {keep, old:[{doc,by}]} */
function lastOnly(docs){
 const by=new Map();docs.forEach(d=>{const k=docKey(d);(by.get(k)||by.set(k,[]).get(k)).push(d);});
 const keep=[],old=[],inName=d=>W.dateIn(d.name,d.modified);
 by.forEach(list=>{
  const sets=[];list.forEach(d=>{
   const a=inName(d),s=sets.find(g=>g.some(x=>{const b=inName(x);if(VER.test(d.name)||VER.test(x.name))return !a||!b||Math.abs(gap(a,b))<=45;return a&&b?Math.abs(gap(a,b))<=7:!d.draft||!x.draft||Math.abs(gap(d.draft,x.draft))<=30;}));
   s?s.push(d):sets.push([d]);});
  sets.forEach(s=>{const v=[...s].sort((a,b)=>rank(b.name)-rank(a.name)||String(inName(b)||b.modified).localeCompare(String(inName(a)||a.modified))||(b.mt||0)-(a.mt||0));keep.push(v[0]);v.slice(1).forEach(doc=>old.push({doc,by:v[0]}));});
 });
 return {keep:docs.filter(d=>keep.includes(d)),old};
}
/* 같은 일끼리. rules: 선생님이 전에 고친 것 [{topic,g,name}] → [{name,core,topic,g,why,yid,docs}] */
const topicKey=d=>d.yid?d.yid+d.topic:d.dir?flat(d.dir):d.core;
const ruleFor=(rules,key)=>(rules||[]).find(r=>r.topic===key)||(rules||[]).filter(r=>sameCore(r.topic,key)).sort((a,b)=>W.alike(b.topic,key)-W.alike(a.topic,key))[0];
function groupDocs(docs,rules=[]){
 const out=[];withFolders(docs);
 [...docs].sort((a,b)=>(/계획/.test(b.type)?1:0)-(/계획/.test(a.type)?1:0)||a.core.length-b.core.length).forEach(d=>{
  const r=ruleFor(rules,topicKey(d));if(r&&r.g!==undefined){d.g=r.g;d.why='전에 고치신 대로예요';d.ruled=true;}
  // 해마다 하는 교육은 내 이수 기록과 맡은 업무가 한 이름이 되지 않게 묶음까지 같아야 합친다
  let w=out.find(w=>d.yid||w.yid?w.yid===d.yid&&w.g===d.g:d.dir||w.dir?w.dir===d.dir:sameCore(w.core,d.core));
  if(!w&&!d.yid&&!d.dir&&/예산·품의|결과보고|가정통신문|회의록|공문/.test(d.type)){const t=flat(d.head||'').toLowerCase();w=out.find(w=>!w.yid&&w.core.length>=4&&t.includes(w.core));}
  if(!w){w={core:d.dir?flat(d.dir):d.core,dir:d.dir,yid:d.yid,g:d.g,why:d.why,docs:[],topic:topicKey(d)};out.push(w);}
  w.docs.push(d);
 });
 out.forEach(w=>{
  const y=YEARLY.find(y=>y.id===w.yid),ruled=w.docs.find(d=>d.ruled),r=w.docs.map(d=>ruleFor(rules,topicKey(d))).find(r=>r?.name);
  if(!w.yid&&!ruled){const n={};w.docs.forEach(d=>{if(d.g)n[d.g]=(n[d.g]||0)+1;});const best=Object.entries(n).sort((a,b)=>b[1]-a[1])[0];if(best){w.g=best[0];w.why=w.docs.find(d=>d.g===best[0]).why;}
   // 받은 공문만 있고 우리가 만든 문서가 없으면 여쭙는다
   if(w.docs.every(d=>d.gov)){w.g='';w.why='받은 공문만 있어 맡은 업무인지 알 수 없어요';}}
  else if(ruled){w.g=ruled.g;w.why=ruled.why;}
  w.name=r?.name||(y?(w.g==='duty'&&y.edu?y.name+' 운영':y.name):w.dir||nameOf([...w.docs].sort((a,b)=>nameOf(a).length-nameOf(b).length)[0]));
  w.topics=[...new Set(w.docs.map(topicKey))].slice(0,6);
 });
 return out;
}
/* 업무 하나의 일정: 여러 문서에 같은 날이 적혔으면 하나로. doc = 근거 문서의 id(이 컴퓨터 안의 자리) */
function itemsOf(work){
 const out=[],R={event:0,train:1,due:2,apply:3,draft:4,etc:5};
 work.docs.flatMap(d=>d.items.map(i=>({...i,year:d.year,gov:d.gov,doc:d.id||'',src:d.type,what:i.what||(work.dir&&i.kind!=='draft'&&W.alike(flat(d.title),flat(work.dir))<.6&&!flat(work.dir).includes(flat(d.title))?cut(d.title,44):'')}))).sort((a,b)=>R[a.kind]-R[b.kind]).forEach(i=>{
  const same=out.find(o=>o.year===i.year&&o.date===i.date&&(o.kind===i.kind&&(i.kind==='event'||!i.what||!o.what||W.alike(flat(o.what),flat(i.what))>=.5)||i.kind==='etc'&&(o.kind==='event'||W.alike(flat(o.what),flat(i.what))>=.5||flat(i.what).includes(work.core))));
  if(!same)return out.push(i);
  if(i.kind===same.kind&&(!same.what||i.what&&i.what.length<same.what.length&&!/[:：]/.test(i.what)))same.what=i.what||same.what;if(!same.to&&i.to&&i.kind===same.kind)same.to=i.to;if(!same.time)same.time=i.time||'';if(i.gov)same.gov=true;
 });
 // 두 해 치 문서가 있으면 가까운 해의 것만 쓴다
 const top=Math.max(...out.map(i=>i.year));for(let k=out.length;k--;)if(out[k].year<top)out.splice(k,1);
 return out.sort((a,b)=>a.date.localeCompare(b.date));
}
/* 다시 넣어도 두 번 생기지 않게 하는 열쇠 */
const itemKey=(work,i)=>[flat(work),i.kind==='etc'?'e':i.kind,i.old||i.date,i.kind==='event'?'':flat(i.what).slice(0,20)].join('|');
/* ── 학기 초에 고르기: 올해 학년과 맡은 업무 → 넣어 둔 문서에서 추천 ── */
/* 초등학교에서 흔히 나누는 담당 업무. 학교마다 이름이 달라 문서에 나온 업무와 직접 적은 이름도 함께 고른다 */
const DUTIES=[
 ['affairs','교무·학사',/교무|학사(일정|운영|력)|입학식|졸업식|종업식|시업식|학적|전입|전출|출결|생활기록부기재/],
 ['curri','교육과정',/교육과정|자율학교|특색과목|학교평가|학교교육계획/],
 ['lesson','연구·수업 나눔',/연구학교|장학|수업나눔|공개보고회|전문적학습공동체|전학공|수업연구/],
 ['test','평가·성적',/학업성취|성적(처리|관리)|평가(관리|규정|운영)/],
 ['basic','기초학력',/기초학력|진단검사|향상도|두드림|학습부진|경계선지능/],
 ['guide','생활교육·학교폭력',/생활(교육|지도|규정)|교외생활|학교폭력|학폭/],
 ['council','학생자치회',/자치회|자치활동|학생회|학생참여예산|임원선거/],
 ['safe','안전교육',/안전(교육|계획|점검|관리)|재난|대피|민방위/],
 ['trip','체험학습·수련활동',/체험학습|수련|수학여행|야영/],
 ['swim','생존수영',/수영|익사|수상안전/],
 ['sport','체육·스포츠클럽',/체육|스포츠|운동회|한마당|육상|건강체력|PAPS|팝스/i],
 ['after','방과후학교',/방과후/],['care','늘봄·돌봄',/늘봄|돌봄/],
 ['digital','정보·디지털',/정보(화|교육|기기)|디지털|소프트웨어|코딩|인공지능|스마트기기|태블릿/],
 ['science','과학·영재',/과학|영재|발명/],['book','도서관·독서',/도서|독서/],['heart','인성교육',/인성|친구사랑|예절교육/],
 ['mind','상담·마음건강',/상담|위클래스|정서.{0,3}행동|생명존중|자살예방/],['special','특수·통합교육',/특수교육|통합교육|장애이해|장애인식/],
 ['multi','다문화·세계시민',/다문화|탈북|세계시민/],['english','영어·외국어',/영어|원어민|외국어|리딩게이트|readinggate/i],
 ['career','진로교육',/진로|직업체험/],['art','예술·문화',/예술|음악회|합창|오케스트라|관현악|학예|뮤지컬|연극/],
 ['green','환경·생태',/환경(교육|동아리)|생태|텃밭|탄소중립|기후/],['health','보건·급식',/보건|급식|감염병|우유|구강/],
 ['cast','방송',/방송/],['parents','학부모회·봉사',/학부모회|봉사|녹색어머니/],['money','예산·학교운영위원회',/예산(편성|요구)|본예산|추경|학교운영위원회|학운위/],
 ['history','통일·역사·계기교육',/통일|역사|계기교육|독도|평화.{0,2}인권/],['scout','청소년단체',/청소년단체|스카우트|아람단|RCY/i],['train','교직원 연수',/직무연수|자율연수|교직원연수|교원(역량|능력)/]
].map(([id,name,re])=>({id,name,re}));
/* 학년에 따라 해야 하는 일. sure 가 아니면 학교와 지역마다 다르다(화면에도 그렇게 적는다).
   2026-12-29 에 검색 결과로 확인: 건강검진 1·4학년(교육부 설명, korea.kr·heraldk.com), 정서·행동특성검사 1·4학년(kbmaeil.com), 건강체력평가 4학년부터 필수·3학년 시범(newsis.com, 경기도교육청 자료).
   진단검사·생존수영·수련활동은 전국에 같은 학년 기준을 찾지 못했다. 입학 적응, 중학교 배정, 졸업은 그 학년에만 있는 일이다. */
const GRADE_WORK=[
 {id:'gr-adapt',name:'입학 초기 적응활동',grades:[1],re:/입학초기|입학적응|적응활동/,sure:true},
 {id:'gr-hangul',name:'한글 해득 확인',grades:[1],re:/한글(해득|또박|책임)/},
 {id:'gr-health',name:'학생 건강검진',grades:[1,4],re:/^(?!.*(교직원|교원|복지)).*(건강검진|건강검사)/,sure:true},
 {id:'gr-mind',name:'학생정서·행동특성검사',grades:[1,4],re:/정서.{0,3}행동특성/,sure:true},
 {id:'gr-paps',name:'학생건강체력평가(PAPS)',grades:[4,5,6],re:/건강체력평가|PAPS|팝스/i,sure:true},
 {id:'gr-basic',name:'기초학력 진단검사',grades:[3,4,5,6],re:/진단(검사|평가)/},
 {id:'gr-swim',name:'생존수영',grades:[3,4,5,6],re:/생존수영|수상안전/},
 {id:'gr-camp',name:'수련활동·수학여행',grades:[5,6],re:/수련|수학여행|야영/},
 {id:'gr-album',name:'졸업앨범',grades:[6],re:/앨범/},
 {id:'gr-middle',name:'중학교 배정',grades:[6],re:/중학교배정|중입|배정원서|중학교입학/,sure:true},
 {id:'gr-grad',name:'졸업식 준비',grades:[6],re:/졸업식|졸업장/,sure:true}
];
const plain=s=>flat(s).replace(/[·・.]/g,'');
/* 이름에 적힌 학년: "5,6학년", "3~4학년", "(5-1)". 온 학년(1~6)이면 빈 목록 */
function gradesOf(name){
 const s=String(name||'').normalize('NFC'),out=new Set();
 for(const m of s.matchAll(/(?<![\d.])([1-6](?:\s*(?:학년)?\s*[,·~∼〜\-]\s*[1-6])*)\s*학년(?!도)/g)){const p=m[1].replace(/학년|\s/g,'');for(const x of p.split(/[,·]/)){const [a,b]=x.split(/[~∼〜\-]/).map(Number);for(let n=a;n<=(b||a);n++)out.add(n);}}
 for(const m of s.matchAll(/\(([1-6])-\d{1,2}\)/g))out.add(+m[1]);
 return out.size>=6?[]:[...out].sort();
}
/* 그 학년의 일과, names(업무·일정 이름) 가운데 이미 있는지 */
const gradeWork=(grade,names=[])=>{const N=names.map(plain);return GRADE_WORK.filter(t=>t.grades.includes(+grade)).map(t=>({id:t.id,name:t.name,sure:!!t.sure,found:N.some(n=>t.re.test(n))}));};
const taskOf=id=>YEARLY.find(y=>y.id===id)||(t=>t&&{id:t.id,name:t.name,g:'home',re:t.re})(GRADE_WORK.find(t=>t.id===id));
const docName=d=>plain((d.dir||'')+' '+cleanTitle(d.name));
/* 업무 하나가 어느 담당 업무인가(업무 이름이 맞거나, 문서의 절반 넘게 맞을 때) */
const dutiesOf=w=>DUTIES.filter(x=>x.re.test(plain(w.name))||w.docs.filter(d=>x.re.test(docName(d))).length*2>w.docs.length).map(x=>x.id);
/* 업무 하나를 추천하는가. who = {home:'y'|'n'|'', grade, duty:[id], own:[업무 이름]} → {on, why, skip:[다른 학년 문서의 id]} */
function recommend(w,{home='',grade=0,duty=[],own=[]}={}){
 const named=gradesOf(w.name),G=w.docs.map(d=>{const g=gradesOf(d.name);return g.length?g:named;}),said=G.filter(g=>g.length).length,mine=grade?G.filter(g=>g.includes(+grade)).length:0,others=[...new Set(G.flat())].sort();
 const skip=grade?w.docs.filter((d,i)=>G[i].length&&!G[i].includes(+grade)).map(d=>d.id):[],yes=(why,cut=[])=>({on:true,why,skip:cut.length<w.docs.length?cut:[]}),no=why=>({on:false,why,skip:[]});
 if(w.g==='once')return no('한 해에만 있는 일로 보여요');
 if(own.includes(w.name))return yes('고르신 업무예요');
 const hit=dutiesOf(w).filter(id=>duty.includes(id));if(hit.length)return yes(`맡으신 「${DUTIES.find(x=>x.id===hit[0]).name}」 업무예요`);
 if(home==='y'&&grade){
  const task=GRADE_WORK.find(t=>t.grades.includes(+grade)&&(t.re.test(plain(w.name))||w.docs.some(d=>t.re.test(docName(d)))));
  if(mine&&mine*3>=w.docs.length)return yes(`${grade}학년이 한 일이에요`,skip);
  if(said&&!mine&&said*2>w.docs.length&&(w.g!=='all'||named.length))return no(`${others.join('·')}학년의 일로 보여요`);
  if(task&&!w.docs.every(d=>d.gov))return yes(`${grade}학년이 하는 일이에요`,skip);
 }
 if(w.g==='all'||w.yid&&YEARLY.find(y=>y.id===w.yid)?.g==='all'&&w.g!=='duty')return yes('교사라면 해마다 하는 일이에요',w.g==='all'&&mine?skip:[]);
 if(w.g==='home')return home==='n'?no('담임이 하는 일이에요'):yes('담임이 해마다 하는 일이에요',skip);
 return no(w.g==='duty'?'고르지 않으신 업무예요':'어느 업무인지 알 수 없어요. 맡으셨으면 골라 주세요');
}
/* 「이건 하셨나요?」: 기본 목록 가운데 올린 문서에서 찾지 못한 것 */
function missing({works=[],home,grade=0,names=[],answers={},off={}}){
 const have=new Set(works.filter(w=>w.yid&&w.g!=='duty').map(w=>w.yid)),mine=home&&grade?gradeWork(grade,[...works.map(w=>w.name),...names]).filter(t=>!t.found&&!off[t.id]).map(t=>({id:t.id,name:t.name,g:'grade',sure:t.sure,a:answers[t.id]||''})):[];
 return [...mine,...YEARLY.filter(y=>y.ask&&!y.edu&&!have.has(y.id)&&!off[y.id]&&(y.g!=='home'||home)).map(y=>({id:y.id,name:y.name,g:y.g,a:answers[y.id]||''}))];
}

/* ── 매년 하는 일(업무 화면) ── 한 자리에서 올해 했는지, 작년에 언제 했는지 본다 */
const YEAR_GROUPS=[['work','실적과 평가',['self','point','award','rate','open']],['home','담임이 하는 일',['klass','parent','record','curri','room']]];
/* files·jobs·logs = 업무 화면의 기록, flow = 흐름도의 일정 [{yid,name,g,date,year}], answers = {id:'done'|'na'}, off = 목록에서 뺀 것, own = 직접 더한 일 [{id,name}], draft = 초안이 있는 id
   state: done(했음) · doing(쓰는 중) · seen(올해 문서가 있음) · na(해당 없음) · todo */
function yearlyList({year,files=[],jobs=[],logs=[],flow=[],answers={},off={},own=[],draft={}}){
 const ev={},key=s=>flat(s).replace(/[·・.]/g,''),mine=n=>own.filter(o=>{const a=key(n),b=key(o.name);return a.includes(b)||W.sameWork(W.topicOf(n),W.topicOf(o.name));}).map(o=>o.id);
 const put=(id,e)=>{if(id&&e.year)(ev[id]||=[]).push(e);},ids=n=>{const y=yearlyOf(n,'');return [...(y?[y.id]:[]),...mine(n)];};
 files.forEach(f=>(f.yid?[f.yid]:ids(f.name)).forEach(id=>{const y=YEARLY.find(x=>x.id===id),n=key(f.name),got=OWN.test(n);if(y?.edu&&!f.yid&&!got&&(TEAM.test(n)||SUM.test(n)))return;put(id,{kind:'file',id:f.id,name:f.name,date:f.date||'',year:+f.year,sure:id==='self'||!!f.yid||!!y?.edu&&got&&!TEAM.test(n)&&!SUM.test(n)});}));
 logs.forEach(l=>ids(l.text).forEach(id=>put(id,{kind:'log',name:l.text,date:l.date,year:schoolYear(l.date),sure:true})));
 logs.filter(l=>l.kind==='수업공개'&&!ids(l.text).includes('open')).forEach(l=>put('open',{kind:'log',name:l.text,date:l.date,year:schoolYear(l.date),sure:true}));
 jobs.forEach(j=>ids(j.title).forEach(id=>{const d=j.doneAt||j.due||j.created;if(d&&!YEARLY.find(x=>x.id===id)?.edu)put(id,{kind:'job',id:j.id,name:j.title,date:d,year:schoolYear(d),sure:!!j.doneAt});}));
 flow.filter(x=>x.g!=='duty').forEach(x=>[...(x.yid?[x.yid]:[]),...mine(x.name)].forEach(id=>put(id,{kind:'flow',name:x.name,date:x.date,year:+x.year,sure:!!YEARLY.find(y=>y.id===id)?.edu})));
 const row=(id,name,edu)=>{
  const all=ev[id]||[],now=all.filter(e=>e.year===year),past=all.filter(e=>e.year<year),ly=Math.max(0,...past.map(e=>e.year)),old=past.filter(e=>e.year===ly),day=l=>l.map(e=>e.date).filter(Boolean).sort().pop()||'',a=answers[id]||'',sure=now.filter(e=>e.sure);
  return {id,name,edu:!!edu,a,state:a==='na'?'na':a==='done'||sure.length?'done':draft[id]?'doing':now.length?'seen':'todo',date:day(sure.length?sure:now),now:now.filter(e=>e.kind==='file'),last:old.length?{year:ly,date:day(old),files:old.filter(e=>e.kind==='file')}:null};
 };
 return [...YEAR_GROUPS.map(([g,label,list])=>({g,label,rows:list.filter(id=>!off[id]).map(id=>{const y=YEARLY.find(x=>x.id===id);return row(id,id==='klass'?'학급경영계획':y.name,y.edu);})})),{g:'own',label:'내가 더한 일',rows:own.map(o=>row(o.id,o.name))}].map(g=>({...g,done:g.rows.filter(r=>r.state==='done').length,all:g.rows.filter(r=>r.state!=='na').length}));
}

/* ── 학사일정표 ── */
const S_NAMES={open:'개학',vac:'방학',off:'쉬는 날',exam:'시험',holiday:'공휴일',event:'행사'};
const HOLI=/^(대체휴일|신정|설날?|설연휴|삼일절|3[·.]?1절|어린이날|부처님오신날|석가탄신일|현충일|제헌절|광복절|추석|추석연휴|개천절|한글날|성탄절|기독탄신일|노동절|근로자의날|대체공휴일|임시공휴일|(전국동시)?지방선거일?|국회의원선거일?|대통령선거일?)/;
function kindOf(what){
 const s=flat(what);if(HOLI.test(s)||/대체공휴일|임시공휴일/.test(s))return 'holiday';
 if(/재량휴업|휴업일|개교기념일|대체휴업|자율휴업/.test(s))return 'off';
 if(/방학|종업식|졸업식|수료식/.test(s)&&!/방학(중|과제|계획|생활|식?준비|전|안내)/.test(s))return 'vac';
 if(/개학|시업식|입학식/.test(s)&&!/준비|안내|계획/.test(s))return 'open';
 if(/시험|고사|진단(평가|검사|활동)|학력평가|(중간|기말|총괄|단원|수행|성취도)평가|평가주간|학업성취도/.test(s))return 'exam';
 return 'event';
}
const isCalendar=(name,text)=>/학사(일정|력|달력|운영일정)|(연간|월중|주간|월별)(학사|학교)?(행사|일정|교육계획)|학교행사(일정|계획)표?/.test(flat(name))||/학사일정표?|월중행사/.test(flat(String(text||'').slice(0,200)))||(s=>/개학/.test(s)&&/방학식/.test(s)&&/재량휴업/.test(s)&&/졸업|종업/.test(s)&&!/계획/.test(flat(name)))(String(text||''));
/* 어느 학년도의 것인가: 적힌 학년도 → 적힌 연도 → 요일이 가장 잘 맞는 해 */
function calendarYear(name,text,tables,today){
 const all=[name,text,...(tables||[]).map(t=>t.title+'\n'+t.rows.map(r=>r.join(' ')).join('\n'))].join('\n'),m=String(name).match(/(20\d\d)\s*학년도/)||all.match(/(20\d\d)\s*학년도/)||String(name).match(/(?<!\d)(20\d\d)(?!\d)/);if(m)return +m[1];
 const full=[...all.matchAll(/(20\d\d)\s*[.\-년]\s*(\d{1,2})\s*[.\-월]\s*(\d{1,2})/g)].map(x=>iso(+x[1],+x[2],+x[3])).filter(Boolean).map(schoolYear);if(full.length){const n={};full.forEach(y=>n[y]=(n[y]||0)+1);return +Object.entries(n).sort((a,b)=>b[1]-a[1])[0][0];}
 const pairs=[...all.matchAll(/(\d{1,2})\s*[.\/월]\s*(\d{1,2})\s*[.일]?\s*\(([일월화수목금토])\)/g)],t=schoolYear(today);let best=0,top=0;
 for(const y of [t,t+1,t-1]){const n=pairs.filter(p=>{const v=iso(+p[1]<3?y+1:y,+p[1],+p[2]);return v&&day(v)===p[3];}).length;if(n>top){top=n;best=y;}}
 return best||0;
}
const NOTDAY='학년|학기|차|교시|반|인|명|월|시|회|층|년|개|주|단계|분|부|권|-\\d|\\.\\d|/\\d';
const P_HEAD=new RegExp('^\\(?(\\d{1,2})(?!\\d)(?!\\s*(?:'+NOTDAY+'))\\s*일?\\)?\\s*(?:\\(([일월화수목금토])\\))?\\s*(?:[~∼〜-]\\s*(\\d{1,2})(?!\\d)(?!\\s*(?:'+NOTDAY+'))\\s*일?\\s*(?:\\([일월화수목금토]\\))?)?[\\s:：.)]*([가-힣A-Za-z\\d(「][\\s\\S]*)$');
const P_TAIL=/^([\s\S]*[가-힣A-Za-z)」])\s*\(\s*(\d{1,2})\s*일?\s*(?:[.,(]?\s*[일월화수목금토]\)?)?\s*(?:[~∼〜-]\s*(\d{1,2})\s*일?\s*(?:[.,(]?\s*[일월화수목금토]\)?)?)?\s*\)$/;
/* 괄호 밖의 쉼표, 가운뎃점 없는 빗금, 줄바꿈에서 나눈다 */
function pieces(s){
 const out=[];let d=0,cur='';for(const [i,c] of [...String(s||'')].entries()){if('([「'.includes(c))d++;if(')]」'.includes(c))d=Math.max(0,d-1);const prev=s[i-1]||'',nx=s[i+1]||'';if(c==='\n'||!d&&(c===','||c===';'||c==='/'&&!/\d/.test(prev)&&!/\d/.test(nx)||/[▶◦•○●■□▪☞]/.test(c))){out.push(cur);cur='';}else cur+=c;}out.push(cur);
 return out.map(x=>x.trim()).filter(Boolean);
}
const ymd=(year,m,d)=>iso(m<3?year+1:year,m,d);
/* "3 입학식", "입학식(3)", "3~5 학부모 상담" → 그달의 날짜 */
function piece(p,m,year){
 const near=nearOf(year),ds=F.dates(p,near);if(ds.length){const w=tidy(cutDates(p,ds));return w?[{date:ds[0].iso,to:ds.length>1?ds[ds.length-1].iso:'',what:w,line:p}]:[];}
 if(!m)return [];const h=p.match(P_HEAD),t=!h&&p.match(P_TAIL);const [a,b,w]=h?[h[1],h[3],h[4]]:t?[t[2],t[3],t[1]]:[];if(!a)return [];
 const date=ymd(year,m,+a);return date?[{date,to:b&&+b>+a?ymd(year,m,+b):'',what:tidy(w),line:p}]:[];
}
const isDay=c=>/^\d{1,2}\s*일?$/.test(c)&&parseInt(c)>=1&&parseInt(c)<=31,monthIn=c=>{const m=String(c||'').trim().match(/^(?:20\d\d\s*[.년]\s*)?(\d{1,2})\s*월$/);return m&&+m[1]>=1&&+m[1]<=12?+m[1]:0;};
function readTable(t,year,add,titleMonth){
 const R=t.rows.map(r=>r.map(c=>String(c||'').trim())),near=nearOf(year);
 // 1) 달이 가로로 놓인 표: 세로는 날(1~31)
 let hi=R.findIndex(r=>new Set(r.map(monthIn).filter(Boolean)).size>=3);
 if(hi>=0){
  const mon=R[hi].map(monthIn),body=R.slice(hi+1),share=c=>{const v=body.map(r=>r[c]).filter(Boolean);return v.length&&v.filter(isDay).length/v.length>.7;},dayCols=mon.map((_,c)=>share(c)),global=dayCols.findIndex((x,c)=>x&&!mon[c]);
  body.forEach(r=>mon.forEach((m,c)=>{const s=r[c];if(!m||!s||dayCols[c]||/^[일월화수목금토]$/.test(s)||c&&mon[c-1]===m&&r[c-1]===s)return;
   let dc=-1;for(let k=c-1;k>=0&&mon[k]===m;k--)if(dayCols[k]){dc=k;break;}if(dc<0)dc=global;
   if(dc>=0&&isDay(r[dc])){const d=ymd(year,m,parseInt(r[dc]));if(d)pieces(s).forEach(p=>{const x=piece(p,0,year)[0];add(x||{date:d,to:'',what:tidy(p),line:md(d)+' '+p});});}
   else pieces(s).forEach(p=>piece(p,m,year).forEach(add));}));
  return;
 }
 // 2) 요일이 가로로 놓인 달력
 hi=R.findIndex(r=>{const s=new Set(r.filter(c=>/^[일월화수목금토](요일)?$/.test(c)).map(c=>c[0]));return s.size>=5;});
 const list=c=>/행사|학사|일정|내용|비고|교육활동/.test(c);
 if(hi>=0){
  const H=R[hi],cols=[];let first=H.findIndex((c,i)=>/^(일|월)(요일)?$/.test(c)&&/^(월|화)(요일)?$/.test(H[i+1]||''));H.forEach((c,i)=>{if(i>=first&&/^[일월화수목금토](요일)?$/.test(c)&&!cols.some(x=>x.w===WEEK.indexOf(c[0])))cols.push({i,w:WEEK.indexOf(c[0])});});
  let m=titleMonth;for(let i=0;i<=hi;i++)for(const c of R[i]){const x=String(c).match(/(\d{1,2})\s*월/);if(x&&+x[1]<=12)m=+x[1];}
  const monCol=H.findIndex((c,i)=>i<first&&/^월$/.test(c)),evCols=H.map((c,i)=>list(c)&&!cols.some(x=>x.i===i)?i:-1).filter(i=>i>=0);
  const right=(mm,d,w)=>[mm,mm%12+1,(mm+10)%12+1].map(x=>x&&ymd(year,x,d)).find(v=>v&&wd(v)===w)||'';
  let open=null;
  R.slice(hi+1).forEach(r=>{
   const mc=monCol>=0?monthIn(r[monCol])||(isDay(r[monCol])&&+r[monCol]<=12?+r[monCol]:0):0;if(mc)m=mc;else{const x=r.slice(0,first).map(monthIn).find(Boolean);if(x)m=x;}
   const nums=cols.map(c=>{const x=(r[c.i]||'').match(/^(\d{1,2})(?!\d)(?!\s*(?:학년|학기|차|교시|반|월))\s*일?([\s\S]*)$/);if(!x||!m)return null;const d=monCol>=0||evCols.length?right(m,+x[1],c.w):(v=>v&&wd(v)===c.w?v:'')(ymd(year,m,+x[1]));return d?{c,d,rest:x[2].trim()}:null;});
   if(nums.some(Boolean)){open=nums;nums.forEach(n=>n&&n.rest&&pieces(n.rest).forEach(p=>add({date:n.d,to:'',what:tidy(p),line:md(n.d)+' '+p})));
    evCols.forEach(i=>pieces(r[i]).forEach(p=>piece(p,m,year).forEach(x=>{const d=+x.date.slice(8,10),n=nums.find(n=>n&&+n.d.slice(8,10)===d);add(n&&!F.dates(p,near).length?{...x,date:n.d,to:x.to?W.add(n.d,gap(x.date,x.to)):''}:x);})));}
   else if(open)cols.forEach((c,k)=>{const n=open[k],s=r[c.i];if(n&&s&&!(k&&r[cols[k-1].i]===s&&s.length>20))pieces(s).forEach(p=>add({date:n.d,to:'',what:tidy(p),line:md(n.d)+' '+p}));});
  });
  return;
 }
 // 3) 줄마다 날짜나 달이 있는 표
 hi=R.slice(0,4).findIndex(r=>r.filter(c=>/^(월|일|요일|날짜|일자|일시|기간|시기|일정|구분|내용|비고|학사.*|.*행사.*|주요.*|시작.*|종료.*|끝.*|교육활동)$/.test(flat(c))||/방학|학기|개학/.test(c)).length>=2);
 const H=hi>=0?R[hi].map(flat):[],mCol=H.findIndex(c=>c==='월'),dCol=H.findIndex(c=>/^(일|날짜|일자)$/.test(c));let m=titleMonth;
 R.slice(hi+1).forEach(r=>{
  const cells=r.map((s,i)=>({s,i})).filter((c,k)=>c.s&&!(k&&r[c.i-1]===c.s)),mc=mCol>=0&&(monthIn(r[mCol])||(isDay(r[mCol])&&+r[mCol]<=12?+r[mCol]:0))||cells.map(c=>monthIn(c.s)).find(Boolean);if(mc)m=mc;
  const only=c=>{const ds=cellDates(c.s.replace(/\([일월화수목금토]\)/g,''),near),d2=cellDates(c.s,near);const w=tidy(cutDates(c.s,F.dates(c.s,near)));return (ds.length||d2.length)&&!/[가-힣]{2}/.test(w)?(d2.length?d2:ds):null;};
  let dated=cells.map(c=>({c,ds:only(c)})).filter(x=>x.ds);
  if(!dated.length&&dCol>=0&&m&&r[dCol]){const x=r[dCol].match(/^(\d{1,2})\s*일?\s*(?:\([일월화수목금토]\))?\s*(?:[~∼〜-]\s*(\d{1,2})\s*일?\s*(?:\([일월화수목금토]\))?)?$/);if(x){const a=ymd(year,m,+x[1]),b=x[2]?ymd(year,+x[2]<+x[1]?m%12+1:m,+x[2]):'';if(a)dated=[{c:{s:r[dCol],i:dCol},ds:[{iso:a},...(b?[{iso:b}]:[])]}];}}
  const text=cells.filter(c=>!dated.some(x=>x.c.i===c.i)&&/[가-힣]{2}/.test(c.s)&&!monthIn(c.s)&&!/^(\d+\s*주|요일)$/.test(c.s));
  if(dated.length===1){const ds=dated[0].ds,to=ds.length>1?ds[ds.length-1].iso:'',ev=text.filter(c=>!H[c.i]||!/^(비고|구분|담당|대상|장소|부서)/.test(H[c.i])),use=(ev.length?ev:text).slice(0,3);
   use.forEach(c=>pieces(c.s).forEach(p=>{const x=piece(p,0,year)[0];add(x||{date:ds[0].iso,to,what:tidy(p),line:cut(dated[0].c.s+' '+p,160)});}));return;}
  if(dated.length>1){
   const s=dated.find(x=>/시작|부터|개시/.test(H[x.c.i]||'')),e=dated.find(x=>/종료|끝|까지|마침/.test(H[x.c.i]||'')),lab=text[0]?.s||'';
   if(s&&e&&lab)return add({date:s.ds[0].iso,to:e.ds[0].iso,what:tidy(lab),line:cut(lab+' '+s.c.s+' ~ '+e.c.s,160)});
   dated.forEach(x=>{const col=hi>=0?R[hi][x.c.i]:'',w=tidy([col&&!/^(날짜|일자|기간|일정)$/.test(flat(col))?col:'',lab].join(' '));if(w)add({date:x.ds[0].iso,to:x.ds.length>1?x.ds[x.ds.length-1].iso:'',what:w,line:cut(w+' '+x.c.s,160)});});return;
  }
  text.forEach(c=>pieces(c.s).forEach(p=>piece(p,m,year).forEach(add)));
 });
}
/* 글 한 줄에 날짜가 여럿이면 나눈다. "3. 2.(화) 개학식, 3. 5.(금) 총회" / "개학식 3. 2., 방학식 7. 23." */
function readLines(text,year,push){
 const near=nearOf(year);let m=0;
 F.lines(text).forEach(l=>{
  const head=l.match(/^[<〈\[■□○●\s]*(\d{1,2})\s*월\s*[>〉\]]?\s*(?:학사일정|행사|월중행사)?\s*$/);if(head){m=+head[1]<=12?+head[1]:m;return;}
  if(l.length>400)return;const ds=F.dates(l,near);
  if(!ds.length){if(m)pieces(l).forEach(p=>piece(p,m,year).forEach(push));return;}
  const g=[];ds.forEach(d=>{const p=g[g.length-1];if(p&&!p.to&&/^\s*(?:부터)?\s*[~∼〜-]?\s*$/.test(l.slice(p.end,d.at))&&(/[~∼〜-]|부터/.test(l.slice(p.end,d.at))||d.at===p.end)){p.to=d.iso;p.end=d.end;}else g.push({date:d.iso,to:'',at:d.at,end:d.end});});
  const lead=/[가-힣]{2}/.test(l.slice(0,g[0].at));
  g.forEach((x,i)=>{const w=lead?l.slice(i?g[i-1].end:0,x.at):l.slice(x.end,g[i+1]?.at??l.length);const names=pieces(w.replace(/^[\s,]+|[\s,]+$/g,''));(lead?names.slice(-1):names).forEach(n=>push({date:x.date,to:x.to,what:tidy(n),line:cut(l,160)}));});
 });
}
/* → {year, items:[{date,to,what,kind,line}], marks} */
function readCalendar({name='',text='',tables=[]},{year,today='2000-01-01'}={}){
 const y=year||calendarYear(name,text,tables,today)||schoolYear(today),raw=[],lo=y+'-02-15',hi=(y+1)+'-02-'+lastDay(y+1,2);
 const push=x=>{let w=String(x.what||'').replace(/\s+/g,' ').replace(/\(\s*[^)가-힣]*\)?\s*$/,'').replace(/\(\s*,\s*/g,'(').trim();const r=w.match(/^(\d{1,2})\s+(?=[가-힣])/);   // "9.21~22 인성수련"에서 끝나는 날만 남은 것
  if(r){w=w.slice(r[0].length);const e=+r[1],d=x.date&&+x.date.slice(8,10);if(!x.to&&e>d&&e<=lastDay(+x.date.slice(0,4),+x.date.slice(5,7)))x={...x,to:x.date.slice(0,8)+pad(e)};}w=cut(w,40);if(!x.date||x.date<lo||x.date>hi||!/[가-힣]{2}/.test(w)||/수업\s*일수|^(소계|합계|비고|요일|총계|[12]학기|월별|누계)$|^[일월화수목금토]요일$/.test(w))return;raw.push({date:x.date,to:x.to>x.date?x.to:'',what:w,line:cut(String(x.line||w),160)});};
 (tables||[]).forEach(t=>readTable(t,y,push,+((String(t.title).match(/(\d{1,2})\s*월/g)||[]).pop()||'').match(/\d+/)?.[0]||0));
 readLines(text,y,push);
 // 같은 것 하나로, 날마다 적힌 것은 이어서 한 기간으로
 const items=[];raw.sort((a,b)=>a.date.localeCompare(b.date)||String(b.to).localeCompare(a.to)).forEach(x=>{
  const k=flat(x.what);if(items.some(i=>i.date===x.date&&(flat(i.what)===k||flat(i.what).includes(k)&&k.length>=3)))return;
  const inc=items.find(i=>i.date===x.date&&k.includes(flat(i.what))&&flat(i.what).length>=3);if(inc){inc.what=x.what;inc.to=inc.to||x.to;return;}
  const run=items.find(i=>flat(i.what)===k&&(i.to||i.date)<x.date&&gap(i.to||i.date,x.date)<=(wd(i.to||i.date)===5?3:1));if(run){run.to=x.to||x.date;return;}
  if(items.some(i=>flat(i.what)===k&&i.to&&i.date<=x.date&&x.date<=i.to))return;items.push(x);});
 items.forEach(i=>{i.kind=kindOf(i.what);});
 return {year:y,items,marks:marksOf(items,y)};
}
/* 시수표의 첫 주와 마지막 주: "3.2~3.7, 수업일수 4" 에서 개학한 날과 방학한 날 */
function weekMarks(tables,year){
 const M={};(tables||[]).forEach(t=>{
  const near=nearOf(year),R=t.rows.map(r=>r.map(c=>String(c||'').trim())),hi=R.slice(0,6).findIndex(r=>r.some(c=>/^(기간|날짜)$/.test(flat(c)))&&r.some(c=>/수업일수|일수/.test(flat(c))));if(hi<0)return;
  const pc=R[hi].findIndex(c=>/^(기간|날짜)$/.test(flat(c))),nc=R[hi].findIndex(c=>/일수/.test(flat(c))),W2=[];
  R.slice(hi+1).forEach(r=>{const p=String(r[pc]||'').split(/[~∼〜]/);if(p.length!==2||!/^\d{1,2}$/.test(r[nc]||''))return;const ds=p.map(x=>(m=>m&&ymd(year,+m[1],+m[2]))(x.match(/(\d{1,2})\s*[.\/]\s*(\d{1,2})/)));if(ds[0]&&ds[1]&&ds[0]<=ds[1]&&gap(ds[0],ds[1])<=7&&+r[nc]>0&&+r[nc]<=6)W2.push({a:ds[0],b:ds[1],n:+r[nc]});});
  if(W2.length<8)return;const days=w=>{const o=[];for(let v=w.a;v<=w.b;v=add(v,1))if(![0,6].includes(wd(v))&&!holiday(v))o.push(v);return o;},f=W2[0],l=W2[W2.length-1],a=days(f).slice(-f.n)[0],z=days(l)[l.n-1],mo=d=>+d.slice(5,7);
  if(a&&[2,3].includes(mo(a)))M.open1=a;if(a&&[8,9].includes(mo(a)))M.open2=a;if(z&&[7,8].includes(mo(z)))M.vac1=z;if(z&&[12,1,2].includes(mo(z)))M.end=z;});
 return M;
}
/* 다른 문서 속에 든 학사일정(학년 교육과정의 시수표, 워크숍 자료의 내년 학사일정). 공휴일이 제 날짜에 있는 표만 학사일정으로 본다 → [{year,items,marks}] */
function embedded({name='',tables=[]},{today='2000-01-01'}={}){
 const by=new Map();
 (tables||[]).forEach(t=>{
  const s=t.rows.map(r=>r.join(' ')).join(' ');if(t.rows.length<5||!/어린이날|현충일|개천절|한글날|성탄|기독탄신/.test(s))return;
  const said=(s.slice(0,300)+' '+t.title).match(/(20\d\d)\s*학년도/),c0=schoolYear(today),years=said?[+said[1]]:[c0+1,c0,c0-1];let best=null;
  years.forEach(y=>{const c=readCalendar({name:'',text:'',tables:[t]},{year:y,today}),k=new Set(c.items.filter(i=>i.kind==='holiday'&&holiday(i.date)).map(i=>i.date)).size;if(k>=3&&(!best||k>best.k))best={...c,k,t};});
  if(best){const o=by.get(best.year)||by.set(best.year,{year:best.year,items:[],tables:[]}).get(best.year);best.items.forEach(i=>{if(!o.items.some(j=>j.date===i.date&&flat(j.what)===flat(i.what)))o.items.push(i);});o.tables.push(t);}
 });
 return [...by.values()].map(o=>({year:o.year,items:o.items.sort((a,b)=>a.date.localeCompare(b.date)),marks:{...weekMarks(o.tables,o.year),...marksOf(o.items,o.year)}})).filter(o=>o.items.length>=8||Object.keys(o.marks).length>=2);
}
/* 이름에 학사일정이라고 적혀 있거나, 읽어 보니 정말 학사일정인가 */
const calendarNamed=name=>isCalendar(name,'');
/* 개학과 방학식. open1 1학기 개학 · vac1 여름방학식 · open2 2학기 개학 · vac2 겨울방학식 · open3 겨울방학 뒤 개학 · end 종업식 */
const MARKS=[['open1','1학기 개학'],['vac1','여름방학식'],['open2','2학기 개학'],['vac2','겨울방학식'],['open3','겨울방학 뒤 개학'],['end','종업식·졸업식']];
function marksOf(items,year){
 const M={},mon=d=>+d.slice(5,7),pick=(re,ms,no)=>items.find(i=>re.test(flat(i.what))&&(!no||!no.test(flat(i.what)))&&ms.includes(mon(i.date)))?.date||'';
 M.open1=pick(/개학|시업식/,[2,3])||pick(/입학식/,[3]);if(M.open1&&mon(M.open1)===2&&M.open1.slice(0,4)!==String(year))M.open1=pick(/입학식|개학|시업식/,[3]);
 M.vac1=pick(/방학식|방학(시작|선언)/,[7,8]);M.open2=pick(/개학/,[8,9]);
 M.vac2=pick(/방학식/,[12,1]);M.open3=pick(/개학/,[1,2]);if(M.open3&&(M.open3.slice(0,4)===String(year)||M.vac2&&M.open3<=M.vac2))M.open3='';
 M.end=pick(/종업식|수료식/,[12,1,2])||pick(/졸업식/,[12,1,2]);if(M.end&&M.end<year+'-12-01')M.end='';
 const range=ms=>items.find(i=>i.to&&/방학/.test(flat(i.what))&&!/방학식/.test(flat(i.what))&&gap(i.date,i.to)>=10&&ms.includes(mon(i.date))),s=range([7,8]),w=range([12,1]);
 const step=(d,n)=>{let v=add(d,n);while([0,6].includes(wd(v))||holiday(v))v=add(v,n);return v;};
 if(s){M.vac1=M.vac1||step(s.date,-1);M.open2=M.open2||step(s.to,1);}if(w){M.vac2=M.vac2||step(w.date,-1);if(!M.open3&&mon(w.to)<3&&w.to<(year+1)+'-02-20')M.open3=step(w.to,1);}
 Object.keys(M).forEach(k=>{if(!M[k])delete M[k];});return M;
}
/* 방학 기간 */
function vacations(M={},year){
 const out=[],end=(year+1)+'-02-'+lastDay(year+1,2);
 if(M.vac1&&M.open2&&M.vac1<M.open2)out.push({from:add(M.vac1,1),to:add(M.open2,-1),name:'여름방학'});
 if(M.vac2){const to=M.open3?add(M.open3,-1):end;if(to>M.vac2)out.push({from:add(M.vac2,1),to,name:'겨울방학'});}
 if(M.end&&M.end<end&&!(M.vac2&&!M.open3&&M.vac2<=M.end))out.push({from:add(M.end,1),to:end,name:'학년 말 방학'});
 return out;
}

/* ── 올해 날짜로 옮기기 ── */
/* days: [{date,to,name}] 재량휴업일·임시공휴일처럼 선생님이나 학사일정표가 더한 쉬는 날 */
function calendar({year,marks={},days=[]}){
 const vac=vacations(marks,year);
 return {year,marks,vac,why:d=>{
  const e=days.find(x=>x.date<=d&&d<=(x.to||x.date)),h=holiday(d);if(h)return h;if(e)return e.name;
  if(wd(d)===6)return '토요일';if(wd(d)===0)return '일요일';return vac.find(v=>v.from<=d&&d<=v.to)?.name||'';}};
}
const workday=(cal,d)=>!cal.why(d);
/* 쉬는 날에 걸렸으면 까닭과 앞뒤 평일. 날짜는 바꾸지 않는다 */
function check(d,cal){
 const why=cal.why(d);if(!why)return null;const near=n=>{let v=add(d,n);for(let i=0;i<70;i++,v=add(v,n))if(workday(cal,v))return schoolYear(v)===schoolYear(d)?v:'';return '';};
 return {why,before:near(-1),after:near(1)};
}
/* 몇 해 뒤 같은 주, 같은 요일 */
function sameWeek(d,years){
 if(!years)return d;const y=+d.slice(0,4)+years,m=+d.slice(5,7),v=iso(y,m,+d.slice(8,10))||iso(y,m,28);let n=(wd(d)-wd(v)+7)%7;if(n>3)n-=7;return add(v,n);
}
/* from 다음 날부터 수업일로 며칠째인가 */
const count=(cal,a,b)=>{let n=0;for(let v=add(a,1);v<=b;v=add(v,1))if(workday(cal,v))n++;return n;};
const walk=(cal,d,n)=>{const s=n<0?-1:1;let v=d;for(let i=0;i<Math.abs(n);){v=add(v,s);if(workday(cal,v))i++;if(Math.abs(gap(d,v))>60)return '';}return v;};
/* 학기 초(개학 뒤 수업일 10일)와 학기 말(방학식 앞 5일)의 일 */
function byTerm(d,old,now){
 if(!workday(old,d))return null;
 for(const [k,label] of [['open1','개학'],['open2','2학기 개학'],['open3','겨울방학 뒤 개학']]){const a=old.marks[k],b=now.marks[k];if(a&&b&&d>=a&&gap(a,d)<=16){const n=count(old,a,d);if(n<=10){const v=n?walk(now,b,n):b;if(v)return {date:v,why:n?label+' 뒤 '+(n+1)+'일째':label+'하는 날'};}}}
 for(const [k,label] of [['vac1','여름방학식'],['vac2','겨울방학식'],['end','종업식']]){const a=old.marks[k],b=now.marks[k];if(a&&b&&d<=a&&gap(d,a)<=9){const n=count(old,d,a);if(n<=5){const v=n?walk(now,b,-n):b;if(v)return {date:v,why:n?label+' '+n+'일 전(수업일)':label+' 날'};}}}
 return null;
}
const MONTH_END=/말일|월\s*말|(\d{1,2})\s*월\s*(28|29|30|31)\s*일?|[.\/\-]\s*(28|29|30|31)\s*\.?/;
const isEnd=i=>/^(due|apply)$/.test(i.kind)&&+i.old.slice(8,10)===lastDay(+i.old.slice(0,4),+i.old.slice(5,7))&&(!i.line||/까지|기한|마감|말일|이내/.test(i.line)&&MONTH_END.test(i.line));
/* 일정 하나. {date, to, why, rule, check(새 공문 확인)} */
function move(i,{old,now,anchor}){
 const n=now.year-i.year,far=(date,why,rule,more={})=>({date,to:i.oldTo?add(date,gap(i.old,i.oldTo)):'',why,rule,...more});
 if(!n)return far(i.old,'올해 문서에 적힌 날','same');
 if(isEnd(i)){const m=+i.old.slice(5,7),y=+i.old.slice(0,4)+n;return far(iso(y,m,lastDay(y,m)),'해마다 같은 날(월말)','end',i.gov?{check:true}:{});}
 if(i.gov&&/^(due|apply)$/.test(i.kind))return far(sameWeek(i.old,n),'작년 '+mdw(i.old)+'과 같은 주','gov',{check:true});
 if(i.kind==='draft'&&anchor){const g=gap(i.old,anchor.old);return far(add(anchor.date,-g),g>0?'행사 '+g+'일 전':g<0?'행사 '+-g+'일 뒤':'행사 날','anchor');}
 const t=old&&byTerm(i.old,old,now);if(t)return far(t.date,t.why,'term');
 return far(sameWeek(i.old,n),(n===1?'작년 ':n+'년 전 ')+mdw(i.old)+'과 같은 주, 같은 요일','week');
}
/* 기안이 기대는 행사: 같은 업무, 같은 해. 계획과 품의는 뒤에 오는 행사, 결과보고와 정산은 앞에 있던 행사 */
function anchorFor(i,events){
 const back=/결과|정산|보고|평가회/.test(i.what),c=events.filter(e=>e.w===i.w&&e.year===i.year&&Math.abs(gap(i.old,e.old))<=90),near=(a,b)=>Math.abs(gap(i.old,a.old))-Math.abs(gap(i.old,b.old));
 const mine=i.doc&&c.filter(e=>e.doc===i.doc);if(mine&&mine.length)c.splice(0,c.length,...mine);
 else if(i.wide)c.splice(0,c.length,...c.filter(e=>Math.abs(gap(i.old,e.old))<=45));
 const fwd=c.filter(e=>e.old>=i.old).sort(near),bwd=c.filter(e=>e.old<=i.old).sort(near);return (back?bwd[0]||fwd[0]:fwd[0]||null)||null;
}
/* 저장된 일정들 → 올해 날짜. items: [{id,w,kind,year,old,oldTo,what,line,gov,set,ok}] cals: {학년도: calendar} */
function plan(items,now,cals={}){
 const out=new Map(),ev=items.filter(i=>i.old&&i.kind==='event');
 const one=i=>{
  if(out.has(i.id))return out.get(i.id);
  let r;const a=i.kind==='draft'&&i.old&&i.year!==now.year?anchorFor(i,ev):null;
  if(!i.old)r={date:i.set,to:i.setTo||'',why:'직접 적은 일정',rule:'own'};
  else r=move(i,{old:cals[i.year],now,anchor:a&&{old:a.old,date:one(a).date}});
  const guess=r.date;if(i.set&&i.old&&i.set!==r.date){const len=i.oldTo?gap(i.old,i.oldTo):0;r={...r,date:i.set,to:len?add(i.set,len):'',why:'선생님이 정한 날',rule:'own',check:false,guess};}
  r={...r,id:i.id,item:i,ok:!!i.ok||!i.old,anchor:a?.id||''};if(r.ok)r.check=false;r.rest=check(r.date,now);out.set(i.id,r);return r;};
 items.forEach(one);
 // 두 해 치 문서를 넣었으면 같은 일은 새 해의 것만
 const list=[...out.values()];list.forEach(r=>{const i=r.item;if(!i.old||r.ok||i.set)return;r.dup=list.some(q=>q!==r&&q.item.w===i.w&&q.item.kind===i.kind&&q.item.year>i.year&&Math.abs(gap(q.date,r.date))<=28&&(i.kind==='event'||W.alike(flat(q.item.what)||'-',flat(i.what)||'-')>=.7));});
 return list.sort((a,b)=>a.date.localeCompare(b.date));
}
/* 지도의 달: 새 학년 준비로 앞 2월에 일이 있으면 그 달부터 */
function months(year,dates=[]){
 const out=Array.from({length:12},(_,i)=>{const m=(i+2)%12+1;return (m<3?year+1:year)+'-'+pad(m);});if(dates.some(d=>d.slice(0,7)===year+'-02'))out.unshift(year+'-02');return out;
}
/* 명단에 없는 이름도 가린다(지난해 학생, 보호자). 이름인지 확실하지 않으면 가리는 쪽을 고른다.
   이름표(성명:, 학생명) 뒤의 말, 「○○○ 학생」처럼 부르는 말 앞의 이름, 이름이 줄지어 나온 곳을 본다 */
const SUR='김이박최정강조윤장임한오서신권황안송류전홍고문양손배백허유남심노하곽성차주우구민진지엄채원천방공현함변염여추도소석선설마길연위표명기반라왕금옥육인맹제모탁국어은편용',FULL='(?:남궁|황보|제갈|선우|독고)[가-힣]{1,2}|['+SUR+'][가-힣]{2}';
const NOTNAME=/^(신청|이수|선정|전입|전출|조사|지원|지정|제출|방문|우승|진학|정상|유의|도움|주의|안내|위탁|배정|성공|기초|기타|이상|전체|전교|고학|저학|남녀|소수|소속|유치|초등|중등|고등|장애|다문|비만|신입|재학|졸업|우수|모범|일반|특수|학급|하위|상위|이번|지난|올해|모든|어떤|위험|지역|인근|해당|대상|참가|오전|오후|방과|문제|주요|현재|기존|공동|이동|안전|연락|전화|주소|서명|원본|명단|성명|이름|번호|학년|미정|없음|해당)/;
function maskNames(text){
 const no='(?![가-힣])',yes=n=>!NOTNAME.test(n);
 return String(text||'')
  .replace(/((?:성\s?명|이\s?름|학생명|아동명|보호자명?|학부모명?|피해\s?학생|가해\s?학생|관련\s?학생|수상자|대표자|신고자|상담자|내담자)\s*(?:\([^)]*\))?\s*[:：]\s*)([가-힣](?:\s?[가-힣]){1,3})(?![가-힣])/g,(m,a,n)=>yes(n)?a+'○○○':m)
  .replace(new RegExp('(^|[^가-힣])('+FULL+')(?=\\s?(?:학생|어린이|아동|군|양|학부모|보호자|어머니|아버지)(?:[^가-힣]|$|[은는이가을를의과와도]))','g'),(m,a,n)=>yes(n)?a+'○○○':m)
  .replace(new RegExp('(^|[^가-힣])((?:'+FULL+')(?:\\s*[,·、/]\\s*(?:'+FULL+')'+no+')+)','g'),(m,a,l)=>{const p=l.split(/(\s*[,·、/]\s*)/);return p.filter((_,i)=>i%2===0).every(n=>yes(n)&&!/[날절일회증]$/.test(n))?a+p.map((x,i)=>i%2?x:'○○○').join(''):m;})
  // 담임·담당자로 적힌 교직원, 회장(이름)
  .replace(new RegExp('((?:학년|반|학급)\\s?담임\\s*[:：(]?\\s*|(?:담당자?|작성자|인솔\\s?교사|담임\\s?교사)\\s*[:：(]\\s*|회장\\s*[:：(]\\s*)('+FULL+')'+no,'g'),(m,a,n)=>yes(n)&&!/^선생/.test(n)?a+'○○○':m)
  .replace(new RegExp('(\\d\\s?학년\\s?\\d{1,2}\\s?반\\s?(?:\\d{1,2}\\s?번\\s?)?|\\d{1,2}\\s?번\\s)('+FULL+')'+no,'g'),(m,a,n)=>yes(n)?a+'○○○':m);
}
return {DUTIES,GRADE_WORK,gradesOf,gradeWork,taskOf,dutiesOf,recommend,cleanName,selfNames,embedded,calendarNamed,maskNames,HOLIDAYS,SOON,GROUPS,GROUP_NAMES,YEARLY,YEAR_GROUPS,yearlyList,KIND_NAMES,S_NAMES,MARKS,OFF_TYPES,holiday,holidaysOf,groupOf,isPrivate,ruleFor,topicKey,readDoc,lastOnly,groupDocs,itemsOf,itemKey,missing,isCalendar,calendarYear,readCalendar,kindOf,marksOf,vacations,calendar,check,sameWeek,move,plan,months,day,md,mdw,coreOf,nameOf,cleanTitle};
});
