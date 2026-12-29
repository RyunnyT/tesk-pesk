/* 새 학년 넘기기의 계산: 새 학년도, 명단 읽기, 새 반으로 가져갈 자료 고르기. 화면·저장 없음.
   올해 반은 고치지 않는다. 새 반은 다른 자리(classrooms/{새 반})에 따로 만들고, 지난 반은 언제든 다시 열어 본다. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.NewYearCore=factory();})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
/* 반마다 달라서, 반을 바꿀 때 이 컴퓨터에서 비워야 하는 자료. 서버에는 그대로 있다 */
const CLASS_KEYS=['tesk-settings','tesk-students','tesk-missions','tesk-shop','tesk-lessons','tesk-jobs','tesk-records','tesk-exams','tesk-writings','tesk-counsels','tesk-counsel-requests','tesk-friends','tesk-observations','tesk-seats',
 'tesk-activities','tesk-accounts','tesk-stock-prices','tesk-stock-raw-prices','tesk-portfolios','tesk-taxes','tesk-salary-tax-enabled','tesk-salary-tax-items','tesk-badge-discount','tesk-bank-plans','tesk-bank-badge-bonus','tesk-student-badges',
 'tesk-cal-events','tesk-quick-points','tesk-checklist-items','tesk-challenges','tesk-challenge-awards','tesk-writing-rubric-reports','tesk-writing-phrases','tesk-economy-restrictions','tesk-bank-settings','tesk-wealth-tax','tesk-stock-index',
 'tesk-econ-snapshots','tesk-safety-acks','tesk-literacy-review','tesk-econ-audit-acks','tesk-links','tesk-record-history','tesk-ai-drafts','tesk-attendance','tesk-teacher-notif','tesk-last-real-stock-sync','tesk-last-real-stock-sync-status',
 'tesk-last-stock-sync-compare','tesk-last-stock-sync-restore','tesk-processed-checklist-bridge','tesk-processed-item-use-notif','pesk-deposits','pesk-portfolios','pesk-checklists','pesk-challenge-submissions','pesk-purchase-log','pesk-purchases',
 'pesk-avatars','pesk-avatar-prices','pesk-quiz-config','pesk-quiz-progress','pesk-features','pesk-writings','pesk-writing-topic','pesk-writing-duty','pesk-class-boss','pesk-todo-schedule','pesk-literacy','pesk-quest-config','pesk-peer-survey',
 'pesk-practice','pesk-memo','pesk-class-fund','pesk-auctions'];
/* 학생마다 쌓이는 자료: 새 반에는 빈 것을 똑똑히 적어 둔다. 비워 두면 다른 창에 남은 지난 반 자료가 섞일 수 있다 */
const EMPTY={'tesk-accounts':{},'tesk-records':{},'tesk-exams':[],'tesk-writings':[],'tesk-counsels':[],'tesk-counsel-requests':[],'tesk-friends':[],'tesk-observations':[],'tesk-seats':{},'tesk-activities':[],'tesk-portfolios':{},'tesk-student-badges':{},
 'tesk-cal-events':{},'tesk-challenge-awards':{},'tesk-writing-rubric-reports':{},'tesk-economy-restrictions':{},'pesk-deposits':{},'pesk-checklists':{},'pesk-challenge-submissions':{}};
/* 가져올 것: [이름, 설명, 읽을 문서] */
const PICKS=[
 ['check','생활 체크 항목',['tesk-checklist-items']],
 ['evals','과정평가 항목과 자주 쓰는 문장',[]],
 ['write','글쓰기 주제와 피드백 문구',['pesk-writing-topic','tesk-writing-phrases']],
 ['econ','학급 경제',['tesk-jobs','tesk-shop','tesk-quick-points','tesk-taxes','tesk-salary-tax-enabled','tesk-salary-tax-items','tesk-badge-discount','tesk-bank-plans','tesk-bank-badge-bonus','tesk-bank-settings','tesk-wealth-tax','tesk-challenges','tesk-missions','pesk-avatar-prices']],
 ['links','링크판',['tesk-links']],
 ['pesk','학생 화면 설정',['pesk-features','pesk-todo-schedule','pesk-quiz-config']]
];
const READ=['tesk-settings',...PICKS.flatMap(p=>p[2])];
const list=v=>Array.isArray(v)?v:[],obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:null,copy=v=>JSON.parse(JSON.stringify(v));
/* 9월부터는 다음 학년도, 1~2월은 그해 3월에 시작할 학년도 */
function yearFor(day){const [y,m]=String(day).split('-').map(Number);return m>=9?y+1:y;}
/* 명단: 한 줄에 한 명. 「이름」「3 이름」「3. 이름」, 엑셀에서 붙인 「번호 이름 성별」 */
function roster(text){
 let lines=String(text||'').split(/\r?\n/).map(l=>l.trim()).filter(Boolean);if(lines.length===1&&/[,，、]/.test(lines[0]))lines=lines[0].split(/[,，、]/).map(l=>l.trim()).filter(Boolean);
 const rows=[],bad=[];
 for(const l of lines){
  if(/^(번호|순번|연번|이름|성명)([\s\t]|$)/.test(l))continue;let num=0,gender='',m=l.match(/^(\d{1,2})\s*번?\s*[.)\t ,]\s*(.*)$/)||l.match(/^(\d{1,2})번?(\D.*)$/),t=l;if(m){num=Number(m[1]);t=m[2];}
  t=t.replace(/[\t,(]\s*(남|여)(자|학생)?\s*\)?\s*$/,(_,g)=>{gender=g==='남'?'m':'f';return '';});if(!gender)t=t.replace(/\s+(남|여)(자|학생)?$/,(_,g)=>{gender=g==='남'?'m':'f';return '';});
  const name=t.replace(/\t+/g,' ').replace(/\s+/g,' ').trim();if(!name||!/[가-힣A-Za-z]/.test(name)||name.length>20){bad.push(l);continue;}rows.push({num,name,gender});
 }
 const used=new Set(),twice=[];rows.forEach(r=>{if(r.num){if(used.has(r.num))twice.push(r.num);used.add(r.num);}});let n=1;
 const kids=rows.map(r=>{let num=r.num;if(!num){while(used.has(n))n++;num=n;used.add(n);}return {num,name:r.name,points:0,job:'',salary:0,...(r.gender?{gender:r.gender}:{})};}).sort((a,b)=>a.num-b.num);
 return {kids,bad,twice:[...new Set(twice)]};
}
/* 화면에 보일 개수 */
function counts(old,evals,bank){
 const t=obj(old['pesk-writing-topic'])||{},jobs=list(old['tesk-jobs']).length,shop=list(old['tesk-shop']).length;
 return {check:list(old['tesk-checklist-items']).length,evals:list(evals).length+list(bank).length,write:topics(t).length+list(old['tesk-writing-phrases']).length,econ:PICKS[3][2].filter(k=>old[k]!==undefined).length,links:list(old['tesk-links']).length,pesk:PICKS[5][2].filter(k=>old[k]!==undefined).length,
  say:{check:list(old['tesk-checklist-items']).length+'개',evals:`항목 ${list(evals).length}개, 문장 ${list(bank).length}개`,write:`주제 ${topics(t).length}개, 문구 ${list(old['tesk-writing-phrases']).length}개`,econ:`직업 ${jobs}개, 매점 물건 ${shop}개, 은행과 세금 설정`,links:list(old['tesk-links']).length+'개',pesk:'메뉴 켜기·끄기, 할 일 요일표'}};
}
const topics=c=>[...(String(c.title||'').trim()?[{title:c.title,guide:c.guide||'',material:c.material||null,at:c.updatedAt||''}]:[]),...list(c.history)].filter((h,i,a)=>h&&h.title&&a.findIndex(x=>x.title===h.title)===i);
/* 학생 번호나 지난 날짜가 든 것은 빼고 옮긴다 */
const CARRY={
 'tesk-jobs':v=>list(v).map(({studentNum,...j})=>({...j,studentNums:[]})),
 'pesk-writing-topic':v=>({active:false,title:'',guide:'',material:null,updatedAt:'',history:topics(obj(v)||{}).slice(0,12)}),
 'tesk-wealth-tax':v=>Object.fromEntries(Object.entries(obj(v)||{}).filter(([k])=>!/^last/i.test(k))),
 'pesk-features':v=>{const {heroTeams,heroUnits,...f}=obj(v)||{};return f;}
};
/* 새 반 문서 모음 {열쇠: 값} */
function pack({old,picks,kids,name,year,code,room,grade}){
 const on=new Set(picks),s=obj(old['tesk-settings'])||{},docs={...copy(EMPTY),'tesk-students':copy(kids),
  'tesk-settings':{currencyName:s.currencyName||'메소',currencyIcon:s.currencyIcon||'🪙',teacherName:s.teacherName||'담임',className:name,classCode:code,ownerUid:room,schoolYear:year,...(s.aiNotice!==undefined?{aiNotice:s.aiNotice}:{}),...(on.has('econ')&&Array.isArray(s.econHide)?{econHide:s.econHide}:{})}};
 for(const [k,,keys] of PICKS)if(on.has(k))for(const key of keys)if(old[key]!==undefined&&old[key]!==null&&key!=='pesk-quiz-config')docs[key]=copy(CARRY[key]?CARRY[key](old[key]):old[key]);
 const q=obj(old['pesk-quiz-config'])||{};if(grade||on.has('pesk')&&q.lockLevels)docs['pesk-quiz-config']={...(grade?{grade,term:1}:{}),...(on.has('pesk')&&q.lockLevels?{lockLevels:copy(q.lockLevels)}:{})};
 return docs;
}
/* 과정평가 묶음: 새 학년도 항목과 자주 쓰는 문장. items 는 새 번호를 단 것 */
function packEvals({items,bank,year,at}){
 const by=l=>Object.fromEntries(l.map(x=>[x.id,{...x,u:at}])),out={};if(list(items).length)out['items-'+year]={kind:'items',year,meta:{},metaU:'',entries:by(items),updatedAt:at};if(list(bank).length)out.bank={kind:'bank',year:0,meta:{},metaU:'',entries:by(bank),updatedAt:at};return out;
}
/* 선생님 계정에만 두는 내 반 목록 {entries:{번호: 반}}. 가장 나중에 시작한 반이 지금 반 */
const classes=doc=>Object.values(doc?.entries||{}).filter(c=>c&&!c.del&&c.room).sort((a,b)=>String(b.start||'').localeCompare(String(a.start||'')));
const keyOf=room=>String(room).replace(/[^\w가-힣-]/g,'_');
const label=c=>`${c.year?c.year+'학년도 ':''}${c.name||'우리 반'}`;
return {CLASS_KEYS,EMPTY,PICKS,READ,yearFor,roster,counts,topics,pack,packEvals,classes,keyOf,label};
});
