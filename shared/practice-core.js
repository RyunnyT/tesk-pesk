/* 내 연습 문제: 시험에서 틀린 문항의 쌍둥이 문제를 학생이 화면에서 풀고, 결과가 시험지 분석기로 돌아온다.
   교사 화면과 학생 화면이 같이 쓰는 계산만 둔다 (화면·저장 없음).

   · 보낸 문제:  data/pesk-practice   {value:{sheets:[장]}}   교사만 쓴다. 학생은 읽기만.
       장 = {id:시험 id, name, subject, at, items:[{id,no,q,a,e}], kids:{번호:[문제 id]}, marks:{번호:{문제 id:{r:'ok'|'retry', at}}}}
       이름은 넣지 않는다. 교사가 "문제·정답 확인함"을 누른 문제만 들어간다.
   · 푼 결과:    data/pesk-quiz-progress/students/practice-{번호}   {value:{uid, sheets:{시험 id:{문제 id:답}}}}
       답 = {v:[첫 답, 두 번째 답], s:'again'|'ok'|'retry'|'wait', at}
       지금 저장 규칙에서 학생이 쓸 수 있는 자리다. 번호만으로 된 이름이 아니라서 다른 기록을 읽는 곳은 건너뛴다. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory();
 else root.PracticeCore=factory();
})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const KEY='pesk-practice',RESULT=['pesk-quiz-progress','students'],docId=num=>'practice-'+Number(num);
const MAX_SHEETS=6,MAX_BYTES=700000,MAX_ANSWER=300;
const CIRCLED='①②③④⑤⑥⑦⑧⑨';
const flat=s=>String(s??'').normalize('NFKC').replace(/\s+/g,'').replace(/[.。]$/,'').toLowerCase();
const clean=a=>String(a??'').trim().replace(/^(?:정답|답)\s*[:：은]?\s*/,'').trim();

/* ── 수 읽기 ── "2와 5/6", "1,200", "0.5", "-3" → {v:값, form:꼴, unit:뒤에 붙은 단위}. 수 하나가 아니면 null */
function number(raw){
 const s=String(raw??'').normalize('NFKC').replace(/[\u2044\u2215]/g,'/').replace(/[\u2212\u2013]/g,'-').replace(/(\d),(?=\d{3}(?!\d))/g,'$1').trim();
 const m=s.match(/^(-?)\s*(?:(\d+)\s*(?:과|와|\s)\s*(\d+)\s*\/\s*(\d+)|(\d+)\s*\/\s*(\d+)|(\d+(?:\.\d+)?))\s*([^\d\s/.,:;=+*×÷<>~-][^\d,;:=<>]{0,7}[23]?)?$/);if(!m)return null;
 const sign=m[1]?-1:1,unit=(m[8]||'').trim().replace(/m2$/,'m²').replace(/m3$/,'m³');let v,form;
 if(m[2]!=null){if(!+m[4])return null;v=+m[2]+m[3]/m[4];form=+m[2]+' '+ +m[3]+'/'+ +m[4];}
 else if(m[5]!=null){if(!+m[6])return null;v=m[5]/m[6];form=+m[5]+'/'+ +m[6];}
 else{v=+m[7];form=String(+m[7]);}
 return {v:sign*v,form:(sign<0?'-':'')+form,unit};
}
const same=(a,b)=>Math.abs(a-b)<1e-9*Math.max(1,Math.abs(a),Math.abs(b));

/* ── 문제 꼴 ── 글에서 알아낸다: 고르기(choice)·숫자(number)·글(text)
   고르기와 숫자는 바로 채점한다. 글은 정답과 똑같을 때만 맞음으로 하고 나머지는 선생님이 본다. */
function shape(item){
 const q=String(item?.q??''),a=clean(item?.a);
 const ox=a.match(/^([○OoＯ]|[×XxＸ✕])$/);if(ox)return {kind:'choice',stem:q,options:['○','×'],answer:[/[○OoＯ]/.test(ox[1])?0:1]};
 const marks=[];let from=0;for(const c of CIRCLED){const at=q.indexOf(c,from);if(at<0)break;marks.push(at);from=at+1;}
 if(marks.length>1){
  const options=marks.map((at,i)=>q.slice(at+1,marks[i+1]??q.length).trim()),stem=q.slice(0,marks[0]).trim(),answer=answerOf(a,options);
  if(answer&&options.every(Boolean)&&new Set(options.map(flat)).size===options.length&&stem)return {kind:'choice',stem,options,answer};
 }
 const n=number(a);if(n)return {kind:'number',stem:q,unit:n.unit,answer:n};
 return {kind:'text',stem:q,answer:a};
}
/* "③", "3번", "③ 0.5", "②, ④", 보기 글 그대로 → 고른 자리. 다른 말이 섞여 있으면 null */
function answerOf(a,options){
 const plain=a.match(/^(\d)\s*번?$/);if(plain&&+plain[1]>=1&&+plain[1]<=options.length&&!options.some(o=>flat(o)===flat(a)))return [+plain[1]-1];
 const exact=options.findIndex(o=>flat(o)===flat(a));if(exact>=0)return [exact];
 const out=[];let rest=a;
 for(const [i,c] of [...CIRCLED].entries())if(rest.includes(c)){if(i>=options.length)return null;out.push(i);}
 if(!out.length)return null;
 const parts=rest.split(/(?=[①-⑨])/).map(p=>p.trim()).filter(Boolean);
 return parts.every(p=>{const i=CIRCLED.indexOf(p[0]);if(i<0)return false;const left=flat(p.slice(1).replace(/^\s*번/,'').replace(/[,·、와과]\s*$/,''));return !left||left===flat(options[i]);})?out:null;
}
const KIND_LABEL={choice:'고르기 · 바로 채점',number:'숫자 · 바로 채점',text:'글 · 선생님이 확인'};

/* 채점: true 맞음 · false 틀림 · null 선생님이 확인. input 은 고르기면 자리 배열, 그 밖에는 글 */
function grade(item,input){
 const s=shape(item);
 if(s.kind==='choice'){const mine=[...new Set((Array.isArray(input)?input:[input]).map(Number))].sort();return mine.length===s.answer.length&&mine.every((x,i)=>x===s.answer[i]);}
 if(s.kind==='number'){
  const n=number(input);if(!n||!same(n.v,s.answer.v))return false;
  // 약분·대분수처럼 꼴을 정해 준 문제는 꼴까지 같아야 한다
  return !/기약\s*분수|약분|대분수|가분수|소수로|분수로/.test(item.q)||n.form===s.answer.form;
 }
 return flat(input)===flat(s.answer)?true:null;
}
/* 저장하고 보여 줄 답 글 */
function answerText(item,input){
 const s=shape(item);if(s.kind!=='choice')return String(input??'').trim().slice(0,MAX_ANSWER);
 return (Array.isArray(input)?input:[input]).map(Number).filter(i=>s.options[i]!=null).sort().map(i=>s.options.length===2&&s.options[0]==='○'?s.options[i]:CIRCLED[i]).join(', ');
}
/* 숫자 문제에 숫자가 아닌 것을 적었거나 비었으면 알려 줄 말. 내도 되면 '' */
function problem(item,input){
 const s=shape(item);
 if(s.kind==='choice'){const n=(Array.isArray(input)?input:[]).length;return n===s.answer.length?'':s.answer.length>1?s.answer.length+'개를 골라 주세요.':'하나를 골라 주세요.';}
 if(!String(input??'').trim())return '답을 적어 주세요.';
 return s.kind==='number'&&!number(input)?'숫자로 적어 주세요. 분수는 3/4처럼 적어요.':'';
}
/* 답을 하나 낸 뒤의 기록. 틀리면 한 번 더 풀 수 있고, 두 번 틀리면 다시 연습(retry) */
function submit(old,item,input,at,mark){
 const r=grade(item,input),again=old?.s==='again'&&!settled(old,mark),v=[...(again?old.v:[]),answerText(item,input)];
 return {v,s:r===true?'ok':r===null?'wait':again?'retry':'again',at};
}
const settled=(ans,mark)=>!!(ans&&mark&&mark.at===ans.at);
/* 학생에게 보일 지금 상태: new · again · wait · ok · retry. 선생님이 그 답을 보고 정한 것이 먼저다 */
const stateOf=(ans,mark)=>settled(ans,mark)?mark.r:ans?.s||'new';
/* 지금 답을 낼 수 있나. 글 답을 선생님이 다시 풀라고 하면 또 낼 수 있다 */
function canAnswer(item,ans,mark){const st=stateOf(ans,mark);return st==='new'||st==='again'||(st==='retry'&&settled(ans,mark)&&shape(item).kind==='text');}

/* 보낸 문제의 이름표. 문항을 고치면 새 문제가 같은 번호(1-0-1)로 만들어지므로 문제 글까지 넣어, 예전 답이 새 문제에 붙지 않게 한다 */
function keyOf(t){let n=5381;for(const c of t.question+'\n'+t.answer)n=(n*33^c.codePointAt(0))>>>0;return t.id+'~'+n.toString(36);}
/* ── 교사: 보낼 장 만들기 ── programOf(번호) = TeachingCore.studentProgram(ex, 번호). 보낼 것이 없으면 null */
function buildSheet(ex,programOf,at){
 const kids={},marks={},used=new Set();
 for(const r of ex.results||[]){
  const p=programOf(r.num);if(!p)continue;const answers=ex.programs?.[r.num]?.answers||{};
  // 종이로 풀어 이미 맞은 문제는 보내지 않는다
  const mine=p.reviewed.filter(t=>answers[t.id]||p.results[t.id]!=='ok');if(!mine.length)continue;
  kids[r.num]=mine.map(t=>{used.add(t.id);return keyOf(t);});
  const m={};mine.forEach(t=>{const a=answers[t.id],v=p.results[t.id];if(a&&v&&v!==a.s)m[keyOf(t)]={r:v,at:a.at};});if(Object.keys(m).length)marks[r.num]=m;
 }
 if(!used.size)return null;
 return {id:ex.id,name:String(ex.name||''),subject:String(ex.subject||''),at,items:(ex.personalTwins||[]).filter(t=>used.has(t.id)).map(t=>({id:keyOf(t),no:t.sourceNo,q:t.question,a:t.answer,e:t.explanation})),kids,marks};
}
/* 보낸 문제 문서에 장 하나를 넣거나(sheet) 뺀다(null). 오래된 장부터 빼서 문서가 넘치지 않게 한다 */
function putSheet(value,id,sheet){
 let sheets=(Array.isArray(value?.sheets)?value.sheets:[]).filter(s=>s&&s.id!==id);if(sheet)sheets.push(sheet);
 sheets=sheets.sort((a,b)=>a.at<b.at?-1:1).slice(-MAX_SHEETS);
 while(sheets.length>1&&JSON.stringify(sheets).length*3>MAX_BYTES)sheets.shift();
 return {...(value||{}),sheets};
}
const bare=s=>s&&JSON.stringify({...s,at:''});
const sameSheet=(a,b)=>bare(a)===bare(b);

/* ── 교사: 푼 결과 받아들이기 ── answers = {번호:{이름표:답}}
   지난번에 본 답과 때(at)가 다른 것만 새로 넣는다. 그래서 선생님이 고쳐 둔 결과가 다시 바뀌지 않는다.
   → 바뀐 programs. 새로운 것이 없으면 null */
function merge(ex,answers){
 const ids=new Map((ex.personalTwins||[]).map(t=>[keyOf(t),t.id])),programs={...(ex.programs||{})};let changed=false;
 for(const [num,list] of Object.entries(answers||{})){
  const old=programs[num]||{},seen={...(old.answers||{})},results={...(old.results||{})};let mine=false;
  for(const [key,a] of Object.entries(list||{})){
   const id=ids.get(key);if(!id||!a||typeof a!=='object'||!Array.isArray(a.v)||!['again','ok','retry','wait'].includes(a.s)||seen[id]?.at===a.at)continue;
   seen[id]={v:a.v.slice(0,2).map(x=>String(x).slice(0,MAX_ANSWER)),s:a.s,at:String(a.at||'')};mine=true;
   if(a.s==='ok'||a.s==='retry')results[id]=a.s;else delete results[id];
  }
  if(mine){programs[num]={...old,results,answers:seen};changed=true;}
 }
 return changed?programs:null;
}
/* 문항 하나를 익혔나: ok 익힘 · retry 다시 연습 · wait 선생님 확인 · doing 푸는 중 · none 아직 · no 문제 없음 */
function mastery(item,program){
 const last=item.twins.filter(t=>t.reviewed),round=last.at(-1)?.round,set=last.filter(t=>t.round===round);if(!set.length)return 'no';
 const r=set.map(t=>program.results?.[t.id]||(program.answers?.[t.id]?.s==='wait'?'wait':program.answers?.[t.id]?'doing':''));
 return r.includes('wait')?'wait':r.includes('retry')?'retry':r.every(x=>x==='ok')?'ok':r.some(Boolean)?'doing':'none';
}
/* 학생 한 명이 받은 문제 전부. → [{sheet, items:[{item, ans, mark, state, open}], left}] */
function forStudent(value,num,mine){
 return (Array.isArray(value?.sheets)?value.sheets:[]).slice().reverse().map(sheet=>{
  const items=(sheet.kids?.[num]||[]).map(id=>sheet.items.find(i=>i.id===id)).filter(Boolean).map(item=>{const ans=mine?.[sheet.id]?.[item.id],mark=sheet.marks?.[num]?.[item.id];return {item,ans,mark,state:stateOf(ans,mark),open:canAnswer(item,ans,mark)};});
  return {sheet,items,left:items.filter(i=>i.open).length};
 }).filter(s=>s.items.length);
}
return {KEY,RESULT,docId,number,shape,KIND_LABEL,grade,answerText,problem,submit,stateOf,canAnswer,keyOf,buildSheet,putSheet,sameSheet,merge,mastery,forStudent};
});
