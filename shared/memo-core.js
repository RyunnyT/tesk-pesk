/* 알림장: 선생님이 숙제·준비물·알릴 말을 적으면 학생 첫 화면에 뜨고, 학생이 「챙겼어요」를 누르면 누가 아직인지 보인다.
   교사 화면과 학생 화면이 같이 쓰는 계산만 둔다 (화면·저장 없음).

   · 알림장:    data/pesk-memo   {value:{items:[{id, k:'hw'|'bring'|'note', t, due:'YYYY-MM-DD', at}]}}   교사만 쓴다. 학생은 읽기만.
   · 챙김 표시: data/pesk-quiz-progress/students/memo-done   {value:{알림 id:{번호:true|false}}}
       지금 저장 규칙에서 학생이 쓸 수 있는 자리다. 한 반이 한 장을 나눠 쓰고, 자기 칸만 덧쓰므로(merge) 동시에 눌러도 서로 지우지 않는다.
       번호만으로 된 이름이 아니라서 다른 기록을 읽는 곳은 건너뛴다. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory();
 else root.MemoCore=factory();
})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const KEY='pesk-memo',DONE=['pesk-quiz-progress','students','memo-done'],KINDS=[['hw','숙제'],['bring','준비물'],['note','알릴 말']],NAME=Object.fromEntries(KINDS),ICON={hw:'📘',bring:'🎒',note:'📣'};
const KEEP=60,MAX_LINES=20,MAX_TEXT=160;
const utc=d=>new Date(d+'T00:00:00Z'),add=(d,n)=>{const x=utc(d);x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10);},wd=d=>utc(d).getUTCDay(),gap=(a,b)=>Math.round((utc(b)-utc(a))/864e5);
const DAY='일월화수목금토',md=d=>`${+d.slice(5,7)}월 ${+d.slice(8)}일(${DAY[wd(d)]})`,okDate=d=>/^\d{4}-\d{2}-\d{2}$/.test(d||'')&&!isNaN(utc(d));
/* 다음 학교 가는 날: 주말과 공휴일을 건너뛴다 */
function nextDay(today,isOff=()=>false){let d=add(today,1),n=0;while((wd(d)===0||wd(d)===6||isOff(d))&&n++<40)d=add(d,1);return d;}
/* "오늘까지", "내일까지", "금요일까지", "4월 14일(수)까지" */
function until(due,today){const n=gap(today,due);return n<0?md(due)+'까지였어요':n===0?'오늘까지':n===1?'내일까지':n<=6&&wd(due)>wd(today)?DAY[wd(due)]+'요일까지':md(due)+'까지';}
const normalize=raw=>(Array.isArray(raw?.items)?raw.items:[]).filter(i=>i&&i.id&&NAME[i.k]&&String(i.t||'').trim()&&okDate(i.due)).map(i=>({id:String(i.id),k:i.k,t:String(i.t),due:i.due,at:i.at||i.due}));
/* 한 줄에 하나씩. 앞의 "- ", "1. ", "①"은 떼어 낸다 */
const lines=s=>String(s||'').split(/\r?\n/).map(x=>x.replace(/^\s*(?:[-*•·◦▪○●☐□✓]|\d{1,2}[.)](?=\s|[가-힣])|[①-⑳])\s*/,'').replace(/\s+/g,' ').trim()).filter(Boolean).slice(0,MAX_LINES).map(x=>x.slice(0,MAX_TEXT));
function build(form,{due,at,uid}){return KINDS.flatMap(([k])=>lines(form[k]).map(t=>({id:uid(),k,t,due,at})));}
/* 같은 날까지의 같은 말을 두 번 보내지 않는다. 오래된 것은 비운다 → {items, gone:[비운 id]} */
function put(old,more,today){
 const have=normalize({items:old}),fresh=more.filter(m=>!have.some(i=>i.k===m.k&&i.due===m.due&&i.t===m.t)),all=[...have,...fresh],from=add(today,-KEEP),keep=all.filter(i=>i.due>=from);
 return {items:keep,gone:all.filter(i=>i.due<from).map(i=>i.id),added:fresh.length};
}
const order=i=>KINDS.findIndex(k=>k[0]===i.k);
/* 지금 학생에게 보이는 것: 마감이 지나지 않은 것을 마감 차례로 → [{due, items}] */
function groups(items,today,past=false){
 const m=new Map();normalize({items}).filter(i=>past?i.due<today:i.due>=today).forEach(i=>{(m.get(i.due)||m.set(i.due,[]).get(i.due)).push(i);});
 return [...m].sort((a,b)=>past?b[0].localeCompare(a[0]):a[0].localeCompare(b[0])).map(([due,l])=>({due,items:l.sort((a,b)=>order(a)-order(b))}));
}
const needs=i=>i.k!=='note',isDone=(done,id,num)=>done?.[id]?.[Number(num)]===true;
/* 아직 누르지 않은 학생 번호 */
const missing=(i,done,nums)=>needs(i)?nums.map(Number).filter(n=>!isDone(done,i.id,n)).sort((a,b)=>a-b):[];
const left=(items,done,num,today)=>groups(items,today).flatMap(g=>g.items).filter(i=>needs(i)&&!isDone(done,i.id,num)).length;
/* 학생을 지울 때 그 번호의 표시도 지운다. 바뀐 것이 없으면 null */
function dropStudent(done,num){let n=0;const out=Object.fromEntries(Object.entries(done||{}).map(([id,v])=>{const {[Number(num)]:x,...rest}=v||{};if(x!==undefined)n++;return [id,rest];}));return n?out:null;}
const dropItems=(done,ids)=>{const out={...done};let n=0;ids.forEach(id=>{if(id in out){delete out[id];n++;}});return n?out:null;};
/* 학부모 알림 앱에 붙여 넣을 글 */
function text(items,today){
 const g=groups(items,today);if(!g.length)return '';
 return `[알림장] ${md(today)}\n`+KINDS.map(([k,l])=>{const x=g.flatMap(d=>d.items.filter(i=>i.k===k));return x.length?`\n■ ${l}\n${x.map(i=>`- ${i.t}${needs(i)?` (${until(i.due,today)})`:''}`).join('\n')}\n`:'';}).join('');
}
return {KEY,DONE,KINDS,NAME,ICON,KEEP,nextDay,until,md,normalize,lines,build,put,groups,needs,isDone,missing,left,dropStudent,dropItems,text};
});
