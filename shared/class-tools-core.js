/* 수업 도구의 계산: 발표할 학생 뽑기, 모둠 나누기, 남은 시간. 화면·저장 없음. rnd 는 0 이상 1 미만의 수를 주는 함수 */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.ClassToolsCore=factory();})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const nums=l=>[...new Set((l||[]).map(Number).filter(n=>Number.isFinite(n)))];
function shuffle(list,rnd){const a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
/* 뽑기: 한 번 뽑힌 학생은 모두 한 번씩 뽑힐 때까지 빼 둔다. again 이면 매번 모두에서 뽑는다
   → {picked:[이번에 뽑힌 번호], done:[이번 바퀴에 뽑힌 번호], round:새 바퀴가 시작됐나} */
function pick({all,out=[],done=[],count=1,again=false},rnd){
 const off=new Set(nums(out)),here=nums(all).filter(n=>!off.has(n)),k=Math.min(Math.max(1,count|0),here.length);if(!here.length)return {picked:[],done:[],round:false};
 if(again)return {picked:shuffle(here,rnd).slice(0,k),done:nums(done),round:false};
 const was=new Set(nums(done).filter(n=>here.includes(n))),rest=shuffle(here.filter(n=>!was.has(n)),rnd),first=rest.slice(0,k);if(first.length===k)return {picked:first,done:[...was,...first],round:false};
 // 남은 학생을 다 뽑고도 모자라면 새 바퀴에서 채운다
 const more=shuffle(here.filter(n=>!first.includes(n)),rnd).slice(0,k-first.length);return {picked:[...first,...more],done:more,round:true};
}
/* 모둠의 사람 수: 되도록 고르게. 24명을 5모둠으로 → 5,5,5,5,4 */
function sizes(n,{mode='count',value=4}){
 value=Math.max(1,value|0);if(!n)return [];const g=Math.min(n,mode==='size'?Math.max(1,Math.round(n/value)):value),base=Math.floor(n/g),extra=n%g;return Array.from({length:g},(_,i)=>base+(i<extra?1:0));
}
const pairs=groups=>groups.flatMap(g=>g.flatMap((a,i)=>g.slice(i+1).map(b=>a<b?a+'|'+b:b+'|'+a)));
/* 떼어 놓을 짝은 다른 모둠으로, 지난번 모둠과는 되도록 다르게 */
function groups({all,out=[],mode,value,apart=[],last=[]},rnd,tries=240){
 const off=new Set(nums(out)),here=nums(all).filter(n=>!off.has(n)),sz=sizes(here.length,{mode,value});if(!sz.length)return [];
 const far=new Set(apart.map(([a,b])=>Math.min(a,b)+'|'+Math.max(a,b))),seen=new Set(pairs(last.map(nums))),cost=l=>pairs(l).reduce((s,p)=>s+(far.has(p)?1000:0)+(seen.has(p)?1:0),0);
 let best=null,low=Infinity;for(let t=0;t<tries&&low>0;t++){const s=shuffle(here,rnd);let i=0;const g=sz.map(k=>s.slice(i,i+=k)),c=cost(g);if(c<low){low=c;best=g;}}
 return best.map(g=>g.sort((a,b)=>a-b));
}
/* 두 학생의 자리를 바꾼다 */
function swap(list,a,b){return list.map(g=>g.map(n=>n===a?b:n===b?a:n).sort((x,y)=>x-y));}
/* 남은 시간: 올림으로 보여 0초가 되는 순간에 끝난다 */
function clock(ms){const s=Math.max(0,Math.ceil(ms/1000)),h=Math.floor(s/3600),m=Math.floor(s%3600/60),p=n=>String(n).padStart(2,'0');return (h?h+':':'')+p(m)+':'+p(s%60);}
return {pick,sizes,groups,swap,clock,pairs,shuffle};
});
