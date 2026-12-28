/* 예산 장부 계산. 화면도 저장도 모른다. 금액은 모두 원 단위 정수이고 AI를 쓰지 않는다.
   예산  {k:'b', name, amount, subj(예산 과목), due(쓸 수 있는 마지막 날), jobId, prev(지난해 배정액)}
   품의  {k:'s', bid(예산), title, date, type, items:[{name,spec,unit,qty,price(실제 단가),req(품의 금액),pay(쓴 돈)}], extra(배송비·할인),
          req, paid(품목 없이 적을 때의 금액, 품목이 있으면 합계를 함께 적어 둠), st:'req' 품의함 | 'done' 삼 | 'stop' 취소, paidAt, jobId}
   살 것 {k:'w', name, spec, unit, qty, price, sid(장부에 올린 품의)}
   품의 화면은 10,000원 이상인 단가를 10,000원 단위로 올리므로 품의한 돈과 쓴 돈을 따로 적는다. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./work-core.js'));else root.BudgetCore=factory(root.WorkCore);})(typeof window!=='undefined'?window:globalThis,function(W){
'use strict';
const int=v=>{const n=Number(String(v??'').replace(/[^\d.\-]/g,''));return Number.isFinite(n)?Math.round(n):0;};
const won=n=>int(n).toLocaleString('ko-KR')+'원';
const ceilPrice=p=>p<10000?p:Math.ceil(p/10000)*10000;
const sum=(a,f)=>a.reduce((s,x)=>s+f(x),0);
const itemsOf=s=>Array.isArray(s.items)?s.items:[];
const reqOf=s=>itemsOf(s).length?sum(s.items,i=>int(i.req)):int(s.req);
const paidOf=s=>s.st!=='done'?0:itemsOf(s).length?sum(s.items,i=>int(i.pay))+int(s.extra):int(s.paid);
/* 저장하기 전에 합계를 품목에 맞춘다 */
const settleSpend=s=>({...s,req:reqOf(s),paid:paidOf(s)});
/* 실제로 산 값의 처음 제안: 올리기 전 단가 × 수량 */
const guessPay=i=>i.pay!=null&&i.pay!==''?int(i.pay):int(i.price)?int(Number(i.qty||0)*int(i.price)):int(i.req);

function ledger(pot,spends){
 const mine=spends.filter(s=>s.bid===pot.id&&!s.del&&s.st!=='stop'),amount=int(pot.amount),req=sum(mine,reqOf),paid=sum(mine,paidOf),wait=sum(mine.filter(s=>s.st==='req'),reqOf);
 const left=amount-paid,free=left-wait;return {amount,req,paid,wait,left,free,over:free<0,rate:amount>0?Math.round(paid/amount*1000)/10:0,count:mine.length};
}
const total=(pots,spends)=>pots.map(p=>ledger(p,spends)).reduce((t,l)=>{for(const k of ['amount','req','paid','wait','left','free','count'])t[k]+=l[k];return t;},{amount:0,req:0,paid:0,wait:0,left:0,free:0,count:0});

/* 먼저 볼 것: 넘은 예산, 오래 멈춘 품의, 기한이 다가오는데 남은 돈 */
function alerts({pots,spends,today,stale=21,before=45}){
 const out=[];
 pots.forEach(p=>{
  const l=ledger(p,spends);if(l.over)out.push({kind:'over',bid:p.id,text:`「${p.name}」 예산을 ${won(-l.free)} 넘었어요.`});
  spends.filter(s=>s.bid===p.id&&s.st==='req'&&s.date&&W.gap(s.date,today)>=stale).forEach(s=>out.push({kind:'stale',bid:p.id,sid:s.id,text:`「${s.title}」 품의가 ${W.gap(s.date,today)}일째 그대로예요.`}));
  const n=p.due?W.gap(today,p.due):null,winter=/-(12|01|02)-/.test(today)&&W.schoolYear(today)===p.year;
  if(l.free>0&&(n!=null?n<=before:winter))out.push({kind:'left',bid:p.id,text:`「${p.name}」에 ${won(l.free)} 남았어요.`+(n==null?' 학년이 끝나기 전에 확인해 주세요.':n<0?' 쓸 수 있는 날이 지났어요.':n===0?' 오늘까지 쓸 수 있어요.':` ${n}일 안에 써야 해요.`)});
 });
 const rank={over:0,stale:1,left:2};return out.sort((a,b)=>rank[a.kind]-rank[b.kind]);
}

/* 정산표: 품목 한 줄씩. 숫자는 숫자로 넣어 엑셀에서 바로 더할 수 있다 */
const HEAD=['예산','품의한 날','산 날','품의 제목','품목','규격','수량','단위','품의한 돈','쓴 돈','차이'],SUMHEAD=['예산','예산 과목','배정액','품의한 돈','쓴 돈','아직 안 산 품의','쓸 수 있는 돈','쓴 비율(%)'];
function settle({pots,spends}){
 const rows=[],put=(p,s,i,req,pay)=>rows.push([p.name,s.date||'',s.st==='done'?s.paidAt||'':'아직 안 삼',s.title,i.name,i.spec||'',i.qty??'',i.unit||'',req,s.st==='done'?pay:'',s.st==='done'?pay-req:'']);
 pots.forEach(p=>spends.filter(s=>s.bid===p.id&&!s.del&&s.st!=='stop').sort((a,b)=>String(a.date).localeCompare(String(b.date))).forEach(s=>{
  if(!itemsOf(s).length)return put(p,s,{name:''},int(s.req),int(s.paid));
  s.items.forEach(i=>put(p,s,{...i,qty:Number(i.qty)||0},int(i.req),int(i.pay)));if(s.st==='done'&&int(s.extra))put(p,s,{name:int(s.extra)>0?'배송비 등':'할인'},0,int(s.extra));
 }));
 const add=c=>rows.reduce((t,r)=>t+(Number(r[c])||0),0),sums=pots.map(p=>{const l=ledger(p,spends);return [p.name,p.subj||'',l.amount,l.req,l.paid,l.wait,l.free,l.rate];}),t=total(pots,spends);
 return {head:HEAD,rows,foot:['합계','','','','','','','',add(8),add(9),''],sumHead:SUMHEAD,sums,sumFoot:['합계','',t.amount,t.req,t.paid,t.wait,t.free,t.amount>0?Math.round(t.paid/t.amount*1000)/10:0]};
}
/* 장부, 품의, 정산표의 합계가 같은지 따로 세어 견준다. 다르면 까닭을 돌려준다 */
function verify({pots,spends},table){
 const bad=[],t=total(pots,spends),ids=new Set(pots.map(p=>p.id));
 if(table.foot[8]!==t.req)bad.push(`정산표의 품의 합계(${won(table.foot[8])})가 장부(${won(t.req)})와 달라요.`);
 if(table.foot[9]!==t.paid)bad.push(`정산표의 쓴 돈 합계(${won(table.foot[9])})가 장부(${won(t.paid)})와 달라요.`);
 spends.filter(s=>!s.del&&s.st!=='stop').forEach(s=>{
  if(!ids.has(s.bid))bad.push(`「${s.title}」 품의의 예산이 없어요. 정산표에서 빠졌어요.`);
  else if(itemsOf(s).length&&int(s.req)!==reqOf(s))bad.push(`「${s.title}」 품의 금액(${won(s.req)})이 품목 합계(${won(reqOf(s))})와 달라요.`);
  else if(s.st==='done'&&itemsOf(s).length&&int(s.paid)!==paidOf(s))bad.push(`「${s.title}」 쓴 돈(${won(s.paid)})이 품목 합계(${won(paidOf(s))})와 달라요.`);
 });
 return bad;
}

/* "색연필 12색 5개 3,500원" → 품목. '원' 앞은 한 개 값으로 본다 */
const UNITS='개|권|장|묶음|세트|박스|상자|자루|통|팩|병|봉지|봉|대|명|벌|켤레|롤|판|매|set|ea';
function parseItem(input){
 let s=' '+String(input||'')+' ',price=0,qty=1,unit='개',m;
 if((m=s.match(/(?:(\d+(?:\.\d+)?)\s*만)?\s*(?:(\d+(?:\.\d+)?)\s*천)?\s*원?(?![가-힣\d])/g)?.find(x=>/[만천]/.test(x)))){const n=u=>Number(m.match(new RegExp('([\\d.]+)\\s*'+u))?.[1]||0);price=Math.round(n('만')*10000+n('천')*1000);m=[m];s=s.replace(m[0],' ');}
 else if((m=s.match(/([\d,]*\d)\s*원/))){price=int(m[1]);s=s.replace(m[0],' ');}
 const re=new RegExp('(?<![\\d.])(\\d+)\\s*('+UNITS+')(?![가-힣a-z])','gi');let last=null;while((m=re.exec(s)))last=m;
 if(last){qty=Number(last[1])||1;unit=last[2];s=s.slice(0,last.index)+' '+s.slice(last.index+last[0].length);}
 return {name:s.replace(/\s+/g,' ').replace(/^[\s,·:]+|[\s,·:]+$/g,''),spec:'',unit,qty,price};
}
/* 품의 화면의 품목(_pmItemsData) → 장부 품목 */
const fromPumi=items=>(items||[]).map(i=>({name:i.name,spec:i.spec||'',unit:i.unit||'개',qty:Number(i.qty)||0,price:int(i.price),req:int(i.sum),pay:null}));
/* 만들어진 품의 글에 적힌 소요예산 */
function saidTotal(text){const m=String(text||'').match(/(?:소요\s*예산|합계|총액)\s*[:：]?\s*금?\s*([\d,]+)\s*원/);return m?int(m[1]):null;}
/* 지난해 예산을 이름만 가져온다: 금액과 날짜는 비운다 */
const copyPots=(last,now=[])=>last.filter(p=>!now.some(n=>n.name===p.name)).map(p=>({k:'b',name:p.name,subj:p.subj||'',amount:0,prev:int(p.amount),due:'',jobId:''}));
return {int,won,ceilPrice,reqOf,paidOf,settleSpend,guessPay,ledger,total,alerts,settle,verify,parseItem,fromPumi,saidTotal,copyPots};
});
