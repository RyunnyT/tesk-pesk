/* 한 해 동안 달라진 점: 선생님이 적은 기록과 한 번 눌러 적은 모습, 친구 관계 조사를 처음과 나중으로 견준다.
   학생부 문장 후보는 선생님이 적은 기록에서만 만든다. 조사에서 아이가 답한 것과 친구 이름은 넣지 않는다.
   화면 = tesk-growth.js. 화면 값을 읽지 않고 인자로만 받는다. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./note-core.js'),require('./record-phrases.js'),require('./observation-core.js'));
 else root.GrowthCore=factory(root.NoteCore,root.RecordPhrases,root.ObservationCore);
})(typeof window!=='undefined'?window:globalThis,function(N,P,O){
'use strict';
const RANK={help:0,watch:1,fine:2,good:3,great:4},NAME={help:'도움 필요',watch:'살펴봄',fine:'보통',good:'잘 지냄',great:'아주 잘 지냄'},MIN_DAYS=28;
const days=(a,b)=>Math.round((new Date(b+'T00:00:00')-new Date(a+'T00:00:00'))/864e5),md=d=>Number(d.slice(5,7))+'월 '+Number(d.slice(8,10))+'일';
/* 관찰 기록은 선생님이 고른 유형으로, 한 줄 기록은 글로 본다 */
const BAD=new Set(O.TYPES.filter(t=>t.negative).map(t=>t.key)),isTrouble=e=>e.kind==='obs'?(e.types||[]).some(t=>BAD.has(t)):N.trouble(e.text);
/* entries: NoteCore.entries({num}) · quickLog: [{d,v}] · survey: {from,to,up,down,note}|null
   → {up,down:[{text,src:'teacher'|'survey',ev:[{date,text}]}], steady:[{name,ev}], good:[선생님이 적은 좋은 기록]} */
function read({entries,quickLog,survey,from}){
 const list=(entries||[]).filter(e=>!from||e.date>=from).slice().sort((a,b)=>a.date.localeCompare(b.date)),up=[],down=[],ev=l=>l.slice(-3).map(e=>({date:e.date,text:e.text}));
 const good=list.filter(e=>!isTrouble(e)),bad=list.filter(isTrouble);
 /* 선생님이 본 모습 */
 const q=(quickLog||[]).filter(x=>x.v in RANK&&(!from||x.d>=from)).sort((a,b)=>a.d.localeCompare(b.d)),a=q[0],z=q[q.length-1];
 if(a&&z&&a.d!==z.d&&a.v!==z.v)(RANK[z.v]>RANK[a.v]?up:down).push({src:'teacher',text:`선생님이 본 모습이 「${NAME[a.v]}」에서 「${NAME[z.v]}」${z.v==='help'?'로':'으로'} 바뀌었어요`,ev:[a,z].map(x=>({date:x.d,text:NAME[x.v]}))});
 /* 다툼 기록: 적은 기간을 반으로 나누어 견준다. 기간이 짧으면 견주지 않는다 */
 if(list.length&&days(list[0].date,list[list.length-1].date)>=MIN_DAYS){
  const s=list[0].date,half=days(s,list[list.length-1].date)/2,late=e=>days(s,e.date)>half,b1=bad.filter(e=>!late(e)),b2=bad.filter(late);
  if(b1.length>=2&&b2.length<=b1.length/2)up.push({src:'teacher',text:`다툼을 적은 기록이 ${b1.length}번에서 ${b2.length}번으로 줄었어요`,ev:ev(b1)});
  else if(b2.length>=2&&b2.length>=b1.length*2)down.push({src:'teacher',text:`다툼을 적은 기록이 ${b1.length}번에서 ${b2.length}번으로 늘었어요`,ev:ev(b2)});
 }
 /* 나아졌다고 적은 기록 */
 const grew=good.filter(e=>N.traits(e.text,6).some(t=>t.v==='꾸준히 나아짐'));if(grew.length)up.push({src:'teacher',text:'나아진 모습을 적은 기록이 있어요',ev:ev(grew)});
 /* 다른 날 두 번 넘게 본 모습 */
 const by=new Map();good.forEach(e=>N.traits(e.text,3).forEach(t=>{if(t.v==='꾸준히 나아짐')return;const l=by.get(t.g)||by.set(t.g,[]).get(t.g);if(!l.some(x=>x.date===e.date))l.push(e);}));
 const steady=[...by].filter(([,l])=>l.length>1).sort((x,y)=>y[1].length-x[1].length).slice(0,3).map(([name,l])=>({name,count:l.length,ev:ev(l)}));
 if(survey){const w=`${survey.from} → ${survey.to}`;(survey.up||[]).forEach(t=>up.push({src:'survey',text:t,ev:[],when:w}));(survey.down||[]).forEach(t=>down.push({src:'survey',text:t,ev:[],when:w}));}
 return {up,down,steady,good:good.slice().reverse()};
}
/* 행동특성 문장 후보. o = {names, taken(Map), traits(문장 묶음), acts, max} → [{t,from,date,note,kind:'own'|'bank'}] */
function sentences(g,o){
 const out=[],taken=o.taken||new Map(),max=o.max||6,push=x=>{if(x.t&&!taken.has(P.norm(x.t))&&!out.some(y=>P.alike(y.t,x.t)))out.push(x);};
 const mine=g.good.filter(e=>!e.tags?.length||e.tags.includes(N.COMP)),order=[...mine.filter(e=>N.traits(e.text,6).some(t=>t.v==='꾸준히 나아짐')),...mine];
 /* 그 아이의 이름은 주어이므로 지우고, 다른 이름은 「친구」로 바뀐다 */
 const me=o.self?new RegExp('(^|\\s)('+[o.self,...(o.self.length>2?[o.self.slice(1)]:[])].join('|')+')(이가|이는|이|가|은|는)?\\s+'):null;
 order.forEach(e=>{if(out.length<4)push({t:N.own(me?e.text.replace(me,'$1'):e.text,o.names),from:md(e.date)+' 기록',date:e.date,note:e.key,kind:'own'});});
 /* 예문은 선생님이 적은 모습과 같은 것만. 여러 번 본 모습을 앞에 둔다 */
 const rank=new Map(g.steady.map(s=>[s.name,s.count])),src=mine.filter(e=>N.traits(e.text).length).sort((a,b)=>(rank.get(N.traits(b.text)[0].g)||0)-(rank.get(N.traits(a.text)[0].g)||0));
 for(let i=0;i<5&&out.length<max;i++)src.forEach(e=>{if(out.length>=max)return;const b=N.bank(e.text,N.COMP,{acts:o.acts,traits:o.traits,taken,max:5})[i];if(b)push({t:b.t,from:b.from,date:e.date,note:e.key,kind:'bank'});});
 return out;
}
/* AI에 보낼 글: 선생님이 적은 좋은 기록만, 날짜 순서대로 */
const source=g=>g.good.filter(e=>!e.tags?.length||e.tags.includes(N.COMP)).slice(0,12).reverse().map(e=>`${md(e.date)}: ${e.text}`).join('\n');
return {read,sentences,source,NAME,md};
});
