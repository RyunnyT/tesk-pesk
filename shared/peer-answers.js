/* 우리 반이 조사에 답한 것 모으기: 문항마다 몇 명이 어떻게 답했는지, 바라는 도움, 직접 쓴 글, 불편한 일.
   「대답 모아 보기」와 「우리 반 분석」(student-understanding-ai.js)이 함께 쓴다. 저장과 AI 호출은 하지 않는다. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./peer-survey.js'));
 else root.PeerAnswers=factory(root.PeerSurvey);
})(typeof window!=='undefined'?window:globalThis,function(S){
 'use strict';
 function collect(rows,roster){
  const ids=new Set(roster.map(s=>Number(s.num))),total=ids.size;
  const list=[...new Map((rows||[]).filter(r=>ids.has(Number(r.studentNum))).map(r=>[Number(r.studentNum),r])).values()].sort((a,b)=>a.studentNum-b.studentNum).map(r=>({num:Number(r.studentNum),r:S.reflection(r.reflection),...S.details({...r,...(r.categories||{})})}));
  const scales=S.scales.filter(q=>!q.legacy||list.some(x=>x.r[q.key]!=null)).map(q=>{
   const answered=list.filter(x=>x.r[q.key]!=null),none=list.filter(x=>x.r.notApplicable.includes(q.key)).length;
   return {key:q.key,label:q.label,answered:answered.length,none,missing:total-answered.length-none,counts:S.SHORT.map((label,i)=>({label,nums:answered.filter(x=>x.r[q.key]===i+1).map(x=>x.num)}))};});
  const pick=(k,options)=>options.map(label=>({label,nums:list.filter(x=>Array.isArray(x.r[k])?x.r[k].includes(label):x.r[k]===label).map(x=>x.num)})).filter(o=>o.nums.length);
  return {total,respondents:list.length,missing:[...ids].filter(n=>!list.some(x=>x.num===n)).sort((a,b)=>a-b),scales,request:pick('request',S.requests),solitude:pick('solitude',S.solitude),contexts:pick('contexts',S.contexts),
   texts:list.flatMap(x=>S.texts.filter(q=>x.r[q.key]).map(q=>({num:x.num,key:q.key,label:q.label,text:x.r[q.key]}))),
   why:list.flatMap(x=>Object.entries(x.why).map(([key,text])=>({num:x.num,key,text}))),
   trouble:list.flatMap(x=>Object.entries(x.trouble).map(([peer,t])=>({num:x.num,peer:Number(peer),...t})))};
 }
 return {collect};
});
